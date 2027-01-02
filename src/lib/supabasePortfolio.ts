import {
  AUDIO_MIX_MAX,
  AUDIO_MIX_MIN,
  DEFAULT_AUDIO_MIX,
  DEFAULT_GALLERY_CATEGORIES,
  PORTFOLIO_DATA,
  type AudioMixConfig,
  type AudioMixNumericKey,
  type CharacterVoiceTone,
  type CommissionSlotItem,
  type CommissionSlotStatus,
  type CommissionStatus,
  type CommissionTier,
  type GalleryItem,
  type PortfolioDataset,
  type RiskLevel,
  type SocialLinkItem,
  type TermsRule,
  type TierPriceOption,
} from '../data/portfolioData'
import { PORTFOLIO_STORAGE_BUCKET, isSupabaseConfigured, supabase } from './supabaseClient'

export type DialogueSpeaker = 'angela' | 'laverne'
export type DialogueTriggerType = 'WELCOME_BRIEFING' | 'IDLE' | 'DRAGGED' | 'WORK' | 'SUPPRESS'

export interface SiteSettingsRow {
  id: number
  artist_name: string
  bio: string
  commission_status: CommissionStatus
  status_note: string
  commission_slots: CommissionSlotItem[]
  gallery_categories: string[]
  audio_mix: AudioMixConfig
  payment_methods: string[]
  will_draw: string[]
  wont_draw: string[]
  tos_rules: TermsRule[]
  socials: SocialLinkItem[]
  updated_at?: string
}

export interface PricingTierRow {
  id: string
  risk_level: RiskLevel
  title: string
  description: string
  price_lines: TierPriceOption[]
  background_note: string
  example_image_url?: string | null
  is_locked: boolean
  sort_order: number
}

export interface ArtworkRow {
  id: string
  title: string
  category: string
  image_url: string
  risk_level: RiskLevel
  sort_order: number
  created_at?: string
}

export interface DialogueRow {
  id: string
  speaker: DialogueSpeaker
  trigger_type: DialogueTriggerType
  text: string
  sort_order: number
}

export interface AdminBundle {
  settings: SiteSettingsRow
  tiers: PricingTierRow[]
  artworks: ArtworkRow[]
  dialogues: DialogueRow[]
}

const RISK_PE_DEFAULTS: Record<
  RiskLevel,
  { maxPeBoxes: number; goodMin: number; normalMin: number; unitPrefix: string }
> = {
  ZAYIN: { maxPeBoxes: 10, goodMin: 7, normalMin: 4, unitPrefix: 'O-01' },
  TETH: { maxPeBoxes: 12, goodMin: 8, normalMin: 5, unitPrefix: 'O-02' },
  HE: { maxPeBoxes: 16, goodMin: 11, normalMin: 6, unitPrefix: 'O-03' },
  WAW: { maxPeBoxes: 20, goodMin: 14, normalMin: 8, unitPrefix: 'O-04' },
  ALEPH: { maxPeBoxes: 24, goodMin: 18, normalMin: 10, unitPrefix: 'O-05' },
}

function asStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback
  return value
    .map((item) => (typeof item === 'string' ? item : String(item ?? '')))
    .filter((s) => s.trim().length > 0)
}

function normalizeSlotStatus(raw: unknown): CommissionSlotStatus {
  if (raw === 'OPEN' || raw === 'SKETCHING' || raw === 'IN PROGRESS' || raw === 'TAKEN') {
    return raw
  }
  return 'OPEN'
}

function asCommissionSlots(value: unknown, fallback: CommissionSlotItem[]): CommissionSlotItem[] {
  if (!Array.isArray(value) || value.length === 0) return fallback
  const parsed: CommissionSlotItem[] = []
  value.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return
    const obj = raw as Record<string, unknown>
    const slotNum = typeof obj.slot === 'number' && Number.isFinite(obj.slot) ? obj.slot : idx + 1
    const label =
      typeof obj.label === 'string' && obj.label.trim().length > 0
        ? obj.label.trim()
        : `Slot ${slotNum}`
    const note = typeof obj.note === 'string' ? obj.note : ''
    parsed.push({
      slot: slotNum,
      label,
      status: normalizeSlotStatus(obj.status),
      note,
    })
  })
  return parsed.length > 0 ? parsed : fallback
}

