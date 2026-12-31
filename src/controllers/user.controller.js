import User from "../models/user.model.js";
import Order from "../models/order.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { deleteImages, uploadImages } from "../utils/imageUpload.js";

const createAccessToken = (user) =>
  jwt.sign(
    { _id: user._id.toString(), Role: user.Role },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "1d" }
  );

const isProduction = process.env.NODE_ENV === "production";

// The website is served by this same server, so the login cookie is a normal
// first-party cookie and Lax is the safest choice. Only when the website is
// hosted on a DIFFERENT domain set COOKIE_SAMESITE=none (needs https).
const SAME_SITE_VALUES = ["lax", "strict", "none"];
const sameSite = SAME_SITE_VALUES.includes(process.env.COOKIE_SAMESITE)
  ? process.env.COOKIE_SAMESITE
  : "lax";

const cookieBase = {
  httpOnly: true,
  // Browsers refuse SameSite=None cookies that are not Secure.
  secure: isProduction || sameSite === "none",
  sameSite,
};

const cookieOptions = {
  ...cookieBase,
  maxAge: 24 * 60 * 60 * 1000,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/;
const AVATAR_FOLDER = "shree-ganesh-agro/Avatars";
const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Bcrypt only reads the first 72 bytes of a password.
const MAX_PASSWORD_BYTES = 72;
const isTooLongPassword = (password) =>
  Buffer.byteLength(password) > MAX_PASSWORD_BYTES;

// A real bcrypt hash that matches nothing. It is compared against when the
// email is unknown, so a wrong email and a wrong password take equally long.
const DUMMY_PASSWORD_HASH =
  "$2b$12$EIT2OGkzUS0nRuqnTmsENuVwMX4q3G6iwwHCplE6PyHwdZTJCsuhK";

const sendResetEmail = async (email, resetUrl) => {
  const fromAddress =
    process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim();
  const subject = "Reset your Shree Ganesh Agro password";
  const text = `Open this link to reset your password. It expires in 15 minutes:\n${resetUrl}\nIf you did not request this, ignore this email.`;

  // Prefer HTTPS email APIs when configured (works on hosts like Render free
  // tier that block outbound SMTP ports 465/587).
  const brevoApiKey = process.env.BREVO_API_KEY?.trim();
  if (brevoApiKey) {
    const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim() || fromAddress;
    if (!senderEmail) {
      throw new Error("Sender email is not configured for Brevo.");
    }
    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoApiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Shree Ganesh Agro", email: senderEmail },
        to: [{ email }],
        subject,
        textContent: text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      const errBody = await resp.text().catch(() => "");
      throw new Error(`Brevo API error ${resp.status}: ${errBody}`);
    }
    return;
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (!smtpHost || !smtpUser || !smtpPass) {
    throw new Error("Email service is not configured.");
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 8000,
  });

  await transporter.sendMail({
    from: fromAddress,
    to: email,
    subject,
    text,
  });
};

