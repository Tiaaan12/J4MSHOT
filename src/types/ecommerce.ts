import type { Product } from './product'

export type UserRole = 'user' | 'admin'

export type Customer = {
  id: string
  name: string
  email: string
  role: UserRole
  phone?: string
  addresses: Address[]
}

export type Address = {
  phone?: string
  line1: string
  line2?: string
  city: string
  state: string
  postalCode: string
  country: string
}

export type SavedAddress = Address & {
  id: string
  phone: string
  isDefault: boolean
}

export type AddressInput = Required<Pick<Address, 'phone' | 'line1' | 'city' | 'state' | 'postalCode' | 'country'>> & {
  line2?: string
}

export type CartItem = {
  product: Product
  quantity: number
}

export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
export type PaymentStatus = 'pending' | 'authorized' | 'paid' | 'failed' | 'cancelled' | 'refunded'
export type PaymentMethod = 'card' | 'paypal' | 'cash_on_delivery'

export type Payment = {
  id: string
  orderId: string
  method: PaymentMethod
  status: PaymentStatus
  amount: number
  transactionReference?: string
  paidAt?: string
}

export type Order = {
  id: string
  customerId: string
  items: CartItem[]
  subtotal: number
  shipping: number
  total: number
  status: OrderStatus
  payment?: Payment
  shippingAddress: Address
  createdAt: string
}
