import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFacility } from '../context/useFacility'
import {
  ANGELA_MONITOR_BG,
  ANGELA_SPRITES,
  type DialogueLine,
} from '../data/dialogues'
import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'
import { extractAnimaleseContext } from '../utils/soundEngine'

interface AngelaDialogueOverlayProps {
  lines: DialogueLine[]
  dayLabel?: string
  onComplete: () => void
}

const CHAR_INTERVAL_MS = 24
const FADE_OUT_MS = 500
const MOBILE_MAX_CHARS_PER_PAGE = 80

/**
 * Splits a single dialogue string cleanly into <= maxChars pages on vertical
 * phone screens, preferring natural sentence breaks before falling back to
 * word boundaries so every tap shows 2-3 crisp lines with zero overflow.
 */
function splitTextIntoMobilePages(text: string, maxChars: number): string[] {
  const normalized = text.trim().replace(/\s+/g, ' ')
  if (!normalized || normalized.length <= maxChars) {
    return [normalized]
  }

  // First tokenize by sentence endings (keeping punctuation attached)
  const sentences = normalized
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  // Break any single long sentence along word boundaries
  const segments: string[] = []
  for (const sentence of sentences) {
    if (sentence.length <= maxChars) {
      segments.push(sentence)
      continue
    }
    const words = sentence.split(/\s+/)
    let current = ''
    for (const word of words) {
      if (!current) {
        current = word
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`
      } else {
        segments.push(current)
        current = word
      }
    }
    if (current) segments.push(current)
  }

  // Re-pack consecutive short segments together if they comfortably fit on one page
  const pages: string[] = []
  let buffer = ''
  for (const seg of segments) {
    if (!buffer) {
      buffer = seg
    } else if (buffer.length + 1 + seg.length <= maxChars) {
      buffer = `${buffer} ${seg}`
    } else {
      pages.push(buffer)
      buffer = seg
    }
  }
  if (buffer) pages.push(buffer)

  return pages.length > 0 ? pages : [normalized]
}

function paginateLinesForMobile(lines: DialogueLine[], maxChars: number): DialogueLine[] {
  const result: DialogueLine[] = []
  for (const line of lines) {
    const pages = splitTextIntoMobilePages(line.text, maxChars)
    pages.forEach((pageText, idx) => {
      result.push({
        ...line,
        id: pages.length > 1 ? `${line.id}-p${idx + 1}` : line.id,
        text: pageText,
      })
    })
  }
  return result
}

/**
 * Reusable Lobotomy Corporation Visual Novel dialogue overlay for Angela:
 * - Desktop / Tablet (>= 768px): Exact Day 19 control room visual novel bar
 *   with angled left `ANGELA` + `LOBOTOMY CORPORATION` corner badge and stripes.
 * - Vertical Phone (< 768px): Compact top-left `ANGELA` angled nameplate +
 *   top-right `SKIP>>` button, full-width 15px dialogue text (`px-5 pt-4 pb-8`),
 *   clean bottom-right `TAP TO CONTINUE`, and automatic sentence/word pagination
 *   (~80 chars/page) so lines NEVER overflow or collide.
 */
export function AngelaDialogueOverlay({
  lines,
  dayLabel = 'DAY 01',
  onComplete,
}: AngelaDialogueOverlayProps) {
  const { viewport, instantView, plainMode, playSfx } = useFacility()
  const isMobilePhone = viewport.width < 768

  const effectiveLines = useMemo(
    () => (isMobilePhone ? paginateLinesForMobile(lines, MOBILE_MAX_CHARS_PER_PAGE) : lines),
    [isMobilePhone, lines],
  )

  const [lineIndex, setLineIndex] = useState(0)
  const safeLineIndex = Math.min(lineIndex, Math.max(0, effectiveLines.length - 1))
  const currentLine = effectiveLines[safeLineIndex]
  const fullText = currentLine?.text ?? ''

  const [charCount, setCharCount] = useState<number>(() =>
    instantView ? (effectiveLines[0]?.text.length ?? 0) : 0,
  )
  const [isClosing, setIsClosing] = useState(false)
  const isClosingRef = useRef(false)
  const closeTimerRef = useRef<number | null>(null)
  const blipCounterRef = useRef(0)

  const displayedCount = instantView ? fullText.length : Math.min(charCount, fullText.length)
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

  // Typewriter character interval + Animal Crossing-style Angela voice blips
  useEffect(() => {
    if (!currentLine || instantView || isClosing) return
    if (charCount >= fullText.length) return

    const timer = window.setTimeout(() => {
      const nextChar = fullText[charCount]
      setCharCount((c) => c + 1)
      if (nextChar && /[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/.test(nextChar)) {
        blipCounterRef.current += 1
        if (blipCounterRef.current % 2 === 1) {
          playSfx('angelaVoice', extractAnimaleseContext(fullText, charCount))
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
    if (safeLineIndex + 1 < effectiveLines.length) {
      const nextIndex = safeLineIndex + 1
      setLineIndex(nextIndex)
      setCharCount(instantView ? effectiveLines[nextIndex].text.length : 0)
      blipCounterRef.current = 0
    } else {
      triggerSmoothClose()
    }
  }, [
    currentLine,
    effectiveLines,
    fullText.length,
    instantView,
    isTypingDone,
    playSfx,
    safeLineIndex,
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
  const isLastPage = safeLineIndex + 1 >= effectiveLines.length

  return (
    <div
      id="angela-vn-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Angela Facility Briefing"
      data-closing={isClosing ? 'true' : 'false'}
      data-dialogue-layout={isMobilePhone ? 'mobile-portrait' : 'desktop'}
      data-dialogue-pages={effectiveLines.length}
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

      {/* Angela Standing Character Sprite — anchored behind the translucent dialogue bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center md:justify-end md:pr-[15%]">
        <img
          key={currentLine.expression}
          src={assetUrl(spriteSrc)}
          alt={`Angela (${currentLine.expression})`}
          draggable={false}
          className="h-[78vh] max-h-[820px] w-auto translate-y-[4%] object-contain drop-shadow-[0_12px_34px_rgba(0,0,0,0.85)] transition-opacity duration-200 md:h-[86vh]"
        />
      </div>

      {isMobilePhone ? (
        /* ================================================================
           VERTICAL PHONE DIALOGUE BOX (< 768px)
           - Compact top-left angled ANGELA nameplate & top-right SKIP>>
           - 100% full-width 15px text with generous px-5 pt-4 pb-8 padding
           - Auto-paginated (~80 chars/page) + clean bottom-right TAP TO CONTINUE
           ================================================================ */
        <div
          id="angela-dialogue-bar"
          onClick={handleAdvance}
          className="absolute inset-x-0 bottom-0 z-30 w-full cursor-pointer"
        >
          {/* Top-left compact ANGELA angled nameplate + Top-right SKIP>> button */}
          <div className="flex items-end justify-between px-3 pb-0">
            <div
              className="relative z-20 -mb-[2px] border-t-[3px] border-[#7BC4FA] bg-[#05070A] px-5 py-1.5 pr-8 shadow-[0_-4px_14px_rgba(0,0,0,0.75)]"
              style={{
                clipPath: 'polygon(0% 0%, 88% 0%, 100% 100%, 0% 100%)',
              }}
            >
              <span
                id="angela-speaker-name"
                className="font-display text-lg leading-none font-bold tracking-[0.14em] text-[#FFFFFF] uppercase"
              >
                {currentLine.speaker}
              </span>
            </div>

            <button
              id="angela-skip-button"
              type="button"
              onClick={handleSkip}
              className="relative z-30 mb-1.5 inline-flex min-h-[40px] cursor-pointer items-center border border-[#7BC4FA]/70 bg-[#05070A]/90 px-3.5 py-1.5 font-display text-base font-bold tracking-[0.1em] text-[#F5F7FA] uppercase shadow-[0_4px_12px_rgba(0,0,0,0.75)] transition-colors active:bg-[#7BC4FA] active:text-[#0A0A0A]"
              style={{
                clipPath: 'polygon(8% 0%, 100% 0%, 92% 100%, 0% 100%)',
              }}
            >
              SKIP&gt;&gt;
            </button>
          </div>

          {/* Full-Width Dark Translucent Dialogue Box */}
          <div className="relative flex min-h-[168px] w-full flex-col justify-between border-t-2 border-[#7BC4FA] bg-[#040609]/88 backdrop-blur-[3px]">
            {/* Full-width Dialogue Text Area */}
            <div className="w-full px-5 pt-4 pb-8">
              <p
                id="angela-dialogue-text"
                aria-live="polite"
                className="w-full font-sans text-[15px] leading-relaxed font-medium tracking-[0.01em] text-[#F5F7FA] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
              >
                <span>{fullText.slice(0, displayedCount)}</span>
                {!isTypingDone && (
                  <span className="ml-0.5 inline-block h-4 w-2 align-middle bg-[#7BC4FA] animate-cursor-blink" />
                )}
                {isTypingDone && (
                  <img
                    id="angela-continue-spinner"
                    src={assetUrl(LOBCORP_ASSETS.logo)}
                    alt="Continue"
                    className="ml-2 inline-block h-5 w-5 align-middle animate-spin"
                    style={{ animationDuration: '3.6s' }}
                  />
                )}
              </p>
            </div>

            {/* Clean Bottom Footer Bar (zero overlap with text or accent stripe) */}
            <div className="flex items-center justify-between border-t border-[#7BC4FA]/20 bg-[#05080D]/80 px-5 py-2.5 font-mono text-[11px] font-bold tracking-[0.12em] uppercase">
              <span className="text-[#9EB7CB]">
                {String(safeLineIndex + 1).padStart(2, '0')} /{' '}
                {String(effectiveLines.length).padStart(2, '0')}
              </span>
              <span id="angela-continue-hint" className="text-[#7BC4FA]">
                {isTypingDone
                  ? isLastPage
                    ? 'TAP TO ENTER ▶'
                    : 'TAP TO CONTINUE ▶'
                  : 'TAP TO COMPLETE'}
              </span>
            </div>

            {/* Thin crisp light-blue bottom trim */}
            <div aria-hidden="true" className="h-1 w-full bg-[#7BC4FA]/85" />
          </div>
        </div>
      ) : (
        /* ================================================================
           DAY 19 BOTTOM TRANSLUCENT DIALOGUE BAR (Desktop / Tablet >= 768px)
           ================================================================ */
        <div
          id="angela-dialogue-bar"
          onClick={handleAdvance}
          className="absolute inset-x-0 bottom-0 z-30 w-full cursor-pointer"
        >
          {/* Clickable SKIP>> button perched just above the angled left nameplate */}
          <div className="relative z-40 ml-6 mb-1.5 inline-block">
            <button
              id="angela-skip-button"
              type="button"
              onClick={handleSkip}
              className="cursor-pointer bg-black/50 px-2.5 py-0.5 font-display text-2xl font-bold tracking-[0.08em] text-[#F5F7FA] uppercase transition-colors hover:bg-[#7BC4FA] hover:text-[#0A0A0A]"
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
                className="h-2.5 w-84 bg-[#7BC4FA] shadow-[0_2px_10px_rgba(123,196,250,0.45)]"
                style={{ transform: 'rotate(-13deg) translateY(8px)' }}
              />

              {/* Angled Speaker Nameplate (ANGELA) */}
              <div
                className="relative z-10 -mt-0.5 w-76 bg-[#05070A] py-1.5 pr-8 pl-12"
                style={{ transform: 'rotate(-13deg) translateY(6px)' }}
              >
                <span
                  id="angela-speaker-name"
                  className="font-display text-2xl font-bold tracking-[0.12em] text-[#FFFFFF] uppercase"
                >
                  {currentLine.speaker}
                </span>
              </div>

              {/* Lower light-blue Lobotomy Corporation / Face the Fear, Make the Future Badge */}
              <div
                className="relative z-10 mt-1 w-72 bg-[#7BC4FA] py-2.5 pr-7 pl-10 text-[#06090D] shadow-[0_4px_18px_rgba(0,0,0,0.7)]"
                style={{
                  transform: 'rotate(-13deg) translateY(-1px)',
                  clipPath: 'polygon(0% 0%, 96% 0%, 92% 100%, 0% 100%)',
                }}
              >
                <div className="font-display text-base font-bold leading-none tracking-[0.06em] uppercase">
                  LOBOTOMY CORPORATION
                </div>
                <div className="mt-1 font-mono text-[9px] font-bold tracking-[0.05em] uppercase">
                  FACE THE FEAR, MAKE THE FUTURE
                </div>
              </div>

              {/* Secondary thin blue bottom accent bar */}
              <div
                className="mt-2 h-2.5 w-52 bg-[#7BC4FA]/85"
                style={{ transform: 'rotate(-13deg)' }}
              />
            </div>

            {/* RIGHT CORNER: Matching Angled Light-Blue & Black Accent Stripes */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -bottom-4 z-10 flex flex-col items-end gap-2.5"
              style={{ transform: 'rotate(-16deg)' }}
            >
              <div className="h-3.5 w-72 bg-[#7BC4FA]" />
              <div className="h-2.5 w-96 border-t-4 border-[#7BC4FA] bg-[#070B10]" />
              <div className="h-2 w-80 bg-[#7BC4FA]/80" />
            </div>

            {/* Dialogue Typewriter Text Area */}
            <div className="relative z-20 mx-auto flex h-full max-w-6xl flex-col justify-between pt-10 pr-28 pb-10 pl-72">
              <p
                id="angela-dialogue-text"
                aria-live="polite"
                className="max-w-3xl font-sans text-xl leading-relaxed font-medium tracking-[0.01em] text-[#F5F7FA] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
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
                  TRANSMISSION {String(safeLineIndex + 1).padStart(2, '0')} /{' '}
                  {String(effectiveLines.length).padStart(2, '0')}
                </span>
                <span id="angela-continue-hint" className="text-[#7BC4FA]">
                  {isTypingDone
                    ? isLastPage
                      ? 'CLICK TO ENTER FACILITY ▶'
                      : 'CLICK TO CONTINUE ▶'
                    : 'CLICK TO COMPLETE LINE'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
