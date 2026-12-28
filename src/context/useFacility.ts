import { useContext } from 'react'
import { FacilityContext, type FacilityContextValue } from './facilityContextStore'

export function useFacility(): FacilityContextValue {
  const ctx = useContext(FacilityContext)
  if (!ctx) {
    throw new Error('useFacility must be used inside a FacilityProvider')
  }
  return ctx
}
