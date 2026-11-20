import type { Request, Response, NextFunction } from 'express'
import { Category } from '../models/Category.js'

export async function listCategories(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const categories = await Category.find().sort({ categoryName: 1 }).lean().exec()
    response.json({ categories })
  } catch (error: unknown) {
    next(error)
  }
}
