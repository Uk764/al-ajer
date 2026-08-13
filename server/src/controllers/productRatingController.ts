import { Response } from 'express';
import mongoose from 'mongoose';
import ProductRating from '../models/ProductRating';
import Product from '../models/Product';
import { AuthRequest } from '../middleware/authMiddleware';

export const getProductRatings = async (req: AuthRequest, res: Response) => {
  try {
    const productIdParam = req.params.productId;
    const productId = Array.isArray(productIdParam) ? productIdParam[0] : productIdParam;

    const [summary, userRating] = await Promise.all([
      ProductRating.aggregate([
        { $match: { productId: new mongoose.Types.ObjectId(productId) } },
        {
          $group: {
            _id: '$productId',
            averageRating: { $avg: '$rating' },
            totalRatings: { $sum: 1 },
          },
        },
      ]),
      req.user ? ProductRating.findOne({ productId, userId: req.user.id }) : null,
    ]);

    const ratingSummary = summary[0] || { averageRating: 0, totalRatings: 0 };

    res.status(200).json({
      averageRating: Number(ratingSummary.averageRating || 0),
      totalRatings: Number(ratingSummary.totalRatings || 0),
      userRating: userRating ? userRating.rating : null,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch ratings', error });
  }
};

export const submitProductRating = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const { productId, rating } = req.body;

    if (!productId || typeof rating !== 'number' || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Product ID and a rating between 1 and 5 are required' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const existingRating = await ProductRating.findOne({ productId, userId: req.user.id });

    if (existingRating) {
      existingRating.rating = rating;
      await existingRating.save();

      const [summary] = await ProductRating.aggregate([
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

    const createdRating = await ProductRating.create({
      userId: req.user.id,
      productId,
      rating,
    });

    const [summary] = await ProductRating.aggregate([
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
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit rating', error });
  }
};
