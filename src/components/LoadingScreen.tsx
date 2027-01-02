import { useState } from 'react'
import { Volume2, VolumeX, X, Zap } from 'lucide-react'
import { useFacility } from '../context/useFacility'
import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

/**
 * 1-to-1 Lobotomy Corporation Title Screen composited strictly from real cropped
 * game PNGs (`TitleRenew`, `ItemsForLoading`, `Lobotom_Notext`, `UI`, `Icons_8`):
 * - Zero hand-drawn SVG shapes or blobs
 * - Smooth left-to-right CSS `clip-path` wipe revealing the pale-yellow root &
 *   teal upper-right City skyline + crescent moon
 * - Real Brain-L logo + "AKI SATO / FACE THE FEAR, BUILD THE FUTURE" tilted along
 *   the downward black/yellow diagonal border (exact OG +6.8deg slope)
 * - Clean, borderless dark condensed menu items directly on the lower-left yellow
 *   wedge (`ENTER FACILITY`, `PLAIN PORTFOLIO`, `OPTIONS`)
 * - Bottom-right real cropped Story icon (no public /admin links)
 */
export function LoadingScreen() {
  const {
    viewport,
    instantView,
    soundMuted,
    masterVolume,
    toggleSoundMuted,
    setMasterVolume,
    toggleInstantView,
    startDay,
    enterPlainPortfolio,
    playSfx,
    portfolioData,
  } = useFacility()

  const [optionsOpen, setOptionsOpen] = useState(false)
  const artistName = portfolioData.profile.artistName || 'Aki Sato'
  const animClass = (cls: string) => (instantView ? '' : cls)
  const isPhoneVertical = viewport.width < 768

  if (isPhoneVertical) {
    return (
      <section
        id="facility-loading-screen"
        data-title-layout="mobile-vertical"
        aria-label="Lobotomy Corporation Mobile Title Screen"
        className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#000000] select-none"
      >
        {/* Top Black Sector with Real City Skyline + Crescent Moon */}
        <div className="relative flex flex-1 flex-col justify-between overflow-hidden px-5 pt-4 pb-8">
          {/* Top-right real cropped teal sky, Project Moon City skyline & moon */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 h-[230px] w-[78%] max-w-[330px]"
          >
            <img
              src={assetUrl(LOBCORP_ASSETS.title.sky)}
              alt=""
              draggable={false}
              className="absolute inset-0 z-10 h-full w-full object-fill"
            />
            <img
              id="title-city-skyline"
              src={assetUrl(LOBCORP_ASSETS.title.city)}
              alt=""
              draggable={false}
              className="absolute inset-0 z-15 h-full w-full object-fill"
            />
            <img
              src={assetUrl(LOBCORP_ASSETS.title.moon)}
              alt=""
              draggable={false}
              className="absolute top-3 right-3 z-25 h-9 w-auto object-contain"
            />
          </div>

          {/* Top-left version string */}
          <div className="relative z-30 font-mono text-xs tracking-[0.08em] text-[#459994]">
            1.0.2.13f1
          </div>

          {/* Un-squished Brain-L Logo + Artist Title Block */}
          <div id="title-logo-lockup" className="relative z-30 mt-28 pt-4">
            <div className="flex items-end gap-3.5">
              <img
                src={assetUrl(LOBCORP_ASSETS.title.logo)}
                alt="Lobotomy Corporation Emblem"
                draggable={false}
                className="h-20 w-auto shrink-0 object-contain"
              />
              <div className="min-w-0 leading-none">
                <h1 className="font-display text-5xl leading-[0.88] font-bold tracking-[0.04em] text-[#FAF8A0] uppercase">
                  {artistName}
                </h1>
                <div className="mt-1.5 font-display text-sm leading-tight font-bold tracking-[0.14em] text-[#E62735] uppercase">
                  FACE THE FEAR, BUILD THE FUTURE
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lower Pale-Yellow Slanted Wedge with Large 48px+ Stacked Menu Buttons */}
        <div
          className="relative z-20 bg-[#FEFEA0] px-6 pt-12 pb-6 text-[#171712]"
          style={{ clipPath: 'polygon(0 28px, 100% 0, 100% 100%, 0 100%)' }}
        >
          <nav
            aria-label="Title Screen Menu"
            className="mx-auto flex w-full max-w-sm flex-col gap-3"
          >
            <button
              id="start-day-button"
              type="button"
              onClick={startDay}
              className="clip-chamfer-sm flex min-h-[52px] w-full cursor-pointer items-center justify-center border-2 border-[#171712] bg-[#171712] px-5 py-3 font-display text-2xl font-bold tracking-[0.1em] text-[#FAF8A0] uppercase transition-colors active:bg-[#C81B29]"
            >
              ENTER FACILITY
            </button>

            <button
              id="plain-portfolio-button"
              type="button"
              onClick={enterPlainPortfolio}
              className="clip-chamfer-sm flex min-h-[48px] w-full cursor-pointer items-center justify-center border-2 border-[#171712] bg-transparent px-5 py-2.5 font-display text-xl font-bold tracking-[0.08em] text-[#171712] uppercase transition-colors hover:bg-[#171712]/10"
            >
              PLAIN PORTFOLIO
            </button>

            <button
              id="title-options-button"
              type="button"
              onClick={() => {
                playSfx('click')
                setOptionsOpen((prev) => !prev)
              }}
              aria-expanded={optionsOpen}
              className={`clip-chamfer-sm flex min-h-[46px] w-full cursor-pointer items-center justify-center border-2 px-5 py-2 font-display text-lg font-bold tracking-[0.08em] uppercase transition-colors ${
                optionsOpen
                  ? 'border-[#C81B29] bg-[#C81B29] text-[#FAF8A0]'
                  : 'border-[#171712]/60 bg-transparent text-[#171712]'
              }`}
            >
              OPTIONS
            </button>
          </nav>

          {/* Inline Mobile Options Drawer */}
          {optionsOpen && (
            <div
              id="title-options-panel"
              className="mx-auto mt-4 w-full max-w-sm border-2 border-[#171712] bg-[#0B0B09] p-4 text-[#FAF8A0] shadow-xl"
            >
              <div className="mb-3 flex items-center justify-between border-b border-[#2E2E24] pb-2 font-mono text-xs font-bold tracking-[0.14em] text-[#A9A86D] uppercase">
                <span>OPTIONS // AUDIO &amp; DISPLAY</span>
                <button
                  type="button"
                  onClick={() => setOptionsOpen(false)}
                  aria-label="Close options"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#A9A86D] hover:text-[#FAF8A0]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 font-mono text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#DEDBA2] uppercase">FACILITY AUDIO</span>
                  <button
                    type="button"
                    onClick={toggleSoundMuted}
                    className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-bold uppercase ${
                      soundMuted
                        ? 'border-[#E63946] bg-[#E63946]/15 text-[#E63946]'
                        : 'border-[#35C97B] bg-[#35C97B]/15 text-[#35C97B]'
                    }`}
                  >
                    {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    {soundMuted ? 'MUTED' : 'ENABLED'}
                  </button>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-[#A9A86D] uppercase">
                    <span>MASTER VOLUME (BGM &amp; SFX)</span>
                    <span>{Math.round(masterVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(masterVolume * 100)}
                    onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                    aria-label="Master volume for music and sound effects"
                    className="h-2 w-full cursor-pointer accent-[#FAF8A0]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#26261E] pt-3">
                  <span className="text-xs text-[#DEDBA2] uppercase">SKIP ANIMATIONS</span>
                  <button
                    type="button"
                    onClick={toggleInstantView}
                    className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-bold uppercase ${
                      instantView
                        ? 'border-[#FAF8A0] bg-[#FAF8A0] text-[#0A0A0A]'
                        : 'border-[#5C5B44] bg-[#161612] text-[#A9A86D]'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    {instantView ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Compact Terminal Footer Row (no public /admin link) */}
          <div className="mx-auto mt-5 flex w-full max-w-sm items-center justify-between border-t border-[#171712]/25 pt-3 font-mono text-xs font-bold text-[#171712]/80 uppercase">
            <span>PORTRAIT TERMINAL</span>
            <span>L-CORP // DAY 01</span>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      id="facility-loading-screen"
      data-title-layout="desktop-og"
      aria-label="Lobotomy Corporation Title Screen"
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#000000] select-none"
    >
      {/* =====================================================================
          16:9 FULL-BLEED GAME CANVAS COMPOSITED STRICTLY FROM REAL CROPPED PNGs
         ===================================================================== */}
      <div className="relative h-screen w-full overflow-hidden bg-[#000000]">
        {/* Animated Left-to-Right Clip-Path Reveal of Real Teal Sky+City & Pale-Yellow Root */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${animClass('animate-title-branch')}`}
        >
          {/* Real cropped teal sky wedge from TitleRenew-resources.assets-1013.png */}
          <img
            src={assetUrl(LOBCORP_ASSETS.title.sky)}
            alt=""
            draggable={false}
            className="absolute top-0 right-0 z-10 h-[52%] w-[40.5%] object-fill"
          />

          {/* Real cropped Project Moon City skyline (UI_2-resources.assets-1140.png) */}
          <img
            id="title-city-skyline"
            src={assetUrl(LOBCORP_ASSETS.title.city)}
            alt=""
            draggable={false}
            className="absolute top-0 right-0 z-15 h-[52%] w-[40.5%] object-fill"
          />

          {/* Real cropped pale-yellow jagged root + lower-left menu wedge (16:9 full-bleed) */}
          <img
            src={assetUrl(LOBCORP_ASSETS.title.branch)}
            alt=""
            draggable={false}
            className="absolute inset-0 z-20 h-full w-full object-fill"
          />

          {/* Real cropped pale-yellow crescent moon perched in upper-right teal sky */}
          <img
            src={assetUrl(LOBCORP_ASSETS.title.moon)}
            alt=""
            draggable={false}
            className="absolute top-[2.2%] right-[1.3%] z-25 h-[6.8%] w-auto object-contain"
          />
        </div>

        {/* ===================================================================
            TOP-LEFT TINY TEAL VERSION STRING (EXACT OG STYLE, NO STATUS PILL)
           =================================================================== */}
        <div className="pointer-events-none absolute top-3 left-3.5 z-30 font-mono text-[11px] tracking-[0.06em] text-[#459994]">
          1.0.2.13f1
        </div>

        {/* ===================================================================
            ANGLED REAL BRAIN-L LOGO + AKI SATO / FACE THE FEAR, BUILD THE FUTURE
            Scaled ~1.7x larger, spanning nearly half the screen width & sitting
            tightly flush above the slanted yellow wedge (exact OG 8.1deg slope)!
           =================================================================== */}
        <div
          id="title-logo-lockup"
          className={`absolute bottom-[42.8%] left-[2.2%] z-30 origin-bottom-left ${
            instantView ? 'rotate-[8.1deg]' : 'animate-title-logo'
          }`}
        >
          <div className="flex items-end gap-3 sm:gap-5">
            <img
              src={assetUrl(LOBCORP_ASSETS.title.logo)}
              alt="Lobotomy Corporation Emblem"
              draggable={false}
              className="h-[clamp(68px,11.4vw,176px)] w-auto shrink-0 object-contain"
            />
            <div className="pb-[0.35vw] leading-none">
              <h1 className="font-display text-[clamp(42px,6.8vw,108px)] leading-[0.84] font-bold tracking-[0.04em] whitespace-nowrap text-[#FAF8A0] uppercase">
                {artistName}
              </h1>
              <div className="mt-[0.45vw] font-display text-[clamp(13px,2.15vw,34px)] leading-none font-bold tracking-[0.12em] whitespace-nowrap text-[#E62735] uppercase">
                FACE THE FEAR, BUILD THE FUTURE
              </div>
            </div>
          </div>
        </div>

        {/* ===================================================================
            CLEAN BORDERLESS DARK CONDENSED MENU DIRECTLY ON YELLOW WEDGE
            (Matches OG TUTORIAL / FIRST DAY / CONTINUE / OPTIONS style 1-to-1)
           =================================================================== */}
        <nav
          aria-label="Title Screen Menu"
          className={`absolute bottom-[7%] left-[8%] z-30 flex flex-col items-center gap-2 sm:bottom-[9%] sm:left-[12%] md:left-[14.5%] md:gap-3 ${animClass('animate-title-menu')}`}
        >
          <button
            id="start-day-button"
            type="button"
            onClick={startDay}
            className="cursor-pointer bg-transparent px-3 py-0.5 font-display text-xl font-bold tracking-[0.08em] text-[#171712] uppercase transition-colors hover:text-[#C81B29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171712] sm:text-2xl md:text-[28px]"
          >
            ENTER FACILITY
          </button>

          <button
            id="plain-portfolio-button"
            type="button"
            onClick={enterPlainPortfolio}
            className="cursor-pointer bg-transparent px-3 py-0.5 font-display text-xl font-bold tracking-[0.08em] text-[#171712] uppercase transition-colors hover:text-[#C81B29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171712] sm:text-2xl md:text-[28px]"
          >
            PLAIN PORTFOLIO
          </button>

          <button
            id="title-options-button"
            type="button"
            onClick={() => {
              playSfx('click')
              setOptionsOpen((prev) => !prev)
            }}
            aria-expanded={optionsOpen}
            className={`cursor-pointer bg-transparent px-3 py-0.5 font-display text-xl font-bold tracking-[0.08em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171712] sm:text-2xl md:text-[28px] ${
              optionsOpen ? 'text-[#C81B29]' : 'text-[#171712] hover:text-[#C81B29]'
            }`}
          >
            OPTIONS
          </button>
        </nav>

        {/* Compact Options Modal/Panel (opens cleanly when OPTIONS is clicked) */}
        {optionsOpen && (
          <div
            id="title-options-panel"
            className="absolute bottom-[10%] left-[34%] z-40 w-[280px] border-2 border-[#FAF8A0] bg-[#0B0B09]/96 p-4 text-[#FAF8A0] shadow-[0_12px_36px_rgba(0,0,0,0.85)] sm:w-[310px]"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#2E2E24] pb-2 font-mono text-[10px] font-bold tracking-[0.16em] text-[#A9A86D] uppercase">
              <span>OPTIONS // AUDIO &amp; DISPLAY</span>
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                aria-label="Close options"
                className="cursor-pointer p-0.5 text-[#A9A86D] hover:text-[#FAF8A0]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase text-[#DEDBA2]">FACILITY AUDIO</span>
                <button
                  type="button"
                  onClick={toggleSoundMuted}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] uppercase transition-colors ${
                    soundMuted
                      ? 'border-[#E63946] bg-[#E63946]/15 text-[#E63946]'
                      : 'border-[#35C97B] bg-[#35C97B]/15 text-[#35C97B]'
                  }`}
                >
                  {soundMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  {soundMuted ? 'MUTED' : 'ENABLED'}
                </button>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] text-[#A9A86D] uppercase">
                  <span>MASTER VOLUME (BGM &amp; SFX)</span>
                  <span>{Math.round(masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(masterVolume * 100)}
                  onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                  aria-label="Master volume for music and sound effects"
                  className="h-1.5 w-full cursor-pointer accent-[#FAF8A0]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#26261E] pt-2.5">
                <span className="text-[11px] uppercase text-[#DEDBA2]">SKIP ANIMATIONS</span>
                <button
                  type="button"
                  onClick={toggleInstantView}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] uppercase transition-colors ${
                    instantView
                      ? 'border-[#FAF8A0] bg-[#FAF8A0] text-[#0A0A0A]'
                      : 'border-[#5C5B44] bg-[#161612] text-[#A9A86D] hover:text-[#FAF8A0]'
                  }`}
                >
                  <Zap className="h-3 w-3" />
                  {instantView ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            BOTTOM-RIGHT REAL CROPPED STORY ICON (NO PUBLIC /ADMIN LINK)
           =================================================================== */}
        <div className="absolute right-4 bottom-3.5 z-30 flex items-end gap-4 sm:right-6 sm:bottom-4">
          <button
            type="button"
            onClick={startDay}
            title="Enter Facility & Story Briefing"
            className="group flex cursor-pointer flex-col items-center gap-1 bg-transparent opacity-85 transition-opacity hover:opacity-100"
          >
            <img
              src={assetUrl(LOBCORP_ASSETS.title.story)}
              alt="Story"
              draggable={false}
              className="h-7 w-7 object-contain transition-transform group-hover:scale-105 sm:h-8 sm:w-8"
            />
            <span className="font-mono text-[10px] tracking-[0.06em] text-[#FAF8A0]">Story</span>
          </button>
        </div>
      </div>
    </section>
  )
}
