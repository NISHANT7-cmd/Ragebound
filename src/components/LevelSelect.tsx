import React, { useState } from 'react';
import { ArrowLeft, Check, Lock, Play } from 'lucide-react';
import { DEV_UNLOCK_ALL_LEVELS } from '../game/config';
import { LevelDef, SaveData } from '../game/types';
import { levelManager } from '../game/levels/levelManager';

interface LevelSelectProps {
  saveData: SaveData;
  onSelectLevel: (levelId: string) => void;
  onBack: () => void;
}

function formatTime(ms: number | null | undefined): string {
  if (ms == null) return '--';
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Miniature SVG preview rendered directly from the level's actual geometry.
 * Automatically adapts to World 01 monochrome or World 02 Mud Block World palette.
 */
const LevelSchematic: React.FC<{ level: LevelDef; locked: boolean }> = ({ level, locked }) => {
  const vw = level.width;
  const vh = level.height;
  const isMudWorld = level.worldId === 2;

  const platFill = isMudWorld ? '#7B441B' : '#0D0D0D';
  const platStroke = isMudWorld ? '#3A1C08' : 'none';
  const wallFill = isMudWorld ? '#5E3010' : '#0D0D0D';
  const stickColor = isMudWorld ? '#14110E' : '#0D0D0D';
  const knobColor = isMudWorld ? '#FDE047' : '#FFFFFF';

  return (
    <div
      className={`relative w-full aspect-[16/9] border-b overflow-hidden ${
        isMudWorld ? 'bg-[#F7EEDB] border-[#9D6938]/50' : 'bg-[#FAFAFA] border-[#E5E5E5]'
      }`}
    >
      <svg
        viewBox={`0 0 ${vw} ${vh}`}
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full ${locked ? 'opacity-35' : 'opacity-100'}`}
        aria-hidden="true"
      >
        {/* Distant khaki silhouette towers in Mud Block World previews */}
        {isMudWorld && (
          <g fill="#DFCFB4">
            <rect x={vw * 0.08} y={vh * 0.34} width={vw * 0.09} height={vh * 0.66} />
            <rect x={vw * 0.28} y={vh * 0.26} width={vw * 0.11} height={vh * 0.74} />
            <rect x={vw * 0.54} y={vh * 0.3} width={vw * 0.1} height={vh * 0.7} />
            <rect x={vw * 0.78} y={vh * 0.24} width={vw * 0.12} height={vh * 0.76} />
          </g>
        )}

        {/* Static platforms */}
        {level.platforms.map((p) => {
          const isDeco = isMudWorld && (p.id.includes('deco') || p.id.includes('ceil') || p.id.includes('wall'));
          return (
            <g key={p.id}>
              <rect
                x={p.x}
                y={p.y}
                width={p.width}
                height={p.height}
                fill={isDeco ? wallFill : platFill}
                stroke={platStroke}
                strokeWidth={isMudWorld ? 4 : 0}
              />
              {isMudWorld && !isDeco && (
                <rect x={p.x} y={p.y} width={p.width} height={Math.min(14, p.height * 0.35)} fill="#6A9D1A" />
              )}
            </g>
          );
        })}

        {/* Static spikes */}
        {level.spikes.map((s) => {
          const count = Math.max(2, Math.round(s.width / 22));
          const step = s.width / count;
          return (
            <g key={s.id} fill={platFill}>
              {Array.from({ length: count }).map((_, i) => {
                const sx = s.x + i * step;
                return (
                  <polygon
                    key={i}
                    points={`${sx},${s.y + s.height} ${sx + step * 0.5},${s.y} ${sx + step},${s.y + s.height}`}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Disguised floor & platform silhouettes (zero trap spoilers before playing!) */}
        {level.traps.map((t) => {
          if (
            t.type === 'collapsingPlatform' ||
            t.type === 'fakeFloor' ||
            t.type === 'fakeSafeZone' ||
            t.type === 'patienceTrap' ||
            t.type === 'memoryTrap' ||
            t.type === 'secondVisitTrap' ||
            t.type === 'falsePrediction' ||
            (t.type === 'conditionalPlatform' && t.startsSolid) ||
            (t.type === 'disappearingBlock' && !t.startsHidden) ||
            (t.type === 'teleportBlock' && !t.startsHidden && t.teleportBlockMode !== 'formBridge') ||
            t.type === 'duplicatingBlock'
          ) {
            return (
              <g key={t.id}>
                <rect
                  x={t.x}
                  y={t.y}
                  width={t.width}
                  height={t.height}
                  fill={platFill}
                  stroke={platStroke}
                  strokeWidth={isMudWorld ? 4 : 0}
                />
                {isMudWorld && (
                  <rect x={t.x} y={t.y} width={t.width} height={Math.min(10, t.height * 0.35)} fill="#6A9D1A" />
                )}
              </g>
            );
          }
          if (t.type === 'movingPlatform' || (t.type === 'movingBlock' && !t.startsHidden && !t.isHazard)) {
            return (
              <rect
                key={t.id}
                x={t.x}
                y={t.y}
                width={t.width}
                height={t.height}
                rx="3"
                fill={isMudWorld ? '#C98132' : '#0D0D0D'}
                stroke={isMudWorld ? '#462209' : 'none'}
                strokeWidth={isMudWorld ? 4 : 0}
              />
            );
          }
          if (t.type === 'rotatingBlock') {
            return (
              <g key={t.id}>
                <circle
                  cx={t.x}
                  cy={t.y}
                  r={t.orbitRadius ?? 76}
                  fill="none"
                  stroke="#7B441B"
                  strokeWidth="6"
                  strokeDasharray="16 12"
                  opacity="0.55"
                />
                <rect x={t.x - 16} y={t.y - 16} width="32" height="32" fill="#5E3010" stroke="#C98132" strokeWidth="5" />
              </g>
            );
          }
          if (t.type === 'fakeExit' || t.type === 'falseVictory') {
            return (
              <g key={t.id}>
                <rect
                  x={t.x}
                  y={t.y}
                  width={t.width}
                  height={t.height}
                  rx="4"
                  fill={isMudWorld ? '#4A260D' : '#0D0D0D'}
                  stroke={isMudWorld ? '#F59E0B' : 'none'}
                  strokeWidth={isMudWorld ? 6 : 0}
                />
                <circle cx={t.x + t.width - 10} cy={t.y + t.height * 0.54} r="3.5" fill={knobColor} />
              </g>
            );
          }
          if (t.type === 'fakeCheckpoint') {
            const poleX = t.x + t.width * 0.5;
            return (
              <g key={t.id}>
                <line
                  x1={poleX}
                  y1={t.y + t.height}
                  x2={poleX}
                  y2={t.y}
                  stroke="#0D0D0D"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <polygon
                  points={`${poleX},${t.y + 2} ${poleX + 26},${t.y + 12} ${poleX},${t.y + 24}`}
                  fill="#0D0D0D"
                />
              </g>
            );
          }
          return null;
        })}

        {/* Spawn stick figure dot */}
        <g transform={`translate(${level.spawn.x + 11}, ${level.spawn.y + 44})`}>
          <circle cx="0" cy="-38" r="8" fill={stickColor} />
          <line x1="0" y1="-30" x2="0" y2="-14" stroke={stickColor} strokeWidth="6" strokeLinecap="round" />
          <line x1="0" y1="-14" x2="-8" y2="0" stroke={stickColor} strokeWidth="5" strokeLinecap="round" />
          <line x1="0" y1="-14" x2="8" y2="0" stroke={stickColor} strokeWidth="5" strokeLinecap="round" />
        </g>

        {/* Exit Door (omitted from preview when concealed until final trigger) */}
        {!level.exit.hiddenUntilFlag && (
          <>
            <rect
              x={level.exit.x}
              y={level.exit.y}
              width={level.exit.width}
              height={level.exit.height}
              rx="4"
              fill={isMudWorld ? '#4A260D' : '#0D0D0D'}
              stroke={isMudWorld ? '#F59E0B' : 'none'}
              strokeWidth={isMudWorld ? 6 : 0}
            />
            <circle
              cx={level.exit.x + level.exit.width - 10}
              cy={level.exit.y + level.exit.height * 0.54}
              r="3.5"
              fill={knobColor}
            />
          </>
        )}
      </svg>

      {locked && (
        <div
          className={`absolute inset-0 flex items-center justify-center ${
            isMudWorld ? 'bg-[#F7EEDB]/75' : 'bg-[#FAFAFA]/60'
          }`}
        >
          <div
            className={`flex items-center gap-2 font-display font-semibold text-sm tracking-wider uppercase ${
              isMudWorld ? 'text-[#4A260D]' : 'text-[#0D0D0D]'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Locked</span>
          </div>
        </div>
      )}
    </div>
  );
};

