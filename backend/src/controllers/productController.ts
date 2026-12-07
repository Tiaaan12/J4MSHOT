import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { Product } from '../models/Product.js'
import { Category } from '../models/Category.js'
import { Order, Payment } from '../models/Order.js'

type ProductBadge = 'Bestseller' | 'New' | 'Limited'
type BadgeProduct = {
  _id: unknown
  badge?: ProductBadge | null
  inventory?: number
  isActive: boolean
  createdAt?: Date | string
}

async function getUnitsSoldInLast30Days(): Promise<Map<string, number>> {
  const now = new Date()
  const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const sales = await Payment.aggregate<{ _id: mongoose.Types.ObjectId; unitsSold: number }>([
    {
      $match: {
        status: 'paid',
        paidAt: { $gte: cutoff, $lte: now },
        transactionReference: { $type: 'string', $ne: '' },
      },
    },
    {
      $lookup: {
        from: Order.collection.name,
        localField: 'orderId',
        foreignField: '_id',
        as: 'order',
      },
    },
    { $unwind: '$order' },
    {
      $match: {
        'order.fulfillmentStatus': { $ne: 'cancelled' },
        $expr: {
          $eq: [
            { $round: [{ $multiply: ['$amount', 100] }, 0] },
            { $round: [{ $multiply: ['$order.total', 100] }, 0] },
          ],
        },
      },
    },
    { $unwind: '$order.items' },
    {
      $group: {
        _id: '$order.items.productId',
        unitsSold: { $sum: '$order.items.quantity' },
      },
    },
  ]).exec()
  return new Map(sales.map((sale) => [sale._id.toString(), sale.unitsSold]))
}

function applyDynamicBadges<T extends BadgeProduct>(
  products: T[],
  unitsSoldByProduct: ReadonlyMap<string, number>,
): Array<Omit<T, 'badge'> & { badge?: ProductBadge }> {
  const now = Date.now()
  const newProductCutoff = now - 30 * 24 * 60 * 60 * 1000
  const eligibleProducts = products.filter((product) => (
    product.isActive
    && typeof product.inventory === 'number'
    && Number.isFinite(product.inventory)
    && product.createdAt !== undefined
    && Number.isFinite(new Date(product.createdAt).getTime())
  ))
  const bestsellerIds = new Set(
    eligibleProducts
      .filter((product) => (unitsSoldByProduct.get(String(product._id)) ?? 0) >= 5)
      .sort((left, right) => (
        (unitsSoldByProduct.get(String(right._id)) ?? 0) - (unitsSoldByProduct.get(String(left._id)) ?? 0)
        || String(left._id).localeCompare(String(right._id))
      ))
      .slice(0, 5)
      .map((product) => String(product._id)),
  )

  return products.map((product) => {
    if (!product.isActive) return { ...product, badge: undefined }
    const createdAt = product.createdAt === undefined ? Number.NaN : new Date(product.createdAt).getTime()
    if (
      typeof product.inventory !== 'number'
      || !Number.isFinite(product.inventory)
      || !Number.isFinite(createdAt)
    ) {
      return { ...product, badge: product.badge ?? undefined }
    }

    let badge: ProductBadge | undefined
    if (product.inventory <= 5) badge = 'Limited'
    else if (bestsellerIds.has(String(product._id))) badge = 'Bestseller'
    else if (createdAt >= newProductCutoff && createdAt <= now) badge = 'New'
    return { ...product, badge }
  })
}

export async function listActiveProducts(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const [products, unitsSoldByProduct] = await Promise.all([
      Product.find({ isActive: true }).populate('categoryId', 'categoryName').sort({ createdAt: 1 }).lean().exec(),
      getUnitsSoldInLast30Days(),
    ])
    response.json({ products: applyDynamicBadges(products, unitsSoldByProduct).map((product) => ({ ...product, category: (product.categoryId as { categoryName?: string } | null)?.categoryName ?? 'Curious' })) })
  } catch (error: unknown) {
    next(error)
  }
}

