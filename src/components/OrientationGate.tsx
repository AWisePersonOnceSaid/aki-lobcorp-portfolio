import { AlertTriangle } from 'lucide-react'
import { LobCorpEmblem } from './LobCorpEmblem'

interface OrientationGateProps {
  viewport: {
    width: number
    height: number
  }
}

/**
 * Full-screen Lobotomy Corporation containment overlay shown ONLY when a phone
 * user rotates sideways into landscape (touch device with height < 520px),
 * prompting them to rotate back to Vertical / Portrait mode.
 */
export function OrientationGate({ viewport }: OrientationGateProps) {
  return (
    <div
      id="orientation-gate-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="orientation-gate-title"
      aria-describedby="orientation-gate-desc"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0A0A0A] text-[#F4F39E] select-none"
    >
      {/* Subtle CRT scanlines + vignette */}
      <div className="pointer-events-none fixed inset-0 crt-scanlines opacity-80" />
      <div className="pointer-events-none fixed inset-0 facility-vignette" />

      {/* Top Crimson Hazard Strip */}
      <div className="relative z-10 w-full border-b-2 border-[#E63946]">
        <div className="h-3.5 w-full hazard-red hazard-scroll" />
        <div className="flex items-center justify-between bg-[#E63946] px-4 py-1 font-mono text-[11px] font-bold tracking-[0.14em] text-[#0A0A0A] uppercase">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
            DISPLAY PROTOCOL ALERT
          </span>
          <span>ERR::LANDSCAPE_LOCK</span>
        </div>
      </div>

      {/* Main Centered Warning Unit (Compact horizontal layout so it fits cleanly on short landscape phones) */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-3">
        <div className="relative flex w-full max-w-xl flex-row items-center gap-4 border-2 border-[#E63946] bg-[#11110E] p-4 shadow-[0_0_40px_rgba(230,57,70,0.16)] sm:gap-5 sm:p-5">
          {/* Corner Crosshairs */}
          <span className="absolute -top-1.5 -left-1.5 h-3 w-3 border-t-2 border-l-2 border-[#F4F39E]" />
          <span className="absolute -top-1.5 -right-1.5 h-3 w-3 border-t-2 border-r-2 border-[#F4F39E]" />
          <span className="absolute -bottom-1.5 -left-1.5 h-3 w-3 border-b-2 border-l-2 border-[#F4F39E]" />
          <span className="absolute -bottom-1.5 -right-1.5 h-3 w-3 border-b-2 border-r-2 border-[#F4F39E]" />

          {/* Crisp Animated Rotate-to-Portrait Graphic */}
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center border border-[#38382C] bg-[#0A0A0A] sm:h-32 sm:w-32">
            <svg
              viewBox="0 0 140 140"
              className="h-24 w-24 sm:h-28 sm:w-28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Target Vertical / Portrait wireframe dashed */}
              <rect
                x="44"
                y="20"
                width="52"
                height="100"
                stroke="#1EF232"
                strokeOpacity="0.55"
                strokeWidth="1.6"
                strokeDasharray="4 4"
              />

              {/* Curved directional rotation arrows (Landscape -> Portrait) */}
              <path
                d="M108 38C98 22 82 15 66 17"
                stroke="#E63946"
                strokeWidth="2.2"
                className="animate-arrow-pulse"
              />
              <polygon
                points="60,18 71,12 69,24"
                fill="#E63946"
                className="animate-arrow-pulse"
              />

              <path
                d="M32 102C42 118 58 125 74 123"
                stroke="#F4F39E"
                strokeWidth="2.2"
                className="animate-arrow-pulse"
              />
              <polygon
                points="80,122 69,128 71,116"
                fill="#F4F39E"
                className="animate-arrow-pulse"
              />

              {/* Animated phone rotating from horizontal back to vertical portrait */}
              <g className="animate-phone-to-portrait">
                <rect
                  x="26"
                  y="47"
                  width="88"
                  height="46"
                  fill="#141411"
                  stroke="#F4F39E"
                  strokeWidth="2.5"
                />
                <rect
                  x="35"
                  y="52"
                  width="66"
                  height="36"
                  fill="#0A0A0A"
                  stroke="#5C5B44"
                  strokeWidth="1.2"
                />
                <rect x="40" y="56" width="6" height="28" fill="#E63946" />
                <rect x="52" y="58" width="22" height="3" fill="#F4F39E" fillOpacity="0.85" />
                <rect x="52" y="65" width="32" height="2.5" fill="#F4F39E" fillOpacity="0.5" />
                <rect x="52" y="72" width="20" height="2.5" fill="#F4F39E" fillOpacity="0.5" />
                <rect x="29.5" y="64" width="2" height="12" fill="#A9A86D" />
                <rect x="106" y="66" width="2.5" height="8" fill="#E63946" />
              </g>
            </svg>
          </div>

          {/* Right-side Copy & Telemetry */}
          <div className="min-w-0 flex-1 text-left">
            <div className="mb-2 flex items-center justify-between border-b border-[#333328] pb-1.5">
              <div className="flex items-center gap-2">
                <LobCorpEmblem size={20} />
                <span className="font-mono text-[10px] tracking-[0.14em] text-[#A9A86D] uppercase">
                  L-CORP // MOBILE TERMINAL
                </span>
              </div>
              <span className="bg-[#E63946] px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-[#0A0A0A] uppercase">
                PORTRAIT ONLY
              </span>
            </div>

            <h1
              id="orientation-gate-title"
              className="font-display text-xl leading-tight font-bold tracking-[0.08em] text-[#F4F39E] uppercase sm:text-2xl"
            >
              ROTATE PHONE TO VERTICAL / PORTRAIT
            </h1>

            <p
              id="orientation-gate-desc"
              className="mt-1.5 font-mono text-xs leading-relaxed text-[#C6C58B]"
            >
              Mobile portfolio terminals are optimized for{' '}
              <span className="font-bold text-[#1EF232]">Vertical / Portrait</span> mode. Rotate
              your phone upright to continue browsing Aki Sato&apos;s facility.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#333328] pt-2 font-mono text-[10px] uppercase">
              <div className="border border-[#2A2A22] bg-[#0A0A0A] px-2 py-1">
                <span className="text-[#7E7D54]">STATUS: </span>
                <span className="font-bold text-[#E63946]">LANDSCAPE [BLOCKED]</span>
              </div>
              <div className="border border-[#2A2A22] bg-[#0A0A0A] px-2 py-1">
                <span className="text-[#7E7D54]">VIEWPORT: </span>
                <span className="font-bold text-[#F4F39E]">
                  {viewport.width} × {viewport.height}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Pale-Yellow Hazard Strip */}
      <div className="relative z-10 w-full border-t-2 border-[#F4F39E]">
        <div className="flex items-center justify-between bg-[#0A0A0A] px-4 py-1 font-mono text-[10px] tracking-[0.14em] text-[#A9A86D] uppercase">
          <span>AWAITING PORTRAIT LOCK</span>
          <span className="text-[#F4F39E]">FACE THE FEAR, BUILD THE FUTURE</span>
        </div>
        <div className="h-3 w-full hazard-yellow" />
      </div>
    </div>
  )
}
