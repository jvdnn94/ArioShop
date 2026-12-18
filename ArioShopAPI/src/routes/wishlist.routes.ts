import { Router } from "express";

import {
  addWishlistItemController,
  removeWishlistItemController,
  getWishlistController,
  checkWishlistItemController,
} from "../controllers/wishlist.controller";

import { authenticate } from "../middlewares/auth.middleware";

const router = Router();

router.use(authenticate);

router.get("/", getWishlistController);
router.get("/check/:productId", checkWishlistItemController);
router.post("/:productId", addWishlistItemController);
router.delete("/:productId", removeWishlistItemController);

export default router;