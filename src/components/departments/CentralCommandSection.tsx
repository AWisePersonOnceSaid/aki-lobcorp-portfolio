import { useMemo, useState } from 'react'
import { Expand, Image as ImageIcon, Layers } from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import {
  LOBCORP_ASSETS,
  RISK_STYLES,
  type GalleryCategory,
  type GalleryItem,
} from '../../data/portfolioData'
import { assetUrl } from '../../utils/assetUrl'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { DontTouchMeButton } from '../DontTouchMeButton'
import { LaverneCompositePreview } from '../LaverneCompositePreview'

const ITEMS_PER_PAGE = 6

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
 * Grand golden Central Command Art Gallery with category filter tabs,
 * 6-per-page Lobotomy Corp arrow pagination, and full-screen lightbox.
 */
export function CentralCommandSection({ onOpenLightbox }: CentralCommandSectionProps) {
  const { portfolioData, playSfx } = useFacility()
  const [activeFilter, setActiveFilter] = useState<GalleryCategory>('All')
  const [currentPage, setCurrentPage] = useState<number>(1)

  const dynamicCategories = useMemo(() => {
    const out: string[] = ['All']
    const seen = new Set<string>(['all'])
    for (const cat of portfolioData.galleryCategories) {
      const clean = cat.trim()
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase())
        out.push(clean)
      }
    }
    for (const item of portfolioData.gallery) {
      const clean = item.category.trim()
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase())
        out.push(clean)
      }
    }
    return out
  }, [portfolioData.galleryCategories, portfolioData.gallery])

  const effectiveFilter = dynamicCategories.includes(activeFilter) ? activeFilter : 'All'

  const filteredItems = useMemo(() => {
    if (effectiveFilter === 'All') return portfolioData.gallery
    return portfolioData.gallery.filter((item) => item.category === effectiveFilter)
  }, [effectiveFilter, portfolioData.gallery])

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE
  const pagedItems = useMemo(
    () => filteredItems.slice(startIndex, startIndex + ITEMS_PER_PAGE),
    [filteredItems, startIndex],
  )

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: portfolioData.gallery.length }
    for (const cat of dynamicCategories) {
      if (cat !== 'All') counts[cat] = 0
    }
    for (const item of portfolioData.gallery) {
      counts[item.category] = (counts[item.category] ?? 0) + 1
    }
    return counts
  }, [dynamicCategories, portfolioData.gallery])

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage))
    if (clamped === safePage) return
    playSfx('click')
    setCurrentPage(clamped)
  }

  return (
    <section
      id="dept-central"
      data-department="central"
      aria-labelledby="central-command-heading"
      className="dept-room-frame relative isolate scroll-mt-32 overflow-hidden border border-[#EAB308]/28 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="central" accent="#EAB308" />

      <DepartmentHeader
        code="BRIAH-CORE // CENTRAL COMMAND"
        teamName="CENTRAL COMMAND TEAM"
        sephirahName="TIPHERETH"
        subtitle="Grand Art Gallery Archive & Full-Screen Visual Specimen Vault"
        portraitSrc={LOBCORP_ASSETS.portraits.tiphereth}
        accentColor="#EAB308"
        hazardClass="hazard-gold"
        rightBadge={`${filteredItems.length} SPECIMENS • PAGE ${String(safePage).padStart(2, '0')}/${String(totalPages).padStart(2, '0')}`}
      />

      <h2 id="central-command-heading" className="sr-only">
        Central Command Team — Art Gallery
      </h2>

      {/* Golden Central Command Dynamic Filter Bar */}
      <div
        role="tablist"
        aria-label="Gallery Category Filters"
        className="mb-5 flex flex-wrap items-center justify-between gap-3 border-2 border-[#EAB308]/55 bg-[#120F07]/88 px-3 py-3 shadow-[0_0_28px_rgba(234,179,8,0.12)] backdrop-blur-[2px] sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          {dynamicCategories.map((category) => {
            const selected = effectiveFilter === category
            const slug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-')
            return (
              <button
                key={category}
                id={`gallery-filter-${slug}`}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  playSfx('click')
                  setActiveFilter(category)
                  setCurrentPage(1)
                }}
                className={`clip-chamfer-sm inline-flex min-h-[40px] cursor-pointer items-center gap-2 border px-3.5 py-1.5 font-mono text-xs font-semibold tracking-[0.08em] uppercase transition-colors sm:min-h-0 ${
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
                  {categoryCounts[category] ?? 0}
                </span>
              </button>
            )
          })}
        </div>

        <span className="font-mono text-[11px] tracking-[0.12em] text-[#C8B268] uppercase sm:text-[10px]">
          SHOWING {filteredItems.length === 0 ? 0 : startIndex + 1}–
          {Math.min(startIndex + ITEMS_PER_PAGE, filteredItems.length)} OF {filteredItems.length} •
          TAP TO INSPECT
        </span>
      </div>

      {/* Paginated Gallery Grid: 2 Columns on Phones, 3 Columns on Desktop (Strictly 6 Per Page) */}
      <div
        id="gallery-cards-grid"
        className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3"
      >
        {pagedItems.map((item) => {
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
              className="group relative flex cursor-pointer flex-col border border-[#4A3D17] bg-[#12100A]/90 text-left backdrop-blur-[2px] transition-all hover:-translate-y-0.5 hover:border-[#EAB308] hover:shadow-[0_0_24px_rgba(234,179,8,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAB308]"
            >
              {/* Top Specimen Strip */}
              <div className="flex items-center justify-between gap-1 border-b border-[#332A12] bg-[#0B0906] px-2 py-1.5 font-mono text-[9px] sm:px-3 sm:text-[10px]">
                <span className="truncate font-bold tracking-[0.1em] text-[#FACC15]">
                  {item.code}
                </span>
                <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                  <span className="hidden border border-[#473B17] px-1.5 py-0.5 text-[#E6D69E] uppercase sm:inline">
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
              <div className="flex-1 p-2.5 sm:p-3.5">
                <h3 className="line-clamp-2 font-display text-sm leading-snug font-bold tracking-[0.05em] text-[#FEF08A] uppercase sm:text-lg">
                  {item.title}
                </h3>
                <div className="mt-0.5 truncate font-mono text-[10px] text-[#EAB308] uppercase">
                  {item.category}
                </div>
                <p className="mt-1.5 hidden line-clamp-2 font-mono text-[11px] leading-relaxed text-[#C4B784] sm:block">
                  {item.description}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      {/* Lobotomy Corp Arrow Pagination Console (Big 46px+ Touch Buttons with Game Arrows) */}
      <nav
        aria-label="Gallery Pagination"
        className="mt-5 flex items-center justify-between gap-2 border-2 border-[#EAB308]/55 bg-[#110E07]/90 px-3 py-2.5 backdrop-blur-[2px] sm:px-4"
      >
        {/* Previous Page Button with Extracted LobCorp Left Arrow Sprite */}
        <button
          id="gallery-prev-page"
          type="button"
          disabled={safePage <= 1}
          onClick={() => goToPage(safePage - 1)}
          className="clip-chamfer-sm inline-flex min-h-[46px] cursor-pointer items-center gap-2 border border-[#EAB308]/75 bg-[#1B160B] px-4 py-2 font-mono text-xs font-bold tracking-[0.12em] text-[#FAF8A0] uppercase transition-all hover:border-[#FAF8A0] hover:bg-[#EAB308] hover:text-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-[40px]"
        >
          <img
            src={assetUrl(LOBCORP_ASSETS.ui.arrowLeft)}
            alt=""
            aria-hidden="true"
            className="h-6 w-6 object-contain sm:h-5 sm:w-5"
          />
          <span>PREV</span>
        </button>

        {/* Center Page Counter & Direct Page Tabs */}
        <div className="flex items-center gap-3">
          <span
            id="gallery-page-indicator"
            className="border border-[#EAB308]/65 bg-[#090805] px-3 py-1.5 font-display text-lg font-bold tracking-[0.16em] text-[#FEF08A]"
          >
            {String(safePage).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
          </span>

          {totalPages > 1 && (
            <div className="hidden items-center gap-1.5 sm:flex">
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1
                const isCurrent = pageNum === safePage
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => goToPage(pageNum)}
                    aria-label={`Go to page ${pageNum}`}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`h-8 min-w-8 cursor-pointer border px-1.5 font-mono text-[11px] font-bold transition-colors ${
                      isCurrent
                        ? 'border-[#FAF8A0] bg-[#EAB308] text-[#0A0A0A]'
                        : 'border-[#473B17] bg-[#161209] text-[#C8B268] hover:border-[#EAB308] hover:text-[#FAF8A0]'
                    }`}
                  >
                    {String(pageNum).padStart(2, '0')}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Next Page Button with Extracted LobCorp Right Arrow Sprite */}
        <button
          id="gallery-next-page"
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => goToPage(safePage + 1)}
          className="clip-chamfer-sm inline-flex min-h-[46px] cursor-pointer items-center gap-2 border border-[#EAB308]/75 bg-[#1B160B] px-4 py-2 font-mono text-xs font-bold tracking-[0.12em] text-[#FAF8A0] uppercase transition-all hover:border-[#FAF8A0] hover:bg-[#EAB308] hover:text-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-[40px]"
        >
          <span>NEXT</span>
          <img
            src={assetUrl(LOBCORP_ASSETS.ui.arrowRight)}
            alt=""
            aria-hidden="true"
            className="h-6 w-6 object-contain sm:h-5 sm:w-5"
          />
        </button>
      </nav>

      <DontTouchMeButton department="central" />
    </section>
  )
}
