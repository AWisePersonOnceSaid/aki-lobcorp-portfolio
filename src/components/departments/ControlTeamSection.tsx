import { useState } from 'react'
import { ArrowDownRight, ChevronRight, Sparkles } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { LOBCORP_ASSETS, type DepartmentId } from '../../data/portfolioData'
import { assetUrl } from '../../utils/assetUrl'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { DontTouchMeButton } from '../DontTouchMeButton'
import { LaverneCompositePreview } from '../LaverneCompositePreview'

interface ControlTeamSectionProps {
  onJump: (id: DepartmentId) => void
}

/**
 * CONTROL TEAM (About Aki Sato)
 * Styled after the Asiyah Agent Inspector sidebar & Control Team module.
 */
export function ControlTeamSection({ onJump }: ControlTeamSectionProps) {
  const { portfolioData, playSfx, isPC } = useFacility()
  const { profile, angelaWelcome } = portfolioData
  const [briefingIndex, setBriefingIndex] = useState(0)

  const statusConfig =
    profile.status === 'OPEN'
      ? {
          bg: 'bg-[#1FB96A]/15',
          border: 'border-[#2AE384]',
          text: 'text-[#2AE384]',
          dot: 'bg-[#2AE384]',
          shadow: 'shadow-[0_0_20px_rgba(42,227,132,0.32)]',
        }
      : profile.status === 'WAITLIST'
        ? {
            bg: 'bg-[#F4D35E]/15',
            border: 'border-[#F4D35E]',
            text: 'text-[#F4D35E]',
            dot: 'bg-[#F4D35E]',
            shadow: 'shadow-[0_0_18px_rgba(244,211,94,0.28)]',
          }
        : {
            bg: 'bg-[#E63946]/15',
            border: 'border-[#E63946]',
            text: 'text-[#E63946]',
            dot: 'bg-[#E63946]',
            shadow: 'shadow-[0_0_18px_rgba(230,57,70,0.3)]',
          }

  const cycleAngelaLine = () => {
    playSfx('click')
    setBriefingIndex((prev) => (prev + 1) % angelaWelcome.length)
  }

  return (
    <section
      id="dept-control"
      data-department="control"
      aria-labelledby="control-team-heading"
      className="dept-room-frame relative isolate scroll-mt-32 overflow-hidden border border-[#F4F39E]/22 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="control" accent="#F4F39E" />
      <DepartmentHeader
        code="DEPT-01 // ASIYAH-UPPER"
        teamName="CONTROL TEAM"
        sephirahName="MALKUTH"
        subtitle="Artist Dossier, Live Commission Status & Agent Capabilities"
        portraitSrc={LOBCORP_ASSETS.portraits.malkuth}
        accentColor="#F4F39E"
        hazardClass="hazard-yellow"
        rightBadge={`STATUS: ${profile.status}`}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Artist Bio Dossier & Angela Briefing */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          <div className="terminal-panel relative p-5 sm:p-6">
            <span className="pointer-events-none absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[#F4F39E]" />
            <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#E63946]" />

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#2E2E24] pb-4">
              <div>
                <div className="font-mono text-[10px] tracking-[0.2em] text-[#A9A86D] uppercase">
                  REGISTERED DIGITAL ARTIST &amp; ANIMATOR
                </div>
                <h1
                  id="control-team-heading"
                  className="mt-1 font-display text-4xl font-bold tracking-[0.06em] text-[#F4F39E] uppercase sm:text-5xl"
                >
                  {profile.artistName}
                </h1>
                <div className="mt-1 font-mono text-xs text-[#A9A86D]">
                  CREDIT HANDLE: <span className="text-[#F4F39E]">{profile.creditHandle}</span> //{' '}
                  {profile.facilityCode}
                </div>
              </div>

              {/* Glowing Live Commission Status Badge */}
              <div
                id="commission-status-badge"
                className={`border-2 px-4 py-2 text-right ${statusConfig.bg} ${statusConfig.border} ${statusConfig.shadow}`}
              >
                <div className="font-mono text-[10px] tracking-[0.16em] text-[#C8C794] uppercase">
                  COMMISSIONS
                </div>
                <div className={`mt-0.5 flex items-center justify-end gap-2 font-display text-2xl font-bold tracking-[0.1em] ${statusConfig.text}`}>
                  <span className={`inline-block h-2.5 w-2.5 ${statusConfig.dot}`} />
                  {profile.status}
                </div>
              </div>
            </div>

            {/* Real Bio from portfolio_info.txt */}
            <div className="mt-4 border-l-2 border-[#F4F39E] bg-[#0B0B09] px-4 py-3.5">
              <div className="mb-1.5 font-mono text-[10px] tracking-[0.16em] text-[#87865B] uppercase">
                AGENT TRANSMISSION // BIO
              </div>
              <p className="font-sans text-[15px] leading-relaxed text-[#F4F39E]/95 sm:text-base">
                &ldquo;{profile.bio}&rdquo;
              </p>
            </div>

            {/* Status Note & Quick Navigation CTAs */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 font-mono text-sm text-[#2AE384] sm:text-xs">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{profile.statusNote}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click')
                    onJump('information')
                  }}
                  className="clip-chamfer-sm inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-1.5 bg-[#F4F39E] px-4 py-2.5 font-display text-sm font-bold tracking-[0.12em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#E63946] sm:min-h-0 sm:flex-none sm:py-2"
                >
                  <span>VIEW PRICING &amp; TOS</span>
                  <ArrowDownRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click')
                    onJump('extraction')
                  }}
                  className="clip-chamfer-sm inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#5C5B44] bg-[#161612] px-4 py-2.5 font-mono text-xs font-semibold tracking-[0.1em] text-[#F4F39E] uppercase transition-colors hover:border-[#F4F39E] sm:min-h-0 sm:flex-none sm:py-2"
                >
                  <span>ORDER ON DISCORD</span>
                </button>
              </div>
            </div>
          </div>

          {/* Angela Interactive Welcome Briefing Strip */}
          <div className="terminal-panel p-4 sm:p-5">
            <div className="mb-2.5 flex items-center justify-between border-b border-[#2E2E24] pb-2 font-mono text-[10px] uppercase">
              <span className="font-bold tracking-[0.16em] text-[#F4F39E]">
                AI SECRETARY // ANGELA BRIEFING ({briefingIndex + 1}/{angelaWelcome.length})
              </span>
              <button
                type="button"
                onClick={cycleAngelaLine}
                className="inline-flex cursor-pointer items-center gap-1 border border-[#4A4936] bg-[#171713] px-2 py-0.5 text-[10px] font-bold text-[#F4F39E] transition-colors hover:border-[#F4F39E]"
              >
                NEXT LINE
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            <div className="flex items-start gap-4">
              <div className="h-18 w-18 shrink-0 overflow-hidden border border-[#5C5B44] bg-[#0A0A0A]">
                <img
                  src={assetUrl(LOBCORP_ASSETS.angelaPortrait)}
                  alt="Angela — AI Secretary"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <p className="font-mono text-xs leading-relaxed text-[#E4E3B0] sm:text-[13px]">
                &ldquo;{angelaWelcome[briefingIndex]}&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Asiyah Agent Inspector Card */}
        <aside
          id="agent-inspector-card"
          aria-label="Agent Aki Sato Inspector"
          className="flex flex-col border-2 border-[#E68430] bg-[#0D0D0B] shadow-[0_12px_36px_rgba(0,0,0,0.72)] lg:col-span-5"
        >
          {/* Inspector Top Amber Hazard Bar */}
          <div className="h-3.5 w-full hazard-amber" />
          <div className="flex items-center justify-between border-b border-[#E68430]/60 bg-[#17120C] px-4 py-2 font-mono text-xs uppercase">
            <span className="font-bold tracking-[0.14em] text-[#F4F39E]">
              AGENT INSPECTOR // AKI
            </span>
            <span className="font-bold text-[#E68430]">CLASS: ARTIST</span>
          </div>

          {/* Portrait + Equipment / Status Grid (echoing Viktor sidebar in Asiyah screenshot) */}
          <div className="grid grid-cols-12 border-b border-[#333328]">
            <div className="col-span-5 flex flex-col items-center justify-center border-r border-[#333328] bg-[#090908] p-3">
              <LaverneCompositePreview
                className="h-36 w-36"
                label="Agent Laverne OC Avatar Preview"
              />
              <span className="mt-1 font-mono text-[9px] tracking-[0.12em] text-[#87865B] uppercase">
                OC UNIT: LAVERNE
              </span>
            </div>

            <div className="col-span-7 flex flex-col divide-y divide-[#2E2E24] font-mono text-[11px]">
              <div className="flex-1 bg-[#1B1012] p-3">
                <div className="flex items-center justify-between text-[10px] text-[#E63946]">
                  <span className="font-bold">E.G.O TOOL</span>
                  <span>2D / RIG</span>
                </div>
                <div className="mt-1 font-display text-base font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                  STYLUS &amp; TWEEN RIG
                </div>
                <div className="mt-0.5 text-[10px] text-[#C8C794]">
                  Sketches • Chibis • Loops
                </div>
              </div>

              <div className="flex-1 bg-[#0E181B] p-3">
                <div className="flex items-center justify-between text-[10px] text-[#38A8F5]">
                  <span className="font-bold">PAYMENT PROTOCOL</span>
                  <span>ACTIVE</span>
                </div>
                <div className="mt-1 font-display text-base font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                  ROBUX / DISCORD NITRO
                </div>
                <div className="mt-0.5 text-[10px] text-[#C8C794]">
                  Pay after rough sketch OK
                </div>
              </div>
            </div>
          </div>

          {/* Quick Stats Bars (Fortitude/Prudence/Temperance style -> 2D Art, Tweening, 3D In-Progress) */}
          <div className="flex-1 space-y-3.5 p-4">
            <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] text-[#E68430] uppercase">
              <span>AGENT CAPABILITY METRICS</span>
              <span>isPC: {isPC ? 'TRUE' : 'FALSE'}</span>
            </div>

            {profile.stats.map((stat) => (
              <div key={stat.id} className="border border-[#2D2D24] bg-[#11110E] p-3">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="font-bold tracking-[0.08em] uppercase" style={{ color: stat.accent }}>
                    {stat.label}
                  </span>
                  <span className="font-bold text-[#F4F39E]">
                    {stat.grade} <span className="text-[#87865B]">({stat.level}%)</span>
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full border border-[#38382C] bg-[#070706] p-0.5">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${stat.level}%`,
                      backgroundColor: stat.accent,
                    }}
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] leading-snug text-[#A9A86D]">
                  {stat.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Inspector Bottom Amber Hazard Bar */}
          <div className="h-3.5 w-full hazard-amber" />
        </aside>
      </div>

      <DontTouchMeButton department="control" />
    </section>
  )
}
