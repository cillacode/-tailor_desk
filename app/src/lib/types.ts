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
