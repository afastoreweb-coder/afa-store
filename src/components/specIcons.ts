import {
  Smartphone, Camera, Cpu, BatteryCharging, Database, Layers, Wifi, Settings, ShieldCheck, Package,
  type LucideIcon,
} from 'lucide-react'
import type { SpecIcon } from '../data/iphoneSpecs'

/** One icon per category: used by the grid cards and by the detail panel. */
export const SPEC_ICONS: Record<SpecIcon, LucideIcon> = {
  smartphone: Smartphone, camera: Camera, cpu: Cpu, battery: BatteryCharging, storage: Database,
  design: Layers, connectivity: Wifi, software: Settings, durability: ShieldCheck, box: Package,
}
