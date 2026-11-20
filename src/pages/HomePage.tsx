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

  const visibleProducts = useMemo(
    () => {
      const availableProducts = databaseProducts.length > 0 ? databaseProducts : products
      return availableProducts.filter((product) => {
        const matchesCategory =
          activeCategory === 'All jams' || product.category === activeCategory
        const matchesQuery = product.name
          .toLowerCase()
          .includes(query.toLowerCase())

        return matchesCategory && matchesQuery
      })
    },
    [activeCategory, query, databaseProducts],
  )

  const addToCart = (product: Product) => {
    if (!getSavedUser()) {
      window.location.href = '/login?return=/'
      return
    }
    setCartItems((items) => {
      const existing = items.find((item) => item.product.id === product.id)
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
    setSelectedProduct(product)
  }

  const checkout = async (method: PaymentMethod, address: { line1: string; city: string; state: string; postalCode: string; country: string }, promotionCode?: string) => {
    if (!getSavedUser()) {
      window.location.href = '/login?return=/'
      return
    }
    try {
      await createOrder({ items: cartItems, paymentMethod: method, shippingAddress: address, promotionCode })
      await clearCart()
      setCartItems([])
      setCartOpen(false)
      setCheckoutMessage('Order placed successfully.')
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
      {cartOpen && <CartDrawer items={cartItems} onClose={() => setCartOpen(false)} onChangeQuantity={changeQuantity} onCheckout={checkout} />}
      {checkoutMessage && <div className="fixed bottom-5 left-1/2 z-40 w-[min(90%,520px)] -translate-x-1/2 bg-[#193b36] p-4 text-center text-sm text-white shadow-xl">{checkoutMessage}<button onClick={() => setCheckoutMessage('')} className="ml-3 text-[#f4c85a] underline">Dismiss</button></div>}
    </div>
  )
}

export default HomePage
