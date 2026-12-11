import type { ReactNode } from 'react'
import { useEffect } from 'react'

interface Props {
  title: string
  children: ReactNode
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Small modal shell used for confirmations and short forms. */
export function Dialog({ title, children, onClose, footer, wide }: { title: string; children: ReactNode; onClose: () => void; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])
  return (
    <div className="adm-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section className={`adm-dialog${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="adm-modal-head"><h2>{title}</h2></div>
        <div className="adm-dialog-body">{children}</div>
        {footer && <div className="adm-modal-actions">{footer}</div>}
      </section>
    </div>
  )
}

export default function ConfirmDialog({ title, children, confirmLabel, danger, busy, onConfirm, onCancel }: Props) {
  return (
    <Dialog title={title} onClose={busy ? () => undefined : onCancel} footer={
      <>
        <button type="button" className="adm-modal-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className={`adm-add-product${danger ? ' danger' : ''}`} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
      </>
    }>
      {children}
    </Dialog>
  )
}
