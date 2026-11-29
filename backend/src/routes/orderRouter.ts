import { Router } from 'express'
import { requireAdmin, requireUser } from '../auth.js'
import {
  createOrder,
  listAllOrders,
  listOwnOrders,
  cancelOwnOrder,
  updateOrderStatus,
  correctOrderStatus,
  updatePaymentStatus,
  payCashOnDelivery,
} from '../controllers/orderController.js'

export const orderRouter = Router()

orderRouter.get('/orders/me', requireUser, listOwnOrders)
orderRouter.post('/orders', requireUser, createOrder)
orderRouter.patch('/orders/:id/cancel', requireUser, cancelOwnOrder)
orderRouter.post('/orders/:id/pay-cod', requireUser, payCashOnDelivery)
orderRouter.get('/admin/orders', requireUser, requireAdmin, listAllOrders)
orderRouter.patch('/admin/orders/:id', requireUser, requireAdmin, updateOrderStatus)
orderRouter.patch('/admin/orders/:id/correction', requireUser, requireAdmin, correctOrderStatus)
orderRouter.patch('/admin/orders/:id/payment', requireUser, requireAdmin, updatePaymentStatus)
