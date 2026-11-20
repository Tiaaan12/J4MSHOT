import { Router } from 'express'
import { requireAdmin, requireUser } from '../auth.js'
import { listUsers } from '../controllers/adminController.js'

export const adminRouter = Router()

adminRouter.get('/admin/users', requireUser, requireAdmin, listUsers)
