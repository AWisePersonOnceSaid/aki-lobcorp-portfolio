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
 * with glowing Tree-of-Life circuit lines.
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
      {/* Glowing vertical Tree-of-Life circuit stem entering banner */}
      <div
        aria-hidden="true"
        className="mb-2 h-8 w-[2px]"
        style={{
          background: `linear-gradient(180deg, transparent 0%, ${accent} 100%)`,
          boxShadow: `0 0 12px ${glow}`,
        }}
      />

      <div className="relative flex w-full items-center gap-3">
        {/* Left glowing circuit trace */}
        <div
          aria-hidden="true"
          className="h-[2px] flex-1"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${accent}99 70%, ${accent} 100%)`,
            boxShadow: `0 0 10px ${glow}`,
          }}
        />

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

        {/* Right glowing circuit trace */}
        <div
          aria-hidden="true"
          className="h-[2px] flex-1"
          style={{
            background: `linear-gradient(270deg, transparent 0%, ${accent}99 70%, ${accent} 100%)`,
            boxShadow: `0 0 10px ${glow}`,
          }}
        />
      </div>

      {/* Glowing vertical Tree-of-Life circuit stem exiting banner */}
      <div
        aria-hidden="true"
        className="mt-2 h-7 w-[2px]"
        style={{
          background: `linear-gradient(180deg, ${accent} 0%, ${accent}33 100%)`,
          boxShadow: `0 0 12px ${glow}`,
        }}
      />
    </div>
  )
}

/**
 * Glowing vertical Tree-of-Life circuit stem connecting sequential Sephirot floors.
 */
export function TreeCircuitStem({
  color,
  variant = 'straight',
  leftColor = '#35C97B',
  rightColor = '#E68430',
}: {
  color: string
  variant?: 'straight' | 'split' | 'merge'
  leftColor?: string
  rightColor?: string
}) {
  if (variant === 'split') {
    return (
      <div aria-hidden="true" className="pointer-events-none relative mx-auto hidden h-14 w-full max-w-4xl lg:block">
        {/* Top stem */}
        <div
          className="absolute top-0 left-1/2 h-7 w-[2px] -translate-x-1/2"
          style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}` }}
        />
        {/* Horizontal branch bar connecting Left and Right branches */}
        <div
          className="absolute top-7 right-1/4 left-1/4 h-[2px]"
          style={{
            background: `linear-gradient(90deg, ${leftColor} 0%, ${color} 50%, ${rightColor} 100%)`,
            boxShadow: `0 0 12px ${color}`,
          }}
        />
        {/* Left leg */}
        <div
          className="absolute top-7 left-1/4 h-7 w-[2px]"
          style={{ backgroundColor: leftColor, boxShadow: `0 0 12px ${leftColor}` }}
        />
        {/* Right leg */}
        <div
          className="absolute top-7 right-1/4 h-7 w-[2px]"
          style={{ backgroundColor: rightColor, boxShadow: `0 0 12px ${rightColor}` }}
        />
        {/* Junction node */}
        <span
          className="absolute top-[25px] left-1/2 h-2 w-2 -translate-x-1/2"
          style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }}
        />
      </div>
    )
  }

  if (variant === 'merge') {
    return (
      <div aria-hidden="true" className="pointer-events-none relative mx-auto hidden h-14 w-full max-w-4xl lg:block">
        {/* Left leg */}
        <div
          className="absolute top-0 left-1/4 h-7 w-[2px]"
          style={{ backgroundColor: leftColor, boxShadow: `0 0 12px ${leftColor}` }}
        />
        {/* Right leg */}
        <div
          className="absolute top-0 right-1/4 h-7 w-[2px]"
          style={{ backgroundColor: rightColor, boxShadow: `0 0 12px ${rightColor}` }}
        />
        {/* Converging bar */}
        <div
          className="absolute top-7 right-1/4 left-1/4 h-[2px]"
          style={{
            background: `linear-gradient(90deg, ${leftColor} 0%, ${color} 50%, ${rightColor} 100%)`,
            boxShadow: `0 0 12px ${color}`,
          }}
        />
        {/* Center stem down into next layer */}
        <div
          className="absolute top-7 left-1/2 h-7 w-[2px] -translate-x-1/2"
          style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}` }}
        />
        <span
          className="absolute top-[25px] left-1/2 h-2 w-2 -translate-x-1/2"
          style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }}
        />
      </div>
    )
  }

  return (
    <div aria-hidden="true" className="pointer-events-none flex justify-center py-1">
      <div className="relative flex flex-col items-center">
        <span
          className="h-2 w-2"
          style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }}
        />
        <div
          className="h-9 w-[2px]"
          style={{
            background: `linear-gradient(180deg, ${color} 0%, ${color}55 100%)`,
            boxShadow: `0 0 12px ${color}`,
          }}
        />
        <span
          className="h-2 w-2"
          style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }}
        />
      </div>
    </div>
  )
}
