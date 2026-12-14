import React from 'react';
import { Play, LayoutGrid, Settings } from 'lucide-react';
import { SaveData } from '../game/types';
import { levelManager } from '../game/levels/levelManager';
import { Logo } from './Logo';

interface MainMenuProps {
  saveData: SaveData;
  onPlay: () => void;
  onLevelSelect: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onPlay,
  onLevelSelect,
  onOpenSettings,
}) => {
  const allLevels = levelManager.getAllLevels();
  const completedCount = allLevels.filter(
    (l) => saveData.levelStats[l.id]?.completed
  ).length;
  const currentLevel = levelManager.getLevelById(saveData.currentLevelId);
  const activeWorld = levelManager.getWorld(currentLevel?.worldId ?? 1) ?? levelManager.getWorld(1);

  return (
    <div className="relative w-full h-full bg-[#FAFAFA] flex flex-col justify-between overflow-hidden">
      {/* Minimalist World 01 geometric backdrop silhouette (theme-sheet inspired) */}
      <svg
        viewBox="0 0 1440 810"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        {/* Distant low-contrast geometric peaks */}
        <polygon points="0,810 210,490 430,680 680,410 980,660 1240,390 1440,560 1440,810" fill="#F1F1EF" />
        <polygon points="110,810 380,580 620,740 940,480 1210,670 1440,520 1440,810" fill="#E8E8E5" />

        {/* Bottom monochrome platform silhouette with exit door & stick figure */}
        <rect x="0" y="726" width="520" height="84" fill="#0D0D0D" />
        {/* Gap with subtle spikes */}
        <rect x="520" y="772" width="160" height="38" fill="#0D0D0D" />
        <polygon points="532,772 548,744 564,772" fill="#0D0D0D" />
        <polygon points="564,772 580,744 596,772" fill="#0D0D0D" />
        <polygon points="596,772 612,744 628,772" fill="#0D0D0D" />
        <polygon points="628,772 644,744 660,772" fill="#0D0D0D" />

        {/* Right elevated silhouette ledge with exit door */}
        <rect x="680" y="704" width="760" height="106" fill="#0D0D0D" />
        <rect x="1165" y="616" width="58" height="88" rx="5" fill="#0D0D0D" />
        <circle cx="1210" cy="662" r="3.5" fill="#FFFFFF" />

        {/* Minimalist stick figure silhouette pausing before the gap */}
        <g transform="translate(390, 726)">
          <circle cx="0" cy="-46" r="7.5" fill="#0D0D0D" />
          <line x1="0" y1="-38" x2="0" y2="-20" stroke="#0D0D0D" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="0" y1="-34" x2="-10" y2="-22" stroke="#0D0D0D" strokeWidth="3.8" strokeLinecap="round" />
          <line x1="0" y1="-34" x2="10" y2="-23" stroke="#0D0D0D" strokeWidth="3.8" strokeLinecap="round" />
          <line x1="0" y1="-20" x2="-7" y2="-1" stroke="#0D0D0D" strokeWidth="4.2" strokeLinecap="round" />
          <line x1="0" y1="-20" x2="7" y2="-1" stroke="#0D0D0D" strokeWidth="4.2" strokeLinecap="round" />
        </g>

        {/* Crisp red exclamation mark floating over the suspicious safe ledge */}
        <text
          x="835"
          y="670"
          fill="#E11D2E"
          fontFamily="Oswald, Montserrat, sans-serif"
          fontWeight="700"
          fontSize="36"
          textAnchor="middle"
        >
          !
        </text>
      </svg>

      {/* Top subtle world label (unboxed, clean typography) */}
      <header className="relative z-10 w-full flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-7">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#525252] tracking-wide">
          <span className="font-bold text-[#0D0D0D]">
            {activeWorld ? `World ${String(activeWorld.id).padStart(2, '0')}` : 'World 01'}
          </span>
          <span aria-hidden="true">/</span>
          <span>{activeWorld?.name ?? 'The Beginning'}</span>
        </div>
        <div className="flex items-center gap-3 text-xs sm:text-sm font-mono-num text-[#525252]">
          <span>{completedCount} Cleared</span>
          <span aria-hidden="true">·</span>
          <span>{saveData.totalDeaths} Deaths</span>
        </div>
      </header>

      {/* Center focal anchor: Brand Wordmark + Primary Action Stack */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 pb-16 sm:pb-20">
        <Logo />

        <div className="mt-9 sm:mt-11 w-full max-w-[300px] flex flex-col gap-3">
          <button
            type="button"
            onClick={onPlay}
            className="group w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-[#0D0D0D] text-white font-display font-bold text-lg tracking-[0.08em] uppercase flex items-center justify-center gap-3 shadow-sm hover:bg-[#E11D2E] active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D2E] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
            <span>
              {completedCount > 0 && currentLevel
                ? `Continue · Level ${String(currentLevel.levelNumber).padStart(2, '0')}`
                : 'Play Game'}
            </span>
          </button>

          <button
            type="button"
            onClick={onLevelSelect}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#0D0D0D] text-white font-display font-semibold text-base tracking-[0.08em] uppercase flex items-center justify-center gap-3 hover:bg-[#262626] active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <LayoutGrid className="w-4.5 h-4.5 shrink-0" />
            <span>Level Select</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-white text-[#0D0D0D] border-2 border-[#0D0D0D] font-display font-semibold text-base tracking-[0.08em] uppercase flex items-center justify-center gap-3 hover:bg-[#0D0D0D] hover:text-white active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <Settings className="w-4.5 h-4.5 shrink-0" />
            <span>Settings</span>
          </button>
        </div>

        {/* Clean unobtrusive controls reminder */}
        <p className="mt-7 text-xs text-[#666666] font-medium text-center">
          Move: A / D or Arrows · Jump: Space / W · Restart: R · Pause: Esc
        </p>
      </main>
    </div>
  );
};
