import crypto from "node:crypto";
import mongoose from "mongoose";

import Order from "../models/order.model.js";
import Orderitem from "../models/order-item.model.js";
import Offer from "../models/offer.model.js";
import Payment from "../models/payment.model.js";
import Address from "../models/address.model.js";
import Product from "../models/product.model.js";
import User from "../models/user.model.js";
import {
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
  MAX_ITEMS_PER_ORDER,
  MAX_QUANTITY_PER_ITEM,
} from "../constants.js";
import {
  createRazorpayOrder,
  getRazorpayConfig,
  isRazorpayConfigured,
  verifyRazorpaySignature,
} from "../utils/razorpay.js";

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

const getDriverTokenSecret = () =>
  process.env.ACCESS_TOKEN_SECRET?.trim() || "driver-delivery-fallback-secret";

const computeDriverMac = (order) => {
  const orderId = String(order._id);
  const stamp = new Date(order.shippedAt || order.createdAt || 0).getTime();
  return crypto
    .createHmac("sha256", getDriverTokenSecret())
    .update(`${orderId}:${stamp}`)
    .digest("hex")
    .slice(0, 32);
};

const createDriverDeliveryToken = (order) => {
  if (!order?._id || order.Status !== "Shipped") return "";
  return `${String(order._id)}-${computeDriverMac(order)}`;
};

const resolveOrderFromDriverToken = async (rawToken) => {
  const token = String(rawToken ?? "").trim();
  const [orderId, providedMac] = token.split(/[-.]/);
  if (
    !orderId ||
    !providedMac ||
    !mongoose.isValidObjectId(orderId) ||
    !/^[a-f\d]{32}$/i.test(providedMac)
  ) {
    throw new OrderError(404, "Invalid or expired delivery verification link.");
  }

  const order = await Order.findById(orderId).lean();
  if (!order) {
    throw new OrderError(404, "Delivery order not found.");
  }

  const expectedBuf = Buffer.from(computeDriverMac(order), "utf8");
  const providedBuf = Buffer.from(providedMac.toLowerCase(), "utf8");
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    throw new OrderError(403, "Invalid delivery verification link.");
  }

  return order;
};

const buildDriverOrderView = async (order) => {
  const items = await Orderitem.find({ Order_id: order._id }).lean();
  return {
    orderNumber: order.orderNumber,
    status: order.Status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount,
    courierName: order.courierName ?? "",
    trackingNumber: order.trackingNumber ?? "",
    shippedAt: order.shippedAt ?? null,
    deliveredAt: order.deliveredAt ?? null,
    requiresOtp: order.Status === "Shipped" && Boolean(order.deliveryOtp),
    shippingAddress: {
      fullName: order.shippingAddress.fullName,
      phone: order.shippingAddress.Phone,
      addressLine: order.shippingAddress.addressLine,
      city: order.shippingAddress.City,
      taluka: order.shippingAddress.Taluka ?? "",
      district: order.shippingAddress.District ?? "",
      state: order.shippingAddress.State,
      pincode: order.shippingAddress.Pincode,
    },
    items: items.map((item) => ({
      id: String(item._id),
      name: item.productName,
      nameGu: item.productNameGu || "",
      image: item.productImage,
      unit: item.Unit,
      unitGu: item.Unit_gu || "",
      quantity: item.Quantity,
      subTotal: item.subTotal,
    })),
  };
};

// What an admin may change an order to, from each status.
const STATUS_TRANSITIONS = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
};

const CUSTOMER_CANCELLABLE = ["Pending", "Confirmed"];
const ADMIN_CANCELLABLE = ["Pending", "Confirmed", "Processing"];

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;

class OrderError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const handleOrderError = (res, error, context) => {
  if (error instanceof OrderError) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  console.error(`${context} error:`, error.message);

  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again.",
  });
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const roundMoney = (value) => Math.round(value * 100) / 100;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const readText = (value, label, min, max) => {
  const text = typeof value === "string" ? value.trim() : "";

  if (text.length < min || text.length > max) {
    throw new OrderError(
      400,
      `${label} must be between ${min} and ${max} characters.`
    );
  }

  return text;
};

const parsePaging = (query, defaultLimit = 10) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(parseInt(query.limit, 10) || defaultLimit, 1),
    50
  );

  return { page, limit, skip: (page - 1) * limit };
};

const calculateTotals = (subtotal) => {
  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;

  return {
    subtotal: roundMoney(subtotal),
    deliveryFee,
    totalAmount: roundMoney(subtotal + deliveryFee),
  };
};

const generateOrderNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const random = crypto.randomBytes(4).toString("hex").toUpperCase();

  return `SGA-${date}-${random}`;
};

// Runs `work(session)` inside a MongoDB transaction when supported (replica set).
// Falls back to non-transactional atomic operations on standalone MongoDB (code 20).
const runInTransaction = async (work) => {
  const session = await mongoose.startSession();

  try {
    let result;

    try {
      await session.withTransaction(
        async () => {
          result = await work(session);
        },
        {
          readConcern: { level: "snapshot" },
          writeConcern: { w: "majority" },
        }
      );
      return result;
    } catch (error) {
      if (
        error?.code === 20 ||
        /Transaction numbers are only allowed on a replica set/i.test(
          error?.message || ""
        )
      ) {
        return await work(undefined);
      }
      throw error;
    }
  } finally {
    await session.endSession();
  }
};

