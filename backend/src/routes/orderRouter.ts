import { Router } from 'express'
import { requireAdmin, requireUser } from '../auth.js'
import {
  createOrder,
  listAllOrders,
  listOwnOrders,
  updateOrderStatus,
  updatePaymentStatus,
} from '../controllers/orderController.js'

export const orderRouter = Router()

orderRouter.get('/orders/me', requireUser, listOwnOrders)
orderRouter.post('/orders', requireUser, createOrder)
orderRouter.get('/admin/orders', requireUser, requireAdmin, listAllOrders)
orderRouter.patch('/admin/orders/:id', requireUser, requireAdmin, updateOrderStatus)
orderRouter.patch('/admin/orders/:id/payment', requireUser, requireAdmin, updatePaymentStatus)
