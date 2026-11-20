import { Router } from 'express'
import { createProduct, deactivateProduct, listActiveProducts, listAdminProducts, updateProduct } from '../controllers/productController.js'
import { requireAdmin, requireUser } from '../auth.js'

export const productRouter = Router()

productRouter.get('/products', listActiveProducts)
productRouter.get('/admin/products', requireUser, requireAdmin, listAdminProducts)
productRouter.post('/admin/products', requireUser, requireAdmin, createProduct)
productRouter.patch('/admin/products/:id', requireUser, requireAdmin, updateProduct)
productRouter.delete('/admin/products/:id', requireUser, requireAdmin, deactivateProduct)
