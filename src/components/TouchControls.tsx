import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

export type TouchControlsLayoutMode = 'overlay' | 'docked-portrait' | 'overlay-landscape';

interface TouchControlsProps {
  visible: boolean;
  disabled?: boolean;
  layoutMode?: TouchControlsLayoutMode;
  worldId?: number;
  onControlChange: (control: 'left' | 'right' | 'jump', pressed: boolean) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  disabled = false,
  layoutMode = 'overlay',
  worldId = 1,
  onControlChange,
}) => {
  const [pressedState, setPressedState] = useState({ left: false, right: false, jump: false });
  const activePointers = useRef<Record<'left' | 'right' | 'jump', Set<number>>>({
    left: new Set(),
    right: new Set(),
    jump: new Set(),
  });

  // Release any stuck pointers when disabled or hidden
  useEffect(() => {
    if (!visible || disabled) {
      (['left', 'right', 'jump'] as const).forEach((ctrl) => {
        if (activePointers.current[ctrl].size > 0) {
          activePointers.current[ctrl].clear();
          onControlChange(ctrl, false);
        }
      });
      setPressedState({ left: false, right: false, jump: false });
    }
  }, [visible, disabled, onControlChange]);

  if (!visible) return null;

  const isMudWorld = worldId === 2;
  const isDockedPortrait = layoutMode === 'docked-portrait';
  const isLandscapeOverlay = layoutMode === 'overlay-landscape';

  const bindPointer = (control: 'left' | 'right' | 'jump') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointers.current[control].add(e.pointerId);
      if (activePointers.current[control].size === 1) {
        setPressedState((prev) => ({ ...prev, [control]: true }));
        onControlChange(control, true);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      activePointers.current[control].delete(e.pointerId);
      if (activePointers.current[control].size === 0) {
        setPressedState((prev) => ({ ...prev, [control]: false }));
        onControlChange(control, false);
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      activePointers.current[control].delete(e.pointerId);
      if (activePointers.current[control].size === 0) {
        setPressedState((prev) => ({ ...prev, [control]: false }));
        onControlChange(control, false);
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const dirButtonStyle = (active: boolean) => {
    if (isMudWorld) {
      return active
        ? 'bg-[#4A260D] text-[#FFF8E7] border-[#3A1C08] scale-95'
        : isLandscapeOverlay
          ? 'bg-[#FFF8EB]/72 text-[#4A260D] border-[#7B441B]/75 backdrop-blur-xs shadow-sm'
          : 'bg-[#FFF8EB] text-[#4A260D] border-[#7B441B] shadow-sm';
    }
    return active
      ? 'bg-[#0D0D0D] text-white border-[#0D0D0D] scale-95'
      : isLandscapeOverlay
        ? 'bg-white/70 text-[#0D0D0D] border-[#0D0D0D]/65 backdrop-blur-xs shadow-sm'
        : 'bg-white/95 text-[#0D0D0D] border-[#0D0D0D]/85 shadow-sm';
  };

  const jumpButtonStyle = (active: boolean) => {
    if (isMudWorld) {
      return active
        ? 'bg-[#C83518] text-white border-[#7A220B] scale-95'
        : isLandscapeOverlay
          ? 'bg-[#6A9D1A]/85 text-[#FFFDF7] border-[#3A5A0A] backdrop-blur-xs shadow-sm'
          : 'bg-[#4A260D] text-[#FDE047] border-[#3A1C08] shadow-sm';
    }
    return active
      ? 'bg-[#E11D2E] text-white border-[#E11D2E] scale-95'
      : isLandscapeOverlay
        ? 'bg-[#0D0D0D]/78 text-white border-[#0D0D0D] backdrop-blur-xs shadow-sm'
        : 'bg-[#0D0D0D] text-white border-[#0D0D0D] shadow-sm';
  };

  if (isDockedPortrait) {
    return (
      <div
        className={`relative z-20 shrink-0 w-full px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t-2 flex items-center justify-between select-none transition-opacity duration-150 ${
          isMudWorld
            ? 'bg-[#E5D3B3] border-[#7B441B]/40'
            : 'bg-[#EFEFED] border-[#0D0D0D]/15'
        } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
        style={{ touchAction: 'none' }}
      >
        {/* Left/Right ergonomic thumb pad */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            aria-label="Move Left"
            {...bindPointer('left')}
            style={{ touchAction: 'none' }}
            className={`w-[74px] h-[68px] rounded-2xl border-2 flex items-center justify-center transition-transform duration-75 ${dirButtonStyle(
              pressedState.left
            )}`}
          >
            <ArrowLeft className="w-8 h-8" strokeWidth={2.6} />
          </button>

          <button
            type="button"
            aria-label="Move Right"
            {...bindPointer('right')}
            style={{ touchAction: 'none' }}
            className={`w-[74px] h-[68px] rounded-2xl border-2 flex items-center justify-center transition-transform duration-75 ${dirButtonStyle(
              pressedState.right
            )}`}
          >
            <ArrowRight className="w-8 h-8" strokeWidth={2.6} />
          </button>
        </div>

        {/* Dedicated right thumb Jump button */}
        <button
          type="button"
          aria-label="Jump"
          {...bindPointer('jump')}
          style={{ touchAction: 'none' }}
          className={`w-[92px] h-[68px] rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 transition-transform duration-75 ${jumpButtonStyle(
            pressedState.jump
          )}`}
        >
          <ArrowUp className="w-7 h-7" strokeWidth={2.8} />
          <span className="font-display text-[11px] font-bold tracking-wider uppercase leading-none">
            Jump
          </span>
        </button>
      </div>
    );
  }

  // Mobile landscape corner overlay or desktop 'always' overlay
  const wrapperClass = isLandscapeOverlay
    ? 'pointer-events-none absolute bottom-0 left-0 right-0 z-20 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-end justify-between select-none'
    : 'pointer-events-none absolute bottom-0 left-0 right-0 z-20 px-4 sm:px-7 pb-4 sm:pb-6 flex items-end justify-between select-none';

  const dirSize = isLandscapeOverlay ? 'w-14 h-14' : 'w-16 h-16 sm:w-18 sm:h-18';
  const jumpSize = isLandscapeOverlay ? 'w-16 h-16' : 'w-18 h-18 sm:w-20 sm:h-20';

  return (
    <div
      className={`${wrapperClass} ${disabled ? 'opacity-40' : ''}`}
      style={{ touchAction: 'none' }}
    >
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Move Left"
          {...bindPointer('left')}
          style={{ touchAction: 'none' }}
          className={`${dirSize} rounded-2xl border-2 flex items-center justify-center transition-transform duration-75 ${dirButtonStyle(
            pressedState.left
          )}`}
        >
          <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.5} />
        </button>

        <button
          type="button"
          aria-label="Move Right"
          {...bindPointer('right')}
          style={{ touchAction: 'none' }}
          className={`${dirSize} rounded-2xl border-2 flex items-center justify-center transition-transform duration-75 ${dirButtonStyle(
            pressedState.right
          )}`}
        >
          <ArrowRight className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.5} />
        </button>
      </div>

      <div className="pointer-events-auto">
        <button
          type="button"
          aria-label="Jump"
          {...bindPointer('jump')}
          style={{ touchAction: 'none' }}
          className={`${jumpSize} rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 transition-transform duration-75 ${jumpButtonStyle(
            pressedState.jump
          )}`}
        >
          <ArrowUp className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.75} />
          <span className="font-display text-[10px] font-bold tracking-wider uppercase leading-none">
            Jump
          </span>
        </button>
      </div>
    </div>
  );
};
