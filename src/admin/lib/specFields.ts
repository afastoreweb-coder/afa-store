import type { ProductCategory } from '../types/products'

/**
 * Form-field definitions for category-specific technical specifications (labels only, no product data).
 * Values are saved in the existing `product_specs` table: `display`, `camera` and `performance` JSON columns,
 * which is where the storefront already reads `size_inches`, `summary` and `chip` from.
 */
export type SpecGroup = 'display' | 'camera' | 'performance'
export interface SpecField { key: string; label: string; group: SpecGroup; placeholder?: string; numeric?: boolean }

const f = (group: SpecGroup, key: string, label: string, placeholder?: string, numeric?: boolean): SpecField =>
  ({ group, key, label, placeholder, numeric })

export const SPEC_FIELDS: Record<ProductCategory, SpecField[]> = {
  iPhone: [
    f('display', 'size_inches', 'Display size (inches)', 'e.g. 6.9', true),
    f('display', 'summary', 'Display type'),
    f('camera', 'main', 'Rear camera'),
    f('camera', 'front', 'Front camera'),
    f('performance', 'chip', 'Chip'),
    f('performance', 'ram', 'Memory (RAM)'),
    f('performance', 'battery', 'Battery'),
  ],
  Mac: [
    f('display', 'size_inches', 'Display size (inches)', 'e.g. 13.6', true),
    f('display', 'summary', 'Display type'),
    f('performance', 'chip', 'Chip'),
    f('performance', 'memory', 'Unified memory'),
    f('performance', 'storage', 'Storage'),
    f('performance', 'graphics', 'Graphics'),
    f('performance', 'battery', 'Battery life'),
    f('performance', 'ports', 'Ports'),
  ],
  iPad: [
    f('display', 'size_inches', 'Display size (inches)', 'e.g. 11', true),
    f('display', 'summary', 'Display type'),
    f('camera', 'main', 'Rear camera'),
    f('camera', 'front', 'Front camera'),
    f('performance', 'chip', 'Chip'),
    f('performance', 'connectivity', 'Connectivity', 'Wi-Fi / Wi-Fi + Cellular'),
    f('performance', 'pencil_support', 'Apple Pencil support'),
  ],
  'Apple Watch': [
    f('display', 'case_size_mm', 'Case size (mm)', 'e.g. 46', true),
    f('display', 'summary', 'Display type'),
    f('performance', 'case_material', 'Case material'),
    f('performance', 'chip', 'Chip'),
    f('performance', 'connectivity', 'Connectivity', 'GPS / GPS + Cellular'),
    f('performance', 'battery', 'Battery life'),
    f('performance', 'water_resistance', 'Water resistance'),
  ],
  AirPods: [
    f('performance', 'noise_control', 'Noise control'),
    f('performance', 'chip', 'Chip'),
    f('performance', 'battery', 'Battery life'),
    f('performance', 'charging_case', 'Charging case'),
    f('performance', 'connectivity', 'Connectivity'),
  ],
  Accessories: [
    f('performance', 'accessory_type', 'Accessory type', 'e.g. Charger, Case, Cable'),
    f('performance', 'compatibility', 'Compatibility'),
    f('performance', 'material', 'Material'),
    f('performance', 'connector', 'Connector'),
    f('performance', 'power_output', 'Power output'),
    f('performance', 'length', 'Length'),
  ],
}
