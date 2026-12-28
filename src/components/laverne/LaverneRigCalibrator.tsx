import { Bone, Check, Copy, Grid3X3, RotateCcw, Sliders, Wind, X } from 'lucide-react'
import { useState } from 'react'
import {
  LAVERNE_CANVAS_SIZE,
  type LavernePartId,
  type LaverneRigPart,
  type LaverneState,
  type SoftMeshSpec,
} from '../../data/laverneRig'

interface LaverneRigCalibratorProps {
  parts: LaverneRigPart[]
  softMeshSpecs: Record<SoftMeshSpec['id'], SoftMeshSpec>
  selectedPartId: LavernePartId
  selectedMeshId: SoftMeshSpec['id']
  forcedState: LaverneState | null
  showBoneOverlay: boolean
  showMeshOverlay: boolean
  onSelectPart: (id: LavernePartId) => void
  onSelectMesh: (id: SoftMeshSpec['id']) => void
  onUpdatePart: (
    id: LavernePartId,
    patch: Partial<Pick<LaverneRigPart, 'x' | 'y' | 'pivotX' | 'pivotY' | 'zIndex'>>,
  ) => void
  onUpdateMesh: (
    id: SoftMeshSpec['id'],
    patch: Partial<
      Pick<
        SoftMeshSpec,
        'stiffness' | 'damping' | 'inertia' | 'breeze' | 'gravity' | 'cols' | 'rows' | 'pinnedRows'
      >
    >,
  ) => void
  onResetPart: (id: LavernePartId) => void
  onResetMesh: (id: SoftMeshSpec['id']) => void
  onResetAll: () => void
  onSetForcedState: (state: LaverneState | null) => void
  onToggleBoneOverlay: () => void
  onToggleMeshOverlay: () => void
  onTriggerWindGust: () => void
  onClose: () => void
}

const TEST_STATES: { label: string; value: LaverneState | null }[] = [
  { label: 'Auto AI', value: null },
  { label: 'Idle', value: 'IDLE' },
  { label: 'Walk', value: 'WALK' },
  { label: 'Drag', value: 'DRAG' },
  { label: 'Work', value: 'WORK' },
  { label: 'Dance', value: 'DANCE' },
  { label: 'Attack', value: 'ATTACK' },
  { label: 'Talk', value: 'TALK' },
]

const SOFT_MESH_ORDER: SoftMeshSpec['id'][] = ['back_hair', 'front_hair', 'cloak_l', 'cloak_r']

/**
 * Developer-only Rig & Spine 2D Mesh/Physics Calibrator Drawer
 * toggled via `Alt + Shift + C` (or discreet bottom-left `[RIG]` button on localhost).
 *
 * Lets Aki visualize & edit:
 * - Live 2D Bone Skeleton overlay + 20-part `{ x, y, pivotX, pivotY, zIndex }`
 * - Live Spine 2D Verlet Soft-Mesh Wireframes + `stiffness`, `damping`, `inertia`,
 *   `breeze`, `gravity`, `cols`, `rows`, `pinnedRows`
 * - Instant `Wind Gust` physics test + 1-click JSON export
 */
