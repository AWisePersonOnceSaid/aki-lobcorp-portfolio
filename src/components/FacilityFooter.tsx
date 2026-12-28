import { RotateCcw } from 'lucide-react'
import { useFacility } from '../context/useFacility'

/**
 * Full-width Facility Footer positioned cleanly beneath Atziluth Layer (Binah),
 * crediting Project Moon for Lobotomy Corporation inspiration and exposing boot replay.
 */
export function FacilityFooter() {
  const { portfolioData, rebootFacility, deviceMode, viewport } = useFacility()

  return (
    <footer className="mt-10 border-t-2 border-[#38382C] bg-[#0C0C0A] pt-5">
      <div className="flex flex-col justify-between gap-4 px-2 pb-5 sm:flex-row sm:items-center">
        <div className="space-y-1 font-mono text-[11px]">
          <div className="font-bold tracking-[0.14em] text-[#F4F39E] uppercase">
            AKI SATO PORTFOLIO FACILITY // CREDIT: {portfolioData.profile.creditHandle}
          </div>
          <p className="max-w-2xl leading-relaxed text-[#87865B]">
            Fan-made portfolio interface inspired by{' '}
            <span className="text-[#C8C794]">Lobotomy Corporation</span> by{' '}
            <span className="text-[#F4F39E]">Project Moon</span>. All original character artwork
            and commission pieces belong to Aki Sato; Lobotomy Corporation universe &amp; UI
            inspiration credited to Project Moon.
          </p>
          <div className="pt-1 text-[10px] text-[#6E6D4B] uppercase">
            TERMINAL DIAGNOSTIC: MODE = {deviceMode} ({viewport.width}×{viewport.height}px) •
            SEPHIROT TREE: ASIYAH → BRIAH → ATZILUTH
          </div>
        </div>

        <button
          id="replay-boot-button"
          type="button"
          onClick={rebootFacility}
          className="clip-chamfer-sm inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 border border-[#5C5B44] bg-[#161612] px-4 py-2.5 font-mono text-xs font-semibold tracking-[0.12em] text-[#F4F39E] uppercase transition-colors hover:border-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          REPLAY BOOT SCREEN
        </button>
      </div>

      <div className="h-2.5 w-full hazard-yellow opacity-75" />
    </footer>
  )
}
