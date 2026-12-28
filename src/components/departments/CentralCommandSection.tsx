import { useMemo, useState } from 'react'
import { Expand, Image as ImageIcon, Layers } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import {
  GALLERY_CATEGORIES,
  LOBCORP_ASSETS,
  RISK_STYLES,
  type GalleryCategory,
  type GalleryItem,
} from '../../data/portfolioData'
import { assetUrl } from '../../utils/assetUrl'
import { DepartmentHeader } from '../DepartmentHeader'
import { LaverneCompositePreview } from '../LaverneCompositePreview'

interface CentralCommandSectionProps {
  onOpenLightbox: (item: GalleryItem, filteredList: GalleryItem[]) => void
}

function GalleryArtworkPreview({ item }: { item: GalleryItem }) {
  const [imageFailed, setImageFailed] = useState(false)
  const riskStyle = RISK_STYLES[item.riskTag]

  if (item.useLaverneComposite) {
    return (
      <div className="relative flex h-56 w-full items-center justify-center overflow-hidden bg-[#0B0A07] p-3">
        <div
          className="pointer-events-none absolute inset-0 opacity-22"
          style={{
            background:
              'radial-gradient(circle at center, rgba(234,179,8,0.42) 0%, transparent 72%)',
          }}
        />
        <LaverneCompositePreview className="h-44 w-44" label={item.title} />
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 border border-[#EAB308]/70 bg-[#0A0A0A]/90 px-2 py-0.5 font-mono text-[10px] text-[#FACC15]">
          <Layers className="h-3 w-3" />
          20 ACTIVE LAYERS • 24-FILE RIG
        </span>
      </div>
    )
  }

  if (item.imageUrl && !imageFailed) {
    return (
      <div className="relative h-56 w-full overflow-hidden bg-[#0B0A07]">
        <img
          src={assetUrl(item.imageUrl)}
          alt={item.title}
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    )
  }

  return (
    <div className="relative flex h-56 w-full flex-col items-center justify-center overflow-hidden bg-[#0B0A07] px-5 text-center">
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          background: `radial-gradient(circle at center, ${riskStyle.bg} 0%, transparent 72%)`,
        }}
      />
      <div className="relative flex h-12 w-12 items-center justify-center border border-[#4D3F16] bg-[#14110A]">
        <ImageIcon className="h-5 w-5 text-[#EAB308]" />
      </div>
      <div className="relative mt-3 font-mono text-[10px] font-bold tracking-[0.16em] text-[#FACC15] uppercase">
        ARCHIVE SLOT READY // {item.category}
      </div>
      <div className="relative mt-1 max-w-full truncate font-mono text-[10px] text-[#9A8B57]">
        {item.placeholderSlot ?? 'public/assets/portfolio/'}
      </div>
    </div>
  )
}

/**
 * CENTRAL COMMAND TEAM (Tiphereth — Briah Layer Center Full-Width)
 * Grand golden Central Command Art Gallery with category filter tabs & full-screen lightbox.
 */
