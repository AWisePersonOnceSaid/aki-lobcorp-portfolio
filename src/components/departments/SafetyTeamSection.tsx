import { CheckCircle2, Coins, ShieldAlert, XCircle } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { DontTouchMeButton } from '../DontTouchMeButton'

/**
 * SAFETY TEAM (Netzach — Lower Asiyah Left Branch)
 * Houses Accepted Payment Protocols (Robux / Discord Nitro), WILL / WON'T DRAW,
 * and General Facility Terms of Service rules.
 */
export function SafetyTeamSection() {
  const { portfolioData } = useFacility()
  const { termsOfService } = portfolioData

  return (
    <section
      id="dept-safety"
      data-department="safety"
      aria-labelledby="safety-team-heading"
      className="dept-room-frame relative isolate flex h-full scroll-mt-32 flex-col overflow-hidden border border-[#35C97B]/25 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="safety" accent="#35C97B" />
      <DepartmentHeader
        code="ASIYAH-WEST // LEFT BRANCH"
        teamName="SAFETY TEAM"
        sephirahName="NETZACH"
        subtitle="Terms of Service, Payment Protocols & Will / Won't Draw"
        portraitSrc={LOBCORP_ASSETS.portraits.netzach}
        accentColor="#35C97B"
        hazardClass="hazard-green"
        rightBadge="TOS & PAYMENTS"
      />

      <h2 id="safety-team-heading" className="sr-only">
        Safety Team — Terms of Service and Payment Methods
      </h2>

      <div className="terminal-panel relative flex flex-1 flex-col gap-4 p-4 sm:p-5">
        <span className="pointer-events-none absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[#35C97B]" />
        <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#F4F39E]" />

        {/* Payment Methods Header Banner */}
        <div className="border border-[#2F4A38] bg-[#0A0E0B] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#223528] pb-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold tracking-[0.12em] text-[#F4F39E] uppercase">
              <Coins className="h-4 w-4 text-[#35C97B]" />
              <span>ACCEPTED PAYMENT PROTOCOLS</span>
            </div>
            <span className="border border-[#E61E2A] bg-[#E61E2A]/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] text-[#E61E2A] uppercase">
              NO BANK / PAYPAL
            </span>
          </div>
          <p className="mt-2 font-mono text-xs leading-relaxed text-[#E4E3B0]">
            {termsOfService.paymentHeadline}
          </p>
        </div>

        {/* WILL DRAW vs WON'T DRAW */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="border border-[#1EF232]/50 bg-[#0B140D] p-3.5">
            <div className="mb-2 flex items-center gap-2 font-display text-base font-bold tracking-[0.1em] text-[#1EF232] uppercase">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>WILL DRAW</span>
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] leading-relaxed text-[#D9F3E4]">
              {termsOfService.willDraw.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 bg-[#1EF232]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-[#E61E2A]/60 bg-[#170B0D] p-3.5">
            <div className="mb-2 flex items-center gap-2 font-display text-base font-bold tracking-[0.1em] text-[#E61E2A] uppercase">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>WON&apos;T DRAW</span>
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] leading-relaxed text-[#F5D3D6]">
              {termsOfService.wontDraw.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 bg-[#E61E2A]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* General Facility Rules */}
        <div className="border-t border-[#26352B] pt-4">
          <div className="mb-2.5 flex items-center gap-2 font-mono text-xs font-bold tracking-[0.12em] text-[#F4F39E] uppercase">
            <ShieldAlert className="h-4 w-4 text-[#35C97B]" />
            <span>GENERAL FACILITY TERMS OF SERVICE</span>
          </div>

          <ol className="space-y-2">
            {termsOfService.generalRules.map((rule) => (
              <li
                key={rule.number}
                className="border border-[#26352B] bg-[#0A0D0B] p-3 font-mono text-[11px]"
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="bg-[#35C97B] px-1.5 py-0.5 text-[10px] font-bold text-[#0A0A0A]">
                    0{rule.number}
                  </span>
                  <span className="font-bold tracking-[0.08em] text-[#F4F39E] uppercase">
                    {rule.title}
                  </span>
                </div>
                <p className="leading-relaxed text-[#C6C58B]">{rule.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <DontTouchMeButton department="safety" />
    </section>
  )
}
