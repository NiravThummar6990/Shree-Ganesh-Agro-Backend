import mongoose from "mongoose";

import Order from "../models/order.model.js";
import Orderitem from "../models/order-item.model.js";
import Product from "../models/product.model.js";
import Review from "../models/review.model.js";
import User from "../models/user.model.js";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const hasDeliveredPurchase = async (userId, productId) => {
  const deliveredOrderIds = await Order.find({
    User_id: userId,
    Status: "Delivered",
  }).distinct("_id");

  if (deliveredOrderIds.length === 0) return false;

  const purchased = await Orderitem.exists({
    Order_id: { $in: deliveredOrderIds },
    Product_id: productId,
  });

  return Boolean(purchased);
};

const formatReview = (review) => ({
  id: String(review._id),
  productId: String(review.Product_id),
  rating: review.Rating,
  comment: review.Comment,
  verifiedBuyer: true,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
  user:
    review.User_id && typeof review.User_id === "object"
      ? {
          id: String(review.User_id._id),
          fullName: review.User_id.fullName ?? "Verified Customer",
          avatarUrl: review.User_id.Avatar?.url ?? "",
        }
      : {
          id: String(review.User_id),
          fullName: "Verified Customer",
          avatarUrl: "",
        },
});

export const getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!isObjectId(productId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid product ID." });
    }

    const [reviews, buckets] = await Promise.all([
      Review.find({ Product_id: productId })
        .populate("User_id", "fullName Avatar")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Review.aggregate([
        { $match: { Product_id: new mongoose.Types.ObjectId(productId) } },
        { $group: { _id: "$Rating", count: { $sum: 1 } } },
      ]),
    ]);

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let totalReviews = 0;
    let ratingSum = 0;

    for (const row of buckets) {
      const star = Number(row._id);
      if (star >= 1 && star <= 5) {
        breakdown[star] = row.count;
        totalReviews += row.count;
        ratingSum += star * row.count;
      }
    }

    const averageRating =
      totalReviews > 0 ? Math.round((ratingSum / totalReviews) * 10) / 10 : 0;

    return res.json({
      success: true,
      summary: {
        averageRating,
        totalReviews,
        breakdown,
      },
      data: reviews.map(formatReview),
    });
  } catch (error) {
    console.error("Get product reviews error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load product reviews.",
    });
  }
};

export const getReviewEligibility = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!isObjectId(productId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid product ID." });
    }

    const [canReview, existing] = await Promise.all([
      hasDeliveredPurchase(req.user._id, productId),
      Review.findOne({ User_id: req.user._id, Product_id: productId })
        .populate("User_id", "fullName Avatar")
        .lean(),
    ]);

    return res.json({
      success: true,
      canReview,
      existingReview: existing ? formatReview(existing) : null,
    });
  } catch (error) {
    console.error("Check review eligibility error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not check review eligibility.",
    });
  }
};

export const upsertProductReview = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!isObjectId(productId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid product ID." });
    }

    const productExists = await Product.exists({ _id: productId });
    if (!productExists) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found." });
    }

    const rating = Number(req.body?.rating);
    const comment =
      typeof req.body?.comment === "string" ? req.body.comment.trim() : "";

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5 stars.",
      });
    }

    if (comment.length < 3 || comment.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Review comment must be between 3 and 1000 characters.",
      });
    }

    const eligible = await hasDeliveredPurchase(req.user._id, productId);
    if (!eligible) {
      return res.status(403).json({
        success: false,
        message:
          "Only verified buyers whose order has been delivered can review this product.",
      });
    }

    const saved = await Review.findOneAndUpdate(
      { User_id: req.user._id, Product_id: productId },
      { Rating: rating, Comment: comment },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    )
      .populate("User_id", "fullName Avatar")
      .lean();

    return res.status(201).json({
      success: true,
      message: "Review saved! Thank you for your feedback.",
      data: formatReview(saved),
    });
  } catch (error) {
    console.error("Save review error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not save your review.",
    });
  }
};

