import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import {
  CheckCircle2,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  LogOut,
  MessageCircle,
  MessageSquare,
  Paintbrush,
  Save,
  Shield,
  ShieldAlert,
  Sliders,
  User,
} from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import type { CommissionStatus } from '../../data/portfolioData'
import {
  fetchLaverneAnimations,
  type LaverneAnimationMap,
} from '../../lib/laverneAnimator'
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient'
import {
  fetchBulletinComments,
  fetchDoodleSubmissions,
  type BulletinCommentRow,
  type DoodleSubmissionRow,
} from '../../lib/supabaseCommunity'
import {
  buildFallbackAdminBundle,
  fetchAdminBundle,
  saveArtworks,
  saveDialogues,
  savePricingTiers,
  saveSiteSettingsRow,
  updateCommissionStatusLive,
  type ArtworkRow,
  type DialogueRow,
  type PricingTierRow,
  type SiteSettingsRow,
} from '../../lib/supabasePortfolio'
import { LobCorpEmblem } from '../LobCorpEmblem'
import { AdminAnimatorTab } from './animator/AdminAnimatorTab'
import { AdminAudioMixerTab } from './AdminAudioMixerTab'
import { AdminCommentsTab } from './AdminCommentsTab'
import { AdminDialoguesTab } from './AdminDialoguesTab'
import { AdminDoodlesTab } from './AdminDoodlesTab'
import { AdminGalleryTab } from './AdminGalleryTab'
import { AdminLoginGate } from './AdminLoginGate'
import { AdminPricingTosTab } from './AdminPricingTosTab'
import { AdminProfileTab } from './AdminProfileTab'

type AdminTab =
  | 'profile'
  | 'pricing'
  | 'gallery'
  | 'dialogues'
  | 'comments'
  | 'doodles'
  | 'animator'
  | 'audio'

interface ToastState {
  id: number
  kind: 'success' | 'error'
  message: string
}

const STATUS_BUTTONS: {
  value: CommissionStatus
  label: string
  sub: string
  activeBg: string
  activeBorder: string
  glow: string
}[] = [
  {
    value: 'OPEN',
    label: 'OPEN',
    sub: 'Accepting Work Orders',
    activeBg: '#1EF232',
    activeBorder: '#1EF232',
    glow: 'rgba(30,242,50,0.35)',
  },
  {
    value: 'WAITLIST',
    label: 'WAITLIST',
    sub: 'Queue / Reserve Slot',
    activeBg: '#F4A236',
    activeBorder: '#F4A236',
    glow: 'rgba(244,162,54,0.35)',
  },
  {
    value: 'CLOSED',
    label: 'CLOSED',
    sub: 'Containment Reset',
    activeBg: '#E63946',
    activeBorder: '#E63946',
    glow: 'rgba(230,57,70,0.38)',
  },
]

