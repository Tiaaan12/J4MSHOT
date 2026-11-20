import { useEffect, useState, type FormEvent } from 'react'
import JAMSHOT from '../assets/jamshot.png'
import {
  createAdminProduct,
  getAdminOrders,
  getAdminProducts,
  getAdminUsers,
  getSavedUser,
  logOut,
  updateAdminOrder,
  updateAdminProduct,
  deleteAdminProduct,
  getAdminPromotions,
  getAdminReviews,
  createPromotion,
  updatePromotion,
  deactivatePromotion,
  getNotifications,
  markAllNotificationsRead,
  moderateReview,
  type AdminOrder,
  type AdminProduct,
  type User,
  type Promotion,
  type ReviewItem,
  type NotificationItem,
} from '../lib/api'
import { Link } from '../components/Link'

type AdminUser = User & { createdAt: string }
type Tab = 'overview' | 'orders' | 'products' | 'customers' | 'promotions' | 'reviews' | 'notifications'

function AdminPage() {
  const currentUser = getSavedUser()
  const [tab, setTab] = useState<Tab>('overview')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (currentUser?.role !== 'admin') return
    Promise.all([getAdminUsers(), getAdminOrders(), getAdminProducts(), getAdminPromotions(), getAdminReviews(), getNotifications()])
      .then(([userResult, orderResult, productResult, promotionResult, reviewResult, notificationResult]) => {
        setUsers(userResult.users)
        setOrders(orderResult.orders)
        setProducts(productResult.products)
        setPromotions(promotionResult.promotions)
        setReviews(reviewResult.reviews)
        setNotifications(notificationResult.notifications)
      })
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load dashboard.'))
  }, [currentUser?.role])

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f3eb] p-6 text-center text-[#193b36]">
        <div><img src={JAMSHOT} alt="Jamshot" className="mx-auto size-24 rounded-3xl object-cover" /><h1 className="mt-5 font-serif text-4xl">Seller access required</h1><p className="mt-3">Log in with the administrator account to open the seller dashboard.</p><Link href="/login" className="mt-6 inline-block rounded-lg bg-[#e85d4a] px-5 py-3 font-bold text-white">Log in</Link></div>
      </main>
    )
  }

  const revenue = orders.filter((order) => order.fulfillmentStatus !== 'cancelled').reduce((sum, order) => sum + order.total, 0)
  const pending = orders.filter((order) => ['pending', 'processing'].includes(order.fulfillmentStatus)).length

  async function changeOrderStatus(id: string, fulfillmentStatus: AdminOrder['fulfillmentStatus']) {
    const result = await updateAdminOrder(id, fulfillmentStatus)
    setOrders((items) => items.map((item) => item._id === id ? { ...item, fulfillmentStatus: result.order.fulfillmentStatus } : item))
  }

  async function toggleProduct(product: AdminProduct) {
    const result = await updateAdminProduct(product._id, { isActive: !product.isActive })
    setProducts((items) => items.map((item) => item._id === product._id ? result.product : item))
  }

  async function deleteProduct(product: AdminProduct) {
    if (!window.confirm(`Delete "${product.name}" permanently?`)) return
    await deleteAdminProduct(product._id)
    setProducts((items) => items.filter((item) => item._id !== product._id))
  }

  async function editProduct(product: AdminProduct) {
    const name = window.prompt('Product name', product.name)?.trim()
    if (!name) return
    const description = window.prompt('Description', product.description)?.trim()
    if (!description) return
    const priceText = window.prompt('Price', String(product.price))
    const inventoryText = window.prompt('Inventory', String(product.inventory))
    const price = Number(priceText)
    const inventory = Number(inventoryText)
    if (!Number.isFinite(price) || !Number.isFinite(inventory)) return
    const category = window.prompt('Category', product.category)?.trim() || product.category
    const badge = window.prompt('Badge (leave blank for none)', product.badge || '')?.trim()
    const result = await updateAdminProduct(product._id, { name, description, price, inventory, category, badge })
    setProducts((items) => items.map((item) => item._id === product._id ? result.product : item))
  }

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const product = {
      name: String(form.get('name')),
      description: String(form.get('description')),
      price: Number(form.get('price')),
      category: String(form.get('category')),
      inventory: Number(form.get('inventory')),
      badge: String(form.get('badge') || ''),
    }
    try {
      const result = await createAdminProduct(product)
      setProducts((items) => [result.product, ...items])
      event.currentTarget.reset()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add product.')
    }
  }

  async function addPromotion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const promotion: Omit<Promotion, '_id' | 'usageCount'> = {
      name: String(form.get('name')),
      description: String(form.get('description') || ''),
      code: String(form.get('code')).toUpperCase(),
      discountType: String(form.get('discountType')) as 'percentage' | 'fixed',
      discountValue: Number(form.get('discountValue')),
      minimumPurchase: Number(form.get('minimumPurchase') || 0),
      startDate: String(form.get('startDate')),
      endDate: String(form.get('endDate')),
      usageLimit: Number(form.get('usageLimit')),
      isActive: true,
    }
    try {
      const result = await createPromotion(promotion)
      setPromotions((items) => [result.promotion, ...items])
      event.currentTarget.reset()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add promotion.')
    }
  }

  async function togglePromotion(promotion: Promotion) {
    if (!promotion._id) return
    const result = promotion.isActive
      ? await deactivatePromotion(promotion._id)
      : await updatePromotion(promotion._id, { isActive: true })
    setPromotions((items) => items.map((item) => item._id === promotion._id ? result.promotion : item))
  }

  async function moderateProductReview(review: ReviewItem, status: 'pending' | 'approved' | 'rejected') {
    const result = await moderateReview(review._id, status)
    setReviews((items) => items.map((item) => item._id === review._id ? result.review : item))
  }

  return (
    <main className="min-h-screen bg-[#f3efe5] text-[#193b36]">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 flex-col bg-[#193b36] p-6 text-white md:flex">
        <div className="flex items-center gap-3"><img src={JAMSHOT} alt="Jamshot" className="size-12 rounded-xl object-cover" /><div><strong>Jamshot</strong><p className="text-xs text-[#b7c0b9]">Seller center</p></div></div>
        <nav className="mt-8 space-y-1">{(['overview', 'orders', 'products', 'customers', 'promotions', 'reviews', 'notifications'] as Tab[]).map((item) => <button key={item} onClick={() => setTab(item)} className={`w-full rounded-lg px-4 py-2.5 text-left text-sm capitalize ${tab === item ? 'bg-[#e85d4a] text-white' : 'text-[#dce4df] hover:bg-white/10'}`}>{item}</button>)}</nav>
        <div className="mt-auto"><Link href="/" className="block rounded-lg border border-white/30 px-4 py-3 text-center text-sm font-bold no-underline">View shop</Link><button onClick={() => { logOut(); window.location.href = '/login' }} className="mt-3 w-full px-4 py-2 text-sm text-[#dce4df]">Log out</button></div>
      </aside>
      <section className="md:ml-64">
        <header className="flex items-center justify-between border-b border-[#ded8cb] bg-white px-5 py-4 md:px-8"><div><p className="text-xs text-[#7a847c]">Welcome back,</p><h1 className="font-serif text-2xl">{currentUser.name}</h1></div><Link href="/" className="text-sm font-bold text-[#e85d4a] md:hidden">View shop</Link></header>
        <div className="p-5 md:p-8">
          {error && <p className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="mb-6 flex gap-2 overflow-x-auto md:hidden">{(['overview', 'orders', 'products', 'customers', 'promotions', 'reviews', 'notifications'] as Tab[]).map((item) => <button key={item} onClick={() => setTab(item)} className={`rounded-full px-4 py-2 text-sm capitalize ${tab === item ? 'bg-[#e85d4a] text-white' : 'bg-white'}`}>{item}</button>)}</div>
          {tab === 'overview' && <><h2 className="mb-5 font-serif text-3xl">Business overview</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Revenue" value={`$${revenue.toFixed(2)}`} /><Metric label="Orders" value={String(orders.length)} /><Metric label="Pending" value={String(pending)} /><Metric label="Customers" value={String(users.length)} /></div><section className="mt-6 rounded-2xl bg-white p-5"><h3 className="font-serif text-xl">Recent orders</h3><OrderTable orders={orders.slice(0, 5)} onStatusChange={changeOrderStatus} /></section></>}
          {tab === 'orders' && <><h2 className="mb-5 font-serif text-3xl">Orders</h2><section className="rounded-2xl bg-white p-5"><OrderTable orders={orders} onStatusChange={changeOrderStatus} /></section></>}
          {tab === 'customers' && <><h2 className="mb-5 font-serif text-3xl">Customers</h2><section className="overflow-x-auto rounded-2xl bg-white p-5"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b"><th className="py-3">Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-b border-[#eee9df]"><td className="py-3">{user.name}</td><td>{user.email}</td><td className="capitalize">{user.role}</td><td>{new Date(user.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></section></>}
          {tab === 'products' && (
            <>
              <div className="mb-5 flex items-center justify-between"><h2 className="font-serif text-3xl">Products</h2><span className="text-sm text-[#7a847c]">{products.length} listings</span></div>
              <form onSubmit={addProduct} className="mb-6 grid gap-3 rounded-2xl bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
                <input name="name" required placeholder="Product name" className="rounded border p-3 lg:col-span-2" />
                <input name="description" required placeholder="Description" className="rounded border p-3 lg:col-span-2" />
                <input name="price" required type="number" min="0" step="0.01" placeholder="Price" className="rounded border p-3" />
                <input name="inventory" required type="number" min="0" placeholder="Inventory" className="rounded border p-3" />
                <input name="category" required placeholder="Category" className="rounded border p-3" />
                <input name="badge" placeholder="Badge (optional)" className="rounded border p-3" />
                <button className="rounded-lg bg-[#e85d4a] px-5 py-3 font-bold text-white lg:col-span-6">Add product</button>
              </form>
              <section className="overflow-x-auto rounded-2xl bg-white p-5">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead><tr className="border-b"><th className="py-3">Product</th><th>Price</th><th>Inventory</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                  <tbody>{products.map((product) => (
                    <tr key={product._id} className="border-b border-[#eee9df]">
                      <td className="py-3"><strong>{product.name}</strong><p className="text-xs text-[#7a847c]">{product.category}</p></td>
                      <td>${product.price.toFixed(2)}</td><td>{product.inventory}</td>
                      <td><span className={`rounded-full px-3 py-1 text-xs ${product.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{product.isActive ? 'Active' : 'Hidden'}</span></td>
                      <td><div className="flex justify-end gap-3"><button onClick={() => void editProduct(product)} className="font-bold text-[#193b36]">Edit</button><button onClick={() => void toggleProduct(product)} className="font-bold text-[#e85d4a]">{product.isActive ? 'Hide' : 'Activate'}</button><button onClick={() => void deleteProduct(product)} className="font-bold text-red-700">Delete</button></div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </section>
            </>
          )}
          {tab === 'promotions' && (
            <>
              <h2 className="mb-5 font-serif text-3xl">Promotions</h2>
              <form onSubmit={addPromotion} className="mb-6 grid gap-3 rounded-2xl bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
                <input name="name" required placeholder="Promotion name" className="rounded border p-3" />
                <input name="code" required placeholder="Code" className="rounded border p-3 uppercase" />
                <input name="description" placeholder="Description" className="rounded border p-3" />
                <select name="discountType" className="rounded border p-3"><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></select>
                <input name="discountValue" required type="number" min="0" step="0.01" placeholder="Discount value" className="rounded border p-3" />
                <input name="minimumPurchase" type="number" min="0" step="0.01" placeholder="Minimum purchase" className="rounded border p-3" />
                <input name="usageLimit" required type="number" min="1" placeholder="Usage limit" className="rounded border p-3" />
                <input name="startDate" required type="datetime-local" className="rounded border p-3" />
                <input name="endDate" required type="datetime-local" className="rounded border p-3" />
                <button className="rounded-lg bg-[#e85d4a] px-5 py-3 font-bold text-white lg:col-span-4">Create promotion</button>
              </form>
              <section className="overflow-x-auto rounded-2xl bg-white p-5">
                <table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b"><th className="py-3">Code</th><th>Discount</th><th>Minimum</th><th>Usage</th><th>Dates</th><th>Status</th><th></th></tr></thead>
                  <tbody>{promotions.map((promotion) => <tr key={promotion._id} className="border-b border-[#eee9df]"><td className="py-3"><strong>{promotion.code}</strong><p className="text-xs text-[#7a847c]">{promotion.name}</p></td><td>{promotion.discountType === 'percentage' ? `${promotion.discountValue}%` : `$${promotion.discountValue.toFixed(2)}`}</td><td>${promotion.minimumPurchase.toFixed(2)}</td><td>{promotion.usageCount ?? 0} / {promotion.usageLimit}</td><td className="text-xs">{new Date(promotion.startDate).toLocaleDateString()} - {new Date(promotion.endDate).toLocaleDateString()}</td><td><span className={`rounded-full px-3 py-1 text-xs ${promotion.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{promotion.isActive ? 'Active' : 'Inactive'}</span></td><td><button onClick={() => void togglePromotion(promotion)} className="font-bold text-[#e85d4a]">{promotion.isActive ? 'Deactivate' : 'Activate'}</button></td></tr>)}</tbody>
                </table>
              </section>
            </>
          )}
          {tab === 'reviews' && (
            <>
              <h2 className="mb-5 font-serif text-3xl">Review moderation</h2>
              <section className="space-y-3">{reviews.map((review) => <article key={review._id} className="rounded-2xl bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-sm"><strong>{review.rating}/5</strong> - {review.comment}</p><p className="mt-1 text-xs text-[#7a847c]">{review.isVerifiedPurchase ? 'Verified purchase' : 'Unverified'} · {new Date(review.createdAt).toLocaleDateString()}</p></div><span className="rounded-full bg-[#edf3ef] px-3 py-1 text-xs capitalize">{review.status}</span></div><div className="mt-4 flex gap-3"><button onClick={() => void moderateProductReview(review, 'approved')} className="font-bold text-green-700">Approve</button><button onClick={() => void moderateProductReview(review, 'rejected')} className="font-bold text-red-700">Reject</button><button onClick={() => void moderateProductReview(review, 'pending')} className="font-bold text-[#64736c]">Pending</button></div></article>)}{reviews.length === 0 && <p className="rounded-2xl bg-white p-8 text-center text-sm text-[#7a847c]">No reviews to moderate.</p>}</section>
            </>
          )}
          {tab === 'notifications' && (
            <>
              <div className="mb-5 flex items-center justify-between"><h2 className="font-serif text-3xl">Notifications</h2><button onClick={() => { void markAllNotificationsRead().then(() => setNotifications((items) => items.map((item) => ({ ...item, isRead: true })))) }} className="text-sm font-bold text-[#e85d4a]">Mark all read</button></div>
              <section className="space-y-3">{notifications.map((notification) => <article key={notification._id} className={`rounded-2xl p-4 ${notification.isRead ? 'bg-white' : 'bg-[#edf3ef]'}`}><strong className="text-sm">{notification.title}</strong><p className="mt-1 text-xs text-[#64736c]">{notification.message}</p></article>)}{notifications.length === 0 && <p className="rounded-2xl bg-white p-8 text-center text-sm text-[#7a847c]">No notifications.</p>}</section>
            </>
          )}
        </div>
      </section>
    </main>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-white p-5"><p className="text-xs uppercase tracking-wider text-[#7a847c]">{label}</p><strong className="mt-2 block font-serif text-3xl">{value}</strong></div>
}

function OrderTable({ orders, onStatusChange }: { orders: AdminOrder[]; onStatusChange: (id: string, status: AdminOrder['fulfillmentStatus']) => Promise<void> }) {
  if (orders.length === 0) return <p className="py-8 text-center text-sm text-[#7a847c]">No orders yet.</p>
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead><tr className="border-b"><th className="py-3">Order</th><th>Customer</th><th>Delivery location</th><th>Products ordered</th><th>Payment</th><th>Total</th><th>Fulfillment status</th><th>Date</th></tr></thead>
        <tbody>{orders.map((order) => (
          <tr key={order._id} className="border-b border-[#eee9df]">
            <td className="py-3 font-mono text-xs">#{order._id.slice(-8)}</td>
            <td><strong>{order.customerId?.name ?? 'Customer'}</strong><p className="text-xs text-[#7a847c]">{order.customerId?.email}</p><p className="text-xs text-[#7a847c]">{order.customerId?.phone || 'No phone'}</p></td>
            <td className="max-w-[180px] text-xs text-[#64736c]">{order.shippingAddress ? `${order.shippingAddress.line1}, ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}, ${order.shippingAddress.country}` : (order.customerId?.addresses?.[0] ? `${order.customerId.addresses[0].line1}, ${order.customerId.addresses[0].city}, ${order.customerId.addresses[0].state} ${order.customerId.addresses[0].postalCode}, ${order.customerId.addresses[0].country}` : 'No saved location')}</td>
            <td><div className="max-w-[280px] space-y-2">{order.items.map((item, index) => (
              <div key={`${item.productNameSnapshot}-${index}`} className="flex items-center gap-2">
                {item.productImageSnapshot ? <img src={item.productImageSnapshot} alt="" className="size-10 rounded-lg object-contain" /> : <span className="grid size-10 place-items-center rounded-lg bg-[#f1e6c8] text-[10px]">JAR</span>}
                <p className="text-xs"><strong>{item.quantity}x</strong> {item.productNameSnapshot}<br /><span className="text-[#7a847c]">${(item.quantity * item.unitPrice).toFixed(2)}</span></p>
              </div>
            ))}</div></td>
            <td><span className={`rounded-full px-3 py-1 text-xs ${order.payment?.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{order.payment?.status || 'pending'}</span><p className="mt-1 text-xs capitalize text-[#7a847c]">{order.payment?.method?.replaceAll('_', ' ') || 'N/A'}</p></td>
            <td>${order.total.toFixed(2)}</td>
            <td><select value={order.fulfillmentStatus} onChange={(event) => void onStatusChange(order._id, event.target.value as AdminOrder['fulfillmentStatus'])} className="rounded border border-[#d7d2c8] bg-white p-2 text-xs">{['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => <option key={status} value={status}>{status}</option>)}</select></td>
            <td>{new Date(order.createdAt).toLocaleDateString()}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

export default AdminPage
