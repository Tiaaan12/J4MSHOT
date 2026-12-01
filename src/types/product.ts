export type Product = {
  id: number | string
  name: string
  description: string
  price: number
  category: string
  color: string
  image: string
  badge?: string
  inventory?: number
  createdAt?: string
}
