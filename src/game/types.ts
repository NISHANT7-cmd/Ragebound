export type ScreenState = 'MENU' | 'LEVEL_SELECT' | 'PLAYING';

export type PlayState = 'ACTIVE' | 'PAUSED' | 'DEAD' | 'COMPLETE';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'die'
  | 'respawn';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  seamless?: boolean;
}

export type SpikeDirection = 'up' | 'down' | 'left' | 'right';

export interface StaticSpikeDef {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  direction?: SpikeDirection;
}

export type TrapType =
  | 'fakeFloor'
  | 'collapsingPlatform'
  | 'surpriseSpikes'
  | 'movingExit'
  | 'delayedTrap'
  | 'fakeSafeZone'
  | 'fallingObstacle'
  | 'fakeExit'
  | 'movingPlatform'
  | 'revealPlatform'
  | 'horizontalHazard'
  | 'fakeCheckpoint'
  | 'reversePsychology'
  | 'patienceTrap'
  | 'habitPunisher'
  | 'memoryTrap'
  | 'loopGate'
  | 'conditionalPlatform'
  | 'falseVictory'
  | 'environmentalClue'
  | 'secondVisitTrap'
  | 'falsePrediction'
  | 'delayedRevenge'
  | 'conditionSwitch'
  | 'circularCutter'
  | 'wallAmbush'
  | 'hiddenTrigger'
  | 'chaosCutter'
  | 'movingBlock'
  | 'crusherBlock'
  | 'disappearingBlock'
  | 'teleportBlock'
  | 'rotatingBlock'
  | 'duplicatingBlock'
  | 'blockWall'
  | 'pushWall'
  | 'rollingBoulder';

export type TrapLifecycleState = 'DORMANT' | 'TRIGGERED' | 'EMERGING' | 'ACTIVE';

export type BlockMoveMode =
  | 'steady'
  | 'accelerate'
  | 'reverse'
  | 'stopOnApproach'
  | 'startOnTouch'
  | 'followBrief'
  | 'antiGravity';

export type CrusherVariant =
  | 'ceiling'
  | 'wall'
  | 'floorRiser'
  | 'sideways'
  | 'double'
  | 'delayed'
  | 'fakeSlow';

export type DisappearBlockTrigger = 'land' | 'jumpOff' | 'standTooLong' | 'chain' | 'timer';

export type TeleportBlockMode =
  | 'fleeOnApproach'
  | 'appearUnderPlayer'
  | 'swap'
  | 'behindPlayer'
  | 'formBridge';

export type RotatingBlockMode =
  | 'steady'
  | 'movingOrbit'
  | 'reverse'
  | 'triggerStart'
  | 'pauseBurst'
  | 'tiltBridge';

export type BlockWallMode =
  | 'emergeFloor'
  | 'dropCeiling'
  | 'advance'
  | 'pauseResume'
  | 'openTemp'
  | 'fakeVanish'
  | 'patrol'
  | 'tempVanish';

export interface DuplicateCopySpec {
  offsetX: number;
  offsetY: number;
  width?: number;
  height?: number;
  delay: number;
  role: 'platform' | 'blocker' | 'hazard' | 'revealRoute';
  vanishAfter?: number;
  moveDir?: 1 | -1;
  moveAxis?: 'x' | 'y';
  speed?: number;
  travelDistance?: number;
}

export type CutterMode = 'horizontal' | 'vertical' | 'rising' | 'following' | 'ambush';

export type EmergeDirection = 'left' | 'right' | 'top' | 'bottom' | 'center';

export type ChaosSpeedProfile =
  | 'slow'
  | 'normal'
  | 'fast'
  | 'insane'
  | 'variable'
  | 'fakeSlow'
  | 'fakeFast';

export type ChaosBehaviorKind =
  | 'teleport'
  | 'boomerang'
  | 'patientKiller'
  | 'gravityBreaker'
  | 'screenInvader'
  | 'shadowFollower'
  | 'chaosHover';

export type ScreenEdge = 'left' | 'right' | 'top' | 'bottom';

export type MovingPlatformBehavior =
  | 'steady'
  | 'reverseOnTrigger'
  | 'hesitate'
  | 'startOnRide'
  | 'stopOnRide'
  | 'vanishAtPeak';

export type CollapseTriggerMode = 'land' | 'jumpOff' | 'jumpOn';

