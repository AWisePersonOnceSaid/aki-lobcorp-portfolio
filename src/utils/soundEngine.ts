import { assetUrl } from './assetUrl'

export type WorkOutcome = 'GOOD' | 'NORMAL' | 'BAD'
export type BgmTrackId = 'neutral' | 'ordeal'

const DEFAULT_BGM_VOLUME = 0.35

/**
 * Dual-layer Facility Audio Engine:
 * 1) HTML5 Audio BGM manager for `Neutral 01` and `First Warning`, supporting
 *    automatic Ordeal crossfades plus manual Welfare Team Jukebox switching & volume.
 * 2) Web Audio API industrial SFX synthesizer for terminal clicks, PE/NE-Box
 *    roll ticks, work result stamps, and Ordeal chimes.
 */
class FacilitySoundEngine {
  private ctx: AudioContext | null = null
  private neutralTrack: HTMLAudioElement | null = null
  private ordealTrack: HTMLAudioElement | null = null
  private fadeRafs = new Map<HTMLAudioElement, number>()

  private isMuted = false
  private isDayActive = false
  private isOrdealActive = false
  private currentTrack: BgmTrackId = 'neutral'
  private bgmVolume = DEFAULT_BGM_VOLUME
  private retryUnlockBound = false

  private getTargetVolume(track: BgmTrackId): number {
    const boost = track === 'ordeal' ? 1.15 : 1.0
    return Math.max(0, Math.min(1, this.bgmVolume * boost))
  }

