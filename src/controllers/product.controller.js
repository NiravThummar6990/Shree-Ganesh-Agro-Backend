import Product from "../models/product.model.js";
import Category from "../models/category.model.js";
import Subcategory from "../models/subcategory.model.js";
import Brand from "../models/brand.model.js";
import Orderitem from "../models/order-item.model.js";
import Offer from "../models/offer.model.js";
import Review from "../models/review.model.js";
import { uniqueSlug, slugify } from "../utils/slugify.js";
import { uploadImages, deleteImages } from "../utils/imageUpload.js";

const IMAGE_FOLDER = "shree-ganesh-agro/Products";
const MAX_IMAGES = 5;

const populateOptions = [
  {
    path: "Subcategory_id",
    select: "Name Name_gu Slug Category_id",
    populate: { path: "Category_id", select: "Name Name_gu Slug" },
  },
  { path: "Brand_id", select: "Name Slug Logo" },
  {
    path: "Offer_id",
    select: "Title Title_gu discountPercentage startDate endDate isActive",
  },
];

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const toBool = (value) => value === true || value === "true";

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toNumber = (value) =>
  value === "" || value === null || value === undefined
    ? NaN
    : Number(value);

const getTodayUtcDate = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};

const toDateOrNull = (value) => {
  if (value === "" || value === null) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

// Reads and validates the product fields that are present in `body`.
// On create (isCreate = true) the required fields must be present.
const parseProductFields = (body, isCreate) => {
  const data = {};
  const fail = (message) => ({ error: message });

  const need = (key) => isCreate && !has(body, key);

  if (need("Name")) return fail("Name is required.");
  if (has(body, "Name")) {
    const name = typeof body.Name === "string" ? body.Name.trim() : "";
    if (name.length < 2 || name.length > 150) {
      return fail("Name must be between 2 and 150 characters.");
    }
    data.Name = name;
  }

  if (has(body, "Name_gu")) {
    const nameGu = String(body.Name_gu ?? "").trim();
    if (nameGu.length > 150) {
      return fail("Gujarati name must be 150 characters or less.");
    }
    data.Name_gu = nameGu || null;
  }

  if (has(body, "Description")) {
    const description = String(body.Description ?? "").trim();
    if (description.length > 2000) {
      return fail("Description must be 2000 characters or less.");
    }
    data.Description = description || null;
  }

  if (has(body, "Description_gu")) {
    const descriptionGu = String(body.Description_gu ?? "").trim();
    if (descriptionGu.length > 2000) {
      return fail("Gujarati description must be 2000 characters or less.");
    }
    data.Description_gu = descriptionGu || null;
  }

  if (need("Price")) return fail("Price is required.");
  if (has(body, "Price")) {
    const price = toNumber(body.Price);
    if (!Number.isFinite(price) || price < 0) {
      return fail("Price must be a number of 0 or more.");
    }
    data.Price = price;
  }

  if (has(body, "Stock")) {
    const stock = toNumber(body.Stock);
    if (!Number.isInteger(stock) || stock < 0) {
      return fail("Stock must be a whole number of 0 or more.");
    }
    data.Stock = stock;
  } else if (isCreate) {
    data.Stock = 0;
  }

  if (need("Unit")) return fail("Unit is required (for example: 50kg bag).");
  if (has(body, "Unit")) {
    const unit = typeof body.Unit === "string" ? body.Unit.trim() : "";
    if (!unit) return fail("Unit cannot be empty.");
    data.Unit = unit;
  }

  if (has(body, "Unit_gu")) {
    const unitGu = String(body.Unit_gu ?? "").trim();
    if (unitGu.length > 80) {
      return fail("Gujarati unit must be 80 characters or less.");
    }
    data.Unit_gu = unitGu || null;
  }

  if (need("Weight")) return fail("Weight is required.");
  if (has(body, "Weight")) {
    const weight = toNumber(body.Weight);
    if (!Number.isFinite(weight) || weight < 0) {
      return fail("Weight must be a number of 0 or more.");
    }
    data.Weight = weight;
  }

  if (need("gstPercentage")) return fail("gstPercentage is required.");
  if (has(body, "gstPercentage")) {
    const gst = toNumber(body.gstPercentage);
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
      return fail("gstPercentage must be between 0 and 100.");
    }
    data.gstPercentage = gst;
  }

  if (need("lowStockLimit")) return fail("lowStockLimit is required.");
  if (has(body, "lowStockLimit")) {
    const limit = toNumber(body.lowStockLimit);
    if (!Number.isInteger(limit) || limit < 0) {
      return fail("lowStockLimit must be a whole number of 0 or more.");
    }
    data.lowStockLimit = limit;
  }

  if (need("batchNumber")) return fail("batchNumber is required.");
  if (has(body, "batchNumber")) {
    const batch =
      typeof body.batchNumber === "string" ? body.batchNumber.trim() : "";
    if (!batch) return fail("batchNumber cannot be empty.");
    data.batchNumber = batch;
  }

  for (const key of ["manufacturedDate", "expiryDate"]) {
    if (has(body, key)) {
      const date = toDateOrNull(body[key]);
      if (date === undefined) return fail(`${key} is not a valid date.`);
      data[key] = date;
    }
  }

  if (isCreate && !data.manufacturedDate) {
    data.manufacturedDate = getTodayUtcDate();
  }

  if (need("Subcategory_id")) return fail("Subcategory_id is required.");
  if (has(body, "Subcategory_id")) {
    if (!isObjectId(body.Subcategory_id)) {
      return fail("Subcategory_id is not valid.");
    }
    data.Subcategory_id = body.Subcategory_id;
  }

  if (has(body, "Brand_id")) {
    if (body.Brand_id === "" || body.Brand_id === null) {
      data.Brand_id = null;
    } else if (isObjectId(body.Brand_id)) {
      data.Brand_id = body.Brand_id;
    } else {
      return fail("Brand_id is not valid.");
    }
  }

  if (has(body, "Offer_id")) {
    if (body.Offer_id === "" || body.Offer_id === null) {
      data.Offer_id = null;
    } else if (isObjectId(body.Offer_id)) {
      data.Offer_id = body.Offer_id;
    } else {
      return fail("Offer_id is not valid.");
    }
  }

  if (has(body, "isFeatured")) data.isFeatured = toBool(body.isFeatured);
  if (has(body, "isActive")) data.isActive = toBool(body.isActive);

  return { data };
};

