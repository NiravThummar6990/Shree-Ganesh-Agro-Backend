import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const emailKey = (req) =>
  String(req.body?.Email ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 254);

// key: "ip"       one counter per IP address
//      "ip+email" one counter per IP and email (a login attempt on one
//                 account cannot lock out everybody on the same WiFi)
//      "user"     one counter per logged-in user (needs verifyJWT first)
const createLimiter = ({
  windowMs,
  limit,
  message,
  key = "ip",
  skipSuccessfulRequests = false,
}) =>
  rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    // Automated tests send many requests from one place.
    skip: () => process.env.NODE_ENV === "test",
    keyGenerator: (req) => {
      const ip = ipKeyGenerator(req.ip ?? "");

      if (key === "user" && req.user?._id) return `user:${req.user._id}`;
      if (key === "ip+email") return `${ip}|${emailKey(req)}`;

      return ip;
    },
    handler: (req, res) =>
      res.status(429).json({ success: false, message }),
  });

// Every /api request
export const apiLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 1000,
  message: "Too many requests. Please slow down and try again shortly.",
});

// Login: only FAILED attempts are counted.
const LOGIN_MESSAGE =
  "Too many failed login attempts. Please try again in 15 minutes.";

export const loginIpLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 50,
  message: LOGIN_MESSAGE,
  skipSuccessfulRequests: true,
});

export const loginAccountLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 10,
  message: LOGIN_MESSAGE,
  key: "ip+email",
  skipSuccessfulRequests: true,
});

export const registerLimiter = createLimiter({
  windowMs: HOUR,
  limit: 20,
  message: "Too many sign-ups from this network. Please try again later.",
});

const RESET_MESSAGE = "Too many password reset requests. Please try again later.";

export const forgotPasswordIpLimiter = createLimiter({
  windowMs: HOUR,
  limit: 20,
  message: RESET_MESSAGE,
});

export const forgotPasswordAccountLimiter = createLimiter({
  windowMs: HOUR,
  limit: 3,
  message: RESET_MESSAGE,
  key: "ip+email",
});

export const resetPasswordLimiter = createLimiter({
  windowMs: HOUR,
  limit: 10,
  message: RESET_MESSAGE,
});

export const changePasswordLimiter = createLimiter({
  windowMs: HOUR,
  limit: 10,
  message: "Too many password changes. Please try again later.",
  key: "user",
});

export const createOrderLimiter = createLimiter({
  windowMs: 10 * MINUTE,
  limit: 15,
  message: "Too many order attempts. Please wait a few minutes.",
  key: "user",
});

export const chatMessageLimiter = createLimiter({
  windowMs: 5 * MINUTE,
  limit: 20,
  message: "You are sending messages too fast. Please wait a moment.",
  key: "user",
});

export const driverDeliveryLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 15,
  message: "Too many delivery OTP attempts. Please try again later.",
});