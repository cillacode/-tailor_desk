import { Link, NavLink, Outlet } from 'react-router-dom'
import { HomeIcon, LogoutIcon, OrdersIcon, PlusIcon, SettingsIcon, UsersIcon, WalletIcon } from './Icons'
import { useAuth } from '../lib/auth'
import { initials } from '../lib/format'
import { cx } from './ui'
import { PlanBadge } from './Plan'

const links = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/clients', label: 'Clients', icon: UsersIcon },
  { to: '/orders', label: 'Orders', icon: OrdersIcon },
  { to: '/expenses', label: 'Expenses', icon: WalletIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function ShopBadge({ size = 36 }: { size?: number }) {
  const { shop } = useAuth()
  if (shop?.logo_url)
    return (
      <img src={shop.logo_url} alt="" className="rounded-[10px] object-cover" style={{ width: size, height: size }} />
    )
  return (
    <div
      className="flex items-center justify-center rounded-[10px] bg-accent font-display font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials(shop?.name ?? 'T')}
    </div>
  )
}

/** `bottomNav` false = full-screen pages (forms, invoice) that have their own bottom bar on phones. */
export default function Layout({ bottomNav = true }: { bottomNav?: boolean }) {
  const { shop, signOut } = useAuth()
  return (
    <div className="min-h-dvh md:flex">
      {/* Laptop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r border-line bg-white px-3.5 py-5 md:flex">
        <div className="flex items-center gap-2.5 px-2 pb-5">
          <ShopBadge />
          <span className="truncate font-bold">{shop?.name ?? 'Tailor Desk'}</span>
          <PlanBadge className="shrink-0" />
        </div>
        <Link
          to="/orders/new"
          className="mb-3 flex h-11 items-center justify-center gap-1.5 rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-strong"
        >
          <PlusIcon width={18} height={18} /> New order
        </Link>
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex h-11 items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium',
                isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-body hover:bg-canvas',
              )
            }
          >
            <Icon width={20} height={20} />
            {label}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={signOut}
          className="mt-auto flex h-11 items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium text-muted hover:bg-canvas"
        >
          <LogoutIcon width={20} height={20} /> Sign out
        </button>
      </aside>

      <main className={cx('min-w-0 flex-1', bottomNav ? 'pb-28 md:pb-10' : 'pb-6')}>
        <div className="mx-auto max-w-5xl px-5 py-5 md:px-8 md:py-8">
          <Outlet />
        </div>
      </main>

      {/* Phone bottom menu */}
      {bottomNav && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 flex items-start justify-around border-t border-line bg-white pt-1 md:hidden">
          {links.slice(0, 2).map((l) => (
            <BottomLink key={l.to} {...l} />
          ))}
          <Link
            to="/orders/new"
            aria-label="New order"
            className="-mt-4 flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-accent text-white shadow-[0_6px_16px_rgba(30,30,60,.18)]"
          >
            <PlusIcon width={26} height={26} />
          </Link>
          {links.slice(2, 4).map((l) => (
            <BottomLink key={l.to} {...l} />
          ))}
        </nav>
      )}
    </div>
  )
}

function BottomLink({ to, label, icon: Icon, end }: (typeof links)[number]) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cx(
          'flex min-w-14 flex-col items-center gap-1 pt-2 text-[11px] font-medium',
          isActive ? 'text-accent' : 'text-muted',
        )
      }
    >
      <Icon />
      {label}
    </NavLink>
  )
}

export { ShopBadge }
