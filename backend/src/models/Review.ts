import mongoose, { type InferSchemaType } from 'mongoose'

const reviewSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    images: [{ type: String, maxlength: 2048 }],
    isVerifiedPurchase: { type: Boolean, default: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  },
  { timestamps: true },
)

reviewSchema.index({ customerId: 1, productId: 1, orderId: 1 }, { unique: true })
reviewSchema.index({ productId: 1, status: 1, createdAt: -1 })

export type ReviewDocument = InferSchemaType<typeof reviewSchema> & { _id: mongoose.Types.ObjectId }
export const Review = mongoose.model('Review', reviewSchema)