function asTermsRules(value: unknown, fallback: TermsRule[]): TermsRule[] {
  if (!Array.isArray(value)) return fallback
  const parsed: TermsRule[] = []
  value.forEach((raw, idx) => {
    if (typeof raw === 'string' && raw.trim()) {
      parsed.push({ number: idx + 1, title: `Rule ${idx + 1}`, detail: raw.trim() })
    } else if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>
      const title = typeof obj.title === 'string' ? obj.title : `Rule ${idx + 1}`
      const detail = typeof obj.detail === 'string' ? obj.detail : ''
      if (title.trim() || detail.trim()) {
        parsed.push({
          number: typeof obj.number === 'number' ? obj.number : idx + 1,
          title: title.trim() || `Rule ${idx + 1}`,
          detail: detail.trim(),
        })
      }
    }
  })
  return parsed.length > 0 ? parsed : fallback
}

function asSocials(value: unknown, fallback: SocialLinkItem[]): SocialLinkItem[] {
  if (!Array.isArray(value) || value.length === 0) return fallback
  const parsed: SocialLinkItem[] = []
  value.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return
    const obj = raw as Record<string, unknown>
    const platform = typeof obj.platform === 'string' ? obj.platform : `Link ${idx + 1}`
    const handle = typeof obj.handle === 'string' ? obj.handle : ''
    const url = typeof obj.url === 'string' && obj.url.trim().length > 0 ? obj.url.trim() : null
    const copyValue =
      typeof obj.copyValue === 'string' && obj.copyValue.trim().length > 0
        ? obj.copyValue.trim()
        : undefined
    parsed.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : `social-${idx + 1}`,
      platform,
      handle,
      url,
      copyValue,
      badge: typeof obj.badge === 'string' && obj.badge.trim() ? obj.badge.trim() : undefined,
      note: typeof obj.note === 'string' ? obj.note : '',
      accent: typeof obj.accent === 'string' && obj.accent ? obj.accent : '#F4F39E',
    })
  })
  return parsed.length > 0 ? parsed : fallback
}

function asPriceLines(value: unknown): TierPriceOption[] {
  if (!Array.isArray(value)) return []
  const out: TierPriceOption[] = []
  value.forEach((raw, idx) => {
    if (typeof raw === 'string' && raw.trim()) {
      const colonIdx = raw.indexOf(':')
      if (colonIdx > 0 && colonIdx < 32) {
        out.push({
          label: raw.slice(0, colonIdx).trim(),
          price: raw.slice(colonIdx + 1).trim(),
        })
      } else {
        out.push({ label: idx === 0 ? 'Standard' : `Option ${idx + 1}`, price: raw.trim() })
      }
    } else if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>
      const label = typeof obj.label === 'string' ? obj.label : `Option ${idx + 1}`
      const price = typeof obj.price === 'string' ? obj.price : ''
      if (label.trim() || price.trim()) {
        out.push({ label: label.trim() || 'Option', price: price.trim() })
      }
    }
  })
  return out
}

function normalizeRisk(raw: unknown): RiskLevel {
  if (raw === 'ZAYIN' || raw === 'TETH' || raw === 'HE' || raw === 'WAW' || raw === 'ALEPH') {
    return raw
  }
  return 'HE'
}

function normalizeStatus(raw: unknown): CommissionStatus {
  if (raw === 'OPEN' || raw === 'WAITLIST' || raw === 'CLOSED') return raw
  return PORTFOLIO_DATA.profile.status
}

function normalizeCategory(raw: unknown, fallbackCategory = 'Chibi'): string {
  if (typeof raw === 'string' && raw.trim().length > 0 && raw.trim().toLowerCase() !== 'all') {
    return raw.trim()
  }
  return fallbackCategory
}

function asGalleryCategories(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback]
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of value) {
    const clean = typeof item === 'string' ? item.trim() : ''
    if (!clean || clean.toLowerCase() === 'all') continue
    const key = clean.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      out.push(clean)
    }
  }
  return out.length > 0 ? out : [...fallback]
}

function normalizeVoiceTone(raw: unknown, fallback: CharacterVoiceTone): CharacterVoiceTone {
  if (
    raw === 'formant' ||
    raw === 'soft_synth' ||
    raw === 'crisp_retro' ||
    raw === 'raspy_gremlin'
  ) {
    return raw
  }
  return fallback
}