export function AdminDashboard() {
  const { refreshPortfolioData, refreshLaverneAnimations } = useFacility()

  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured)
  const [session, setSession] = useState<Session | null>(null)
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)
  const [saving, setSaving] = useState<boolean>(false)
  const [statusSaving, setStatusSaving] = useState<boolean>(false)
  const [activeTab, setActiveTab] = useState<AdminTab>('profile')
  const [hasUnsaved, setHasUnsaved] = useState<boolean>(false)
  const [toast, setToast] = useState<ToastState | null>(null)

  const dataLoading = Boolean(session && loadedUserId !== session.user.id)

  const initial = buildFallbackAdminBundle()
  const [settings, setSettings] = useState<SiteSettingsRow>(initial.settings)
  const [tiers, setTiers] = useState<PricingTierRow[]>(initial.tiers)
  const [artworks, setArtworks] = useState<ArtworkRow[]>(initial.artworks)
  const [dialogues, setDialogues] = useState<DialogueRow[]>(initial.dialogues)
  const [comments, setComments] = useState<BulletinCommentRow[]>([])
  const [doodles, setDoodles] = useState<DoodleSubmissionRow[]>([])
  const [animationClips, setAnimationClips] = useState<LaverneAnimationMap>({})

  const [deletedTierIds, setDeletedTierIds] = useState<string[]>([])
  const [deletedArtworks, setDeletedArtworks] = useState<ArtworkRow[]>([])
  const [deletedDialogueIds, setDeletedDialogueIds] = useState<string[]>([])

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    const id = Date.now()
    setToast({ id, kind, message })
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev))
    }, 4000)
  }, [])

  const reloadComments = useCallback(async () => {
    try {
      const rows = await fetchBulletinComments()
      setComments(rows)
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? `Failed to refresh comments: ${err.message}` : 'Refresh failed.',
      )
    }
  }, [showToast])

  const reloadDoodles = useCallback(async () => {
    try {
      const rows = await fetchDoodleSubmissions()
      setDoodles(rows)
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? `Failed to refresh doodles: ${err.message}` : 'Refresh failed.',
      )
    }
  }, [showToast])

  // Subscribe to Supabase Auth session
  useEffect(() => {
    if (!supabase) return
    let mounted = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session ?? null)
      setAuthLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  // Load admin data bundle + public bulletin comments + private doodles + Laverne animation clips
  useEffect(() => {
    if (!session || !supabase) return
    const currentUserId = session.user.id
    let mounted = true
    void Promise.allSettled([
      fetchAdminBundle(),
      fetchBulletinComments(),
      fetchDoodleSubmissions(),
      fetchLaverneAnimations(),
    ])
      .then(([bundleRes, commentsRes, doodlesRes, animsRes]) => {
        if (!mounted) return
        if (bundleRes.status === 'fulfilled') {
          const bundle = bundleRes.value
          setSettings(bundle.settings)
          setTiers(bundle.tiers)
          setArtworks(bundle.artworks)
          setDialogues(bundle.dialogues)
          setDeletedTierIds([])
          setDeletedArtworks([])
          setDeletedDialogueIds([])
          setHasUnsaved(false)
        } else {
          showToast(
            'error',
            bundleRes.reason instanceof Error
              ? `Failed to load Supabase data: ${bundleRes.reason.message}`
              : 'Failed to load Supabase data.',
          )
        }
        if (commentsRes.status === 'fulfilled') {
          setComments(commentsRes.value)
        }
        if (doodlesRes.status === 'fulfilled') {
          setDoodles(doodlesRes.value)
        }
        if (animsRes.status === 'fulfilled') {
          setAnimationClips(animsRes.value)
        }
      })
      .finally(() => {
        if (mounted) setLoadedUserId(currentUserId)
      })

    return () => {
      mounted = false
    }
  }, [session, showToast])

  const handleInstantStatusToggle = async (nextStatus: CommissionStatus) => {
    if (statusSaving || settings.commission_status === nextStatus) return
    const prevSettings = settings
    const updatedSettings: SiteSettingsRow = { ...settings, commission_status: nextStatus }
    setSettings(updatedSettings)
    setStatusSaving(true)
    try {
      await updateCommissionStatusLive(nextStatus, updatedSettings)
      await refreshPortfolioData()
      showToast(
        'success',
        `Commission status set to ${nextStatus} — live site, Angela & Ordeal banner updated!`,
      )
    } catch (err) {
      setSettings(prevSettings)
      showToast(
        'error',
        err instanceof Error ? `Status update failed: ${err.message}` : 'Status update failed.',
      )
    } finally {
      setStatusSaving(false)
    }
  }

  const handleSaveAll = async () => {
    if (saving) return
    setSaving(true)
    try {
      await Promise.all([
        saveSiteSettingsRow(settings),
        savePricingTiers(tiers, deletedTierIds),
        saveArtworks(artworks, deletedArtworks),
        saveDialogues(dialogues, deletedDialogueIds),
      ])
      setDeletedTierIds([])
      setDeletedArtworks([])
      setDeletedDialogueIds([])
      setHasUnsaved(false)
      await refreshPortfolioData()
      showToast('success', 'All facility changes saved to Supabase and published live!')
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? `Save failed: ${err.message}` : 'Failed to save changes.',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0A0A] font-mono text-xs tracking-[0.18em] text-[#F4F39E] uppercase">
        <Loader2 className="mr-2.5 h-4 w-4 animate-spin text-[#E63946]" />
        <span>VERIFYING MANAGER CLEARANCE...</span>
      </div>
    )
  }

  if (!isSupabaseConfigured || !session) {
    return <AdminLoginGate />
  }

  return (
    <div id="admin-control-terminal" className="min-h-screen bg-[#0A0A0A] pb-24 text-[#F4F39E]">
      <div className="pointer-events-none fixed inset-0 crt-scanlines opacity-55" />

      {/* Sticky Top Control Bar */}
      <header className="sticky top-0 z-40 border-b border-[#38382C] bg-[#0C0C0A]/96 backdrop-blur-xs">
        <div className="h-2 w-full hazard-yellow opacity-90" />
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <LobCorpEmblem size={36} className="shrink-0" />
            <div className="leading-tight">
              <div className="font-mono text-[10px] tracking-[0.18em] text-[#E63946] uppercase">
                CONTROL TERMINAL // {session.user.email}
              </div>
              <h1 className="font-display text-xl font-bold tracking-[0.08em] text-[#F4F39E] uppercase">
                AKI SATO // PORTFOLIO ADMIN
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="admin-save-button"
              type="button"
              disabled={saving || dataLoading}
              onClick={() => void handleSaveAll()}
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 font-display text-sm font-bold tracking-[0.12em] uppercase transition-colors disabled:opacity-60 ${
                hasUnsaved
                  ? 'bg-[#1EF232] text-[#0A0A0A] shadow-[0_0_18px_rgba(30,242,50,0.4)] hover:bg-[#F4F39E]'
                  : 'bg-[#F4F39E] text-[#0A0A0A] hover:bg-[#1EF232]'
              }`}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saving ? 'Saving...' : hasUnsaved ? 'Save Changes *' : 'Save Changes'}</span>
            </button>

            <Link
              id="admin-view-live-site-btn"
              to="/"
              className="clip-chamfer-sm inline-flex items-center gap-1.5 border border-[#444434] bg-[#141410] px-3 py-2 font-mono text-xs font-semibold tracking-[0.08em] text-[#F4F39E] uppercase transition-colors hover:border-[#F4F39E] hover:bg-[#1F1F18]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Live Site</span>
            </Link>

            <button
              id="admin-logout-btn"
              type="button"
              onClick={() => void handleLogout()}
              className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#5B2328] bg-[#1B0C0E] px-3 py-2 font-mono text-xs font-semibold tracking-[0.08em] text-[#FF8A93] uppercase transition-colors hover:bg-[#E63946] hover:text-[#0A0A0A]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          id="admin-toast"
          role="status"
          aria-live="polite"
          className={`fixed right-4 bottom-5 z-50 flex max-w-md items-center gap-2.5 border-2 px-4 py-3 font-mono text-xs shadow-2xl ${
            toast.kind === 'success'
              ? 'border-[#1EF232] bg-[#0B1E10]/96 text-[#B7FFC0]'
              : 'border-[#E63946] bg-[#240B0D]/96 text-[#FF9EA6]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1EF232]" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#E63946]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <main
        className={`relative z-10 mx-auto space-y-6 px-4 py-6 ${
          activeTab === 'animator' ? 'max-w-[1440px]' : 'max-w-6xl'
        }`}
      >
        {/* TOP 1-CLICK COMMISSION STATUS BAR */}
        <section
          aria-label="1-Click Live Commission Status"
          className="border-2 border-[#3E3E30] bg-[#0F0F0C] p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#A9A86D] uppercase">
                INSTANT LIVE OVERRIDE // SAVES IMMEDIATELY TO SUPABASE
              </div>
              <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
                COMMISSION CONTAINMENT STATUS
              </h2>
            </div>
            {statusSaving && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#F4F39E]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                SYNCING...
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {STATUS_BUTTONS.map((btn) => {
              const active = settings.commission_status === btn.value
              return (
                <button
                  key={btn.value}
                  id={`admin-status-${btn.value.toLowerCase()}`}
                  type="button"
                  disabled={statusSaving || dataLoading}
                  onClick={() => void handleInstantStatusToggle(btn.value)}
                  style={
                    active
                      ? {
                          backgroundColor: btn.activeBg,
                          borderColor: btn.activeBorder,
                          color: '#0A0A0A',
                          boxShadow: `0 0 26px ${btn.glow}`,
                        }
                      : undefined
                  }
                  className={`clip-chamfer-sm flex cursor-pointer flex-col items-center justify-center border-2 px-4 py-3.5 text-center transition-all disabled:opacity-60 ${
                    active
                      ? 'font-bold'
                      : 'border-[#333328] bg-[#141410] text-[#C8C794] hover:border-[#F4F39E]/70 hover:text-[#F4F39E]'
                  }`}
                >
                  <span className="font-display text-2xl font-bold tracking-[0.16em] uppercase">
                    {btn.label}
                  </span>
                  <span
                    className={`mt-0.5 font-mono text-[10px] tracking-[0.12em] uppercase ${
                      active ? 'text-[#0A0A0A]/80 font-bold' : 'text-[#87865B]'
                    }`}
                  >
                    {active ? '● CURRENTLY LIVE' : btn.sub}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* 8 EASY EDITOR, MODERATION, ANIMATION STUDIO & AUDIO MIXER TABS */}
        <nav
          role="tablist"
          aria-label="Admin Editor Sections"
          className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8"
        >
          {(
            [
              { id: 'profile', label: '1. Profile & Socials', icon: User, count: null },
              { id: 'pricing', label: '2. Pricing & TOS', icon: Shield, count: null },
              { id: 'gallery', label: '3. Art Gallery', icon: ImageIcon, count: null },
              { id: 'dialogues', label: '4. Dialogues', icon: MessageSquare, count: null },
              { id: 'comments', label: '5. Comments', icon: MessageCircle, count: comments.length },
              { id: 'doodles', label: '6. Doodles', icon: Paintbrush, count: doodles.length },
              {
                id: 'animator',
                label: '7. Animator',
                icon: Film,
                count: Object.keys(animationClips).length,
              },
              { id: 'audio', label: '8. Audio Mixer', icon: Sliders, count: null },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon
            const selected = activeTab === tab.id
            return (
              <button
                key={tab.id}
                id={`admin-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`clip-chamfer-sm flex cursor-pointer items-center justify-center gap-1.5 border px-2.5 py-3 font-mono text-[11px] font-bold tracking-[0.06em] uppercase transition-colors ${
                  selected
                    ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                    : 'border-[#333328] bg-[#12120E] text-[#C8C794] hover:border-[#F4F39E]/60 hover:text-[#F4F39E]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
                {tab.count !== null && (
                  <span
                    className={`px-1 text-[10px] font-bold ${
                      selected ? 'bg-[#0A0A0A]/20 text-[#0A0A0A]' : 'text-[#7BC4FA]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Tab Body */}
        {dataLoading ? (
          <div className="flex items-center justify-center border border-[#38382C] bg-[#0F0F0C] py-20 font-mono text-xs tracking-[0.16em] text-[#A9A86D] uppercase">
            <Loader2 className="mr-2.5 h-4 w-4 animate-spin text-[#F4F39E]" />
            <span>LOADING FACILITY RECORDS FROM SUPABASE...</span>
          </div>
        ) : (
          <>
            {activeTab === 'profile' && (
              <AdminProfileTab
                settings={settings}
                onChange={(next) => {
                  setSettings(next)
                  setHasUnsaved(true)
                }}
              />
            )}

            {activeTab === 'pricing' && (
              <AdminPricingTosTab
                tiers={tiers}
                settings={settings}
                artworks={artworks}
                onChangeTiers={(next) => {
                  setTiers(next)
                  setHasUnsaved(true)
                }}
                onDeleteTier={(id) => {
                  setTiers((prev) => prev.filter((t) => t.id !== id))
                  setDeletedTierIds((prev) => [...prev, id])
                  setHasUnsaved(true)
                }}
                onChangeSettings={(next) => {
                  setSettings(next)
                  setHasUnsaved(true)
                }}
                onToast={showToast}
              />
            )}

            {activeTab === 'gallery' && (
              <AdminGalleryTab
                artworks={artworks}
                categories={settings.gallery_categories}
                onChangeCategories={(nextCategories, renamed) => {
                  setSettings((prev) => ({ ...prev, gallery_categories: nextCategories }))
                  if (renamed) {
                    setArtworks((prev) =>
                      prev.map((a) =>
                        a.category === renamed.from ? { ...a, category: renamed.to } : a,
                      ),
                    )
                  }
                  setHasUnsaved(true)
                }}
                onChangeArtworks={(next) => {
                  setArtworks(next)
                  setHasUnsaved(true)
                }}
                onDeleteArtwork={(row) => {
                  setArtworks((prev) => prev.filter((a) => a.id !== row.id))
                  setDeletedArtworks((prev) => [...prev, row])
                  setHasUnsaved(true)
                }}
                onToast={showToast}
              />
            )}

            {activeTab === 'dialogues' && (
              <AdminDialoguesTab
                dialogues={dialogues}
                onChangeDialogues={(next) => {
                  setDialogues(next)
                  setHasUnsaved(true)
                }}
                onDeleteDialogue={(id) => {
                  setDialogues((prev) => prev.filter((d) => d.id !== id))
                  setDeletedDialogueIds((prev) => [...prev, id])
                  setHasUnsaved(true)
                }}
              />
            )}

            {activeTab === 'comments' && (
              <AdminCommentsTab
                comments={comments}
                loading={dataLoading}
                onRefresh={reloadComments}
                onDeleted={(deletedId) => {
                  setComments((prev) => {
                    const removed = new Set<string>([deletedId])
                    let changed = true
                    while (changed) {
                      changed = false
                      for (const c of prev) {
                        if (c.parent_id && removed.has(c.parent_id) && !removed.has(c.id)) {
                          removed.add(c.id)
                          changed = true
                        }
                      }
                    }
                    return prev.filter((c) => !removed.has(c.id))
                  })
                }}
                onToast={showToast}
              />
            )}

            {activeTab === 'doodles' && (
              <AdminDoodlesTab
                doodles={doodles}
                loading={dataLoading}
                onRefresh={reloadDoodles}
                onDeleted={(deletedId) =>
                  setDoodles((prev) => prev.filter((d) => d.id !== deletedId))
                }
                onToast={showToast}
              />
            )}

            {activeTab === 'animator' && (
              <AdminAnimatorTab
                savedClips={animationClips}
                onClipSaved={(savedClip) => {
                  setAnimationClips((prev) => ({ ...prev, [savedClip.clip_name]: savedClip }))
                  void refreshLaverneAnimations()
                }}
                onClipDeleted={(clipName) => {
                  setAnimationClips((prev) => {
                    const next = { ...prev }
                    delete next[clipName]
                    return next
                  })
                  void refreshLaverneAnimations()
                }}
                onToast={showToast}
              />
            )}

            {activeTab === 'audio' && (
              <AdminAudioMixerTab
                audioMix={settings.audio_mix}
                onChange={(nextMix) => {
                  setSettings((prev) => ({ ...prev, audio_mix: nextMix }))
                  setHasUnsaved(true)
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  )
}