// Checks that referenced Subcategory / Brand / Offer really exist.
const checkReferences = async (data) => {
  if (data.Subcategory_id) {
    const sub = await Subcategory.exists({ _id: data.Subcategory_id });
    if (!sub) return "Subcategory not found.";
  }

  if (data.Brand_id) {
    const brand = await Brand.exists({ _id: data.Brand_id });
    if (!brand) return "Brand not found.";
  }

  if (data.Offer_id) {
    const offer = await Offer.exists({ _id: data.Offer_id });
    if (!offer) return "Offer not found.";
  }

  return null;
};

// Resolves optional BrandName text from admin forms into a Brand_id reference.
const resolveBrandFromBody = async (body, data) => {
  if (has(body, "Brand_id") || !has(body, "BrandName")) return;

  const raw = typeof body.BrandName === "string" ? body.BrandName.trim() : "";
  if (!raw) {
    data.Brand_id = null;
    return;
  }

  const name = raw.slice(0, 80);
  const baseSlug = slugify(name);
  let brand =
    (baseSlug ? await Brand.findOne({ Slug: baseSlug }).select("_id") : null) ??
    (await Brand.findOne({
      Name: new RegExp(`^${escapeRegex(name)}$`, "i"),
    }).select("_id"));

  if (!brand) {
    const slug = await uniqueSlug(Brand, name, "brand");
    brand = await Brand.create({ Name: name, Slug: slug, isActive: true });
  }

  data.Brand_id = brand._id;
};

// Fields customers do not need to see. Admins get everything.
const PUBLIC_HIDDEN_FIELDS = "-batchNumber -lowStockLimit -__v";

