import mongoose, { type InferSchemaType } from 'mongoose'

const cartItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: true },
)

const cartSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
)

cartSchema.index({ 'items.productId': 1 })

export type CartDocument = InferSchemaType<typeof cartSchema> & { _id: mongoose.Types.ObjectId }
export const Cart = mongoose.model('Cart', cartSchema)
