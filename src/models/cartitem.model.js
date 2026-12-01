import mongoose from "mongoose";

const cartitemSchema = new mongoose.Schema(
  {
    User_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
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
  },
  {
    timestamps: true,
  }
);

// એક User ના એક Product માટે એક જ cart item
cartitemSchema.index({ User_id: 1, Product_id: 1 }, { unique: true });

const Cartitem = mongoose.model("Cartitem", cartitemSchema);

export default Cartitem;
