import { useState } from 'react'
import { ArrowDown, ArrowUp, MessageSquare, Plus, Trash2 } from 'lucide-react'
import type {
  DialogueRow,
  DialogueSpeaker,
  DialogueTriggerType,
} from '../../lib/supabasePortfolio'

interface DialogueCategoryMeta {
  trigger: DialogueTriggerType
  speaker: DialogueSpeaker
  label: string
  badge: string
  accent: string
  hint: string
}

const DIALOGUE_CATEGORIES: DialogueCategoryMeta[] = [
  {
    trigger: 'WELCOME_BRIEFING',
    speaker: 'angela',
    label: 'Angela // Welcome Briefing',
    badge: 'WELCOME_BRIEFING',
    accent: '#56C8F5',
    hint: 'Played once right after START DAY. Tip: include {{STATUS}} to auto-insert live OPEN / WAITLIST / CLOSED.',
  },
  {
    trigger: 'IDLE',
    speaker: 'laverne',
    label: 'Laverne // Idle & Click Lines',
    badge: 'IDLE',
    accent: '#1EF232',
    hint: 'Spoken randomly when a visitor taps/clicks Agent Laverne.',
  },
  {
    trigger: 'DRAGGED',
    speaker: 'laverne',
    label: 'Laverne // Dragged & Dropped',
    badge: 'DRAGGED',
    accent: '#F4A236',
    hint: 'Shouted when a PC visitor picks Laverne up and drops her.',
  },
  {
    trigger: 'WORK',
    speaker: 'laverne',
    label: 'Laverne // Containment Work',
    badge: 'WORK',
    accent: '#F4F39E',
    hint: 'Displayed when a visitor starts a Work order on any Pricing Containment Unit.',
  },
  {
    trigger: 'SUPPRESS',
    speaker: 'laverne',
    label: 'Laverne // Ordeal Suppress',
    badge: 'SUPPRESS',
    accent: '#E63946',
    hint: 'Battle shouts when a Dawn Ordeal spawns or [SUPPRESS] is clicked.',
  },
]

interface AdminDialoguesTabProps {
  dialogues: DialogueRow[]
  onChangeDialogues: (next: DialogueRow[]) => void
  onDeleteDialogue: (id: string) => void
}

export function AdminDialoguesTab({
  dialogues,
  onChangeDialogues,
  onDeleteDialogue,
}: AdminDialoguesTabProps) {
  const [selectedTrigger, setSelectedTrigger] = useState<DialogueTriggerType>('WELCOME_BRIEFING')

  const activeCategory =
    DIALOGUE_CATEGORIES.find((c) => c.trigger === selectedTrigger) ?? DIALOGUE_CATEGORIES[0]

  const categoryLines = dialogues.filter(
    (d) => d.speaker === activeCategory.speaker && d.trigger_type === activeCategory.trigger,
  )

  const updateLineText = (id: string, text: string) => {
    onChangeDialogues(dialogues.map((d) => (d.id === id ? { ...d, text } : d)))
  }

  const addLine = () => {
    const newRow: DialogueRow = {
      id: `dlg-${activeCategory.speaker}-${activeCategory.trigger.toLowerCase()}-${Date.now()}`,
      speaker: activeCategory.speaker,
      trigger_type: activeCategory.trigger,
      text: '',
      sort_order: categoryLines.length,
    }
    onChangeDialogues([...dialogues, newRow])
  }

  const moveCategoryLine = (id: string, dir: -1 | 1) => {
    const subset = [...categoryLines]
    const idx = subset.findIndex((d) => d.id === id)
    const target = idx + dir
    if (idx < 0 || target < 0 || target >= subset.length) return
    const [moved] = subset.splice(idx, 1)
    subset.splice(target, 0, moved)
    const reindexed = subset.map((row, i) => ({ ...row, sort_order: i }))
    const otherRows = dialogues.filter(
      (d) => !(d.speaker === activeCategory.speaker && d.trigger_type === activeCategory.trigger),
    )
    onChangeDialogues([...otherRows, ...reindexed])
  }

  return (
    <div className="space-y-5">
      {/* Category Selector Pills */}
      <div className="flex flex-wrap gap-2 border border-[#38382C] bg-[#0F0F0C] p-3">
        {DIALOGUE_CATEGORIES.map((cat) => {
          const count = dialogues.filter(
            (d) => d.speaker === cat.speaker && d.trigger_type === cat.trigger,
          ).length
          const isSelected = cat.trigger === selectedTrigger
          return (
            <button
              key={cat.trigger}
              type="button"
              onClick={() => setSelectedTrigger(cat.trigger)}
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-2 border px-3 py-2 font-mono text-xs font-bold tracking-[0.08em] uppercase transition-colors ${
                isSelected
                  ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                  : 'border-[#333328] bg-[#141410] text-[#C8C794] hover:border-[#F4F39E]/70 hover:text-[#F4F39E]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isSelected ? '#0A0A0A' : cat.accent }}
              />
              <span>{cat.badge}</span>
              <span
                className={`px-1 text-[10px] ${
                  isSelected ? 'bg-[#0A0A0A]/20 text-[#0A0A0A]' : 'text-[#87865B]'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Active Category Editor */}
      <section className="border border-[#38382C] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A22] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" style={{ color: activeCategory.accent }} />
              <h2
                className="font-display text-lg font-bold tracking-[0.1em] uppercase"
                style={{ color: activeCategory.accent }}
              >
                {activeCategory.label}
              </h2>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[#87865B]">{activeCategory.hint}</p>
          </div>

          <button
            type="button"
            onClick={addLine}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#F4F39E] bg-[#191913] px-3 py-1.5 font-mono text-xs font-bold text-[#F4F39E] uppercase transition-colors hover:bg-[#F4F39E] hover:text-[#0A0A0A]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Line</span>
          </button>
        </div>

        <div className="space-y-3">
          {categoryLines.length === 0 ? (
            <div className="border border-[#2A2A22] bg-[#0B0B09] p-6 text-center font-mono text-xs text-[#87865B]">
              No custom lines in this category yet. Click &ldquo;Add Line&rdquo; to create one.
            </div>
          ) : (
            categoryLines.map((row, idx) => (
              <div
                key={row.id}
                className="flex flex-col gap-2 border border-[#2E2E24] bg-[#0B0B09] p-3 sm:flex-row sm:items-start"
                style={{ borderLeftWidth: 3, borderLeftColor: activeCategory.accent }}
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[#38382C] bg-[#141410] font-mono text-xs font-bold text-[#F4F39E]">
                  {idx + 1}
                </span>

                <textarea
                  rows={2}
                  value={row.text}
                  onChange={(e) => updateLineText(row.id, e.target.value)}
                  placeholder={`Enter ${activeCategory.speaker.toUpperCase()} dialogue line...`}
                  className="flex-1 border border-[#36362A] bg-[#080807] px-3 py-2 font-mono text-xs leading-relaxed text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
                />

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveCategoryLine(row.id, -1)}
                    disabled={idx === 0}
                    aria-label="Move line up"
                    className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1.5 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCategoryLine(row.id, 1)}
                    disabled={idx === categoryLines.length - 1}
                    aria-label="Move line down"
                    className="cursor-pointer border border-[#3A3A2E] bg-[#141410] p-1.5 text-[#C8C794] hover:border-[#F4F39E] disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDialogue(row.id)}
                    aria-label="Delete dialogue line"
                    className="cursor-pointer border border-[#4D2226] bg-[#1A0D0E] p-1.5 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