function clampMixChannel(key: AudioMixNumericKey, raw: unknown, fallback: number): number {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN
  if (!Number.isFinite(num)) return fallback
  const min = AUDIO_MIX_MIN[key]
  const max = AUDIO_MIX_MAX[key]
  const rounded = Math.round(num * 100) / 100
  return Math.max(min, Math.min(max, rounded))
}

export function asAudioMix(value: unknown, fallback: AudioMixConfig = DEFAULT_AUDIO_MIX): AudioMixConfig {
  if (!value || typeof value !== 'object') return { ...fallback }
  const obj = value as Record<string, unknown>
  return {
    master: clampMixChannel('master', obj.master, fallback.master),
    bgm_neutral: clampMixChannel('bgm_neutral', obj.bgm_neutral, fallback.bgm_neutral),
    bgm_warning: clampMixChannel('bgm_warning', obj.bgm_warning, fallback.bgm_warning),
    ui_clicks: clampMixChannel('ui_clicks', obj.ui_clicks, fallback.ui_clicks),
    sfx_hover: clampMixChannel('sfx_hover', obj.sfx_hover, fallback.sfx_hover),
    sfx_click: clampMixChannel('sfx_click', obj.sfx_click, fallback.sfx_click),
    sfx_glass: clampMixChannel('sfx_glass', obj.sfx_glass, fallback.sfx_glass),
    sfx_warning_click: clampMixChannel('sfx_warning_click', obj.sfx_warning_click, fallback.sfx_warning_click),
    sfx_all_die: clampMixChannel('sfx_all_die', obj.sfx_all_die, fallback.sfx_all_die),
    sfx_dont_touch_me: clampMixChannel('sfx_dont_touch_me', obj.sfx_dont_touch_me, fallback.sfx_dont_touch_me),
    sfx_tv_static: clampMixChannel('sfx_tv_static', obj.sfx_tv_static, fallback.sfx_tv_static),
    angela_voice_pitch_shift: clampMixChannel(
      'angela_voice_pitch_shift',
      obj.angela_voice_pitch_shift,
      fallback.angela_voice_pitch_shift,
    ),
    angela_voice_intonation: clampMixChannel(
      'angela_voice_intonation',
      obj.angela_voice_intonation,
      fallback.angela_voice_intonation,
    ),
    angela_voice_variation: clampMixChannel(
      'angela_voice_variation',
      obj.angela_voice_variation,
      fallback.angela_voice_variation,
    ),
    angela_voice_vol: clampMixChannel(
      'angela_voice_vol',
      obj.angela_voice_vol,
      fallback.angela_voice_vol,
    ),
    angela_voice_tone: normalizeVoiceTone(obj.angela_voice_tone, fallback.angela_voice_tone),
    laverne_voice_pitch_shift: clampMixChannel(
      'laverne_voice_pitch_shift',
      obj.laverne_voice_pitch_shift,
      fallback.laverne_voice_pitch_shift,
    ),
    laverne_voice_intonation: clampMixChannel(
      'laverne_voice_intonation',
      obj.laverne_voice_intonation,
      fallback.laverne_voice_intonation,
    ),
    laverne_voice_variation: clampMixChannel(
      'laverne_voice_variation',
      obj.laverne_voice_variation,
      fallback.laverne_voice_variation,
    ),
    laverne_voice_vol: clampMixChannel(
      'laverne_voice_vol',
      obj.laverne_voice_vol,
      fallback.laverne_voice_vol,
    ),
    laverne_voice_tone: normalizeVoiceTone(obj.laverne_voice_tone, fallback.laverne_voice_tone),
  }
}

/**
 * Default seed bundle derived straight from `PORTFOLIO_DATA`, used as an initial
 * template or graceful fallback whenever Supabase is unconfigured or empty.
 */
