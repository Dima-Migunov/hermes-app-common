import { createContext } from 'react'

/** Tool call ids whose controls can still reach the active request. */
export const GenerativeUiAvailabilityContext = createContext<ReadonlySet<string> | null>(null)
