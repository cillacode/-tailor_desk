import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

function Base({ children, ...p }: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width={22}
      height={22}
      {...p}
    >
      {children}
    </svg>
  )
}

export const HomeIcon = (p: P) => (
  <Base {...p}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Base>
)
export const UsersIcon = (p: P) => (
  <Base {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.2.6 3.5 2.6 3.5 6" />
  </Base>
)
export const PlusIcon = (p: P) => (
  <Base strokeWidth={2.2} {...p}><path d="M12 5v14M5 12h14" /></Base>
)
export const OrdersIcon = (p: P) => (
  <Base {...p}>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 3h6v2H9zM9 10h6M9 14h6M9 18h3" />
  </Base>
)
export const SettingsIcon = (p: P) => (
  <Base {...p}>
    <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
    <circle cx="16" cy="6" r="2" />
    <circle cx="10" cy="12" r="2" />
    <circle cx="18" cy="18" r="2" />
  </Base>
)
export const BackIcon = (p: P) => (
  <Base strokeWidth={2} {...p}><path d="M15 5l-7 7 7 7" /></Base>
)
export const CloseIcon = (p: P) => (
  <Base strokeWidth={2} {...p}><path d="M6 6l12 12M18 6L6 18" /></Base>
)
export const SearchIcon = (p: P) => (
  <Base {...p}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></Base>
)
export const PhoneIcon = (p: P) => (
  <Base {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" /></Base>
)
export const ChatIcon = (p: P) => (
  <Base strokeWidth={2} {...p}>
    <path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" />
    <path d="M9 9.5c.3 2 2.2 4.2 5 5l1-1.3" />
  </Base>
)
export const DocIcon = (p: P) => (
  <Base {...p}><path d="M6 3h9l4 4v14H6z" /><path d="M9 12h7M9 16h5" /></Base>
)
export const DownloadIcon = (p: P) => (
  <Base strokeWidth={2} {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></Base>
)
export const CameraIcon = (p: P) => (
  <Base {...p}>
    <rect x="3" y="6" width="18" height="14" rx="2" />
    <circle cx="12" cy="13" r="3.5" />
    <path d="M8 6l1.5-2h5L16 6" />
  </Base>
)
export const TrashIcon = (p: P) => (
  <Base {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Base>
)
export const LogoutIcon = (p: P) => (
  <Base {...p}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></Base>
)
export const WalletIcon = (p: P) => (
  <Base {...p}>
    <path d="M4 7a2 2 0 0 1 2-2h11v4" />
    <path d="M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2z" />
    <circle cx="16" cy="14.5" r="1.2" />
  </Base>
)
export const SplitIcon = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5V12l6 6" />
  </Base>
)
