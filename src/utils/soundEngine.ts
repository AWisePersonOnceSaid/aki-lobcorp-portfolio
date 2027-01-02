import {
  AUDIO_MIX_MAX,
  DEFAULT_AUDIO_MIX,
  type AudioMixConfig,
  type AudioMixKey,
} from '../data/portfolioData'
import { assetUrl } from './assetUrl'

export type WorkOutcome = 'GOOD' | 'NORMAL' | 'BAD'
export type BgmTrackId = 'neutral' | 'ordeal'

export const DEFAULT_MASTER_VOLUME = DEFAULT_AUDIO_MIX.master

export type MixChannelKey = Exclude<AudioMixKey, 'master'>

type DtmSfxKind =
  | 'glass1'
  | 'glass2'
  | 'glass3'
  | 'dontTouchMe'
  | 'tvStatic'
  | 'allAgentDies'
  | 'warningClick1'
  | 'warningClick2'

interface ActiveVoice {
  channel: AudioMixKey
  stop: () => void
  setGain: (nextGain: number) => void
}

const AUDIO_CACHE_BUST = 'v3'

function audioAssetUrl(path: string): string {
  const resolved = assetUrl(path)
  if (resolved.startsWith('data:')) return resolved
  return `${resolved}${resolved.includes('?') ? '&' : '?'}${AUDIO_CACHE_BUST}`
}

function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

function clamp01(value: number): number {
  return clampRange(value, 0, 1)
}

function clampBoost(value: number): number {
  return clampRange(value, 0, 3)
}

/**
 * Unified Facility Audio Manager:
 * - HTML5 Audio BGM manager for `Neutral 01` and `First Warning` (0–100%).
 * - Web Audio API `AudioContext` + `AudioBufferSourceNode` + `GainNode` pipeline
 *   for ALL `.mp3` SFX (supporting 0%–300% boost cleanly past HTMLAudio's 1.0 cap,
 *   shared identically by both the live site and `/admin` -> `8. AUDIO MIXER` TEST).
 * - Web Audio API synthesized UI clicks, PE/NE-Box ticks, and Angela blips routed
 *   through `uiGainNode` (supporting 0%–300% boost).
 */
class FacilitySoundEngine {
  private ctx: AudioContext | null = null
  private uiGainNode: GainNode | null = null
  private sfxLimiter: DynamicsCompressorNode | null = null

  private neutralTrack: HTMLAudioElement | null = null
  private ordealTrack: HTMLAudioElement | null = null
  private fadeRafs = new Map<HTMLAudioElement, number>()

  // Cached decoded AudioBuffers for instant zero-latency Web Audio SFX playback
  private sfxBuffers = new Map<string, AudioBuffer>()
  private sfxBufferLoads = new Map<string, Promise<AudioBuffer | null>>()

  // Active playing live SFX voices (for real-time slider updates and mute/stop)
  private activeLiveVoices = new Set<ActiveVoice>()

  // Dedicated Admin Mixer preview voice (isolated from public BGM/mute)
  private activePreviewVoice: ActiveVoice | null = null
  private previewSessionToken = 0
  private previewGlassIndex = 0
  private previewWarningIndex = 0

  private isMuted = false
  private isDayActive = false
  private isOrdealActive = false
  private currentTrack: BgmTrackId = 'neutral'
  private masterVolume = DEFAULT_AUDIO_MIX.master
  private mix: AudioMixConfig = { ...DEFAULT_AUDIO_MIX }
  private retryUnlockBound = false

  /** Effective GainNode gain (0.0 – 3.0) for Web Audio SFX & UI channels */
  private getChannelGain(channel: MixChannelKey): number {
    if (this.isMuted) return 0
    return clampBoost(this.masterVolume * this.mix[channel])
  }

  /** Effective HTML5 `<audio>` volume (0.0 – 1.0) for BGM streaming tracks */
  private getTargetBgmVolume(track: BgmTrackId = this.currentTrack): number {
    if (this.isMuted) return 0
    const key = track === 'ordeal' ? 'bgm_warning' : 'bgm_neutral'
    return clamp01(this.masterVolume * this.mix[key])
  }

  private ensureRawContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      try {
        this.ctx = new AudioCtx()
      } catch {
        return null
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  /** Transparent peak limiter so 100%–300% GainNode boosts stay punchy without harsh digital clipping */
  private getSfxOutputNode(ctx: AudioContext): AudioNode {
    if (!this.sfxLimiter) {
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -1.5
      comp.knee.value = 6
      comp.ratio.value = 12
      comp.attack.value = 0.003
      comp.release.value = 0.12
      comp.connect(ctx.destination)
      this.sfxLimiter = comp
    }
    return this.sfxLimiter
  }

  private syncUiGainNode() {
    if (!this.ctx || !this.uiGainNode) return
    const target = this.getChannelGain('ui_clicks')
    try {
      this.uiGainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.01)
    } catch {
      this.uiGainNode.gain.value = target
    }
  }

