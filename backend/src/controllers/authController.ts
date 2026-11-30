import { createHash, randomBytes } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { authenticateUser, createSession, createUser, getUserFromRequest, hashPassword, normalizeEmail } from '../auth.js'
import { Admin } from '../models/Admin.js'
import { Customer } from '../models/Customer.js'
import { User } from '../models/User.js'
import { sendPasswordResetEmail } from '../email.js'
import { clearSessionCookie, issueCsrfToken, setSessionCookie } from '../sessionCookies.js'
import { validatePassword } from '../utils/passwordValidation.js'

const PASSWORD_RESET_TTL_MS = 20 * 60 * 1000
const PASSWORD_RESET_RESPONSE = 'If an account exists for that email, a password reset link will be sent.'
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function signUp(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password } = request.body as Record<string, unknown>
    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof email !== 'string' ||
      !emailPattern.test(email) ||
      typeof password !== 'string' ||
      !validatePassword(password)
    ) {
      response.status(400).json({
        message: 'Enter a valid name and email. Password must have at least 12 characters, including uppercase, lowercase, a number, and a special character.',
      })
      return
    }
        const normalizedEmail = normalizeEmail(email)
    const user = await createUser(name.trim(), normalizedEmail, password, 'user')
    if (user.role === 'user') {
      await Customer.create({ userId: user.id })
    } else if (user.role === 'admin') {
      await Admin.create({ userId: user.id })
    }
    setSessionCookie(response, await createSession(user.id))
    response.status(201).json({ user })
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes('duplicate key')) {
      response.status(409).json({ message: 'An account with that email already exists.' })
      return
    }  next(error) } }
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
    setSessionCookie(response, await createSession(user.id))
    response.json({ user })
  } catch (error: unknown) {
    next(error)
  }
}

export function getCsrfToken(request: Request, response: Response): void {
  response.json({ csrfToken: issueCsrfToken(request, response) })
}

export function logOut(_request: Request, response: Response): void {
  clearSessionCookie(response)
  response.status(204).end()
}

export async function requestPasswordReset(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const body = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {}
    const email = typeof body.email === 'string' ? normalizeEmail(body.email) : ''
    if (!emailPattern.test(email)) {
      response.status(202).json({ message: PASSWORD_RESET_RESPONSE })
      return
    }

    const user = await User.findOne({ email, accountStatus: 'active' }).select('_id email').exec()
    if (user) {
      const token = randomBytes(32).toString('hex')
      const tokenHash = createHash('sha256').update(token).digest('hex')
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS)
      const resetRecord = await User.updateOne(
        { _id: user._id, accountStatus: 'active' },
        { $set: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt } },
      ).exec()

      if (resetRecord.modifiedCount === 1) {
        try {
          await sendPasswordResetEmail(user.email, token)
        } catch (error: unknown) {
          console.error('Password reset email delivery failed:', error instanceof Error ? error.message : 'Unknown email delivery error.')
        }
      }
    }

    response.status(202).json({ message: PASSWORD_RESET_RESPONSE })
  } catch (error: unknown) {
    next(error)
  }
}

export async function resetPassword(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const body = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {}
    const token = typeof body.token === 'string' ? body.token : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : ''

    if (!/^[a-f\d]{64}$/i.test(token)) {
      response.status(400).json({ message: 'This password reset link is invalid or expired.' })
      return
    }
    if (!validatePassword(password)) {
      response.status(400).json({
        message: 'Password must have at least 12 characters, including uppercase, lowercase, a number, and a special character.',
      })
      return
    }
    if (password !== confirmPassword) {
      response.status(400).json({ message: 'Passwords do not match.' })
      return
    }

    const tokenHash = createHash('sha256').update(token).digest('hex')
    const validToken = await User.exists({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    })
    if (!validToken) {
      response.status(400).json({ message: 'This password reset link is invalid or expired.' })
      return
    }

    const passwordHash = await hashPassword(password)
    const user = await User.findOneAndUpdate(
      {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
        accountStatus: 'active',
      },
      {
        $set: { passwordHash },
        $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 },
        $inc: { sessionVersion: 1 },
      },
      { new: true, runValidators: true },
    ).exec()
    if (!user) {
      response.status(400).json({ message: 'This password reset link is invalid or expired.' })
      return
    }

    response.json({ message: 'Password updated. Please log in with your new password.' })
  } catch (error: unknown) {
    next(error)
  }
}

export async function getCurrentUser(request: Request, response: Response): Promise<void> {
  const user = await getUserFromRequest(request)
  if (!user) {
    clearSessionCookie(response)
    response.json({ user: null })
    return
  }
  const customer = await Customer.findOne({ userId: user.id }).lean().exec()
  response.json({ user: customer ? { ...user, phone: customer.phone, addresses: customer.addresses } : user })
}

export async function updateCurrentCustomer(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = await getUserFromRequest(request)
    if (!user) {
      clearSessionCookie(response)
      response.status(401).json({ message: 'Please log in to continue.' })
      return
    }
    const customer = await Customer.findOne({ userId: user.id }).exec()
    if (!customer) {
      response.status(404).json({ message: 'Customer profile not found.' })
      return
    }
    const body = request.body as Record<string, unknown>
    if (typeof body.phone === 'string') customer.phone = body.phone.trim()
    if (typeof body.name === 'string' && body.name.trim().length >= 2) {
      const linkedUser = await User.findById(customer.userId).exec()
      if (!linkedUser) {
        response.status(404).json({ message: 'User account not found.' })
        return
      }
      linkedUser.name = body.name.trim()
      await linkedUser.save()
    }
    await customer.save()
    const linkedUser = await User.findById(customer.userId).select('name').lean().exec()
    response.json({ customer: { name: linkedUser?.name ?? user.name, phone: customer.phone ?? '', addresses: customer.addresses } })
  } catch (error: unknown) {
    next(error)
  }
}
