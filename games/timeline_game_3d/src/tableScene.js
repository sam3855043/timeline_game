import * as THREE from 'three';
import { createCardTextures, createSlotTexture } from './cardTexture.js';

const CARD_W = 2.0;
const CARD_H = 2.82;
const CARD_D = 0.08;
const CARD_TILT_X = -0.18;
const ITEM_HALF_STEP = 1.88; // card-to-card = 3.76, giving plenty of room for slots

function createTableTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0a1624';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(243, 201, 106, 0.07)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Interactive 3D tabletop scene for Timeline cards, insertion slots, and camera navigation.
 */
export class TimelineTable3D {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.onPlaceSlot = callbacks.onPlaceSlot;
    this.onInspectCard = callbacks.onInspectCard;

    this.cardEntries = new Map(); // id -> { card, mesh, targetX, targetY, targetZ, targetRotY, flipArc }
    this.slotEntries = []; // [{ pos, group, hitMesh, ring, targetX }]
    this.particles = [];
    this.hoveredSlotPos = null;
    this.hoveredCardId = null;
    this.hasSelectedCard = false;

    this.cameraTargetX = 0;
    this.cameraTargetZ = 10.6;
    this.cameraTargetY = 5.1;
    this.minCamX = -4;
    this.maxCamX = 4;

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.isPanning = false;
    this.panMoved = false;
    this.panStartX = 0;
    this.panStartCamX = 0;
    this.elapsed = 0;

    this.slotTexture = createSlotTexture();
    this.edgeMaterial = new THREE.MeshStandardMaterial({
      color: 0xdab45c,
      metalness: 0.65,
      roughness: 0.35,
    });

    this.initScene();
    this.initParticles();
    this.bindPointerEvents();

