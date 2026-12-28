import { isSupabaseConfigured, supabase } from './supabaseClient'
import { prepareCommentMediaFile } from '../utils/commentMedia'

export const COMMENT_MEDIA_BUCKET = 'comment-media'

export interface BulletinCommentRow {
  id: string
  parent_id: string | null
  username: string
  message: string
  image_url: string | null
  created_at: string
}

export interface DoodleSubmissionRow {
  id: string
  sender_name: string
  image_data: string
  created_at: string
}

/**
 * Fetches all public Feedback Bulletin comments (and nested replies) ordered oldest-first
 * so threads read naturally while top-level posts can be displayed newest-first in the UI.
 */
export async function fetchBulletinComments(): Promise<BulletinCommentRow[]> {
  if (!isSupabaseConfigured || !supabase) return []
  const { data, error } = await supabase
    .from('bulletin_comments')
    .select('id, parent_id, username, message, image_url, created_at')
    .order('created_at', { ascending: true })

  if (error) throw error
  return ((data as BulletinCommentRow[] | null) ?? []).map((row) => ({
    id: String(row.id),
    parent_id: row.parent_id ? String(row.parent_id) : null,
    username: row.username ?? 'Anonymous',
    message: row.message ?? '',
    image_url: row.image_url ?? null,
    created_at: row.created_at,
  }))
}

/**
 * Optimizes a visitor image/GIF client-side (static -> <=480px WebP/JPEG, GIF -> <=1.5MB)
 * and uploads it straight into the public `comment-media` Supabase Storage bucket.
 */
export async function uploadCommentMediaFile(file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const prepared = await prepareCommentMediaFile(file)
  const objectPath = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${prepared.fileNameBase}.${prepared.extension}`

  const { error: uploadErr } = await supabase.storage
    .from(COMMENT_MEDIA_BUCKET)
    .upload(objectPath, prepared.blob, {
      cacheControl: '31536000',
      upsert: false,
      contentType: prepared.contentType,
    })

  if (uploadErr) throw uploadErr

  const { data } = supabase.storage.from(COMMENT_MEDIA_BUCKET).getPublicUrl(objectPath)
  return data.publicUrl
}

/**
 * Posts a public anonymous comment or nested reply into `bulletin_comments`.
 */
export async function postBulletinComment(input: {
  username: string
  message: string
  parent_id?: string | null
  image_url?: string | null
}): Promise<BulletinCommentRow> {
  if (!supabase) throw new Error('Supabase is not configured yet.')

  const payload = {
    username: input.username.trim(),
    message: input.message.trim(),
    parent_id: input.parent_id ?? null,
    image_url: input.image_url?.trim() || null,
  }

  const { data, error } = await supabase
    .from('bulletin_comments')
    .insert(payload)
    .select('id, parent_id, username, message, image_url, created_at')
    .single()

  if (error) throw error
  const row = data as BulletinCommentRow
  return {
    id: String(row.id),
    parent_id: row.parent_id ? String(row.parent_id) : null,
    username: row.username,
    message: row.message,
    image_url: row.image_url ?? null,
    created_at: row.created_at,
  }
}

/**
 * Admin-only: deletes a comment (and its child replies via ON DELETE CASCADE or explicit match)
 * plus removes any attached file hosted in the `comment-media` bucket.
 */
export async function deleteBulletinComment(
  target: BulletinCommentRow,
  allComments: BulletinCommentRow[] = [],
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')

  // Collect target + any nested descendant IDs so Storage files for cascade-deleted replies are also cleaned up
  const idsToRemove = new Set<string>([target.id])
  let added = true
  while (added) {
    added = false
    for (const c of allComments) {
      if (c.parent_id && idsToRemove.has(c.parent_id) && !idsToRemove.has(c.id)) {
        idsToRemove.add(c.id)
        added = true
      }
    }
  }

  const marker = `/storage/v1/object/public/${COMMENT_MEDIA_BUCKET}/`
  const storagePaths = [target, ...allComments.filter((c) => idsToRemove.has(c.id))]
    .map((c) => {
      if (!c.image_url) return null
      const idx = c.image_url.indexOf(marker)
      return idx >= 0 ? decodeURIComponent(c.image_url.slice(idx + marker.length)) : null
    })
    .filter((p): p is string => Boolean(p))

  // Delete database row(s) — delete target id (cascades) and any descendants safely
  const { error } = await supabase
    .from('bulletin_comments')
    .delete()
    .in('id', Array.from(idsToRemove))

  if (error) throw error

  // Best-effort cleanup of comment-media Storage objects
  if (storagePaths.length > 0) {
    const uniquePaths = Array.from(new Set(storagePaths))
    await supabase.storage.from(COMMENT_MEDIA_BUCKET).remove(uniquePaths)
  }
}

/**
 * Public anonymous StrawPage-style doodle submission.
 * Strictly inserts WITHOUT `.select()` because `doodle_submissions` RLS blocks public reads!
 */
export async function submitAnonymousDoodle(input: {
  sender_name: string
  image_data: string
}): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.')
  const { error } = await supabase.from('doodle_submissions').insert({
    sender_name: input.sender_name.trim() || 'Anonymous',
    image_data: input.image_data,
  })
  if (error) throw error
}

/**
 * Admin-only: fetches all private doodle submissions newest-first.
 */
export async function fetchDoodleSubmissions(): Promise<DoodleSubmissionRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('doodle_submissions')
    .select('id, sender_name, image_data, created_at')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data as DoodleSubmissionRow[] | null) ?? []).map((row) => ({
    id: String(row.id),
    sender_name: row.sender_name || 'Anonymous',
    image_data: row.image_data,
    created_at: row.created_at,
  }))
}

/**
 * Admin-only: permanently deletes a private doodle submission.
 */
export async function deleteDoodleSubmission(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('doodle_submissions').delete().eq('id', id)
  if (error) throw error
}

/**
 * Detects obvious non-Latin scripts to give MyMemory an accurate source language hint,
 * falling back to `autodetect|en` for Latin-script languages (Spanish, French, etc.).
 */
function detectLangPair(text: string): string {
  if (/[\u0E00-\u0E7F]/.test(text)) return 'th|en'
  if (/[\u3040-\u30FF]/.test(text)) return 'ja|en'
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko|en'
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh-CN|en'
  if (/[\u0400-\u04FF]/.test(text)) return 'ru|en'
  return 'autodetect|en'
}

/**
 * Free on-click client-side translation via MyMemory API.
 */
export async function translateCommentToEnglish(text: string): Promise<string> {
  const trimmed = text.trim()
  if (!trimmed) return trimmed

  const langpair = detectLangPair(trimmed.slice(0, 500))
  const endpoint = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed.slice(0, 500))}&langpair=${encodeURIComponent(langpair)}`

  const res = await fetch(endpoint)
  if (!res.ok) {
    throw new Error(`Translation service returned HTTP ${res.status}`)
  }

  const json = (await res.json()) as {
    responseStatus?: number
    responseData?: { translatedText?: string }
  }

  const translated = json.responseData?.translatedText?.trim()
  if (!translated || translated.toUpperCase().includes('PLEASE SELECT TWO DISTINCT LANGUAGES')) {
    return trimmed
  }

  // Decode basic HTML entities that MyMemory occasionally returns
  const doc = new DOMParser().parseFromString(translated, 'text/html')
  return doc.documentElement.textContent || translated
}
