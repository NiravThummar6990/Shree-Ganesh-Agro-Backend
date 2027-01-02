import { Router } from "express";

import {
  createOrder,
  getMyOrders,
  getOrder,
  getAllOrders,
  getOrderStats,
  getSalesReport,
  cancelOrder,
  updateOrderStatus,
  verifyOrderPayment,
  failOrderPayment,
  confirmCustomerDelivery,
  getDriverOrderDetails,
  verifyDriverDelivery,
} from "../controllers/order.controller.js";

import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";
import {
  createOrderLimiter,
  driverDeliveryLimiter,
} from "../middlewares/rate-limit.middleware.js";

const router = Router();

// Public token-verified endpoints for transport/delivery drivers (no login needed).
router.get("/driver/:token", getDriverOrderDetails);
router.post(
  "/driver/:token/deliver",
  driverDeliveryLimiter,
  verifyDriverDelivery
);

// Every order route below needs a logged-in user.
router.use(verifyJWT);

router.post("/", createOrderLimiter, createOrder);
router.get("/my", getMyOrders);

// Admin list. Must be before "/:id".
router.get("/admin/all", verifyAdmin, getAllOrders);
router.get("/admin/stats", verifyAdmin, getOrderStats);
router.get("/admin/sales-report", verifyAdmin, getSalesReport);

router.get("/:id", getOrder);
router.post("/:id/verify-payment", verifyOrderPayment);
router.post("/:id/fail-payment", failOrderPayment);
router.post("/:id/confirm-delivery", confirmCustomerDelivery);
router.patch("/:id/cancel", cancelOrder);
router.patch("/:id/status", verifyAdmin, updateOrderStatus);

export default router;