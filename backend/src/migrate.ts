import 'dotenv/config'
import fs from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'
import { connectToDatabase, disconnectFromDatabase } from './db.js'
import { env } from './config/env.js'
import { Admin } from './models/Admin.js'
import { Cart } from './models/Cart.js'
import { Category } from './models/Category.js'
import { Customer } from './models/Customer.js'
import { Order, Payment } from './models/Order.js'
import { Review } from './models/Review.js'
import { User } from './models/User.js'

type LegacyOrder = {
  _id: mongoose.Types.ObjectId
  paymentId?: mongoose.Types.ObjectId
  status?: string
  fulfillmentStatus?: string
  total?: number
}

const applyChanges = process.argv.includes('--apply')

async function writeBackup(label: string, value: unknown): Promise<string> {
  const directory = path.resolve(process.cwd(), 'backups')
  await fs.mkdir(directory, { recursive: true })
  const file = path.join(directory, `jamshot-migration-${label}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  await fs.writeFile(file, JSON.stringify(value, null, 2), 'utf8')
  return file
}

async function auditAndMigrate(): Promise<void> {
  await connectToDatabase(env.mongoUri)
  const orders = mongoose.connection.collection('orders')
  const payments = mongoose.connection.collection('payments')
  const legacyOrders = await orders.find({ paymentId: { $exists: true } }).toArray() as unknown as LegacyOrder[]
  const duplicatePayments = await payments.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { orderId: { $exists: true, $ne: null } } },
    { $group: { _id: '$orderId', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]).toArray()
  const conflicts: string[] = []

  for (const order of legacyOrders) {
    const legacyPaymentId = order.paymentId
    if (!legacyPaymentId || !mongoose.isValidObjectId(legacyPaymentId)) continue
    const payment = await payments.findOne({ _id: legacyPaymentId })
    if (payment?.orderId && payment.orderId.toString() !== order._id.toString()) {
      conflicts.push(`Payment ${legacyPaymentId.toString()} is linked to order ${payment.orderId.toString()} and legacy order ${order._id.toString()}.`)
    }
    const canonical = await payments.findOne({ orderId: order._id })
    if (canonical && canonical._id.toString() !== legacyPaymentId.toString()) {
      conflicts.push(`Order ${order._id.toString()} has two payment records.`)
    }
  }
  if (duplicatePayments.length) conflicts.push(`${duplicatePayments.length} order(s) have multiple payments.`)
  if (conflicts.length) throw new Error(`Migration aborted due to conflicts:\n${conflicts.join('\n')}`)

  const legacySnapshots = legacyOrders.length ? await orders.find({ _id: { $in: legacyOrders.map((order) => order._id) } }).toArray() : []
  const indexDefinitions = [
    { collection: User.collection, keys: { email: 1 }, options: { unique: true, name: 'email_unique' } },
    { collection: Customer.collection, keys: { userId: 1 }, options: { unique: true, name: 'userId_unique' } },
    { collection: Admin.collection, keys: { userId: 1 }, options: { unique: true, name: 'userId_unique' } },
    { collection: Cart.collection, keys: { customerId: 1 }, options: { unique: true, name: 'customerId_unique' } },
    { collection: Payment.collection, keys: { orderId: 1 }, options: { unique: true, name: 'orderId_unique' } },
    { collection: Review.collection, keys: { customerId: 1, productId: 1, orderId: 1 }, options: { unique: true, name: 'customer_product_order_unique' } },
  ] as const

  const userIds = await User.distinct('_id') as mongoose.Types.ObjectId[]
  const customerIds = await Customer.distinct('_id') as mongoose.Types.ObjectId[]
  const orderIds = await Order.distinct('_id') as mongoose.Types.ObjectId[]
  const removedCollectionNames = ['notifications', 'promotions']
  const existingCollections = (await mongoose.connection.db?.listCollections({}, { nameOnly: true }).toArray()) ?? []
  const existingRemovedCollections = existingCollections
    .map((collection) => collection.name)
    .filter((name) => removedCollectionNames.includes(name))
  const report: {
    mode: string
    legacyOrders: number
    duplicatePayments: number
    orphanCounts: Record<string, number>
    indexes: string[]
    removedCollections: string[]
    backup?: string
  } = {
    mode: applyChanges ? 'apply' : 'dry-run',
    legacyOrders: legacyOrders.length,
    duplicatePayments: duplicatePayments.length,
    orphanCounts: {
      customersWithoutUsers: await mongoose.connection.collection('customers').countDocuments({ userId: { $nin: userIds } }),
      adminsWithoutUsers: await mongoose.connection.collection('admins').countDocuments({ userId: { $nin: userIds } }),
      cartsWithoutCustomers: await mongoose.connection.collection('carts').countDocuments({ customerId: { $nin: customerIds } }),
      ordersWithoutCustomers: await mongoose.connection.collection('orders').countDocuments({ customerId: { $nin: customerIds } }),
      paymentsWithoutOrders: await mongoose.connection.collection('payments').countDocuments({ orderId: { $nin: orderIds } }),
      productsWithoutCategories: await mongoose.connection.collection('products').countDocuments({ categoryId: { $nin: await Category.distinct('_id') } }),
      reviewsWithoutOrders: await mongoose.connection.collection('reviews').countDocuments({ orderId: { $nin: orderIds } }),
    },
    indexes: indexDefinitions.map((definition) => `${definition.collection.collectionName}.${definition.options.name}`),
    removedCollections: existingRemovedCollections,
  }

  if (applyChanges) {
    const backup = await writeBackup('legacy-orders', legacySnapshots)
    await mongoose.connection.collection('customers').updateMany({}, { $unset: { name: '' } })
    await mongoose.connection.collection('admins').updateMany({}, { $unset: { name: '' } })
    for (const collectionName of ['customers', 'admins']) {
      const collection = mongoose.connection.collection(collectionName)
      const indexes = await collection.listIndexes().toArray()
      if (indexes.some((index) => index.name === 'email_1')) {
        await collection.dropIndex('email_1')
      }
      await collection.updateMany({}, { $unset: { email: '' } })
    }
    await mongoose.connection.collection('reviews').updateMany(
      { status: { $ne: 'approved' } },
      { $set: { status: 'approved' } },
    )
    for (const collectionName of existingRemovedCollections) {
      const documents = await mongoose.connection.collection(collectionName).find({}).toArray()
      if (documents.length) await writeBackup(collectionName, documents)
      await mongoose.connection.db!.dropCollection(collectionName)
    }
    for (const order of legacyOrders) {
      const legacyPaymentId = order.paymentId
      const payment = legacyPaymentId && mongoose.isValidObjectId(legacyPaymentId)
        ? await payments.findOne({ _id: legacyPaymentId })
        : null
      if (payment) {
        await payments.updateOne({ _id: payment._id, $or: [{ orderId: { $exists: false } }, { orderId: null }] }, { $set: { orderId: order._id } })
      } else {
        await payments.insertOne({ orderId: order._id, method: 'cash_on_delivery', status: 'pending', amount: order.total ?? 0, createdAt: new Date(), updatedAt: new Date() })
      }
      const fulfillmentStatus = order.status === 'paid' ? 'pending' : order.status
      await orders.updateOne({ _id: order._id }, { $set: { fulfillmentStatus: fulfillmentStatus ?? 'pending' }, $unset: { status: '', paymentId: '' } })
    }
    for (const definition of indexDefinitions) {
      const existingIndexes = await definition.collection.listIndexes().toArray()
      const sameKeys = existingIndexes.find((index) => JSON.stringify(index.key) === JSON.stringify(definition.keys))
      if (sameKeys) {
        if (Boolean(sameKeys.unique) !== Boolean(definition.options.unique)) {
          throw new Error(`Index conflict on ${definition.collection.collectionName}: existing index has incompatible uniqueness.`)
        }
        continue
      }
      const sameName = existingIndexes.find((index) => index.name === definition.options.name)
      if (sameName) throw new Error(`Index name conflict on ${definition.collection.collectionName}: ${definition.options.name}.`)
      await definition.collection.createIndex(definition.keys, definition.options)
    }
    report.backup = backup
  }
  console.log(JSON.stringify(report, null, 2))
}

auditAndMigrate().catch((error: unknown) => {
  console.error('Migration failed:', error instanceof Error ? error.message : error)
  process.exitCode = 1
}).finally(async () => {
  await disconnectFromDatabase()
})
