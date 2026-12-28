import { ArrowDown, ArrowUp, Lock, Plus, Shield, Trash2, Unlock } from 'lucide-react'
import { RISK_STYLES, type RiskLevel, type TermsRule } from '../../data/portfolioData'
import type { PricingTierRow, SiteSettingsRow } from '../../lib/supabasePortfolio'

const RISK_LEVELS: RiskLevel[] = ['ZAYIN', 'TETH', 'HE', 'WAW', 'ALEPH']

interface AdminPricingTosTabProps {
  tiers: PricingTierRow[]
  settings: SiteSettingsRow
  onChangeTiers: (next: PricingTierRow[]) => void
  onDeleteTier: (id: string) => void
  onChangeSettings: (next: SiteSettingsRow) => void
}

export function AdminPricingTosTab({
  tiers,
  settings,
  onChangeTiers,
  onDeleteTier,
  onChangeSettings,
}: AdminPricingTosTabProps) {
  const updateTier = (index: number, patch: Partial<PricingTierRow>) => {
    onChangeTiers(tiers.map((t, idx) => (idx === index ? { ...t, ...patch } : t)))
  }

  const moveTier = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= tiers.length) return
    const copy = [...tiers]
    const [moved] = copy.splice(index, 1)
    copy.splice(target, 0, moved)
    onChangeTiers(copy.map((t, i) => ({ ...t, sort_order: i })))
  }

  const addTier = () => {
    const nextTier: PricingTierRow = {
      id: `tier-${Date.now()}`,
      risk_level: 'HE',
      title: 'New Commission Tier',
      description: 'Describe what the client receives in this tier.',
      price_lines: [{ label: 'Standard', price: '150 Robux' }],
      background_note: 'Transparent PNG',
      is_locked: false,
      sort_order: tiers.length,
    }
    onChangeTiers([...tiers, nextTier])
  }

  const updatePriceLine = (
    tierIdx: number,
    lineIdx: number,
    field: 'label' | 'price',
    val: string,
  ) => {
    const tier = tiers[tierIdx]
    const nextLines = tier.price_lines.map((line, i) =>
      i === lineIdx ? { ...line, [field]: val } : line,
    )
    updateTier(tierIdx, { price_lines: nextLines })
  }

  const addPriceLine = (tierIdx: number) => {
    const tier = tiers[tierIdx]
    updateTier(tierIdx, {
      price_lines: [...tier.price_lines, { label: 'Option', price: '100 Robux' }],
    })
  }

  const removePriceLine = (tierIdx: number, lineIdx: number) => {
    const tier = tiers[tierIdx]
    updateTier(tierIdx, {
      price_lines: tier.price_lines.filter((_, i) => i !== lineIdx),
    })
  }

  const updateListField = (
    field: 'payment_methods' | 'will_draw' | 'wont_draw',
    index: number,
    value: string,
  ) => {
    const next = settings[field].map((item, idx) => (idx === index ? value : item))
    onChangeSettings({ ...settings, [field]: next })
  }

  const addListField = (field: 'payment_methods' | 'will_draw' | 'wont_draw') => {
    onChangeSettings({ ...settings, [field]: [...settings[field], ''] })
  }

  const removeListField = (field: 'payment_methods' | 'will_draw' | 'wont_draw', index: number) => {
    onChangeSettings({
      ...settings,
      [field]: settings[field].filter((_, idx) => idx !== index),
    })
  }

  const updateRule = (index: number, patch: Partial<TermsRule>) => {
    const nextRules = settings.tos_rules.map((r, idx) => (idx === index ? { ...r, ...patch } : r))
    onChangeSettings({ ...settings, tos_rules: nextRules })
  }

  const addRule = () => {
    const nextRule: TermsRule = {
      number: settings.tos_rules.length + 1,
      title: 'New Rule',
      detail: '',
    }
    onChangeSettings({ ...settings, tos_rules: [...settings.tos_rules, nextRule] })
  }

  const removeRule = (index: number) => {
    const nextRules = settings.tos_rules
      .filter((_, idx) => idx !== index)
      .map((r, i) => ({ ...r, number: i + 1 }))
    onChangeSettings({ ...settings, tos_rules: nextRules })
  }

  return (
    <div className="space-y-6">
      {/* Commission Tiers (Containment Units) */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-3">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#F7E82B]" />
            <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
              CONTAINMENT UNITS // PRICING TIERS (ZAYIN – ALEPH)
            </h2>
          </div>
          <button
            type="button"
            onClick={addTier}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#F4F39E] bg-[#191913] px-3 py-1.5 font-mono text-xs font-bold text-[#F4F39E] uppercase transition-colors hover:bg-[#F4F39E] hover:text-[#0A0A0A]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Tier</span>
          </button>
        </div>

        <div className="space-y-4">
          {tiers.map((tier, idx) => {
            const riskStyle = RISK_STYLES[tier.risk_level]
            return (
              <div
                key={tier.id}
                className="border border-[#2E2E24] bg-[#0B0B09] p-4"
                style={{ borderLeftWidth: 4, borderLeftColor: riskStyle.bg }}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 font-mono text-[11px] font-bold uppercase"
                      style={{ backgroundColor: riskStyle.bg, color: riskStyle.text }}
                    >
                      {tier.risk_level}
                    </span>
                    <span className="font-display text-base font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                      {tier.title || 'Untitled Tier'}
                    </span>
                    {tier.is_locked && (
                      <span className="border border-[#E63946] bg-[#240B0D] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#E63946] uppercase">
                        CLASSIFIED / LOCKED
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateTier(idx, { is_locked: !tier.is_locked })}
                      className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 font-mono text-[11px] font-bold uppercase transition-colors ${
                        tier.is_locked
                          ? 'border-[#E63946] bg-[#E63946] text-[#0A0A0A]'
                          : 'border-[#3A3A2E] bg-[#141410] text-[#C8C794] hover:border-[#F4F39E]'
                      }`}
                    >
                      {tier.is_locked ? (
                        <>
                          <Lock className="h-3 w-3" />
                          <span>Locked</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3 w-3" />
                          <span>Unlocked</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTier(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move tier up"
                      className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTier(idx, 1)}
                      disabled={idx === tiers.length - 1}
                      aria-label="Move tier down"
                      className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTier(tier.id)}
                      aria-label="Delete tier"
                      className="cursor-pointer border border-[#4D2226] bg-[#1A0D0E] p-1 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                      Risk Level
                    </label>
                    <select
                      value={tier.risk_level}
                      onChange={(e) =>
                        updateTier(idx, { risk_level: e.target.value as RiskLevel })
                      }
                      className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                    >
                      {RISK_LEVELS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                      Tier Title
                    </label>
                    <input
                      type="text"
                      value={tier.title}
                      onChange={(e) => updateTier(idx, { title: e.target.value })}
                      className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                      Background / Export Note
                    </label>
                    <input
                      type="text"
                      value={tier.background_note}
                      onChange={(e) => updateTier(idx, { background_note: e.target.value })}
                      className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="mb-1 block font-mono text-[10px] text-[#87865B] uppercase">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={tier.description}
                      onChange={(e) => updateTier(idx, { description: e.target.value })}
                      className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Price Lines */}
                <div className="mt-3 border-t border-[#24241D] pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#A9A86D] uppercase">
                      Price Breakdown Lines
                    </span>
                    <button
                      type="button"
                      onClick={() => addPriceLine(idx)}
                      className="inline-flex cursor-pointer items-center gap-1 border border-[#3A3A2E] bg-[#141410] px-2 py-0.5 font-mono text-[10px] text-[#F4F39E] hover:border-[#F4F39E]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Price Option</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {tier.price_lines.map((line, lineIdx) => (
                      <div key={lineIdx} className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={line.label}
                          onChange={(e) => updatePriceLine(idx, lineIdx, 'label', e.target.value)}
                          placeholder="Lineart / Base Color / Full Color"
                          className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] sm:w-1/3 focus:border-[#F4F39E] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={line.price}
                          onChange={(e) => updatePriceLine(idx, lineIdx, 'price', e.target.value)}
                          placeholder="250 Robux (or Nitro Boost)"
                          className="flex-1 border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => removePriceLine(idx, lineIdx)}
                          aria-label="Remove price option"
                          className="cursor-pointer self-start border border-[#4D2226] bg-[#1A0D0E] px-2 py-1.5 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Payment Methods + Will / Won't Draw */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {(
          [
            {
              field: 'payment_methods' as const,
              title: 'Payment Methods',
              accent: '#F4F39E',
              placeholder: 'Robux (Gamepass) / Discord Nitro',
            },
            {
              field: 'will_draw' as const,
              title: 'Will Draw',
              accent: '#1EF232',
              placeholder: 'OCs, fanart, casual outfits...',
            },
            {
              field: 'wont_draw' as const,
              title: "Won't Draw",
              accent: '#E63946',
              placeholder: 'NSFW, heavy gore, complex backgrounds...',
            },
          ] as const
        ).map((group) => (
          <div key={group.field} className="border border-[#38382C] bg-[#0F0F0C] p-4">
            <div className="mb-3 flex items-center justify-between border-b border-[#2A2A22] pb-2">
              <h3
                className="font-display text-base font-bold tracking-[0.08em] uppercase"
                style={{ color: group.accent }}
              >
                {group.title}
              </h3>
              <button
                type="button"
                onClick={() => addListField(group.field)}
                className="inline-flex cursor-pointer items-center gap-1 border border-[#3A3A2E] bg-[#141410] px-2 py-0.5 font-mono text-[10px] text-[#F4F39E] hover:border-[#F4F39E]"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>
            <div className="space-y-2">
              {settings[group.field].map((item, idx) => (
                <div key={idx} className="flex items-start gap-1.5">
                  <textarea
                    rows={2}
                    value={item}
                    onChange={(e) => updateListField(group.field, idx, e.target.value)}
                    placeholder={group.placeholder}
                    className="flex-1 border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeListField(group.field, idx)}
                    aria-label={`Remove ${group.title} item`}
                    className="cursor-pointer border border-[#4D2226] bg-[#1A0D0E] p-1.5 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* General TOS Rules */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-3">
          <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
            TERMS OF SERVICE // GENERAL RULES
          </h2>
          <button
            type="button"
            onClick={addRule}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#F4F39E] bg-[#191913] px-3 py-1.5 font-mono text-xs font-bold text-[#F4F39E] uppercase transition-colors hover:bg-[#F4F39E] hover:text-[#0A0A0A]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Rule</span>
          </button>
        </div>

        <div className="space-y-3">
          {settings.tos_rules.map((rule, idx) => (
            <div
              key={idx}
              className="flex flex-col gap-2 border border-[#2E2E24] bg-[#0B0B09] p-3 sm:flex-row sm:items-start"
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center bg-[#F4F39E] font-mono text-xs font-bold text-[#0A0A0A]">
                {idx + 1}
              </span>
              <div className="flex flex-1 flex-col gap-2">
                <input
                  type="text"
                  value={rule.title}
                  onChange={(e) => updateRule(idx, { title: e.target.value })}
                  placeholder="Rule Title (e.g. Payment, Revisions, Usage)"
                  className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs font-bold text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={rule.detail}
                  onChange={(e) => updateRule(idx, { detail: e.target.value })}
                  placeholder="Rule details..."
                  className="w-full border border-[#36362A] bg-[#080807] px-2.5 py-1.5 font-mono text-xs text-[#C8C794] focus:border-[#F4F39E] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => removeRule(idx)}
                aria-label="Delete rule"
                className="cursor-pointer self-start border border-[#4D2226] bg-[#1A0D0E] p-1.5 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