// ---------------------------------------------------------------------------
// Input validation (only what the customer is allowed to send)
// ---------------------------------------------------------------------------

const parseCreateOrderInput = (req) => {
  const body = req.body ?? {};

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw new OrderError(400, "Your cart is empty.");
  }

  // The same product on two lines is merged into one.
  const quantities = new Map();

  for (const item of body.items) {
    if (!isObjectId(item?.productId)) {
      throw new OrderError(400, "Invalid product in your cart.");
    }

    const quantity = Number(item.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new OrderError(400, "Quantity must be a whole number of 1 or more.");
    }

    const total = (quantities.get(item.productId) ?? 0) + quantity;

    if (total > MAX_QUANTITY_PER_ITEM) {
      throw new OrderError(
        400,
        `You can order at most ${MAX_QUANTITY_PER_ITEM} of one product.`
      );
    }

    quantities.set(item.productId, total);
  }

  if (quantities.size > MAX_ITEMS_PER_ORDER) {
    throw new OrderError(
      400,
      `An order can contain at most ${MAX_ITEMS_PER_ORDER} different products.`
    );
  }

  const source = body.shippingAddress ?? {};

  const phone = String(source.phone ?? "")
    .replace(/\s+/g, "")
    .trim();

  if (!/^[6-9]\d{9}$/.test(phone)) {
    throw new OrderError(
      400,
      "Please enter a valid 10-digit Indian mobile number."
    );
  }

  const rawState = readText(source.state ?? "Gujarat", "State", 2, 80);
  if (!/^(gujarat|ગુજરાત)$/i.test(rawState)) {
    throw new OrderError(
      400,
      "Sorry, delivery is currently available only within Gujarat."
    );
  }

  const pincode = String(source.pincode ?? "").trim();

  if (!/^3[6-9]\d{4}$/.test(pincode)) {
    throw new OrderError(
      400,
      "Please enter a valid 6-digit Gujarat PIN code (starting with 36, 37, 38, or 39)."
    );
  }

  const address = {
    fullName: readText(source.fullName, "Full name", 2, 100),
    Phone: phone,
    addressLine: readText(source.addressLine, "Address", 5, 250),
    City: readText(source.city, "City / Village", 2, 80),
    Taluka: readText(source.taluka, "Taluka", 2, 80),
    District: readText(source.district, "District", 2, 80),
    State: "Gujarat",
    Pincode: pincode,
  };

  const paymentMethod = String(body.paymentMethod ?? "COD").toUpperCase();

  if (paymentMethod !== "COD" && paymentMethod !== "ONLINE") {
    throw new OrderError(400, "Payment method must be COD or ONLINE.");
  }

  if (paymentMethod === "ONLINE" && !isRazorpayConfigured()) {
    throw new OrderError(
      503,
      "Online payment is not configured yet. Please add Razorpay keys to backend .env or choose Cash on Delivery."
    );
  }

  const rawKey = req.get("Idempotency-Key");

  if (rawKey !== undefined && !IDEMPOTENCY_KEY_PATTERN.test(rawKey)) {
    throw new OrderError(400, "Invalid Idempotency-Key header.");
  }

  return {
    items: [...quantities].map(([productId, quantity]) => ({
      productId,
      quantity,
    })),
    address,
    paymentMethod,
    idempotencyKey: rawKey,
  };
};

// ---------------------------------------------------------------------------
// Response shape
// ---------------------------------------------------------------------------

const toOrderDto = (order, items, payment, { admin = false } = {}) => {
  const populatedUser =
    order.User_id && typeof order.User_id === "object" && order.User_id.Email
      ? order.User_id
      : null;

  return {
    id: String(order._id),
    orderNumber: order.orderNumber,
    status: order.Status,
    paymentStatus: order.paymentStatus,
    paymentMethod: payment?.paymentMethod ?? "COD",
    orderDate: order.orderDate,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    totalAmount: order.totalAmount,
    shippingAddress: {
      fullName: order.shippingAddress.fullName,
      phone: order.shippingAddress.Phone,
      addressLine: order.shippingAddress.addressLine,
      city: order.shippingAddress.City,
      taluka: order.shippingAddress.Taluka ?? "",
      district: order.shippingAddress.District ?? "",
      state: order.shippingAddress.State,
      pincode: order.shippingAddress.Pincode,
    },
    items: items.map((item) => ({
      id: String(item._id),
      productId: String(item.Product_id),
      name: item.productName,
      nameGu: item.productNameGu || "",
      image: item.productImage,
      unit: item.Unit,
      unitGu: item.Unit_gu || "",
      price: item.Price,
      quantity: item.Quantity,
      subTotal: item.subTotal,
    })),
    // The admin screen only offers the changes the backend would accept.
    ...(admin && { nextStatuses: STATUS_TRANSITIONS[order.Status] ?? [] }),
    ...(order.Status === "Shipped" && order.deliveryOtp
      ? { deliveryOtp: order.deliveryOtp }
      : {}),
    ...(admin && order.Status === "Shipped"
      ? { driverToken: createDriverDeliveryToken(order) }
      : {}),
    courierName: order.courierName ?? "",
    trackingNumber: order.trackingNumber ?? "",
    confirmedAt: order.confirmedAt ?? null,
    processingAt: order.processingAt ?? null,
    shippedAt: order.shippedAt ?? null,
    deliveredAt: order.deliveredAt ?? null,
    ...(populatedUser && {
      customer: {
        id: String(populatedUser._id),
        fullName: populatedUser.fullName,
        email: populatedUser.Email,
      },
    }),
    createdAt: order.createdAt,
  };
};