export function buildFallbackAdminBundle(): AdminBundle {
  const settings: SiteSettingsRow = {
    id: 1,
    artist_name: PORTFOLIO_DATA.profile.artistName,
    bio: PORTFOLIO_DATA.profile.bio,
    commission_status: PORTFOLIO_DATA.profile.status,
    status_note: PORTFOLIO_DATA.profile.statusNote,
    commission_slots: PORTFOLIO_DATA.commissionSlots.map((s) => ({ ...s })),
    gallery_categories: [...DEFAULT_GALLERY_CATEGORIES],
    audio_mix: { ...DEFAULT_AUDIO_MIX },
    payment_methods: [...PORTFOLIO_DATA.termsOfService.paymentMethods],
    will_draw: [...PORTFOLIO_DATA.termsOfService.willDraw],
    wont_draw: [...PORTFOLIO_DATA.termsOfService.wontDraw],
    tos_rules: PORTFOLIO_DATA.termsOfService.generalRules.map((r) => ({ ...r })),
    socials: PORTFOLIO_DATA.socials.map((s) => ({ ...s })),
  }

  const tiers: PricingTierRow[] = PORTFOLIO_DATA.commissionTiers.map((t, idx) => ({
    id: t.id,
    risk_level: t.risk,
    title: t.title,
    description: t.description,
    price_lines: t.priceOptions.map((o) => ({ ...o })),
    background_note: t.background,
    example_image_url: t.example_image_url ?? null,
    is_locked: Boolean(t.locked),
    sort_order: idx,
  }))

  const dialogues: DialogueRow[] = [
    ...PORTFOLIO_DATA.angelaWelcome.map((text, idx) => ({
      id: `dlg-angela-welcome-${idx + 1}`,
      speaker: 'angela' as const,
      trigger_type: 'WELCOME_BRIEFING' as const,
      text: idx === 1 ? text.replace(/\b(OPEN|WAITLIST|CLOSED)\b/, '{{STATUS}}') : text,
      sort_order: idx,
    })),
    ...PORTFOLIO_DATA.laverneDialogues.idleClick.map((text, idx) => ({
      id: `dlg-laverne-idle-${idx + 1}`,
      speaker: 'laverne' as const,
      trigger_type: 'IDLE' as const,
      text,
      sort_order: idx,
    })),
    ...PORTFOLIO_DATA.laverneDialogues.dragged.map((text, idx) => ({
      id: `dlg-laverne-drag-${idx + 1}`,
      speaker: 'laverne' as const,
      trigger_type: 'DRAGGED' as const,
      text,
      sort_order: idx,
    })),
    ...PORTFOLIO_DATA.laverneDialogues.work.map((text, idx) => ({
      id: `dlg-laverne-work-${idx + 1}`,
      speaker: 'laverne' as const,
      trigger_type: 'WORK' as const,
      text,
      sort_order: idx,
    })),
    ...PORTFOLIO_DATA.laverneDialogues.suppress.map((text, idx) => ({
      id: `dlg-laverne-suppress-${idx + 1}`,
      speaker: 'laverne' as const,
      trigger_type: 'SUPPRESS' as const,
      text,
      sort_order: idx,
    })),
  ]

  return { settings, tiers, artworks: [], dialogues }
}

/**
 * Maps Supabase pricing_tiers rows into the UI's `CommissionTier` structure,
 * preserving authentic L-Corp unit codes, PE-Box limits, and Laverne rig previews.
 */
