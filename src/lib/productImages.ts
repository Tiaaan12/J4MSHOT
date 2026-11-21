import { products } from '../data/products'

export function resolveProductImage(productName: string, snapshot?: string): string {
  const catalogProduct = products.find((product) => product.name === productName)
  if (catalogProduct) return catalogProduct.image
  if (snapshot && (snapshot.startsWith('http://') || snapshot.startsWith('https://') || snapshot.startsWith('data:'))) return snapshot
  return snapshot || ''
}