export const registerUser = async (req, res) => {
  let uploadedImage = null;

  try {
    const { fullName, Email, Password, Phone } = req.body ?? {};

    if (
      [fullName, Email, Password, Phone].some(
        (value) => typeof value !== "string"
      ) ||
      !fullName.trim() ||
      !Email.trim() ||
      !Password ||
      !Phone.trim()
    ) {
      return res.status(400).json({
        message: "All fields are required.",
      });
    }

    if (Email.trim().length > 254 || !EMAIL_PATTERN.test(Email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (!PHONE_PATTERN.test(Phone.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid phone number (7 to 20 characters).",
      });
    }

    if (Password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters.",
      });
    }

    if (isTooLongPassword(Password)) {
      return res.status(400).json({
        message: "Password must be at most 72 characters.",
      });
    }

    const email = Email.trim().toLowerCase();

    const existingUser = await User.findOne({ Email: email });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    // Upload avatar to Cloudinary if provided
    if (req.file) {
      const [uploaded] = await uploadImages([req.file], AVATAR_FOLDER);
      uploadedImage = uploaded;
    }

    const user = await User.create({
      fullName: fullName.trim(),
      Email: email,
      Password,
      Phone: Phone.trim(),
      Role: "User",
      ...(uploadedImage && {
        Avatar: {
          url: uploadedImage.url,
          public_id: uploadedImage.public_id,
        },
      }),
    });

    const accessToken = createAccessToken(user);

    res.cookie("accessToken", accessToken, cookieOptions);

    return res.status(201).json({
      message: "Registration successful. You are now logged in.",
      user: {
        _id: user._id,
        fullName: user.fullName,
        Email: user.Email,
        Phone: user.Phone,
        Avatar: user.Avatar,
        Role: user.Role,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    // Remove uploaded image if registration fails afterward
    if (uploadedImage?.public_id) {
      deleteImages([uploadedImage.public_id]).catch((cleanupError) => {
        console.error("Cloudinary cleanup error:", cleanupError.message);
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    console.error("Register error:", error.message);

    return res.status(500).json({
      message: "Registration failed.",
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { Email, Password } = req.body ?? {};

    if (
      typeof Email !== "string" ||
      typeof Password !== "string" ||
      !Email.trim() ||
      !Password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    if (Password.length > 128) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const user = await User.findOne({
      Email: Email.trim().toLowerCase(),
    }).select("+Password");

    const passwordMatches = await bcrypt.compare(
      Password,
      user?.Password ?? DUMMY_PASSWORD_HASH
    );

    if (!user || !passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        message: "Your account has been blocked.",
      });
    }

    const accessToken = createAccessToken(user);

    res.cookie("accessToken", accessToken, cookieOptions);

    return res.json({
      message: "Login successful.",
      user: {
        _id: user._id,
        fullName: user.fullName,
        Email: user.Email,
        Phone: user.Phone,
        Avatar: user.Avatar,
        Role: user.Role,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({ message: "Login failed." });
  }
};

export const logoutUser = (req, res) => {
  // Must use the same options the cookie was set with, or it is not removed.
  res.clearCookie("accessToken", cookieBase);

  return res.json({ message: "Logout successful." });
};

export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "fullName Email Phone Avatar Role isVerified isBlocked createdAt updatedAt"
    );

    if (!user || user.isBlocked) {
      return res
        .status(401)
        .json({ success: false, message: "User not available." });
    }

    return res.json({ success: true, user });
  } catch (error) {
    console.error("Get current user error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Could not load user." });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const body = req.body ?? {};
    const { fullName, Phone } = body;

    // Allow only the fields supported by this endpoint.
    const allowedFields = ["fullName", "Phone"];
    const submittedFields = Object.keys(body);

    if (
      submittedFields.length === 0 ||
      submittedFields.some((field) => !allowedFields.includes(field))
    ) {
      return res.status(400).json({
        success: false,
        message: "Only fullName and Phone can be updated.",
      });
    }

    const updates = {};

    if (Object.hasOwn(body, "fullName")) {
      if (
        typeof fullName !== "string" ||
        fullName.trim().length < 2 ||
        fullName.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 2 and 100 characters.",
        });
      }

      updates.fullName = fullName.trim();
    }

    if (Object.hasOwn(body, "Phone")) {
      if (typeof Phone !== "string" || !PHONE_PATTERN.test(Phone.trim())) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid phone number.",
        });
      }

      updates.Phone = Phone.trim();
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select(
      "fullName Email Phone Avatar Role isVerified isBlocked createdAt updatedAt"
    );

    if (!user || user.isBlocked) {
      return res.status(401).json({
        success: false,
        message: "User not available.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user,
    });
  } catch (error) {
    console.error("Update profile error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not update profile.",
    });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const rawEmail = req.body?.Email;
    const email =
      typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

    if (!email) {
      return res.status(400).json({ message: "Email is required." });
    }

    const user = await User.findOne({ Email: email });

    // Avoid revealing whether an email is registered.
    const safeResponse = {
      message: "If the account exists, a reset link will be sent.",
    };

    if (!user || user.isBlocked) return res.json(safeResponse);

    const rawToken = crypto.randomBytes(32).toString("hex");

    user.resetPasswordToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    user.resetPasswordExpiry = new Date(Date.now() + 15 * 60 * 1000);

    await user.save();

    // Render fills in RENDER_EXTERNAL_URL (the public address) by itself.
    const corsOriginFirst = (process.env.CORS_ORIGIN || "")
      .split(",")
      .map((s) => s.trim())
      .find((s) => s && s !== "*");
    const envFrontendUrl = process.env.FRONTEND_URL?.trim();
    const requestOrigin = req.get("Origin")?.trim();
    const baseUrl =
      (process.env.NODE_ENV === "production" &&
      envFrontendUrl &&
      !/^https?:\/\/localhost/i.test(envFrontendUrl)
        ? envFrontendUrl
        : undefined) ||
      process.env.RENDER_EXTERNAL_URL?.trim() ||
      envFrontendUrl ||
      corsOriginFirst ||
      requestOrigin;

    if (!baseUrl) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpiry = undefined;
      await user.save();

      return res.status(500).json({
        message: "Password reset email is not configured.",
      });
    }

    const resetUrl = `${baseUrl.replace(/\/$/, "")}/reset-password?token=${rawToken}`;

    try {
      await sendResetEmail(user.Email, resetUrl);
    } catch (error) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpiry = undefined;
      await user.save();

      console.error("Reset email error:", error.message);

      return res.status(503).json({
        message: "Could not send reset email. Please try later.",
      });
    }

    return res.json(safeResponse);
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(500).json({
      message: "Could not process password reset.",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, Password } = req.body ?? {};

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      typeof Password !== "string" ||
      Password.length < 8 ||
      isTooLongPassword(Password)
    ) {
      return res.status(400).json({
        message:
          "A valid reset token and a password of 8 to 72 characters are required.",
      });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpiry: { $gt: new Date() },
    }).select("+resetPasswordToken +resetPasswordExpiry");

    if (!user) {
      return res.status(400).json({
        message: "Reset link is invalid or expired.",
      });
    }

    user.Password = Password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiry = undefined;

    await user.save();

    return res.json({
      message: "Password reset successful. Please login.",
    });
  } catch (error) {
    console.error("Reset password error:", error.message);
    return res.status(500).json({
      message: "Could not reset password.",
    });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {};

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        message: "Current password and new password are required.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "New password must contain at least 8 characters.",
      });
    }

    if (isTooLongPassword(newPassword)) {
      return res.status(400).json({
        message: "New password must be at most 72 characters.",
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        message: "New password must be different from the current password.",
      });
    }

    const user = await User.findById(req.user._id).select("+Password");

    if (!user || user.isBlocked) {
      return res.status(401).json({ message: "User not available." });
    }

    const isCorrect = await bcrypt.compare(currentPassword, user.Password);

    if (!isCorrect) {
      return res.status(401).json({
        message: "Current password is incorrect.",
      });
    }

    // The pre-save hook in user.model.js hashes the new password.
    user.Password = newPassword;
    await user.save();

    // Every older login stops working. This device gets a fresh one.
    res.cookie("accessToken", createAccessToken(user), cookieOptions);

    return res.json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (error) {
    console.error("Change password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not change password.",
    });
  }
};

