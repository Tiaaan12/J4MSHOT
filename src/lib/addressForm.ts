import type { AddressInput } from '../types/ecommerce'

export type AddressFormValue = AddressInput & { line2: string }

export function emptyAddressForm(phone = ''): AddressFormValue {
  return { phone, line1: '', line2: '', city: '', state: '', postalCode: '', country: '' }
}
