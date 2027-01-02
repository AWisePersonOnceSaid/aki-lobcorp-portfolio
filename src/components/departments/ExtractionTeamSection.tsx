import { useState } from 'react'
import { Check, Copy, ExternalLink, MessageSquare, Share2 } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { DontTouchMeButton } from '../DontTouchMeButton'

/**
 * EXTRACTION TEAM (Binah — Atziluth Bottom Layer, Black & Gold `#D4AF37`)
 * Houses Direct Contact & Social Links at the very bottom of the facility:
 * Discord (`afraid_tostart` with 1-click Copy + Most Active badge),
 * X (`@Sxtx_Sat0`), TikTok (`@heuhue_.`), and Facebook (`akiakasato`).
 */
export function ExtractionTeamSection() {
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
      id="dept-extraction"
      data-department="extraction"
      aria-labelledby="extraction-team-heading"
      className="dept-room-frame relative isolate scroll-mt-32 overflow-hidden border border-[#D4AF37]/28 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="extraction" accent="#D4AF37" />
      <DepartmentHeader
        code="ATZILUTH-DEPTHS // EXTRACTION"
        teamName="EXTRACTION TEAM"
        sephirahName="BINAH"
        subtitle="Direct Commission Contact & Official Social Channels"
        portraitSrc={LOBCORP_ASSETS.portraits.binah}
        accentColor="#D4AF37"
        hazardClass="hazard-binah"
        rightBadge="CONTACT & SOCIALS"
      />

      <h2 id="extraction-team-heading" className="sr-only">
        Extraction Team — Contact and Social Links
      </h2>

      {/* Contact & Socials 4-Column Responsive Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {portfolioData.socials.map((social) => {
          const isDiscord = Boolean(social.copyValue)
          const isCopied = copiedId === social.id

          if (isDiscord && social.copyValue) {
            return (
              <div
                key={social.id}
                id="contact-card-discord"
                className="relative flex flex-col justify-between border-2 border-[#D4AF37] bg-[#14110A] p-4 shadow-[0_0_28px_rgba(212,175,55,0.16)]"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.12em] text-[#D4AF37] uppercase">
                      <MessageSquare className="h-4 w-4" />
                      {social.platform}
                    </span>
                    {social.badge && (
                      <span className="inline-block whitespace-nowrap bg-[#2AE384] px-2 py-0.5 font-mono text-[9px] font-bold tracking-[0.06em] text-[#0A0A0A] uppercase">
                        {social.badge}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 font-display text-2xl font-bold tracking-[0.06em] text-[#F4E3A1]">
                    {social.handle}
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#C8B87E]">
                    {social.note}
                  </p>
                </div>

                <button
                  id="copy-discord-button"
                  type="button"
                  onClick={() => void handleCopy(social.id, social.copyValue!)}
                  className={`clip-chamfer-sm mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 px-3.5 py-2.5 font-mono text-xs font-bold tracking-[0.12em] uppercase transition-colors ${
                    isCopied
                      ? 'bg-[#2AE384] text-[#0A0A0A]'
                      : 'bg-[#D4AF37] text-[#0A0A0A] hover:bg-[#F4F39E]'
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
              className="group flex flex-col justify-between border border-[#3A311A] bg-[#0E0C08] p-4 transition-colors hover:border-[#D4AF37] hover:bg-[#16120B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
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
                  <ExternalLink className="h-3.5 w-3.5 text-[#8E7D4F] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F4E3A1]" />
                </div>

                <div className="mt-3 font-display text-2xl font-bold tracking-[0.06em] text-[#F4E3A1]">
                  {social.handle}
                </div>
                <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#B3A474]">
                  {social.note}
                </p>
              </div>

              <div className="mt-4 border-t border-[#2E2614] pt-2.5 font-mono text-[10px] font-bold tracking-[0.14em] text-[#C8B87E] uppercase group-hover:text-[#D4AF37]">
                OPEN CHANNEL →
              </div>
            </a>
          )
        })}
      </div>

      <DontTouchMeButton department="extraction" />
    </section>
  )
}
