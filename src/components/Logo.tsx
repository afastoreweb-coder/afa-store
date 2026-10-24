import { Link } from 'react-router-dom'

/** Brand files live in /public/brand. The emblem is a transparent PNG; never stretch it (width/height keep its ratio). */
export const BRAND_NAME = 'AFA iPhone Store'
export const LOGO_FULL = '/brand/afa-logo.png' // complete logo, 1063 x 994
export const EMBLEM_96 = '/brand/afa-emblem-96.png'
export const EMBLEM_192 = '/brand/afa-emblem-192.png'
export const EMBLEM_512 = '/brand/afa-emblem-512.png'

/** AFA emblem + brand name. */
export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label={`${BRAND_NAME} home`}>
      <img
        className="brand-logo"
        src={EMBLEM_96}
        srcSet={`${EMBLEM_96} 1x, ${EMBLEM_192} 2x`}
        width={96}
        height={90}
        alt=""
        decoding="async"
        draggable={false}
      />
      <span className="brand-name">
        <span className="brand-name-main">AFA</span>
        <span className="brand-name-sub">iPhone Store</span>
      </span>
    </Link>
  )
}
