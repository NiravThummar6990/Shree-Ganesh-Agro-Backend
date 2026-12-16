import { Router } from "express";
import mongoose from "mongoose";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { chatMessageLimiter } from "../middlewares/rate-limit.middleware.js";
import Chat from "../models/chatmodel.js";

const router = Router();

const OLLAMA_URL = (
  process.env.OLLAMA_URL || "http://localhost:11434"
).replace(/\/$/, "");
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";

const MAX_QUESTION_LENGTH = 2000;
const MAX_MESSAGES_PER_CHAT = 200;
// Only the latest messages are sent to the model. Sending the whole history
// makes every answer slower and slower.
const HISTORY_WINDOW = 12;
const OLLAMA_TIMEOUT_MS = 60_000;

router.use(verifyJWT);

// POST: Send message and get AI response
router.post("/", chatMessageLimiter, async (req, res) => {
  try {
    const userId = req.user?._id;
    const { question, chatId } = req.body ?? {};

    if (!userId) {
      return res.status(401).json({
        message: "Please login first.",
      });
    }

    if (typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        message: "Question is required.",
      });
    }

    if (question.trim().length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({
        message: `Question must be ${MAX_QUESTION_LENGTH} characters or less.`,
      });
    }

    let chat;

    if (chatId) {
      if (typeof chatId !== "string" || !mongoose.isValidObjectId(chatId)) {
        return res.status(400).json({
          message: "Invalid chat ID.",
        });
      }

      chat = await Chat.findOne({ _id: chatId, userId });

      if (!chat) {
        return res.status(404).json({
          message: "Chat not found.",
        });
      }
    } else {
      chat = new Chat({
        userId,
        title: question.trim().slice(0, 60),
        messages: [],
      });
    }

    if (chat.messages.length >= MAX_MESSAGES_PER_CHAT) {
      return res.status(409).json({
        message: "This conversation is too long. Please start a new chat.",
      });
    }

    chat.messages.push({
      role: "user",
      content: question.trim(),
    });

    const ollamaResponse = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        messages: [
          {
            role: "system",
            content:
              "You are a helpful assistant. Reply in the same language as the user.",
          },
          ...chat.messages.slice(-HISTORY_WINDOW).map((message) => ({
            role: message.role,
            content: message.content,
          })),
        ],
      }),
    });

    if (!ollamaResponse.ok) {
      const details = await ollamaResponse.text();

      console.error("Ollama error:", details);

      return res.status(502).json({
        message: "The AI assistant is not available right now.",
      });
    }

    const aiData = await ollamaResponse.json();
    const answer = aiData.message?.content;

    if (!answer) {
      return res.status(502).json({
        message: "AI returned an empty response.",
      });
    }

    chat.messages.push({
      role: "assistant",
      content: answer,
    });

    await chat.save();

    return res.status(200).json({
      chatId: chat._id,
      answer,
      chat,
    });
  } catch (error) {
    if (error?.name === "TimeoutError") {
      return res.status(504).json({
        message: "The AI took too long to answer. Please try again.",
      });
    }

    // Ollama (the AI server) is not reachable: for example on a hosting
    // service that does not run it.
    if (error?.cause?.code === "ECONNREFUSED" || error?.message === "fetch failed") {
      return res.status(503).json({
        message: "The AI assistant is not available right now.",
      });
    }

    console.error("Send chat error:", error);

    return res.status(500).json({
      message: "Unable to process chat message.",
    });
  }
});

// GET: Load chat history
router.get("/history", async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        message: "Please login first.",
      });
    }

    const chats = await Chat.find({ userId })
      .select("title updatedAt")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({ chats });
  } catch (error) {
    console.error("Chat history error:", error);

    return res.status(500).json({
      message: "Unable to load chat history.",
    });
  }
});

// DELETE: Delete one conversation
router.delete("/:chatId", async (req, res) => {
  try {
    const userId = req.user?._id;
    const { chatId } = req.params;

    if (!userId) {
      return res.status(401).json({
        message: "Please login first.",
      });
    }

    if (!mongoose.isValidObjectId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    const deletedChat = await Chat.findOneAndDelete({
      _id: chatId,
      userId,
    });

    if (!deletedChat) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    return res.status(200).json({
      message: "Chat deleted successfully.",
      chatId,
    });
  } catch (error) {
    console.error("Delete chat error:", error);

    return res.status(500).json({
      message: "Unable to delete chat.",
    });
  }
});

// GET: Load one conversation and its messages
router.get("/:chatId", async (req, res) => {
  try {
    const userId = req.user?._id;
    const { chatId } = req.params;

    if (!userId) {
      return res.status(401).json({
        message: "Please login first.",
      });
    }

    if (!mongoose.isValidObjectId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      userId,
    }).lean();

    if (!chat) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    return res.status(200).json(chat);
  } catch (error) {
    console.error("Load chat error:", error);

    return res.status(500).json({
      message: "Unable to load conversation.",
    });
  }
});

export default router;