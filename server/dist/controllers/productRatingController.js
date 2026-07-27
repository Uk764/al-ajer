"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitProductRating = exports.getProductRatings = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const ProductRating_1 = __importDefault(require("../models/ProductRating"));
const Product_1 = __importDefault(require("../models/Product"));
const getProductRatings = async (req, res) => {
    try {
        const productIdParam = req.params.productId;
        const productId = Array.isArray(productIdParam) ? productIdParam[0] : productIdParam;
        const [summary, userRating] = await Promise.all([
            ProductRating_1.default.aggregate([
                { $match: { productId: new mongoose_1.default.Types.ObjectId(productId) } },
                {
                    $group: {
                        _id: '$productId',
                        averageRating: { $avg: '$rating' },
                        totalRatings: { $sum: 1 },
                    },
                },
            ]),
            req.user ? ProductRating_1.default.findOne({ productId, userId: req.user.id }) : null,
        ]);
        const ratingSummary = summary[0] || { averageRating: 0, totalRatings: 0 };
        res.status(200).json({
            averageRating: Number(ratingSummary.averageRating || 0),
            totalRatings: Number(ratingSummary.totalRatings || 0),
            userRating: userRating ? userRating.rating : null,
        });
    }
    catch (error) {
        res.status(500).json({ message: 'Failed to fetch ratings', error });
    }
};
exports.getProductRatings = getProductRatings;
const submitProductRating = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized' });
        }
        const { productId, rating } = req.body;
        if (!productId || typeof rating !== 'number' || rating < 1 || rating > 5) {
            return res.status(400).json({ message: 'Product ID and a rating between 1 and 5 are required' });
        }
        const product = await Product_1.default.findById(productId);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }
        const existingRating = await ProductRating_1.default.findOne({ productId, userId: req.user.id });
        if (existingRating) {
            existingRating.rating = rating;
            await existingRating.save();
            const [summary] = await ProductRating_1.default.aggregate([
                { $match: { productId: product._id } },
                {
                    $group: {
                        _id: '$productId',
                        averageRating: { $avg: '$rating' },
                        totalRatings: { $sum: 1 },
                    },
                },
            ]);
            return res.status(200).json({
                averageRating: Number(summary?.averageRating || 0),
                totalRatings: Number(summary?.totalRatings || 0),
                userRating: existingRating.rating,
            });
        }
        const createdRating = await ProductRating_1.default.create({
            userId: req.user.id,
            productId,
            rating,
        });
        const [summary] = await ProductRating_1.default.aggregate([
            { $match: { productId: product._id } },
            {
                $group: {
                    _id: '$productId',
                    averageRating: { $avg: '$rating' },
                    totalRatings: { $sum: 1 },
                },
            },
        ]);
        res.status(201).json({
            averageRating: Number(summary?.averageRating || 0),
            totalRatings: Number(summary?.totalRatings || 0),
            userRating: createdRating.rating,
        });
    }
    catch (error) {
        res.status(500).json({ message: 'Failed to submit rating', error });
    }
};
exports.submitProductRating = submitProductRating;
