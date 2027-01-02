import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CloudUpload,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  DEFAULT_LAVERNE_RIG,
  SOFT_MESH_SPECS,
  type LaverneBrowVariant,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type RigPoseMap,
  type SoftMeshSpec,
} from '../../../data/laverneRig'
import {
  LAVERNE_CLIP_META,
  applyRigOverrides,
  createBaseAnimationClip,
  createBlankClip,
  deleteLaverneAnimation,
  evaluateAnimationClip,
  makeKeyframeId,
  normalizeAnimationRow,
  saveLaverneAnimation,
  type BezierCurve,
  type BoneKeyframe,
  type BoneRigOverride,
  type LaverneAnimationClip,
  type LaverneAnimationMap,
  type LaverneClipName,
  type SpriteKeyframe,
} from '../../../lib/laverneAnimator'
import { AnimatorHierarchyPanel, type ActiveBoneValues } from './AnimatorHierarchyPanel'
import { AnimatorRigSetupPanel } from './AnimatorRigSetupPanel'
import { AnimatorStageViewport, type AnimatorTool } from './AnimatorStageViewport'
import { AnimatorTimelinePanel, type SelectedKeyframeRef } from './AnimatorTimelinePanel'

type StudioMode = 'animate' | 'rig'

function cloneDefaultMeshSpecs(): Record<SoftMeshSpec['id'], SoftMeshSpec> {
  return {
    back_hair: { ...SOFT_MESH_SPECS.back_hair, bbox: { ...SOFT_MESH_SPECS.back_hair.bbox } },
    front_hair: { ...SOFT_MESH_SPECS.front_hair, bbox: { ...SOFT_MESH_SPECS.front_hair.bbox } },
    cloak_l: { ...SOFT_MESH_SPECS.cloak_l, bbox: { ...SOFT_MESH_SPECS.cloak_l.bbox } },
    cloak_r: { ...SOFT_MESH_SPECS.cloak_r, bbox: { ...SOFT_MESH_SPECS.cloak_r.bbox } },
  }
}

interface AdminAnimatorTabProps {
  savedClips: LaverneAnimationMap
  onClipSaved: (clip: LaverneAnimationClip) => void
  onClipDeleted: (clipName: LaverneClipName) => void
  onToast: (kind: 'success' | 'error', message: string) => void
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5] as const

