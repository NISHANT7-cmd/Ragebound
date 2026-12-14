import React from 'react';
import { ArrowRight, LayoutGrid, RotateCcw } from 'lucide-react';
import { LevelDef, SaveData } from '../game/types';
import { levelManager } from '../game/levels/levelManager';
import { StickFigureVictorySvg } from './Logo';

interface LevelCompleteModalProps {
  level: LevelDef;
  elapsedMs: number;
  levelDeaths: number;
  nextLevel: LevelDef | null;
  saveData: SaveData;
  onNextLevel: () => void;
  onReplay: () => void;
  onLevelSelect: () => void;
}

function formatTotalDuration(totalMs: number): string {
  const totalSec = Math.max(0, totalMs / 1000);
  if (totalSec < 60) {
    return `${totalSec.toFixed(1)}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${mins}m ${secs}s`;
}

export const LevelCompleteModal: React.FC<LevelCompleteModalProps> = ({
  level,
  elapsedMs,
  levelDeaths,
  nextLevel,
  saveData,
  onNextLevel,
  onReplay,
  onLevelSelect,
}) => {
  const seconds = (elapsedMs / 1000).toFixed(2);
  const isWorld01Finale = level.id === 'w1-l20';

  if (isWorld01Finale) {
    const world = levelManager.getWorld(1);
    const worldTotalTimeMs = (world?.levels ?? []).reduce((sum, lvl) => {
      const best = saveData.levelStats[lvl.id]?.bestTimeMs;
      return sum + (typeof best === 'number' ? best : 0);
    }, 0);

    return (
      <div
        className="fixed inset-0 z-40 bg-[#0D0D0D]/60 backdrop-blur-xs flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="world-complete-title"
      >
        <div className="w-full max-w-md bg-white border-2 border-[#0D0D0D] rounded-2xl p-6 sm:p-7 shadow-2xl flex flex-col items-center text-center">
          <p className="text-[11px] font-mono-num font-bold text-[#E11D2E] uppercase tracking-[0.2em]">
            Level 20 Cleared · Finale
          </p>

          <h2
            id="world-complete-title"
            className="mt-1.5 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0D0D0D] uppercase leading-none"
          >
            WORLD 01 <span className="text-[#E11D2E]">COMPLETE</span>
          </h2>

          <div className="mt-2.5 space-y-0.5">
            <p className="font-display font-bold text-sm sm:text-base tracking-[0.14em] text-[#0D0D0D] uppercase">
              THE BEGINNING IS OVER.
            </p>
            <p className="text-xs sm:text-sm font-semibold tracking-[0.1em] text-[#525252] uppercase">
              YOU SURVIVED RAGEBOUND.
            </p>
          </div>

          {/* Animated monochrome + crimson victory figure */}
          <div className="relative my-3 flex items-center justify-center">
            <div
              className="absolute w-24 h-24 rounded-full border-2 border-[#E11D2E]/25 animate-ping [animation-duration:2.2s]"
              aria-hidden="true"
            />
            <StickFigureVictorySvg className="relative w-28 h-28 animate-bounce" />
          </div>

          {/* Level 20 + World 01 cumulative stats */}
          <div className="w-full py-3 border-y border-[#E5E5E5] grid grid-cols-2 gap-y-3 divide-x divide-[#EFEFEF]">
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-semibold text-[#737373] uppercase tracking-wider">
                Level 20 Time
              </span>
              <span className="mt-0.5 font-mono-num font-bold text-base text-[#0D0D0D]">
                {seconds}s
              </span>
            </div>
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-semibold text-[#737373] uppercase tracking-wider">
                Level 20 Deaths
              </span>
              <span
                className={`mt-0.5 font-mono-num font-bold text-base ${
                  levelDeaths === 0 ? 'text-[#0D0D0D]' : 'text-[#E11D2E]'
                }`}
              >
                {levelDeaths}
              </span>
            </div>
            <div className="flex flex-col items-center px-2 pt-2.5 border-t border-[#F0F0F0]">
              <span className="text-[10px] font-semibold text-[#737373] uppercase tracking-wider">
                World 01 Time
              </span>
              <span className="mt-0.5 font-mono-num font-bold text-base text-[#0D0D0D]">
                {formatTotalDuration(worldTotalTimeMs || elapsedMs)}
              </span>
            </div>
            <div className="flex flex-col items-center px-2 pt-2.5 border-t border-[#F0F0F0]">
              <span className="text-[10px] font-semibold text-[#737373] uppercase tracking-wider">
                Total Deaths
              </span>
              <span className="mt-0.5 font-mono-num font-bold text-base text-[#E11D2E]">
                {saveData.totalDeaths}
              </span>
            </div>
          </div>

          {/* Unlocked World 02: MUD BLOCK WORLD callout */}
          <div className="mt-4 w-full px-4 py-2.5 rounded-xl bg-[#4A260D] border-2 border-[#C87D28] flex items-center justify-between text-left">
            <div>
              <p className="font-display font-bold text-xs tracking-[0.12em] uppercase text-[#F5B942]">
                World 02 Unlocked
              </p>
              <p className="text-[11px] font-medium text-[#F7EEDB]">
                MUD BLOCK WORLD — Solid ground? Think again.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#F5B942] shrink-0" />
          </div>

          <div className="mt-4 w-full flex flex-col gap-2.5">
            {nextLevel && (
              <button
                type="button"
                onClick={onNextLevel}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#5A2F11] text-[#FFF8E7] border-2 border-[#3A1C08] font-display font-bold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 hover:bg-[#7B441B] active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <span>Enter World 02 · Level {String(nextLevel.levelNumber).padStart(2, '0')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onReplay}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0D0D0D] text-white font-display font-bold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 hover:bg-[#E11D2E] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D2E] focus-visible:ring-offset-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Replay Level 20</span>
            </button>

            <button
              type="button"
              onClick={onLevelSelect}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-white text-[#0D0D0D] border-2 border-[#0D0D0D] font-display font-semibold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 hover:bg-[#0D0D0D] hover:text-white active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>World &amp; Level Select</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isWorld02Finale = level.id === 'w2-l40';

  if (isWorld02Finale) {
    const world2 = levelManager.getWorld(2);
    const world2TotalTimeMs = (world2?.levels ?? []).reduce((sum, lvl) => {
      const best = saveData.levelStats[lvl.id]?.bestTimeMs;
      return sum + (typeof best === 'number' ? best : 0);
    }, 0);

    return (
      <div
        className="fixed inset-0 z-40 bg-[#1B0C03]/75 backdrop-blur-xs flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="world02-complete-title"
      >
        <div className="w-full max-w-md bg-[#FFF8EB] border-2 border-[#4A260D] rounded-2xl p-6 sm:p-7 shadow-2xl flex flex-col items-center text-center text-[#3A1C08]">
          <p className="text-[11px] font-mono-num font-bold text-[#EA580C] uppercase tracking-[0.2em]">
            Level 40 Cleared · Final Escape
          </p>

          <h2
            id="world02-complete-title"
            className="mt-1.5 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#3A1C08] uppercase leading-none"
          >
            WORLD 02 <span className="text-[#D93B1C]">COMPLETE</span>
          </h2>

          <div className="mt-2.5 space-y-0.5">
            <p className="font-display font-bold text-sm sm:text-base tracking-[0.14em] text-[#5A2F11] uppercase">
              MUD BLOCK WORLD CONQUERED.
            </p>
            <p className="text-xs sm:text-sm font-semibold tracking-[0.08em] text-[#7B4B24] uppercase">
              YOU SURVIVED THE FINAL HELL.
            </p>
          </div>

          <div className="relative my-3 flex items-center justify-center">
            <div
              className="absolute w-24 h-24 rounded-full border-2 border-[#EA580C]/35 animate-ping [animation-duration:2.2s]"
              aria-hidden="true"
            />
            <StickFigureVictorySvg className="relative w-28 h-28 animate-bounce" />
          </div>

          {/* Level 40 + World 02 cumulative stats */}
          <div className="w-full py-3 border-y border-[#E0CCA8] grid grid-cols-2 gap-y-3 divide-x divide-[#E0CCA8]">
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-semibold text-[#8C5B32] uppercase tracking-wider">
                Level 40 Time
              </span>
              <span className="mt-0.5 font-mono-num font-bold text-base text-[#3A1C08]">
                {seconds}s
              </span>
            </div>
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-semibold text-[#8C5B32] uppercase tracking-wider">
                Level 40 Deaths
              </span>
              <span
                className={`mt-0.5 font-mono-num font-bold text-base ${
                  levelDeaths === 0 ? 'text-[#4E7A11]' : 'text-[#C83518]'
                }`}
              >
                {levelDeaths}
              </span>
            </div>
            <div className="flex flex-col items-center px-2 pt-2.5 border-t border-[#EBDCBF]">
              <span className="text-[10px] font-semibold text-[#8C5B32] uppercase tracking-wider">
                World 02 Time
              </span>
              <span className="mt-0.5 font-mono-num font-bold text-base text-[#3A1C08]">
                {formatTotalDuration(world2TotalTimeMs || elapsedMs)}
              </span>
            </div>
            <div className="flex flex-col items-center px-2 pt-2.5 border-t border-[#EBDCBF]">
              <span className="text-[10px] font-semibold text-[#8C5B32] uppercase tracking-wider">
                Total Deaths
              </span>
              <span className="mt-0.5 font-mono-num font-bold text-base text-[#C83518]">
                {saveData.totalDeaths}
              </span>
            </div>
          </div>

          <div className="mt-4 w-full px-4 py-2.5 rounded-xl bg-[#4A260D] border-2 border-[#C87D28] text-center">
            <p className="font-display font-bold text-xs tracking-[0.14em] uppercase text-[#F5B942]">
              New World Coming Soon · World 03
            </p>
            <p className="text-[11px] font-medium text-[#F7EEDB]">
              All 20 Block World stages conquered. The next nightmare is on the way.
            </p>
          </div>

          <div className="mt-4 w-full flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#4A260D] text-[#FFF8E7] font-display font-bold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 hover:bg-[#EA580C] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Replay Level 40</span>
            </button>

            <button
              type="button"
              onClick={onLevelSelect}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-transparent text-[#4A260D] border-2 border-[#4A260D] font-display font-semibold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 hover:bg-[#4A260D] hover:text-[#FFF8E7] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>World &amp; Level Select</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isLandslideBossVictory = level.id === 'w2-l32';

  if (isLandslideBossVictory) {
    return (
      <div
        className="fixed inset-0 z-40 bg-[#231004]/70 backdrop-blur-xs flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="boss-victory-title"
      >
        <div className="w-full max-w-md bg-[#FFF8EB] border-2 border-[#4A260D] rounded-2xl p-6 sm:p-7 shadow-2xl flex flex-col items-center text-center text-[#3A1C08]">
          <p className="text-[11px] font-mono-num font-bold text-[#EA580C] uppercase tracking-[0.2em]">
            World 02 · Level 32 · Boss Defeated
          </p>

          <h2
            id="boss-victory-title"
            className="mt-1.5 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#3A1C08] uppercase leading-none"
          >
            THE LANDSLIDE <span className="text-[#D93B1C]">COLLAPSED</span>
          </h2>

          <div className="mt-2.5 space-y-0.5">
            <p className="font-display font-bold text-sm sm:text-base tracking-[0.12em] text-[#5A2F11] uppercase">
              YOU OUTSMARTED THE MOUNTAIN.
            </p>
            <p className="text-xs font-semibold text-[#7B4B24]">
              RAGEBOUND: WORLD 02 BOSS CHAPTER CLEARED
            </p>
          </div>

          <div className="relative my-3 flex items-center justify-center">
            <div
              className="absolute w-24 h-24 rounded-full border-2 border-[#EA580C]/35 animate-ping [animation-duration:2.2s]"
              aria-hidden="true"
            />
            <StickFigureVictorySvg className="relative w-28 h-28 animate-bounce" />
          </div>

          <div className="w-full py-3 border-y border-[#E0CCA8] grid grid-cols-2 divide-x divide-[#E0CCA8]">
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-semibold text-[#8C5B32] uppercase tracking-wider">
                Boss Time
              </span>
              <span className="mt-0.5 font-mono-num font-bold text-lg text-[#3A1C08]">
                {seconds}s
              </span>
            </div>
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-semibold text-[#8C5B32] uppercase tracking-wider">
                Deaths
              </span>
              <span
                className={`mt-0.5 font-mono-num font-bold text-lg ${
                  levelDeaths === 0 ? 'text-[#4E7A11]' : 'text-[#C83518]'
                }`}
              >
                {levelDeaths}
              </span>
            </div>
          </div>

          <div className="mt-5 w-full flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#4A260D] text-[#FFF8E7] font-display font-bold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 hover:bg-[#EA580C] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Rematch THE LANDSLIDE</span>
            </button>

            <button
              type="button"
              onClick={onLevelSelect}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-transparent text-[#4A260D] border-2 border-[#4A260D] font-display font-semibold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 hover:bg-[#4A260D] hover:text-[#FFF8E7] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>World &amp; Level Select</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isMudWorld = level.worldId === 2;
  const victoryLine =
    levelDeaths === 0
      ? 'Flawless run. Not even a scratch.'
      : levelDeaths <= 2
      ? 'Clean recovery. The traps are taking notes.'
      : nextLevel
      ? 'You survived. The next room is less forgiving.'
      : isMudWorld
      ? 'You survived Mud Block World’s opening gauntlet.'
      : 'You conquered all current stages of World 01.';

  return (
    <div
      className="fixed inset-0 z-40 bg-[#2B1506]/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-title"
    >
      <div
        className={`w-full max-w-sm border-2 rounded-2xl p-6 shadow-xl flex flex-col items-center text-center ${
          isMudWorld
            ? 'bg-[#FFF9EE] border-[#4A260D] text-[#3A1C08]'
            : 'bg-white border-[#0D0D0D] text-[#0D0D0D]'
        }`}
      >
        <p
          className={`text-xs font-mono-num font-semibold uppercase tracking-wider ${
            isMudWorld ? 'text-[#8C4F20]' : 'text-[#666666]'
          }`}
        >
          World {String(level.worldId).padStart(2, '0')} · Level {String(level.levelNumber).padStart(2, '0')}
        </p>

        <h2
          id="complete-title"
          className={`mt-1 font-display font-bold text-3xl sm:text-4xl tracking-tight uppercase leading-tight ${
            isMudWorld ? 'text-[#3A1C08]' : 'text-[#0D0D0D]'
          }`}
        >
          Level Complete!
        </h2>

        <StickFigureVictorySvg className="w-28 h-28 my-2" />

        <p
          className={`text-sm font-medium max-w-[260px] ${
            isMudWorld ? 'text-[#6F3B17]' : 'text-[#525252]'
          }`}
        >
          {victoryLine}
        </p>

        {/* Clean tabular run stats (no pill boxes) */}
        <div
          className={`mt-4 w-full py-3 border-y grid grid-cols-2 divide-x ${
            isMudWorld
              ? 'border-[#E0CCA8] divide-[#E0CCA8]'
              : 'border-[#EFEFEF] divide-[#EFEFEF]'
          }`}
        >
          <div className="flex flex-col items-center">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                isMudWorld ? 'text-[#8C5B32]' : 'text-[#737373]'
              }`}
            >
              Time
            </span>
            <span
              className={`mt-0.5 font-mono-num font-bold text-lg ${
                isMudWorld ? 'text-[#3A1C08]' : 'text-[#0D0D0D]'
              }`}
            >
              {seconds}s
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                isMudWorld ? 'text-[#8C5B32]' : 'text-[#737373]'
              }`}
            >
              Deaths
            </span>
            <span
              className={`mt-0.5 font-mono-num font-bold text-lg ${
                levelDeaths === 0
                  ? isMudWorld
                    ? 'text-[#4E7A11]'
                    : 'text-[#0D0D0D]'
                  : isMudWorld
                    ? 'text-[#C83518]'
                    : 'text-[#E11D2E]'
              }`}
            >
              {levelDeaths}
            </span>
          </div>
        </div>

        <div className="mt-5 w-full flex flex-col gap-2.5">
          {nextLevel ? (
            <button
              type="button"
              onClick={onNextLevel}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-display font-bold text-base tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap ${
                isMudWorld
                  ? 'bg-[#4A260D] text-[#FFF8E7] hover:bg-[#6A9D1A] hover:text-white'
                  : 'bg-[#0D0D0D] text-white hover:bg-[#E11D2E]'
              }`}
            >
              <span>Next Level · {String(nextLevel.levelNumber).padStart(2, '0')}</span>
              <ArrowRight className="w-4.5 h-4.5 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplay}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-display font-bold text-base tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap ${
                isMudWorld
                  ? 'bg-[#4A260D] text-[#FFF8E7] hover:bg-[#6A9D1A] hover:text-white'
                  : 'bg-[#0D0D0D] text-white hover:bg-[#E11D2E]'
              }`}
            >
              <RotateCcw className="w-4.5 h-4.5 shrink-0" />
              <span>Replay Level</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLevelSelect}
            className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl border-2 font-display font-semibold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap ${
              isMudWorld
                ? 'bg-transparent text-[#4A260D] border-[#4A260D] hover:bg-[#4A260D] hover:text-[#FFF8E7]'
                : 'bg-white text-[#0D0D0D] border-[#0D0D0D] hover:bg-[#0D0D0D] hover:text-white'
            }`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span>Level Select</span>
          </button>
        </div>
      </div>
    </div>
  );
};
