import { useState } from 'react'
import {
  CheckCircle2,
  Coins,
  Eye,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import {
  LOBCORP_ASSETS,
  RISK_STYLES,
  type CommissionTier,
} from '../../data/portfolioData'
import { assetUrl } from '../../utils/assetUrl'
import { DepartmentHeader } from '../DepartmentHeader'
import { LaverneCompositePreview } from '../LaverneCompositePreview'
import { QliphothCounterBox } from '../QliphothCounterBox'

interface InformationTeamSectionProps {
  onSelectTier: (tier: CommissionTier) => void
}

/**
 * INFORMATION TEAM (Pricing & TOS)
 * Displays the 5 Commission Tiers as authentic in-game Containment Units using
 * real isolate_room interiors, yellow-outlined containment frames, official
 * Risk Level badges, and centered Qliphoth counter boxes, alongside the full
 * Terms of Service & Payment Methods terminal dossier.
 */
export function InformationTeamSection({ onSelectTier }: InformationTeamSectionProps) {
  const { portfolioData, unlockedTiers, instantView, playSfx } = useFacility()
  const { commissionTiers, termsOfService } = portfolioData
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({})

  const handleUnitClick = (tier: CommissionTier) => {
    playSfx('click')
    onSelectTier(tier)
  }

  return (
    <section
      id="dept-information"
      data-department="information"
      aria-labelledby="information-team-heading"
      className="scroll-mt-32"
    >
      <DepartmentHeader
        code="DEPT-02 // ASIYAH-CENTER"
        teamName="INFORMATION TEAM"
        sephirahName="YESOD"
        subtitle="Commission Tier Containment Units (ZAYIN–ALEPH) & Terms of Service"
        portraitSrc={LOBCORP_ASSETS.portraits.yesod}
        accentColor="#8E8AC4"
        hazardClass="hazard-slate"
        rightBadge={instantView ? 'INSTANT UNLOCK' : 'CLICK UNIT TO WORK'}
      />

      <h2 id="information-team-heading" className="sr-only">
        Information Team — Commission Pricing and Terms of Service
      </h2>

      {/* Containment Units Grid (5 Tiers: ZAYIN, TETH, HE, WAW, ALEPH) */}
      <div className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <div className="flex items-center gap-2 text-[#F4F39E]">
            <Sparkles className="h-4 w-4 text-[#8E8AC4]" />
            <span className="font-bold tracking-[0.14em] uppercase">
              COMMISSION CONTAINMENT UNITS
            </span>
          </div>
          <span className="text-[11px] text-[#A9A86D]">
            {instantView
              ? 'Instant View active — click any unit to open full pricing immediately.'
              : 'Click any unit to run Work inside the Containment Chamber and unlock pricing.'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {commissionTiers.map((tier, idx) => {
            const riskStyle = RISK_STYLES[tier.risk]
            const isUnlocked = Boolean(unlockedTiers[tier.id] || (instantView && !tier.locked))
            const isClassified = Boolean(tier.locked)
            const roomSrc =
              LOBCORP_ASSETS.ui.isolateRooms[idx % LOBCORP_ASSETS.ui.isolateRooms.length]
            const exampleUrl =
              tier.example_image_url && !brokenUrls[tier.example_image_url]
                ? tier.example_image_url
                : null

            return (
              <button
                key={tier.id}
                id={`containment-unit-${tier.risk.toLowerCase()}`}
                type="button"
                onClick={() => handleUnitClick(tier)}
                className="group relative flex cursor-pointer flex-col justify-between border-2 bg-[#0D0D0B]/95 text-left transition-all hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F39E]"
                style={{
                  borderColor: isUnlocked ? '#1EF232' : riskStyle.border,
                  boxShadow: `0 0 22px ${isUnlocked ? 'rgba(30,242,50,0.18)' : riskStyle.glow}`,
                }}
              >
                <div>
                  {/* Authentic In-Game Mini Containment Box Viewport (1100:756 frame ratio) */}
                  <div className="relative mx-1.5 mt-2 aspect-[1100/756] w-[calc(100%-0.75rem)] overflow-visible bg-[#060605]">
                    {/* Real In-Game Room Interior tucked neatly inside the frame cutout */}
                    <div
                      className="absolute overflow-hidden bg-[#0A0C0A]"
                      style={{
                        left: '19.5%',
                        right: '7.5%',
                        top: '26%',
                        bottom: '8.5%',
                      }}
                    >
                      <img
                        src={assetUrl(roomSrc)}
                        alt=""
                        aria-hidden="true"
                        className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                          isClassified ? 'brightness-35 saturate-50' : 'brightness-75'
                        }`}
                      />
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: isClassified
                            ? 'radial-gradient(circle at center, rgba(230,30,42,0.34) 0%, rgba(0,0,0,0.65) 100%)'
                            : 'linear-gradient(180deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.42) 100%)',
                        }}
                      />

                      {/* Subject inside the room */}
                      <div className="absolute inset-0 flex items-center justify-center p-1.5">
                        {isClassified ? (
                          <img
                            src={assetUrl(LOBCORP_ASSETS.ui.lockIcon)}
                            alt="Classified Lock"
                            className="h-12 w-auto object-contain drop-shadow-[0_0_12px_rgba(230,30,42,0.9)]"
                          />
                        ) : exampleUrl ? (
                          <img
                            src={assetUrl(exampleUrl)}
                            alt={`${tier.title} example artwork`}
                            loading="lazy"
                            decoding="async"
                            onError={() =>
                              setBrokenUrls((prev) => ({ ...prev, [exampleUrl]: true }))
                            }
                            className="h-[90%] w-[90%] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)] transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : tier.useLaverneRigPreview ? (
                          <LaverneCompositePreview
                            className="h-24 w-24 translate-y-1 drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
                            label={tier.title}
                          />
                        ) : (
                          <img
                            src={assetUrl(riskStyle.badgeSrc)}
                            alt=""
                            aria-hidden="true"
                            className="h-9 w-auto object-contain opacity-90 drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                          />
                        )}
                      </div>
                    </div>

                    {/* Real Yellow-Outlined Mechanical Containment Chassis */}
                    <img
                      src={assetUrl(LOBCORP_ASSETS.ui.containmentFrameYellow)}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill"
                    />

                    {/* Top Beam Hazard Title Strip sitting strictly INSIDE the sloped top beam */}
                    <div
                      className="pointer-events-none absolute z-20 flex flex-col justify-between overflow-hidden"
                      style={{
                        left: '21.5%',
                        right: '24%',
                        top: '12.2%',
                        height: '13.4%',
                        transform: 'rotate(1.1deg)',
                      }}
                    >
                      <div className="h-[3px] w-full hazard-yellow opacity-95" />
                      <div className="flex flex-1 items-center justify-center bg-[#201F1B] px-1">
                        <span className="truncate font-mono text-[9px] font-bold tracking-[0.12em] text-[#F4F39E]">
                          {tier.unitCode}
                        </span>
                      </div>
                      <div className="h-[3px] w-full hazard-yellow opacity-95" />
                    </div>

                    {/* Left Pillar Miniature PE/NE Tube inside frame pillar */}
                    <div
                      className="pointer-events-none absolute z-20 flex flex-col justify-between bg-[#090A09] px-[2px] py-[2px]"
                      style={{
                        left: '10.6%',
                        width: '8.6%',
                        top: '28.5%',
                        bottom: '12%',
                      }}
                    >
                      {Array.from({ length: 5 }).map((_, i) => (
                        <img
                          key={i}
                          src={assetUrl(
                            isClassified
                              ? i === 0
                                ? LOBCORP_ASSETS.ui.neBoxRed
                                : LOBCORP_ASSETS.ui.peCellEmpty
                              : isUnlocked
                                ? LOBCORP_ASSETS.ui.peBoxGreen
                                : LOBCORP_ASSETS.ui.peCellEmpty,
                          )}
                          alt=""
                          aria-hidden="true"
                          className="mx-auto h-[17%] w-full object-contain"
                        />
                      ))}
                    </div>

                    {/* Top-Left Official Risk Badge fitted snugly inside the top-left frame ear */}
                    <img
                      src={assetUrl(riskStyle.badgeSrc)}
                      alt={`${tier.risk} Risk Classification`}
                      className="pointer-events-none absolute z-30 w-[12.2%] object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.95)] transition-transform duration-200 group-hover:scale-105"
                      style={{
                        left: '2.1%',
                        top: '2.4%',
                        transform: 'rotate(2deg)',
                      }}
                    />

                    {/* Top-Right Official Enkephalin/Qliphoth Pedestal nested onto the right frame shoulder */}
                    <div
                      className="pointer-events-none absolute z-30 w-[25%]"
                      style={{
                        right: '2.5%',
                        top: '3.5%',
                      }}
                    >
                      <QliphothCounterBox
                        value={isClassified ? '0' : tier.maxPeBoxes}
                        className="w-full"
                        textClassName="text-[10px]"
                        title={`Max ${tier.maxPeBoxes} PE-Boxes`}
                      />
                    </div>
                  </div>

                  {/* Unit Title & Description */}
                  <div className="px-3.5 pt-3 pb-3">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span
                        className="font-bold tracking-[0.12em] uppercase"
                        style={{ color: riskStyle.border }}
                      >
                        [{tier.risk}]
                      </span>
                      <span className="text-[#A9A86D]">
                        {isClassified ? 'SEALED' : `MAX ${tier.maxPeBoxes} PE`}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold tracking-[0.06em] text-[#F4F39E] uppercase leading-tight">
                      {tier.title}
                    </h3>
                    <p className="mt-1.5 font-mono text-[11px] leading-snug text-[#A9A86D]">
                      {isUnlocked || isClassified
                        ? tier.description
                        : 'Initiate Work order to roll PE/NE-Boxes and unlock pricing & previews.'}
                    </p>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="border-t border-[#2A2A22] bg-[#0B0B09] px-3.5 py-2.5 font-mono text-[11px]">
                  {isClassified ? (
                    <div className="flex items-center justify-between font-bold text-[#E61E2A]">
                      <span>LOCKED UNIT</span>
                      <span>INSPECT →</span>
                    </div>
                  ) : isUnlocked ? (
                    <div className="space-y-1">
                      <div className="font-bold text-[#1EF232]">{tier.headlinePrice}</div>
                      <div className="flex items-center justify-between text-[10px] text-[#C8C794]">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3 w-3 text-[#1EF232]" />
                          UNLOCKED
                        </span>
                        <span className="group-hover:text-[#F4F39E]">DETAILS →</span>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="flex items-center justify-between font-bold transition-colors"
                      style={{ color: riskStyle.border }}
                    >
                      <span>INITIATE WORK</span>
                      <span>+PE →</span>
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Terms of Service & Payment Methods Terminal Panel */}
      <div className="terminal-panel relative p-5 sm:p-6">
        <span className="pointer-events-none absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[#8E8AC4]" />
        <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#F4F39E]" />

        {/* Payment Methods Header Banner */}
        <div className="border border-[#4A4936] bg-[#0B0B09] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-2.5">
            <div className="flex items-center gap-2 font-mono text-xs font-bold tracking-[0.14em] text-[#F4F39E] uppercase">
              <Coins className="h-4 w-4 text-[#F4F39E]" />
              <span>ACCEPTED PAYMENT PROTOCOLS</span>
            </div>
            <span className="border border-[#E61E2A] bg-[#E61E2A]/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#E61E2A] uppercase">
              NO BANK / PAYPAL FOR NOW
            </span>
          </div>
          <p className="mt-2.5 font-mono text-xs leading-relaxed text-[#E4E3B0] sm:text-[13px]">
            {termsOfService.paymentHeadline}
          </p>
        </div>

        {/* WILL DRAW vs WON'T DRAW */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="border border-[#1EF232]/50 bg-[#0B140D] p-4">
            <div className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold tracking-[0.1em] text-[#1EF232] uppercase">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>WILL DRAW</span>
            </div>
            <ul className="space-y-2 font-mono text-xs leading-relaxed text-[#D9F3E4]">
              {termsOfService.willDraw.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 bg-[#1EF232]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-[#E61E2A]/60 bg-[#170B0D] p-4">
            <div className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold tracking-[0.1em] text-[#E61E2A] uppercase">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>WON&apos;T DRAW</span>
            </div>
            <ul className="space-y-2 font-mono text-xs leading-relaxed text-[#F5D3D6]">
              {termsOfService.wontDraw.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 bg-[#E61E2A]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* General Rules 1–5 */}
        <div className="mt-5 border-t border-[#2E2E24] pt-5">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs font-bold tracking-[0.14em] text-[#F4F39E] uppercase">
            <ShieldAlert className="h-4 w-4 text-[#E61E2A]" />
            <span>GENERAL FACILITY TERMS OF SERVICE</span>
          </div>

          <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {termsOfService.generalRules.map((rule) => (
              <li
                key={rule.number}
                className="border border-[#2D2D24] bg-[#0B0B09] p-3.5 font-mono text-xs"
              >
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="bg-[#8E8AC4] px-1.5 py-0.5 text-[10px] font-bold text-[#0A0A0A]">
                    0{rule.number}
                  </span>
                  <span className="font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
                    {rule.title}
                  </span>
                </div>
                <p className="leading-relaxed text-[#C6C58B]">{rule.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
