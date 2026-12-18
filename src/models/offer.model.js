import mongoose from "mongoose";

const offerSchema = new mongoose.Schema(
  {
    Title: {
      type: String,
      required: true,
      trim: true,
    },

    Title_gu: {
      type: String,
      default: null,
      trim: true,
    },

    Description: {
      type: String,
      required: true,
      trim: true,
    },

    Description_gu: {
      type: String,
      default: null,
      trim: true,
    },

    discountPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    Product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

offerSchema.index({ isActive: 1, startDate: 1, endDate: 1 });
offerSchema.index({ Product_id: 1 });

const Offer = mongoose.model("Offer", offerSchema);

export default Offer;
