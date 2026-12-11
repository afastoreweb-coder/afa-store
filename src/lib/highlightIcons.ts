import {
  Award, BatteryFull, Camera, Cpu, Droplets, Gem, Headphones, Layers, MemoryStick, Monitor, Plug, ShieldCheck,
  Smartphone, Sparkles, Star, Volume2, Watch, Wifi, Zap, type LucideIcon,
} from 'lucide-react'

/**
 * The icon library available for product highlights. The admin stores the icon's `name`; the storefront and the admin
 * preview turn it back into the component with `highlightIcon`. Unknown or missing names return undefined, so the
 * storefront falls back to its automatic icon.
 */
export interface HighlightIconOption { name: string; label: string; icon: LucideIcon }

export const HIGHLIGHT_ICONS: HighlightIconOption[] = [
  { name: 'cpu', label: 'Chip', icon: Cpu },
  { name: 'camera', label: 'Camera', icon: Camera },
  { name: 'battery', label: 'Battery', icon: BatteryFull },
  { name: 'display', label: 'Display', icon: Monitor },
  { name: 'phone', label: 'Phone', icon: Smartphone },
  { name: 'watch', label: 'Watch', icon: Watch },
  { name: 'headphones', label: 'Headphones', icon: Headphones },
  { name: 'audio', label: 'Audio', icon: Volume2 },
  { name: 'memory', label: 'Memory', icon: MemoryStick },
  { name: 'design', label: 'Design', icon: Layers },
  { name: 'water', label: 'Water resistance', icon: Droplets },
  { name: 'connectivity', label: 'Connectivity', icon: Wifi },
  { name: 'charging', label: 'Charging', icon: Plug },
  { name: 'performance', label: 'Performance', icon: Zap },
  { name: 'premium', label: 'Premium', icon: Gem },
  { name: 'warranty', label: 'Warranty', icon: ShieldCheck },
  { name: 'award', label: 'Award', icon: Award },
  { name: 'star', label: 'Star', icon: Star },
  { name: 'sparkle', label: 'Sparkle', icon: Sparkles },
]

const BY_NAME = new Map(HIGHLIGHT_ICONS.map((o) => [o.name, o.icon]))

export const highlightIcon = (name: string | undefined | null): LucideIcon | undefined => (name ? BY_NAME.get(name) : undefined)
