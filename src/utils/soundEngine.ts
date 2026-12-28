import { assetUrl } from './assetUrl'

export type WorkOutcome = 'GOOD' | 'NORMAL' | 'BAD'

const NEUTRAL_VOLUME = 0.35
const ORDEAL_VOLUME = 0.42

/**
 * Dual-layer Facility Audio Engine:
 * 1) HTML5 Audio BGM manager for `Neutral 01` (loops at ~35% after START DAY)
 *    and `First Warning` (plays immediately during Ordeals, then crossfades back).
 *    Uses `assetUrl(...)` so both hosted MP3s and standalone HTML previews play reliably.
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
  private retryUnlockBound = false

  private ensureTracks() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return
    if (!this.neutralTrack) {
      const a = new Audio(assetUrl('/assets/audio/neutral_01.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = NEUTRAL_VOLUME
      this.neutralTrack = a
    }
    if (!this.ordealTrack) {
      const a = new Audio(assetUrl('/assets/audio/first_warning.mp3'))
      a.loop = true
      a.preload = 'auto'
      a.volume = ORDEAL_VOLUME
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
        const active = this.isOrdealActive ? this.ordealTrack : this.neutralTrack
        if (active && active.paused) {
          active.volume = this.isOrdealActive ? ORDEAL_VOLUME : NEUTRAL_VOLUME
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
          // If autoplay was blocked on this tick, retry on next user interaction
          this.bindInteractionRetry()
        })
      }
    } catch {
      this.bindInteractionRetry()
    }
  }

  startDayMusic(muted: boolean) {
    this.isMuted = muted
    this.isDayActive = true
    this.isOrdealActive = false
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

    // Start at audible non-zero volume inside the START DAY user click gesture
    this.neutralTrack.muted = false
    this.neutralTrack.volume = 0.08
    this.safePlay(this.neutralTrack)
    this.fadeTo(this.neutralTrack, NEUTRAL_VOLUME, 650)
  }

  enterOrdealMusic(muted: boolean) {
    this.isMuted = muted
    this.isOrdealActive = true
    this.ensureTracks()
    if (!this.neutralTrack || !this.ordealTrack) return

    if (muted) {
      this.neutralTrack.pause()
      this.ordealTrack.pause()
      return
    }

    this.fadeTo(this.neutralTrack, 0, 180, () => {
      if (this.isOrdealActive && this.neutralTrack) {
        this.neutralTrack.pause()
      }
    })

    this.ordealTrack.muted = false
    this.ordealTrack.currentTime = 0
    this.ordealTrack.volume = 0.12
    this.safePlay(this.ordealTrack)
    this.fadeTo(this.ordealTrack, ORDEAL_VOLUME, 160)
  }

  exitOrdealMusic(muted: boolean) {
    this.isMuted = muted
    this.isOrdealActive = false
    this.ensureTracks()
    if (!this.neutralTrack || !this.ordealTrack) return

    this.fadeTo(this.ordealTrack, 0, 1500, () => {
      if (!this.isOrdealActive && this.ordealTrack) {
        this.ordealTrack.pause()
        this.ordealTrack.currentTime = 0
      }
    })

    if (!muted && this.isDayActive) {
      this.neutralTrack.muted = false
      this.neutralTrack.volume = Math.max(0.03, this.neutralTrack.volume)
      this.safePlay(this.neutralTrack)
      this.fadeTo(this.neutralTrack, NEUTRAL_VOLUME, 1650)
    }
  }

  stopAllMusic() {
    this.isDayActive = false
    this.isOrdealActive = false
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

    if (this.isOrdealActive) {
      this.ordealTrack.muted = false
      this.ordealTrack.volume = 0.1
      this.safePlay(this.ordealTrack)
      this.fadeTo(this.ordealTrack, ORDEAL_VOLUME, 350)
    } else {
      this.neutralTrack.muted = false
      this.neutralTrack.volume = 0.08
      this.safePlay(this.neutralTrack)
      this.fadeTo(this.neutralTrack, NEUTRAL_VOLUME, 450)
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
}

export const soundEngine = new FacilitySoundEngine()
