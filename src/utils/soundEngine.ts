import {
  AUDIO_MIX_MAX,
  AUDIO_MIX_MIN,
  DEFAULT_AUDIO_MIX,
  type AudioMixConfig,
  type AudioMixKey,
  type CharacterVoiceTone,
} from '../data/portfolioData'
import { assetUrl } from './assetUrl'

export type WorkOutcome = 'GOOD' | 'NORMAL' | 'BAD'
export type BgmTrackId = 'neutral' | 'ordeal'
export type CharacterVoiceId = 'angela' | 'laverne'

export const DEFAULT_MASTER_VOLUME = DEFAULT_AUDIO_MIX.master

export type MixChannelKey =
  | 'bgm_neutral'
  | 'bgm_warning'
  | 'ui_clicks'
  | 'sfx_hover'
  | 'sfx_click'
  | 'sfx_glass'
  | 'sfx_warning_click'
  | 'sfx_all_die'
  | 'sfx_dont_touch_me'
  | 'sfx_tv_static'
  | 'angela_voice_vol'
  | 'laverne_voice_vol'

export interface VoiceSyllableContext {
  char?: string
  vowel?: 'a' | 'e' | 'i' | 'o' | 'u'
  questionLift?: number
  exclamationPunch?: number
  isConsonantBurst?: boolean
}

const GAIN_CHANNELS = new Set<string>([
  'bgm_neutral',
  'bgm_warning',
  'ui_clicks',
  'sfx_hover',
  'sfx_click',
  'sfx_glass',
  'sfx_warning_click',
  'sfx_all_die',
  'sfx_dont_touch_me',
  'sfx_tv_static',
  'angela_voice_vol',
  'laverne_voice_vol',
])

function isGainChannel(key: AudioMixKey): key is MixChannelKey {
  return GAIN_CHANNELS.has(key)
}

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

const AUDIO_CACHE_BUST = 'v4'
const HOVER_DEBOUNCE_MS = 45
const CLICK_DEDUPE_MS = 35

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