export type TrapTriggerCondition =
  | 'enter'
  | 'jump'
  | 'land'
  | 'walk'
  | 'backtrack'
  | 'chain'
  | 'wait'
  | 'gravityFlip'
  | 'stepOn'
  | 'reachExit';

export type DeathCategory =
  | 'generic'
  | 'pit'
  | 'spikes'
  | 'fakeFloor'
  | 'fakeExit'
  | 'jumpTrap'
  | 'checkpoint'
  | 'finalSurprise'
  | 'falling'
  | 'patience'
  | 'reversePsych'
  | 'loop'
  | 'habit'
  | 'falseVictory'
  | 'dejaVu'
  | 'revenge'
  | 'cutter'
  | 'hiddenTrap'
  | 'chaos'
  | 'block'
  | 'landslide'
  | 'gravity'
  | 'betrayal'
  | 'finalHell';

export type HabitRuleKind =
  | 'jumpCount'
  | 'waitTime'
  | 'routeTaken'
  | 'reverseCount'
  | 'zoneJumpCount'
  | 'zoneWaitTime'
  | 'flagSet'
  | 'loopCount';

export interface TrapDef {
  id: string;
  type: TrapType;
  x: number;
  y: number;
  width: number;
  height: number;
  triggerZone?: Rect;
  triggerRadius?: number;
  triggerCondition?: TrapTriggerCondition;
  chainTargetIds?: string[];
  chainDelays?: number[];
  deathCategory?: DeathCategory;
  activationDelay?: number;
  duration?: number;
  speed?: number;
  direction?: SpikeDirection;
  // Moving exit / moving trap targets
  targetX?: number;
  targetY?: number;
  // Moving platform / cutter boundaries
  moveMinX?: number;
  moveMaxX?: number;
  moveMinY?: number;
  moveMaxY?: number;
  initialDir?: 1 | -1;
  behavior?: MovingPlatformBehavior;
  pauseDuration?: number;
  // Fake exit mode
  fakeExitMode?: 'hazard' | 'vanish';
  // Horizontal hazard / wall ambush properties
  travelDistance?: number;
  moveDir?: 1 | -1;
  // Seamless flat-corner visual for hidden weak floors
  seamless?: boolean;
  // Optional arrow cue for revealed alternate route platforms
  hintArrow?: 'up-right' | 'right';
  // Delayed trap subtype
  hazardKind?: 'spikes' | 'drop';
  // Falling obstacle stop Y (if resting as solid after fall)
  stopY?: number;
  becomeSolidOnLand?: boolean;
  // Fake safe zone mode
  safeZoneMode?: 'spikes' | 'collapse';
  // Optional telegraph exclamation mark
  showWarning?: boolean;
  // Reverse psychology trap properties
  overheadY?: number;
  overheadHeight?: number;
  // Patience trap properties
  waitThreshold?: number;
  warningDuration?: number;
  patienceMode?: 'spikes' | 'collapse';
  resetOnLeave?: boolean;
  // Habit punisher & conditional route properties
  habitRule?: HabitRuleKind;
  habitThreshold?: number;
  habitZoneId?: string;
  habitRoute?: string;
  habitFlag?: string;
  punishAction?: 'spikes' | 'ceilingDrop' | 'collapseFloor' | 'chainOnly';
  startsSolid?: boolean;
  // Memory trap properties
  memoryMode?: 'collapse' | 'spikes' | 'vanish';
  triggerOnVisit?: number;
  // Loop gate / environmental clue properties
  setFlagOnTrigger?: string;
  clueStyle?: 'ticks' | 'arrow' | 'eye' | 'tally' | 'label' | 'switch';
  clueDirection?: 'left' | 'right' | 'up' | 'down';
  clueText?: string;
  clueSecondaryText?: string;
  clueShowAfterLoop?: number;
  // False victory properties
  falseBannerText?: string;
  revealBannerText?: string;
  // Batch 05: Familiar Betrayal / Pattern Breaker / Condition Switch / Second Visit / False Prediction / Delayed Revenge
  collapseTrigger?: CollapseTriggerMode;
  switchFlag?: string;
  switchedCollapseTrigger?: CollapseTriggerMode;
  visitBehavior?: 'safeThenSpikes' | 'safeThenCollapse' | 'spikesThenSafe';
  areaZone?: Rect;
  realTrigger?: 'none' | 'jump' | 'secondStep';
  armZone?: Rect;
  revengeDelay?: number;
  revengeKind?: 'sweeper' | 'spikes' | 'collapse';
  // Batch 06: Hidden Trap Activation, Circular Cutters, Wall Ambush, Silent/False Triggers
  cutterMode?: CutterMode;
  cutterRadius?: number;
  rotationSpeed?: number;
  emergeDuration?: number;
  emergeFrom?: EmergeDirection;
  retractAfter?: number;
  hiddenTriggerKind?: 'silent' | 'false';
  revealExitOnTrigger?: boolean;
  requireFlag?: string;
  // Batch 07: Chaos Trap System (Teleport, Boomerang, Patient Killer, Gravity Breaker, Screen Invader, Shadow Follower, Chaos Hover)
  chaosBehavior?: ChaosBehaviorKind;
  speedProfile?: ChaosSpeedProfile;
  teleportPoints?: Point[];
  teleportRelative?: 'behind' | 'ahead';
  teleportDwell?: number;
  teleportDashSpeed?: number;
  teleportDashDir?: 1 | -1;
  boomerangReturnSpeed?: number;
  boomerangYShift?: number;
  boomerangReversals?: number;
  boomerangBlinkReturn?: boolean;
  approachRadius?: number;
  burstSpeed?: number;
  screenEdge?: ScreenEdge;
  curveAmplitude?: number;
  curveFrequency?: number;
  gravityBreakAt?: number;
  gravityBreakMode?: 'upward' | 'sideways' | 'hover';
  maxActiveTime?: number;
  motionTrail?: boolean;
  // World 02: Block World reusable mechanics
  blockMoveMode?: BlockMoveMode;
  waypoints?: Point[];
  isHazard?: boolean;
  startsHidden?: boolean;
  crusherVariant?: CrusherVariant;
  crusherCycle?: boolean;
  crusherAxis?: 'vertical' | 'horizontal';
  crusherSplitGap?: number;
  crusherReverseMidway?: boolean;
  disappearTrigger?: DisappearBlockTrigger;
  reappearDelay?: number;
  solidDuration?: number;
  teleportBlockMode?: TeleportBlockMode;
  isFakeSafe?: boolean;
  rotatingMode?: RotatingBlockMode;
  orbitRadius?: number;
  orbitCount?: number;
  orbitBlockWidth?: number;
  orbitBlockHeight?: number;
  angularSpeed?: number;
  initialAngle?: number;
  duplicateCopies?: DuplicateCopySpec[];
  blockWallMode?: BlockWallMode;
  crushHazard?: boolean;
  blockStyle?: 'platform' | 'moving' | 'hazard' | 'purple' | 'teleport';
  secondTriggerZone?: Rect;
  boostSpeed?: number;
  // Batch 03: Impossible Geometry extensions (tilted structures, patrolling/vanishing walls, teleport cues)
  tiltAngle?: number;
  tiltSpan?: number;
  tiltSegments?: number;
  tiltReturnDelay?: number;
  patrolAxis?: 'x' | 'y';
  showDestinationCue?: boolean;
  // Batch 06: Betrayal Surprise Attack extensions
  pushSpeed?: number;
  becomeHazardAfter?: number;
  boulderRadius?: number;
  boulderMode?: 'roll' | 'drop' | 'bounce';
  boulderRepeatInterval?: number;
  floorY?: number;
  // Final Batch (Levels 39–40): Returning trap & shadow silhouette attack extensions
  shadowTelegraph?: boolean;
  returnAfter?: number;
}