    this.lastTime = performance.now();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060d18);
    this.scene.fog = new THREE.FogExp2(0x060d18, 0.018);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 140);
    this.camera.position.set(0, this.cameraTargetY, this.cameraTargetZ);
    this.camera.lookAt(0, 1.35, 0);

    // Lighting
    this.ambientLight = new THREE.AmbientLight(0xd9e8ff, 1.15);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.keyLight.position.set(6, 15, 11);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 40;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 12;
    this.keyLight.shadow.camera.bottom = -12;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x65caff, 0.85);
    this.rimLight.position.set(-10, 7, -12);
    this.scene.add(this.rimLight);

    // Tabletop floor
    const tableGeo = new THREE.PlaneGeometry(180, 60);
    const tableMat = new THREE.MeshStandardMaterial({
      map: createTableTexture(),
      roughness: 0.72,
      metalness: 0.18,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    this.scene.add(table);

    // Glowing brass timeline rail
    const railGeo = new THREE.BoxGeometry(160, 0.08, 0.24);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xf3c96a,
      emissive: 0x6b4b12,
      emissiveIntensity: 0.6,
      metalness: 0.75,
      roughness: 0.25,
    });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.04, 0);
    this.scene.add(rail);

    // Ambient floating dust motes
    const dustCount = 160;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 60;
      dustPos[i * 3 + 1] = 0.5 + Math.random() * 8;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xf3c96a,
      size: 0.09,
      transparent: true,
      opacity: 0.45,
    });
    this.dust = new THREE.Points(dustGeo, dustMat);
    this.scene.add(this.dust);

    window.addEventListener('resize', () => this.onResize());
  }

  initParticles() {
    const geo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf3c96a,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0,
        active: false,
      });
    }
  }

  burstAt(x, y, z, color, count = 22) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 4.5;
      p.active = true;
      p.life = 0.55 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.vx = Math.cos(angle) * spd;
      p.vy = 2.0 + Math.random() * 4.2;
      p.vz = Math.sin(angle) * spd;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      p.mesh.material.color.setHex(color);
      p.mesh.material.opacity = 1;
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  setBrightness(percent) {
    const factor = THREE.MathUtils.clamp(percent / 60, 0.45, 1.75);
    this.ambientLight.intensity = 1.15 * factor;
    this.keyLight.intensity = 1.85 * factor;
  }

  setSelectedCardActive(active) {
    this.hasSelectedCard = active;
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  bindPointerEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.updateNDC(e.clientX, e.clientY);
      const hitSlot = this.pickSlot();
      const hitCard = this.pickCard();
      if (hitSlot !== null || hitCard !== null) {
        this.panMoved = false;
        this.isPanning = false;
        return;
      }
      this.isPanning = true;
      this.panMoved = false;
      this.panStartX = e.clientX;
      this.panStartCamX = this.cameraTargetX;
    });

    window.addEventListener('pointermove', (e) => {
      this.updateNDC(e.clientX, e.clientY);
      if (this.isPanning) {
        const dx = e.clientX - this.panStartX;
        if (Math.abs(dx) > 4) this.panMoved = true;
        this.cameraTargetX = THREE.MathUtils.clamp(
          this.panStartCamX - dx * 0.022,
          this.minCamX,
          this.maxCamX
        );
        return;
      }

      const slotPos = this.pickSlot();
      const cardId = slotPos === null ? this.pickCard() : null;
      this.hoveredSlotPos = slotPos;
      this.hoveredCardId = cardId;
      this.canvas.style.cursor =
        slotPos !== null || cardId !== null ? 'pointer' : 'grab';
    });

    window.addEventListener('pointerup', (e) => {
      if (this.isPanning) {
        this.isPanning = false;
        if (this.panMoved) return;
      }
      if (e.target !== this.canvas) return;
      this.updateNDC(e.clientX, e.clientY);
      const slotPos = this.pickSlot();
      if (slotPos !== null) {
        this.onPlaceSlot?.(slotPos);
        return;
      }
      const cardId = this.pickCard();
      if (cardId !== null) {
        const entry = this.cardEntries.get(cardId);
        if (entry) this.onInspectCard?.(entry.card);
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) * 2 && e.shiftKey) {
          this.cameraTargetZ = THREE.MathUtils.clamp(this.cameraTargetZ + e.deltaY * 0.01, 6.8, 24);
        } else {
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          this.cameraTargetX = THREE.MathUtils.clamp(
            this.cameraTargetX + delta * 0.014,
            this.minCamX,
            this.maxCamX
          );
        }
      },
      { passive: false }
    );
  }

  updateNDC(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  /**
   * Used both for hover and for HTML pointer-drag drop onto 3D slots.
   */
  getSlotAtClientPoint(clientX, clientY) {
    this.updateNDC(clientX, clientY);
    const pos = this.pickSlot();
    this.hoveredSlotPos = pos;
    return pos;
  }

  clearHover() {
    this.hoveredSlotPos = null;
  }

  pickSlot() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const targets = this.slotEntries.map((s) => s.hitMesh);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;
    return hits[0].object.userData.slotPos;
  }

  pickCard() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const targets = [...this.cardEntries.values()].map((c) => c.mesh);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;
    return hits[0].object.userData.cardId;
  }

  createCardMesh(card) {
    const { frontTex, backTex } = createCardTextures(card);
    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.42,
      metalness: 0.12,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.4,
      metalness: 0.15,
    });

    // BoxGeometry material order: [+x, -x, +y, -y, +z (revealed back), -z (unrevealed front)]
    const geo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_D);
    const mesh = new THREE.Mesh(geo, [
      this.edgeMaterial,
      this.edgeMaterial,
      this.edgeMaterial,
      this.edgeMaterial,
      backMat,
      frontMat,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.rotation.x = CARD_TILT_X;
    mesh.userData.cardId = String(card.id);
    return mesh;
  }

  ensureSlots(count) {
    while (this.slotEntries.length < count) {
      const pos = this.slotEntries.length;
      const group = new THREE.Group();

      const planeGeo = new THREE.PlaneGeometry(1.05, 1.48);
      const planeMat = new THREE.MeshBasicMaterial({
        map: this.slotTexture,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      });
      const badge = new THREE.Mesh(planeGeo, planeMat);
      badge.position.y = 1.15;
      badge.rotation.x = CARD_TILT_X;
      badge.userData.slotPos = pos;
      group.add(badge);

      const ringGeo = new THREE.RingGeometry(0.32, 0.45, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf3c96a,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.06;
      group.add(ring);

      // Generous invisible raycast collider for easy clicking/dropping
      const hitGeo = new THREE.BoxGeometry(1.32, 2.5, 0.9);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 1.25;
      hitMesh.userData.slotPos = pos;
      group.add(hitMesh);

      this.scene.add(group);
      this.slotEntries.push({
        pos,
        group,
        badge,
        ring,
        hitMesh,
        targetX: 0,
        initialized: false,
      });
    }

    while (this.slotEntries.length > count) {
      const removed = this.slotEntries.pop();
      this.scene.remove(removed.group);
    }

    this.slotEntries.forEach((slot, idx) => {
      slot.pos = idx;
      slot.hitMesh.userData.slotPos = idx;
      slot.badge.userData.slotPos = idx;
    });
  }

  /**
   * Synchronizes 3D cards & 3D insertion slots to the current timeline array.
   */
  syncTimeline(timeline, newlyAddedId = null, wasCorrect = true) {
    const activeIds = new Set(timeline.map((c) => String(c.id)));
    for (const [id, entry] of this.cardEntries.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.cardEntries.delete(id);
      }
    }

    const totalItems = timeline.length * 2 + 1; // slots + cards
    const startX = -((totalItems - 1) * ITEM_HALF_STEP) / 2;

    this.ensureSlots(timeline.length + 1);
    for (let i = 0; i <= timeline.length; i++) {
      const slotX = startX + i * 2 * ITEM_HALF_STEP;
      const slot = this.slotEntries[i];
      slot.targetX = slotX;
      slot.group.position.z = 0.16;
      if (!slot.initialized) {
        slot.group.position.x = slotX;
        slot.initialized = true;
      }
    }

    let newlyPlacedTargetX = null;
    timeline.forEach((card, i) => {
      const id = String(card.id);
      const cardX = startX + (i * 2 + 1) * ITEM_HALF_STEP;
      let entry = this.cardEntries.get(id);

      if (!entry) {
        const mesh = this.createCardMesh(card);
        const isAnimatedNew = newlyAddedId !== null && id === String(newlyAddedId);

        if (isAnimatedNew) {
          mesh.position.set(cardX, 4.4, 2.4);
          mesh.rotation.y = Math.PI; // starts face-down (showing event title only)
          newlyPlacedTargetX = cardX;
          this.burstAt(cardX, 1.9, 0.4, wasCorrect ? 0x67e8b1 : 0xff8585, 26);
        } else {
          mesh.position.set(cardX, 1.64, 0);
          mesh.rotation.y = 0;
        }

        this.scene.add(mesh);
        entry = {
          card,
          mesh,
          targetX: cardX,
          targetY: 1.64,
          targetZ: 0,
          targetRotY: 0,
        };
        this.cardEntries.set(id, entry);
      } else {
        entry.targetX = cardX;
      }
    });

    const halfSpan = ((totalItems - 1) * ITEM_HALF_STEP) / 2;
    this.minCamX = -halfSpan - 1.5;
    this.maxCamX = halfSpan + 1.5;

    if (newlyPlacedTargetX !== null) {
      this.cameraTargetX = THREE.MathUtils.clamp(newlyPlacedTargetX, this.minCamX, this.maxCamX);
    }
  }

  panBy(deltaX) {
    this.cameraTargetX = THREE.MathUtils.clamp(
      this.cameraTargetX + deltaX,
      this.minCamX,
      this.maxCamX
    );
  }

  centerCamera() {
    this.cameraTargetX = 0;
    this.cameraTargetZ = 10.6;
  }

  fitAllCamera() {
    const span = this.maxCamX - this.minCamX;
    this.cameraTargetX = 0;
    this.cameraTargetZ = THREE.MathUtils.clamp(span * 1.15 + 4, 10.6, 28);
  }

  animate(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    // Smooth camera pan & zoom
    this.camera.position.x = THREE.MathUtils.lerp(
      this.camera.position.x,
      this.cameraTargetX,
      1 - Math.exp(-8 * dt)
    );
    this.camera.position.z = THREE.MathUtils.lerp(
      this.camera.position.z,
      this.cameraTargetZ,
      1 - Math.exp(-8 * dt)
    );
    this.camera.position.y = THREE.MathUtils.lerp(
      this.camera.position.y,
      this.cameraTargetY + (this.cameraTargetZ - 10.6) * 0.25,
      1 - Math.exp(-8 * dt)
    );
    this.camera.lookAt(this.camera.position.x, 1.35, 0);

    // Smooth card layout, flip animation, and hover lift
    for (const [id, entry] of this.cardEntries.entries()) {
      const isHovered = this.hoveredCardId === id;
      const hoverLift = isHovered ? 0.24 : 0;

      entry.mesh.position.x = THREE.MathUtils.lerp(
        entry.mesh.position.x,
        entry.targetX,
        1 - Math.exp(-10 * dt)
      );
      entry.mesh.position.y = THREE.MathUtils.lerp(
        entry.mesh.position.y,
        entry.targetY + hoverLift,
        1 - Math.exp(-9 * dt)
      );
      entry.mesh.position.z = THREE.MathUtils.lerp(
        entry.mesh.position.z,
        entry.targetZ + (isHovered ? 0.35 : 0),
        1 - Math.exp(-9 * dt)
      );
      entry.mesh.rotation.y = THREE.MathUtils.lerp(
        entry.mesh.rotation.y,
        entry.targetRotY,
        1 - Math.exp(-7 * dt)
      );
    }

    // Slot pulse & hover highlight
    for (const slot of this.slotEntries) {
      slot.group.position.x = THREE.MathUtils.lerp(
        slot.group.position.x,
        slot.targetX,
        1 - Math.exp(-10 * dt)
      );
      const isHovered = this.hoveredSlotPos === slot.pos;
      const baseScale = this.hasSelectedCard ? 1.0 + Math.sin(this.elapsed * 4.5 + slot.pos) * 0.06 : 0.86;
      const targetScale = isHovered ? 1.24 : baseScale;
      slot.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 1 - Math.exp(-14 * dt));
      slot.badge.material.opacity = isHovered ? 1 : this.hasSelectedCard ? 0.92 : 0.45;
      slot.ring.material.opacity = isHovered ? 0.95 : this.hasSelectedCard ? 0.55 : 0.22;
    }

    // Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 5 * dt;
      p.mesh.rotation.y += 5 * dt;
      const t = p.life / p.maxLife;
      p.mesh.material.opacity = t;
      p.mesh.scale.setScalar(Math.max(0.08, t));
    }

    this.dust.rotation.y += dt * 0.015;
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.animate);
  }
}
