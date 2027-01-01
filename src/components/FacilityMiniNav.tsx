import { Monitor, Smartphone } from 'lucide-react'
import { useFacility } from '../context/useFacility'
import type { DepartmentId } from '../data/portfolioData'

interface NavDepartment {
  id: DepartmentId
  sephirah: string
  roleLabel: string
  accent: string
  layer: 'ASIYAH' | 'BRIAH' | 'ATZILUTH'
}

const LAYER_GROUPS: {
  layer: 'ASIYAH' | 'BRIAH' | 'ATZILUTH'
  layerAccent: string
  items: NavDepartment[]
}[] = [
  {
    layer: 'ASIYAH',
    layerAccent: '#F4F39E',
    items: [
      { id: 'control', sephirah: 'MALKUTH', roleLabel: 'Profile', accent: '#F4F39E', layer: 'ASIYAH' },
      {
        id: 'information',
        sephirah: 'YESOD',
        roleLabel: 'Pricing',
        accent: '#9D7CF4',
        layer: 'ASIYAH',
      },
      { id: 'safety', sephirah: 'NETZACH', roleLabel: 'TOS', accent: '#35C97B', layer: 'ASIYAH' },
      { id: 'training', sephirah: 'HOD', roleLabel: 'Order', accent: '#E68430', layer: 'ASIYAH' },
    ],
  },
  {
    layer: 'BRIAH',
    layerAccent: '#2AE384',
    items: [
      {
        id: 'central',
        sephirah: 'TIPHERETH',
        roleLabel: 'Gallery',
        accent: '#EAB308',
        layer: 'BRIAH',
      },
      {
        id: 'welfare',
        sephirah: 'CHESED',
        roleLabel: 'Queue',
        accent: '#3B82F6',
        layer: 'BRIAH',
      },
      {
        id: 'disciplinary',
        sephirah: 'GEBURA',
        roleLabel: 'Doodle',
        accent: '#E63946',
        layer: 'BRIAH',
      },
    ],
  },
  {
    layer: 'ATZILUTH',
    layerAccent: '#E2E8F0',
    items: [
      {
        id: 'record',
        sephirah: 'HOKMA',
        roleLabel: 'Comments',
        accent: '#CBD5E1',
        layer: 'ATZILUTH',
      },
      {
        id: 'extraction',
        sephirah: 'BINAH',
        roleLabel: 'Socials',
        accent: '#D4AF37',
        layer: 'ATZILUTH',
      },
    ],
  },
]

interface FacilityMiniNavProps {
  activeDepartment: DepartmentId
  onJump: (id: DepartmentId) => void
}

/**
 * Sticky 3-Layer Sephirot Tree Navigation Bar pinned directly beneath TopHudBar:
 * Asiyah (Malkuth -> Yesod -> Netzach & Hod)
 * | Briah (Tiphereth -> Chesed & Gebura)
 * | Atziluth (Hokma -> Binah).
 */
export function FacilityMiniNav({ activeDepartment, onJump }: FacilityMiniNavProps) {
  const { deviceMode, isPC, playSfx } = useFacility()

  const modeLabel =
    deviceMode === 'desktop'
      ? 'isPC: TRUE'
      : deviceMode === 'tablet'
        ? 'TABLET: LITE'
        : 'isPC: FALSE'

  const modeTitle =
    deviceMode === 'desktop'
      ? 'Desktop PC (>=1024px non-touch) — Full Laverne Rig, Drag & Calibrator'
      : deviceMode === 'tablet'
        ? 'Tablet Landscape (>=768px) — Laverne & Ordeals Lite Touch Mode (drag disabled)'
        : 'Mobile phone (<768px) — Laverne unmounted for clean mobile performance'

  return (
    <nav
      id="facility-mini-nav"
      aria-label="Sephirot 3-Layer Facility Navigation"
      className="fixed inset-x-0 top-14 z-30 border-b border-[#333328] bg-[#0D0D0B]/95 backdrop-blur-xs"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-1.5">
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto sm:gap-1">
          {LAYER_GROUPS.map((group, gIdx) => (
            <div key={group.layer} className="flex shrink-0 items-center gap-1.5 sm:gap-1">
              {gIdx > 0 && (
                <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-[#3A3A2E] sm:h-4" />
              )}
              <span
                className="hidden font-mono text-[9px] font-bold tracking-[0.12em] uppercase 2xl:inline"
                style={{ color: group.layerAccent }}
              >
                {group.layer}
              </span>
              {group.items.map((dept) => {
                const isActive = activeDepartment === dept.id
                return (
                  <button
                    key={dept.id}
                    id={`nav-dept-${dept.id}`}
                    type="button"
                    title={`${dept.layer} // ${dept.sephirah} (${dept.roleLabel})`}
                    onClick={() => {
                      playSfx('click')
                      onJump(dept.id)
                    }}
                    className={`clip-chamfer-sm inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 border px-3 py-1.5 font-mono text-xs font-semibold tracking-[0.04em] uppercase transition-colors sm:min-h-0 sm:gap-1 sm:px-1.5 sm:py-1 sm:text-[10px] xl:px-2 ${
                      isActive
                        ? 'text-[#0A0A0A]'
                        : 'border-[#333328] bg-[#141411] text-[#C8C794] hover:border-[#6C6B4E] hover:text-[#F4F39E]'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: dept.accent,
                            borderColor: dept.accent,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="inline-block h-2 w-2 shrink-0 sm:h-1.5 sm:w-1.5"
                      style={{
                        backgroundColor: isActive ? '#0A0A0A' : dept.accent,
                      }}
                    />
                    <span className="hidden xl:inline">{dept.sephirah}</span>
                    <span
                      className={
                        isActive ? 'font-bold text-[#0A0A0A]/85' : 'text-[#D6D4A6] sm:text-[#9A9975]'
                      }
                    >
                      <span className="hidden xl:inline">· </span>
                      {dept.roleLabel}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        {/* Compact Live 3-Tier Device Mode Telemetry Chip */}
        <div
          id="mininav-ispc-badge"
          data-device-mode={deviceMode}
          title={modeTitle}
          className={`hidden shrink-0 items-center gap-1.5 border px-2 py-1 font-mono text-[10px] font-bold tracking-[0.1em] xl:inline-flex ${
            isPC
              ? 'border-[#5C5B44] bg-[#161611] text-[#F4F39E]'
              : deviceMode === 'tablet'
                ? 'border-[#1EF232]/65 bg-[#1EF232]/12 text-[#1EF232]'
                : 'border-[#E63946]/60 bg-[#E63946]/10 text-[#E63946]'
          }`}
        >
          {isPC ? <Monitor className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
          <span>{modeLabel}</span>
        </div>
      </div>
    </nav>
  )
}
