import crypto from "node:crypto";
import Razorpay from "razorpay";

export const getRazorpayConfig = () => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  return { keyId, keySecret };
};

export const isRazorpayConfigured = () => {
  const { keyId, keySecret } = getRazorpayConfig();
  return Boolean(keyId && keySecret);
};

export const createRazorpayOrder = async ({
  amountInPaise,
  receipt,
  notes,
}) => {
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new Error("Razorpay keys are not configured.");
  }

  const client = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  return client.orders.create({
    amount: amountInPaise,
    currency: "INR",
    receipt,
    notes,
  });
};

export const verifyRazorpaySignature = ({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) => {
  const { keySecret } = getRazorpayConfig();

  if (
    !keySecret ||
    !razorpayOrderId ||
    !razorpayPaymentId ||
    !razorpaySignature
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(String(razorpaySignature).trim(), "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
};
