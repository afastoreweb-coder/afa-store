import type { ProductThumbKind } from '../types/dashboard'

/** Simple device illustrations (inline SVG) used until real product photos are connected. */
export default function ProductThumb({ kind, size = 48 }: { kind: ProductThumbKind; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 48 48', 'aria-hidden': true as const, focusable: false as const }
  switch (kind) {
    case 'phone':
      return (
        <svg {...common}>
          <rect x="14" y="3" width="20" height="42" rx="5" fill="#3a3d42" stroke="#8b8f96" strokeWidth="1.2" />
          <rect x="17" y="6" width="14" height="14" rx="3.5" fill="#1b1d20" stroke="#6b6f76" />
          <circle cx="21" cy="10" r="2" fill="#555" /><circle cx="27" cy="10" r="2" fill="#555" /><circle cx="24" cy="16" r="2" fill="#555" />
        </svg>
      )
    case 'tablet':
      return (
        <svg {...common}>
          <rect x="9" y="3" width="30" height="42" rx="4" fill="#1f2a6b" stroke="#8b8f96" strokeWidth="1.2" />
          <path d="M11 30c8-14 16-4 26-16v26c-9 4-18 0-26 0z" fill="#3d7bff" opacity=".75" />
          <path d="M11 20c6 4 12 2 26 10v10H11z" fill="#7a4dff" opacity=".6" />
        </svg>
      )
    case 'laptop':
      return (
        <svg {...common}>
          <rect x="9" y="10" width="30" height="21" rx="2" fill="#2b2d31" stroke="#8b8f96" strokeWidth="1.2" />
          <rect x="11" y="12" width="26" height="17" rx="1" fill="#14161a" />
          <path d="M4 34h40l-3 5H7z" fill="#b8bbc1" />
        </svg>
      )
    case 'earbuds':
      return (
        <svg {...common}>
          <rect x="9" y="14" width="30" height="24" rx="9" fill="#f2f2f2" />
          <path d="M9 24h30" stroke="#cfcfcf" strokeWidth="1.2" />
          <ellipse cx="18" cy="12" rx="4" ry="5" fill="#fff" stroke="#cfcfcf" />
          <ellipse cx="30" cy="12" rx="4" ry="5" fill="#fff" stroke="#cfcfcf" />
        </svg>
      )
    case 'charger':
      return (
        <svg {...common}>
          <ellipse cx="24" cy="18" rx="12" ry="14" fill="#f4f4f4" stroke="#cfcfcf" />
          <path d="M24 32c0 6-1 8-1 12" stroke="#f4f4f4" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      )
  }
}
