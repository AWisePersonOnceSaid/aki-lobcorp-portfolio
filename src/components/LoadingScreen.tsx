import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, ShieldCheck, Terminal } from 'lucide-react'
import { useFacility } from '../context/useFacility'
import { FACILITY_BOOT_LOGS } from '../data/portfolioData'
import { LobCorpEmblem } from './LobCorpEmblem'

const TOTAL_SEGMENTS = 24

/**
 * Industrial Lobotomy Corporation boot screen featuring animated segmented
 * progress bar, sequential facility boot logs, and START DAY trigger.
 */
export function LoadingScreen() {
  const { instantView, startDay, playSfx, isPC, viewport, portfolioData } = useFacility()
  const [animatedProgress, setAnimatedProgress] = useState<number>(() => (instantView ? 100 : 0))
  const animatedProgressRef = useRef(animatedProgress)
  const readySoundPlayedRef = useRef(false)

  const progress = instantView ? 100 : animatedProgress
  const isLoaded = progress >= 100

  useEffect(() => {
    if (instantView || animatedProgressRef.current >= 100) return

    let frameId = 0
    const durationMs = 2400
    const startTime = performance.now()
    const startProgress = animatedProgressRef.current

    const tick = (now: number) => {
      const elapsed = now - startTime
      const ratio = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - ratio, 2.2)
      const next = Math.min(100, Math.round(startProgress + (100 - startProgress) * eased))
      animatedProgressRef.current = next
      setAnimatedProgress(next)

      if (next < 100) {
        frameId = requestAnimationFrame(tick)
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [instantView])

  useEffect(() => {
    if (isLoaded && !readySoundPlayedRef.current) {
      readySoundPlayedRef.current = true
      playSfx('bootReady')
    }
  }, [isLoaded, playSfx])

  const liveStatus = portfolioData.profile.status
  const discordHandle =
    portfolioData.socials.find((s) => s.platform.toLowerCase().includes('discord'))?.handle ??
    'afraid_tostart'

  const visibleLogs = useMemo(
    () =>
      FACILITY_BOOT_LOGS.filter((entry) => progress >= entry.atPercent).map((entry) =>
        entry.id === 'boot-status'
          ? {
              ...entry,
              message: `Checking Commission Status: ${liveStatus}...`,
            }
          : entry,
      ),
    [progress, liveStatus],
  )

  const filledSegments = Math.round((progress / 100) * TOTAL_SEGMENTS)

  const statusBadgeClass =
    liveStatus === 'OPEN'
      ? 'bg-[#1EF232] text-[#0A0A0A]'
      : liveStatus === 'WAITLIST'
        ? 'bg-[#F4A236] text-[#0A0A0A]'
        : 'bg-[#E63946] text-[#0A0A0A]'

  return (
    <section
      id="facility-loading-screen"
      aria-label="Facility Boot Sequence"
      className="relative flex min-h-screen w-full flex-col justify-between bg-[#0A0A0A] pt-14 text-[#F4F39E] overflow-hidden"
    >
      {/* Ambient scanline sweep & vignette */}
      <div className="pointer-events-none fixed inset-0 crt-scanlines opacity-75" />
      <div className="pointer-events-none fixed inset-0 facility-vignette" />
      {!instantView && (
        <div className="pointer-events-none fixed inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-[#F4F39E]/[0.04] to-transparent animate-scan-sweep" />
      )}

      {/* Main Center Boot Console */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-5 py-6 sm:px-8">
        {/* Banner-Matched Brand Lockup */}
        <div className="mb-6 border-2 border-[#38382C] bg-[#0D0D0B]">
          <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div className="flex items-center gap-4 sm:gap-5">
              <LobCorpEmblem size={68} className="shrink-0" />
              <div>
                <div className="font-mono text-[11px] tracking-[0.22em] text-[#A9A86D] uppercase">
                  MANAGEMENT TERMINAL // DAY 01
                </div>
                <h1 className="mt-0.5 font-display text-4xl font-bold tracking-[0.06em] text-[#F4F39E] uppercase leading-none sm:text-5xl">
                  {portfolioData.profile.artistName}
                </h1>
                <div className="font-display text-lg font-semibold tracking-[0.14em] text-[#F4F39E]/90 uppercase sm:text-xl">
                  PORTFOLIO CORPORATION
                </div>
              </div>
            </div>

            {/* Facility Classification Block */}
            <div className="flex flex-row items-center justify-between gap-4 border-t border-[#2E2E24] pt-3 font-mono text-[11px] sm:flex-col sm:items-end sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
              <div className="text-left sm:text-right">
                <div className="text-[#87865B] tracking-[0.14em] uppercase">COMMISSION STATUS</div>
                <div
                  className={`mt-0.5 inline-flex items-center gap-1.5 px-2 py-0.5 font-bold tracking-[0.12em] ${statusBadgeClass}`}
                >
                  {liveStatus}
                </div>
              </div>
              <div className="text-right text-[10px] text-[#87865B] tracking-[0.12em] uppercase">
                UNIT: {isPC ? 'DESKTOP PC' : 'COMPACT / TOUCH'} [{viewport.width}×{viewport.height}]
              </div>
            </div>
          </div>

          {/* Signature Crimson L-Corp Tagline Bar (from banner reference) */}
          <div className="flex items-center justify-between bg-[#E63946] px-5 py-1.5 text-[#0A0A0A] sm:px-7">
            <span className="font-sans text-xs font-bold tracking-[0.2em] uppercase sm:text-sm">
              FACE THE FEAR, BUILD THE FUTURE
            </span>
            <span className="hidden font-mono text-[10px] font-bold tracking-[0.16em] uppercase sm:inline">
              FACILITY ID // X-394
            </span>
          </div>
        </div>

        {/* Boot Log Console + Segmented Progress Panel */}
        <div className="terminal-panel relative p-5 sm:p-6">
          {/* Sharp corner brackets */}
          <span className="pointer-events-none absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[#F4F39E]" />
          <span className="pointer-events-none absolute -top-0.5 -right-0.5 h-3.5 w-3.5 border-t-2 border-r-2 border-[#F4F39E]" />
          <span className="pointer-events-none absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 border-b-2 border-l-2 border-[#E63946]" />
          <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#E63946]" />

          {/* Console Header */}
          <div className="mb-3 flex items-center justify-between border-b border-[#2E2E24] pb-2.5 font-mono text-xs uppercase">
            <div className="flex items-center gap-2 text-[#F4F39E]">
              <Terminal className="h-4 w-4 text-[#E63946]" />
              <span className="tracking-[0.14em] font-semibold">FACILITY BOOT SEQUENCE LOG</span>
            </div>
            <span className="text-[11px] tracking-[0.12em] text-[#A9A86D]">
              {isLoaded ? 'SYNCHRONIZED' : 'BOOTING...'}
            </span>
          </div>

          {/* Sequential Boot Logs */}
          <div
            id="facility-boot-logs"
            aria-live="polite"
            className="min-h-[168px] border border-[#26261E] bg-[#080807] p-3.5 font-mono text-xs leading-relaxed sm:text-[13px]"
          >
            <ul className="space-y-1.5">
              {visibleLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 animate-boot-reveal"
                >
                  <span className="text-[#6F6E4C] shrink-0">[{log.timestamp}s]</span>
                  <span className="text-[#E63946] font-semibold shrink-0">[{log.module}]</span>
                  <span className="text-[#F4F39E]/95 flex-1 min-w-[200px]">{log.message}</span>
                  <span
                    className={`shrink-0 px-1.5 py-0.2 text-[10px] font-bold tracking-wider ${
                      log.status === 'OPEN'
                        ? 'bg-[#E63946] text-[#0A0A0A]'
                        : log.status === 'READY'
                          ? 'bg-[#F4F39E] text-[#0A0A0A]'
                          : 'border border-[#5C5B44] text-[#F4F39E]'
                    }`}
                  >
                    {log.status}
                  </span>
                </li>
              ))}
            </ul>
            {!isLoaded && (
              <div className="mt-2 flex items-center gap-1.5 text-[#A9A86D]">
                <span>&gt;</span>
                <span className="inline-block h-3.5 w-2 bg-[#F4F39E] animate-cursor-blink" />
              </div>
            )}
          </div>

          {/* Industrial Segmented Progress Bar */}
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between font-mono text-xs uppercase">
              <span className="tracking-[0.14em] text-[#A9A86D]">
                SEPHIROT COGNITION FILTER SYNC
              </span>
              <span
                id="loading-progress-value"
                className="font-bold tracking-[0.12em] text-[#F4F39E]"
              >
                {progress}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Facility boot progress"
              className="grid grid-cols-24 gap-1 border border-[#4A4936] bg-[#070706] p-1.5"
            >
              {Array.from({ length: TOTAL_SEGMENTS }).map((_, index) => {
                const active = index < filledSegments
                const isCrimsonEdge = active && index >= TOTAL_SEGMENTS - 3
                return (
                  <div
                    key={index}
                    className={`h-4 transition-colors duration-100 ${
                      active
                        ? isCrimsonEdge
                          ? 'bg-[#E63946]'
                          : 'bg-[#F4F39E]'
                        : 'bg-[#1D1D17]'
                    }`}
                  />
                )
              })}
            </div>
          </div>

          {/* START DAY Action Row */}
          <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-[#2E2E24] pt-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5 font-mono text-xs text-[#A9A86D]">
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${isLoaded ? 'text-[#F4F39E]' : 'text-[#575639]'}`}
              />
              <span>
                {isLoaded
                  ? 'All containment protocols verified. Ready to begin management shift.'
                  : 'Compiling department containment units... (Enable Instant View in top-right to skip)'}
              </span>
            </div>

            <button
              id="start-day-button"
              type="button"
              disabled={!isLoaded}
              onClick={startDay}
              className={`clip-chamfer group relative inline-flex shrink-0 items-center justify-center gap-2.5 px-8 py-3.5 font-display text-xl font-bold tracking-[0.14em] uppercase transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F39E] ${
                isLoaded
                  ? 'cursor-pointer bg-[#F4F39E] text-[#0A0A0A] hover:bg-[#E63946] hover:text-[#0A0A0A] active:translate-y-0.5 shadow-[0_0_24px_rgba(244,243,158,0.22)]'
                  : 'cursor-not-allowed border border-[#38382C] bg-[#161612] text-[#5E5D42]'
              }`}
            >
              <span>START DAY</span>
              <ChevronRight
                className={`h-5 w-5 stroke-[2.75] transition-transform ${
                  isLoaded ? 'group-hover:translate-x-1' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Industrial Hazard Footer */}
      <footer className="relative z-10 w-full border-t border-[#2E2E24]">
        <div className="flex items-center justify-between bg-[#0D0D0B] px-5 py-1.5 font-mono text-[10px] tracking-[0.16em] text-[#87865B] uppercase">
          <span>LOBOTOMY CORP PORTFOLIO PROTOCOL</span>
          <span>
            ARTIST: {portfolioData.profile.artistName.toUpperCase()} // DISCORD: {discordHandle}
          </span>
        </div>
        <div className="h-2.5 w-full hazard-yellow opacity-80" />
      </footer>
    </section>
  )
}
