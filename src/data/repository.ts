
import { DATA_MODE, type DataMode } from '../config/dataMode'
import { requireSupabase } from '../lib/supabase'
import { productGallery, resolveImageUrl } from '../lib/productImages'
import type { Banner } from '../types/catalogue'
import type { HeroPhone } from './heroPhones'
import type { IPhoneModel, IPhoneColour, ModelType } from './iphones'
import { localCatalogue } from './local/localCatalogue'
import type { MacColour, MacFamily, MacModel } from './macs'
import type { Product } from './products'
import { specificationLabel } from '../lib/specLabels'

export interface CatalogueData {
  iphones: IPhoneModel[]
  macs: MacModel[]
  ipads: Product[]
  watches: Product[]
  airpods: Product[]
  accessories: Product[]
  heroPhones: HeroPhone[]
}

export const EMPTY_CATALOGUE: CatalogueData = {
  iphones: [],
  macs: [],
  ipads: [],
  watches: [],
  airpods: [],
  accessories: [],
  heroPhones: [],
}

export interface CatalogueRepository {
  readonly source: DataMode
  readonly initialData?: CatalogueData
  loadCatalogue(): Promise<CatalogueData>
  listBanners(): Promise<Banner[]>
}

export const localRepository: CatalogueRepository = {
  source: 'local',
  initialData: localCatalogue,
  loadCatalogue: async () => localCatalogue,
  listBanners: async () => [],
}

type DbProduct = {
  id: string
  name: string
  slug: string
  model_number?: string | null
  short_description?: string | null
  category: string
  listing_type: string
  model_type: string | null
  description: string | null
  release_year: number | null
  starting_price_lkr: number | null
  main_image_url: string | null
  /** gallery written by the admin Products page (list of image URLs) */
  images?: unknown
  /** optional admin-configured highlights (JSON list); only read when the column exists */
  highlights?: unknown
  is_published: boolean
}

type DbColour = {
  id: string
  product_id: string
  color_name: string
  color_hex: string | null
  colour_family: IPhoneColour['family']
  front_image_url: string | null
  back_image_url: string | null
  gallery_urls: unknown
  is_available: boolean
  sort_order: number
}

type DbVariant = {
  product_id: string
  color_id: string | null
  storage_gb: number
  price_lkr: number
  is_available: boolean
  /** columns added by the admin Products migration */
  variant_label?: string | null
  colour_name?: string | null
}

type DbSpecs = {
  product_id: string
  display: unknown
  camera: unknown
  performance: unknown
  /** optional admin-configured highlights (JSON list); only read when the column exists */
  highlights?: unknown
  /** admin-managed specification list [{ label, value, visible }] in display order; only read when the column exists */
  spec_items?: unknown
}
type DbHeroSlot = {
  id: string
  product_id: string
  color_id: string | null
  image_url: string | null
  position: number
  is_active: boolean
}

const BUCKET = import.meta.env.VITE_SUPABASE_RENDER_BUCKET || 'product-images'

/** Product images (products.main_image_url / images, product_colors images): one shared resolver, '' when there is no usable image. */
const productImage = (value: unknown): string => resolveImageUrl(value) ?? ''

/**
 * Image for one colour of a product. With several colours, the colour's own image comes first. A product with a single
 * (or no) colour row shows the product's main image first, so a main image changed in the admin is what customers see.
 * `fallback` is what to use when neither exists (gallery[index] or the main image, depending on the category).
 */
function colourPicture(c: DbColour | undefined, colourCount: number, main: string, fallback: string): string {
  const own = c ? productImage(c.front_image_url) || productImage(c.back_image_url) : ''
  return colourCount <= 1 ? main || own || fallback : own || fallback
}

