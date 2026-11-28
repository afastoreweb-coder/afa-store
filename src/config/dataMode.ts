
/** Controls whether AFA Store uses local or Supabase data. */

export type DataMode = 'local' | 'supabase'

const configuredMode = import.meta.env.VITE_DATA_MODE

export const DATA_MODE: DataMode =
  configuredMode === 'supabase' ? 'supabase' : 'local'

export const isLocalMode = DATA_MODE === 'local'

if (import.meta.env.DEV) {
  console.info(`[AFA Store] Data mode: ${DATA_MODE}`)
}
