import { useEffect, useState, type FormEvent } from 'react'
import JAMSHOT from '../assets/jamshot.png'
import {
  correctAdminOrderStatus,
  createAdminProduct,
  getAdminOrders,
  getAdminProducts,
  getAdminUsers,
  getSavedUser,
  logOut,
  updateAdminOrder,
  updateAdminProduct,
  deleteAdminProduct,
  type AdminOrder,
  type AdminProduct,
  type AdminCustomer,
} from '../lib/api'
import { Link } from '../components/Link'
import { resolveProductImage } from '../lib/productImages'

type AdminUser = AdminCustomer
type Tab = 'overview' | 'orders' | 'products' | 'customers'

function AdminPage() {
  const currentUser = getSavedUser()
  const [tab, setTab] = useState<Tab>('overview')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [error, setError] = useState('')
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [deletingProduct, setDeletingProduct] = useState<AdminProduct | null>(null)
  const [viewingOrder, setViewingOrder] = useState<AdminOrder | null>(null)
  const [viewingCustomer, setViewingCustomer] = useState<AdminUser | null>(null)
  const [correctingOrder, setCorrectingOrder] = useState<AdminOrder | null>(null)
  const [correctionStatus, setCorrectionStatus] = useState<'pending' | 'processing' | 'shipped'>('processing')
  const [correctionReason, setCorrectionReason] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [addImage, setAddImage] = useState('')

  useEffect(() => {
    if (currentUser?.role !== 'admin') return
    Promise.all([getAdminUsers(), getAdminOrders(), getAdminProducts()])
      .then(([userResult, orderResult, productResult]) => {
        setUsers(userResult.users)
        setOrders(orderResult.orders)
        setProducts(productResult.products.filter((product): product is AdminProduct => Boolean(product)))
      })
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load dashboard.'))
  }, [currentUser?.role])

  useEffect(() => {
    if (currentUser?.role !== 'admin') return
    const timer = window.setInterval(() => {
      Promise.all([getAdminUsers(), getAdminOrders(), getAdminProducts()])
        .then(([userResult, orderResult, productResult]) => {
          setUsers(userResult.users)
          setOrders(orderResult.orders)
          setProducts(productResult.products.filter((product): product is AdminProduct => Boolean(product)))
        })
        .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to refresh dashboard.'))
    }, 15000)
    return () => window.clearInterval(timer)
  }, [currentUser?.role])

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f3eb] p-6 text-center text-[#193b36]">
        <div><img src={JAMSHOT} alt="Jamshot" className="mx-auto size-24 rounded-3xl object-cover" /><h1 className="mt-5 font-serif text-4xl">Seller access required</h1><p className="mt-3">Log in with the administrator account to open the seller dashboard.</p><Link href="/login" className="mt-6 inline-block rounded-lg bg-[#e85d4a] px-5 py-3 font-bold text-white">Log in</Link></div>
      </main>
    )
  }

  const revenue = orders.reduce((sum, order) => {
    if (
      order.fulfillmentStatus === 'cancelled'
      || order.payment?.status !== 'paid'
      || !order.payment.paidAt
      || !order.payment.transactionReference
      || Math.round(order.payment.amount * 100) !== Math.round(order.total * 100)
    ) return sum
    return sum + order.payment.amount
  }, 0)
  const pending = orders.filter((order) => ['pending', 'processing'].includes(order.fulfillmentStatus)).length

  async function changeOrderStatus(id: string, fulfillmentStatus: AdminOrder['fulfillmentStatus']) {
    try {
      const result = await updateAdminOrder(id, fulfillmentStatus)
      setOrders((items) => items.map((item) => item._id === id ? {
        ...item,
        fulfillmentStatus: result.order.fulfillmentStatus,
        deliveredAt: result.order.deliveredAt ?? item.deliveredAt,
        statusHistory: result.order.statusHistory ?? item.statusHistory,
      } : item))
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update order status.')
    }
  }

  async function correctOrderStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!correctingOrder) return
    try {
      const result = await correctAdminOrderStatus(correctingOrder._id, correctionStatus, correctionReason)
      setOrders((items) => items.map((item) => item._id === correctingOrder._id ? {
        ...item,
        fulfillmentStatus: result.order.fulfillmentStatus,
        deliveredAt: result.order.deliveredAt ?? item.deliveredAt,
        statusHistory: result.order.statusHistory ?? item.statusHistory,
      } : item))
      setCorrectingOrder(null)
      setCorrectionReason('')
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to correct order status.')
    }
  }

  function requestOrderCorrection(order: AdminOrder) {
    const previousStatus = order.statusHistory[order.statusHistory.length - 1]?.previousStatus
    setCorrectionStatus(previousStatus === 'pending' || previousStatus === 'processing' || previousStatus === 'shipped' ? previousStatus : 'processing')
    setCorrectionReason('')
    setCorrectingOrder(order)
  }

  async function toggleProduct(product: AdminProduct) {
    const result = await updateAdminProduct(product._id, { isActive: !product.isActive })
    setProducts((items) => items.map((item) => item._id === product._id ? result.product : item))
  }

  async function deleteProduct(product: AdminProduct) {
    try {
      await deleteAdminProduct(product._id)
      setProducts((items) => items.filter((item) => item && item._id !== product._id))
      setDeletingProduct(null)
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to delete product.')
    }
  }

  async function editProduct(product: AdminProduct) {
    setEditingProduct(product)
  }

  async function saveEditedProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingProduct) return
    const editedProductId = editingProduct._id
    const form = new FormData(event.currentTarget)
    const result = await updateAdminProduct(editingProduct._id, {
      name: String(form.get('name')),
      description: String(form.get('description')),
      price: Number(form.get('price')),
      inventory: Number(form.get('inventory')),
      category: String(form.get('category')),
      badge: String(form.get('badge') || ''),
      image: String(form.get('image') || editingProduct.image || ''),
    })
    setProducts((items) => items.map((item) => item._id === editedProductId ? result.product : item))
    setEditingProduct(null)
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
      image: addImage,
    }
    try {
      const result = await createAdminProduct(product)
      setProducts((items) => [result.product, ...items])
      event.currentTarget?.reset?.()
      setAddImage('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add product.')
    }
  }

  return (
    <main className="min-h-screen bg-[#f3efe5] text-[#193b36]">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 flex-col bg-[#193b36] p-6 text-white md:flex">
        <div className="flex items-center gap-3"><img src={JAMSHOT} alt="Jamshot" className="size-12 rounded-xl object-cover" /><div><strong>Jamshot</strong><p className="text-xs text-[#b7c0b9]">Seller center</p></div></div>
        <nav className="mt-8 space-y-1">{(['overview', 'orders', 'products', 'customers'] as Tab[]).map((item) => <button key={item} onClick={() => setTab(item)} className={`w-full rounded-lg px-4 py-2.5 text-left text-sm capitalize ${tab === item ? 'bg-[#e85d4a] text-white' : 'text-[#dce4df] hover:bg-white/10'}`}>{item}</button>)}</nav>
        <div className="mt-auto"><Link href="/" className="block rounded-lg border border-white/30 px-4 py-3 text-center text-sm font-bold no-underline">View shop</Link><button onClick={() => { void logOut().catch(() => undefined).finally(() => { window.location.href = '/login' }) }} className="mt-3 w-full px-4 py-2 text-sm text-[#dce4df]">Log out</button></div>
      </aside>
      <section className="md:ml-64">
        <header className="flex items-center justify-between border-b border-[#ded8cb] bg-white px-5 py-4 md:px-8"><div><p className="text-xs text-[#7a847c]">Welcome back,</p><h1 className="font-serif text-2xl">{currentUser.name}</h1></div><Link href="/" className="text-sm font-bold text-[#e85d4a] md:hidden">View shop</Link></header>
        <div className="p-5 md:p-8">
          {error && <p className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="mb-6 flex gap-2 overflow-x-auto md:hidden">{(['overview', 'orders', 'products', 'customers'] as Tab[]).map((item) => <button key={item} onClick={() => setTab(item)} className={`rounded-full px-4 py-2 text-sm capitalize ${tab === item ? 'bg-[#e85d4a] text-white' : 'bg-white'}`}>{item}</button>)}</div>
          {tab === 'overview' && <><h2 className="mb-5 font-serif text-3xl">Business overview</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Net paid revenue" value={`$${revenue.toFixed(2)}`} /><Metric label="Orders" value={String(orders.length)} /><Metric label="Pending" value={String(pending)} /><Metric label="Customers" value={String(users.length)} /></div><p className="mt-3 text-xs text-[#7a847c]">Revenue includes verified paid transactions, excludes cancelled orders, and omits recorded refunds.</p><section className="mt-6 rounded-2xl bg-white p-5"><h3 className="font-serif text-xl">Recent orders</h3><OrderTable orders={orders.slice(0, 5)} onStatusChange={changeOrderStatus} onView={setViewingOrder} onCorrect={requestOrderCorrection} /></section></>}
          {tab === 'orders' && <><h2 className="mb-5 font-serif text-3xl">Orders</h2><section className="rounded-2xl bg-white p-5"><OrderTable orders={orders} onStatusChange={changeOrderStatus} onView={setViewingOrder} onCorrect={requestOrderCorrection} /></section></>}
          {tab === 'customers' && <><h2 className="mb-5 font-serif text-3xl">Customers</h2><section className="overflow-x-auto rounded-2xl bg-white p-5"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b"><th className="py-3">Name</th><th>Email</th><th>Phone</th><th>Total orders</th><th>Account status</th><th>Joined</th><th className="text-right">Actions</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-b border-[#eee9df]"><td className="py-3"><strong>{user.name}</strong></td><td>{user.email}</td><td>{user.phone || <span className="text-[#9aa39d]">Not provided</span>}</td><td>{user.totalOrders}</td><td><span className={`rounded-full px-3 py-1 text-xs capitalize ${user.accountStatus === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>{user.accountStatus}</span></td><td>{new Date(user.createdAt).toLocaleDateString()}</td><td className="text-right"><button onClick={() => setViewingCustomer(user)} className="font-bold text-[#193b36] hover:text-[#2f6b55]">View profile</button></td></tr>)}</tbody></table>{users.length === 0 && <p className="py-8 text-center text-sm text-[#7a847c]">No customer accounts yet.</p>}</section></>}
          {tab === 'products' && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><h2 className="font-serif text-3xl">Products</h2><div className="flex items-center gap-3"><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search name or category..." className="cursor-text rounded-full border border-[#d7d2c8] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#e85d4a]" /><span className="text-sm text-[#7a847c]">{products.length} listings</span></div></div>
              <form onSubmit={addProduct} className="mb-6 grid gap-3 rounded-2xl bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
                <input name="name" required placeholder="Product name" className="rounded border p-3 lg:col-span-2" />
                <input name="description" required placeholder="Description" className="rounded border p-3 lg:col-span-2" />
                <input name="price" required type="number" min="0" step="0.01" placeholder="Price" className="rounded border p-3" />
                <input name="inventory" required type="number" min="0" placeholder="Inventory" className="rounded border p-3" />
                <input name="category" required placeholder="Category" className="rounded border p-3" />
                <select name="badge" defaultValue="" className="cursor-pointer rounded border p-3">
                  <option value="">No badge</option>
                  <option value="Bestseller">Bestseller</option>
                  <option value="New">New</option>
                  <option value="Limited">Limited</option>
                </select>
                <label className="cursor-pointer rounded border border-dashed border-[#d7d2c8] p-3 text-xs text-[#64736c] lg:col-span-3">Choose product image<input type="file" accept="image/*" className="mt-2 block w-full cursor-pointer text-xs" onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  if (file.size > 2 * 1024 * 1024) { setError('Image must be 2 MB or smaller.'); return }
                  const reader = new FileReader()
                  reader.onload = () => setAddImage(String(reader.result))
                  reader.readAsDataURL(file)
                }} /></label>
                {addImage && <img src={addImage} alt="New product preview" className="size-20 rounded-xl border border-[#d7d2c8] object-contain" />}
                <button className="rounded-lg bg-[#e85d4a] px-5 py-3 font-bold text-white lg:col-span-6">Add product</button>
              </form>
              <section className="overflow-x-auto rounded-2xl bg-white p-5">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead><tr className="border-b"><th className="py-3">Product</th><th>Price</th><th>Inventory</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                  <tbody>{products.filter((product) => `${product.name} ${product.category}`.toLowerCase().includes(productSearch.toLowerCase())).map((product) => (
                    <tr key={product._id} className="border-b border-[#eee9df]">
                      <td className="py-3"><strong>{product.name}</strong><p className="text-xs text-[#7a847c]">{product.category}</p></td>
                      <td>${product.price.toFixed(2)}</td><td>{product.inventory}</td>
                      <td><span className={`rounded-full px-3 py-1 text-xs ${product.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{product.isActive ? 'Active' : 'Hidden'}</span></td>
                      <td><div className="flex justify-end gap-3"><button onClick={() => void editProduct(product)} className="cursor-pointer font-bold text-[#193b36] transition hover:text-[#2f6b55]">Edit</button>{product.inventory === 0 && <button onClick={() => void editProduct(product)} className="cursor-pointer font-bold text-green-700">Restock</button>}<button onClick={() => void toggleProduct(product)} className="cursor-pointer font-bold text-[#e85d4a]">{product.isActive ? 'Hide' : 'Activate'}</button><button onClick={() => setDeletingProduct(product)} className="cursor-pointer font-bold text-red-700">Delete</button></div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </section>
            </>
          )}
        </div>
      </section>
      {editingProduct && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#193b36]/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Edit product">
          <form onSubmit={saveEditedProduct} className="max-h-[92vh] w-full max-w-xl overflow-auto rounded-[28px] bg-[#fbfaf6] p-6 shadow-2xl md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#e85d4a]">Product editor</p><h2 className="mt-2 font-serif text-3xl">{editingProduct.name}</h2></div>
              <button type="button" onClick={() => setEditingProduct(null)} className="cursor-pointer rounded-full p-2 text-[#64736c] transition hover:bg-[#eee9df]">×</button>
            </div>
            <div className="mt-6 flex items-center gap-5 rounded-2xl border border-[#e4ded2] bg-white p-4">
              <img src={editingProduct.image || resolveProductImage(editingProduct.name)} alt="" className="size-24 rounded-2xl bg-[#f2eddf] object-contain p-2" />
              <div className="min-w-0 flex-1"><label className="block text-xs font-bold text-[#64736c]">Image URL<input name="image" defaultValue={editingProduct.image || ''} className="mt-2 w-full rounded-xl border border-[#d7d2c8] px-3 py-2.5 text-sm" /></label></div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold text-[#64736c]">Product name<input name="name" required defaultValue={editingProduct.name} className="mt-2 w-full rounded-xl border border-[#d7d2c8] px-3 py-3 text-sm" /></label>
              <label className="text-xs font-bold text-[#64736c]">Category<input name="category" required defaultValue={editingProduct.category} className="mt-2 w-full rounded-xl border border-[#d7d2c8] px-3 py-3 text-sm" /></label>
              <label className="text-xs font-bold text-[#64736c]">Price<input name="price" required type="number" min="0" step="0.01" defaultValue={editingProduct.price} className="mt-2 w-full rounded-xl border border-[#d7d2c8] px-3 py-3 text-sm" /></label>
              <label className="text-xs font-bold text-[#64736c]">Inventory / restock<input name="inventory" required type="number" min="0" step="1" defaultValue={editingProduct.inventory} className="mt-2 w-full rounded-xl border border-[#d7d2c8] px-3 py-3 text-sm" /></label>
              <label className="text-xs font-bold text-[#64736c] sm:col-span-2">Description<textarea name="description" required rows={3} defaultValue={editingProduct.description} className="mt-2 w-full resize-none rounded-xl border border-[#d7d2c8] px-3 py-3 text-sm" /></label>
              <label className="text-xs font-bold text-[#64736c] sm:col-span-2">Badge<select name="badge" defaultValue={editingProduct.badge || ''} className="mt-2 w-full cursor-pointer rounded-xl border border-[#d7d2c8] px-3 py-3 text-sm"><option value="">No badge</option><option value="Bestseller">Bestseller</option><option value="New">New</option><option value="Limited">Limited</option></select></label>
            </div>
            <div className="mt-6 flex gap-3"><button type="button" onClick={() => setEditingProduct(null)} className="flex-1 cursor-pointer rounded-full border border-[#d7d2c8] px-5 py-3 text-sm font-bold">Cancel</button><button type="submit" className="flex-1 cursor-pointer rounded-full bg-[#193b36] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#2f6b55]">Save & restock</button></div>
          </form>
        </div>
      )}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#193b36]/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Delete product">
          <div className="w-full max-w-md rounded-[28px] bg-[#fbfaf6] p-7 text-center shadow-2xl">
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-red-50 text-2xl text-red-600">×</div>
            <h2 className="mt-5 font-serif text-3xl">Delete {deletingProduct.name}?</h2>
            <p className="mt-3 text-sm leading-6 text-[#64736c]">This permanently removes the product listing from the store. This action cannot be undone.</p>
            <div className="mt-6 flex gap-3"><button type="button" onClick={() => setDeletingProduct(null)} className="flex-1 cursor-pointer rounded-full border border-[#d7d2c8] px-5 py-3 text-sm font-bold">Keep product</button><button type="button" onClick={() => void deleteProduct(deletingProduct)} className="flex-1 cursor-pointer rounded-full bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700">Delete permanently</button></div>
          </div>
        </div>
      )}
      {viewingOrder && <OrderDetails order={viewingOrder} onClose={() => setViewingOrder(null)} />}
      {viewingCustomer && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#193b36]/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Customer profile">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-auto rounded-[28px] bg-[#fbfaf6] p-6 shadow-2xl md:p-8">
            <div className="flex items-start justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#e85d4a]">Customer profile</p><h2 className="mt-2 font-serif text-3xl">{viewingCustomer.name}</h2></div><button onClick={() => setViewingCustomer(null)} className="rounded-full p-2 text-[#64736c] hover:bg-[#eee9df]">×</button></div>
            <div className="mt-5 grid gap-3 rounded-2xl bg-white p-5 text-sm sm:grid-cols-2">
              <p><strong>Email:</strong> {viewingCustomer.email}</p><p><strong>Phone:</strong> {viewingCustomer.phone || 'Not provided'}</p>
              <p><strong>Account status:</strong> <span className="capitalize">{viewingCustomer.accountStatus}</span></p><p><strong>Joined:</strong> {formatTimestamp(viewingCustomer.createdAt)}</p>
              <div className="sm:col-span-2"><strong>Saved addresses:</strong>{viewingCustomer.addresses?.length ? viewingCustomer.addresses.map((address, index) => <p key={`${address.line1}-${index}`} className="mt-1 text-[#64736c]">{formatAddress(address)}</p>) : <p className="mt-1 text-[#64736c]">No saved addresses.</p>}</div>
            </div>
            <h3 className="mt-6 font-serif text-xl">Order history ({viewingCustomer.totalOrders})</h3>
            <div className="mt-3 divide-y divide-[#eee9df] rounded-2xl bg-white px-5">
              {orders.filter((order) => order.customerId?.id === viewingCustomer.id).map((order) => <button key={order._id} onClick={() => { setViewingCustomer(null); setViewingOrder(order) }} className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm"><span><strong>#{order.orderNumber}</strong><span className="ml-3 text-xs capitalize text-[#64736c]">{order.fulfillmentStatus}</span><span className="mt-1 block text-xs text-[#7a847c]">{formatTimestamp(order.createdAt)}</span></span><strong>${order.total.toFixed(2)}</strong></button>)}
              {viewingCustomer.totalOrders === 0 && <p className="py-5 text-sm text-[#7a847c]">No orders yet.</p>}
            </div>
          </div>
        </div>
      )}
      {correctingOrder && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#193b36]/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Correct order status">
          <form onSubmit={(event) => void correctOrderStatus(event)} className="w-full max-w-lg rounded-[28px] bg-[#fbfaf6] p-6 shadow-2xl md:p-8">
            <div className="flex items-start justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#e85d4a]">Restricted correction</p><h2 className="mt-2 font-serif text-3xl">Correct #{correctingOrder.orderNumber}</h2></div><button type="button" onClick={() => setCorrectingOrder(null)} className="rounded-full p-2 text-[#64736c] hover:bg-[#eee9df]">×</button></div>
            <p className="mt-4 text-sm text-[#64736c]">This correction is recorded in the order’s status history. Purchased items and payment records remain unchanged.</p>
            <label className="mt-5 block text-xs font-bold text-[#64736c]">Correct status<select value={correctionStatus} onChange={(event) => setCorrectionStatus(event.target.value as typeof correctionStatus)} className="mt-2 w-full rounded-xl border border-[#d7d2c8] bg-white px-3 py-3 text-sm"><option value="pending">Pending</option><option value="processing">Processing</option><option value="shipped">Shipped</option></select></label>
            <label className="mt-4 block text-xs font-bold text-[#64736c]">Reason (10–500 characters)<textarea value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} required minLength={10} maxLength={500} rows={4} className="mt-2 w-full resize-y rounded-xl border border-[#d7d2c8] bg-white px-3 py-3 text-sm" /></label>
            <div className="mt-6 flex gap-3"><button type="button" onClick={() => setCorrectingOrder(null)} className="flex-1 rounded-full border border-[#d7d2c8] px-5 py-3 text-sm font-bold">Cancel</button><button type="submit" className="flex-1 rounded-full bg-[#193b36] px-5 py-3 text-sm font-bold text-white">Record correction</button></div>
          </form>
        </div>
      )}
    </main>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-white p-5"><p className="text-xs uppercase tracking-wider text-[#7a847c]">{label}</p><strong className="mt-2 block font-serif text-3xl">{value}</strong></div>
}

function OrderTable({ orders, onStatusChange, onView, onCorrect }: {
  orders: AdminOrder[]
  onStatusChange: (id: string, status: AdminOrder['fulfillmentStatus']) => Promise<void>
  onView: (order: AdminOrder) => void
  onCorrect: (order: AdminOrder) => void
}) {
  if (orders.length === 0) return <p className="py-8 text-center text-sm text-[#7a847c]">No orders yet.</p>
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[1080px] text-left text-sm">
        <thead><tr className="border-b"><th className="py-3">Order</th><th>Customer</th><th>Delivery location</th><th>Products ordered</th><th>Payment</th><th>Total</th><th>Fulfillment status</th><th>Order date</th><th>Delivered</th><th>Actions</th></tr></thead>
        <tbody>{orders.map((order) => (
          <tr key={order._id} className="border-b border-[#eee9df]">
            <td className="py-3 font-mono text-xs">#{order.orderNumber}</td>
            <td><strong>{order.customerId?.name ?? 'Customer'}</strong><p className="text-xs text-[#7a847c]">{order.customerId?.email}</p><p className="text-xs text-[#7a847c]">{order.customerId?.phone || 'No phone'}</p></td>
            <td className="max-w-[180px] text-xs text-[#64736c]">{order.shippingAddress ? formatAddress(order.shippingAddress) : (order.customerId?.addresses?.[0] ? formatAddress(order.customerId.addresses[0]) : 'No saved location')}</td>
            <td><div className="max-w-[280px] space-y-2">{order.items.map((item, index) => (
              <div key={`${item.productNameSnapshot}-${index}`} className="flex items-center gap-2">
                <img src={resolveProductImage(item.productNameSnapshot, item.productImageSnapshot)} alt="" className="size-10 rounded-lg object-contain" />
                <p className="text-xs"><strong>{item.quantity}x</strong> {item.productNameSnapshot}<br /><span className="text-[#7a847c]">${(item.quantity * item.unitPrice).toFixed(2)}</span></p>
              </div>
            ))}</div></td>
            <td><span className={`rounded-full px-3 py-1 text-xs ${order.payment?.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{order.payment?.status || 'pending'}</span><p className="mt-1 text-xs capitalize text-[#7a847c]">{order.payment?.method?.replaceAll('_', ' ') || 'N/A'}</p></td>
            <td>${order.total.toFixed(2)}</td>
            <td>{['delivered', 'cancelled'].includes(order.fulfillmentStatus) ? <span className="rounded-full bg-gray-100 px-3 py-1 text-xs capitalize text-gray-700">{order.fulfillmentStatus} · read-only</span> : <select value={order.fulfillmentStatus} onChange={(event) => void onStatusChange(order._id, event.target.value as AdminOrder['fulfillmentStatus'])} className="rounded border border-[#d7d2c8] bg-white p-2 text-xs">{['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => <option key={status} value={status}>{status}</option>)}</select>}</td>
            <td>{formatTimestamp(order.createdAt)}</td>
            <td>{formatTimestamp(order.deliveredAt)}</td>
            <td><div className="flex flex-col items-start gap-2"><button onClick={() => onView(order)} className="font-bold text-[#193b36] hover:text-[#2f6b55]">View details</button>{['delivered', 'cancelled'].includes(order.fulfillmentStatus) && (order.fulfillmentStatus !== 'cancelled' || order.payment?.status !== 'refunded') && <button onClick={() => onCorrect(order)} className="font-bold text-[#e85d4a]">Correct status</button>}</div></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function OrderDetails({ order, onClose }: { order: AdminOrder; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#193b36]/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Order details">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-auto rounded-[28px] bg-[#fbfaf6] p-6 shadow-2xl md:p-8">
        <div className="flex items-start justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#e85d4a]">Order details</p><h2 className="mt-2 font-serif text-3xl">#{order.orderNumber}</h2></div><button onClick={onClose} className="rounded-full p-2 text-[#64736c] hover:bg-[#eee9df]">×</button></div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl bg-white p-5"><h3 className="font-serif text-xl">Customer</h3><p className="mt-3 text-sm"><strong>{order.customerId?.name ?? 'Customer'}</strong></p><p className="text-sm text-[#64736c]">{order.customerId?.email ?? 'No email'}</p><p className="text-sm text-[#64736c]">{order.customerId?.phone || 'No phone'}</p>{order.customerId?.addresses?.length ? <div className="mt-3 border-t border-[#eee9df] pt-3 text-xs text-[#64736c]"><strong>Saved addresses</strong>{order.customerId.addresses.map((address, index) => <p key={`${address.line1}-${index}`} className="mt-1">{formatAddress(address)}</p>)}</div> : null}</section>
          <section className="rounded-2xl bg-white p-5"><h3 className="font-serif text-xl">Transaction</h3><p className="mt-3 text-sm"><strong>Status:</strong> <span className="capitalize">{order.fulfillmentStatus}</span></p><p className="text-sm"><strong>Order date:</strong> {formatTimestamp(order.createdAt)}</p><p className="text-sm"><strong>Delivered:</strong> {formatTimestamp(order.deliveredAt)}</p></section>
          <section className="rounded-2xl bg-white p-5 md:col-span-2"><h3 className="font-serif text-xl">Purchased items</h3><div className="mt-3 divide-y divide-[#eee9df]">{order.items.map((item, index) => <div key={`${item.productNameSnapshot}-${index}`} className="flex items-center justify-between gap-4 py-3"><div className="flex items-center gap-3"><img src={resolveProductImage(item.productNameSnapshot, item.productImageSnapshot)} alt="" className="size-12 rounded-lg object-contain" /><div><p className="text-sm font-bold">{item.productNameSnapshot}</p><p className="text-xs text-[#64736c]">Quantity {item.quantity} × ${item.unitPrice.toFixed(2)}</p></div></div><strong className="text-sm">${(item.quantity * item.unitPrice).toFixed(2)}</strong></div>)}</div><div className="mt-4 ml-auto max-w-xs space-y-1 text-right text-sm"><p>Subtotal: ${order.subtotal.toFixed(2)}</p><p>Shipping: ${order.shipping.toFixed(2)}</p><p className="border-t border-[#eee9df] pt-2 text-base font-bold">Total: ${order.total.toFixed(2)}</p></div></section>
          <section className="rounded-2xl bg-white p-5"><h3 className="font-serif text-xl">Shipping address</h3><p className="mt-3 text-sm leading-6 text-[#64736c]">{order.shippingAddress ? formatAddress(order.shippingAddress) : 'No shipping address recorded.'}</p></section>
          <section className="rounded-2xl bg-white p-5"><h3 className="font-serif text-xl">Payment record</h3>{order.payment ? <div className="mt-3 space-y-1 text-sm"><p><strong>Method:</strong> <span className="capitalize">{order.payment.method.replaceAll('_', ' ')}</span></p><p><strong>Status:</strong> <span className="capitalize">{order.payment.status}</span></p><p><strong>Amount:</strong> ${order.payment.amount.toFixed(2)}</p><p><strong>Transaction reference:</strong> {order.payment.transactionReference || 'Not recorded'}</p><p><strong>Paid at:</strong> {formatTimestamp(order.payment.paidAt)}</p><p><strong>Payment record date:</strong> {formatTimestamp(order.payment.createdAt)}</p></div> : <p className="mt-3 text-sm text-[#64736c]">No payment record.</p>}</section>
          <section className="rounded-2xl bg-white p-5 md:col-span-2"><h3 className="font-serif text-xl">Status history</h3><div className="mt-3 space-y-3">{order.statusHistory.map((entry, index) => <div key={`${entry.changedAt}-${index}`} className="border-l-2 border-[#e85d4a] pl-3 text-sm"><p className="font-bold capitalize">{entry.previousStatus ? `${entry.previousStatus} → ` : ''}{entry.status}{entry.isCorrection ? ' · correction' : ''}</p><p className="text-xs text-[#64736c]">{formatTimestamp(entry.changedAt)}{entry.reason ? ` · ${entry.reason}` : ''}</p></div>)}</div></section>
        </div>
      </div>
    </div>
  )
}

function formatTimestamp(value?: string): string {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString()
}

function formatAddress(address: { line1: string; line2?: string; city: string; state: string; postalCode: string; country: string }): string {
  return [address.line1, address.line2, address.city, `${address.state} ${address.postalCode}`, address.country].filter(Boolean).join(', ')
}

export default AdminPage
