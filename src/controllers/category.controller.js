import Category from "../models/category.model.js";
import Subcategory from "../models/subcategory.model.js";
import { slugify, uniqueSlug } from "../utils/slugify.js";
import { deleteImages, uploadImages } from "../utils/imageUpload.js";

const IMAGE_FOLDER = "shree-ganesh-agro/Categories";

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const toBool = (value) => value === true || value === "true";

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const serverError = (res, context, error, message) => {
  console.error(`${context} error:`, error.message);
  return fail(res, 500, message);
};

// Only { url, public_id } made of text is accepted for JSON image payloads.
const readImage = (value) => {
  if (
    value === null ||
    typeof value !== "object" ||
    typeof value.url !== "string" ||
    typeof value.public_id !== "string" ||
    value.url.length > 500 ||
    value.public_id.length > 200
  ) {
    return null;
  }

  return { url: value.url, public_id: value.public_id };
};

const parseCategoryFields = (body, isCreate) => {
  const data = {};

  if (isCreate || body.Name !== undefined) {
    const name = typeof body.Name === "string" ? body.Name.trim() : "";

    if (name.length < 2 || name.length > 80) {
      return { error: "Name must be between 2 and 80 characters." };
    }

    data.Name = name;
  }

  if (body.Name_gu !== undefined) {
    if (body.Name_gu === null) {
      data.Name_gu = null;
    } else if (
      typeof body.Name_gu !== "string" ||
      body.Name_gu.trim().length > 100
    ) {
      return { error: "Gujarati name must be text of 100 characters or less." };
    } else {
      data.Name_gu = body.Name_gu.trim() || null;
    }
  }

  if (body.Description !== undefined) {
    if (body.Description === null) {
      data.Description = null;
    } else if (
      typeof body.Description !== "string" ||
      body.Description.length > 500
    ) {
      return { error: "Description must be text of 500 characters or less." };
    } else {
      data.Description = body.Description.trim() || null;
    }
  }

  if (body.Description_gu !== undefined) {
    if (body.Description_gu === null) {
      data.Description_gu = null;
    } else if (
      typeof body.Description_gu !== "string" ||
      body.Description_gu.length > 500
    ) {
      return {
        error: "Gujarati description must be text of 500 characters or less.",
      };
    } else {
      data.Description_gu = body.Description_gu.trim() || null;
    }
  }

  if (body.Image !== undefined) {
    const image = readImage(body.Image);

    if (!image) {
      return { error: "Image must contain a url and a public_id (text)." };
    }

    data.Image = image;
  }

  if (body.isActive !== undefined) {
    data.isActive = toBool(body.isActive);
  }

  return { data };
};

// Create category (admin)
export const createCategory = async (req, res) => {
  let uploaded = [];

  try {
    const body = req.body ?? {};
    const { data, error } = parseCategoryFields(body, true);

    if (error) return fail(res, 400, error);

    data.Slug =
      typeof body.Slug === "string" && slugify(body.Slug)
        ? slugify(body.Slug)
        : await uniqueSlug(Category, data.Name, "category");

    if (req.file) {
      uploaded = await uploadImages([req.file], IMAGE_FOLDER);
      data.Image = uploaded[0];
    }

    const category = await Category.create(data);

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      data: category,
    });
  } catch (error) {
    await deleteImages(uploaded.map((img) => img.public_id));

    if (error.code === 11000) {
      return fail(res, 409, "A category with this name or slug already exists.");
    }

    return serverError(
      res,
      "Create category",
      error,
      "Could not create category."
    );
  }
};

// List active categories (public)
export const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({
      Name: 1,
    });

    return res.json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    return serverError(
      res,
      "List categories",
      error,
      "Could not load categories."
    );
  }
};

// List all categories with subcategory counts (admin)
export const getAdminCategories = async (req, res) => {
  try {
    const [categories, subCounts] = await Promise.all([
      Category.find().sort({ Name: 1 }).lean(),
      Subcategory.aggregate([
        { $group: { _id: "$Category_id", count: { $sum: 1 } } },
      ]),
    ]);

    const countByCat = new Map(
      subCounts.map((row) => [String(row._id), row.count])
    );

    const data = categories.map((cat) => ({
      ...cat,
      subcategoryCount: countByCat.get(String(cat._id)) ?? 0,
    }));

    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    return serverError(
      res,
      "List admin categories",
      error,
      "Could not load categories."
    );
  }
};

// Get one active category (public)
export const getCategoryById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, "Invalid category ID.");
    }

    const category = await Category.findOne({
      _id: req.params.id,
      isActive: true,
    });

    if (!category) return fail(res, 404, "Category not found.");

    return res.json({ success: true, data: category });
  } catch (error) {
    return serverError(res, "Get category", error, "Could not load category.");
  }
};

// Update category (admin)
export const updateCategory = async (req, res) => {
  let uploaded = [];

  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, "Invalid category ID.");
    }

    const existing = await Category.findById(req.params.id);
    if (!existing) return fail(res, 404, "Category not found.");

    const body = req.body ?? {};
    const { data, error } = parseCategoryFields(body, false);

    if (error) return fail(res, 400, error);

    if (body.Slug !== undefined) {
      const slug = typeof body.Slug === "string" ? slugify(body.Slug) : "";

      if (!slug) return fail(res, 400, "Slug is not valid.");

      data.Slug = slug;
    }

    const oldPublicId = existing.Image?.public_id;

    if (req.file) {
      uploaded = await uploadImages([req.file], IMAGE_FOLDER);
      data.Image = uploaded[0];
    } else if (body.removeImage === "true" || body.removeImage === true) {
      data.Image = { url: "", public_id: "" };
    }

    if (Object.keys(data).length === 0) {
      return fail(res, 400, "Nothing to update.");
    }

    const category = await Category.findByIdAndUpdate(req.params.id, data, {
      returnDocument: "after",
      runValidators: true,
    });

    if (
      oldPublicId &&
      (uploaded.length > 0 || body.removeImage === "true" || body.removeImage === true)
    ) {
      await deleteImages([oldPublicId]);
    }

    return res.json({
      success: true,
      message: "Category updated successfully.",
      data: category,
    });
  } catch (error) {
    await deleteImages(uploaded.map((img) => img.public_id));

    if (error.code === 11000) {
      return fail(res, 409, "A category with this name or slug already exists.");
    }

    return serverError(
      res,
      "Update category",
      error,
      "Could not update category."
    );
  }
};

// Delete category (admin). Blocked while subcategories still belong to it.
export const deleteCategory = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, "Invalid category ID.");
    }

    const subcategoryCount = await Subcategory.countDocuments({
      Category_id: req.params.id,
    });

    if (subcategoryCount > 0) {
      return fail(
        res,
        409,
        `Cannot delete: ${subcategoryCount} subcategory(ies) belong to this category.`
      );
    }

    const category = await Category.findByIdAndDelete(req.params.id);

    if (!category) return fail(res, 404, "Category not found.");

    if (category.Image?.public_id) {
      await deleteImages([category.Image.public_id]);
    }

    return res.json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    return serverError(
      res,
      "Delete category",
      error,
      "Could not delete category."
    );
  }
};
