import 'dotenv/config'
import fs from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { connectToDatabase, disconnectFromDatabase } from './db.js'
import { env } from './config/env.js'
import { User } from './models/User.js'
import { Customer } from './models/Customer.js'
import { Admin } from './models/Admin.js'
import { Cart } from './models/Cart.js'
import { Category } from './models/Category.js'
import { Product, type ProductDocument } from './models/Product.js'
import { Order } from './models/Order.js'
import { Review } from './models/Review.js'

const DEMO_ADMIN_EMAIL = 'admin@jamshot.com'
const DEMO_ADMIN_PASSWORD = 'JamshotAdmin!2026#Secure'
const DEMO_CUSTOMER_EMAIL = 'customer@jamshot.com'
const DEMO_CUSTOMER_PASSWORD = 'JamshotCustomer!2026#Secure'

const catalog = [
  ['Strawberry Fields', 'Sun-ripened berries, gently cooked with a hint of vanilla.', 12, 'Berry', '#e94c61', 'Bestseller', 'strawberry.png'],
  ['Blueberry Lavender', 'Plump blueberries lifted with fragrant English lavender.', 14, 'Berry', '#6e5bb6', 'Bestseller', 'blueberries.png'],
  ['Peach & Thyme', 'Juicy summer peaches with a fresh, herbal finish.', 13, 'Seasonal', '#f4a45b', 'New', 'peach.png'],
  ['Fig & Black Tea', 'Jammy black mission figs steeped in aromatic black tea.', 15, 'Curious', '#79526b', 'Limited', 'fig.png'],
  ['Cherry Almond', 'Sweet cherries paired with the nutty flavor of almonds.', 16, 'Curious', '#e46858', 'New', 'cherry.png'],
  ['Raspberry Rose', 'Tart raspberries with a delicate hint of rosewater.', 14, 'Berry', '#d94c5e', 'Bestseller', 'raspberry.png'],
  ['Cranberry Orange', 'Tangy cranberries with a bright citrus twist.', 15, 'Berry', '#e46858', 'New', 'cranberries.png'],
  ['Blackberry Sage', 'Deep blackberries with a hint of earthy sage.', 13, 'Berry', '#5b445d', 'Limited', 'blackberries.png'],
  ['Mango Chili', 'Sweet tropical mangoes with a spicy kick of chili.', 14, 'Curious', '#f4a45b', 'New', 'mango.png'],
  ['Apricot Vanilla', 'Juicy apricots with a smooth, creamy vanilla finish.', 15, 'Seasonal', '#f4c27b', 'Bestseller', 'apricot.png'],
  ['Kiwi Lime', 'Tart kiwis with a zesty lime twist.', 13, 'Curious', '#7fcf4d', 'Limited', 'kiwi.png'],
  ['Pineapple Coconut', 'Sweet pineapple with a creamy coconut finish.', 14, 'Curious', '#f4d27b', 'New', 'pineapple.png'],
  ['Grape & Elderflower', 'Juicy grapes with a floral elderflower note.', 15, 'Curious', '#6e5bb6', 'Bestseller', 'grape.png'],
  ['Plum & Cardamom', 'Sweet plums with a warm, spicy cardamom finish.', 14, 'Curious', '#79526b', 'Limited', 'plums.png'],
  ['Pear & Ginger', 'Juicy pears with a zesty ginger kick.', 13, 'Seasonal', '#f4c27b', '', 'pear.png'],
  ['Apple Cinnamon', 'Crisp apples with a warm, comforting cinnamon flavor.', 14, 'Seasonal', '#e94c61', 'Bestseller', 'apples.png'],
  ['Gooseberry & Mint', 'Tart gooseberries with a refreshing mint finish.', 15, 'Curious', '#7fcf4d', 'Limited', 'gooseberry.png'],
  ['Mulberry & Lemon', 'Sweet mulberries with a bright, citrusy lemon twist.', 14, 'Berry', '#6e5bb6', 'New', 'mulberries.png'],
  ['Pomegranate & Rose', 'Tart pomegranates with a delicate rosewater note.', 15, 'Berry', '#e94c61', 'Bestseller', 'pome.png'],
  ['Orange & Cardamom', 'Sweet oranges with a warm, spicy cardamom note.', 14, 'Seasonal', '#f4a45b', 'Limited', 'oranges.png'],
] as const

