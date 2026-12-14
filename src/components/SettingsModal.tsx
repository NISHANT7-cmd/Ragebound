import React, { useState } from 'react';
import { Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings, TouchControlMode } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChangeSettings: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChangeSettings,
  onResetProgress,
  onClose,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const touchOptions: { value: TouchControlMode; label: string }[] = [
    { value: 'auto', label: 'Auto' },
    { value: 'always', label: 'Always On' },
    { value: 'off', label: 'Off' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D0D0D]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-md bg-white border-2 border-[#0D0D0D] rounded-2xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E5]">
          <h2
            id="settings-title"
            className="font-display font-bold text-2xl tracking-wider uppercase text-[#0D0D0D]"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 rounded-lg border border-[#D4D4D4] text-[#0D0D0D] flex items-center justify-center hover:border-[#0D0D0D] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-5">
          {/* Audio section */}
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#0D0D0D]">Audio</span>
              <button
                type="button"
                onClick={() => onChangeSettings({ muted: !settings.muted })}
                className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  settings.muted
                    ? 'bg-[#E11D2E] text-white border-[#E11D2E]'
                    : 'bg-white text-[#0D0D0D] border-[#D4D4D4] hover:border-[#0D0D0D]'
                }`}
              >
                {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{settings.muted ? 'Muted' : 'Sound On'}</span>
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#525252]">
                <span>Sound Effects</span>
                <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) =>
                  onChangeSettings({ sfxVolume: Number(e.target.value) / 100, muted: false })
                }
                className="rb-slider w-full"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#525252]">
                <span>Background Music</span>
                <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) =>
                  onChangeSettings({ musicVolume: Number(e.target.value) / 100, muted: false })
                }
                className="rb-slider w-full"
              />
            </label>
          </div>

          <hr className="border-[#EFEFEF]" />

          {/* Gameplay preferences */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0D0D0D]">Screen Shake</p>
                <p className="text-xs text-[#666666]">Impact shake on traps and deaths</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.screenShake}
                onClick={() => onChangeSettings({ screenShake: !settings.screenShake })}
                className={`min-h-[36px] min-w-[64px] px-3 rounded-lg font-display font-semibold text-xs tracking-wider uppercase transition-colors ${
                  settings.screenShake
                    ? 'bg-[#0D0D0D] text-white'
                    : 'bg-[#EFEFEF] text-[#525252]'
                }`}
              >
                {settings.screenShake ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0D0D0D]">Auto-Respawn</p>
                <p className="text-xs text-[#666666]">Automatically retry shortly after death</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoRespawn}
                onClick={() => onChangeSettings({ autoRespawn: !settings.autoRespawn })}
                className={`min-h-[36px] min-w-[64px] px-3 rounded-lg font-display font-semibold text-xs tracking-wider uppercase transition-colors ${
                  settings.autoRespawn
                    ? 'bg-[#0D0D0D] text-white'
                    : 'bg-[#EFEFEF] text-[#525252]'
                }`}
              >
                {settings.autoRespawn ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <p className="text-sm font-semibold text-[#0D0D0D]">On-Screen Touch Controls</p>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F2F2F0] rounded-lg">
                {touchOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeSettings({ touchControls: opt.value })}
                    className={`min-h-[36px] px-2 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      settings.touchControls === opt.value
                        ? 'bg-[#0D0D0D] text-white shadow-xs'
                        : 'text-[#525252] hover:text-[#0D0D0D]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <hr className="border-[#EFEFEF]" />

          {/* Save Data Reset with mandatory 2-step confirmation */}
          <div className="flex flex-col gap-2.5">
            {!confirmingReset ? (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E11D2E] text-[#E11D2E] font-display font-semibold text-sm tracking-wider uppercase inline-flex items-center justify-center gap-2 hover:bg-[#E11D2E] hover:text-white transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Reset Saved Progress</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex flex-col gap-3">
                <p className="text-xs font-semibold text-[#991B1B] leading-relaxed">
                  Reset all unlocked levels, completion records, and death counts? This cannot be undone.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-white border border-[#D4D4D4] text-xs font-bold text-[#0D0D0D] hover:border-[#0D0D0D]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmingReset(false);
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-[#E11D2E] text-xs font-bold text-white hover:bg-[#B91C1C]"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0D0D0D] text-white font-display font-bold text-sm tracking-[0.1em] uppercase hover:bg-[#262626] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
