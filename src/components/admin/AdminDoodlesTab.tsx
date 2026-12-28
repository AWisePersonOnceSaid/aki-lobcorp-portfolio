import { useState } from 'react'
import { Download, Loader2, Lock, Paintbrush, RefreshCw, Trash2 } from 'lucide-react'
import { deleteDoodleSubmission, type DoodleSubmissionRow } from '../../lib/supabaseCommunity'

interface AdminDoodlesTabProps {
  doodles: DoodleSubmissionRow[]
  loading: boolean
  onRefresh: () => Promise<void>
  onDeleted: (deletedId: string) => void
  onToast: (kind: 'success' | 'error', message: string) => void
}

function formatExactDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function AdminDoodlesTab({
  doodles,
  loading,
  onRefresh,
  onDeleted,
  onToast,
}: AdminDoodlesTabProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      setRefreshing(false)
    }
  }

  const handleDownloadPng = (doodle: DoodleSubmissionRow) => {
    const safeSender = (doodle.sender_name || 'anonymous')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '_')
      .slice(0, 24)
    const stamp = new Date(doodle.created_at)
      .toISOString()
      .replace(/[:.]/g, '-')
      .slice(0, 19)
    const link = document.createElement('a')
    link.href = doodle.image_data
    link.download = `doodle_${safeSender || 'anonymous'}_${stamp}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    onToast('success', `Saved PNG doodle from "${doodle.sender_name || 'Anonymous'}".`)
  }

  const handleDelete = async (doodle: DoodleSubmissionRow) => {
    setDeletingId(doodle.id)
    try {
      await deleteDoodleSubmission(doodle.id)
      onDeleted(doodle.id)
      onToast('success', `Deleted doodle from "${doodle.sender_name || 'Anonymous'}".`)
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete doodle.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-3">
        <div className="flex items-center gap-2">
          <Paintbrush className="h-4 w-4 text-[#F4F39E]" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
                PRIVATE DOODLE VAULT ({doodles.length})
              </h2>
              <span className="inline-flex items-center gap-1 border border-[#F4F39E]/55 bg-[#1B1B12] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#F4F39E] uppercase">
                <Lock className="h-2.5 w-2.5" />
                ADMIN ONLY
              </span>
            </div>
            <p className="font-mono text-[11px] text-[#87865B]">
              Anonymous drawings sent from the Disciplinary Team (Gebura) 560×380 canvas. Hidden
              from public visitors.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={refreshing || loading}
          onClick={() => void handleRefresh()}
          className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#F4F39E]/75 bg-[#191913] px-3 py-1.5 font-mono text-xs font-bold text-[#F4F39E] uppercase transition-colors hover:bg-[#F4F39E] hover:text-[#0A0A0A] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 font-mono text-xs text-[#F4F39E]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span>DECRYPTING PRIVATE DOODLES...</span>
        </div>
      ) : doodles.length === 0 ? (
        <div className="border border-[#2A2A22] bg-[#0B0B09] py-12 text-center font-mono text-xs text-[#87865B]">
          No doodles submitted yet. Once visitors draw on your Disciplinary Team pad, they&apos;ll
          appear right here!
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {doodles.map((doodle) => {
            const isDeleting = deletingId === doodle.id
            return (
              <div
                key={doodle.id}
                className="flex flex-col overflow-hidden border border-[#2E2E24] bg-[#0B0B09]"
              >
                <div className="border-b border-[#24241D] bg-white p-2">
                  <img
                    src={doodle.image_data}
                    alt={`Anonymous doodle from ${doodle.sender_name || 'Anonymous'}`}
                    loading="lazy"
                    className="aspect-[560/380] w-full object-contain"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-3">
                  <div>
                    <div className="truncate font-mono text-xs font-bold text-[#F4F39E]">
                      FROM: {doodle.sender_name || 'Anonymous'}
                    </div>
                    <time
                      dateTime={doodle.created_at}
                      className="mt-0.5 block font-mono text-[10px] text-[#87865B]"
                    >
                      {formatExactDateTime(doodle.created_at)}
                    </time>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadPng(doodle)}
                      className="clip-chamfer-sm inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#35C97B] bg-[#0F2116] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#35C97B] uppercase transition-colors hover:bg-[#35C97B] hover:text-[#0A0A0A]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Save PNG</span>
                    </button>

                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleDelete(doodle)}
                      className="clip-chamfer-sm inline-flex cursor-pointer items-center justify-center gap-1 border border-[#61272D] bg-[#1F0D0F] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#FF8A93] uppercase transition-colors hover:bg-[#E63946] hover:text-[#0A0A0A] disabled:opacity-55"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
