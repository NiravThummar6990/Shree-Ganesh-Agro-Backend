import Offer from "../models/offer.model.js";
import Product from "../models/product.model.js";

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const toBool = (value) => value === true || value === "true";

const populateProduct = {
  path: "Product_id",
  select: "Name Name_gu Slug Price Images Unit Unit_gu Stock isActive",
};

const parseOfferFields = (body, isCreate) => {
  const data = {};

  if (isCreate || body.Title !== undefined) {
    const title = typeof body.Title === "string" ? body.Title.trim() : "";
    if (title.length < 2 || title.length > 100) {
      return { error: "Title must be between 2 and 100 characters." };
    }
    data.Title = title;
  }

  if (body.Title_gu !== undefined) {
    if (body.Title_gu === null) {
      data.Title_gu = null;
    } else if (
      typeof body.Title_gu !== "string" ||
      body.Title_gu.trim().length > 120
    ) {
      return { error: "Gujarati title must be 120 characters or less." };
    } else {
      data.Title_gu = body.Title_gu.trim() || null;
    }
  }

  if (isCreate || body.Description !== undefined) {
    const description =
      typeof body.Description === "string" ? body.Description.trim() : "";
    if (description.length < 2 || description.length > 500) {
      return { error: "Description must be between 2 and 500 characters." };
    }
    data.Description = description;
  }

  if (body.Description_gu !== undefined) {
    if (body.Description_gu === null) {
      data.Description_gu = null;
    } else if (
      typeof body.Description_gu !== "string" ||
      body.Description_gu.length > 500
    ) {
      return {
        error: "Gujarati description must be 500 characters or less.",
      };
    } else {
      data.Description_gu = body.Description_gu.trim() || null;
    }
  }

  if (isCreate || body.discountPercentage !== undefined) {
    const discount = Number(body.discountPercentage);
    if (!Number.isFinite(discount) || discount < 1 || discount > 95) {
      return { error: "Discount must be between 1% and 95%." };
    }
    data.discountPercentage = Math.round(discount * 100) / 100;
  }

  if (isCreate || body.startDate !== undefined) {
    const start = new Date(body.startDate);
    if (Number.isNaN(start.getTime())) {
      return { error: "Start date is not valid." };
    }
    data.startDate = start;
  }

  if (isCreate || body.endDate !== undefined) {
    const end = new Date(body.endDate);
    if (Number.isNaN(end.getTime())) {
      return { error: "End date is not valid." };
    }
    data.endDate = end;
  }

  if (isCreate || body.Product_id !== undefined) {
    if (!isObjectId(body.Product_id)) {
      return { error: "A valid Product_id is required." };
    }
    data.Product_id = body.Product_id;
  }

  if (body.isActive !== undefined) {
    data.isActive = toBool(body.isActive);
  }

  return { data };
};

// Public: active offers currently within date range
export const getActiveOffers = async (req, res) => {
  try {
    const now = new Date();
    const offers = await Offer.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
      .populate(populateProduct)
      .sort({ discountPercentage: -1, createdAt: -1 })
      .lean();

    const activeProductOffers = offers.filter(
      (offer) => offer.Product_id && offer.Product_id.isActive !== false
    );

    return res.json({
      success: true,
      count: activeProductOffers.length,
      data: activeProductOffers,
    });
  } catch (error) {
    console.error("List active offers error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load offers.",
    });
  }
};

// Admin: all offers
export const getAdminOffers = async (req, res) => {
  try {
    const offers = await Offer.find()
      .populate(populateProduct)
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      count: offers.length,
      data: offers,
    });
  } catch (error) {
    console.error("List admin offers error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load offers.",
    });
  }
};

// Admin: create offer and link to Product.Offer_id
export const createOffer = async (req, res) => {
  try {
    const body = req.body ?? {};
    const { data, error } = parseOfferFields(body, true);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    if (data.endDate < data.startDate) {
      return res.status(400).json({
        success: false,
        message: "End date cannot be before start date.",
      });
    }

    const productExists = await Product.exists({ _id: data.Product_id });
    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const offer = await Offer.create(data);

    // Link offer to product so product queries & checkout immediately see it
    await Product.updateOne(
      { _id: data.Product_id },
      { $set: { Offer_id: offer._id } }
    );

    await offer.populate(populateProduct);

    return res.status(201).json({
      success: true,
      message: "Offer created successfully.",
      data: offer,
    });
  } catch (error) {
    console.error("Create offer error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not create offer.",
    });
  }
};

// Admin: update offer
export const updateOffer = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid offer ID." });
    }

    const existing = await Offer.findById(id);
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Offer not found." });
    }

    const { data, error } = parseOfferFields(req.body ?? {}, false);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const startDate = data.startDate ?? existing.startDate;
    const endDate = data.endDate ?? existing.endDate;
    if (endDate < startDate) {
      return res.status(400).json({
        success: false,
        message: "End date cannot be before start date.",
      });
    }

    if (data.Product_id) {
      const productExists = await Product.exists({ _id: data.Product_id });
      if (!productExists) {
        return res.status(404).json({
          success: false,
          message: "Product not found.",
        });
      }
    }

    if (Object.keys(data).length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Nothing to update." });
    }

    const oldProductId = String(existing.Product_id);

    const updated = await Offer.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    }).populate(populateProduct);

    if (data.Product_id && data.Product_id !== oldProductId) {
      await Product.updateOne(
        { _id: oldProductId, Offer_id: existing._id },
        { $set: { Offer_id: null } }
      );
      await Product.updateOne(
        { _id: data.Product_id },
        { $set: { Offer_id: existing._id } }
      );
    }

    return res.json({
      success: true,
      message: "Offer updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("Update offer error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not update offer.",
    });
  }
};

// Admin: delete offer
export const deleteOffer = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid offer ID." });
    }

    const offer = await Offer.findByIdAndDelete(id);
    if (!offer) {
      return res
        .status(404)
        .json({ success: false, message: "Offer not found." });
    }

    await Product.updateMany(
      { Offer_id: offer._id },
      { $set: { Offer_id: null } }
    );

    return res.json({
      success: true,
      message: "Offer deleted successfully.",
    });
  } catch (error) {
    console.error("Delete offer error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not delete offer.",
    });
  }
};
