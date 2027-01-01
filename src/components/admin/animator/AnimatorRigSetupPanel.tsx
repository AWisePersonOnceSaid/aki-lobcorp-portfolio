import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crosshair,
  Grid3X3,
  RotateCcw,
  Sliders,
} from 'lucide-react'
import {
  DEFAULT_LAVERNE_RIG,
  LAVERNE_CANVAS_SIZE,
  type LavernePartId,
  type LaverneRigPart,
  type SoftMeshSpec,
} from '../../../data/laverneRig'
import {
  wouldCreateParentCycle,
  type BoneRigOverride,
  type LaverneAnimationClip,
} from '../../../lib/laverneAnimator'

const SOFT_MESH_ORDER: SoftMeshSpec['id'][] = ['back_hair', 'front_hair', 'cloak_l', 'cloak_r']

interface AnimatorRigSetupPanelProps {
  clip: LaverneAnimationClip
  resolvedParts: LaverneRigPart[]
  selectedBoneId: LavernePartId
  softMeshSpecs: Record<SoftMeshSpec['id'], SoftMeshSpec>
  selectedMeshId: SoftMeshSpec['id']
  showMeshOverlay: boolean
  onSelectBone: (id: LavernePartId) => void
  onSelectMesh: (id: SoftMeshSpec['id']) => void
  onToggleMeshOverlay: () => void
  onChangeRigOverride: (boneId: LavernePartId, patch: Partial<BoneRigOverride>) => void
  onResetBoneRigOverride: (boneId: LavernePartId) => void
  onResetAllRigOverrides: () => void
  onUpdateMesh: (
    id: SoftMeshSpec['id'],
    patch: Partial<
      Pick<
        SoftMeshSpec,
        'stiffness' | 'damping' | 'inertia' | 'breeze' | 'gravity' | 'cols' | 'rows' | 'pinnedRows'
      >
    >,
  ) => void
  onResetMesh: (id: SoftMeshSpec['id']) => void
  onResetAllMeshes: () => void
  onActivatePivotTool: () => void
}

/**
 * Unified Rig Setup / Base Pose panel inside `/admin` -> `7. ANIMATOR`.
 * Consolidates ALL controls from the old floating Rig Calibrator:
 * - 20-part Bone Tree + Parent selector + Base X/Y Offsets, Pivots, Base Scale X/Y, Z-Index
 * - 4 Soft-Mesh Verlet Physics specs (`back_hair`, `front_hair`, `cloak_l`, `cloak_r`) & Mesh Overlay
 * - 1-click Copy Rig + Mesh JSON
 */
