import {createContext,useContext,useEffect,useMemo,useState,type ReactNode,} from 'react'
import type { DataMode } from '../config/dataMode'
import { resolveHeroPhones, type HeroPhone } from './heroPhones'
import type { IPhoneModel } from './iphones'
import type { MacModel } from './macs'
import {productFromIPhone,productFromMac,type Product,} from './products'
import type { Banner } from '../types/catalogue'
import {EMPTY_CATALOGUE,getRepository,type CatalogueData,type CatalogueRepository,} from './repository'

export type CatalogueStatus = 'loading' | 'ready' | 'error'

export interface CatalogueValue {
  status: CatalogueStatus
  source: DataMode

  iphoneModels: IPhoneModel[]
  macModels: MacModel[]

  iphoneProducts: Product[]
  macProducts: Product[]
  ipadProducts: Product[]
  watchProducts: Product[]
  airpodsProducts: Product[]
  accessoryProducts: Product[]

  allProducts: Product[]

  /** The phones the hero shows: configured ones (max 5) or neutral placeholders */
  heroPhones: HeroPhone[]

  /** Active homepage promotional banners loaded from the repository */
  banners: Banner[]
}

interface State {
  status: CatalogueStatus
  data: CatalogueData
}

function derive(
  state: State,
  source: DataMode,
  banners: Banner[],
): CatalogueValue {
  const { data } = state

  const iphoneProducts = data.iphones.map(productFromIPhone)
  const macProducts = data.macs.map(productFromMac)

  return {
    status: state.status,
    source,

    iphoneModels: data.iphones,
    macModels: data.macs,

    iphoneProducts,
    macProducts,
    ipadProducts: data.ipads,
    watchProducts: data.watches,
    airpodsProducts: data.airpods,
    accessoryProducts: data.accessories,

    allProducts: [
      ...iphoneProducts,
      ...macProducts,
      ...data.ipads,
      ...data.watches,
      ...data.airpods,
      ...data.accessories,
    ],

    heroPhones: resolveHeroPhones(data.heroPhones),

    banners,
  }
}

const CatalogueContext = createContext<CatalogueValue | null>(null)

/**
 * Loads the catalogue and homepage banners from the repository
 * and shares them with every page.
 */
export function CatalogueProvider({
  children,
  repository,
}: {
  children: ReactNode
  repository?: CatalogueRepository
}) {
  const [repo] = useState<CatalogueRepository>(
    () => repository ?? getRepository(),
  )

  const [state, setState] = useState<State>(() =>
    repo.initialData
      ? { status: 'ready', data: repo.initialData }
      : { status: 'loading', data: EMPTY_CATALOGUE },
  )

  const [banners, setBanners] = useState<Banner[]>([])

  // Load the product catalogue
  useEffect(() => {
    if (repo.initialData) return

    let cancelled = false

    repo
      .loadCatalogue()
      .then((data) => {
        if (!cancelled) {
          setState({ status: 'ready', data })
        }
      })
      .catch(() => {
        // Never fall back to invented products.
        if (!cancelled) {
          setState({ status: 'error', data: EMPTY_CATALOGUE })
        }
      })

    return () => {
      cancelled = true
    }
  }, [repo])

  // Load homepage promotional banners separately
  useEffect(() => {
    let cancelled = false

    repo
      .listBanners()
      .then((data) => {
        if (!cancelled) {
          setBanners(data)
        }
      })
      .catch((error) => {
        console.error('Failed to load homepage banners:', error)
      })

    return () => {
      cancelled = true
    }
  }, [repo])

  const value = useMemo(
    () => derive(state, repo.source, banners),
    [state, repo.source, banners],
  )

  return (
    <CatalogueContext.Provider value={value}>
      {children}
    </CatalogueContext.Provider>
  )
}

export function useCatalogue(): CatalogueValue {
  const ctx = useContext(CatalogueContext)

  if (!ctx) {
    throw new Error('useCatalogue must be used inside CatalogueProvider')
  }

  return ctx
}
