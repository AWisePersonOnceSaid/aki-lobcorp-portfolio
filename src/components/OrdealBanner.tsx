import { AlertTriangle, ShieldCheck } from 'lucide-react'
import { useFacility } from '../context/useFacility'

/**
 * Themed Dawn Ordeal Cutscene Banner + Active Ordeal Suppression Strip:
 * Dynamically adapts its hazard stripes, border, glow, and typography colors to
 * match whichever of the 4 Dawn Ordeals spawned (Crimson, Amber, Green, or Violet).
 */
export function OrdealBanner() {
  const { activeOrdeal, portfolioData, dismissOrdealBanner, suppressOrdeal } = useFacility()

  if (!activeOrdeal) return null

  const liveStatus = portfolioData.profile.status

  if (activeOrdeal.status === 'suppressed') {
    return (
      <div
        id="ordeal-suppressed-banner"
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4 select-none"
      >
        <div className="w-full max-w-2xl border-y-2 border-[#1EF232] bg-gradient-to-r from-[#07120A]/95 via-[#0F2A16]/95 to-[#07120A]/95 px-6 py-4 text-center shadow-[0_0_42px_rgba(30,242,50,0.38)] backdrop-blur-xs">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.24em] text-[#1EF232] uppercase">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{activeOrdeal.title} NEUTRALIZED // AGENT LAVERNE REPORT</span>
          </div>
          <div className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-[#F4F39E] uppercase drop-shadow-[0_0_12px_rgba(30,242,50,0.55)] sm:text-4xl">
            ORDEAL SUPPRESSED
          </div>
          <div className="mt-1 font-mono text-[10px] tracking-[0.18em] text-[#8AF597] uppercase">
            FADING AUDIO FROM FIRST WARNING → NEUTRAL 01
          </div>
        </div>
      </div>
    )
  }

  const primary = activeOrdeal.primaryColor
  const secondary = activeOrdeal.secondaryColor
  const stripeBg = `repeating-linear-gradient(-45deg, ${primary}, ${primary} 12px, #0A0A0A 12px, #0A0A0A 24px)`

  return (
    <>
      {/* Phase 1: Full-Width Dramatic Ordeal Cutscene Flash (~2.65s) */}
      {activeOrdeal.bannerVisible && (
        <div
          id="ordeal-cutscene-banner"
          data-ordeal-type={activeOrdeal.ordealType}
          key={activeOrdeal.id}
          role="status"
          aria-live="assertive"
          onClick={dismissOrdealBanner}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/45 px-0 select-none"
        >
          <div className="relative w-full animate-ordeal-cycle">
            <div
              className="h-3.5 w-full border-y"
              style={{
                backgroundImage: stripeBg,
                borderColor: secondary,
              }}
            />

            <div
              className="relative overflow-hidden border-y-2 py-6 text-center sm:py-8"
              style={{
                borderColor: primary,
                background: `linear-gradient(90deg, rgba(8,8,10,0.96) 0%, ${activeOrdeal.bgTint} 50%, rgba(8,8,10,0.96) 100%)`,
                boxShadow: `0 0 60px ${primary}75`,
              }}
            >
              <div className="pointer-events-none absolute inset-0 crt-scanlines opacity-90" />
              <div
                className="pointer-events-none absolute inset-x-0 top-1/3 h-px opacity-55"
                style={{ backgroundColor: secondary }}
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-1/4 h-px opacity-65"
                style={{ backgroundColor: primary }}
              />

              <div className="relative z-10 mx-auto max-w-4xl px-4 animate-ordeal-glitch">
                <div
                  className="inline-flex items-center gap-2 border px-3 py-0.5 font-mono text-[11px] font-bold tracking-[0.26em] uppercase"
                  style={{
                    borderColor: secondary,
                    backgroundColor: `${primary}30`,
                    color: secondary,
                  }}
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>ORDEAL ALERT // COMMISSIONS: {liveStatus}</span>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                </div>

                <div
                  className="mt-2.5 font-display text-3xl font-bold tracking-[0.12em] uppercase sm:text-5xl"
                  style={{
                    color: primary,
                    textShadow: `0 0 18px ${primary}b0`,
                  }}
                >
                  {activeOrdeal.title} —{' '}
                  <span className="text-[#F4F39E]">{activeOrdeal.subtitle}</span>
                </div>

                <div
                  className="mt-2 font-mono text-xs tracking-[0.16em]"
                  style={{ color: secondary }}
                >
                  {activeOrdeal.quote}
                </div>
              </div>
            </div>

            <div
              className="h-3.5 w-full border-y"
              style={{
                backgroundImage: stripeBg,
                borderColor: secondary,
              }}
            />
          </div>
        </div>
      )}

      {/* Phase 2: Non-Blocking Active Ordeal Strip while First Warning plays */}
      {!activeOrdeal.bannerVisible && (
        <div
          id="ordeal-active-strip"
          data-ordeal-type={activeOrdeal.ordealType}
          className="fixed right-4 bottom-4 z-40 flex items-center gap-3 border-2 bg-[#10090B]/95 px-3.5 py-2.5 font-mono text-xs backdrop-blur-xs"
          style={{
            borderColor: primary,
            boxShadow: `0 0 26px ${primary}55`,
          }}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: primary }} />
          <div className="leading-tight">
            <div
              className="text-[10px] font-bold tracking-[0.14em] uppercase"
              style={{ color: primary }}
            >
              {activeOrdeal.title} // {activeOrdeal.subtitle}
            </div>
            <div className="text-[10px] text-[#F4F39E]">♪ FIRST WARNING PLAYING</div>
          </div>
          <button
            id="suppress-ordeal-floating-btn"
            type="button"
            onClick={suppressOrdeal}
            className="clip-chamfer-sm cursor-pointer bg-[#F4F39E] px-2.5 py-1.5 font-display text-xs font-bold tracking-[0.1em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#1EF232]"
          >
            SUPPRESS
          </button>
        </div>
      )}
    </>
  )
}
