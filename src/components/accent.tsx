import { createContext, useContext, type ReactNode } from 'react'
import { TRACKER_ACCENT, type Accent } from '@/theme'

const AccentContext = createContext<Accent>(TRACKER_ACCENT)

export function AccentProvider({ value, children }: { value: Accent; children: ReactNode }) {
  return <AccentContext.Provider value={value}>{children}</AccentContext.Provider>
}

export const useAccent = () => useContext(AccentContext)
