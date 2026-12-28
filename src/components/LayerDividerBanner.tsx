import { useId } from 'react'

interface LayerDividerBannerProps {
  id: string
  layerIndex: '01' | '02' | '03'
  title: string
  subtitle: string
  accent: string
  glow: string
  bgTint: string
}

/**
 * Canon Lobotomy Corporation Sephirot Layer Divider Banner
 * (ASIYAH in Yellow, BRIAH in Green, ATZILUTH in Silver/White)
 * flanked by multi-trace PCB bus lines matching Ref 1.
 */
export function LayerDividerBanner({
  id,
  layerIndex,
  title,
  subtitle,
  accent,
  glow,
  bgTint,
}: LayerDividerBannerProps) {
  return (
    <div id={id} className="relative flex flex-col items-center py-2 select-none">
      {/* 3-trace PCB vertical bus entering banner */}
      <div aria-hidden="true" className="mb-1.5 flex items-end gap-1.5">
        <div
          className="h-5 w-[1.5px] opacity-75"
          style={{
            background: `linear-gradient(180deg, transparent 0%, ${accent} 100%)`,
            boxShadow: `0 0 8px ${glow}`,
          }}
        />
        <div
          className="h-7 w-[2px]"
          style={{
            background: `linear-gradient(180deg, transparent 0%, ${accent} 100%)`,
            boxShadow: `0 0 12px ${glow}`,
          }}
        />
        <div
          className="h-5 w-[1.5px] opacity-75"
          style={{
            background: `linear-gradient(180deg, transparent 0%, ${accent} 100%)`,
            boxShadow: `0 0 8px ${glow}`,
          }}
        />
      </div>

      <div className="relative flex w-full items-center gap-3">
        {/* Left 3-trace parallel PCB bus */}
        <div aria-hidden="true" className="flex flex-1 flex-col gap-1">
          <div
            className="h-[1.5px] w-full opacity-55"
            style={{
              background: `linear-gradient(90deg, transparent 8%, ${accent}88 72%, ${accent} 100%)`,
            }}
          />
          <div
            className="h-[2px] w-full"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${accent}BB 68%, ${accent} 100%)`,
              boxShadow: `0 0 10px ${glow}`,
            }}
          />
          <div
            className="h-[1.5px] w-full opacity-55"
            style={{
              background: `linear-gradient(90deg, transparent 16%, ${accent}88 76%, ${accent} 100%)`,
            }}
          />
        </div>

        {/* Center angled Sephirot Layer Pill */}
        <div
          className="clip-chamfer-sm relative flex flex-col items-center border-2 px-6 py-2 text-center sm:px-10"
          style={{
            borderColor: accent,
            backgroundColor: bgTint,
            boxShadow: `0 0 28px ${glow}`,
          }}
        >
          <div
            className="font-mono text-[10px] font-bold tracking-[0.28em] uppercase"
            style={{ color: accent }}
          >
            SEPHIROT LAYER {layerIndex}
          </div>
          <div
            className="font-display text-2xl font-bold tracking-[0.2em] uppercase sm:text-3xl"
            style={{
              color: accent,
              textShadow: `0 0 16px ${glow}`,
            }}
          >
            {title}
          </div>
          <div className="font-mono text-[10px] tracking-[0.14em] text-[#C8C794] uppercase">
            {subtitle}
          </div>
        </div>

        {/* Right 3-trace parallel PCB bus */}
        <div aria-hidden="true" className="flex flex-1 flex-col gap-1">
          <div
            className="h-[1.5px] w-full opacity-55"
            style={{
              background: `linear-gradient(270deg, transparent 8%, ${accent}88 72%, ${accent} 100%)`,
            }}
          />
          <div
            className="h-[2px] w-full"
            style={{
              background: `linear-gradient(270deg, transparent 0%, ${accent}BB 68%, ${accent} 100%)`,
              boxShadow: `0 0 10px ${glow}`,
            }}
          />
          <div
            className="h-[1.5px] w-full opacity-55"
            style={{
              background: `linear-gradient(270deg, transparent 16%, ${accent}88 76%, ${accent} 100%)`,
            }}
          />
        </div>
      </div>

      {/* 3-trace PCB vertical bus exiting banner */}
      <div aria-hidden="true" className="mt-1.5 flex items-start gap-1.5">
        <div
          className="h-5 w-[1.5px] opacity-75"
          style={{
            background: `linear-gradient(180deg, ${accent} 0%, ${accent}22 100%)`,
            boxShadow: `0 0 8px ${glow}`,
          }}
        />
        <div
          className="h-7 w-[2px]"
          style={{
            background: `linear-gradient(180deg, ${accent} 0%, ${accent}33 100%)`,
            boxShadow: `0 0 12px ${glow}`,
          }}
        />
        <div
          className="h-5 w-[1.5px] opacity-75"
          style={{
            background: `linear-gradient(180deg, ${accent} 0%, ${accent}22 100%)`,
            boxShadow: `0 0 8px ${glow}`,
          }}
        />
      </div>
    </div>
  )
}

/**
 * Authentic Lobotomy Corporation Multi-Trace 45°-Angled PCB Circuit Conduit (Ref 1).
 * Connects Sephirot floors with 3 to 5 parallel glowing PCB traces matching each
 * department's canon color.
 */
export function TreeCircuitStem({
  color,
  variant = 'straight',
  leftColor = '#35C97B',
  rightColor = '#E68430',
  endColor,
}: {
  color: string
  variant?: 'straight' | 'split' | 'merge'
  leftColor?: string
  rightColor?: string
  endColor?: string
}) {
  const uid = useId().replace(/:/g, '')
  const resolvedEndColor = endColor ?? color

  if (variant === 'split') {
    const leftGradId = `pcb-split-l-${uid}`
    const rightGradId = `pcb-split-r-${uid}`
    const glowId = `pcb-glow-${uid}`

    // 4 bundled parallel traces splitting at exact 45-degree bends into left (x~250) & right (x~750)
    const offsets = [-18, -6, 6, 18]

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none relative mx-auto hidden h-20 w-full max-w-5xl lg:block"
      >
        <svg
          viewBox="0 0 1000 84"
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={leftGradId} x1="50%" y1="0%" x2="22%" y2="100%">
              <stop offset="0%" stopColor={color} />
              <stop offset="48%" stopColor={color} />
              <stop offset="100%" stopColor={leftColor} />
            </linearGradient>
            <linearGradient id={rightGradId} x1="50%" y1="0%" x2="78%" y2="100%">
              <stop offset="0%" stopColor={color} />
              <stop offset="48%" stopColor={color} />
              <stop offset="100%" stopColor={rightColor} />
            </linearGradient>
            <filter id={glowId} x="-10%" y="-25%" width="120%" height="150%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g fill="none" strokeLinecap="square" strokeLinejoin="miter" filter={`url(#${glowId})`}>
            {/* 4 parallel PCB traces splitting Left with 45-degree jogs */}
            {offsets.map((dx, i) => {
              const startX = 486 + dx * 0.72
              const bendY1 = 16 + i * 5
              const endX = 225 + dx * 1.15
              const bendX2 = endX + (36 - i * 4)
              const bendY2 = bendY1 + (36 - i * 4)
              return (
                <path
                  key={`left-${i}`}
                  d={`M ${startX} 0 L ${startX} ${bendY1} L ${bendX2} ${bendY1} L ${endX} ${bendY2} L ${endX} 84`}
                  stroke={`url(#${leftGradId})`}
                  strokeWidth={i === 1 || i === 2 ? 2.1 : 1.5}
                  opacity={i === 1 || i === 2 ? 0.95 : 0.78}
                />
              )
            })}

            {/* 4 parallel PCB traces splitting Right with 45-degree jogs */}
            {offsets.map((dx, i) => {
              const startX = 514 + dx * 0.72
              const bendY1 = 16 + (3 - i) * 5
              const endX = 775 + dx * 1.15
              const bendX2 = endX - (36 - (3 - i) * 4)
              const bendY2 = bendY1 + (36 - (3 - i) * 4)
              return (
                <path
                  key={`right-${i}`}
                  d={`M ${startX} 0 L ${startX} ${bendY1} L ${bendX2} ${bendY1} L ${endX} ${bendY2} L ${endX} 84`}
                  stroke={`url(#${rightGradId})`}
                  strokeWidth={i === 1 || i === 2 ? 2.1 : 1.5}
                  opacity={i === 1 || i === 2 ? 0.95 : 0.78}
                />
              )
            })}
          </g>

          {/* PCB solder-via junction nodes */}
          <g filter={`url(#${glowId})`}>
            <rect x="496" y="13" width="8" height="8" fill={color} />
            <circle cx="225" cy="76" r="3.5" fill={leftColor} />
            <circle cx="775" cy="76" r="3.5" fill={rightColor} />
          </g>
        </svg>
      </div>
    )
  }

  if (variant === 'merge') {
    const leftGradId = `pcb-merge-l-${uid}`
    const rightGradId = `pcb-merge-r-${uid}`
    const glowId = `pcb-glow-${uid}`
    const offsets = [-18, -6, 6, 18]

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none relative mx-auto hidden h-20 w-full max-w-5xl lg:block"
      >
        <svg
          viewBox="0 0 1000 84"
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={leftGradId} x1="22%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor={leftColor} />
              <stop offset="52%" stopColor={leftColor} />
              <stop offset="100%" stopColor={color} />
            </linearGradient>
            <linearGradient id={rightGradId} x1="78%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor={rightColor} />
              <stop offset="52%" stopColor={rightColor} />
              <stop offset="100%" stopColor={color} />
            </linearGradient>
            <filter id={glowId} x="-10%" y="-25%" width="120%" height="150%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g fill="none" strokeLinecap="square" strokeLinejoin="miter" filter={`url(#${glowId})`}>
            {/* 4 parallel Left traces merging at 45 degrees into Center */}
            {offsets.map((dx, i) => {
              const startX = 225 + dx * 1.15
              const endX = 486 + dx * 0.72
              const bendY1 = 16 + i * 5
              const diag = 32 - i * 3
              const bendY2 = bendY1 + diag
              const bendX2 = startX + diag
              return (
                <path
                  key={`m-left-${i}`}
                  d={`M ${startX} 0 L ${startX} ${bendY1} L ${bendX2} ${bendY2} L ${endX} ${bendY2} L ${endX} 84`}
                  stroke={`url(#${leftGradId})`}
                  strokeWidth={i === 1 || i === 2 ? 2.1 : 1.5}
                  opacity={i === 1 || i === 2 ? 0.95 : 0.78}
                />
              )
            })}

            {/* 4 parallel Right traces merging at 45 degrees into Center */}
            {offsets.map((dx, i) => {
              const startX = 775 + dx * 1.15
              const endX = 514 + dx * 0.72
              const bendY1 = 16 + (3 - i) * 5
              const diag = 32 - (3 - i) * 3
              const bendY2 = bendY1 + diag
              const bendX2 = startX - diag
              return (
                <path
                  key={`m-right-${i}`}
                  d={`M ${startX} 0 L ${startX} ${bendY1} L ${bendX2} ${bendY2} L ${endX} ${bendY2} L ${endX} 84`}
                  stroke={`url(#${rightGradId})`}
                  strokeWidth={i === 1 || i === 2 ? 2.1 : 1.5}
                  opacity={i === 1 || i === 2 ? 0.95 : 0.78}
                />
              )
            })}
          </g>

          <g filter={`url(#${glowId})`}>
            <circle cx="225" cy="8" r="3.5" fill={leftColor} />
            <circle cx="775" cy="8" r="3.5" fill={rightColor} />
            <rect x="496" y="64" width="8" height="8" fill={color} />
          </g>
        </svg>
      </div>
    )
  }

  // Straight 5-trace parallel PCB bus with symmetric 45-degree expansion jogs
  const gradId = `pcb-straight-${uid}`
  const glowId = `pcb-glow-${uid}`

  return (
    <div aria-hidden="true" className="pointer-events-none flex justify-center py-0.5">
      <svg
        viewBox="0 0 200 68"
        className="h-14 w-48 overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={resolvedEndColor} />
          </linearGradient>
          <filter id={glowId} x="-25%" y="-20%" width="150%" height="140%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g fill="none" stroke={`url(#${gradId})`} strokeLinecap="square" filter={`url(#${glowId})`}>
          {/* Outer left trace (45-degree dogleg) */}
          <path d="M 74 0 L 74 14 L 58 30 L 58 46 L 74 62 L 74 68" strokeWidth="1.5" opacity="0.72" />
          {/* Inner left trace */}
          <path d="M 87 0 L 87 18 L 77 28 L 77 44 L 87 54 L 87 68" strokeWidth="1.8" opacity="0.88" />
          {/* Core center trace */}
          <path d="M 100 0 L 100 68" strokeWidth="2.4" opacity="1" />
          {/* Inner right trace */}
          <path d="M 113 0 L 113 18 L 123 28 L 123 44 L 113 54 L 113 68" strokeWidth="1.8" opacity="0.88" />
          {/* Outer right trace (45-degree dogleg) */}
          <path d="M 126 0 L 126 14 L 142 30 L 142 46 L 126 62 L 126 68" strokeWidth="1.5" opacity="0.72" />
        </g>

        <g filter={`url(#${glowId})`}>
          <rect x="97" y="2" width="6" height="6" fill={color} />
          <circle cx="58" cy="38" r="2.8" fill={color} opacity="0.9" />
          <circle cx="142" cy="38" r="2.8" fill={resolvedEndColor} opacity="0.9" />
          <rect x="97" y="60" width="6" height="6" fill={resolvedEndColor} />
        </g>
      </svg>
    </div>
  )
}
