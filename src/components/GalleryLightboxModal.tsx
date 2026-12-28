import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Image as ImageIcon, Layers, X } from 'lucide-react'
import { RISK_STYLES, type GalleryItem } from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'
import { LaverneCompositePreview } from './LaverneCompositePreview'

interface GalleryLightboxModalProps {
  items: GalleryItem[]
  activeIndex: number
  onChangeIndex: (nextIndex: number) => void
  onClose: () => void
}

/**
 * Full-screen Security Team visual specimen lightbox viewer.
 */
export function GalleryLightboxModal({
  items,
  activeIndex,
  onChangeIndex,
  onClose,
}: GalleryLightboxModalProps) {
  const item = items[activeIndex]
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((activeIndex + 1) % items.length)
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((activeIndex - 1 + items.length) % items.length)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, items.length, onChangeIndex, onClose])

  if (!item) return null

  const riskStyle = RISK_STYLES[item.riskTag]
  const imageBroken = !item.imageUrl || failedUrl === item.imageUrl

  return (
    <div
      id="gallery-lightbox-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/92 p-3 sm:p-6 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col border-2 border-[#35C97B] bg-[#0D0E0D] shadow-[0_0_50px_rgba(53,201,123,0.18)] overflow-hidden">
        {/* Top Lightbox Header */}
        <div className="flex items-center justify-between border-b border-[#2F3B33] bg-[#0A0C0A] px-4 py-2.5 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold tracking-[0.14em] text-[#35C97B]">{item.code}</span>
            <span
              className="px-1.5 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: riskStyle.bg, color: riskStyle.text }}
            >
              {item.riskTag}
            </span>
            <span className="text-[#87865B]">
              {String(activeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </span>
          </div>

          <button
            id="lightbox-close-button"
            type="button"
            onClick={onClose}
            aria-label="Close gallery lightbox"
            className="flex h-8 w-8 cursor-pointer items-center justify-center border border-[#45564A] bg-[#131714] text-[#F4F39E] transition-colors hover:border-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Visual Viewport */}
        <div className="relative flex min-h-[300px] flex-1 items-center justify-center bg-[#070807] p-6 sm:min-h-[420px]">
          {items.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous artwork"
                onClick={() => onChangeIndex((activeIndex - 1 + items.length) % items.length)}
                className="absolute left-3 z-10 flex h-10 w-10 cursor-pointer items-center justify-center border border-[#35C97B]/60 bg-[#0A0A0A]/90 text-[#F4F39E] transition-colors hover:bg-[#35C97B] hover:text-[#0A0A0A]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next artwork"
                onClick={() => onChangeIndex((activeIndex + 1) % items.length)}
                className="absolute right-3 z-10 flex h-10 w-10 cursor-pointer items-center justify-center border border-[#35C97B]/60 bg-[#0A0A0A]/90 text-[#F4F39E] transition-colors hover:bg-[#35C97B] hover:text-[#0A0A0A]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {item.useLaverneComposite ? (
            <div className="flex flex-col items-center">
              <LaverneCompositePreview className="h-72 w-72 sm:h-96 sm:w-96" label={item.title} />
              <span className="mt-2 inline-flex items-center gap-1.5 border border-[#35C97B] bg-[#0A0A0A] px-3 py-1 font-mono text-[11px] text-[#35C97B]">
                <Layers className="h-3.5 w-3.5" />
                LIVE RIG COMPOSITE — 20 ACTIVE LAYERS (24-FILE RIG)
              </span>
            </div>
          ) : !imageBroken && item.imageUrl ? (
            <img
              src={assetUrl(item.imageUrl)}
              alt={item.title}
              loading="lazy"
              decoding="async"
              onError={() => setFailedUrl(item.imageUrl ?? null)}
              className="max-h-[60vh] max-w-full object-contain border border-[#2F3B33]"
            />
          ) : (
            <div className="flex max-w-md flex-col items-center border border-[#2F3B33] bg-[#0E110F] p-8 text-center">
              <ImageIcon className="h-12 w-12 text-[#35C97B]" />
              <div className="mt-3 font-display text-2xl font-bold tracking-[0.08em] text-[#F4F39E] uppercase">
                SPECIMEN SLOT RESERVED
              </div>
              <p className="mt-2 font-mono text-xs leading-relaxed text-[#A9A86D]">
                Drop your finished artwork file at{' '}
                <code className="text-[#35C97B]">
                  {item.placeholderSlot ?? 'public/assets/portfolio/'}
                </code>{' '}
                (or upload via the upcoming Supabase <code>/admin</code> panel) to populate this
                containment slot automatically.
              </p>
            </div>
          )}
        </div>

        {/* Metadata Caption Footer */}
        <div className="border-t border-[#2F3B33] bg-[#0B0D0B] px-5 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3
              id="lightbox-title"
              className="font-display text-2xl font-bold tracking-[0.06em] text-[#F4F39E] uppercase"
            >
              {item.title}
            </h3>
            <span className="font-mono text-xs text-[#35C97B] uppercase">
              {item.category} • {item.medium} • {item.year}
            </span>
          </div>
          <p className="mt-1.5 font-mono text-xs leading-relaxed text-[#C6C58B]">
            {item.description}
          </p>
        </div>
      </div>
    </div>
  )
}
