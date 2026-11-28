import { createContext, useContext, useEffect, type ReactNode } from 'react'

/** The AFA Store look is dark only (black and gold). Light mode and the theme toggle have been removed. */
export type Theme = 'dark' | 'light'

interface ThemeValue {
  theme: Theme
}

const ThemeContext = createContext<ThemeValue>({ theme: 'dark' })
const VALUE: ThemeValue = { theme: 'dark' as Theme }

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.theme = 'dark'
  }, [])
  return <ThemeContext.Provider value={VALUE}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