// Loads items and payments for many orders with two queries.
const buildOrderDtos = async (orders, options = {}) => {
  if (orders.length === 0) return [];

  const orderIds = orders.map((order) => order._id);

  const [items, payments] = await Promise.all([
    Orderitem.find({ Order_id: { $in: orderIds } }).lean(),
    Payment.find({ Order_id: { $in: orderIds } }).lean(),
  ]);

  const itemsByOrder = new Map();
  for (const item of items) {
    const key = String(item.Order_id);
    itemsByOrder.set(key, [...(itemsByOrder.get(key) ?? []), item]);
  }

  const paymentByOrder = new Map(
    payments.map((payment) => [String(payment.Order_id), payment])
  );

  return orders.map((order) =>
    toOrderDto(
      order,
      itemsByOrder.get(String(order._id)) ?? [],
      paymentByOrder.get(String(order._id)),
      options
    )
  );
};

const buildOrderDto = async (order, options = {}) =>
  (await buildOrderDtos([order], options))[0];

// ---------------------------------------------------------------------------
// Place an order
// ---------------------------------------------------------------------------

const placeOrder = (userId, { items, address, paymentMethod, idempotencyKey }) =>
  runInTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};
    const now = new Date();

    // 1. Read the products. Prices ALWAYS come from the database.
    // Run sequentially because MongoDB sessions do not allow parallel commands on one session.
    const productIds = items.map((item) => item.productId);
    const products = await Product.find({
      _id: { $in: productIds },
      isActive: true,
    })
      .populate("Offer_id", "discountPercentage startDate endDate isActive")
      .session(session ?? null);

    const activeOffers = await Offer.find({
      Product_id: { $in: productIds },
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
      .session(session ?? null)
      .lean();

    const offerByProductId = new Map(
      activeOffers.map((offer) => [String(offer.Product_id), offer])
    );

    const productById = new Map(
      products.map((product) => [String(product._id), product])
    );

    const lines = items.map(({ productId, quantity }) => {
      const product = productById.get(productId);

      if (!product || !(product.Price > 0)) {
        throw new OrderError(
          404,
          "A product in your cart is no longer available. Please refresh your cart."
        );
      }

      if (product.expiryDate && new Date(product.expiryDate) < now) {
        throw new OrderError(
          409,
          `${product.Name} is currently unavailable due to expiry.`
        );
      }

      const linkedOffer =
        product.Offer_id &&
        product.Offer_id.isActive &&
        new Date(product.Offer_id.startDate) <= now &&
        new Date(product.Offer_id.endDate) >= now
          ? product.Offer_id
          : offerByProductId.get(String(product._id));

      const discountPct = linkedOffer?.discountPercentage ?? 0;
      const effectivePrice =
        discountPct > 0
          ? roundMoney(product.Price * (1 - discountPct / 100))
          : product.Price;

      return {
        product,
        quantity,
        price: effectivePrice,
        subTotal: roundMoney(effectivePrice * quantity),
      };
    });

    // 2. Take the stock. The filter makes this safe when many customers
    //    order at the same time: stock can never go below zero.
    for (const { product, quantity } of lines) {
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, isActive: true, Stock: { $gte: quantity } },
        { $inc: { Stock: -quantity } },
        { ...sessionOpt, returnDocument: "after" }
      );

      if (!updated) {
        const fresh = await Product.findById(product._id)
          .select("Stock")
          .session(session ?? null)
          .lean();
        const left = Math.max(fresh?.Stock ?? product.Stock ?? 0, 0);

        throw new OrderError(
          409,
          left === 0
            ? `${product.Name} is out of stock.`
            : `Only ${left} of ${product.Name} left in stock.`
        );
      }
    }

    const totals = calculateTotals(
      lines.reduce((sum, line) => sum + line.subTotal, 0)
    );

    // 3. Reuse the same saved address if the customer used it before.
    let savedAddress = await Address.findOne({
      User_id: userId,
      ...address,
    }).session(session ?? null);

    if (!savedAddress) {
      [savedAddress] = await Address.create(
        [{ User_id: userId, ...address }],
        sessionOpt
      );
    }

    // 4. Order, order lines and payment.
    const [order] = await Order.create(
      [
        {
          User_id: userId,
          Address_id: savedAddress._id,
          shippingAddress: address,
          orderNumber: generateOrderNumber(),
          ...totals,
          ...(idempotencyKey && { idempotencyKey }),
        },
      ],
      sessionOpt
    );

    await Orderitem.insertMany(
      lines.map((line) => ({
        Order_id: order._id,
        Product_id: line.product._id,
        Quantity: line.quantity,
        Price: line.price,
        subTotal: line.subTotal,
        productName: line.product.Name,
        productNameGu: line.product.Name_gu || "",
        productImage: line.product.Images?.[0]?.url ?? "",
        Unit: line.product.Unit,
        Unit_gu: line.product.Unit_gu || "",
      })),
      sessionOpt
    );

    await Payment.create(
      [
        {
          Order_id: order._id,
          Amount: totals.totalAmount,
          paymentMethod,
          paymentStatus: "Pending",
        },
      ],
      sessionOpt
    );

    return order._id;
  });

