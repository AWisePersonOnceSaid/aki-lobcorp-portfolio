import { AlertTriangle } from 'lucide-react'
import { LobCorpEmblem } from './LobCorpEmblem'

interface OrientationGateProps {
  viewport: {
    width: number
    height: number
  }
}

/**
 * Full-screen Lobotomy Corporation containment overlay blocking mobile/touch
 * visitors while in portrait orientation until they rotate horizontally.
 */
export function OrientationGate({ viewport }: OrientationGateProps) {
  return (
    <div
      id="orientation-gate-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="orientation-gate-title"
      aria-describedby="orientation-gate-desc"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0A0A0A] text-[#F4F39E] overflow-hidden select-none"
    >
      {/* Subtle CRT scanlines + vignette */}
      <div className="pointer-events-none fixed inset-0 crt-scanlines opacity-80" />
      <div className="pointer-events-none fixed inset-0 facility-vignette" />

      {/* Top Crimson Hazard Strip */}
      <div className="relative z-10 w-full border-b-2 border-[#E63946]">
        <div className="h-5 w-full hazard-red hazard-scroll" />
        <div className="flex items-center justify-between bg-[#E63946] px-4 py-1.5 text-[#0A0A0A] font-mono text-[11px] font-bold tracking-[0.14em] uppercase">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
            DISPLAY PROTOCOL ALERT
          </span>
          <span>ERR::PORTRAIT_LOCK</span>
        </div>
      </div>

      {/* Main Centered Warning Unit */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-6 text-center">
        <div className="w-full max-w-sm border-2 border-[#E63946] bg-[#11110E] p-5 shadow-[0_0_40px_rgba(230,57,70,0.16)] relative">
          {/* Corner Crosshairs */}
          <span className="absolute -top-1.5 -left-1.5 h-3 w-3 border-t-2 border-l-2 border-[#F4F39E]" />
          <span className="absolute -top-1.5 -right-1.5 h-3 w-3 border-t-2 border-r-2 border-[#F4F39E]" />
          <span className="absolute -bottom-1.5 -left-1.5 h-3 w-3 border-b-2 border-l-2 border-[#F4F39E]" />
          <span className="absolute -bottom-1.5 -right-1.5 h-3 w-3 border-b-2 border-r-2 border-[#F4F39E]" />

          {/* Header tag */}
          <div className="mb-4 flex items-center justify-between border-b border-[#333328] pb-2.5">
            <div className="flex items-center gap-2">
              <LobCorpEmblem size={24} />
              <span className="font-mono text-[10px] tracking-[0.16em] text-[#A9A86D] uppercase">
                L-CORP // AKI SATO
              </span>
            </div>
            <span className="bg-[#E63946] px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-[#0A0A0A] uppercase">
              HOLD
            </span>
          </div>

          {/* Crisp Animated Rotate-Phone Graphic */}
          <div className="my-5 flex items-center justify-center">
            <div className="relative flex h-36 w-36 items-center justify-center border border-[#38382C] bg-[#0A0A0A]">
              {/* Target landscape ghost outline */}
              <svg
                viewBox="0 0 140 140"
                className="h-32 w-32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                {/* Landscape target wireframe dashed */}
                <rect
                  x="22"
                  y="44"
                  width="96"
                  height="52"
                  stroke="#E63946"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />

                {/* Curved directional rotation arrows */}
                <path
                  d="M28 36C36 22 52 15 68 17"
                  stroke="#E63946"
                  strokeWidth="2.2"
                  className="animate-arrow-pulse"
                />
                <polygon
                  points="22,38 33,38 26,28"
                  fill="#E63946"
                  className="animate-arrow-pulse"
                />

                <path
                  d="M112 104C104 118 88 125 72 123"
                  stroke="#F4F39E"
                  strokeWidth="2.2"
                  className="animate-arrow-pulse"
                />
                <polygon
                  points="118,102 107,102 114,112"
                  fill="#F4F39E"
                  className="animate-arrow-pulse"
                />

                {/* Animated rotating mobile terminal */}
                <g className="animate-phone-rotate">
                  {/* Outer phone chassis */}
                  <rect
                    x="47"
                    y="26"
                    width="46"
                    height="88"
                    fill="#141411"
                    stroke="#F4F39E"
                    strokeWidth="2.5"
                  />
                  {/* Screen viewport */}
                  <rect
                    x="52"
                    y="35"
                    width="36"
                    height="66"
                    fill="#0A0A0A"
                    stroke="#5C5B44"
                    strokeWidth="1.2"
                  />
                  {/* Terminal bars inside screen */}
                  <rect x="56" y="41" width="28" height="4" fill="#E63946" />
                  <rect x="56" y="50" width="20" height="2.5" fill="#F4F39E" fillOpacity="0.85" />
                  <rect x="56" y="56" width="26" height="2.5" fill="#F4F39E" fillOpacity="0.5" />
                  <rect x="56" y="62" width="16" height="2.5" fill="#F4F39E" fillOpacity="0.5" />
                  {/* Small L-corp mark inside phone screen */}
                  <circle cx="70" cy="82" r="8" stroke="#E63946" strokeWidth="1.8" />
                  <path d="M68 78V86H74" stroke="#F4F39E" strokeWidth="2" />
                  {/* Top speaker & bottom indicator */}
                  <rect x="64" y="29.5" width="12" height="2" fill="#A9A86D" />
                  <rect x="66" y="106" width="8" height="2.5" fill="#E63946" />
                </g>
              </svg>
            </div>
          </div>

          {/* Warning Copy */}
          <h1
            id="orientation-gate-title"
            className="font-display text-2xl font-bold tracking-[0.08em] text-[#F4F39E] uppercase leading-tight"
          >
            ROTATE TERMINAL HORIZONTALLY
          </h1>

          <p
            id="orientation-gate-desc"
            className="mt-2.5 font-mono text-xs leading-relaxed text-[#C6C58B]"
          >
            Portrait display ratio is incompatible with Lobotomy Corporation facility terminals.
            Rotate your mobile device <span className="text-[#E63946] font-bold">90° to landscape</span>{' '}
            to initiate facility boot.
          </p>

          {/* Diagnostic Readout */}
          <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#333328] pt-3 text-left font-mono text-[10px] uppercase">
            <div className="border border-[#2A2A22] bg-[#0A0A0A] px-2.5 py-1.5">
              <div className="text-[#7E7D54]">ORIENTATION</div>
              <div className="font-bold text-[#E63946]">PORTRAIT [BLOCKED]</div>
            </div>
            <div className="border border-[#2A2A22] bg-[#0A0A0A] px-2.5 py-1.5">
              <div className="text-[#7E7D54]">VIEWPORT</div>
              <div className="font-bold text-[#F4F39E]">
                {viewport.width} × {viewport.height}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Pale-Yellow Hazard Strip */}
      <div className="relative z-10 w-full border-t-2 border-[#F4F39E]">
        <div className="flex items-center justify-between bg-[#0A0A0A] px-4 py-1.5 font-mono text-[10px] tracking-[0.14em] text-[#A9A86D] uppercase">
          <span>AWAITING LANDSCAPE LOCK</span>
          <span className="text-[#F4F39E]">FACE THE FEAR, BUILD THE FUTURE</span>
        </div>
        <div className="h-4 w-full hazard-yellow" />
      </div>
    </div>
  )
}
