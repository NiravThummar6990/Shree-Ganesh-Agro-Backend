import express from "express";

import {
  createCategory,
  getAllCategories,
  getAdminCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
} from "../controllers/category.controller.js";

import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/upload.middleware.js";
import { rejectUnsafeKeys } from "../middlewares/sanitize.middleware.js";

const router = express.Router();

// Public: anyone can view active categories
router.get("/", getAllCategories);
router.get("/admin/all", verifyJWT, verifyAdmin, getAdminCategories);
router.get("/:id", getCategoryById);

// Admin only: create, update, delete
router.post(
  "/",
  verifyJWT,
  verifyAdmin,
  upload.single("Image"),
  rejectUnsafeKeys,
  createCategory
);
router.patch(
  "/:id",
  verifyJWT,
  verifyAdmin,
  upload.single("Image"),
  rejectUnsafeKeys,
  updateCategory
);
router.put(
  "/:id",
  verifyJWT,
  verifyAdmin,
  upload.single("Image"),
  rejectUnsafeKeys,
  updateCategory
);
router.delete("/:id", verifyJWT, verifyAdmin, deleteCategory);

export default router;
