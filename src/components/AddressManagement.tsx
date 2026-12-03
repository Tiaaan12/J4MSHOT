import { useEffect, useState, type FormEvent } from 'react'
import {
  addMyAddress,
  deleteMyAddress,
  getMyAddresses,
  setMyDefaultAddress,
  updateMyAddress,
} from '../lib/api'
import type { AddressInput, SavedAddress } from '../types/ecommerce'
import { emptyAddressForm, type AddressFormValue } from '../lib/addressForm'
import AddressFields from './AddressFields'
import Icon from './Icon'

type AddressManagementProps = {
  onClose: () => void
  profilePhone?: string
}

function addressInput(address: SavedAddress): AddressFormValue {
  return {
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? '',
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
  }
}

function AddressManagement({ onClose, profilePhone = '' }: AddressManagementProps) {
  const [addresses, setAddresses] = useState<SavedAddress[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<AddressFormValue>(() => emptyAddressForm(profilePhone))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const loadAddresses = async () => {
    setLoading(true)
    try {
      const result = await getMyAddresses()
      setAddresses(result.addresses)
      setMessage('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to load saved addresses.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    getMyAddresses()
      .then((result) => {
        if (!active) return
        setAddresses(result.addresses)
        setMessage('')
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : 'Unable to load saved addresses.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const startAdd = () => {
    setEditingId(null)
    setForm(emptyAddressForm(profilePhone))
    setFormOpen(true)
    setMessage('')
  }

  const startEdit = (address: SavedAddress) => {
    setEditingId(address.id)
    setForm(addressInput(address))
    setFormOpen(true)
    setMessage('')
  }

  const saveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const input: AddressInput = { ...form, line2: form.line2.trim() || undefined }
    try {
      if (editingId) await updateMyAddress(editingId, input)
      else await addMyAddress(input)
      setFormOpen(false)
      setEditingId(null)
      await loadAddresses()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save this address.')
    } finally {
      setBusy(false)
    }
  }

  const chooseDefault = async (id: string) => {
    setBusy(true)
    setMessage('')
    try {
      await setMyDefaultAddress(id)
      await loadAddresses()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to update the default address.')
    } finally {
      setBusy(false)
    }
  }

  const removeAddress = async (id: string) => {
    setBusy(true)
    setMessage('')
    try {
      await deleteMyAddress(id)
      await loadAddresses()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to delete this address.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#193b36]/60 p-3 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label="Manage saved addresses">
      <section className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] bg-[#fbfaf6] text-[#193b36] shadow-2xl">
        <div className="shrink-0 border-b border-[#e4ded2] px-5 py-5 md:px-8">
          <div className="flex items-start justify-between gap-4">
            <div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#e85d4a]">Member profile</p><h2 className="mt-2 font-serif text-3xl">Manage addresses</h2></div>
            <button type="button" onClick={onClose} className="cursor-pointer rounded-full p-2 text-[#64736c] transition hover:bg-[#eee9df]" aria-label="Close address management"><Icon name="close" className="size-5" /></button>
          </div>
          <p className="mt-2 text-sm text-[#64736c]">Save delivery addresses for a faster checkout.</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-8">
          {loading ? <p className="rounded-2xl bg-white p-5 text-sm">Loading your addresses...</p> : (
            <div className="space-y-3">
              {addresses.length === 0 && <p className="rounded-2xl border border-dashed border-[#d7d2c8] p-5 text-sm text-[#64736c]">You have no saved addresses yet.</p>}
              {addresses.map((address) => (
                <article key={address.id} className="rounded-2xl border border-[#e4ded2] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="text-sm leading-6">
                      <p className="font-bold">{address.line1}{address.line2 ? `, ${address.line2}` : ''}</p>
                      <p>{address.city}, {address.state} {address.postalCode}, {address.country}</p>
                      <p className="text-[#64736c]">{address.phone || 'Phone number needed'}</p>
                    </div>
                    {address.isDefault && <span className="rounded-full bg-[#eef5ec] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#2f6b55]">Default</span>}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!address.isDefault && <button type="button" disabled={busy} onClick={() => void chooseDefault(address.id)} className="cursor-pointer rounded-full border border-[#d7d2c8] px-4 py-2 text-xs font-bold disabled:opacity-50">Set as default</button>}
                    <button type="button" disabled={busy} onClick={() => startEdit(address)} className="cursor-pointer rounded-full border border-[#d7d2c8] px-4 py-2 text-xs font-bold disabled:opacity-50">Edit</button>
                    <button type="button" disabled={busy} onClick={() => void removeAddress(address.id)} className="cursor-pointer rounded-full border border-[#e4c4bf] px-4 py-2 text-xs font-bold text-[#a83f35] disabled:opacity-50">Delete</button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {formOpen ? (
            <form onSubmit={(event) => void saveAddress(event)} className="mt-5 rounded-2xl border border-[#e4ded2] bg-white p-4 md:p-5">
              <h3 className="mb-4 font-serif text-xl">{editingId ? 'Edit address' : 'Add an address'}</h3>
              <AddressFields value={form} onChange={setForm} disabled={busy} />
              <div className="mt-5 flex justify-end gap-3">
                <button type="button" disabled={busy} onClick={() => { setFormOpen(false); setMessage('') }} className="cursor-pointer rounded-full border border-[#d7d2c8] px-5 py-3 text-sm font-bold disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={busy} className="cursor-pointer rounded-full bg-[#193b36] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#2f6b55] disabled:opacity-50">{busy ? 'Saving…' : 'Save address'}</button>
              </div>
            </form>
          ) : (
            <button type="button" disabled={busy || loading} onClick={startAdd} className="mt-5 w-full cursor-pointer rounded-full bg-[#e85d4a] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#193b36] disabled:opacity-50">Add a new address</button>
          )}
          {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p>}
        </div>
        <div className="shrink-0 border-t border-[#e4ded2] bg-[#fbfaf6] px-5 py-4 md:px-8">
          <button type="button" onClick={onClose} className="w-full cursor-pointer rounded-full border border-[#d7d2c8] px-5 py-3 text-sm font-bold">Done</button>
        </div>
      </section>
    </div>
  )
}

export default AddressManagement
