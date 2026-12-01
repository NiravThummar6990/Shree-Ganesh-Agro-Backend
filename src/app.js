import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import chatRouter from "./routes/chat.js";
import userRouter from "./routes/user.routes.js";
import categoryRouter from "./routes/category.routes.js";

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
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
app.use("/api/v1/users", userRouter);

// CATEGORY
app.use("/api/v1/categories", categoryRouter);

export { app };
