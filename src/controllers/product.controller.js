import Product from "../models/product.model.js";
import Category from "../models/category.model.js";
import Subcategory from "../models/subcategory.model.js";
import Brand from "../models/brand.model.js";
import Orderitem from "../models/orderitem.model.js";
// Registers the "Offer" model. Product.Offer_id is populated below, and
// Mongoose can only populate models that have been imported somewhere.
import "../models/offer.model.js";
import { uniqueSlug, slugify } from "../utils/slugify.js";
import { uploadImages, deleteImages } from "../utils/imageUpload.js";

const IMAGE_FOLDER = "shree-ganesh-agro/Products";
const MAX_IMAGES = 5;

const populateOptions = [
  {
    path: "Subcategory_id",
    select: "Name Slug Category_id",
    populate: { path: "Category_id", select: "Name Slug" },
  },
  { path: "Brand_id", select: "Name Slug Logo" },
  {
    path: "Offer_id",
    select: "Title discountPercentage startDate endDate isActive",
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

  if (has(body, "Description")) {
    const description = String(body.Description ?? "").trim();
    if (description.length > 2000) {
      return fail("Description must be 2000 characters or less.");
    }
    data.Description = description || null;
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

  if (has(body, "isFeatured")) data.isFeatured = toBool(body.isFeatured);
  if (has(body, "isActive")) data.isActive = toBool(body.isActive);

  return { data };
};

// Checks that referenced Subcategory / Brand really exist.
const checkReferences = async (data) => {
  if (data.Subcategory_id) {
    const sub = await Subcategory.exists({ _id: data.Subcategory_id });
    if (!sub) return "Subcategory not found.";
  }

  if (data.Brand_id) {
    const brand = await Brand.exists({ _id: data.Brand_id });
    if (!brand) return "Brand not found.";
  }

  return null;
};

// Fields customers do not need to see. Admins get everything.
const PUBLIC_HIDDEN_FIELDS = "-batchNumber -lowStockLimit -__v";

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { Price: 1 },
  price_desc: { Price: -1 },
  name: { Name: 1 },
};

// Shared by the public list and the admin list.
const listProducts =
  ({ admin }) =>
  async (req, res) => {
    try {
      const { search, category, subcategory, featured, sort } = req.query;
      const filter = admin ? {} : { isActive: true };

      if (typeof search === "string" && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim().slice(0, 60)), "i");
        filter.$or = [{ Name: regex }, { Description: regex }];
      }

      if (typeof category === "string" && category) {
        const foundCategory = await Category.findOne({
          Slug: category.toLowerCase(),
        }).select("_id");

        if (!foundCategory) {
          return res.json({
            success: true,
            count: 0,
            total: 0,
            page: 1,
            pages: 0,
            data: [],
          });
        }

        const subIds = await Subcategory.find({
          Category_id: foundCategory._id,
        }).distinct("_id");

        filter.Subcategory_id = { $in: subIds };
      }

      if (typeof subcategory === "string" && subcategory) {
        if (isObjectId(subcategory)) {
          filter.Subcategory_id = subcategory;
        } else {
          const foundSub = await Subcategory.findOne({
            Slug: subcategory.toLowerCase(),
          }).select("_id");

          filter.Subcategory_id = foundSub ? foundSub._id : null;
        }
      }

      if (featured === "true") filter.isFeatured = true;

      if (admin && ["true", "false"].includes(req.query.active)) {
        filter.isActive = req.query.active === "true";
      }

      if (admin && req.query.lowStock === "true") {
        filter.$expr = { $lte: ["$Stock", "$lowStockLimit"] };
      }

      const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
      const limit = Math.min(
        Math.max(parseInt(req.query.limit, 10) || 12, 1),
        50
      );

      const [products, total] = await Promise.all([
        Product.find(filter)
          .select(admin ? "-__v" : PUBLIC_HIDDEN_FIELDS)
          .populate(populateOptions)
          .sort(SORTS[sort] ?? SORTS.newest)
          .skip((page - 1) * limit)
          .limit(limit),
        Product.countDocuments(filter),
      ]);

      return res.json({
        success: true,
        count: products.length,
        total,
        page,
        pages: Math.ceil(total / limit),
        data: products,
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
      .populate(populateOptions);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.json({ success: true, data: product });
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
      .populate(populateOptions);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.json({ success: true, data: product });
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