import { useEffect, useMemo, useState } from 'react'
import { products } from '../data/products'
import type { CartItem, PaymentMethod } from '../types/ecommerce'
import type { Product } from '../types/product'
import { createOrder, getSavedUser, getPublicProducts, getCart, getCategories, saveCart, clearCart, type CategoryItem } from '../lib/api'
import CartDrawer from '../components/CartDrawer'
import Footer from '../components/Footer'
import Header from '../components/Header'
import Hero from '../components/Hero'
import Newsletter from '../components/Newsletter'
import PromiseBar from '../components/PromiseBar'
import ShopSection from '../components/ShopSection'
import StorySection from '../components/StorySection'
import ProductDetails from '../components/ProductDetails'

function applySearchBadges(matchingProducts: Product[]): Product[] {
  const inventoryProducts = matchingProducts.filter(
    (product): product is Product & { inventory: number } => typeof product.inventory === 'number',
  )
  const lowestStock = inventoryProducts.length > 0
    ? Math.min(...inventoryProducts.map((product) => product.inventory))
    : Number.POSITIVE_INFINITY
  const newProductCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000

  return matchingProducts.map((product) => {
    if (!product.createdAt) return product
    const createdAt = Date.parse(product.createdAt)
    if (!Number.isFinite(createdAt)) return product

    let badge: Product['badge']
    if (createdAt >= newProductCutoff) badge = 'New'
    else if (typeof product.inventory === 'number' && product.inventory === lowestStock) badge = 'Bestseller'
    else if (typeof product.inventory === 'number' && product.inventory <= 5) badge = 'Limited'
    return { ...product, badge }
  })
}

