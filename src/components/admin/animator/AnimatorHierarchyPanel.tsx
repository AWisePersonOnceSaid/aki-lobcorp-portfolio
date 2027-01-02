import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  Eye,
  KeyRound,
  Layers,
  RotateCcw,
  Smile,
} from 'lucide-react'
import {
  DEFAULT_LAVERNE_RIG,
  type LaverneBrowVariant,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type LaverneRigPart,
} from '../../../data/laverneRig'
import {
  wouldCreateParentCycle,
  type BoneKeyframe,
  type BoneRigOverride,
  type LaverneAnimationClip,
} from '../../../lib/laverneAnimator'

export interface ActiveBoneValues {
  tx: number
  ty: number
  rot: number
  scaleX: number
  scaleY: number
  zIndex: number
  hasExplicitZKey: boolean
}

interface AnimatorHierarchyPanelProps {
  clip: LaverneAnimationClip
  resolvedParts: LaverneRigPart[]
  selectedBoneId: LavernePartId
  activeValues: ActiveBoneValues
  activeBrows: LaverneBrowVariant
  activeEye: LaverneEyeVariant
  activeMouth: LaverneMouthVariant
  autoKey: boolean
  onToggleAutoKey: () => void
  onSelectBone: (id: LavernePartId) => void
  onChangeRigOverride: (boneId: LavernePartId, patch: Partial<BoneRigOverride>) => void
  onResetBoneRigOverride: (boneId: LavernePartId) => void
  onChangeTransformField: (
    boneId: LavernePartId,
    field: keyof Pick<BoneKeyframe, 'tx' | 'ty' | 'rot' | 'scaleX' | 'scaleY' | 'zIndex'>,
    value: number | undefined,
  ) => void
  onKeySelectedBone: () => void
  onChangeSpriteSwap: (
    eye: LaverneEyeVariant,
    mouth: LaverneMouthVariant,
    brows: LaverneBrowVariant,
  ) => void
  onActivatePivotTool: () => void
}

const BROW_OPTIONS: { value: LaverneBrowVariant; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'panic', label: 'Panic' },
]

const EYE_OPTIONS: { value: LaverneEyeVariant; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'battle', label: 'Battle' },
  { value: 'panic', label: 'Panic' },
  { value: 'dead', label: 'Dead' },
]

const MOUTH_OPTIONS: { value: LaverneMouthVariant; label: string }[] = [
  { value: 'closed', label: 'Closed' },
  { value: 'a', label: 'A' },
  { value: 'e', label: 'E' },
  { value: 'ou', label: 'OU' },
  { value: 'battle', label: 'Battle' },
  { value: 'panic', label: 'Panic' },
  { value: 'dead', label: 'Dead' },
]