export function CentralCommandSection({ onOpenLightbox }: CentralCommandSectionProps) {
  const { portfolioData, playSfx } = useFacility()
  const [activeFilter, setActiveFilter] = useState<GalleryCategory>('All')

  const filteredItems = useMemo(() => {
    if (activeFilter === 'All') return portfolioData.gallery
    return portfolioData.gallery.filter((item) => item.category === activeFilter)
  }, [activeFilter, portfolioData.gallery])

  const categoryCounts = useMemo(() => {
    const counts: Record<GalleryCategory, number> = {
      All: portfolioData.gallery.length,
      Chibi: 0,
      Sketches: 0,
      Animation: 0,
      '3D': 0,
    }
    for (const item of portfolioData.gallery) {
      counts[item.category] += 1
    }
    return counts
  }, [portfolioData.gallery])

  return (
    <section
      id="dept-central"
      data-department="central"
      aria-labelledby="central-command-heading"
      className="scroll-mt-32"
    >
      <DepartmentHeader
        code="BRIAH-CORE // CENTRAL COMMAND"
        teamName="CENTRAL COMMAND TEAM"
        sephirahName="TIPHERETH"
        subtitle="Grand Art Gallery Archive & Full-Screen Visual Specimen Vault"
        portraitSrc={LOBCORP_ASSETS.portraits.tiphereth}
        accentColor="#EAB308"
        hazardClass="hazard-gold"
        rightBadge={`${filteredItems.length} SPECIMENS`}
      />

      <h2 id="central-command-heading" className="sr-only">
        Central Command Team — Art Gallery
      </h2>

      {/* Golden Central Command Filter Bar */}
      <div
        role="tablist"
        aria-label="Gallery Category Filters"
        className="mb-5 flex flex-wrap items-center justify-between gap-3 border-2 border-[#EAB308]/55 bg-[#120F07]/95 px-4 py-3 shadow-[0_0_28px_rgba(234,179,8,0.12)]"
      >
        <div className="flex flex-wrap items-center gap-2">
          {GALLERY_CATEGORIES.map((category) => {
            const selected = activeFilter === category
            return (
              <button
                key={category}
                id={`gallery-filter-${category.toLowerCase()}`}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  playSfx('click')
                  setActiveFilter(category)
                }}
                className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-2 border px-3.5 py-1.5 font-mono text-xs font-semibold tracking-[0.1em] uppercase transition-colors ${
                  selected
                    ? 'border-[#EAB308] bg-[#EAB308] text-[#0A0A0A]'
                    : 'border-[#473B17] bg-[#18140B] text-[#E6D69E] hover:border-[#EAB308] hover:text-[#FEF08A]'
                }`}
              >
                <span>{category}</span>
                <span
                  className={`px-1 text-[10px] font-bold ${
                    selected ? 'bg-[#0A0A0A]/20 text-[#0A0A0A]' : 'text-[#A69252]'
                  }`}
                >
                  {categoryCounts[category]}
                </span>
              </button>
            )
          })}
        </div>

        <span className="font-mono text-[10px] tracking-[0.14em] text-[#C8B268] uppercase">
          CLICK ANY ARTWORK TO INSPECT FULLSCREEN
        </span>
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredItems.map((item) => {
          const riskStyle = RISK_STYLES[item.riskTag]
          return (
            <button
              key={item.id}
              id={`gallery-card-${item.id}`}
              type="button"
              onClick={() => {
                playSfx('click')
                onOpenLightbox(item, filteredItems)
              }}
              className="group relative flex cursor-pointer flex-col border border-[#4A3D17] bg-[#12100A]/95 text-left transition-all hover:-translate-y-0.5 hover:border-[#EAB308] hover:shadow-[0_0_24px_rgba(234,179,8,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAB308]"
            >
              {/* Top Specimen Strip */}
              <div className="flex items-center justify-between border-b border-[#332A12] bg-[#0B0906] px-3 py-1.5 font-mono text-[10px]">
                <span className="font-bold tracking-[0.14em] text-[#FACC15]">{item.code}</span>
                <div className="flex items-center gap-1.5">
                  <span className="border border-[#473B17] px-1.5 py-0.5 text-[#E6D69E] uppercase">
                    {item.category}
                  </span>
                  <span
                    className="px-1.5 py-0.5 font-bold"
                    style={{
                      backgroundColor: riskStyle.bg,
                      color: riskStyle.text,
                    }}
                  >
                    {item.riskTag}
                  </span>
                </div>
              </div>

              {/* Artwork / Placeholder Stage */}
              <div className="relative border-b border-[#332A12]">
                <GalleryArtworkPreview item={item} />
                <div className="pointer-events-none absolute top-2 right-2 flex h-7 w-7 items-center justify-center border border-[#EAB308]/65 bg-[#0A0A0A]/85 text-[#FACC15] opacity-80 transition-opacity group-hover:opacity-100">
                  <Expand className="h-3.5 w-3.5" />
                </div>
              </div>

              {/* Metadata Footer */}
              <div className="flex-1 p-3.5">
                <h3 className="font-display text-lg font-bold tracking-[0.06em] text-[#FEF08A] uppercase">
                  {item.title}
                </h3>
                <div className="mt-0.5 font-mono text-[10px] text-[#EAB308] uppercase">
                  {item.medium}
                </div>
                <p className="mt-2 line-clamp-2 font-mono text-[11px] leading-relaxed text-[#C4B784]">
                  {item.description}
                </p>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
