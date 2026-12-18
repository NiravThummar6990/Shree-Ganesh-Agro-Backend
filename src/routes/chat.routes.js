import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { chatMessageLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  deleteChat,
  getChatById,
  getChatHistory,
  sendMessage,
} from "../controllers/chat.controller.js";

const router = Router();

router.use(verifyJWT);

router.post("/", chatMessageLimiter, sendMessage);
router.get("/history", getChatHistory);
router.delete("/:chatId", deleteChat);
router.get("/:chatId", getChatById);

export default router;