/** Used for banners and hero slots, which keep their original behaviour. */
function imageUrl(value: string | null | undefined): string {
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  const path = value.replace(/^\/+/, '').replace(/^product-images\//, '')
  return requireSupabase().storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}


function colourFamily(name: string): IPhoneColour['family'] {
  const n = name.toLowerCase()
  if (n.includes('blue')) return 'Blue'
  if (n.includes('green')) return 'Green'
  if (n.includes('pink')) return 'Pink'
  if (n.includes('purple')) return 'Purple'
  if (n.includes('red')) return 'Red'
  if (n.includes('gold')) return 'Gold'
  if (n.includes('yellow')) return 'Yellow'
  if (n.includes('orange')) return 'Orange'
  if (n.includes('teal')) return 'Teal'
  if (n.includes('white') || n.includes('starlight')) return 'White'
  if (n.includes('silver') || n.includes('natural')) return 'Silver'
  return 'Black'
}

function colourHex(name: string, fallback: string | null): string {
  if (fallback) return fallback
  const family = colourFamily(name)
  const values: Record<string, string> = {
    Black: '#242424', White: '#f2f2ed', Silver: '#c8c8c8',
    Blue: '#477cae', Green: '#66856d', Pink: '#e8a8b8',
    Purple: '#9b83bd', Red: '#c83b42', Gold: '#c5a36a',
    Yellow: '#e4c94d', Orange: '#d77b35', Teal: '#438e8b',
  }
  return values[family] || '#777777'
}



function getDisplayHighlight(value: unknown): string {
  if (!value || typeof value !== 'object') return 'Display details soon'

  const specs = value as Record<string, unknown>

  if (typeof specs.summary === 'string') return specs.summary

  const size = Number(specs.size_inches)

  return size ? `${size}" Display` : 'Display details soon'
}

function getChipHighlight(value: unknown): string {
  if (!value || typeof value !== 'object') return 'Chip details soon'

  const specs = value as Record<string, unknown>

  return typeof specs.chip === 'string'
    ? specs.chip
    : 'Chip details soon'
}



function getCameraHighlight(value: unknown): string {
  if (!value || typeof value !== 'object') {
    return 'Camera details soon'
  }

  const specs = value as Record<string, unknown>

  // New format: iPhone Duo
  if (typeof specs.summary === 'string') {
    return specs.summary
  }

  // Existing format: other iPhone models
  const cameras = specs.rear_cameras

  if (Array.isArray(cameras)) {
    const telephoto = cameras.find((camera) =>
      camera &&
      typeof camera === 'object' &&
      'optical_zoom' in camera
    ) as Record<string, unknown> | undefined

    if (telephoto && typeof telephoto.optical_zoom === 'string') {
      return `${telephoto.optical_zoom} Optical Zoom`
    }

    const main = cameras.find((camera) =>
      camera &&
      typeof camera === 'object' &&
      camera.name === 'Fusion Main'
    ) as Record<string, unknown> | undefined

    if (main && typeof main.resolution_mp === 'number') {
      return `${main.resolution_mp}MP Main Camera`
    }
  }

  return 'Camera details soon'
}


function mapIPhone(
  row: DbProduct,
  colours: DbColour[],
  variants: DbVariant[],
  specs?: DbSpecs,
): IPhoneModel {
 const gallery = productGallery(row)
 const modelColours: IPhoneColour[] = [...colours]
  .sort((a, b) => a.sort_order - b.sort_order)
  .map((c) => ({
    name: c.color_name,
    family: c.colour_family,
    swatch: colourHex(c.color_name, c.color_hex),
    file: colourPicture(c, colours.length, gallery[0] ?? '', gallery[0] ?? ''),
  }))

  const mainImage = gallery[0] ?? ''
  if (modelColours.length === 0 && mainImage) {
    modelColours.push({
      name: 'Default',
      family: 'Black',
      swatch: '#555555',
      file: mainImage,
    })
  }

  const modelVariants = variants.filter((v) => v.is_available)
  const price = modelVariants.length
    ? Math.min(...modelVariants.map((v) => Number(v.price_lkr)))
    : row.starting_price_lkr === null ? null : Number(row.starting_price_lkr)

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    year: row.release_year || Number(row.name.match(/iPhone\s+(\d+)/i)?.[1]) + 2000 || 0,
    type: (row.model_type || 'standard') as ModelType,
    price,
    isNew: row.listing_type === 'new',
    headline: row.short_description || row.name,
    description: row.description || undefined,
    modelNumber: row.model_number || undefined,
    display: getDisplayHighlight(specs?.display),
    chip: getChipHighlight(specs?.performance),
    camera: getCameraHighlight(specs?.camera),
    colours: modelColours,
    images: gallery,
    specItems: detailSpecItems(specs, modelVariants),
    highlights: parseHighlights(specs?.highlights) ?? parseHighlights(row.highlights),
    defaultColour: modelColours[0]?.name || '',
    detailPath: `/iphones/${row.slug}`,
  }
}

