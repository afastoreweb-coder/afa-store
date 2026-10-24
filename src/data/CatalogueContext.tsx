import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DataMode } from '../config/dataMode'
import { resolveHeroPhones, type HeroPhone } from './heroPhones'
import type { IPhoneModel } from './iphones'
import type { MacModel } from './macs'
import { productFromIPhone, productFromMac, type Product } from './products'
import { EMPTY_CATALOGUE, getRepository, type CatalogueData, type CatalogueRepository } from './repository'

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
  /** the phones the hero shows: configured ones (max 5) or neutral placeholders */
  heroPhones: HeroPhone[]
}

interface State {
  status: CatalogueStatus
  data: CatalogueData
}

function derive(state: State, source: DataMode): CatalogueValue {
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
    allProducts: [...iphoneProducts, ...macProducts, ...data.ipads, ...data.watches, ...data.airpods, ...data.accessories],
    heroPhones: resolveHeroPhones(data.heroPhones),
  }
}

const CatalogueContext = createContext<CatalogueValue | null>(null)

/**
 * Loads the catalogue once from the repository and shares it with every page. With the local repository the data is
 * already in memory, so the first render is 'ready' immediately. `repository` is only for tests / future wiring; the app uses getRepository().
 */
export function CatalogueProvider({ children, repository }: { children: ReactNode; repository?: CatalogueRepository }) {
  const [repo] = useState<CatalogueRepository>(() => repository ?? getRepository())
  const [state, setState] = useState<State>(() =>
    repo.initialData ? { status: 'ready', data: repo.initialData } : { status: 'loading', data: EMPTY_CATALOGUE },
  )

  useEffect(() => {
    if (repo.initialData) return
    let cancelled = false
    repo
      .loadCatalogue()
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data })
      })
      .catch(() => {
        // never fall back to invented products: an error shows an empty catalogue with an error message
        if (!cancelled) setState({ status: 'error', data: EMPTY_CATALOGUE })
      })
    return () => {
      cancelled = true
    }
  }, [repo])

  const value = useMemo(() => derive(state, repo.source), [state, repo.source])
  return <CatalogueContext.Provider value={value}>{children}</CatalogueContext.Provider>
}

export function useCatalogue(): CatalogueValue {
  const ctx = useContext(CatalogueContext)
  if (!ctx) throw new Error('useCatalogue must be used inside CatalogueProvider')
  return ctx
}
