import { useEffect, useState } from 'react'
import { useFacility } from '../context/useFacility'
import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

function resolveAnimatedSrc(path: string, animKey: number): string {
  const resolved = assetUrl(path)
  if (resolved.startsWith('data:')) return resolved
  return `${resolved}?run=${animKey}`
}

/**
 * Full-screen Lobotomy Corporation "Don't Touch Me" (O-05-47) 3-event overlay:
 * - Event 1 (`warning`): Fast Mood-Down WARNING animated WebP (~2.02s, red flash, does NOT reset site)
 * - Event 2 (`allDie`): All Agents Die animated WebP (~3.23s, blood vignette, triggers Laverne death, does NOT reset site)
 * - Event 3 (3-click glass shatter & CRT crash):
 *   - Stage 1 (Click 1): Sharp shake + Stage 1 crack (`pointer-events: none`) with subtle glass refraction
 *   - Stage 2 (Click 2): Stronger shake + Stage 2 heavier crack (`pointer-events: none`)
 *   - Stage 3 (Click 3): Violent shake + Stage 3 full shattered screen while `DontTouchMe.mp3` finishes
 *   - Blackout: Pure pitch black (`z-[99999]`, ~0.4s)
 *   - Crash Screen: CRT power-on flicker -> Upside-down bloodstained Lobotomy Corp screen (`TVstatic.mp3`)
 *   - CRT Off: 2-stage vertical-line -> white center-dot collapse -> cut static -> 0.4s black -> restart
 */
