import express from "express";

import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
} from "../controllers/category.controller.js";

import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Public: anyone can view categories (needed for the products page)
router.get("/", getAllCategories);
router.get("/:id", getCategoryById);

// Admin only: create, update, delete
router.post("/", verifyJWT, verifyAdmin, createCategory);
router.put("/:id", verifyJWT, verifyAdmin, updateCategory);
router.delete("/:id", verifyJWT, verifyAdmin, deleteCategory);

export default router;