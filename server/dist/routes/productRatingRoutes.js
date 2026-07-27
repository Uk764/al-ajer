"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const productRatingController_1 = require("../controllers/productRatingController");
const authMiddleware_1 = require("../middleware/authMiddleware");
const router = (0, express_1.Router)();
router.get('/:productId', productRatingController_1.getProductRatings);
router.post('/', authMiddleware_1.protect, productRatingController_1.submitProductRating);
exports.default = router;
