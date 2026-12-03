import type { Address, AddressInput, SavedAddress } from '../types/ecommerce'

export type User = {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
}

type AuthResponse = { user: User }

const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:5000' : '')
const CSRF_STORAGE_KEY = 'jamshot-csrf-token'
const ACTIVITY_STORAGE_KEY = 'jamshot-last-activity'
let csrfToken: string | null = sessionStorage.getItem(CSRF_STORAGE_KEY)
let csrfRequest: Promise<string> | null = null
let redirectingToLogin = false

localStorage.removeItem('jamshot-token')

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken
  if (!csrfRequest) {
    csrfRequest = (async () => {
      const response = await fetch(`${API_URL}/api/auth/csrf`, { credentials: 'include' })
      if (!response.ok) throw new Error('Unable to verify this request. Refresh the page and try again.')
      const data = await response.json() as { csrfToken: string }
      csrfToken = data.csrfToken
      sessionStorage.setItem(CSRF_STORAGE_KEY, data.csrfToken)
      return data.csrfToken
    })().finally(() => {
      csrfRequest = null
    })
  }
  return csrfRequest
}

export function clearLocalAuth(): void {
  localStorage.removeItem('jamshot-token')
  localStorage.removeItem('jamshot-user')
  localStorage.removeItem(ACTIVITY_STORAGE_KEY)
  sessionStorage.removeItem(CSRF_STORAGE_KEY)
  csrfToken = null
}

async function request<T>(path: string, options?: RequestInit, csrfRetried = false): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase()
  const headers = new Headers(options?.headers)
  if (options?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set('X-CSRF-Token', await getCsrfToken())
  }
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  })
  if (!csrfRetried && response.status === 403 && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const error = await response.clone().json().catch(() => ({})) as { message?: string }
    if (error.message === 'Request verification failed. Refresh the page and try again.') {
      csrfToken = null
      sessionStorage.removeItem(CSRF_STORAGE_KEY)
      headers.set('X-CSRF-Token', await getCsrfToken())
      return request<T>(path, { ...options, headers, method }, true)
    }
  }
  const data = (response.status === 204 ? {} : await response.json()) as T & { message?: string }
  const isCredentialSubmission = ['/api/auth/login', '/api/auth/signup'].includes(path)
  const isPublicAuthPage = ['/login', '/signup', '/forgot-password', '/reset-password'].includes(window.location.pathname)
  if (response.status === 401 && !isCredentialSubmission && !isPublicAuthPage) {
    clearLocalAuth()
    if (!redirectingToLogin) {
      redirectingToLogin = true
      const returnPath = `${window.location.pathname}${window.location.search}`
      window.location.replace(`/login?return=${encodeURIComponent(returnPath)}`)
    }
  }
  if (!response.ok) throw new Error(data.message ?? 'Something went wrong.')
  return data
}

export async function signUp(name: string, email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  })
}

