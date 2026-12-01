import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { Product } from '../models/Product.js'
import { Category } from '../models/Category.js'

function applyDynamicBadges<T extends { inventory: number; isActive: boolean; createdAt: Date | string }>(products: T[]): Array<T & { badge?: 'Bestseller' | 'New' | 'Limited' }> {
  const activeProducts = products.filter((product) => product.isActive)
  const lowestStock = activeProducts.length > 0
    ? Math.min(...activeProducts.map((product) => product.inventory))
    : Number.POSITIVE_INFINITY
  const newProductCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000

  return products.map((product) => {
    const createdAt = new Date(product.createdAt).getTime()
    let badge: 'Bestseller' | 'New' | 'Limited' | undefined
    if (product.isActive && createdAt >= newProductCutoff) badge = 'New'
    else if (product.isActive && product.inventory === lowestStock) badge = 'Bestseller'
    else if (product.isActive && product.inventory <= 5) badge = 'Limited'
    return { ...product, badge }
  })
}

export async function listActiveProducts(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const products = await Product.find({ isActive: true }).populate('categoryId', 'categoryName').sort({ createdAt: 1 }).lean().exec()
    response.json({ products: applyDynamicBadges(products).map((product) => ({ ...product, category: (product.categoryId as { categoryName?: string } | null)?.categoryName ?? 'Curious' })) })
  } catch (error: unknown) {
    next(error)
  }
}

export async function listAdminProducts(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const products = await Product.find().populate('categoryId', 'categoryName').sort({ createdAt: -1 }).lean().exec()
    response.json({ products: applyDynamicBadges(products).map((product) => ({ ...product, category: (product.categoryId as { categoryName?: string } | null)?.categoryName ?? '' })) })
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
    response.status(201).json({ product: { ...product.toObject(), badge: 'New' } })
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
    const activeProducts = await Product.find({ isActive: true }).lean().exec()
    const badge = applyDynamicBadges(activeProducts).find((item) => String(item._id) === productId)?.badge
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
