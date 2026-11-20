import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { Cart } from '../models/Cart.js'
import { Customer } from '../models/Customer.js'

export async function getCart(_request: Request, response: Response, next: NextFunction): Promise<void> {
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
}

export async function saveCart(request: Request, response: Response, next: NextFunction): Promise<void> {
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
}

export async function clearCart(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = response.locals.user as { id: string }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (customer) await Cart.findOneAndUpdate({ customerId: customer._id }, { items: [], isActive: true }).exec()
    response.json({ cart: { items: [] } })
  } catch (error: unknown) {
    next(error)
  }
}
