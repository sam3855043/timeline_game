import * as THREE from 'three';

/**
 * Pooled 3D particle system for bursts and thruster exhaust.
 */
export class ParticleSystem {
  constructor(scene, poolSize = 140) {
    this.scene = scene;
    this.particles = [];
    const geometry = new THREE.OctahedronGeometry(0.14, 0);

    for (let i = 0; i < poolSize; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0,
        gravity: 0,
        active: false,
      });
    }
  }

  spawnOne(pos, vx, vy, vz, color, life, scale = 1, gravity = 12) {
    const slot = this.particles.find((p) => !p.active);
    if (!slot) return;

    slot.active = true;
    slot.life = life;
    slot.maxLife = life;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;

    slot.mesh.position.copy(pos);
    slot.mesh.scale.setScalar(scale);
    slot.mesh.material.color.setHex(color);
    slot.mesh.material.opacity = 1;
    slot.mesh.visible = true;
  }

  burst(pos, color, count = 16, speed = 9) {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vx = Math.sin(phi) * Math.cos(theta) * spd;
      const vy = Math.abs(Math.cos(phi)) * spd * 0.9 + 2;
      const vz = Math.sin(phi) * Math.sin(theta) * spd;
      this.spawnOne(pos, vx, vy, vz, color, 0.35 + Math.random() * 0.35, 0.7 + Math.random() * 0.8, 16);
    }
  }

  spawnExhaust(pos, color = 0x00f0ff) {
    const jitterX = (Math.random() - 0.5) * 0.22;
    const jitterY = (Math.random() - 0.5) * 0.12;
    this.spawnOne(
      new THREE.Vector3(pos.x + jitterX, pos.y + jitterY, pos.z + 0.95),
      jitterX * 2,
      0.5 + Math.random() * 0.7,
      7 + Math.random() * 4,
      color,
      0.18 + Math.random() * 0.12,
      0.55,
      0
    );
  }

  update(dt) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 6 * dt;
      p.mesh.rotation.y += 6 * dt;

      const t = p.life / p.maxLife;
      p.mesh.material.opacity = t;
      p.mesh.scale.setScalar(Math.max(0.05, t));
    }
  }

  clear() {
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }
}
