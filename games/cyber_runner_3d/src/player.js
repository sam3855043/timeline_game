import * as THREE from 'three';
import {
  COLORS,
  FAST_DROP_MULTIPLIER,
  GRAVITY,
  JUMP_VELOCITY,
  LANES,
  PLAYER_BASE_Y,
  PLAYER_DUCK_Y,
} from './constants.js';

/**
 * Player-controlled 3D cyber hover-craft with lane switching, jump, duck/fast-drop, and shield.
 */
export class PlayerShip {
  constructor(scene) {
    this.scene = scene;
    this.laneIndex = 1;
    this.targetX = LANES[1];
    this.y = PLAYER_BASE_Y;
    this.vy = 0;
    this.isGrounded = true;
    this.isDucking = false;
    this.jumpBufferTimer = 0;

    this.hasShield = false;
    this.invulnTimer = 0;
    this.elapsed = 0;

    this.group = new THREE.Group();
    this.shipVisual = new THREE.Group();
    this.group.add(this.shipVisual);

    this.buildMesh();
    this.group.position.set(this.targetX, this.y, 0);
    this.scene.add(this.group);
  }

  buildMesh() {
    // Sleek central hull
    const hullGeo = new THREE.ConeGeometry(0.48, 2.2, 6);
    hullGeo.rotateX(-Math.PI / 2);
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x162248,
      metalness: 0.75,
      roughness: 0.22,
      emissive: 0x071a3a,
      emissiveIntensity: 0.5,
    });
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.castShadow = true;
    this.shipVisual.add(hull);

    // Glowing cockpit canopy
    const canopyGeo = new THREE.BoxGeometry(0.36, 0.24, 0.78);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: COLORS.cyan,
      emissive: COLORS.cyan,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0, 0.22, -0.08);
    this.shipVisual.add(canopy);

    // Swept wings
    const wingGeo = new THREE.BoxGeometry(1.78, 0.08, 0.72);
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x1b2b5e,
      metalness: 0.65,
      roughness: 0.3,
    });
    const wings = new THREE.Mesh(wingGeo, wingMat);
    wings.position.set(0, -0.02, 0.35);
    wings.castShadow = true;
    this.shipVisual.add(wings);

    // Magenta wingtip rails
    const tipGeo = new THREE.BoxGeometry(0.12, 0.16, 0.85);
    const tipMat = new THREE.MeshBasicMaterial({ color: COLORS.magenta });
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.set(side * 0.9, 0.02, 0.34);
      this.shipVisual.add(tip);
    }

    // Twin plasma thrusters
    const flameGeo = new THREE.ConeGeometry(0.14, 0.7, 8);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: COLORS.cyan });
    this.flames = [];
    for (const side of [-0.34, 0.34]) {
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(side, -0.02, 1.25);
      this.shipVisual.add(flame);
      this.flames.push(flame);
    }

    // Ground glow disc
    const shadowGeo = new THREE.CircleGeometry(0.85, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: COLORS.cyan,
      transparent: true,
      opacity: 0.22,
    });
    this.groundGlow = new THREE.Mesh(shadowGeo, shadowMat);
    this.groundGlow.position.set(0, 0.03, 0);
    this.scene.add(this.groundGlow);

    // Shield energy bubble
    const shieldGeo = new THREE.IcosahedronGeometry(1.22, 1);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: COLORS.emerald,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    this.shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldBubble.visible = false;
    this.group.add(this.shieldBubble);

    // Local underglow light
    this.light = new THREE.PointLight(COLORS.cyan, 3.2, 11);
    this.light.position.set(0, 0.5, 0.2);
    this.group.add(this.light);
  }

  reset() {
    this.laneIndex = 1;
    this.targetX = LANES[1];
    this.y = PLAYER_BASE_Y;
    this.vy = 0;
    this.isGrounded = true;
    this.isDucking = false;
    this.jumpBufferTimer = 0;
    this.hasShield = false;
    this.invulnTimer = 0;
    this.shieldBubble.visible = false;
    this.group.visible = true;
    this.group.position.set(this.targetX, this.y, 0);
    this.shipVisual.rotation.set(0, 0, 0);
    this.shipVisual.scale.set(1, 1, 1);
  }

  moveLane(delta) {
    const next = Math.max(0, Math.min(LANES.length - 1, this.laneIndex + delta));
    if (next === this.laneIndex) return false;
    this.laneIndex = next;
    this.targetX = LANES[next];
    return true;
  }

  requestJump() {
    this.jumpBufferTimer = 0.14;
    return this.tryConsumeJump();
  }

  tryConsumeJump() {
    if (this.jumpBufferTimer > 0 && this.isGrounded) {
      this.vy = JUMP_VELOCITY;
      this.isGrounded = false;
      this.isDucking = false;
      this.jumpBufferTimer = 0;
      return true;
    }
    return false;
  }

  setDuck(active) {
    if (active && !this.isGrounded && this.vy > -14) {
      // Fast-drop slam while airborne
      this.vy = Math.min(this.vy, -14);
    }
    this.isDucking = active;
  }

  grantShield() {
    this.hasShield = true;
    this.shieldBubble.visible = true;
  }

  consumeShield() {
    this.hasShield = false;
    this.shieldBubble.visible = false;
    this.invulnTimer = 1.2;
  }

  update(dt) {
    this.elapsed += dt;
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Horizontal lane interpolation + banking roll
    const prevX = this.group.position.x;
    const newX = THREE.MathUtils.lerp(prevX, this.targetX, 1 - Math.exp(-16 * dt));
    this.group.position.x = newX;

    const lateralVel = (newX - prevX) / Math.max(dt, 0.001);
    const targetRoll = THREE.MathUtils.clamp(-lateralVel * 0.045, -0.52, 0.52);
    this.shipVisual.rotation.z = THREE.MathUtils.lerp(
      this.shipVisual.rotation.z,
      targetRoll,
      1 - Math.exp(-14 * dt)
    );

    // Vertical jump & gravity
    const groundTargetY = this.isDucking ? PLAYER_DUCK_Y : PLAYER_BASE_Y;
    if (!this.isGrounded) {
      const grav = this.isDucking ? GRAVITY * FAST_DROP_MULTIPLIER : GRAVITY;
      this.vy -= grav * dt;
      this.y += this.vy * dt;

      if (this.y <= groundTargetY) {
        this.y = groundTargetY;
        this.vy = 0;
        this.isGrounded = true;
        this.tryConsumeJump();
      }
    } else {
      this.y = THREE.MathUtils.lerp(this.y, groundTargetY, 1 - Math.exp(-18 * dt));
    }

    // Subtle hover bob when grounded
    const hoverBob = this.isGrounded ? Math.sin(this.elapsed * 9) * 0.045 : 0;
    this.group.position.y = this.y + hoverBob;

    // Duck squash & airborne pitch
    const targetScaleY = this.isDucking && this.isGrounded ? 0.56 : 1;
    const targetScaleX = this.isDucking && this.isGrounded ? 1.16 : 1;
    this.shipVisual.scale.y = THREE.MathUtils.lerp(this.shipVisual.scale.y, targetScaleY, 1 - Math.exp(-18 * dt));
    this.shipVisual.scale.x = THREE.MathUtils.lerp(this.shipVisual.scale.x, targetScaleX, 1 - Math.exp(-18 * dt));

    const targetPitch = this.isGrounded ? (this.isDucking ? -0.14 : 0) : THREE.MathUtils.clamp(this.vy * 0.025, -0.35, 0.35);
    this.shipVisual.rotation.x = THREE.MathUtils.lerp(
      this.shipVisual.rotation.x,
      targetPitch,
      1 - Math.exp(-12 * dt)
    );

    // Thruster pulse
    const pulse = 0.85 + Math.sin(this.elapsed * 42) * 0.22;
    for (const flame of this.flames) {
      flame.scale.set(1, 1, pulse);
    }

    // Ground glow follows player X and fades slightly with height
    this.groundGlow.position.x = this.group.position.x;
    const heightRatio = THREE.MathUtils.clamp(1 - (this.y - PLAYER_BASE_Y) / 4.5, 0.2, 1);
    this.groundGlow.material.opacity = 0.24 * heightRatio;
    this.groundGlow.scale.setScalar(0.75 + 0.3 * heightRatio);

    // Shield spin
    if (this.hasShield) {
      this.shieldBubble.rotation.y += dt * 1.8;
      this.shieldBubble.rotation.x += dt * 0.9;
    }

    // Invulnerability blink feedback
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.group.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
    } else {
      this.group.visible = true;
    }
  }

  /**
   * Forgiving player AABB hitbox in world coordinates.
   */
  getHitbox() {
    const cx = this.group.position.x;
    const cy = this.group.position.y;
    const halfW = 0.58;
    const halfD = 0.72;
    const bottomOffset = this.isDucking && this.isGrounded ? 0.28 : 0.38;
    const topOffset = this.isDucking && this.isGrounded ? 0.24 : 0.42;

    return {
      minX: cx - halfW,
      maxX: cx + halfW,
      minY: cy - bottomOffset,
      maxY: cy + topOffset,
      minZ: -halfD,
      maxZ: halfD,
    };
  }
}
