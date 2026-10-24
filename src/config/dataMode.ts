/**
 * Where the site gets its data from.
 *
 *  - 'local'    Development mode. Supabase is NEVER initialised and NO Supabase request is made by the data layer.
 *               Catalogue records come only from src/data/local/localCatalogue.ts, which ships EMPTY.
 *  - 'supabase' The live data source. The Supabase repository is not written yet (see src/data/repository.ts).
 *
 * Choose with VITE_DATA_MODE ("local" or "supabase"). When it is not set:
 *   - 'supabase' if VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are both present (so an existing deployment keeps its login working),
 *   - otherwise 'local'.
 * `npm run dev` forces 'local' through .env.development. Put VITE_DATA_MODE=supabase in .env.local to develop against Supabase.
 */
export type DataMode = 'local' | 'supabase'

const env = import.meta.env
const requested = typeof env.VITE_DATA_MODE === 'string' ? env.VITE_DATA_MODE.trim().toLowerCase() : ''
const hasSupabaseKeys = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY)

export const DATA_MODE: DataMode =
  requested === 'local' ? 'local' : requested === 'supabase' ? 'supabase' : hasSupabaseKeys ? 'supabase' : 'local'

export const isLocalMode: boolean = DATA_MODE === 'local'

if (env.DEV) {
  console.info(
    `[AFA store] Data mode: ${DATA_MODE}${isLocalMode ? ' (Supabase is not used; the catalogue is empty unless src/data/local/localCatalogue.ts has records)' : ''}`,
  )
}
