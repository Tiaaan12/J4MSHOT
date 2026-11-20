import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { getCurrentUser, logIn, signUp } from '../controllers/authController.js'

export const authRouter = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Try again later.' },
})

authRouter.post('/auth/signup', authLimiter, signUp)
authRouter.post('/auth/login', authLimiter, logIn)
authRouter.get('/auth/me', getCurrentUser)
