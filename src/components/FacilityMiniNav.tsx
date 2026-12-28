import { Monitor, Smartphone } from 'lucide-react'
import { useFacility } from '../context/useFacility'
import type { DepartmentId } from '../data/portfolioData'

interface NavDepartment {
  id: DepartmentId
  code: string
  label: string
  shortLabel: string
  accent: string
}

const NAV_DEPARTMENTS: NavDepartment[] = [
  { id: 'control', code: '01', label: 'CONTROL TEAM', shortLabel: 'CONTROL', accent: '#F4F39E' },
  {
    id: 'information',
    code: '02',
    label: 'INFORMATION TEAM',
    shortLabel: 'INFO / PRICES',
    accent: '#8E8AC4',
  },
  { id: 'security', code: '03', label: 'SECURITY TEAM', shortLabel: 'GALLERY', accent: '#35C97B' },
  { id: 'welfare', code: '04', label: 'WELFARE TEAM', shortLabel: 'BULLETIN', accent: '#38A8F5' },
  { id: 'training', code: '05', label: 'TRAINING TEAM', shortLabel: 'CONTACT', accent: '#E68430' },
]

interface FacilityMiniNavProps {
  activeDepartment: DepartmentId
  onJump: (id: DepartmentId) => void
}

/**
 * Sticky industrial sub-navigation bar pinned directly beneath TopHudBar
 * to jump smoothly between the 4 Asiyah Departments.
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
      aria-label="Facility Departments Navigation"
      className="sticky top-14 z-30 border-b border-[#333328] bg-[#0D0D0B]/95 backdrop-blur-xs"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
        <div className="flex flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
          {NAV_DEPARTMENTS.map((dept) => {
            const isActive = activeDepartment === dept.id
            return (
              <button
                key={dept.id}
                id={`nav-dept-${dept.id}`}
                type="button"
                onClick={() => {
                  playSfx('click')
                  onJump(dept.id)
                }}
                className={`clip-chamfer-sm inline-flex shrink-0 cursor-pointer items-center gap-2 border px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors sm:px-3.5 ${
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
                  className="inline-block h-2 w-2 shrink-0"
                  style={{
                    backgroundColor: isActive ? '#0A0A0A' : dept.accent,
                  }}
                />
                <span className="hidden lg:inline">{dept.label}</span>
                <span className="lg:hidden">{dept.shortLabel}</span>
              </button>
            )
          })}
        </div>

        {/* Compact Live 3-Tier Device Mode Telemetry Chip */}
        <div
          id="mininav-ispc-badge"
          data-device-mode={deviceMode}
          title={modeTitle}
          className={`hidden shrink-0 items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.12em] md:inline-flex ${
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
