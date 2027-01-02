import { useEffect, useState } from 'react'
import {
  MessageSquare,
  Music,
  Play,
  RotateCcw,
  Sliders,
  Square,
  Volume2,
  Zap,
} from 'lucide-react'
import {
  AUDIO_MIX_MAX,
  AUDIO_MIX_MIN,
  DEFAULT_AUDIO_MIX,
  type AudioMixConfig,
  type AudioMixKey,
} from '../../data/portfolioData'
import { soundEngine, type CharacterVoiceId } from '../../utils/soundEngine'

interface AdminAudioMixerTabProps {
  audioMix: AudioMixConfig
  onChange: (next: AudioMixConfig) => void
}

type SliderChannelKey = Exclude<
  AudioMixKey,
  | 'master'
  | 'angela_voice_pitch'
  | 'angela_voice_vol'
  | 'laverne_voice_pitch'
  | 'laverne_voice_vol'
>

interface ChannelSpec {
  key: SliderChannelKey
  label: string
  subtitle: string
  group: 'bgm' | 'ui' | 'sfx'
  looping: boolean
  accent: string
  fileHint: string
}

const CHANNEL_SPECS: ChannelSpec[] = [
  {
    key: 'bgm_neutral',
    label: 'BGM: Neutral 01',
    subtitle: 'Default calm facility background track',
    group: 'bgm',
    looping: true,
    accent: '#1EF232',
    fileHint: 'neutral_01.mp3',
  },
  {
    key: 'bgm_warning',
    label: 'BGM: First Warning',
    subtitle: 'Dawn Ordeal & Jukebox emergency alert track',
    group: 'bgm',
    looping: true,
    accent: '#E63946',
    fileHint: 'first_warning.mp3',
  },
  {
    key: 'sfx_hover',
    label: 'UI Hover (hover.mp3)',
    subtitle: 'Debounced mouse hover sound on buttons, menus, Containment Units & nav tabs',
    group: 'ui',
    looping: false,
    accent: '#7BC4FA',
    fileHint: 'hover.mp3 (0–300%)',
  },
  {
    key: 'sfx_click',
    label: 'UI Click (click.mp3)',
    subtitle: 'Primary click sound on interactive buttons, Containment Units, Work buttons & tabs',
    group: 'ui',
    looping: false,
    accent: '#1EF232',
    fileHint: 'click.mp3 (0–300%)',
  },
  {
    key: 'ui_clicks',
    label: 'PE-Box Ticks & Synth Alerts',
    subtitle: 'Web Audio API toggles, PE/NE-Box roll ticks, work stamps & combat cues',
    group: 'ui',
    looping: false,
    accent: '#F4F39E',
    fileHint: 'Web Audio GainNode (0–300%)',
  },
  {
    key: 'sfx_glass',
    label: 'SFX: Broken Glass (1/2/3)',
    subtitle: "Don't Touch Me glass crack stages 1, 2 & 3 (Test cycles 1 → 2 → 3)",
    group: 'sfx',
    looping: false,
    accent: '#60A5FA',
    fileHint: 'BrokenGlassEffect1–3.mp3',
  },
  {
    key: 'sfx_warning_click',
    label: 'SFX: Warning Click (1/2)',
    subtitle: "Don't Touch Me Event 1 Mood-Down warning alert (Test alternates 1 / 2)",
    group: 'sfx',
    looping: false,
    accent: '#F4A236',
    fileHint: 'Warningclick1–2.mp3',
  },
  {
    key: 'sfx_all_die',
    label: 'SFX: AllAgentDies.mp3',
    subtitle: 'Don\'t Touch Me Event 2 ("All Agents Die") + Laverne death sting',
    group: 'sfx',
    looping: false,
    accent: '#E63946',
    fileHint: 'AllAgentDies.mp3',
  },
  {
    key: 'sfx_dont_touch_me',
    label: "SFX: Don'tTouchMe.mp3",
    subtitle: 'Event 3 click-3 breach voice before blackout & CRT crash',
    group: 'sfx',
    looping: false,
    accent: '#FF5964',
    fileHint: 'DontTouchMe.mp3',
  },
  {
    key: 'sfx_tv_static',
    label: 'SFX: TVstatic.mp3',
    subtitle: 'CRT static loop during the distorted upside-down crash screen',
    group: 'sfx',
    looping: true,
    accent: '#A9A86D',
    fileHint: 'TVstatic.mp3',
  },
]

