import { Router } from 'express'
import { requireAdmin, requireUser } from '../auth.js'
import {
  createProductReview,
  deleteOwnReview,
  listAllReviews,
  listProductReviews,
  setReviewStatus,
  updateOwnReview,
} from '../controllers/reviewController.js'

export const reviewRouter = Router()

reviewRouter.get('/products/:id/reviews', listProductReviews)
reviewRouter.post('/products/:id/reviews', requireUser, createProductReview)
reviewRouter.patch('/reviews/:id', requireUser, updateOwnReview)
reviewRouter.delete('/reviews/:id', requireUser, deleteOwnReview)
reviewRouter.get('/admin/reviews', requireUser, requireAdmin, listAllReviews)
reviewRouter.patch('/admin/reviews/:id', requireUser, requireAdmin, setReviewStatus)
