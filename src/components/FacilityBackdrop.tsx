import { useEffect, useState } from 'react'
import { useFacility } from '../context/useFacility'
import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

type FacilityLayer = 'ASIYAH' | 'BRIAH' | 'ATZILUTH'

const LAYER_META: {
  id: FacilityLayer
  label: string
  color: string
  subtitle: string
}[] = [
  { id: 'ASIYAH', label: 'ASIYAH', color: '#F4F39E', subtitle: 'UPPER LAYER' },
  { id: 'BRIAH', label: 'BRIAH', color: '#1EF232', subtitle: 'MIDDLE LAYER' },
  { id: 'ATZILUTH', label: 'ATZILUTH', color: '#D4D6DC', subtitle: 'LOWER LAYER' },
]

/**
 * Official Lobotomy Corporation layered facility background.
 * Smoothly crossfades through the real extracted game backgrounds as you scroll:
 *   Top (Control & Information) -> ASIYAH   (Deploy_Texture_Upper)
 *   Mid (Security)              -> BRIAH    (MiddleAreaTextures)
 *   Low (Training & Footer)     -> ATZILUTH (LowerArea_0)
 */
export function FacilityBackdrop() {
  const { instantView, plainMode } = useFacility()
  const [scrollRatio, setScrollRatio] = useState(0)

  useEffect(() => {
    let rafId = 0
    const computeRatio = () => {
      const doc = document.documentElement
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight)
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll))
      setScrollRatio(ratio)
      rafId = 0
    }

    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(computeRatio)
    }

    computeRatio()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  // Compute smooth crossfade opacities across Asiyah -> Briah -> Atziluth
  const asiyahOpacity =
    scrollRatio <= 0.34 ? 1 : Math.max(0, 1 - (scrollRatio - 0.34) / 0.24)
  const briahOpacity =
    scrollRatio < 0.26
      ? 0
      : scrollRatio <= 0.52
        ? (scrollRatio - 0.26) / 0.26
        : scrollRatio <= 0.72
          ? 1
          : Math.max(0, 1 - (scrollRatio - 0.72) / 0.22)
  const atziluthOpacity =
    scrollRatio < 0.62 ? 0 : Math.min(1, (scrollRatio - 0.62) / 0.26)

  const activeLayer: FacilityLayer =
    scrollRatio < 0.44 ? 'ASIYAH' : scrollRatio < 0.76 ? 'BRIAH' : 'ATZILUTH'

  const parallaxPx = instantView || plainMode ? 0 : Math.round(scrollRatio * 36)

  return (
    <>
      <div
        id="facility-layer-backdrop"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0A0A0A]"
      >
        {/* LAYER 1: Real ASIYAH Background (Deploy_Texture_Upper) */}
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: asiyahOpacity * (plainMode ? 0.35 : 0.78),
            transform: `translate3d(0, -${parallaxPx}px, 0) scale(1.04)`,
          }}
        >
          <img
            src={assetUrl(LOBCORP_ASSETS.backgrounds.asiyah)}
            alt=""
            className="h-full w-full object-cover object-top"
          />
        </div>

        {/* LAYER 2: Real BRIAH Background (MiddleAreaTextures) */}
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: briahOpacity * (plainMode ? 0.38 : 0.85),
            transform: `translate3d(0, -${Math.round(parallaxPx * 0.65)}px, 0) scale(1.04)`,
          }}
        >
          <img
            src={assetUrl(LOBCORP_ASSETS.backgrounds.briah)}
            alt=""
            className="h-full w-full object-cover object-top"
          />
        </div>

        {/* LAYER 3: Real ATZILUTH Background (LowerArea_0) */}
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: atziluthOpacity * (plainMode ? 0.3 : 0.52),
            transform: `translate3d(0, -${Math.round(parallaxPx * 0.4)}px, 0) scale(1.04)`,
          }}
        >
          <img
            src={assetUrl(LOBCORP_ASSETS.backgrounds.atziluth)}
            alt=""
            className="h-full w-full object-cover object-center"
          />
        </div>

        {/* Dark readability veil + subtle CRT scanlines & vignette */}
        <div className="fixed inset-0 bg-gradient-to-b from-[#0A0A0A]/45 via-[#0A0A0A]/58 to-[#0A0A0A]/78" />
        {!plainMode && <div className="fixed inset-0 crt-scanlines opacity-45" />}
        <div className="fixed inset-0 facility-vignette" />
      </div>

      {/* Left-Edge Facility Depth Indicator (ASIYAH -> BRIAH -> ATZILUTH) */}
      <aside
        id="facility-depth-rail"
        aria-label="Facility Depth Layer"
        className="pointer-events-none fixed bottom-5 left-3 z-20 hidden flex-col gap-1.5 border border-[#333328] bg-[#0A0A0A]/88 px-2.5 py-2 font-mono text-[10px] backdrop-blur-xs 2xl:flex"
      >
        <div className="border-b border-[#2A2A22] pb-1 text-[9px] tracking-[0.16em] text-[#87865B] uppercase">
          FACILITY LAYER
        </div>
        {LAYER_META.map((layer) => {
          const isCurrent = activeLayer === layer.id
          return (
            <div
              key={layer.id}
              className="flex items-center gap-2 transition-opacity"
              style={{ opacity: isCurrent ? 1 : 0.42 }}
            >
              <span
                className="inline-block h-2 w-2 shrink-0"
                style={{
                  backgroundColor: isCurrent ? layer.color : '#3A3A2E',
                  boxShadow: isCurrent ? `0 0 8px ${layer.color}` : 'none',
                }}
              />
              <span
                className="font-display text-xs font-bold tracking-[0.12em]"
                style={{ color: isCurrent ? layer.color : '#A9A86D' }}
              >
                {layer.label}
              </span>
            </div>
          )
        })}
      </aside>
    </>
  )
}
