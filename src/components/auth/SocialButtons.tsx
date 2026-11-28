
import { GoogleMark } from './AuthIcons'
import type { SocialProvider } from '../../lib/authService'

interface Props {
  onProvider: (p: SocialProvider) => void
  disabled?: boolean
  busy?: SocialProvider | null
  showApple?: boolean
}

export default function SocialButtons({ onProvider, disabled, busy }: Props) {
  return (
    <>
      <div className="afa-divider" role="separator">
        <span>or continue with</span>
      </div>

      <div className="afa-social">
        <button
          type="button"
          className="afa-social-btn"
          onClick={() => onProvider('google')}
          disabled={disabled}
          aria-busy={busy === 'google' || undefined}
        >
          <GoogleMark />
          {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
        </button>
      </div>
    </>
  )
}
