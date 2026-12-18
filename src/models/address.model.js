import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    User_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    Phone: {
      type: String,
      required: true,
      trim: true,
    },
    addressLine: {
      type: String,
      required: true,
      trim: true,
    },
    City: {
      type: String,
      required: true,
      trim: true,
    },
    Taluka: {
      type: String,
      trim: true,
      default: "",
    },
    District: {
      type: String,
      trim: true,
      default: "",
    },
    State: {
      type: String,
      required: true,
      trim: true,
    },
    Pincode: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{6}$/,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Address = mongoose.model("Address", addressSchema);

export default Address;