export function DontTouchMeOverlay() {
  const { dontTouchPhase, dontTouchShakeKey, dontTouchAnimKey } = useFacility()
  const [shakeLevel, setShakeLevel] = useState<0 | 1 | 2 | 3>(0)

  // Trigger timed impact screen shake on `#facility-shell-root` whenever a click lands
  useEffect(() => {
    if (dontTouchShakeKey === 0) return
    const level: 0 | 1 | 2 | 3 =
      dontTouchPhase === 1 || dontTouchPhase === 'warning'
        ? 1
        : dontTouchPhase === 2 || dontTouchPhase === 'allDie'
          ? 2
          : dontTouchPhase === 3
            ? 3
            : 0
    if (level === 0) return

    const durationMs = level === 1 ? 340 : level === 2 ? 460 : 780
    const root = document.getElementById('facility-shell-root')
    const cls = `animate-dtm-shake-${level}`

    const startTimer = window.setTimeout(() => {
      setShakeLevel(level)
      if (root) {
        root.classList.remove('animate-dtm-shake-1', 'animate-dtm-shake-2', 'animate-dtm-shake-3')
        // Force reflow so rapid re-clicks restart the shake cleanly
        void root.offsetWidth
        root.classList.add(cls)
      }
    }, 0)

    const endTimer = window.setTimeout(() => {
      setShakeLevel(0)
      if (root) {
        root.classList.remove(cls)
      }
    }, durationMs)

    return () => {
      window.clearTimeout(startTimer)
      window.clearTimeout(endTimer)
      if (root) {
        root.classList.remove(cls)
      }
    }
  }, [dontTouchPhase, dontTouchShakeKey])

  // Hide browser scrollbar during full-screen Stage 3 shatter, blackout, CRT crash, and power-off
  useEffect(() => {
    const isBlockingPhase =
      dontTouchPhase === 3 ||
      dontTouchPhase === 'blackout' ||
      dontTouchPhase === 'crash' ||
      dontTouchPhase === 'crtOff' ||
      dontTouchPhase === 'rebooting'
    if (!isBlockingPhase) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [dontTouchPhase])

  if (dontTouchPhase === 0) return null

  const isWarning = dontTouchPhase === 'warning'
  const isAllDie = dontTouchPhase === 'allDie'
  const isStage1 = dontTouchPhase === 1
  const isStage2 = dontTouchPhase === 2
  const isStage3 = dontTouchPhase === 3
  const isBlackout = dontTouchPhase === 'blackout' || dontTouchPhase === 'rebooting'
  const isCrash = dontTouchPhase === 'crash'
  const isCrtOff = dontTouchPhase === 'crtOff'
  const showCrtMonitor = isCrash || isCrtOff

  const crackSrc = isStage1
    ? LOBCORP_ASSETS.dontTouchMe.glassCrack1
    : isStage2
      ? LOBCORP_ASSETS.dontTouchMe.glassCrack2
      : LOBCORP_ASSETS.dontTouchMe.glassCrack3

  const dispScale = isStage1 ? 4 : isStage2 ? 9 : 18

  return (
    <div
      id="dont-touch-me-overlay"
      data-dtm-phase={String(dontTouchPhase)}
      data-dtm-shake={String(shakeLevel)}
      aria-live="assertive"
      className="fixed inset-0 select-none"
      style={{
        zIndex: isStage1 || isStage2 ? 9000 : 99999,
        pointerEvents: isStage1 || isStage2 || isWarning || isAllDie ? 'none' : 'auto',
      }}
    >
      {/* EVENT 1 — WARNING (Mood Down): Fast full-screen official WebP (2.02s) + 480ms smooth fade-out */}
      {isWarning && (
        <div
          id="dtm-warning-overlay"
          key={`warn-wrap-${dontTouchAnimKey}`}
          className="animate-dtm-warning-fade-out relative flex h-full w-full items-center justify-center overflow-hidden bg-[#1A0305]/28"
        >
          {/* Brief red warning vignette flash */}
          <div
            aria-hidden="true"
            className="animate-dtm-warning-flash pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(230,30,42,0.18) 0%, rgba(230,30,42,0.52) 100%)',
              boxShadow: 'inset 0 0 90px rgba(230,30,42,0.85)',
            }}
          />
          <img
            id="dtm-warning-anim"
            key={`warn-${dontTouchAnimKey}`}
            src={resolveAnimatedSrc(LOBCORP_ASSETS.dontTouchMe.warningAnim, dontTouchAnimKey)}
            alt="WARNING — Facility Mood Down"
            draggable={false}
            className="relative z-10 h-full w-full object-cover"
          />
        </div>
      )}

      {/* EVENT 2 — ALL AGENTS DIE: Moderate-speed official blood-drip WebP full-screen */}
      {isAllDie && (
        <div
          id="dtm-all-die-overlay"
          className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#120204]/32"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              boxShadow: 'inset 0 0 120px rgba(140, 8, 16, 0.85)',
            }}
          />
          <img
            id="dtm-all-die-anim"
            key={`die-${dontTouchAnimKey}`}
            src={resolveAnimatedSrc(LOBCORP_ASSETS.dontTouchMe.allDieAnim, dontTouchAnimKey)}
            alt="All Agents Deceased"
            draggable={false}
            className="relative z-10 h-full w-full object-cover"
          />
        </div>
      )}
      {/* Hidden SVG feDisplacementMap glass-refraction filter powered by real CameraFilterPack_Broken_Screen1 */}
      {(isStage1 || isStage2 || isStage3) && (
        <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden">
          <defs>
            <filter id="dtm-glass-refract" x="-5%" y="-5%" width="110%" height="110%">
              <feImage
                href={assetUrl(LOBCORP_ASSETS.dontTouchMe.displacement)}
                result="dispMap"
                preserveAspectRatio="none"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="dispMap"
                scale={dispScale}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* STAGES 1, 2, 3: Progressive Real Broken-Glass Overlays (IMG_1133 / IMG_1134 / IMG_1135) */}
      {(isStage1 || isStage2 || isStage3) && (
        <div className="relative h-full w-full overflow-hidden">
          {/* Subtle refractive backdrop blur & chromatic tint along impact zone */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backdropFilter: isStage3
                ? 'contrast(1.18) saturate(1.15) blur(0.6px)'
                : isStage2
                  ? 'contrast(1.06)'
                  : 'none',
              background: isStage3
                ? 'radial-gradient(circle at 52% 48%, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.18) 46%, rgba(16,4,6,0.42) 100%)'
                : isStage2
                  ? 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.22) 0%, transparent 55%)'
                  : 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.12) 0%, transparent 45%)',
            }}
          />

          {/* Subtle chromatic-shifted duplicate behind main glass crack for authentic RGB glass edge sheen */}
          <img
            src={assetUrl(crackSrc)}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-fill opacity-55 mix-blend-screen"
            style={{
              transform: isStage3
                ? 'translate(3px, -2px) scale(1.015)'
                : isStage2
                  ? 'translate(2px, -1px) scale(1.006)'
                  : 'translate(1px, 0)',
              filter: 'url(#dtm-glass-refract) hue-rotate(-25deg) saturate(1.8)',
            }}
          />

          {/* Primary real extracted CameraFilterPack_TV_BrokenGlass1 shatter texture */}
          <img
            id="dtm-glass-crack-img"
            src={assetUrl(crackSrc)}
            alt={`Broken screen stage ${dontTouchPhase}`}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-fill"
            style={{
              opacity: isStage1 ? 0.92 : isStage2 ? 0.96 : 1,
              filter: isStage3
                ? 'drop-shadow(0 0 12px rgba(0,0,0,0.95)) contrast(1.12)'
                : 'drop-shadow(0 0 6px rgba(0,0,0,0.85))',
            }}
          />

          {/* Stage 3 faint static tension pulse while DontTouchMe.mp3 voice plays */}
          {isStage3 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 animate-dtm-static-flicker mix-blend-overlay"
              style={{
                background:
                  'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 5px)',
              }}
            />
          )}
        </div>
      )}

      {/* BLACKOUT & BRIEF PRE-REBOOT BLACK CUT (z-index: 99999, blocks all input) */}
      {isBlackout && (
        <div
          id="dtm-blackout-screen"
          className="fixed inset-0 bg-[#000000]"
          aria-label="System blackout"
        />
      )}

      {/* CRASH SCREEN + CRT TV TURN-ON FLICKER & 2-STAGE TURN-OFF COLLAPSE */}
      {showCrtMonitor && (
        <div
          id="dtm-crash-screen"
          className="fixed inset-0 flex items-center justify-center overflow-hidden bg-[#000000] p-2 sm:p-5"
          role="alert"
          aria-label="Lobotomy Corporation System Crash"
        >
          {/* Animated CRT Cathode-Ray Tube Container:
              - On `crash`: plays classic CRT turn-on horizontal line expansion + rapid brightness flickers (~220ms)
              - On `crtOff`: plays 2-stage CRT power-off collapse (vertical squash to white line -> horizontal collapse to center dot -> black) */}
          <div
            id="dtm-crt-tube"
            className={`relative flex h-full max-h-[94vh] w-full max-w-[1440px] items-center justify-center overflow-hidden border-[6px] border-[#1A1512] bg-[#7D7864] shadow-[inset_0_0_90px_rgba(0,0,0,0.88),0_0_40px_rgba(0,0,0,0.95)] will-change-transform ${
              isCrtOff ? 'animate-dtm-crt-off' : 'animate-dtm-crt-on'
            }`}
            style={{
              clipPath:
                'polygon(24px 0, calc(100% - 24px) 0, 100% 24px, 100% calc(100% - 24px), calc(100% - 24px) 100%, 24px 100%, 0 calc(100% - 24px), 0 24px)',
            }}
          >
            {/* Subtle horizontal VHS / aged CRT luminance bands matching IMG_1132 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(25,22,18,0.42) 0%, rgba(160,156,132,0.22) 14%, rgba(72,68,54,0.34) 30%, rgba(176,172,146,0.26) 46%, rgba(88,84,68,0.3) 62%, rgba(154,150,126,0.24) 78%, rgba(44,40,32,0.48) 100%)',
              }}
            />

            {/* Subtle concentric circular watermark behind upside-down Brain-L logo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-[58vmin] w-[58vmin] rounded-full border-[32px] border-[#66614E]/35"
            />

            {/* Main Upside-Down Crash Content (with live CRT horizontal jitter) */}
            <div className="animate-dtm-tv-jitter relative z-20 flex flex-col items-center justify-center px-6 text-center">
              {/* Upside-down weathered crimson tagline & LOBOTOMY CORP header matching IMG_1132 */}
              <div
                className="mb-3 flex flex-col items-center gap-1 select-none sm:mb-5"
                style={{ transform: 'scaleY(-1)' }}
              >
                <div
                  className="font-display text-3xl leading-none font-extrabold tracking-[0.2em] text-[#7D2621]/92 uppercase sm:text-5xl md:text-6xl"
                  style={{ textShadow: '1px 1px 0 rgba(0,0,0,0.45)' }}
                >
                  LOBOTOMY CORP
                </div>
                <div
                  className="font-display text-base leading-none font-bold tracking-[0.22em] text-[#6E231F]/88 uppercase sm:text-2xl md:text-3xl"
                  style={{ textShadow: '1px 1px 0 rgba(0,0,0,0.4)' }}
                >
                  FACE THE FEAR, BUILD THE FUTURE
                </div>
              </div>

              {/* Real Cropped & Flipped Upside-Down Brain-L Logo (`Logo-resources.assets-2082.png`) */}
              <img
                id="dtm-crash-logo"
                src={assetUrl(LOBCORP_ASSETS.dontTouchMe.crashLogoInverted)}
                alt="Inverted Lobotomy Corporation Logo"
                draggable={false}
                className="h-[34vmin] max-h-[340px] w-auto object-contain opacity-92 drop-shadow-[0_4px_14px_rgba(24,14,12,0.55)]"
              />
            </div>

            {/* Clean Border-Free Organic Blood Splatter (Bottom-Left) blended naturally via multiply */}
            <img
              id="dtm-blood-bl"
              src={assetUrl(LOBCORP_ASSETS.dontTouchMe.crashBloodSplatter)}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute bottom-3 left-4 z-25 h-[34vmin] max-h-[290px] w-auto object-contain opacity-88 mix-blend-multiply sm:bottom-5 sm:left-8"
            />

            {/* Clean Border-Free Organic Blood Splatter (Upper-Right) blended naturally via multiply */}
            <img
              id="dtm-blood-ur"
              src={assetUrl(LOBCORP_ASSETS.dontTouchMe.crashBloodSplatter)}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute top-4 right-5 z-25 h-[22vmin] max-h-[190px] w-auto -scale-x-100 rotate-[165deg] object-contain opacity-80 mix-blend-multiply sm:top-6 sm:right-10"
            />

            {/* Real Extracted TV Static Noise Texture (`환상체탈출노이즈_00000`) with animated CRT flicker */}
            <div
              aria-hidden="true"
              className="animate-dtm-static-flicker pointer-events-none absolute -inset-4 z-30 bg-cover bg-center opacity-32 mix-blend-overlay"
              style={{
                backgroundImage: `url("${assetUrl(LOBCORP_ASSETS.dontTouchMe.tvStaticNoise)}")`,
              }}
            />

            {/* Fine CRT Horizontal Scanlines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-35 opacity-65"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(16,14,10,0.44) 0px, rgba(16,14,10,0.44) 2px, transparent 2px, transparent 5px)',
              }}
            />

            {/* Heavy Aged CRT Vignette Frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-40"
              style={{
                boxShadow: 'inset 0 0 110px rgba(0,0,0,0.78), inset 0 0 28px rgba(0,0,0,0.9)',
              }}
            />
          </div>

          {/* CRT Power-On initial bright horizontal phosphor flash line */}
          {isCrash && (
            <div
              aria-hidden="true"
              className="animate-dtm-crt-on-flash pointer-events-none fixed top-1/2 left-1/2 z-50 h-[3px] w-[90%] -translate-x-1/2 -translate-y-1/2 bg-white shadow-[0_0_24px_8px_rgba(255,255,255,0.92)]"
            />
          )}

          {/* CRT Power-Off 2-stage glowing phosphor horizontal line -> piercing center white dot */}
          {isCrtOff && (
            <div
              id="dtm-crt-off-dot"
              aria-hidden="true"
              className="animate-dtm-crt-off-dot pointer-events-none fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
            />
          )}
        </div>
      )}
    </div>
  )
}
