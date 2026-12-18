import User from "../models/user.model.js";
import { deleteImages, uploadImages } from "../utils/imageUpload.js";

const AVATAR_FOLDER = "shree-ganesh-agro/Avatars";

export const updateAvatar = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const [uploadedImage] = await uploadImages([req.file], AVATAR_FOLDER);
    const oldPublicId = user.Avatar?.public_id;

    user.Avatar = {
      url: uploadedImage.url,
      public_id: uploadedImage.public_id,
    };

    await user.save();

    if (oldPublicId) {
      deleteImages([oldPublicId]).catch((error) =>
        console.error("Old Avatar cleanup failed:", error.message)
      );
    }

    return res.status(200).json({
      success: true,
      message: "Avatar updated successfully.",
      Avatar: user.Avatar,
    });
  } catch (error) {
    console.error("Avatar upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update Avatar.",
    });
  }
};
