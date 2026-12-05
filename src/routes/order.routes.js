import { Router } from "express";

import {
  createOrder,
  getMyOrders,
  getOrder,
  getAllOrders,
  getOrderStats,
  cancelOrder,
  updateOrderStatus,
} from "../controllers/order.controller.js";

import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";
import { createOrderLimiter } from "../middlewares/rate-limit.middleware.js";

const router = Router();

// Every order route needs a logged-in user.
router.use(verifyJWT);

router.post("/", createOrderLimiter, createOrder);
router.get("/my", getMyOrders);

// Admin list. Must be before "/:id".
router.get("/admin/all", verifyAdmin, getAllOrders);
router.get("/admin/stats", verifyAdmin, getOrderStats);

router.get("/:id", getOrder);
router.patch("/:id/cancel", cancelOrder);
router.patch("/:id/status", verifyAdmin, updateOrderStatus);

export default router;