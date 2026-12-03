import type { AddressFormValue } from '../lib/addressForm'

type AddressFieldsProps = {
  value: AddressFormValue
  onChange: (value: AddressFormValue) => void
  disabled?: boolean
}

function AddressFields({ value, onChange, disabled = false }: AddressFieldsProps) {
  const fieldClassName = 'w-full rounded-xl border border-[#d7d2c8] bg-white px-4 py-3 text-sm text-[#193b36] outline-none focus:border-[#2f6b55] disabled:opacity-60'
  const update = (field: keyof AddressFormValue, nextValue: string) => {
    onChange({ ...value, [field]: nextValue })
  }

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
      <fieldset disabled={disabled} className="contents">
        <label className="col-span-2 block text-xs font-bold uppercase tracking-wider text-[#64736c]">Phone number
          <input required type="tel" maxLength={30} autoComplete="tel" value={value.phone} onChange={(event) => update('phone', event.target.value)} className={`mt-1.5 ${fieldClassName}`} />
        </label>
        <label className="col-span-2 block text-xs font-bold uppercase tracking-wider text-[#64736c]">Street address
          <input required maxLength={200} autoComplete="street-address" value={value.line1} onChange={(event) => update('line1', event.target.value)} className={`mt-1.5 ${fieldClassName}`} />
        </label>
        <label className="col-span-2 block text-xs font-bold uppercase tracking-wider text-[#64736c]">Address line 2 (optional)
          <input maxLength={200} value={value.line2} onChange={(event) => update('line2', event.target.value)} className={`mt-1.5 ${fieldClassName}`} />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider text-[#64736c]">City
          <input required maxLength={100} autoComplete="address-level2" value={value.city} onChange={(event) => update('city', event.target.value)} className={`mt-1.5 ${fieldClassName}`} />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider text-[#64736c]">State
          <input required maxLength={100} autoComplete="address-level1" value={value.state} onChange={(event) => update('state', event.target.value)} className={`mt-1.5 ${fieldClassName}`} />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider text-[#64736c]">Postal code
          <input required maxLength={30} autoComplete="postal-code" value={value.postalCode} onChange={(event) => update('postalCode', event.target.value)} className={`mt-1.5 ${fieldClassName}`} />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider text-[#64736c]">Country
          <input required maxLength={100} autoComplete="country-name" value={value.country} onChange={(event) => update('country', event.target.value)} className={`mt-1.5 ${fieldClassName}`} />
        </label>
      </fieldset>
    </div>
  )
}

export default AddressFields
