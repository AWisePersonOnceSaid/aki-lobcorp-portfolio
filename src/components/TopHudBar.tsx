import {
  AlertOctagon,
  Eye,
  EyeOff,
  Leaf,
  MessageSquareText,
  ShieldCheck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { useFacility } from '../context/useFacility'
import { LobCorpEmblem } from './LobCorpEmblem'

/**
 * Global top industrial HUD bar pinned across the Facility Hub.
 * Hosts ANGELA BRIEFING, TRIGGER/SUPPRESS ORDEAL, Sprite Visibility Toggle,
 * Plain Mode indicator, Sound Mute, and Instant View.
 */
export function TopHudBar() {
  const {
    soundMuted,
    bgmTrack,
    instantView,
    plainMode,
    showSprite,
    supportsLaverne,
    toggleSoundMuted,
    toggleInstantView,
    togglePlainMode,
    toggleShowSprite,
    phase,
    portfolioData,
    activeOrdeal,
    activeDialogue,
    triggerOrdeal,
    openAngelaBriefing,
  } = useFacility()

  const status = portfolioData.profile.status
  const isOrdealLive = activeOrdeal?.status === 'active'
  const isWarningTrack = isOrdealLive || bgmTrack === 'ordeal'

  const statusClasses =
    status === 'OPEN'
      ? 'border-[#1EF232] bg-[#1EF232]/15 text-[#1EF232]'
      : status === 'WAITLIST'
        ? 'border-[#F7E82B] bg-[#F7E82B]/15 text-[#F7E82B]'
        : 'border-[#E61E2A] bg-[#E61E2A]/15 text-[#E61E2A]'

  return (
    <header
      id="facility-top-hud"
      className="fixed inset-x-0 top-0 z-40 h-14 border-b-2 border-[#38382C] bg-[#0A0A0A]/95 backdrop-blur-xs"
    >
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: Compact Facility Identifier */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <LobCorpEmblem size={30} className="shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold tracking-[0.12em] text-[#F4F39E] uppercase truncate">
                AKI SATO // L-CORP
              </span>
              <span
                className={`hidden border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase sm:inline-block ${statusClasses}`}
              >
                COMMISSIONS: {status}
              </span>
            </div>
            <div className="hidden font-mono text-[10px] tracking-[0.14em] text-[#87865B] uppercase lg:block">
              DAY 01 // SECTOR:{' '}
              {plainMode
                ? 'PLAIN PORTFOLIO MODE'
                : phase === 'loading'
                  ? 'TITLE TERMINAL'
                  : isOrdealLive
                    ? 'ORDEAL IN PROGRESS'
                    : 'FACILITY HUB'}
            </div>
          </div>
        </div>

        {/* Right: Global Controls */}
        <nav aria-label="Facility HUD Controls" className="flex items-center gap-1.5 sm:gap-2">
          {/* PLAIN MODE quick exit pill when active */}
          {phase === 'hub' && plainMode && (
            <button
              id="hud-plain-mode-pill"
              type="button"
              onClick={togglePlainMode}
              title="Plain Portfolio Mode is ON — click to restore full interactive Lobotomy Corp mode"
              className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#35C97B] bg-[#35C97B]/18 px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-[0.08em] text-[#35C97B] uppercase transition-colors hover:bg-[#35C97B] hover:text-[#0A0A0A] sm:px-3"
            >
              <Leaf className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">PLAIN MODE: ON</span>
              <span className="xl:hidden">PLAIN</span>
            </button>
          )}

          {/* ANGELA BRIEFING button (shown in Hub phase) */}
          {phase === 'hub' && (
            <button
              id="hud-angela-briefing"
              type="button"
              onClick={openAngelaBriefing}
              title="Open Angela's Visual Novel facility briefing"
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-[0.08em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7BC4FA] sm:px-3 ${
                activeDialogue
                  ? 'border-[#7BC4FA] bg-[#7BC4FA] text-[#0A0A0A]'
                  : 'border-[#7BC4FA]/75 bg-[#7BC4FA]/12 text-[#7BC4FA] hover:bg-[#7BC4FA] hover:text-[#0A0A0A]'
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">ANGELA BRIEFING</span>
              <span className="xl:hidden">ANGELA</span>
            </button>
          )}

          {/* TRIGGER ORDEAL / ORDEAL LOCKED button (hidden in Plain Mode) */}
          {phase === 'hub' && !plainMode && (
            <button
              id="hud-trigger-ordeal"
              type="button"
              disabled={Boolean(activeOrdeal)}
              onClick={() => triggerOrdeal('manual')}
              title={
                activeOrdeal
                  ? `${activeOrdeal.title} is in progress — wait for Agent Laverne to suppress it`
                  : 'Trigger a random Dawn Ordeal (Crimson, Amber, Green, or Violet)'
              }
              className={`clip-chamfer-sm inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E63946] sm:px-3 ${
                activeOrdeal
                  ? 'cursor-not-allowed border-[#F4A236]/55 bg-[#2A150B]/80 text-[#F4A236]/85 opacity-80'
                  : 'cursor-pointer border-[#E63946]/75 bg-[#E63946]/12 text-[#E63946] hover:bg-[#E63946] hover:text-[#0A0A0A]'
              }`}
            >
              {activeOrdeal ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xl:inline">
                    {activeOrdeal.status === 'suppressed' ? 'SUPPRESSED' : 'ORDEAL ACTIVE'}
                  </span>
                  <span className="xl:hidden">ACTIVE</span>
                </>
              ) : (
                <>
                  <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xl:inline">TRIGGER ORDEAL</span>
                  <span className="xl:hidden">ORDEAL</span>
                </>
              )}
            </button>
          )}

          {/* Sprite Visibility Toggle (Desktop & Tablet only, hidden in Plain Mode) */}
          {phase === 'hub' && supportsLaverne && !plainMode && (
            <button
              id="hud-sprite-toggle"
              type="button"
              onClick={toggleShowSprite}
              aria-pressed={!showSprite}
              title={
                showSprite
                  ? 'Hide Agent Laverne & roaming Ordeal sprites for distraction-free reading'
                  : 'Show Agent Laverne & roaming Ordeal sprites'
              }
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1EF232] sm:px-3 ${
                showSprite
                  ? 'border-[#35C97B]/75 bg-[#35C97B]/12 text-[#35C97B] hover:border-[#1EF232] hover:bg-[#35C97B]/20'
                  : 'border-[#F4A236]/75 bg-[#241809] text-[#F4A236] hover:border-[#F4F39E] hover:text-[#F4F39E]'
              }`}
            >
              {showSprite ? (
                <Eye className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden xl:inline">
                {showSprite ? 'SPRITE: ON' : 'SPRITE: HIDDEN'}
              </span>
              <span className="xl:hidden">{showSprite ? 'SPRITE' : 'HIDDEN'}</span>
            </button>
          )}

          {/* Sound Mute Toggle */}
          <button
            id="hud-sound-toggle"
            type="button"
            onClick={toggleSoundMuted}
            aria-pressed={soundMuted}
            title={soundMuted ? 'Unmute facility music & SFX' : 'Mute facility music & SFX'}
            className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F39E] sm:px-3 ${
              soundMuted
                ? 'border-[#E63946] bg-[#E63946]/15 text-[#E63946] hover:bg-[#E63946]/25'
                : isWarningTrack
                  ? 'border-[#E61E2A] bg-[#240B0E] text-[#FF5964] hover:border-[#F4F39E]'
                  : 'border-[#5C5B44] bg-[#161612] text-[#F4F39E] hover:border-[#F4F39E] hover:bg-[#1E1E18]'
            }`}
          >
            {soundMuted ? (
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {soundMuted
                ? 'SOUND: MUTED'
                : phase === 'hub'
                  ? isWarningTrack
                    ? '♪ FIRST WARNING'
                    : '♪ NEUTRAL 01'
                  : 'SOUND: ON'}
            </span>
            <span className="sm:hidden">{soundMuted ? 'MUTE' : 'SFX'}</span>
          </button>

          {/* Instant View / Skip Animations Toggle */}
          <button
            id="hud-instant-view-toggle"
            type="button"
            onClick={toggleInstantView}
            aria-pressed={instantView}
            title="Skip animations and Work mini-game for faster commission & price browsing"
            className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F39E] sm:px-3 ${
              instantView
                ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A] hover:bg-[#FAF9BE]'
                : 'border-[#5C5B44] bg-[#161612] text-[#F4F39E] hover:border-[#F4F39E] hover:bg-[#1E1E18]'
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">
              {instantView ? 'INSTANT VIEW: ON' : 'INSTANT VIEW / SKIP ANIM'}
            </span>
            <span className="md:hidden">{instantView ? 'INSTANT: ON' : 'INSTANT VIEW'}</span>
          </button>
        </nav>
      </div>
    </header>
  )
}
