import { useMemo, useRef, useState } from 'react'
import {
  Activity,
  ClipboardPaste,
  Copy,
  KeyRound,
  Layers,
  ListTree,
  Plus,
  Trash2,
} from 'lucide-react'
import {
  DEFAULT_LAVERNE_RIG,
  type LavernePartId,
} from '../../../data/laverneRig'
import {
  CURVE_PRESETS,
  evaluateBezierCurve,
  type BezierCurve,
  type BoneKeyframe,
  type LaverneAnimationClip,
  type SpriteKeyframe,
} from '../../../lib/laverneAnimator'

export type TimelineMode = 'dopesheet' | 'graph'

export type SelectedKeyframeRef =
  | { kind: 'bone'; boneId: LavernePartId; keyframeId: string }
  | { kind: 'sprite'; keyframeId: string }
  | null

interface AnimatorTimelinePanelProps {
  clip: LaverneAnimationClip
  currentTimeMs: number
  selectedBoneId: LavernePartId
  selectedKeyframe: SelectedKeyframeRef
  hasClipboard: boolean
  onSeekMs: (timeMs: number) => void
  onSelectBone: (boneId: LavernePartId) => void
  onSelectKeyframe: (ref: SelectedKeyframeRef) => void
  onAddBoneKeyframe: (boneId: LavernePartId) => void
  onKeyAllBones: () => void
  onMoveBoneKeyframe: (boneId: LavernePartId, keyframeId: string, nextTimeMs: number) => void
  onMoveSpriteKeyframe: (keyframeId: string, nextTimeMs: number) => void
  onCopyKeyframe: () => void
  onPasteKeyframe: () => void
  onDeleteSelectedKeyframe: () => void
  onChangeKeyframeCurve: (boneId: LavernePartId, keyframeId: string, curve: BezierCurve) => void
}

const GRAPH_W = 420
const GRAPH_H = 190
const GRAPH_PAD_X = 36
const GRAPH_PAD_Y = 26
const GRAPH_MIN_Y = -0.4
const GRAPH_MAX_Y = 1.6

function curveXToSvg(x: number): number {
  return GRAPH_PAD_X + x * (GRAPH_W - GRAPH_PAD_X * 2)
}

function curveYToSvg(y: number): number {
  const norm = (y - GRAPH_MIN_Y) / (GRAPH_MAX_Y - GRAPH_MIN_Y)
  return GRAPH_H - GRAPH_PAD_Y - norm * (GRAPH_H - GRAPH_PAD_Y * 2)
}

function svgToCurveXY(svgX: number, svgY: number): [number, number] {
  const x = (svgX - GRAPH_PAD_X) / (GRAPH_W - GRAPH_PAD_X * 2)
  const normY = (GRAPH_H - GRAPH_PAD_Y - svgY) / (GRAPH_H - GRAPH_PAD_Y * 2)
  const y = GRAPH_MIN_Y + normY * (GRAPH_MAX_Y - GRAPH_MIN_Y)
  return [
    Math.max(0, Math.min(1, Number(x.toFixed(2)))),
    Math.max(-0.5, Math.min(1.8, Number(y.toFixed(2)))),
  ]
}

