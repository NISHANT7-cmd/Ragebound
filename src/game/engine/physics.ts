import { GAME_CONFIG } from '../config';
import { Rect } from '../types';
import { Player } from '../entities/player';
import { InputSnapshot } from './input';
import { rectsOverlap } from './collision';

export interface PhysicsStepEvents {
  jumped: boolean;
  landed: boolean;
  landedCeiling: boolean;
  impactSpeed: number;
  footstep: boolean;
}

export function stepPlayerPhysics(
  player: Player,
  input: InputSnapshot,
  solids: Rect[],
  levelWidth: number,
  dt: number
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    jumped: false,
    landed: false,
    landedCeiling: false,
    impactSpeed: 0,
    footstep: false,
  };

  if (!player.alive) {
    return events;
  }

  const cfg = GAME_CONFIG.PLAYER;
  const g = player.gravityDir;
  player.wasGrounded = player.grounded;

  if (player.gravityTransitionTimer > 0) {
    player.gravityTransitionTimer = Math.max(0, player.gravityTransitionTimer - dt);
  }

  // 1. Update coyote & jump buffer timers
  if (player.grounded) {
    player.coyoteTimer = cfg.COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = cfg.JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // 2. Horizontal acceleration & crisp deceleration
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    player.facing = moveDir > 0 ? 1 : -1;
    const accel = player.grounded ? cfg.GROUND_ACCEL : cfg.AIR_ACCEL;
    // Extra turn-around snappiness if changing direction
    const turnBoost = Math.sign(player.vx) !== 0 && Math.sign(player.vx) !== moveDir ? 1.55 : 1;
    player.vx += moveDir * accel * turnBoost * dt;
    if (Math.abs(player.vx) > cfg.MAX_SPEED) {
      player.vx = moveDir * cfg.MAX_SPEED;
    }
  } else {
    const decel = player.grounded ? cfg.GROUND_DECEL : cfg.AIR_DECEL;
    if (Math.abs(player.vx) <= decel * dt) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * decel * dt;
    }
  }

  // 3. Jump execution (Coyote Time + Jump Buffer, strictly no double-jump)
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = cfg.JUMP_VELOCITY * g;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.triggerJumpSquash();
    events.jumped = true;
  }

  // 4. Variable jump height (short hop when jump released early while launching away from surface)
  if (input.jumpJustReleased && player.vy * g < -140) {
    player.vy *= cfg.JUMP_CUT_MULTIPLIER;
  }

  // 5. Gravity (supports normal downward g=1 and inverted upward g=-1, with smooth transition easing)
  const inTransition = player.gravityTransitionTimer > 0;
  const gravityAccel = inTransition ? cfg.GRAVITY * 0.82 : cfg.GRAVITY;
  const maxSpeed = inTransition ? cfg.MAX_FALL_SPEED * 0.72 : cfg.MAX_FALL_SPEED;
  if (g === 1) {
    player.vy = Math.min(maxSpeed, player.vy + gravityAccel * dt);
  } else {
    player.vy = Math.max(-maxSpeed, player.vy - gravityAccel * dt);
  }

  // 6. Move & resolve X axis
  player.x += player.vx * dt;
  // Level horizontal bounds
  if (player.x < 0) {
    player.x = 0;
    player.vx = 0;
  } else if (player.x + player.width > levelWidth) {
    player.x = levelWidth - player.width;
    player.vx = 0;
  }

  const boundsX = player.getBounds();
  for (const solid of solids) {
    if (rectsOverlap(boundsX, solid)) {
      if (player.vx > 0) {
        player.x = solid.x - player.width;
      } else if (player.vx < 0) {
        player.x = solid.x + solid.width;
      }
      player.vx = 0;
      boundsX.x = player.x;
    }
  }

  // 7. Move & resolve Y axis
  const preLandVy = player.vy;
  player.y += player.vy * dt;
  player.grounded = false;

  const boundsY = player.getBounds();
  for (const solid of solids) {
    if (rectsOverlap(boundsY, solid)) {
      if (player.vy > 0) {
        player.y = solid.y - player.height;
        player.vy = 0;
        if (g === 1) {
          player.grounded = true;
        }
      } else if (player.vy < 0) {
        player.y = solid.y + solid.height;
        player.vy = 0;
        if (g === -1) {
          player.grounded = true;
        }
      }
      boundsY.y = player.y;
    }
  }

  // 8. Landing detection (floor when g=1, ceiling underside when g=-1)
  const directionalImpact = preLandVy * g;
  if (player.grounded && !player.wasGrounded && directionalImpact > 120) {
    player.triggerLandSquash(directionalImpact);
    events.landed = true;
    events.landedCeiling = g === -1;
    events.impactSpeed = directionalImpact;
  }

  // 9. Footstep cadence while moving on floor or ceiling
  if (player.grounded && Math.abs(player.vx) > 65) {
    const interval = Math.abs(player.vx) > 200 ? 0.21 : 0.31;
    player.footstepTimer += dt;
    if (player.footstepTimer >= interval) {
      player.footstepTimer = 0;
      events.footstep = true;
    }
  } else {
    player.footstepTimer = 0.14;
  }

  return events;
}
