import { Router } from "express";

import {
  createSubcategory,
  getAllSubcategories,
  getSubcategoryById,
  updateSubcategory,
  deleteSubcategory,
} from "../controllers/subcategory.controller.js";

import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";

const router = Router();

// Public
router.get("/", getAllSubcategories);
router.get("/:id", getSubcategoryById);

// Admin only
router.post("/", verifyJWT, verifyAdmin, createSubcategory);
router.patch("/:id", verifyJWT, verifyAdmin, updateSubcategory);
router.delete("/:id", verifyJWT, verifyAdmin, deleteSubcategory);

export default router;
