import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sliders, Volume2, VolumeX, X, Zap } from 'lucide-react'
import { useFacility } from '../context/useFacility'
import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

/**
 * Authentic Lobotomy Corporation Title Screen (modeled directly after the real
 * game's title screen):
 * - Pure black canvas -> animated pale-yellow jagged root/branch sweeping from
 *   bottom-left to top-right
 * - Reveals the teal/yellow City skyline and crescent moon in the top-right wedge
 * - L-Corp emblem + "AKI SATO // FACE THE FEAR, BUILD THE FUTURE" slides in over
 *   the angled black-and-yellow split
 * - Clean dark condensed game menu buttons on the yellow lower-left wedge:
 *   ENTER FACILITY, PLAIN PORTFOLIO, and OPTIONS
 */
export function LoadingScreen() {
  const {
    instantView,
    soundMuted,
    bgmVolume,
    toggleSoundMuted,
    setBgmVolume,
    toggleInstantView,
    startDay,
    enterPlainPortfolio,
    playSfx,
    portfolioData,
  } = useFacility()

  const [optionsOpen, setOptionsOpen] = useState(false)

  const liveStatus = portfolioData.profile.status
  const artistName = portfolioData.profile.artistName || 'Aki Sato'

  const statusBadgeClass =
    liveStatus === 'OPEN'
      ? 'border-[#1EF232]/75 bg-[#1EF232]/15 text-[#1EF232]'
      : liveStatus === 'WAITLIST'
        ? 'border-[#F7E82B]/75 bg-[#F7E82B]/15 text-[#F7E82B]'
        : 'border-[#E63946]/75 bg-[#E63946]/15 text-[#E63946]'

  const animClass = (cls: string) => (instantView ? '' : cls)

  return (
    <section
      id="facility-loading-screen"
      aria-label="Lobotomy Corporation Title Screen"
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#000000] text-[#FAF8A0] select-none"
    >
      {/* =====================================================================
          1. TOP-RIGHT TEAL SKY + TILTED CITY SKYLINE + CRESCENT MOON (Ref 3)
         ===================================================================== */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 right-0 z-10 h-[44vh] w-[62vw] max-w-[820px] min-w-[300px] overflow-hidden ${animClass('animate-title-sky')}`}
      >
        {/* Real extracted LobCorp teal title sky wedge */}
        <img
          src={assetUrl(LOBCORP_ASSETS.title.sky)}
          alt=""
          className="absolute top-0 right-0 h-full w-full object-cover object-right-top opacity-95"
        />

        {/* Crisp Vector City Skyline & Glowing Pale-Yellow Crescent Moon */}
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMaxYMin slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="title-sky-fade" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1B5B60" stopOpacity="0.1" />
              <stop offset="55%" stopColor="#4F9695" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#D7EFA6" stopOpacity="0.28" />
            </linearGradient>
            <filter id="title-moon-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle diagonal atmosphere sheen inside sky wedge */}
          <polygon points="110,0 640,0 640,260 220,335" fill="url(#title-sky-fade)" />

          {/* Glowing Pale-Yellow Crescent Moon */}
          <g transform="translate(510 88)" filter="url(#title-moon-glow)">
            <path
              d="M 10 -34 A 34 34 0 1 0 36 16 A 27 27 0 1 1 10 -34 Z"
              fill="#FAF7A2"
              opacity="0.96"
            />
          </g>

          {/* Angled City Skyline Silhouette matching the -8deg LobCorp Horizon */}
          <g transform="rotate(-7.8 390 240)">
            {/* Distant pale-yellow sunlit spire haze */}
            <path
              d="M150,265 L150,185 L176,185 L176,142 L202,142 L202,210 L234,210 L234,124 L256,124 L256,102 L274,102 L274,175 L312,175 L312,132 L348,132 L348,196 L380,196 L380,92 L408,92 L408,158 L442,158 L442,118 L478,118 L478,182 L522,182 L522,106 L556,106 L556,162 L610,162 L610,126 L655,126 L655,280 L150,280 Z"
              fill="#FAF8A0"
              opacity="0.34"
            />
            {/* Foreground dark silhouette megastructures */}
            <path
              d="M120,278 L120,224 L152,224 L152,196 L186,196 L186,232 L214,232 L214,158 L244,158 L244,214 L276,214 L276,142 L308,142 L308,205 L336,205 L336,168 L368,168 L368,224 L402,224 L402,126 L432,126 L432,192 L468,192 L468,150 L498,150 L498,210 L534,210 L534,138 L568,138 L568,196 L608,196 L608,152 L660,152 L660,310 L120,310 Z"
              fill="#070909"
              opacity="0.92"
            />
            {/* Tiny warm lit window slivers */}
            <g fill="#FAF8A0" opacity="0.65">
              <rect x="223" y="170" width="10" height="3" />
              <rect x="223" y="182" width="12" height="3" />
              <rect x="284" y="156" width="14" height="3" />
              <rect x="284" y="168" width="9" height="3" />
              <rect x="411" y="140" width="12" height="3" />
              <rect x="411" y="154" width="14" height="3" />
              <rect x="411" y="168" width="10" height="3" />
              <rect x="543" y="152" width="14" height="3" />
              <rect x="543" y="164" width="11" height="3" />
            </g>
          </g>
        </svg>
      </div>

      {/* =====================================================================
          2. ICONIC PALE-YELLOW JAGGED ROOT / BRANCH & LOWER-LEFT WEDGE (Ref 3)
         ===================================================================== */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 overflow-hidden ${animClass('animate-title-branch')}`}
      >
        {/* Seamless pale-yellow angled lower-left wedge ensuring full bleed on ultrawide & mobile */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <polygon points="0,492 1060,342 860,900 0,900" fill="#FAF8A0" />
          {/* Secondary crisp organic branch highlights sweeping toward top-right */}
          <path
            d="M 650,418 C 820,382 985,332 1175,260 C 1275,222 1365,190 1440,165 L 1440,185 C 1345,222 1235,270 1110,322 C 955,386 815,436 690,468 Z"
            fill="#FAF8A0"
            opacity="0.88"
          />
        </svg>

        {/* Extracted real TitleRenew jagged branch artwork layered flush over the diagonal */}
        <img
          src={assetUrl(LOBCORP_ASSETS.title.branch)}
          alt=""
          className="absolute bottom-0 left-0 h-[84vh] max-h-[820px] w-[108vw] max-w-none object-cover object-left-bottom sm:h-[88vh] sm:w-[100vw]"
        />

        {/* Deep black right-hand shadow wedge matching Ref 3's stark bottom-right dark cut */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <polygon points="945,355 1440,268 1440,900 695,900" fill="#000000" />
        </svg>
      </div>

      {/* =====================================================================
          3. TOP-LEFT VERSION STRING (Ref 3 teal micro-tag) & TOP-RIGHT STATUS
         ===================================================================== */}
      <header className="relative z-30 flex items-start justify-between px-5 pt-4 sm:px-8 sm:pt-5">
        <div className="font-mono text-[11px] tracking-[0.14em] text-[#55A7A6] uppercase">
          1.0.2.13f1 // SECTOR X-394
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`border px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] uppercase backdrop-blur-xs ${statusBadgeClass}`}
          >
            COMMISSIONS: {liveStatus}
          </span>
        </div>
      </header>

      {/* =====================================================================
          4. MAIN ANGLED LOGO LOCKUP + LOWER-LEFT YELLOW WEDGE MENU
         ===================================================================== */}
      <div className="relative z-30 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between px-6 py-6 sm:px-12 lg:px-16">
        {/* Upper-Left Angled Brand Lockup (tilted -7.5deg right above the yellow split) */}
        <div
          className={`mt-4 max-w-2xl origin-bottom-left -rotate-[6.5deg] sm:mt-8 sm:-rotate-[7.5deg] ${animClass('animate-title-logo')}`}
        >
          <div className="flex items-center gap-4 sm:gap-5">
            <img
              src={assetUrl(LOBCORP_ASSETS.logo)}
              alt="Lobotomy Corporation Emblem"
              className="h-16 w-16 shrink-0 object-contain drop-shadow-[0_0_24px_rgba(250,248,160,0.3)] sm:h-24 sm:w-24"
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold tracking-[0.28em] text-[#A9A86D] uppercase sm:text-xs">
                LOBOTOMY CORPORATION // PORTFOLIO TERMINAL
              </div>
              <h1 className="mt-0.5 font-display text-5xl leading-[0.9] font-bold tracking-[0.06em] text-[#FAF8A0] uppercase drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] sm:text-7xl">
                {artistName}
              </h1>
              <div className="mt-1.5 inline-block bg-[#E61E2A] px-2.5 py-0.5 font-sans text-[11px] font-bold tracking-[0.22em] text-[#050505] uppercase sm:text-xs">
                FACE THE FEAR, BUILD THE FUTURE
              </div>
            </div>
          </div>
        </div>

        {/* Lower-Left Game Menu on the Pale-Yellow Wedge (Ref 3) */}
        <div
          className={`mt-12 mb-4 flex flex-col items-start justify-between gap-6 sm:mt-16 md:flex-row md:items-end ${animClass('animate-title-menu')}`}
        >
          <nav
            aria-label="Title Screen Menu"
            className="flex w-full max-w-xs flex-col items-start gap-2.5 sm:max-w-sm"
          >
            {/* ENTER FACILITY — Full interactive Lobotomy Corp experience + Neutral 01 BGM */}
            <button
              id="start-day-button"
              type="button"
              onClick={startDay}
              className="group relative flex w-full cursor-pointer items-center justify-between border-l-4 border-[#0A0A0A] bg-[#0A0A0A]/92 px-5 py-3 text-left font-display text-2xl font-bold tracking-[0.14em] text-[#FAF8A0] uppercase shadow-[4px_4px_0_rgba(10,10,10,0.35)] transition-all hover:translate-x-1.5 hover:border-[#E61E2A] hover:bg-[#0A0A0A] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] sm:text-[26px]"
            >
              <span>ENTER FACILITY</span>
              <span className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#E61E2A] opacity-90 group-hover:text-[#FAF8A0]">
                DAY 01 &rsaquo;
              </span>
            </button>

            {/* PLAIN PORTFOLIO — Enters directly in calm low-stimulation Plain Portfolio Mode */}
            <button
              id="plain-portfolio-button"
              type="button"
              onClick={enterPlainPortfolio}
              className="group relative flex w-full cursor-pointer items-center justify-between border-l-4 border-[#0A0A0A]/75 bg-[#0A0A0A]/12 px-5 py-2.5 text-left font-display text-xl font-bold tracking-[0.14em] text-[#0A0A0A] uppercase transition-all hover:translate-x-1.5 hover:border-[#E61E2A] hover:bg-[#0A0A0A] hover:text-[#FAF8A0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] sm:text-2xl"
            >
              <span>PLAIN PORTFOLIO</span>
              <span className="font-mono text-[10px] font-bold tracking-[0.14em] opacity-75 group-hover:text-[#35C97B]">
                CALM MODE
              </span>
            </button>

            {/* OPTIONS — Inline Audio & Animation Quick Panel */}
            <button
              id="title-options-button"
              type="button"
              onClick={() => {
                playSfx('click')
                setOptionsOpen((prev) => !prev)
              }}
              aria-expanded={optionsOpen}
              className={`group relative flex w-full cursor-pointer items-center justify-between border-l-4 px-5 py-2 text-left font-display text-lg font-bold tracking-[0.14em] uppercase transition-all hover:translate-x-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] sm:text-xl ${
                optionsOpen
                  ? 'border-[#E61E2A] bg-[#0A0A0A] text-[#FAF8A0]'
                  : 'border-[#0A0A0A]/60 bg-[#0A0A0A]/8 text-[#0A0A0A] hover:border-[#E61E2A] hover:bg-[#0A0A0A] hover:text-[#FAF8A0]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Sliders className="h-4 w-4 shrink-0" />
                OPTIONS
              </span>
              <span className="font-mono text-[10px] font-bold tracking-[0.14em] opacity-75">
                {optionsOpen ? 'HIDE' : 'AUDIO / FX'}
              </span>
            </button>

            {/* Compact Options Drawer */}
            {optionsOpen && (
              <div
                id="title-options-panel"
                className="mt-1 w-full border-2 border-[#0A0A0A] bg-[#0B0B09]/96 p-4 text-[#FAF8A0] shadow-[6px_6px_0_rgba(10,10,10,0.45)]"
              >
                <div className="mb-3 flex items-center justify-between border-b border-[#2E2E24] pb-2 font-mono text-[10px] font-bold tracking-[0.16em] text-[#A9A86D] uppercase">
                  <span>FACILITY AUDIO &amp; DISPLAY OPTIONS</span>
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
                  {/* Audio Mute Toggle */}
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

                  {/* BGM Volume Slider */}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[10px] text-[#A9A86D] uppercase">
                      <span>BGM VOLUME</span>
                      <span>{Math.round(bgmVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(bgmVolume * 100)}
                      onChange={(e) => setBgmVolume(Number(e.target.value) / 100)}
                      aria-label="Background music volume"
                      className="h-1.5 w-full cursor-pointer accent-[#FAF8A0]"
                    />
                  </div>

                  {/* Skip Animations / Instant View Toggle */}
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
          </nav>

          {/* Subtle Bottom-Right Metadata & Manager Terminal Link over Black Wedge */}
          <div className="flex flex-col items-start gap-1.5 text-left font-mono text-[10px] tracking-[0.16em] text-[#8E8D62] uppercase md:items-end md:text-right">
            <div className="bg-[#000000]/80 px-2 py-0.5 text-[#DEDBA2]">
              {artistName.toUpperCase()} // COMMISSION &amp; ART ARCHIVE
            </div>
            <div className="flex items-center gap-3 bg-[#000000]/80 px-2 py-0.5">
              <span>PROJECT MOON FAN-THEMED PORTFOLIO</span>
              <Link
                to="/admin"
                className="text-[#55A7A6] underline-offset-4 transition-colors hover:text-[#FAF8A0] hover:underline"
              >
                [MANAGER TERMINAL]
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
