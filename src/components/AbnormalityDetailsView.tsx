import { useState } from 'react'
import { ArrowLeft, Expand, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react'
import {
  LOBCORP_ASSETS,
  RISK_STYLES,
  WORK_TYPES,
  type CommissionTier,
  type DepartmentId,
  type GalleryItem,
  type PortfolioDataset,
} from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'
import { LaverneCompositePreview } from './LaverneCompositePreview'

interface AbnormalityDetailsViewProps {
  tier: CommissionTier
  portfolioData: PortfolioDataset
  onBackToContainment: () => void
  onClose: () => void
  onOrderClick: (dept: DepartmentId) => void
  onInspectArtwork?: (item: GalleryItem) => void
  playSfx: (kind: 'click') => void
}

/**
 * Authentic Lobotomy Corporation "ABNORMALITY DETAILS" orange/amber dossier
 * modeled directly after Ref 5 (image_4.png):
 * - Top-left angled crimson & pale-yellow L-Corp header banner
 * - Left: ABNORMALITY BASIC INFORMATION card (artwork/specimen, code, risk, E-Box output, work result ranges)
 * - Center-Top: ABNORMALITY MANAGERIAL WORKS (orange hazard header + Managerial Tips 1/2/3)
 * - Center-Bottom: ABNORMALITY WORK FAVOR (pricing options mapped to Work icons)
 * - Right-Top: ABNORMALITY ESCAPE INFORMATION (status, payment protocols, turnaround/revisions)
 * - Right-Bottom: E.G.O WEAPON & E.G.O SUIT deliverable & license cards + Order CTA
 * - Bottom-Right: Angled crimson LEAVE wedge button
 */
export function AbnormalityDetailsView({
  tier,
  portfolioData,
  onBackToContainment,
  onClose,
  onOrderClick,
  onInspectArtwork,
  playSfx,
}: AbnormalityDetailsViewProps) {
  const [brokenImg, setBrokenImg] = useState(false)
  const riskStyle = RISK_STYLES[tier.risk]
  const discordHandle =
    portfolioData.socials.find((s) => Boolean(s.copyValue))?.copyValue ??
    portfolioData.socials[0]?.handle ??
    'afraid_tostart'

  const goodRange = `${tier.goodMin} – ${tier.maxPeBoxes}`
  const normalRange = `${tier.normalMin} – ${Math.max(tier.normalMin, tier.goodMin - 1)}`
  const badRange = `0 – ${Math.max(0, tier.normalMin - 1)}`

  const managerialTips = [
    tier.description,
    `Background protocol: ${tier.background}. ${tier.samplePreviewNote}`,
    `Intake workflow: Send references to ${discordHandle} on Discord, approve the rough sketch, then submit payment via Robux Gamepass or Discord Nitro.`,
  ]

  return (
    <div
      id="abnormality-details-view"
      className="relative overflow-hidden border-2 border-[#FF7A22] bg-[#080706]/98 text-[#FFE4B8] shadow-[0_0_48px_rgba(255,122,34,0.22)]"
    >
      {/* Subtle dark industrial grid texture inside the orange dossier */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #FF7A22 1px, transparent 1px), linear-gradient(to bottom, #FF7A22 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* =====================================================================
          TOP HEADER BAR: Crimson Diagonal Title Tab + Containment Switcher
         ===================================================================== */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#FF7A22] bg-[#120A06] pr-3 sm:pr-4">
        {/* Iconic Ref 5 Crimson Diagonal Emblem + ABNORMALITY DETAILS Banner */}
        <div
          className="flex items-center gap-3 bg-[#9E1622] py-2.5 pr-10 pl-4 shadow-[4px_0_0_#FAF8A0]"
          style={{
            clipPath: 'polygon(0% 0%, 100% 0%, 92% 100%, 0% 100%)',
          }}
        >
          <img
            src={assetUrl(LOBCORP_ASSETS.logo)}
            alt="L-Corp Emblem"
            className="h-8 w-8 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
          />
          <div>
            <div className="font-mono text-[9px] font-bold tracking-[0.22em] text-[#FAF8A0]/85 uppercase">
              ENCYCLOPEDIA // {tier.unitCode}
            </div>
            <h2
              id="containment-modal-title"
              className="font-display text-xl leading-none font-bold tracking-[0.12em] text-[#FAF8A0] uppercase sm:text-2xl"
            >
              ABNORMALITY DETAILS
            </h2>
          </div>
        </div>

        {/* Switch back to Containment Chamber View */}
        <div className="flex items-center gap-2 py-2">
          <button
            id="containment-details-toggle"
            type="button"
            onClick={() => {
              playSfx('click')
              onBackToContainment()
            }}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#FAF8A0]/80 bg-[#1B1910] px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#FAF8A0] uppercase transition-colors hover:bg-[#FAF8A0] hover:text-[#0A0A0A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>CONTAINMENT VIEW</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          3-COLUMN AUTHENTIC ORANGE-BORDERED DOSSIER BODY (Ref 5)
         ===================================================================== */}
      <div className="relative z-10 grid grid-cols-1 gap-3.5 p-3.5 pb-14 lg:grid-cols-12 lg:p-4 lg:pb-12">
        {/* -------------------------------------------------------------------
            LEFT COLUMN (4 cols): ABNORMALITY BASIC INFORMATION
           ------------------------------------------------------------------- */}
        <div className="flex flex-col border-2 border-[#FF7A22]/85 bg-[#0D0A08]/95 lg:col-span-4">
          <div className="border-b border-[#FF7A22]/80 bg-[#261207] px-3 py-1.5 font-display text-sm font-bold tracking-[0.14em] text-[#FF9E4F] uppercase">
            ABNORMALITY BASIC INFORMATION
          </div>

          <div className="flex flex-1 flex-col gap-3 p-3">
            {/* Specimen Portrait / Example Artwork Frame */}
            <div className="relative flex h-44 w-full items-center justify-center overflow-hidden border-2 border-[#FF7A22]/70 bg-[#050504] p-2">
              {tier.example_image_url && !brokenImg ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!onInspectArtwork || !tier.example_image_url) return
                    playSfx('click')
                    onInspectArtwork({
                      id: `tier-example-${tier.id}`,
                      code: tier.unitCode,
                      title: `${tier.title} — Example Artwork`,
                      category: tier.sampleCategory,
                      riskTag: tier.risk,
                      year: '2026',
                      medium: `${tier.risk} Commission Tier // ${tier.background}`,
                      description: tier.description || tier.samplePreviewNote,
                      imageUrl: tier.example_image_url,
                    })
                  }}
                  title="Click to inspect full-size artwork"
                  className="group relative flex h-full w-full cursor-pointer items-center justify-center"
                >
                  <img
                    src={assetUrl(tier.example_image_url)}
                    alt={`${tier.title} example artwork`}
                    onError={() => setBrokenImg(true)}
                    className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                  {onInspectArtwork && (
                    <span className="pointer-events-none absolute right-1 bottom-1 inline-flex items-center gap-1 border border-[#FF7A22]/80 bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FF9E4F] uppercase">
                      <Expand className="h-2.5 w-2.5" />
                      ZOOM
                    </span>
                  )}
                </button>
              ) : tier.useLaverneRigPreview ? (
                <LaverneCompositePreview className="h-36 w-36" label={tier.title} />
              ) : (
                <div className="flex flex-col items-center text-center">
                  <img
                    src={assetUrl(riskStyle.badgeSrc)}
                    alt={tier.risk}
                    className="h-12 w-auto object-contain"
                  />
                  <span className="mt-2 font-mono text-[10px] text-[#C89D72] uppercase">
                    {tier.subtitle}
                  </span>
                </div>
              )}

              {/* Corner Risk Badge */}
              <img
                src={assetUrl(riskStyle.badgeSrc)}
                alt={tier.risk}
                className="pointer-events-none absolute top-1.5 left-1.5 h-6 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              />
            </div>

            {/* Name & Classification Code */}
            <div className="border-y border-[#FF7A22]/40 py-2 text-center">
              <div className="font-display text-2xl leading-tight font-bold tracking-[0.08em] text-[#FAF8A0] uppercase">
                {tier.title}
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold tracking-[0.16em] text-[#FF8C3B] uppercase">
                {tier.unitCode}
              </div>
            </div>

            {/* Key Stat Rows matching Ref 5 Basic Information */}
            <div className="space-y-1.5 font-mono text-xs">
              <div className="flex items-center justify-between border border-[#3E2414] bg-[#140C07] px-2.5 py-1.5">
                <span className="text-[#C89D72] uppercase">RISK LEVEL</span>
                <span className="font-bold tracking-[0.12em]" style={{ color: riskStyle.bg }}>
                  {tier.risk}
                </span>
              </div>
              <div className="flex items-center justify-between border border-[#3E2414] bg-[#140C07] px-2.5 py-1.5">
                <span className="text-[#C89D72] uppercase">E-BOX OUTPUT</span>
                <span className="font-bold text-[#1EF232]">{tier.maxPeBoxes} PE</span>
              </div>
              <div className="flex items-center justify-between border border-[#3E2414] bg-[#140C07] px-2.5 py-1.5">
                <span className="text-[#C89D72] uppercase">CATEGORY</span>
                <span className="font-bold text-[#FAF8A0] uppercase">{tier.sampleCategory}</span>
              </div>
            </div>

            {/* Work Result Threshold Table (Good / Normal / Bad with official icons) */}
            <div className="mt-auto border border-[#FF7A22]/55 bg-[#120B07] p-2.5">
              <div className="mb-1.5 border-b border-[#FF7A22]/30 pb-1 font-mono text-[10px] font-bold tracking-[0.16em] text-[#FF9E4F] uppercase">
                WORK RESULT THRESHOLDS
              </div>
              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#1EF232]">
                    <img src={assetUrl(LOBCORP_ASSETS.ui.workGood)} alt="" className="h-4 w-4" />
                    GOOD
                  </span>
                  <span className="text-[#FAF8A0]">{goodRange}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#F7E82B]">
                    <img src={assetUrl(LOBCORP_ASSETS.ui.workNormal)} alt="" className="h-4 w-4" />
                    NORMAL
                  </span>
                  <span className="text-[#FAF8A0]">{normalRange}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#E61E2A]">
                    <img src={assetUrl(LOBCORP_ASSETS.ui.workBad)} alt="" className="h-4 w-4" />
                    BAD
                  </span>
                  <span className="text-[#FAF8A0]">{badRange}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* -------------------------------------------------------------------
            CENTER COLUMN (4 cols): MANAGERIAL WORKS + WORK FAVOR (PRICING)
           ------------------------------------------------------------------- */}
        <div className="flex flex-col gap-3.5 lg:col-span-4">
          {/* ABNORMALITY MANAGERIAL WORKS */}
          <div className="border-2 border-[#FF7A22]/85 bg-[#0D0A08]/95">
            <div className="h-2.5 w-full hazard-orange opacity-90" />
            <div className="border-y border-[#FF7A22]/80 bg-[#261207] px-3 py-1.5 font-display text-sm font-bold tracking-[0.14em] text-[#FF9E4F] uppercase">
              ABNORMALITY MANAGERIAL WORKS
            </div>

            <div className="space-y-2 p-3">
              {managerialTips.map((tip, idx) => (
                <div
                  key={idx}
                  className="border border-[#4D2A14] bg-[#140C07]/95 p-2.5 font-mono text-[11px] leading-relaxed"
                >
                  <div className="mb-1 text-[10px] font-bold tracking-[0.14em] text-[#FF8C3B] uppercase">
                    &lt;MANAGERIAL TIPS {idx + 1}&gt;
                  </div>
                  <p className="text-[#F4E4C4]">{tip}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ABNORMALITY WORK FAVOR (Pricing Breakdown Grid) */}
          <div className="flex flex-1 flex-col border-2 border-[#FF7A22]/85 bg-[#0D0A08]/95">
            <div className="border-b border-[#FF7A22]/80 bg-[#261207] px-3 py-1.5 font-display text-sm font-bold tracking-[0.14em] text-[#FF9E4F] uppercase">
              ABNORMALITY WORK FAVOR // PRICING
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2 p-3">
              {tier.priceOptions.map((opt, idx) => {
                const workIcon = WORK_TYPES[idx % WORK_TYPES.length]
                return (
                  <div
                    key={opt.label}
                    className="flex items-center justify-between gap-2 border border-[#522D16] bg-[#160D08] px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={assetUrl(workIcon.iconSrc)}
                        alt=""
                        aria-hidden="true"
                        className="h-6 w-6 shrink-0 object-contain"
                      />
                      <span className="truncate font-mono text-xs font-bold text-[#F5D6AA] uppercase">
                        {opt.label}
                      </span>
                    </div>
                    <span className="shrink-0 border border-[#FF7A22]/70 bg-[#2A1508] px-2 py-0.5 font-mono text-xs font-bold text-[#FAF8A0]">
                      {opt.price}
                    </span>
                  </div>
                )
              })}
              <div className="flex items-center justify-between gap-2 border border-[#2C4730] bg-[#0B140C] px-3 py-1.5 font-mono text-[11px]">
                <span className="text-[#8FC696] uppercase">BACKGROUND</span>
                <span className="font-bold text-[#1EF232]">{tier.background}</span>
              </div>
            </div>
          </div>
        </div>

        {/* -------------------------------------------------------------------
            RIGHT COLUMN (4 cols): ESCAPE INFO + E.G.O WEAPON / E.G.O SUIT
           ------------------------------------------------------------------- */}
        <div className="flex flex-col gap-3.5 lg:col-span-4">
          {/* ABNORMALITY ESCAPE INFORMATION (Commission Intake & Payment Summary) */}
          <div className="border-2 border-[#FF7A22]/85 bg-[#0D0A08]/95">
            <div className="border-b border-[#FF7A22]/80 bg-[#261207] px-3 py-1.5 font-display text-sm font-bold tracking-[0.14em] text-[#FF9E4F] uppercase">
              ABNORMALITY ESCAPE INFORMATION
            </div>
            <div className="space-y-2 p-3 font-mono text-[11px]">
              <div className="flex items-center justify-between border border-[#4D2A14] bg-[#140C07] px-2.5 py-1.5">
                <span className="text-[#C89D72] uppercase">COMMISSION STATUS</span>
                <span
                  className={`font-bold uppercase ${
                    portfolioData.profile.status === 'OPEN'
                      ? 'text-[#1EF232]'
                      : portfolioData.profile.status === 'WAITLIST'
                        ? 'text-[#F7E82B]'
                        : 'text-[#E63946]'
                  }`}
                >
                  {portfolioData.profile.status}
                </span>
              </div>
              <div className="border border-[#4D2A14] bg-[#140C07] px-2.5 py-1.5">
                <div className="text-[10px] font-bold text-[#FF8C3B] uppercase">
                  ACCEPTED PAYMENT
                </div>
                <div className="mt-0.5 text-[#FAF8A0]">
                  {portfolioData.termsOfService.paymentMethods.join(' • ')}
                </div>
              </div>
              <div className="border border-[#4D2A14] bg-[#140C07] px-2.5 py-1.5">
                <div className="text-[10px] font-bold text-[#FF8C3B] uppercase">
                  REVISIONS &amp; SKETCH CHECK
                </div>
                <div className="mt-0.5 text-[#E8CFA8]">
                  Free changes during rough sketch stage. Payment due only after sketch approval.
                </div>
              </div>
            </div>
          </div>

          {/* E.G.O WEAPON & E.G.O SUIT DELIVERABLES */}
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {/* E.G.O WEAPON */}
            <div className="flex flex-col justify-between border-2 border-[#FF7A22]/85 bg-[#0D0A08]/95">
              <div className="flex items-center justify-between border-b border-[#FF7A22]/75 bg-[#261207] px-3 py-1 font-display text-xs font-bold tracking-[0.14em] text-[#FF9E4F] uppercase">
                <span>E.G.O WEAPON</span>
                <Sparkles className="h-3.5 w-3.5 text-[#FAF8A0]" />
              </div>
              <div className="p-3 font-mono text-[11px]">
                <div className="font-display text-base font-bold tracking-[0.06em] text-[#FAF8A0] uppercase">
                  {tier.subtitle}
                </div>
                <p className="mt-1 text-[#C89D72]">
                  Delivered as high-resolution PNG / transparent cutout or animation file via Discord.
                </p>
              </div>
            </div>

            {/* E.G.O SUIT */}
            <div className="flex flex-col justify-between border-2 border-[#FF7A22]/85 bg-[#0D0A08]/95">
              <div className="flex items-center justify-between border-b border-[#FF7A22]/75 bg-[#261207] px-3 py-1 font-display text-xs font-bold tracking-[0.14em] text-[#FF9E4F] uppercase">
                <span>E.G.O SUIT</span>
                <ShieldCheck className="h-3.5 w-3.5 text-[#1EF232]" />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-2.5 p-3 font-mono text-[11px]">
                <p className="text-[#C89D72]">
                  Personal / profile usage included. Always credit{' '}
                  <span className="font-bold text-[#FAF8A0]">@Sxtx_Sat0</span>. No AI training.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click')
                    onClose()
                    onOrderClick('extraction')
                  }}
                  className="clip-chamfer-sm inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#FF7A22] px-3 py-2 font-display text-sm font-bold tracking-[0.12em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#FAF8A0]"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>ORDER ({discordHandle})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          BOTTOM-RIGHT ANGLED CRIMSON "LEAVE" WEDGE BUTTON (Ref 5 signature!)
         ===================================================================== */}
      <button
        id="abnormality-leave-button"
        type="button"
        onClick={() => {
          playSfx('click')
          onClose()
        }}
        className="group absolute right-0 bottom-0 z-20 flex h-12 cursor-pointer items-end justify-end bg-[#B01624] pr-5 pb-2 pl-14 font-display text-xl font-bold tracking-[0.16em] text-[#FAF8A0] uppercase transition-colors hover:bg-[#E61E2A] hover:text-white"
        style={{
          clipPath: 'polygon(28% 0%, 100% 0%, 100% 100%, 0% 100%)',
        }}
      >
        LEAVE
      </button>
    </div>
  )
}
