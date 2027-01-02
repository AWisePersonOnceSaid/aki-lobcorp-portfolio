import { assetUrl } from './assetUrl'

export type WorkOutcome = 'GOOD' | 'NORMAL' | 'BAD'
export type BgmTrackId = 'neutral' | 'ordeal'

export const DEFAULT_MASTER_VOLUME = 0.25

/**
 * Per-category relative gain multipliers applied against `masterVolume`.
 * All MP3 assets are normalized to ~-18 LUFS so these multipliers keep BGM,
 * impact/voice SFX, static noise, and synthesized UI blips cleanly balanced.
 */
export const AUDIO_CATEGORY_GAINS = {
  bgm: 0.65,
  sfx: 0.75,
  tvStatic: 0.45,
  ui: 0.35,
} as const

export type AudioCategory = keyof typeof AUDIO_CATEGORY_GAINS

type DtmSfxKind =
  | 'glass1'
  | 'glass2'
  | 'glass3'
  | 'dontTouchMe'
  | 'tvStatic'
  | 'allAgentDies'
  | 'warningClick1'
  | 'warningClick2'

interface DtmAudioEntry {
  audio: HTMLAudioElement
  category: 'sfx' | 'tvStatic'
}

/**
 * Unified Facility Audio Manager:
 * Routes EVERY sound in the portfolio—HTML5 BGM (`Neutral 01`, `First Warning`),
 * Don't Touch Me `.mp3` SFX (`BrokenGlassEffect1/2/3`, `Warningclick1/2`,
 * `AllAgentDies`, `DontTouchMe`, `TVstatic`), and synthesized Web Audio API
 * clicks, PE/NE-Box ticks, and Angela typewriter blips—through one shared
 * `masterVolume` + `isMuted` bus with per-category gain multipliers.
 */
class FacilitySoundEngine {
  private ctx: AudioContext | null = null
  private uiGainNode: GainNode | null = null
  private neutralTrack: HTMLAudioElement | null = null
  private ordealTrack: HTMLAudioElement | null = null
  private fadeRafs = new Map<HTMLAudioElement, number>()
  private dtmAudios = new Map<string, DtmAudioEntry>()

  private isMuted = false
  private isDayActive = false
  private isOrdealActive = false
  private currentTrack: BgmTrackId = 'neutral'
  private masterVolume = DEFAULT_MASTER_VOLUME
  private retryUnlockBound = false

  private getCategoryVolume(category: AudioCategory): number {
    if (this.isMuted) return 0
    return Math.max(0, Math.min(1, this.masterVolume * AUDIO_CATEGORY_GAINS[category]))
  }

  private getTargetBgmVolume(): number {
    return this.getCategoryVolume('bgm')
  }

