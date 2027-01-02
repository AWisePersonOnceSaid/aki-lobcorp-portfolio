import { useState } from 'react'
import {
  AlertOctagon,
  ArrowDownRight,
  Eye,
  Leaf,
  ListChecks,
  MessageCircle,
  Music,
  ShieldCheck,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import {
  LOBCORP_ASSETS,
  type CommissionSlotStatus,
  type DepartmentId,
} from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { DontTouchMeButton } from '../DontTouchMeButton'
import { LaverneCompositePreview } from '../LaverneCompositePreview'

interface WelfareTeamSectionProps {
  onJump: (id: DepartmentId) => void
}

type WelfareMode = 'queue' | 'jukebox'

const SLOT_STATUS_STYLE: Record<
  CommissionSlotStatus,
  { badge: string; dot: string; border: string; bg: string }
> = {
  OPEN: {
    badge: 'border-[#1EF232] bg-[#1EF232]/15 text-[#1EF232]',
    dot: 'bg-[#1EF232]',
    border: 'border-[#1F4A2A]',
    bg: 'bg-[#09140C]',
  },
  SKETCHING: {
    badge: 'border-[#F7E82B] bg-[#F7E82B]/15 text-[#F7E82B]',
    dot: 'bg-[#F7E82B]',
    border: 'border-[#4D4719]',
    bg: 'bg-[#14130A]',
  },
  'IN PROGRESS': {
    badge: 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#60A5FA]',
    dot: 'bg-[#3B82F6]',
    border: 'border-[#1E3A6E]',
    bg: 'bg-[#0A1120]',
  },
  TAKEN: {
    badge: 'border-[#E63946] bg-[#E63946]/15 text-[#FF6B77]',
    dot: 'bg-[#E63946]',
    border: 'border-[#541E24]',
    bg: 'bg-[#160B0D]',
  },
}

/**
 * WELFARE TEAM (Chesed — Lower Briah Left Branch, Blue `#3B82F6`)
 * 2-mode toggle panel:
 *   Mode 1: [ QUEUE & SLOTS ] — live Supabase `commission_slots` tracker
 *   Mode 2: [ ADVANCED SETTINGS & JUKEBOX ] — Plain Portfolio Mode (Low Stimulation) toggle,
 *           BGM switcher, volume/mute, Laverne OC profile & direct triggers
 */
export function WelfareTeamSection({ onJump }: WelfareTeamSectionProps) {
  const {
    portfolioData,
    bgmTrack,
    masterVolume,
    soundMuted,
    plainMode,
    supportsLaverne,
    showSprite,
    activeOrdeal,
    selectBgmTrack,
    setMasterVolume,
    toggleSoundMuted,
    togglePlainMode,
    toggleShowSprite,
    dispatchLaverneAction,
    triggerOrdeal,
    suppressOrdeal,
    playSfx,
  } = useFacility()

  const [mode, setMode] = useState<WelfareMode>('queue')

  const slots = portfolioData.commissionSlots
  const openCount = slots.filter((s) => s.status === 'OPEN').length
  const volumePercent = Math.round(masterVolume * 100)
  const isOrdealLive = Boolean(activeOrdeal && activeOrdeal.status === 'active')

  const switchMode = (next: WelfareMode) => {
    if (next === mode) return
    playSfx('click')
    setMode(next)
  }

  return (
    <section
      id="dept-welfare"
      data-department="welfare"
      aria-labelledby="welfare-team-heading"
      className="dept-room-frame relative isolate flex h-full scroll-mt-32 flex-col overflow-hidden border border-[#3B82F6]/28 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="welfare" accent="#3B82F6" />

      <DepartmentHeader
        code="BRIAH-WEST // LEFT BRANCH"
        teamName="WELFARE TEAM"
        sephirahName="CHESED"
        subtitle="Live Commission Queue & Advanced Settings / Jukebox Control Deck"
        portraitSrc={LOBCORP_ASSETS.portraits.chesed}
        accentColor="#3B82F6"
        hazardClass="hazard-blue"
        rightBadge={
          mode === 'queue'
            ? `${openCount}/${slots.length} OPEN`
            : plainMode
              ? 'PLAIN MODE ON'
              : 'SETTINGS & BGM'
        }
      />

      <h2 id="welfare-team-heading" className="sr-only">
        Welfare Team — Commission Queue, Advanced Settings, Facility Jukebox and Agent Laverne Controls
      </h2>

      <div className="terminal-panel relative flex flex-1 flex-col border-2 border-[#3B82F6]/70 bg-[#0A0E17]/88 shadow-[0_0_32px_rgba(59,130,246,0.14)]">
        <span className="pointer-events-none absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[#3B82F6]" />
        <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#60A5FA]" />

        {/* Prominent Top 2-Mode Switcher */}
        <div
          role="tablist"
          aria-label="Welfare Team Panel Mode"
          className="grid grid-cols-2 border-b-2 border-[#1E3A6E] bg-[#0D1422] p-2 gap-2"
        >
          <button
            id="welfare-tab-queue"
            type="button"
            role="tab"
            aria-selected={mode === 'queue'}
            onClick={() => switchMode('queue')}
            className={`clip-chamfer-sm inline-flex cursor-pointer items-center justify-center gap-2 border px-2.5 py-2.5 font-mono text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
              mode === 'queue'
                ? 'border-[#60A5FA] bg-[#3B82F6] text-[#060911] shadow-[0_0_16px_rgba(59,130,246,0.45)]'
                : 'border-[#263C63] bg-[#0B101C] text-[#93C5FD] hover:border-[#3B82F6] hover:text-white'
            }`}
          >
            <ListChecks className="h-4 w-4 shrink-0" />
            <span>[ QUEUE &amp; SLOTS ]</span>
          </button>

          <button
            id="welfare-tab-jukebox"
            type="button"
            role="tab"
            aria-selected={mode === 'jukebox'}
            title="Advanced Settings & Facility Jukebox"
            onClick={() => switchMode('jukebox')}
            className={`clip-chamfer-sm inline-flex cursor-pointer items-center justify-center gap-1.5 border px-2.5 py-2.5 font-mono text-[10px] font-bold tracking-[0.06em] uppercase transition-colors sm:text-[11px] ${
              mode === 'jukebox'
                ? 'border-[#60A5FA] bg-[#3B82F6] text-[#060911] shadow-[0_0_16px_rgba(59,130,246,0.45)]'
                : 'border-[#263C63] bg-[#0B101C] text-[#93C5FD] hover:border-[#3B82F6] hover:text-white'
            }`}
          >
            <Sliders className="h-3.5 w-3.5 shrink-0" />
            <span>[ SETTINGS &amp; JUKEBOX ]</span>
          </button>
        </div>

        {/* MODE 1: LIVE COMMISSION QUEUE & SLOTS */}
        {mode === 'queue' ? (
          <div id="welfare-panel-queue" className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1D3259] pb-2.5">
                <div>
                  <h3 className="font-display text-lg font-bold tracking-[0.08em] text-[#93C5FD] uppercase">
                    LIVE COMMISSION QUEUE &amp; SLOTS
                  </h3>
                  <p className="font-mono text-[11px] text-[#8AA4CC]">
                    Synced live with Aki&apos;s Control Terminal — check slot availability before DMing.
                  </p>
                </div>
                <span className="border border-[#3B82F6]/60 bg-[#0D1A33] px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[#93C5FD] uppercase">
                  {openCount} OPEN / {slots.length} TOTAL
                </span>
              </div>

              <div className="space-y-2.5">
                {slots.map((slot, idx) => {
                  const style = SLOT_STATUS_STYLE[slot.status] ?? SLOT_STATUS_STYLE.OPEN
                  return (
                    <div
                      key={`${slot.slot}-${idx}`}
                      className={`border ${style.border} ${style.bg} p-3.5 transition-colors`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-[10px] font-bold text-[#60A5FA]">
                            #{String(slot.slot).padStart(2, '0')}
                          </span>
                          <span className="font-display text-base font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                            {slot.label || `Slot ${slot.slot}`}
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] uppercase ${style.badge}`}
                        >
                          <span className={`inline-block h-1.5 w-1.5 rounded-full ${style.dot}`} />
                          {slot.status}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#C7D2E5]">
                        {slot.note || 'No additional note.'}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1D3259] pt-3.5">
              <div className="font-mono text-[10px] text-[#7D95BC]">
                STATUS LEGEND: <span className="text-[#1EF232]">OPEN</span> •{' '}
                <span className="text-[#F7E82B]">SKETCHING</span> •{' '}
                <span className="text-[#60A5FA]">IN PROGRESS</span> •{' '}
                <span className="text-[#FF6B77]">TAKEN</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSfx('click')
                  onJump('extraction')
                }}
                className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 bg-[#3B82F6] px-3.5 py-2 font-mono text-[11px] font-bold tracking-[0.1em] text-[#060911] uppercase transition-colors hover:bg-[#93C5FD]"
              >
                <span>CLAIM VIA DISCORD</span>
                <ArrowDownRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* MODE 2: ADVANCED SETTINGS (PLAIN MODE) + FACILITY JUKEBOX & LAVERNE CONTROL DECK */
          <div id="welfare-panel-jukebox" className="flex flex-1 flex-col justify-between gap-3.5 p-4 sm:p-5">
            {/* ADVANCED SETTINGS: Plain Portfolio Mode (Low Stimulation) Toggle */}
            <div
              className={`border-2 p-3.5 transition-colors ${
                plainMode
                  ? 'border-[#35C97B] bg-[#0A1911]'
                  : 'border-[#26467A] bg-[#0B1221]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold tracking-[0.1em] uppercase">
                    <Leaf
                      className={`h-4 w-4 shrink-0 ${
                        plainMode ? 'text-[#35C97B]' : 'text-[#60A5FA]'
                      }`}
                    />
                    <span className={plainMode ? 'text-[#A8FFB1]' : 'text-[#DBEAFE]'}>
                      PLAIN PORTFOLIO MODE (LOW STIMULATION)
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] leading-relaxed text-[#9BB4D8]">
                    Hides Laverne, disables Ordeals, turns off scanlines/glitch effects, and skips
                    Containment Work mini-games for calm reading.
                  </p>
                </div>

                <button
                  id="plain-mode-toggle"
                  type="button"
                  role="switch"
                  aria-checked={plainMode}
                  onClick={togglePlainMode}
                  className={`clip-chamfer-sm inline-flex shrink-0 cursor-pointer items-center gap-2 border px-3.5 py-2 font-mono text-xs font-bold tracking-[0.12em] uppercase transition-colors ${
                    plainMode
                      ? 'border-[#1EF232] bg-[#1EF232] text-[#061109] hover:bg-[#6BFF7A]'
                      : 'border-[#3B82F6] bg-[#10203E] text-[#93C5FD] hover:bg-[#3B82F6] hover:text-[#060911]'
                  }`}
                >
                  <span>{plainMode ? 'ON — CALM' : 'OFF — FULL GAME'}</span>
                </button>
              </div>
            </div>

            {/* BGM Jukebox Module */}
            <div className="border border-[#1F3A6B] bg-[#0B1221] p-3.5">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#1B2F56] pb-2">
                <div className="flex items-center gap-2 font-mono text-xs font-bold tracking-[0.12em] text-[#93C5FD] uppercase">
                  <Music className="h-4 w-4 text-[#3B82F6]" />
                  <span>FACILITY AUDIO JUKEBOX</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-[#60A5FA] uppercase">
                  {soundMuted
                    ? 'MUTED'
                    : bgmTrack === 'ordeal'
                      ? 'NOW PLAYING: FIRST WARNING'
                      : 'NOW PLAYING: NEUTRAL 01'}
                </span>
              </div>

              {/* Track Switcher */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  id="jukebox-track-neutral"
                  type="button"
                  onClick={() => selectBgmTrack('neutral')}
                  className={`clip-chamfer-sm cursor-pointer border px-3 py-2 font-mono text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
                    bgmTrack === 'neutral'
                      ? 'border-[#1EF232] bg-[#1EF232]/20 text-[#A8FFB1]'
                      : 'border-[#243B64] bg-[#080E1A] text-[#93C5FD] hover:border-[#60A5FA]'
                  }`}
                >
                  ♪ NEUTRAL 01
                </button>
                <button
                  id="jukebox-track-ordeal"
                  type="button"
                  onClick={() => selectBgmTrack('ordeal')}
                  className={`clip-chamfer-sm cursor-pointer border px-3 py-2 font-mono text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
                    bgmTrack === 'ordeal'
                      ? 'border-[#E63946] bg-[#E63946]/25 text-[#FF9CA4]'
                      : 'border-[#243B64] bg-[#080E1A] text-[#93C5FD] hover:border-[#E63946]'
                  }`}
                >
                  ⚠ FIRST WARNING
                </button>
              </div>

              {/* Master Volume Slider & Mute Toggle (scales BGM + all SFX together) */}
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.1em] text-[#7FA6DE] uppercase">
                  <span>MASTER VOLUME (BGM &amp; SFX)</span>
                  <span className="font-bold text-[#93C5FD]">
                    {soundMuted ? `${volumePercent}% (MUTED)` : `${volumePercent}%`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    id="jukebox-mute-btn"
                    type="button"
                    onClick={toggleSoundMuted}
                    className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase transition-colors ${
                      soundMuted
                        ? 'border-[#E63946] bg-[#E63946]/20 text-[#FF8A93]'
                        : 'border-[#2B4878] bg-[#101C33] text-[#93C5FD] hover:border-[#60A5FA]'
                    }`}
                  >
                    {soundMuted ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{soundMuted ? 'UNMUTE' : 'MUTE'}</span>
                  </button>

                  <label htmlFor="jukebox-volume-slider" className="sr-only">
                    Master Volume for Facility Music and Sound Effects
                  </label>
                  <input
                    id="jukebox-volume-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={volumePercent}
                    onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                    className="h-1.5 flex-1 cursor-pointer accent-[#3B82F6]"
                  />
                  <span className="w-10 text-right font-mono text-[11px] font-bold text-[#93C5FD]">
                    {volumePercent}%
                  </span>
                </div>
              </div>
            </div>

            {/* Agent Laverne OC Profile + Direct Control Buttons */}
            <div className="flex flex-1 flex-col justify-between gap-3 border border-[#1F3A6B] bg-[#0B1221] p-3.5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center border border-[#2C4B80] bg-[#070B14] p-1">
                  <LaverneCompositePreview
                    className="h-full w-full"
                    label="Agent Laverne OC Profile"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-bold tracking-[0.06em] text-[#F4F39E] uppercase">
                      AGENT LAVERNE // OC UNIT
                    </h3>
                    <span className="border border-[#1EF232]/60 bg-[#1EF232]/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1EF232] uppercase">
                      PARASITE TREE E.G.O
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] leading-relaxed text-[#C7D2E5]">
                    Unhinged, alcoholic Parasite Tree gremlin with sharp teeth &amp; slit eyes.
                    Patrols the facility floor with a back-holstered crossbow and suppresses Dawn
                    Ordeals on sight.
                  </p>
                </div>
              </div>

              {/* Plain Mode / Sprite hidden / mobile helper notice */}
              {plainMode ? (
                <div className="border border-[#35C97B]/55 bg-[#0A1810] px-3 py-1.5 font-mono text-[10px] text-[#A8FFB1]">
                  Plain Portfolio Mode is active — Laverne&apos;s sprite &amp; Ordeals are paused.
                </div>
              ) : supportsLaverne && !showSprite ? (
                <div className="flex items-center justify-between gap-2 border border-[#F4A236]/55 bg-[#241809] px-3 py-2 font-mono text-[10px] text-[#F4D35E]">
                  <span>Laverne&apos;s floor sprite is currently hidden.</span>
                  <button
                    type="button"
                    onClick={toggleShowSprite}
                    className="inline-flex cursor-pointer items-center gap-1 border border-[#F4F39E] bg-[#F4F39E] px-2 py-0.5 font-bold text-[#0A0A0A] uppercase"
                  >
                    <Eye className="h-3 w-3" />
                    SHOW SPRITE
                  </button>
                </div>
              ) : !supportsLaverne ? (
                <div className="border border-[#2A426E] bg-[#080D18] px-3 py-1.5 font-mono text-[10px] text-[#8AA4CC]">
                  Note: Interactive Laverne page doll runs on PC &amp; iPad/tablet viewports.
                </div>
              ) : null}

              {/* Direct Interactive Buttons: [Talk] [Dance] [Panic] + [Trigger Dawn Ordeal / Suppress] */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  id="laverne-deck-talk"
                  type="button"
                  disabled={plainMode || !supportsLaverne || !showSprite}
                  onClick={() => dispatchLaverneAction('talk')}
                  className="clip-chamfer-sm inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 border border-[#60A5FA] bg-[#10203E] px-3 py-2 font-mono text-xs font-bold tracking-[0.08em] text-[#DBEAFE] uppercase transition-colors hover:bg-[#3B82F6] hover:text-[#060911] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:text-[11px]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>[TALK]</span>
                </button>

                <button
                  id="laverne-deck-dance"
                  type="button"
                  disabled={plainMode || !supportsLaverne || !showSprite}
                  onClick={() => dispatchLaverneAction('dance')}
                  className="clip-chamfer-sm inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 border border-[#F4F39E] bg-[#242310] px-3 py-2 font-mono text-xs font-bold tracking-[0.08em] text-[#F4F39E] uppercase transition-colors hover:bg-[#F4F39E] hover:text-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:text-[11px]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>[DANCE]</span>
                </button>

                <button
                  id="laverne-deck-panic"
                  type="button"
                  disabled={plainMode || !supportsLaverne || !showSprite}
                  onClick={() => dispatchLaverneAction('panic')}
                  className="clip-chamfer-sm inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 border border-[#FF5964] bg-[#2B1014] px-3 py-2 font-mono text-xs font-bold tracking-[0.08em] text-[#FF8A93] uppercase transition-colors hover:bg-[#FF5964] hover:text-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:text-[11px]"
                >
                  <AlertOctagon className="h-3.5 w-3.5" />
                  <span>[PANIC]</span>
                </button>
              </div>

              <button
                id="laverne-deck-ordeal"
                type="button"
                disabled={plainMode || !supportsLaverne}
                onClick={() => {
                  if (isOrdealLive) {
                    suppressOrdeal()
                  } else if (!activeOrdeal) {
                    triggerOrdeal('manual')
                  }
                }}
                className={`clip-chamfer-sm inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 border-2 px-4 py-2.5 font-display text-sm font-bold tracking-[0.12em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isOrdealLive
                    ? 'border-[#1EF232] bg-[#1EF232]/20 text-[#A8FFB1] hover:bg-[#1EF232] hover:text-[#0A0A0A]'
                    : 'border-[#E63946] bg-[#2A0E12] text-[#FF8A93] hover:bg-[#E63946] hover:text-[#0A0A0A]'
                }`}
              >
                {isOrdealLive ? (
                  <>
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>SUPPRESS ACTIVE ORDEAL</span>
                  </>
                ) : (
                  <>
                    <AlertOctagon className="h-4 w-4 shrink-0" />
                    <span>TRIGGER DAWN ORDEAL</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      <DontTouchMeButton department="welfare" />
    </section>
  )
}