function mapTierRowToCommissionTier(row: PricingTierRow, idx: number): CommissionTier {
  const fallbackMatch =
    PORTFOLIO_DATA.commissionTiers.find((t) => t.id === row.id) ??
    PORTFOLIO_DATA.commissionTiers.find((t) => t.risk === row.risk_level)
  const risk = normalizeRisk(row.risk_level)
  const pe = RISK_PE_DEFAULTS[risk]
  const priceOptions = asPriceLines(row.price_lines)
  const effectiveOptions =
    priceOptions.length > 0
      ? priceOptions
      : row.is_locked
        ? [{ label: 'Status', price: 'LOCKED — CLASSIFIED' }]
        : [{ label: row.title, price: 'DM for Quote' }]

  const headlinePrice = row.is_locked
    ? 'CLASSIFIED'
    : effectiveOptions.length === 1
      ? effectiveOptions[0].price
      : `${effectiveOptions[0].price} – ${effectiveOptions[effectiveOptions.length - 1].price}`

  const cleanedExampleUrl =
    typeof row.example_image_url === 'string' && row.example_image_url.trim().length > 0
      ? row.example_image_url.trim()
      : null

  return {
    id: row.id,
    unitCode:
      fallbackMatch?.unitCode ??
      `${pe.unitPrefix}-${row.is_locked ? '??' : String(idx + 1).padStart(2, '0')}`,
    risk,
    title: row.title,
    subtitle:
      fallbackMatch?.subtitle ??
      (row.is_locked ? 'Containment Sealed' : row.background_note || `${risk} Commission Tier`),
    description: row.description,
    headlinePrice,
    priceOptions: effectiveOptions,
    background: row.background_note || (row.is_locked ? 'CLASSIFIED' : 'Transparent PNG'),
    maxPeBoxes: fallbackMatch?.maxPeBoxes ?? pe.maxPeBoxes,
    goodMin: fallbackMatch?.goodMin ?? pe.goodMin,
    normalMin: fallbackMatch?.normalMin ?? pe.normalMin,
    sampleCategory:
      fallbackMatch?.sampleCategory ??
      (risk === 'ZAYIN'
        ? 'Sketches'
        : risk === 'WAW'
          ? 'Animation'
          : risk === 'ALEPH'
            ? '3D'
            : 'Chibi'),
    samplePreviewNote:
      fallbackMatch?.samplePreviewNote ??
      row.description ??
      'Delivered as a high-resolution digital asset.',
    example_image_url: cleanedExampleUrl,
    useLaverneRigPreview: fallbackMatch?.useLaverneRigPreview ?? (risk === 'HE' || risk === 'WAW'),
    locked: Boolean(row.is_locked),
  }
}

/**
 * Fetches live portfolio content from Supabase and merges it cleanly over
 * `PORTFOLIO_DATA`. If Supabase isn't configured yet or any query fails,
 * returns `PORTFOLIO_DATA` so the public portfolio never breaks.
 */