export async function logIn(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  return request('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export async function resetPassword(input: { token: string; password: string; confirmPassword: string }): Promise<{ message: string }> {
  return request('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export type AdminCustomer = User & {
  accountStatus: 'active' | 'disabled'
  createdAt: string
  totalOrders: number
  phone?: string
  addresses?: Array<{ phone?: string; line1: string; line2?: string; city: string; state: string; postalCode: string; country: string }>
}

export async function getAdminUsers(): Promise<{ users: AdminCustomer[] }> {
  return request('/api/admin/users')
}

export type AdminOrder = {
  _id: string
  orderNumber: string
  customerId: { id: string; name: string; email: string; phone?: string; addresses?: Array<{ phone?: string; line1: string; line2?: string; city: string; state: string; postalCode: string; country: string }> } | null
  payment?: { method: string; status: string; amount: number; transactionReference?: string; paidAt?: string; createdAt?: string } | null
  shippingAddress?: { phone?: string; line1: string; line2?: string; city: string; state: string; postalCode: string; country: string }
  items: Array<{ productNameSnapshot: string; productImageSnapshot?: string; unitPrice: number; quantity: number }>
  subtotal: number
  shipping: number
  total: number
  fulfillmentStatus: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  createdAt: string
  deliveredAt?: string
  statusHistory: Array<{
    status: AdminOrder['fulfillmentStatus']
    changedAt: string
    previousStatus?: AdminOrder['fulfillmentStatus']
    reason?: string
    isCorrection?: boolean
  }>
}

export type CustomerProfile = {
  id?: string
  role?: User['role']
  name: string
  email: string
  phone?: string
  addresses?: Address[]
}

export async function getMyProfile(): Promise<{ user: (User & CustomerProfile) | null }> {
  return request('/api/auth/me')
}

export async function updateMyProfile(changes: { name?: string; phone?: string }): Promise<{ customer: CustomerProfile }> {
  return request('/api/auth/me/profile', { method: 'PATCH', body: JSON.stringify(changes) })
}

export async function getMyAddresses(): Promise<{ addresses: SavedAddress[] }> {
  return request('/api/addresses')
}

export async function addMyAddress(address: AddressInput): Promise<{ address: SavedAddress }> {
  return request('/api/addresses', { method: 'POST', body: JSON.stringify(address) })
}

export async function updateMyAddress(id: string, address: AddressInput): Promise<{ address: SavedAddress }> {
  return request(`/api/addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(address) })
}

export async function deleteMyAddress(id: string): Promise<{ deleted: boolean }> {
  return request(`/api/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function setMyDefaultAddress(id: string): Promise<{ address: SavedAddress }> {
  return request(`/api/addresses/${encodeURIComponent(id)}/default`, { method: 'PATCH' })
}

export type AdminProduct = {
  _id: string
  name: string
  description: string
  price: number
  category: string
  inventory: number
  isActive: boolean
  badge?: ProductBadge
  image?: string
  color?: string
  createdAt?: string
}

export type ProductBadge = 'Bestseller' | 'New' | 'Limited'

export async function createOrder(input: {
  items: unknown[]
  paymentMethod: string
  shippingAddressId: string
}): Promise<{ order: unknown }> {
  return request('/api/orders', { method: 'POST', body: JSON.stringify(input) })
}

export async function getAdminOrders(): Promise<{ orders: AdminOrder[] }> {
  return request('/api/admin/orders')
}

export type CustomerOrder = {
  _id: string
  items: Array<{ productId: string; productNameSnapshot: string; productImageSnapshot?: string; unitPrice: number; quantity: number }>
  subtotal: number
  shipping: number
  total: number
  fulfillmentStatus: AdminOrder['fulfillmentStatus']
  payment?: { status: string; method: string } | null
  shippingAddress: { phone?: string; line1: string; city: string; state: string; postalCode: string; country: string }
  createdAt: string
}

export async function getMyOrders(): Promise<{ orders: CustomerOrder[] }> {
  return request('/api/orders/me')
}

export async function cancelCustomerOrder(orderId: string, reason?: string): Promise<{ order: { id: string; fulfillmentStatus: 'cancelled' } }> {
  return request(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  })
}

export async function payCashOnDelivery(orderId: string): Promise<{ payment: { status: string; method: string } }> {
  return request(`/api/orders/${encodeURIComponent(orderId)}/pay-cod`, { method: 'POST' })
}

export async function updateAdminOrder(id: string, fulfillmentStatus: AdminOrder['fulfillmentStatus']): Promise<{ order: AdminOrder }> {
  return request(`/api/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ fulfillmentStatus }) })
}

export async function correctAdminOrderStatus(
  id: string,
  fulfillmentStatus: 'pending' | 'processing' | 'shipped',
  reason: string,
): Promise<{ order: AdminOrder }> {
  return request(`/api/admin/orders/${id}/correction`, {
    method: 'PATCH',
    body: JSON.stringify({ fulfillmentStatus, reason }),
  })
}

export async function updateAdminPayment(id: string, status: 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded'): Promise<{ payment: { status: string } }> {
  return request(`/api/admin/orders/${id}/payment`, { method: 'PATCH', body: JSON.stringify({ status }) })
}

export async function getAdminProducts(): Promise<{ products: AdminProduct[] }> {
  return request('/api/admin/products')
}

export async function getPublicProducts(): Promise<{ products: AdminProduct[] }> {
  return request('/api/products')
}

export async function createAdminProduct(product: Omit<AdminProduct, '_id' | 'isActive' | 'badge' | 'createdAt'> & { isActive?: boolean; color?: string; image?: string }): Promise<{ product: AdminProduct }> {
  return request('/api/admin/products', { method: 'POST', body: JSON.stringify(product) })
}

export async function updateAdminProduct(id: string, changes: Partial<Omit<AdminProduct, 'badge' | 'createdAt'>>): Promise<{ product: AdminProduct }> {
  return request(`/api/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
}

export async function deleteAdminProduct(id: string): Promise<{ deleted: boolean }> {
  return request(`/api/admin/products/${id}`, { method: 'DELETE' })
}

export async function saveCart(items: Array<{ productId: number | string; quantity: number }>): Promise<{ cart: unknown }> {
  return request('/api/cart', { method: 'PUT', body: JSON.stringify({ items }) })
}

export async function clearCart(): Promise<{ cart: unknown }> {
  return request('/api/cart', { method: 'DELETE' })
}

export async function getCart(): Promise<{ cart: { items: Array<{ productId: AdminProduct | string; quantity: number }> } }> {
  return request('/api/cart')
}

export type CategoryItem = { _id: string; categoryName: string; description?: string; isActive: boolean }

export async function getCategories(): Promise<{ categories: CategoryItem[] }> {
  return request('/api/categories')
}


export type ReviewItem = {
  _id: string
  rating: number
  comment: string
  images: string[]
  status: 'approved'
  isVerifiedPurchase: boolean
  customerId?: { name: string }
  productId?: { name: string }
  createdAt: string
}

export async function getProductReviews(productId: string): Promise<{ averageRating: number; reviewCount: number; reviews: ReviewItem[] }> {
  return request(`/api/products/${encodeURIComponent(productId)}/reviews`)
}

export async function createReview(productId: string, input: { orderId: string; rating: number; comment: string; images?: string[] }): Promise<{ review: ReviewItem }> {
  return request(`/api/products/${encodeURIComponent(productId)}/reviews`, { method: 'POST', body: JSON.stringify(input) })
}

export async function getAdminReviews(): Promise<{ reviews: ReviewItem[] }> {
  return request('/api/admin/reviews')
}

export async function moderateReview(id: string, status: 'pending' | 'approved' | 'rejected'): Promise<{ review: ReviewItem }> {
  return request(`/api/admin/reviews/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
}

export function saveAuth(auth: AuthResponse): void {
  localStorage.removeItem('jamshot-token')
  localStorage.setItem('jamshot-user', JSON.stringify(auth.user))
  localStorage.setItem(ACTIVITY_STORAGE_KEY, String(Date.now()))
}

export function getSavedUser(): User | null {
  const savedUser = localStorage.getItem('jamshot-user')
  if (!savedUser) return null
  try {
    return JSON.parse(savedUser) as User
  } catch {
    localStorage.removeItem('jamshot-user')
    return null
  }
}

export async function logOut(): Promise<void> {
  const logoutRequest = request('/api/auth/logout', { method: 'POST', keepalive: true })
  clearLocalAuth()
  try {
    await logoutRequest
  } finally {
    clearLocalAuth()
  }
}
