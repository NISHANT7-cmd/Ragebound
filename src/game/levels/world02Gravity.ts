import { LevelDef } from '../types';

// ============================================================================
// LEVEL 33 — TURN YOUR WORLD (Hard)
// World 02 Batch 05 — INVERT: Teaches gravity inversion progressively across
// Normal World -> First Inversion -> Upside-Down Route -> Gravity Transition -> Final Section
// ============================================================================
export const LEVEL_33: LevelDef = {
  id: 'w2-l33',
  worldId: 2,
  worldName: 'MUD BLOCK WORLD',
  levelNumber: 33,
  title: 'TURN YOUR WORLD',
  subtitle: 'What goes down does not have to stay down.',
  difficulty: 'Hard',
  width: 4680,
  height: 540,
  spawn: { x: 64, y: 376 },
  exit: { x: 4595, y: 311, width: 42, height: 64 },
  gravity: {
    enabled: true,
    initialGravity: 1,
    zones: [
      // PHASE 2 — First safe automatic inversion onto wide ceiling runway
      {
        id: 'w2-33-gz1',
        x: 1005,
        y: 112,
        width: 110,
        height: 308,
        kind: 'autoInvert',
        warningTime: 0.08,
        cooldown: 0.6,
      },
      // Safety recovery inversion if player drops intentionally in Phase 2 practice zone
      {
        id: 'w2-33-gz1-rec',
        x: 1320,
        y: 330,
        width: 96,
        height: 115,
        kind: 'autoInvert',
        warningTime: 0.06,
        cooldown: 0.6,
      },
      // PHASE 4 — Clean automatic return to normal gravity at end of upside-down route
      {
        id: 'w2-33-gz2',
        x: 2770,
        y: 104,
        width: 104,
        height: 316,
        kind: 'autoNormal',
        warningTime: 0.08,
        cooldown: 0.6,
      },
      // Gravity-lock buffer stabilizing normal footing over low mud step
      {
        id: 'w2-33-glock1',
        x: 2945,
        y: 250,
        width: 175,
        height: 170,
        kind: 'lock',
      },
      // FINAL SECTION — Clean return to normal ground after inverted moving platform
      {
        id: 'w2-33-gz3',
        x: 3905,
        y: 108,
        width: 104,
        height: 317,
        kind: 'autoNormal',
        warningTime: 0.08,
        cooldown: 0.6,
      },
    ],
    switches: [
      // PHASE 4 — First deliberate floor gravity switch flipping back to the ceiling
      {
        id: 'w2-33-sw1',
        x: 3185,
        y: 406,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
    ],
    hangingRoots: [
      { x: 420, y: 92, length: 44 },
      { x: 640, y: 92, length: 56 },
      { x: 840, y: 92, length: 38 },
      { x: 1190, y: 108, length: 48 },
      { x: 1580, y: 146, length: 42 },
      { x: 1940, y: 112, length: 52 },
      { x: 2350, y: 136, length: 40 },
      { x: 2680, y: 104, length: 46 },
      { x: 3340, y: 108, length: 50 },
      { x: 3860, y: 108, length: 42 },
      { x: 4320, y: 88, length: 48 },
    ],
  },
  platforms: [
    // PHASE 1 — NORMAL WORLD (ordinary ground + visually distinct cavern ceiling overhead)
    { id: 'w2-33-f1', x: 0, y: 420, width: 560, height: 120 },
    { id: 'w2-33-f2', x: 650, y: 395, width: 270, height: 145 },
    { id: 'w2-33-c1', x: 340, y: 0, width: 580, height: 92 },

    // PHASE 2 — FIRST INVERSION (wide, hazard-free ceiling runway + gentle practice step)
    { id: 'w2-33-f3', x: 920, y: 420, width: 320, height: 120 },
    { id: 'w2-33-f3-catch', x: 1240, y: 445, width: 520, height: 95 },
    { id: 'w2-33-c2', x: 950, y: 0, width: 810, height: 108 },
    { id: 'w2-33-c2-step', x: 1440, y: 108, width: 170, height: 38 },

    // PHASE 3 — UPSIDE-DOWN ROUTE (clean ceiling gaps with clear sightlines)
    { id: 'w2-33-c3', x: 1860, y: 0, width: 275, height: 112 },
    { id: 'w2-33-c4', x: 2235, y: 0, width: 255, height: 136 },
    { id: 'w2-33-c5', x: 2590, y: 0, width: 295, height: 104 },
    // Lower cavern floor visually framing the underground tunnel
    { id: 'w2-33-f4', x: 1820, y: 455, width: 920, height: 85 },

    // PHASE 4 — GRAVITY TRANSITION (return to floor -> switch back to ceiling -> moving platform)
    { id: 'w2-33-f5', x: 2740, y: 420, width: 540, height: 120 },
    { id: 'w2-33-f5-step', x: 3005, y: 368, width: 64, height: 52 },
    { id: 'w2-33-c6', x: 3150, y: 0, width: 410, height: 108 },
    { id: 'w2-33-c7', x: 3780, y: 0, width: 245, height: 108 },

    // FINAL SECTION — Ground + Ceiling combo to exit
    { id: 'w2-33-f6', x: 3880, y: 425, width: 310, height: 115 },
    { id: 'w2-33-f7', x: 4280, y: 392, width: 145, height: 148 },
    { id: 'w2-33-c8', x: 4180, y: 0, width: 500, height: 88 },
    { id: 'w2-33-exitplat', x: 4505, y: 375, width: 175, height: 165 },
  ],
  spikes: [
    // Phase 1 warm-up floor spike (plenty of clearance)
    { id: 'w2-33-spk1', x: 395, y: 404, width: 46, height: 16, direction: 'up' },
    // Phase 3 mid-ceiling spike (120px past landing edge)
    { id: 'w2-33-spk2', x: 1980, y: 112, width: 44, height: 16, direction: 'down' },
  ],
  traps: [
    // Phase 4 moving mud platform operating smoothly while player is inverted
    {
      id: 'w2-33-mv1',
      type: 'movingBlock',
      blockMoveMode: 'steady',
      x: 3585,
      y: 104,
      width: 96,
      height: 24,
      moveMinX: 3575,
      moveMaxX: 3695,
      speed: 88,
      initialDir: 1,
      pauseDuration: 0.45,
    },
    // Final section attentive hidden spike on wide landing ledge (dormant until approached)
    {
      id: 'w2-33-fin-spk',
      type: 'surpriseSpikes',
      x: 4085,
      y: 405,
      width: 44,
      height: 20,
      direction: 'up',
      activationDelay: 0.2,
      speed: 14,
      triggerZone: { x: 4020, y: 340, width: 110, height: 90 },
      deathCategory: 'gravity',
    },
  ],
};

// ============================================================================
// LEVEL 34 — THE FLOOR IS THE CEILING (Very Hard)
// Introduces Automatic Gravity Zones, Manual Gravity Switches, Ceiling Traps,
// Dual-Surface Corridors ("Wrong Side"), Gravity-Lock Zones, and Moving Gravity Platforms.
// ============================================================================
export const LEVEL_34: LevelDef = {
  id: 'w2-l34',
  worldId: 2,
  worldName: 'MUD BLOCK WORLD',
  levelNumber: 34,
  title: 'THE FLOOR IS THE CEILING',
  subtitle: 'Pick a side before the cavern picks it for you.',
  difficulty: 'Very Hard',
  width: 5040,
  height: 540,
  spawn: { x: 64, y: 376 },
  exit: { x: 4950, y: 301, width: 42, height: 64 },
  checkpoints: [
    {
      id: 'w2-34-cp1',
      x: 2440,
      y: 376,
      triggerX: 2425,
      gravityDir: 1,
    },
  ],
  gravity: {
    enabled: true,
    initialGravity: 1,
    zones: [
      // PHASE 1 — Switching Corridor (two predictable automatic gravity zones)
      {
        id: 'w2-34-gz1',
        x: 330,
        y: 104,
        width: 96,
        height: 316,
        kind: 'autoInvert',
        warningTime: 0.12,
        cooldown: 0.6,
      },
      {
        id: 'w2-34-gz2',
        x: 745,
        y: 104,
        width: 96,
        height: 316,
        kind: 'autoNormal',
        warningTime: 0.12,
        cooldown: 0.6,
      },
      // PHASE 2 -> CHECKPOINT — Clean return to floor
      {
        id: 'w2-34-gz3',
        x: 2275,
        y: 104,
        width: 96,
        height: 316,
        kind: 'autoNormal',
        warningTime: 0.08,
        cooldown: 0.6,
      },
      // PHASE 4 — Gravity-Lock Zone holding inverted orientation through ceiling trap
      {
        id: 'w2-34-glock1',
        x: 4075,
        y: 92,
        width: 200,
        height: 175,
        kind: 'lock',
      },
      // PHASE 4 -> FINAL — Auto-Normal landing zone
      {
        id: 'w2-34-gz4',
        x: 4310,
        y: 92,
        width: 92,
        height: 328,
        kind: 'autoNormal',
        warningTime: 0.08,
        cooldown: 0.6,
      },
      // FINAL SECTION — Auto-Normal right above exit sanctuary
      {
        id: 'w2-34-gz5',
        x: 4800,
        y: 108,
        width: 92,
        height: 257,
        kind: 'autoNormal',
        warningTime: 0.06,
        cooldown: 0.6,
      },
    ],
    switches: [
      // PHASE 2 — Manual Floor Switch to enter Ceiling Danger
      {
        id: 'w2-34-sw1',
        x: 1165,
        y: 406,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
      // PHASE 3 — Wrong Side: switch up to avoid floor spikes
      {
        id: 'w2-34-sw2',
        x: 2745,
        y: 406,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
      // PHASE 3 — Wrong Side: switch down from ceiling before ceiling spike wall
      {
        id: 'w2-34-sw3',
        x: 3110,
        y: 96,
        width: 58,
        height: 14,
        surface: 'ceiling',
        targetGravity: 1,
        cooldown: 0.72,
      },
      // PHASE 4 — Island floor switch up to locked ceiling stretch
      {
        id: 'w2-34-sw4',
        x: 3985,
        y: 266,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
      // FINAL SECTION — Deliberate inversion to cross final inverted moving platform
      {
        id: 'w2-34-sw5',
        x: 4440,
        y: 406,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
    ],
    hangingRoots: [
      { x: 460, y: 104, length: 42 },
      { x: 690, y: 104, length: 50 },
      { x: 1260, y: 96, length: 48 },
      { x: 1690, y: 96, length: 44 },
      { x: 2110, y: 104, length: 52 },
      { x: 2920, y: 96, length: 46 },
      { x: 3480, y: 96, length: 40 },
      { x: 4040, y: 92, length: 46 },
      { x: 4510, y: 108, length: 42 },
    ],
  },
  platforms: [
    // PHASE 1 — SWITCHING CORRIDOR
    { id: 'w2-34-f1', x: 0, y: 420, width: 440, height: 120 },
    { id: 'w2-34-c1', x: 290, y: 0, width: 570, height: 104 },
    { id: 'w2-34-f2', x: 720, y: 420, width: 530, height: 120 },

    // PHASE 2 — CEILING DANGER
    { id: 'w2-34-c2', x: 1140, y: 0, width: 630, height: 96 },
    // Lower solid ground under crusher & ceiling tunnel
    { id: 'w2-34-f3', x: 1250, y: 420, width: 520, height: 120 },
    { id: 'w2-34-c3', x: 2030, y: 0, width: 350, height: 104 },

    // CHECKPOINT TERRACE
    { id: 'w2-34-cpplat', x: 2260, y: 420, width: 420, height: 120 },

    // PHASE 3 — WRONG SIDE (parallel dual-surface corridor)
    { id: 'w2-34-f4', x: 2680, y: 420, width: 980, height: 120 },
    { id: 'w2-34-c4', x: 2680, y: 0, width: 980, height: 96 },

    // PHASE 4 — GRAVITY MAZE
    { id: 'w2-34-midisland', x: 3915, y: 280, width: 205, height: 36 },
    { id: 'w2-34-c5', x: 3920, y: 0, width: 490, height: 92 },

    // FINAL SECTION
    { id: 'w2-34-f5', x: 4295, y: 420, width: 235, height: 120 },
    { id: 'w2-34-c6', x: 4410, y: 0, width: 175, height: 108 },
    { id: 'w2-34-exitplat', x: 4785, y: 365, width: 255, height: 175 },
    { id: 'w2-34-cexit', x: 4785, y: 0, width: 255, height: 82 },
  ],
  spikes: [
    // Phase 1 clear mid-ceiling & post-landing floor spikes
    { id: 'w2-34-spk1', x: 545, y: 104, width: 46, height: 16, direction: 'down' },
    { id: 'w2-34-spk2', x: 985, y: 404, width: 48, height: 16, direction: 'up' },
    // Phase 3 Dual-Surface: Floor is spiked first (forces ceiling route)
    { id: 'w2-34-spk3', x: 2875, y: 404, width: 190, height: 16, direction: 'up' },
    // Phase 3 Dual-Surface: Ceiling is spiked second (forces return to floor)
    { id: 'w2-34-spk4', x: 3215, y: 96, width: 165, height: 16, direction: 'down' },
  ],
  traps: [
    // PHASE 2 — Hidden ceiling spikes (dormant until player approaches, 270px past switch landing)
    {
      id: 'w2-34-cspk1',
      type: 'surpriseSpikes',
      x: 1410,
      y: 96,
      width: 48,
      height: 20,
      direction: 'down',
      activationDelay: 0.22,
      speed: 14,
      triggerZone: { x: 1335, y: 96, width: 125, height: 95 },
      deathCategory: 'gravity',
    },
    // PHASE 2 — Rising floor crusher threatening inverted ceiling corridor (deterministic cycle)
    {
      id: 'w2-34-crush1',
      type: 'crusherBlock',
      crusherVariant: 'floorRiser',
      x: 1585,
      y: 356,
      width: 58,
      height: 64,
      targetY: 148,
      speed: 265,
      activationDelay: 0.44,
      crusherCycle: true,
      pauseDuration: 0.7,
      triggerZone: { x: 1505, y: 96, width: 210, height: 320 },
      deathCategory: 'gravity',
    },
    // PHASE 2 — Upside-down moving mud block crossing ceiling gap
    {
      id: 'w2-34-mv1',
      type: 'movingBlock',
      blockMoveMode: 'steady',
      x: 1805,
      y: 100,
      width: 96,
      height: 24,
      moveMinX: 1795,
      moveMaxX: 1925,
      speed: 92,
      initialDir: 1,
      pauseDuration: 0.42,
    },
    // PHASE 2 — Second hidden ceiling spike well past landing edge
    {
      id: 'w2-34-cspk2',
      type: 'surpriseSpikes',
      x: 2155,
      y: 104,
      width: 46,
      height: 20,
      direction: 'down',
      activationDelay: 0.22,
      speed: 14,
      triggerZone: { x: 2085, y: 104, width: 118, height: 95 },
      deathCategory: 'gravity',
    },
    // PHASE 3 — Hidden ceiling crusher over safe lower floor near end of corridor
    {
      id: 'w2-34-crush2',
      type: 'crusherBlock',
      crusherVariant: 'ceiling',
      x: 3455,
      y: 96,
      width: 58,
      height: 54,
      targetY: 366,
      speed: 270,
      activationDelay: 0.44,
      crusherCycle: true,
      pauseDuration: 0.68,
      triggerZone: { x: 3375, y: 240, width: 185, height: 180 },
      deathCategory: 'block',
    },
    // PHASE 4 — Moving Gravity Platform oscillating vertically between floor & upper level
    {
      id: 'w2-34-gplat1',
      type: 'movingBlock',
      blockMoveMode: 'steady',
      x: 3745,
      y: 370,
      width: 96,
      height: 24,
      moveMinY: 255,
      moveMaxY: 390,
      speed: 96,
      initialDir: -1,
      pauseDuration: 0.5,
    },
    // PHASE 4 — Hidden ceiling spike inside locked inverted stretch (fair reaction window)
    {
      id: 'w2-34-cspk3',
      type: 'surpriseSpikes',
      x: 4165,
      y: 92,
      width: 46,
      height: 20,
      direction: 'down',
      activationDelay: 0.24,
      speed: 14,
      triggerZone: { x: 4090, y: 92, width: 120, height: 95 },
      deathCategory: 'gravity',
    },
    // FINAL SECTION — Inverted moving platform carrying player to final drop zone
    {
      id: 'w2-34-finmv',
      type: 'movingBlock',
      blockMoveMode: 'steady',
      x: 4615,
      y: 108,
      width: 96,
      height: 24,
      moveMinX: 4600,
      moveMaxX: 4725,
      speed: 94,
      initialDir: 1,
      pauseDuration: 0.42,
    },
  ],
};

// ============================================================================
// LEVEL 35 — NOTHING IS UP (Extreme)
// 5-phase Gravity Inversion mastery finale:
// PHASE 1 — THE FALSE FLOOR
// PHASE 2 — CEILING RUN (disappearing ceiling platforms)
// PHASE 3 — GRAVITY CHAOS (rotating blocks + gravity switches)
// PHASE 4 — THE UPSIDE-DOWN GAUNTLET (ceiling spikes, crusher, teleport block, cutter)
// PHASE 5 — THE FINAL INVERSION (unreachable-looking exit solved via deliberate inversion)
// ============================================================================
export const LEVEL_35: LevelDef = {
  id: 'w2-l35',
  worldId: 2,
  worldName: 'MUD BLOCK WORLD',
  levelNumber: 35,
  title: 'NOTHING IS UP',
  subtitle: 'Forget the floor. Master every surface.',
  difficulty: 'Extreme',
  width: 5460,
  height: 540,
  spawn: { x: 64, y: 376 },
  exit: { x: 5345, y: 141, width: 42, height: 64 },
  checkpoints: [
    {
      id: 'w2-35-cp1',
      x: 2770,
      y: 376,
      triggerX: 2755,
      gravityDir: 1,
    },
  ],
  gravity: {
    enabled: true,
    initialGravity: 1,
    zones: [
      // PHASE 1 -> PHASE 2 — Inversion into Ceiling Run
      {
        id: 'w2-35-gz1',
        x: 825,
        y: 104,
        width: 96,
        height: 306,
        kind: 'autoInvert',
        warningTime: 0.1,
        cooldown: 0.6,
      },
      // PHASE 2 -> PHASE 3 — Return to floor before Rotating Block Pit
      {
        id: 'w2-35-gz2',
        x: 1865,
        y: 104,
        width: 96,
        height: 316,
        kind: 'autoNormal',
        warningTime: 0.08,
        cooldown: 0.6,
      },
      // PHASE 3 -> CHECKPOINT — Drop onto mid-level sanctuary
      {
        id: 'w2-35-gz3',
        x: 2665,
        y: 104,
        width: 96,
        height: 316,
        kind: 'autoNormal',
        warningTime: 0.08,
        cooldown: 0.6,
      },
      // PHASE 4 — Gravity-Lock stabilizing inverted traversal past circular cutter
      {
        id: 'w2-35-glock1',
        x: 3960,
        y: 96,
        width: 305,
        height: 170,
        kind: 'lock',
      },
      // PHASE 4 -> PHASE 5 — Return to normal gravity in Finale Courtyard
      {
        id: 'w2-35-gz4',
        x: 4360,
        y: 96,
        width: 96,
        height: 334,
        kind: 'autoNormal',
        warningTime: 0.08,
        cooldown: 0.6,
      },
      // PHASE 5 — Backup auto-normal right above exit terrace
      {
        id: 'w2-35-gz5',
        x: 5265,
        y: 76,
        width: 65,
        height: 129,
        kind: 'autoNormal',
        warningTime: 0.04,
        cooldown: 0.6,
      },
    ],
    switches: [
      // PHASE 3 — Floor switch after rotating block pit
      {
        id: 'w2-35-sw1',
        x: 2480,
        y: 406,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
      // PHASE 4 — Enter the Upside-Down Gauntlet from Checkpoint Sanctuary
      {
        id: 'w2-35-sw2',
        x: 2905,
        y: 406,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
      // PHASE 5 — THE FINAL INVERSION: deliberate switch to reach vaulted exit ceiling
      {
        id: 'w2-35-sw3',
        x: 4630,
        y: 416,
        width: 58,
        height: 14,
        surface: 'floor',
        targetGravity: -1,
        cooldown: 0.72,
      },
      // PHASE 5 — Final ceiling switch dropping cleanly onto the elevated Exit Terrace
      {
        id: 'w2-35-sw4',
        x: 5195,
        y: 76,
        width: 58,
        height: 14,
        surface: 'ceiling',
        targetGravity: 1,
        cooldown: 0.72,
      },
    ],
    hangingRoots: [
      { x: 260, y: 88, length: 42 },
      { x: 690, y: 88, length: 50 },
      { x: 1020, y: 104, length: 46 },
      { x: 1620, y: 104, length: 44 },
      { x: 2560, y: 104, length: 48 },
      { x: 3040, y: 96, length: 44 },
      { x: 3480, y: 96, length: 50 },
      { x: 4080, y: 96, length: 42 },
      { x: 4720, y: 84, length: 38 },
      { x: 5165, y: 76, length: 34 },
    ],
  },
  platforms: [
    // PHASE 1 — THE FALSE FLOOR
    { id: 'w2-35-f1', x: 0, y: 420, width: 420, height: 120 },
    { id: 'w2-35-c0', x: 140, y: 0, width: 620, height: 88 },
    { id: 'w2-35-f2', x: 655, y: 410, width: 285, height: 130 },

    // PHASE 2 — CEILING RUN (anchor ceilings framing disappearing ceiling platforms)
    { id: 'w2-35-c1', x: 800, y: 0, width: 300, height: 104 },
    { id: 'w2-35-c2', x: 1545, y: 0, width: 425, height: 104 },

    // PHASE 3 — GRAVITY CHAOS (rotating mud blocks over chasm -> switch -> checkpoint)
    { id: 'w2-35-f3', x: 1850, y: 420, width: 245, height: 120 },
    { id: 'w2-35-f4', x: 2405, y: 420, width: 240, height: 120 },
    { id: 'w2-35-c3', x: 2435, y: 0, width: 335, height: 104 },

    // CHECKPOINT SANCTUARY
    { id: 'w2-35-cpplat', x: 2660, y: 420, width: 320, height: 120 },

    // PHASE 4 — THE UPSIDE-DOWN GAUNTLET
    { id: 'w2-35-c4', x: 2880, y: 0, width: 685, height: 96 },
    // Lower solid mud base beneath crusher & cutter for fairness & visual framing
    { id: 'w2-35-f5', x: 3220, y: 420, width: 350, height: 120 },
    { id: 'w2-35-c5', x: 3875, y: 0, width: 590, height: 96 },
    { id: 'w2-35-f6', x: 3910, y: 430, width: 560, height: 110 },

    // PHASE 5 — THE FINAL INVERSION
    // Lower finale courtyard (exit terrace sits 225px higher — unreachable without inverting!)
    { id: 'w2-35-f7', x: 4340, y: 430, width: 425, height: 110 },
    // Upper vault ceiling reached via deliberate switch
    { id: 'w2-35-c6', x: 4580, y: 0, width: 270, height: 84 },
    // Final ceiling pad directly over the elevated exit terrace
    { id: 'w2-35-c7', x: 5140, y: 0, width: 320, height: 76 },
    // Elevated Exit Sanctuary Terrace (blocked underneath so player must arrive from above)
    { id: 'w2-35-exitplat', x: 5180, y: 205, width: 280, height: 335 },
  ],
  spikes: [
    // Phase 1 alert spike on starting floor
    { id: 'w2-35-spk1', x: 260, y: 404, width: 44, height: 16, direction: 'up' },
  ],
  traps: [
    // PHASE 1 — False floor disappearing mud step
    {
      id: 'w2-35-p1-dis1',
      type: 'disappearingBlock',
      disappearTrigger: 'land',
      x: 495,
      y: 410,
      width: 92,
      height: 24,
      activationDelay: 0.58,
      reappearDelay: 1.25,
      deathCategory: 'gravity',
    },

    // PHASE 2 — Disappearing Ceiling Surfaces (works under inverted gravity!)
    {
      id: 'w2-35-p2-cdis1',
      type: 'disappearingBlock',
      disappearTrigger: 'land',
      x: 1185,
      y: 80,
      width: 96,
      height: 24,
      activationDelay: 0.62,
      reappearDelay: 1.25,
      deathCategory: 'gravity',
    },
    {
      id: 'w2-35-p2-cdis2',
      type: 'disappearingBlock',
      disappearTrigger: 'land',
      x: 1365,
      y: 80,
      width: 96,
      height: 24,
      activationDelay: 0.6,
      reappearDelay: 1.25,
      deathCategory: 'gravity',
    },
    // PHASE 2 — Hidden ceiling spike on recovery ceiling (well past landing edge)
    {
      id: 'w2-35-p2-cspk',
      type: 'surpriseSpikes',
      x: 1715,
      y: 104,
      width: 46,
      height: 20,
      direction: 'down',
      activationDelay: 0.22,
      speed: 14,
      triggerZone: { x: 1645, y: 104, width: 118, height: 95 },
      deathCategory: 'gravity',
    },

    // PHASE 3 — Rotating Mud Platforms bridging chasm
    {
      id: 'w2-35-p3-rot',
      type: 'rotatingBlock',
      rotatingMode: 'steady',
      x: 2210,
      y: 345,
      width: 86,
      height: 22,
      orbitRadius: 68,
      orbitCount: 2,
      orbitBlockWidth: 86,
      orbitBlockHeight: 22,
      angularSpeed: 1.02,
      initialAngle: 0,
    },

    // PHASE 4 — Hidden Ceiling Spikes in Upside-Down Gauntlet
    {
      id: 'w2-35-p4-cspk1',
      type: 'surpriseSpikes',
      x: 3125,
      y: 96,
      width: 48,
      height: 20,
      direction: 'down',
      activationDelay: 0.22,
      speed: 14,
      triggerZone: { x: 3055, y: 96, width: 120, height: 95 },
      deathCategory: 'gravity',
    },
    // PHASE 4 — Rising Crusher threatening ceiling lane
    {
      id: 'w2-35-p4-crush',
      type: 'crusherBlock',
      crusherVariant: 'floorRiser',
      x: 3330,
      y: 356,
      width: 58,
      height: 64,
      targetY: 146,
      speed: 270,
      activationDelay: 0.44,
      crusherCycle: true,
      pauseDuration: 0.68,
      triggerZone: { x: 3245, y: 96, width: 215, height: 320 },
      deathCategory: 'gravity',
    },
    // PHASE 4 — Teleporting Ceiling Block bridging inverted gap
    {
      id: 'w2-35-p4-tele',
      type: 'teleportBlock',
      teleportBlockMode: 'swap',
      x: 3630,
      y: 80,
      width: 94,
      height: 22,
      waypoints: [
        { x: 3630, y: 80 },
        { x: 3745, y: 80 },
      ],
      duration: 1.65,
      showDestinationCue: true,
    },
    // PHASE 4 — Circular Cutter patrolling along the locked inverted ceiling stretch
    {
      id: 'w2-35-p4-cut',
      type: 'circularCutter',
      cutterMode: 'horizontal',
      x: 4110,
      y: 116,
      width: 38,
      height: 38,
      cutterRadius: 19,
      moveMinX: 4015,
      moveMaxX: 4215,
      speed: 118,
      initialDir: -1,
      emergeDuration: 0.45,
      emergeFrom: 'top',
      triggerZone: { x: 3925, y: 96, width: 325, height: 150 },
      deathCategory: 'gravity',
    },

    // PHASE 5 — Gravity-Controlled Moving Block Bridge across upper vault to exit ceiling
    {
      id: 'w2-35-p5-bridge',
      type: 'movingBlock',
      blockMoveMode: 'steady',
      x: 4880,
      y: 78,
      width: 98,
      height: 24,
      moveMinX: 4865,
      moveMaxX: 5030,
      speed: 92,
      initialDir: 1,
      pauseDuration: 0.44,
    },
  ],
};
