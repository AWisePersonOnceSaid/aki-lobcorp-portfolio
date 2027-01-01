import { useMemo, useRef, useState } from 'react'
import {
  Crosshair,
  FlipHorizontal2,
  Ghost,
  Hand,
  Maximize2,
  Move,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  LAVERNE_CANVAS_SIZE,
  LAVERNE_EYE_FILES,
  LAVERNE_MOUTH_FILES,
  solveForwardKinematics,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type LaverneRigPart,
  type Mat2D,
  type RigPoseMap,
  type SoftMeshSpec,
} from '../../../data/laverneRig'
import { assetUrl } from '../../../utils/assetUrl'

export type AnimatorTool = 'rotate' | 'move' | 'pivot' | 'pan'

interface AnimatorStageViewportProps {
  resolvedParts: LaverneRigPart[]
  pose: RigPoseMap
  zOverrides: Partial<Record<LavernePartId, number>>
  eye: LaverneEyeVariant
  mouth: LaverneMouthVariant
  selectedBoneId: LavernePartId
  tool: AnimatorTool
  mirrored: boolean
  onionSkin: boolean
  onionPosePrev?: RigPoseMap | null
  onionPoseNext?: RigPoseMap | null
  showMeshOverlay?: boolean
  softMeshSpecs?: Record<SoftMeshSpec['id'], SoftMeshSpec>
  selectedMeshId?: SoftMeshSpec['id']
  onToggleMeshOverlay?: () => void
  onChangeTool: (tool: AnimatorTool) => void
  onToggleMirrored: () => void
  onToggleOnionSkin: () => void
  onSelectBone: (id: LavernePartId) => void
  onDragRotate: (boneId: LavernePartId, nextRotDeg: number) => void
  onDragMove: (boneId: LavernePartId, nextTx: number, nextTy: number) => void
  onDragPivot: (boneId: LavernePartId, nextPivotX: number, nextPivotY: number) => void
}

const STAGE_SIZE = 420
const DISPLAY_SCALE = STAGE_SIZE / LAVERNE_CANVAS_SIZE

function invertMat2D(m: Mat2D): Mat2D {
  const [a, b, c, d, e, f] = m
  const det = a * d - b * c
  if (Math.abs(det) < 1e-8) return [1, 0, 0, 1, 0, 0]
  const invDet = 1 / det
  const ia = d * invDet
  const ib = -b * invDet
  const ic = -c * invDet
  const id = a * invDet
  const ie = -(ia * e + ic * f)
  const if_ = -(ib * e + id * f)
  return [ia, ib, ic, id, ie, if_]
}

function applyMat2D(m: Mat2D, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
}

function partFilename(
  part: LaverneRigPart,
  eye: LaverneEyeVariant,
  mouth: LaverneMouthVariant,
): string {
  if (part.id === 'eyes') return LAVERNE_EYE_FILES[eye]
  if (part.id === 'mouth') return LAVERNE_MOUTH_FILES[mouth]
  return part.filename
}

