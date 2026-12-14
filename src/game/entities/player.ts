import { GAME_CONFIG } from '../config';
import { PlayerAnimState, Rect } from '../types';
import { getActiveWorldTheme } from '../worldTheme';

export class Player {
  public x = 0;
  public y = 0;
  public width = GAME_CONFIG.PLAYER.WIDTH;
  public height = GAME_CONFIG.PLAYER.HEIGHT;

  public vx = 0;
  public vy = 0;

  public grounded = false;
  public wasGrounded = false;
  public facing: 1 | -1 = 1;
  public gravityDir: 1 | -1 = 1;
  public gravityTransitionTimer = 0;
  public visualFlipY = 1;

  public coyoteTimer = 0;
  public jumpBufferTimer = 0;
  public landTimer = 0;
  public respawnTimer = 0;
  public deathTimer = 0;
  public alive = true;

  public animState: PlayerAnimState = 'respawn';
  public animTime = 0;
  public footstepTimer = 0;

  // Squash & stretch spring values
  public scaleX = 1;
  public scaleY = 1;

  // Death tumble kinematics
  private deathSpin = 0;
  private deathAngle = 0;

  // Exit door walk-through animation
  private isExiting = false;
  private exitProgress = 0;
  private exitStartX = 0;
  private exitStartY = 0;
  private exitTargetX = 0;
  private exitTargetY = 0;
  private exitAlpha = 1;