async function writeBackup(label: string, data: unknown): Promise<string | null> {
  if (data === null) return null
  const backupDir = path.resolve(process.cwd(), 'backups')
  await fs.mkdir(backupDir, { recursive: true })
  const file = path.join(backupDir, `jamshot-${label}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  await fs.writeFile(file, JSON.stringify(data, null, 2), 'utf8')
  return file
}

async function seed() {
  await connectToDatabase(env.mongoUri)
  const uri = new URL(env.mongoUri)
  const databaseName = uri.pathname.replace(/^\//, '') || 'jamshot'

  const before = {
    users: await User.countDocuments(),
    customers: await Customer.countDocuments(),
    admins: await Admin.countDocuments(),
    categories: await Category.countDocuments(),
    products: await Product.countDocuments(),
    carts: await Cart.countDocuments(),
  }

  const adminPasswordHash = await bcrypt.hash(DEMO_ADMIN_PASSWORD, 12)
  const customerPasswordHash = await bcrypt.hash(DEMO_CUSTOMER_PASSWORD, 12)

  let adminUser = await User.findOne({ email: DEMO_ADMIN_EMAIL }).exec()
  if (!adminUser) {
    adminUser = await User.create({ name: 'Jamshot Admin', email: DEMO_ADMIN_EMAIL, passwordHash: adminPasswordHash, role: 'admin', accountStatus: 'active' })
  } else {
    adminUser.name = 'Jamshot Admin'
    adminUser.email = DEMO_ADMIN_EMAIL
    adminUser.passwordHash = adminPasswordHash
    adminUser.role = 'admin'
    adminUser.accountStatus = 'active'
    await adminUser.save()
  }

  let customerUser = await User.findOne({ email: DEMO_CUSTOMER_EMAIL }).exec()
  if (!customerUser) {
    customerUser = await User.create({ name: 'Jamshot Customer', email: DEMO_CUSTOMER_EMAIL, passwordHash: customerPasswordHash, role: 'user', accountStatus: 'active' })
  } else {
    customerUser.name = 'Jamshot Customer'
    customerUser.email = DEMO_CUSTOMER_EMAIL
    customerUser.passwordHash = customerPasswordHash
    customerUser.role = 'user'
    customerUser.accountStatus = 'active'
    await customerUser.save()
  }

  await User.collection.updateMany({ role: 'customer' }, { $set: { role: 'user' } })

  const adminProfiles = await Admin.find({ userId: adminUser._id }).sort({ createdAt: 1 }).exec()
  if (adminProfiles.length > 1) await writeBackup('duplicate-admin-profiles', adminProfiles)
  if (adminProfiles[0]) {
    await Admin.findByIdAndUpdate(adminProfiles[0]._id, { userId: adminUser._id, email: DEMO_ADMIN_EMAIL, name: 'Jamshot Admin' }, { new: true, runValidators: true }).exec()
  } else {
    await Admin.create({ userId: adminUser._id, email: DEMO_ADMIN_EMAIL, name: 'Jamshot Admin' })
  }
  if (adminProfiles.length > 1) await Admin.deleteMany({ _id: { $in: adminProfiles.slice(1).map((item) => item._id) } }).exec()

  const customerProfiles = await Customer.find({ userId: customerUser._id }).sort({ createdAt: 1 }).exec()
  if (customerProfiles.length > 1) await writeBackup('duplicate-customer-profiles', customerProfiles)
  if (customerProfiles[0]) {
    await Customer.findByIdAndUpdate(customerProfiles[0]._id, { userId: customerUser._id, email: DEMO_CUSTOMER_EMAIL, name: 'Jamshot Customer', addresses: customerProfiles[0].addresses }, { new: true, runValidators: true }).exec()
  } else {
    await Customer.create({ userId: customerUser._id, email: DEMO_CUSTOMER_EMAIL, name: 'Jamshot Customer', addresses: [] })
  }
  if (customerProfiles.length > 1) {
    const duplicateIds = customerProfiles.slice(1).map((item) => item._id)
    await Cart.deleteMany({ customerId: { $in: duplicateIds } }).exec()
    await Order.updateMany({ customerId: { $in: duplicateIds } }, { $set: { customerId: customerProfiles[0]._id } }).exec()
    await Review.updateMany({ customerId: { $in: duplicateIds } }, { $set: { customerId: customerProfiles[0]._id } }).exec()
    await Customer.deleteMany({ _id: { $in: duplicateIds } }).exec()
  }

  const demoCustomer = await Customer.findOne({ userId: customerUser._id }).exec()
  if (!demoCustomer) throw new Error('Demo customer profile was not created.')

  const carts = await Cart.find({ customerId: demoCustomer._id }).sort({ createdAt: 1 }).exec()
  if (carts.length > 1) await writeBackup('demo-carts', carts)
  const cart = carts[0]
    ? await Cart.findByIdAndUpdate(carts[0]._id, { customerId: demoCustomer._id, isActive: true }, { new: true }).exec()
    : await Cart.create({ customerId: demoCustomer._id, items: [], isActive: true })
  if (carts.length > 1) await Cart.deleteMany({ _id: { $in: carts.slice(1).map((item) => item._id) } }).exec()

  const categories = new Map<string, mongoose.Types.ObjectId>()
  for (const name of ['Berry', 'Seasonal', 'Curious']) {
    const category = await Category.findOneAndUpdate(
      { categoryName: name },
      { categoryName: name, isActive: true },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).exec()
    categories.set(name, category._id)
  }

  let createdProducts = 0
  const preservedProducts: mongoose.HydratedDocument<ProductDocument>[] = []
  for (const [name, description, price, categoryName, color, badge, image] of catalog) {
    const existing = await Product.findOne({ name }).exec()
    if (existing) {
      preservedProducts.push(existing)
      continue
    }
    const product = await Product.create({
      name,
      description,
      price,
      categoryId: categories.get(categoryName)!,
      image: `/src/assets/${image}`,
      color,
      badge: badge || undefined,
      inventory: 30,
      isActive: true,
      createdBy: adminUser._id,
    })
    preservedProducts.push(product)
    createdProducts++
  }

  for (const product of preservedProducts) {
    if (!product.categoryId || !await Category.exists({ _id: product.categoryId })) {
      const catalogItem = catalog.find((item) => item[0] === product.name)
      if (catalogItem) {
        await writeBackup(`invalid-category-${product._id}`, product.toObject())
        product.categoryId = categories.get(catalogItem[3])!
        await product.save()
      }
    }
  }

  const after = {
    users: await User.countDocuments(),
    customers: await Customer.countDocuments(),
    admins: await Admin.countDocuments(),
    categories: await Category.countDocuments(),
    products: await Product.countDocuments(),
    carts: await Cart.countDocuments(),
  }

  console.log(JSON.stringify({
    databaseName,
    connectionHost: uri.hostname,
    before,
    after,
    demoAdmin: DEMO_ADMIN_EMAIL,
    demoCustomer: DEMO_CUSTOMER_EMAIL,
    createdProducts,
    cartId: cart?._id.toString(),
  }, null, 2))
  await disconnectFromDatabase()
}

seed().catch(async (error: unknown) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error)
  await disconnectFromDatabase()
  process.exitCode = 1
})
