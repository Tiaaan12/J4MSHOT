import { useState } from 'react'
import type { CartItem, PaymentMethod } from '../types/ecommerce'
import Icon from './Icon'
import { validatePromotion, type Promotion } from '../lib/api'

type CartDrawerProps = {
  items: CartItem[]
  onClose: () => void
  onChangeQuantity: (productId: number | string, change: number) => void
  onCheckout: (method: PaymentMethod, address: { line1: string; city: string; state: string; postalCode: string; country: string }, promotionCode?: string) => void
}

function CartDrawer({ items, onClose, onChangeQuantity, onCheckout }: CartDrawerProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery')
  const [address, setAddress] = useState({ line1: '', city: '', state: '', postalCode: '', country: '' })
  const [promotionCode, setPromotionCode] = useState('')
  const [promotion, setPromotion] = useState<Promotion | null>(null)
  const [promotionError, setPromotionError] = useState('')
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const shipping = subtotal >= 45 || subtotal === 0 ? 0 : 6
  const total = subtotal + shipping

  const applyPromotion = async () => {
    setPromotionError('')
    try {
      const result = await validatePromotion(promotionCode)
      setPromotion(result.promotion)
    } catch (error) {
      setPromotion(null)
      setPromotionError(error instanceof Error ? error.message : 'Promotion is unavailable.')
    }
  }

  return (
    <div className="fixed inset-0 z-30 bg-[#193b36]/50" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-[#f7f3eb] p-6 text-[#193b36] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d7d2c8] pb-5">
          <h2 className="font-serif text-3xl">Your bag</h2>
          <button onClick={onClose} aria-label="Close shopping bag"><Icon name="close" className="size-5" /></button>
        </div>
        <div className="flex-1 overflow-auto py-5">
          {items.length === 0 ? <p className="py-10 text-center text-sm text-[#7a847c]">Your bag is waiting for something delicious.</p> : items.map(({ product, quantity }) => (
            <div key={product.id} className="mb-5 flex gap-4">
              <div className="grid size-20 shrink-0 place-items-center" style={{ backgroundColor: product.color }}>
                <img src={product.image} alt="" className="size-16 object-contain mix-blend-multiply" />
              </div>
              <div className="flex flex-1 justify-between gap-3">
                <div><h3 className="font-serif">{product.name}</h3><p className="mt-1 text-xs text-[#7a847c]">${product.price.toFixed(2)}</p>
                  <div className="mt-3 flex items-center gap-3 text-xs"><button onClick={() => onChangeQuantity(product.id, -1)} className="rounded border border-[#d7d2c8] px-2 py-1">−</button><span>{quantity}</span><button onClick={() => onChangeQuantity(product.id, 1)} className="rounded border border-[#d7d2c8] px-2 py-1">+</button></div>
                </div>
                <strong className="font-mono text-xs">${(product.price * quantity).toFixed(2)}</strong>
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-[#d7d2c8] pt-5">
          <div className="flex justify-between text-sm"><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div>
          <div className="mt-2 flex justify-between text-sm text-[#64736c]"><span>Shipping</span><span>{shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}</span></div>
          <div className="mt-4 flex justify-between font-serif text-xl"><span>Total</span><strong>${total.toFixed(2)}</strong></div>
          <div className="mt-4 flex gap-2">
            <input value={promotionCode} onChange={(event) => setPromotionCode(event.target.value.toUpperCase())} placeholder="Promotion code" className="min-w-0 flex-1 rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <button type="button" onClick={() => void applyPromotion()} className="rounded border border-[#193b36] px-3 text-xs font-bold">Apply</button>
          </div>
          {promotionError && <p className="mt-2 text-xs text-red-700">{promotionError}</p>}
          {promotion && <p className="mt-2 text-xs text-green-700">{promotion.code} applied when you place the order.</p>}
          <label className="mt-5 block text-xs font-bold uppercase tracking-wider">Payment option
            <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} className="mt-2 w-full rounded border border-[#d7d2c8] bg-white p-3 text-sm font-normal normal-case tracking-normal">
              <option value="card">Credit / debit card</option><option value="paypal">PayPal</option><option value="cash_on_delivery">Cash on delivery</option>
            </select>
          </label>
          {paymentMethod !== 'cash_on_delivery' && <p className="mt-2 text-xs text-[#64736c]">Card and PayPal are demo checkout options; no real provider charge is processed yet. Choose cash on delivery for an immediate local order.</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <input required aria-label="Street address" placeholder="Street address" value={address.line1} onChange={(event) => setAddress({ ...address, line1: event.target.value })} className="col-span-2 rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="City" placeholder="City" value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="State" placeholder="State" value={address.state} onChange={(event) => setAddress({ ...address, state: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="Postal code" placeholder="Postal code" value={address.postalCode} onChange={(event) => setAddress({ ...address, postalCode: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="Country" placeholder="Country" value={address.country} onChange={(event) => setAddress({ ...address, country: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
          </div>
          <button disabled={items.length === 0 || Object.values(address).some((value) => !value.trim())} onClick={() => onCheckout(paymentMethod, address, promotion?.code)} className="mt-4 w-full bg-[#e85d4a] p-4 text-sm font-bold text-white transition hover:bg-[#193b36] disabled:cursor-not-allowed disabled:opacity-40">Place order</button>
        </div>
      </aside>
    </div>
  )
}

export default CartDrawer
