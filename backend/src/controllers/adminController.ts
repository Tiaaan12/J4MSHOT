import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { User } from '../models/User.js'
import { Customer } from '../models/Customer.js'
import { Order } from '../models/Order.js'

export async function listUsers(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const users = await User.find({ role: 'user' })
      .select('name email role accountStatus createdAt')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
    const customers = await Customer.find({ userId: { $in: users.map((user) => user._id) } })
      .select('userId phone addresses')
      .lean()
      .exec()
    const customerByUser = new Map(customers.map((customer) => [customer.userId.toString(), customer]))
    const orderCounts = await Order.aggregate<{ _id: mongoose.Types.ObjectId; totalOrders: number }>([
      { $group: { _id: '$customerId', totalOrders: { $sum: 1 } } },
    ]).exec()
    const orderCountByCustomer = new Map(orderCounts.map((entry) => [entry._id.toString(), entry.totalOrders]))
    response.json({
      users: users.map((user) => {
        const customer = customerByUser.get(user._id.toString())
        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          accountStatus: user.accountStatus,
          createdAt: user.createdAt,
          phone: customer?.phone ?? '',
          addresses: customer?.addresses ?? [],
          totalOrders: customer ? orderCountByCustomer.get(customer._id.toString()) ?? 0 : 0,
        }
      }),
    })
  } catch (error: unknown) {
    next(error)
  }
}
