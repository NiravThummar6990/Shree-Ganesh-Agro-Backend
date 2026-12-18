import jwt from "jsonwebtoken";

import User from "../models/user.model.js";

// Checks the login token AND the database on every request, so that
//  - a blocked user is locked out at once,
//  - a role change (for example an admin being demoted) applies at once,
//  - tokens issued before a password change stop working.
export const verifyJWT = async (req, res, next) => {
  const token =
    req.cookies?.accessToken ||
    req.headers.authorization?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: "Please login first." });
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token. Please login again.",
    });
  }

  try {
    const user = /^[a-f\d]{24}$/i.test(String(decoded._id))
      ? await User.findById(decoded._id)
          .select("Role isBlocked +passwordChangedAt")
          .lean()
      : null;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token. Please login again.",
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Your account has been blocked.",
      });
    }

    const changedAt = user.passwordChangedAt?.getTime();

    if (changedAt && decoded.iat < Math.floor(changedAt / 1000)) {
      return res.status(401).json({
        success: false,
        message: "Your password was changed. Please login again.",
      });
    }

    req.user = { _id: String(user._id), Role: user.Role };

    return next();
  } catch (error) {
    console.error("Session check error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not verify your session. Please try again.",
    });
  }
};

export const verifyAdmin = (req, res, next) => {
  if (req.user?.Role !== "Admin") {
    return res.status(403).json({
      success: false,
      message: "Admin access required.",
    });
  }

  next();
};