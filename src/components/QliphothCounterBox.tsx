import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

interface QliphothCounterBoxProps {
  value: string | number
  className?: string
  textClassName?: string
  title?: string
}

/**
 * Renders the official Lobotomy Corp Enkephalin/Qliphoth Counter Box mounted
 * on its dark jagged pedestal (`qliphoth_pedestal.png`) with the number
 * mathematically centered inside the perspective green circle (43.1%, 61.8%).
 */
export function QliphothCounterBox({
  value,
  className = 'w-28',
  textClassName = 'text-base',
  title = 'Containment Counter',
}: QliphothCounterBoxProps) {
  return (
    <div
      title={title}
      className={`relative inline-block aspect-[275/207] shrink-0 select-none ${className}`}
    >
      <img
        src={assetUrl(LOBCORP_ASSETS.ui.qliphothPedestal)}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="h-full w-full object-contain"
      />
      <span
        className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-display font-bold leading-none text-[#0A0A0A] ${textClassName}`}
        style={{
          left: '43.1%',
          top: '61.8%',
        }}
      >
        {value}
      </span>
    </div>
  )
}
