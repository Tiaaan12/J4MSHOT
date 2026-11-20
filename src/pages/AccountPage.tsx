import { useEffect, useState } from 'react'
import JAMSHOT from '../assets/jamshot.png'
import { Link } from '../components/Link'
import { getMyOrders, getSavedUser, getNotifications, markNotificationRead, markAllNotificationsRead, createReview, logOut, type CustomerOrder, type NotificationItem } from '../lib/api'

function AccountPage() {
  const currentUser = getSavedUser()
  const currentUserId = currentUser?.id
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(currentUser))
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [reviewForms, setReviewForms] = useState<Record<string, { rating: number; comment: string }>>({})
  const [reviewMessages, setReviewMessages] = useState<Record<string, string>>({})

  const submitOrderReview = async (orderId: string, productId: string) => {
    const key = `${orderId}:${productId}`
    const form = reviewForms[key] ?? { rating: 5, comment: '' }
    if (!form.comment.trim()) {
      setReviewMessages((messages) => ({ ...messages, [key]: 'Write a comment before submitting.' }))
      return
    }
    try {
      await createReview(productId, { orderId, rating: form.rating, comment: form.comment })
      setReviewMessages((messages) => ({ ...messages, [key]: 'Review submitted for approval.' }))
    } catch (requestError) {
      setReviewMessages((messages) => ({ ...messages, [key]: requestError instanceof Error ? requestError.message : 'Unable to submit review.' }))
    }
  }

  const readNotification = async (id: string) => {
    await markNotificationRead(id)
    setNotifications((items) => items.map((item) => item._id === id ? { ...item, isRead: true } : item))
  }

  useEffect(() => {
    if (!currentUserId) return
    Promise.all([getMyOrders(), getNotifications()])
      .then(([orderResult, notificationResult]) => {
        setOrders(orderResult.orders)
        setNotifications(notificationResult.notifications)
      })
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load your orders.'))
      .finally(() => setLoading(false))
  }, [currentUserId])

  if (!currentUser) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f3eb] p-6 text-center text-[#193b36]">
        <div><img src={JAMSHOT} alt="Jamshot" className="mx-auto size-24 rounded-3xl object-cover" /><h1 className="mt-5 font-serif text-4xl">My account</h1><p className="mt-3">Log in to view your orders and account details.</p><Link href="/login" className="mt-6 inline-block rounded-lg bg-[#e85d4a] px-5 py-3 font-bold text-white">Log in</Link></div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#f7f3eb] text-[#193b36]">
      <header className="border-b border-[#d7d2c8] bg-white px-[6%] py-4 md:px-[10%]">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3 no-underline"><img src={JAMSHOT} alt="Jamshot" className="size-12 rounded-xl object-cover" /><strong>Jamshot</strong></Link>
          <div className="flex items-center gap-4"><Link href="/" className="text-sm font-bold">Continue shopping</Link>{currentUser.role === 'admin' && <Link href="/admin" className="text-sm font-bold text-[#e85d4a]">Seller dashboard</Link>}<button onClick={() => { logOut(); window.location.href = '/' }} className="text-sm">Log out</button></div>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-[6%] py-10 md:px-[10%]">
        <p className="font-mono text-xs uppercase tracking-[0.15em] text-[#e85d4a]">My account</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl">Hello, {currentUser.name}</h1>
        <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
          <aside className="h-fit rounded-2xl bg-white p-5">
            <p className="text-xs uppercase tracking-wider text-[#7a847c]">Account details</p>
            <strong className="mt-3 block">{currentUser.name}</strong>
            <p className="mt-1 break-all text-sm text-[#64736c]">{currentUser.email}</p>
            <p className="mt-4 inline-block rounded-full bg-[#edf3ef] px-3 py-1 text-xs capitalize">{currentUser.role}</p>
            <div className="mt-6 border-t border-[#eee9df] pt-5">
              <div className="flex items-center justify-between"><p className="text-xs uppercase tracking-wider text-[#7a847c]">Notifications</p><button onClick={() => { void markAllNotificationsRead().then(() => setNotifications((items) => items.map((item) => ({ ...item, isRead: true })))) }} className="text-[11px] font-bold text-[#e85d4a]">Mark all read</button></div>
              <div className="mt-3 max-h-52 space-y-2 overflow-auto">
                {notifications.length === 0 && <p className="text-xs text-[#7a847c]">No notifications yet.</p>}
                {notifications.slice(0, 8).map((notification) => <button key={notification._id} onClick={() => void readNotification(notification._id)} className={`block w-full rounded-lg p-3 text-left ${notification.isRead ? 'bg-[#f7f3eb]' : 'bg-[#edf3ef]'}`}><strong className="block text-xs">{notification.title}</strong><span className="mt-1 block text-[11px] text-[#64736c]">{notification.message}</span></button>)}
              </div>
            </div>
          </aside>
          <section>
            <div className="mb-4 flex items-center justify-between"><h2 className="font-serif text-3xl">My orders</h2><span className="text-sm text-[#7a847c]">{orders.length} orders</span></div>
            {loading && <p className="rounded-2xl bg-white p-6 text-sm">Loading your orders...</p>}
            {error && <p className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">{error}</p>}
            {!loading && !error && orders.length === 0 && <div className="rounded-2xl bg-white p-10 text-center"><p className="font-serif text-xl">No orders yet</p><Link href="/#shop" className="mt-4 inline-block rounded-lg bg-[#e85d4a] px-5 py-3 text-sm font-bold text-white no-underline">Shop jams</Link></div>}
            <div className="space-y-4">{orders.map((order) => <article key={order._id} className="rounded-2xl bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eee9df] pb-4">
                <div><p className="text-xs text-[#7a847c]">Order #{order._id.slice(-8)}</p><p className="mt-1 text-sm">{new Date(order.createdAt).toLocaleDateString()}</p></div>
                <div className="text-right"><strong className="block">${order.total.toFixed(2)}</strong><span className="mt-1 inline-block rounded-full bg-[#edf3ef] px-3 py-1 text-xs capitalize">{order.fulfillmentStatus}</span></div>
              </div>
              <div className="mt-4 space-y-4">{order.items.map((item, index) => {
                const productId = String(item.productId)
                const key = `${order._id}:${productId}`
                const form = reviewForms[key] ?? { rating: 5, comment: '' }
                return (
                  <div key={`${productId}-${index}`} className="rounded-xl border border-[#eee9df] p-3">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex items-center gap-3">{item.productImageSnapshot ? <img src={item.productImageSnapshot} alt={item.productNameSnapshot} className="size-14 rounded-xl object-contain" /> : <span className="grid size-14 place-items-center rounded-xl bg-[#f1e6c8] text-xs">JAR</span>}<span>{item.quantity} x {item.productNameSnapshot}</span></div>
                      <strong>${(item.quantity * item.unitPrice).toFixed(2)}</strong>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-[120px_1fr_auto]">
                      <select value={form.rating} onChange={(event) => setReviewForms((forms) => ({ ...forms, [key]: { ...form, rating: Number(event.target.value) } }))} className="rounded border border-[#d7d2c8] p-2 text-xs" aria-label={`Rating for ${item.productNameSnapshot}`}>
                        <option value={5}>5 - Excellent</option><option value={4}>4 - Good</option><option value={3}>3 - Average</option><option value={2}>2 - Poor</option><option value={1}>1 - Bad</option>
                      </select>
                      <input value={form.comment} onChange={(event) => setReviewForms((forms) => ({ ...forms, [key]: { ...form, comment: event.target.value } }))} maxLength={1000} placeholder={`Review ${item.productNameSnapshot}`} className="min-w-0 rounded border border-[#d7d2c8] p-2 text-xs" />
                      <button type="button" onClick={() => void submitOrderReview(order._id, productId)} className="rounded bg-[#193b36] px-3 py-2 text-xs font-bold text-white">Submit review</button>
                    </div>
                    {reviewMessages[key] && <p className="mt-2 text-xs text-[#64736c]">{reviewMessages[key]}</p>}
                  </div>
                )
              })}</div>
              {order.payment && <p className="mt-4 text-xs"><strong>Payment:</strong> <span className={order.payment.status === 'paid' ? 'text-green-700' : 'text-amber-700'}>{order.payment.status}</span> via {order.payment.method.replaceAll('_', ' ')}</p>}
              <p className="mt-4 text-xs text-[#64736c]">Ships to: {order.shippingAddress.line1}, {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}, {order.shippingAddress.country}</p>
            </article>)}</div>
          </section>
        </div>
      </section>
    </main>
  )
}

export default AccountPage
