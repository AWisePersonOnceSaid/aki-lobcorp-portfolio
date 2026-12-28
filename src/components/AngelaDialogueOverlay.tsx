import { useCallback, useEffect, useRef, useState } from 'react'
import { useFacility } from '../context/useFacility'
import {
  ANGELA_MONITOR_BG,
  ANGELA_SPRITES,
  type DialogueLine,
} from '../data/dialogues'
import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

interface AngelaDialogueOverlayProps {
  lines: DialogueLine[]
  dayLabel?: string
  onComplete: () => void
}

const CHAR_INTERVAL_MS = 24
const FADE_OUT_MS = 500

/**
 * Reusable Lobotomy Corporation Visual Novel dialogue overlay for Angela,
 * modeled directly after the Day 19 control room story scene:
 * - Official Angela monitor-wall control room backdrop + CRT scanlines
 * - Top-left angled crimson DAY badge & top-right angled L-Corp logo badge
 * - Standing Angela sprite centered/right above the translucent dialogue bar
 * - Full-width dark translucent bottom bar with angled light-blue/black corner
 *   stripes, clickable `SKIP>>`, angled `ANGELA` nameplate, and
 *   `LOBOTOMY CORPORATION / FACE THE FEAR, MAKE THE FUTURE` badge underneath
 * - Typewriter text animation with soft Web Audio text-blips and spinning L-Corp
 *   continue icon once each line finishes
 * - Smooth 500ms fade-out transition before unmounting
 */
