import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { randomBytes } from 'node:crypto'
import { Customer } from '../models/Customer.js'
import { Order, Payment } from '../models/Order.js'
import { Product } from '../models/Product.js'

export async function listOwnOrders(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = response.locals.user as { id: string }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.json({ orders: [] })
      return
    }
    const orders = await Order.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean().exec()
    const payments = await Payment.find({ orderId: { $in: orders.map((order) => order._id) } }).lean().exec()
    const paymentByOrder = new Map(payments.map((payment) => [payment.orderId.toString(), payment]))
    response.json({ orders: orders.map((order) => ({ ...order, payment: paymentByOrder.get(order._id.toString()) ?? null })) })
  } catch (error: unknown) {
    next(error)
  }
}

export async function createOrder(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = response.locals.user as { id: string }
    const { items, paymentMethod, shippingAddress, paymentDetails } = request.body as Record<string, unknown>
    if (!Array.isArray(items) || items.length === 0) {
      response.status(400).json({ message: 'A valid cart is required.' })
      return
    }
    if (!shippingAddress || typeof shippingAddress !== 'object') {
      response.status(400).json({ message: 'A shipping address is required.' })
      return
    }
    if (typeof paymentMethod !== 'string' || !['card', 'paypal', 'cash_on_delivery'].includes(paymentMethod)) {
      response.status(400).json({ message: 'A valid payment method is required.' })
      return
    }
    const paymentInfo = paymentDetails && typeof paymentDetails === 'object'
      ? paymentDetails as Record<string, unknown>
      : {}
    let transactionReference: string | undefined
    if (paymentMethod === 'card') {
      const cardNumber = typeof paymentInfo.cardNumber === 'string' ? paymentInfo.cardNumber.replace(/\D/g, '') : ''
      if (!/^\d{16}$/.test(cardNumber)) {
        response.status(400).json({ message: 'A valid 16-digit card number is required.' })
        return
      }
      const lastFour = cardNumber.slice(-4)
      transactionReference = `CARD-****${lastFour}-${randomBytes(3).toString('hex').toUpperCase()}`
    }
    if (paymentMethod === 'paypal') {
      const email = typeof paymentInfo.email === 'string' ? paymentInfo.email.trim() : ''
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        response.status(400).json({ message: 'A valid PayPal email is required.' })
        return
      }
      transactionReference = `PAYPAL-${randomBytes(5).toString('hex').toUpperCase()}`
    }
    const address = shippingAddress as Record<string, unknown>
    if (!['line1', 'city', 'state', 'postalCode', 'country'].every((field) => typeof address[field] === 'string' && String(address[field]).trim().length > 0)) {
      response.status(400).json({ message: 'A complete shipping address is required.' })
      return
    }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(400).json({ message: 'Customer profile is missing. Sign up again or contact support.' })
      return
    }

    const orderItems: Array<{ productId: mongoose.Types.ObjectId; productNameSnapshot: string; productImageSnapshot: string; unitPrice: number; quantity: number }> = []
    let subtotal = 0
    for (const rawItem of items) {
      const item = rawItem as { product?: { id?: unknown }; productId?: unknown; quantity?: unknown }
      const productId = String(item.productId ?? item.product?.id ?? '')
      const quantity = Number(item.quantity)
      if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        response.status(400).json({ message: 'Cart contains an invalid product or quantity.' })
        return
      }
      const product = await Product.findOne({ _id: productId, isActive: true }).exec()
      if (!product) {
        response.status(404).json({ message: 'A product in the cart is unavailable.' })
        return
      }
      if (product.inventory < quantity) {
        response.status(409).json({ message: `${product.name} does not have enough inventory.` })
        return
      }
      const unitPrice = product.price
      subtotal += unitPrice * quantity
      orderItems.push({ productId: product._id, productNameSnapshot: product.name, productImageSnapshot: product.image, unitPrice, quantity })
    }

    const shipping = subtotal >= 45 ? 0 : 6
    const total = Math.round((subtotal + shipping) * 100) / 100
    const paymentMethodTyped = paymentMethod as 'card' | 'paypal' | 'cash_on_delivery'
    const session = await mongoose.startSession()
    let createdOrderId = ''
    let createdStatus = 'pending'
    await session.withTransaction(async () => {
      for (const item of orderItems) {
        const updated = await Product.updateOne(
          { _id: item.productId, inventory: { $gte: item.quantity } },
          { $inc: { inventory: -item.quantity } },
        ).session(session)
        if (updated.modifiedCount !== 1) throw new Error('Inventory changed during checkout.')
      }
      const orderNumber = `JAM-${Date.now().toString().slice(-8)}-${randomBytes(3).toString('hex').toUpperCase()}`
      const [order] = await Order.create([{ orderNumber, customerId: customer._id, items: orderItems, subtotal: Math.round(subtotal * 100) / 100, shipping, total, shippingAddress: address, fulfillmentStatus: 'pending', statusHistory: [{ status: 'pending', changedAt: new Date() }] }], { session })
      await Payment.create([{
        orderId: order._id,
        method: paymentMethodTyped,
        status: paymentMethodTyped === 'cash_on_delivery' ? 'pending' : 'paid',
        amount: total,
        transactionReference,
        paidAt: paymentMethodTyped === 'cash_on_delivery' ? undefined : new Date(),
      }], { session })
      createdOrderId = order._id.toString()
      createdStatus = order.fulfillmentStatus
    })
    await session.endSession()
    response.status(201).json({ order: { id: createdOrderId, status: createdStatus, total } })
  } catch (error: unknown) {
    next(error)
  }
}