export const createOrder = async (req, res) => {
  let input;

  try {
    input = parseCreateOrderInput(req);
    const userId = req.user._id;

    const user = await User.findById(userId).select("isBlocked").lean();

    if (!user || user.isBlocked) {
      throw new OrderError(403, "Your account cannot place orders.");
    }

    const findExisting = () =>
      input.idempotencyKey
        ? Order.findOne({
            User_id: userId,
            idempotencyKey: input.idempotencyKey,
          }).lean()
        : null;

    const sendExisting = async (existing) => {
      if (
        input.paymentMethod === "ONLINE" &&
        existing.paymentStatus === "Pending" &&
        existing.Status === "Pending" &&
        existing.razorpayOrderId
      ) {
        return res.status(200).json({
          success: true,
          message: "Complete payment to confirm your order.",
          data: await buildOrderDto(existing),
          razorpay: {
            keyId: getRazorpayConfig().keyId,
            orderId: existing.razorpayOrderId,
            amount: Math.round(existing.totalAmount * 100),
            currency: "INR",
          },
        });
      }

      return res.status(200).json({
        success: true,
        message: "This order was already placed.",
        data: await buildOrderDto(existing),
      });
    };

    const existingOrder = await findExisting();
    if (existingOrder) return sendExisting(existingOrder);

    let orderId;

    try {
      orderId = await placeOrder(userId, input);
    } catch (error) {
      // Two requests with the same key arrived at the same moment.
      if (error?.code === 11000 && input.idempotencyKey) {
        const winner = await findExisting();
        if (winner) return sendExisting(winner);
      }

      throw error;
    }

    const order = await Order.findById(orderId).lean();

    if (input.paymentMethod === "ONLINE") {
      let rpOrder;
      try {
        rpOrder = await createRazorpayOrder({
          amountInPaise: Math.round(order.totalAmount * 100),
          receipt: order.orderNumber,
          notes: {
            localOrderId: String(order._id),
            orderNumber: order.orderNumber,
          },
        });
      } catch {
        await cancelAndRestock(order._id, ["Pending"], {
          orderPaymentStatus: "Failed",
        });
        throw new OrderError(
          502,
          "Could not start Razorpay payment. Please check your Razorpay keys or try again."
        );
      }

      await Order.updateOne(
        { _id: order._id },
        { razorpayOrderId: rpOrder.id }
      );

      return res.status(201).json({
        success: true,
        message: "Payment order created.",
        data: await buildOrderDto({ ...order, razorpayOrderId: rpOrder.id }),
        razorpay: {
          keyId: getRazorpayConfig().keyId,
          orderId: rpOrder.id,
          amount: rpOrder.amount,
          currency: rpOrder.currency,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      data: await buildOrderDto(order),
    });
  } catch (error) {
    return handleOrderError(res, error, "Create order");
  }
};

// ---------------------------------------------------------------------------
// Read orders
// ---------------------------------------------------------------------------

const buildOrderSearchFilter = async (
  rawQuery,
  { includeUsers = false } = {}
) => {
  if (typeof rawQuery !== "string") return null;
  const q = rawQuery.trim().slice(0, 60);
  if (!q) return null;

  const textRegex = new RegExp(escapeRegex(q), "i");
  const digits = q.replace(/\D/g, "");
  const isPhoneLike = /^[\d\s+\-()]+$/.test(q) && digits.length >= 3;

  let phoneRegex = null;
  if (isPhoneLike) {
    const normalizedDigits =
      digits.length > 10 && digits.startsWith("91") ? digits.slice(2) : digits;
    if (normalizedDigits.length >= 3) {
      const pattern = normalizedDigits
        .split("")
        .map((digit) => escapeRegex(digit))
        .join("[\\s\\-()]*");
      phoneRegex = new RegExp(pattern, "i");
    }
  }

  const orConditions = [
    { orderNumber: textRegex },
    { "shippingAddress.fullName": textRegex },
    { "shippingAddress.Phone": textRegex },
  ];

  if (phoneRegex) {
    orConditions.push({ "shippingAddress.Phone": phoneRegex });
  }

  if (isObjectId(q)) {
    orConditions.push({ _id: new mongoose.Types.ObjectId(q) });
  }

  if (includeUsers) {
    const userOr = [
      { fullName: textRegex },
      { Email: textRegex },
      { Phone: textRegex },
    ];
    if (phoneRegex) {
      userOr.push({ Phone: phoneRegex });
    }
    const matchingUsers = await User.find({ $or: userOr })
      .select("_id")
      .lean();
    if (matchingUsers.length > 0) {
      orConditions.push({
        User_id: { $in: matchingUsers.map((user) => user._id) },
      });
    }
  }

  return orConditions;
};

export const getMyOrders = async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = { User_id: req.user._id };

    if (ORDER_STATUSES.includes(req.query.status)) {
      filter.Status = req.query.status;
    }

    const searchOr = await buildOrderSearchFilter(req.query.q);
    if (searchOr) {
      filter.$or = searchOr;
    }

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      count: orders.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: await buildOrderDtos(orders),
    });
  } catch (error) {
    return handleOrderError(res, error, "List my orders");
  }
};

// Finds an order the current user may see: their own, or any for an admin.
// Someone else's order answers "not found" so its existence is not revealed.
const findAccessibleOrder = async (req) => {
  const { id } = req.params;

  if (!isObjectId(id)) {
    throw new OrderError(400, "Invalid order ID.");
  }

  const order = await Order.findById(id).lean();
  const isOwner = order && String(order.User_id) === String(req.user._id);
  const isAdmin = req.user.Role === "Admin";

  if (!order || (!isOwner && !isAdmin)) {
    throw new OrderError(404, "Order not found.");
  }

  return order;
};

