import ContactMessage from "../models/contact-message.model.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

export const submitContactMessage = async (req, res) => {
  try {
    const { name, email, message } = req.body ?? {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 100 characters.",
      });
    }

    if (
      typeof email !== "string" ||
      email.trim().length > 254 ||
      !EMAIL_PATTERN.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (
      typeof message !== "string" ||
      message.trim().length < 5 ||
      message.trim().length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Message must be between 5 and 2000 characters.",
      });
    }

    const created = await ContactMessage.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      message: message.trim(),
    });

    return res.status(201).json({
      success: true,
      message: "Thank you for contacting us! We will get back to you soon.",
      data: { id: created._id },
    });
  } catch (error) {
    console.error("Submit contact error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not send message. Please try again.",
    });
  }
};

export const getAdminContactMessages = async (req, res) => {
  try {
    const messages = await ContactMessage.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    console.error("List contact messages error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load inquiries.",
    });
  }
};

export const updateContactStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body ?? {};

    if (!isObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid inquiry ID." });
    }

    if (!["New", "Resolved"].includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Status must be New or Resolved." });
    }

    const updated = await ContactMessage.findByIdAndUpdate(
      id,
      { status },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Inquiry not found." });
    }

    return res.json({
      success: true,
      message: `Inquiry marked as ${status}.`,
      data: updated,
    });
  } catch (error) {
    console.error("Update contact status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not update inquiry.",
    });
  }
};
