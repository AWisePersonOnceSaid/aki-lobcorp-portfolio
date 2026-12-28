import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CornerDownRight,
  ImagePlus,
  Languages,
  Link2,
  Loader2,
  MessageSquare,
  Send,
  X,
} from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { isSupabaseConfigured } from '../../lib/supabaseClient'
import {
  fetchBulletinComments,
  postBulletinComment,
  translateCommentToEnglish,
  uploadCommentMediaFile,
  type BulletinCommentRow,
} from '../../lib/supabaseCommunity'
import { validateDirectMediaUrl } from '../../utils/commentMedia'
import {
  COMMENT_MAX_CHARS,
  USERNAME_MAX_CHARS,
  checkProfanity,
  getRemainingCooldownSeconds,
  isDuplicateBackToBackMessage,
  recordBulletinPost,
} from '../../utils/moderationFilter'

function formatTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface CommentNode extends BulletinCommentRow {
  replies: CommentNode[]
}

function buildCommentTree(rows: BulletinCommentRow[]): CommentNode[] {
  const map = new Map<string, CommentNode>()
  for (const row of rows) {
    map.set(row.id, { ...row, replies: [] })
  }
  const roots: CommentNode[] = []
  for (const row of rows) {
    const node = map.get(row.id)!
    if (row.parent_id && map.has(row.parent_id)) {
      map.get(row.parent_id)!.replies.push(node)
    } else {
      roots.push(node)
    }
  }
  // Show newest top-level threads first; keep nested replies chronological
  roots.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  return roots
}

interface CommentItemCardProps {
  node: CommentNode
  depth: number
  onReply: (comment: BulletinCommentRow) => void
  translations: Record<string, { text: string; showing: boolean; loading: boolean; error?: string }>
  onToggleTranslate: (comment: BulletinCommentRow) => void
}

