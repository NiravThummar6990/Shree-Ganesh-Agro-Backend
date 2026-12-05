const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// CSRF protection for cookie logins. A browser always sends the Origin header
// on a cross-site POST/PATCH/DELETE, so a request that comes from another
// website is refused. Requests without Origin (Postman, curl, servers) pass.
export const requireTrustedOrigin = (allowedOrigins) => (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("Origin");

  if (!origin || allowedOrigins.includes(origin)) return next();

  return res.status(403).json({
    success: false,
    message: "This request came from an origin that is not allowed.",
  });
};