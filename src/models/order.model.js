import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    User_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    Address_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Address",
      required: true,
    },

    // Order વખતે delivery address ની copy
    shippingAddress: {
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

      State: {
        type: String,
        required: true,
        trim: true,
      },

      Pincode: {
        type: String,
        required: true,
        match: /^\d{6}$/,
      },
    },

    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    Status: {
      type: String,
      enum: [
        "Pending",
        "Confirmed",
        "Processing",
        "Shipped",
        "Delivered",
        "Cancelled",
      ],
      default: "Pending",
    },

    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed"],
      default: "Pending",
    },

    orderDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const Order = mongoose.model("Order", orderSchema);

export default Order;
