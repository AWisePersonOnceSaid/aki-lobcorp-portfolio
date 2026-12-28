import { LOBCORP_ASSETS } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'

interface LobCorpEmblemProps {
  className?: string
  size?: number
}

/**
 * Official Lobotomy Corporation Brain-L emblem cropped directly from the
 * game's official UI/Lobotom_Notext asset (zero synthetic/SVG recreation).
 */
export function LobCorpEmblem({ className = '', size = 64 }: LobCorpEmblemProps) {
  return (
    <img
      src={assetUrl(LOBCORP_ASSETS.logo)}
      alt="Lobotomy Corporation Official Emblem"
      width={size}
      height={size}
      draggable={false}
      style={{ width: size, height: size }}
      className={`object-contain select-none ${className}`}
    />
  )
}