export interface ExitDef {
  x: number;
  y: number;
  width: number;
  height: number;
  hiddenUntilFlag?: string;
}

export interface WorldHint {
  x: number;
  y: number;
  text: string;
  subtext?: string;
}

export interface ObservationZoneDef {
  id: string;
  rect: Rect;
}

export interface RouteZoneDef {
  route: string;
  rect: Rect;
}

export type LandslideChapterKind = 'awakening' | 'chase' | 'boss';

export type BossState =
  | 'INTRO'
  | 'IDLE'
  | 'TELEGRAPH'
  | 'ATTACK'
  | 'RECOVERY'
  | 'VULNERABLE'
  | 'PHASE_TRANSITION'
  | 'DEFEATED';

export interface LevelCheckpointDef {
  id: string;
  x: number;
  y: number;
  triggerX: number;
  bossStartX?: number;
  gravityDir?: 1 | -1;
}

export type GravityState =
  | 'NORMAL_GRAVITY'
  | 'INVERTED_GRAVITY'
  | 'GRAVITY_TRANSITION'
  | 'GRAVITY_LOCKED';

export type GravityZoneKind = 'autoInvert' | 'autoNormal' | 'autoToggle' | 'lock';

export interface GravityZoneDef {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: GravityZoneKind;
  warningTime?: number;
  cooldown?: number;
  label?: string;
  betrayalMode?: 'revealAfterCross' | 'invertAfterUse' | 'oneShot';
  revealAfterX?: number;
}