const attachRatings = async (products) => {
  if (!products || products.length === 0) return products;
  const ids = products.map((p) => p._id);
  const stats = await Review.aggregate([
    { $match: { Product_id: { $in: ids } } },
    {
      $group: {
        _id: "$Product_id",
        averageRating: { $avg: "$Rating" },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const byId = new Map(
    stats.map((row) => [
      String(row._id),
      {
        averageRating: Math.round((row.averageRating ?? 0) * 10) / 10,
        reviewCount: row.reviewCount ?? 0,
      },
    ])
  );

  return products.map((product) => {
    const plain =
      typeof product?.toObject === "function" ? product.toObject() : product;
    const ratingInfo = byId.get(String(plain._id));
    return {
      ...plain,
      averageRating: ratingInfo?.averageRating ?? 0,
      reviewCount: ratingInfo?.reviewCount ?? 0,
    };
  });
};

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { Price: 1 },
  price_desc: { Price: -1 },
  name: { Name: 1 },
  expiry_asc: { expiryDate: 1, Name: 1 },
};

// Shared by the public list and the admin list.
const listProducts =
  ({ admin }) =>
  async (req, res) => {
    try {
      const {
        search,
        category,
        subcategory,
        brand,
        minPrice,
        maxPrice,
        inStock,
        featured,
        sort,
      } = req.query;
      const filter = admin ? {} : { isActive: true };

      const emptyResponse = () =>
        res.json({
          success: true,
          count: 0,
          total: 0,
          page: 1,
          pages: 0,
          data: [],
        });

      if (typeof search === "string" && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim().slice(0, 60)), "i");
        const matchingBrandIds = await Brand.find({
          Name: regex,
          ...(admin ? {} : { isActive: true }),
        }).distinct("_id");
        filter.$or = [
          { Name: regex },
          { Name_gu: regex },
          { Description: regex },
          { Description_gu: regex },
          { Unit: regex },
          { Unit_gu: regex },
          ...(matchingBrandIds.length > 0
            ? [{ Brand_id: { $in: matchingBrandIds } }]
            : []),
        ];
      }

      let allowedSubIds = null;

      if (!admin) {
        const activeCatIds = await Category.find({ isActive: true }).distinct(
          "_id"
        );
        allowedSubIds = await Subcategory.find({
          isActive: true,
          Category_id: { $in: activeCatIds },
        }).distinct("_id");
      }

      if (typeof category === "string" && category) {
        const catFilter = {
          Slug: category.toLowerCase(),
          ...(admin ? {} : { isActive: true }),
        };
        const foundCategory = await Category.findOne(catFilter).select("_id");

        if (!foundCategory) return emptyResponse();

        const catSubIds = await Subcategory.find({
          Category_id: foundCategory._id,
          ...(admin ? {} : { isActive: true }),
        }).distinct("_id");

        allowedSubIds = allowedSubIds
          ? allowedSubIds.filter((id) =>
              catSubIds.some((cid) => String(cid) === String(id))
            )
          : catSubIds;
      }

      if (typeof subcategory === "string" && subcategory) {
        let targetSubId = null;

        if (isObjectId(subcategory)) {
          targetSubId = subcategory;
        } else {
          const foundSub = await Subcategory.findOne({
            Slug: subcategory.toLowerCase(),
            ...(admin ? {} : { isActive: true }),
          }).select("_id");
          targetSubId = foundSub ? String(foundSub._id) : null;
        }

        if (!targetSubId) return emptyResponse();

        if (
          allowedSubIds &&
          !allowedSubIds.some((id) => String(id) === String(targetSubId))
        ) {
          return emptyResponse();
        }

        filter.Subcategory_id = targetSubId;
      } else if (allowedSubIds) {
        filter.Subcategory_id = { $in: allowedSubIds };
      }

      if (featured === "true") filter.isFeatured = true;

      if (typeof brand === "string" && brand.trim()) {
        const rawBrand = brand.trim();
        let targetBrandId = null;

        if (isObjectId(rawBrand)) {
          targetBrandId = rawBrand;
        } else {
          const foundBrand = await Brand.findOne({
            Slug: rawBrand.toLowerCase(),
            ...(admin ? {} : { isActive: true }),
          }).select("_id");
          targetBrandId = foundBrand ? String(foundBrand._id) : null;
        }

        if (!targetBrandId) return emptyResponse();
        filter.Brand_id = targetBrandId;
      }

      const minPriceNum =
        minPrice !== undefined && minPrice !== "" ? Number(minPrice) : NaN;
      const maxPriceNum =
        maxPrice !== undefined && maxPrice !== "" ? Number(maxPrice) : NaN;

      if (
        (Number.isFinite(minPriceNum) && minPriceNum >= 0) ||
        (Number.isFinite(maxPriceNum) && maxPriceNum >= 0)
      ) {
        filter.Price = {
          ...(Number.isFinite(minPriceNum) && minPriceNum >= 0
            ? { $gte: minPriceNum }
            : {}),
          ...(Number.isFinite(maxPriceNum) && maxPriceNum >= 0
            ? { $lte: maxPriceNum }
            : {}),
        };
      }

      if (inStock === "true") {
        filter.Stock = { $gt: 0 };
      }

      if (admin && ["true", "false"].includes(req.query.active)) {
        filter.isActive = req.query.active === "true";
      }

      if (admin && req.query.lowStock === "true") {
        filter.$expr = { $lte: ["$Stock", "$lowStockLimit"] };
      }

      if (admin && typeof req.query.expiry === "string" && req.query.expiry) {
        const rawExpiry = req.query.expiry.trim();
        const parsedDays = Number(req.query.expiryDays);
        const windowDays =
          Number.isFinite(parsedDays) && parsedDays > 0
            ? Math.min(Math.floor(parsedDays), 365)
            : 30;
        const todayUtc = getTodayUtcDate();
        const cutoffUtc = new Date(
          todayUtc.getTime() + windowDays * 86_400_000
        );

        if (rawExpiry === "expired") {
          filter.expiryDate = { $ne: null, $lt: todayUtc };
        } else if (rawExpiry === "soon") {
          filter.expiryDate = { $ne: null, $gte: todayUtc, $lte: cutoffUtc };
        } else if (rawExpiry === "alerts") {
          filter.expiryDate = { $ne: null, $lte: cutoffUtc };
        } else if (rawExpiry === "has_expiry") {
          filter.expiryDate = { $ne: null };
        }
      }

      const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
      const limit = Math.min(
        Math.max(parseInt(req.query.limit, 10) || 12, 1),
        50
      );

      if (sort === "bestselling" && !admin) {
        const [matchingProducts, salesRows] = await Promise.all([
          Product.find(filter)
            .select(PUBLIC_HIDDEN_FIELDS)
            .populate(populateOptions)
            .lean(),
          Orderitem.aggregate([
            {
              $lookup: {
                from: "orders",
                localField: "Order_id",
                foreignField: "_id",
                as: "order",
              },
            },
            { $unwind: "$order" },
            { $match: { "order.Status": { $ne: "Cancelled" } } },
            {
              $group: {
                _id: "$Product_id",
                soldCount: { $sum: "$Quantity" },
              },
            },
          ]),
        ]);

        const soldById = new Map(
          salesRows.map((row) => [String(row._id), row.soldCount])
        );

        const ranked = matchingProducts
          .map((item) => ({
            ...item,
            soldCount: soldById.get(String(item._id)) ?? 0,
          }))
          .sort((a, b) => {
            if (b.soldCount !== a.soldCount) return b.soldCount - a.soldCount;
            if (Boolean(b.isFeatured) !== Boolean(a.isFeatured)) {
              return b.isFeatured ? 1 : -1;
            }
            return (
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          });

        const total = ranked.length;
        const paged = ranked.slice((page - 1) * limit, page * limit);
        const withRatings = await attachRatings(paged);

        return res.json({
          success: true,
          count: withRatings.length,
          total,
          page,
          pages: Math.ceil(total / limit),
          data: withRatings,
        });
      }

      if (sort === "rating" && !admin) {
        const matchingProducts = await Product.find(filter)
          .select(PUBLIC_HIDDEN_FIELDS)
          .populate(populateOptions)
          .lean();

        const enriched = await attachRatings(matchingProducts);
        enriched.sort((a, b) => {
          if ((b.averageRating ?? 0) !== (a.averageRating ?? 0)) {
            return (b.averageRating ?? 0) - (a.averageRating ?? 0);
          }
          if ((b.reviewCount ?? 0) !== (a.reviewCount ?? 0)) {
            return (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
          }
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });

        const total = enriched.length;
        const paged = enriched.slice((page - 1) * limit, page * limit);

        return res.json({
          success: true,
          count: paged.length,
          total,
          page,
          pages: Math.ceil(total / limit),
          data: paged,
        });
      }

      const sortOption =
        typeof sort === "string" && Object.hasOwn(SORTS, sort)
          ? SORTS[sort]
          : SORTS.newest;

      const [products, total] = await Promise.all([
        Product.find(filter)
          .select(admin ? "-__v" : PUBLIC_HIDDEN_FIELDS)
          .populate(populateOptions)
          .sort(sortOption)
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Product.countDocuments(filter),
      ]);

      const data = admin ? products : await attachRatings(products);

      return res.json({
        success: true,
        count: data.length,
        total,
        page,
        pages: Math.ceil(total / limit),
        data,
      });
    } catch (error) {
      console.error("List products error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Could not load products.",
      });
    }
  };

export const getProducts = listProducts({ admin: false });
export const getAdminProducts = listProducts({ admin: true });

export const getPublicBrands = async (req, res) => {
  try {
    const brands = await Brand.find({ isActive: true })
      .select("_id Name Slug Logo")
      .sort({ Name: 1 })
      .lean();

    return res.json({ success: true, data: brands });
  } catch (error) {
    console.error("Get brands error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load brands.",
    });
  }
};

// Get one product by id or slug (public)
export const getProduct = async (req, res) => {
  try {
    const { idOrSlug } = req.params;

    const query = isObjectId(idOrSlug)
      ? { _id: idOrSlug }
      : { Slug: idOrSlug.toLowerCase() };

    const product = await Product.findOne({
      ...query,
      isActive: true,
    })
      .select(PUBLIC_HIDDEN_FIELDS)
      .populate([
        {
          path: "Subcategory_id",
          select: "Name Name_gu Slug isActive Category_id",
          populate: {
            path: "Category_id",
            select: "Name Name_gu Slug isActive",
          },
        },
        { path: "Brand_id", select: "Name Slug Logo" },
        {
          path: "Offer_id",
          select: "Title Title_gu discountPercentage startDate endDate isActive",
        },
      ])
      .lean();

    if (
      !product ||
      !product.Subcategory_id?.isActive ||
      !product.Subcategory_id?.Category_id?.isActive
    ) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const [enriched] = await attachRatings([product]);

    return res.json({ success: true, data: enriched });
  } catch (error) {
    console.error("Get product error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load product.",
    });
  }
};