export function LaverneRigCalibrator({
  parts,
  softMeshSpecs,
  selectedPartId,
  selectedMeshId,
  forcedState,
  showBoneOverlay,
  showMeshOverlay,
  onSelectPart,
  onSelectMesh,
  onUpdatePart,
  onUpdateMesh,
  onResetPart,
  onResetMesh,
  onResetAll,
  onSetForcedState,
  onToggleBoneOverlay,
  onToggleMeshOverlay,
  onTriggerWindGust,
  onClose,
}: LaverneRigCalibratorProps) {
  const [activeTab, setActiveTab] = useState<'bones' | 'mesh'>('bones')
  const [copied, setCopied] = useState(false)

  const selectedPart = parts.find((p) => p.id === selectedPartId) ?? parts[0]
  const selectedMesh = softMeshSpecs[selectedMeshId]

  const handleCopyJson = async () => {
    const payload = {
      rigParts: parts.map(({ id, label, filename, parent, x, y, pivotX, pivotY, zIndex }) => ({
        id,
        label,
        filename,
        parent,
        x,
        y,
        pivotX,
        pivotY,
        zIndex,
      })),
      softMeshSpecs,
    }
    const text = JSON.stringify(payload, null, 2)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <aside
      id="laverne-rig-calibrator"
      aria-label="Laverne Rig and Spine Mesh Calibrator"
      className="pointer-events-auto fixed top-16 right-3 bottom-4 z-50 flex w-[356px] flex-col border-2 border-[#F4F39E] bg-[#090B0E]/96 font-mono text-xs text-[#F4F39E] shadow-[0_0_40px_rgba(0,0,0,0.92)] backdrop-blur-md select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#F4F39E]/35 bg-[#12161C] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[#1EF232]" />
          <div>
            <div className="font-display text-sm font-bold tracking-[0.12em] uppercase">
              RIG &amp; SPINE MESH EDITOR
            </div>
            <div className="text-[9px] tracking-[0.12em] text-[#F4F39E]/65">
              ALT + SHIFT + C // LIVE BONES &amp; VERLET PHYSICS
            </div>
          </div>
        </div>
        <button
          id="rig-calibrator-close"
          type="button"
          onClick={onClose}
          className="cursor-pointer border border-[#F4F39E]/40 p-1 text-[#F4F39E] transition-colors hover:border-[#E63946] hover:bg-[#E63946]/20 hover:text-white"
          title="Close Rig Calibrator (Alt + Shift + C)"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live Visual Overlays & Wind Gust Bar */}
      <div className="flex items-center gap-1.5 border-b border-[#F4F39E]/25 bg-[#0D1014] px-3 py-2">
        <button
          id="toggle-bone-overlay-btn"
          type="button"
          onClick={onToggleBoneOverlay}
          className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 border px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
            showBoneOverlay
              ? 'border-[#1EF232] bg-[#1EF232]/20 text-[#1EF232]'
              : 'border-[#F4F39E]/30 text-[#F4F39E]/70 hover:border-[#F4F39E]'
          }`}
        >
          <Bone className="h-3 w-3" />
          Bones
        </button>
        <button
          id="toggle-mesh-overlay-btn"
          type="button"
          onClick={onToggleMeshOverlay}
          className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 border px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
            showMeshOverlay
              ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-[#38D9FF]'
              : 'border-[#F4F39E]/30 text-[#F4F39E]/70 hover:border-[#F4F39E]'
          }`}
        >
          <Grid3X3 className="h-3 w-3" />
          Mesh
        </button>
        <button
          id="trigger-wind-gust-btn"
          type="button"
          onClick={onTriggerWindGust}
          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 border border-[#F4A236] bg-[#F4A236]/15 px-2 py-1 text-[10px] font-bold text-[#F4A236] uppercase transition-colors hover:bg-[#F4A236] hover:text-[#0A0A0A]"
          title="Blast a simulated wind gust to test hair & cloak Verlet physics"
        >
          <Wind className="h-3 w-3" />
          Gust
        </button>
      </div>

      {/* Animation State Preview */}
      <div className="border-b border-[#F4F39E]/25 px-3 py-2">
        <div className="mb-1.5 text-[10px] tracking-[0.14em] text-[#F4F39E]/75 uppercase">
          Animation State Preview
        </div>
        <div className="grid grid-cols-4 gap-1">
          {TEST_STATES.map((item) => {
            const active = forcedState === item.value
            return (
              <button
                key={item.label}
                type="button"
                data-calibrator-state={item.value ?? 'AUTO'}
                onClick={() => onSetForcedState(item.value)}
                className={`cursor-pointer border px-1.5 py-1 text-[10px] font-bold tracking-[0.06em] uppercase transition-colors ${
                  active
                    ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                    : 'border-[#F4F39E]/30 bg-black/50 text-[#F4F39E]/85 hover:border-[#F4F39E]'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Mode Tabs: Bones & Rig vs Mesh Physics */}
      <div className="grid grid-cols-2 border-b border-[#F4F39E]/30 bg-[#12161C]">
        <button
          id="calibrator-tab-bones"
          type="button"
          onClick={() => setActiveTab('bones')}
          className={`cursor-pointer py-2 text-[10px] font-bold tracking-[0.12em] uppercase transition-colors ${
            activeTab === 'bones'
              ? 'border-b-2 border-[#1EF232] bg-[#1EF232]/15 text-[#1EF232]'
              : 'text-[#F4F39E]/65 hover:text-[#F4F39E]'
          }`}
        >
          Bones &amp; Rig (20)
        </button>
        <button
          id="calibrator-tab-mesh"
          type="button"
          onClick={() => setActiveTab('mesh')}
          className={`cursor-pointer py-2 text-[10px] font-bold tracking-[0.12em] uppercase transition-colors ${
            activeTab === 'mesh'
              ? 'border-b-2 border-[#38D9FF] bg-[#38D9FF]/15 text-[#38D9FF]'
              : 'text-[#F4F39E]/65 hover:text-[#F4F39E]'
          }`}
        >
          Mesh Physics (4)
        </button>
      </div>

      {activeTab === 'bones' ? (
        <>
          {/* 20-Part Layer Selector */}
          <div className="border-b border-[#F4F39E]/25 px-3 py-2">
            <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
              {parts.map((part) => {
                const isSelected = part.id === selectedPart.id
                return (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => onSelectPart(part.id)}
                    className={`flex w-full cursor-pointer items-center justify-between border px-2 py-1 text-left text-[10px] transition-colors ${
                      isSelected
                        ? 'border-[#1EF232] bg-[#1EF232]/20 text-[#FFFFFF]'
                        : 'border-white/10 bg-black/40 text-[#F4F39E]/80 hover:border-[#F4F39E]/45'
                    }`}
                  >
                    <span className="truncate font-bold">{part.label}</span>
                    <span className="ml-2 shrink-0 text-[9px] text-[#F4F39E]/65">
                      z:{part.zIndex}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Live Bone Sliders */}
          <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-display text-xs font-bold tracking-[0.08em] text-[#1EF232] uppercase">
                  {selectedPart.label}
                </div>
                <div className="text-[9px] text-[#F4F39E]/60">
                  Parent: {selectedPart.parent ?? 'ROOT'} // {selectedPart.filename}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onResetPart(selectedPart.id)}
                className="inline-flex cursor-pointer items-center gap-1 border border-[#F4F39E]/35 px-1.5 py-0.5 text-[9px] uppercase hover:border-[#F4F39E] hover:bg-[#F4F39E]/15"
                title="Reset selected bone"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Part
              </button>
            </div>

            {(
              [
                { key: 'x', label: 'Offset X', min: -120, max: 120, step: 1 },
                { key: 'y', label: 'Offset Y', min: -120, max: 120, step: 1 },
                { key: 'pivotX', label: 'Pivot X', min: 0, max: LAVERNE_CANVAS_SIZE, step: 1 },
                { key: 'pivotY', label: 'Pivot Y', min: 0, max: LAVERNE_CANVAS_SIZE, step: 1 },
                { key: 'zIndex', label: 'Z-Index', min: 0, max: 30, step: 1 },
              ] as const
            ).map((slider) => {
              const val = selectedPart[slider.key]
              return (
                <div key={slider.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-[#F4F39E]/80 uppercase">{slider.label}</span>
                    <input
                      type="number"
                      min={slider.min}
                      max={slider.max}
                      value={val}
                      onChange={(e) => {
                        const num = Number(e.target.value)
                        if (!Number.isNaN(num)) {
                          onUpdatePart(selectedPart.id, { [slider.key]: num })
                        }
                      }}
                      className="w-16 border border-[#F4F39E]/35 bg-black px-1.5 py-0.5 text-right font-mono text-[10px] text-[#FFFFFF]"
                    />
                  </div>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    value={val}
                    onChange={(e) =>
                      onUpdatePart(selectedPart.id, { [slider.key]: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#F4F39E]"
                  />
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <>
          {/* 4 Soft-Mesh Selector */}
          <div className="grid grid-cols-2 gap-1.5 border-b border-[#F4F39E]/25 px-3 py-2">
            {SOFT_MESH_ORDER.map((meshId) => {
              const m = softMeshSpecs[meshId]
              const active = meshId === selectedMeshId
              return (
                <button
                  key={meshId}
                  type="button"
                  data-mesh-selector={meshId}
                  onClick={() => onSelectMesh(meshId)}
                  className={`cursor-pointer border px-2 py-1.5 text-left text-[10px] font-bold transition-colors ${
                    active
                      ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-white'
                      : 'border-white/10 bg-black/45 text-[#F4F39E]/80 hover:border-[#38D9FF]/60'
                  }`}
                >
                  <div className="truncate">{m.label}</div>
                  <div className="text-[8px] font-normal text-[#38D9FF]/80">
                    {m.cols}×{m.rows} grid · pin:{m.pinnedRows}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Live Spine 2D Verlet Physics Sliders */}
          <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-display text-xs font-bold tracking-[0.08em] text-[#38D9FF] uppercase">
                  {selectedMesh.label}
                </div>
                <div className="text-[9px] text-[#F4F39E]/60">
                  Red squares = pinned anchor · Yellow = live Verlet nodes
                </div>
              </div>
              <button
                type="button"
                onClick={() => onResetMesh(selectedMesh.id)}
                className="inline-flex cursor-pointer items-center gap-1 border border-[#38D9FF]/45 px-1.5 py-0.5 text-[9px] text-[#38D9FF] uppercase hover:bg-[#38D9FF]/15"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Mesh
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
                <div key={slider.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-[#F4F39E]/85 uppercase">{slider.label}</span>
                    <span className="font-mono text-[10px] font-bold text-[#38D9FF]">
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

      {/* Footer Actions */}
      <div className="flex items-center gap-2 border-t border-[#F4F39E]/35 bg-[#12161C] px-3 py-2.5">
        <button
          id="rig-copy-json-btn"
          type="button"
          onClick={handleCopyJson}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 py-2 font-display text-xs font-bold tracking-[0.1em] uppercase transition-colors ${
            copied
              ? 'bg-[#1EF232] text-[#0A0A0A]'
              : 'bg-[#F4F39E] text-[#0A0A0A] hover:bg-white'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied Rig + Mesh JSON!' : 'Copy Rig JSON'}</span>
        </button>
        <button
          type="button"
          onClick={onResetAll}
          className="cursor-pointer border border-[#E63946]/70 px-2.5 py-2 text-[10px] font-bold tracking-[0.08em] text-[#FF6B76] uppercase transition-colors hover:bg-[#E63946]/20 hover:text-white"
          title="Reset all bones & mesh physics to defaults"
        >
          Reset
        </button>
      </div>
    </aside>
  )
}
