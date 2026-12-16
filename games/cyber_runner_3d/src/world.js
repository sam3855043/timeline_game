import * as THREE from 'three';
import { COLORS, DESPAWN_Z, LANES, TRACK_WIDTH } from './constants.js';

/**
 * Creates a repeating neon grid texture for the highway floor.
 */
function createGridTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#070a1c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical & horizontal cyber grid
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Bright center accent line
  ctx.strokeStyle = 'rgba(255, 42, 133, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 38);
  return texture;
}

/**
 * Creates a glowing synthwave sun backdrop texture.
 */
function createSunTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 60, 0, 450);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(0.55, '#ff2a85');
  grad.addColorStop(1, '#7b2cbf');

  ctx.beginPath();
  ctx.arc(256, 256, 200, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Horizontal retro scanline cutouts in lower half
  ctx.globalCompositeOperation = 'destination-out';
  for (let y = 265; y < 460; y += 22) {
    const thickness = 3 + ((y - 265) / 195) * 11;
    ctx.fillRect(40, y, 432, thickness);
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * Infinite neon highway, synthwave horizon, starfield, and roadside cyber towers.
 */
export class CyberWorld {
  constructor(scene) {
    this.scene = scene;
    this.sideProps = [];
    this.gridTexture = createGridTexture();
    this.buildTrack();
    this.buildHorizon();
    this.buildStars();
    this.buildSideProps();
  }

  buildTrack() {
    const trackLength = 240;
    const floorGeo = new THREE.PlaneGeometry(TRACK_WIDTH, trackLength);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.gridTexture,
      roughness: 0.45,
      metalness: 0.35,
      emissive: new THREE.Color(0x041226),
      emissiveIntensity: 0.5,
    });

    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -trackLength / 2 + 24;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Outer glowing side rails
    const railGeo = new THREE.BoxGeometry(0.22, 0.28, trackLength);
    const leftRailMat = new THREE.MeshBasicMaterial({ color: COLORS.cyan });
    const rightRailMat = new THREE.MeshBasicMaterial({ color: COLORS.magenta });

    const leftRail = new THREE.Mesh(railGeo, leftRailMat);
    leftRail.position.set(-TRACK_WIDTH / 2, 0.14, -trackLength / 2 + 24);
    this.scene.add(leftRail);

    const rightRail = new THREE.Mesh(railGeo, rightRailMat);
    rightRail.position.set(TRACK_WIDTH / 2, 0.14, -trackLength / 2 + 24);
    this.scene.add(rightRail);

    // Subtle lane divider strips
    const dividerGeo = new THREE.PlaneGeometry(0.08, trackLength);
    const dividerMat = new THREE.MeshBasicMaterial({
      color: COLORS.cyan,
      transparent: true,
      opacity: 0.32,
    });

    const dividerXs = [(LANES[0] + LANES[1]) / 2, (LANES[1] + LANES[2]) / 2];
    for (const x of dividerXs) {
      const strip = new THREE.Mesh(dividerGeo, dividerMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(x, 0.015, -trackLength / 2 + 24);
      this.scene.add(strip);
    }
  }

  buildHorizon() {
    const sunGeo = new THREE.PlaneGeometry(68, 68);
    const sunMat = new THREE.MeshBasicMaterial({
      map: createSunTexture(),
      transparent: true,
      fog: false,
      depthWrite: false,
    });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(0, 18, -175);
    this.scene.add(sun);

    // Distant horizon glow bar
    const barGeo = new THREE.PlaneGeometry(340, 2.2);
    const barMat = new THREE.MeshBasicMaterial({
      color: COLORS.magenta,
      transparent: true,
      opacity: 0.35,
      fog: false,
    });
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(0, 0.5, -165);
    this.scene.add(bar);
  }

  buildStars() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 260;
      positions[i * 3 + 1] = 8 + Math.random() * 90;
      positions[i * 3 + 2] = -30 - Math.random() * 170;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xaad8ff,
      size: 0.65,
      transparent: true,
      opacity: 0.75,
      fog: false,
    });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  buildSideProps() {
    const pillarGeo = new THREE.BoxGeometry(1.1, 1, 1.1);
    const stripGeo = new THREE.BoxGeometry(1.16, 0.14, 1.16);
    const totalPairs = 14;
    const spacing = 13;

    for (let i = 0; i < totalPairs; i++) {
      const z = 12 - i * spacing;
      for (const side of [-1, 1]) {
        const height = 4 + ((i * 7 + (side > 0 ? 3 : 0)) % 9) * 1.4;
        const group = new THREE.Group();

        const bodyMat = new THREE.MeshStandardMaterial({
          color: 0x0d1430,
          roughness: 0.6,
          metalness: 0.5,
        });
        const body = new THREE.Mesh(pillarGeo, bodyMat);
        body.scale.y = height;
        body.position.y = height / 2;
        group.add(body);

        const accentColor = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? COLORS.cyan : COLORS.magenta;
        const capMat = new THREE.MeshBasicMaterial({ color: accentColor });
        const cap = new THREE.Mesh(stripGeo, capMat);
        cap.position.y = height - 0.35;
        group.add(cap);

        const xOffset = side * (TRACK_WIDTH / 2 + 2.8 + ((i % 3) * 1.1));
        group.position.set(xOffset, 0, z);
        this.scene.add(group);

        this.sideProps.push({
          group,
          span: totalPairs * spacing,
        });
      }
    }
  }

  update(dt, speed) {
    // Scroll grid texture proportionally to track speed
    this.gridTexture.offset.y += (speed * dt) / 6.32;

    for (const prop of this.sideProps) {
      prop.group.position.z += speed * dt;
      if (prop.group.position.z > DESPAWN_Z + 6) {
        prop.group.position.z -= prop.span;
      }
    }

    this.stars.rotation.z += dt * 0.012;
  }
}
