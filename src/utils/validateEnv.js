// Stops the server at startup, with a clear message, when the configuration
// is incomplete. Better than failing later in the middle of a request.
const REQUIRED = ["MONGODB_URI", "ACCESS_TOKEN_SECRET"];

export const validateEnv = () => {
  const problems = [];

  for (const key of REQUIRED) {
    if (!process.env[key]?.trim()) {
      problems.push(`${key} is missing.`);
    }
  }

  if (process.env.NODE_ENV === "production") {
    if ((process.env.ACCESS_TOKEN_SECRET ?? "").length < 32) {
      problems.push("ACCESS_TOKEN_SECRET must be at least 32 characters.");
    }

    // The public address is needed for the link in password reset emails.
    if (
      !process.env.FRONTEND_URL?.trim() &&
      !process.env.CORS_ORIGIN?.trim() &&
      !process.env.RENDER_EXTERNAL_URL?.trim()
    ) {
      problems.push(
        "FRONTEND_URL (the public address of the website) is required in production."
      );
    }
  }

  if (problems.length > 0) {
    console.error("Invalid environment configuration:");
    problems.forEach((problem) => console.error(`  - ${problem}`));
    process.exit(1);
  }
};