  private syncUiGainNode() {
    if (!this.ctx || !this.uiGainNode) return
    const target = this.getCategoryVolume('ui')
    try {
      this.uiGainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.012)
    } catch {
      this.uiGainNode.gain.value = target
    }
  }

  private syncActiveDtmVolumes() {
    for (const entry of this.dtmAudios.values()) {
      try {
        if (!entry.audio.paused) {
          entry.audio.volume = this.getCategoryVolume(entry.category)
        }
      } catch {
        // ignore audio volume sync errors
      }
    }
  }

  private ensureTracks() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return
    if (!this.neutralTrack) {
      const a = new Audio(assetUrl('/assets/audio/neutral_01.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = this.getTargetBgmVolume()
      this.neutralTrack = a
    }
    if (!this.ordealTrack) {
      const a = new Audio(assetUrl('/assets/audio/first_warning.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = this.getTargetBgmVolume()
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
    const clampedTarget = Math.max(0, Math.min(1, targetVol))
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
      audio.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * eased))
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
          active.volume = this.getTargetBgmVolume()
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

  getMasterVolume(): number {
    return this.masterVolume
  }

  setMasterVolume(nextVolume: number) {
    this.masterVolume = Math.max(0, Math.min(1, nextVolume))
    this.ensureTracks()
    this.syncUiGainNode()
    this.syncActiveDtmVolumes()

    if (this.isMuted || !this.isDayActive) return
    const active = this.currentTrack === 'ordeal' ? this.ordealTrack : this.neutralTrack
    if (active) {
      this.cancelFade(active)
      active.volume = this.getTargetBgmVolume()
    }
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

    const targetVol = this.getTargetBgmVolume()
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

    const targetVol = this.getTargetBgmVolume()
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

    const targetVol = this.getTargetBgmVolume()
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
      const targetVol = this.getTargetBgmVolume()
      this.neutralTrack.muted = false
      this.neutralTrack.volume = Math.min(targetVol, Math.max(targetVol * 0.15, this.neutralTrack.volume))
      this.safePlay(this.neutralTrack)
      this.fadeTo(this.neutralTrack, targetVol, 1650)
    }
  }

  private getOrCreateDtmAudio(
    key: string,
    path: string,
    category: 'sfx' | 'tvStatic',
    loop = false,
  ): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
    let entry = this.dtmAudios.get(key)
    if (!entry) {
      const el = new Audio(assetUrl(path))
      el.preload = 'auto'
      el.loop = loop
      entry = { audio: el, category }
      this.dtmAudios.set(key, entry)
    }
    return entry.audio
  }

  playDontTouchSfx(kind: DtmSfxKind) {
    if (this.isMuted || this.masterVolume <= 0) return
    const map: Record<DtmSfxKind, { path: string; category: 'sfx' | 'tvStatic'; loop: boolean }> = {
      glass1: { path: '/assets/audio/sfx/BrokenGlassEffect1.mp3', category: 'sfx', loop: false },
      glass2: { path: '/assets/audio/sfx/BrokenGlassEffect2.mp3', category: 'sfx', loop: false },
      glass3: { path: '/assets/audio/sfx/BrokenGlassEffect3.mp3', category: 'sfx', loop: false },
      dontTouchMe: { path: '/assets/audio/sfx/DontTouchMe.mp3', category: 'sfx', loop: false },
      tvStatic: { path: '/assets/audio/sfx/TVstatic.mp3', category: 'tvStatic', loop: true },
      allAgentDies: { path: '/assets/audio/sfx/AllAgentDies.mp3', category: 'sfx', loop: false },
      warningClick1: { path: '/assets/audio/sfx/Warningclick1.mp3', category: 'sfx', loop: false },
      warningClick2: { path: '/assets/audio/sfx/Warningclick2.mp3', category: 'sfx', loop: false },
    }
    const spec = map[kind]
    const audio = this.getOrCreateDtmAudio(kind, spec.path, spec.category, spec.loop)
    if (!audio) return
    try {
      audio.muted = false
      audio.volume = this.getCategoryVolume(spec.category)
      audio.currentTime = 0
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {})
      }
    } catch {
      // ignore playback restrictions
    }
  }

  /** Silently unlock/prime an audio element inside a user click gesture so delayed playback never gets blocked */
  primeDontTouchSfx(kind: 'tvStatic') {
    if (this.isMuted) return
    const audio = this.getOrCreateDtmAudio(kind, '/assets/audio/sfx/TVstatic.mp3', 'tvStatic', true)
    if (!audio) return
    try {
      audio.muted = true
      audio.volume = 0
      const p = audio.play()
      if (p && typeof p.then === 'function') {
        p.then(() => {
          audio.pause()
          audio.currentTime = 0
          audio.muted = false
        }).catch(() => {
          audio.muted = false
        })
      } else {
        audio.pause()
        audio.currentTime = 0
        audio.muted = false
      }
    } catch {
      audio.muted = false
    }
  }

  /**
   * Play `DontTouchMe.mp3` (~4.96s) and invoke `onEnded` strictly once the audio finishes
   * (via the HTMLAudioElement `ended` event), with a safe fallback timer so muted mode or
   * playback errors never desync or hang the cutscene. Returns a cancel cleanup function.
   */
  playDontTouchVoice(onEnded: () => void): () => void {
    let finished = false
    let fallbackTimer: number | null = null
    let attachedAudio: HTMLAudioElement | null = null

    const finishOnce = () => {
      if (finished) return
      finished = true
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
        fallbackTimer = null
      }
      if (attachedAudio) {
        attachedAudio.removeEventListener('ended', handleEnded)
        attachedAudio.removeEventListener('error', handleError)
      }
      onEnded()
    }

    const handleEnded = () => {
      finishOnce()
    }

    const handleError = () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
      }
      fallbackTimer = window.setTimeout(finishOnce, 1800)
    }

    if (
      this.isMuted ||
      this.masterVolume <= 0 ||
      typeof window === 'undefined' ||
      typeof Audio === 'undefined'
    ) {
      // Muted fallback: hold Stage 3 shattered screen for a dramatic beat (~2.2s) before blackout
      fallbackTimer = window.setTimeout(finishOnce, 2200)
      return () => {
        finished = true
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer)
          fallbackTimer = null
        }
      }
    }

    const audio = this.getOrCreateDtmAudio(
      'dontTouchMe',
      '/assets/audio/sfx/DontTouchMe.mp3',
      'sfx',
      false,
    )
    if (!audio) {
      fallbackTimer = window.setTimeout(finishOnce, 2200)
      return () => {
        finished = true
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer)
          fallbackTimer = null
        }
      }
    }

    attachedAudio = audio
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('error', handleError)

    // Safe fallback cap slightly above actual 4.96s file duration so `ended` always wins when playing normally
    const safeCapMs =
      Number.isFinite(audio.duration) && audio.duration > 0.5
        ? Math.ceil(audio.duration * 1000) + 450
        : 5450
    fallbackTimer = window.setTimeout(finishOnce, safeCapMs)

    try {
      audio.muted = false
      audio.volume = this.getCategoryVolume('sfx')
      audio.currentTime = 0
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (!finished && fallbackTimer !== null) {
            window.clearTimeout(fallbackTimer)
            fallbackTimer = window.setTimeout(finishOnce, 2200)
          }
        })
      }
    } catch {
      if (!finished && fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
        fallbackTimer = window.setTimeout(finishOnce, 2200)
      }
    }

    return () => {
      finished = true
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
        fallbackTimer = null
      }
      if (attachedAudio) {
        attachedAudio.removeEventListener('ended', handleEnded)
        attachedAudio.removeEventListener('error', handleError)
      }
    }
  }

  stopDontTouchSfx() {
    for (const entry of this.dtmAudios.values()) {
      try {
        entry.audio.pause()
        entry.audio.currentTime = 0
      } catch {
        // ignore
      }
    }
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

    const targetVol = this.getTargetBgmVolume()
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
  // Web Audio API Synthesized Industrial SFX (routed through uiGainNode)
  // =========================================================================
  private getAudioBus(): { ctx: AudioContext; out: GainNode } | null {
    if (typeof window === 'undefined' || this.isMuted || this.masterVolume <= 0) return null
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
    if (!this.uiGainNode) {
      this.uiGainNode = this.ctx.createGain()
      this.uiGainNode.gain.value = this.getCategoryVolume('ui')
      this.uiGainNode.connect(this.ctx.destination)
    } else {
      this.uiGainNode.gain.value = this.getCategoryVolume('ui')
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return { ctx: this.ctx, out: this.uiGainNode }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'square',
    relativeGain = 0.28,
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
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, relativeGain), now + 0.007)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

      osc.connect(gain)
      gain.connect(out)

      osc.start(now)
      osc.stop(now + durationSec + 0.01)
    } catch {
      // Ignore audio errors when blocked by autoplay policy
    }
  }

  playClick() {
    this.playTone(720, 0.04, 'square', 0.22)
  }

  playToggle(active: boolean) {
    this.playTone(active ? 540 : 420, 0.045, 'triangle', 0.28)
    this.playTone(active ? 820 : 310, 0.055, 'triangle', 0.24, 0.045)
  }

  playBootReady() {
    this.playTone(440, 0.07, 'square', 0.2, 0)
    this.playTone(660, 0.09, 'square', 0.2, 0.07)
  }

  playStartDay() {
    this.playTone(330, 0.08, 'sawtooth', 0.26, 0)
    this.playTone(440, 0.08, 'sawtooth', 0.26, 0.075)
    this.playTone(660, 0.2, 'triangle', 0.36, 0.15)
  }

  playPeBoxTick(step = 0) {
    const freq = Math.min(1260, 520 + step * 34)
    this.playTone(freq, 0.055, 'triangle', 0.28)
  }

  playNeBoxTick() {
    this.playTone(175, 0.065, 'sawtooth', 0.24)
    this.playTone(138, 0.05, 'square', 0.18, 0.025)
  }

  playWorkResult(outcome: WorkOutcome) {
    if (outcome === 'GOOD') {
      this.playTone(587.33, 0.08, 'triangle', 0.34, 0)
      this.playTone(739.99, 0.08, 'triangle', 0.34, 0.07)
      this.playTone(1174.66, 0.2, 'triangle', 0.38, 0.14)
    } else if (outcome === 'NORMAL') {
      this.playTone(440, 0.09, 'triangle', 0.3, 0)
      this.playTone(554.37, 0.14, 'triangle', 0.3, 0.09)
    } else {
      this.playTone(233, 0.12, 'sawtooth', 0.34, 0)
      this.playTone(155, 0.24, 'sawtooth', 0.38, 0.11)
    }
  }

  playOrdealAlert() {
    this.playTone(196, 0.2, 'sawtooth', 0.32, 0)
    this.playTone(146.8, 0.22, 'sawtooth', 0.32, 0.2)
  }

  playCopySuccess() {
    this.playTone(740, 0.05, 'triangle', 0.26, 0)
    this.playTone(1046.5, 0.09, 'triangle', 0.32, 0.05)
  }

  playTextBlip() {
    // Soft, gentle visual-novel dialogue blip with tiny natural pitch variation
    const jitter = (Math.random() - 0.5) * 44
    this.playTone(620 + jitter, 0.024, 'triangle', 0.16)
  }

  playSlash() {
    // Crisp E.G.O. weapon cleave + RED damage impact
    this.playTone(540, 0.06, 'sawtooth', 0.32, 0)
    this.playTone(260, 0.09, 'sawtooth', 0.36, 0.03)
    this.playTone(130, 0.11, 'square', 0.28, 0.065)
  }

  playBounce() {
    // Snappy chibi floor drop bounce thud
    this.playTone(165, 0.07, 'triangle', 0.34, 0)
    this.playTone(235, 0.055, 'sine', 0.22, 0.055)
  }

  playCrossbowShot() {
    // Tight bowstring twang + high-velocity bolt zip
    this.playTone(680, 0.035, 'sawtooth', 0.28, 0)
    this.playTone(320, 0.075, 'triangle', 0.34, 0.02)
    this.playTone(940, 0.045, 'sine', 0.2, 0.012)
  }

  playOrdealWarp() {
    // Eerie teleport/burrow/pulse shimmer
    this.playTone(220, 0.08, 'sine', 0.24, 0)
    this.playTone(410, 0.09, 'triangle', 0.2, 0.045)
  }

  /** Crunchy Lobotomy Corp Mood-Down WARNING glitch + brief klaxon burst */
  playWarningGlitch() {
    const bus = this.getAudioBus()
    if (!bus) return

    // Rapid harsh klaxon-glitch pulses
    this.playTone(880, 0.07, 'sawtooth', 0.42, 0)
    this.playTone(220, 0.11, 'square', 0.44, 0.05)
    this.playTone(640, 0.08, 'sawtooth', 0.38, 0.16)
    this.playTone(185, 0.16, 'sawtooth', 0.46, 0.24)
    this.playTone(520, 0.07, 'square', 0.36, 0.44)
    this.playTone(146, 0.24, 'sawtooth', 0.44, 0.52)

    // Short filtered white-noise static glitch burst
    try {
      const { ctx, out } = bus
      const dur = 0.42
      const sampleCount = Math.floor(ctx.sampleRate * dur)
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < sampleCount; i++) {
        // Choppy stepped digital glitch envelope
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
      gain.gain.linearRampToValueAtTime(0.55, now + 0.02)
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