export function AnimatorHierarchyPanel({
  clip,
  resolvedParts,
  selectedBoneId,
  activeValues,
  activeBrows,
  activeEye,
  activeMouth,
  autoKey,
  onToggleAutoKey,
  onSelectBone,
  onChangeRigOverride,
  onResetBoneRigOverride,
  onChangeTransformField,
  onKeySelectedBone,
  onChangeSpriteSwap,
  onActivatePivotTool,
}: AnimatorHierarchyPanelProps) {
  const [collapsed, setCollapsed] = useState<Partial<Record<LavernePartId, boolean>>>({})

  const childrenByParent = useMemo(() => {
    const map = new Map<LavernePartId | null, LaverneRigPart[]>()
    for (const p of resolvedParts) {
      const key = p.parent ?? null
      const list = map.get(key) ?? []
      list.push(p)
      map.set(key, list)
    }
    return map
  }, [resolvedParts])

  const selectedPart = useMemo(
    () => resolvedParts.find((p) => p.id === selectedBoneId) ?? resolvedParts[0],
    [resolvedParts, selectedBoneId],
  )

  const defaultPart = useMemo(
    () => DEFAULT_LAVERNE_RIG.find((p) => p.id === selectedBoneId) ?? DEFAULT_LAVERNE_RIG[0],
    [selectedBoneId],
  )

  const hasRigOverride = Boolean(clip.rig_overrides[selectedBoneId])

  const renderBranch = (parentId: LavernePartId | null, depth: number) => {
    const nodes = childrenByParent.get(parentId)
    if (!nodes || nodes.length === 0) return null

    return nodes.map((part) => {
      const kids = childrenByParent.get(part.id) ?? []
      const hasKids = kids.length > 0
      const isCollapsed = Boolean(collapsed[part.id])
      const isSelected = part.id === selectedBoneId
      const keyCount = clip.tracks.bones[part.id]?.length ?? 0
      const isOverridden = Boolean(clip.rig_overrides[part.id])

      return (
        <div key={part.id}>
          <div
            className={`group flex items-center justify-between gap-1 border-b border-[#1E1E17] px-2 py-1 font-mono text-[11px] transition-colors ${
              isSelected
                ? 'bg-[#F4F39E] font-bold text-[#0A0A0A]'
                : 'text-[#D6D4A6] hover:bg-[#1A1A14]'
            }`}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {hasKids ? (
                <button
                  type="button"
                  aria-label={isCollapsed ? `Expand ${part.label}` : `Collapse ${part.label}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    setCollapsed((prev) => ({ ...prev, [part.id]: !prev[part.id] }))
                  }}
                  className={`shrink-0 cursor-pointer p-0.5 ${
                    isSelected ? 'text-[#0A0A0A]' : 'text-[#87865B] hover:text-[#F4F39E]'
                  }`}
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>
              ) : (
                <span className="inline-block w-4 shrink-0 text-center opacity-35">·</span>
              )}

              <button
                type="button"
                data-animator-tree-bone={part.id}
                onClick={() => onSelectBone(part.id)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
              >
                <span className="truncate">{part.label}</span>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 text-[9px]">
              {isOverridden && (
                <span
                  title="Custom parent/pivot override"
                  className={`px-1 ${
                    isSelected ? 'bg-[#0A0A0A]/20 text-[#0A0A0A]' : 'bg-[#3B82F6]/20 text-[#7BC4FA]'
                  }`}
                >
                  OV
                </span>
              )}
              {keyCount > 0 && (
                <span
                  title={`${keyCount} keyframe(s)`}
                  className={`px-1 font-bold ${
                    isSelected ? 'bg-[#0A0A0A]/20 text-[#0A0A0A]' : 'bg-[#F4A236]/20 text-[#F4A236]'
                  }`}
                >
                  ◆{keyCount}
                </span>
              )}
              <span className={isSelected ? 'text-[#0A0A0A]/75' : 'text-[#787752]'}>
                z{part.zIndex}
              </span>
            </div>
          </div>

          {hasKids && !isCollapsed && renderBranch(part.id, depth + 1)}
        </div>
      )
    })
  }

  return (
    <aside
      id="animator-hierarchy-panel"
      className="flex h-full flex-col border border-[#38382C] bg-[#0F0F0C]"
    >
      {/* Tree Header */}
      <div className="flex items-center justify-between border-b border-[#323226] bg-[#141410] px-3 py-2">
        <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#F4F39E] uppercase">
          BONE HIERARCHY (20)
        </span>
        <span className="font-mono text-[9px] text-[#8E8D63]">TREE // FK</span>
      </div>

      {/* Expandable Bone Tree */}
      <div className="max-h-[250px] overflow-y-auto border-b border-[#323226] bg-[#0B0B09] lg:max-h-[270px]">
        {renderBranch(null, 0)}
      </div>

      {/* Selected Bone Inspector */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3 font-mono text-[11px]">
        <div className="flex items-center justify-between gap-2 border-b border-[#29291F] pb-2">
          <div className="min-w-0">
            <div className="text-[9px] tracking-[0.14em] text-[#8E8D63] uppercase">
              SELECTED BONE
            </div>
            <div className="truncate font-display text-sm font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
              {selectedPart.label}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleAutoKey}
              title="Automatically insert/update keyframes when editing transforms"
              className={`cursor-pointer border px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors ${
                autoKey
                  ? 'border-[#1EF232] bg-[#1EF232]/20 text-[#1EF232]'
                  : 'border-[#3A3A2D] bg-[#151510] text-[#8E8D63]'
              }`}
            >
              AUTO-KEY: {autoKey ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              id="animator-key-bone-btn"
              onClick={onKeySelectedBone}
              title="Insert/update keyframe for selected bone at current playhead (K)"
              className="inline-flex cursor-pointer items-center gap-1 border border-[#F4F39E] bg-[#F4F39E] px-2 py-0.5 text-[9px] font-bold text-[#0A0A0A] uppercase hover:bg-[#1EF232]"
            >
              <KeyRound className="h-2.5 w-2.5" />
              KEY
            </button>
          </div>
        </div>

        {/* Parenting & Pivot */}
        <div className="space-y-2 border border-[#26261D] bg-[#12120E] p-2">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold tracking-[0.12em] text-[#A9A86D] uppercase">
              PARENTING &amp; PIVOT
            </span>
            {hasRigOverride && (
              <button
                type="button"
                onClick={() => onResetBoneRigOverride(selectedBoneId)}
                className="inline-flex cursor-pointer items-center gap-1 text-[9px] text-[#FF8A93] hover:underline"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Reset Rig
              </button>
            )}
          </div>

          <label className="block">
            <span className="mb-0.5 block text-[9px] text-[#8E8D63] uppercase">Parent Bone</span>
            <select
              id="animator-parent-select"
              value={selectedPart.parent ?? '__root__'}
              onChange={(e) => {
                const raw = e.target.value
                onChangeRigOverride(selectedBoneId, {
                  parent: raw === '__root__' ? null : (raw as LavernePartId),
                })
              }}
              className="w-full border border-[#3A3A2D] bg-[#0B0B09] px-2 py-1 text-[11px] text-[#F4F39E] focus:border-[#F4F39E] focus:outline-none"
            >
              <option value="__root__">None (Root Bone)</option>
              {DEFAULT_LAVERNE_RIG.map((candidate) => {
                const disabled = wouldCreateParentCycle(resolvedParts, selectedBoneId, candidate.id)
                return (
                  <option key={candidate.id} value={candidate.id} disabled={disabled}>
                    {candidate.label}
                    {disabled ? ' (cycle)' : ''}
                  </option>
                )
              })}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="block">
              <span className="text-[9px] text-[#8E8D63] uppercase">
                Pivot X (def {defaultPart.pivotX})
              </span>
              <input
                type="number"
                value={Math.round(selectedPart.pivotX)}
                onChange={(e) =>
                  onChangeRigOverride(selectedBoneId, { pivotX: Number(e.target.value) || 0 })
                }
                className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-[#8E8D63] uppercase">
                Pivot Y (def {defaultPart.pivotY})
              </span>
              <input
                type="number"
                value={Math.round(selectedPart.pivotY)}
                onChange={(e) =>
                  onChangeRigOverride(selectedBoneId, { pivotY: Number(e.target.value) || 0 })
                }
                className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={onActivatePivotTool}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 border border-[#3B82F6]/50 bg-[#3B82F6]/12 px-2 py-1 text-[10px] font-semibold text-[#93C5FD] uppercase hover:bg-[#3B82F6]/25"
          >
            <Crosshair className="h-3 w-3" />
            Drag Pivot Crosshair on Canvas
          </button>
        </div>

        {/* Transform Channels at Current Time */}
        <div className="space-y-2 border border-[#26261D] bg-[#12120E] p-2">
          <div className="text-[9px] font-bold tracking-[0.12em] text-[#A9A86D] uppercase">
            TRANSFORM AT PLAYHEAD
          </div>

          {/* Rotation */}
          <div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-[#C8C794]">Rotation (deg)</span>
              <input
                type="number"
                step="1"
                value={Number(activeValues.rot.toFixed(1))}
                onChange={(e) =>
                  onChangeTransformField(selectedBoneId, 'rot', Number(e.target.value) || 0)
                }
                className="w-16 border border-[#3A3A2D] bg-[#0B0B09] px-1 py-0.5 text-right text-[10px] text-[#F4F39E]"
              />
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={Math.max(-180, Math.min(180, activeValues.rot))}
              onChange={(e) =>
                onChangeTransformField(selectedBoneId, 'rot', Number(e.target.value))
              }
              className="mt-0.5 h-1.5 w-full cursor-pointer accent-[#F4F39E]"
            />
          </div>

          {/* X / Y Translation */}
          <div className="grid grid-cols-2 gap-1.5">
            <label className="block">
              <span className="text-[9px] text-[#8E8D63] uppercase">Offset X</span>
              <input
                type="number"
                step="1"
                value={Number(activeValues.tx.toFixed(1))}
                onChange={(e) =>
                  onChangeTransformField(selectedBoneId, 'tx', Number(e.target.value) || 0)
                }
                className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-[#8E8D63] uppercase">Offset Y</span>
              <input
                type="number"
                step="1"
                value={Number(activeValues.ty.toFixed(1))}
                onChange={(e) =>
                  onChangeTransformField(selectedBoneId, 'ty', Number(e.target.value) || 0)
                }
                className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
              />
            </label>
          </div>

          {/* Scale X / Scale Y (Scale X supports negative values e.g. -1 for horizontal crossbow) */}
          <div className="grid grid-cols-2 gap-1.5">
            <label className="block">
              <span className="text-[9px] text-[#8E8D63] uppercase">Scale X</span>
              <input
                type="number"
                step="0.02"
                min="-2.5"
                max="2.5"
                value={Number(activeValues.scaleX.toFixed(2))}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  if (Number.isFinite(val) && val !== 0) {
                    onChangeTransformField(selectedBoneId, 'scaleX', val)
                  }
                }}
                className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-[#8E8D63] uppercase">Scale Y</span>
              <input
                type="number"
                step="0.02"
                min="-2.5"
                max="2.5"
                value={Number(activeValues.scaleY.toFixed(2))}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  if (Number.isFinite(val) && val !== 0) {
                    onChangeTransformField(selectedBoneId, 'scaleY', val)
                  }
                }}
                className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
              />
            </label>
          </div>

          {/* Keyframeable Z-Index */}
          <div className="border-t border-[#24241C] pt-2">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[9px] text-[#7BC4FA] uppercase">
                <Layers className="h-3 w-3" />
                Z-Index (Keyframeable)
              </span>
              {activeValues.hasExplicitZKey && (
                <button
                  type="button"
                  onClick={() => onChangeTransformField(selectedBoneId, 'zIndex', undefined)}
                  className="cursor-pointer text-[9px] text-[#FF8A93] hover:underline"
                >
                  Clear Z Key
                </button>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <input
                id="animator-zindex-input"
                type="number"
                min={0}
                max={40}
                value={activeValues.zIndex}
                onChange={(e) =>
                  onChangeTransformField(
                    selectedBoneId,
                    'zIndex',
                    Math.max(0, Math.min(40, Math.round(Number(e.target.value) || 0))),
                  )
                }
                className="w-16 border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#7BC4FA]"
              />
              <button
                type="button"
                onClick={() => onChangeTransformField(selectedBoneId, 'zIndex', 23)}
                title="Pop bone in front of 20_front_hair (zIndex 20)"
                className="flex-1 cursor-pointer border border-[#3B82F6]/50 bg-[#101C2B] px-1.5 py-0.5 text-[9px] font-bold text-[#93C5FD] uppercase hover:bg-[#3B82F6]/30"
              >
                Above Hair (z23)
              </button>
              <button
                type="button"
                onClick={() => onChangeTransformField(selectedBoneId, 'zIndex', defaultPart.zIndex)}
                className="cursor-pointer border border-[#3A3A2D] bg-[#161610] px-1.5 py-0.5 text-[9px] text-[#A9A86D] hover:text-[#F4F39E]"
              >
                Def ({defaultPart.zIndex})
              </button>
            </div>
          </div>
        </div>

        {/* Sprite Swaps (Brows, Eyes & Mouth) */}
        <div className="space-y-2 border border-[#26261D] bg-[#12120E] p-2">
          <div className="text-[9px] font-bold tracking-[0.12em] text-[#1EF232] uppercase">
            SPRITE SWAPS (KEYED AT PLAYHEAD)
          </div>

          <div>
            <div className="mb-1 flex items-center gap-1 text-[9px] text-[#8E8D63] uppercase">
              <Layers className="h-3 w-3 text-[#1EF232]" />
              Brows (`14_brows*`)
            </div>
            <div className="grid grid-cols-2 gap-1">
              {BROW_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  id={`animator-brows-${opt.value}`}
                  type="button"
                  onClick={() => onChangeSpriteSwap(activeEye, activeMouth, opt.value)}
                  className={`cursor-pointer border py-1 text-[10px] font-bold uppercase transition-colors ${
                    activeBrows === opt.value
                      ? 'border-[#1EF232] bg-[#1EF232] text-[#0A0A0A]'
                      : 'border-[#333328] bg-[#0B0B09] text-[#C8C794] hover:border-[#1EF232]/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-1 text-[9px] text-[#8E8D63] uppercase">
              <Eye className="h-3 w-3 text-[#1EF232]" />
              Eyes (`15_eyes_*`)
            </div>
            <div className="grid grid-cols-3 gap-1">
              {EYE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  id={`animator-eye-${opt.value}`}
                  type="button"
                  onClick={() => onChangeSpriteSwap(opt.value, activeMouth, activeBrows)}
                  className={`cursor-pointer border py-1 text-[10px] font-bold uppercase transition-colors ${
                    activeEye === opt.value
                      ? 'border-[#1EF232] bg-[#1EF232] text-[#0A0A0A]'
                      : 'border-[#333328] bg-[#0B0B09] text-[#C8C794] hover:border-[#1EF232]/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-1 text-[9px] text-[#8E8D63] uppercase">
              <Smile className="h-3 w-3 text-[#1EF232]" />
              Mouth (`16_mouth_*`)
            </div>
            <div className="grid grid-cols-4 gap-1">
              {MOUTH_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  id={`animator-mouth-${opt.value}`}
                  type="button"
                  onClick={() => onChangeSpriteSwap(activeEye, opt.value, activeBrows)}
                  className={`cursor-pointer border py-1 text-[9px] font-bold uppercase transition-colors ${
                    activeMouth === opt.value
                      ? 'border-[#1EF232] bg-[#1EF232] text-[#0A0A0A]'
                      : 'border-[#333328] bg-[#0B0B09] text-[#C8C794] hover:border-[#1EF232]/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}
