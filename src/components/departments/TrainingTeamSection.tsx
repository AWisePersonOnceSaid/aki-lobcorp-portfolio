import { useState } from 'react'
import {
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  RotateCcw,
  Share2,
} from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'

/**
 * TRAINING TEAM (Contact & Order) + Fan-Made Project Moon Footer Disclaimer
 */
export function TrainingTeamSection() {
  const { portfolioData, playSfx, rebootFacility, isPC, viewport } = useFacility()
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // Safe fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea')
      textarea.value = value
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
    setCopiedId(id)
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current))
    }, 2200)
  }

  return (
    <section
      id="dept-training"
      data-department="training"
      aria-labelledby="training-team-heading"
      className="scroll-mt-32"
    >
      <DepartmentHeader
        code="DEPT-04 // ASIYAH-EAST"
        teamName="TRAINING TEAM"
        sephirahName="HOD"
        subtitle="Commission Order Dispatch, Direct Contact & Social Channels"
        portraitSrc={LOBCORP_ASSETS.portraits.hod}
        accentColor="#E68430"
        hazardClass="hazard-amber"
        rightBadge="DIRECT ORDER"
      />

      <h2 id="training-team-heading" className="sr-only">
        Training Team — Contact and Order Links
      </h2>

      {/* Contact Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {portfolioData.socials.map((social) => {
          const isDiscord = Boolean(social.copyValue)
          const isCopied = copiedId === social.id

          if (isDiscord && social.copyValue) {
            return (
              <div
                key={social.id}
                id="contact-card-discord"
                className="relative flex flex-col justify-between border-2 border-[#E68430] bg-[#16120D] p-4 shadow-[0_0_28px_rgba(230,132,48,0.16)] md:col-span-2 lg:col-span-1"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.12em] text-[#E68430] uppercase">
                      <MessageSquare className="h-4 w-4" />
                      {social.platform}
                    </span>
                  </div>
                  {social.badge && (
                    <div className="mt-2 inline-block whitespace-nowrap bg-[#2AE384] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.08em] text-[#0A0A0A] uppercase">
                      {social.badge}
                    </div>
                  )}

                  <div className="mt-3 font-display text-2xl font-bold tracking-[0.06em] text-[#F4F39E]">
                    {social.handle}
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#C6C58B]">
                    {social.note}
                  </p>
                </div>

                <button
                  id="copy-discord-button"
                  type="button"
                  onClick={() => handleCopy(social.id, social.copyValue!)}
                  className={`clip-chamfer-sm mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 px-3.5 py-2.5 font-mono text-xs font-bold tracking-[0.12em] uppercase transition-colors ${
                    isCopied
                      ? 'bg-[#2AE384] text-[#0A0A0A]'
                      : 'bg-[#F4F39E] text-[#0A0A0A] hover:bg-[#E68430]'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-4 w-4 stroke-[2.5]" />
                      <span>COPIED: {social.copyValue}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>COPY USERNAME</span>
                    </>
                  )}
                </button>
              </div>
            )
          }

          return (
            <a
              key={social.id}
              id={`contact-card-${social.id}`}
              href={social.url ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSfx('click')}
              className="group flex flex-col justify-between border border-[#38382C] bg-[#11110E] p-4 transition-colors hover:border-[#E68430] hover:bg-[#171510] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E68430]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.12em] uppercase"
                    style={{ color: social.accent }}
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {social.platform}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#87865B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F4F39E]" />
                </div>

                <div className="mt-3 font-display text-2xl font-bold tracking-[0.06em] text-[#F4F39E]">
                  {social.handle}
                </div>
                <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#A9A86D]">
                  {social.note}
                </p>
              </div>

              <div className="mt-4 border-t border-[#2A2A22] pt-2.5 font-mono text-[10px] font-bold tracking-[0.14em] text-[#C8C794] uppercase group-hover:text-[#E68430]">
                OPEN CHANNEL →
              </div>
            </a>
          )
        })}
      </div>

      {/* Facility Footer & Project Moon Fan-Made Disclaimer */}
      <footer className="mt-10 border-t-2 border-[#38382C] bg-[#0C0C0A] pt-5">
        <div className="flex flex-col justify-between gap-4 px-1 pb-5 sm:flex-row sm:items-center">
          <div className="space-y-1 font-mono text-[11px]">
            <div className="font-bold tracking-[0.14em] text-[#F4F39E] uppercase">
              AKI SATO PORTFOLIO FACILITY // CREDIT: {portfolioData.profile.creditHandle}
            </div>
            <p className="max-w-2xl leading-relaxed text-[#87865B]">
              Fan-made portfolio interface inspired by{' '}
              <span className="text-[#C8C794]">Lobotomy Corporation</span> by{' '}
              <span className="text-[#F4F39E]">Project Moon</span>. All original character artwork
              and commission pieces belong to Aki Sato; Lobotomy Corporation universe &amp; UI
              inspiration credited to Project Moon.
            </p>
            <div className="pt-1 text-[10px] text-[#6E6D4B]">
              TERMINAL DIAGNOSTIC: isPC = {isPC ? 'TRUE' : 'FALSE'} ({viewport.width}×
              {viewport.height}px) • LAVERNE PAGE DOLL:{' '}
              {isPC ? 'ARMED FOR NEXT PHASE' : 'DISABLED ON NON-PC'}
            </div>
          </div>

          <button
            id="replay-boot-button"
            type="button"
            onClick={rebootFacility}
            className="clip-chamfer-sm inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 border border-[#5C5B44] bg-[#161612] px-4 py-2.5 font-mono text-xs font-semibold tracking-[0.12em] text-[#F4F39E] uppercase transition-colors hover:border-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            REPLAY BOOT SCREEN
          </button>
        </div>

        <div className="h-2.5 w-full hazard-yellow opacity-75" />
      </footer>
    </section>
  )
}
