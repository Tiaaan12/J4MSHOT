import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { randomBytes } from 'node:crypto'
import { Customer } from '../models/Customer.js'
import { Order, Payment } from '../models/Order.js'
import { Product } from '../models/Product.js'

class OrderCorrectionError extends Error {
  constructor(readonly statusCode: number, message: string) {
    super(message)
  }
}

class OrderCancellationError extends Error {
  constructor(readonly statusCode: number, message: string) {
    super(message)
  }
}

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

export async function cancelOwnOrder(request: Request, response: Response, next: NextFunction): Promise<void> {
  let session: mongoose.ClientSession | undefined
  try {
    const orderId = String(request.params.id)
    if (!mongoose.isValidObjectId(orderId)) {
      response.status(400).json({ message: 'Invalid order ID.' })
      return
    }

    const reason = (request.body as { reason?: unknown } | undefined)?.reason
    if (reason !== undefined && (typeof reason !== 'string' || reason.trim().length > 500)) {
      response.status(400).json({ message: 'The cancellation reason must be 500 characters or fewer.' })
      return
    }
    const cancellationReason = typeof reason === 'string' ? reason.trim() || undefined : undefined
    const user = response.locals.user as { id: string }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(404).json({ message: 'Customer profile not found.' })
      return
    }

    const transactionSession = await mongoose.startSession()
    session = transactionSession
    let cancelledOrderId: string | null = null
    let cancelledStatus: string | null = null
    await transactionSession.withTransaction(async () => {
      const existingOrder = await Order.findOne({ _id: orderId, customerId: customer._id }).session(transactionSession).exec()
      if (!existingOrder) {
        throw new OrderCancellationError(404, 'Order not found.')
      }
      if (!['pending', 'processing'].includes(existingOrder.fulfillmentStatus)) {
        throw new OrderCancellationError(409, 'Only pending or processing orders can be cancelled.')
      }

      const changedAt = new Date()
      const order = await Order.findOneAndUpdate(
        { _id: orderId, customerId: customer._id, fulfillmentStatus: { $in: ['pending', 'processing'] } },
        {
          $set: { fulfillmentStatus: 'cancelled' },
          $push: {
            statusHistory: {
              status: 'cancelled',
              previousStatus: existingOrder.fulfillmentStatus,
              changedAt,
              changedBy: new mongoose.Types.ObjectId(user.id),
              reason: cancellationReason,
            },
          },
        },
        { new: true, runValidators: true, session: transactionSession },
      ).exec()
      if (!order) {
        throw new OrderCancellationError(409, 'The order status changed before cancellation could be completed.')
      }

      const payment = await Payment.findOne({ orderId: order._id }).session(transactionSession).exec()
      if (payment && ['pending', 'authorized'].includes(payment.status)) {
        payment.status = 'cancelled'
        await payment.save({ session: transactionSession })
      }

      for (const item of existingOrder.items) {
        const inventoryUpdate = await Product.updateOne(
          { _id: item.productId },
          { $inc: { inventory: item.quantity } },
        ).session(transactionSession).exec()
        if (inventoryUpdate.matchedCount !== 1) {
          throw new OrderCancellationError(409, 'Inventory could not be restored. Please contact support.')
        }
      }
      cancelledOrderId = order._id.toString()
      cancelledStatus = order.fulfillmentStatus
    })

    if (!cancelledOrderId || !cancelledStatus) {
      response.status(409).json({ message: 'The order could not be cancelled.' })
      return
    }
    response.json({ order: { id: cancelledOrderId, fulfillmentStatus: cancelledStatus } })
  } catch (error: unknown) {
    if (error instanceof OrderCancellationError) {
      response.status(error.statusCode).json({ message: error.message })
      return
    }
    next(error)
  } finally {
    if (session) await session.endSession()
  }
}

