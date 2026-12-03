import { useEffect, useState } from 'react'
import JAMSHOT from '../assets/JAMSHOT.png'
import { Link } from '../components/Link'
import Icon from '../components/Icon'
import AddressManagement from '../components/AddressManagement'
import { resolveProductImage } from '../lib/productImages'
import { getMyOrders, getSavedUser, createReview, cancelCustomerOrder, payCashOnDelivery, getMyProfile, updateMyProfile, logOut, type CustomerOrder } from '../lib/api'

function AccountPage() {
  const currentUser = getSavedUser()
  const currentUserId = currentUser?.id
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(currentUser))
  const [reviewForms, setReviewForms] = useState<Record<string, { rating: number; comment: string }>>({})
  const [reviewMessages, setReviewMessages] = useState<Record<string, string>>({})
  const [paymentMessages, setPaymentMessages] = useState<Record<string, string>>({})
  const [cancellationMessages, setCancellationMessages] = useState<Record<string, string>>({})
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null)
  const [cancellationReason, setCancellationReason] = useState('')
  const [submittingCancellationId, setSubmittingCancellationId] = useState<string | null>(null)
  const [profilePhone, setProfilePhone] = useState('')
  const [profileName, setProfileName] = useState(currentUser?.name ?? '')
  const [profileOpen, setProfileOpen] = useState(false)
  const [addressesOpen, setAddressesOpen] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')

  useEffect(() => {
    if (!currentUserId) return
    getMyProfile()
      .then((result) => {
        if (!result.user) return
        setProfileName(result.user.name)
        setProfilePhone(result.user.phone ?? '')
      })
      .catch(() => undefined)
  }, [currentUserId])

  const saveProfile = async () => {
    try {
      const result = await updateMyProfile({ name: profileName, phone: profilePhone })
      setProfileName(result.customer.name)
      setProfilePhone(result.customer.phone ?? '')
      setProfileMessage('Profile saved.')
    } catch (requestError) {
      setProfileMessage(requestError instanceof Error ? requestError.message : 'Unable to save profile.')
    }
  }

  const payCod = async (orderId: string) => {
    try {
      await payCashOnDelivery(orderId)
      setOrders((items) => items.map((order) => order._id === orderId && order.payment
        ? { ...order, payment: { ...order.payment, status: 'paid' } }
        : order))
      setPaymentMessages((messages) => ({ ...messages, [orderId]: 'Payment confirmed. Thank you.' }))
    } catch (requestError) {
      setPaymentMessages((messages) => ({
        ...messages,
        [orderId]: requestError instanceof Error ? requestError.message : 'Unable to process payment.',
      }))
    }
  }

  const cancelOrder = async (orderId: string) => {
    setSubmittingCancellationId(orderId)
    setCancellationMessages((messages) => ({ ...messages, [orderId]: '' }))
    try {
      const result = await cancelCustomerOrder(orderId, cancellationReason.trim() || undefined)
      setOrders((items) => items.map((order) => order._id === orderId
        ? { ...order, fulfillmentStatus: result.order.fulfillmentStatus }
        : order))
      setCancelOrderId(null)
      setCancellationReason('')
      try {
        const refreshedOrders = await getMyOrders()
        setOrders(refreshedOrders.orders)
        setCancellationMessages((messages) => ({
          ...messages,
          [orderId]: 'Order cancelled. Pending or authorized payments are cancelled; paid transactions are not automatically refunded.',
        }))
      } catch {
        setCancellationMessages((messages) => ({
          ...messages,
          [orderId]: 'Order cancelled, but its latest details could not be refreshed. Reload your orders to check the update.',
        }))
      }
    } catch (requestError) {
      setCancellationMessages((messages) => ({
        ...messages,
        [orderId]: requestError instanceof Error ? requestError.message : 'Unable to cancel this order.',
      }))
    } finally {
      setSubmittingCancellationId(null)
    }
  }

  const submitOrderReview = async (orderId: string, productId: string) => {
    const key = `${orderId}:${productId}`
    const form = reviewForms[key] ?? { rating: 5, comment: '' }
    const order = orders.find((item) => item._id === orderId)
    if (!order || order.fulfillmentStatus !== 'delivered' || order.payment?.status !== 'paid') {
      setReviewMessages((messages) => ({ ...messages, [key]: 'Review is available after delivery and payment confirmation.' }))
      return
    }
    if (!form.comment.trim()) {
      setReviewMessages((messages) => ({ ...messages, [key]: 'Write a comment before submitting.' }))
      return
    }
    try {
      await createReview(productId, { orderId, rating: form.rating, comment: form.comment })
      setReviewMessages((messages) => ({ ...messages, [key]: 'Review published instantly.' }))
    } catch (requestError) {
      setReviewMessages((messages) => ({ ...messages, [key]: requestError instanceof Error ? requestError.message : 'Unable to submit review.' }))
    }
  }

  useEffect(() => {
    if (!currentUserId) return
    getMyOrders()
      .then((orderResult) => {
        setOrders(orderResult.orders)
      })
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load your orders.'))
      .finally(() => setLoading(false))
  }, [currentUserId])

  useEffect(() => {
    if (!currentUserId) return
    const timer = window.setInterval(() => {
      getMyOrders()
        .then((orderResult) => setOrders(orderResult.orders))
        .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to refresh your orders.'))
    }, 10000)
    return () => window.clearInterval(timer)
  }, [currentUserId])

  if (!currentUser) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f3eb] p-6 text-center text-[#193b36]">
        <div><img src={JAMSHOT} alt="Jamshot" className="mx-auto size-24 rounded-3xl object-cover" /><h1 className="mt-5 font-serif text-4xl">My account</h1><p className="mt-3">Log in to view your orders and account details.</p><Link href="/login" className="mt-6 inline-block rounded-lg bg-[#e85d4a] px-5 py-3 font-bold text-white">Log in</Link></div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#f4f0e6] text-[#193b36]">
      <header className="sticky top-0 z-20 border-b border-white/70 bg-[#fbf9f3]/95 px-5 py-4 backdrop-blur-xl md:px-[7%]">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3 no-underline transition hover:opacity-70">
            <img src={JAMSHOT} alt="Jamshot" className="size-12 rounded-2xl object-cover shadow-sm" />
            <strong className="font-serif text-lg">Jamshot</strong>
          </Link>
          <div className="flex items-center gap-2 md:gap-4">
            <Link href="/#shop" className="flex items-center gap-2 rounded-full border border-[#d8d2c4] bg-white px-3 py-2.5 text-xs font-bold no-underline shadow-sm transition hover:-translate-y-0.5 hover:border-[#e85d4a] hover:text-[#e85d4a] md:px-5 md:text-sm">
              <Icon name="bag" className="size-5 md:size-6" />
              <span className="hidden sm:inline">Shop collection</span>
            </Link>
            {currentUser.role === 'admin' && <Link href="/admin" className="text-xs font-bold text-[#e85d4a] md:text-sm">Seller dashboard</Link>}
            <button onClick={() => { void logOut().catch(() => undefined).finally(() => { window.location.href = '/' }) }} className="cursor-pointer rounded-full px-2 py-2 text-xs text-[#64736c] transition hover:text-[#193b36] md:px-3 md:text-sm">Log out</button>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-5 py-8 md:px-[7%] md:py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e85d4a]">Private collection</p>
            <h1 className="mt-3 font-serif text-[42px] leading-none tracking-[-0.04em] md:text-[58px]">Welcome, {currentUser.name.split(' ')[0]}</h1>
          </div>
          <div className="rounded-full border border-[#ddd5c5] bg-white px-5 py-3 text-xs text-[#64736c] shadow-sm">
            <strong className="mr-2 font-serif text-lg text-[#193b36]">{orders.length}</strong> {orders.length === 1 ? 'curated order' : 'curated orders'}
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="h-fit overflow-hidden rounded-[24px] bg-[#193b36] text-white shadow-[0_18px_50px_rgba(25,59,54,0.12)]">
            <div className="relative p-6">
              <div className="absolute -right-10 -top-12 size-32 rounded-full border border-white/10" />
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#bbc6bf]">Member profile</p>
              <div className="mt-5 grid size-14 place-items-center rounded-full bg-[#f4c85a] font-serif text-xl text-[#193b36]">
                {currentUser.name.slice(0, 1).toUpperCase()}
              </div>
              <strong className="mt-4 block font-serif text-xl">{currentUser.name}</strong>
              <p className="mt-1 break-all text-sm text-[#cbd5cf]">{currentUser.email}</p>
              {profilePhone && <p className="mt-2 text-sm text-[#cbd5cf]">{profilePhone}</p>}
              <p className="mt-5 inline-block rounded-full border border-white/15 px-3 py-1.5 text-[10px] uppercase tracking-wider">{currentUser.role} member</p>
              <button type="button" onClick={() => setProfileOpen(true)} className="mt-5 w-full cursor-pointer rounded-full border border-white/20 px-4 py-3 text-xs font-bold transition hover:bg-white hover:text-[#193b36]">Edit profile</button>
              <button type="button" onClick={() => setAddressesOpen(true)} className="mt-3 w-full cursor-pointer rounded-full border border-white/20 px-4 py-3 text-xs font-bold transition hover:bg-white hover:text-[#193b36]">Manage addresses</button>
            </div>
            <Link href="/#shop" className="flex items-center justify-between border-t border-white/10 px-6 py-5 text-sm font-bold no-underline transition hover:bg-white/5">
              Explore new jams <Icon name="arrow" className="size-5" />
            </Link>
          </aside>
          <section>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-serif text-3xl md:text-4xl">Order collection</h2>
              <span className="hidden text-xs text-[#8b958e] sm:block">Updated live</span>
            </div>
            {loading && <p className="rounded-[24px] bg-white p-8 text-sm shadow-sm">Preparing your collection...</p>}
            {error && <p className="rounded-[24px] bg-red-50 p-5 text-sm text-red-700">{error}</p>}
            {!loading && !error && orders.length === 0 && <div className="rounded-[24px] border border-dashed border-[#d8d2c4] bg-white/70 p-12 text-center"><p className="font-serif text-2xl">Your first jar awaits</p><Link href="/#shop" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#e85d4a] px-6 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#193b36]">Discover the collection <Icon name="arrow" className="size-4" /></Link></div>}
            <div className="space-y-6">{orders.map((order) => <article key={order._id} className="overflow-hidden rounded-[28px] border border-[#dce7dc] bg-[#fffefa] shadow-[0_18px_55px_rgba(25,59,54,0.10)] transition duration-300 hover:-translate-y-1 hover:border-[#c4d7c5] hover:shadow-[0_24px_70px_rgba(25,59,54,0.14)]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#dde8de] bg-[#eef5ec] px-6 py-6 md:px-8">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#8b958e]">Order #{order._id.slice(-8)}</p>
                  <p className="mt-1.5 text-sm">{new Date(order.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                </div>
                <div className="text-right"><strong className="block font-serif text-2xl">${order.total.toFixed(2)}</strong><span className={`mt-2 inline-block rounded-full px-3 py-1.5 text-[10px] uppercase tracking-wider ${order.fulfillmentStatus === 'delivered' ? 'bg-green-100 text-green-800' : order.fulfillmentStatus === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-[#f4edda] text-[#7a6535]'}`}>{order.fulfillmentStatus}</span>{['pending', 'processing'].includes(order.fulfillmentStatus) && <button type="button" onClick={() => { setCancelOrderId(order._id); setCancellationReason('') }} className="mt-3 block w-full cursor-pointer rounded-full border border-[#d7aaa2] bg-white px-4 py-2.5 text-xs font-bold text-[#a83f35] transition hover:border-[#a83f35] hover:bg-[#fff6f3]">Cancel order</button>}</div>
              </div>
              {cancelOrderId === order._id && ['pending', 'processing'].includes(order.fulfillmentStatus) && <section className="mx-6 mt-5 rounded-2xl border border-[#f0d7d1] bg-[#fff9f7] p-5 md:mx-8"><h3 className="font-serif text-xl">Confirm cancellation</h3><p className="mt-2 text-sm leading-6 text-[#64736c]">This order has not been dispatched. Cancelling it will restore the items to inventory. Any existing payment will remain unchanged.</p><label className="mt-4 block text-sm font-bold text-[#64736c]">Reason (optional)<textarea value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} maxLength={500} rows={2} placeholder="Share a reason, if you wish" className="mt-2 w-full resize-y rounded-xl border border-[#d7d2c8] bg-white px-4 py-3 text-sm font-normal text-[#193b36] outline-none focus:border-[#2f6b55]" /></label><div className="mt-4 flex flex-wrap justify-end gap-3"><button type="button" disabled={submittingCancellationId === order._id} onClick={() => { setCancelOrderId(null); setCancellationReason('') }} className="cursor-pointer rounded-full border border-[#d7d2c8] px-5 py-3 text-sm font-bold disabled:opacity-60">Keep order</button><button type="button" disabled={submittingCancellationId === order._id} onClick={() => void cancelOrder(order._id)} className="cursor-pointer rounded-full bg-[#a83f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#853128] disabled:cursor-wait disabled:opacity-60">{submittingCancellationId === order._id ? 'Cancelling…' : 'Confirm cancellation'}</button></div></section>}
              {cancellationMessages[order._id] && <p className={`mx-6 mt-4 rounded-xl px-4 py-3 text-sm md:mx-8 ${order.fulfillmentStatus === 'cancelled' ? 'bg-[#eef5ec] text-[#2f6b55]' : 'bg-red-50 text-red-700'}`}>{cancellationMessages[order._id]}</p>}
              <div className="px-6 pt-6 md:px-8">{order.items.map((item, index) => {
                const productId = String(item.productId)
                const key = `${order._id}:${productId}`
                const form = reviewForms[key] ?? { rating: 5, comment: '' }
                const canReview = order.fulfillmentStatus === 'delivered' && order.payment?.status === 'paid'
                return (
                  <div key={`${productId}-${index}`} className="mb-5 rounded-[18px] border border-[#e4eadf] bg-[#fcfdfa] p-5 md:p-6">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex items-center gap-4"><img src={resolveProductImage(item.productNameSnapshot, item.productImageSnapshot)} alt={item.productNameSnapshot} className="size-16 rounded-2xl bg-[#f2eddf] object-contain p-1" /><div><strong className="block font-serif text-base">{item.productNameSnapshot}</strong><span className="mt-1 block text-xs text-[#7a847c]">{item.quantity} jar{item.quantity === 1 ? '' : 's'} · Purchased item</span></div></div>
                      <strong className="font-serif text-lg">${(item.quantity * item.unitPrice).toFixed(2)}</strong>
                    </div>
                    {canReview ? <div className="mt-5 grid gap-4 rounded-2xl border border-[#edf0e8] bg-white p-5 sm:grid-cols-[150px_1fr_auto]">
                      <div className="flex items-center gap-1" aria-label={`Rating for ${item.productNameSnapshot}`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewForms((forms) => ({ ...forms, [key]: { ...form, rating: star } }))}
                            className={`cursor-pointer border-0 bg-transparent p-0 text-xl ${star <= form.rating ? 'text-[#f4b53f]' : 'text-[#d7d2c8]'}`}
                            aria-label={`${star} star${star === 1 ? '' : 's'}`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      <input value={form.comment} onChange={(event) => setReviewForms((forms) => ({ ...forms, [key]: { ...form, comment: event.target.value } }))} maxLength={1000} placeholder={`Review ${item.productNameSnapshot}`} className="min-w-0 rounded border border-[#d7d2c8] p-2 text-xs" />
                      <button type="button" onClick={() => void submitOrderReview(order._id, productId)} className="cursor-pointer rounded-full bg-[#193b36] px-5 py-3 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#2f6b55]">Publish review</button>
                    </div> : <p className="mt-4 rounded-xl bg-[#f4f1e8] px-4 py-3 text-xs text-[#64736c]">Reviews unlock after delivery and payment confirmation.</p>}
                    {reviewMessages[key] && <p className="mt-2 text-xs text-[#64736c]">{reviewMessages[key]}</p>}
                  </div>
                )
              })}</div>
              <div className="mx-6 mt-6 rounded-2xl bg-[#f8f5ed] px-5 py-5 md:mx-8">
                <div className="grid grid-cols-4 gap-2">
                  {['pending', 'processing', 'shipped', 'delivered'].map((status, index) => {
                    const statuses = ['pending', 'processing', 'shipped', 'delivered']
                    const activeIndex = statuses.indexOf(order.fulfillmentStatus)
                    const isActive = order.fulfillmentStatus !== 'cancelled' && index <= activeIndex
                    return (
                      <div key={status} className="text-center">
                        <div className={`mx-auto size-2.5 rounded-full ${isActive ? 'bg-[#e85d4a] shadow-[0_0_0_4px_rgba(232,93,74,.12)]' : 'bg-[#d7d2c8]'}`} />
                        <p className={`mt-2 text-[9px] uppercase tracking-wider ${isActive ? 'text-[#193b36]' : 'text-[#9aa39d]'}`}>{status}</p>
                      </div>
                    )
                  })}
                </div>
              </div>
              <div className="mx-6 mt-6 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-[#eee9df] p-5 md:mx-8">
                {order.payment && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#8b958e]">Payment</p>
                    <p className="mt-1 text-sm">
                      <strong className={order.payment.status === 'paid' ? 'text-green-700' : 'text-amber-700'}>{order.payment.status === 'paid' ? 'Confirmed' : 'Pending'}</strong>
                      <span className="ml-2 text-[#64736c]">via {order.payment.method.replaceAll('_', ' ')}</span>
                    </p>
                    {order.payment.method === 'card' || order.payment.method === 'paypal'
                      ? <p className="mt-1 text-[10px] text-[#8b958e]">Simulation payment completed during checkout.</p>
                      : null}
                  </div>
                )}
                {order.payment?.method === 'cash_on_delivery' && order.fulfillmentStatus === 'delivered' && order.payment.status !== 'paid' && (
                  <button type="button" onClick={() => void payCod(order._id)} className="cursor-pointer rounded-full bg-[#193b36] px-5 py-3 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#e85d4a]">
                    Pay COD ${order.total.toFixed(2)}
                  </button>
                )}
              </div>
              {paymentMessages[order._id] && <p className="mx-6 mt-4 text-xs font-bold text-green-700 md:mx-8">{paymentMessages[order._id]}</p>}
              <p className="mx-6 mt-5 pb-8 text-xs leading-6 text-[#64736c] md:mx-8">Ships to: {order.shippingAddress.line1}, {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}, {order.shippingAddress.country}</p>
            </article>)}</div>
          </section>
        </div>
      </section>
      {profileOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#193b36]/60 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Edit customer profile">
          <div className="w-full max-w-md rounded-[28px] bg-[#fbfaf6] p-6 shadow-2xl md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#e85d4a]">Member profile</p><h2 className="mt-2 font-serif text-3xl">Personal details</h2></div>
              <button type="button" onClick={() => setProfileOpen(false)} className="cursor-pointer rounded-full p-2 text-[#64736c] transition hover:bg-[#eee9df]" aria-label="Close profile"><Icon name="close" className="size-5" /></button>
            </div>
            <div className="mt-6 space-y-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#64736c]">Name<input value={profileName} onChange={(event) => setProfileName(event.target.value)} className="mt-2 w-full rounded-xl border border-[#d7d2c8] bg-white px-4 py-3 text-sm normal-case tracking-normal outline-none focus:border-[#2f6b55]" /></label>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#64736c]">Email<input value={currentUser.email} readOnly className="mt-2 w-full cursor-not-allowed rounded-xl border border-[#e4ded2] bg-[#f2efe7] px-4 py-3 text-sm normal-case tracking-normal text-[#7a847c]" /></label>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#64736c]">Phone number<input type="tel" value={profilePhone} onChange={(event) => setProfilePhone(event.target.value)} placeholder="+63 900 000 0000" className="mt-2 w-full rounded-xl border border-[#d7d2c8] bg-white px-4 py-3 text-sm normal-case tracking-normal outline-none focus:border-[#2f6b55]" /></label>
            </div>
            {profileMessage && <p className="mt-4 text-xs font-bold text-[#2f6b55]">{profileMessage}</p>}
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setProfileOpen(false)} className="flex-1 cursor-pointer rounded-full border border-[#d7d2c8] px-5 py-3 text-sm font-bold">Cancel</button>
              <button type="button" onClick={() => void saveProfile()} className="flex-1 cursor-pointer rounded-full bg-[#193b36] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#2f6b55]">Save details</button>
            </div>
          </div>
        </div>
      )}
      {addressesOpen && <AddressManagement onClose={() => setAddressesOpen(false)} profilePhone={profilePhone} />}
    </main>
  )
}

export default AccountPage
