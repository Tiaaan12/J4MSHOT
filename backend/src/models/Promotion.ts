import mongoose, { type InferSchemaType } from 'mongoose'

const promotionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 40 },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minimumPurchase: { type: Number, default: 0, min: 0 },
    maximumDiscount: { type: Number, min: 0 },
    applicableProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    applicableCategories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    usageLimit: { type: Number, required: true, min: 1 },
    usageCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)

promotionSchema.index({ isActive: 1, startDate: 1, endDate: 1 })

promotionSchema.pre('validate', function validatePromotion() {
  if (this.endDate && this.startDate && this.endDate <= this.startDate) this.invalidate('endDate', 'End date must be after start date.')
  if (this.discountType === 'percentage' && this.discountValue !== undefined && this.discountValue !== null && this.discountValue > 100) this.invalidate('discountValue', 'Percentage cannot exceed 100.')
  if (this.maximumDiscount !== undefined && this.maximumDiscount !== null && this.maximumDiscount < 0) this.invalidate('maximumDiscount', 'Maximum discount cannot be negative.')
})

export type PromotionDocument = InferSchemaType<typeof promotionSchema> & { _id: mongoose.Types.ObjectId }
export const Promotion = mongoose.model('Promotion', promotionSchema)
