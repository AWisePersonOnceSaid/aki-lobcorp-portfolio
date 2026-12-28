import { useRef, useState, type DragEvent } from 'react'
import { ArrowDown, ArrowUp, Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react'
import { RISK_STYLES, type GalleryCategory, type RiskLevel } from '../../data/portfolioData'
import { uploadPortfolioArtworkFile, type ArtworkRow } from '../../lib/supabasePortfolio'

const ART_CATEGORIES: Exclude<GalleryCategory, 'All'>[] = ['Chibi', 'Sketches', 'Animation', '3D']
const RISK_LEVELS: RiskLevel[] = ['ZAYIN', 'TETH', 'HE', 'WAW', 'ALEPH']

interface AdminGalleryTabProps {
  artworks: ArtworkRow[]
  onChangeArtworks: (next: ArtworkRow[]) => void
  onDeleteArtwork: (row: ArtworkRow) => void
  onToast: (kind: 'success' | 'error', message: string) => void
}

export function AdminGalleryTab({
  artworks,
  onChangeArtworks,
  onDeleteArtwork,
  onToast,
}: AdminGalleryTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [draggingOver, setDraggingOver] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState<Exclude<GalleryCategory, 'All'>>('Chibi')
  const [newRisk, setNewRisk] = useState<RiskLevel>('HE')

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploading(true)
    try {
      const uploadedRows: ArtworkRow[] = []
      const baseIndex = artworks.length

      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        if (!file.type.startsWith('image/')) {
          onToast('error', `Skipped "${file.name}" — only image/GIF/WebP files are supported.`)
          continue
        }
        const publicUrl = await uploadPortfolioArtworkFile(file)
        const fallbackTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ')
        uploadedRows.push({
          id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title:
            files.length === 1 && newTitle.trim().length > 0
              ? newTitle.trim()
              : fallbackTitle || 'New Artwork',
          category: newCategory,
          image_url: publicUrl,
          risk_level: newRisk,
          sort_order: baseIndex + uploadedRows.length,
          created_at: new Date().toISOString(),
        })
      }

      if (uploadedRows.length > 0) {
        onChangeArtworks([...uploadedRows, ...artworks].map((a, idx) => ({ ...a, sort_order: idx })))
        setNewTitle('')
        onToast(
          'success',
          `Uploaded ${uploadedRows.length} artwork${uploadedRows.length > 1 ? 's' : ''} to Supabase Storage! Click "Save Changes" to publish.`,
        )
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Image upload failed.')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDraggingOver(false)
    void handleFiles(e.dataTransfer.files)
  }

  const updateArtwork = (index: number, patch: Partial<ArtworkRow>) => {
    onChangeArtworks(artworks.map((a, idx) => (idx === index ? { ...a, ...patch } : a)))
  }

  const moveArtwork = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= artworks.length) return
    const copy = [...artworks]
    const [moved] = copy.splice(index, 1)
    copy.splice(target, 0, moved)
    onChangeArtworks(copy.map((a, idx) => ({ ...a, sort_order: idx })))
  }

  return (
    <div className="space-y-6">
      {/* Drag-and-Drop Upload Panel */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 border-b border-[#2A2A22] pb-3">
          <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#35C97B] uppercase">
            SECURITY TEAM // UPLOAD NEW ARTWORK TO SUPABASE STORAGE
          </h2>
          <p className="font-mono text-[11px] text-[#87865B]">
            Images upload straight into your public <code className="text-[#F4F39E]">portfolio-art</code>{' '}
            bucket. Agent Laverne&apos;s live 24-layer rig card stays pinned automatically alongside your uploads.
          </p>
        </div>

        {/* Pre-upload metadata picker */}
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
              Artwork Title (optional)
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Full-Body Chibi Commission"
              className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-2 font-mono text-xs text-[#F4F39E] focus:border-[#35C97B] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
              Category
            </label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as Exclude<GalleryCategory, 'All'>)}
              className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-2 font-mono text-xs text-[#F4F39E] focus:border-[#35C97B] focus:outline-none"
            >
              {ART_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
              Risk Level Tag
            </label>
            <select
              value={newRisk}
              onChange={(e) => setNewRisk(e.target.value as RiskLevel)}
              className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-2 font-mono text-xs text-[#F4F39E] focus:border-[#35C97B] focus:outline-none"
            >
              {RISK_LEVELS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dropzone */}
        <div
          id="admin-gallery-dropzone"
          onDragOver={(e) => {
            e.preventDefault()
            setDraggingOver(true)
          }}
          onDragLeave={() => setDraggingOver(false)}
          onDrop={onDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center border-2 border-dashed p-8 text-center transition-colors ${
            draggingOver
              ? 'border-[#35C97B] bg-[#102418]'
              : 'border-[#3E4C41] bg-[#0A0D0B] hover:border-[#35C97B]/80'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => void handleFiles(e.target.files)}
          />
          {uploading ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-[#35C97B]" />
              <div className="mt-2 font-mono text-xs font-bold tracking-[0.14em] text-[#35C97B] uppercase">
                UPLOADING TO PORTFOLIO-ART BUCKET...
              </div>
            </>
          ) : (
            <>
              <UploadCloud className="h-9 w-9 text-[#35C97B]" />
              <div className="mt-2 font-display text-lg font-bold tracking-[0.08em] text-[#F4F39E] uppercase">
                DRAG & DROP ARTWORK HERE (OR CLICK TO BROWSE)
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#87865B]">
                Supports PNG, JPG, WebP, and animated GIF • Multiple files allowed
              </div>
            </>
          )}
        </div>
      </section>

      {/* Existing Uploaded Artworks */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex items-center justify-between border-b border-[#2A2A22] pb-3">
          <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
            UPLOADED SPECIMENS ({artworks.length})
          </h2>
          <span className="font-mono text-[10px] tracking-[0.12em] text-[#87865B] uppercase">
            TOP ITEM APPEARS FIRST IN GALLERY
          </span>
        </div>

        {artworks.length === 0 ? (
          <div className="flex flex-col items-center border border-[#2A2A22] bg-[#0B0B09] py-10 text-center">
            <ImageIcon className="h-8 w-8 text-[#5F5E43]" />
            <p className="mt-2 font-mono text-xs text-[#A9A86D]">
              No uploaded artworks yet. Drag an image into the dropzone above to populate your live
              Security Team gallery!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {artworks.map((art, idx) => {
              const riskStyle = RISK_STYLES[art.risk_level]
              return (
                <div
                  key={art.id}
                  className="flex flex-col gap-3 border border-[#2E2E24] bg-[#0B0B09] p-3 sm:flex-row"
                >
                  <div className="relative h-32 w-full shrink-0 overflow-hidden border border-[#2A2A22] bg-[#060706] sm:h-32 sm:w-32">
                    <img
                      src={art.image_url}
                      alt={art.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span
                      className="absolute top-1 left-1 px-1.5 py-0.5 font-mono text-[9px] font-bold"
                      style={{ backgroundColor: riskStyle.bg, color: riskStyle.text }}
                    >
                      {art.risk_level}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-2">
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={art.title}
                        onChange={(e) => updateArtwork(idx, { title: e.target.value })}
                        className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs font-bold text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={art.category}
                          onChange={(e) =>
                            updateArtwork(idx, {
                              category: e.target.value as Exclude<GalleryCategory, 'All'>,
                            })
                          }
                          className="border border-[#36362A] bg-[#080807] px-2 py-1 font-mono text-[11px] text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                        >
                          {ART_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={art.risk_level}
                          onChange={(e) =>
                            updateArtwork(idx, { risk_level: e.target.value as RiskLevel })
                          }
                          className="border border-[#36362A] bg-[#080807] px-2 py-1 font-mono text-[11px] text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                        >
                          {RISK_LEVELS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-[10px] text-[#87865B]">
                        ORDER #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveArtwork(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move artwork up"
                          className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveArtwork(idx, 1)}
                          disabled={idx === artworks.length - 1}
                          aria-label="Move artwork down"
                          className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteArtwork(art)}
                          aria-label="Delete artwork"
                          className="cursor-pointer border border-[#4D2226] bg-[#1A0D0E] p-1 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
