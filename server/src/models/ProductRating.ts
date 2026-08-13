import mongoose, { Schema, Document } from 'mongoose';

export interface IProductRating extends Document {
  userId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  rating: number;
  createdAt: Date;
  updatedAt: Date;
}

const productRatingSchema = new Schema<IProductRating>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
  },
  { timestamps: true }
);

// Ensure a user can only rate a specific product once
productRatingSchema.index({ productId: 1, userId: 1 }, { unique: true });

export default mongoose.model<IProductRating>('ProductRating', productRatingSchema);