export function AdminAnimatorTab({
  savedClips,
  onClipSaved,
  onClipDeleted,
  onToast,
}: AdminAnimatorTabProps) {
  const [studioMode, setStudioMode] = useState<StudioMode>('animate')
  const [selectedClipName, setSelectedClipName] = useState<LaverneClipName>('dance')
  const [drafts, setDrafts] = useState<LaverneAnimationMap>(() => ({ ...savedClips }))
  const [dirtyMap, setDirtyMap] = useState<Partial<Record<LaverneClipName, boolean>>>({})

  const [selectedBoneId, setSelectedBoneId] = useState<LavernePartId>('upper_arm_r')
  const [selectedKeyframe, setSelectedKeyframe] = useState<SelectedKeyframeRef>(null)
  const [clipboard, setClipboard] = useState<
    | { kind: 'bone'; data: Omit<BoneKeyframe, 'id' | 'timeMs'> }
    | { kind: 'sprite'; data: Omit<SpriteKeyframe, 'id' | 'timeMs'> }
    | null
  >(null)

  const [softMeshSpecs, setSoftMeshSpecs] = useState<Record<SoftMeshSpec['id'], SoftMeshSpec>>(() =>
    cloneDefaultMeshSpecs(),
  )
  const [selectedMeshId, setSelectedMeshId] = useState<SoftMeshSpec['id']>('back_hair')
  const [showMeshOverlay, setShowMeshOverlay] = useState<boolean>(false)

  const [currentTimeMs, setCurrentTimeMs] = useState<number>(0)
  const [playing, setPlaying] = useState<boolean>(false)
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1)
  const [bpmHelper, setBpmHelper] = useState<number>(154)
  const [tool, setTool] = useState<AnimatorTool>('rotate')
  const [autoKey, setAutoKey] = useState<boolean>(true)
  const [mirrored, setMirrored] = useState<boolean>(true)
  const [onionSkin, setOnionSkin] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)
  const [reverting, setReverting] = useState<boolean>(false)

  const importInputRef = useRef<HTMLInputElement | null>(null)

  // Cache sampled base animations per clip so switching unsaved tabs always pre-loads real built-in keyframes!
  const baseClipCache = useMemo<Record<LaverneClipName, LaverneAnimationClip>>(
    () => ({
      idle: createBaseAnimationClip('idle'),
      walk: createBaseAnimationClip('walk'),
      dance: createBaseAnimationClip('dance'),
      talk1: createBaseAnimationClip('talk1'),
      talk2: createBaseAnimationClip('talk2'),
      work: createBaseAnimationClip('work'),
      suppress: createBaseAnimationClip('suppress'),
      panic_idle: createBaseAnimationClip('panic_idle'),
      panic_walk: createBaseAnimationClip('panic_walk'),
      panic_run: createBaseAnimationClip('panic_run'),
      death: createBaseAnimationClip('death'),
    }),
    [],
  )

  const clip: LaverneAnimationClip = useMemo(() => {
    if (dirtyMap[selectedClipName] && drafts[selectedClipName]) {
      return drafts[selectedClipName]!
    }
    return savedClips[selectedClipName] ?? drafts[selectedClipName] ?? baseClipCache[selectedClipName]
  }, [dirtyMap, drafts, savedClips, selectedClipName, baseClipCache])

  const isSavedInDb = Boolean(savedClips[selectedClipName])
  const isDirty = Boolean(dirtyMap[selectedClipName])

  const updateCurrentClip = useCallback(
    (updater: (prev: LaverneAnimationClip) => LaverneAnimationClip) => {
      setDrafts((prev) => {
        const current =
          prev[selectedClipName] ??
          savedClips[selectedClipName] ??
          baseClipCache[selectedClipName]
        return {
          ...prev,
          [selectedClipName]: updater(current),
        }
      })
      setDirtyMap((prev) => ({ ...prev, [selectedClipName]: true }))
    },
    [selectedClipName, savedClips, baseClipCache],
  )

  // Playback loop via requestAnimationFrame
  useEffect(() => {
    if (!playing) return
    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dtMs = Math.min(80, now - lastTs) * playbackSpeed
      lastTs = now
      setCurrentTimeMs((prev) => {
        const dur = Math.max(100, clip.duration_ms || 1000)
        const next = prev + dtMs
        if (next >= dur) {
          if (clip.loop) return next % dur
          setPlaying(false)
          return dur
        }
        return next
      })
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [playing, playbackSpeed, clip.duration_ms, clip.loop])

  const evaluated = useMemo(
    () => evaluateAnimationClip(clip, currentTimeMs, DEFAULT_LAVERNE_RIG),
    [clip, currentTimeMs],
  )

  const resolvedParts = useMemo(
    () => applyRigOverrides(DEFAULT_LAVERNE_RIG, clip.rig_overrides),
    [clip.rig_overrides],
  )

  // Onion-skin previous & next keyframe poses for visual reference
  const { onionPosePrev, onionPoseNext } = useMemo(() => {
    if (!onionSkin) return { onionPosePrev: null, onionPoseNext: null }
    const times = new Set<number>()
    for (const arr of Object.values(clip.tracks.bones)) {
      if (!arr) continue
      for (const k of arr) times.add(k.timeMs)
    }
    const sorted = [...times].sort((a, b) => a - b)
    if (sorted.length < 2) return { onionPosePrev: null, onionPoseNext: null }
    let prevT = sorted[sorted.length - 1]
    let nextT = sorted[0]
    for (const t of sorted) {
      if (t < currentTimeMs - 2) prevT = t
    }
    for (const t of sorted) {
      if (t > currentTimeMs + 2) {
        nextT = t
        break
      }
    }
    return {
      onionPosePrev: evaluateAnimationClip(clip, prevT, DEFAULT_LAVERNE_RIG).pose,
      onionPoseNext: evaluateAnimationClip(clip, nextT, DEFAULT_LAVERNE_RIG).pose,
    }
  }, [onionSkin, clip, currentTimeMs])

  const isPanicClip =
    selectedClipName === 'panic_idle' ||
    selectedClipName === 'panic_walk' ||
    selectedClipName === 'panic_run'

  const activeBrows: LaverneBrowVariant =
    evaluated.brows ?? (isPanicClip || selectedClipName === 'death' ? 'panic' : 'normal')

  const activeEye: LaverneEyeVariant =
    evaluated.eye ??
    (selectedClipName === 'death'
      ? 'dead'
      : isPanicClip
        ? 'panic'
        : selectedClipName === 'dance'
          ? 'closed'
          : selectedClipName === 'talk1' || selectedClipName === 'suppress'
            ? 'battle'
            : 'open')

  const activeMouth: LaverneMouthVariant =
    evaluated.mouth ??
    (selectedClipName === 'death'
      ? 'dead'
      : isPanicClip
        ? 'panic'
        : selectedClipName === 'suppress'
          ? 'battle'
          : 'closed')

  const activeBoneValues: ActiveBoneValues = useMemo(() => {
    const part = resolvedParts.find((p) => p.id === selectedBoneId) ?? resolvedParts[0]
    const off = evaluated.pose[selectedBoneId]
    const keys = clip.tracks.bones[selectedBoneId] ?? []
    const exactKey = keys.find((k) => Math.abs(k.timeMs - currentTimeMs) <= 8)
    return {
      tx: off?.tx ?? 0,
      ty: off?.ty ?? 0,
      rot: off?.rot ?? 0,
      scaleX: off?.scaleX ?? 1,
      scaleY: off?.scaleY ?? 1,
      zIndex: evaluated.zOverrides[selectedBoneId] ?? part.zIndex,
      hasExplicitZKey: typeof exactKey?.zIndex === 'number',
    }
  }, [resolvedParts, evaluated, selectedBoneId, clip.tracks.bones, currentTimeMs])

  /** Upsert a bone keyframe near currentTimeMs (within 8ms snaps onto existing keyframe) */
  const upsertBoneKeyframe = useCallback(
    (
      boneId: LavernePartId,
      patch: Partial<Omit<BoneKeyframe, 'id' | 'timeMs'>>,
      explicitZKey?: { set: boolean; value: number | undefined },
    ) => {
      const snappedTime = Math.max(0, Math.min(clip.duration_ms, Math.round(currentTimeMs / 5) * 5))
      updateCurrentClip((prev) => {
        const evalNow = evaluateAnimationClip(prev, snappedTime, DEFAULT_LAVERNE_RIG)
        const curOff = evalNow.pose[boneId]
        const existingList = [...(prev.tracks.bones[boneId] ?? [])].sort((a, b) => a.timeMs - b.timeMs)
        const idx = existingList.findIndex((k) => Math.abs(k.timeMs - snappedTime) <= 8)

        let savedId: string
        if (idx >= 0) {
          const old = existingList[idx]
          savedId = old.id
          existingList[idx] = {
            ...old,
            tx: patch.tx ?? old.tx,
            ty: patch.ty ?? old.ty,
            rot: patch.rot ?? old.rot,
            scaleX: patch.scaleX ?? old.scaleX,
            scaleY: patch.scaleY ?? old.scaleY,
            zIndex: explicitZKey ? explicitZKey.value : patch.zIndex !== undefined ? patch.zIndex : old.zIndex,
            curve: patch.curve ?? old.curve,
          }
        } else {
          savedId = makeKeyframeId()
          existingList.push({
            id: savedId,
            timeMs: snappedTime,
            tx: patch.tx ?? curOff?.tx ?? 0,
            ty: patch.ty ?? curOff?.ty ?? 0,
            rot: patch.rot ?? curOff?.rot ?? 0,
            scaleX: patch.scaleX ?? curOff?.scaleX ?? 1,
            scaleY: patch.scaleY ?? curOff?.scaleY ?? 1,
            zIndex: explicitZKey ? explicitZKey.value : patch.zIndex,
            curve: patch.curve ?? [0.42, 0, 0.58, 1],
          })
          existingList.sort((a, b) => a.timeMs - b.timeMs)
        }

        setSelectedKeyframe({ kind: 'bone', boneId, keyframeId: savedId })
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            bones: {
              ...prev.tracks.bones,
              [boneId]: existingList,
            },
          },
        }
      })
    },
    [clip.duration_ms, currentTimeMs, updateCurrentClip],
  )

  const handleChangeTransformField = useCallback(
    (
      boneId: LavernePartId,
      field: keyof Pick<BoneKeyframe, 'tx' | 'ty' | 'rot' | 'scaleX' | 'scaleY' | 'zIndex'>,
      value: number | undefined,
    ) => {
      if (!autoKey) {
        // Even with Auto-Key off, if an exact keyframe exists at playhead update it; otherwise insert to keep UI responsive
        upsertBoneKeyframe(
          boneId,
          field === 'zIndex' ? {} : { [field]: value ?? 0 },
          field === 'zIndex' ? { set: true, value } : undefined,
        )
        return
      }
      upsertBoneKeyframe(
        boneId,
        field === 'zIndex' ? {} : { [field]: value ?? 0 },
        field === 'zIndex' ? { set: true, value } : undefined,
      )
    },
    [autoKey, upsertBoneKeyframe],
  )

  const handleChangeRigOverride = useCallback(
    (boneId: LavernePartId, patch: Partial<BoneRigOverride>) => {
      updateCurrentClip((prev) => ({
        ...prev,
        rig_overrides: {
          ...prev.rig_overrides,
          [boneId]: {
            ...prev.rig_overrides[boneId],
            ...patch,
          },
        },
      }))
    },
    [updateCurrentClip],
  )

  const handleResetBoneRigOverride = useCallback(
    (boneId: LavernePartId) => {
      updateCurrentClip((prev) => {
        const nextOv = { ...prev.rig_overrides }
        delete nextOv[boneId]
        return { ...prev, rig_overrides: nextOv }
      })
    },
    [updateCurrentClip],
  )

  const handleKeyAllBones = useCallback(() => {
    const snappedTime = Math.max(0, Math.min(clip.duration_ms, Math.round(currentTimeMs / 5) * 5))
    updateCurrentClip((prev) => {
      const evalNow = evaluateAnimationClip(prev, snappedTime, DEFAULT_LAVERNE_RIG)
      const nextBones = { ...prev.tracks.bones }
      for (const part of DEFAULT_LAVERNE_RIG) {
        const list = [...(nextBones[part.id] ?? [])].sort((a, b) => a.timeMs - b.timeMs)
        const off = evalNow.pose[part.id]
        const idx = list.findIndex((k) => Math.abs(k.timeMs - snappedTime) <= 8)
        if (idx < 0) {
          list.push({
            id: makeKeyframeId(),
            timeMs: snappedTime,
            tx: off?.tx ?? 0,
            ty: off?.ty ?? 0,
            rot: off?.rot ?? 0,
            scaleX: off?.scaleX ?? 1,
            scaleY: off?.scaleY ?? 1,
            curve: [0.42, 0, 0.58, 1],
          })
          list.sort((a, b) => a.timeMs - b.timeMs)
          nextBones[part.id] = list
        }
      }
      return { ...prev, tracks: { ...prev.tracks, bones: nextBones } }
    })
    onToast('success', `Keyframed all 20 bones at ${Math.round(currentTimeMs)}ms.`)
  }, [clip.duration_ms, currentTimeMs, updateCurrentClip, onToast])

  const handleChangeSpriteSwap = useCallback(
    (eye: LaverneEyeVariant, mouth: LaverneMouthVariant, brows: LaverneBrowVariant) => {
      const snappedTime = Math.max(0, Math.min(clip.duration_ms, Math.round(currentTimeMs / 5) * 5))
      updateCurrentClip((prev) => {
        const list = [...prev.tracks.sprites].sort((a, b) => a.timeMs - b.timeMs)
        const idx = list.findIndex((k) => Math.abs(k.timeMs - snappedTime) <= 8)
        let savedId: string
        if (idx >= 0) {
          savedId = list[idx].id
          list[idx] = { ...list[idx], brows, eye, mouth }
        } else {
          savedId = makeKeyframeId()
          list.push({ id: savedId, timeMs: snappedTime, brows, eye, mouth })
          list.sort((a, b) => a.timeMs - b.timeMs)
        }
        setSelectedKeyframe({ kind: 'sprite', keyframeId: savedId })
        return { ...prev, tracks: { ...prev.tracks, sprites: list } }
      })
    },
    [clip.duration_ms, currentTimeMs, updateCurrentClip],
  )

  const handleMoveBoneKeyframe = useCallback(
    (boneId: LavernePartId, keyframeId: string, nextTimeMs: number) => {
      updateCurrentClip((prev) => {
        const list = [...(prev.tracks.bones[boneId] ?? [])]
        const idx = list.findIndex((k) => k.id === keyframeId)
        if (idx < 0) return prev
        list[idx] = {
          ...list[idx],
          timeMs: Math.max(0, Math.min(prev.duration_ms, Math.round(nextTimeMs))),
        }
        list.sort((a, b) => a.timeMs - b.timeMs)
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            bones: { ...prev.tracks.bones, [boneId]: list },
          },
        }
      })
    },
    [updateCurrentClip],
  )

  const handleMoveSpriteKeyframe = useCallback(
    (keyframeId: string, nextTimeMs: number) => {
      updateCurrentClip((prev) => {
        const list = [...prev.tracks.sprites]
        const idx = list.findIndex((k) => k.id === keyframeId)
        if (idx < 0) return prev
        list[idx] = {
          ...list[idx],
          timeMs: Math.max(0, Math.min(prev.duration_ms, Math.round(nextTimeMs))),
        }
        list.sort((a, b) => a.timeMs - b.timeMs)
        return { ...prev, tracks: { ...prev.tracks, sprites: list } }
      })
    },
    [updateCurrentClip],
  )

  const handleCopyKeyframe = useCallback(() => {
    if (!selectedKeyframe) return
    if (selectedKeyframe.kind === 'bone') {
      const kf = clip.tracks.bones[selectedKeyframe.boneId]?.find(
        (k) => k.id === selectedKeyframe.keyframeId,
      )
      if (!kf) return
      setClipboard({
        kind: 'bone',
        data: {
          tx: kf.tx,
          ty: kf.ty,
          rot: kf.rot,
          scaleX: kf.scaleX,
          scaleY: kf.scaleY,
          zIndex: kf.zIndex,
          curve: kf.curve,
        },
      })
      onToast('success', 'Copied bone keyframe to clipboard.')
    } else {
      const sk = clip.tracks.sprites.find((k) => k.id === selectedKeyframe.keyframeId)
      if (!sk) return
      setClipboard({ kind: 'sprite', data: { brows: sk.brows, eye: sk.eye, mouth: sk.mouth } })
      onToast('success', 'Copied sprite keyframe to clipboard.')
    }
  }, [selectedKeyframe, clip, onToast])

  const handlePasteKeyframe = useCallback(() => {
    if (!clipboard) return
    if (clipboard.kind === 'bone') {
      upsertBoneKeyframe(selectedBoneId, clipboard.data, {
        set: true,
        value: clipboard.data.zIndex,
      })
      onToast('success', `Pasted keyframe onto ${selectedBoneId} @ ${Math.round(currentTimeMs)}ms.`)
    } else if (clipboard.data.brows || clipboard.data.eye || clipboard.data.mouth) {
      handleChangeSpriteSwap(
        clipboard.data.eye ?? activeEye,
        clipboard.data.mouth ?? activeMouth,
        clipboard.data.brows ?? activeBrows,
      )
      onToast('success', `Pasted sprite swap @ ${Math.round(currentTimeMs)}ms.`)
    }
  }, [
    clipboard,
    upsertBoneKeyframe,
    selectedBoneId,
    currentTimeMs,
    onToast,
    handleChangeSpriteSwap,
    activeBrows,
    activeEye,
    activeMouth,
  ])

  const handleDeleteSelectedKeyframe = useCallback(() => {
    if (!selectedKeyframe) return
    if (selectedKeyframe.kind === 'bone') {
      const { boneId, keyframeId } = selectedKeyframe
      updateCurrentClip((prev) => {
        const filtered = (prev.tracks.bones[boneId] ?? []).filter((k) => k.id !== keyframeId)
        const nextBones = { ...prev.tracks.bones }
        if (filtered.length > 0) nextBones[boneId] = filtered
        else delete nextBones[boneId]
        return { ...prev, tracks: { ...prev.tracks, bones: nextBones } }
      })
    } else {
      const { keyframeId } = selectedKeyframe
      updateCurrentClip((prev) => ({
        ...prev,
        tracks: {
          ...prev.tracks,
          sprites: prev.tracks.sprites.filter((k) => k.id !== keyframeId),
        },
      }))
    }
    setSelectedKeyframe(null)
  }, [selectedKeyframe, updateCurrentClip])

  const handleChangeKeyframeCurve = useCallback(
    (boneId: LavernePartId, keyframeId: string, curve: BezierCurve) => {
      updateCurrentClip((prev) => {
        const list = [...(prev.tracks.bones[boneId] ?? [])]
        const idx = list.findIndex((k) => k.id === keyframeId)
        if (idx < 0) return prev
        list[idx] = { ...list[idx], curve }
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            bones: { ...prev.tracks.bones, [boneId]: list },
          },
        }
      })
    },
    [updateCurrentClip],
  )

  // Keyboard shortcuts inside Animator tab (Space play/pause, K keyframe, Delete remove)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.key.toLowerCase() === 'k' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        upsertBoneKeyframe(selectedBoneId, {})
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedKeyframe) {
        e.preventDefault()
        handleDeleteSelectedKeyframe()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedKeyframe) {
        e.preventDefault()
        handleCopyKeyframe()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && clipboard) {
        e.preventDefault()
        handlePasteKeyframe()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    upsertBoneKeyframe,
    selectedBoneId,
    selectedKeyframe,
    clipboard,
    handleDeleteSelectedKeyframe,
    handleCopyKeyframe,
    handlePasteKeyframe,
  ])

  const handleSaveToSupabase = async () => {
    if (saving) return
    setSaving(true)
    try {
      const saved = await saveLaverneAnimation(clip)
      setDrafts((prev) => ({ ...prev, [saved.clip_name]: saved }))
      setDirtyMap((prev) => ({ ...prev, [saved.clip_name]: false }))
      onClipSaved(saved)
      onToast(
        'success',
        `Saved "${saved.clip_name.toUpperCase()}" clip to Supabase — now live on the public site!`,
      )
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? `Failed to save animation: ${err.message}` : 'Failed to save clip.',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleRevertToBuiltin = async () => {
    if (reverting || !isSavedInDb) return
    setReverting(true)
    try {
      await deleteLaverneAnimation(selectedClipName)
      setDirtyMap((prev) => ({ ...prev, [selectedClipName]: false }))
      onClipDeleted(selectedClipName)
      onToast(
        'success',
        `Removed custom "${selectedClipName.toUpperCase()}" from Supabase — reverted to built-in animation.`,
      )
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? `Revert failed: ${err.message}` : 'Failed to revert clip.',
      )
    } finally {
      setReverting(false)
    }
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(clip, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `laverne-${clip.clip_name}-clip.json`
    a.click()
    URL.revokeObjectURL(url)
    onToast('success', `Exported laverne-${clip.clip_name}-clip.json.`)
  }

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as Record<string, unknown>
        const normalized = normalizeAnimationRow({
          ...parsed,
          clip_name: selectedClipName,
        })
        if (!normalized) {
          onToast('error', 'Invalid animation JSON format.')
          return
        }
        setDrafts((prev) => ({ ...prev, [selectedClipName]: normalized }))
        setDirtyMap((prev) => ({ ...prev, [selectedClipName]: true }))
        setCurrentTimeMs(0)
        setSelectedKeyframe(null)
        onToast('success', `Imported JSON into "${selectedClipName.toUpperCase()}" draft.`)
      } catch {
        onToast('error', 'Could not parse animation JSON file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const applyBpmDuration = (beats: number) => {
    const safeBpm = Math.max(40, Math.min(260, bpmHelper || 120))
    const nextDur = Math.round((60000 / safeBpm) * beats)
    updateCurrentClip((prev) => ({ ...prev, duration_ms: nextDur }))
    onToast('success', `Set duration to ${nextDur}ms (${beats} beats @ ${safeBpm} BPM).`)
  }

  // Base pose (zero animation offsets, keeping rig_overrides base scale) for Rig Setup mode
  const rigBasePose = useMemo<RigPoseMap>(() => {
    const out: RigPoseMap = {}
    for (const part of DEFAULT_LAVERNE_RIG) {
      const ov = clip.rig_overrides[part.id]
      if (ov && (ov.scaleX !== undefined || ov.scaleY !== undefined)) {
        out[part.id] = { scaleX: ov.scaleX ?? 1, scaleY: ov.scaleY ?? 1 }
      }
    }
    return out
  }, [clip.rig_overrides])

  return (
    <div id="admin-animator-studio" className="space-y-3">
      {/* ================================================================
          STUDIO MODE SWITCHER: [ ANIMATE (KEYFRAMES & GRAPHS) ] <-> [ RIG SETUP / BASE POSE ]
         ================================================================ */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#3E3E30] bg-[#12120E] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="animator-studio-mode-animate"
            type="button"
            onClick={() => setStudioMode('animate')}
            className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-3.5 py-2 font-display text-xs font-bold tracking-[0.12em] uppercase transition-colors ${
              studioMode === 'animate'
                ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                : 'border-[#3A3A2D] bg-[#0B0B09] text-[#C8C794] hover:border-[#F4F39E]/70'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span>ANIMATE (KEYFRAMES &amp; GRAPHS)</span>
          </button>

          <button
            id="animator-studio-mode-rig"
            type="button"
            onClick={() => {
              setPlaying(false)
              setStudioMode('rig')
            }}
            className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-3.5 py-2 font-display text-xs font-bold tracking-[0.12em] uppercase transition-colors ${
              studioMode === 'rig'
                ? 'border-[#1EF232] bg-[#1EF232] text-[#0A0A0A]'
                : 'border-[#3A3A2D] bg-[#0B0B09] text-[#C8C794] hover:border-[#1EF232]/70'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>RIG SETUP / BASE POSE</span>
          </button>
        </div>

        <span className="font-mono text-[10px] tracking-[0.1em] text-[#8E8D63] uppercase">
          {studioMode === 'rig'
            ? 'CALIBRATE BASE OFFSETS, PIVOTS, PARENTING, SCALE, Z-INDEX & SOFT-MESH PHYSICS'
            : isSavedInDb
              ? `EDITING SAVED SUPABASE CLIP (${selectedClipName.toUpperCase()})`
              : `PRE-LOADED FROM BASE ${selectedClipName.toUpperCase()} ANIMATION — READY TO TWEAK`}
        </span>
      </div>

      {/* ================================================================
          TOP TRANSPORT & CLIP CONTROL BAR
         ================================================================ */}
      <div className="border-2 border-[#3E3E30] bg-[#0F0F0C] p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Clip Selector Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.14em] text-[#A9A86D] uppercase">
              <Film className="h-3.5 w-3.5 text-[#F4F39E]" />
              CLIP:
            </span>
            {LAVERNE_CLIP_META.map((meta) => {
              const active = selectedClipName === meta.name
              const live = Boolean(savedClips[meta.name])
              const dirty = Boolean(dirtyMap[meta.name])
              return (
                <button
                  key={meta.name}
                  id={`animator-clip-${meta.name}`}
                  type="button"
                  onClick={() => {
                    setPlaying(false)
                    setSelectedClipName(meta.name)
                    setCurrentTimeMs(0)
                    setSelectedKeyframe(null)
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition-colors ${
                    active
                      ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                      : 'border-[#333328] bg-[#13130E] text-[#C8C794] hover:border-[#F4F39E]/60'
                  }`}
                >
                  <span>{meta.label}</span>
                  {live && (
                    <span
                      title="Custom clip saved live in Supabase"
                      className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#0A0A0A]' : 'bg-[#1EF232]'}`}
                    />
                  )}
                  {dirty && <span className="text-[#E63946]">*</span>}
                </button>
              )
            })}
          </div>

          {/* Save / Revert / Import / Export Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              id="animator-save-supabase-btn"
              type="button"
              disabled={saving}
              onClick={() => void handleSaveToSupabase()}
              className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 bg-[#1EF232] px-3 py-1.5 font-display text-xs font-bold tracking-[0.1em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#F4F39E] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CloudUpload className="h-3.5 w-3.5" />
              )}
              <span>{saving ? 'Saving...' : isDirty ? 'Save to Supabase *' : 'Save to Supabase'}</span>
            </button>

            {isSavedInDb && (
              <button
                type="button"
                disabled={reverting}
                onClick={() => void handleRevertToBuiltin()}
                title="Delete custom clip from Supabase and revert state to built-in animation"
                className="inline-flex cursor-pointer items-center gap-1 border border-[#5B2328] bg-[#1D0D0F] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#FF8A93] uppercase hover:bg-[#E63946] hover:text-[#0A0A0A] disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                Delete Live Override
              </button>
            )}

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex cursor-pointer items-center gap-1 border border-[#3A3A2D] bg-[#141410] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#C8C794] uppercase hover:border-[#F4F39E] hover:text-[#F4F39E]"
            >
              <Download className="h-3 w-3" />
              Export JSON
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1 border border-[#3A3A2D] bg-[#141410] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#C8C794] uppercase hover:border-[#F4F39E] hover:text-[#F4F39E]"
            >
              <Upload className="h-3 w-3" />
              Import JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </div>

        {/* Playback Transport, Duration, Speed & BPM Helper Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#26261D] pt-2.5 font-mono text-[10px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              id="animator-play-pause-btn"
              type="button"
              onClick={() => {
                if (studioMode === 'rig') setStudioMode('animate')
                setPlaying((p) => !p)
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1 font-bold uppercase ${
                playing
                  ? 'border-[#E63946] bg-[#E63946] text-[#0A0A0A]'
                  : 'border-[#1EF232] bg-[#1EF232]/20 text-[#1EF232] hover:bg-[#1EF232] hover:text-[#0A0A0A]'
              }`}
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false)
                setCurrentTimeMs(0)
              }}
              title="Stop & rewind to 0ms"
              className="inline-flex cursor-pointer items-center gap-1 border border-[#333328] bg-[#141410] px-2 py-1 text-[#C8C794] hover:border-[#F4F39E]"
            >
              <Square className="h-3 w-3" />
              0ms
            </button>

            <button
              type="button"
              onClick={() => updateCurrentClip((prev) => ({ ...prev, loop: !prev.loop }))}
              className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 font-bold uppercase ${
                clip.loop
                  ? 'border-[#3B82F6] bg-[#3B82F6]/20 text-[#93C5FD]'
                  : 'border-[#333328] bg-[#141410] text-[#8E8D63]'
              }`}
            >
              <Repeat className="h-3 w-3" />
              Loop: {clip.loop ? 'ON' : 'OFF'}
            </button>

            {/* Duration Input */}
            <label className="ml-1 inline-flex items-center gap-1.5 border border-[#333328] bg-[#0B0B09] px-2 py-0.5 text-[#C8C794]">
              <span className="text-[9px] text-[#8E8D63] uppercase">Duration (ms)</span>
              <input
                id="animator-duration-input"
                type="number"
                min={100}
                max={30000}
                step={10}
                value={clip.duration_ms}
                onChange={(e) => {
                  const val = Math.max(100, Math.min(30000, Math.round(Number(e.target.value) || 780)))
                  updateCurrentClip((prev) => ({ ...prev, duration_ms: val }))
                }}
                className="w-16 bg-transparent text-right font-bold text-[#F4F39E] focus:outline-none"
              />
            </label>

            {/* Playback Speed */}
            <div className="inline-flex items-center border border-[#333328] bg-[#0B0B09]">
              <span className="px-1.5 text-[9px] text-[#8E8D63] uppercase">Speed</span>
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setPlaybackSpeed(sp)}
                  className={`cursor-pointer px-1.5 py-1 text-[9px] font-bold ${
                    playbackSpeed === sp
                      ? 'bg-[#F4F39E] text-[#0A0A0A]'
                      : 'text-[#A9A86D] hover:text-[#F4F39E]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>

          {/* BPM Helper & Reset to Base Animation */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1 border border-[#333328] bg-[#0B0B09] px-2 py-0.5">
              <span className="text-[9px] text-[#8E8D63] uppercase">BPM</span>
              <input
                type="number"
                min={40}
                max={260}
                value={bpmHelper}
                onChange={(e) => setBpmHelper(Number(e.target.value) || 120)}
                className="w-11 bg-transparent text-right font-bold text-[#F4A236] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => applyBpmDuration(2)}
                className="cursor-pointer border border-[#3A3A2D] bg-[#161610] px-1.5 py-0.5 text-[9px] text-[#F4F39E] hover:bg-[#F4A236] hover:text-[#0A0A0A]"
              >
                2-Beat
              </button>
              <button
                type="button"
                onClick={() => applyBpmDuration(4)}
                className="cursor-pointer border border-[#3A3A2D] bg-[#161610] px-1.5 py-0.5 text-[9px] text-[#F4F39E] hover:bg-[#F4A236] hover:text-[#0A0A0A]"
              >
                4-Beat
              </button>
            </div>

            <button
              id="animator-reset-base-btn"
              type="button"
              onClick={() => {
                setPlaying(false)
                setDrafts((prev) => ({
                  ...prev,
                  [selectedClipName]: createBaseAnimationClip(selectedClipName),
                }))
                setDirtyMap((prev) => ({ ...prev, [selectedClipName]: true }))
                setCurrentTimeMs(0)
                setSelectedKeyframe(null)
                onToast(
                  'success',
                  `Reset "${selectedClipName.toUpperCase()}" to exact Front-Page Base keyframes.`,
                )
              }}
              className="inline-flex cursor-pointer items-center gap-1 border border-[#F4A236]/65 bg-[#1B150B] px-2.5 py-1 text-[9px] font-bold text-[#F4A236] uppercase hover:bg-[#F4A236] hover:text-[#0A0A0A]"
            >
              <Sparkles className="h-3 w-3" />
              Reset to Front-Page Base
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false)
                setDrafts((prev) => ({ ...prev, [selectedClipName]: createBlankClip(selectedClipName) }))
                setDirtyMap((prev) => ({ ...prev, [selectedClipName]: true }))
                setCurrentTimeMs(0)
                setSelectedKeyframe(null)
              }}
              className="inline-flex cursor-pointer items-center gap-1 border border-[#333328] bg-[#141410] px-2 py-1 text-[9px] text-[#A9A86D] uppercase hover:border-[#E63946] hover:text-[#FF8A93]"
            >
              <RotateCcw className="h-3 w-3" />
              Blank Clip
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================
          MAIN WORKSPACE: LEFT HIERARCHY / RIG SETUP + CENTER 2D STAGE
         ================================================================ */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[340px_minmax(0,1fr)]">
        {studioMode === 'rig' ? (
          <AnimatorRigSetupPanel
            clip={clip}
            resolvedParts={resolvedParts}
            selectedBoneId={selectedBoneId}
            softMeshSpecs={softMeshSpecs}
            selectedMeshId={selectedMeshId}
            showMeshOverlay={showMeshOverlay}
            onSelectBone={setSelectedBoneId}
            onSelectMesh={setSelectedMeshId}
            onToggleMeshOverlay={() => setShowMeshOverlay((v) => !v)}
            onChangeRigOverride={handleChangeRigOverride}
            onResetBoneRigOverride={handleResetBoneRigOverride}
            onResetAllRigOverrides={() => {
              updateCurrentClip((prev) => ({ ...prev, rig_overrides: {} }))
              onToast('success', 'Reset all base rig overrides to defaults.')
            }}
            onUpdateMesh={(id, patch) => {
              setSoftMeshSpecs((prev) => ({
                ...prev,
                [id]: { ...prev[id], ...patch },
              }))
            }}
            onResetMesh={(id) => {
              setSoftMeshSpecs((prev) => ({
                ...prev,
                [id]: { ...SOFT_MESH_SPECS[id], bbox: { ...SOFT_MESH_SPECS[id].bbox } },
              }))
            }}
            onResetAllMeshes={() => setSoftMeshSpecs(cloneDefaultMeshSpecs())}
            onActivatePivotTool={() => setTool('pivot')}
          />
        ) : (
          <AnimatorHierarchyPanel
            clip={clip}
            resolvedParts={resolvedParts}
            selectedBoneId={selectedBoneId}
            activeValues={activeBoneValues}
            activeBrows={activeBrows}
            activeEye={activeEye}
            activeMouth={activeMouth}
            autoKey={autoKey}
            onToggleAutoKey={() => setAutoKey((v) => !v)}
            onSelectBone={setSelectedBoneId}
            onChangeRigOverride={handleChangeRigOverride}
            onResetBoneRigOverride={handleResetBoneRigOverride}
            onChangeTransformField={handleChangeTransformField}
            onKeySelectedBone={() => upsertBoneKeyframe(selectedBoneId, {})}
            onChangeSpriteSwap={handleChangeSpriteSwap}
            onActivatePivotTool={() => setTool('pivot')}
          />
        )}

        <AnimatorStageViewport
          clipName={selectedClipName}
          resolvedParts={resolvedParts}
          pose={studioMode === 'rig' ? rigBasePose : evaluated.pose}
          zOverrides={studioMode === 'rig' ? {} : evaluated.zOverrides}
          brows={studioMode === 'rig' ? 'normal' : activeBrows}
          eye={studioMode === 'rig' ? 'open' : activeEye}
          mouth={studioMode === 'rig' ? 'closed' : activeMouth}
          workPropsVisible={studioMode === 'animate' && selectedClipName === 'work'}
          currentTimeSec={currentTimeMs / 1000}
          bodyScaleX={
            studioMode === 'animate' && selectedClipName === 'dance' && !isSavedInDb
              ? 1 /
                Math.sqrt(
                  0.965 + Math.abs(Math.sin((currentTimeMs / 1000 / 0.78) * Math.PI * 2)) * 0.065,
                )
              : 1
          }
          bodyScaleY={
            studioMode === 'animate' && selectedClipName === 'dance' && !isSavedInDb
              ? 0.965 + Math.abs(Math.sin((currentTimeMs / 1000 / 0.78) * Math.PI * 2)) * 0.065
              : 1
          }
          selectedBoneId={selectedBoneId}
          tool={tool}
          mirrored={mirrored}
          onionSkin={studioMode === 'animate' && onionSkin}
          onionPosePrev={onionPosePrev}
          onionPoseNext={onionPoseNext}
          showMeshOverlay={showMeshOverlay}
          softMeshSpecs={softMeshSpecs}
          selectedMeshId={selectedMeshId}
          onToggleMeshOverlay={() => setShowMeshOverlay((v) => !v)}
          onChangeTool={setTool}
          onToggleMirrored={() => setMirrored((m) => !m)}
          onToggleOnionSkin={() => setOnionSkin((o) => !o)}
          onSelectBone={setSelectedBoneId}
          onDragRotate={(boneId, nextRot) => {
            if (studioMode === 'rig') {
              onToast('error', 'Switch to ANIMATE mode to keyframe bone rotation.')
              return
            }
            upsertBoneKeyframe(boneId, { rot: nextRot })
          }}
          onDragMove={(boneId, nextTx, nextTy) => {
            if (studioMode === 'rig') {
              handleChangeRigOverride(boneId, { x: Math.round(nextTx), y: Math.round(nextTy) })
              return
            }
            upsertBoneKeyframe(boneId, { tx: nextTx, ty: nextTy })
          }}
          onDragPivot={(boneId, nextPivotX, nextPivotY) =>
            handleChangeRigOverride(boneId, { pivotX: nextPivotX, pivotY: nextPivotY })
          }
        />
      </div>

      {/* ================================================================
          BOTTOM PANEL: DOPESHEET TIMELINE & CUBIC BEZIER GRAPH EDITOR
          (Visible in Animate mode; quick-return hint in Rig Setup mode)
         ================================================================ */}
      {studioMode === 'animate' ? (
        <AnimatorTimelinePanel
          clip={clip}
          currentTimeMs={currentTimeMs}
          selectedBoneId={selectedBoneId}
          selectedKeyframe={selectedKeyframe}
          hasClipboard={Boolean(clipboard)}
          onSeekMs={(ms) => {
            setPlaying(false)
            setCurrentTimeMs(ms)
          }}
          onSelectBone={setSelectedBoneId}
          onSelectKeyframe={setSelectedKeyframe}
          onAddBoneKeyframe={(boneId) => upsertBoneKeyframe(boneId, {})}
          onKeyAllBones={handleKeyAllBones}
          onMoveBoneKeyframe={handleMoveBoneKeyframe}
          onMoveSpriteKeyframe={handleMoveSpriteKeyframe}
          onCopyKeyframe={handleCopyKeyframe}
          onPasteKeyframe={handlePasteKeyframe}
          onDeleteSelectedKeyframe={handleDeleteSelectedKeyframe}
          onChangeKeyframeCurve={handleChangeKeyframeCurve}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#2A3A2C] bg-[#0D130E] px-4 py-3 font-mono text-xs text-[#A9A86D]">
          <span>
            RIG SETUP MODE: Any parent, pivot, offset, scale, or z-index adjustments save with your
            clip into <code className="text-[#1EF232]">laverne_animations.rig_overrides</code>.
          </span>
          <button
            type="button"
            onClick={() => setStudioMode('animate')}
            className="clip-chamfer-sm cursor-pointer bg-[#F4F39E] px-3 py-1.5 font-display text-xs font-bold tracking-[0.1em] text-[#0A0A0A] uppercase hover:bg-[#1EF232]"
          >
            Back to Timeline &amp; Curves →
          </button>
        </div>
      )}
    </div>
  )
}
