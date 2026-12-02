import Subcategory from "../models/subcategory.model.js";
import Category from "../models/category.model.js";
import Product from "../models/product.model.js";
import { slugify, uniqueSlug } from "../utils/slugify.js";

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const toBool = (value) => value === true || value === "true";

const populateCategory = { path: "Category_id", select: "Name Slug" };

// Create Subcategory (admin)
export const createSubcategory = async (req, res) => {
  try {
    const { Name, Slug, Description, Category_id, isActive } = req.body ?? {};

    if (typeof Name !== "string" || Name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Name is required (minimum 2 characters).",
      });
    }

    if (!isObjectId(Category_id)) {
      return res.status(400).json({
        success: false,
        message: "A valid Category_id is required.",
      });
    }

    if (!(await Category.exists({ _id: Category_id }))) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    const slug =
      typeof Slug === "string" && slugify(Slug)
        ? slugify(Slug)
        : await uniqueSlug(Subcategory, Name, "subcategory");

    const subcategory = await Subcategory.create({
      Name: Name.trim(),
      Slug: slug,
      Description: Description?.trim() || null,
      Category_id,
      isActive: isActive === undefined ? true : toBool(isActive),
    });

    return res.status(201).json({
      success: true,
      message: "Subcategory created successfully.",
      data: subcategory,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A subcategory with this slug already exists.",
      });
    }

    console.error("Create subcategory error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not create subcategory.",
    });
  }
};

// List Subcategories (public). Optional ?category=<slug or id>
export const getAllSubcategories = async (req, res) => {
  try {
    const filter = {};
    const { category } = req.query;

    if (typeof category === "string" && category) {
      if (isObjectId(category)) {
        filter.Category_id = category;
      } else {
        const found = await Category.findOne({
          Slug: category.toLowerCase(),
        }).select("_id");

        if (!found) {
          return res.json({ success: true, count: 0, data: [] });
        }

        filter.Category_id = found._id;
      }
    }

    const subcategories = await Subcategory.find(filter)
      .populate(populateCategory)
      .sort({ Name: 1 });

    return res.json({
      success: true,
      count: subcategories.length,
      data: subcategories,
    });
  } catch (error) {
    console.error("List subcategories error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load subcategories.",
    });
  }
};

// Get one Subcategory (public)
export const getSubcategoryById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategory ID.",
      });
    }

    const subcategory = await Subcategory.findById(req.params.id).populate(
      populateCategory
    );

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: "Subcategory not found.",
      });
    }

    return res.json({ success: true, data: subcategory });
  } catch (error) {
    console.error("Get subcategory error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load subcategory.",
    });
  }
};

// Update Subcategory (admin)
export const updateSubcategory = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategory ID.",
      });
    }

    const body = req.body ?? {};
    const updates = {};

    if (body.Name !== undefined) {
      if (typeof body.Name !== "string" || body.Name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: "Name must be at least 2 characters.",
        });
      }
      updates.Name = body.Name.trim();
    }

    if (body.Slug !== undefined) {
      const slug = slugify(body.Slug);
      if (!slug) {
        return res.status(400).json({
          success: false,
          message: "Slug is not valid.",
        });
      }
      updates.Slug = slug;
    }

    if (body.Description !== undefined) {
      updates.Description = String(body.Description).trim() || null;
    }

    if (body.Category_id !== undefined) {
      if (
        !isObjectId(body.Category_id) ||
        !(await Category.exists({ _id: body.Category_id }))
      ) {
        return res.status(404).json({
          success: false,
          message: "Category not found.",
        });
      }
      updates.Category_id = body.Category_id;
    }

    if (body.isActive !== undefined) {
      updates.isActive = toBool(body.isActive);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nothing to update.",
      });
    }

    const subcategory = await Subcategory.findByIdAndUpdate(
      req.params.id,
      updates,
      { returnDocument: "after", runValidators: true }
    ).populate(populateCategory);

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: "Subcategory not found.",
      });
    }

    return res.json({
      success: true,
      message: "Subcategory updated successfully.",
      data: subcategory,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A subcategory with this slug already exists.",
      });
    }

    console.error("Update subcategory error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not update subcategory.",
    });
  }
};

// Delete Subcategory (admin). Blocked while products still use it.
export const deleteSubcategory = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategory ID.",
      });
    }

    const productCount = await Product.countDocuments({
      Subcategory_id: req.params.id,
    });

    if (productCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete: ${productCount} product(s) use this subcategory.`,
      });
    }

    const subcategory = await Subcategory.findByIdAndDelete(req.params.id);

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: "Subcategory not found.",
      });
    }

    return res.json({
      success: true,
      message: "Subcategory deleted successfully.",
    });
  } catch (error) {
    console.error("Delete subcategory error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not delete subcategory.",
    });
  }
};