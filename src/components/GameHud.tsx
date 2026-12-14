import React from 'react';
import { ArrowDown, ArrowUp, Lock, Maximize2, Minimize2, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { RunHudSnapshot } from '../game/types';

interface GameHudProps {
  hud: RunHudSnapshot;
  muted: boolean;
  docked?: boolean;
  compact?: boolean;
  showFullscreenToggle?: boolean;
  isFullscreen?: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleFullscreen?: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  docked = false,
  compact = false,
  showFullscreenToggle = false,
  isFullscreen = false,
  onPause,
  onRestart,
  onToggleMute,
  onToggleFullscreen,
}) => {
  const seconds = (hud.elapsedMs / 1000).toFixed(1);
  const isMudWorld = hud.worldId === 2;

  const headerClass = docked
    ? `relative z-20 shrink-0 w-full px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2 border-b ${
        isMudWorld
          ? 'bg-[#E8D7BA] border-[#8B5523]/30'
          : 'bg-[#F2F2F0] border-[#0D0D0D]/12'
      }`
    : compact
      ? 'pointer-events-none absolute top-0 left-0 right-0 z-20 px-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] flex items-start justify-between gap-2'
      : 'pointer-events-none absolute top-0 left-0 right-0 z-20 px-4 sm:px-6 pt-3 sm:pt-4 flex items-start justify-between gap-3';

  const btnSizeClass = compact || docked ? 'w-9 h-9 min-w-[36px] min-h-[36px]' : 'w-10 h-10';

  return (
    <header className={headerClass}>
      {/* Left zone: World & Level indicators */}
      <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div
          className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 sm:gap-2 shadow-sm shrink-0 ${
            isMudWorld
              ? 'bg-[#4A260D] border border-[#C87D28]/70 text-[#FFF8E7]'
              : 'bg-[#0D0D0D] text-white'
          }`}
        >
          <span
            className={`font-display font-bold text-xs sm:text-sm tracking-wider uppercase whitespace-nowrap ${
              isMudWorld ? 'text-[#F5B942]' : ''
            }`}
          >
            W{String(hud.worldId).padStart(2, '0')}
          </span>
          <span className={isMudWorld ? 'text-[#A6632E]' : 'text-[#525252]'} aria-hidden="true">
            ·
          </span>
          <span className="font-mono-num font-bold text-xs sm:text-sm whitespace-nowrap">
            LVL {String(hud.levelNumber).padStart(2, '0')}
          </span>
        </div>

        <div className={`${docked ? 'flex' : 'hidden sm:flex'} flex-col justify-center min-w-0`}>
          <span
            className={`font-display font-bold text-[11px] sm:text-xs tracking-[0.07em] uppercase leading-tight truncate max-w-[130px] sm:max-w-[220px] ${
              isMudWorld ? 'text-[#3A1C08]' : 'text-[#0D0D0D]'
            }`}
          >
            {hud.levelTitle}
          </span>
          {/* Minimalist horizontal level progress bar */}
          <div
            className={`mt-1 w-20 sm:w-28 h-1.5 rounded-full overflow-hidden ${
              isMudWorld ? 'bg-[#D2BC97]' : 'bg-[#E0E0DC]'
            }`}
          >
            <div
              className={`h-full transition-all duration-100 ${
                isMudWorld ? 'bg-[#6A9D1A]' : 'bg-[#0D0D0D]'
              }`}
              style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Right zone: Quiet tabular stats + functional controls */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div
          className={`${
            docked ? 'hidden min-[400px]:flex' : 'hidden xs:flex sm:flex'
          } items-center gap-2 px-2.5 py-1.5 text-xs font-mono-num backdrop-blur-xs rounded-lg border whitespace-nowrap ${
            isMudWorld
              ? 'text-[#4A260D] bg-[#FFF8EB]/90 border-[#B88954]/60'
              : 'text-[#404040] bg-white/85 border-[#E5E5E5]'
          }`}
        >
          <span>{seconds}s</span>
          <span aria-hidden="true">·</span>
          <span>
            <span
              className={
                hud.levelDeaths > 0
                  ? isMudWorld
                    ? 'text-[#C83518] font-bold'
                    : 'text-[#E11D2E] font-bold'
                  : ''
              }
            >
              {hud.levelDeaths}
            </span>{' '}
            {hud.levelDeaths === 1 ? 'death' : 'deaths'}
          </span>
        </div>

        {showFullscreenToggle && onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen (F)' : 'Enter fullscreen (F)'}
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
            className={`${btnSizeClass} rounded-lg border flex items-center justify-center active:scale-95 transition-all ${
              isMudWorld
                ? 'bg-[#FFF8EB]/90 border-[#9D6938] text-[#4A260D] hover:border-[#4A260D]'
                : 'bg-white/90 border-[#D4D4D4] text-[#0D0D0D] hover:border-[#0D0D0D]'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          title={muted ? 'Unmute' : 'Mute'}
          className={`${btnSizeClass} rounded-lg border flex items-center justify-center active:scale-95 transition-all ${
            isMudWorld
              ? 'bg-[#FFF8EB]/90 border-[#9D6938] text-[#4A260D] hover:border-[#4A260D]'
              : 'bg-white/90 border-[#D4D4D4] text-[#0D0D0D] hover:border-[#0D0D0D]'
          }`}
        >
          {muted ? (
            <VolumeX className={`w-4 h-4 ${isMudWorld ? 'text-[#C83518]' : 'text-[#E11D2E]'}`} />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onRestart}
          aria-label="Restart level (R)"
          title="Restart (R)"
          className={`${btnSizeClass} rounded-lg border flex items-center justify-center active:scale-95 transition-all ${
            isMudWorld
              ? 'bg-[#FFF8EB]/90 border-[#9D6938] text-[#4A260D] hover:border-[#4A260D]'
              : 'bg-white/90 border-[#D4D4D4] text-[#0D0D0D] hover:border-[#0D0D0D]'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onPause}
          aria-label="Pause game (Escape)"
          title="Pause (Esc)"
          className={`${btnSizeClass} rounded-lg flex items-center justify-center active:scale-95 transition-all ${
            isMudWorld
              ? 'bg-[#4A260D] text-[#FFF8E7] border border-[#C87D28]/60 hover:bg-[#663514]'
              : 'bg-[#0D0D0D] text-white hover:bg-[#262626]'
          }`}
        >
          <Pause className="w-4 h-4 fill-current" />
        </button>
      </div>

      {/* Dedicated Boss Health Bar (Level 32) or Chase Banner (Level 31) */}
      {hud.bossHud && hud.bossHud.mode === 'boss' && (
        <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[max(3.5rem,env(safe-area-inset-top)+3rem)] sm:top-4 z-20 w-[min(92vw,340px)] sm:w-[min(42vw,380px)]">
          <div className="bg-[#2B1406]/92 border-2 border-[#C87D28] rounded-xl px-3 py-2 shadow-lg">
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-display font-bold tracking-[0.1em] uppercase">
              <span className="text-[#F5B942] truncate">{hud.bossHud.name}</span>
              <span className="text-[#FDE68A] font-mono-num shrink-0">
                {Math.round((hud.bossHud.hp / Math.max(1, hud.bossHud.maxHp)) * 100)}%
              </span>
            </div>

            {/* Segmented Health Bar with Phase Markers at 35% and 70% */}
            <div className="relative mt-1.5 h-3 w-full rounded-md bg-[#180A03] border border-[#6E3B16] overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  hud.bossHud.state === 'VULNERABLE'
                    ? 'bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#FEF08A]'
                    : 'bg-gradient-to-r from-[#991B1B] via-[#D93B1C] to-[#F97316]'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.bossHud.hp / Math.max(1, hud.bossHud.maxHp)) * 100))}%`,
                }}
              />
              {/* Phase 3 threshold marker (35%) */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#FFF8EB]/70"
                style={{ left: '35%' }}
                aria-hidden="true"
              />
              {/* Phase 2 threshold marker (70%) */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#FFF8EB]/70"
                style={{ left: '70%' }}
                aria-hidden="true"
              />
            </div>

            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono-num">
              <span className="text-[#E8CFA6] truncate">{hud.bossHud.phaseTitle}</span>
              {hud.bossHud.state === 'VULNERABLE' ? (
                <span className="text-[#FDE047] font-bold animate-pulse shrink-0">
                  WEAK POINT EXPOSED
                </span>
              ) : hud.bossHud.checkpointPhase && hud.bossHud.checkpointPhase > 1 ? (
                <span className="text-[#A3E635] font-semibold shrink-0">
                  CP · P{hud.bossHud.checkpointPhase}
                </span>
              ) : null}
            </div>
          </div>

          {hud.bossHud.bannerText && (
            <div className="mt-1.5 text-center">
              <span className="inline-block px-3 py-1 rounded-md bg-[#3A1C08]/92 border border-[#F59E0B]/80 text-[#FEF08A] font-display font-bold text-[11px] tracking-[0.12em] uppercase shadow">
                {hud.bossHud.bannerText}
              </span>
            </div>
          )}
        </div>
      )}

      {hud.bossHud && hud.bossHud.mode === 'chase' && hud.bossHud.bannerText && (
        <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[max(3.6rem,env(safe-area-inset-top)+3rem)] sm:top-4 z-20">
          <div className="px-3.5 py-1.5 rounded-lg bg-[#3A1C08]/92 border-2 border-[#EA580C] text-[#FEF08A] font-display font-bold text-xs tracking-[0.12em] uppercase shadow-lg">
            {hud.bossHud.bannerText}
          </div>
        </div>
      )}

      {/* Gravity Orientation Indicator (World 02 Batch 05: Levels 33–35) */}
      {hud.gravityHud && (
        <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[max(3.5rem,env(safe-area-inset-top)+3rem)] sm:top-3.5 z-20 flex flex-col items-center gap-1">
          <div
            className={`px-3 py-1 rounded-lg border-2 flex items-center gap-1.5 font-display font-bold text-[11px] tracking-[0.1em] uppercase shadow-md transition-colors duration-150 ${
              hud.gravityHud.locked
                ? 'bg-[#3A1C08]/92 border-[#B45309] text-[#FDE68A]'
                : hud.gravityHud.dir === -1
                  ? 'bg-[#4A260D]/95 border-[#F59E0B] text-[#FEF3C7]'
                  : 'bg-[#FFF8EB]/92 border-[#8B5523] text-[#4A260D]'
            }`}
          >
            {hud.gravityHud.dir === -1 ? (
              <ArrowUp className="w-3.5 h-3.5 text-[#F59E0B]" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-[#6A9D1A]" />
            )}
            <span>{hud.gravityHud.dir === -1 ? 'INVERTED' : 'NORMAL'}</span>
            {hud.gravityHud.locked && (
              <>
                <span className="opacity-45" aria-hidden="true">·</span>
                <Lock className="w-3 h-3 text-[#F59E0B]" />
                <span>LOCKED</span>
              </>
            )}
          </div>
          {hud.gravityHud.bannerText && (
            <span className="px-2.5 py-0.5 rounded-md bg-[#3A1C08]/92 border border-[#A3E635]/80 text-[#ECFCCB] font-display font-bold text-[10px] tracking-[0.12em] uppercase shadow">
              {hud.gravityHud.bannerText}
            </span>
          )}
        </div>
      )}
    </header>
  );
};
