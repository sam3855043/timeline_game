import * as THREE from 'three';
import { COLORS, DESPAWN_Z, LANES, SPAWN_Z } from './constants.js';

function createLowBarrier() {
  const group = new THREE.Group();
  const baseGeo = new THREE.BoxGeometry(2.4, 1.15, 0.85);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x241038,
    emissive: COLORS.magenta,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.6,
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.575;
  base.castShadow = true;
  group.add(base);

  const capGeo = new THREE.BoxGeometry(2.46, 0.16, 0.9);
  const capMat = new THREE.MeshBasicMaterial({ color: COLORS.magenta });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = 1.18;
  group.add(cap);

  return group;
}

function createTallPylon() {
  const group = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(2.05, 3.5, 1.05);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x161233,
    emissive: 0x45126b,
    emissiveIntensity: 0.5,
    roughness: 0.35,
    metalness: 0.7,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.75;
  body.castShadow = true;
  group.add(body);

  const stripGeo = new THREE.BoxGeometry(2.12, 0.16, 1.12);
  const stripMat = new THREE.MeshBasicMaterial({ color: COLORS.magenta });
  for (const y of [0.5, 1.75, 3.0]) {
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.y = y;
    group.add(strip);
  }

  return group;
}

function createHighLaserGate() {
  const group = new THREE.Group();

  // Side support posts placed outside lane center
  const postGeo = new THREE.BoxGeometry(0.22, 2.6, 0.32);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.7,
    roughness: 0.3,
  });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(side * 1.28, 1.3, 0);
    group.add(post);
  }

  // Overhead laser barrier (minY ~ 0.85, maxY ~ 2.45 -> must duck or switch lane)
  const beamGeo = new THREE.BoxGeometry(2.48, 1.6, 0.52);
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0x3b0722,
    emissive: COLORS.magenta,
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.86,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 1.65;
  group.add(beam);

  const bottomLaserGeo = new THREE.BoxGeometry(2.5, 0.14, 0.58);
  const bottomLaserMat = new THREE.MeshBasicMaterial({ color: 0xff77b7 });
  const bottomLaser = new THREE.Mesh(bottomLaserGeo, bottomLaserMat);
  bottomLaser.position.y = 0.88;
  group.add(bottomLaser);

  return group;
}

function createSweeperDrone() {
  const group = new THREE.Group();
  const coreGeo = new THREE.OctahedronGeometry(0.68, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xff2a85,
    emissive: 0xff2a85,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.6,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = 0.95;
  group.add(core);

  const ringGeo = new THREE.TorusGeometry(0.95, 0.07, 8, 24);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.gold });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.95;
  group.add(ring);

  return group;
}

function createEnergyOrb() {
  const group = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.42, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: COLORS.cyan,
    emissive: COLORS.cyan,
    emissiveIntensity: 0.95,
    roughness: 0.1,
    metalness: 0.4,
  });
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  const haloGeo = new THREE.TorusGeometry(0.56, 0.04, 6, 20);
  const haloMat = new THREE.MeshBasicMaterial({ color: COLORS.gold });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  group.add(halo);

  return group;
}