export function AnimatorRigSetupPanel({
  clip,
  resolvedParts,
  selectedBoneId,
  softMeshSpecs,
  selectedMeshId,
  showMeshOverlay,
  onSelectBone,
  onSelectMesh,
  onToggleMeshOverlay,
  onChangeRigOverride,
  onResetBoneRigOverride,
  onResetAllRigOverrides,
  onUpdateMesh,
  onResetMesh,
  onResetAllMeshes,
  onActivatePivotTool,
}: AnimatorRigSetupPanelProps) {
  const [subTab, setSubTab] = useState<'bones' | 'mesh'>('bones')
  const [collapsed, setCollapsed] = useState<Partial<Record<LavernePartId, boolean>>>({})
  const [copied, setCopied] = useState(false)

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
  const selectedOv = clip.rig_overrides[selectedBoneId]
  const baseScaleX = selectedOv?.scaleX ?? 1
  const baseScaleY = selectedOv?.scaleY ?? 1
  const selectedMesh = softMeshSpecs[selectedMeshId]

  const handleCopyRigJson = async () => {
    const payload = {
      rigParts: resolvedParts.map(
        ({ id, label, filename, parent, x, y, pivotX, pivotY, zIndex }) => ({
          id,
          label,
          filename,
          parent,
          x,
          y,
          pivotX,
          pivotY,
          zIndex,
          scaleX: clip.rig_overrides[id]?.scaleX ?? 1,
          scaleY: clip.rig_overrides[id]?.scaleY ?? 1,
        }),
      ),
      softMeshSpecs,
    }
    const text = JSON.stringify(payload, null, 2)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const renderBranch = (parentId: LavernePartId | null, depth: number) => {
    const nodes = childrenByParent.get(parentId)
    if (!nodes || nodes.length === 0) return null
    return nodes.map((part) => {
      const kids = childrenByParent.get(part.id) ?? []
      const hasKids = kids.length > 0
      const isCollapsed = Boolean(collapsed[part.id])
      const isSelected = part.id === selectedBoneId
      const isOverridden = Boolean(clip.rig_overrides[part.id])
      return (
        <div key={part.id}>
          <div
            className={`flex items-center justify-between gap-1 border-b border-[#1E1E17] px-2 py-1 font-mono text-[11px] ${
              isSelected
                ? 'bg-[#1EF232] font-bold text-[#0A0A0A]'
                : 'text-[#D6D4A6] hover:bg-[#1A1A14]'
            }`}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {hasKids ? (
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((prev) => ({ ...prev, [part.id]: !prev[part.id] }))
                  }
                  className="shrink-0 cursor-pointer p-0.5"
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
                onClick={() => onSelectBone(part.id)}
                className="flex min-w-0 flex-1 cursor-pointer items-center text-left"
              >
                <span className="truncate">{part.label}</span>
              </button>
            </div>
            <div className="flex shrink-0 items-center gap-1 text-[9px]">
              {isOverridden && (
                <span
                  className={`px-1 ${
                    isSelected ? 'bg-[#0A0A0A]/20 text-[#0A0A0A]' : 'bg-[#3B82F6]/20 text-[#7BC4FA]'
                  }`}
                >
                  MOD
                </span>
              )}
              <span className={isSelected ? 'text-[#0A0A0A]/80' : 'text-[#87865B]'}>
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
      id="animator-rig-setup-panel"
      className="flex h-full flex-col border-2 border-[#1EF232]/55 bg-[#0F0F0C]"
    >
      {/* Header + Sub-tabs */}
      <div className="flex items-center justify-between border-b border-[#2A3A2C] bg-[#0F1711] px-3 py-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.14em] text-[#1EF232] uppercase">
          <Sliders className="h-3.5 w-3.5" />
          RIG SETUP // BASE POSE
        </span>
        <button
          type="button"
          onClick={onToggleMeshOverlay}
          className={`inline-flex cursor-pointer items-center gap-1 border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
            showMeshOverlay
              ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-[#38D9FF]'
              : 'border-[#3A3A2D] bg-[#141410] text-[#8E8D63]'
          }`}
        >
          <Grid3X3 className="h-2.5 w-2.5" />
          Mesh Grid
        </button>
      </div>

      <div className="grid grid-cols-2 border-b border-[#323226] bg-[#141410] font-mono text-[10px]">
        <button
          id="rig-setup-tab-bones"
          type="button"
          onClick={() => setSubTab('bones')}
          className={`cursor-pointer py-2 font-bold tracking-[0.1em] uppercase transition-colors ${
            subTab === 'bones'
              ? 'border-b-2 border-[#1EF232] bg-[#1EF232]/15 text-[#1EF232]'
              : 'text-[#A9A86D] hover:text-[#F4F39E]'
          }`}
        >
          Bones &amp; Rig (20)
        </button>
        <button
          id="rig-setup-tab-mesh"
          type="button"
          onClick={() => setSubTab('mesh')}
          className={`cursor-pointer py-2 font-bold tracking-[0.1em] uppercase transition-colors ${
            subTab === 'mesh'
              ? 'border-b-2 border-[#38D9FF] bg-[#38D9FF]/15 text-[#38D9FF]'
              : 'text-[#A9A86D] hover:text-[#F4F39E]'
          }`}
        >
          Mesh Physics (4)
        </button>
      </div>

      {subTab === 'bones' ? (
        <>
          <div className="max-h-[210px] overflow-y-auto border-b border-[#323226] bg-[#0B0B09]">
            {renderBranch(null, 0)}
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2 border-b border-[#29291F] pb-1.5">
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold text-[#1EF232] uppercase">
                  {selectedPart.label}
                </div>
                <div className="text-[9px] text-[#8E8D63]">{selectedPart.filename}</div>
              </div>
              <button
                type="button"
                onClick={() => onResetBoneRigOverride(selectedBoneId)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 border border-[#3A3A2D] px-1.5 py-0.5 text-[9px] text-[#FF8A93] uppercase hover:border-[#E63946]"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Reset Part
              </button>
            </div>

            {/* Parent Dropdown */}
            <label className="block">
              <span className="mb-0.5 block text-[9px] text-[#8E8D63] uppercase">Parent Bone</span>
              <select
                value={selectedPart.parent ?? '__root__'}
                onChange={(e) => {
                  const raw = e.target.value
                  onChangeRigOverride(selectedBoneId, {
                    parent: raw === '__root__' ? null : (raw as LavernePartId),
                  })
                }}
                className="w-full border border-[#3A3A2D] bg-[#0B0B09] px-2 py-1 text-[11px] text-[#F4F39E]"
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

            {/* Base Part Sliders (Offset X/Y, Pivot X/Y, Z-Index) */}
            {(
              [
                { key: 'x', label: 'Base Offset X', min: -120, max: 120, step: 1, def: defaultPart.x },
                { key: 'y', label: 'Base Offset Y', min: -120, max: 120, step: 1, def: defaultPart.y },
                {
                  key: 'pivotX',
                  label: 'Pivot X',
                  min: 0,
                  max: LAVERNE_CANVAS_SIZE,
                  step: 1,
                  def: defaultPart.pivotX,
                },
                {
                  key: 'pivotY',
                  label: 'Pivot Y',
                  min: 0,
                  max: LAVERNE_CANVAS_SIZE,
                  step: 1,
                  def: defaultPart.pivotY,
                },
                {
                  key: 'zIndex',
                  label: 'Base Z-Index',
                  min: 0,
                  max: 35,
                  step: 1,
                  def: defaultPart.zIndex,
                },
              ] as const
            ).map((slider) => {
              const val = selectedPart[slider.key]
              return (
                <div key={slider.key} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-[#C8C794]">
                      {slider.label}{' '}
                      <span className="text-[9px] text-[#787752]">(def {slider.def})</span>
                    </span>
                    <input
                      type="number"
                      min={slider.min}
                      max={slider.max}
                      value={Math.round(val)}
                      onChange={(e) =>
                        onChangeRigOverride(selectedBoneId, {
                          [slider.key]: Number(e.target.value) || 0,
                        })
                      }
                      className="w-16 border border-[#3A3A2D] bg-[#0B0B09] px-1 py-0.5 text-right text-[10px] text-[#F4F39E]"
                    />
                  </div>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    value={val}
                    onChange={(e) =>
                      onChangeRigOverride(selectedBoneId, {
                        [slider.key]: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#1EF232]"
                  />
                </div>
              )
            })}

            {/* Base Scale X & Scale Y */}
            <div className="grid grid-cols-2 gap-2 border-t border-[#24241C] pt-2">
              <label className="block">
                <span className="text-[9px] text-[#8E8D63] uppercase">Base Scale X</span>
                <input
                  type="number"
                  step="0.02"
                  min="0.2"
                  max="2.5"
                  value={Number(baseScaleX.toFixed(2))}
                  onChange={(e) =>
                    onChangeRigOverride(selectedBoneId, {
                      scaleX: Number(e.target.value) || 1,
                    })
                  }
                  className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
                />
              </label>
              <label className="block">
                <span className="text-[9px] text-[#8E8D63] uppercase">Base Scale Y</span>
                <input
                  type="number"
                  step="0.02"
                  min="0.2"
                  max="2.5"
                  value={Number(baseScaleY.toFixed(2))}
                  onChange={(e) =>
                    onChangeRigOverride(selectedBoneId, {
                      scaleY: Number(e.target.value) || 1,
                    })
                  }
                  className="mt-0.5 w-full border border-[#3A3A2D] bg-[#0B0B09] px-1.5 py-0.5 text-[11px] text-[#F4F39E]"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={onActivatePivotTool}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 border border-[#3B82F6]/55 bg-[#3B82F6]/12 px-2 py-1.5 text-[10px] font-bold text-[#93C5FD] uppercase hover:bg-[#3B82F6]/25"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Drag Pivot Crosshair on Canvas
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1.5 border-b border-[#323226] bg-[#0B0B09] p-2.5">
            {SOFT_MESH_ORDER.map((meshId) => {
              const m = softMeshSpecs[meshId]
              const active = meshId === selectedMeshId
              return (
                <button
                  key={meshId}
                  type="button"
                  onClick={() => onSelectMesh(meshId)}
                  className={`cursor-pointer border px-2 py-1.5 text-left font-mono text-[10px] font-bold transition-colors ${
                    active
                      ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-white'
                      : 'border-[#2E2E24] bg-[#12120E] text-[#C8C794] hover:border-[#38D9FF]/60'
                  }`}
                >
                  <div className="truncate">{m.label}</div>
                  <div className="text-[8px] font-normal text-[#38D9FF]">
                    {m.cols}×{m.rows} grid · pin:{m.pinnedRows}
                  </div>
                </button>
              )
            })}
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 font-mono text-[11px]">
            <div className="flex items-center justify-between border-b border-[#29291F] pb-1.5">
              <div>
                <div className="font-display text-xs font-bold text-[#38D9FF] uppercase">
                  {selectedMesh.label}
                </div>
                <div className="text-[9px] text-[#8E8D63]">
                  Red rows = pinned skull/collar · Cyan = flexible mesh
                </div>
              </div>
              <button
                type="button"
                onClick={() => onResetMesh(selectedMesh.id)}
                className="inline-flex cursor-pointer items-center gap-1 border border-[#38D9FF]/45 px-1.5 py-0.5 text-[9px] text-[#38D9FF] uppercase hover:bg-[#38D9FF]/15"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Reset
              </button>
            </div>

            {(
              [
                { key: 'stiffness', label: 'Stiffness (Spring)', min: 0.05, max: 1.0, step: 0.02 },
                { key: 'damping', label: 'Damping (Bounce)', min: 0.7, max: 0.96, step: 0.01 },
                { key: 'inertia', label: 'Inertia (Sway)', min: 0, max: 4.0, step: 0.05 },
                { key: 'breeze', label: 'Breeze Wave (px)', min: 0, max: 50, step: 1 },
                { key: 'gravity', label: 'Gravity Sag (px)', min: -25, max: 25, step: 1 },
                { key: 'cols', label: 'Mesh Columns', min: 1, max: 6, step: 1 },
                { key: 'rows', label: 'Mesh Rows', min: 2, max: 10, step: 1 },
                {
                  key: 'pinnedRows',
                  label: 'Pinned Top Rows',
                  min: 1,
                  max: Math.max(1, selectedMesh.rows - 1),
                  step: 1,
                },
              ] as const
            ).map((slider) => {
              const val = selectedMesh[slider.key]
              return (
                <div key={slider.key} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-[#C8C794] uppercase">{slider.label}</span>
                    <span className="font-bold text-[#38D9FF]">
                      {Number.isInteger(slider.step) ? val : val.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    value={val}
                    onChange={(e) =>
                      onUpdateMesh(selectedMesh.id, { [slider.key]: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#38D9FF]"
                  />
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Footer Actions: Copy Rig + Mesh JSON & Reset All */}
      <div className="flex items-center gap-2 border-t border-[#323226] bg-[#141410] p-2.5 font-mono">
        <button
          id="animator-copy-rig-json-btn"
          type="button"
          onClick={() => void handleCopyRigJson()}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 py-1.5 font-display text-xs font-bold tracking-[0.08em] uppercase transition-colors ${
            copied ? 'bg-[#1EF232] text-[#0A0A0A]' : 'bg-[#F4F39E] text-[#0A0A0A] hover:bg-white'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied Rig JSON!' : 'Copy Rig + Mesh JSON'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onResetAllRigOverrides()
            onResetAllMeshes()
          }}
          className="cursor-pointer border border-[#E63946]/70 px-2.5 py-1.5 text-[10px] font-bold text-[#FF6B76] uppercase hover:bg-[#E63946]/20"
        >
          Reset All
        </button>
      </div>
    </aside>
  )
}