const GROUPS: {
  id: 'bgm' | 'ui' | 'sfx'
  title: string
  badge: string
  icon: typeof Music
}[] = [
  { id: 'bgm', title: 'BACKGROUND MUSIC (LOOPING)', badge: 'HTML5 BGM // 0–100%', icon: Music },
  {
    id: 'ui',
    title: 'UI HOVER, CLICK & TERMINAL SFX',
    badge: 'WEB AUDIO GAINNODE // 0–300%',
    icon: Zap,
  },
  {
    id: 'sfx',
    title: "DON'T TOUCH ME & FACILITY SFX",
    badge: 'WEB AUDIO GAINNODE // 0–300% BOOST',
    icon: Volume2,
  },
]

interface VoiceCardSpec {
  id: CharacterVoiceId
  name: string
  role: string
  timbre: string
  accent: string
  pitchKey: 'angela_voice_pitch' | 'laverne_voice_pitch'
  volKey: 'angela_voice_vol' | 'laverne_voice_vol'
  sampleText: string
}

const CHARACTER_VOICE_CARDS: VoiceCardSpec[] = [
  {
    id: 'angela',
    name: 'Angela Voice',
    role: 'Visual Novel Briefing Typewriter',
    timbre: 'Smooth, calm, slightly synthetic sine/triangle blip (±6% inflection)',
    accent: '#7BC4FA',
    pitchKey: 'angela_voice_pitch',
    volKey: 'angela_voice_vol',
    sampleText: '"Welcome back, Manager."',
  },
  {
    id: 'laverne',
    name: 'Laverne Voice',
    role: 'Page Doll Speech Bubble Typewriter',
    timbre: 'Bouncy, mischievous gremlin triangle/soft-saw blip (±6% inflection)',
    accent: '#1EF232',
    pitchKey: 'laverne_voice_pitch',
    volKey: 'laverne_voice_vol',
    sampleText: '"Heheh! Ready for chaos?"',
  },
]

