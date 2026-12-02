import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import chatRouter from "./routes/chat.js";
import userRouter from "./routes/user.routes.js";
import categoryRouter from "./routes/category.routes.js";
import subcategoryRouter from "./routes/subcategory.routes.js";
import productRouter from "./routes/product.routes.js";
import orderRouter from "./routes/order.routes.js";

const app = express();

// Allowed frontend origins:
// - CORS_ORIGIN (comma separated) and FRONTEND_URL from .env
// - the local Vite dev servers, unless NODE_ENV=production
const clean = (value) => value.trim().replace(/\/+$/, "");

const allowedOrigins = [
  ...(process.env.CORS_ORIGIN || "").split(","),
  process.env.FRONTEND_URL || "",
  ...(process.env.NODE_ENV === "production"
    ? []
    : ["http://localhost:5173", "http://127.0.0.1:5173"]),
]
  .map(clean)
  .filter(Boolean);

app.use(
  cors({
    origin: [...new Set(allowedOrigins)],
    credentials: true,
  })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

// API routes
app.use("/api/v1/users", userRouter);
app.use("/api/v1/chat", chatRouter);

// CATALOG
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/subcategories", subcategoryRouter);
app.use("/api/v1/products", productRouter);

// ORDERS
app.use("/api/v1/orders", orderRouter);

// Error handler: always answer with JSON (upload errors, bad JSON, ...)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err?.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Each image must be 5 MB or smaller."
        : err.code === "LIMIT_UNEXPECTED_FILE"
          ? "Too many images (maximum 5) or wrong field name (use Images)."
          : err.message;

    return res.status(400).json({ success: false, message });
  }

  if (err?.message === "Only image files are allowed.") {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err?.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ success: false, message: "Invalid JSON in request body." });
  }

  console.error("Unhandled error:", err);
  return res.status(err?.status || 500).json({
    success: false,
    message: "Something went wrong.",
  });
});

export { app };