const MAC_FAMILIES: [RegExp, MacFamily][] = [
  [/macbook\s*air/i, 'MacBook Air'],
  [/macbook\s*pro/i, 'MacBook Pro'],
  [/imac/i, 'iMac'],
  [/mac\s*mini/i, 'Mac mini'],
  [/mac\s*studio/i, 'Mac Studio'],
  [/mac\s*pro/i, 'Mac Pro'],
]

function macFamily(name: string): MacFamily {
  return MAC_FAMILIES.find(([pattern]) => pattern.test(name))?.[1] ?? 'Mac'
}

function specValue(group: unknown, key: string): string {
  if (!group || typeof group !== 'object') return ''
  const value = (group as Record<string, unknown>)[key]
  return value == null ? '' : String(value).trim()
}

function formatStorage(gb: number): string {
  if (!gb) return ''
  return gb >= 1024 && gb % 1024 === 0 ? `${gb / 1024} TB` : `${gb} GB`
}


/**
 * Mac catalogue record -> the existing MacModel the Mac page already renders.
 * Uses the same tables as every other category (products, product_colors, product_variants, product_specs):
 *  - family comes from the product name (MacBook Air / MacBook Pro ...),
 *  - screen size, chip and memory come from product_specs (the keys the admin Products form writes),
 *  - storage options come from the available variants,
 *  - price is the lowest available variant price (never 0 - unknown stays null),
 *  - colours come from product_colors, then from the variants' colour names, then a single default using the main image.
 */
function mapMac(
  row: DbProduct,
  colours: DbColour[],
  variants: DbVariant[],
  specs?: DbSpecs,
): MacModel {
  const availableVariants = variants.filter((v) => v.is_available)
  const gallery = productGallery(row)
  const mainImage = gallery[0] ?? ''

  let modelColours: MacColour[] = [...colours]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c, index) => ({
      name: c.color_name,
      swatch: colourHex(c.color_name, c.color_hex),
      file: colourPicture(c, colours.length, mainImage, gallery[index] || mainImage),
    }))

  if (modelColours.length === 0) {
    const names = Array.from(
      new Set(
        availableVariants
          .map((v) => (v.colour_name ?? '').trim())
          .filter(Boolean),
      ),
    )
    modelColours = names.map((name, index) => ({
      name,
      swatch: colourHex(name, null),
      file: gallery[index] || mainImage,
    }))
  }

  if (modelColours.length === 0 && mainImage) {
    modelColours.push({ name: 'Default', swatch: '#c8c8c8', file: mainImage })
  }

  const price = availableVariants.length
    ? Math.min(...availableVariants.map((v) => Number(v.price_lkr)))
    : row.starting_price_lkr === null ? null : Number(row.starting_price_lkr)

  const storageOptions = Array.from(
    new Set(
      availableVariants
        .map((v) => formatStorage(Number(v.storage_gb) || 0))
        .filter(Boolean),
    ),
  )

  const sizeInches = Number(specValue(specs?.display, 'size_inches'))
  const performance = specs?.performance

  return {
    id: row.id,
    name: row.name,
    family: macFamily(row.name),
    screen: sizeInches ? `${sizeInches}-inch` : '',
    chip: specValue(performance, 'chip'),
    memory: specValue(performance, 'memory'),
    storage: storageOptions.join(', ') || specValue(performance, 'storage'),
    price: price !== null && Number.isFinite(price) ? price : null,
    headline: row.short_description || row.name,
    description: row.description || undefined,
    modelNumber: row.model_number || undefined,
    colours: modelColours,
    images: gallery,
    specItems: detailSpecItems(specs, availableVariants),
    highlights: parseHighlights(specs?.highlights) ?? parseHighlights(row.highlights),
    detailPath: `/mac/${row.slug}`,
  }
}