export async function fetchLivePortfolioDataset(): Promise<PortfolioDataset> {
  if (!isSupabaseConfigured || !supabase) {
    return PORTFOLIO_DATA
  }

  try {
    const [settingsRes, tiersRes, artworksRes, dialoguesRes] = await Promise.all([
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('pricing_tiers').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('artworks')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase.from('dialogues').select('*').order('sort_order', { ascending: true }),
    ])

    const settingsRow = settingsRes.data as Record<string, unknown> | null
    const tierRows = (tiersRes.data as PricingTierRow[] | null) ?? []
    const artworkRows = (artworksRes.data as ArtworkRow[] | null) ?? []
    const dialogueRows = (dialoguesRes.data as DialogueRow[] | null) ?? []

    // Profile & TOS & Socials
    const liveStatus = settingsRow
      ? normalizeStatus(settingsRow.commission_status)
      : PORTFOLIO_DATA.profile.status

    const paymentMethods = settingsRow
      ? asStringArray(settingsRow.payment_methods, PORTFOLIO_DATA.termsOfService.paymentMethods)
      : PORTFOLIO_DATA.termsOfService.paymentMethods

    const socials = settingsRow
      ? asSocials(settingsRow.socials, PORTFOLIO_DATA.socials)
      : PORTFOLIO_DATA.socials

    const creditSocial = socials.find((s) => s.platform.toLowerCase().includes('x'))
    const creditHandle = creditSocial
      ? creditSocial.handle.replace(/^@/, '')
      : PORTFOLIO_DATA.profile.creditHandle

    const profile = {
      ...PORTFOLIO_DATA.profile,
      artistName:
        settingsRow && typeof settingsRow.artist_name === 'string' && settingsRow.artist_name.trim()
          ? settingsRow.artist_name.trim()
          : PORTFOLIO_DATA.profile.artistName,
      creditHandle,
      status: liveStatus,
      statusNote:
        settingsRow && typeof settingsRow.status_note === 'string'
          ? settingsRow.status_note
          : PORTFOLIO_DATA.profile.statusNote,
      bio:
        settingsRow && typeof settingsRow.bio === 'string' && settingsRow.bio.trim()
          ? settingsRow.bio
          : PORTFOLIO_DATA.profile.bio,
    }

    const termsOfService = {
      ...PORTFOLIO_DATA.termsOfService,
      paymentHeadline:
        paymentMethods.length > 0
          ? `${paymentMethods.join(' OR ')}. ${PORTFOLIO_DATA.termsOfService.paymentRestrictions}`
          : PORTFOLIO_DATA.termsOfService.paymentHeadline,
      paymentMethods,
      willDraw: settingsRow
        ? asStringArray(settingsRow.will_draw, PORTFOLIO_DATA.termsOfService.willDraw)
        : PORTFOLIO_DATA.termsOfService.willDraw,
      wontDraw: settingsRow
        ? asStringArray(settingsRow.wont_draw, PORTFOLIO_DATA.termsOfService.wontDraw)
        : PORTFOLIO_DATA.termsOfService.wontDraw,
      generalRules: settingsRow
        ? asTermsRules(settingsRow.tos_rules, PORTFOLIO_DATA.termsOfService.generalRules)
        : PORTFOLIO_DATA.termsOfService.generalRules,
    }

    // Pricing Tiers
    const commissionTiers =
      tierRows.length > 0
        ? tierRows.map((row, idx) => mapTierRowToCommissionTier(row, idx))
        : PORTFOLIO_DATA.commissionTiers

    // Artworks: When live artworks exist in Supabase, show them alongside the live Laverne rig card
    let gallery: GalleryItem[] = PORTFOLIO_DATA.gallery
    if (artworkRows.length > 0) {
      const laverneShowcase = PORTFOLIO_DATA.gallery.find((g) => g.useLaverneComposite)
      const uploadedItems: GalleryItem[] = artworkRows.map((art, idx) => {
        const year = art.created_at ? String(new Date(art.created_at).getFullYear()) : '2026'
        const category = normalizeCategory(art.category)
        const riskTag = normalizeRisk(art.risk_level)
        return {
          id: art.id,
          code: `SPEC-${String(idx + 1).padStart(2, '0')}`,
          title: art.title,
          category,
          riskTag,
          year,
          medium: `${category} // ${riskTag} Archive`,
          description: `Uploaded specimen archived in Security Team (${category} — ${riskTag} class).`,
          imageUrl: art.image_url,
        }
      })
      gallery = laverneShowcase
        ? [
            ...uploadedItems,
            {
              ...laverneShowcase,
              code: `SPEC-${String(uploadedItems.length + 1).padStart(2, '0')}`,
            },
          ]
        : uploadedItems
    }

    // Dialogues
    const angelaWelcomeRows = dialogueRows
      .filter((d) => d.speaker === 'angela' && d.trigger_type === 'WELCOME_BRIEFING')
      .map((d) => d.text.replace(/\{\{STATUS\}\}/g, liveStatus))

    const laverneIdle = dialogueRows
      .filter((d) => d.speaker === 'laverne' && d.trigger_type === 'IDLE')
      .map((d) => d.text)
    const laverneDragged = dialogueRows
      .filter((d) => d.speaker === 'laverne' && d.trigger_type === 'DRAGGED')
      .map((d) => d.text)
    const laverneWork = dialogueRows
      .filter((d) => d.speaker === 'laverne' && d.trigger_type === 'WORK')
      .map((d) => d.text)
    const laverneSuppress = dialogueRows
      .filter((d) => d.speaker === 'laverne' && d.trigger_type === 'SUPPRESS')
      .map((d) => d.text)

    const commissionSlots = settingsRow
      ? asCommissionSlots(settingsRow.commission_slots, PORTFOLIO_DATA.commissionSlots)
      : PORTFOLIO_DATA.commissionSlots

    const galleryCategories = settingsRow
      ? asGalleryCategories(settingsRow.gallery_categories, PORTFOLIO_DATA.galleryCategories)
      : PORTFOLIO_DATA.galleryCategories

    const audioMix = settingsRow
      ? asAudioMix(settingsRow.audio_mix, DEFAULT_AUDIO_MIX)
      : { ...DEFAULT_AUDIO_MIX }

    return {
      profile,
      commissionSlots,
      commissionTiers,
      termsOfService,
      socials,
      galleryCategories,
      audioMix,
      gallery,
      angelaWelcome: angelaWelcomeRows.length > 0 ? angelaWelcomeRows : PORTFOLIO_DATA.angelaWelcome,
      laverneDialogues: {
        personality: PORTFOLIO_DATA.laverneDialogues.personality,
        idleClick: laverneIdle.length > 0 ? laverneIdle : PORTFOLIO_DATA.laverneDialogues.idleClick,
        dragged: laverneDragged.length > 0 ? laverneDragged : PORTFOLIO_DATA.laverneDialogues.dragged,
        work: laverneWork.length > 0 ? laverneWork : PORTFOLIO_DATA.laverneDialogues.work,
        suppress:
          laverneSuppress.length > 0 ? laverneSuppress : PORTFOLIO_DATA.laverneDialogues.suppress,
      },
    }
  } catch (err) {
    console.warn('[L-Corp Facility] Supabase fetch failed, using local fallback:', err)
    return PORTFOLIO_DATA
  }
}

