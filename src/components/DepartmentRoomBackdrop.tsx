import { useFacility } from '../context/useFacility'
import { LOBCORP_ASSETS, type DepartmentId } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

interface DepartmentRoomBackdropProps {
  department: DepartmentId
  accent: string
}

/**
 * Real Lobotomy Corporation Department Room interior backdrop (Ref 2).
 * Renders the authentic extracted department room PNG at subtle low opacity (~20%,
 * lowered to ~8% in Plain Portfolio Mode) with a dark radial vignette and faint
 * accent rim so the atmosphere feels straight out of the game while keeping all
 * text and controls 100% legible.
 */
export function DepartmentRoomBackdrop({
  department,
  accent,
}: DepartmentRoomBackdropProps) {
  const { plainMode } = useFacility()
  const roomSrc = LOBCORP_ASSETS.rooms[department]

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {/* Real LobCorp department room interior PNG */}
      <img
        src={assetUrl(roomSrc)}
        alt=""
        loading="lazy"
        decoding="async"
        className={`h-full w-full object-cover object-center transition-opacity duration-300 ${
          plainMode ? 'opacity-[0.07] grayscale-[45%]' : 'opacity-[0.22]'
        }`}
      />

      {/* Dark radial vignette preserving legibility across cards & edges */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(8, 8, 7, 0.24) 0%, rgba(8, 8, 7, 0.72) 66%, rgba(7, 7, 6, 0.94) 100%)',
        }}
      />

      {/* Subtle top-edge department accent wash */}
      <div
        className="absolute inset-x-0 top-0 h-24 opacity-[0.14]"
        style={{
          background: `linear-gradient(180deg, ${accent} 0%, transparent 100%)`,
        }}
      />
    </div>
  )
}
