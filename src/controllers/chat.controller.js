import mongoose from "mongoose";
import Chat from "../models/chat.model.js";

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

const LANGUAGE_INSTRUCTIONS = {
  auto: "Detect whether the user is asking in Gujarati (including Romanized Gujarati), Hindi (including Romanized Hindi), or English, and reply in that exact same language using simple, easy-to-understand words.",
  gu: "Always respond ONLY in clear, simple Gujarati (ગુજરાતી script) that anyone can easily understand, even if the user wrote in Romanized Gujarati or English.",
  hi: "Always respond ONLY in clear, simple Hindi (देवनागरी script) that anyone can easily understand, even if the user wrote in Romanized Hindi or English.",
  en: "Always respond ONLY in clear, simple English that anyone can easily understand.",
};

const buildSystemPrompt = (language, role) => {
  const langRule =
    LANGUAGE_INSTRUCTIONS[language] ?? LANGUAGE_INSTRUCTIONS.auto;
  const roleContext =
    role === "Admin"
      ? "You are assisting the store administrator of Shree Ganesh Agro with product descriptions, customer offers, inventory planning, and agricultural product advice."
      : "You are assisting a customer or farmer shopping at Shree Ganesh Agro (seeds, grains, pulses, fertilizers, and crop care solutions). Give practical, friendly, easy-to-follow guidance.";

  return `You are the helpful assistant for Shree Ganesh Agro (an Indian agricultural store). ${roleContext} ${langRule}`;
};

export const sendMessage = async (req, res) => {
  try {
    const userId = req.user?._id;
    const { question, chatId, language = "auto" } = req.body ?? {};

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    if (typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: "Question is required.",
      });
    }

    if (question.trim().length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Question must be ${MAX_QUESTION_LENGTH} characters or less.`,
      });
    }

    let chat;

    if (chatId) {
      if (typeof chatId !== "string" || !mongoose.isValidObjectId(chatId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid chat ID.",
        });
      }

      chat = await Chat.findOne({ _id: chatId, userId });

      if (!chat) {
        return res.status(404).json({
          success: false,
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

    if (chat.messages.length + 2 > MAX_MESSAGES_PER_CHAT) {
      return res.status(409).json({
        success: false,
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
            content: buildSystemPrompt(language, req.user?.Role),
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
        success: false,
        message: "The AI assistant is not available right now.",
      });
    }

    const aiData = await ollamaResponse.json();
    const answer = aiData.message?.content;

    if (!answer) {
      return res.status(502).json({
        success: false,
        message: "AI returned an empty response.",
      });
    }

    chat.messages.push({
      role: "assistant",
      content: answer,
    });

    await chat.save();

    return res.status(200).json({
      success: true,
      chatId: chat._id,
      title: chat.title,
      answer,
      chat,
    });
  } catch (error) {
    if (error?.name === "TimeoutError") {
      return res.status(504).json({
        success: false,
        message: "The AI took too long to answer. Please try again.",
      });
    }

    if (
      error?.cause?.code === "ECONNREFUSED" ||
      error?.message === "fetch failed"
    ) {
      return res.status(503).json({
        success: false,
        message: "The AI assistant is not available right now.",
      });
    }

    console.error("Send chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process chat message.",
    });
  }
};

export const getChatHistory = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    const chats = await Chat.find({ userId })
      .select("title updatedAt")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({ success: true, chats });
  } catch (error) {
    console.error("Chat history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load chat history.",
    });
  }
};

export const deleteChat = async (req, res) => {
  try {
    const userId = req.user?._id;
    const { chatId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    if (!mongoose.isValidObjectId(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat ID.",
      });
    }

    const deletedChat = await Chat.findOneAndDelete({
      _id: chatId,
      userId,
    });

    if (!deletedChat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Chat deleted successfully.",
      chatId,
    });
  } catch (error) {
    console.error("Delete chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete chat.",
    });
  }
};

export const getChatById = async (req, res) => {
  try {
    const userId = req.user?._id;
    const { chatId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    if (!mongoose.isValidObjectId(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      userId,
    }).lean();

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found.",
      });
    }

    return res.status(200).json({ success: true, ...chat });
  } catch (error) {
    console.error("Load chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load conversation.",
    });
  }
};