/**
 * Loads raw database rows for the `/admin` Control Terminal editor.
 */
export async function fetchAdminBundle(): Promise<AdminBundle> {
  const fallback = buildFallbackAdminBundle()
  if (!supabase) return fallback

  const [settingsRes, tiersRes, artworksRes, dialoguesRes] = await Promise.all([
    supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('pricing_tiers').select('*').order('sort_order', { ascending: true }),
    supabase
      .from('artworks')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false }),
    supabase.from('dialogues').select('*').order('sort_order', { ascending: true }),
  ])

  if (settingsRes.error) throw settingsRes.error
  if (tiersRes.error) throw tiersRes.error
  if (artworksRes.error) throw artworksRes.error
  if (dialoguesRes.error) throw dialoguesRes.error

  const rawSettings = settingsRes.data as Record<string, unknown> | null
  const settings: SiteSettingsRow = rawSettings
    ? {
        id: 1,
        artist_name:
          typeof rawSettings.artist_name === 'string'
            ? rawSettings.artist_name
            : fallback.settings.artist_name,
        bio: typeof rawSettings.bio === 'string' ? rawSettings.bio : fallback.settings.bio,
        commission_status: normalizeStatus(rawSettings.commission_status),
        status_note:
          typeof rawSettings.status_note === 'string'
            ? rawSettings.status_note
            : fallback.settings.status_note,
        commission_slots: asCommissionSlots(
          rawSettings.commission_slots,
          fallback.settings.commission_slots,
        ),
        gallery_categories: asGalleryCategories(
          rawSettings.gallery_categories,
          fallback.settings.gallery_categories,
        ),
        audio_mix: asAudioMix(rawSettings.audio_mix, fallback.settings.audio_mix),
        payment_methods: asStringArray(
          rawSettings.payment_methods,
          fallback.settings.payment_methods,
        ),
        will_draw: asStringArray(rawSettings.will_draw, fallback.settings.will_draw),
        wont_draw: asStringArray(rawSettings.wont_draw, fallback.settings.wont_draw),
        tos_rules: asTermsRules(rawSettings.tos_rules, fallback.settings.tos_rules),
        socials: asSocials(rawSettings.socials, fallback.settings.socials),
      }
    : fallback.settings

  const rawTiers = (tiersRes.data as PricingTierRow[] | null) ?? []
  const tiers: PricingTierRow[] =
    rawTiers.length > 0
      ? rawTiers.map((t, idx) => ({
          id: t.id,
          risk_level: normalizeRisk(t.risk_level),
          title: t.title ?? '',
          description: t.description ?? '',
          price_lines: asPriceLines(t.price_lines),
          background_note: t.background_note ?? '',
          example_image_url:
            typeof t.example_image_url === 'string' && t.example_image_url.trim().length > 0
              ? t.example_image_url.trim()
              : null,
          is_locked: Boolean(t.is_locked),
          sort_order: typeof t.sort_order === 'number' ? t.sort_order : idx,
        }))
      : fallback.tiers

  const artworks: ArtworkRow[] = ((artworksRes.data as ArtworkRow[] | null) ?? []).map((a, idx) => ({
    id: a.id,
    title: a.title ?? 'Untitled Specimen',
    category: normalizeCategory(a.category),
    image_url: a.image_url ?? '',
    risk_level: normalizeRisk(a.risk_level),
    sort_order: typeof a.sort_order === 'number' ? a.sort_order : idx,
    created_at: a.created_at,
  }))

  const rawDialogues = (dialoguesRes.data as DialogueRow[] | null) ?? []
  const dialogues: DialogueRow[] =
    rawDialogues.length > 0
      ? rawDialogues.map((d, idx) => ({
          id: d.id,
          speaker: d.speaker === 'angela' ? 'angela' : 'laverne',
          trigger_type: d.trigger_type,
          text: d.text ?? '',
          sort_order: typeof d.sort_order === 'number' ? d.sort_order : idx,
        }))
      : fallback.dialogues

  return { settings, tiers, artworks, dialogues }
}

