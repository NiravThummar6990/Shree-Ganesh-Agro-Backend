import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    User_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    Product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    Rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: "Rating must be a whole number between 1 and 5",
      },
    },

    Comment: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

reviewSchema.index({ User_id: 1, Product_id: 1 }, { unique: true });
reviewSchema.index({ Product_id: 1, createdAt: -1 });

const Review = mongoose.model("Review", reviewSchema);

export default Review;