export const getOrder = async (req, res) => {
  try {
    const order = await findAccessibleOrder(req);

    return res.json({
      success: true,
      data: await buildOrderDto(order, { admin: req.user.Role === "Admin" }),
    });
  } catch (error) {
    return handleOrderError(res, error, "Get order");
  }
};

export const getAllOrders = async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};

    if (ORDER_STATUSES.includes(req.query.status)) {
      filter.Status = req.query.status;
    }

    // Search by Order ID / order number, recipient/customer name, or mobile number
    const searchOr = await buildOrderSearchFilter(req.query.q, {
      includeUsers: true,
    });
    if (searchOr) {
      filter.$or = searchOr;
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate("User_id", "fullName Email Phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      count: orders.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: await buildOrderDtos(orders, { admin: true }),
    });
  } catch (error) {
    return handleOrderError(res, error, "List all orders");
  }
};

// Numbers for the admin overview screen.
export const getOrderStats = async (req, res) => {
  try {
    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setUTCHours(0, 0, 0, 0);
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

    const [
      statusCounts,
      revenueRows,
      productRows,
      customers,
      recentOrders,
      dailyRows,
    ] = await Promise.all([
      Order.aggregate([{ $group: { _id: "$Status", count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { Status: { $ne: "Cancelled" } } },
        {
          $group: {
            _id: { $eq: ["$Status", "Delivered"] },
            total: { $sum: "$totalAmount" },
          },
        },
      ]),
      Product.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: { $sum: { $cond: ["$isActive", 1, 0] } },
            outOfStock: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      "$isActive",
                      { $lte: [{ $ifNull: ["$Stock", 0] }, 0] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            lowStock: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      "$isActive",
                      { $gt: [{ $ifNull: ["$Stock", 0] }, 0] },
                      {
                        $lte: [
                          { $ifNull: ["$Stock", 0] },
                          { $ifNull: ["$lowStockLimit", 0] },
                        ],
                      },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      User.countDocuments({ Role: "User" }),
      Order.countDocuments({ createdAt: { $gte: last24Hours } }),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: sevenDaysAgo },
            Status: { $ne: "Cancelled" },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            orders: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const byStatus = Object.fromEntries(
      ORDER_STATUSES.map((status) => [status, 0])
    );
    for (const row of statusCounts) {
      if (row._id in byStatus) byStatus[row._id] = row.count;
    }

    const dailyMap = new Map(dailyRows.map((r) => [r._id, r]));
    const daily = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sevenDaysAgo);
      d.setUTCDate(sevenDaysAgo.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      const hit = dailyMap.get(key);
      return {
        date: key,
        orders: hit?.orders ?? 0,
        revenue: roundMoney(hit?.revenue ?? 0),
      };
    });

    // Money is counted as earned only when the order is Delivered.
    // "open" is the value of orders that are placed but not delivered yet.
    const revenueOf = (delivered) =>
      roundMoney(revenueRows.find((row) => row._id === delivered)?.total ?? 0);

    const products = productRows[0] ?? {
      total: 0,
      active: 0,
      outOfStock: 0,
      lowStock: 0,
    };

    return res.json({
      success: true,
      data: {
        orders: {
          total: Object.values(byStatus).reduce((sum, n) => sum + n, 0),
          last24Hours: recentOrders,
          byStatus,
        },
        revenue: { delivered: revenueOf(true), open: revenueOf(false) },
        products: {
          total: products.total,
          active: products.active,
          lowStock: products.lowStock,
          outOfStock: products.outOfStock,
        },
        customers,
        daily,
      },
    });
  } catch (error) {
    return handleOrderError(res, error, "Order stats");
  }
};

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const getSalesReport = async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      status = "NON_CANCELLED",
      paymentMethod = "ALL",
    } = req.query;

    const match = {};

    if (
      (typeof startDate === "string" && startDate.trim()) ||
      (typeof endDate === "string" && endDate.trim())
    ) {
      const range = {};
      if (typeof startDate === "string" && startDate.trim()) {
        const cleanStart = startDate.trim();
        if (!DATE_ONLY_PATTERN.test(cleanStart)) {
          throw new OrderError(400, "startDate must be YYYY-MM-DD.");
        }
        range.$gte = new Date(`${cleanStart}T00:00:00.000Z`);
      }
      if (typeof endDate === "string" && endDate.trim()) {
        const cleanEnd = endDate.trim();
        if (!DATE_ONLY_PATTERN.test(cleanEnd)) {
          throw new OrderError(400, "endDate must be YYYY-MM-DD.");
        }
        range.$lte = new Date(`${cleanEnd}T23:59:59.999Z`);
      }
      if (range.$gte && range.$lte && range.$gte > range.$lte) {
        throw new OrderError(400, "From date cannot be after To date.");
      }
      match.createdAt = range;
    }

    if (ORDER_STATUSES.includes(status)) {
      match.Status = status;
    } else if (status !== "ALL") {
      match.Status = { $ne: "Cancelled" };
    }

    if (paymentMethod === "COD" || paymentMethod === "ONLINE") {
      const matchingIds = await Payment.find({ paymentMethod }).distinct(
        "Order_id"
      );
      match._id = { $in: matchingIds };
    }

    const orders = await Order.find(match)
      .populate("User_id", "fullName Email")
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    const orderIds = orders.map((o) => o._id);

    const [items, payments] =
      orderIds.length > 0
        ? await Promise.all([
            Orderitem.find({ Order_id: { $in: orderIds } }).lean(),
            Payment.find({ Order_id: { $in: orderIds } }).lean(),
          ])
        : [[], []];

    const paymentByOrder = new Map(
      payments.map((p) => [String(p.Order_id), p])
    );

    const itemCountByOrder = new Map();
    const productStats = new Map();
    const cancelledOrderIds = new Set(
      orders.filter((o) => o.Status === "Cancelled").map((o) => String(o._id))
    );

    let totalItemsSold = 0;

    for (const item of items) {
      const oId = String(item.Order_id);
      itemCountByOrder.set(
        oId,
        (itemCountByOrder.get(oId) ?? 0) + item.Quantity
      );

      if (cancelledOrderIds.has(oId)) continue;

      totalItemsSold += item.Quantity;
      const pId = String(item.Product_id);
      const entry = productStats.get(pId) ?? {
        productId: pId,
        name: item.productName,
        nameGu: item.productNameGu || "",
        unit: item.Unit,
        unitGu: item.Unit_gu || "",
        quantitySold: 0,
        revenue: 0,
        orderIds: new Set(),
      };
      entry.quantitySold += item.Quantity;
      entry.revenue = roundMoney(entry.revenue + item.subTotal);
      entry.orderIds.add(oId);
      productStats.set(pId, entry);
    }

    const statusMap = Object.fromEntries(
      ORDER_STATUSES.map((s) => [s, { status: s, count: 0, revenue: 0 }])
    );
    const paymentBreakdown = {
      COD: { count: 0, revenue: 0 },
      ONLINE: { count: 0, revenue: 0 },
    };
    const dailyMap = new Map();

    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let openOrders = 0;
    let grossRevenue = 0;
    let deliveredRevenue = 0;
    let pendingRevenue = 0;
    let totalDeliveryFees = 0;

    const ledger = orders.map((order) => {
      const pay = paymentByOrder.get(String(order._id));
      const method = pay?.paymentMethod === "ONLINE" ? "ONLINE" : "COD";
      const amount = order.totalAmount ?? 0;

      if (statusMap[order.Status]) {
        statusMap[order.Status].count += 1;
        statusMap[order.Status].revenue = roundMoney(
          statusMap[order.Status].revenue + amount
        );
      }

      if (order.Status === "Cancelled") {
        cancelledOrders += 1;
      } else {
        grossRevenue = roundMoney(grossRevenue + amount);
        totalDeliveryFees = roundMoney(
          totalDeliveryFees + (order.deliveryFee ?? 0)
        );
        paymentBreakdown[method].count += 1;
        paymentBreakdown[method].revenue = roundMoney(
          paymentBreakdown[method].revenue + amount
        );

        if (order.Status === "Delivered") {
          deliveredOrders += 1;
          deliveredRevenue = roundMoney(deliveredRevenue + amount);
        } else {
          openOrders += 1;
          pendingRevenue = roundMoney(pendingRevenue + amount);
        }

        const dateKey = new Date(order.createdAt).toISOString().slice(0, 10);
        const dayEntry = dailyMap.get(dateKey) ?? {
          date: dateKey,
          orders: 0,
          revenue: 0,
        };
        dayEntry.orders += 1;
        dayEntry.revenue = roundMoney(dayEntry.revenue + amount);
        dailyMap.set(dateKey, dayEntry);
      }

      return {
        id: String(order._id),
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        customerName:
          order.User_id?.fullName ?? order.shippingAddress?.fullName ?? "Guest",
        customerEmail: order.User_id?.Email ?? "",
        city: order.shippingAddress?.City ?? "",
        state: order.shippingAddress?.State ?? "",
        status: order.Status,
        paymentMethod: method,
        paymentStatus: order.paymentStatus,
        itemCount: itemCountByOrder.get(String(order._id)) ?? 0,
        subtotal: order.subtotal ?? 0,
        deliveryFee: order.deliveryFee ?? 0,
        totalAmount: amount,
      };
    });

    const activeOrdersCount = orders.length - cancelledOrders;
    const averageOrderValue =
      activeOrdersCount > 0 ? roundMoney(grossRevenue / activeOrdersCount) : 0;

    const daily = [...dailyMap.values()].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const topProducts = [...productStats.values()]
      .map((row) => ({
        productId: row.productId,
        name: row.name,
        unit: row.unit,
        quantitySold: row.quantitySold,
        revenue: row.revenue,
        orderCount: row.orderIds.size,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold)
      .slice(0, 15);

    return res.json({
      success: true,
      data: {
        summary: {
          totalOrders: orders.length,
          activeOrders: activeOrdersCount,
          deliveredOrders,
          openOrders,
          cancelledOrders,
          grossRevenue,
          deliveredRevenue,
          pendingRevenue,
          totalDeliveryFees,
          averageOrderValue,
          totalItemsSold,
        },
        statusBreakdown: ORDER_STATUSES.map((s) => statusMap[s]),
        paymentBreakdown,
        daily,
        topProducts,
        orders: ledger,
      },
    });
  } catch (error) {
    return handleOrderError(res, error, "Sales report");
  }
};

