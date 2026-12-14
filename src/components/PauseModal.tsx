import React from 'react';
import { Home, LayoutGrid, Play, RotateCcw, Settings } from 'lucide-react';

interface PauseModalProps {
  levelLabel: string;
  levelTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onLevelSelect: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelLabel,
  levelTitle,
  onResume,
  onRestart,
  onOpenSettings,
  onLevelSelect,
  onMainMenu,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 bg-[#0D0D0D]/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm bg-white border-2 border-[#0D0D0D] rounded-2xl p-6 shadow-xl flex flex-col items-center">
        <p className="text-xs font-mono-num font-semibold text-[#666666] tracking-wider uppercase">
          {levelLabel} · {levelTitle}
        </p>
        <h2
          id="pause-title"
          className="mt-1 font-display font-bold text-3xl tracking-wider text-[#0D0D0D] uppercase"
        >
          Paused
        </h2>

        <div className="mt-6 w-full flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D0D0D] text-white font-display font-bold text-base tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2.5 hover:bg-[#E11D2E] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D2E] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <Play className="w-4.5 h-4.5 fill-current shrink-0" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0D0D0D] text-white font-display font-semibold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2.5 hover:bg-[#262626] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Restart Level</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-white text-[#0D0D0D] border-2 border-[#0D0D0D] font-display font-semibold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2.5 hover:bg-[#F5F5F5] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onLevelSelect}
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-white text-[#0D0D0D] border border-[#D4D4D4] font-display font-semibold text-xs tracking-[0.08em] uppercase inline-flex items-center justify-center gap-1.5 hover:border-[#0D0D0D] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Levels</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-white text-[#0D0D0D] border border-[#D4D4D4] font-display font-semibold text-xs tracking-[0.08em] uppercase inline-flex items-center justify-center gap-1.5 hover:border-[#0D0D0D] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
