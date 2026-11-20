import mongoose, { type InferSchemaType } from 'mongoose'

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    image: { type: String, required: true },
    color: { type: String, required: true },
    badge: { type: String, enum: ['Bestseller', 'New', 'Limited'] },
    inventory: { type: Number, required: true, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)

productSchema.index({ createdBy: 1, isActive: 1 })

export type ProductDocument = InferSchemaType<typeof productSchema> & { _id: mongoose.Types.ObjectId }
export const Product = mongoose.model('Product', productSchema)
