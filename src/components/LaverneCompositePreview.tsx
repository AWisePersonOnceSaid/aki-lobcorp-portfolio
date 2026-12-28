import { useFacility } from '../context/useFacility'
import { LAVERNE_IDLE_STACK, LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

interface LaverneCompositePreviewProps {
  className?: string
  label?: string
}

/**
 * Renders Aki Sato's real 24-layer Agent Laverne sprite stack in canonical
 * z-order (01_weapon.png -> 20_front_hair.png) as a live specimen preview.
 * Strictly guards Laverne PNG loading to PC viewports (`isPC === true`).
 */
export function LaverneCompositePreview({
  className = 'h-48 w-48',
  label = 'Agent Laverne — 24-layer rigged OC by Aki Sato',
}: LaverneCompositePreviewProps) {
  const { supportsLaverne } = useFacility()

  if (!supportsLaverne) {
    return (
      <div
        role="img"
        aria-label={label}
        className={`relative flex flex-col items-center justify-center border border-[#F4F39E]/30 bg-[#0D100F]/80 p-3 text-center select-none pointer-events-none ${className}`}
      >
        <img
          src={assetUrl(LOBCORP_ASSETS.logo)}
          alt=""
          draggable={false}
          className="h-10 w-10 object-contain opacity-85"
        />
        <span className="mt-1.5 font-mono text-[9px] tracking-[0.14em] text-[#F4F39E]/80 uppercase">
          AGENT LAVERNE // PC RIG
        </span>
      </div>
    )
  }

  return (
    <div
      role="img"
      aria-label={label}
      className={`relative select-none pointer-events-none ${className}`}
    >
      {LAVERNE_IDLE_STACK.map((filename) => (
        <img
          key={filename}
          src={assetUrl(`/assets/laverne/${filename}`)}
          alt=""
          draggable={false}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-contain"
        />
      ))}
    </div>
  )
}
