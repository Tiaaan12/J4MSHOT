import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import mongoose from 'mongoose'
import { randomBytes } from 'node:crypto'
import { authenticateUser, createSession, createUser, getUserFromRequest, normalizeEmail, requireAdmin, requireUser } from './auth.js'
import { User } from './models/User.js'
import { Order, Payment } from './models/Order.js'
import { Product } from './models/Product.js'
import { Category } from './models/Category.js'
import { Customer } from './models/Customer.js'
import { Admin } from './models/Admin.js'
import { Cart } from './models/Cart.js'
import { Notification } from './models/Notification.js'
import { Promotion } from './models/Promotion.js'
import { Review } from './models/Review.js'

export function createApp(clientOrigin: string) {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: clientOrigin, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'] }))
  app.use(express.json({ limit: '32kb' }))
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many authentication attempts. Try again later.' } })

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' })
  })

  app.post('/api/auth/signup', authLimiter, async (request, response, next) => {
    try {
      const { name, email, password } = request.body as Record<string, unknown>
      if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== 'string' || password.length < 10) {
        response.status(400).json({ message: 'Enter a name, valid email, and password with at least 10 characters.' })
        return
      }
      const normalizedEmail = normalizeEmail(email)
      const user = await createUser(name.trim(), normalizedEmail, password, 'user')
      if (user.role === 'user') {
        await Customer.create({ userId: user.id, name: user.name, email: user.email })
      } else if (user.role === 'admin') {
        await Admin.create({ userId: user.id, name: user.name, email: user.email })
      }
      response.status(201).json({ user, token: createSession(user.id) })
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes('duplicate key')) {
        response.status(409).json({ message: 'An account with that email already exists.' })
        return
      }
      next(error)
    }
  })

  app.post('/api/auth/login', authLimiter, async (request, response, next) => {
    try {
      const { email, password } = request.body as Record<string, unknown>
      if (typeof email !== 'string' || typeof password !== 'string') {
        response.status(400).json({ message: 'Email and password are required.' })
        return
      }
      const user = await authenticateUser(normalizeEmail(email), password)
      if (!user) {
        response.status(401).json({ message: 'Email or password is incorrect.' })
        return
      }
      response.json({ user, token: createSession(user.id) })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/auth/me', async (request, response) => {
    const user = await getUserFromRequest(request)
    response.json({ user })
  })

  app.get('/api/products', async (_request, response, next) => {
    try {
      const products = await Product.find({ isActive: true }).populate('categoryId', 'categoryName').sort({ createdAt: 1 }).lean().exec()
      response.json({ products: products.map((product) => ({ ...product, category: (product.categoryId as { categoryName?: string } | null)?.categoryName ?? 'Curious' })) })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/products/:id/reviews', async (request, response, next) => {
    try {
      if (!mongoose.isValidObjectId(request.params.id)) {
        response.status(400).json({ message: 'Invalid product ID.' })
        return
      }
      const reviews = await Review.find({ productId: request.params.id, status: 'approved' })
        .populate('customerId', 'name')
        .sort({ createdAt: -1 })
        .lean()
        .exec()
      const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0
      response.json({ averageRating: Math.round(average * 10) / 10, reviewCount: reviews.length, reviews })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.post('/api/products/:id/reviews', requireUser, async (request, response, next) => {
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
        status: 'pending',
      })
      response.status(201).json({ review })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.patch('/api/reviews/:id', requireUser, async (request, response, next) => {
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
        { ...changes, status: 'pending' },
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
  })

  app.delete('/api/reviews/:id', requireUser, async (request, response, next) => {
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
  })

  app.get('/api/admin/reviews', requireUser, requireAdmin, async (_request, response, next) => {
    try {
      const reviews = await Review.find().populate('customerId', 'name email').populate('productId', 'name').sort({ createdAt: -1 }).lean().exec()
      response.json({ reviews })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.patch('/api/admin/reviews/:id', requireUser, requireAdmin, async (request, response, next) => {
    try {
      if (!mongoose.isValidObjectId(request.params.id)) {
        response.status(400).json({ message: 'Invalid review ID.' })
        return
      }
      const { status } = request.body as { status?: unknown }
      if (!['pending', 'approved', 'rejected'].includes(String(status))) {
        response.status(400).json({ message: 'Invalid review status.' })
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
  })

  app.get('/api/categories', async (_request, response, next) => {
    try {
      const categories = await Category.find().sort({ categoryName: 1 }).lean().exec()
      response.json({ categories })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/notifications', requireUser, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      const notifications = await Notification.find({ userId: user.id }).sort({ createdAt: -1 }).lean().exec()
      response.json({ notifications })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.patch('/api/notifications/:id/read', requireUser, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      if (!mongoose.isValidObjectId(request.params.id)) {
        response.status(400).json({ message: 'Invalid notification ID.' })
        return
      }
      const notification = await Notification.findOneAndUpdate(
        { _id: request.params.id, userId: user.id },
        { isRead: true },
        { new: true },
      ).exec()
      if (!notification) {
        response.status(404).json({ message: 'Notification not found.' })
        return
      }
      response.json({ notification })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.patch('/api/notifications/read-all', requireUser, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      await Notification.updateMany({ userId: user.id, isRead: false }, { isRead: true }).exec()
      response.json({ updated: true })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/promotions/validate/:code', async (request, response, next) => {
    try {
      const code = String(request.params.code).trim().toUpperCase()
      if (!code) {
        response.status(400).json({ message: 'Promotion code is required.' })
        return
      }
      const now = new Date()
      const promotion = await Promotion.findOne({ code, isActive: true, startDate: { $lte: now }, endDate: { $gte: now } }).exec()
      if (!promotion || promotion.usageCount >= promotion.usageLimit) {
        response.status(404).json({ message: 'Promotion is invalid or unavailable.' })
        return
      }
      response.json({
        promotion: {
          code: promotion.code,
          discountType: promotion.discountType,
          discountValue: promotion.discountValue,
          minimumPurchase: promotion.minimumPurchase,
          maximumDiscount: promotion.maximumDiscount,
        },
      })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/admin/promotions', requireUser, requireAdmin, async (_request, response, next) => {
    try {
      const promotions = await Promotion.find().sort({ createdAt: -1 }).lean().exec()
      response.json({ promotions })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.post('/api/admin/promotions', requireUser, requireAdmin, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      const body = request.body as Record<string, unknown>
      const allowed = ['name', 'description', 'code', 'discountType', 'discountValue', 'minimumPurchase', 'maximumDiscount', 'applicableProducts', 'applicableCategories', 'startDate', 'endDate', 'usageLimit', 'isActive']
      const input: Record<string, unknown> = { createdBy: user.id }
      for (const field of allowed) if (Object.prototype.hasOwnProperty.call(body, field)) input[field] = body[field]
      input.code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : ''
      if (typeof input.name !== 'string' || !input.name.trim() || !input.code || !['percentage', 'fixed'].includes(String(input.discountType))) {
        response.status(400).json({ message: 'Name, code, and a valid discount type are required.' })
        return
      }
      const discountValue = Number(input.discountValue)
      if (!Number.isFinite(discountValue) || discountValue < 0 || (input.discountType === 'percentage' && discountValue > 100)) {
        response.status(400).json({ message: 'Invalid discount value.' })
        return
      }
      const startDate = new Date(String(input.startDate))
      const endDate = new Date(String(input.endDate))
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
        response.status(400).json({ message: 'Start and end dates are invalid.' })
        return
      }
      const usageLimit = Number(input.usageLimit)
      if (!Number.isInteger(usageLimit) || usageLimit < 1) {
        response.status(400).json({ message: 'Usage limit must be at least 1.' })
        return
      }
      input.discountValue = discountValue
      input.minimumPurchase = Number(input.minimumPurchase ?? 0)
      input.startDate = startDate
      input.endDate = endDate
      input.usageLimit = usageLimit
      const promotion = await Promotion.create(input)
      response.status(201).json({ promotion })
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes('duplicate key')) {
        response.status(409).json({ message: 'Promotion code already exists.' })
        return
      }
      next(error)
    }
  })

  app.patch('/api/admin/promotions/:id', requireUser, requireAdmin, async (request, response, next) => {
    try {
      if (!mongoose.isValidObjectId(request.params.id)) {
        response.status(400).json({ message: 'Invalid promotion ID.' })
        return
      }
      const body = request.body as Record<string, unknown>
      const changes: Record<string, unknown> = {}
      for (const field of ['name', 'description', 'code', 'discountType', 'discountValue', 'minimumPurchase', 'maximumDiscount', 'applicableProducts', 'applicableCategories', 'startDate', 'endDate', 'usageLimit', 'isActive']) {
        if (Object.prototype.hasOwnProperty.call(body, field)) changes[field] = body[field]
      }
      if (typeof changes.code === 'string') changes.code = changes.code.trim().toUpperCase()
      if (typeof changes.discountValue === 'number' && (changes.discountValue < 0 || (changes.discountType === 'percentage' && changes.discountValue > 100))) {
        response.status(400).json({ message: 'Invalid discount value.' })
        return
      }
      const promotion = await Promotion.findByIdAndUpdate(request.params.id, changes, { new: true, runValidators: true }).exec()
      if (!promotion) {
        response.status(404).json({ message: 'Promotion not found.' })
        return
      }
      response.json({ promotion })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.delete('/api/admin/promotions/:id', requireUser, requireAdmin, async (request, response, next) => {
    try {
      if (!mongoose.isValidObjectId(request.params.id)) {
        response.status(400).json({ message: 'Invalid promotion ID.' })
        return
      }
      const promotion = await Promotion.findByIdAndUpdate(request.params.id, { isActive: false }, { new: true }).exec()
      if (!promotion) {
        response.status(404).json({ message: 'Promotion not found.' })
        return
      }
      response.json({ promotion })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/cart', requireUser, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      const customer = await Customer.findOne({ userId: user.id }).exec()
      if (!customer) {
        response.json({ cart: { items: [] } })
        return
      }
      const cart = await Cart.findOne({ customerId: customer._id }).populate('items.productId').exec()
      response.json({ cart: cart ?? { items: [] } })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.put('/api/cart', requireUser, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      const customer = await Customer.findOne({ userId: user.id }).exec()
      if (!customer) {
        response.status(400).json({ message: 'Customer profile is missing.' })
        return
      }
      const { items } = request.body as { items?: unknown[] }
      if (!Array.isArray(items)) {
        response.status(400).json({ message: 'Cart items are required.' })
        return
      }
      const cartItemsMap = new Map<string, number>()
      for (const rawItem of items) {
        const value = rawItem as { productId?: unknown; quantity?: unknown }
        const productId = typeof value.productId === 'string' ? value.productId : ''
        const quantity = Number(value.quantity)
        if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
          response.status(400).json({ message: 'Cart contains an invalid product or quantity.' })
          return
        }
        cartItemsMap.set(productId, Math.min(99, (cartItemsMap.get(productId) ?? 0) + quantity))
      }
      const cartItems = Array.from(cartItemsMap, ([productId, quantity]) => ({ productId, quantity }))
      const cart = await Cart.findOneAndUpdate(
        { customerId: customer._id },
        { customerId: customer._id, items: cartItems, isActive: true },
        { upsert: true, new: true },
      ).populate('items.productId').exec()
      response.json({ cart })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.delete('/api/cart', requireUser, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      const customer = await Customer.findOne({ userId: user.id }).exec()
      if (customer) await Cart.findOneAndUpdate({ customerId: customer._id }, { items: [], isActive: true }).exec()
      response.json({ cart: { items: [] } })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/orders/me', requireUser, async (request, response, next) => {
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
  })

  app.get('/api/admin/users', requireUser, requireAdmin, async (_request, response, next) => {
    try {
      const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 }).lean().exec()
      response.json({ users })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.post('/api/orders', requireUser, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      const { items, paymentMethod, shippingAddress, promotionCode } = request.body as Record<string, unknown>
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
      let discountAmount = 0
      let discountSnapshot: Record<string, unknown> | undefined
      let checkedPromotionId: mongoose.Types.ObjectId | null = null
      if (typeof promotionCode === 'string' && promotionCode.trim()) {
        const now = new Date()
        const promotion = await Promotion.findOne({
          code: promotionCode.trim().toUpperCase(),
          isActive: true,
          startDate: { $lte: now },
          endDate: { $gte: now },
        }).exec()
        if (!promotion || promotion.usageCount >= promotion.usageLimit) {
          response.status(400).json({ message: 'Promotion is invalid or unavailable.' })
          return
        }
        if (subtotal < promotion.minimumPurchase) {
          response.status(400).json({ message: `Minimum purchase is $${promotion.minimumPurchase.toFixed(2)}.` })
          return
        }
        const eligible = promotion.applicableProducts.length === 0 && promotion.applicableCategories.length === 0
          || orderItems.some((item) => promotion.applicableProducts.some((id) => id.toString() === item.productId.toString()))
        let categoryEligible = false
        if (promotion.applicableCategories.length > 0) {
          for (const item of orderItems) {
            const product = await Product.findById(item.productId).exec()
            if (product?.categoryId && promotion.applicableCategories.some((id) => id.toString() === product.categoryId?.toString())) categoryEligible = true
          }
        }
        if (!eligible && !categoryEligible) {
          response.status(400).json({ message: 'Promotion does not apply to the products in this cart.' })
          return
        }
        discountAmount = promotion.discountType === 'percentage'
          ? subtotal * (promotion.discountValue / 100)
          : promotion.discountValue
        if (promotion.maximumDiscount !== undefined && promotion.maximumDiscount !== null) discountAmount = Math.min(discountAmount, promotion.maximumDiscount)
        discountAmount = Math.min(discountAmount, subtotal)
        discountAmount = Math.round(discountAmount * 100) / 100
        discountSnapshot = {
          promotionId: promotion._id,
          code: promotion.code,
          discountType: promotion.discountType,
          discountValue: promotion.discountValue,
          amount: discountAmount,
        }
        checkedPromotionId = promotion._id
      }
      const total = Math.round((subtotal - discountAmount + shipping) * 100) / 100
      const paymentMethodTyped = paymentMethod as 'card' | 'paypal' | 'cash_on_delivery'
      const session = await mongoose.startSession()
      let createdOrderId = ''
      let createdStatus = 'pending'
      await session.withTransaction(async () => {
        if (checkedPromotionId) {
          const redemption = await Promotion.findOneAndUpdate(
            { _id: checkedPromotionId, isActive: true, $expr: { $lt: ['$usageCount', '$usageLimit'] } },
            { $inc: { usageCount: 1 } },
            { new: true, session },
          ).exec()
          if (!redemption) throw new Error('Promotion has reached its usage limit.')
        }
        for (const item of orderItems) {
          const updated = await Product.updateOne(
            { _id: item.productId, inventory: { $gte: item.quantity } },
            { $inc: { inventory: -item.quantity } },
          ).session(session)
          if (updated.modifiedCount !== 1) throw new Error('Inventory changed during checkout.')
        }
        const orderNumber = `JAM-${Date.now().toString().slice(-8)}-${randomBytes(3).toString('hex').toUpperCase()}`
        const [order] = await Order.create([{ orderNumber, customerId: customer._id, items: orderItems, subtotal: Math.round(subtotal * 100) / 100, shipping, total, shippingAddress: address, discount: discountSnapshot, fulfillmentStatus: 'pending', statusHistory: [{ status: 'pending', changedAt: new Date() }] }], { session })
        await Payment.create([{ orderId: order._id, method: paymentMethodTyped, status: 'pending', amount: total }], { session })
        createdOrderId = order._id.toString()
        createdStatus = order.fulfillmentStatus
      })
      await session.endSession()
      await Notification.create({
        userId: user.id,
        title: 'Order confirmed',
        message: `Your order #${createdOrderId.slice(-8)} was placed successfully.`,
        type: 'order',
        relatedOrderId: createdOrderId,
      })
      const admins = await User.find({ role: 'admin' }).select('_id').lean().exec()
      if (admins.length) {
        await Notification.insertMany(admins.map((admin) => ({
          userId: admin._id,
          title: 'New order received',
          message: `A new order #${createdOrderId.slice(-8)} was placed.`,
          type: 'admin',
          relatedOrderId: createdOrderId,
        })))
      }
      response.status(201).json({ order: { id: createdOrderId, status: createdStatus, total } })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.get('/api/admin/orders', requireUser, requireAdmin, async (_request, response, next) => {
    try {
      const orders = await Order.find().populate('customerId', 'name email phone addresses').sort({ createdAt: -1 }).lean().exec()
      const payments = await Payment.find({ orderId: { $in: orders.map((order) => order._id) } }).lean().exec()
      const paymentByOrder = new Map(payments.map((payment) => [payment.orderId.toString(), payment]))
      response.json({ orders: orders.map((order) => ({ ...order, payment: paymentByOrder.get(order._id.toString()) ?? null })) })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.patch('/api/admin/orders/:id', requireUser, requireAdmin, async (request, response, next) => {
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
      const customer = await Customer.findById(existingOrder.customerId).exec()
      if (customer) {
        const notificationType = fulfillmentStatus === 'cancelled' ? 'cancellation' : fulfillmentStatus === 'delivered' ? 'delivery' : fulfillmentStatus === 'shipped' ? 'shipping' : 'order'
        await Notification.create({
          userId: customer.userId,
          title: `Order ${fulfillmentStatus}`,
          message: `Order #${existingOrder._id.toString().slice(-8)} is now ${fulfillmentStatus}.`,
          type: notificationType,
          relatedOrderId: existingOrder._id,
        })
      }
      response.json({ order })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.patch('/api/admin/orders/:id/payment', requireUser, requireAdmin, async (request, response, next) => {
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
  })

  app.get('/api/admin/products', requireUser, requireAdmin, async (_request, response, next) => {
    try {
      const products = await Product.find().populate('categoryId', 'categoryName').sort({ createdAt: -1 }).lean().exec()
      response.json({ products: products.map((product) => ({ ...product, category: (product.categoryId as { categoryName?: string } | null)?.categoryName ?? '' })) })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.post('/api/admin/products', requireUser, requireAdmin, async (request, response, next) => {
    try {
      const user = response.locals.user as { id: string }
      const { name, description, price, categoryId, image, color, badge, inventory } = request.body as Record<string, unknown>
      if (typeof name !== 'string' || typeof description !== 'string' || typeof price !== 'number') {
        response.status(400).json({ message: 'Name, description, and price are required.' })
        return
      }
      if (price < 0 || !Number.isFinite(price) || (typeof inventory === 'number' && (!Number.isInteger(inventory) || inventory < 0))) {
        response.status(400).json({ message: 'Price and inventory must be valid non-negative values.' })
        return
      }
      if (!mongoose.isValidObjectId(String(categoryId))) {
        response.status(400).json({ message: 'A valid category is required.' })
        return
      }
      const productData: Record<string, unknown> = { name, description, price, categoryId, image: typeof image === 'string' ? image : '', color: typeof color === 'string' ? color : '#e85d4a', inventory: typeof inventory === 'number' ? inventory : 0, createdBy: user.id }
      if (typeof badge === 'string' && badge.trim()) productData.badge = badge
      const product = await Product.create(productData)
      response.status(201).json({ product })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.patch('/api/admin/products/:id', requireUser, requireAdmin, async (request, response, next) => {
    try {
      const productId = String(request.params.id)
      if (!mongoose.isValidObjectId(productId)) {
        response.status(400).json({ message: 'Invalid product ID.' })
        return
      }
      const body = request.body as Record<string, unknown>
      const changes: Record<string, unknown> = {}
      for (const field of ['name', 'description', 'price', 'categoryId', 'image', 'color', 'badge', 'inventory', 'isActive']) {
        if (Object.prototype.hasOwnProperty.call(body, field)) changes[field] = body[field]
      }
      if (typeof changes.price === 'number' && (changes.price < 0 || !Number.isFinite(changes.price))) {
        response.status(400).json({ message: 'Price must be a non-negative number.' })
        return
      }
      if (typeof changes.inventory === 'number' && (!Number.isInteger(changes.inventory) || changes.inventory < 0)) {
        response.status(400).json({ message: 'Inventory must be a non-negative integer.' })
        return
      }
      const product = await Product.findByIdAndUpdate(productId, changes, { new: true, runValidators: true }).exec()
      if (!product) {
        response.status(404).json({ message: 'Product not found.' })
        return
      }
      response.json({ product })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.delete('/api/admin/products/:id', requireUser, requireAdmin, async (request, response, next) => {
    try {
      const productId = String(request.params.id)
      if (!mongoose.isValidObjectId(productId)) {
        response.status(400).json({ message: 'Invalid product ID.' })
        return
      }
      const product = await Product.findByIdAndUpdate(productId, { isActive: false }, { new: true }).exec()
      if (!product) {
        response.status(404).json({ message: 'Product not found.' })
        return
      }
      response.json({ deleted: true })
    } catch (error: unknown) {
      next(error)
    }
  })

  app.use((_request, response) => {
    response.status(404).json({ message: 'API route not found.' })
  })

  app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
    void next
    if (error instanceof mongoose.Error.CastError) {
      response.status(400).json({ message: 'Invalid resource ID.' })
      return
    }
    console.error(error)
    response.status(500).json({ message: 'An unexpected server error occurred.' })
  })

  return app
}
