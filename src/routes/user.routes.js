import { Router } from "express";
import upload from "../middlewares/upload.middleware.js";
import { updateAvatar } from "../controllers/avatar.controller.js";
import {
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  updateUserProfile,
  forgotPassword,
  resetPassword,
  changePassword,
} from "../controllers/user.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  changePasswordLimiter,
  forgotPasswordAccountLimiter,
  forgotPasswordIpLimiter,
  loginAccountLimiter,
  loginIpLimiter,
  registerLimiter,
  resetPasswordLimiter,
} from "../middlewares/rate-limit.middleware.js";

const router = Router();

// Register and Login
router.post(
  "/register",
  registerLimiter,
  upload.single("Avatar"),
  registerUser
);
router.post("/login", loginIpLimiter, loginAccountLimiter, loginUser);

// Logout
router.post("/logout", verifyJWT, logoutUser);

// User-Profile
router.get("/me", verifyJWT, getCurrentUser);
router.patch("/me", verifyJWT, updateUserProfile);

// Forgot and Reset Password
router.post(
  "/forgot-password",
  forgotPasswordIpLimiter,
  forgotPasswordAccountLimiter,
  forgotPassword
);
router.post("/reset-password", resetPasswordLimiter, resetPassword);

// Change password (logged-in user)
router.patch(
  "/change-password",
  verifyJWT,
  changePasswordLimiter,
  changePassword
);

router.patch("/avatar", verifyJWT, upload.single("avatar"), updateAvatar);

export default router;