export type Stage = 'measured' | 'cutting' | 'sewing' | 'fitting' | 'ready' | 'collected'

export const STAGES: { id: Stage; label: string }[] = [
  { id: 'measured', label: 'Measured' },
  { id: 'cutting', label: 'Cutting' },
  { id: 'sewing', label: 'Sewing' },
  { id: 'fitting', label: 'Fitting' },
  { id: 'ready', label: 'Ready' },
  { id: 'collected', label: 'Collected' },
]

export interface Shop {
  owner_id: string
  name: string
  phone: string
  address: string
  logo_url: string
  bank_name: string
  account_number: string
  account_name: string
  invoice_prefix: string
  footer_note: string
  unit: 'in' | 'cm'
  send_as: 'pdf' | 'image'
  wa_template: string
  ready_template: string
  /** Missing when the database hasn't been upgraded yet (see supabase/migrations). */
  onboarded_at?: string | null
  /** ISO country code, e.g. NG. Missing until migration 004 is run. */
  country?: string
  /** ISO currency code, e.g. NGN. */
  currency?: string
  /** Pro until this date (trial or paid). Missing until migration 005 is run. */
  pro_until?: string | null
  /** Show each cost line on invoices. Missing until migration 006 is run (treated as off). */
  invoice_show_items?: boolean
}

export interface Client {
  id: string
  name: string
  phone: string
  email: string
  address: string
  gender: 'female' | 'male'
  notes: string
  created_at: string
}

export interface Measurement {
  id: string
  client_id: string
  values: Record<string, string>
  unit: 'in' | 'cm'
  notes: string
  taken_at: string
}

export interface OrderItem {
  id?: string
  label: string
  amount: number
  position: number
}

export interface Payment {
  id: string
  order_id: string
  amount: number
  method: 'transfer' | 'cash' | 'pos'
  paid_at: string
}

export interface Order {
  id: string
  client_id: string
  invoice_no: number
  style: string
  fabric: string
  quantity: number
  status: Stage
  fitting_date: string | null
  due_date: string | null
  discount: number
  notes: string
  photo_url: string
  invoice_sent_at: string | null
  created_at: string
  client?: Client
  order_items?: OrderItem[]
  payments?: Payment[]
}

export interface PricePreset {
  id: string
  style: string
  label: string
  amount: number
}

export const MEASUREMENT_FIELDS: Record<'female' | 'male', string[]> = {
  female: [
    'Bust', 'Under bust', 'Waist', 'Hips', 'Shoulder', 'Sleeve',
    'Round arm', 'Neck', 'Blouse length', 'Dress length', 'Skirt length', 'Thigh',
  ],
  male: [
    'Chest', 'Waist', 'Hips', 'Shoulder', 'Sleeve', 'Round arm',
    'Neck', 'Top length', 'Trouser length', 'Thigh', 'Knee', 'Ankle',
  ],
}

export const DEFAULT_COST_LINES = ['Sewing', 'Fabric', 'Lining', 'Accessories']

export interface ExpenseCategory {
  id: string
  name: string
  default_percent: number
  position: number
}

export interface OrderAllocation {
  id?: string
  order_id: string
  category_id: string | null
  name: string
  percent: number
  position: number
}

/** Starting split offered to new shops (they can change it). */
export const SUGGESTED_CATEGORIES: { name: string; default_percent: number }[] = [
  { name: 'Electricity', default_percent: 5 },
  { name: 'Personal savings', default_percent: 10 },
  { name: 'Weaving', default_percent: 5 },
  { name: 'Fabric & sourcing', default_percent: 20 },
  { name: 'Rent & bills', default_percent: 50 },
]