// ---------------------------------------------------------------------------
// Cancel and status changes
// ---------------------------------------------------------------------------

// Cancels an order and puts its stock back, in one transaction.
// Returns null if the order is no longer in one of `allowedFrom`.
const cancelAndRestock = (
  orderId,
  allowedFrom,
  { orderPaymentStatus } = {}
) =>
  runInTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};

    const order = await Order.findOneAndUpdate(
      { _id: orderId, Status: { $in: allowedFrom } },
      {
        Status: "Cancelled",
        ...(orderPaymentStatus && { paymentStatus: orderPaymentStatus }),
      },
      { ...sessionOpt, returnDocument: "after" }
    );

    if (!order) return null;

    const items = await Orderitem.find({ Order_id: orderId }).session(
      session ?? null
    );

    for (const item of items) {
      await Product.updateOne(
        { _id: item.Product_id },
        { $inc: { Stock: item.Quantity } },
        sessionOpt
      );
    }

    await Payment.updateOne(
      { Order_id: orderId },
      {
        paymentStatus:
          order.paymentStatus === "Paid" ? "Refunded" : "Failed",
      },
      sessionOpt
    );

    return order;
  });

export const verifyOrderPayment = async (req, res) => {
  try {
    const order = await findAccessibleOrder(req);

    if (String(order.User_id) !== String(req.user._id)) {
      throw new OrderError(403, "You cannot verify payment for this order.");
    }

    if (order.paymentStatus === "Paid") {
      return res.json({
        success: true,
        message: "Payment already verified.",
        data: await buildOrderDto(order),
      });
    }

    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } =
      req.body ?? {};

    if (
      !order.razorpayOrderId ||
      order.razorpayOrderId !== String(razorpayOrderId ?? "").trim()
    ) {
      throw new OrderError(400, "Razorpay order ID mismatch.");
    }

    const isValid = verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!isValid) {
      throw new OrderError(
        400,
        "Payment verification failed. Invalid signature."
      );
    }

    const updated = await runInTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};

      const nextStatus = order.Status === "Pending" ? "Confirmed" : order.Status;

      const updatedOrder = await Order.findByIdAndUpdate(
        order._id,
        {
          paymentStatus: "Paid",
          Status: nextStatus,
        },
        { ...sessionOpt, returnDocument: "after" }
      );

      await Payment.updateOne(
        { Order_id: order._id },
        {
          paymentStatus: "Success",
          transaction_id: String(razorpayPaymentId).trim(),
          paymentDate: new Date(),
        },
        sessionOpt
      );

      return updatedOrder;
    });

    return res.json({
      success: true,
      message: "Payment verified and order confirmed.",
      data: await buildOrderDto(updated.toObject()),
    });
  } catch (error) {
    return handleOrderError(res, error, "Verify payment");
  }
};