export const LevelSelect: React.FC<LevelSelectProps> = ({
  saveData,
  onSelectLevel,
  onBack,
}) => {
  const worlds = levelManager.getWorlds();
  const initialWorldId = saveData.currentLevelId.startsWith('w2-') ? 2 : 1;
  const [selectedWorldId, setSelectedWorldId] = useState<number>(initialWorldId);

  const isComingSoonTab = selectedWorldId === 3;
  const world = isComingSoonTab ? worlds[0] : (levelManager.getWorld(selectedWorldId) ?? worlds[0]);
  if (!world) return null;

  const isMudWorld = !isComingSoonTab && world.id === 2;
  const isWorld2Unlocked = DEV_UNLOCK_ALL_LEVELS || Boolean(saveData.world01Completed || saveData.levelStats['w1-l20']?.completed);
  const activeWorldLocked = !isComingSoonTab && world.id === 2 && !isWorld2Unlocked;

  const allLevels = levelManager.getAllLevels();
  const totalCompletedCount = allLevels.filter((l) => saveData.levelStats[l.id]?.completed).length;
  const completedCount = isComingSoonTab
    ? totalCompletedCount
    : world.levels.filter((l) => saveData.levelStats[l.id]?.completed).length;

  return (
    <div
      className={`w-full h-full flex flex-col overflow-y-auto transition-colors duration-200 ${
        isComingSoonTab
          ? 'bg-[#120D0C] text-[#FAFAFA]'
          : isMudWorld
            ? 'bg-[#F5EBD6] text-[#3A1C08]'
            : 'bg-[#FAFAFA] text-[#0D0D0D]'
      }`}
    >
      <div className="w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 sm:py-9 flex-1 flex flex-col">
        {/* Top bar */}
        <div
          className={`flex items-center justify-between gap-4 pb-6 border-b ${
            isComingSoonTab
              ? 'border-[#2E2220]'
              : isMudWorld
                ? 'border-[#C7AE89]'
                : 'border-[#E5E5E5]'
          }`}
        >
          <button
            type="button"
            onClick={onBack}
            className={`min-h-[44px] px-4 py-2 rounded-lg font-display font-semibold text-sm tracking-[0.08em] uppercase inline-flex items-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${
              isComingSoonTab
                ? 'bg-[#261B18] text-white border border-[#4A3530] hover:bg-[#E11D2E]'
                : isMudWorld
                  ? 'bg-[#4A260D] text-[#FFF8E7] hover:bg-[#663514]'
                  : 'bg-[#0D0D0D] text-white hover:bg-[#262626]'
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back</span>
          </button>

          <div className="text-right">
            <p
              className={`text-xs font-mono-num ${
                isComingSoonTab
                  ? 'text-[#D4C5C1] font-semibold'
                  : isMudWorld
                    ? 'text-[#6F3B17] font-semibold'
                    : 'text-[#666666]'
              }`}
            >
              {isComingSoonTab
                ? `${totalCompletedCount} / ${allLevels.length} Total Cleared`
                : `${completedCount} / ${world.levels.length} Completed`}
            </p>
          </div>
        </div>

        {/* World Switcher Tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {worlds.map((w) => {
            const active = !isComingSoonTab && w.id === world.id;
            const lockedTab = w.id === 2 && !isWorld2Unlocked;
            const isW2Tab = w.id === 2;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWorldId(w.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border-2 font-display font-bold text-sm sm:text-base tracking-wider uppercase inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? isW2Tab
                      ? 'bg-[#5A2F11] border-[#3A1C08] text-[#F5B942] shadow-sm'
                      : 'bg-[#0D0D0D] border-[#0D0D0D] text-white'
                    : isComingSoonTab
                      ? 'bg-[#1D1513] border-[#3A2A26] text-[#D4C5C1] hover:border-[#E11D2E] hover:text-white'
                      : isMudWorld
                        ? 'bg-[#FFF8EB] border-[#B88954] text-[#5A2F11] hover:border-[#4A260D]'
                        : 'bg-white border-[#D4D4D4] text-[#525252] hover:border-[#0D0D0D] hover:text-[#0D0D0D]'
                }`}
              >
                {lockedTab && <Lock className="w-3.5 h-3.5 shrink-0" />}
                <span>
                  {w.code} — {w.name}
                </span>
              </button>
            );
          })}

          {/* World 03: New World Coming Soon Tab */}
          <button
            type="button"
            onClick={() => setSelectedWorldId(3)}
            className={`min-h-[44px] px-4 py-2 rounded-xl border-2 font-display font-bold text-sm sm:text-base tracking-wider uppercase inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              isComingSoonTab
                ? 'bg-[#E11D2E] border-[#E11D2E] text-white shadow-sm'
                : isMudWorld
                  ? 'bg-[#3A1C08]/10 border-dashed border-[#8C5B32] text-[#5A2F11] hover:border-[#4A260D]'
                  : 'bg-[#F5F5F4] border-dashed border-[#A3A3A3] text-[#404040] hover:border-[#0D0D0D] hover:text-[#0D0D0D]'
            }`}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>WORLD 03 — COMING SOON</span>
          </button>
        </div>

        {isComingSoonTab ? (
          <div className="mt-8 flex-1 flex flex-col items-center justify-center">
            <div className="w-full max-w-2xl rounded-2xl border-2 border-[#3A2624] bg-[#1A1210] p-7 sm:p-10 text-center shadow-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono-num font-bold tracking-[0.22em] uppercase text-[#E11D2E]">
                <Lock className="w-4 h-4 shrink-0" />
                <span>World 03 · Locked</span>
              </div>

              <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-5xl tracking-tight uppercase text-white leading-none">
                NEW WORLD <span className="text-[#E11D2E]">COMING SOON</span>
              </h2>

              <p className="mt-4 text-sm sm:text-base text-[#D4C5C1] max-w-lg mx-auto leading-relaxed">
                A brand-new RAGEBOUND nightmare is currently in forging. Conquer all 40 extreme
                hardcore levels across World 01 and World 02 to prepare for what awaits next.
              </p>

              <div className="mt-7 py-4 border-y border-[#2E2220] grid grid-cols-2 divide-x divide-[#2E2220]">
                <div className="flex flex-col items-center px-3">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A8580]">
                    Campaign Progress
                  </span>
                  <span className="mt-1 font-mono-num font-bold text-xl text-white">
                    {totalCompletedCount} / {allLevels.length}
                  </span>
                </div>
                <div className="flex flex-col items-center px-3">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A8580]">
                    Status
                  </span>
                  <span className="mt-1 font-display font-bold text-lg uppercase tracking-wider text-[#F5B942]">
                    In Development
                  </span>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedWorldId(1)}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white text-[#0D0D0D] font-display font-bold text-sm tracking-[0.08em] uppercase hover:bg-[#E11D2E] hover:text-white active:scale-[0.98] transition-all cursor-pointer"
                >
                  Return to World 01
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedWorldId(2)}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#4A260D] text-[#FFF8E7] border border-[#8C5B32] font-display font-bold text-sm tracking-[0.08em] uppercase hover:bg-[#663514] active:scale-[0.98] transition-all cursor-pointer"
                >
                  View World 02
                </button>
              </div>
            </div>
          </div>
        ) : (
        <>
        {/* Active World Header */}
        <div className="mt-6 mb-7">
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg ${
                isMudWorld
                  ? 'bg-[#5A2F11] border-2 border-[#3A1C08] text-[#FFF8E7]'
                  : 'bg-[#0D0D0D] text-white'
              }`}
            >
              <span className="font-display font-bold text-lg sm:text-xl tracking-wider uppercase">
                WORLD{' '}
                <span className={isMudWorld ? 'text-[#F5B942]' : 'text-[#E11D2E]'}>
                  {String(world.id).padStart(2, '0')}
                </span>{' '}
                — {world.name}
              </span>
            </div>
            {world.id === 1 && saveData.world01Completed && (
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold tracking-[0.14em] uppercase text-[#E11D2E]">
                <Check className="w-4 h-4 shrink-0" strokeWidth={3} />
                <span>World 01 Complete</span>
              </span>
            )}
            {world.id === 2 && saveData.world02Completed && (
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold tracking-[0.14em] uppercase text-[#D93B1C]">
                <Check className="w-4 h-4 shrink-0" strokeWidth={3} />
                <span>World 02 Complete</span>
              </span>
            )}
            {activeWorldLocked && (
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold tracking-[0.14em] uppercase text-[#C83518]">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Complete World 01 to Unlock</span>
              </span>
            )}
          </div>
          <p
            className={`mt-2.5 text-sm sm:text-base font-medium ${
              isMudWorld ? 'text-[#6F3B17]' : 'text-[#525252]'
            }`}
          >
            {world.tagline}
          </p>
        </div>

        {/* Playable Level Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {world.levels.map((level) => {
            const unlocked =
              !activeWorldLocked &&
              (DEV_UNLOCK_ALL_LEVELS || saveData.unlockedLevelIds.includes(level.id));
            const stats = saveData.levelStats[level.id];
            const completed = Boolean(stats?.completed);
            const levelCode = String(level.levelNumber).padStart(2, '0');

            return (
              <button
                key={level.id}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && onSelectLevel(level.id)}
                className={`group text-left rounded-xl border-2 overflow-hidden flex flex-col transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                  isMudWorld
                    ? unlocked
                      ? 'bg-[#FFF9EE] border-[#4A260D] hover:-translate-y-0.5 hover:shadow-md cursor-pointer focus-visible:ring-[#C87D28]'
                      : 'bg-[#EFE3CC] border-[#B89B75] opacity-75 cursor-not-allowed'
                    : unlocked
                      ? 'bg-white border-[#0D0D0D] hover:-translate-y-0.5 hover:shadow-md cursor-pointer focus-visible:ring-[#E11D2E]'
                      : 'bg-white border-[#D4D4D4] opacity-75 cursor-not-allowed'
                }`}
              >
                {/* Title strip */}
                <div
                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-2 ${
                    isMudWorld
                      ? 'bg-[#4A260D] text-[#FFF8E7]'
                      : 'bg-[#0D0D0D] text-white'
                  }`}
                >
                  <span className="font-display font-bold text-sm tracking-wider uppercase truncate">
                    LEVEL {levelCode} — {level.title}
                  </span>
                  {completed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-white shrink-0">
                      <Check
                        className={`w-3.5 h-3.5 ${isMudWorld ? 'text-[#84BD25]' : 'text-[#E11D2E]'}`}
                        strokeWidth={3}
                      />
                      <span>Done</span>
                    </span>
                  ) : !unlocked ? (
                    <Lock className="w-3.5 h-3.5 text-[#D8C4A3] shrink-0" />
                  ) : null}
                </div>

                {/* Live schematic preview */}
                <LevelSchematic level={level} locked={!unlocked} />

                {/* Card footer metadata (unboxed clean typography, no pills) */}
                <div
                  className={`p-4 flex-1 flex flex-col justify-between gap-4 ${
                    isMudWorld ? 'bg-[#FFF9EE]' : 'bg-white'
                  }`}
                >
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        isMudWorld ? 'text-[#3A1C08]' : 'text-[#0D0D0D]'
                      }`}
                    >
                      {level.subtitle}
                    </p>
                    <div
                      className={`mt-2 flex items-center gap-2 text-xs font-mono-num ${
                        isMudWorld ? 'text-[#7B4B24]' : 'text-[#666666]'
                      }`}
                    >
                      <span
                        className={
                          isMudWorld
                            ? level.difficulty === 'Absolute Hell' || level.difficulty === 'Nightmare'
                              ? 'text-[#B91C1C] font-black tracking-wide uppercase'
                              : level.difficulty === 'Boss / Extreme'
                                ? 'text-[#EA580C] font-black tracking-wide'
                                : level.difficulty === 'Extreme' ||
                                    level.difficulty === 'Extreme+' ||
                                    level.difficulty === 'Extreme++'
                                  ? 'text-[#991B1B] font-black'
                                  : level.difficulty === 'Very Hard'
                                    ? 'text-[#C83518] font-bold'
                                    : level.difficulty === 'Hard'
                                      ? 'text-[#B96A16] font-bold'
                                      : 'text-[#4E7A11] font-bold'
                            : 'font-bold text-[#0D0D0D]'
                        }
                      >
                        {level.difficulty}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Best: {formatTime(stats?.bestTimeMs)}</span>
                      {completed && stats?.fewestDeaths != null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{stats.fewestDeaths} deaths</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div
                    className={`flex items-center justify-between pt-2 border-t ${
                      isMudWorld ? 'border-[#E5D3B3]' : 'border-[#EFEFEF]'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        isMudWorld ? 'text-[#6F3B17]' : 'text-[#525252]'
                      }`}
                    >
                      {completed
                        ? 'Completed'
                        : unlocked
                          ? 'Unlocked'
                          : activeWorldLocked
                            ? 'Complete World 01 first'
                            : 'Complete previous level'}
                    </span>
                    {unlocked && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-display font-bold tracking-wider uppercase transition-colors ${
                          isMudWorld
                            ? 'text-[#4A260D] group-hover:text-[#C83518]'
                            : 'text-[#0D0D0D] group-hover:text-[#E11D2E]'
                        }`}
                      >
                        <span>{completed ? 'Replay' : 'Play'}</span>
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        </>
        )}
      </div>
    </div>
  );
};
