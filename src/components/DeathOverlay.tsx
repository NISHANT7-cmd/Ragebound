import React from 'react';
import { RotateCcw } from 'lucide-react';

interface DeathOverlayProps {
  message: string;
  canRetry: boolean;
  autoRespawn: boolean;
  compact?: boolean;
  onRetry: () => void;
}

export const DeathOverlay: React.FC<DeathOverlayProps> = ({
  message,
  canRetry,
  autoRespawn,
  compact = false,
  onRetry,
}) => {
  return (
    <div
      className={`absolute inset-x-0 z-30 flex flex-col items-center px-3 sm:px-4 pointer-events-none ${
        compact ? 'top-3 sm:top-14' : 'top-16 sm:top-20'
      }`}
      role="status"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto max-w-md w-full bg-white/95 border-2 border-[#0D0D0D] rounded-xl shadow-md flex flex-col items-center text-center ${
          compact ? 'px-4 py-3' : 'px-5 py-4'
        }`}
      >
        <p
          className={`font-display font-bold text-[#E11D2E] tracking-normal leading-snug ${
            compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl leading-relaxed'
          }`}
        >
          {message}
        </p>

        {/* Crisp short red underline matching theme sheet death panel */}
        <div className="w-16 h-0.5 bg-[#E11D2E] mt-2 mb-3.5 rounded-full" aria-hidden="true" />

        {canRetry ? (
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] px-6 py-2 rounded-lg bg-[#0D0D0D] text-white font-display font-bold text-sm tracking-[0.1em] uppercase inline-flex items-center gap-2 hover:bg-[#E11D2E] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D2E] focus-visible:ring-offset-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Retry</span>
            </button>
            <span className="text-[11px] font-medium text-[#666666]">
              {autoRespawn ? 'Respawning automatically or press Space / R' : 'Press Space, R, or tap Retry'}
            </span>
          </div>
        ) : (
          <span className="text-xs font-medium text-[#737373] py-2">Resetting trap layout...</span>
        )}
      </div>
    </div>
  );
};
