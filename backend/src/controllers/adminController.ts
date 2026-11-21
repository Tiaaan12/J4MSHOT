import type { Request, Response, NextFunction } from 'express'
import { User } from '../models/User.js'
import { Customer } from '../models/Customer.js'

export async function listUsers(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 }).lean().exec()
    const customers = await Customer.find({ userId: { $in: users.map((user) => user._id) } })
      .select('userId phone addresses')
      .lean()
      .exec()
    const customerByUser = new Map(customers.map((customer) => [customer.userId.toString(), customer]))
    response.json({
      users: users.map((user) => {
        const customer = customerByUser.get(user._id.toString())
        return {
          ...user,
          phone: customer?.phone ?? '',
          addresses: customer?.addresses ?? [],
        }
      }),
    })
  } catch (error: unknown) {
    next(error)
  }
}
