import { useId } from 'react'
import { ChevronDown, Phone } from 'lucide-react'
import { AuthField } from './AuthField'
import { COUNTRIES, findCountry } from '../../lib/authValidation'

interface Props {
  countryIso: string
  onCountryChange: (iso: string) => void
  value: string
  onChange: (v: string) => void
  error?: string
  onBlur?: () => void
}

/**
 * Phone input with a country-code picker (Sri Lanka +94 by default).
 * The picker is a real <select> laid invisibly over a flag + chevron, so keyboards, screen readers and
 * phones' native pickers all work.
 */
export default function PhoneField({ countryIso, onCountryChange, value, onChange, error, onBlur }: Props) {
  const selId = useId()
  const country = findCountry(countryIso)
  return (
    <AuthField
      label="Phone number"
      icon={Phone}
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
      leading={
        <span className="afa-country">
          <label htmlFor={selId} className="afa-sr">
            Country code
          </label>
          <select id={selId} value={countryIso} onChange={(e) => onCountryChange(e.target.value)}>
            {COUNTRIES.map((c) => (
              <option key={c.iso} value={c.iso}>
                {c.flag} {c.name} (+{c.dial})
              </option>
            ))}
          </select>
          <span className="afa-country-face" aria-hidden="true">
            <span className="afa-flag">{country.flag}</span>
            <ChevronDown size={14} />
          </span>
          <span className="afa-dial" aria-hidden="true">
            +{country.dial}
          </span>
        </span>
      }
    />
  )
}
