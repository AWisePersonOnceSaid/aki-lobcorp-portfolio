import { ArrowDown, ArrowUp, Plus, Trash2, User } from 'lucide-react'
import type { SocialLinkItem } from '../../data/portfolioData'
import type { SiteSettingsRow } from '../../lib/supabasePortfolio'

interface AdminProfileTabProps {
  settings: SiteSettingsRow
  onChange: (next: SiteSettingsRow) => void
}

export function AdminProfileTab({ settings, onChange }: AdminProfileTabProps) {
  const updateSocial = (index: number, patch: Partial<SocialLinkItem>) => {
    const nextSocials = settings.socials.map((s, idx) =>
      idx === index ? { ...s, ...patch } : s,
    )
    onChange({ ...settings, socials: nextSocials })
  }

  const moveSocial = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= settings.socials.length) return
    const copy = [...settings.socials]
    const [moved] = copy.splice(index, 1)
    copy.splice(target, 0, moved)
    onChange({ ...settings, socials: copy })
  }

  const addSocial = () => {
    const nextSocial: SocialLinkItem = {
      id: `social-${Date.now()}`,
      platform: 'New Platform',
      handle: '@handle',
      url: 'https://',
      note: 'Portfolio link',
      accent: '#F4F39E',
    }
    onChange({ ...settings, socials: [...settings.socials, nextSocial] })
  }

  const removeSocial = (index: number) => {
    onChange({
      ...settings,
      socials: settings.socials.filter((_, idx) => idx !== index),
    })
  }

  return (
    <div className="space-y-6">
      {/* Artist Identity Panel */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-[#2A2A22] pb-3">
          <User className="h-4 w-4 text-[#F4F39E]" />
          <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
            CONTROL TEAM // ARTIST PROFILE
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-bold tracking-[0.12em] text-[#C8C794] uppercase">
              Artist Display Name
            </label>
            <input
              type="text"
              value={settings.artist_name}
              onChange={(e) => onChange({ ...settings, artist_name: e.target.value })}
              className="w-full border border-[#3E3E30] bg-[#080807] px-3 py-2 font-mono text-sm text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-bold tracking-[0.12em] text-[#C8C794] uppercase">
              Commission Status Note
            </label>
            <input
              type="text"
              value={settings.status_note}
              onChange={(e) => onChange({ ...settings, status_note: e.target.value })}
              placeholder="DM me on Discord if you're interested!"
              className="w-full border border-[#3E3E30] bg-[#080807] px-3 py-2 font-mono text-sm text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block font-mono text-[11px] font-bold tracking-[0.12em] text-[#C8C794] uppercase">
              Artist Bio (Control Team Dossier)
            </label>
            <textarea
              rows={4}
              value={settings.bio}
              onChange={(e) => onChange({ ...settings, bio: e.target.value })}
              className="w-full border border-[#3E3E30] bg-[#080807] px-3 py-2 font-mono text-sm leading-relaxed text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Social Links Panel */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
              TRAINING TEAM // SOCIAL & CONTACT CARDS
            </h2>
            <p className="font-mono text-[11px] text-[#87865B]">
              Leave URL empty and set Copy Value for click-to-copy cards like Discord.
            </p>
          </div>
          <button
            type="button"
            onClick={addSocial}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#F4F39E] bg-[#191913] px-3 py-1.5 font-mono text-xs font-bold text-[#F4F39E] uppercase transition-colors hover:bg-[#F4F39E] hover:text-[#0A0A0A]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Social</span>
          </button>
        </div>

        <div className="space-y-4">
          {settings.socials.map((social, idx) => (
            <div
              key={social.id}
              className="border border-[#2E2E24] bg-[#0B0B09] p-4"
              style={{ borderLeftWidth: 4, borderLeftColor: social.accent || '#F4F39E' }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold tracking-[0.12em] text-[#F4F39E] uppercase">
                  #{idx + 1} // {social.platform || 'Untitled'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveSocial(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move up"
                    className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSocial(idx, 1)}
                    disabled={idx === settings.socials.length - 1}
                    aria-label="Move down"
                    className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSocial(idx)}
                    aria-label="Delete social link"
                    className="cursor-pointer border border-[#4D2226] bg-[#1A0D0E] p-1 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                    Platform
                  </label>
                  <input
                    type="text"
                    value={social.platform}
                    onChange={(e) => updateSocial(idx, { platform: e.target.value })}
                    className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                    Handle / Username
                  </label>
                  <input
                    type="text"
                    value={social.handle}
                    onChange={(e) => updateSocial(idx, { handle: e.target.value })}
                    className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                    URL (leave blank for copy-only)
                  </label>
                  <input
                    type="text"
                    value={social.url ?? ''}
                    onChange={(e) =>
                      updateSocial(idx, {
                        url: e.target.value.trim() ? e.target.value : null,
                      })
                    }
                    placeholder="https://x.com/Sxtx_Sat0"
                    className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                    Copy Username Value (optional)
                  </label>
                  <input
                    type="text"
                    value={social.copyValue ?? ''}
                    onChange={(e) =>
                      updateSocial(idx, {
                        copyValue: e.target.value.trim() ? e.target.value : undefined,
                      })
                    }
                    placeholder="afraid_tostart"
                    className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                    Highlight Badge (optional)
                  </label>
                  <input
                    type="text"
                    value={social.badge ?? ''}
                    onChange={(e) =>
                      updateSocial(idx, {
                        badge: e.target.value.trim() ? e.target.value : undefined,
                      })
                    }
                    placeholder="Most Active — DM to Order"
                    className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={social.accent || '#F4F39E'}
                      onChange={(e) => updateSocial(idx, { accent: e.target.value })}
                      className="h-8 w-10 cursor-pointer border border-[#36362A] bg-[#080807]"
                    />
                    <input
                      type="text"
                      value={social.accent}
                      onChange={(e) => updateSocial(idx, { accent: e.target.value })}
                      className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                    Short Note
                  </label>
                  <input
                    type="text"
                    value={social.note}
                    onChange={(e) => updateSocial(idx, { note: e.target.value })}
                    className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