export function AnimatorStageViewport({
  resolvedParts,
  pose,
  zOverrides,
  eye,
  mouth,
  selectedBoneId,
  tool,
  mirrored,
  onionSkin,
  onionPosePrev,
  onionPoseNext,
  showMeshOverlay = false,
  softMeshSpecs,
  selectedMeshId = 'back_hair',
  onToggleMeshOverlay,
  onChangeTool,
  onToggleMirrored,
  onToggleOnionSkin,
  onSelectBone,
  onDragRotate,
  onDragMove,
  onDragPivot,
}: AnimatorStageViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [zoom, setZoom] = useState<number>(1.05)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [showBonesOverlay, setShowBonesOverlay] = useState<boolean>(true)

  const dragRef = useRef<{
    kind: 'pan' | 'rotate' | 'move' | 'pivot'
    pointerId: number
    startClientX: number
    startClientY: number
    startPanX: number
    startPanY: number
    boneId: LavernePartId
    pivotStageX: number
    pivotStageY: number
    startAngleDeg: number
    startRotDeg: number
    startTx: number
    startTy: number
    startPivotX: number
    startPivotY: number
    parentInvMat: Mat2D
    startParentLocalX: number
    startParentLocalY: number
  } | null>(null)

  const fk = useMemo(
    () => solveForwardKinematics(resolvedParts, pose, DISPLAY_SCALE),
    [resolvedParts, pose],
  )

  const prevFk = useMemo(
    () => (onionSkin && onionPosePrev ? solveForwardKinematics(resolvedParts, onionPosePrev, DISPLAY_SCALE) : null),
    [onionSkin, onionPosePrev, resolvedParts],
  )

  const nextFk = useMemo(
    () => (onionSkin && onionPoseNext ? solveForwardKinematics(resolvedParts, onionPoseNext, DISPLAY_SCALE) : null),
    [onionSkin, onionPoseNext, resolvedParts],
  )

  const selectedPart = useMemo(
    () => resolvedParts.find((p) => p.id === selectedBoneId) ?? resolvedParts[0],
    [resolvedParts, selectedBoneId],
  )

  const selectedBoneFk = fk[selectedBoneId]

  /** Convert client mouse position into un-mirrored 540x540 rig stage coordinates */
  const clientToRigCoords = (clientX: number, clientY: number): [number, number] => {
    const el = containerRef.current
    if (!el) return [LAVERNE_CANVAS_SIZE / 2, LAVERNE_CANVAS_SIZE / 2]
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2 + pan.x
    const cy = rect.top + rect.height / 2 + pan.y
    const localStageX = (clientX - cx) / zoom + STAGE_SIZE / 2
    const localStageY = (clientY - cy) / zoom + STAGE_SIZE / 2
    const rigX = (mirrored ? STAGE_SIZE - localStageX : localStageX) / DISPLAY_SCALE
    const rigY = localStageY / DISPLAY_SCALE
    return [rigX, rigY]
  }

  const getParentWorldMatrix = (boneId: LavernePartId): Mat2D => {
    const part = resolvedParts.find((p) => p.id === boneId)
    if (!part?.parent) return [1, 0, 0, 1, 0, 0]
    return fk[part.parent]?.matrix ?? [1, 0, 0, 1, 0, 0]
  }

  const startHandleDrag = (
    kind: 'rotate' | 'move' | 'pivot' | 'pan',
    e: React.PointerEvent<Element>,
    boneId: LavernePartId = selectedBoneId,
  ) => {
    e.stopPropagation()
    const target = containerRef.current
    if (target) {
      target.setPointerCapture(e.pointerId)
    }

    const [rigX, rigY] = clientToRigCoords(e.clientX, e.clientY)
    const boneSolved = fk[boneId]
    const pivotRigX = boneSolved ? boneSolved.pivotScreenX / DISPLAY_SCALE : 270
    const pivotRigY = boneSolved ? boneSolved.pivotScreenY / DISPLAY_SCALE : 270
    const startAngleDeg = (Math.atan2(rigY - pivotRigY, rigX - pivotRigX) * 180) / Math.PI
    const parentWorld = getParentWorldMatrix(boneId)
    const parentInvMat = invertMat2D(parentWorld)
    const [pLocalX, pLocalY] = applyMat2D(parentInvMat, rigX, rigY)
    const part = resolvedParts.find((p) => p.id === boneId) ?? selectedPart
    const curPose = pose[boneId]

    dragRef.current = {
      kind,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      boneId,
      pivotStageX: pivotRigX,
      pivotStageY: pivotRigY,
      startAngleDeg,
      startRotDeg: curPose?.rot ?? 0,
      startTx: curPose?.tx ?? 0,
      startTy: curPose?.ty ?? 0,
      startPivotX: part.pivotX,
      startPivotY: part.pivotY,
      parentInvMat,
      startParentLocalX: pLocalX,
      startParentLocalY: pLocalY,
    }
  }

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || tool === 'pan') {
      startHandleDrag('pan', e)
      return
    }
    if (tool === 'rotate') {
      startHandleDrag('rotate', e, selectedBoneId)
    } else if (tool === 'move') {
      startHandleDrag('move', e, selectedBoneId)
    } else if (tool === 'pivot') {
      startHandleDrag('pivot', e, selectedBoneId)
    }
  }

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return

    if (drag.kind === 'pan') {
      setPan({
        x: drag.startPanX + (e.clientX - drag.startClientX),
        y: drag.startPanY + (e.clientY - drag.startClientY),
      })
      return
    }

    const [rigX, rigY] = clientToRigCoords(e.clientX, e.clientY)

    if (drag.kind === 'rotate') {
      const curAngle = (Math.atan2(rigY - drag.pivotStageY, rigX - drag.pivotStageX) * 180) / Math.PI
      let delta = curAngle - drag.startAngleDeg
      while (delta > 180) delta -= 360
      while (delta < -180) delta += 360
      const nextRot = Math.round((drag.startRotDeg + delta) * 10) / 10
      onDragRotate(drag.boneId, nextRot)
      return
    }

    if (drag.kind === 'move') {
      const [pLocalX, pLocalY] = applyMat2D(drag.parentInvMat, rigX, rigY)
      const dx = pLocalX - drag.startParentLocalX
      const dy = pLocalY - drag.startParentLocalY
      onDragMove(
        drag.boneId,
        Math.round((drag.startTx + dx) * 10) / 10,
        Math.round((drag.startTy + dy) * 10) / 10,
      )
      return
    }

    if (drag.kind === 'pivot') {
      const [pLocalX, pLocalY] = applyMat2D(drag.parentInvMat, rigX, rigY)
      const dx = pLocalX - drag.startParentLocalX
      const dy = pLocalY - drag.startParentLocalY
      onDragPivot(
        drag.boneId,
        Math.max(0, Math.min(LAVERNE_CANVAS_SIZE, Math.round(drag.startPivotX + dx))),
        Math.max(0, Math.min(LAVERNE_CANVAS_SIZE, Math.round(drag.startPivotY + dy))),
      )
    }
  }

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    dragRef.current = null
    if (containerRef.current?.hasPointerCapture(e.pointerId)) {
      containerRef.current.releasePointerCapture(e.pointerId)
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.1 : 0.91
    setZoom((z) => Math.max(0.5, Math.min(2.6, Number((z * factor).toFixed(2)))))
  }

  // Convert un-mirrored display px to mirrored stage coordinates for overlay SVG
  const toOverlayXY = (screenX: number, screenY: number): [number, number] => [
    mirrored ? STAGE_SIZE - screenX : screenX,
    screenY,
  ]

  const [selPivotX, selPivotY] = selectedBoneFk
    ? toOverlayXY(selectedBoneFk.pivotScreenX, selectedBoneFk.pivotScreenY)
    : [STAGE_SIZE / 2, STAGE_SIZE / 2]

  const sortedDrawParts = useMemo(
    () =>
      [...resolvedParts].sort((a, b) => {
        const za = zOverrides[a.id] ?? a.zIndex
        const zb = zOverrides[b.id] ?? b.zIndex
        return za - zb
      }),
    [resolvedParts, zOverrides],
  )

  return (
    <div
      id="animator-stage-viewport"
      className="flex h-full flex-col border border-[#38382C] bg-[#0B0B09]"
    >
      {/* Viewport Tool Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#323226] bg-[#141410] px-2.5 py-1.5 font-mono text-[10px]">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'rotate', label: 'Rotate', icon: RotateCw },
              { id: 'move', label: 'Move', icon: Move },
              { id: 'pivot', label: 'Pivot', icon: Crosshair },
              { id: 'pan', label: 'Pan', icon: Hand },
            ] as const
          ).map((item) => {
            const Icon = item.icon
            const active = tool === item.id
            return (
              <button
                key={item.id}
                type="button"
                data-animator-tool={item.id}
                onClick={() => onChangeTool(item.id)}
                className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 font-bold uppercase transition-colors ${
                  active
                    ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                    : 'border-[#333328] bg-[#0E0E0A] text-[#C8C794] hover:border-[#F4F39E]/60'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onToggleMirrored}
            title="Mirror preview horizontally (Viewer Right-Facing vs Raw Artwork)"
            className={`inline-flex cursor-pointer items-center gap-1 border px-1.5 py-1 font-bold uppercase ${
              mirrored
                ? 'border-[#3B82F6] bg-[#3B82F6]/20 text-[#93C5FD]'
                : 'border-[#333328] bg-[#0E0E0A] text-[#A9A86D]'
            }`}
          >
            <FlipHorizontal2 className="h-3 w-3" />
            <span>{mirrored ? 'Viewer Flip' : 'Raw Left'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleOnionSkin}
            title="Toggle Onion Skin (previous/next keyframe ghosts)"
            className={`inline-flex cursor-pointer items-center gap-1 border px-1.5 py-1 font-bold uppercase ${
              onionSkin
                ? 'border-[#1EF232] bg-[#1EF232]/20 text-[#1EF232]'
                : 'border-[#333328] bg-[#0E0E0A] text-[#A9A86D]'
            }`}
          >
            <Ghost className="h-3 w-3" />
            <span>Onion</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBonesOverlay((v) => !v)}
            className={`cursor-pointer border px-1.5 py-1 font-bold uppercase ${
              showBonesOverlay
                ? 'border-[#F4A236] bg-[#F4A236]/15 text-[#F4A236]'
                : 'border-[#333328] bg-[#0E0E0A] text-[#8E8D63]'
            }`}
          >
            Bones
          </button>

          {onToggleMeshOverlay && (
            <button
              type="button"
              onClick={onToggleMeshOverlay}
              className={`cursor-pointer border px-1.5 py-1 font-bold uppercase ${
                showMeshOverlay
                  ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-[#38D9FF]'
                  : 'border-[#333328] bg-[#0E0E0A] text-[#8E8D63]'
              }`}
            >
              Mesh
            </button>
          )}

          <div className="ml-1 flex items-center border border-[#333328] bg-[#0E0E0A]">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              className="cursor-pointer px-1.5 py-1 text-[#C8C794] hover:text-[#F4F39E]"
            >
              <ZoomOut className="h-3 w-3" />
            </button>
            <span className="px-1 text-[9px] text-[#F4F39E]">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
              className="cursor-pointer px-1.5 py-1 text-[#C8C794] hover:text-[#F4F39E]"
            >
              <ZoomIn className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label="Reset view"
              title="Reset zoom & pan"
              onClick={() => {
                setZoom(1.05)
                setPan({ x: 0, y: 0 })
              }}
              className="cursor-pointer border-l border-[#333328] px-1.5 py-1 text-[#A9A86D] hover:text-[#F4F39E]"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive 2D Blueprint Canvas */}
      <div
        ref={containerRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onWheel={handleWheel}
        className={`relative flex min-h-[420px] flex-1 items-center justify-center overflow-hidden select-none touch-none ${
          tool === 'pan'
            ? 'cursor-grab active:cursor-grabbing'
            : tool === 'pivot'
              ? 'cursor-crosshair'
              : tool === 'move'
                ? 'cursor-move'
                : 'cursor-alias'
        }`}
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(244,243,158,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(244,243,158,0.06) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        {/* Floor Reference Line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-[#F4F39E]/20"
          style={{ top: `calc(50% + ${pan.y + 195 * zoom}px)` }}
        />

        {/* Zoomed & Panned Stage Wrapper */}
        <div
          className="relative"
          style={{
            width: `${STAGE_SIZE}px`,
            height: `${STAGE_SIZE}px`,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          {/* Onion Skin Previous Keyframe Ghost (Crimson tint) */}
          {prevFk && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                transform: mirrored ? 'scaleX(-1)' : undefined,
                filter: 'sepia(1) hue-rotate(-40deg) saturate(2)',
              }}
            >
              {sortedDrawParts.map((part) => (
                <img
                  key={`prev-${part.id}`}
                  src={assetUrl(`/assets/laverne/${partFilename(part, eye, mouth)}`)}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                  style={{
                    transformOrigin: '0 0',
                    transform: prevFk[part.id]?.matrixCss,
                  }}
                />
              ))}
            </div>
          )}

          {/* Onion Skin Next Keyframe Ghost (Emerald tint) */}
          {nextFk && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                transform: mirrored ? 'scaleX(-1)' : undefined,
                filter: 'sepia(1) hue-rotate(85deg) saturate(2)',
              }}
            >
              {sortedDrawParts.map((part) => (
                <img
                  key={`next-${part.id}`}
                  src={assetUrl(`/assets/laverne/${partFilename(part, eye, mouth)}`)}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                  style={{
                    transformOrigin: '0 0',
                    transform: nextFk[part.id]?.matrixCss,
                  }}
                />
              ))}
            </div>
          )}

          {/* Live 20-Part Rigged Character */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
          >
            {sortedDrawParts.map((part) => {
              const solved = fk[part.id]
              const isSelected = part.id === selectedBoneId
              const zIndex = zOverrides[part.id] ?? part.zIndex
              return (
                <img
                  key={part.id}
                  src={assetUrl(`/assets/laverne/${partFilename(part, eye, mouth)}`)}
                  alt=""
                  draggable={false}
                  data-studio-bone={part.id}
                  className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                  style={{
                    zIndex,
                    transformOrigin: '0 0',
                    transform: solved?.matrixCss,
                    filter: isSelected
                      ? 'drop-shadow(0 0 6px rgba(244, 243, 158, 0.9))'
                      : undefined,
                  }}
                />
              )
            })}
          </div>

          {/* Soft-Mesh Wireframe Grid Overlay (when Mesh toggle is ON) */}
          {showMeshOverlay && softMeshSpecs && (
            <svg
              viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`}
              className="pointer-events-none absolute inset-0 z-35 h-full w-full overflow-visible"
            >
              {(Object.values(softMeshSpecs) as SoftMeshSpec[]).map((spec) => {
                const isFocus = spec.id === selectedMeshId
                const partFk = fk[spec.id]
                const m = partFk?.matrix ?? ([1, 0, 0, 1, 0, 0] as Mat2D)
                const { x, y, w, h } = spec.bbox
                const cols = Math.max(1, spec.cols)
                const rows = Math.max(2, spec.rows)
                const lines: string[] = []
                const pinnedPts: [number, number][] = []
                for (let r = 0; r <= rows; r++) {
                  for (let c = 0; c <= cols; c++) {
                    const rx = x + (w * c) / cols
                    const ry = y + (h * r) / rows
                    const [wx, wy] = applyMat2D(m, rx, ry)
                    const [ox, oy] = toOverlayXY(wx * DISPLAY_SCALE, wy * DISPLAY_SCALE)
                    if (r < spec.pinnedRows) {
                      pinnedPts.push([ox, oy])
                    }
                    if (c < cols) {
                      const [wx2, wy2] = applyMat2D(m, x + (w * (c + 1)) / cols, ry)
                      const [ox2, oy2] = toOverlayXY(wx2 * DISPLAY_SCALE, wy2 * DISPLAY_SCALE)
                      lines.push(`M ${ox.toFixed(1)} ${oy.toFixed(1)} L ${ox2.toFixed(1)} ${oy2.toFixed(1)}`)
                    }
                    if (r < rows) {
                      const [wx3, wy3] = applyMat2D(m, rx, y + (h * (r + 1)) / rows)
                      const [ox3, oy3] = toOverlayXY(wx3 * DISPLAY_SCALE, wy3 * DISPLAY_SCALE)
                      lines.push(`M ${ox.toFixed(1)} ${oy.toFixed(1)} L ${ox3.toFixed(1)} ${oy3.toFixed(1)}`)
                    }
                  }
                }
                return (
                  <g key={`mesh-grid-${spec.id}`} opacity={isFocus ? 0.95 : 0.35}>
                    <path
                      d={lines.join(' ')}
                      fill="none"
                      stroke={isFocus ? '#38D9FF' : '#93C5FD'}
                      strokeWidth={isFocus ? 1.3 : 0.8}
                    />
                    {pinnedPts.map(([px, py], i) => (
                      <rect
                        key={i}
                        x={px - 2.2}
                        y={py - 2.2}
                        width={4.4}
                        height={4.4}
                        fill="#E63946"
                      />
                    ))}
                  </g>
                )
              })}
            </svg>
          )}

          {/* Interactive Bone Tree Overlay & Direct Gizmo Handles */}
          {showBonesOverlay && (
            <svg
              viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`}
              className="absolute inset-0 z-40 h-full w-full overflow-visible"
            >
              {/* Parent-Child Bone Links */}
              {resolvedParts.map((part) => {
                if (!part.parent) return null
                const childFk = fk[part.id]
                const parentFk = fk[part.parent]
                if (!childFk || !parentFk) return null
                const [x1, y1] = toOverlayXY(parentFk.pivotScreenX, parentFk.pivotScreenY)
                const [x2, y2] = toOverlayXY(childFk.pivotScreenX, childFk.pivotScreenY)
                const highlight = part.id === selectedBoneId || part.parent === selectedBoneId
                return (
                  <line
                    key={`link-${part.id}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={highlight ? '#F4F39E' : 'rgba(244,243,158,0.28)'}
                    strokeWidth={highlight ? 2 : 1.1}
                    strokeDasharray={highlight ? undefined : '3 3'}
                    className="pointer-events-none"
                  />
                )
              })}

              {/* Clickable Joint Nodes for All 20 Bones */}
              {resolvedParts.map((part) => {
                const solved = fk[part.id]
                if (!solved) return null
                const [jx, jy] = toOverlayXY(solved.pivotScreenX, solved.pivotScreenY)
                const isSelected = part.id === selectedBoneId
                return (
                  <g
                    key={`joint-${part.id}`}
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      onSelectBone(part.id)
                      if (tool === 'rotate' || tool === 'move' || tool === 'pivot') {
                        startHandleDrag(tool, e, part.id)
                      }
                    }}
                  >
                    <circle
                      cx={jx}
                      cy={jy}
                      r={isSelected ? 7.5 : 5.5}
                      fill={isSelected ? '#1EF232' : 'rgba(11,11,9,0.78)'}
                      stroke={isSelected ? '#0A0A0A' : '#F4F39E'}
                      strokeWidth={isSelected ? 2 : 1.3}
                    />
                    <title>{part.label} (Click to select)</title>
                  </g>
                )
              })}

              {/* Selected Bone Active Gizmo Ring + Crosshair */}
              <g>
                {/* Rotate Ring Handle */}
                <circle
                  cx={selPivotX}
                  cy={selPivotY}
                  r={38}
                  fill="none"
                  stroke={tool === 'rotate' ? '#F4F39E' : 'rgba(244,243,158,0.35)'}
                  strokeWidth={tool === 'rotate' ? 2.2 : 1.2}
                  strokeDasharray={tool === 'rotate' ? '5 3' : '3 4'}
                  className="cursor-grab"
                  onPointerDown={(e) => startHandleDrag('rotate', e, selectedBoneId)}
                />
                {/* Crosshair Axes */}
                <line
                  x1={selPivotX - 15}
                  y1={selPivotY}
                  x2={selPivotX + 15}
                  y2={selPivotY}
                  stroke="#1EF232"
                  strokeWidth={1.6}
                  className="pointer-events-none"
                />
                <line
                  x1={selPivotX}
                  y1={selPivotY - 15}
                  x2={selPivotX}
                  y2={selPivotY + 15}
                  stroke="#1EF232"
                  strokeWidth={1.6}
                  className="pointer-events-none"
                />
                {/* Move / Pivot Center Handle */}
                <circle
                  cx={selPivotX}
                  cy={selPivotY}
                  r={9}
                  fill="rgba(30,242,50,0.22)"
                  stroke="#1EF232"
                  strokeWidth={1.8}
                  className={tool === 'pivot' ? 'cursor-crosshair' : 'cursor-move'}
                  onPointerDown={(e) =>
                    startHandleDrag(tool === 'pivot' ? 'pivot' : 'move', e, selectedBoneId)
                  }
                />
              </g>
            </svg>
          )}
        </div>

        {/* Bottom HUD Hint */}
        <div className="pointer-events-none absolute right-2.5 bottom-2 left-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#9E9D72]">
          <span>
            ACTIVE: <strong className="text-[#F4F39E]">{selectedPart.label}</strong> (Pivot{' '}
            {Math.round(selectedPart.pivotX)}, {Math.round(selectedPart.pivotY)})
          </span>
          <span>
            DRAG RING = ROTATE · DRAG CENTER = {tool === 'pivot' ? 'PIVOT' : 'MOVE'} · WHEEL = ZOOM
          </span>
        </div>
      </div>
    </div>
  )
}