const ADMIN_REVIEW_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  rating_desc: { Rating: -1, createdAt: -1 },
  rating_asc: { Rating: 1, createdAt: -1 },
};

export const getAdminReviews = async (req, res) => {
  try {
    const { rating, sort = "newest", search } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 15, 1),
      50
    );

    const filter = {};

    if (rating !== undefined && rating !== "" && rating !== "all") {
      const star = Number(rating);
      if (!Number.isInteger(star) || star < 1 || star > 5) {
        return res.status(400).json({
          success: false,
          message: "Rating filter must be between 1 and 5.",
        });
      }
      filter.Rating = star;
    }

    if (typeof search === "string" && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim().slice(0, 80)), "i");
      const [matchingProductIds, matchingUserIds] = await Promise.all([
        Product.find({ Name: regex }).distinct("_id"),
        User.find({
          $or: [{ fullName: regex }, { Email: regex }],
        }).distinct("_id"),
      ]);

      filter.$or = [
        { Comment: regex },
        ...(matchingProductIds.length > 0
          ? [{ Product_id: { $in: matchingProductIds } }]
          : []),
        ...(matchingUserIds.length > 0
          ? [{ User_id: { $in: matchingUserIds } }]
          : []),
      ];
    }

    const sortOption =
      typeof sort === "string" && Object.hasOwn(ADMIN_REVIEW_SORTS, sort)
        ? ADMIN_REVIEW_SORTS[sort]
        : ADMIN_REVIEW_SORTS.newest;

    const [reviews, total, buckets] = await Promise.all([
      Review.find(filter)
        .populate("User_id", "fullName Email Avatar")
        .populate("Product_id", "Name Slug Images Price Unit")
        .sort(sortOption)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
      Review.aggregate([
        { $group: { _id: "$Rating", count: { $sum: 1 } } },
      ]),
    ]);

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let totalAll = 0;
    let ratingSum = 0;

    for (const row of buckets) {
      const star = Number(row._id);
      if (star >= 1 && star <= 5) {
        breakdown[star] = row.count;
        totalAll += row.count;
        ratingSum += star * row.count;
      }
    }

    const averageRating =
      totalAll > 0 ? Math.round((ratingSum / totalAll) * 10) / 10 : 0;

    const data = reviews.map((review) => ({
      id: String(review._id),
      rating: review.Rating,
      comment: review.Comment,
      verifiedBuyer: true,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      user:
        review.User_id && typeof review.User_id === "object"
          ? {
              id: String(review.User_id._id),
              fullName: review.User_id.fullName ?? "Verified Customer",
              email: review.User_id.Email ?? "",
              avatarUrl: review.User_id.Avatar?.url ?? "",
            }
          : {
              id: String(review.User_id),
              fullName: "Verified Customer",
              email: "",
              avatarUrl: "",
            },
      product:
        review.Product_id && typeof review.Product_id === "object"
          ? {
              id: String(review.Product_id._id),
              name: review.Product_id.Name ?? "Removed Product",
              slug: review.Product_id.Slug ?? "",
              image: review.Product_id.Images?.[0]?.url ?? "",
              price: review.Product_id.Price ?? 0,
              unit: review.Product_id.Unit ?? "",
            }
          : null,
    }));

    return res.json({
      success: true,
      count: data.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      summary: {
        totalReviews: totalAll,
        averageRating,
        positiveCount: breakdown[5] + breakdown[4],
        lowRatingCount: breakdown[1] + breakdown[2],
        breakdown,
      },
      data,
    });
  } catch (error) {
    console.error("Get admin reviews error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not load customer reviews.",
    });
  }
};

export const deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;

    if (!isObjectId(reviewId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid review ID." });
    }

    const review = await Review.findById(reviewId);
    if (!review) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found." });
    }

    const isOwner = String(review.User_id) === String(req.user._id);
    const isAdmin = req.user.Role === "Admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to delete this review.",
      });
    }

    await Review.deleteOne({ _id: review._id });

    return res.json({
      success: true,
      message: "Review deleted.",
    });
  } catch (error) {
    console.error("Delete review error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not delete review.",
    });
  }
};
