import { Smartphone } from 'lucide-react'
import { CATEGORY_ICON } from '../products/categoryMeta'
import SafeImage from '../SafeImage'
import type { ProductCategory } from '../../types/products'
import { STATUS_LABEL, TYPE_LABEL } from '../../types/stock'
import type { StockItemType, StockStatus } from '../../types/stock'

export const TypePill = ({ type }: { type: StockItemType }) => <span className={`adm-st-type ${type === 'new' ? 'new' : 'pre'}`}>{TYPE_LABEL[type]}</span>

export const StatusPill = ({ status }: { status: StockStatus }) => <span className={`adm-stock-pill ${status}`}>{STATUS_LABEL[status]}</span>

/** Real product photo, or a neutral icon when the database has none. */
export function Thumb({ src, category, size = 'md' }: { src: string | null; category?: ProductCategory; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = category ? CATEGORY_ICON[category] : Smartphone
  return (
    <span className={`adm-st-thumb ${size}`}>
      <SafeImage src={src} fallback={<Icon size={size === 'lg' ? 30 : 22} aria-hidden="true" />} />
    </span>
  )
}

const dateTime = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export const formatDateTime = (iso: string) => (iso ? dateTime.format(new Date(iso)) : '—')

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
/** "2 hours ago", "yesterday" */
export function timeAgo(iso: string): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86400], ['hour', 3600], ['minute', 60]]
  for (const [unit, secs] of steps) if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit)
  return 'just now'
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')