export function AnimatorTimelinePanel({
  clip,
  currentTimeMs,
  selectedBoneId,
  selectedKeyframe,
  hasClipboard,
  onSeekMs,
  onSelectBone,
  onSelectKeyframe,
  onAddBoneKeyframe,
  onKeyAllBones,
  onMoveBoneKeyframe,
  onMoveSpriteKeyframe,
  onCopyKeyframe,
  onPasteKeyframe,
  onDeleteSelectedKeyframe,
  onChangeKeyframeCurve,
}: AnimatorTimelinePanelProps) {
  const [mode, setMode] = useState<TimelineMode>('dopesheet')
  const [showKeyedOnly, setShowKeyedOnly] = useState<boolean>(false)

  const rulerRef = useRef<HTMLDivElement | null>(null)
  const graphSvgRef = useRef<SVGSVGElement | null>(null)

  const dragStateRef = useRef<
    | { kind: 'scrub'; pointerId: number }
    | { kind: 'bone-kf'; pointerId: number; boneId: LavernePartId; keyframeId: string; trackEl: HTMLDivElement }
    | { kind: 'sprite-kf'; pointerId: number; keyframeId: string; trackEl: HTMLDivElement }
    | { kind: 'handle'; pointerId: number; handle: 1 | 2; boneId: LavernePartId; keyframeId: string; baseCurve: [number, number, number, number] }
    | null
  >(null)

  const duration = Math.max(100, clip.duration_ms || 1000)

  const visibleBones = useMemo(() => {
    if (!showKeyedOnly) return DEFAULT_LAVERNE_RIG
    return DEFAULT_LAVERNE_RIG.filter(
      (p) => p.id === selectedBoneId || (clip.tracks.bones[p.id]?.length ?? 0) > 0,
    )
  }, [showKeyedOnly, clip.tracks.bones, selectedBoneId])

  const rulerTicks = useMemo(() => {
    const count = 8
    const step = duration / count
    const ticks: number[] = []
    for (let i = 0; i <= count; i++) {
      ticks.push(Math.round(i * step))
    }
    return ticks
  }, [duration])

  const clientXToTimeMs = (clientX: number, el: HTMLElement | null): number => {
    if (!el) return 0
    const rect = el.getBoundingClientRect()
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)))
    return Math.round((frac * duration) / 5) * 5
  }

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStateRef.current = { kind: 'scrub', pointerId: e.pointerId }
    onSeekMs(clientXToTimeMs(e.clientX, rulerRef.current))
  }

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current
    if (!st || st.kind !== 'scrub' || st.pointerId !== e.pointerId) return
    onSeekMs(clientXToTimeMs(e.clientX, rulerRef.current))
  }

  const handleRulerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current
    if (!st || st.pointerId !== e.pointerId) return
    dragStateRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  // Active bone keyframe for Graph Editor (defaults to latest bone keyframe on selectedBoneId <= playhead)
  const graphContext = useMemo(() => {
    let boneId = selectedBoneId
    let kf: BoneKeyframe | null = null
    if (selectedKeyframe?.kind === 'bone') {
      boneId = selectedKeyframe.boneId
      kf =
        clip.tracks.bones[boneId]?.find((k) => k.id === selectedKeyframe.keyframeId) ?? null
    }
    const list = [...(clip.tracks.bones[boneId] ?? [])].sort((a, b) => a.timeMs - b.timeMs)
    if (!kf && list.length > 0) {
      kf = list.reduce<BoneKeyframe>(
        (best, item) => (item.timeMs <= currentTimeMs ? item : best),
        list[0],
      )
    }
    if (!kf) return { boneId, kf: null as BoneKeyframe | null, nextKf: null as BoneKeyframe | null, segProgress: 0 }

    const idx = list.findIndex((k) => k.id === kf!.id)
    const nextKf =
      idx >= 0 && idx < list.length - 1
        ? list[idx + 1]
        : clip.loop && list.length > 1
          ? list[0]
          : null

    let segProgress = 0
    if (nextKf) {
      const start = kf.timeMs
      const end = nextKf.timeMs > start ? nextKf.timeMs : duration + nextKf.timeMs
      const adjNow = currentTimeMs >= start ? currentTimeMs : currentTimeMs + duration
      if (end > start && adjNow >= start && adjNow <= end) {
        segProgress = (adjNow - start) / (end - start)
      }
    }
    return { boneId, kf, nextKf, segProgress }
  }, [selectedBoneId, selectedKeyframe, clip.tracks.bones, clip.loop, currentTimeMs, duration])

  const activeCurve: BezierCurve = graphContext.kf?.curve ?? CURVE_PRESETS[1].curve
  const activeTuple: [number, number, number, number] =
    activeCurve === 'step' ? [0.33, 0.33, 0.67, 0.67] : activeCurve

  const curvePathD = useMemo(() => {
    if (activeCurve === 'step') {
      const x0 = curveXToSvg(0)
      const y0 = curveYToSvg(0)
      const x1 = curveXToSvg(1)
      const y1 = curveYToSvg(1)
      return `M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1}`
    }
    const samples = 48
    const pts: string[] = []
    for (let i = 0; i <= samples; i++) {
      const t = i / samples
      const y = evaluateBezierCurve(activeCurve, t)
      pts.push(`${i === 0 ? 'M' : 'L'} ${curveXToSvg(t).toFixed(2)} ${curveYToSvg(y).toFixed(2)}`)
    }
    return pts.join(' ')
  }, [activeCurve])

  const startBezierHandleDrag = (
    handle: 1 | 2,
    e: React.PointerEvent<SVGCircleElement>,
  ) => {
    if (!graphContext.kf) return
    e.stopPropagation()
    graphSvgRef.current?.setPointerCapture(e.pointerId)
    dragStateRef.current = {
      kind: 'handle',
      pointerId: e.pointerId,
      handle,
      boneId: graphContext.boneId,
      keyframeId: graphContext.kf.id,
      baseCurve: activeTuple,
    }
  }

  const handleGraphPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const st = dragStateRef.current
    if (!st || st.kind !== 'handle' || st.pointerId !== e.pointerId || !graphSvgRef.current) return
    const rect = graphSvgRef.current.getBoundingClientRect()
    const svgX = ((e.clientX - rect.left) / rect.width) * GRAPH_W
    const svgY = ((e.clientY - rect.top) / rect.height) * GRAPH_H
    const [cx, cy] = svgToCurveXY(svgX, svgY)
    const nextCurve: [number, number, number, number] =
      st.handle === 1
        ? [cx, cy, st.baseCurve[2], st.baseCurve[3]]
        : [st.baseCurve[0], st.baseCurve[1], cx, cy]
    st.baseCurve = nextCurve
    onChangeKeyframeCurve(st.boneId, st.keyframeId, nextCurve)
  }

  const handleGraphPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const st = dragStateRef.current
    if (!st || st.kind !== 'handle' || st.pointerId !== e.pointerId) return
    dragStateRef.current = null
    if (graphSvgRef.current?.hasPointerCapture(e.pointerId)) {
      graphSvgRef.current.releasePointerCapture(e.pointerId)
    }
  }

  const playheadPct = Math.max(0, Math.min(100, (currentTimeMs / duration) * 100))

  return (
    <section
      id="animator-timeline-panel"
      aria-label="Dopesheet Timeline and Bezier Graph Editor"
      className="border border-[#38382C] bg-[#0F0F0C]"
    >
      {/* Top Timeline Mode & Keyframe Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#323226] bg-[#141410] px-3 py-2 font-mono text-[10px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="animator-mode-dopesheet"
            type="button"
            onClick={() => setMode('dopesheet')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-bold uppercase transition-colors ${
              mode === 'dopesheet'
                ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                : 'border-[#333328] bg-[#0B0B09] text-[#C8C794] hover:border-[#F4F39E]/60'
            }`}
          >
            <ListTree className="h-3.5 w-3.5" />
            Dopesheet
          </button>

          <button
            id="animator-mode-graph"
            type="button"
            onClick={() => setMode('graph')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-bold uppercase transition-colors ${
              mode === 'graph'
                ? 'border-[#1EF232] bg-[#1EF232] text-[#0A0A0A]'
                : 'border-[#333328] bg-[#0B0B09] text-[#C8C794] hover:border-[#1EF232]/60'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Graph Editor (Bezier)
          </button>

          {mode === 'dopesheet' && (
            <button
              type="button"
              onClick={() => setShowKeyedOnly((v) => !v)}
              className={`ml-1 cursor-pointer border px-2 py-1 text-[9px] font-bold uppercase ${
                showKeyedOnly
                  ? 'border-[#F4A236] bg-[#F4A236]/20 text-[#F4A236]'
                  : 'border-[#333328] bg-[#0B0B09] text-[#8E8D63] hover:text-[#F4F39E]'
              }`}
            >
              {showKeyedOnly ? 'Keyed Only' : 'All 20 Bones'}
            </button>
          )}
        </div>

        {/* Keyframe Editing Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="border border-[#2D2D22] bg-[#0A0A08] px-2 py-1 font-bold text-[#F4F39E]">
            {Math.round(currentTimeMs)}ms / {duration}ms
          </span>

          <button
            type="button"
            onClick={() => onAddBoneKeyframe(selectedBoneId)}
            title="Insert keyframe on selected bone at playhead (K)"
            className="inline-flex cursor-pointer items-center gap-1 border border-[#F4F39E]/70 bg-[#1B1B14] px-2 py-1 font-bold text-[#F4F39E] uppercase hover:bg-[#F4F39E] hover:text-[#0A0A0A]"
          >
            <Plus className="h-3 w-3" />
            Key Bone
          </button>

          <button
            type="button"
            onClick={onKeyAllBones}
            title="Insert keyframes on all 20 bones at current playhead"
            className="inline-flex cursor-pointer items-center gap-1 border border-[#3B82F6]/60 bg-[#0F1B2B] px-2 py-1 font-bold text-[#93C5FD] uppercase hover:bg-[#3B82F6] hover:text-[#0A0A0A]"
          >
            <KeyRound className="h-3 w-3" />
            Key All
          </button>

          <button
            type="button"
            disabled={!selectedKeyframe}
            onClick={onCopyKeyframe}
            title="Copy selected keyframe (Ctrl+C)"
            className="inline-flex cursor-pointer items-center gap-1 border border-[#333328] bg-[#12120E] px-2 py-1 text-[#C8C794] uppercase hover:border-[#F4F39E] disabled:opacity-40"
          >
            <Copy className="h-3 w-3" />
            Copy
          </button>

          <button
            type="button"
            disabled={!hasClipboard}
            onClick={onPasteKeyframe}
            title="Paste copied keyframe at playhead (Ctrl+V)"
            className="inline-flex cursor-pointer items-center gap-1 border border-[#333328] bg-[#12120E] px-2 py-1 text-[#C8C794] uppercase hover:border-[#1EF232] disabled:opacity-40"
          >
            <ClipboardPaste className="h-3 w-3" />
            Paste
          </button>

          <button
            type="button"
            disabled={!selectedKeyframe}
            onClick={onDeleteSelectedKeyframe}
            title="Delete selected keyframe (Del)"
            className="inline-flex cursor-pointer items-center gap-1 border border-[#5B2328] bg-[#1D0D0F] px-2 py-1 text-[#FF8A93] uppercase hover:bg-[#E63946] hover:text-[#0A0A0A] disabled:opacity-40"
          >
            <Trash2 className="h-3 w-3" />
            Delete
          </button>
        </div>
      </div>

      {/* ================================================================
          MODE 1: DOPESHEET TIMELINE
         ================================================================ */}
      {mode === 'dopesheet' ? (
        <div className="select-none">
          {/* Scrubbable Ruler Row */}
          <div className="flex border-b border-[#323226] bg-[#12120E]">
            <div className="flex w-44 shrink-0 items-center justify-between border-r border-[#323226] px-3 py-1.5 font-mono text-[9px] font-bold tracking-[0.12em] text-[#8E8D63] uppercase sm:w-52">
              <span>TRACK / BONE</span>
              <span>KEYS</span>
            </div>
            <div
              ref={rulerRef}
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              onPointerCancel={handleRulerPointerUp}
              className="relative h-7 flex-1 cursor-ew-resize overflow-hidden touch-none"
            >
              {rulerTicks.map((tickMs) => {
                const pct = (tickMs / duration) * 100
                return (
                  <div
                    key={tickMs}
                    className="pointer-events-none absolute top-0 bottom-0 border-l border-[#333328]"
                    style={{ left: `${pct}%` }}
                  >
                    <span className="pl-1 font-mono text-[9px] text-[#8E8D63]">{tickMs}ms</span>
                  </div>
                )
              })}
              {/* Playhead Cap */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-[#E63946]"
                style={{ left: `${playheadPct}%` }}
              >
                <div className="absolute -top-0.5 -left-[5px] h-0 w-0 border-t-[7px] border-r-[5px] border-l-[5px] border-t-[#E63946] border-r-transparent border-l-transparent" />
              </div>
            </div>
          </div>

          {/* Scrollable Dopesheet Rows */}
          <div className="max-h-[245px] overflow-y-auto bg-[#0B0B09]">
            {/* Row 0: Sprite Swaps Track */}
            <div className="flex border-b border-[#24241C] bg-[#0E1610]">
              <div className="flex w-44 shrink-0 items-center justify-between border-r border-[#2B2B22] px-3 py-1.5 font-mono text-[10px] font-bold text-[#1EF232] sm:w-52">
                <span className="truncate">SPRITE SWAPS (EYE/MOUTH)</span>
                <span className="text-[9px] opacity-80">{clip.tracks.sprites.length}</span>
              </div>
              <div
                className="relative h-7 flex-1 touch-none"
                onClick={(e) => onSeekMs(clientXToTimeMs(e.clientX, e.currentTarget))}
              >
                <div
                  className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-[#E63946]/70"
                  style={{ left: `${playheadPct}%` }}
                />
                {clip.tracks.sprites.map((sk: SpriteKeyframe) => {
                  const pct = Math.max(0, Math.min(100, (sk.timeMs / duration) * 100))
                  const isSel =
                    selectedKeyframe?.kind === 'sprite' && selectedKeyframe.keyframeId === sk.id
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      title={`Sprite Swap @ ${sk.timeMs}ms (${sk.eye ?? '-'} / ${sk.mouth ?? '-'}) — drag to retime`}
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        const trackEl = e.currentTarget.parentElement as HTMLDivElement
                        e.currentTarget.setPointerCapture(e.pointerId)
                        dragStateRef.current = {
                          kind: 'sprite-kf',
                          pointerId: e.pointerId,
                          keyframeId: sk.id,
                          trackEl,
                        }
                        onSelectKeyframe({ kind: 'sprite', keyframeId: sk.id })
                        onSeekMs(sk.timeMs)
                      }}
                      onPointerMove={(e) => {
                        const st = dragStateRef.current
                        if (
                          !st ||
                          st.kind !== 'sprite-kf' ||
                          st.pointerId !== e.pointerId ||
                          st.keyframeId !== sk.id
                        ) {
                          return
                        }
                        const nextMs = clientXToTimeMs(e.clientX, st.trackEl)
                        onMoveSpriteKeyframe(sk.id, nextMs)
                        onSeekMs(nextMs)
                      }}
                      onPointerUp={(e) => {
                        if (dragStateRef.current?.pointerId === e.pointerId) {
                          dragStateRef.current = null
                        }
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId)
                        }
                      }}
                      style={{ left: `${pct}%` }}
                      className={`absolute top-1/2 z-20 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-grab border transition-transform active:cursor-grabbing ${
                        isSel
                          ? 'scale-125 border-white bg-[#1EF232] shadow-[0_0_10px_#1EF232]'
                          : 'border-[#0A0A0A] bg-[#1EF232]/85 hover:scale-115'
                      }`}
                    />
                  )
                })}
              </div>
            </div>

            {/* Bone Keyframe Rows */}
            {visibleBones.map((part) => {
              const keys = clip.tracks.bones[part.id] ?? []
              const isSelectedRow = part.id === selectedBoneId
              return (
                <div
                  key={part.id}
                  className={`flex border-b border-[#1E1E17] ${
                    isSelectedRow ? 'bg-[#191912]' : 'hover:bg-[#13130E]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectBone(part.id)}
                    className={`flex w-44 shrink-0 cursor-pointer items-center justify-between border-r border-[#2B2B22] px-3 py-1 text-left font-mono text-[10px] sm:w-52 ${
                      isSelectedRow ? 'font-bold text-[#F4F39E]' : 'text-[#C8C794]'
                    }`}
                  >
                    <span className="truncate">{part.label}</span>
                    <span className="text-[9px] text-[#8E8D63]">{keys.length || ''}</span>
                  </button>

                  <div
                    className="relative h-6 flex-1 touch-none"
                    onClick={(e) => {
                      onSelectBone(part.id)
                      onSeekMs(clientXToTimeMs(e.clientX, e.currentTarget))
                    }}
                  >
                    {/* Playhead vertical guide */}
                    <div
                      className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-[#E63946]/70"
                      style={{ left: `${playheadPct}%` }}
                    />

                    {/* Keyframe diamonds */}
                    {keys.map((kf) => {
                      const pct = Math.max(0, Math.min(100, (kf.timeMs / duration) * 100))
                      const isSel =
                        selectedKeyframe?.kind === 'bone' &&
                        selectedKeyframe.boneId === part.id &&
                        selectedKeyframe.keyframeId === kf.id
                      const hasZ = typeof kf.zIndex === 'number'
                      return (
                        <button
                          key={kf.id}
                          type="button"
                          data-dopesheet-kf={`${part.id}:${kf.timeMs}`}
                          title={`${part.label} @ ${kf.timeMs}ms | rot:${kf.rot}° tx:${kf.tx} ty:${kf.ty}${hasZ ? ` z:${kf.zIndex}` : ''} — drag to move`}
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            const trackEl = e.currentTarget.parentElement as HTMLDivElement
                            e.currentTarget.setPointerCapture(e.pointerId)
                            dragStateRef.current = {
                              kind: 'bone-kf',
                              pointerId: e.pointerId,
                              boneId: part.id,
                              keyframeId: kf.id,
                              trackEl,
                            }
                            onSelectBone(part.id)
                            onSelectKeyframe({ kind: 'bone', boneId: part.id, keyframeId: kf.id })
                            onSeekMs(kf.timeMs)
                          }}
                          onPointerMove={(e) => {
                            const st = dragStateRef.current
                            if (
                              !st ||
                              st.kind !== 'bone-kf' ||
                              st.pointerId !== e.pointerId ||
                              st.keyframeId !== kf.id
                            ) {
                              return
                            }
                            const nextMs = clientXToTimeMs(e.clientX, st.trackEl)
                            onMoveBoneKeyframe(part.id, kf.id, nextMs)
                            onSeekMs(nextMs)
                          }}
                          onPointerUp={(e) => {
                            if (dragStateRef.current?.pointerId === e.pointerId) {
                              dragStateRef.current = null
                            }
                            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                              e.currentTarget.releasePointerCapture(e.pointerId)
                            }
                          }}
                          style={{ left: `${pct}%` }}
                          className={`absolute top-1/2 z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-grab border transition-transform active:cursor-grabbing ${
                            isSel
                              ? 'scale-125 border-white bg-[#F4F39E] shadow-[0_0_10px_#F4F39E]'
                              : hasZ
                                ? 'border-[#0A0A0A] bg-[#3B82F6] hover:scale-115'
                                : 'border-[#0A0A0A] bg-[#F4A236] hover:scale-115'
                          }`}
                        />
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#26261D] bg-[#12120E] px-3 py-1 font-mono text-[9px] text-[#8E8D63]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rotate-45 bg-[#F4A236]" /> Transform Key
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rotate-45 bg-[#3B82F6]" />
                <Layers className="h-2.5 w-2.5 text-[#7BC4FA]" /> Key with Z-Index Swap
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rotate-45 bg-[#1EF232]" /> Sprite Swap Key
              </span>
            </div>
            <span>DRAG DIAMONDS TO RETIME · SWITCH TO GRAPH EDITOR FOR CUBIC BEZIER EASING</span>
          </div>
        </div>
      ) : (
        /* ================================================================
           MODE 2: SPINE 2D-STYLE CUBIC BEZIER GRAPH EDITOR
           ================================================================ */
        <div
          id="animator-bezier-graph-editor"
          className="grid grid-cols-1 gap-4 p-4 md:grid-cols-[minmax(0,1fr)_280px]"
        >
          {/* Interactive Cubic Bezier SVG Canvas */}
          <div className="flex flex-col items-center justify-center border border-[#2D2D22] bg-[#090907] p-3">
            {!graphContext.kf ? (
              <div className="py-12 text-center font-mono text-xs text-[#8E8D63]">
                <p>No keyframes on selected bone yet.</p>
                <button
                  type="button"
                  onClick={() => onAddBoneKeyframe(selectedBoneId)}
                  className="mt-3 cursor-pointer border border-[#F4F39E] bg-[#F4F39E] px-3 py-1 text-[10px] font-bold text-[#0A0A0A] uppercase"
                >
                  + Insert Keyframe on Selected Bone
                </button>
              </div>
            ) : (
              <svg
                ref={graphSvgRef}
                viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
                onPointerMove={handleGraphPointerMove}
                onPointerUp={handleGraphPointerUp}
                onPointerCancel={handleGraphPointerUp}
                className="h-[220px] w-full max-w-[540px] select-none touch-none"
              >
                {/* Plot Frame & Grid */}
                <rect
                  x={curveXToSvg(0)}
                  y={curveYToSvg(1)}
                  width={curveXToSvg(1) - curveXToSvg(0)}
                  height={curveYToSvg(0) - curveYToSvg(1)}
                  fill="rgba(244,243,158,0.03)"
                  stroke="#36362A"
                  strokeWidth={1}
                />

                {/* Grid Lines (0.25, 0.5, 0.75) */}
                {[0.25, 0.5, 0.75].map((g) => (
                  <g key={g}>
                    <line
                      x1={curveXToSvg(g)}
                      y1={curveYToSvg(GRAPH_MAX_Y)}
                      x2={curveXToSvg(g)}
                      y2={curveYToSvg(GRAPH_MIN_Y)}
                      stroke="rgba(244,243,158,0.07)"
                    />
                    <line
                      x1={curveXToSvg(0)}
                      y1={curveYToSvg(g)}
                      x2={curveXToSvg(1)}
                      y2={curveYToSvg(g)}
                      stroke="rgba(244,243,158,0.07)"
                    />
                  </g>
                ))}

                {/* Overshoot reference lines (0 and 1) */}
                <line
                  x1={curveXToSvg(0)}
                  y1={curveYToSvg(0)}
                  x2={curveXToSvg(1)}
                  y2={curveYToSvg(0)}
                  stroke="#4C4C3B"
                  strokeDasharray="3 3"
                />
                <line
                  x1={curveXToSvg(0)}
                  y1={curveYToSvg(1)}
                  x2={curveXToSvg(1)}
                  y2={curveYToSvg(1)}
                  stroke="#4C4C3B"
                  strokeDasharray="3 3"
                />
                {/* Linear diagonal reference */}
                <line
                  x1={curveXToSvg(0)}
                  y1={curveYToSvg(0)}
                  x2={curveXToSvg(1)}
                  y2={curveYToSvg(1)}
                  stroke="rgba(244,243,158,0.14)"
                  strokeDasharray="4 4"
                />

                {/* Axis labels */}
                <text x={curveXToSvg(0) - 24} y={curveYToSvg(1) + 4} fill="#8E8D63" fontSize="9" fontFamily="monospace">
                  100%
                </text>
                <text x={curveXToSvg(0) - 18} y={curveYToSvg(0) + 4} fill="#8E8D63" fontSize="9" fontFamily="monospace">
                  0%
                </text>
                <text x={curveXToSvg(0)} y={GRAPH_H - 6} fill="#8E8D63" fontSize="9" fontFamily="monospace">
                  {graphContext.kf.timeMs}ms
                </text>
                <text
                  x={curveXToSvg(1) - 34}
                  y={GRAPH_H - 6}
                  fill="#8E8D63"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {graphContext.nextKf ? `${graphContext.nextKf.timeMs}ms` : 'END'}
                </text>

                {/* Evaluated Bezier Curve */}
                <path d={curvePathD} fill="none" stroke="#F4F39E" strokeWidth={2.5} />

                {/* Live Playhead Sample Dot along Curve */}
                {graphContext.nextKf && (
                  <circle
                    cx={curveXToSvg(graphContext.segProgress)}
                    cy={curveYToSvg(evaluateBezierCurve(activeCurve, graphContext.segProgress))}
                    r={4.5}
                    fill="#E63946"
                    stroke="#FFFFFF"
                    strokeWidth={1.2}
                  />
                )}

                {/* Endpoints P0 & P3 */}
                <circle cx={curveXToSvg(0)} cy={curveYToSvg(0)} r={4} fill="#F4F39E" />
                <circle cx={curveXToSvg(1)} cy={curveYToSvg(1)} r={4} fill="#F4F39E" />

                {/* Draggable Handles P1 & P2 (hidden only in 'step' mode) */}
                {activeCurve !== 'step' && (
                  <>
                    <line
                      x1={curveXToSvg(0)}
                      y1={curveYToSvg(0)}
                      x2={curveXToSvg(activeTuple[0])}
                      y2={curveYToSvg(activeTuple[1])}
                      stroke="#1EF232"
                      strokeWidth={1.4}
                    />
                    <line
                      x1={curveXToSvg(1)}
                      y1={curveYToSvg(1)}
                      x2={curveXToSvg(activeTuple[2])}
                      y2={curveYToSvg(activeTuple[3])}
                      stroke="#3B82F6"
                      strokeWidth={1.4}
                    />

                    {/* Handle P1 */}
                    <circle
                      data-bezier-handle="p1"
                      cx={curveXToSvg(activeTuple[0])}
                      cy={curveYToSvg(activeTuple[1])}
                      r={7}
                      fill="#1EF232"
                      stroke="#0A0A0A"
                      strokeWidth={2}
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) => startBezierHandleDrag(1, e)}
                    />

                    {/* Handle P2 */}
                    <circle
                      data-bezier-handle="p2"
                      cx={curveXToSvg(activeTuple[2])}
                      cy={curveYToSvg(activeTuple[3])}
                      r={7}
                      fill="#3B82F6"
                      stroke="#0A0A0A"
                      strokeWidth={2}
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) => startBezierHandleDrag(2, e)}
                    />
                  </>
                )}
              </svg>
            )}
          </div>

          {/* Curve Presets & Readout Sidebar */}
          <div className="space-y-3 border border-[#2D2D22] bg-[#12120E] p-3 font-mono text-[11px]">
            <div>
              <div className="text-[9px] tracking-[0.14em] text-[#8E8D63] uppercase">
                ACTIVE SEGMENT
              </div>
              <div className="mt-0.5 font-bold text-[#F4F39E]">
                {DEFAULT_LAVERNE_RIG.find((p) => p.id === graphContext.boneId)?.label}
              </div>
              <div className="text-[10px] text-[#A9A86D]">
                {graphContext.kf
                  ? `${graphContext.kf.timeMs}ms → ${graphContext.nextKf ? `${graphContext.nextKf.timeMs}ms` : 'Hold'}`
                  : 'Select or add a keyframe'}
              </div>
            </div>

            <div className="border border-[#26261D] bg-[#0B0B09] px-2.5 py-2 text-[10px] text-[#1EF232]">
              {activeCurve === 'step'
                ? 'curve: step (instant snap)'
                : `cubic-bezier(${activeTuple.map((v) => v.toFixed(2)).join(', ')})`}
            </div>

            <div>
              <div className="mb-1.5 text-[9px] font-bold tracking-[0.14em] text-[#A9A86D] uppercase">
                QUICK CURVE PRESETS
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CURVE_PRESETS.map((preset) => {
                  const isActive =
                    preset.curve === 'step'
                      ? activeCurve === 'step'
                      : activeCurve !== 'step' &&
                        preset.curve.every((val, idx) => Math.abs(val - activeCurve[idx]) < 0.02)
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!graphContext.kf}
                      onClick={() => {
                        if (!graphContext.kf) return
                        onChangeKeyframeCurve(graphContext.boneId, graphContext.kf.id, preset.curve)
                      }}
                      className={`cursor-pointer border px-2 py-1.5 text-[10px] font-bold uppercase transition-colors disabled:opacity-40 ${
                        isActive
                          ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                          : 'border-[#333328] bg-[#0E0E0A] text-[#C8C794] hover:border-[#F4F39E]/70'
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <p className="text-[9px] leading-relaxed text-[#8E8D63]">
              Drag the <span className="text-[#1EF232]">green P1</span> and{' '}
              <span className="text-[#7BC4FA]">blue P2</span> handles above/below the box for
              snappy bounce &amp; overshoot arcs.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
