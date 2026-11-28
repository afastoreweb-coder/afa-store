import { Check, Circle } from 'lucide-react'
import { PASSWORD_RULES } from '../../lib/authValidation'

/** Live checklist. Each row says "met" / "not met" to screen readers, not just by colour. */
export default function PasswordRequirements({ password, id }: { password: string; id?: string }) {
  return (
    <div className="afa-reqs" id={id}>
      <p className="afa-reqs-title">Your password must include:</p>
      <ul>
        {PASSWORD_RULES.map((r) => {
          const ok = r.test(password)
          return (
            <li key={r.id} className={ok ? 'is-met' : undefined}>
              {ok ? <Check size={14} strokeWidth={2.4} aria-hidden="true" /> : <Circle size={14} strokeWidth={1.6} aria-hidden="true" />}
              <span>{r.label}</span>
              <span className="afa-sr">{ok ? ' (met)' : ' (not met)'}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
