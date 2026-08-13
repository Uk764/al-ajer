import { Router } from 'express';
import { getProductRatings, submitProductRating } from '../controllers/productRatingController';
import { protect } from '../middleware/authMiddleware';

const router = Router();

router.get('/:productId', getProductRatings);
router.post('/', protect, submitProductRating);

export default router;
