/** Countries a shop can pick. Drives the money format and WhatsApp phone numbers. */
export interface Country {
  code: string
  name: string
  dial: string
  currency: string
  locale: string
}

export const COUNTRIES: Country[] = [
  { code: 'NG', name: 'Nigeria', dial: '234', currency: 'NGN', locale: 'en-NG' },
  { code: 'GH', name: 'Ghana', dial: '233', currency: 'GHS', locale: 'en-GH' },
  { code: 'KE', name: 'Kenya', dial: '254', currency: 'KES', locale: 'en-KE' },
  { code: 'ZA', name: 'South Africa', dial: '27', currency: 'ZAR', locale: 'en-ZA' },
  { code: 'UG', name: 'Uganda', dial: '256', currency: 'UGX', locale: 'en-UG' },
  { code: 'TZ', name: 'Tanzania', dial: '255', currency: 'TZS', locale: 'en-TZ' },
  { code: 'RW', name: 'Rwanda', dial: '250', currency: 'RWF', locale: 'en-RW' },
  { code: 'CM', name: 'Cameroon', dial: '237', currency: 'XAF', locale: 'fr-CM' },
  { code: 'SN', name: 'Senegal', dial: '221', currency: 'XOF', locale: 'fr-SN' },
  { code: 'CI', name: 'Côte d’Ivoire', dial: '225', currency: 'XOF', locale: 'fr-CI' },
  { code: 'BJ', name: 'Benin', dial: '229', currency: 'XOF', locale: 'fr-BJ' },
  { code: 'TG', name: 'Togo', dial: '228', currency: 'XOF', locale: 'fr-TG' },
  { code: 'GB', name: 'United Kingdom', dial: '44', currency: 'GBP', locale: 'en-GB' },
  { code: 'IE', name: 'Ireland', dial: '353', currency: 'EUR', locale: 'en-IE' },
  { code: 'US', name: 'United States', dial: '1', currency: 'USD', locale: 'en-US' },
  { code: 'CA', name: 'Canada', dial: '1', currency: 'CAD', locale: 'en-CA' },
  { code: 'AE', name: 'United Arab Emirates', dial: '971', currency: 'AED', locale: 'en-AE' },
]

export const CURRENCIES = [...new Set(COUNTRIES.map((c) => c.currency))]

export const countryOf = (code: string | null | undefined) =>
  COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0]!

/** Current shop's money settings. Set by AuthProvider whenever the shop loads or changes. */
let current = { locale: 'en-NG', currency: 'NGN', dial: '234' }
let formatter = makeFormatter(current.locale, current.currency)

function makeFormatter(locale: string, currency: string) {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0, minimumFractionDigits: 0 })
  } catch {
    return new Intl.NumberFormat('en', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })
  }
}

export function setShopRegion(country: string | null | undefined, currency: string | null | undefined) {
  const c = countryOf(country)
  current = { locale: c.locale, currency: currency || c.currency, dial: c.dial }
  formatter = makeFormatter(current.locale, current.currency)
}

export const formatMoney = (n: number) => formatter.format(Math.round(Number(n) || 0))

/** Just the symbol, e.g. "₦", "GH₵", "£". */
export const currencySymbol = () =>
  formatter.formatToParts(0).find((p) => p.type === 'currency')?.value ?? current.currency

/** Number with thousands separators, no symbol. */
export const formatNumber = (n: number) => Math.round(Number(n) || 0).toLocaleString(current.locale)

export const shopDialCode = () => current.dial