// ---------------------------------------------------------------------------
// Admin: Customer & User management
// ---------------------------------------------------------------------------

export const getAdminUsers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 15, 1),
      50
    );
    const filter = {};

    if (["User", "Admin"].includes(req.query.role)) {
      filter.Role = req.query.role;
    }

    if (["true", "false"].includes(req.query.blocked)) {
      filter.isBlocked = req.query.blocked === "true";
    }

    if (typeof req.query.q === "string" && req.query.q.trim()) {
      const regex = new RegExp(escapeRegex(req.query.q.trim().slice(0, 60)), "i");
      filter.$or = [{ fullName: regex }, { Email: regex }, { Phone: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select(
          "fullName Email Phone Avatar Role isVerified isBlocked createdAt updatedAt"
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);
    const orderStats =
      userIds.length > 0
        ? await Order.aggregate([
            { $match: { User_id: { $in: userIds } } },
            {
              $group: {
                _id: "$User_id",
                orderCount: { $sum: 1 },
                totalSpent: {
                  $sum: {
                    $cond: [
                      { $ne: ["$Status", "Cancelled"] },
                      "$totalAmount",
                      0,
                    ],
                  },
                },
              },
            },
          ])
        : [];

    const statsByUser = new Map(
      orderStats.map((row) => [
        String(row._id),
        {
          orderCount: row.orderCount,
          totalSpent: Math.round(row.totalSpent * 100) / 100,
        },
      ])
    );

    const data = users.map((user) => ({
      ...user,
      orderCount: statsByUser.get(String(user._id))?.orderCount ?? 0,
      totalSpent: statsByUser.get(String(user._id))?.totalSpent ?? 0,
    }));

    return res.json({
      success: true,
      count: data.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data,
    });
  } catch (error) {
    console.error("List admin users error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load users.",
    });
  }
};

export const updateAdminUserStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid user ID." });
    }

    const body = req.body ?? {};
    const updates = {};

    if (typeof body.isBlocked === "boolean") {
      if (id === String(req.user._id) && body.isBlocked) {
        return res.status(400).json({
          success: false,
          message: "You cannot block your own account.",
        });
      }
      updates.isBlocked = body.isBlocked;
    }

    if (body.Role !== undefined) {
      if (!["User", "Admin"].includes(body.Role)) {
        return res.status(400).json({
          success: false,
          message: "Role must be User or Admin.",
        });
      }
      if (id === String(req.user._id) && body.Role !== "Admin") {
        return res.status(400).json({
          success: false,
          message: "You cannot remove your own admin role.",
        });
      }
      updates.Role = body.Role;
    }

    if (Object.keys(updates).length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Nothing to update." });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    )
      .select(
        "fullName Email Phone Avatar Role isVerified isBlocked createdAt updatedAt"
      )
      .lean();

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }

    return res.json({
      success: true,
      message: "User updated successfully.",
      data: user,
    });
  } catch (error) {
    console.error("Update user status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not update user.",
    });
  }
};