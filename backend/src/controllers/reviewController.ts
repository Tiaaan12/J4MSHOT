import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { Customer } from '../models/Customer.js'
import { Order } from '../models/Order.js'
import { Payment } from '../models/Order.js'
import { Review } from '../models/Review.js'

export async function listProductReviews(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      response.status(400).json({ message: 'Invalid product ID.' })
      return
    }
    const reviews = await Review.find({ productId: request.params.id })
      .populate('customerId', 'name')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
    const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0
    response.json({ averageRating: Math.round(average * 10) / 10, reviewCount: reviews.length, reviews })
  } catch (error: unknown) {
    next(error)
  }
}

export async function createProductReview(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      response.status(400).json({ message: 'Invalid product ID.' })
      return
    }
    const user = response.locals.user as { id: string }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(403).json({ message: 'A customer profile is required to submit a review.' })
      return
    }
    const { orderId, rating, comment, images } = request.body as Record<string, unknown>
    if (!mongoose.isValidObjectId(String(orderId)) || !Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) {
      response.status(400).json({ message: 'A valid order and rating are required.' })
      return
    }
    if (typeof comment !== 'string' || !comment.trim() || comment.trim().length > 1000) {
      response.status(400).json({ message: 'Review comment must be between 1 and 1000 characters.' })
      return
    }
    if (images !== undefined && (!Array.isArray(images) || images.length > 5 || images.some((image) => typeof image !== 'string' || image.length > 2048 || !/^https?:\/\/|^\/src\/assets\/|^\/assets\//.test(image)))) {
      response.status(400).json({ message: 'At most five valid image URLs are allowed (HTTP/HTTPS or local asset URLs).' })
      return
    }
    const order = await Order.findOne({ _id: String(orderId), customerId: customer._id, 'items.productId': request.params.id }).exec()
    if (!order) {
      response.status(403).json({ message: 'You can only review products purchased in this order.' })
      return
    }
    if (order.fulfillmentStatus !== 'delivered') {
      response.status(409).json({ message: 'Reviews are available only after the order is delivered.' })
      return
    }
    const payment = await Payment.findOne({ orderId: order._id }).lean().exec()
    if (!payment || payment.status !== 'paid') {
      response.status(409).json({ message: 'Reviews are available only after the transaction is completed.' })
      return
    }
    const existing = await Review.findOne({ customerId: customer._id, productId: request.params.id, orderId: String(orderId) }).exec()
    if (existing) {
      response.status(409).json({ message: 'You have already reviewed this product for this order.' })
      return
    }
    const review = await Review.create({
      customerId: customer._id,
      productId: String(request.params.id),
      orderId: String(orderId),
      rating: Number(rating),
      comment: comment.trim(),
      images: Array.isArray(images) ? images : [],
      isVerifiedPurchase: true,
      status: 'approved',
    })
    response.status(201).json({ review })
  } catch (error: unknown) {
    next(error)
  }
}

export async function updateOwnReview(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      response.status(400).json({ message: 'Invalid review ID.' })
      return
    }
    const user = response.locals.user as { id: string }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(403).json({ message: 'Customer profile is required.' })
      return
    }
    const body = request.body as Record<string, unknown>
    const changes: Record<string, unknown> = {}
    if (typeof body.rating === 'number' && Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5) changes.rating = body.rating
    if (typeof body.comment === 'string' && body.comment.trim() && body.comment.length <= 1000) changes.comment = body.comment.trim()
    if (Array.isArray(body.images) && body.images.length <= 5 && body.images.every((image) => typeof image === 'string' && image.length <= 2048 && /^https?:\/\/|^\/src\/assets\/|^\/assets\//.test(image))) changes.images = body.images
    const review = await Review.findOneAndUpdate(
      { _id: request.params.id, customerId: customer._id },
      changes,
      { new: true, runValidators: true },
    ).exec()
    if (!review) {
      response.status(404).json({ message: 'Review not found or not owned by you.' })
      return
    }
    response.json({ review })
  } catch (error: unknown) {
    next(error)
  }
}

export async function deleteOwnReview(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      response.status(400).json({ message: 'Invalid review ID.' })
      return
    }
    const user = response.locals.user as { id: string }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(403).json({ message: 'Customer profile is required.' })
      return
    }
    const review = await Review.findOneAndDelete({ _id: request.params.id, customerId: customer._id }).exec()
    if (!review) {
      response.status(404).json({ message: 'Review not found or not owned by you.' })
      return
    }
    response.json({ deleted: true })
  } catch (error: unknown) {
    next(error)
  }
}

export async function listAllReviews(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const reviews = await Review.find().populate('customerId', 'name email').populate('productId', 'name').sort({ createdAt: -1 }).lean().exec()
    response.json({ reviews })
  } catch (error: unknown) {
    next(error)
  }
}

export async function setReviewStatus(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      response.status(400).json({ message: 'Invalid review ID.' })
      return
    }
    const { status } = request.body as { status?: unknown }
    if (String(status) !== 'approved') {
      response.status(400).json({ message: 'Reviews are automatically approved and cannot be rejected.' })
      return
    }
    const review = await Review.findByIdAndUpdate(request.params.id, { status: String(status) }, { new: true, runValidators: true }).exec()
    if (!review) {
      response.status(404).json({ message: 'Review not found.' })
      return
    }
    response.json({ review })
  } catch (error: unknown) {
    next(error)
  }
}
