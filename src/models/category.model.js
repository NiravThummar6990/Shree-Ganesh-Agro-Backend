import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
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
      required: true,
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

    Image: {
      url: {
        type: String,
        default: "",
      },
      public_id: {
        type: String,
        default: "",
      },
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  { timestamps: true }
);

const Category = mongoose.model("Category", categorySchema);

export default Category;