export const failOrderPayment = async (req, res) => {
  try {
    const order = await findAccessibleOrder(req);

    if (String(order.User_id) !== String(req.user._id)) {
      throw new OrderError(403, "You cannot update payment for this order.");
    }

    if (order.paymentStatus === "Paid") {
      throw new OrderError(409, "Paid orders cannot be marked as failed.");
    }

    const updated = await cancelAndRestock(order._id, ["Pending"], {
      orderPaymentStatus: "Failed",
    });

    return res.json({
      success: true,
      message: "Unpaid order cancelled and stock restored.",
      data: await buildOrderDto(updated ? updated.toObject() : order),
    });
  } catch (error) {
    return handleOrderError(res, error, "Fail payment");
  }
};

export const cancelOrder = async (req, res) => {
  try {
    const order = await findAccessibleOrder(req);
    const allowedFrom =
      req.user.Role === "Admin" ? ADMIN_CANCELLABLE : CUSTOMER_CANCELLABLE;

    if (!allowedFrom.includes(order.Status)) {
      throw new OrderError(
        409,
        `An order that is ${order.Status.toLowerCase()} cannot be cancelled.`
      );
    }

    const cancelled = await cancelAndRestock(order._id, allowedFrom);

    if (!cancelled) {
      throw new OrderError(409, "This order can no longer be cancelled.");
    }

    return res.json({
      success: true,
      message: "Order cancelled.",
      data: await buildOrderDto(cancelled.toObject(), {
        admin: req.user.Role === "Admin",
      }),
    });
  } catch (error) {
    return handleOrderError(res, error, "Cancel order");
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const status = req.body?.status;

    if (!isObjectId(id)) {
      throw new OrderError(400, "Invalid order ID.");
    }

    if (!ORDER_STATUSES.includes(status)) {
      throw new OrderError(
        400,
        `Status must be one of: ${ORDER_STATUSES.join(", ")}.`
      );
    }

    const order = await Order.findById(id).lean();

    if (!order) {
      throw new OrderError(404, "Order not found.");
    }

    if (!STATUS_TRANSITIONS[order.Status].includes(status)) {
      throw new OrderError(
        409,
        `An order cannot move from ${order.Status} to ${status}.`
      );
    }

    // Delivery proof check: if moving Shipped -> Delivered and an OTP exists,
    // verify the customer's 4-digit Delivery OTP unless admin overrides explicitly.
    if (
      status === "Delivered" &&
      order.deliveryOtp &&
      req.body?.skipOtp !== true
    ) {
      const submittedOtp = String(req.body?.deliveryOtp ?? "").trim();
      if (!submittedOtp) {
        throw new OrderError(
          400,
          "Please enter the customer's 4-digit Delivery OTP to mark this order delivered."
        );
      }
      if (submittedOtp !== order.deliveryOtp) {
        throw new OrderError(
          400,
          "Invalid 4-digit Delivery OTP. Ask the customer for the code shown on their My Orders page."
        );
      }
    }

    let updated;

    if (status === "Cancelled") {
      updated = await cancelAndRestock(order._id, [order.Status]);
    } else {
      updated = await runInTransaction(async (session) => {
        const sessionOpt = session ? { session } : {};
        const now = new Date();
        const changes = { Status: status };

        if (status === "Confirmed") {
          changes.confirmedAt = now;
        } else if (status === "Processing") {
          changes.processingAt = now;
        } else if (status === "Shipped") {
          changes.shippedAt = now;
          changes.deliveryOtp = String(crypto.randomInt(1000, 10000));
          if (typeof req.body?.courierName === "string") {
            changes.courierName = req.body.courierName.trim().slice(0, 80);
          }
          if (typeof req.body?.trackingNumber === "string") {
            changes.trackingNumber = req.body.trackingNumber.trim().slice(0, 80);
          }
        } else if (status === "Delivered") {
          // COD money is collected when the order is delivered.
          changes.paymentStatus = "Paid";
          changes.deliveredAt = now;
          changes.deliveryOtp = null;
        }

        const result = await Order.findOneAndUpdate(
          { _id: order._id, Status: order.Status },
          changes,
          { ...sessionOpt, returnDocument: "after" }
        );

        if (result && status === "Delivered") {
          await Payment.updateOne(
            { Order_id: order._id },
            { paymentStatus: "Success", paymentDate: now },
            sessionOpt
          );
        }

        return result;
      });
    }

    if (!updated) {
      throw new OrderError(
        409,
        "This order was changed by someone else. Please refresh and try again."
      );
    }

    return res.json({
      success: true,
      message: `Order marked as ${status}.`,
      data: await buildOrderDto(updated.toObject(), { admin: true }),
    });
  } catch (error) {
    return handleOrderError(res, error, "Update order status");
  }
};

