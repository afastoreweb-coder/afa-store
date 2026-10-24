
export type CameraLayout = 'triple' | 'dual' | 'single' | 'bar'

export interface PhoneSpec {
  value: string
  label: string
}

export interface HeroPhone {
  id: string
  name: string
  headline: string
  description: string
  specs: PhoneSpec[]
  /** Filename of the phone render in the Supabase Storage bucket. */
  image?: string
  /** Colours for the CSS fallback render and ambient glow. */
  color: string
  glow: string
  camera: CameraLayout
  sourceUrl: string
}

const APPLE = 'https://www.apple.com/iphone/'

export const heroPhones: HeroPhone[] = [
  {
    id: 'iphone-18-pro-max',
    image: 'iphone-18-pro-max.png',
    name: 'iPhone 18 Pro Max',
    headline: 'The ultimate iPhone experience.',
    description:
      'A larger Pro display, advanced camera capabilities and exceptional battery life.',
    specs: [
      { value: '6.9-inch', label: 'Super Retina XDR OLED display' },
      { value: 'A20 Pro', label: 'chip' },
      { value: 'Up to 45 hrs', label: 'video playback (Apple rating)' },
    ],
    color: '#2c3342',
    glow: '#7FB2FF',
    camera: 'triple',
    sourceUrl: APPLE,
  },
  {
    id: 'iphone-18-pro',
    image: 'iphone-18-pro.png',
    name: 'iPhone 18 Pro',
    headline: 'Pro further.',
    description:
      'Advanced performance and creative control in a refined Pro design.',
    specs: [
      { value: '6.3-inch', label: 'Super Retina XDR OLED display' },
      { value: 'A20 Pro', label: 'chip' },
      { value: '48MP', label: 'Fusion main camera, variable aperture' },
    ],
    color: '#b8672f',
    glow: '#FFA25E',
    camera: 'triple',
    sourceUrl: APPLE,
  },
  {
    id: 'iphone-air',
    image: 'iphone-air.png',
    name: 'iPhone Air',
    headline: 'Thin. Light. Remarkable.',
    description:
      'A remarkably slim iPhone designed around an elegant, lightweight profile.',
    specs: [],
    color: '#c9ccd1',
    glow: '#C8D4E6',
    camera: 'bar',
    sourceUrl: APPLE,
  },
  {
    id: 'iphone-17',
    image: 'iphone-17.png',
    name: 'iPhone 17',
    headline: 'Everyday, elevated.',
    description:
      'A balanced iPhone experience for photography, entertainment and everyday tasks.',
    specs: [],
    color: '#8f88c4',
    glow: '#B7A8FF',
    camera: 'dual',
    sourceUrl: APPLE,
  },
  {
    id: 'iphone-17e',
    image: 'iphone-17e.png',
    name: 'iPhone 17e',
    headline: 'Essential iPhone. Exceptional value.',
    description:
      'An accessible way to enjoy the iPhone experience.',
    specs: [],
    color: '#1d1d20',
    glow: '#A6F0E8',
    camera: 'single',
    sourceUrl: APPLE,
  },
]
