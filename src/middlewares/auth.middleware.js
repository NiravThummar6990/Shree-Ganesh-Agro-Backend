import jwt from "jsonwebtoken";

export const verifyJWT = (req, res, next) => {
  try {
    const token =
      req.cookies?.accessToken ||
      req.headers.authorization?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return res.status(401).json({
        message: "Please login first.",
      });
    }

    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    req.user = {
      _id: decoded._id,
      Role: decoded.Role,
    };

    return next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token. Please login again.",
    });
  }
};

export const verifyAdmin = (req, res, next) => {
  if (req.user?.Role !== "Admin") {
    return res.status(403).json({
      message: "Admin access required.",
    });
  }

  next();
};
