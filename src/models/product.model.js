import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    Subcategory_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subcategory",
      required: true,
    },

    Offer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Offer",
      default: null,
    },

    Name: {
      type: String,
      required: true,
      trim: true,
    },

    Name_gu: {
      type: String,
      default: null,
      trim: true,
    },

    Slug: {
      type: String,
      unique: true,
      trim: true,
      lowercase: true,
    },

    Description: {
      type: String,
      default: null,
      trim: true,
    },

    Description_gu: {
      type: String,
      default: null,
      trim: true,
    },

    Price: {
      type: Number,
      default: null,
      min: 0,
    },

    manufacturedDate: {
      type: Date,
      default: null,
    },
    Images: {
      type: [
        {
          url: {
            type: String,
            required: true,
          },
          public_id: {
            type: String,
            required: true,
          },
        },
      ],
      default: [],
    },
    Stock: {
      type: Number,
      default: null,
      min: 0,
    },

    expiryDate: {
      type: Date,
      default: null,
    },

    batchNumber: {
      type: String,
      required: true,
      trim: true,
    },

    Brand_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null,
    },

    lowStockLimit: {
      type: Number,
      required: true,
      min: 0,
    },

    Unit: {
      type: String,
      required: true,
      trim: true,
    },

    Unit_gu: {
      type: String,
      default: null,
      trim: true,
    },

    Weight: {
      type: Number,
      required: true,
      min: 0,
    },

    gstPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    isFeatured: {
      type: Boolean,
      required: true,
      default: false,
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

productSchema.index({ isActive: 1, Subcategory_id: 1, createdAt: -1 });
productSchema.index({ isActive: 1, isFeatured: 1 });
productSchema.index({ isActive: 1, Price: 1 });

const Product = mongoose.model("Product", productSchema);

export default Product;
