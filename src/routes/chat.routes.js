import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { chatMessageLimiter } from "../middlewares/rate-limit.middleware.js";
import upload from "../middlewares/upload.middleware.js";
import {
  deleteChat,
  getChatById,
  getChatHistory,
  sendMessage,
} from "../controllers/chat.controller.js";

const router = Router();

const optionalImageUpload = (req, res, next) => {
  if (req.is("multipart/form-data")) {
    return upload.single("image")(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || "Invalid crop photo upload.",
        });
      }
      return next();
    });
  }
  return next();
};

router.use(verifyJWT);

router.post("/", chatMessageLimiter, optionalImageUpload, sendMessage);
router.get("/history", getChatHistory);
router.delete("/:chatId", deleteChat);
router.get("/:chatId", getChatById);

export default router;