export async function updateCommissionStatusLive(
  status: CommissionStatus,
  currentSettings: SiteSettingsRow,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('site_settings').upsert(
    {
      ...currentSettings,
      id: 1,
      commission_status: status,
    },
    { onConflict: 'id' },
  )
  if (error) throw error
}

export async function saveSiteSettingsRow(settings: SiteSettingsRow): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('site_settings')
    .upsert({ ...settings, id: 1 }, { onConflict: 'id' })
  if (error) throw error
}

export async function savePricingTiers(
  tiers: PricingTierRow[],
  deletedIds: string[],
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (deletedIds.length > 0) {
    const { error: delErr } = await supabase.from('pricing_tiers').delete().in('id', deletedIds)
    if (delErr) throw delErr
  }
  if (tiers.length > 0) {
    const normalized = tiers.map((t, idx) => ({
      id: t.id,
      risk_level: t.risk_level,
      title: t.title.trim() || 'Untitled Tier',
      description: t.description.trim(),
      price_lines: t.price_lines,
      background_note: t.background_note.trim(),
      example_image_url:
        typeof t.example_image_url === 'string' && t.example_image_url.trim().length > 0
          ? t.example_image_url.trim()
          : null,
      is_locked: Boolean(t.is_locked),
      sort_order: idx,
    }))
    const { error } = await supabase
      .from('pricing_tiers')
      .upsert(normalized, { onConflict: 'id' })
    if (error) throw error
  }
}

export async function uploadPortfolioArtworkFile(file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const safeExt = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
  const safeBase = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '_')
    .slice(0, 40)
  const objectPath = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeBase || 'art'}.${safeExt || 'png'}`

  const { error: uploadErr } = await supabase.storage
    .from(PORTFOLIO_STORAGE_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '31536000',
      upsert: false,
      contentType: file.type || undefined,
    })

  if (uploadErr) throw uploadErr

  const { data } = supabase.storage.from(PORTFOLIO_STORAGE_BUCKET).getPublicUrl(objectPath)
  return data.publicUrl
}

export async function saveArtworks(
  artworks: ArtworkRow[],
  deletedRows: ArtworkRow[],
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')

  if (deletedRows.length > 0) {
    const delIds = deletedRows.map((r) => r.id)
    const { error: delErr } = await supabase.from('artworks').delete().in('id', delIds)
    if (delErr) throw delErr

    // Clean up corresponding files inside `portfolio-art` bucket if stored there
    const marker = `/storage/v1/object/public/${PORTFOLIO_STORAGE_BUCKET}/`
    const storagePaths = deletedRows
      .map((r) => {
        const idx = r.image_url.indexOf(marker)
        return idx >= 0 ? decodeURIComponent(r.image_url.slice(idx + marker.length)) : null
      })
      .filter((p): p is string => Boolean(p))
    if (storagePaths.length > 0) {
      await supabase.storage.from(PORTFOLIO_STORAGE_BUCKET).remove(storagePaths)
    }
  }

  if (artworks.length > 0) {
    const normalized = artworks.map((a, idx) => ({
      id: a.id,
      title: a.title.trim() || 'Untitled Specimen',
      category: a.category,
      image_url: a.image_url.trim(),
      risk_level: a.risk_level,
      sort_order: idx,
    }))
    const { error } = await supabase.from('artworks').upsert(normalized, { onConflict: 'id' })
    if (error) throw error
  }
}

export async function saveDialogues(
  dialogues: DialogueRow[],
  deletedIds: string[],
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (deletedIds.length > 0) {
    const { error: delErr } = await supabase.from('dialogues').delete().in('id', deletedIds)
    if (delErr) throw delErr
  }
  if (dialogues.length > 0) {
    const normalized = dialogues
      .filter((d) => d.text.trim().length > 0)
      .map((d, idx) => ({
        id: d.id,
        speaker: d.speaker,
        trigger_type: d.trigger_type,
        text: d.text.trim(),
        sort_order: idx,
      }))
    if (normalized.length > 0) {
      const { error } = await supabase.from('dialogues').upsert(normalized, { onConflict: 'id' })
      if (error) throw error
    }
  }
}
