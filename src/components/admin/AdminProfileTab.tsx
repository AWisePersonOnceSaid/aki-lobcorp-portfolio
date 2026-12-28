import { ArrowDown, ArrowUp, ListChecks, Plus, Trash2, User } from 'lucide-react'
import type {
  CommissionSlotItem,
  CommissionSlotStatus,
  SocialLinkItem,
} from '../../data/portfolioData'
import type { SiteSettingsRow } from '../../lib/supabasePortfolio'

interface AdminProfileTabProps {
  settings: SiteSettingsRow
  onChange: (next: SiteSettingsRow) => void
}

const SLOT_STATUS_OPTIONS: CommissionSlotStatus[] = ['OPEN', 'SKETCHING', 'IN PROGRESS', 'TAKEN']

const SLOT_ACCENT: Record<CommissionSlotStatus, string> = {
  OPEN: '#1EF232',
  SKETCHING: '#F7E82B',
  'IN PROGRESS': '#3B82F6',
  TAKEN: '#E63946',
}

export function AdminProfileTab({ settings, onChange }: AdminProfileTabProps) {
  const renumberSlots = (items: CommissionSlotItem[]): CommissionSlotItem[] =>
    items.map((item, idx) => ({ ...item, slot: idx + 1 }))

  const updateSlot = (index: number, patch: Partial<CommissionSlotItem>) => {
    const nextSlots = settings.commission_slots.map((slot, idx) =>
      idx === index ? { ...slot, ...patch } : slot,
    )
    onChange({ ...settings, commission_slots: renumberSlots(nextSlots) })
  }

  const moveSlot = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= settings.commission_slots.length) return
    const copy = [...settings.commission_slots]
    const [moved] = copy.splice(index, 1)
    copy.splice(target, 0, moved)
    onChange({ ...settings, commission_slots: renumberSlots(copy) })
  }

  const addSlot = () => {
    const nextNum = settings.commission_slots.length + 1
    const nextSlot: CommissionSlotItem = {
      slot: nextNum,
      label: `Slot ${nextNum}`,
      status: 'OPEN',
      note: 'Available — DM on Discord!',
    }
    onChange({
      ...settings,
      commission_slots: renumberSlots([...settings.commission_slots, nextSlot]),
    })
  }

  const removeSlot = (index: number) => {
    onChange({
      ...settings,
      commission_slots: renumberSlots(settings.commission_slots.filter((_, idx) => idx !== index)),
    })
  }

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

      {/* Commission Queue / Slots Editor Panel (Welfare Team — Chesed) */}
      <section id="admin-commission-slots" className="border border-[#2A426E] bg-[#0B0F18] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3359] pb-3">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-[#3B82F6]" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#93C5FD] uppercase">
                WELFARE TEAM (CHESED) // COMMISSION QUEUE &amp; SLOTS
              </h2>
              <p className="font-mono text-[11px] text-[#7E96BF]">
                Add, remove, or update live commission queue slots saved to{' '}
                <code className="text-[#93C5FD]">site_settings.commission_slots</code>.
              </p>
            </div>
          </div>
          <button
            id="admin-add-slot-btn"
            type="button"
            onClick={addSlot}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#3B82F6] bg-[#101C33] px-3 py-1.5 font-mono text-xs font-bold text-[#93C5FD] uppercase transition-colors hover:bg-[#3B82F6] hover:text-[#060911]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Slot</span>
          </button>
        </div>

        {settings.commission_slots.length === 0 ? (
          <div className="border border-[#1F3357] bg-[#080C14] p-4 text-center font-mono text-xs text-[#7E96BF]">
            No commission slots yet. Click &ldquo;Add Slot&rdquo; to create your first queue slot.
          </div>
        ) : (
          <div className="space-y-3">
            {settings.commission_slots.map((slot, idx) => {
              const accent = SLOT_ACCENT[slot.status] ?? '#1EF232'
              return (
                <div
                  key={`slot-${idx}`}
                  className="border border-[#233658] bg-[#080C14] p-4"
                  style={{ borderLeftWidth: 4, borderLeftColor: accent }}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
                      SLOT #{idx + 1} // {slot.status}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveSlot(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move slot up"
                        className="cursor-pointer border border-[#2C446E] bg-[#0E1626] p-1 text-[#93C5FD] hover:border-[#60A5FA] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSlot(idx, 1)}
                        disabled={idx === settings.commission_slots.length - 1}
                        aria-label="Move slot down"
                        className="cursor-pointer border border-[#2C446E] bg-[#0E1626] p-1 text-[#93C5FD] hover:border-[#60A5FA] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlot(idx)}
                        aria-label="Delete slot"
                        className="cursor-pointer border border-[#4D2226] bg-[#1A0D0E] p-1 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label className="mb-1 block font-mono text-[10px] text-[#7E96BF] uppercase">
                        Slot Label
                      </label>
                      <input
                        type="text"
                        value={slot.label}
                        onChange={(e) => updateSlot(idx, { label: e.target.value })}
                        placeholder={`Slot ${idx + 1}`}
                        className="w-full border border-[#2A3F66] bg-[#060910] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block font-mono text-[10px] text-[#7E96BF] uppercase">
                        Status
                      </label>
                      <select
                        value={slot.status}
                        onChange={(e) =>
                          updateSlot(idx, { status: e.target.value as CommissionSlotStatus })
                        }
                        className="w-full border border-[#2A3F66] bg-[#060910] px-2.5 py-1.5 font-mono text-xs font-bold text-[#F4F39E] focus:border-[#3B82F6] focus:outline-none"
                      >
                        {SLOT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-6">
                      <label className="mb-1 block font-mono text-[10px] text-[#7E96BF] uppercase">
                        Short Note
                      </label>
                      <input
                        type="text"
                        value={slot.note}
                        onChange={(e) => updateSlot(idx, { note: e.target.value })}
                        placeholder="Available — DM on Discord!"
                        className="w-full border border-[#2A3F66] bg-[#060910] px-2.5 py-1.5 font-mono text-xs text-[#E2E8F0] focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Social Links Panel */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
              EXTRACTION TEAM (BINAH) // SOCIAL &amp; CONTACT CARDS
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