function mapHeroPhones(
  slots: DbHeroSlot[],
  products: DbProduct[],
  colours: DbColour[],
): HeroPhone[] {
  const productById = new Map(products.map((product) => [product.id, product]))

  return slots
    .filter((slot) => slot.is_active)
    .sort((a, b) => a.position - b.position)
    .slice(0, 5)
    .flatMap((slot) => {
      const product = productById.get(slot.product_id)

      // Only published iPhones can appear in this iPhone animation.
      if (!product || product.category !== 'iphone' || !product.is_published) {
        return []
      }

      const productColours = colours
        .filter((colour) => colour.product_id === product.id)
        .sort((a, b) => a.sort_order - b.sort_order)

      const selectedColour =
      productColours.find((colour) => colour.id === slot.color_id) ??
      productColours[0]

      const image =
        imageUrl(slot.image_url) ||
        productImage(selectedColour?.back_image_url) ||
        productImage(selectedColour?.front_image_url) ||
        productGallery(product)[0] ||
        ''

      // A hero slot without a usable image should not appear as a broken phone.
      if (!image) return []

      return [{
        id: slot.id,
        name: product.name,
        headline: product.description || product.name,
        description: product.description || undefined,
        image,
        color: selectedColour
          ? colourHex(selectedColour.color_name, selectedColour.color_hex)
          : '#242424',
        camera: 'dual',
      }]
    })
}

function specificationItems(specs?: DbSpecs): { label: string; value: string }[] {
  if (!specs) return []
  const result: { label: string; value: string }[] = []
  for (const groupName of ['display', 'camera', 'performance'] as const) {
    const group = specs[groupName]
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue
    for (const [key, raw] of Object.entries(group as Record<string, unknown>)) {
      if (raw == null || raw === '') continue
      const value = Array.isArray(raw) ? raw.join(', ') : String(raw).trim()
      if (value) result.push({ label: specificationLabel(key), value })
    }
  }
  return result
}

/** Storage sizes of the available variants, e.g. "256 GB / 512 GB / 1 TB" (empty when no variant has a storage size). */
function variantStorage(variants: DbVariant[]): string {
  const sizes = Array.from(new Set(variants.map((v) => Number(v.storage_gb) || 0).filter((gb) => gb > 0))).sort((a, b) => a - b)
  return sizes.map(formatStorage).filter(Boolean).join(' / ')
}

/**
 * Everything the admin has published for the product detail page: the specification rows of `product_specs` plus the
 * storage options of the available variants (unless the specs already contain a storage row). Nothing is invented.
 */
function detailSpecItems(specs: DbSpecs | undefined, variants: DbVariant[]): { label: string; value: string }[] {
  const managed = managedSpecItems(specs?.spec_items)
  // The admin's own list wins: only items switched on and filled in are public, in the admin's order.
  const items = managed ? managed.filter((s) => s.visible && s.value).map(({ label, value }) => ({ label, value })) : specificationItems(specs)
  const storage = variantStorage(variants)
  // A Storage row the admin switched off stays off, so check the whole managed list, not just the visible rows.
  const storageListed = (managed ?? items).some((s) => /storage|capacity/i.test(s.label))
  if (storage && !storageListed) items.push({ label: 'Storage', value: storage })
  return items
}