export async function listAdminProducts(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const [products, unitsSoldByProduct] = await Promise.all([
      Product.find().populate('categoryId', 'categoryName').sort({ createdAt: -1 }).lean().exec(),
      getUnitsSoldInLast30Days(),
    ])
    response.json({ products: applyDynamicBadges(products, unitsSoldByProduct).map((product) => ({ ...product, category: (product.categoryId as { categoryName?: string } | null)?.categoryName ?? '' })) })
  } catch (error: unknown) {
    next(error)
  }
}

export async function createProduct(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = response.locals.user as { id: string }
    const { name, description, price, categoryId, category, image, color, inventory } = request.body as Record<string, unknown>
    if (typeof name !== 'string' || typeof description !== 'string' || typeof price !== 'number') {
      response.status(400).json({ message: 'Name, description, and price are required.' })
      return
    }
    if (price < 0 || !Number.isFinite(price) || (typeof inventory === 'number' && (!Number.isInteger(inventory) || inventory < 0))) {
      response.status(400).json({ message: 'Price and inventory must be valid non-negative values.' })
      return }
    let resolvedCategoryId = typeof categoryId === 'string' ? categoryId : ''
    if (!mongoose.isValidObjectId(resolvedCategoryId) && typeof category === 'string' && category.trim()) {
      const categoryName = category.trim()
      const categoryRecord = await Category.findOneAndUpdate(
        { categoryName: { $regex: `^${categoryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
        { $set: { isActive: true }, $setOnInsert: { categoryName } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).exec()
      resolvedCategoryId = categoryRecord._id.toString()
    }
    if (!mongoose.isValidObjectId(resolvedCategoryId)) {
      response.status(400).json({ message: 'A valid category is required.' })
      return }
    const productData: Record<string, unknown> = {
      name, description, price, categoryId: resolvedCategoryId,
      image: typeof image === 'string' ? image : '',
      color: typeof color === 'string' ? color : '#e85d4a',
      inventory: typeof inventory === 'number' ? inventory : 0,
      createdBy: user.id,
    }
    const product = await Product.create(productData)
    const [dynamicProduct] = applyDynamicBadges([product.toObject()], new Map())
    response.status(201).json({ product: { ...product.toObject(), badge: dynamicProduct.badge } })
  } catch (error: unknown) {
    next(error) }}

export async function updateProduct(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const productId = String(request.params.id)
    if (!mongoose.isValidObjectId(productId)) {
      response.status(400).json({ message: 'Invalid product ID.' })
      return
    }
    const body = request.body as Record<string, unknown>
    const changes: Record<string, unknown> = {}
    for (const field of ['name', 'description', 'price', 'categoryId', 'image', 'color', 'inventory', 'isActive']) {
      if (Object.prototype.hasOwnProperty.call(body, field)) changes[field] = body[field]
    }
    if (typeof body.category === 'string' && body.category.trim()) {
      const categoryName = body.category.trim()
      const categoryRecord = await Category.findOneAndUpdate(
        { categoryName: { $regex: `^${categoryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
        { $set: { isActive: true }, $setOnInsert: { categoryName } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).exec()
      changes.categoryId = categoryRecord._id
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
      return }
    const [activeProducts, unitsSoldByProduct] = await Promise.all([
      Product.find({ isActive: true }).lean().exec(),
      getUnitsSoldInLast30Days(),
    ])
    const badge = applyDynamicBadges(activeProducts, unitsSoldByProduct).find((item) => String(item._id) === productId)?.badge
    response.json({ product: { ...product.toObject(), badge } })
  } catch (error: unknown) {
    next(error)  }}

export async function deactivateProduct(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const productId = String(request.params.id)
    if (!mongoose.isValidObjectId(productId)) {
      response.status(400).json({ message: 'Invalid product ID.' })
      return
    }
    const product = await Product.findByIdAndDelete(productId).exec()
    if (!product) {
      response.status(404).json({ message: 'Product not found.' })
      return
    }
    response.json({ deleted: true })
  } catch (error: unknown) {
    next(error)
  }
}
