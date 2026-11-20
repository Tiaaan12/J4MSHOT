import { Router } from 'express'
import { listCategories } from '../controllers/categoryController.js'

export const categoryRouter = Router()

categoryRouter.get('/categories', listCategories)
