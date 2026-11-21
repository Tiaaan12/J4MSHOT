import { useState } from 'react'
import type { CartItem, PaymentMethod } from '../types/ecommerce'
import Icon from './Icon'

type CartDrawerProps = {
  items: CartItem[]
  onClose: () => void
  onChangeQuantity: (productId: number | string, change: number) => void
  onCheckout: (
    method: PaymentMethod,
    address: { line1: string; city: string; state: string; postalCode: string; country: string },
    paymentDetails?: { cardNumber?: string; email?: string },
  ) => void
}

function CartDrawer({ items, onClose, onChangeQuantity, onCheckout }: CartDrawerProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery')
  const [address, setAddress] = useState({ line1: '', city: '', state: '', postalCode: '', country: '' })
  const [cardNumber, setCardNumber] = useState('')
  const [paypalEmail, setPaypalEmail] = useState('')
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const shipping = subtotal >= 45 || subtotal === 0 ? 0 : 6
  const total = subtotal + shipping

  return (
    <div className="fixed inset-0 z-30 bg-[#193b36]/50" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[520px] flex-col bg-[#f7f3eb] p-6 text-[#193b36] shadow-2xl">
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
          <label className="mt-5 block text-xs font-bold uppercase tracking-wider">Payment option
            <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} className="mt-2 w-full rounded border border-[#d7d2c8] bg-white p-3 text-sm font-normal normal-case tracking-normal">
              <option value="card">Credit / debit card</option><option value="paypal">PayPal</option><option value="cash_on_delivery">Cash on delivery</option>
            </select>
          </label>
          {paymentMethod === 'card' && (
            <div className="mt-3">
              <p className="mb-2 rounded-lg bg-[#edf3ef] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#52645e]">Simulation — no real card is charged</p>
              <input
                inputMode="numeric"
                autoComplete="cc-number"
                maxLength={19}
                value={cardNumber}
                onChange={(event) => setCardNumber(event.target.value)}
                aria-label="Card number"
                placeholder="16-digit demo card number"
                className="w-full rounded border border-[#d7d2c8] bg-white p-3 text-sm"
              />
            </div>
          )}
          {paymentMethod === 'paypal' && (
            <div className="mt-3">
              <p className="mb-2 rounded-lg bg-[#edf3ef] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#52645e]">Simulation — no real PayPal account is used</p>
              <input
                type="email"
                autoComplete="email"
                value={paypalEmail}
                onChange={(event) => setPaypalEmail(event.target.value)}
                aria-label="PayPal email"
                placeholder="PayPal email"
                className="w-full rounded border border-[#d7d2c8] bg-white p-3 text-sm"
              />
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <input required aria-label="Street address" placeholder="Street address" value={address.line1} onChange={(event) => setAddress({ ...address, line1: event.target.value })} className="col-span-2 rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="City" placeholder="City" value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="State" placeholder="State" value={address.state} onChange={(event) => setAddress({ ...address, state: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="Postal code" placeholder="Postal code" value={address.postalCode} onChange={(event) => setAddress({ ...address, postalCode: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
            <input required aria-label="Country" placeholder="Country" value={address.country} onChange={(event) => setAddress({ ...address, country: event.target.value })} className="rounded border border-[#d7d2c8] bg-white p-3 text-sm" />
          </div>
          <button
            disabled={
              items.length === 0 ||
              Object.values(address).some((value) => !value.trim()) ||
              (paymentMethod === 'card' && cardNumber.replace(/\D/g, '').length !== 16) ||
              (paymentMethod === 'paypal' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paypalEmail))
            }
            onClick={() => onCheckout(
              paymentMethod,
              address,
              paymentMethod === 'card'
                ? { cardNumber }
                : paymentMethod === 'paypal'
                  ? { email: paypalEmail }
                  : undefined,
            )}
            className="mt-4 w-full cursor-pointer bg-[#e85d4a] p-4 text-sm font-bold text-white transition hover:bg-[#193b36] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Place order
          </button>
        </div>
      </aside>
    </div>
  )
}

export default CartDrawer
