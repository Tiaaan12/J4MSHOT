import { Router } from 'express'
import { requireUser } from '../auth.js'
import {
  addOwnAddress,
  deleteOwnAddress,
  listOwnAddresses,
  setOwnDefaultAddress,
  updateOwnAddress,
} from '../controllers/addressController.js'

export const addressRouter = Router()

addressRouter.get('/addresses', requireUser, listOwnAddresses)
addressRouter.post('/addresses', requireUser, addOwnAddress)
addressRouter.patch('/addresses/:id', requireUser, updateOwnAddress)
addressRouter.delete('/addresses/:id', requireUser, deleteOwnAddress)
addressRouter.patch('/addresses/:id/default', requireUser, setOwnDefaultAddress)
