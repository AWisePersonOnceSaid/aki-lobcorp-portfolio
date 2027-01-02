import { useCallback, useEffect, useRef, useState } from 'react'
import { useFacility } from '../context/useFacility'
import { LOBCORP_ASSETS, type DepartmentId } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

interface DontTouchMeButtonProps {
  department: DepartmentId
}

/**
 * Iconic Lobotomy Corporation "Don't Touch Me" (O-05-47) 2-part physical button:
 * - Base box (`dtm_box.png`, 151×184): yellow/black pedestal with shaded circular recess & crossed-out "클릭"
 * - Plunger (`dtm_plunger.png`, 90×77): red cylindrical "BUTTON" seated snugly inside the top circular recess,
 *   clipped to the curved recess boundary so pressing pushes it realistically INTO the box without bleeding
 *   over the front yellow face, then recoils back up with a bouncy spring overshoot.
 *
 * Spawns randomly on 1 of the 9 Sephirah floors per page load/refresh and hides completely in Plain Mode.
 */
export function DontTouchMeButton({ department }: DontTouchMeButtonProps) {
  const { dontTouchFloor, dontTouchPhase, plainMode, triggerDontTouchMe } = useFacility()

  const [isPointerDown, setIsPointerDown] = useState(false)
  const [isClickDepressed, setIsClickDepressed] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const releaseTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (releaseTimerRef.current !== null) {
        window.clearTimeout(releaseTimerRef.current)
      }
    }
  }, [])

  const triggerSpringClick = useCallback(() => {
    if (releaseTimerRef.current !== null) {
      window.clearTimeout(releaseTimerRef.current)
    }
    // Keep depressed long enough for quick clicks/taps/keyboard presses to visibly plunge into the recess
    // before recoiling upward with spring overshoot
    setIsClickDepressed(true)
    releaseTimerRef.current = window.setTimeout(() => {
      setIsClickDepressed(false)
      releaseTimerRef.current = null
    }, 115)
    triggerDontTouchMe()
  }, [triggerDontTouchMe])

  // Strictly hidden when Plain Portfolio Mode is ON or when spawned on another floor
  if (plainMode || dontTouchFloor !== department) {
    return null
  }

  const isDepressed = isPointerDown || isClickDepressed

  const statusTone =
    dontTouchPhase === 2
      ? 'text-[#E61E2A]'
      : dontTouchPhase === 1
        ? 'text-[#F7E82B]'
        : 'text-[#8E8D63] group-hover:text-[#F4F39E]'

  const tooltipTitle =
    dontTouchPhase === 1
      ? 'O-05-47 — Seriously, do not press it again.'
      : dontTouchPhase === 2
        ? 'O-05-47 — FINAL WARNING. DO NOT TOUCH.'
        : "O-05-47 // Don't Touch Me"

  // Plunger transform:
  // - Depressed: slams snappily downward into the shaded circular recess with slight vertical compression
  // - Hovered (resting): subtle tempting upward lift
  // - Resting: flush inside the recess
  const plungerTransform = isDepressed
    ? 'translateY(34%) scaleY(0.91)'
    : isHovered
      ? 'translateY(-5%) scaleY(1.02)'
      : 'translateY(0%) scaleY(1)'

  const plungerTransition = isDepressed
    ? 'transform 75ms cubic-bezier(0.2, 0.9, 0.3, 1), filter 120ms ease'
    : 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1), filter 200ms ease'

  return (
    <div className="mt-3 flex justify-end pr-0.5">
      <button
        id="dont-touch-me-button"
        data-dtm-floor={department}
        data-dtm-depressed={isDepressed ? 'true' : 'false'}
        type="button"
        title={tooltipTitle}
        aria-label="Don't Touch Me (O-05-47)"
        onPointerDown={() => setIsPointerDown(true)}
        onPointerUp={() => setIsPointerDown(false)}
        onPointerLeave={() => {
          setIsPointerDown(false)
          setIsHovered(false)
        }}
        onPointerCancel={() => setIsPointerDown(false)}
        onPointerEnter={() => setIsHovered(true)}
        onClick={triggerSpringClick}
        className="group relative flex cursor-pointer flex-col items-center border-0 bg-transparent p-1 select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E61E2A]"
        style={{ WebkitTapHighlightColor: 'transparent' }}
      >
        {/* 2-Part Composite Physical Button Stage (151 × 232 exact sprite aspect ratio) */}
        <div
          className="relative w-[76px] transition-[filter] duration-200 sm:w-[86px]"
          style={{
            aspectRatio: '151 / 232',
            filter:
              dontTouchPhase === 2
                ? 'drop-shadow(0 0 12px rgba(230, 30, 42, 0.62))'
                : isHovered
                  ? 'drop-shadow(0 0 10px rgba(230, 30, 42, 0.45))'
                  : 'drop-shadow(0 6px 10px rgba(0, 0, 0, 0.7))',
          }}
        >
          {/* LAYER 1: Real Yellow/Black Pedestal Box (`dtm_box.png`, 151×184 placed at y=48..232) */}
          <img
            id="dtm-box-img"
            src={assetUrl(LOBCORP_ASSETS.dontTouchMe.box)}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute left-0 w-full select-none"
            style={{
              top: '20.69%',
              height: '79.31%',
            }}
          />

          {/* LAYER 2: Contact shadow seated inside the shaded top circular recess */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute rounded-full bg-black/55 blur-[2px] transition-opacity duration-150"
            style={{
              left: '21.5%',
              width: '57%',
              top: '28.5%',
              height: '6.8%',
              opacity: isDepressed ? 0.9 : isHovered ? 0.42 : 0.65,
            }}
          />

          {/* LAYER 3: Curved Socket Clip Mask -> Real Red Cylindrical Plunger (`dtm_plunger.png`, 90×77)
              Bottom edge sits at y=79.5/232 (34.27%, i.e. y=31.5px inside the box's shaded oval,
              safely 4.5px above the front yellow lip at y=36px) with elliptical bottom rounding
              matching the cylinder's curved base, and generous top headroom so spring overshoot
              never clips the top of the red plunger. */}
          <div
            id="dtm-plunger-socket"
            className="pointer-events-none absolute overflow-hidden"
            style={{
              left: '20.2%',
              width: '59.6%',
              top: '-12%',
              bottom: '65.73%',
              borderRadius: '0 0 50% 50% / 0 0 8.5% 8.5%',
            }}
          >
            <img
              id="dtm-plunger-img"
              src={assetUrl(LOBCORP_ASSETS.dontTouchMe.plunger)}
              alt="Don't Touch Me Button"
              draggable={false}
              className="pointer-events-none absolute bottom-0 left-0 w-full select-none will-change-transform"
              style={{
                height: '71.76%',
                transformOrigin: 'center bottom',
                transform: plungerTransform,
                transition: plungerTransition,
                filter: isHovered
                  ? 'brightness(1.09) drop-shadow(0 0 5px rgba(255, 65, 65, 0.55))'
                  : 'none',
              }}
            />
          </div>
        </div>

        {/* Subtle unobtrusive O-05-47 floor plate label */}
        <span
          className={`mt-0.5 font-mono text-[9px] font-bold tracking-[0.14em] uppercase transition-colors ${statusTone}`}
        >
          {dontTouchPhase === 2 ? 'DO NOT' : 'O-05-47'}
        </span>
      </button>
    </div>
  )
}