  private ensureTracks() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return
    if (!this.neutralTrack) {
      const a = new Audio(assetUrl('/assets/audio/neutral_01.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = this.getTargetVolume('neutral')
      this.neutralTrack = a
    }
    if (!this.ordealTrack) {
      const a = new Audio(assetUrl('/assets/audio/first_warning.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = this.getTargetVolume('ordeal')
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
          active.volume = this.getTargetVolume(this.currentTrack)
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

  setBgmVolume(nextVolume: number) {
    this.bgmVolume = Math.max(0, Math.min(1, nextVolume))
    this.ensureTracks()
    if (this.isMuted || !this.isDayActive) return
    const active = this.currentTrack === 'ordeal' ? this.ordealTrack : this.neutralTrack
    if (active) {
      this.cancelFade(active)
      active.volume = this.getTargetVolume(this.currentTrack)
    }
  }

  selectTrack(track: BgmTrackId, muted: boolean) {
    this.isMuted = muted
    this.isDayActive = true
    this.currentTrack = track
    this.isOrdealActive = track === 'ordeal'
    this.ensureTracks()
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

    targetAudio.muted = false
    if (targetAudio.paused) {
      targetAudio.volume = Math.min(0.08, this.getTargetVolume(track))
      this.safePlay(targetAudio)
    }
    this.fadeTo(targetAudio, this.getTargetVolume(track), 380)
  }

  startDayMusic(muted: boolean) {
    this.isMuted = muted
    this.isDayActive = true
    this.isOrdealActive = false
    this.currentTrack = 'neutral'
    this.ensureTracks()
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

    this.neutralTrack.muted = false
    this.neutralTrack.volume = Math.min(0.08, this.getTargetVolume('neutral'))
    this.safePlay(this.neutralTrack)
    this.fadeTo(this.neutralTrack, this.getTargetVolume('neutral'), 650)
  }

  enterOrdealMusic(muted: boolean) {
    this.isMuted = muted
    this.isOrdealActive = true
    this.currentTrack = 'ordeal'
    this.ensureTracks()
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

    this.ordealTrack.muted = false
    this.ordealTrack.currentTime = 0
    this.ordealTrack.volume = Math.min(0.12, this.getTargetVolume('ordeal'))
    this.safePlay(this.ordealTrack)
    this.fadeTo(this.ordealTrack, this.getTargetVolume('ordeal'), 160)
  }

  exitOrdealMusic(muted: boolean) {
    this.isMuted = muted
    this.isOrdealActive = false
    this.currentTrack = 'neutral'
    this.ensureTracks()
    if (!this.neutralTrack || !this.ordealTrack) return

    this.fadeTo(this.ordealTrack, 0, 1500, () => {
      if (this.currentTrack !== 'ordeal' && this.ordealTrack) {
        this.ordealTrack.pause()
        this.ordealTrack.currentTime = 0
      }
    })

    if (!muted && this.isDayActive) {
      this.neutralTrack.muted = false
      this.neutralTrack.volume = Math.max(0.03, this.neutralTrack.volume)
      this.safePlay(this.neutralTrack)
      this.fadeTo(this.neutralTrack, this.getTargetVolume('neutral'), 1650)
    }
  }

  private dtmAudios = new Map<string, HTMLAudioElement>()

  private getOrCreateDtmAudio(key: string, path: string, loop = false): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
    let el = this.dtmAudios.get(key)
    if (!el) {
      el = new Audio(assetUrl(path))
      el.preload = 'auto'
      el.loop = loop
      this.dtmAudios.set(key, el)
    }
    return el
  }

  playDontTouchSfx(
    kind:
      | 'glass1'
      | 'glass2'
      | 'glass3'
      | 'dontTouchMe'
      | 'tvStatic'
      | 'allAgentDies'
      | 'warningClick1'
      | 'warningClick2',
  ) {
    if (this.isMuted) return
    const map: Record<typeof kind, { path: string; vol: number; loop: boolean }> = {
      glass1: { path: '/assets/audio/sfx/BrokenGlassEffect1.mp3', vol: 0.78, loop: false },
      glass2: { path: '/assets/audio/sfx/BrokenGlassEffect2.mp3', vol: 0.85, loop: false },
      glass3: { path: '/assets/audio/sfx/BrokenGlassEffect3.mp3', vol: 0.92, loop: false },
      dontTouchMe: { path: '/assets/audio/sfx/DontTouchMe.mp3', vol: 0.9, loop: false },
      tvStatic: { path: '/assets/audio/sfx/TVstatic.mp3', vol: 0.65, loop: true },
      allAgentDies: { path: '/assets/audio/sfx/AllAgentDies.mp3', vol: 0.9, loop: false },
      warningClick1: { path: '/assets/audio/sfx/Warningclick1.mp3', vol: 0.88, loop: false },
      warningClick2: { path: '/assets/audio/sfx/Warningclick2.mp3', vol: 0.88, loop: false },
    }
    const spec = map[kind]
    const audio = this.getOrCreateDtmAudio(kind, spec.path, spec.loop)
    if (!audio) return
    try {
      audio.muted = false
      audio.volume = spec.vol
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
    const audio = this.getOrCreateDtmAudio(kind, '/assets/audio/sfx/TVstatic.mp3', true)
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
      // Keep shattered screen visible briefly if file fails to load, then advance cleanly
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
      }
      fallbackTimer = window.setTimeout(finishOnce, 1800)
    }

    if (this.isMuted || typeof window === 'undefined' || typeof Audio === 'undefined') {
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

    const audio = this.getOrCreateDtmAudio('dontTouchMe', '/assets/audio/sfx/DontTouchMe.mp3', false)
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
      audio.volume = 0.92
      audio.currentTime = 0
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Autoplay blocked fallback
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
    for (const audio of this.dtmAudios.values()) {
      try {
        audio.pause()
        audio.currentTime = 0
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

    if (this.currentTrack === 'ordeal' || this.isOrdealActive) {
      this.ordealTrack.muted = false
      this.ordealTrack.volume = Math.min(0.1, this.getTargetVolume('ordeal'))
      this.safePlay(this.ordealTrack)
      this.fadeTo(this.ordealTrack, this.getTargetVolume('ordeal'), 350)
    } else {
      this.neutralTrack.muted = false
      this.neutralTrack.volume = Math.min(0.08, this.getTargetVolume('neutral'))
      this.safePlay(this.neutralTrack)
      this.fadeTo(this.neutralTrack, this.getTargetVolume('neutral'), 450)
    }
  }

  // =========================================================================
  // Web Audio API Synthesized Industrial SFX
  // =========================================================================
  private getContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.isMuted) return null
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

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'square',
    gainLevel = 0.036,
    delaySec = 0,
  ) {
    const ctx = this.getContext()
    if (!ctx) return

    try {
      const now = ctx.currentTime + delaySec
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = type
      osc.frequency.setValueAtTime(freq, now)

      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.007)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now)
      osc.stop(now + durationSec + 0.01)
    } catch {
      // Ignore audio errors when blocked by autoplay policy
    }
  }

  playClick() {
    this.playTone(720, 0.04, 'square', 0.026)
  }

  playToggle(active: boolean) {
    this.playTone(active ? 540 : 420, 0.045, 'triangle', 0.034)
    this.playTone(active ? 820 : 310, 0.055, 'triangle', 0.03, 0.045)
  }

  playBootReady() {
    this.playTone(440, 0.07, 'square', 0.024, 0)
    this.playTone(660, 0.09, 'square', 0.024, 0.07)
  }

  playStartDay() {
    this.playTone(330, 0.08, 'sawtooth', 0.032, 0)
    this.playTone(440, 0.08, 'sawtooth', 0.032, 0.075)
    this.playTone(660, 0.2, 'triangle', 0.045, 0.15)
  }

  playPeBoxTick(step = 0) {
    const freq = Math.min(1260, 520 + step * 34)
    this.playTone(freq, 0.055, 'triangle', 0.034)
  }

  playNeBoxTick() {
    this.playTone(175, 0.065, 'sawtooth', 0.03)
    this.playTone(138, 0.05, 'square', 0.022, 0.025)
  }

  playWorkResult(outcome: WorkOutcome) {
    if (outcome === 'GOOD') {
      this.playTone(587.33, 0.08, 'triangle', 0.042, 0)
      this.playTone(739.99, 0.08, 'triangle', 0.042, 0.07)
      this.playTone(1174.66, 0.2, 'triangle', 0.048, 0.14)
    } else if (outcome === 'NORMAL') {
      this.playTone(440, 0.09, 'triangle', 0.038, 0)
      this.playTone(554.37, 0.14, 'triangle', 0.038, 0.09)
    } else {
      this.playTone(233, 0.12, 'sawtooth', 0.045, 0)
      this.playTone(155, 0.24, 'sawtooth', 0.048, 0.11)
    }
  }

  playOrdealAlert() {
    this.playTone(196, 0.2, 'sawtooth', 0.04, 0)
    this.playTone(146.8, 0.22, 'sawtooth', 0.04, 0.2)
  }

  playCopySuccess() {
    this.playTone(740, 0.05, 'triangle', 0.032, 0)
    this.playTone(1046.5, 0.09, 'triangle', 0.038, 0.05)
  }

  playTextBlip() {
    // Soft, gentle visual-novel dialogue blip with tiny natural pitch variation
    const jitter = (Math.random() - 0.5) * 44
    this.playTone(620 + jitter, 0.024, 'triangle', 0.018)
  }

  playSlash() {
    // Crisp E.G.O. weapon cleave + RED damage impact
    this.playTone(540, 0.06, 'sawtooth', 0.04, 0)
    this.playTone(260, 0.09, 'sawtooth', 0.044, 0.03)
    this.playTone(130, 0.11, 'square', 0.035, 0.065)
  }

  playBounce() {
    // Snappy chibi floor drop bounce thud
    this.playTone(165, 0.07, 'triangle', 0.042, 0)
    this.playTone(235, 0.055, 'sine', 0.028, 0.055)
  }

  playCrossbowShot() {
    // Tight bowstring twang + high-velocity bolt zip
    this.playTone(680, 0.035, 'sawtooth', 0.036, 0)
    this.playTone(320, 0.075, 'triangle', 0.042, 0.02)
    this.playTone(940, 0.045, 'sine', 0.024, 0.012)
  }

  playOrdealWarp() {
    // Eerie teleport/burrow/pulse shimmer
    this.playTone(220, 0.08, 'sine', 0.03, 0)
    this.playTone(410, 0.09, 'triangle', 0.026, 0.045)
  }

  /** Crunchy Lobotomy Corp Mood-Down WARNING glitch + brief klaxon burst (Event 1) */
  playWarningGlitch() {
    if (this.isMuted) return
    const ctx = this.getContext()
    if (!ctx) return

    // Rapid harsh klaxon-glitch pulses
    this.playTone(880, 0.07, 'sawtooth', 0.055, 0)
    this.playTone(220, 0.11, 'square', 0.06, 0.05)
    this.playTone(640, 0.08, 'sawtooth', 0.05, 0.16)
    this.playTone(185, 0.16, 'sawtooth', 0.065, 0.24)
    this.playTone(520, 0.07, 'square', 0.048, 0.44)
    this.playTone(146, 0.24, 'sawtooth', 0.06, 0.52)

    // Short filtered white-noise static glitch burst
    try {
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
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur)

      src.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      src.start(now)
      src.stop(now + dur + 0.02)
    } catch {
      // ignore audio context errors
    }
  }
}

export const soundEngine = new FacilitySoundEngine()