export const confirmCustomerDelivery = async (req, res) => {
  try {
    const order = await findAccessibleOrder(req);

    if (String(order.User_id) !== String(req.user._id)) {
      throw new OrderError(403, "You cannot confirm delivery for this order.");
    }

    if (order.Status === "Delivered") {
      return res.json({
        success: true,
        message: "Order is already marked as delivered.",
        data: await buildOrderDto(order),
      });
    }

    if (order.Status !== "Shipped") {
      throw new OrderError(
        409,
        "Only shipped orders can be confirmed as received."
      );
    }

    const updated = await runInTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const now = new Date();

      const result = await Order.findOneAndUpdate(
        { _id: order._id, Status: "Shipped" },
        {
          Status: "Delivered",
          paymentStatus: "Paid",
          deliveredAt: now,
          deliveryOtp: null,
        },
        { ...sessionOpt, returnDocument: "after" }
      );

      if (result) {
        await Payment.updateOne(
          { Order_id: order._id },
          { paymentStatus: "Success", paymentDate: now },
          sessionOpt
        );
      }

      return result;
    });

    if (!updated) {
      throw new OrderError(409, "Order status already changed. Please refresh.");
    }

    return res.json({
      success: true,
      message: "Thank you! Delivery confirmed.",
      data: await buildOrderDto(updated.toObject()),
    });
  } catch (error) {
    return handleOrderError(res, error, "Confirm delivery");
  }
};

export const getDriverOrderDetails = async (req, res) => {
  try {
    const order = await resolveOrderFromDriverToken(req.params.token);
    return res.json({
      success: true,
      data: await buildDriverOrderView(order),
    });
  } catch (error) {
    return handleOrderError(res, error, "Fetch driver delivery order");
  }
};

export const verifyDriverDelivery = async (req, res) => {
  try {
    const order = await resolveOrderFromDriverToken(req.params.token);

    if (order.Status === "Delivered") {
      return res.json({
        success: true,
        message: "Order is already marked as delivered.",
        data: await buildDriverOrderView(order),
      });
    }

    if (order.Status !== "Shipped") {
      throw new OrderError(
        409,
        "This order is not currently out for delivery."
      );
    }

    if (order.deliveryOtp) {
      const submittedOtp = String(req.body?.deliveryOtp ?? "").trim();
      if (!submittedOtp) {
        throw new OrderError(
          400,
          "Please enter the 4-digit Delivery OTP provided by the customer."
        );
      }
      if (submittedOtp !== order.deliveryOtp) {
        throw new OrderError(
          400,
          "Invalid 4-digit Delivery OTP. Ask the customer for the code shown on their My Orders page."
        );
      }
    }

    const updated = await runInTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const now = new Date();

      const result = await Order.findOneAndUpdate(
        { _id: order._id, Status: "Shipped" },
        {
          Status: "Delivered",
          paymentStatus: "Paid",
          deliveredAt: now,
          deliveryOtp: null,
        },
        { ...sessionOpt, returnDocument: "after" }
      );

      if (result) {
        await Payment.updateOne(
          { Order_id: order._id },
          { paymentStatus: "Success", paymentDate: now },
          sessionOpt
        );
      }

      return result;
    });

    if (!updated) {
      throw new OrderError(409, "Order status already changed. Please refresh.");
    }

    return res.json({
      success: true,
      message: "Delivery verified and marked as Delivered!",
      data: await buildDriverOrderView(updated.toObject()),
    });
  } catch (error) {
    return handleOrderError(res, error, "Verify driver delivery");
  }
};