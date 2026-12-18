import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    Order_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },

    Product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    Quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be a whole number",
      },
    },

    Price: {
      type: Number,
      required: true,
      min: 0,
    },

    subTotal: {
      type: Number,
      required: true,
      min: 0,
    },

    // Copy of the product details at the time of the order, so old orders
    // still look right if the product is renamed or deleted later.
    productName: {
      type: String,
      trim: true,
      default: "",
    },

    productNameGu: {
      type: String,
      trim: true,
      default: "",
    },

    productImage: {
      type: String,
      trim: true,
      default: "",
    },

    Unit: {
      type: String,
      trim: true,
      default: "",
    },

    Unit_gu: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

orderItemSchema.index({ Order_id: 1 });
orderItemSchema.index({ Product_id: 1 });

const Orderitem = mongoose.model("Orderitem", orderItemSchema);

export default Orderitem;
