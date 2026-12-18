import { Router } from "express";
import {
  createOffer,
  deleteOffer,
  getActiveOffers,
  getAdminOffers,
  updateOffer,
} from "../controllers/offer.controller.js";
import { verifyAdmin, verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", getActiveOffers);
router.get("/admin/all", verifyJWT, verifyAdmin, getAdminOffers);
router.post("/", verifyJWT, verifyAdmin, createOffer);
router.patch("/:id", verifyJWT, verifyAdmin, updateOffer);
router.delete("/:id", verifyJWT, verifyAdmin, deleteOffer);

export default router;