export function AngelaDialogueOverlay({
  lines,
  dayLabel = 'DAY 01',
  onComplete,
}: AngelaDialogueOverlayProps) {
  const { instantView, plainMode, playSfx } = useFacility()
  const [lineIndex, setLineIndex] = useState(0)
  const [charCount, setCharCount] = useState<number>(() =>
    instantView ? (lines[0]?.text.length ?? 0) : 0,
  )
  const [isClosing, setIsClosing] = useState(false)
  const isClosingRef = useRef(false)
  const closeTimerRef = useRef<number | null>(null)
  const blipCounterRef = useRef(0)

  const currentLine = lines[lineIndex]
  const fullText = currentLine?.text ?? ''
  const displayedCount = instantView ? fullText.length : charCount
  const isTypingDone = displayedCount >= fullText.length

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const triggerSmoothClose = useCallback(() => {
    if (isClosingRef.current) return
    isClosingRef.current = true
    if (instantView || plainMode) {
      onComplete()
      return
    }
    setIsClosing(true)
    closeTimerRef.current = window.setTimeout(() => {
      onComplete()
    }, FADE_OUT_MS)
  }, [instantView, onComplete, plainMode])

  // Typewriter character interval + soft Web Audio text-blip
  useEffect(() => {
    if (!currentLine || instantView || isClosing) return
    if (charCount >= fullText.length) return

    const timer = window.setTimeout(() => {
      const nextChar = fullText[charCount]
      setCharCount((c) => c + 1)
      if (nextChar && !/\s/.test(nextChar)) {
        blipCounterRef.current += 1
        if (blipCounterRef.current % 2 === 1) {
          playSfx('textBlip')
        }
      }
    }, CHAR_INTERVAL_MS)

    return () => window.clearTimeout(timer)
  }, [charCount, currentLine, fullText, instantView, isClosing, playSfx])

  const handleAdvance = useCallback(() => {
    if (isClosingRef.current) return
    if (!currentLine) {
      triggerSmoothClose()
      return
    }
    if (!isTypingDone) {
      playSfx('click')
      setCharCount(fullText.length)
      return
    }
    playSfx('click')
    if (lineIndex + 1 < lines.length) {
      const nextIndex = lineIndex + 1
      setLineIndex(nextIndex)
      setCharCount(instantView ? lines[nextIndex].text.length : 0)
      blipCounterRef.current = 0
    } else {
      triggerSmoothClose()
    }
  }, [
    currentLine,
    fullText.length,
    instantView,
    isTypingDone,
    lineIndex,
    lines,
    playSfx,
    triggerSmoothClose,
  ])

  const handleSkip = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation()
      if (isClosingRef.current) return
      playSfx('click')
      triggerSmoothClose()
    },
    [playSfx, triggerSmoothClose],
  )

  // Keyboard shortcuts: Enter / Space advances, Escape skips
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isClosingRef.current) return
      if (e.key === 'Escape') {
        e.preventDefault()
        playSfx('click')
        triggerSmoothClose()
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        handleAdvance()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleAdvance, playSfx, triggerSmoothClose])

  if (!currentLine) return null

  const spriteSrc = ANGELA_SPRITES[currentLine.expression] ?? ANGELA_SPRITES.smile

  return (
    <div
      id="angela-vn-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Angela Facility Briefing"
      data-closing={isClosing ? 'true' : 'false'}
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#070A0E] select-none transition-all duration-500 ease-out ${
        isClosing ? 'pointer-events-none scale-[1.015] opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Official Angela Control Room Monitor Backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <img
          src={assetUrl(ANGELA_MONITOR_BG)}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-center brightness-90"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/75" />
        <div className="absolute inset-0 crt-scanlines opacity-55" />
        <div className="absolute inset-0 facility-vignette opacity-80" />
      </div>

      {/* Top Row: Angled Crimson DAY Tag (left) + Angled L-Corp Emblem (right) */}
      <div className="relative z-20 flex items-start justify-between px-4 pt-4 sm:px-7 sm:pt-6">
        {/* Iconic Day 19-style crimson DAY badge */}
        <div
          className="relative bg-[#E63946] px-5 py-1.5 shadow-[5px_5px_0px_rgba(0,0,0,0.88)] sm:px-7 sm:py-2"
          style={{
            clipPath: 'polygon(3% 0%, 100% 0%, 96% 94%, 0% 100%)',
          }}
        >
          <span className="font-display text-2xl font-bold tracking-[0.08em] text-[#F4F39E] uppercase sm:text-4xl">
            {dayLabel}
          </span>
        </div>

        {/* Top-right angled black/yellow L-Corp emblem frame */}
        <div
          className="flex h-12 w-12 items-center justify-center border-2 border-[#F4F39E] bg-[#0A0A0A] p-1.5 shadow-[4px_4px_0px_rgba(0,0,0,0.85)] sm:h-14 sm:w-14"
          style={{
            clipPath: 'polygon(0% 0%, 100% 0%, 92% 100%, 8% 96%)',
          }}
        >
          <img
            src={assetUrl(LOBCORP_ASSETS.logo)}
            alt="Lobotomy Corporation"
            className="h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Angela Standing Character Sprite — anchored to viewport bottom BEHIND the translucent dialogue bar (exact Day 19 depth!) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center sm:justify-end sm:pr-[15%]">
        <img
          key={currentLine.expression}
          src={assetUrl(spriteSrc)}
          alt={`Angela (${currentLine.expression})`}
          draggable={false}
          className="h-[82vh] max-h-[820px] w-auto translate-y-[4%] object-contain drop-shadow-[0_12px_34px_rgba(0,0,0,0.85)] transition-opacity duration-200 sm:h-[86vh]"
        />
      </div>

      {/* ================================================================
          DAY 19 BOTTOM TRANSLUCENT DIALOGUE BAR (taller, ~30vh, in front of Angela)
         ================================================================ */}
      <div
        id="angela-dialogue-bar"
        onClick={handleAdvance}
        className="absolute inset-x-0 bottom-0 z-30 w-full cursor-pointer"
      >
        {/* Clickable SKIP>> button perched just above the angled left nameplate */}
        <div className="relative z-40 ml-3 mb-1.5 inline-block sm:ml-6">
          <button
            id="angela-skip-button"
            type="button"
            onClick={handleSkip}
            className="cursor-pointer bg-black/50 px-2.5 py-0.5 font-display text-lg font-bold tracking-[0.08em] text-[#F5F7FA] uppercase transition-colors hover:bg-[#7BC4FA] hover:text-[#0A0A0A] sm:text-2xl"
            style={{ transform: 'rotate(-11deg)' }}
          >
            SKIP&gt;&gt;
          </button>
        </div>

        {/* Full-Width Tall Translucent Dark Dialogue Container (Angela subtly visible behind!) */}
        <div className="relative h-[30vh] min-h-[240px] max-h-[300px] w-full overflow-hidden border-t border-white/15 bg-[#040609]/76 backdrop-blur-[2px]">
          {/* LEFT CORNER: Angled Light-Blue & Black Accent Stripes + Speaker Nameplate + L-Corp Badge */}
          <div className="pointer-events-none absolute -top-2 -left-3 z-20 flex flex-col items-start">
            {/* Upper bright light-blue diagonal accent stripe */}
            <div
              className="h-2.5 w-64 bg-[#7BC4FA] shadow-[0_2px_10px_rgba(123,196,250,0.45)] sm:w-84"
              style={{ transform: 'rotate(-13deg) translateY(8px)' }}
            />

            {/* Angled Speaker Nameplate (ANGELA) */}
            <div
              className="relative z-10 -mt-0.5 w-64 bg-[#05070A] py-1.5 pr-8 pl-11 sm:w-76 sm:pl-12"
              style={{ transform: 'rotate(-13deg) translateY(6px)' }}
            >
              <span
                id="angela-speaker-name"
                className="font-display text-xl font-bold tracking-[0.12em] text-[#FFFFFF] uppercase sm:text-2xl"
              >
                {currentLine.speaker}
              </span>
            </div>

            {/* Lower light-blue Lobotomy Corporation / Face the Fear, Make the Future Badge */}
            <div
              className="relative z-10 mt-1 w-64 bg-[#7BC4FA] py-2.5 pr-7 pl-9 text-[#06090D] shadow-[0_4px_18px_rgba(0,0,0,0.7)] sm:w-72 sm:pl-10"
              style={{
                transform: 'rotate(-13deg) translateY(-1px)',
                clipPath: 'polygon(0% 0%, 96% 0%, 92% 100%, 0% 100%)',
              }}
            >
              <div className="font-display text-sm font-bold leading-none tracking-[0.06em] uppercase sm:text-base">
                LOBOTOMY CORPORATION
              </div>
              <div className="mt-1 font-mono text-[8px] font-bold tracking-[0.05em] uppercase sm:text-[9px]">
                FACE THE FEAR, MAKE THE FUTURE
              </div>
            </div>

            {/* Secondary thin blue bottom accent bar */}
            <div
              className="mt-2 h-2.5 w-44 bg-[#7BC4FA]/85 sm:w-52"
              style={{ transform: 'rotate(-13deg)' }}
            />
          </div>

          {/* RIGHT CORNER: Matching Angled Light-Blue & Black Accent Stripes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-4 z-10 flex flex-col items-end gap-2.5"
            style={{ transform: 'rotate(-16deg)' }}
          >
            <div className="h-3.5 w-48 bg-[#7BC4FA] sm:w-72" />
            <div className="h-2.5 w-68 bg-[#070B10] border-t-4 border-[#7BC4FA] sm:w-96" />
            <div className="h-2 w-56 bg-[#7BC4FA]/80 sm:w-80" />
          </div>

          {/* Dialogue Typewriter Text Area */}
          <div className="relative z-20 mx-auto flex h-full max-w-6xl flex-col justify-between pt-8 pb-8 pr-8 pl-52 sm:pt-10 sm:pb-10 sm:pr-28 sm:pl-72">
            <p
              id="angela-dialogue-text"
              aria-live="polite"
              className="max-w-3xl font-sans text-base leading-relaxed font-medium tracking-[0.01em] text-[#F5F7FA] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] sm:text-xl sm:leading-relaxed"
            >
              <span>{fullText.slice(0, displayedCount)}</span>
              {!isTypingDone && (
                <span className="ml-0.5 inline-block h-5 w-2 align-middle bg-[#7BC4FA] animate-cursor-blink" />
              )}
              {isTypingDone && (
                <img
                  id="angela-continue-spinner"
                  src={assetUrl(LOBCORP_ASSETS.logo)}
                  alt="Continue"
                  className="ml-3 inline-block h-6 w-6 align-middle animate-spin"
                  style={{ animationDuration: '3.6s' }}
                />
              )}
            </p>

            {/* Bottom Progress & Click Hint */}
            <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.14em] text-[#9EB7CB] uppercase">
              <span>
                TRANSMISSION {String(lineIndex + 1).padStart(2, '0')} /{' '}
                {String(lines.length).padStart(2, '0')}
              </span>
              <span className="text-[#7BC4FA]">
                {isTypingDone
                  ? lineIndex + 1 < lines.length
                    ? 'CLICK TO CONTINUE ▶'
                    : 'CLICK TO ENTER FACILITY ▶'
                  : 'CLICK TO COMPLETE LINE'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
