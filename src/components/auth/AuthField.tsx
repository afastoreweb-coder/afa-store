import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff, Lock, type LucideIcon } from 'lucide-react'

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'onChange'> {
  /** Accessible name. Shown as the placeholder; screen readers get it as a real label. */
  label: string
  icon: LucideIcon
  value: string
  onChange: (value: string) => void
  error?: string
  /** Extra content inside the field on the right (used by the password toggle). */
  trailing?: ReactNode
  /** Extra content inside the field on the left, after the icon (used by the phone country picker). */
  leading?: ReactNode
  /** Extra ids (besides the error) that describe the input. */
  describedBy?: string
}

/** One dark input with an icon, a hidden-but-real label and an inline error message. */
export const AuthField = forwardRef<HTMLInputElement, FieldProps>(function AuthField(
  { label, icon: Icon, value, onChange, error, trailing, leading, describedBy, className, ...rest },
  ref,
) {
  const id = useId()
  const errId = `${id}-err`
  const described = [error ? errId : '', describedBy ?? ''].filter(Boolean).join(' ') || undefined
  return (
    <div className={`afa-field${error ? ' has-error' : ''}${className ? ` ${className}` : ''}`}>
      <label htmlFor={id} className="afa-sr">
        {label}
      </label>
      <div className="afa-input-wrap">
        <Icon size={18} strokeWidth={1.7} aria-hidden="true" className="afa-input-icon" />
        {leading}
        <input
          {...rest}
          ref={ref}
          id={id}
          className="afa-input"
          placeholder={rest.placeholder ?? label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
        />
        {trailing}
      </div>
      {error && (
        <p id={errId} className="afa-field-error">
          {error}
        </p>
      )}
    </div>
  )
})

/** Password input with a show/hide toggle. */
export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, 'icon' | 'type' | 'trailing'>>(function PasswordField(props, ref) {
  const [shown, setShown] = useState(false)
  return (
    <AuthField
      {...props}
      ref={ref}
      icon={Lock}
      type={shown ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          className="afa-eye"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
        >
          {shown ? <EyeOff size={18} strokeWidth={1.7} aria-hidden="true" /> : <Eye size={18} strokeWidth={1.7} aria-hidden="true" />}
        </button>
      }
    />
  )
})
