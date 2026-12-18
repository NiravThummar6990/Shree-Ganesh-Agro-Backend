import { Router } from "express";
import {
  getAdminContactMessages,
  submitContactMessage,
  updateContactStatus,
} from "../controllers/contact.controller.js";
import { verifyAdmin, verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.post("/", submitContactMessage);
router.get("/admin/all", verifyJWT, verifyAdmin, getAdminContactMessages);
router.patch("/admin/:id", verifyJWT, verifyAdmin, updateContactStatus);

export default router;
