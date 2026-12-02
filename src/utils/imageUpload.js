import cloudinary from "../config/cloudinary.js";

const uploadImageBuffer = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });

// Images whose public_id starts with "local/" come from the seed script
// (files in the frontend), so there is nothing to delete on Cloudinary.
const isCloudinaryId = (id) => Boolean(id) && !id.startsWith("local/");

export const deleteImages = async (publicIds = []) => {
  await Promise.allSettled(
    publicIds
      .filter(isCloudinaryId)
      .map((id) => cloudinary.uploader.destroy(id))
  );
};

// Uploads many multer files. If any upload fails, the ones that
// already succeeded are removed again and an error is thrown.
export const uploadImages = async (files = [], folder) => {
  const results = await Promise.allSettled(
    files.map((file) => uploadImageBuffer(file.buffer, folder))
  );

  const uploaded = results
    .filter((r) => r.status === "fulfilled")
    .map((r) => ({
      url: r.value.secure_url,
      public_id: r.value.public_id,
    }));

  if (results.some((r) => r.status === "rejected")) {
    await deleteImages(uploaded.map((image) => image.public_id));
    throw new Error("Image upload failed.");
  }

  return uploaded;
};