/** The admin's specification list from `product_specs.spec_items`; undefined when the column is missing or empty (legacy products). */
function managedSpecItems(raw: unknown): { label: string; value: string; visible: boolean }[] | undefined {
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return undefined }
  }
  if (!Array.isArray(data) || data.length === 0) return undefined
  return data.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const o = item as Record<string, unknown>
    const label = typeof o.label === 'string' ? o.label.trim() : ''
    const value = o.value == null ? '' : String(o.value).trim()
    return label ? [{ label, value, visible: o.visible !== false }] : []
  })
}

/**
 * Highlights saved by the admin as a JSON list: ["Text", ...] or [{ title, text | description, icon, visible }].
 * Highlights switched off are dropped. undefined = the shop has entered none (the detail page then derives them from the
 * product's own specifications); [] = the shop entered some but hid them all (nothing is shown).
 */
function parseHighlights(raw: unknown): { title: string; text?: string; icon?: string }[] | undefined {
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return undefined }
  }
  if (!Array.isArray(data) || data.length === 0) return undefined
  return data.flatMap((item): { title: string; text?: string; icon?: string }[] => {
    if (typeof item === 'string') return item.trim() ? [{ title: item.trim() }] : []
    if (!item || typeof item !== 'object') return []
    const o = item as Record<string, unknown>
    if (o.visible === false) return []
    const pick = (...keys: string[]) => keys.map((k) => o[k]).find((v): v is string => typeof v === 'string' && v.trim() !== '')?.trim()
    const title = pick('title', 'label', 'name')
    if (!title) return []
    return [{ title, text: pick('text', 'description', 'detail', 'subtitle'), icon: pick('icon') }]
  })
}

function mapGenericProduct(
  row: DbProduct,
  colours: DbColour[],
  variants: DbVariant[],
  specs?: DbSpecs,
): Product {
  const availableVariants = variants.filter((v) => v.is_available)
  const price = availableVariants.length
    ? Math.min(...availableVariants.map((v) => Number(v.price_lkr)))
    : row.starting_price_lkr === null ? null : Number(row.starting_price_lkr)

  const kind = row.category as Product['kind']
  const gallery = productGallery(row)
  const mainImage = gallery[0] ?? ''
  const mappedColours = [...colours]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c, index) => ({
      name: c.color_name,
      swatch: colourHex(c.color_name, c.color_hex),
      image: colourPicture(c, colours.length, mainImage, gallery[index] || mainImage) || null,
    }))

  // Generic products (Apple Watch, AirPods, iPad and Accessories) may not have colour rows.
  // Still expose the product's main image/gallery so the public card and detail page can render it.
  if (mappedColours.length === 0 && (mainImage || gallery.length)) {
    mappedColours.push({
      name: 'Default',
      swatch: '#777777',
      image: mainImage || gallery[0] || null,
    })
  }

  return {
    id: row.id,
    kind,
    name: row.name,
    modelNumber: row.model_number || undefined,
    subtitle: row.short_description || '',
    description: row.description || undefined,
    price: Number.isFinite(price as number) ? price : null,
    isNew: row.listing_type === 'new',
    family: kind,
    colours: mappedColours,
    images: gallery,
    specs: specificationItems(specs),
    detailSpecs: detailSpecItems(specs, availableVariants),
    highlights: parseHighlights(specs?.highlights) ?? parseHighlights(row.highlights),
    detailPath: `/${kind}/${row.slug}`,
  }
}

