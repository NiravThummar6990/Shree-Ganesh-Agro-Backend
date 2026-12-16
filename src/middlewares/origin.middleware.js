const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// The website served by this very server sends Origin = this server's own
// address. A page on another site cannot do that.
const isSameHost = (origin, req) => {
  try {
    return new URL(origin).host === req.get("host");
  } catch {
    return false;
  }
};

// CSRF protection for cookie logins. A browser always sends the Origin header
// on a cross-site POST/PATCH/DELETE, so a request that comes from another
// website is refused. Requests without Origin (Postman, curl, servers) pass.
export const requireTrustedOrigin = (allowedOrigins) => (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("Origin");

  if (!origin || allowedOrigins.includes(origin) || isSameHost(origin, req)) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: "This request came from an origin that is not allowed.",
  });
};