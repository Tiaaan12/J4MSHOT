import { scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Request, Response, NextFunction } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User, type UserDocument } from './models/User.js'
import { env } from './config/env.js'

const scrypt = promisify(scryptCallback)
export type PublicUser = {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
}

export function toPublicUser(user: UserDocument): PublicUser {
  return { id: user._id.toString(), name: user.name, email: user.email, role: user.role as 'user' | 'admin' }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith('$2')) return bcrypt.compare(password, storedHash)
  const [salt, key] = storedHash.split(':')
  if (!salt || !key) return false
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer
  const storedKey = Buffer.from(key, 'hex')
  return storedKey.length === derivedKey.length && timingSafeEqual(storedKey, derivedKey)
}

export async function createUser(name: string, email: string, password: string, role: 'user' | 'admin' = 'user') {
  const user = await User.create({ name, email, passwordHash: await hashPassword(password), role })
  return toPublicUser(user)
}

export async function authenticateUser(email: string, password: string) {
  const user = await User.findOne({ email }).exec()
  if (!user || !(await verifyPassword(password, user.passwordHash))) return null
  if (user.accountStatus === 'disabled') return null
  return toPublicUser(user as UserDocument)
}

export async function createSession(userId: string): Promise<string> {
  if (!env.jwtSecret) throw new Error('JWT_SECRET is not configured.')
  const user = await User.findById(userId).select('sessionVersion').exec()
  if (!user) throw new Error('Cannot create a session for a missing user.')
  return jwt.sign({ sub: userId, ver: user.sessionVersion }, env.jwtSecret, { expiresIn: '8h', issuer: 'jamshot' })
}

export async function getUserFromRequest(request: Request): Promise<PublicUser | null> {
  const authorization = request.header('authorization')
  if (!authorization?.startsWith('Bearer ')) return null
  if (!env.jwtSecret) return null
  try {
    const payload = jwt.verify(authorization.slice(7), env.jwtSecret, { issuer: 'jamshot' })
    const userId = typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null
    const tokenVersion = typeof payload === 'object' && typeof payload.ver === 'number' ? payload.ver : 0
    if (!userId) return null
    const user = await User.findById(userId).exec()
    return user && user.accountStatus === 'active' && user.sessionVersion === tokenVersion
      ? toPublicUser(user as UserDocument)
      : null
  } catch {
    return null
  }
}

export async function requireUser(request: Request, response: Response, next: NextFunction) {
  const user = await getUserFromRequest(request)
  if (!user) {
    response.status(401).json({ message: 'Please log in to continue.' })
    return
  }
  response.locals.user = user
  next()
}

export function requireAdmin(request: Request, response: Response, next: NextFunction) {
  if (response.locals.user.role !== 'admin') {
    response.status(403).json({ message: 'Administrator access is required.' })
    return
  }
  next()
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}
