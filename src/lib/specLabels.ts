/**
 * Human labels for the keys the admin has always written into `product_specs.display / camera / performance`.
 * Shared by the storefront (data/repository.ts) and the admin specifications editor so both name a spec the same way.
 */
const LABELS: Record<string, string> = {
  size_inches: 'Display size', summary: 'Display type', main: 'Rear camera', front: 'Front camera',
  chip: 'Chip', ram: 'Memory', battery: 'Battery life', memory: 'Memory', storage: 'Storage',
  graphics: 'Graphics', ports: 'Ports', case_size_mm: 'Case size', case_material: 'Case material',
  connectivity: 'Connectivity', water_resistance: 'Water resistance', noise_control: 'Noise control',
  charging_case: 'Charging case', accessory_type: 'Accessory type', compatibility: 'Compatibility',
  material: 'Material', connector: 'Connector', power_output: 'Power output', length: 'Length',
  pencil_support: 'Apple Pencil support',
}

export function specificationLabel(key: string): string {
  return LABELS[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}