export async function listAllOrders(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const orders = await Order.find()
      .populate({
        path: 'customerId',
        select: 'phone addresses userId',
        populate: { path: 'userId', select: 'name email' },
      })
      .sort({ createdAt: -1 })
      .lean()
      .exec()
    const payments = await Payment.find({ orderId: { $in: orders.map((order) => order._id) } }).lean().exec()
    const paymentByOrder = new Map(payments.map((payment) => [payment.orderId.toString(), payment]))
    response.json({
      orders: orders.map((order) => {
        const customer = order.customerId as unknown as { phone?: string; addresses?: unknown[]; userId?: { name?: string; email?: string } } | null
        const flattenedCustomer = customer
          ? { name: customer.userId?.name ?? 'Customer', email: customer.userId?.email ?? '', phone: customer.phone, addresses: customer.addresses }
          : null
        return { ...order, customerId: flattenedCustomer, payment: paymentByOrder.get(order._id.toString()) ?? null }
      }),
    })
  } catch (error: unknown) {
    next(error)
  }
}

export async function updateOrderStatus(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const statuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled']
    const { fulfillmentStatus } = request.body as { fulfillmentStatus?: string }
    if (!fulfillmentStatus || !statuses.includes(fulfillmentStatus)) {
      response.status(400).json({ message: 'Invalid order status.' })
      return
    }
    const orderId = String(request.params.id)
    if (!mongoose.isValidObjectId(orderId)) {
      response.status(400).json({ message: 'Invalid order ID.' })
      return
    }
    const existingOrder = await Order.findById(orderId).exec()
    if (!existingOrder) {
      response.status(404).json({ message: 'Order not found.' })
      return
    }
    const order = await Order.findByIdAndUpdate(
      orderId,
      { fulfillmentStatus, $push: { statusHistory: { status: fulfillmentStatus, changedAt: new Date() } } },
      { new: true, runValidators: true },
    ).exec()
    if (!order) return
    if (fulfillmentStatus === 'cancelled' && existingOrder.fulfillmentStatus !== 'cancelled') {
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { inventory: item.quantity } }).exec()
      }
      const payment = await Payment.findOne({ orderId: order._id }).exec()
      if (payment && ['paid', 'authorized'].includes(payment.status)) {
        payment.status = 'refunded'
        await payment.save()
      }
    }
    response.json({ order })
  } catch (error: unknown) {
    next(error)
  }
}

export async function updatePaymentStatus(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const orderId = String(request.params.id)
    const { status } = request.body as { status?: string }
    if (!mongoose.isValidObjectId(orderId) || !['pending', 'authorized', 'paid', 'failed', 'refunded'].includes(String(status))) {
      response.status(400).json({ message: 'A valid order and payment status are required.' })
      return
    }
    const payment = await Payment.findOne({ orderId }).exec()
    if (!payment) {
      response.status(404).json({ message: 'Payment not found for this order.' })
      return
    }
    if (status === 'refunded' && !['paid', 'authorized'].includes(payment.status)) {
      response.status(409).json({ message: 'An unpaid payment cannot be refunded.' })
      return
    }
    payment.status = status as typeof payment.status
    payment.paidAt = status === 'paid' ? new Date() : undefined
    await payment.save()
    response.json({ payment })
  } catch (error: unknown) {
    next(error)
  }
}

export async function payCashOnDelivery(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = response.locals.user as { id: string }
    const orderId = String(request.params.id)
    if (!mongoose.isValidObjectId(orderId)) {
      response.status(400).json({ message: 'Invalid order ID.' })
      return
    }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(404).json({ message: 'Customer profile not found.' })
      return
    }
    const order = await Order.findOne({ _id: orderId, customerId: customer._id }).exec()
    if (!order) {
      response.status(404).json({ message: 'Order not found.' })
      return
    }
    if (order.fulfillmentStatus !== 'delivered') {
      response.status(409).json({ message: 'COD payment is available after delivery.' })
      return
    }
    const payment = await Payment.findOne({ orderId: order._id }).exec()
    if (!payment) {
      response.status(404).json({ message: 'Payment not found for this order.' })
      return
    }
    if (payment.method !== 'cash_on_delivery') {
      response.status(409).json({ message: 'This order is not cash on delivery.' })
      return
    }
    if (payment.status === 'paid') {
      response.json({ payment })
      return
    }
    payment.status = 'paid'
    payment.paidAt = new Date()
    payment.transactionReference = `COD-PAID-${randomBytes(4).toString('hex').toUpperCase()}`
    await payment.save()
    response.json({ payment })
  } catch (error: unknown) {
    next(error)
  }
}