export interface GravitySwitchDef {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  surface: 'floor' | 'ceiling';
  targetGravity: 'toggle' | 1 | -1;
  cooldown?: number;
  label?: string;
}

export interface GravityRootDef {
  x: number;
  y: number;
  length: number;
  swayOffset?: number;
}

export interface GravityLevelConfig {
  enabled: true;
  initialGravity?: 1 | -1;
  zones: GravityZoneDef[];
  switches: GravitySwitchDef[];
  hangingRoots?: GravityRootDef[];
}

export interface GravityHudState {
  state: GravityState;
  dir: 1 | -1;
  locked: boolean;
  bannerText?: string;
  checkpointReached?: boolean;
}

export interface LandslideConfig {
  kind: LandslideChapterKind;
  awakeningRevealX?: number;
  chaseStartX?: number;
  chaseBaseSpeed?: number;
  chaseWarningTime?: number;
  chaseStopX?: number;
  chaseSurgeZones?: { startX: number; endX: number; speedMult: number }[];
}

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  phaseTitle: string;
  state: BossState;
  mode: 'boss' | 'chase';
  checkpointPhase?: 1 | 2 | 3;
  checkpointReached?: boolean;
  chaseLeadPx?: number;
  bannerText?: string;
}

export interface LevelDef {
  id: string; // e.g., 'w1-l1'
  worldId: number;
  worldName: string;
  levelNumber: number;
  title: string;
  subtitle: string;
  difficulty:
    | 'Easy'
    | 'Easy-Medium'
    | 'Medium'
    | 'Hard'
    | 'Very Hard'
    | 'Extreme'
    | 'Extreme+'
    | 'Extreme++'
    | 'Boss / Extreme'
    | 'Nightmare'
    | 'Nightmare+'
    | 'Nightmare Extreme'
    | 'Insane'
    | 'Insane+'
    | 'Final Boss'
    | 'Absolute Hell';
  width: number;
  height: number;
  spawn: Point;
  exit: ExitDef;
  platforms: PlatformDef[];
  spikes: StaticSpikeDef[];
  traps: TrapDef[];
  hints?: WorldHint[];
  observationZones?: ObservationZoneDef[];
  routeZones?: RouteZoneDef[];
  checkpoints?: LevelCheckpointDef[];
  landslide?: LandslideConfig;
  gravity?: GravityLevelConfig;
  atmosphere?: 'finalHell';
}

export interface WorldDef {
  id: number;
  code: string;
  name: string;
  tagline: string;
  levels: LevelDef[];
}

export interface LevelStats {
  completed: boolean;
  bestTimeMs: number | null;
  fewestDeaths: number | null;
}

export type TouchControlMode = 'auto' | 'always' | 'off';

export interface GameSettings {
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  screenShake: boolean;
  autoRespawn: boolean;
  touchControls: TouchControlMode;
}

export interface SaveData {
  version: number;
  unlockedLevelIds: string[];
  levelStats: Record<string, LevelStats>;
  currentLevelId: string;
  totalDeaths: number;
  world01Completed?: boolean;
  world02Completed?: boolean;
  settings: GameSettings;
}

export interface RunHudSnapshot {
  worldId: number;
  worldName: string;
  levelId: string;
  levelNumber: number;
  totalLevelsInWorld: number;
  levelTitle: string;
  playState: PlayState;
  levelDeaths: number;
  elapsedMs: number;
  deathMessage: string;
  canRetry: boolean;
  progressRatio: number;
  bossHud?: BossHudState | null;
  gravityHud?: GravityHudState | null;
}
