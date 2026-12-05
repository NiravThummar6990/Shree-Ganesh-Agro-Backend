import Category from "../models/category.model.js";
import Subcategory from "../models/subcategory.model.js";
import { slugify, uniqueSlug } from "../utils/slugify.js";

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const toBool = (value) => value === true || value === "true";

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const serverError = (res, context, error, message) => {
  console.error(`${context} error:`, error.message);
  return fail(res, 500, message);
};

// Only { url, public_id } made of text is accepted for the image.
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

// Validates the fields that are present in `body`.
// Returns { data } or { error }.
const parseCategoryFields = (body, isCreate) => {
  const data = {};

  if (isCreate || body.Name !== undefined) {
    const name = typeof body.Name === "string" ? body.Name.trim() : "";

    if (name.length < 2 || name.length > 80) {
      return { error: "Name must be between 2 and 80 characters." };
    }

    data.Name = name;
  }

  if (body.Description !== undefined) {
    if (typeof body.Description !== "string" || body.Description.length > 500) {
      return { error: "Description must be text of 500 characters or less." };
    }

    data.Description = body.Description.trim() || null;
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
  try {
    const body = req.body ?? {};
    const { data, error } = parseCategoryFields(body, true);

    if (error) return fail(res, 400, error);

    data.Slug =
      typeof body.Slug === "string" && slugify(body.Slug)
        ? slugify(body.Slug)
        : await uniqueSlug(Category, data.Name, "category");

    const category = await Category.create(data);

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      data: category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return fail(res, 409, "A category with this name or slug already exists.");
    }

    return serverError(res, "Create category", error, "Could not create category.");
  }
};

// List categories (public)
export const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ Name: 1 });

    return res.json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    return serverError(res, "List categories", error, "Could not load categories.");
  }
};

// Get one category (public)
export const getCategoryById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, "Invalid category ID.");
    }

    const category = await Category.findById(req.params.id);

    if (!category) return fail(res, 404, "Category not found.");

    return res.json({ success: true, data: category });
  } catch (error) {
    return serverError(res, "Get category", error, "Could not load category.");
  }
};

// Update category (admin). Only the fields that are sent are changed.
export const updateCategory = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, "Invalid category ID.");
    }

    const body = req.body ?? {};
    const { data, error } = parseCategoryFields(body, false);

    if (error) return fail(res, 400, error);

    if (body.Slug !== undefined) {
      const slug = typeof body.Slug === "string" ? slugify(body.Slug) : "";

      if (!slug) return fail(res, 400, "Slug is not valid.");

      data.Slug = slug;
    }

    if (Object.keys(data).length === 0) {
      return fail(res, 400, "Nothing to update.");
    }

    const category = await Category.findByIdAndUpdate(req.params.id, data, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!category) return fail(res, 404, "Category not found.");

    return res.json({
      success: true,
      message: "Category updated successfully.",
      data: category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return fail(res, 409, "A category with this name or slug already exists.");
    }

    return serverError(res, "Update category", error, "Could not update category.");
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

    return res.json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    return serverError(res, "Delete category", error, "Could not delete category.");
  }
};