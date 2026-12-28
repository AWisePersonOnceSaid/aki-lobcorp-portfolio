import { useState } from 'react'
import {
  CornerDownRight,
  ExternalLink,
  Loader2,
  MessageSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { deleteBulletinComment, type BulletinCommentRow } from '../../lib/supabaseCommunity'

interface AdminCommentsTabProps {
  comments: BulletinCommentRow[]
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

export function AdminCommentsTab({
  comments,
  loading,
  onRefresh,
  onDeleted,
  onToast,
}: AdminCommentsTabProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const byId = new Map(comments.map((c) => [c.id, c]))
  const sortedNewest = [...comments].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  )

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      setRefreshing(false)
    }
  }

  const handleDelete = async (row: BulletinCommentRow) => {
    setDeletingId(row.id)
    try {
      await deleteBulletinComment(row, comments)
      onDeleted(row.id)
      onToast(
        'success',
        `Deleted comment by "${row.username}"${row.image_url ? ' and cleaned up attached media' : ''}.`,
      )
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete comment.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#38A8F5]" />
          <div>
            <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
              RECORD TEAM (HOKMA) // PUBLIC BULLETIN MODERATION ({comments.length})
            </h2>
            <p className="font-mono text-[11px] text-[#87865B]">
              1-click Delete removes the comment, any nested replies, and its uploaded{' '}
              <code className="text-[#7BC4FA]">comment-media</code> file immediately.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={refreshing || loading}
          onClick={() => void handleRefresh()}
          className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#38A8F5]/75 bg-[#0E1822] px-3 py-1.5 font-mono text-xs font-bold text-[#7BC4FA] uppercase transition-colors hover:bg-[#38A8F5] hover:text-[#0A0A0A] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 font-mono text-xs text-[#7BC4FA]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span>LOADING BULLETIN COMMENTS...</span>
        </div>
      ) : sortedNewest.length === 0 ? (
        <div className="border border-[#2A2A22] bg-[#0B0B09] py-12 text-center font-mono text-xs text-[#87865B]">
          No public comments posted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {sortedNewest.map((row) => {
            const parent = row.parent_id ? byId.get(row.parent_id) : null
            const isDeleting = deletingId === row.id

            return (
              <div
                key={row.id}
                className="flex flex-col gap-3 border border-[#2E2E24] bg-[#0B0B09] p-4 sm:flex-row sm:items-start sm:justify-between"
                style={{
                  borderLeftWidth: 4,
                  borderLeftColor: row.parent_id ? '#7BC4FA' : '#38A8F5',
                }}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className="font-bold text-[#F4F39E]">{row.username}</span>
                    {row.parent_id && (
                      <span className="inline-flex items-center gap-1 border border-[#38A8F5]/50 bg-[#0E1D2B] px-1.5 py-0.5 text-[10px] text-[#7BC4FA]">
                        <CornerDownRight className="h-3 w-3" />
                        REPLY {parent ? `TO @${parent.username}` : ''}
                      </span>
                    )}
                    <time
                      dateTime={row.created_at}
                      className="text-[11px] text-[#87865B]"
                    >
                      {formatExactDateTime(row.created_at)}
                    </time>
                  </div>

                  <p className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#E3E2BA]">
                    {row.message}
                  </p>

                  {row.image_url && (
                    <div className="flex items-start gap-3 pt-1">
                      <a
                        href={row.image_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative inline-block overflow-hidden border border-[#36424D] bg-[#06080A]"
                      >
                        <img
                          src={row.image_url}
                          alt={`Attachment by ${row.username}`}
                          loading="lazy"
                          className="max-h-36 max-w-[220px] object-contain"
                        />
                        <span className="absolute right-1 bottom-1 inline-flex items-center gap-0.5 bg-[#0A0A0A]/85 px-1.5 py-0.5 font-mono text-[9px] text-[#7BC4FA]">
                          <ExternalLink className="h-2.5 w-2.5" />
                          OPEN
                        </span>
                      </a>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleDelete(row)}
                  className="clip-chamfer-sm inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start border border-[#61272D] bg-[#1F0D0F] px-3 py-1.5 font-mono text-xs font-bold text-[#FF8A93] uppercase transition-colors hover:bg-[#E63946] hover:text-[#0A0A0A] disabled:opacity-55"
                >
                  {isDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                </button>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
