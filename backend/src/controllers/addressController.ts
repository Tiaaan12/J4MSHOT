import type { Request, Response, NextFunction } from 'express'
import mongoose from 'mongoose'
import { Customer, type CustomerDocument } from '../models/Customer.js'

type AddressInput = {
  phone: string
  line1: string
  line2?: string
  city: string
  state: string
  postalCode: string
  country: string
}

function parseAddress(value: unknown): AddressInput | null {
  if (!value || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  const requiredFields = ['phone', 'line1', 'city', 'state', 'postalCode', 'country'] as const
  if (!requiredFields.every((field) => typeof input[field] === 'string')
    || (input.line2 !== undefined && typeof input.line2 !== 'string')) return null

  const address = {
    phone: (input.phone as string).trim(),
    line1: (input.line1 as string).trim(),
    line2: typeof input.line2 === 'string' ? input.line2.trim() : '',
    city: (input.city as string).trim(),
    state: (input.state as string).trim(),
    postalCode: (input.postalCode as string).trim(),
    country: (input.country as string).trim(),
  }
  const validPhone = /^[+()\d.\-\s]{6,30}$/.test(address.phone) && (address.phone.match(/\d/g)?.length ?? 0) >= 6
  const validLengths = address.phone.length <= 30
    && address.line1.length <= 200
    && address.line2.length <= 200
    && address.city.length <= 100
    && address.state.length <= 100
    && address.postalCode.length <= 30
    && address.country.length <= 100
  if (!validPhone || !validLengths || requiredFields.some((field) => !address[field].trim())) return null

  return {
    ...address,
    line2: address.line2 || undefined,
  }
}

function normalizeDefaultAddress(customer: CustomerDocument): boolean {
  const addresses = customer.addresses
  if (addresses.length === 0) return false
  let defaultIndex = addresses.findIndex((address) => address.isDefault)
  if (defaultIndex === -1) defaultIndex = 0
  let changed = false
  addresses.forEach((address, index) => {
    const shouldBeDefault = index === defaultIndex
    if (address.isDefault !== shouldBeDefault) {
      address.isDefault = shouldBeDefault
      changed = true
    }
  })
  return changed
}

function serializeAddress(address: CustomerDocument['addresses'][number]) {
  return {
    id: address._id.toString(),
    phone: address.phone ?? '',
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
    isDefault: address.isDefault,
  }
}

async function findOwnCustomer(userId: string) {
  return Customer.findOne({ userId }).exec()
}

function addressIdFromRequest(request: Request, response: Response): string | null {
  const id = String(request.params.id)
  if (!mongoose.isValidObjectId(id)) {
    response.status(400).json({ message: 'Invalid address ID.' })
    return null
  }
  return id
}

export async function listOwnAddresses(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = response.locals.user as { id: string }
    const customer = await findOwnCustomer(user.id)
    if (!customer) {
      response.status(404).json({ message: 'Customer profile not found.' })
      return
    }
    if (normalizeDefaultAddress(customer)) await customer.save()
    response.json({ addresses: customer.addresses.map(serializeAddress) })
  } catch (error: unknown) {
    next(error)
  }
}

export async function addOwnAddress(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const address = parseAddress(request.body)
    if (!address) {
      response.status(400).json({ message: 'Enter a valid phone number and complete address.' })
      return
    }
    const user = response.locals.user as { id: string }
    const customer = await findOwnCustomer(user.id)
    if (!customer) {
      response.status(404).json({ message: 'Customer profile not found.' })
      return
    }
    normalizeDefaultAddress(customer)
    const isDefault = customer.addresses.length === 0
    customer.addresses.push({ ...address, isDefault })
    await customer.save()
    const addedAddress = customer.addresses[customer.addresses.length - 1]
    response.status(201).json({ address: serializeAddress(addedAddress) })
  } catch (error: unknown) {
    next(error)
  }
}

export async function updateOwnAddress(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = addressIdFromRequest(request, response)
    if (!id) return
    const address = parseAddress(request.body)
    if (!address) {
      response.status(400).json({ message: 'Enter a valid phone number and complete address.' })
      return
    }
    const user = response.locals.user as { id: string }
    const customer = await findOwnCustomer(user.id)
    const savedAddress = customer?.addresses.id(id)
    if (!customer || !savedAddress) {
      response.status(404).json({ message: 'Address not found.' })
      return
    }
    savedAddress.set(address)
    normalizeDefaultAddress(customer)
    await customer.save()
    response.json({ address: serializeAddress(savedAddress) })
  } catch (error: unknown) {
    next(error)
  }
}

export async function deleteOwnAddress(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = addressIdFromRequest(request, response)
    if (!id) return
    const user = response.locals.user as { id: string }
    const customer = await findOwnCustomer(user.id)
    const savedAddress = customer?.addresses.id(id)
    if (!customer || !savedAddress) {
      response.status(404).json({ message: 'Address not found.' })
      return
    }
    const wasDefault = savedAddress.isDefault
    savedAddress.deleteOne()
    if (wasDefault || customer.addresses.length > 0) normalizeDefaultAddress(customer)
    await customer.save()
    response.json({ deleted: true })
  } catch (error: unknown) {
    next(error)
  }
}

export async function setOwnDefaultAddress(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = addressIdFromRequest(request, response)
    if (!id) return
    const user = response.locals.user as { id: string }
    const customer = await findOwnCustomer(user.id)
    const savedAddress = customer?.addresses.id(id)
    if (!customer || !savedAddress) {
      response.status(404).json({ message: 'Address not found.' })
      return
    }
    customer.addresses.forEach((address) => {
      address.isDefault = address._id.equals(savedAddress._id)
    })
    await customer.save()
    response.json({ address: serializeAddress(savedAddress) })
  } catch (error: unknown) {
    next(error)
  }
}
