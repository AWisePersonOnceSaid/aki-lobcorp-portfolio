import { assetUrl } from '../utils/assetUrl'

interface DepartmentHeaderProps {
  code: string
  teamName: string
  sephirahName: string
  subtitle: string
  portraitSrc: string
  accentColor: string
  hazardClass:
    | 'hazard-yellow'
    | 'hazard-slate'
    | 'hazard-green'
    | 'hazard-amber'
    | 'hazard-blue'
    | 'hazard-red'
    | 'hazard-gold'
    | 'hazard-silver'
    | 'hazard-binah'
  rightBadge?: string
}

/**
 * Asiyah-style department header featuring diagonal hazard stripes,
 * angled title tab, and Sephirah director portrait.
 */
export function DepartmentHeader({
  code,
  teamName,
  sephirahName,
  subtitle,
  portraitSrc,
  accentColor,
  hazardClass,
  rightBadge,
}: DepartmentHeaderProps) {
  return (
    <div className="mb-5">
      {/* Top hazard stripe + angled department tab */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex min-w-0 items-end">
          <div
            className={`h-5 w-14 shrink-0 border border-b-0 sm:w-20 ${hazardClass}`}
            style={{ borderColor: accentColor }}
          />
          <div
            className="clip-dept-tab -ml-2 whitespace-nowrap px-4 py-1.5 font-display text-base font-bold tracking-[0.1em] text-[#0A0A0A] uppercase sm:px-6 sm:text-lg"
            style={{ backgroundColor: accentColor }}
          >
            {teamName}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pb-0.5 font-mono text-[10px] tracking-[0.12em] uppercase">
          {rightBadge && (
            <span
              className="whitespace-nowrap border px-2 py-0.5 font-bold"
              style={{ borderColor: accentColor, color: accentColor }}
            >
              {rightBadge}
            </span>
          )}
          <span className="hidden text-[#87865B] sm:inline">{code}</span>
        </div>
      </div>

      {/* Sub-header strip with Sephirah director badge */}
      <div
        className="flex items-center justify-between gap-3 border bg-[#11110E]/95 px-4 py-2.5"
        style={{ borderColor: accentColor }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="h-10 w-10 shrink-0 overflow-hidden border bg-[#0A0A0A]"
            style={{ borderColor: accentColor }}
          >
            <img
              src={assetUrl(portraitSrc)}
              alt={`${sephirahName} — ${teamName} Sephirah`}
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-[10px] tracking-[0.16em] text-[#A9A86D] uppercase">
              SEPHIRAH DIRECTOR // <span style={{ color: accentColor }}>{sephirahName}</span>
            </div>
            <p className="truncate font-mono text-xs text-[#F4F39E]">{subtitle}</p>
          </div>
        </div>

        <div className="hidden items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-[#87865B] uppercase md:flex">
          <span className="inline-block h-2 w-2" style={{ backgroundColor: accentColor }} />
          SECTOR ONLINE
        </div>
      </div>
    </div>
  )
}
