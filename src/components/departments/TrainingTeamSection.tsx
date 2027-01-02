import { useState } from 'react'
import { ArrowDownRight, Check, ClipboardList, Copy, MessageSquare, Palette, Sparkles } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { LOBCORP_ASSETS, type DepartmentId } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { DontTouchMeButton } from '../DontTouchMeButton'

interface TrainingTeamSectionProps {
  onJump: (id: DepartmentId) => void
}

interface OrderStep {
  step: string
  title: string
  detail: string
  accent: string
  icon: typeof ClipboardList
}

const ORDER_STEPS: OrderStep[] = [
  {
    step: '01',
    title: 'Check TOS & Prices',
    detail:
      'Review Safety Team (Netzach) Will/Won’t Draw rules and inspect Information Team (Yesod) containment tiers.',
    accent: '#35C97B',
    icon: ClipboardList,
  },
  {
    step: '02',
    title: 'DM afraid_tostart on Discord with Character Refs',
    detail:
      'Send clear character references, desired tier (ZAYIN–WAW), pose/expression notes, and any background request.',
    accent: '#E68430',
    icon: MessageSquare,
  },
  {
    step: '03',
    title: 'Approve Rough Sketch & Pay via Robux or Discord Nitro',
    detail:
      'Once Aki sends the rough sketch and you approve it, submit payment via Robux Gamepass or Discord Nitro.',
    accent: '#F4F39E',
    icon: Palette,
  },
  {
    step: '04',
    title: 'Receive Finished Art!',
    detail:
      'Get your completed high-res artwork or tweened loop. Remember to credit Sxtx_Sat0 whenever you post it!',
    accent: '#38A8F5',
    icon: Sparkles,
  },
]

/**
 * TRAINING TEAM (Hod — Lower Asiyah Right Branch)
 * Clean 4-step "How to Order" quick guide paired symmetrically beside
 * Safety Team (Netzach — TOS) in Lower Asiyah.
 */
export function TrainingTeamSection({ onJump }: TrainingTeamSectionProps) {
  const { portfolioData, playSfx } = useFacility()
  const [copiedDiscord, setCopiedDiscord] = useState(false)

  const discordSocial = portfolioData.socials.find((s) => Boolean(s.copyValue))
  const discordHandle = discordSocial?.copyValue ?? 'afraid_tostart'

  const handleCopyDiscord = async () => {
    try {
      await navigator.clipboard.writeText(discordHandle)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = discordHandle
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
      } catch {
        // ignore
      }
      document.body.removeChild(textarea)
    }

    playSfx('copySuccess')
    setCopiedDiscord(true)
    window.setTimeout(() => setCopiedDiscord(false), 2200)
  }

  return (
    <section
      id="dept-training"
      data-department="training"
      aria-labelledby="training-team-heading"
      className="dept-room-frame relative isolate flex h-full scroll-mt-32 flex-col overflow-hidden border border-[#E68430]/25 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="training" accent="#E68430" />
      <DepartmentHeader
        code="ASIYAH-EAST // RIGHT BRANCH"
        teamName="TRAINING TEAM"
        sephirahName="HOD"
        subtitle="4-Step Commission Intake Protocol — How to Order"
        portraitSrc={LOBCORP_ASSETS.portraits.hod}
        accentColor="#E68430"
        hazardClass="hazard-amber"
        rightBadge="HOW TO ORDER"
      />

      <h2 id="training-team-heading" className="sr-only">
        Training Team — How to Order Guide
      </h2>

      <div className="terminal-panel relative flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
        <span className="pointer-events-none absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[#E68430]" />
        <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#F4F39E]" />

        {/* 4-Step Vertical Sequence */}
        <ol className="flex flex-1 flex-col justify-between gap-3">
          {ORDER_STEPS.map((item) => {
            const Icon = item.icon
            return (
              <li
                key={item.step}
                className="flex items-start gap-3 border border-[#36281A] bg-[#120E0A] p-3.5 transition-colors hover:border-[#E68430]/75"
              >
                <div
                  className="flex h-9 w-9 shrink-0 flex-col items-center justify-center border font-mono text-xs font-bold"
                  style={{
                    borderColor: item.accent,
                    color: item.accent,
                    backgroundColor: '#0A0907',
                  }}
                >
                  <span>{item.step}</span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: item.accent }} />
                    <h3 className="font-display text-base font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-1 font-mono text-[11px] leading-relaxed text-[#C9C697]">
                    {item.detail}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>

        {/* Bottom Quick Action Bar */}
        <div className="flex flex-col gap-2.5 border-t border-[#36281A] pt-3.5 sm:flex-row">
          <button
            id="training-copy-discord-btn"
            type="button"
            onClick={() => void handleCopyDiscord()}
            className={`clip-chamfer-sm inline-flex flex-1 cursor-pointer items-center justify-center gap-2 px-3.5 py-2.5 font-mono text-xs font-bold tracking-[0.1em] uppercase transition-colors ${
              copiedDiscord
                ? 'bg-[#2AE384] text-[#0A0A0A]'
                : 'bg-[#E68430] text-[#0A0A0A] hover:bg-[#F4F39E]'
            }`}
          >
            {copiedDiscord ? (
              <>
                <Check className="h-4 w-4 stroke-[2.5]" />
                <span>COPIED: {discordHandle}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>COPY DISCORD ({discordHandle})</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('click')
              onJump('extraction')
            }}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center justify-center gap-1.5 border border-[#5C462A] bg-[#16120C] px-3.5 py-2.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#F4F39E] uppercase transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
          >
            <span>ALL SOCIALS</span>
            <ArrowDownRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <DontTouchMeButton department="training" />
    </section>
  )
}
