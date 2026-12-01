import Category from "../models/category.model.js";

// Create Category
const createCategory = async (req, res) => {
  try {
    const { Name, Slug, Description, Image, isActive } = req.body;

    if (!Name || !Slug) {
      return res.status(400).json({
        success: false,
        message: "Name and Slug are required",
      });
    }

    const existingCategory = await Category.findOne({
      $or: [{ Name }, { Slug }],
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "Category name or slug already exists",
      });
    }

    const category = await Category.create({
      Name,
      Slug,
      Description,
      Image,
      isActive,
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: category,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get All Categories
const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get Single Category
const getCategoryById = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid category ID",
    });
  }
};

// Update Category
const updateCategory = async (req, res) => {
  try {
    const { Name, Slug, Description, Image, isActive } = req.body;

    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { Name, Slug, Description, Image, isActive },
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message:
        error.code === 11000
          ? "Category name or slug already exists"
          : error.message,
    });
  }
};

// Delete Category
const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid category ID",
    });
  }
};

export {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
};
