import express from "express";
import compression from "compression";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import mongoose from "mongoose";

import { apiLimiter } from "./middlewares/rate-limit.middleware.js";
import { requireTrustedOrigin } from "./middlewares/origin.middleware.js";
import { rejectUnsafeKeys } from "./middlewares/sanitize.middleware.js";
import { buildCspDirectives } from "./config/csp.js";
import { mountClient } from "./utils/serveClient.js";

import chatRouter from "./routes/chat.routes.js";
import userRouter from "./routes/user.routes.js";
import categoryRouter from "./routes/category.routes.js";
import subcategoryRouter from "./routes/subcategory.routes.js";
import productRouter from "./routes/product.routes.js";
import orderRouter from "./routes/order.routes.js";
import offerRouter from "./routes/offer.routes.js";
import contactRouter from "./routes/contact.routes.js";
import reviewRouter from "./routes/review.routes.js";

const app = express();
app.use(compression());

// Behind a hosting proxy (Render, Railway, ...) the real visitor IP is in the
// X-Forwarded-For header. Needed for rate limiting. TRUST_PROXY = number of
// proxies in front of the app.
const rawTrustProxy = process.env.TRUST_PROXY?.trim();
const trustProxy = Number(
  rawTrustProxy ? rawTrustProxy : process.env.NODE_ENV === "production" ? 1 : 0
);
app.set("trust proxy", Number.isInteger(trustProxy) ? trustProxy : 0);

// Security headers (also removes X-Powered-By).
// CSP_REPORT_ONLY=true only reports problems in the browser console instead of
// blocking, which is handy when something looks broken after a deploy.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: buildCspDirectives(),
      reportOnly: process.env.CSP_REPORT_ONLY === "true",
    },
  })
);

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

const trustedOrigins = [...new Set(allowedOrigins)];

app.use(
  cors({
    origin: trustedOrigins,
    credentials: true,
  })
);

// Answers can contain private data (orders, profile), so shared caches such as
// a CDN or proxy must never keep them.
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// For uptime checks of the hosting service. Not rate limited.
app.get("/api/v1/health", (req, res) => {
  const databaseUp = mongoose.connection.readyState === 1;

  return res.status(databaseUp ? 200 : 503).json({
    status: databaseUp ? "ok" : "unavailable",
    database: databaseUp ? "up" : "down",
  });
});

// Blocks logged-in requests that come from other websites (CSRF)
app.use("/api", requireTrustedOrigin(trustedOrigins));
app.use("/api", apiLimiter);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(rejectUnsafeKeys);
app.use(express.static("public"));
app.use(cookieParser());

// API routes
app.use("/api/v1/users", userRouter);
app.use("/api/v1/chat", chatRouter);

// CATALOG
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/subcategories", subcategoryRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/offers", offerRouter);

// ORDERS, REVIEWS & INQUIRIES
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/reviews", reviewRouter);
app.use("/api/v1/contact", contactRouter);

// Unknown API address: JSON instead of Express's default HTML page
app.use("/api", (req, res) =>
  res.status(404).json({ success: false, message: "Route not found." })
);

// The website itself (only when a built copy exists in ./client)
mountClient(app);

// Error handler: always answer with JSON (upload errors, bad JSON, ...)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err?.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Each image must be 5 MB or smaller."
        : err.code === "LIMIT_UNEXPECTED_FILE"
          ? "Too many images or unexpected upload field name."
          : err.message;

    return res.status(400).json({ success: false, message });
  }

  if (err?.message?.includes("image files are allowed")) {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err?.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ success: false, message: "Invalid JSON in request body." });
  }

  console.error("Unhandled error:", err);
  return res.status(err?.statusCode || err?.status || 500).json({
    success: false,
    message: "Something went wrong.",
  });
});

export { app };