// Get one product by id, active or not (admin)
export const getAdminProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const product = await Product.findById(id)
      .select("-__v")
      .populate(populateOptions)
      .lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const [enriched] = await attachRatings([product]);

    return res.json({ success: true, data: enriched });
  } catch (error) {
    console.error("Get admin product error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load product.",
    });
  }
};

// Create product (admin). multipart/form-data, images in field "Images".
export const createProduct = async (req, res) => {
  let uploaded = [];

  try {
    const body = req.body ?? {};
    const { data, error } = parseProductFields(body, true);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    if (data.manufacturedDate && data.expiryDate) {
      if (data.expiryDate < data.manufacturedDate) {
        return res.status(400).json({
          success: false,
          message: "expiryDate cannot be before manufacturedDate.",
        });
      }
    }

    await resolveBrandFromBody(body, data);

    const referenceError = await checkReferences(data);
    if (referenceError) {
      return res.status(404).json({
        success: false,
        message: referenceError,
      });
    }

    data.Slug =
      typeof body.Slug === "string" && slugify(body.Slug)
        ? slugify(body.Slug)
        : await uniqueSlug(Product, data.Name, "product");

    if (req.files?.length) {
      uploaded = await uploadImages(req.files, IMAGE_FOLDER);
      data.Images = uploaded;
    }

    const product = await Product.create(data);
    await product.populate(populateOptions);

    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      data: product,
    });
  } catch (error) {
    // The product was not saved, so remove the images that were uploaded.
    await deleteImages(uploaded.map((image) => image.public_id));

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A product with this slug already exists.",
      });
    }

    console.error("Create product error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not create product.",
    });
  }
};