function isSpeakableChar(ch?: string): boolean {
  if (!ch) return false
  return /[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/.test(ch)
}

type VowelKey = 'a' | 'e' | 'i' | 'o' | 'u'

/** Classic F1 / F2 vocal-tract vowel formant frequencies tuned for cute Animalese speech */
const VOWEL_FORMANTS: Record<VowelKey, { f1: number; f2: number }> = {
  a: { f1: 820, f2: 1380 },
  e: { f1: 560, f2: 2150 },
  i: { f1: 360, f2: 2550 },
  o: { f1: 540, f2: 960 },
  u: { f1: 370, f2: 880 },
}

const VOWEL_LIST: readonly VowelKey[] = ['a', 'e', 'i', 'o', 'u']
const BASE_ANIMALESE_HZ = 310

function charToDirectVowel(ch: string): VowelKey | null {
  const lower = ch.toLowerCase()
  if (lower === 'a') return 'a'
  if (lower === 'e') return 'e'
  if (lower === 'i' || lower === 'y') return 'i'
  if (lower === 'o') return 'o'
  if (lower === 'u' || lower === 'w') return 'u'
  return null
}

/**
 * Extracts Animalese phonetic & punctuation context for character `index` inside `fullText`:
 * - Maps vowels A/E/I/O/U directly to their formant target; consonants co-articulate toward
 *   the next vowel in the word (or a deterministic vowel hash).
 * - Detects upcoming `?` (for rising question inflection) and `!` (for energetic punch).
 */
export function extractAnimaleseContext(fullText: string, index: number): VoiceSyllableContext {
  const ch = fullText[index] ?? ''
  let vowel: VowelKey | null = charToDirectVowel(ch)

  if (!vowel) {
    // Look ahead within the same word (up to 3 chars) so consonants blend into their syllable vowel
    for (let k = 1; k <= 3 && index + k < fullText.length; k++) {
      const ahead = fullText[index + k]
      if (!ahead || /\s/.test(ahead)) break
      const v = charToDirectVowel(ahead)
      if (v) {
        vowel = v
        break
      }
    }
  }
  if (!vowel) {
    vowel = VOWEL_LIST[(ch.charCodeAt(0) || 0) % VOWEL_LIST.length]
  }

  // Scan ahead to end of current sentence/clause to detect `?` lift or `!` punch
  let speakableRemaining = 0
  let endPunct: '?' | '!' | null = null
  for (let i = index + 1; i < fullText.length; i++) {
    const c = fullText[i]
    if (c === '?' || c === '!') {
      endPunct = c
      break
    }
    if (c === '.' || c === '…' || c === '\n') {
      break
    }
    if (isSpeakableChar(c)) {
      speakableRemaining += 1
    }
  }

  const questionLift =
    endPunct === '?' && speakableRemaining <= 4 ? (5 - speakableRemaining) / 5 : 0
  const exclamationPunch =
    endPunct === '!' ? (speakableRemaining <= 4 ? 1 : 0.45) : 0
  const isConsonantBurst = /[sxzfthpkc]/i.test(ch)

  return {
    char: ch,
    vowel,
    questionLift,
    exclamationPunch,
    isConsonantBurst,
  }
}

/**
 * Unified Facility Audio Manager:
 * - HTML5 Audio BGM manager for `Neutral 01` and `First Warning` (0–100%).
 * - Web Audio API `AudioContext` + `AudioBufferSourceNode` + `GainNode` pipeline
 *   for ALL `.mp3` SFX including `hover.mp3` & `click.mp3` (0%–300% boost).
 * - Expressive Animalese vowel-formant synthesizer for Angela and Laverne
 *   (Pitch Shift ±12st, Intonation ±1.0, Pitch Variation 0–100%, 4 Voice Tones, 0–300% vol).
 * - Web Audio API synthesized PE/NE-Box ticks & alert cues routed through `uiGainNode`.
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

  // Dedicated Admin Mixer preview voice & voice-sample timers (isolated from public BGM/mute)
  private activePreviewVoice: ActiveVoice | null = null
  private previewVoiceTimers: number[] = []
  private previewSessionToken = 0
  private previewGlassIndex = 0
  private previewWarningIndex = 0

  // Debounce / dedupe timestamps for crisp UI hover & click SFX
  private lastHoverAt = 0
  private lastClickAt = 0
  private lastExplicitSfxAt = 0

  private isMuted = false
  private isDayActive = false
  private isOrdealActive = false
  private currentTrack: BgmTrackId = 'neutral'
  private masterVolume = DEFAULT_AUDIO_MIX.master
  private mix: AudioMixConfig = { ...DEFAULT_AUDIO_MIX }
  private retryUnlockBound = false

  /** Effective GainNode gain (0.0 – 3.0) for Web Audio SFX, UI & Voice channels */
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
      if (isGainChannel(voice.channel)) {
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
      master: clampRange(nextMix.master ?? this.mix.master, AUDIO_MIX_MIN.master, AUDIO_MIX_MAX.master),
      bgm_neutral: clampRange(
        nextMix.bgm_neutral ?? this.mix.bgm_neutral,
        AUDIO_MIX_MIN.bgm_neutral,
        AUDIO_MIX_MAX.bgm_neutral,
      ),
      bgm_warning: clampRange(
        nextMix.bgm_warning ?? this.mix.bgm_warning,
        AUDIO_MIX_MIN.bgm_warning,
        AUDIO_MIX_MAX.bgm_warning,
      ),
      ui_clicks: clampRange(
        nextMix.ui_clicks ?? this.mix.ui_clicks,
        AUDIO_MIX_MIN.ui_clicks,
        AUDIO_MIX_MAX.ui_clicks,
      ),
      sfx_hover: clampRange(
        nextMix.sfx_hover ?? this.mix.sfx_hover,
        AUDIO_MIX_MIN.sfx_hover,
        AUDIO_MIX_MAX.sfx_hover,
      ),
      sfx_click: clampRange(
        nextMix.sfx_click ?? this.mix.sfx_click,
        AUDIO_MIX_MIN.sfx_click,
        AUDIO_MIX_MAX.sfx_click,
      ),
      sfx_glass: clampRange(
        nextMix.sfx_glass ?? this.mix.sfx_glass,
        AUDIO_MIX_MIN.sfx_glass,
        AUDIO_MIX_MAX.sfx_glass,
      ),
      sfx_warning_click: clampRange(
        nextMix.sfx_warning_click ?? this.mix.sfx_warning_click,
        AUDIO_MIX_MIN.sfx_warning_click,
        AUDIO_MIX_MAX.sfx_warning_click,
      ),
      sfx_all_die: clampRange(
        nextMix.sfx_all_die ?? this.mix.sfx_all_die,
        AUDIO_MIX_MIN.sfx_all_die,
        AUDIO_MIX_MAX.sfx_all_die,
      ),
      sfx_dont_touch_me: clampRange(
        nextMix.sfx_dont_touch_me ?? this.mix.sfx_dont_touch_me,
        AUDIO_MIX_MIN.sfx_dont_touch_me,
        AUDIO_MIX_MAX.sfx_dont_touch_me,
      ),
      sfx_tv_static: clampRange(
        nextMix.sfx_tv_static ?? this.mix.sfx_tv_static,
        AUDIO_MIX_MIN.sfx_tv_static,
        AUDIO_MIX_MAX.sfx_tv_static,
      ),
      angela_voice_pitch_shift: clampRange(
        nextMix.angela_voice_pitch_shift ?? this.mix.angela_voice_pitch_shift,
        AUDIO_MIX_MIN.angela_voice_pitch_shift,
        AUDIO_MIX_MAX.angela_voice_pitch_shift,
      ),
      angela_voice_intonation: clampRange(
        nextMix.angela_voice_intonation ?? this.mix.angela_voice_intonation,
        AUDIO_MIX_MIN.angela_voice_intonation,
        AUDIO_MIX_MAX.angela_voice_intonation,
      ),
      angela_voice_variation: clampRange(
        nextMix.angela_voice_variation ?? this.mix.angela_voice_variation,
        AUDIO_MIX_MIN.angela_voice_variation,
        AUDIO_MIX_MAX.angela_voice_variation,
      ),
      angela_voice_vol: clampRange(
        nextMix.angela_voice_vol ?? this.mix.angela_voice_vol,
        AUDIO_MIX_MIN.angela_voice_vol,
        AUDIO_MIX_MAX.angela_voice_vol,
      ),
      angela_voice_tone: nextMix.angela_voice_tone ?? this.mix.angela_voice_tone,
      laverne_voice_pitch_shift: clampRange(
        nextMix.laverne_voice_pitch_shift ?? this.mix.laverne_voice_pitch_shift,
        AUDIO_MIX_MIN.laverne_voice_pitch_shift,
        AUDIO_MIX_MAX.laverne_voice_pitch_shift,
      ),
      laverne_voice_intonation: clampRange(
        nextMix.laverne_voice_intonation ?? this.mix.laverne_voice_intonation,
        AUDIO_MIX_MIN.laverne_voice_intonation,
        AUDIO_MIX_MAX.laverne_voice_intonation,
      ),
      laverne_voice_variation: clampRange(
        nextMix.laverne_voice_variation ?? this.mix.laverne_voice_variation,
        AUDIO_MIX_MIN.laverne_voice_variation,
        AUDIO_MIX_MAX.laverne_voice_variation,
      ),
      laverne_voice_vol: clampRange(
        nextMix.laverne_voice_vol ?? this.mix.laverne_voice_vol,
        AUDIO_MIX_MIN.laverne_voice_vol,
        AUDIO_MIX_MAX.laverne_voice_vol,
      ),
      laverne_voice_tone: nextMix.laverne_voice_tone ?? this.mix.laverne_voice_tone,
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
    this.lastExplicitSfxAt = typeof performance !== 'undefined' ? performance.now() : Date.now()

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
    for (const timerId of this.previewVoiceTimers) {
      window.clearTimeout(timerId)
    }
    this.previewVoiceTimers = []
    if (this.activePreviewVoice) {
      this.activePreviewVoice.stop()
      this.activePreviewVoice = null
    }
  }

  updatePreviewMix(draftMix: AudioMixConfig) {
    if (!this.activePreviewVoice) return
    const key = this.activePreviewVoice.channel
    if (key === 'master') {
      this.activePreviewVoice.setGain(draftMix.master * draftMix.bgm_neutral)
      return
    }
    if (!isGainChannel(key)) return
    this.activePreviewVoice.setGain(draftMix.master * draftMix[key])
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
              { freq: 520, dur: 0.055, type: 'triangle', gain: 0.52, delay: 0 },
              { freq: 650, dur: 0.055, type: 'triangle', gain: 0.52, delay: 0.09 },
              { freq: 780, dur: 0.055, type: 'triangle', gain: 0.52, delay: 0.18 },
              { freq: 920, dur: 0.065, type: 'triangle', gain: 0.54, delay: 0.27 },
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

  private getVoiceProfile(
    character: CharacterVoiceId,
    sourceMix: AudioMixConfig = this.mix,
  ): {
    pitchShift: number
    intonation: number
    variation: number
    vol: number
    tone: CharacterVoiceTone
  } {
    if (character === 'angela') {
      return {
        pitchShift: sourceMix.angela_voice_pitch_shift,
        intonation: sourceMix.angela_voice_intonation,
        variation: sourceMix.angela_voice_variation,
        vol: sourceMix.angela_voice_vol,
        tone: sourceMix.angela_voice_tone,
      }
    }
    return {
      pitchShift: sourceMix.laverne_voice_pitch_shift,
      intonation: sourceMix.laverne_voice_intonation,
      variation: sourceMix.laverne_voice_variation,
      vol: sourceMix.laverne_voice_vol,
      tone: sourceMix.laverne_voice_tone,
    }
  }

  /**
   * Expressive Web Audio Animalese Synthesizer:
   * - Musical semitone pitch shift: `BASE_ANIMALESE_HZ * 2 ** (pitchShift / 12)`
   * - Pitch Variation (`0..1`): `0%` = deadpan monotone, `100%` = lively Animal Crossing chatter
   * - Intonation (`-1..+1`): smooth syllable pitch glide + automatic `?` lift & `!` punch
   * - Vowel-formant parallel bandpass filter bank (`F1` + `F2` for A/E/I/O/U) + 4 Voice Tones
   */
  private synthesizeAnimaleseSyllable(
    profile: {
      pitchShift: number
      intonation: number
      variation: number
      tone: CharacterVoiceTone
    },
    effectiveGain: number,
    context: VoiceSyllableContext = {},
  ) {
    const gainValue = clampBoost(effectiveGain)
    if (gainValue <= 0) return
    const ctx = this.ensureRawContext()
    if (!ctx) return

    try {
      const now = ctx.currentTime
      const pitchShift = clampRange(profile.pitchShift, -12, 12)
      const intonation = clampRange(profile.intonation, -1, 1)
      const variation = clamp01(profile.variation)
      const vowel = context.vowel ?? 'a'
      const questionLift = clamp01(context.questionLift ?? 0)
      const exclamationPunch = clamp01(context.exclamationPunch ?? 0)

      // 1) Musical base pitch via 2 ** (pitchShift / 12)
      const baseFreq = BASE_ANIMALESE_HZ * Math.pow(2, pitchShift / 12)

      // 2) Pitch Variation (0% = robotic monotone, 100% = expressive Animalese bounce)
      const randUnit = Math.random() * 2 - 1 // -1..+1
      const letterBias = context.char ? ((context.char.charCodeAt(0) % 7) - 3) / 3 : 0
      const varSemitones = variation * (randUnit * 2.8 + letterBias * 1.1)
      const startFreq = clampRange(baseFreq * Math.pow(2, varSemitones / 12), 85, 1600)

      // 3) Intonation glide (-1..+1) + automatic `?` rising inflection + `!` energetic flick
      const glideSemitones =
        intonation * 4.5 + questionLift * 4.2 + (exclamationPunch > 0.7 ? 1.7 : 0)
      const endFreq = clampRange(startFreq * Math.pow(2, glideSemitones / 12), 80, 1850)

      // Output bus (with exclamation punch boost)
      const out = this.getSfxOutputNode(ctx)
      const bus = ctx.createGain()
      bus.gain.value = clampBoost(gainValue * (1 + exclamationPunch * 0.22))
      bus.connect(out)

      // 4) Parallel Vowel-Formant Bandpass Filter Bank (F1 + F2) + warm lowpass polish
      const formants = VOWEL_FORMANTS[vowel]
      const tractScale =
        Math.pow(2, pitchShift / 36) * (profile.tone === 'raspy_gremlin' ? 1.12 : 1.0)
      const f1Freq = clampRange(formants.f1 * tractScale, 240, 1500)
      const f2Freq = clampRange(formants.f2 * tractScale, 680, 3600)

      const toneCfg: Record<
        CharacterVoiceTone,
        { dur: number; q1: number; q2: number; lp: number; f1Gain: number; f2Gain: number; bodyGain: number }
      > = {
        formant: { dur: 0.06, q1: 4.8, q2: 5.8, lp: 4200, f1Gain: 0.95, f2Gain: 0.65, bodyGain: 0.22 },
        soft_synth: { dur: 0.064, q1: 2.8, q2: 3.4, lp: 3100, f1Gain: 0.75, f2Gain: 0.45, bodyGain: 0.36 },
        crisp_retro: { dur: 0.048, q1: 3.8, q2: 4.6, lp: 4800, f1Gain: 0.8, f2Gain: 0.6, bodyGain: 0.25 },
        raspy_gremlin: { dur: 0.056, q1: 5.0, q2: 6.0, lp: 4600, f1Gain: 0.92, f2Gain: 0.72, bodyGain: 0.18 },
      }
      const cfg = toneCfg[profile.tone] ?? toneCfg.formant
      const dur = cfg.dur

      const lpPolish = ctx.createBiquadFilter()
      lpPolish.type = 'lowpass'
      lpPolish.frequency.setValueAtTime(cfg.lp, now)
      lpPolish.Q.setValueAtTime(0.7, now)
      lpPolish.connect(bus)

      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, now)
      env.gain.exponentialRampToValueAtTime(0.58, now + 0.006)
      env.gain.exponentialRampToValueAtTime(0.46, now + dur * 0.55)
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      env.connect(lpPolish)

      const f1 = ctx.createBiquadFilter()
      f1.type = 'bandpass'
      f1.frequency.setValueAtTime(f1Freq, now)
      f1.Q.setValueAtTime(cfg.q1, now)
      const g1 = ctx.createGain()
      g1.gain.value = cfg.f1Gain
      f1.connect(g1)
      g1.connect(env)

      const f2 = ctx.createBiquadFilter()
      f2.type = 'bandpass'
      f2.frequency.setValueAtTime(f2Freq, now)
      f2.Q.setValueAtTime(cfg.q2, now)
      const g2 = ctx.createGain()
      g2.gain.value = cfg.f2Gain
      f2.connect(g2)
      g2.connect(env)

      const body = ctx.createBiquadFilter()
      body.type = 'lowpass'
      body.frequency.setValueAtTime(clampRange(startFreq * 2.2, 320, 1400), now)
      const gBody = ctx.createGain()
      gBody.gain.value = cfg.bodyGain
      body.connect(gBody)
      gBody.connect(env)

      // Source mixer node feeding F1, F2, and body in parallel
      const sourceMix = ctx.createGain()
      sourceMix.gain.value = 1
      sourceMix.connect(f1)
      sourceMix.connect(f2)
      sourceMix.connect(body)

      // 5) Vocal cord oscillators tailored per Voice Tone
      const addOsc = (type: OscillatorType, detuneCents: number, ratio: number, weight: number) => {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = type
        osc.detune.setValueAtTime(detuneCents, now)
        osc.frequency.setValueAtTime(startFreq * ratio, now)
        osc.frequency.exponentialRampToValueAtTime(endFreq * ratio, now + dur * 0.92)
        g.gain.value = weight
        osc.connect(g)
        g.connect(sourceMix)
        osc.start(now)
        osc.stop(now + dur + 0.014)
      }

      if (profile.tone === 'formant') {
        addOsc('sawtooth', 0, 1, 0.72)
        addOsc('triangle', 4, 1, 0.34)
      } else if (profile.tone === 'soft_synth') {
        addOsc('triangle', 0, 1, 0.72)
        addOsc('sine', 0, 2, 0.24)
      } else if (profile.tone === 'crisp_retro') {
        addOsc('square', 0, 1, 0.56)
        addOsc('triangle', -3, 1, 0.38)
      } else {
        // raspy_gremlin: dual detuned sawtooth grit + lively upper harmonic
        addOsc('sawtooth', -9, 1, 0.56)
        addOsc('sawtooth', 16, 1, 0.44)
        addOsc('triangle', 0, 1.5, 0.16)
      }

      // 6) Tiny 10ms airy consonant onset burst for plosives/sibilants (gives true speech snap)
      if (context.isConsonantBurst && profile.tone !== 'soft_synth') {
        const burstDur = 0.012
        const count = Math.max(32, Math.floor(ctx.sampleRate * burstDur))
        const noiseBuf = ctx.createBuffer(1, count, ctx.sampleRate)
        const data = noiseBuf.getChannelData(0)
        for (let i = 0; i < count; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / count)
        }
        const noiseSrc = ctx.createBufferSource()
        noiseSrc.buffer = noiseBuf
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 1900
        const ng = ctx.createGain()
        ng.gain.value = profile.tone === 'raspy_gremlin' ? 0.18 : 0.11
        noiseSrc.connect(hp)
        hp.connect(ng)
        ng.connect(bus)
        noiseSrc.start(now)
        noiseSrc.stop(now + burstDur + 0.004)
      }
    } catch {
      // ignore autoplay / Web Audio errors
    }
  }

  /**
   * Plays an expressive Animalese sample sentence preview for Angela or Laverne
   * using the live draft Pitch Shift, Intonation, Pitch Variation, Voice Tone & Volume.
   */
  previewCharacterVoice(
    character: CharacterVoiceId,
    draftMix: AudioMixConfig,
    customSampleText?: string,
    onEnded?: () => void,
  ): { label: string; looping: boolean } {
    this.stopPreview()
    const token = this.previewSessionToken
    const fallbackSample =
      character === 'angela'
        ? 'Welcome back, Manager! Are we ready for Day 01?'
        : 'Heheh! Wanna cause some chaos, Manager?!'
    const sample =
      customSampleText && customSampleText.trim().length > 0
        ? customSampleText.trim().slice(0, 120)
        : fallbackSample

    const profile = this.getVoiceProfile(character, draftMix)
    const effectiveGain = clampBoost(draftMix.master * profile.vol)

    let elapsedMs = 0
    for (let i = 0; i < sample.length; i++) {
      const ch = sample[i]
      if (!isSpeakableChar(ch)) {
        if (ch === ',' || ch === ';' || ch === ':') elapsedMs += 90
        else if (ch === '.' || ch === '!' || ch === '?' || ch === '…') elapsedMs += 130
        else elapsedMs += 42
        continue
      }
      const ctxInfo = extractAnimaleseContext(sample, i)
      const scheduledAt = elapsedMs
      const id = window.setTimeout(() => {
        if (this.previewSessionToken !== token) return
        this.synthesizeAnimaleseSyllable(profile, effectiveGain, ctxInfo)
      }, scheduledAt)
      this.previewVoiceTimers.push(id)
      elapsedMs += character === 'angela' ? 60 : 52
    }

    const doneId = window.setTimeout(() => {
      if (this.previewSessionToken !== token) return
      this.previewVoiceTimers = []
      onEnded?.()
    }, elapsedMs + 130)
    this.previewVoiceTimers.push(doneId)

    const shiftLabel = `${profile.pitchShift >= 0 ? '+' : ''}${profile.pitchShift.toFixed(1)} st`
    return {
      label:
        character === 'angela'
          ? `Angela Voice (${shiftLabel})`
          : `Laverne Voice (${shiftLabel})`,
      looping: false,
    }
  }

  previewAudioChannel(
    channel: AudioMixKey,
    draftMix: AudioMixConfig,
    onEnded?: () => void,
  ): { label: string; looping: boolean } {
    if (
      channel === 'angela_voice_pitch_shift' ||
      channel === 'angela_voice_intonation' ||
      channel === 'angela_voice_variation' ||
      channel === 'angela_voice_vol' ||
      channel === 'angela_voice_tone'
    ) {
      return this.previewCharacterVoice('angela', draftMix, undefined, onEnded)
    }
    if (
      channel === 'laverne_voice_pitch_shift' ||
      channel === 'laverne_voice_intonation' ||
      channel === 'laverne_voice_variation' ||
      channel === 'laverne_voice_vol' ||
      channel === 'laverne_voice_tone'
    ) {
      return this.previewCharacterVoice('laverne', draftMix, undefined, onEnded)
    }

    this.stopPreview()
    const token = this.previewSessionToken

    if (channel === 'master' || channel === 'ui_clicks') {
      const effectiveGain = clampBoost(draftMix.master * draftMix.ui_clicks)
      this.playPreviewUiBurst(effectiveGain, channel)
      return {
        label: channel === 'master' ? 'Master Chime' : 'PE-Box Ticks & Alerts',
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
      case 'sfx_hover':
        path = '/assets/audio/sfx/hover.mp3'
        label = 'hover.mp3'
        break
      case 'sfx_click':
        path = '/assets/audio/sfx/click.mp3'
        label = 'click.mp3'
        break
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
  // UI Hover (`hover.mp3`), UI Click (`click.mp3`) & Character Typewriter Voices
  // =========================================================================
  preloadUiSfx() {
    if (this.isMuted) return
    void this.loadSfxBuffer('/assets/audio/sfx/hover.mp3')
    void this.loadSfxBuffer('/assets/audio/sfx/click.mp3')
  }

  wasRecentExplicitSfx(windowMs = 65): boolean {
    if (typeof performance === 'undefined') return false
    return performance.now() - this.lastExplicitSfxAt < windowMs
  }

  playHover() {
    if (this.isMuted || this.masterVolume <= 0) return
    const gain = this.getChannelGain('sfx_hover')
    if (gain <= 0) return
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (now - this.lastHoverAt < HOVER_DEBOUNCE_MS) return
    this.lastHoverAt = now

    this.playWebAudioSfx({
      path: '/assets/audio/sfx/hover.mp3',
      channel: 'sfx_hover',
      initialGain: gain,
      loop: false,
      isPreview: false,
    })
  }

  playClick() {
    if (this.isMuted || this.masterVolume <= 0) return
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (now - this.lastClickAt < CLICK_DEDUPE_MS) return
    this.lastClickAt = now
    this.lastExplicitSfxAt = now

    const gain = this.getChannelGain('sfx_click')
    if (gain <= 0) return

    this.playWebAudioSfx({
      path: '/assets/audio/sfx/click.mp3',
      channel: 'sfx_click',
      initialGain: gain,
      loop: false,
      isPreview: false,
    })
  }

  playCharacterVoiceBlip(
    character: CharacterVoiceId,
    input?: string | VoiceSyllableContext,
  ) {
    if (this.isMuted || this.masterVolume <= 0) return
    const context: VoiceSyllableContext =
      typeof input === 'string'
        ? extractAnimaleseContext(input, 0)
        : (input ?? { vowel: 'a' })
    if (context.char !== undefined && !isSpeakableChar(context.char)) return

    const profile = this.getVoiceProfile(character)
    const volKey: MixChannelKey =
      character === 'angela' ? 'angela_voice_vol' : 'laverne_voice_vol'
    const effectiveGain = this.getChannelGain(volKey)
    if (effectiveGain <= 0) return

    this.synthesizeAnimaleseSyllable(profile, effectiveGain, context)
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

  playToggle(active: boolean) {
    this.lastExplicitSfxAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
    this.playTone(active ? 540 : 420, 0.048, 'triangle', 0.52)
    this.playTone(active ? 840 : 310, 0.058, 'triangle', 0.46, 0.045)
  }

  playBootReady() {
    this.playTone(440, 0.07, 'square', 0.42, 0)
    this.playTone(660, 0.09, 'square', 0.42, 0.07)
  }

  playStartDay() {
    this.lastExplicitSfxAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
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
    this.lastExplicitSfxAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
    this.playTone(740, 0.05, 'triangle', 0.48, 0)
    this.playTone(1046.5, 0.09, 'triangle', 0.54, 0.05)
  }

  playTextBlip() {
    this.playCharacterVoiceBlip('angela')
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
