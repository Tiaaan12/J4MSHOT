import { useEffect, useState, type FormEvent } from 'react'
import type { AddressInput, CartItem, PaymentMethod, SavedAddress } from '../types/ecommerce'
import { addMyAddress, getMyAddresses, getMyProfile, getSavedUser } from '../lib/api'
import { emptyAddressForm, type AddressFormValue } from '../lib/addressForm'
import AddressFields from './AddressFields'
import Icon from './Icon'

type CartDrawerProps = {
  items: CartItem[]
  onClose: () => void
  onChangeQuantity: (productId: number | string, change: number) => void
  onCheckout: (method: PaymentMethod, addressId: string) => Promise<void>
}

function CartDrawer({ items, onClose, onChangeQuantity, onCheckout }: CartDrawerProps) {
  const isAuthenticated = Boolean(getSavedUser())
  const [addresses, setAddresses] = useState<SavedAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [addressForm, setAddressForm] = useState<AddressFormValue>(() => emptyAddressForm())
  const [profilePhone, setProfilePhone] = useState('')
  const [addressLoading, setAddressLoading] = useState(isAuthenticated)
  const [addressError, setAddressError] = useState('')
  const [addingAddress, setAddingAddress] = useState(false)
  const [savingAddress, setSavingAddress] = useState(false)
  const [placingOrder, setPlacingOrder] = useState(false)
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const shipping = subtotal >= 45 || subtotal === 0 ? 0 : 6
  const total = subtotal + shipping

  useEffect(() => {
    if (!isAuthenticated) return
    getMyAddresses()
      .then((result) => {
        setAddresses(result.addresses)
        const preferredAddress = result.addresses.find((address) => address.isDefault) ?? result.addresses[0]
        setSelectedAddressId(preferredAddress?.id ?? '')
        if (result.addresses.length === 0) setAddingAddress(true)
      })
      .catch((error: unknown) => setAddressError(error instanceof Error ? error.message : 'Unable to load saved addresses.'))
      .finally(() => setAddressLoading(false))
    getMyProfile()
      .then((result) => {
        const phone = result.user?.phone ?? ''
        setProfilePhone(phone)
        setAddressForm((current) => current.phone ? current : { ...current, phone })
      })
      .catch(() => undefined)
  }, [isAuthenticated])

  const saveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSavingAddress(true)
    setAddressError('')
    const input: AddressInput = { ...addressForm, line2: addressForm.line2.trim() || undefined }
    try {
      const result = await addMyAddress(input)
      const updatedAddresses = [...addresses, result.address]
      setAddresses(updatedAddresses)
      setSelectedAddressId(result.address.id)
      setAddingAddress(false)
      setAddressForm(emptyAddressForm(profilePhone))
    } catch (error) {
      setAddressError(error instanceof Error ? error.message : 'Unable to save this address.')
    } finally {
      setSavingAddress(false)
    }
  }

  const placeOrder = async () => {
    if (!selectedAddressId) return
    setPlacingOrder(true)
    try {
      await onCheckout('cash_on_delivery', selectedAddressId)
    } finally {
      setPlacingOrder(false)
    }
  }

  const selectedAddress = addresses.find((address) => address.id === selectedAddressId)

  return (
    <div className="fixed inset-0 z-30 bg-[#193b36]/50" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <aside className="absolute right-0 top-0 flex h-full min-h-0 w-full max-w-[520px] flex-col overflow-hidden bg-[#f7f3eb] p-6 text-[#193b36] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-[#d7d2c8] pb-5">
          <h2 className="font-serif text-3xl">Your bag</h2>
          <button onClick={onClose} aria-label="Close shopping bag"><Icon name="close" className="size-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-5">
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
          <div className="mt-1 border-t border-[#d7d2c8] pt-5">
            <div className="flex justify-between text-sm"><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div>
            <div className="mt-2 flex justify-between text-sm text-[#64736c]"><span>Shipping</span><span>{shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}</span></div>
            <div className="mt-4 flex justify-between font-serif text-xl"><span>Total</span><strong>${total.toFixed(2)}</strong></div>
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider">Payment option</p>
              <p className="mt-2 rounded border border-[#d7d2c8] bg-white p-3 text-sm">Cash on delivery</p>
              <p className="mt-2 text-xs text-[#64736c]">Online card and PayPal payments are not enabled. Do not enter payment details.</p>
            </div>
            <div className="mt-4 border-t border-[#d7d2c8] pt-4">
              <p className="text-xs font-bold uppercase tracking-wider">Delivery address</p>
              {!isAuthenticated && <p className="mt-3 rounded border border-[#d7d2c8] bg-white p-3 text-sm">Log in to choose or add a saved delivery address. <a href="/login?return=/" className="font-bold text-[#e85d4a] underline">Log in</a></p>}
              {isAuthenticated && addressLoading && <p className="mt-3 text-sm text-[#64736c]">Loading saved addresses...</p>}
              {isAuthenticated && !addressLoading && addresses.length > 0 && !addingAddress && (
                <>
                  <label className="mt-3 block text-xs font-bold uppercase tracking-wider text-[#64736c]">Choose a saved address
                    <select value={selectedAddressId} onChange={(event) => setSelectedAddressId(event.target.value)} className="mt-1.5 w-full rounded border border-[#d7d2c8] bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal">
                      {addresses.map((address) => <option key={address.id} value={address.id}>{address.line1}, {address.city}{address.isDefault ? ' (Default)' : ''}</option>)}
                    </select>
                  </label>
                  {selectedAddress && (
                    <div className="mt-2.5 rounded-xl border border-[#e4ded2] bg-white px-3 py-2.5 text-sm leading-5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#64736c]">Delivery details</span>
                        {selectedAddress.isDefault && <span className="rounded-full bg-[#eef5ec] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#2f6b55]">Default</span>}
                      </div>
                      <p className="mt-1.5 font-medium">{selectedAddress.phone || 'Phone number needed'}</p>
                      <p className="mt-0.5">{selectedAddress.line1}{selectedAddress.line2 ? `, ${selectedAddress.line2}` : ''}</p>
                      <p className="text-[#64736c]">{selectedAddress.city}, {selectedAddress.state} {selectedAddress.postalCode}, {selectedAddress.country}</p>
                    </div>
                  )}
                  <button type="button" onClick={() => { setAddressForm(emptyAddressForm(profilePhone)); setAddingAddress(true); setAddressError('') }} className="mt-3 inline-flex cursor-pointer items-center rounded-full border border-[#e85d4a]/40 bg-[#fff7f4] px-4 py-2 text-xs font-bold text-[#e85d4a] transition hover:bg-[#e85d4a] hover:text-white">Add a new address</button>
                </>
              )}
              {isAuthenticated && !addressLoading && (addingAddress || addresses.length === 0) && (
                <form onSubmit={(event) => void saveAddress(event)} className="mt-3 rounded-xl border border-[#e4ded2] bg-white p-3">
                  <p className="mb-3 text-sm font-bold">{addresses.length === 0 ? 'Add a delivery address to continue.' : 'Add a new address'}</p>
                  <AddressFields value={addressForm} onChange={setAddressForm} disabled={savingAddress} />
                  <div className="mt-3 flex gap-2">
                    <button type="submit" disabled={savingAddress} className="flex-1 cursor-pointer rounded-full bg-[#193b36] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{savingAddress ? 'Saving…' : 'Save address'}</button>
                    {addresses.length > 0 && <button type="button" disabled={savingAddress} onClick={() => { setAddingAddress(false); setAddressError('') }} className="cursor-pointer rounded-full border border-[#d7d2c8] px-4 py-2.5 text-xs font-bold disabled:opacity-50">Cancel</button>}
                  </div>
                </form>
              )}
              {addressError && <p role="alert" className="mt-3 rounded bg-red-50 p-3 text-xs text-red-700">{addressError}</p>}
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-[#d7d2c8] bg-[#f7f3eb] pt-4">
          <button
            disabled={
              items.length === 0 ||
              !isAuthenticated ||
              addressLoading ||
              addresses.length === 0 ||
              addingAddress ||
              !selectedAddressId ||
              !selectedAddress?.phone ||
              placingOrder
            }
            onClick={() => void placeOrder()}
            className="w-full cursor-pointer bg-[#e85d4a] p-4 text-sm font-bold text-white transition hover:bg-[#193b36] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {placingOrder ? 'Placing order…' : 'Place order'}
          </button>
        </div>
      </aside>
    </div>
  )
}

export default CartDrawer
