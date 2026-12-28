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
import { DepartmentHeader } from '../DepartmentHeader'
import { LaverneCompositePreview } from '../LaverneCompositePreview'
import { assetUrl } from '../../utils/assetUrl'

interface SecurityTeamSectionProps {
  onOpenLightbox: (item: GalleryItem, filteredList: GalleryItem[]) => void
}

function GalleryArtworkPreview({ item }: { item: GalleryItem }) {
  const [imageFailed, setImageFailed] = useState(false)
  const riskStyle = RISK_STYLES[item.riskTag]

  if (item.useLaverneComposite) {
    return (
      <div className="relative flex h-52 w-full items-center justify-center bg-[#090B09] p-3 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background:
              'radial-gradient(circle at center, rgba(53,201,123,0.45) 0%, transparent 70%)',
          }}
        />
        <LaverneCompositePreview className="h-44 w-44" label={item.title} />
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 border border-[#35C97B]/60 bg-[#0A0A0A]/90 px-2 py-0.5 font-mono text-[10px] text-[#35C97B]">
          <Layers className="h-3 w-3" />
          20 ACTIVE LAYERS • 24-FILE RIG
        </span>
      </div>
    )
  }

  if (item.imageUrl && !imageFailed) {
    return (
      <div className="relative h-52 w-full bg-[#090B09] overflow-hidden">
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
    <div className="relative flex h-52 w-full flex-col items-center justify-center bg-[#090A09] px-5 text-center overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          background: `radial-gradient(circle at center, ${riskStyle.bg} 0%, transparent 72%)`,
        }}
      />
      <div className="relative flex h-12 w-12 items-center justify-center border border-[#3A3A2E] bg-[#12120E]">
        <ImageIcon className="h-5 w-5 text-[#A9A86D]" />
      </div>
      <div className="relative mt-3 font-mono text-[10px] font-bold tracking-[0.16em] text-[#35C97B] uppercase">
        ARCHIVE SLOT READY // {item.category}
      </div>
      <div className="relative mt-1 max-w-full truncate font-mono text-[10px] text-[#87865B]">
        {item.placeholderSlot ?? 'public/assets/portfolio/'}
      </div>
    </div>
  )
}

/**
 * SECURITY TEAM (Art Gallery)
 * Filterable visual specimen archive with full-screen lightbox viewer.
 */
export function SecurityTeamSection({ onOpenLightbox }: SecurityTeamSectionProps) {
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
      id="dept-security"
      data-department="security"
      aria-labelledby="security-team-heading"
      className="scroll-mt-32"
    >
      <DepartmentHeader
        code="DEPT-03 // ASIYAH-WEST"
        teamName="SECURITY TEAM"
        sephirahName="NETZACH"
        subtitle="Filterable Artwork Archive & Visual Specimen Containment"
        portraitSrc={LOBCORP_ASSETS.portraits.netzach}
        accentColor="#35C97B"
        hazardClass="hazard-green"
        rightBadge={`${filteredItems.length} SPECIMENS`}
      />

      <h2 id="security-team-heading" className="sr-only">
        Security Team — Art Gallery
      </h2>

      {/* Filter Bar */}
      <div
        role="tablist"
        aria-label="Gallery Category Filters"
        className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-[#2F3B33] bg-[#0E110F] px-4 py-3"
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
                    ? 'border-[#35C97B] bg-[#35C97B] text-[#0A0A0A]'
                    : 'border-[#333328] bg-[#141411] text-[#C8C794] hover:border-[#35C97B]/70 hover:text-[#F4F39E]'
                }`}
              >
                <span>{category}</span>
                <span
                  className={`px-1 text-[10px] font-bold ${
                    selected ? 'bg-[#0A0A0A]/20 text-[#0A0A0A]' : 'text-[#87865B]'
                  }`}
                >
                  {categoryCounts[category]}
                </span>
              </button>
            )
          })}
        </div>

        <span className="font-mono text-[10px] tracking-[0.14em] text-[#87865B] uppercase">
          CLICK ANY SPECIMEN TO INSPECT FULLSCREEN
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
              className="group relative flex cursor-pointer flex-col border border-[#333328] bg-[#11110E] text-left transition-colors hover:border-[#35C97B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C97B]"
            >
              {/* Top Specimen Strip */}
              <div className="flex items-center justify-between border-b border-[#2A2A22] bg-[#0B0B09] px-3 py-1.5 font-mono text-[10px]">
                <span className="font-bold tracking-[0.14em] text-[#35C97B]">{item.code}</span>
                <div className="flex items-center gap-1.5">
                  <span className="border border-[#38382C] px-1.5 py-0.5 text-[#C8C794] uppercase">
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
              <div className="relative border-b border-[#2A2A22]">
                <GalleryArtworkPreview item={item} />
                <div className="pointer-events-none absolute top-2 right-2 flex h-7 w-7 items-center justify-center border border-[#35C97B]/50 bg-[#0A0A0A]/85 text-[#F4F39E] opacity-75 transition-opacity group-hover:opacity-100">
                  <Expand className="h-3.5 w-3.5" />
                </div>
              </div>

              {/* Metadata Footer */}
              <div className="flex-1 p-3.5">
                <h3 className="font-display text-lg font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                  {item.title}
                </h3>
                <div className="mt-0.5 font-mono text-[10px] text-[#35C97B] uppercase">
                  {item.medium}
                </div>
                <p className="mt-2 line-clamp-2 font-mono text-[11px] leading-relaxed text-[#A9A86D]">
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
