import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import { useAuth } from './lib/auth'
import { isConfigured } from './lib/supabase'
import Login from './pages/Login'
import Setup from './pages/Setup'
import Welcome, { needsWelcome } from './pages/Welcome'
import Dashboard from './pages/Dashboard'
import Clients from './pages/Clients'
import ClientForm from './pages/ClientForm'
import ClientProfile from './pages/ClientProfile'
import MeasurementForm from './pages/MeasurementForm'
import OrderForm from './pages/OrderForm'
import Orders from './pages/Orders'
import OrderDetail from './pages/OrderDetail'
import SendInvoice from './pages/SendInvoice'
import Settings from './pages/Settings'
import Expenses from './pages/Expenses'
import ExpenseCategories from './pages/ExpenseCategories'
import OrderSplit from './pages/OrderSplit'
import Admin from './pages/Admin'
import { ProGate } from './components/Plan'

export default function App() {
  const { session, loading, shop } = useAuth()

  if (!isConfigured) return <Setup />
  if (loading) return <Loading />
  if (!session) return <Login />
  if (!shop) return <Loading />
  if (needsWelcome(shop)) return <Welcome />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="clients" element={<Clients />} />
        <Route path="orders" element={<Orders />} />
        <Route path="expenses" element={<ProGate page="Expenses"><Expenses /></ProGate>} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route element={<Layout bottomNav={false} />}>
        <Route path="clients/new" element={<ClientForm />} />
        <Route path="clients/:id" element={<ClientProfile />} />
        <Route path="clients/:id/edit" element={<ClientForm />} />
        <Route path="clients/:id/measurements" element={<MeasurementForm />} />
        <Route path="orders/new" element={<OrderForm />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="orders/:id/edit" element={<OrderForm />} />
        <Route path="orders/:id/send" element={<SendInvoice />} />
        <Route path="orders/:id/split" element={<ProGate page="Expense split"><OrderSplit /></ProGate>} />
        <Route path="expenses/categories" element={<ProGate page="Your expense split"><ExpenseCategories /></ProGate>} />
        <Route path="admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