function createShieldPickup() {
  const group = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.48, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: COLORS.emerald,
    emissive: COLORS.emerald,
    emissiveIntensity: 0.95,
    wireframe: false,
  });
  const core = new THREE.Mesh(geo, mat);
  group.add(core);

  const shellGeo = new THREE.IcosahedronGeometry(0.68, 0);
  const shellMat = new THREE.MeshBasicMaterial({
    color: COLORS.emerald,
    wireframe: true,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  group.add(shell);

  return group;
}

const OBSTACLE_BOUNDS = {
  low: { halfW: 1.15, minY: 0, maxY: 1.24, halfD: 0.42 },
  tall: { halfW: 1.0, minY: 0, maxY: 3.5, halfD: 0.52 },
  high: { halfW: 1.15, minY: 0.85, maxY: 2.45, halfD: 0.28 },
  drone: { halfW: 0.88, minY: 0.35, maxY: 1.55, halfD: 0.45 },
};

/**
 * Spawns fair, readable obstacle waves, energy orb trails, and shield power-ups.
 */
export class TrackSpawner {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = [];
    this.collectibles = [];
    this.distanceUntilNextWave = 22;
    this.elapsed = 0;
  }

  reset() {
    for (const obs of this.obstacles) {
      this.scene.remove(obs.mesh);
    }
    for (const col of this.collectibles) {
      this.scene.remove(col.mesh);
    }
    this.obstacles = [];
    this.collectibles = [];
    this.distanceUntilNextWave = 18;
    this.elapsed = 0;
  }

  spawnObstacle(type, laneIndex, zOffset = 0) {
    let mesh;
    if (type === 'low') mesh = createLowBarrier();
    else if (type === 'tall') mesh = createTallPylon();
    else if (type === 'high') mesh = createHighLaserGate();
    else mesh = createSweeperDrone();

    const baseX = LANES[laneIndex];
    mesh.position.set(baseX, 0, SPAWN_Z + zOffset);
    this.scene.add(mesh);

    this.obstacles.push({
      type,
      mesh,
      baseX,
      phase: Math.random() * Math.PI * 2,
      bounds: OBSTACLE_BOUNDS[type],
    });
  }

  spawnCollectible(kind, laneIndex, y, zOffset = 0) {
    const mesh = kind === 'shield' ? createShieldPickup() : createEnergyOrb();
    mesh.position.set(LANES[laneIndex], y, SPAWN_Z + zOffset);
    this.scene.add(mesh);

    this.collectibles.push({
      kind,
      mesh,
      baseY: y,
      phase: Math.random() * Math.PI * 2,
      collected: false,
    });
  }

  spawnWave(speed, playerHasShield) {
    const laneIndices = [0, 1, 2];
    const openLane = laneIndices[Math.floor(Math.random() * 3)];
    const blockedCount = Math.random() < (speed > 36 ? 0.65 : 0.4) ? 2 : 1;

    const candidates = laneIndices.filter((i) => i !== openLane);
    const chosenBlocked = [candidates[Math.floor(Math.random() * candidates.length)]];
    if (blockedCount === 2) {
      chosenBlocked.push(candidates.find((i) => i !== chosenBlocked[0]));
    }

    const allowDrone = speed > 33 && Math.random() < 0.25;
    if (allowDrone) {
      this.spawnObstacle('drone', 1, 0);
    } else {
      for (const lane of chosenBlocked) {
        const roll = Math.random();
        let type = 'low';
        if (roll < 0.34) type = 'low';
        else if (roll < 0.68) type = 'tall';
        else type = 'high';
        this.spawnObstacle(type, lane, 0);
      }

      // Occasionally place a jumpable low barrier in the "open" lane for extra excitement
      if (Math.random() < 0.26) {
        this.spawnObstacle('low', openLane, 0);
        // Rewarding arc of orbs over the low barrier
        this.spawnCollectible('orb', openLane, 2.25, 0);
        this.spawnCollectible('orb', openLane, 1.55, 3.2);
      } else {
        // Spawn a crisp line of energy orbs down the open lane
        const orbCount = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < orbCount; i++) {
          this.spawnCollectible('orb', openLane, 0.9, -i * 3.2);
        }
      }
    }

    // Occasional shield pickup in an open lane
    if (!playerHasShield && Math.random() < 0.085) {
      this.spawnCollectible('shield', openLane, 1.0, -9);
    }
  }

  update(dt, speed, playerHasShield) {
    this.elapsed += dt;
    this.distanceUntilNextWave -= speed * dt;

    if (this.distanceUntilNextWave <= 0) {
      this.spawnWave(speed, playerHasShield);
      // Spacing scales smoothly with speed so reaction time remains fair
      this.distanceUntilNextWave = Math.max(20, speed * 0.62 + Math.random() * 6);
    }

    // Update obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.mesh.position.z += speed * dt;

      if (obs.type === 'drone') {
        obs.mesh.position.x = Math.sin(this.elapsed * 2.4 + obs.phase) * LANES[2];
        obs.mesh.rotation.y += dt * 3.5;
      }

      if (obs.mesh.position.z > DESPAWN_Z) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Update collectibles
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const col = this.collectibles[i];
      col.mesh.position.z += speed * dt;
      col.mesh.rotation.y += dt * 2.8;
      col.mesh.position.y = col.baseY + Math.sin(this.elapsed * 4.5 + col.phase) * 0.14;

      if (col.collected || col.mesh.position.z > DESPAWN_Z) {
        this.scene.remove(col.mesh);
        this.collectibles.splice(i, 1);
      }
    }
  }

  checkCollisions(playerBox) {
    let hitObstacle = null;
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      const ox = obs.mesh.position.x;
      const oz = obs.mesh.position.z;
      const b = obs.bounds;

      const overlapsX = playerBox.maxX > ox - b.halfW && playerBox.minX < ox + b.halfW;
      const overlapsY = playerBox.maxY > b.minY && playerBox.minY < b.maxY;
      const overlapsZ = playerBox.maxZ > oz - b.halfD && playerBox.minZ < oz + b.halfD;

      if (overlapsX && overlapsY && overlapsZ) {
        hitObstacle = obs;
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
        break;
      }
    }

    const picked = [];
    const pcx = (playerBox.minX + playerBox.maxX) * 0.5;
    const pcy = (playerBox.minY + playerBox.maxY) * 0.5;
    const pcz = (playerBox.minZ + playerBox.maxZ) * 0.5;

    for (const col of this.collectibles) {
      if (col.collected) continue;
      const dx = col.mesh.position.x - pcx;
      const dy = col.mesh.position.y - pcy;
      const dz = col.mesh.position.z - pcz;
      if (dx * dx + dy * dy + dz * dz < 1.35 * 1.35) {
        col.collected = true;
        picked.push({
          kind: col.kind,
          position: col.mesh.position.clone(),
        });
      }
    }

    return { hitObstacle, picked };
  }
}