export async function createOrder(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = response.locals.user as { id: string }
    const { items, paymentMethod, shippingAddressId } = request.body as Record<string, unknown>
    if (!Array.isArray(items) || items.length === 0) {
      response.status(400).json({ message: 'A valid cart is required.' })
      return
    }
    if (typeof shippingAddressId !== 'string' || !mongoose.isValidObjectId(shippingAddressId)) {
      response.status(400).json({ message: 'Choose a saved shipping address.' })
      return
    }
    if (typeof paymentMethod !== 'string' || !['card', 'paypal', 'cash_on_delivery'].includes(paymentMethod)) {
      response.status(400).json({ message: 'A valid payment method is required.' })
      return
    }
    if (paymentMethod !== 'cash_on_delivery') {
      response.status(400).json({ message: 'Online payments are not available. Choose cash on delivery.' })
      return
    }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(400).json({ message: 'Customer profile is missing. Sign up again or contact support.' })
      return
    }
    const selectedAddress = customer.addresses.id(shippingAddressId)
    if (!selectedAddress) {
      response.status(404).json({ message: 'Saved shipping address not found.' })
      return
    }
    const address = {
      phone: selectedAddress.phone?.trim() ?? '',
      line1: selectedAddress.line1.trim(),
      line2: selectedAddress.line2?.trim() ?? '',
      city: selectedAddress.city.trim(),
      state: selectedAddress.state.trim(),
      postalCode: selectedAddress.postalCode.trim(),
      country: selectedAddress.country.trim(),
    }
    if (!address.phone || !address.line1 || !address.city || !address.state || !address.postalCode || !address.country) {
      response.status(400).json({ message: 'Update this saved address with a phone number and complete delivery details.' })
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
        method: 'cash_on_delivery',
        status: 'pending',
        amount: total,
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
      .select('orderNumber customerId items subtotal shipping total fulfillmentStatus deliveredAt shippingAddress statusHistory createdAt updatedAt')
      .populate({
        path: 'customerId',
        select: 'phone addresses userId',
        populate: { path: 'userId', select: 'name email' },
      })
      .sort({ createdAt: -1 })
      .lean()
      .exec()
    const payments = await Payment.find({ orderId: { $in: orders.map((order) => order._id) } })
      .select('orderId method status amount transactionReference paidAt createdAt updatedAt')
      .lean()
      .exec()
    const paymentByOrder = new Map(payments.map((payment) => [payment.orderId.toString(), payment]))
    response.json({
      orders: orders.map((order) => {
        const customer = order.customerId as unknown as { phone?: string; addresses?: unknown[]; userId?: { _id?: mongoose.Types.ObjectId; name?: string; email?: string } } | null
        const flattenedCustomer = customer
          ? {
            id: customer.userId?._id?.toString(),
            name: customer.userId?.name ?? 'Customer',
            email: customer.userId?.email ?? '',
            phone: customer.phone,
            addresses: customer.addresses,
          }
          : null
        const deliveredAt = order.deliveredAt
          ?? [...order.statusHistory].reverse().find((entry) => entry.status === 'delivered')?.changedAt
        return { ...order, deliveredAt, customerId: flattenedCustomer, payment: paymentByOrder.get(order._id.toString()) ?? null }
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
    if (['delivered', 'cancelled'].includes(existingOrder.fulfillmentStatus)) {
      response.status(409).json({ message: 'Delivered or cancelled orders require a status correction with a reason.' })
      return
    }
    if (fulfillmentStatus === existingOrder.fulfillmentStatus) {
      response.json({ order: existingOrder })
      return
    }
    const actor = response.locals.user as { id: string }
    const session = await mongoose.startSession()
    let updatedOrder: Awaited<ReturnType<typeof Order.findById>> = null
    let conflict = false
    try {
      await session.withTransaction(async () => {
        const changedAt = new Date()
        const update: Record<string, unknown> = {
          $set: { fulfillmentStatus },
          $push: {
            statusHistory: {
              status: fulfillmentStatus,
              previousStatus: existingOrder.fulfillmentStatus,
              changedAt,
              changedBy: new mongoose.Types.ObjectId(actor.id),
            },
          },
        }
        if (fulfillmentStatus === 'delivered') update.$set = { fulfillmentStatus, deliveredAt: changedAt }
        updatedOrder = await Order.findOneAndUpdate(
          { _id: orderId, fulfillmentStatus: { $nin: ['delivered', 'cancelled'] } },
          update,
          { new: true, runValidators: true, session },
        ).exec()
        if (!updatedOrder) {
          conflict = true
          return
        }
        if (fulfillmentStatus === 'cancelled') {
          for (const item of existingOrder.items) {
            await Product.updateOne({ _id: item.productId }, { $inc: { inventory: item.quantity } }).session(session).exec()
          }
        }
      })
    } finally {
      await session.endSession()
    }
    if (conflict || !updatedOrder) {
      response.status(409).json({ message: 'The order status changed before this update could be applied.' })
      return
    }
    response.json({ order: updatedOrder })
  } catch (error: unknown) {
    next(error)
  }
}

export async function correctOrderStatus(request: Request, response: Response, next: NextFunction): Promise<void> {
  const session = await mongoose.startSession()
  try {
    const orderId = String(request.params.id)
    const { fulfillmentStatus, reason } = request.body as { fulfillmentStatus?: string; reason?: string }
    const correctionStatuses = ['pending', 'processing', 'shipped']
    if (!mongoose.isValidObjectId(orderId) || !fulfillmentStatus || !correctionStatuses.includes(fulfillmentStatus)) {
      response.status(400).json({ message: 'A valid order and non-terminal correction status are required.' })
      return
    }
    if (typeof reason !== 'string' || reason.trim().length < 10 || reason.trim().length > 500) {
      response.status(400).json({ message: 'A correction reason between 10 and 500 characters is required.' })
      return
    }
    const actor = response.locals.user as { id: string }
    let correctedOrder: Awaited<ReturnType<typeof Order.findById>> = null
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session).exec()
      if (!order) throw new OrderCorrectionError(404, 'Order not found.')
      if (!['delivered', 'cancelled'].includes(order.fulfillmentStatus)) {
        throw new OrderCorrectionError(409, 'Status corrections are only available for delivered or cancelled orders.')
      }
      if (order.fulfillmentStatus === fulfillmentStatus) {
        throw new OrderCorrectionError(400, 'Choose a different status for the correction.')
      }
      if (order.fulfillmentStatus === 'cancelled') {
        const payment = await Payment.findOne({ orderId }).session(session).exec()
        if (payment?.status === 'refunded') {
          throw new OrderCorrectionError(409, 'A cancelled order with a recorded refund cannot be reactivated.')
        }
        for (const item of order.items) {
          const inventoryUpdate = await Product.updateOne(
            { _id: item.productId, inventory: { $gte: item.quantity } },
            { $inc: { inventory: -item.quantity } },
          ).session(session).exec()
          if (inventoryUpdate.modifiedCount !== 1) {
            throw new OrderCorrectionError(409, 'Insufficient inventory to reactivate this cancelled order.')
          }
        }
      }
      const changedAt = new Date()
      correctedOrder = await Order.findOneAndUpdate(
        { _id: orderId, fulfillmentStatus: order.fulfillmentStatus },
        {
          $set: { fulfillmentStatus },
          $push: {
            statusHistory: {
              status: fulfillmentStatus,
              previousStatus: order.fulfillmentStatus,
              changedAt,
              changedBy: new mongoose.Types.ObjectId(actor.id),
              reason: reason.trim(),
              isCorrection: true,
            },
          },
        },
        { new: true, runValidators: true, session },
      ).exec()
      if (!correctedOrder) {
        throw new OrderCorrectionError(409, 'The order status changed before this correction could be applied.')
      }
    })
    if (!correctedOrder) {
      response.status(409).json({ message: 'The order status could not be corrected.' })
      return
    }
    response.json({ order: correctedOrder })
  } catch (error: unknown) {
    if (error instanceof OrderCorrectionError) {
      response.status(error.statusCode).json({ message: error.message })
      return
    }
    next(error)
  } finally {
    await session.endSession()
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
    if (status === 'paid') {
      response.status(409).json({ message: 'Paid status must come from a verified payment confirmation.' })
      return
    }
    const order = await Order.findById(orderId).select('fulfillmentStatus').exec()
    if (!order) {
      response.status(404).json({ message: 'Order not found.' })
      return
    }
    if (['delivered', 'cancelled'].includes(order.fulfillmentStatus)) {
      response.status(409).json({ message: 'Payment records for delivered or cancelled orders are read-only.' })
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
