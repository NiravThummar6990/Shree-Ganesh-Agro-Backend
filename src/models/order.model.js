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
        match: /^\d{6}$/,
      },
    },

    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    subtotal: {
      type: Number,
      min: 0,
      default: 0,
    },

    deliveryFee: {
      type: Number,
      min: 0,
      default: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Sent by the client so that a double click or a retry cannot create
    // the same order twice.
    idempotencyKey: {
      type: String,
      trim: true,
    },

    razorpayOrderId: {
      type: String,
      trim: true,
      default: undefined,
    },

    deliveryOtp: {
      type: String,
      trim: true,
      default: null,
    },

    courierName: {
      type: String,
      trim: true,
      default: "",
    },

    trackingNumber: {
      type: String,
      trim: true,
      default: "",
    },

    confirmedAt: {
      type: Date,
      default: null,
    },

    processingAt: {
      type: Date,
      default: null,
    },

    shippedAt: {
      type: Date,
      default: null,
    },

    deliveredAt: {
      type: Date,
      default: null,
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

// My Orders list (newest first)
orderSchema.index({ User_id: 1, createdAt: -1 });

// One order per (user, idempotencyKey). Orders without a key are not indexed.
orderSchema.index(
  { User_id: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  }
);

const Order = mongoose.model("Order", orderSchema);

export default Order;