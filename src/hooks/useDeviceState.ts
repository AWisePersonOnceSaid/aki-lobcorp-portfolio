import { useEffect, useState } from 'react'

export type DeviceMode = 'desktop' | 'tablet' | 'mobile'

export interface DeviceState {
  /** 3-tier device classification: desktop (full), tablet (lite touch >=768 landscape), mobile (<768) */
  deviceMode: DeviceMode
  /** True strictly on non-touch desktop viewports >= 1024px */
  isPC: boolean
  /** True on desktop OR landscape tablets >= 768px where Laverne & Ordeals are enabled */
  supportsLaverne: boolean
  /** True when the visitor is on a mobile or touch-capable device */
  isTouchDevice: boolean
  /** True when viewport height exceeds viewport width */
  isPortrait: boolean
  /** True when mobile/touch device is in portrait mode and must rotate */
  shouldBlockOrientation: boolean
  viewport: {
    width: number
    height: number
  }
}

const PC_MIN_WIDTH = 1024
const TABLET_MIN_WIDTH = 768

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false

  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const hasTouchPoints = (navigator.maxTouchPoints ?? 0) > 0
  const hasTouchEvents = 'ontouchstart' in window

  return coarsePointer || hasTouchPoints || hasTouchEvents
}

function readDeviceState(): DeviceState {
  if (typeof window === 'undefined') {
    return {
      deviceMode: 'desktop',
      isPC: true,
      supportsLaverne: true,
      isTouchDevice: false,
      isPortrait: false,
      shouldBlockOrientation: false,
      viewport: { width: 1280, height: 720 },
    }
  }

  const width = window.innerWidth
  const height = window.innerHeight
  const isTouchDevice = detectTouchDevice()
  const isPortrait = height > width

  let deviceMode: DeviceMode = 'mobile'
  if (!isTouchDevice && width >= PC_MIN_WIDTH) {
    deviceMode = 'desktop'
  } else if (width >= TABLET_MIN_WIDTH && !isPortrait) {
    // iPad / touch tablets >= 768px in landscape (and mid-width landscape viewports) -> Lite Mode
    deviceMode = 'tablet'
  } else {
    deviceMode = 'mobile'
  }

  const isPC = deviceMode === 'desktop'
  const supportsLaverne = deviceMode === 'desktop' || deviceMode === 'tablet'
  const shouldBlockOrientation = isTouchDevice && isPortrait

  return {
    deviceMode,
    isPC,
    supportsLaverne,
    isTouchDevice,
    isPortrait,
    shouldBlockOrientation,
    viewport: { width, height },
  }
}

export function useDeviceState(): DeviceState {
  const [state, setState] = useState<DeviceState>(readDeviceState)

  useEffect(() => {
    const update = () => {
      setState(readDeviceState())
    }

    const portraitQuery = window.matchMedia?.('(orientation: portrait)')
    const coarseQuery = window.matchMedia?.('(pointer: coarse)')

    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    portraitQuery?.addEventListener?.('change', update)
    coarseQuery?.addEventListener?.('change', update)

    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      portraitQuery?.removeEventListener?.('change', update)
      coarseQuery?.removeEventListener?.('change', update)
    }
  }, [])

  return state
}