export const supabaseRepository: CatalogueRepository = {
  source: 'supabase',

  
async loadCatalogue() {
  const supabase = requireSupabase()

  const [
    productsResult,
    coloursResult,
    variantsResult,
    specsResult,
    heroSlotsResult,
  ] = await Promise.all([
    supabase.from('products')
      .select('*')
      .eq('is_published', true)
      .eq('listing_type', 'new')
      .order('display_order', { ascending: false, nullsFirst: true })
      .order('created_at', { ascending: false }),

    supabase.from('product_colors')
      .select('*')
      .eq('is_available', true)
      .order('sort_order', { ascending: true }),

    supabase.from('product_variants')
      .select('*')
      .eq('is_available', true),

    supabase.from('product_specs').select('*'),

    supabase.from('homepage_hero_slots')
      .select('id, product_id, color_id, image_url, position, is_active')
      .eq('is_active', true)
      .order('position', { ascending: true }),
  ])

  if (productsResult.error) throw productsResult.error
  if (coloursResult.error) throw coloursResult.error
  if (variantsResult.error) throw variantsResult.error
  if (specsResult.error) throw specsResult.error
  if (heroSlotsResult.error) throw heroSlotsResult.error

  const products = (productsResult.data || []) as DbProduct[]
  const colours = (coloursResult.data || []) as DbColour[]
  const variants = (variantsResult.data || []) as DbVariant[]
  const specs = (specsResult.data || []) as DbSpecs[]
  const heroSlots = (heroSlotsResult.data || []) as DbHeroSlot[]

  const iphoneRows = products.filter((p) => p.category === 'iphone')

  const iphoneModels = iphoneRows.map((p) =>
    mapIPhone(
      p,
      colours.filter((c) => c.product_id === p.id),
      variants.filter((v) => v.product_id === p.id),
      specs.find((s) => s.product_id === p.id),
    ),
  )

  const macModels = products
    .filter((p) => p.category === 'mac')
    .map((p) =>
      mapMac(
        p,
        colours.filter((c) => c.product_id === p.id),
        variants.filter((v) => v.product_id === p.id),
        specs.find((s) => s.product_id === p.id),
      ),
    )

  const generic = (category: string) =>
    products
      .filter((p) => p.category === category)
      .map((p) =>
        mapGenericProduct(
          p,
          colours.filter((c) => c.product_id === p.id),
          variants.filter((v) => v.product_id === p.id),
          specs.find((s) => s.product_id === p.id),
        ),
      )

  return {
    iphones: iphoneModels,
    macs: macModels,
    ipads: generic('ipad'),
    watches: generic('watch'),
    airpods: generic('airpods'),
    accessories: generic('accessory'),
    heroPhones: mapHeroPhones(heroSlots, products, colours),
  }
},



async listBanners() {
  const supabase = requireSupabase()

  // Homepage banners live in public.homepage_promotional_posters - the same table the admin
  // Laptop Display page writes and the homepage MacBook carousel reads (see
  // supabase/migrations/202611200001_unify_homepage_banners.sql). RLS already limits anonymous
  // visitors to active, published, in-schedule rows; the filters below keep the same rules explicit.
  const { data, error } = await supabase
    .from('homepage_promotional_posters')
    .select(
      'id,title,image_url,destination_url,display_order,active,publish_status,starts_at,ends_at',
    )
    .eq('active', true)
    .eq('publish_status', 'published')
    .order('display_order', { ascending: true })

  if (error) throw error

  const now = Date.now()

  return (data ?? [])
    .filter((row) => {
      const starts = row.starts_at
        ? new Date(row.starts_at).getTime()
        : null

      const ends = row.ends_at
        ? new Date(row.ends_at).getTime()
        : null

      return (
        (starts === null || starts <= now) &&
        (ends === null || ends > now)
      )
    })
    .map((row): Banner => ({
      id: row.id,
      title: row.title,
      imageUrl: imageUrl(row.image_url),
      imageAlt: row.title,

      category: 'general',
      destinationUrl: row.destination_url ?? '',
      buttonText: '',

      highlights: [],
      features: [],
      storageOptions: [],

      displayOrder: row.display_order,
      active: row.active,
      publishStatus: row.publish_status,

      startsAt: row.starts_at ?? undefined,
      endsAt: row.ends_at ?? undefined,
    }))
  },
}

export function getRepository(): CatalogueRepository {
  return DATA_MODE === 'supabase'
    ? supabaseRepository
    : localRepository
}
