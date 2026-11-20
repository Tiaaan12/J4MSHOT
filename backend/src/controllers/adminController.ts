import type { Request, Response, NextFunction } from 'express'
import { User } from '../models/User.js'

export async function listUsers(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 }).lean().exec()
    response.json({ users })
  } catch (error: unknown) {
    next(error)
  }
}
