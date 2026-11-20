export type User = {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
}

type AuthResponse = { user: User; token: string }

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('jamshot-token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  })
  const data = (await response.json()) as T & { message?: string }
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

export async function getAdminUsers(): Promise<{ users: Array<User & { createdAt: string }> }> {
  return request('/api/admin/users')
}

export type AdminOrder = {
  _id: string
  customerId: { name: string; email: string; phone?: string; addresses?: Array<{ line1: string; city: string; state: string; postalCode: string; country: string }> } | null
  payment?: { method: string; status: string; amount: number } | null
  shippingAddress?: { line1: string; city: string; state: string; postalCode: string; country: string }
  items: Array<{ productNameSnapshot: string; productImageSnapshot?: string; unitPrice: number; quantity: number }>
  subtotal: number
  shipping: number
  total: number
  fulfillmentStatus: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  createdAt: string
}

export type AdminProduct = {
  _id: string
  name: string
  description: string
  price: number
  category: string
  inventory: number
  isActive: boolean
  badge?: string
  image?: string
  color?: string
}

export async function createOrder(input: { items: unknown[]; paymentMethod: string; shippingAddress: object; promotionCode?: string }): Promise<{ order: unknown }> {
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
  shippingAddress: { line1: string; city: string; state: string; postalCode: string; country: string }
  createdAt: string
}

export async function getMyOrders(): Promise<{ orders: CustomerOrder[] }> {
  return request('/api/orders/me')
}

export async function updateAdminOrder(id: string, fulfillmentStatus: AdminOrder['fulfillmentStatus']): Promise<{ order: AdminOrder }> {
  return request(`/api/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ fulfillmentStatus }) })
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

export async function createAdminProduct(product: Omit<AdminProduct, '_id' | 'isActive'> & { isActive?: boolean; color?: string; image?: string }): Promise<{ product: AdminProduct }> {
  return request('/api/admin/products', { method: 'POST', body: JSON.stringify(product) })
}

export async function updateAdminProduct(id: string, changes: Partial<AdminProduct>): Promise<{ product: AdminProduct }> {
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

export type NotificationItem = {
  _id: string
  title: string
  message: string
  type: string
  relatedOrderId?: string
  isRead: boolean
  createdAt: string
}

export async function getNotifications(): Promise<{ notifications: NotificationItem[] }> {
  return request('/api/notifications')
}

export async function markNotificationRead(id: string): Promise<{ notification: NotificationItem }> {
  return request(`/api/notifications/${id}/read`, { method: 'PATCH' })
}

export async function markAllNotificationsRead(): Promise<{ updated: boolean }> {
  return request('/api/notifications/read-all', { method: 'PATCH' })
}

export type Promotion = {
  _id?: string
  name: string
  description?: string
  code: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  minimumPurchase: number
  maximumDiscount?: number
  startDate: string
  endDate: string
  usageLimit: number
  usageCount?: number
  isActive: boolean
}

export async function validatePromotion(code: string): Promise<{ promotion: Promotion }> {
  return request(`/api/promotions/validate/${encodeURIComponent(code)}`)
}

export async function getAdminPromotions(): Promise<{ promotions: Promotion[] }> {
  return request('/api/admin/promotions')
}

export async function createPromotion(promotion: Omit<Promotion, '_id' | 'usageCount'>): Promise<{ promotion: Promotion }> {
  return request('/api/admin/promotions', { method: 'POST', body: JSON.stringify(promotion) })
}

export async function updatePromotion(id: string, changes: Partial<Promotion>): Promise<{ promotion: Promotion }> {
  return request(`/api/admin/promotions/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
}

export async function deactivatePromotion(id: string): Promise<{ promotion: Promotion }> {
  return request(`/api/admin/promotions/${id}`, { method: 'DELETE' })
}

export type ReviewItem = {
  _id: string
  rating: number
  comment: string
  images: string[]
  status: 'pending' | 'approved' | 'rejected'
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
  localStorage.setItem('jamshot-token', auth.token)
  localStorage.setItem('jamshot-user', JSON.stringify(auth.user))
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

export function logOut(): void {
  localStorage.removeItem('jamshot-token')
  localStorage.removeItem('jamshot-user')
}
