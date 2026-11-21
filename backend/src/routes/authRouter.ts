import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { getCurrentUser, logIn, signUp, updateCurrentCustomer } from '../controllers/authController.js'
import { requireUser } from '../auth.js'

export const authRouter = Router()

const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: 'Too many account creation attempts. Try again later.' },
})

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: 'Too many authentication attempts. Try again later.' },
})

authRouter.post('/auth/signup', signupLimiter, signUp)
authRouter.post('/auth/login', loginLimiter, logIn)
authRouter.get('/auth/me', getCurrentUser)
authRouter.patch('/auth/me/profile', requireUser, updateCurrentCustomer)
