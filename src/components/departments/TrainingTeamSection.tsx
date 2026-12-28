import { useState } from 'react'
import { Check, Copy, ExternalLink, MessageSquare, Share2 } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'

/**
 * TRAINING TEAM (Hod — Lower Asiyah Right Branch)
 * Contact & Social Links (Discord copy-to-clipboard, X, TikTok, Facebook)
 * paired symmetrically beside Safety Team (Netzach) in Lower Asiyah.
 */
export function TrainingTeamSection() {
  const { portfolioData, playSfx } = useFacility()
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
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
      className="flex h-full scroll-mt-32 flex-col"
    >
      <DepartmentHeader
        code="ASIYAH-EAST // RIGHT BRANCH"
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

      {/* Contact Cards Balanced 2-Column Grid inside Right Asiyah Branch */}
      <div className="grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-2">
        {portfolioData.socials.map((social) => {
          const isDiscord = Boolean(social.copyValue)
          const isCopied = copiedId === social.id

          if (isDiscord && social.copyValue) {
            return (
              <div
                key={social.id}
                id="contact-card-discord"
                className="relative flex flex-col justify-between border-2 border-[#E68430] bg-[#16120D] p-4 shadow-[0_0_28px_rgba(230,132,48,0.16)] sm:col-span-2"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.12em] text-[#E68430] uppercase">
                      <MessageSquare className="h-4 w-4" />
                      {social.platform}
                    </span>
                    {social.badge && (
                      <span className="inline-block whitespace-nowrap bg-[#2AE384] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.08em] text-[#0A0A0A] uppercase">
                        {social.badge}
                      </span>
                    )}
                  </div>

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
    </section>
  )
}
