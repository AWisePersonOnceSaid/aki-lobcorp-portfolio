import { useState } from 'react'
import { Eye, Sparkles } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import {
  LOBCORP_ASSETS,
  RISK_STYLES,
  type CommissionTier,
} from '../../data/portfolioData'
import { assetUrl } from '../../utils/assetUrl'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { LaverneCompositePreview } from '../LaverneCompositePreview'
import { QliphothCounterBox } from '../QliphothCounterBox'

interface InformationTeamSectionProps {
  onSelectTier: (tier: CommissionTier) => void
}

/**
 * INFORMATION TEAM (Yesod — Upper Center Asiyah)
 * Displays the 5 Commission Tiers as authentic in-game Containment Units (ZAYIN–ALEPH).
 */
export function InformationTeamSection({ onSelectTier }: InformationTeamSectionProps) {
  const {
    portfolioData,
    unlockedTiers,
    instantView,
    plainMode,
    playSfx,
    dontTouchPhase,
    triggerDontTouchMe,
  } = useFacility()
  const { commissionTiers } = portfolioData
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({})
  const fastUnlock = instantView || plainMode

  const handleUnitClick = (tier: CommissionTier) => {
    playSfx('click')
    onSelectTier(tier)
  }

  return (
    <section
      id="dept-information"
      data-department="information"
      aria-labelledby="information-team-heading"
      className="dept-room-frame relative isolate scroll-mt-32 overflow-hidden border border-[#9D7CF4]/25 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="information" accent="#9D7CF4" />

      <DepartmentHeader
        code="ASIYAH-CENTER // UPPER"
        teamName="INFORMATION TEAM"
        sephirahName="YESOD"
        subtitle="Commission Pricing Containment Units (ZAYIN – ALEPH)"
        portraitSrc={LOBCORP_ASSETS.portraits.yesod}
        accentColor="#9D7CF4"
        hazardClass="hazard-slate"
        rightBadge={fastUnlock ? 'INSTANT UNLOCK' : 'CLICK UNIT TO WORK'}
      />

      <h2 id="information-team-heading" className="sr-only">
        Information Team — Commission Pricing Containment Units
      </h2>

      {/* Containment Units Grid (5 Tiers: ZAYIN, TETH, HE, WAW, ALEPH) */}
      <div className="mb-2">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#F4F39E]">
            <Sparkles className="h-4 w-4 text-[#8E8AC4]" />
            <span className="font-bold tracking-[0.14em] uppercase">
              COMMISSION CONTAINMENT UNITS
            </span>
            <span className="text-[11px] text-[#A9A86D]">
              {fastUnlock
                ? '— Fast Unlock active; click any unit for full pricing & Abnormality Details.'
                : '— Click any unit to run Work inside the Containment Chamber.'}
            </span>
          </div>

          {/* Iconic Lobotomy Corp "Don't Touch Me" (O-05-47) sly ZAYIN button — hidden in Plain Portfolio Mode */}
          {!plainMode && (
            <button
              id="dont-touch-me-button"
              type="button"
              onClick={triggerDontTouchMe}
              title={
                dontTouchPhase === 1
                  ? 'O-05-47 — Seriously, do not press it again.'
                  : dontTouchPhase === 2
                    ? 'O-05-47 — FINAL WARNING. DO NOT TOUCH.'
                    : "O-05-47 // Don't Touch Me (ZAYIN)"
              }
              aria-label="Don't Touch Me (O-05-47)"
              className={`group inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 border-2 bg-[#070706]/95 px-2 py-1 text-left transition-all hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E61E2A] ${
                dontTouchPhase === 2
                  ? 'border-[#E61E2A] shadow-[0_0_16px_rgba(230,30,42,0.55)]'
                  : dontTouchPhase === 1
                    ? 'border-[#F7E82B] shadow-[0_0_12px_rgba(247,232,43,0.35)]'
                    : 'border-[#1EF232] shadow-[0_0_12px_rgba(30,242,50,0.22)] hover:border-[#E61E2A] hover:shadow-[0_0_16px_rgba(230,30,42,0.45)]'
              }`}
            >
              <div className="relative h-9 w-9 shrink-0 overflow-hidden border border-[#2C2C24] bg-black">
                <img
                  src={assetUrl(LOBCORP_ASSETS.dontTouchMe.button)}
                  alt="클릭"
                  draggable={false}
                  className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-110"
                />
              </div>
              <div className="pr-1 leading-tight">
                <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold tracking-[0.12em] uppercase">
                  <span className="text-[#1EF232]">ZAYIN</span>
                  <span className="text-[#8E8D63]">O-05-47</span>
                </div>
                <div className="font-display text-xs font-bold tracking-[0.08em] text-[#FF5964] uppercase group-hover:text-[#F4F39E]">
                  {dontTouchPhase === 2
                    ? "STOP TOUCHING"
                    : dontTouchPhase === 1
                      ? "DON'T..."
                      : "DON'T TOUCH ME"}
                </div>
              </div>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {commissionTiers.map((tier, idx) => {
            const riskStyle = RISK_STYLES[tier.risk]
            const isUnlocked = Boolean(unlockedTiers[tier.id] || (fastUnlock && !tier.locked))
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
                  <div className="px-4 pt-3.5 pb-3.5 sm:px-3.5 sm:pt-3 sm:pb-3">
                    <div className="flex items-center justify-between font-mono text-xs sm:text-[10px]">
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
                    <h3 className="mt-1 font-display text-xl font-bold tracking-[0.06em] text-[#F4F39E] uppercase leading-tight sm:text-lg">
                      {tier.title}
                    </h3>
                    <p className="mt-1.5 font-sans text-sm leading-snug text-[#C8C794] sm:font-mono sm:text-[11px] sm:text-[#A9A86D]">
                      {isUnlocked || isClassified
                        ? tier.description
                        : 'Tap to run Work inside the Containment Chamber and unlock pricing & previews.'}
                    </p>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="flex min-h-[46px] items-center border-t border-[#2A2A22] bg-[#0B0B09] px-4 py-2.5 font-mono text-xs sm:min-h-0 sm:px-3.5 sm:text-[11px]">
                  {isClassified ? (
                    <div className="flex w-full items-center justify-between font-bold text-[#E61E2A]">
                      <span>LOCKED UNIT</span>
                      <span>INSPECT →</span>
                    </div>
                  ) : isUnlocked ? (
                    <div className="w-full space-y-1">
                      <div className="font-bold text-[#1EF232]">{tier.headlinePrice}</div>
                      <div className="flex items-center justify-between text-[11px] text-[#C8C794] sm:text-[10px]">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5 text-[#1EF232] sm:h-3 sm:w-3" />
                          UNLOCKED
                        </span>
                        <span className="group-hover:text-[#F4F39E]">DETAILS →</span>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="flex w-full items-center justify-between font-bold transition-colors"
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
    </section>
  )
}