// Update product (admin). Only the fields that are sent are changed.
//  - new images in field "Images" are added
//  - removeImages = JSON array / comma list of public_id to delete
export const updateProduct = async (req, res) => {
  let uploaded = [];

  try {
    const { id } = req.params;

    if (!isObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const body = req.body ?? {};
    const { data, error } = parseProductFields(body, false);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    await resolveBrandFromBody(body, data);

    const referenceError = await checkReferences(data);
    if (referenceError) {
      return res.status(404).json({
        success: false,
        message: referenceError,
      });
    }

    const manufactured =
      data.manufacturedDate !== undefined
        ? data.manufacturedDate
        : product.manufacturedDate;
    const expiry =
      data.expiryDate !== undefined ? data.expiryDate : product.expiryDate;

    if (manufactured && expiry && expiry < manufactured) {
      return res.status(400).json({
        success: false,
        message: "expiryDate cannot be before manufacturedDate.",
      });
    }

    if (has(body, "Slug")) {
      const slug = slugify(String(body.Slug));
      if (!slug) {
        return res.status(400).json({
          success: false,
          message: "Slug is not valid.",
        });
      }
      data.Slug = slug;
    }

    // Which existing images should be removed?
    let removeIds = [];
    if (has(body, "removeImages")) {
      const raw = body.removeImages;
      if (Array.isArray(raw)) {
        removeIds = raw;
      } else if (typeof raw === "string" && raw.trim()) {
        try {
          const parsed = JSON.parse(raw);
          removeIds = Array.isArray(parsed) ? parsed : [String(parsed)];
        } catch {
          removeIds = raw.split(",").map((value) => value.trim());
        }
      }
    }

    const toRemove = product.Images.filter((image) =>
      removeIds.includes(image.public_id)
    );
    const kept = product.Images.filter(
      (image) => !removeIds.includes(image.public_id)
    );
    const newFiles = req.files ?? [];

    if (kept.length + newFiles.length > MAX_IMAGES) {
      return res.status(400).json({
        success: false,
        message: `A product can have at most ${MAX_IMAGES} images.`,
      });
    }

    if (newFiles.length) {
      uploaded = await uploadImages(newFiles, IMAGE_FOLDER);
    }

    if (newFiles.length || toRemove.length) {
      data.Images = [...kept.map((image) => image.toObject()), ...uploaded];
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nothing to update.",
      });
    }

    product.set(data);
    await product.save();

    // Old images are deleted only after the product is saved.
    await deleteImages(toRemove.map((image) => image.public_id));

    await product.populate(populateOptions);

    return res.json({
      success: true,
      message: "Product updated successfully.",
      data: product,
    });
  } catch (error) {
    await deleteImages(uploaded.map((image) => image.public_id));

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A product with this slug already exists.",
      });
    }

    console.error("Update product error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not update product.",
    });
  }
};

// Delete product (admin) and its Cloudinary images.
export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    // Old orders point to this product. Deleting it would break that history,
    // so a product that was ever ordered can only be made inactive.
    if (await Orderitem.exists({ Product_id: id })) {
      return res.status(409).json({
        success: false,
        message:
          "This product is part of existing orders, so it cannot be deleted. Set it to inactive instead.",
      });
    }

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    await deleteImages(product.Images.map((image) => image.public_id));

    return res.json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    console.error("Delete product error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not delete product.",
    });
  }
};