  private syncActiveLiveVoices() {
    for (const voice of this.activeLiveVoices) {
      if (voice.channel !== 'master') {
        voice.setGain(this.getChannelGain(voice.channel))
      }
    }
  }

  private syncActiveBgmVolume() {
    if (this.isMuted || !this.isDayActive) return
    const active = this.currentTrack === 'ordeal' ? this.ordealTrack : this.neutralTrack
    if (active) {
      this.cancelFade(active)
      active.volume = this.getTargetBgmVolume(this.currentTrack)
    }
  }

  private ensureTracks() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return
    if (!this.neutralTrack) {
      const a = new Audio(audioAssetUrl('/assets/audio/neutral_01.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = this.getTargetBgmVolume('neutral')
      this.neutralTrack = a
    }
    if (!this.ordealTrack) {
      const a = new Audio(audioAssetUrl('/assets/audio/first_warning.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = this.getTargetBgmVolume('ordeal')
      this.ordealTrack = a
    }
  }

  private cancelFade(audio: HTMLAudioElement) {
    const id = this.fadeRafs.get(audio)
    if (id !== undefined) {
      window.cancelAnimationFrame(id)
      this.fadeRafs.delete(audio)
    }
  }

  private fadeTo(
    audio: HTMLAudioElement,
    targetVol: number,
    durationMs: number,
    onDone?: () => void,
  ) {
    this.cancelFade(audio)
    const clampedTarget = clamp01(targetVol)
    if (durationMs <= 0) {
      audio.volume = clampedTarget
      onDone?.()
      return
    }
    const startVol = audio.volume
    const startTime = performance.now()

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs)
      const eased = 1 - Math.pow(1 - t, 2)
      audio.volume = clamp01(startVol + (clampedTarget - startVol) * eased)
      if (t < 1) {
        const raf = window.requestAnimationFrame(step)
        this.fadeRafs.set(audio, raf)
      } else {
        this.fadeRafs.delete(audio)
        onDone?.()
      }
    }
    const raf = window.requestAnimationFrame(step)
    this.fadeRafs.set(audio, raf)
  }

  private bindInteractionRetry() {
    if (typeof window === 'undefined' || this.retryUnlockBound) return
    this.retryUnlockBound = true
    const unlock = () => {
      this.retryUnlockBound = false
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      if (!this.isMuted && this.isDayActive) {
        const active = this.currentTrack === 'ordeal' ? this.ordealTrack : this.neutralTrack
        if (active && active.paused) {
          active.volume = this.getTargetBgmVolume(this.currentTrack)
          active.play().catch(() => {})
        }
      }
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
  }

  private safePlay(audio: HTMLAudioElement) {
    try {
      const promise = audio.play()
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          this.bindInteractionRetry()
        })
      }
    } catch {
      this.bindInteractionRetry()
    }
  }

  getAudioMix(): AudioMixConfig {
    return { ...this.mix }
  }

  /**
   * Apply live per-channel gains (from Supabase `site_settings.audio_mix`) to all
   * active BGM tracks, Web Audio SFX GainNodes, and the Web Audio UI bus in real time.
   */
  setAudioMix(nextMix: Partial<AudioMixConfig>) {
    this.mix = {
      master: clampRange(nextMix.master ?? this.mix.master, 0, AUDIO_MIX_MAX.master),
      bgm_neutral: clampRange(nextMix.bgm_neutral ?? this.mix.bgm_neutral, 0, AUDIO_MIX_MAX.bgm_neutral),
      bgm_warning: clampRange(nextMix.bgm_warning ?? this.mix.bgm_warning, 0, AUDIO_MIX_MAX.bgm_warning),
      ui_clicks: clampRange(nextMix.ui_clicks ?? this.mix.ui_clicks, 0, AUDIO_MIX_MAX.ui_clicks),
      sfx_glass: clampRange(nextMix.sfx_glass ?? this.mix.sfx_glass, 0, AUDIO_MIX_MAX.sfx_glass),
      sfx_warning_click: clampRange(
        nextMix.sfx_warning_click ?? this.mix.sfx_warning_click,
        0,
        AUDIO_MIX_MAX.sfx_warning_click,
      ),
      sfx_all_die: clampRange(nextMix.sfx_all_die ?? this.mix.sfx_all_die, 0, AUDIO_MIX_MAX.sfx_all_die),
      sfx_dont_touch_me: clampRange(
        nextMix.sfx_dont_touch_me ?? this.mix.sfx_dont_touch_me,
        0,
        AUDIO_MIX_MAX.sfx_dont_touch_me,
      ),
      sfx_tv_static: clampRange(
        nextMix.sfx_tv_static ?? this.mix.sfx_tv_static,
        0,
        AUDIO_MIX_MAX.sfx_tv_static,
      ),
    }
    this.syncUiGainNode()
    this.syncActiveLiveVoices()
    this.syncActiveBgmVolume()
  }

  getMasterVolume(): number {
    return this.masterVolume
  }

  setMasterVolume(nextVolume: number) {
    this.masterVolume = clamp01(nextVolume)
    this.ensureTracks()
    this.syncUiGainNode()
    this.syncActiveLiveVoices()
    this.syncActiveBgmVolume()
  }

  /** Backwards-compatible alias for `setMasterVolume` */
  setBgmVolume(nextVolume: number) {
    this.setMasterVolume(nextVolume)
  }

  selectTrack(track: BgmTrackId, muted: boolean) {
    this.isMuted = muted
    this.isDayActive = true
    this.currentTrack = track
    this.isOrdealActive = track === 'ordeal'
    this.ensureTracks()
    this.syncUiGainNode()
    if (!this.neutralTrack || !this.ordealTrack) return

    const targetAudio = track === 'ordeal' ? this.ordealTrack : this.neutralTrack
    const otherAudio = track === 'ordeal' ? this.neutralTrack : this.ordealTrack

    if (muted) {
      this.cancelFade(targetAudio)
      this.cancelFade(otherAudio)
      targetAudio.pause()
      otherAudio.pause()
      return
    }

    this.fadeTo(otherAudio, 0, 260, () => {
      if (this.currentTrack === track) {
        otherAudio.pause()
      }
    })

    const targetVol = this.getTargetBgmVolume(track)
    targetAudio.muted = false
    if (targetAudio.paused) {
      targetAudio.volume = targetVol * 0.25
      this.safePlay(targetAudio)
    }
    this.fadeTo(targetAudio, targetVol, 380)
  }

  startDayMusic(muted: boolean) {
    this.isMuted = muted
    this.isDayActive = true
    this.isOrdealActive = false
    this.currentTrack = 'neutral'
    this.ensureTracks()
    this.syncUiGainNode()
    if (!this.neutralTrack || !this.ordealTrack) return

    this.cancelFade(this.ordealTrack)
    this.ordealTrack.pause()
    this.ordealTrack.currentTime = 0
    this.ordealTrack.volume = 0

    if (muted) {
      this.neutralTrack.pause()
      this.neutralTrack.volume = 0
      return
    }

    const targetVol = this.getTargetBgmVolume('neutral')
    this.neutralTrack.muted = false
    this.neutralTrack.volume = targetVol * 0.25
    this.safePlay(this.neutralTrack)
    this.fadeTo(this.neutralTrack, targetVol, 650)
  }

  enterOrdealMusic(muted: boolean) {
    this.isMuted = muted
    this.isOrdealActive = true
    this.currentTrack = 'ordeal'
    this.ensureTracks()
    this.syncUiGainNode()
    if (!this.neutralTrack || !this.ordealTrack) return

    if (muted) {
      this.neutralTrack.pause()
      this.ordealTrack.pause()
      return
    }

    this.fadeTo(this.neutralTrack, 0, 180, () => {
      if (this.currentTrack === 'ordeal' && this.neutralTrack) {
        this.neutralTrack.pause()
      }
    })

    const targetVol = this.getTargetBgmVolume('ordeal')
    this.ordealTrack.muted = false
    this.ordealTrack.currentTime = 0
    this.ordealTrack.volume = targetVol * 0.35
    this.safePlay(this.ordealTrack)
    this.fadeTo(this.ordealTrack, targetVol, 160)
  }

  exitOrdealMusic(muted: boolean) {
    this.isMuted = muted
    this.isOrdealActive = false
    this.currentTrack = 'neutral'
    this.ensureTracks()
    this.syncUiGainNode()
    if (!this.neutralTrack || !this.ordealTrack) return

    this.fadeTo(this.ordealTrack, 0, 1500, () => {
      if (this.currentTrack !== 'ordeal' && this.ordealTrack) {
        this.ordealTrack.pause()
        this.ordealTrack.currentTime = 0
      }
    })

    if (!muted && this.isDayActive) {
      const targetVol = this.getTargetBgmVolume('neutral')
      this.neutralTrack.muted = false
      this.neutralTrack.volume = Math.min(
        targetVol,
        Math.max(targetVol * 0.15, this.neutralTrack.volume),
      )
      this.safePlay(this.neutralTrack)
      this.fadeTo(this.neutralTrack, targetVol, 1650)
    }
  }

  // =========================================================================
  // Shared Web Audio API GainNode Pipeline for ALL `.mp3` SFX (0%–300% Boost)
  // Used identically by BOTH live gameplay AND `/admin` -> `8. AUDIO MIXER` TEST
  // =========================================================================
  private loadSfxBuffer(path: string): Promise<AudioBuffer | null> {
    const cached = this.sfxBuffers.get(path)
    if (cached) return Promise.resolve(cached)

    const pending = this.sfxBufferLoads.get(path)
    if (pending) return pending

    const ctx = this.ensureRawContext()
    if (!ctx || typeof fetch !== 'function') return Promise.resolve(null)

    const url = audioAssetUrl(path)
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((buf) => ctx.decodeAudioData(buf.slice(0)))
      .then((decoded) => {
        this.sfxBuffers.set(path, decoded)
        this.sfxBufferLoads.delete(path)
        return decoded
      })
      .catch(() => {
        this.sfxBufferLoads.delete(path)
        return null
      })

    this.sfxBufferLoads.set(path, promise)
    return promise
  }

  /**
   * Plays an `.mp3` SFX via Web Audio API `AudioBufferSourceNode -> GainNode -> Limiter`,
   * supporting gains up to `3.0` (300%). Falls back to HTML5 Audio if decode fails.
   */
  private playWebAudioSfx(options: {
    path: string
    channel: AudioMixKey
    initialGain: number
    loop: boolean
    isPreview: boolean
    shouldCancel?: () => boolean
    onStarted?: (durationSec: number | null) => void
    onEnded?: () => void
  }): ActiveVoice {
    const { path, channel, loop, isPreview, shouldCancel, onStarted, onEnded } = options
    let currentGain = clampBoost(options.initialGain)
    let stopped = false
    let sourceNode: AudioBufferSourceNode | null = null
    let gainNode: GainNode | null = null
    let fallbackAudio: HTMLAudioElement | null = null

    const cleanup = () => {
      if (!isPreview) {
        this.activeLiveVoices.delete(voice)
      } else if (this.activePreviewVoice === voice) {
        this.activePreviewVoice = null
      }
    }

    const voice: ActiveVoice = {
      channel,
      stop: () => {
        if (stopped) return
        stopped = true
        cleanup()
        if (sourceNode) {
          try {
            sourceNode.onended = null
            sourceNode.stop()
            sourceNode.disconnect()
          } catch {
            // ignore already-stopped nodes
          }
          sourceNode = null
        }
        if (gainNode) {
          try {
            gainNode.disconnect()
          } catch {
            // ignore
          }
          gainNode = null
        }
        if (fallbackAudio) {
          try {
            fallbackAudio.pause()
            fallbackAudio.currentTime = 0
          } catch {
            // ignore
          }
          fallbackAudio = null
        }
      },
      setGain: (nextGain: number) => {
        currentGain = clampBoost(nextGain)
        if (stopped) return
        if (gainNode && this.ctx) {
          try {
            gainNode.gain.setTargetAtTime(currentGain, this.ctx.currentTime, 0.015)
          } catch {
            gainNode.gain.value = currentGain
          }
        } else if (fallbackAudio) {
          fallbackAudio.volume = clamp01(currentGain)
        }
      },
    }

    if (isPreview) {
      this.activePreviewVoice = voice
    } else {
      this.activeLiveVoices.add(voice)
    }

    const startFallbackHtmlAudio = () => {
      if (stopped || shouldCancel?.() || typeof Audio === 'undefined') {
        cleanup()
        onEnded?.()
        return
      }
      const audio = new Audio(audioAssetUrl(path))
      audio.loop = loop
      audio.volume = clamp01(currentGain)
      fallbackAudio = audio
      if (!loop) {
        audio.addEventListener(
          'ended',
          () => {
            if (!stopped) {
              stopped = true
              cleanup()
              onEnded?.()
            }
          },
          { once: true },
        )
        audio.addEventListener(
          'error',
          () => {
            if (!stopped) {
              stopped = true
              cleanup()
              onEnded?.()
            }
          },
          { once: true },
        )
      }
      onStarted?.(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null)
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (!stopped) {
            stopped = true
            cleanup()
            onEnded?.()
          }
        })
      }
    }

    const ctx = this.ensureRawContext()
    if (!ctx) {
      startFallbackHtmlAudio()
      return voice
    }

    void this.loadSfxBuffer(path).then((buffer) => {
      if (stopped || shouldCancel?.()) {
        cleanup()
        return
      }
      if (!buffer) {
        startFallbackHtmlAudio()
        return
      }
      try {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {})
        }
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.loop = loop

        const g = ctx.createGain()
        g.gain.value = currentGain

        src.connect(g)
        g.connect(this.getSfxOutputNode(ctx))

        sourceNode = src
        gainNode = g

        if (!loop) {
          src.onended = () => {
            if (!stopped) {
              stopped = true
              cleanup()
              onEnded?.()
            }
          }
        }

        src.start(0)
        onStarted?.(buffer.duration)
      } catch {
        startFallbackHtmlAudio()
      }
    })

    return voice
  }

  playDontTouchSfx(kind: DtmSfxKind) {
    if (this.isMuted || this.masterVolume <= 0) return
    const map: Record<DtmSfxKind, { path: string; channel: MixChannelKey; loop: boolean }> = {
      glass1: { path: '/assets/audio/sfx/BrokenGlassEffect1.mp3', channel: 'sfx_glass', loop: false },
      glass2: { path: '/assets/audio/sfx/BrokenGlassEffect2.mp3', channel: 'sfx_glass', loop: false },
      glass3: { path: '/assets/audio/sfx/BrokenGlassEffect3.mp3', channel: 'sfx_glass', loop: false },
      dontTouchMe: {
        path: '/assets/audio/sfx/DontTouchMe.mp3',
        channel: 'sfx_dont_touch_me',
        loop: false,
      },
      tvStatic: { path: '/assets/audio/sfx/TVstatic.mp3', channel: 'sfx_tv_static', loop: true },
      allAgentDies: {
        path: '/assets/audio/sfx/AllAgentDies.mp3',
        channel: 'sfx_all_die',
        loop: false,
      },
      warningClick1: {
        path: '/assets/audio/sfx/Warningclick1.mp3',
        channel: 'sfx_warning_click',
        loop: false,
      },
      warningClick2: {
        path: '/assets/audio/sfx/Warningclick2.mp3',
        channel: 'sfx_warning_click',
        loop: false,
      },
    }
    const spec = map[kind]
    const gain = this.getChannelGain(spec.channel)
    if (gain <= 0) return

    this.playWebAudioSfx({
      path: spec.path,
      channel: spec.channel,
      initialGain: gain,
      loop: spec.loop,
      isPreview: false,
    })
  }

  /** Pre-warm AudioContext + decode buffer inside user gesture so delayed TVstatic starts cleanly */
  primeDontTouchSfx(kind: 'tvStatic') {
    if (this.isMuted) return
    this.ensureRawContext()
    if (kind === 'tvStatic') {
      void this.loadSfxBuffer('/assets/audio/sfx/TVstatic.mp3')
    }
  }

  /**
   * Play `DontTouchMe.mp3` (~4.96s) through Web Audio GainNode (`masterVolume * mix.sfx_dont_touch_me`)
   * and invoke `onEnded` once the audio finishes, with a safe fallback timer.
   */
  playDontTouchVoice(onEnded: () => void): () => void {
    let finished = false
    let fallbackTimer: number | null = null
    let voice: ActiveVoice | null = null

    const finishOnce = () => {
      if (finished) return
      finished = true
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
        fallbackTimer = null
      }
      onEnded()
    }

    const gain = this.getChannelGain('sfx_dont_touch_me')
    if (this.isMuted || gain <= 0 || typeof window === 'undefined') {
      fallbackTimer = window.setTimeout(finishOnce, 2200)
      return () => {
        finished = true
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer)
          fallbackTimer = null
        }
      }
    }

    fallbackTimer = window.setTimeout(finishOnce, 5600)

    voice = this.playWebAudioSfx({
      path: '/assets/audio/sfx/DontTouchMe.mp3',
      channel: 'sfx_dont_touch_me',
      initialGain: gain,
      loop: false,
      isPreview: false,
      shouldCancel: () => finished,
      onStarted: (durationSec) => {
        if (finished || !durationSec || durationSec < 0.5) return
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer)
        }
        fallbackTimer = window.setTimeout(finishOnce, Math.ceil(durationSec * 1000) + 450)
      },
      onEnded: finishOnce,
    })

    return () => {
      finished = true
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
        fallbackTimer = null
      }
      voice?.stop()
    }
  }

  stopDontTouchSfx() {
    for (const voice of Array.from(this.activeLiveVoices)) {
      voice.stop()
    }
    this.activeLiveVoices.clear()
  }

  /** Instant zero-fade hard cut of all BGM (used on Don't Touch Me Click 3 breach) */
  cutAllMusicImmediately() {
    this.isDayActive = false
    this.isOrdealActive = false
    this.currentTrack = 'neutral'
    if (this.neutralTrack) {
      this.cancelFade(this.neutralTrack)
      this.neutralTrack.pause()
      this.neutralTrack.currentTime = 0
      this.neutralTrack.volume = 0
    }
    if (this.ordealTrack) {
      this.cancelFade(this.ordealTrack)
      this.ordealTrack.pause()
      this.ordealTrack.currentTime = 0
      this.ordealTrack.volume = 0
    }
  }

  stopAllMusic() {
    this.isDayActive = false
    this.isOrdealActive = false
    this.currentTrack = 'neutral'
    this.stopDontTouchSfx()
    this.stopPreview()
    if (this.neutralTrack) {
      const track = this.neutralTrack
      this.fadeTo(track, 0, 280, () => {
        track.pause()
        track.currentTime = 0
      })
    }
    if (this.ordealTrack) {
      const track = this.ordealTrack
      this.fadeTo(track, 0, 280, () => {
        track.pause()
        track.currentTime = 0
      })
    }
  }

  setMuted(muted: boolean) {
    this.isMuted = muted
    this.ensureTracks()
    this.syncUiGainNode()
    if (muted) {
      this.stopDontTouchSfx()
    }
    if (!this.neutralTrack || !this.ordealTrack) return

    if (muted) {
      this.cancelFade(this.neutralTrack)
      this.cancelFade(this.ordealTrack)
      this.neutralTrack.volume = 0
      this.ordealTrack.volume = 0
      this.neutralTrack.pause()
      this.ordealTrack.pause()
      return
    }

    if (!this.isDayActive) return

    const targetVol = this.getTargetBgmVolume(this.currentTrack)
    if (this.currentTrack === 'ordeal' || this.isOrdealActive) {
      this.ordealTrack.muted = false
      this.ordealTrack.volume = targetVol * 0.25
      this.safePlay(this.ordealTrack)
      this.fadeTo(this.ordealTrack, targetVol, 350)
    } else {
      this.neutralTrack.muted = false
      this.neutralTrack.volume = targetVol * 0.25
      this.safePlay(this.neutralTrack)
      this.fadeTo(this.neutralTrack, targetVol, 450)
    }
  }

  // =========================================================================
  // Admin Audio Mixer Console Preview (identical GainNode pipeline, 0%–300%)
  // =========================================================================
  stopPreview() {
    this.previewSessionToken += 1
    if (this.activePreviewVoice) {
      this.activePreviewVoice.stop()
      this.activePreviewVoice = null
    }
  }

  updatePreviewMix(draftMix: AudioMixConfig) {
    if (!this.activePreviewVoice) return
    const key = this.activePreviewVoice.channel
    const channelGain = key === 'master' ? draftMix.bgm_neutral : draftMix[key]
    this.activePreviewVoice.setGain(draftMix.master * channelGain)
  }

  private playPreviewUiBurst(effectiveGain: number, kind: 'master' | 'ui_clicks') {
    const ctx = this.ensureRawContext()
    if (!ctx) return
    try {
      const bus = ctx.createGain()
      bus.gain.value = clampBoost(effectiveGain)
      bus.connect(this.getSfxOutputNode(ctx))

      const notes: { freq: number; dur: number; type: OscillatorType; gain: number; delay: number }[] =
        kind === 'master'
          ? [
              { freq: 587.33, dur: 0.08, type: 'triangle', gain: 0.52, delay: 0 },
              { freq: 739.99, dur: 0.08, type: 'triangle', gain: 0.52, delay: 0.075 },
              { freq: 1174.66, dur: 0.18, type: 'triangle', gain: 0.56, delay: 0.15 },
            ]
          : [
              { freq: 740, dur: 0.045, type: 'square', gain: 0.55, delay: 0 },
              { freq: 580, dur: 0.055, type: 'triangle', gain: 0.52, delay: 0.12 },
              { freq: 720, dur: 0.055, type: 'triangle', gain: 0.52, delay: 0.21 },
              { freq: 880, dur: 0.06, type: 'triangle', gain: 0.54, delay: 0.3 },
            ]

      for (const n of notes) {
        const now = ctx.currentTime + n.delay
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = n.type
        osc.frequency.setValueAtTime(n.freq, now)
        g.gain.setValueAtTime(0.0001, now)
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, n.gain), now + 0.004)
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.dur)
        osc.connect(g)
        g.connect(bus)
        osc.start(now)
        osc.stop(now + n.dur + 0.015)
      }
    } catch {
      // ignore
    }
  }

  previewAudioChannel(
    channel: AudioMixKey,
    draftMix: AudioMixConfig,
    onEnded?: () => void,
  ): { label: string; looping: boolean } {
    this.stopPreview()
    const token = this.previewSessionToken

    if (channel === 'master' || channel === 'ui_clicks') {
      const effectiveGain = clampBoost(draftMix.master * draftMix.ui_clicks)
      this.playPreviewUiBurst(effectiveGain, channel)
      return {
        label: channel === 'master' ? 'Master Chime' : 'Click + PE-Box Ticks',
        looping: false,
      }
    }

    // BGM tracks stream via HTML5 Audio (0%–100%)
    if (channel === 'bgm_neutral' || channel === 'bgm_warning') {
      if (typeof window === 'undefined' || typeof Audio === 'undefined') {
        return { label: channel, looping: true }
      }
      const path =
        channel === 'bgm_neutral' ? '/assets/audio/neutral_01.mp3' : '/assets/audio/first_warning.mp3'
      const label = channel === 'bgm_neutral' ? 'Neutral 01 (Loop)' : 'First Warning (Loop)'
      const audio = new Audio(audioAssetUrl(path))
      audio.loop = true
      audio.volume = clamp01(draftMix.master * draftMix[channel])

      const bgmVoice: ActiveVoice = {
        channel,
        stop: () => {
          try {
            audio.pause()
            audio.currentTime = 0
          } catch {
            // ignore
          }
        },
        setGain: (nextGain: number) => {
          audio.volume = clamp01(nextGain)
        },
      }
      this.activePreviewVoice = bgmVoice
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (this.activePreviewVoice === bgmVoice) {
            this.activePreviewVoice = null
          }
          onEnded?.()
        })
      }
      return { label, looping: true }
    }

    // All `.mp3` SFX preview through the EXACT same Web Audio GainNode pipeline (0%–300%)
    let path = ''
    let label = ''
    let looping = false

    switch (channel) {
      case 'sfx_glass': {
        const glassFiles = [
          '/assets/audio/sfx/BrokenGlassEffect1.mp3',
          '/assets/audio/sfx/BrokenGlassEffect2.mp3',
          '/assets/audio/sfx/BrokenGlassEffect3.mp3',
        ]
        const idx = this.previewGlassIndex % glassFiles.length
        this.previewGlassIndex += 1
        path = glassFiles[idx]
        label = `BrokenGlassEffect${idx + 1}.mp3`
        break
      }
      case 'sfx_warning_click': {
        const warnFiles = [
          '/assets/audio/sfx/Warningclick1.mp3',
          '/assets/audio/sfx/Warningclick2.mp3',
        ]
        const idx = this.previewWarningIndex % warnFiles.length
        this.previewWarningIndex += 1
        path = warnFiles[idx]
        label = `Warningclick${idx + 1}.mp3`
        break
      }
      case 'sfx_all_die':
        path = '/assets/audio/sfx/AllAgentDies.mp3'
        label = 'AllAgentDies.mp3'
        break
      case 'sfx_dont_touch_me':
        path = '/assets/audio/sfx/DontTouchMe.mp3'
        label = "Don'tTouchMe.mp3"
        break
      case 'sfx_tv_static':
        path = '/assets/audio/sfx/TVstatic.mp3'
        label = 'TVstatic.mp3 (Loop)'
        looping = true
        break
    }

    this.playWebAudioSfx({
      path,
      channel,
      initialGain: clampBoost(draftMix.master * draftMix[channel]),
      loop: looping,
      isPreview: true,
      shouldCancel: () => this.previewSessionToken !== token,
      onEnded,
    })

    return { label, looping }
  }

  // =========================================================================
  // Web Audio API Synthesized Industrial SFX (routed through uiGainNode)
  // =========================================================================
  private getAudioBus(): { ctx: AudioContext; out: GainNode } | null {
    if (
      typeof window === 'undefined' ||
      this.isMuted ||
      this.masterVolume <= 0 ||
      this.mix.ui_clicks <= 0
    ) {
      return null
    }
    const ctx = this.ensureRawContext()
    if (!ctx) return null
    if (!this.uiGainNode) {
      this.uiGainNode = ctx.createGain()
      this.uiGainNode.gain.value = this.getChannelGain('ui_clicks')
      this.uiGainNode.connect(this.getSfxOutputNode(ctx))
    } else {
      this.uiGainNode.gain.value = this.getChannelGain('ui_clicks')
    }
    return { ctx, out: this.uiGainNode }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'square',
    relativeGain = 0.48,
    delaySec = 0,
  ) {
    const bus = this.getAudioBus()
    if (!bus) return

    try {
      const { ctx, out } = bus
      const now = ctx.currentTime + delaySec
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = type
      osc.frequency.setValueAtTime(freq, now)

      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, relativeGain), now + 0.004)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

      osc.connect(gain)
      gain.connect(out)

      osc.start(now)
      osc.stop(now + durationSec + 0.012)
    } catch {
      // Ignore audio errors when blocked by autoplay policy
    }
  }

  playClick() {
    this.playTone(740, 0.045, 'square', 0.55)
  }

  playToggle(active: boolean) {
    this.playTone(active ? 540 : 420, 0.048, 'triangle', 0.52)
    this.playTone(active ? 840 : 310, 0.058, 'triangle', 0.46, 0.045)
  }

  playBootReady() {
    this.playTone(440, 0.07, 'square', 0.42, 0)
    this.playTone(660, 0.09, 'square', 0.42, 0.07)
  }

  playStartDay() {
    this.playTone(330, 0.08, 'sawtooth', 0.45, 0)
    this.playTone(440, 0.08, 'sawtooth', 0.45, 0.075)
    this.playTone(660, 0.2, 'triangle', 0.55, 0.15)
  }

  playPeBoxTick(step = 0) {
    const freq = Math.min(1260, 520 + step * 34)
    this.playTone(freq, 0.055, 'triangle', 0.52)
  }

  playNeBoxTick() {
    this.playTone(175, 0.065, 'sawtooth', 0.46)
    this.playTone(138, 0.05, 'square', 0.38, 0.025)
  }

  playWorkResult(outcome: WorkOutcome) {
    if (outcome === 'GOOD') {
      this.playTone(587.33, 0.08, 'triangle', 0.52, 0)
      this.playTone(739.99, 0.08, 'triangle', 0.52, 0.07)
      this.playTone(1174.66, 0.2, 'triangle', 0.58, 0.14)
    } else if (outcome === 'NORMAL') {
      this.playTone(440, 0.09, 'triangle', 0.48, 0)
      this.playTone(554.37, 0.14, 'triangle', 0.48, 0.09)
    } else {
      this.playTone(233, 0.12, 'sawtooth', 0.5, 0)
      this.playTone(155, 0.24, 'sawtooth', 0.56, 0.11)
    }
  }

  playOrdealAlert() {
    this.playTone(196, 0.2, 'sawtooth', 0.5, 0)
    this.playTone(146.8, 0.22, 'sawtooth', 0.5, 0.2)
  }

  playCopySuccess() {
    this.playTone(740, 0.05, 'triangle', 0.48, 0)
    this.playTone(1046.5, 0.09, 'triangle', 0.54, 0.05)
  }

  playTextBlip() {
    const jitter = (Math.random() - 0.5) * 44
    this.playTone(620 + jitter, 0.024, 'triangle', 0.3)
  }

  playSlash() {
    this.playTone(540, 0.06, 'sawtooth', 0.48, 0)
    this.playTone(260, 0.09, 'sawtooth', 0.54, 0.03)
    this.playTone(130, 0.11, 'square', 0.44, 0.065)
  }

  playBounce() {
    this.playTone(165, 0.07, 'triangle', 0.5, 0)
    this.playTone(235, 0.055, 'sine', 0.36, 0.055)
  }

  playCrossbowShot() {
    this.playTone(680, 0.035, 'sawtooth', 0.46, 0)
    this.playTone(320, 0.075, 'triangle', 0.52, 0.02)
    this.playTone(940, 0.045, 'sine', 0.34, 0.012)
  }

  playOrdealWarp() {
    this.playTone(220, 0.08, 'sine', 0.4, 0)
    this.playTone(410, 0.09, 'triangle', 0.36, 0.045)
  }

  /** Crunchy Lobotomy Corp Mood-Down WARNING glitch + brief klaxon burst */
  playWarningGlitch() {
    const bus = this.getAudioBus()
    if (!bus) return

    this.playTone(880, 0.07, 'sawtooth', 0.54, 0)
    this.playTone(220, 0.11, 'square', 0.58, 0.05)
    this.playTone(640, 0.08, 'sawtooth', 0.52, 0.16)
    this.playTone(185, 0.16, 'sawtooth', 0.6, 0.24)
    this.playTone(520, 0.07, 'square', 0.5, 0.44)
    this.playTone(146, 0.24, 'sawtooth', 0.58, 0.52)

    try {
      const { ctx, out } = bus
      const dur = 0.42
      const sampleCount = Math.floor(ctx.sampleRate * dur)
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < sampleCount; i++) {
        const gate = Math.sin((i / sampleCount) * Math.PI * 14) > -0.2 ? 1 : 0.15
        data[i] = (Math.random() * 2 - 1) * gate
      }
      const src = ctx.createBufferSource()
      src.buffer = buffer

      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 1450
      filter.Q.value = 1.4

      const gain = ctx.createGain()
      const now = ctx.currentTime
      gain.gain.setValueAtTime(0.001, now)
      gain.gain.linearRampToValueAtTime(0.65, now + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur)

      src.connect(filter)
      filter.connect(gain)
      gain.connect(out)
      src.start(now)
      src.stop(now + dur + 0.02)
    } catch {
      // ignore audio context errors
    }
  }
}

export const soundEngine = new FacilitySoundEngine()
