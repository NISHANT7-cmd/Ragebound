import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/gameEngine';
import { audioEngine } from './game/engine/audio';
import { levelManager } from './game/levels/levelManager';
import { GameSettings, LevelDef, RunHudSnapshot, SaveData, ScreenState } from './game/types';
import { detectViewportLayoutMode, ViewportLayoutMode } from './game/viewport';
import { saveManager } from './storage/saveManager';
import { MainMenu } from './components/MainMenu';
import { LevelSelect } from './components/LevelSelect';
import { GameHud } from './components/GameHud';
import { TouchControls } from './components/TouchControls';
import { DeathOverlay } from './components/DeathOverlay';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { LevelCompleteModal } from './components/LevelCompleteModal';
import { crazyGamesSdk } from './game/sdk/crazyGames';

function detectTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

function getInitialViewportMode(): ViewportLayoutMode {
  if (typeof window === 'undefined') return 'desktop';
  return detectViewportLayoutMode(window.innerWidth, window.innerHeight, detectTouchCapable());
}

interface CompletionPayload {
  level: LevelDef;
  elapsedMs: number;
  levelDeaths: number;
  nextLevel: LevelDef | null;
}

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('MENU');
  const [saveData, setSaveData] = useState<SaveData>(() => {
    saveManager.syncUnlocks(levelManager.getAllLevels().map((l) => l.id));
    return saveManager.getData();
  });
  const [activeLevelId, setActiveLevelId] = useState<string>(() => saveManager.getData().currentLevelId);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchCapable());
  const [viewportMode, setViewportMode] = useState<ViewportLayoutMode>(() => getInitialViewportMode());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [completionInfo, setCompletionInfo] = useState<CompletionPayload | null>(null);
  const [platformMuted, setPlatformMuted] = useState<boolean>(false);
  const [adActive, setAdActive] = useState<boolean>(false);

  const [hud, setHud] = useState<RunHudSnapshot>(() => {
    const lvl = levelManager.getLevelById(saveManager.getData().currentLevelId) ?? levelManager.getAllLevels()[0];
    return {
      worldId: lvl.worldId,
      worldName: lvl.worldName,
      levelId: lvl.id,
      levelNumber: lvl.levelNumber,
      totalLevelsInWorld: levelManager.getWorldLevelCount(lvl.worldId),
      levelTitle: lvl.title,
      playState: 'ACTIVE',
      levelDeaths: 0,
      elapsedMs: 0,
      deathMessage: '',
      canRetry: false,
      progressRatio: 0,
    };
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const viewportModeRef = useRef<ViewportLayoutMode>(viewportMode);
  viewportModeRef.current = viewportMode;

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    Boolean(document.fullscreenEnabled && document.documentElement?.requestFullscreen);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    audioEngine.unlock();
    audioEngine.playUiClick();
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      const target = rootRef.current ?? document.documentElement;
      target.requestFullscreen?.().catch(() => {});
    }
  }, []);

  // Initialize CrazyGames HTML5 SDK v3 & sync platform audio mute setting
  useEffect(() => {
    void crazyGamesSdk.init();
    const unsubMute = crazyGamesSdk.onMuteChange((muted) => {
      setPlatformMuted(muted);
    });
    return () => {
      unsubMute();
      crazyGamesSdk.setGameplayActive(false);
    };
  }, []);

  // Sync audio settings & external platform/ad mute state
  useEffect(() => {
    audioEngine.applySettings(saveData.settings);
  }, [saveData.settings]);

  useEffect(() => {
    audioEngine.setExternalMute(platformMuted || adActive);
  }, [platformMuted, adActive]);

  // Report active gameplay state to CrazyGames SDK accurately (start only while actively playing)
  useEffect(() => {
    const isActivelyPlaying =
      screen === 'PLAYING' && hud.playState === 'ACTIVE' && !settingsOpen && !adActive;
    crazyGamesSdk.setGameplayActive(isActivelyPlaying);
  }, [screen, hud.playState, settingsOpen, adActive]);

  // Prevent browser/iframe page scrolling on Space and Arrow keys across all screens (CrazyGames QA requirement)
  useEffect(() => {
    const preventScrollKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', preventScrollKeys, { passive: false });
    return () => window.removeEventListener('keydown', preventScrollKeys);
  }, []);

  // Start funny BGM cleanly on first user interaction anywhere in the app
  useEffect(() => {
    const startAudio = () => {
      audioEngine.unlock();
      audioEngine.setMusicPlaying(true);
    };
    window.addEventListener('pointerdown', startAudio, { once: true });
    window.addEventListener('keydown', startAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startAudio);
      window.removeEventListener('keydown', startAudio);
    };
  }, []);

  // Listen for touch interaction to dynamically enable touch controls in 'auto' mode
  useEffect(() => {
    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  // Track responsive layout mode (PC/laptop fullscreen vs mobile portrait vs mobile landscape)
  useEffect(() => {
    const updateMode = () => {
      const next = detectViewportLayoutMode(window.innerWidth, window.innerHeight, isTouchDevice);
      setViewportMode(next);
    };
    updateMode();
    window.addEventListener('resize', updateMode);
    window.addEventListener('orientationchange', updateMode);
    window.visualViewport?.addEventListener('resize', updateMode);
    return () => {
      window.removeEventListener('resize', updateMode);
      window.removeEventListener('orientationchange', updateMode);
      window.visualViewport?.removeEventListener('resize', updateMode);
    };
  }, [isTouchDevice]);

  // Track native Fullscreen API state + keyboard shortcut (F) on PC/laptop
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screen === 'PLAYING' &&
        !settingsOpen &&
        fullscreenSupported &&
        (e.key === 'f' || e.key === 'F') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        handleToggleFullscreen();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [screen, settingsOpen, fullscreenSupported, handleToggleFullscreen]);

  // Initialize & cleanly teardown the HTML5 Canvas GameEngine whenever entering PLAYING screen
  useEffect(() => {
    if (screen !== 'PLAYING' || !canvasRef.current) {
      return;
    }

    const level = levelManager.getLevelById(activeLevelId) ?? levelManager.getAllLevels()[0];
    setCompletionInfo(null);

    const engine = new GameEngine(
      canvasRef.current,
      level,
      saveManager.getData().settings,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onDeathRecorded: () => {
          saveManager.recordDeath();
          setSaveData(saveManager.getData());
        },
        onLevelComplete: (info) => {
          saveManager.recordLevelComplete(
            info.level.id,
            info.elapsedMs,
            info.levelDeaths,
            info.nextLevel?.id ?? null
          );
          setSaveData(saveManager.getData());
          setCompletionInfo(info);
          const isMajorMilestone =
            info.level.id === 'w1-l20' ||
            info.level.id === 'w2-l32' ||
            info.level.id === 'w2-l40' ||
            info.levelDeaths === 0;
          if (isMajorMilestone) {
            crazyGamesSdk.happytime();
          }
        },
      },
      viewportModeRef.current
    );

    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [screen, activeLevelId]);

  // Propagate viewport layout mode switches smoothly to the active canvas engine
  useEffect(() => {
    engineRef.current?.setViewportMode(viewportMode);
  }, [viewportMode]);

  // Propagate live settings changes into the running engine
  useEffect(() => {
    engineRef.current?.applySettings(saveData.settings);
  }, [saveData.settings]);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    audioEngine.unlock();
    saveManager.updateSettings(partial);
    setSaveData(saveManager.getData());
  }, []);

  const handleResetProgress = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    const fresh = saveManager.resetProgress();
    setSaveData(fresh);
    setActiveLevelId(fresh.currentLevelId);
    setCompletionInfo(null);
    if (screen === 'PLAYING') {
      setScreen('MENU');
    }
  }, [screen]);

  const startLevel = useCallback((levelId: string) => {
    if (!saveManager.isUnlocked(levelId)) {
      return;
    }
    audioEngine.unlock();
    audioEngine.playUiClick();
    saveManager.setCurrentLevel(levelId);
    setSaveData(saveManager.getData());
    setActiveLevelId(levelId);
    setCompletionInfo(null);
    setSettingsOpen(false);
    setScreen('PLAYING');
  }, []);

  const handlePlayFromMenu = useCallback(() => {
    const targetId = saveManager.isUnlocked(saveData.currentLevelId)
      ? saveData.currentLevelId
      : 'w1-l1';
    startLevel(targetId);
  }, [saveData.currentLevelId, startLevel]);

  const handleGoToLevelSelect = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setCompletionInfo(null);
    setSettingsOpen(false);
    setScreen('LEVEL_SELECT');
  }, []);

  const handleGoToMainMenu = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setCompletionInfo(null);
    setSettingsOpen(false);
    setScreen('MENU');
  }, []);

  const handleOpenSettings = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setSettingsOpen(true);
  }, []);

  const handleTouchControl = useCallback((control: 'left' | 'right' | 'jump', pressed: boolean) => {
    engineRef.current?.setTouchControl(control, pressed);
  }, []);

  const isMobilePortrait = viewportMode === 'mobile-portrait';
  const isMobileLandscape = viewportMode === 'mobile-landscape';
  const isMudWorld = hud.worldId === 2;

  const touchEnabledBySettings =
    saveData.settings.touchControls === 'always' ||
    (saveData.settings.touchControls === 'auto' &&
      (isTouchDevice || isMobilePortrait || isMobileLandscape));

  // Keep the docked portrait control deck mounted across death/pause transitions so canvas height never jumps
  const showDockedPortraitControls = screen === 'PLAYING' && isMobilePortrait && touchEnabledBySettings;
  const showOverlayTouchControls =
    screen === 'PLAYING' &&
    !isMobilePortrait &&
    hud.playState === 'ACTIVE' &&
    touchEnabledBySettings;

  const playStageBg = isMudWorld ? 'bg-[#F7EEDB]' : 'bg-[#FAFAFA]';

  return (
    <div
      ref={rootRef}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative w-full h-full overflow-hidden select-none ${
        screen === 'PLAYING' ? playStageBg : 'bg-[#FAFAFA]'
      }`}
    >
      {screen === 'MENU' && (
        <MainMenu
          saveData={saveData}
          onPlay={handlePlayFromMenu}
          onLevelSelect={handleGoToLevelSelect}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {screen === 'LEVEL_SELECT' && (
        <LevelSelect
          saveData={saveData}
          onSelectLevel={startLevel}
          onBack={handleGoToMainMenu}
        />
      )}

      {screen === 'PLAYING' && (
        <div
          className={`relative w-full h-full overflow-hidden ${playStageBg} ${
            isMobilePortrait ? 'flex flex-col' : ''
          }`}
        >
          {/* Docked top HUD bar for Mobile Portrait so controls never cover ceiling traps */}
          {isMobilePortrait && (
            <GameHud
              hud={hud}
              muted={saveData.settings.muted}
              docked
              onPause={() => {
                audioEngine.unlock();
                audioEngine.playUiClick();
                engineRef.current?.setPaused(true);
              }}
              onRestart={() => {
                audioEngine.unlock();
                engineRef.current?.restartAttempt();
              }}
              onToggleMute={() => {
                handleUpdateSettings({ muted: !saveData.settings.muted });
              }}
            />
          )}

          {/* Main game canvas stage: 100% full screen on PC/laptop & mobile landscape; flexible core stage on mobile portrait */}
          <div className={`relative w-full overflow-hidden ${isMobilePortrait ? 'flex-1 min-h-0' : 'h-full'}`}>
            <canvas
              ref={canvasRef}
              className="block w-full h-full"
              style={{ touchAction: 'none' }}
            />

            {!isMobilePortrait && (
              <GameHud
                hud={hud}
                muted={saveData.settings.muted}
                compact={isMobileLandscape}
                showFullscreenToggle={fullscreenSupported && !isMobileLandscape}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
                onPause={() => {
                  audioEngine.unlock();
                  audioEngine.playUiClick();
                  engineRef.current?.setPaused(true);
                }}
                onRestart={() => {
                  audioEngine.unlock();
                  engineRef.current?.restartAttempt();
                }}
                onToggleMute={() => {
                  handleUpdateSettings({ muted: !saveData.settings.muted });
                }}
              />
            )}

            {showOverlayTouchControls && (
              <TouchControls
                visible
                layoutMode={isMobileLandscape ? 'overlay-landscape' : 'overlay'}
                worldId={hud.worldId}
                onControlChange={handleTouchControl}
              />
            )}

            {hud.playState === 'DEAD' && (
              <DeathOverlay
                message={hud.deathMessage}
                canRetry={hud.canRetry}
                autoRespawn={saveData.settings.autoRespawn}
                compact={isMobilePortrait || isMobileLandscape}
                onRetry={() => {
                  audioEngine.unlock();
                  engineRef.current?.restartAttempt();
                }}
              />
            )}

            {hud.playState === 'PAUSED' && !settingsOpen && (
              <PauseModal
                levelLabel={`World ${String(hud.worldId).padStart(2, '0')} · Level ${String(hud.levelNumber).padStart(2, '0')}`}
                levelTitle={hud.levelTitle}
                onResume={() => {
                  audioEngine.playUiClick();
                  engineRef.current?.setPaused(false);
                }}
                onRestart={() => {
                  audioEngine.playUiClick();
                  engineRef.current?.restartLevelFresh();
                }}
                onOpenSettings={handleOpenSettings}
                onLevelSelect={handleGoToLevelSelect}
                onMainMenu={handleGoToMainMenu}
              />
            )}

            {hud.playState === 'COMPLETE' && completionInfo && (
              <LevelCompleteModal
                level={completionInfo.level}
                elapsedMs={completionInfo.elapsedMs}
                levelDeaths={completionInfo.levelDeaths}
                nextLevel={completionInfo.nextLevel}
                saveData={saveData}
                onNextLevel={() => {
                  const nextId = completionInfo.nextLevel?.id;
                  if (!nextId) return;
                  crazyGamesSdk.requestMidgameAd({
                    onAdStart: () => setAdActive(true),
                    onAdComplete: () => {
                      setAdActive(false);
                      startLevel(nextId);
                    },
                  });
                }}
                onReplay={() => {
                  audioEngine.playUiClick();
                  crazyGamesSdk.requestMidgameAd({
                    onAdStart: () => setAdActive(true),
                    onAdComplete: () => {
                      setAdActive(false);
                      setCompletionInfo(null);
                      engineRef.current?.restartLevelFresh();
                    },
                  });
                }}
                onLevelSelect={handleGoToLevelSelect}
              />
            )}
          </div>

          {/* Dedicated bottom thumb deck in Mobile Portrait so fingers never cover ground or hazards */}
          {showDockedPortraitControls && (
            <TouchControls
              visible
              disabled={hud.playState !== 'ACTIVE'}
              layoutMode="docked-portrait"
              worldId={hud.worldId}
              onControlChange={handleTouchControl}
            />
          )}
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={saveData.settings}
          onChangeSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => {
            audioEngine.playUiClick();
            setSettingsOpen(false);
          }}
        />
      )}
    </div>
  );
}