function HomePage() {
  const [activeCategory, setActiveCategory] = useState('All jams')
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [databaseProducts, setDatabaseProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [outOfStockProduct, setOutOfStockProduct] = useState<Product | null>(null)

  useEffect(() => {
    Promise.all([getPublicProducts(), getCategories(), getSavedUser() ? getCart() : Promise.resolve({ cart: { items: [] } })])
      .then(([productResult, categoryResult, cartResult]) => {
        setCategories(categoryResult.categories.filter((category) => category.isActive))
        const availableDatabaseProducts = productResult.products.map((product) => {
          const localProduct = products.find((item) => item.name === product.name)
          return {
            id: product._id,
            name: product.name,
            description: product.description,
            price: product.price,
            category: product.category,
            color: product.color || localProduct?.color || '#f4a45b',
            image: localProduct?.image || product.image || '',
            badge: product.badge,
            inventory: product.inventory,
            createdAt: product.createdAt,
          }
        })
        setDatabaseProducts(availableDatabaseProducts)
        const restoredItems = cartResult.cart.items.flatMap((item) => {
          if (typeof item.productId !== 'object' || item.productId === null) return []
          const productId = item.productId as { _id: string }
          const restoredProduct = availableDatabaseProducts.find((candidate) => candidate.id === productId._id)
          if (!restoredProduct) return []
          return [{ product: restoredProduct, quantity: item.quantity }]
        })
        setCartItems(restoredItems)
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const refreshCatalog = async () => {
      try {
        const productResult = await getPublicProducts()
        setDatabaseProducts(productResult.products.map((product) => {
          const localProduct = products.find((item) => item.name === product.name)
          return {
            id: product._id,
            name: product.name,
            description: product.description,
            price: product.price,
            category: product.category,
            color: product.color || localProduct?.color || '#f4a45b',
            image: localProduct?.image || product.image || '',
            badge: product.badge,
            inventory: product.inventory,
            createdAt: product.createdAt,
          }
        }))
      } catch {
        // Keep the last successful catalog snapshot available offline.
      }
    }
    const timer = window.setInterval(refreshCatalog, 15000)
    return () => window.clearInterval(timer)
  }, [])

  const visibleProducts = useMemo(
    () => {
      const availableProducts = databaseProducts.length > 0 ? databaseProducts : products
      const matchingProducts = availableProducts.filter((product) => {
        const matchesCategory =
          activeCategory === 'All jams' || product.category === activeCategory
        const matchesQuery = product.name
          .toLowerCase()
          .includes(query.toLowerCase()) ||
          product.category.toLowerCase().includes(query.toLowerCase())

        return matchesCategory && matchesQuery
      })
      return applySearchBadges(matchingProducts)
    },
    [activeCategory, query, databaseProducts],
  )

  const addToCart = (product: Product) => {
    if (!getSavedUser()) {
      window.location.href = '/login?return=/'
      return
    }
    const availableInventory = typeof product.inventory === 'number' ? product.inventory : 1
    if (availableInventory < 1) {
      setCheckoutMessage('This flavor is currently sold out.')
      return
    }
    setCartItems((items) => {
      const existing = items.find((item) => item.product.id === product.id)
      if (existing && existing.quantity >= availableInventory) {
        setCheckoutMessage(`Only ${availableInventory} in stock.`)
        return items
      }
      const nextItems = existing
        ? items.map((item) => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...items, { product, quantity: 1 }]
      if (String(product.id).length === 24) {
        void saveCart(nextItems.map((item) => ({ productId: item.product.id, quantity: item.quantity })))
      }
      return nextItems
    })
    setCheckoutMessage('')
  }

  const changeQuantity = (productId: number | string, change: number) => {
    setCartItems((items) => {
      if (change > 0) {
        const selected = items.find((item) => item.product.id === productId)
        if (selected && typeof selected.product.inventory === 'number' && selected.quantity >= selected.product.inventory) {
          setCheckoutMessage(`Only ${selected.product.inventory} in stock.`)
          return items
        }
      }
      const nextItems = items.map((item) => item.product.id === productId ? { ...item, quantity: item.quantity + change } : item).filter((item) => item.quantity > 0)
      if (getSavedUser()) {
        void saveCart(nextItems.map((item) => ({ productId: item.product.id, quantity: item.quantity })))
      }
      return nextItems
    })
  }

  const openProduct = (product: Product) => {
    if (!getSavedUser()) {
      window.location.href = '/login?return=/'
      return
    }
    if (typeof product.inventory === 'number' && product.inventory < 1) {
      setOutOfStockProduct(product)
      return
    }
    setSelectedProduct(product)
  }

  const checkout = async (
    method: PaymentMethod,
    address: { line1: string; city: string; state: string; postalCode: string; country: string },
  ) => {
    if (!getSavedUser()) {
      window.location.href = '/login?return=/'
      return
    }
    try {
      await createOrder({ items: cartItems, paymentMethod: method, shippingAddress: address })
      await clearCart()
      setCartItems([])
      setCartOpen(false)
      setCheckoutMessage('Order placed successfully.')
      const refreshedCatalog = await getPublicProducts()
      setDatabaseProducts(refreshedCatalog.products.map((product) => {
        const localProduct = products.find((item) => item.name === product.name)
        return {
          id: product._id,
          name: product.name,
          description: product.description,
          price: product.price,
          category: product.category,
          color: product.color || localProduct?.color || '#f4a45b',
          image: localProduct?.image || product.image || '',
          badge: product.badge,
          inventory: product.inventory,
          createdAt: product.createdAt,
        }
      }))
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : 'Unable to place your order.')
    }
  }

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="mx-auto max-w-[1440px] overflow-hidden bg-[#f7f3eb] text-[#193b36]">
      <div className="bg-[#193b36] px-4 py-[9px] text-center font-mono text-[10px] uppercase tracking-[0.12em] text-[#f8f2e7]">
        Free shipping on orders over $45 <span className="mx-[18px] text-[#f4c85a]">✦</span> Small batch, big flavor
      </div>
      <Header
        cartCount={cartCount}
        menuOpen={menuOpen}
        searchOpen={searchOpen}
        query={query}
        onOpenCart={() => setCartOpen(true)}
        onQueryChange={setQuery}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        onToggleSearch={() => setSearchOpen((open) => !open)}
      />
      <main id="top">
        <Hero />
        <PromiseBar />
        <ShopSection
          products={visibleProducts}
          activeCategory={activeCategory}
          categories={categories}
          onCategoryChange={setActiveCategory}
          onAddToCart={addToCart}
          onOpenProduct={openProduct}
        />
        <StorySection />
        <Newsletter
          subscribed={subscribed}
          onSubscribe={() => setSubscribed(true)}
        />
      </main>
      <Footer />
      {selectedProduct && <ProductDetails product={selectedProduct} onClose={() => setSelectedProduct(null)} onAddToCart={(product) => { addToCart(product); setSelectedProduct(null); setCartOpen(true) }} />}
      {outOfStockProduct && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#193b36]/60 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Out of stock">
          <div className="w-full max-w-sm rounded-[28px] bg-[#f7f3eb] p-7 text-center shadow-2xl">
            <div className="mx-auto grid size-20 place-items-center overflow-hidden rounded-full" style={{ backgroundColor: outOfStockProduct.color }}>
              <img src={outOfStockProduct.image} alt={outOfStockProduct.name} className="size-16 object-contain mix-blend-multiply" />
            </div>
            <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#e85d4a]">Temporarily unavailable</p>
            <h2 className="mt-2 font-serif text-3xl">Out of stock</h2>
            <p className="mt-3 text-sm leading-6 text-[#64736c]">{outOfStockProduct.name} is currently sold out. The seller can restock it from the product dashboard.</p>
            <button onClick={() => setOutOfStockProduct(null)} className="mt-6 w-full cursor-pointer rounded-full bg-[#193b36] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#e85d4a]">Continue browsing</button>
          </div>
        </div>
      )}
      {cartOpen && <CartDrawer items={cartItems} onClose={() => setCartOpen(false)} onChangeQuantity={changeQuantity} onCheckout={checkout} />}
      {checkoutMessage && <div className="fixed bottom-5 left-1/2 z-40 w-[min(90%,520px)] -translate-x-1/2 bg-[#193b36] p-4 text-center text-sm text-white shadow-xl">{checkoutMessage}<button onClick={() => setCheckoutMessage('')} className="ml-3 text-[#f4c85a] underline">Dismiss</button></div>}
    </div>
  )
}

export default HomePage
