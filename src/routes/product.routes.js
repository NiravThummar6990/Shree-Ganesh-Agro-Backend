import { Router } from "express";
import upload from "../middlewares/upload.middleware.js";
import { rejectUnsafeKeys } from "../middlewares/sanitize.middleware.js";

import {
  getProducts,
  getPublicBrands,
  getAdminProducts,
  getAdminProduct,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/product.controller.js";

import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";

const router = Router();

// Public
router.get("/", getProducts);
router.get("/brands", getPublicBrands);

// Admin list (includes inactive products). Must be before "/:idOrSlug".
router.get("/admin/all", verifyJWT, verifyAdmin, getAdminProducts);
router.get("/admin/:id", verifyJWT, verifyAdmin, getAdminProduct);

router.get("/:idOrSlug", getProduct);

// Admin only. Images are sent in the "Images" field (max 5 files).
router.post(
  "/",
  verifyJWT,
  verifyAdmin,
  upload.array("Images", 5),
  rejectUnsafeKeys,
  createProduct
);
router.patch(
  "/:id",
  verifyJWT,
  verifyAdmin,
  upload.array("Images", 5),
  rejectUnsafeKeys,
  updateProduct
);
router.delete("/:id", verifyJWT, verifyAdmin, deleteProduct);

export default router;
