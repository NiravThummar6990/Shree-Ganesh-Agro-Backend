// MongoDB treats keys such as "$ne" or "$gt" as operators. If a request body
// contains them, a value that should be text can change what a query means
// (NoSQL injection). No endpoint needs such keys, so the request is refused.
const MAX_DEPTH = 8;

const hasUnsafeKey = (value, depth = 0) => {
  if (value === null || typeof value !== "object" || depth > MAX_DEPTH) {
    return false;
  }

  return Object.keys(value).some(
    (key) =>
      key.startsWith("$") ||
      key.includes(".") ||
      hasUnsafeKey(value[key], depth + 1)
  );
};

export const rejectUnsafeKeys = (req, res, next) => {
  if (hasUnsafeKey(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request body.",
    });
  }

  return next();
};