import type { Request, Response, NextFunction } from 'express'
import { authenticateUser, createSession, createUser, getUserFromRequest, normalizeEmail } from '../auth.js'
import { Admin } from '../models/Admin.js'
import { Customer } from '../models/Customer.js'

export async function signUp(request: Request, response: Response, next: NextFunction): Promise<void> {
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
}

export async function logIn(request: Request, response: Response, next: NextFunction): Promise<void> {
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
}

export async function getCurrentUser(request: Request, response: Response): Promise<void> {
  const user = await getUserFromRequest(request)
  response.json({ user })
}
