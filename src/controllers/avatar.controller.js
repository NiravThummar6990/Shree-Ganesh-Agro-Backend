import { v2 as cloudinary } from "cloudinary";
import User from "../models/user.model.js";

// Upload image buffer to Cloudinary
const uploadToCloudinary = (buffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "shree-ganesh-agro/Avatars",
        resource_type: "image",
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });
};

export const updateAvatar = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        message: "Please login first.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select an image.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const uploadedImage = await uploadToCloudinary(req.file.buffer);

    // Delete old Cloudinary Avatar after new upload succeeds
    const oldPublicId = user.Avatar?.public_id;

    user.Avatar = {
      url: uploadedImage.secure_url,
      public_id: uploadedImage.public_id,
    };

    await user.save();

    if (oldPublicId) {
      cloudinary.uploader
        .destroy(oldPublicId)
        .catch((error) =>
          console.error("Old Avatar cleanup failed:", error.message)
        );
    }

    return res.status(200).json({
      message: "Avatar updated successfully.",
      Avatar: user.Avatar,
    });
  } catch (error) {
    console.error("Avatar upload error:", error);

    return res.status(500).json({
      message: "Unable to update Avatar.",
    });
  }
};