function CommentItemCard({
  node,
  depth,
  onReply,
  translations,
  onToggleTranslate,
}: CommentItemCardProps) {
  const [imgBroken, setImgBroken] = useState(false)
  const tr = translations[node.id]
  const displayMessage = tr?.showing && tr.text ? tr.text : node.message
  const initial = (node.username.trim()[0] || '?').toUpperCase()

  return (
    <div
      className={
        depth > 0 ? 'mt-2.5 border-l-2 border-[#38A8F5]/45 pl-3 sm:pl-4' : 'border border-[#2A333B] bg-[#0B0E11] p-3.5'
      }
    >
      <div className={depth > 0 ? 'border border-[#242D35] bg-[#0D1115] p-3' : ''}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center border border-[#38A8F5]/70 bg-[#122230] font-mono text-xs font-bold text-[#7BC4FA]">
              {initial}
            </span>
            <span className="truncate font-mono text-xs font-bold text-[#F4F39E]">
              {node.username}
            </span>
            {depth > 0 && (
              <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#38A8F5]">
                <CornerDownRight className="h-3 w-3" />
                REPLY
              </span>
            )}
          </div>
          <time
            dateTime={node.created_at}
            className="font-mono text-[10px] tracking-[0.06em] text-[#7D8B99]"
          >
            {formatTimestamp(node.created_at)}
          </time>
        </div>

        <p className="mt-2 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#E3E2BA]">
          {displayMessage}
        </p>

        {tr?.showing && (
          <div className="mt-1 font-mono text-[10px] text-[#7BC4FA]">
            Translated to English via MyMemory
          </div>
        )}
        {tr?.error && (
          <div className="mt-1 font-mono text-[10px] text-[#FF8A93]">{tr.error}</div>
        )}

        {node.image_url && !imgBroken && (
          <div className="mt-2.5">
            <a
              href={node.image_url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open attached image in new tab"
              className="inline-block max-w-full overflow-hidden border border-[#2F3D4A] bg-[#07090B]"
            >
              <img
                src={node.image_url}
                alt={`Attachment by ${node.username}`}
                loading="lazy"
                decoding="async"
                onError={() => setImgBroken(true)}
                className="max-h-56 max-w-full object-contain"
              />
            </a>
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#1E262E] pt-2">
          <button
            type="button"
            onClick={() => onReply(node)}
            className="inline-flex cursor-pointer items-center gap-1 border border-[#2F3D4A] bg-[#10161C] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C8C794] uppercase transition-colors hover:border-[#38A8F5] hover:text-[#7BC4FA]"
          >
            <CornerDownRight className="h-3 w-3" />
            <span>Reply</span>
          </button>

          <button
            type="button"
            disabled={tr?.loading}
            onClick={() => onToggleTranslate(node)}
            className="inline-flex cursor-pointer items-center gap-1 border border-[#2F3D4A] bg-[#10161C] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#7BC4FA] uppercase transition-colors hover:border-[#7BC4FA] hover:bg-[#142535] disabled:opacity-60"
          >
            {tr?.loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Languages className="h-3 w-3" />
            )}
            <span>
              {tr?.loading
                ? 'Translating...'
                : tr?.showing
                  ? 'Show Original'
                  : 'Translate to English'}
            </span>
          </button>
        </div>
      </div>

      {node.replies.length > 0 && (
        <div className="space-y-2">
          {node.replies.map((child) => (
            <CommentItemCard
              key={child.id}
              node={child}
              depth={Math.min(depth + 1, 3)}
              onReply={onReply}
              translations={translations}
              onToggleTranslate={onToggleTranslate}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Toyhouse-style public anonymous Feedback Bulletin with nested replies,
 * low-res image/GIF attachments, MyMemory English translation, profanity
 * filter (EN + leetspeak + Thai), 30s cooldown, duplicate guard, and honeypot.
 */
export function FeedbackBulletinPanel() {
  const { playSfx } = useFacility()
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [comments, setComments] = useState<BulletinCommentRow[]>([])
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [username, setUsername] = useState('')
  const [message, setMessage] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [replyingTo, setReplyingTo] = useState<BulletinCommentRow | null>(null)

  const [mediaMode, setMediaMode] = useState<'none' | 'file' | 'url'>('none')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedFilePreview, setSelectedFilePreview] = useState<string | null>(null)
  const [directUrl, setDirectUrl] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [warningMsg, setWarningMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [cooldownSec, setCooldownSec] = useState<number>(() => getRemainingCooldownSeconds())

  const [translations, setTranslations] = useState<
    Record<string, { text: string; showing: boolean; loading: boolean; error?: string }>
  >({})

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let active = true
    void fetchBulletinComments()
      .then((rows) => {
        if (!active) return
        setComments(rows)
        setLoadError(null)
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : 'Failed to load comments.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Live cooldown ticker when a user just posted
  useEffect(() => {
    if (cooldownSec <= 0) return
    const timer = window.setInterval(() => {
      const rem = getRemainingCooldownSeconds()
      setCooldownSec(rem)
      if (rem <= 0) window.clearInterval(timer)
    }, 500)
    return () => window.clearInterval(timer)
  }, [cooldownSec])

  // Clean up preview object URL on unmount/change
  useEffect(() => {
    return () => {
      if (selectedFilePreview) URL.revokeObjectURL(selectedFilePreview)
    }
  }, [selectedFilePreview])

  const tree = useMemo(() => buildCommentTree(comments), [comments])

  const clearAttachment = () => {
    if (selectedFilePreview) URL.revokeObjectURL(selectedFilePreview)
    setSelectedFile(null)
    setSelectedFilePreview(null)
    setDirectUrl('')
    setMediaMode('none')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setWarningMsg(null)
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
    if (!file.type.startsWith('image/') && !isGif) {
      setWarningMsg('Only PNG, JPG, WebP, or GIF files can be attached.')
      e.target.value = ''
      return
    }
    if (isGif && file.size > 1.5 * 1024 * 1024) {
      setWarningMsg('GIF attachment exceeds the 1.5 MB limit. Please choose a smaller GIF.')
      e.target.value = ''
      return
    }
    if (selectedFilePreview) URL.revokeObjectURL(selectedFilePreview)
    setSelectedFile(file)
    setSelectedFilePreview(URL.createObjectURL(file))
    setDirectUrl('')
    setMediaMode('file')
  }

  const handleReplyClick = (target: BulletinCommentRow) => {
    playSfx('click')
    setReplyingTo(target)
    setWarningMsg(null)
    messageInputRef.current?.focus()
    messageInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleToggleTranslate = async (comment: BulletinCommentRow) => {
    playSfx('click')
    const existing = translations[comment.id]
    if (existing?.text) {
      setTranslations((prev) => ({
        ...prev,
        [comment.id]: { ...existing, showing: !existing.showing, error: undefined },
      }))
      return
    }

    setTranslations((prev) => ({
      ...prev,
      [comment.id]: { text: '', showing: false, loading: true },
    }))
    try {
      const translated = await translateCommentToEnglish(comment.message)
      setTranslations((prev) => ({
        ...prev,
        [comment.id]: { text: translated, showing: true, loading: false },
      }))
    } catch {
      setTranslations((prev) => ({
        ...prev,
        [comment.id]: {
          text: '',
          showing: false,
          loading: false,
          error: 'Translation unavailable right now. Please try again shortly.',
        },
      }))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setWarningMsg(null)
    setSuccessMsg(null)

    // 1. Silent bot honeypot check
    if (honeypot.trim().length > 0) {
      setSuccessMsg('Comment posted to the bulletin!')
      setMessage('')
      return
    }

    const cleanName = username.trim()
    const cleanMsg = message.trim()

    if (!cleanName) {
      setWarningMsg('Please enter a chosen username before posting.')
      return
    }
    if (cleanName.length > USERNAME_MAX_CHARS) {
      setWarningMsg(`Username must be ${USERNAME_MAX_CHARS} characters or fewer.`)
      return
    }
    if (!cleanMsg) {
      setWarningMsg('Please write a comment before posting.')
      return
    }
    if (cleanMsg.length > COMMENT_MAX_CHARS) {
      setWarningMsg(`Comments are capped at ${COMMENT_MAX_CHARS} characters.`)
      return
    }

    // 2. Anti-swearing & slur filter on BOTH username and comment body
    const nameCheck = checkProfanity(cleanName)
    if (!nameCheck.ok) {
      setWarningMsg(nameCheck.reason ?? 'Username blocked by profanity filter.')
      return
    }
    const msgCheck = checkProfanity(cleanMsg)
    if (!msgCheck.ok) {
      setWarningMsg(msgCheck.reason ?? 'Comment blocked by profanity filter.')
      return
    }

    // 3. Anti-spam cooldown & duplicate back-to-back check
    const remaining = getRemainingCooldownSeconds()
    if (remaining > 0) {
      setCooldownSec(remaining)
      setWarningMsg(`Anti-spam cooldown active — please wait ${remaining}s before posting again.`)
      return
    }
    if (isDuplicateBackToBackMessage(cleanMsg)) {
      setWarningMsg('Duplicate message detected — please write something different!')
      return
    }

    // 4. Optional direct image URL validation
    let finalImageUrl: string | null = null
    if (mediaMode === 'url' && directUrl.trim()) {
      const checkUrl = validateDirectMediaUrl(directUrl)
      if (!checkUrl.ok) {
        setWarningMsg(checkUrl.error ?? 'Invalid image URL.')
        return
      }
      finalImageUrl = checkUrl.url ?? null
    }

    if (!isSupabaseConfigured) {
      setWarningMsg('Supabase is not configured in this environment yet.')
      return
    }

    setSubmitting(true)
    try {
      if (mediaMode === 'file' && selectedFile) {
        finalImageUrl = await uploadCommentMediaFile(selectedFile)
      }

      const created = await postBulletinComment({
        username: cleanName,
        message: cleanMsg,
        parent_id: replyingTo?.id ?? null,
        image_url: finalImageUrl,
      })

      recordBulletinPost(cleanMsg)
      setCooldownSec(getRemainingCooldownSeconds())
      setComments((prev) => [...prev, created])
      setMessage('')
      setReplyingTo(null)
      clearAttachment()
      playSfx('copySuccess')
      setSuccessMsg('Feedback logged to the Record Team bulletin!')
      window.setTimeout(() => setSuccessMsg(null), 4000)
    } catch (err) {
      setWarningMsg(
        err instanceof Error ? err.message : 'Could not post comment. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      id="record-feedback-bulletin"
      className="flex flex-col border-2 border-[#94A3B8]/75 bg-[#0C0F13]/95 shadow-[0_0_32px_rgba(203,213,225,0.1)]"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-[#2C3642] bg-[#11161D] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-4 w-4 text-[#CBD5E1]" />
          <div>
            <h3 className="font-display text-lg font-bold tracking-[0.08em] text-[#F1F5F9] uppercase">
              ANONYMOUS FEEDBACK BULLETIN
            </h3>
            <p className="font-mono text-[11px] text-[#94A3B8]">Comment your feedback here.</p>
          </div>
        </div>
        <span className="border border-[#94A3B8]/65 bg-[#0B1016] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#CBD5E1] uppercase">
          {comments.length} {comments.length === 1 ? 'RECORD' : 'RECORDS'}
        </span>
      </div>

      {/* Composer Form */}
      <form
        id="bulletin-comment-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-3 border-b border-[#23303B] bg-[#0A0D10] p-4"
      >
        {/* Bot Honeypot (hidden from human visitors & screen readers) */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="bulletin-hp-website">Website</label>
          <input
            id="bulletin-hp-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {replyingTo && (
          <div className="flex items-center justify-between gap-2 border border-[#38A8F5]/65 bg-[#102030] px-3 py-1.5 font-mono text-[11px] text-[#A8DCFF]">
            <span className="truncate">
              Replying to <strong className="text-[#F4F39E]">@{replyingTo.username}</strong>:{' '}
              &ldquo;{replyingTo.message.slice(0, 60)}
              {replyingTo.message.length > 60 ? '…' : ''}&rdquo;
            </span>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="shrink-0 cursor-pointer border border-[#38A8F5]/50 px-1.5 py-0.5 text-[10px] text-[#F4F39E] hover:bg-[#38A8F5] hover:text-[#0A0A0A]"
            >
              CANCEL
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="bulletin-username-input"
              className="mb-1 block font-mono text-[10px] font-bold tracking-[0.12em] text-[#8BBCE0] uppercase"
            >
              Username *
            </label>
            <input
              id="bulletin-username-input"
              type="text"
              maxLength={USERNAME_MAX_CHARS}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Your name or handle..."
              className="w-full border border-[#2D3B47] bg-[#07090B] px-3 py-2 font-mono text-xs text-[#F4F39E] placeholder:text-[#5B6875] focus:border-[#38A8F5] focus:outline-none"
            />
          </div>

          <div className="flex flex-col justify-end">
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#2F4659] bg-[#0E1822] px-2.5 py-2 font-mono text-[10px] font-bold text-[#7BC4FA] uppercase transition-colors hover:border-[#38A8F5] hover:bg-[#142535]">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Attach Photo / GIF</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  if (mediaMode === 'url') {
                    clearAttachment()
                  } else {
                    if (selectedFilePreview) URL.revokeObjectURL(selectedFilePreview)
                    setSelectedFile(null)
                    setSelectedFilePreview(null)
                    setMediaMode('url')
                  }
                }}
                className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-2 font-mono text-[10px] font-bold uppercase transition-colors ${
                  mediaMode === 'url'
                    ? 'border-[#38A8F5] bg-[#38A8F5] text-[#0A0A0A]'
                    : 'border-[#2F4659] bg-[#0E1822] text-[#C8C794] hover:border-[#38A8F5] hover:text-[#7BC4FA]'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Image URL</span>
              </button>
            </div>
          </div>
        </div>

        {/* Optional Attachment Preview / URL Input */}
        {mediaMode === 'file' && selectedFile && selectedFilePreview && (
          <div className="flex items-center justify-between gap-3 border border-[#2D3F4F] bg-[#0D141B] p-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={selectedFilePreview}
                alt="Attachment preview"
                className="h-12 w-12 shrink-0 border border-[#2F4659] bg-[#07090B] object-contain"
              />
              <div className="min-w-0 font-mono text-[10px]">
                <div className="truncate font-bold text-[#F4F39E]">{selectedFile.name}</div>
                <div className="text-[#7BC4FA]">
                  {selectedFile.type === 'image/gif'
                    ? `GIF (${(selectedFile.size / 1024).toFixed(0)} KB / max 1.5 MB)`
                    : 'Auto-optimized to ≤480px WebP on upload'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Remove attachment"
              className="cursor-pointer border border-[#522429] bg-[#1E0E10] p-1 text-[#FF8A93] hover:bg-[#E63946] hover:text-[#0A0A0A]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {mediaMode === 'url' && (
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={directUrl}
              onChange={(e) => setDirectUrl(e.target.value)}
              placeholder="Paste direct https:// image or GIF URL..."
              className="flex-1 border border-[#2D3B47] bg-[#07090B] px-3 py-1.5 font-mono text-xs text-[#F4F39E] placeholder:text-[#5B6875] focus:border-[#38A8F5] focus:outline-none"
            />
            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Cancel URL attachment"
              className="cursor-pointer border border-[#522429] bg-[#1E0E10] p-1.5 text-[#FF8A93] hover:bg-[#E63946] hover:text-[#0A0A0A]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Message Textarea */}
        <div>
          <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
            <label
              htmlFor="bulletin-message-input"
              className="font-bold tracking-[0.12em] text-[#8BBCE0] uppercase"
            >
              Message *
            </label>
            <span
              className={
                message.length > COMMENT_MAX_CHARS - 50 ? 'text-[#F4A236]' : 'text-[#6C7A88]'
              }
            >
              {message.length} / {COMMENT_MAX_CHARS}
            </span>
          </div>
          <textarea
            ref={messageInputRef}
            id="bulletin-message-input"
            rows={3}
            maxLength={COMMENT_MAX_CHARS}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Leave feedback, art thoughts, or say hi! (No account needed)"
            className="w-full border border-[#2D3B47] bg-[#07090B] px-3 py-2 font-mono text-xs leading-relaxed text-[#F4F39E] placeholder:text-[#5B6875] focus:border-[#38A8F5] focus:outline-none"
          />
        </div>

        {/* Warning / Success Feedback */}
        {warningMsg && (
          <div
            id="bulletin-warning-banner"
            role="alert"
            className="flex items-start gap-2 border border-[#E63946] bg-[#240B0D] px-3 py-2 font-mono text-[11px] text-[#FF9CA4]"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E63946]" />
            <span>{warningMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            id="bulletin-success-banner"
            role="status"
            className="flex items-center gap-2 border border-[#1EF232] bg-[#0B2010] px-3 py-2 font-mono text-[11px] text-[#A8FFB1]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1EF232]" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-[#6C7A88]">
            Cognition Filter active • 30s anti-spam cooldown
          </span>

          <button
            id="bulletin-submit-btn"
            type="submit"
            disabled={submitting || cooldownSec > 0}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 bg-[#38A8F5] px-4 py-2 font-display text-sm font-bold tracking-[0.12em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#F4F39E] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting
                ? 'TRANSMITTING...'
                : cooldownSec > 0
                  ? `COOLDOWN (${cooldownSec}s)`
                  : replyingTo
                    ? 'POST REPLY'
                    : 'POST COMMENT'}
            </span>
          </button>
        </div>
      </form>

      {/* Public Comment Feed */}
      <div className="max-h-[540px] flex-1 space-y-3 overflow-y-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center py-10 font-mono text-xs text-[#7BC4FA]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            <span>LOADING BULLETIN FEED...</span>
          </div>
        ) : loadError ? (
          <div className="border border-[#E63946]/60 bg-[#200B0D] p-4 font-mono text-xs text-[#FF9CA4]">
            Could not load bulletin comments: {loadError}
          </div>
        ) : tree.length === 0 ? (
          <div className="border border-[#23303B] bg-[#0A0D10] py-10 text-center font-mono text-xs text-[#7D8B99]">
            No comments on the bulletin yet. Be the first visitor to leave feedback!
          </div>
        ) : (
          tree.map((rootNode) => (
            <CommentItemCard
              key={rootNode.id}
              node={rootNode}
              depth={0}
              onReply={handleReplyClick}
              translations={translations}
              onToggleTranslate={(c) => void handleToggleTranslate(c)}
            />
          ))
        )}
      </div>
    </div>
  )
}
