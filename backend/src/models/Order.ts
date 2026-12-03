import mongoose, { type InferSchemaType } from 'mongoose'

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productNameSnapshot: { type: String, required: true },
    productImageSnapshot: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: true },
)

const addressSchema = new mongoose.Schema(
  {
    phone: { type: String, trim: true },
    line1: { type: String, required: true },
    line2: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false },
)

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    items: { type: [orderItemSchema], required: true, validate: (items: unknown[]) => items.length > 0 },
    subtotal: { type: Number, required: true, min: 0 },
    shipping: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    fulfillmentStatus: { type: String, enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'], default: 'pending', index: true },
    deliveredAt: { type: Date },
    shippingAddress: { type: addressSchema, required: true },
    statusHistory: {
      type: [{
        status: { type: String, enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'], required: true },
        changedAt: { type: Date, default: Date.now },
        previousStatus: { type: String, enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'] },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: { type: String, trim: true, maxlength: 500 },
        isCorrection: { type: Boolean, default: false },
      }],
      default: [],
      _id: false,
    },
  },
  { timestamps: true },
)

orderSchema.index({ customerId: 1, createdAt: -1 })

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    method: { type: String, enum: ['card', 'paypal', 'cash_on_delivery'], required: true },
    status: { type: String, enum: ['pending', 'authorized', 'paid', 'failed', 'cancelled', 'refunded'], default: 'pending' },
    amount: { type: Number, required: true, min: 0 },
    transactionReference: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: true },
)

export type OrderDocument = InferSchemaType<typeof orderSchema> & { _id: mongoose.Types.ObjectId }
export type PaymentDocument = InferSchemaType<typeof paymentSchema> & { _id: mongoose.Types.ObjectId }
export const Order = mongoose.model('Order', orderSchema)
export const Payment = mongoose.model('Payment', paymentSchema)