export function AdminAudioMixerTab({ audioMix, onChange }: AdminAudioMixerTabProps) {
  const [activePreview, setActivePreview] = useState<{
    key: AudioMixKey
    label: string
    looping: boolean
  } | null>(null)

  // Always stop any preview audio cleanly when leaving this tab or unmounting
  useEffect(() => {
    return () => {
      soundEngine.stopPreview()
    }
  }, [])

  const updateChannel = (key: AudioMixKey, percent: number) => {
    const maxPct = Math.round(AUDIO_MIX_MAX[key] * 100)
    const clamped = Math.max(0, Math.min(maxPct, Math.round(percent))) / 100
    const next: AudioMixConfig = { ...audioMix, [key]: clamped }
    onChange(next)
    soundEngine.updatePreviewMix(next)
  }

  const updatePitch = (key: 'angela_voice_pitch' | 'laverne_voice_pitch', hz: number) => {
    const clamped = Math.max(AUDIO_MIX_MIN[key], Math.min(AUDIO_MIX_MAX[key], Math.round(hz)))
    const next: AudioMixConfig = { ...audioMix, [key]: clamped }
    onChange(next)
  }

  const handleTest = (key: AudioMixKey) => {
    const res = soundEngine.previewAudioChannel(key, audioMix, () => {
      setActivePreview((prev) => (prev?.key === key ? null : prev))
    })
    setActivePreview({ key, label: res.label, looping: res.looping })
    if (key === 'master' || key === 'ui_clicks') {
      window.setTimeout(() => {
        setActivePreview((prev) => (prev?.key === key ? null : prev))
      }, 900)
    }
  }

  const handleTestVoice = (character: CharacterVoiceId) => {
    const trackKey: AudioMixKey =
      character === 'angela' ? 'angela_voice_vol' : 'laverne_voice_vol'
    const res = soundEngine.previewCharacterVoice(character, audioMix, () => {
      setActivePreview((prev) => (prev?.key === trackKey ? null : prev))
    })
    setActivePreview({ key: trackKey, label: res.label, looping: false })
  }

  const handleStop = () => {
    soundEngine.stopPreview()
    setActivePreview(null)
  }

  const handleResetDefaults = () => {
    const defaults: AudioMixConfig = { ...DEFAULT_AUDIO_MIX }
    onChange(defaults)
    soundEngine.updatePreviewMix(defaults)
  }

  const masterPct = Math.round(audioMix.master * 100)

  return (
    <div id="admin-audio-mixer-tab" className="space-y-6">
      {/* Console Header */}
      <section className="border-2 border-[#3E3E30] bg-[#0F0F0C] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#2B2B22] pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#E63946] uppercase">
              <Sliders className="h-3.5 w-3.5" />
              <span>SOUND ENGINEERING CONSOLE // SITE_SETTINGS.AUDIO_MIX</span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
              FACILITY AUDIO MIXER
            </h2>
            <p className="mt-1 max-w-2xl font-mono text-xs leading-relaxed text-[#A9A86D]">
              All SFX, UI Hover/Click, and Character Voice channels run through Web Audio API{' '}
              <code className="text-[#F4F39E]">GainNode</code> (up to{' '}
              <span className="font-bold text-[#F4A236]">300% boost</span> with peak limiting) for
              both <span className="text-[#F4F39E]">▶ TEST</span> and the live site. Click{' '}
              <span className="text-[#1EF232]">SAVE CHANGES</span> at the top to publish your mix to
              all visitors.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activePreview && (
              <button
                id="audio-mixer-stop-all"
                type="button"
                onClick={handleStop}
                className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#E63946] bg-[#E63946]/20 px-3.5 py-2 font-mono text-xs font-bold tracking-[0.1em] text-[#FF8A93] uppercase transition-colors hover:bg-[#E63946] hover:text-[#0A0A0A]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop Preview</span>
              </button>
            )}

            <button
              id="audio-mixer-reset-defaults"
              type="button"
              onClick={handleResetDefaults}
              className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#54543F] bg-[#171712] px-3.5 py-2 font-mono text-xs font-bold tracking-[0.1em] text-[#F4F39E] uppercase transition-colors hover:border-[#F4F39E] hover:bg-[#23231A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Live Preview Indicator */}
        {activePreview && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#1EF232]/50 bg-[#0B1C0E] px-3.5 py-2 font-mono text-xs text-[#A8FFB1]">
            <span>
              ● PREVIEWING: <strong className="text-white">{activePreview.label}</strong> — drag any
              slider to audition levels in real time.
            </span>
            <button
              type="button"
              onClick={handleStop}
              className="cursor-pointer border border-[#1EF232]/50 px-2 py-0.5 text-[10px] font-bold uppercase hover:bg-[#1EF232] hover:text-[#0A0A0A]"
            >
              ■ STOP
            </button>
          </div>
        )}

        {/* MASTER CHANNEL STRIP */}
        <div className="mt-5 border-2 border-[#F4F39E]/60 bg-[#15150F] p-4 shadow-[0_0_24px_rgba(244,243,158,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="border border-[#F4F39E] bg-[#F4F39E] px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.14em] text-[#0A0A0A] uppercase">
                  MASTER BUS
                </span>
                <h3 className="font-display text-lg font-bold tracking-[0.08em] text-[#F4F39E] uppercase">
                  Default Master Volume
                </h3>
              </div>
              <p className="mt-1 font-mono text-[11px] text-[#A9A86D]">
                Starting volume for visitors before they adjust Chesed&apos;s slider. Scales every
                channel below (<code className="text-[#F4F39E]">Master × Channel</code>).
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="min-w-[54px] border border-[#444434] bg-[#0B0B08] px-2.5 py-1 text-center font-mono text-sm font-bold text-[#F4F39E]">
                {masterPct}%
              </span>
              <button
                id="audio-test-master"
                type="button"
                onClick={() => handleTest('master')}
                className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#F4F39E] bg-[#F4F39E]/15 px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#F4F39E] uppercase transition-colors hover:bg-[#F4F39E] hover:text-[#0A0A0A]"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>TEST</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <span className="font-mono text-[10px] text-[#7D7C56]">0%</span>
            <input
              id="audio-slider-master"
              type="range"
              min={0}
              max={100}
              value={masterPct}
              onChange={(e) => updateChannel('master', Number(e.target.value))}
              aria-label="Default Master Volume"
              className="h-2 flex-1 cursor-pointer accent-[#F4F39E]"
            />
            <span className="font-mono text-[10px] text-[#7D7C56]">100%</span>
          </div>
        </div>
      </section>

      {/* CHARACTER TEXT VOICES (ANIMAL CROSSING / UNDERTALE TYPEWRITER SYNTH) */}
      <section className="border-2 border-[#3E3E30] bg-[#0F0F0C] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#26261E] pb-2.5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#7BC4FA]" />
            <h3 className="font-display text-base font-bold tracking-[0.12em] text-[#F4F39E] uppercase">
              CHARACTER TEXT VOICES
            </h3>
          </div>
          <span className="border border-[#3A3A2E] bg-[#161611] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#7BC4FA] uppercase">
            ANIMAL CROSSING TYPEWRITER // 150–900 HZ
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {CHARACTER_VOICE_CARDS.map((card) => {
            const pitchHz = Math.round(audioMix[card.pitchKey])
            const vol = audioMix[card.volKey]
            const volPct = Math.round(vol * 100)
            const maxVolPct = Math.round(AUDIO_MIX_MAX[card.volKey] * 100)
            const effectivePct = Math.round(audioMix.master * vol * 100)
            const isBoosted = volPct > 100
            const isTesting = activePreview?.key === card.volKey

            return (
              <div
                key={card.id}
                className={`border p-4 transition-colors ${
                  isTesting
                    ? 'border-[#1EF232]/70 bg-[#0D1710]'
                    : 'border-[#2D2D23] bg-[#13130F] hover:border-[#4A4A3A]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#25251D] pb-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: card.accent }}
                      />
                      <h4 className="font-display text-lg font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                        {card.name}
                      </h4>
                      <span className="border border-[#333328] bg-[#0B0B08] px-1.5 py-0.5 font-mono text-[10px] text-[#9E9D6F]">
                        {card.role}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#9E9D6F]">{card.timbre}</p>
                  </div>

                  <button
                    id={`audio-test-voice-${card.id}`}
                    type="button"
                    onClick={() => handleTestVoice(card.id)}
                    className="clip-chamfer-sm inline-flex shrink-0 cursor-pointer items-center gap-1.5 border border-[#7BC4FA] bg-[#7BC4FA]/15 px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#C4E6FF] uppercase transition-colors hover:bg-[#1EF232] hover:border-[#1EF232] hover:text-[#0A0A0A]"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>TEST VOICE</span>
                  </button>
                </div>

                {/* Pitch Slider (150 Hz - 900 Hz) */}
                <div className="mt-3.5 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold tracking-[0.08em] text-[#C8C794] uppercase">
                      Voice Pitch
                    </span>
                    <span className="border border-[#3E3E30] bg-[#0A0A08] px-2 py-0.5 font-bold text-[#7BC4FA]">
                      {pitchHz} Hz
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[10px] text-[#6E6D4E]">150 Hz</span>
                    <input
                      id={`audio-slider-${card.pitchKey}`}
                      type="range"
                      min={AUDIO_MIX_MIN[card.pitchKey]}
                      max={AUDIO_MIX_MAX[card.pitchKey]}
                      step={5}
                      value={pitchHz}
                      onChange={(e) => updatePitch(card.pitchKey, Number(e.target.value))}
                      aria-label={`${card.name} pitch in Hz`}
                      className="h-1.5 flex-1 cursor-pointer accent-[#7BC4FA]"
                    />
                    <span className="font-mono text-[10px] text-[#6E6D4E]">900 Hz</span>
                  </div>
                </div>

                {/* Volume Slider (0% - 300%) */}
                <div className="mt-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold tracking-[0.08em] text-[#C8C794] uppercase">
                      Voice Volume
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="border border-[#2C2C22] bg-[#0A0A08] px-1.5 py-0.5 text-[10px] text-[#8E8D62]">
                        OUT: <strong className="text-[#C8C794]">{effectivePct}%</strong>
                      </span>
                      <span
                        className={`min-w-[50px] border bg-[#0A0A08] px-2 py-0.5 text-center font-bold ${
                          isBoosted
                            ? 'border-[#F4A236] text-[#F4A236]'
                            : 'border-[#3E3E30] text-[#F4F39E]'
                        }`}
                      >
                        {volPct}%
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[10px] text-[#6E6D4E]">0%</span>
                    <input
                      id={`audio-slider-${card.volKey}`}
                      type="range"
                      min={0}
                      max={maxVolPct}
                      value={volPct}
                      onChange={(e) => updateChannel(card.volKey, Number(e.target.value))}
                      aria-label={`${card.name} volume (0% to ${maxVolPct}%)`}
                      className={`h-1.5 flex-1 cursor-pointer ${
                        isBoosted ? 'accent-[#F4A236]' : 'accent-[#F4F39E]'
                      }`}
                    />
                    <span className="min-w-[34px] text-right font-mono text-[10px] text-[#6E6D4E]">
                      {maxVolPct}%
                    </span>
                  </div>
                </div>

                <div className="mt-3 font-mono text-[10px] text-[#7D7C56]">
                  Sample cadence: <span className="text-[#A9A86D]">{card.sampleText}</span>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* PER-CHANNEL CONSOLE GROUPS */}
      {GROUPS.map((group) => {
        const GroupIcon = group.icon
        const channels = CHANNEL_SPECS.filter((c) => c.group === group.id)
        return (
          <section key={group.id} className="border border-[#333328] bg-[#0F0F0C] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#26261E] pb-2.5">
              <div className="flex items-center gap-2">
                <GroupIcon className="h-4 w-4 text-[#F4F39E]" />
                <h3 className="font-display text-base font-bold tracking-[0.12em] text-[#F4F39E] uppercase">
                  {group.title}
                </h3>
              </div>
              <span className="border border-[#3A3A2E] bg-[#161611] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#A9A86D] uppercase">
                {group.badge}
              </span>
            </div>

            <div className="space-y-3">
              {channels.map((ch) => {
                const value = audioMix[ch.key]
                const maxPct = Math.round(AUDIO_MIX_MAX[ch.key] * 100)
                const pct = Math.round(value * 100)
                const isBoosted = pct > 100
                const effectivePct = Math.round(audioMix.master * value * 100)
                const isPlayingLoop = activePreview?.key === ch.key && activePreview.looping
                const isPlaying = activePreview?.key === ch.key

                return (
                  <div
                    key={ch.key}
                    className={`border p-4 transition-colors ${
                      isPlaying
                        ? 'border-[#1EF232]/70 bg-[#0D1710]'
                        : 'border-[#2A2A21] bg-[#13130F] hover:border-[#424234]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: ch.accent }}
                          />
                          <span className="font-display text-base font-bold tracking-[0.06em] text-[#F4F39E]">
                            {ch.label}
                          </span>
                          <span className="border border-[#333328] bg-[#0B0B08] px-1.5 py-0.5 font-mono text-[10px] text-[#8A895E]">
                            {ch.fileHint}
                          </span>
                          {isBoosted && (
                            <span className="border border-[#F4A236]/70 bg-[#F4A236]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#F4A236] uppercase">
                              GAIN BOOST
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-[#9E9D6F]">{ch.subtitle}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          title="Effective GainNode output = Master × Channel"
                          className="border border-[#2C2C22] bg-[#0A0A08] px-2 py-1 font-mono text-[10px] text-[#8E8D62]"
                        >
                          OUT: <strong className="text-[#C8C794]">{effectivePct}%</strong>
                        </span>
                        <span
                          className={`min-w-[56px] border bg-[#0A0A08] px-2 py-1 text-center font-mono text-xs font-bold ${
                            isBoosted
                              ? 'border-[#F4A236] text-[#F4A236]'
                              : 'border-[#3E3E30] text-[#F4F39E]'
                          }`}
                        >
                          {pct}%
                        </span>

                        {isPlayingLoop ? (
                          <button
                            id={`audio-stop-${ch.key}`}
                            type="button"
                            onClick={handleStop}
                            className="clip-chamfer-sm inline-flex min-w-[76px] cursor-pointer items-center justify-center gap-1.5 border border-[#E63946] bg-[#E63946] px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#FF6B77]"
                          >
                            <Square className="h-3 w-3 fill-current" />
                            <span>STOP</span>
                          </button>
                        ) : (
                          <button
                            id={`audio-test-${ch.key}`}
                            type="button"
                            onClick={() => handleTest(ch.key)}
                            className="clip-chamfer-sm inline-flex min-w-[76px] cursor-pointer items-center justify-center gap-1.5 border border-[#4E4E3B] bg-[#1B1B14] px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#F4F39E] uppercase transition-colors hover:border-[#1EF232] hover:bg-[#1EF232] hover:text-[#0A0A0A]"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>TEST</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <span className="font-mono text-[10px] text-[#6E6D4E]">0%</span>
                      <input
                        id={`audio-slider-${ch.key}`}
                        type="range"
                        min={0}
                        max={maxPct}
                        value={pct}
                        onChange={(e) => updateChannel(ch.key, Number(e.target.value))}
                        aria-label={`${ch.label} volume (0% to ${maxPct}%)`}
                        className={`h-1.5 flex-1 cursor-pointer ${
                          isBoosted ? 'accent-[#F4A236]' : 'accent-[#F4F39E]'
                        }`}
                      />
                      <span className="min-w-[34px] text-right font-mono text-[10px] text-[#6E6D4E]">
                        {maxPct}%
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
