import { Router } from "express";

import {
  deleteReview,
  getAdminReviews,
  getProductReviews,
  getReviewEligibility,
  upsertProductReview,
} from "../controllers/review.controller.js";
import { verifyAdmin, verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/admin/all", verifyJWT, verifyAdmin, getAdminReviews);

router.get("/product/:productId", getProductReviews);
router.get("/product/:productId/eligibility", verifyJWT, getReviewEligibility);
router.post("/product/:productId", verifyJWT, upsertProductReview);
router.delete("/:reviewId", verifyJWT, deleteReview);

export default router;
