import { Router } from 'express'
import { requireUser } from '../auth.js'
import { clearCart, getCart, saveCart } from '../controllers/cartController.js'

export const cartRouter = Router()

cartRouter.get('/cart', requireUser, getCart)
cartRouter.put('/cart', requireUser, saveCart)
cartRouter.delete('/cart', requireUser, clearCart)