  public spawnAt(x: number, y: number, gravityDir: 1 | -1 = 1): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.wasGrounded = false;
    this.facing = 1;
    this.gravityDir = gravityDir;
    this.gravityTransitionTimer = 0;
    this.visualFlipY = gravityDir;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.landTimer = 0;
    this.respawnTimer = 0.28;
    this.deathTimer = 0;
    this.alive = true;
    this.animState = 'respawn';
    this.animTime = 0;
    this.footstepTimer = 0;
    this.scaleX = 0.72;
    this.scaleY = 1.28;
    this.deathAngle = 0;
    this.deathSpin = 0;
    this.isExiting = false;
    this.exitProgress = 0;
    this.exitAlpha = 1;
  }

  public setGravityDirection(dir: 1 | -1, transitionDuration = 0.16): void {
    if (this.gravityDir === dir) return;
    this.gravityDir = dir;
    this.gravityTransitionTimer = transitionDuration;
    this.grounded = false;
    this.coyoteTimer = 0;
    // Slight stretch feedback when reversing gravity
    this.scaleX = 0.84;
    this.scaleY = 1.18;
  }

  public startExitEnter(doorCenterX: number, doorFloorY: number): void {
    this.isExiting = true;
    this.exitProgress = 0;
    this.exitAlpha = 1;
    this.exitStartX = this.x;
    this.exitStartY = this.y;
    this.exitTargetX = doorCenterX - this.width * 0.5;
    this.exitTargetY = doorFloorY - this.height;
    this.facing = doorCenterX >= this.x + this.width * 0.5 ? 1 : -1;
    this.vx = 0;
    this.vy = 0;
    this.grounded = true;
    this.animState = 'walk';
  }

  public getBounds(): Rect {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
    };
  }

  public triggerJumpSquash(): void {
    this.scaleX = 0.78;
    this.scaleY = 1.26;
  }

  public triggerLandSquash(impactSpeed: number): void {
    const intensity = Math.min(1, impactSpeed / 580);
    this.scaleX = 1 + 0.28 * intensity;
    this.scaleY = 1 - 0.24 * intensity;
    this.landTimer = 0.11;
  }

  public kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.animState = 'die';
    this.deathTimer = 0;
    this.vx = -this.facing * 120;
    this.vy = -310 * this.gravityDir;
    this.deathSpin = -this.facing * 7.5;
    this.deathAngle = 0;
    this.scaleX = 1.22;
    this.scaleY = 0.8;
  }

  public updateVisuals(dt: number): void {
    this.animTime += dt;

    // Smoothly return squash-and-stretch to 1,1
    const spring = 1 - Math.exp(-16 * dt);
    this.scaleX += (1 - this.scaleX) * spring;
    this.scaleY += (1 - this.scaleY) * spring;

    // Smoothly animate vertical flip orientation without rotating the screen
    const flipRate = 1 - Math.exp(-22 * dt);
    this.visualFlipY += (this.gravityDir - this.visualFlipY) * flipRate;
    if (Math.abs(this.gravityDir - this.visualFlipY) < 0.01) {
      this.visualFlipY = this.gravityDir;
    }

    if (!this.alive) {
      this.deathTimer += dt;
      // Short humorous tumble before settling toward active gravity direction
      if (this.deathTimer < 0.45) {
        this.vy += 1200 * this.gravityDir * dt;
        this.x += this.vx * dt * 0.45;
        this.y += this.vy * dt * 0.35;
        this.deathAngle += this.deathSpin * dt;
      }
      this.animState = 'die';
      return;
    }

    if (this.isExiting) {
      // Smoothly step into the open doorway and fade inside before the door swings shut
      this.exitProgress = Math.min(1, this.exitProgress + dt / 0.48);
      const moveT = Math.min(1, this.exitProgress / 0.72);
      const easeMove = 1 - Math.pow(1 - moveT, 3);
      this.x = this.exitStartX + (this.exitTargetX - this.exitStartX) * easeMove;
      this.y = this.exitStartY + (this.exitTargetY - this.exitStartY) * easeMove;

      const shrinkT = Math.max(0, (this.exitProgress - 0.25) / 0.75);
      const portalScale = 1 - shrinkT * 0.56;
      this.scaleX = portalScale;
      this.scaleY = portalScale;
      this.exitAlpha = Math.max(0, 1 - Math.max(0, (this.exitProgress - 0.32) / 0.62));
      this.animState = this.exitProgress < 0.7 ? 'walk' : 'idle';
      return;
    }

    if (this.respawnTimer > 0) {
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      this.animState = 'respawn';
      return;
    }

    if (this.landTimer > 0) {
      this.landTimer = Math.max(0, this.landTimer - dt);
    }

    if (!this.grounded) {
      this.animState = this.vy * this.gravityDir < -20 ? 'jump' : 'fall';
    } else if (this.landTimer > 0 && Math.abs(this.vx) < 80) {
      this.animState = 'land';
    } else if (Math.abs(this.vx) > 190) {
      this.animState = 'run';
    } else if (Math.abs(this.vx) > 18) {
      this.animState = 'walk';
    } else {
      this.animState = 'idle';
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.isExiting && this.exitAlpha <= 0.01) {
      return;
    }

    const cx = this.x + this.width * 0.5;
    const centerY = this.y + this.height * 0.5;
    const contactY = this.gravityDir === 1 ? this.y + this.height : this.y;

    ctx.save();
    if (this.isExiting) {
      ctx.globalAlpha = this.exitAlpha;
    }

    const theme = getActiveWorldTheme();

    // Soft grounded shadow on floor (normal) or ceiling underside (inverted)
    if (this.alive && this.grounded) {
      ctx.fillStyle = theme.isBlockWorld ? 'rgba(58, 28, 8, 0.26)' : 'rgba(0, 0, 0, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, contactY, 11 * this.scaleX, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Smooth vertical flip around body center during transition, anchored cleanly to feet surface once settled
    const flipScaleY = Math.abs(this.visualFlipY) < 0.18 ? (this.gravityDir * 0.18) : this.visualFlipY;
    if (Math.abs(this.visualFlipY - this.gravityDir) > 0.02) {
      ctx.translate(cx, centerY);
      ctx.scale(this.scaleX, this.scaleY * flipScaleY);
      ctx.translate(0, this.height * 0.5);
    } else {
      ctx.translate(cx, contactY);
      ctx.scale(this.scaleX, this.scaleY * this.gravityDir);
    }

    if (this.animState === 'die') {
      this.drawDeathPose(ctx);
      ctx.restore();
      return;
    }

    if (this.animState === 'respawn') {
      this.drawRespawnPose(ctx);
      ctx.restore();
      return;
    }

    // Flip horizontally by facing direction
    ctx.scale(this.facing, 1);
    this.drawAlivePose(ctx);

    ctx.restore();
  }

  private drawAlivePose(ctx: CanvasRenderingContext2D): void {
    const t = this.animTime;
    const theme = getActiveWorldTheme();
    ctx.strokeStyle = theme.playerColor;
    ctx.fillStyle = theme.playerColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Proportions relative to feet at (0, 0) up to head at ~(-42)
    let hipX = 0;
    let hipY = -17;
    let shoulderX = 0;
    let shoulderY = -30;
    let headX = 0;
    let headY = -38;

    let leftFootX = -4;
    let leftFootY = -1;
    let leftKneeX = -3;
    let leftKneeY = -9;

    let rightFootX = 4;
    let rightFootY = -1;
    let rightKneeX = 3;
    let rightKneeY = -9;

    let leftHandX = -7;
    let leftHandY = -19;
    let leftElbowX = -5;
    let leftElbowY = -24;

    let rightHandX = 7;
    let rightHandY = -19;
    let rightElbowX = 5;
    let rightElbowY = -24;

    if (this.animState === 'idle') {
      const bob = Math.sin(t * 4.2) * 0.8;
      shoulderY += bob;
      headY += bob;
      leftHandY += bob * 0.8;
      rightHandY += bob * 0.8;
      leftFootX = -4;
      rightFootX = 4;
    } else if (this.animState === 'walk') {
      const cycle = t * 10.5;
      const swing = Math.sin(cycle);
      const liftL = Math.max(0, Math.cos(cycle)) * 3.5;
      const liftR = Math.max(0, -Math.cos(cycle)) * 3.5;
      const bob = Math.abs(Math.sin(cycle)) * 1.4;

      shoulderX = 1.5;
      headX = 2;
      hipY -= bob;
      shoulderY -= bob;
      headY -= bob;

      leftFootX = swing * 8;
      leftFootY = -1 - liftL;
      leftKneeX = leftFootX * 0.55 + 2;
      leftKneeY = -9 - liftL * 0.4;

      rightFootX = -swing * 8;
      rightFootY = -1 - liftR;
      rightKneeX = rightFootX * 0.55 + 2;
      rightKneeY = -9 - liftR * 0.4;

      leftHandX = -swing * 7;
      leftHandY = -19 + Math.abs(swing) * 1.5;
      leftElbowX = leftHandX * 0.5 - 1;
      leftElbowY = -24;

      rightHandX = swing * 7;
      rightHandY = -19 + Math.abs(swing) * 1.5;
      rightElbowX = rightHandX * 0.5 - 1;
      rightElbowY = -24;
    } else if (this.animState === 'run') {
      const cycle = t * 16;
      const swing = Math.sin(cycle);
      const liftL = Math.max(0, Math.cos(cycle)) * 6;
      const liftR = Math.max(0, -Math.cos(cycle)) * 6;
      const bob = Math.abs(Math.sin(cycle)) * 2.4;

      shoulderX = 4;
      headX = 5.5;
      hipY = -16 - bob;
      shoulderY = -29 - bob;
      headY = -36.5 - bob;

      leftFootX = swing * 12;
      leftFootY = -1 - liftL;
      leftKneeX = swing * 7 + 3.5;
      leftKneeY = -9 - liftL * 0.55;

      rightFootX = -swing * 12;
      rightFootY = -1 - liftR;
      rightKneeX = -swing * 7 + 3.5;
      rightKneeY = -9 - liftR * 0.55;

      leftHandX = -swing * 10 + 2;
      leftHandY = -21 - Math.max(0, -swing) * 4;
      leftElbowX = -swing * 5 - 1;
      leftElbowY = -23;

      rightHandX = swing * 10 + 2;
      rightHandY = -21 - Math.max(0, swing) * 4;
      rightElbowX = swing * 5 - 1;
      rightElbowY = -23;
    } else if (this.animState === 'jump') {
      shoulderX = 2;
      headX = 2.5;
      hipY = -18;
      shoulderY = -31;
      headY = -39;

      // Dynamic tucked jump pose matching theme sheet
      leftKneeX = 6;
      leftKneeY = -12;
      leftFootX = 3;
      leftFootY = -4;

      rightKneeX = -6;
      rightKneeY = -11;
      rightFootX = -10;
      rightFootY = -5;

      leftElbowX = -7;
      leftElbowY = -31;
      leftHandX = -11;
      leftHandY = -36;

      rightElbowX = 7;
      rightElbowY = -33;
      rightHandX = 11;
      rightHandY = -39;
    } else if (this.animState === 'fall') {
      const flail = Math.sin(t * 18) * 2.5;
      shoulderX = -2;
      headX = -3;
      hipY = -17;
      shoulderY = -30;
      headY = -38;

      leftKneeX = -5;
      leftKneeY = -9;
      leftFootX = -9;
      leftFootY = -2;

      rightKneeX = 5;
      rightKneeY = -10;
      rightFootX = 9;
      rightFootY = -4;

      leftElbowX = -8;
      leftElbowY = -33;
      leftHandX = -12;
      leftHandY = -39 + flail;

      rightElbowX = 6;
      rightElbowY = -33;
      rightHandX = 10;
      rightHandY = -38 - flail;
    } else if (this.animState === 'land') {
      // Crouched impact absorption pose
      hipX = -1;
      hipY = -12;
      shoulderX = 3;
      shoulderY = -23;
      headX = 4.5;
      headY = -30.5;

      leftKneeX = -6;
      leftKneeY = -7;
      leftFootX = -7;
      leftFootY = -1;

      rightKneeX = 7;
      rightKneeY = -7;
      rightFootX = 6;
      rightFootY = -1;

      leftElbowX = -4;
      leftElbowY = -17;
      leftHandX = -6;
      leftHandY = -9;

      rightElbowX = 7;
      rightElbowY = -16;
      rightHandX = 9;
      rightHandY = -8;
    }

    // Back limb (slightly lighter thickness contrast not needed in monochrome, just crisp strokes)
    ctx.lineWidth = 3.4;
    // Left leg
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(leftKneeX, leftKneeY);
    ctx.lineTo(leftFootX, leftFootY);
    ctx.stroke();

    // Right leg
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(rightKneeX, rightKneeY);
    ctx.lineTo(rightFootX, rightFootY);
    ctx.stroke();

    // Torso (slightly heavier solid core)
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shoulderX, shoulderY);
    ctx.stroke();

    // Arms
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY + 1);
    ctx.lineTo(leftElbowX, leftElbowY);
    ctx.lineTo(leftHandX, leftHandY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY + 1);
    ctx.lineTo(rightElbowX, rightElbowY);
    ctx.lineTo(rightHandX, rightHandY);
    ctx.stroke();

    // Head (solid black circle)
    ctx.beginPath();
    ctx.arc(headX, headY, 6.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRespawnPose(ctx: CanvasRenderingContext2D): void {
    const progress = 1 - this.respawnTimer / 0.28;
    const theme = getActiveWorldTheme();
    ctx.strokeStyle = theme.playerColor;
    ctx.fillStyle = theme.playerColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Heroic arms-up pop-in pose (matches theme sheet)
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-4, -9);
    ctx.lineTo(-5, -1);
    ctx.moveTo(0, -17);
    ctx.lineTo(4, -9);
    ctx.lineTo(5, -1);
    ctx.stroke();

    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(0, -30);
    ctx.stroke();

    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.lineTo(-8, -32);
    ctx.lineTo(-10, -39);
    ctx.moveTo(0, -29);
    ctx.lineTo(8, -32);
    ctx.lineTo(10, -39);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -38, 6.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp radial respawn ticks
    const tickAlpha = Math.max(0, 1 - progress);
    const radius = 15 + progress * 10;
    ctx.save();
    ctx.strokeStyle = theme.isBlockWorld
      ? `rgba(122, 68, 27, ${tickAlpha.toFixed(2)})`
      : `rgba(13, 13, 13, ${tickAlpha.toFixed(2)})`;
    ctx.lineWidth = 1.8;
    const angles = [-Math.PI * 0.85, -Math.PI * 0.65, -Math.PI * 0.5, -Math.PI * 0.35, -Math.PI * 0.15];
    for (const a of angles) {
      const r1 = radius;
      const r2 = radius + 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, -28 + Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, -28 + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDeathPose(ctx: CanvasRenderingContext2D): void {
    const theme = getActiveWorldTheme();
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(Math.min(Math.PI * 0.48, Math.abs(this.deathAngle)) * Math.sign(this.deathSpin || 1));

    ctx.strokeStyle = theme.playerColor;
    ctx.fillStyle = theme.playerColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Splayed limbs comic knockout pose
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-8, 12);
    ctx.lineTo(-14, 9);
    ctx.moveTo(0, 6);
    ctx.lineTo(7, 13);
    ctx.lineTo(13, 15);
    ctx.stroke();

    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -7);
    ctx.stroke();

    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(-10, -2);
    ctx.lineTo(-14, -7);
    ctx.moveTo(0, -5);
    ctx.lineTo(10, -8);
    ctx.lineTo(14, -3);
    ctx.stroke();

    // Head with crisp X_X eyes
    ctx.beginPath();
    ctx.arc(0, -14, 6.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = GAME_CONFIG.COLORS.WHITE;
    ctx.lineWidth = 1.4;
    // Left X
    ctx.beginPath();
    ctx.moveTo(-3.6, -15.6);
    ctx.lineTo(-1.2, -13.2);
    ctx.moveTo(-1.2, -15.6);
    ctx.lineTo(-3.6, -13.2);
    // Right X
    ctx.moveTo(1.2, -15.6);
    ctx.lineTo(3.6, -13.2);
    ctx.moveTo(3.6, -15.6);
    ctx.lineTo(1.2, -13.2);
    ctx.stroke();

    ctx.restore();

    // Little comic shock squiggle above knocked-out figure
    ctx.save();
    ctx.strokeStyle = theme.danger;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(12, -26);
    ctx.lineTo(15, -31);
    ctx.lineTo(11, -35);
    ctx.lineTo(15, -40);
    ctx.stroke();
    ctx.restore();
  }
}
