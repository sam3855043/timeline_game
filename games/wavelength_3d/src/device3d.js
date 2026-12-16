import * as THREE from 'three';

const DIAL_RADIUS = 3.15;
const MAX_NEEDLE_DEG = 86;

export const SCORE_HALF_WIDTHS = {
  four: 4.5,
  three: 13.5,
  two: 22.5,
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCentered(ctx, text, cx, cy, maxWidth, lineHeight) {
  const chars = [...String(text || '')];
  const lines = [];
  let line = '';
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const startY = cy - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((l, i) => ctx.fillText(l, cx, startY + i * lineHeight));
}

function createTableTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0d131f';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle radial wood/velvet weave lines
  ctx.strokeStyle = 'rgba(242, 198, 109, 0.045)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates the rotating internal target wheel texture with 2/3/4/3/2 scoring wedges at 12 o'clock.
 */
function createTargetWheelTexture() {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.485;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Cream off-white wheel base
  ctx.fillStyle = '#f5eedc';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle concentric rings
  ctx.strokeStyle = 'rgba(22, 34, 56, 0.1)';
  ctx.lineWidth = 3;
  for (const frac of [0.35, 0.6, 0.85]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  const drawWedge = (degFrom, degTo, color, label) => {
    const a1 = -Math.PI / 2 + THREE.MathUtils.degToRad(degFrom);
    const a2 = -Math.PI / 2 + THREE.MathUtils.degToRad(degTo);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a1, a2);
    ctx.closePath();
    ctx.fill();

    // Thin dark divider border
    ctx.strokeStyle = '#182438';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Score number near outer edge
    const mid = (a1 + a2) / 2;
    const lx = cx + Math.cos(mid) * (r * 0.78);
    const ly = cy + Math.sin(mid) * (r * 0.78);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(mid + Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  };

  drawWedge(-SCORE_HALF_WIDTHS.two, -SCORE_HALF_WIDTHS.three, '#f29f38', '2');
  drawWedge(-SCORE_HALF_WIDTHS.three, -SCORE_HALF_WIDTHS.four, '#28b4c8', '3');
  drawWedge(-SCORE_HALF_WIDTHS.four, SCORE_HALF_WIDTHS.four, '#e63956', '4');
  drawWedge(SCORE_HALF_WIDTHS.four, SCORE_HALF_WIDTHS.three, '#28b4c8', '3');
  drawWedge(SCORE_HALF_WIDTHS.three, SCORE_HALF_WIDTHS.two, '#f29f38', '2');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createShutterTexture() {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.49;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(cx, cy - 120, 40, cx, cy, r);
  grad.addColorStop(0, '#224778');
  grad.addColorStop(1, '#10213d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Concentric metallic wave ribs
  ctx.strokeStyle = 'rgba(125, 226, 228, 0.2)';
  ctx.lineWidth = 4;
  for (const frac of [0.35, 0.54, 0.73, 0.91]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * frac, Math.PI, 0);
    ctx.stroke();
  }

  // Sine wave emblem
  ctx.strokeStyle = '#f3c96a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let x = cx - 230; x <= cx + 230; x += 6) {
    const t = (x - (cx - 230)) / 460;
    const envelope = Math.sin(t * Math.PI);
    const y = cy - 190 + Math.sin(t * Math.PI * 5) * 42 * envelope;
    if (x === cx - 230) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(243, 201, 106, 0.85)';
  ctx.font = '800 30px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WAVELENGTH · 3D', cx, cy - 105);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSpectrumCardTexture(card) {
  const w = 1024;
  const h = 360;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Split left (cyan) & right (coral-gold) halves
  const leftGrad = ctx.createLinearGradient(0, 0, w / 2, h);
  leftGrad.addColorStop(0, '#0f3954');
  leftGrad.addColorStop(1, '#185476');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, w / 2, h);

  const rightGrad = ctx.createLinearGradient(w / 2, 0, w, h);
  rightGrad.addColorStop(0, '#6a2344');
  rightGrad.addColorStop(1, '#923146');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(w / 2, 0, w / 2, h);

  // Outer frame & center split
  ctx.strokeStyle = '#f3c96a';
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, 10, 10, w - 20, h - 20, 24);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2, 24);
  ctx.lineTo(w / 2, h - 24);
  ctx.stroke();

  // Category pill
  ctx.fillStyle = '#0d1626';
  drawRoundedRect(ctx, w / 2 - 125, 22, 250, 44, 22);
  ctx.fill();
  ctx.strokeStyle = '#f3c96a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f3c96a';
  ctx.font = '800 22px "Segoe UI", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card?.category || '心靈光譜', w / 2, 44);

  // Left and Right spectrum words
  ctx.fillStyle = '#eef8ff';
  ctx.font = '900 44px "Segoe UI", "Noto Sans TC", sans-serif';
  wrapCentered(ctx, card?.left || '左極端', w * 0.25, 195, 420, 56);
  wrapCentered(ctx, card?.right || '右極端', w * 0.75, 195, 420, 56);

  // Directional arrows
  ctx.fillStyle = '#7de2e4';
  ctx.font = '800 28px "Segoe UI", sans-serif';
  ctx.fillText('◀  LEFT', 110, 315);

  ctx.fillStyle = '#ffd166';
  ctx.fillText('RIGHT  ▶', w - 110, 315);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Exquisite 3D Wavelength mechanical console with interactive needle dragging,
 * hinged semicircular shutter, rotating target wheel, 3D spectrum card, and score crystals.
 */
export class WavelengthDevice3D {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.onNeedleChange = callbacks.onNeedleChange;
    this.onDialTick = callbacks.onDialTick;

    this.needleDeg = 0;
    this.targetNeedleDeg = 0;
    this.lastTickStep = 0;

    this.targetDeg = 0;
    this.wheelAngleRad = 0;
    this.targetWheelAngleRad = 0;

    this.shutterOpen = false;
    this.shutterAngleRad = 0; // 0 = closed, -Math.PI = retracted open

    this.needleInteractive = false;
    this.isDraggingNeedle = false;
    this.isOrbiting = false;
    this.orbitStartX = 0;
    this.orbitStartY = 0;

    this.camYaw = 0;
    this.camPitch = 0.28;
    this.camDist = 11.4;
    this.targetCamYaw = 0;
    this.targetCamPitch = 0.28;
    this.targetCamDist = 11.4;

    this.elapsed = 0;
    this.particles = [];
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.dialPlane = new THREE.Plane();

    this.initScene();
    this.buildDevice();
    this.initParticles();
    this.bindEvents();

    this.lastTime = performance.now();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090e1a);
    this.scene.fog = new THREE.FogExp2(0x090e1a, 0.022);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
    this.lookTarget = new THREE.Vector3(0, 1.85, 0);

    // Studio lighting
    const ambient = new THREE.AmbientLight(0xdbe8ff, 1.15);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff1d8, 2.0);
    keyLight.position.set(5.5, 11, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -6;
    this.scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight(0x52d6ff, 0.9);
    cyanRim.position.set(-8, 5, -6);
    this.scene.add(cyanRim);

    const coralRim = new THREE.DirectionalLight(0xff528b, 0.75);
    coralRim.position.set(8, 4, -6);
    this.scene.add(coralRim);

    // Tabletop surface
    const tableGeo = new THREE.PlaneGeometry(70, 50);
    const tableMat = new THREE.MeshStandardMaterial({
      map: createTableTexture(),
      roughness: 0.74,
      metalness: 0.14,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    this.scene.add(table);

    // Glowing tabletop halo ring under the device
    const padGeo = new THREE.RingGeometry(3.8, 4.05, 64);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshBasicMaterial({
      color: 0xf3c96a,
      transparent: true,
      opacity: 0.25,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.015;
    this.scene.add(pad);

    // Ambient floating dust motes
    const dustCount = 120;
    const pos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 26;
      pos[i * 3 + 1] = 0.4 + Math.random() * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xf3c96a,
      size: 0.075,
      transparent: true,
      opacity: 0.45,
    });
    this.dust = new THREE.Points(dustGeo, dustMat);
    this.scene.add(this.dust);

    window.addEventListener('resize', () => this.onResize());
  }

  buildDevice() {
    this.consoleRoot = new THREE.Group();
    this.consoleRoot.position.set(0, 2.35, 0);
    this.consoleRoot.rotation.x = -0.22; // Ergonomic tabletop tilt
    this.scene.add(this.consoleRoot);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6be63,
      metalness: 0.78,
      roughness: 0.26,
    });
    const darkNavyMat = new THREE.MeshStandardMaterial({
      color: 0x13223b,
      metalness: 0.35,
      roughness: 0.5,
    });
    const slateMat = new THREE.MeshStandardMaterial({
      color: 0x1e2c45,
      metalness: 0.45,
      roughness: 0.42,
    });

    // Main circular back casing
    const backGeo = new THREE.CylinderGeometry(DIAL_RADIUS + 0.36, DIAL_RADIUS + 0.42, 0.58, 64);
    backGeo.rotateX(Math.PI / 2);
    const backHousing = new THREE.Mesh(backGeo, darkNavyMat);
    backHousing.position.z = -0.25;
    backHousing.castShadow = true;
    backHousing.receiveShadow = true;
    this.consoleRoot.add(backHousing);

    // Outer brass bezel ring around top semicircular window
    const bezelGeo = new THREE.TorusGeometry(DIAL_RADIUS + 0.16, 0.16, 20, 64, Math.PI);
    const bezel = new THREE.Mesh(bezelGeo, brassMat);
    bezel.position.z = 0.22;
    bezel.castShadow = true;
    this.consoleRoot.add(bezel);

    // Degree tick marks along outer bezel
    for (let deg = -80; deg <= 80; deg += 10) {
      const rad = THREE.MathUtils.degToRad(deg);
      const isMajor = deg % 20 === 0;
      const tickGeo = new THREE.BoxGeometry(isMajor ? 0.06 : 0.03, isMajor ? 0.22 : 0.13, 0.05);
      const tick = new THREE.Mesh(tickGeo, brassMat);
      const tr = DIAL_RADIUS + 0.02;
      tick.position.set(Math.sin(rad) * tr, Math.cos(rad) * tr, 0.25);
      tick.rotation.z = -rad;
      this.consoleRoot.add(tick);
    }

    // Internal rotating Target Wheel (z = 0.06)
    const wheelGeo = new THREE.CircleGeometry(DIAL_RADIUS, 96);
    const wheelMat = new THREE.MeshStandardMaterial({
      map: createTargetWheelTexture(),
      roughness: 0.48,
      metalness: 0.08,
    });
    this.targetWheel = new THREE.Mesh(wheelGeo, wheelMat);
    this.targetWheel.position.z = 0.06;
    this.targetWheel.receiveShadow = true;
    this.consoleRoot.add(this.targetWheel);

    // Mechanical Semicircular Shutter Shield (z = 0.14)
    const shutterGeo = new THREE.CircleGeometry(DIAL_RADIUS + 0.02, 72, 0, Math.PI);
    const shutterMat = new THREE.MeshStandardMaterial({
      map: createShutterTexture(),
      roughness: 0.35,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });
    this.shutterGroup = new THREE.Group();
    this.shutterGroup.position.z = 0.14;
    const shutterDisc = new THREE.Mesh(shutterGeo, shutterMat);
    this.shutterGroup.add(shutterDisc);

    // Brass handle tab on shutter top rim
    const tabGeo = new THREE.BoxGeometry(0.65, 0.22, 0.14);
    const tab = new THREE.Mesh(tabGeo, brassMat);
    tab.position.set(0, DIAL_RADIUS + 0.05, 0.05);
    this.shutterGroup.add(tab);
    this.consoleRoot.add(this.shutterGroup);

    // Lower Front Console Cover (hides bottom half of wheel & retracted shutter!)
    const lowerCoverGeo = new THREE.CylinderGeometry(
      DIAL_RADIUS + 0.37,
      DIAL_RADIUS + 0.37,
      0.34,
      64,
      1,
      false,
      Math.PI / 2,
      Math.PI
    );
    lowerCoverGeo.rotateX(Math.PI / 2);
    lowerCoverGeo.rotateZ(Math.PI);
    const lowerCover = new THREE.Mesh(lowerCoverGeo, slateMat);
    lowerCover.position.z = 0.21;
    lowerCover.castShadow = true;
    lowerCover.receiveShadow = true;
    this.consoleRoot.add(lowerCover);

    // Flat horizontal brass trim bar across center equator
    const eqBarGeo = new THREE.BoxGeometry((DIAL_RADIUS + 0.36) * 2, 0.16, 0.22);
    const eqBar = new THREE.Mesh(eqBarGeo, brassMat);
    eqBar.position.set(0, 0, 0.3);
    this.consoleRoot.add(eqBar);

    // Sculpted Tabletop Base / Pedestal
    const baseGeo = new THREE.BoxGeometry(8.6, 0.55, 2.5);
    const base = new THREE.Mesh(baseGeo, darkNavyMat);
    base.position.set(0, -2.5, 0.15);
    base.castShadow = true;
    base.receiveShadow = true;
    this.consoleRoot.add(base);

    // 3D Crimson Pointer Needle + Brass Axle Hub (always in front at z = 0.34)
    this.needleGroup = new THREE.Group();
    this.needleGroup.position.set(0, 0, 0.34);

    const needleShaftGeo = new THREE.ConeGeometry(0.11, DIAL_RADIUS - 0.18, 12);
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0xff2f54,
      emissive: 0x8a0f25,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.35,
    });
    const needleShaft = new THREE.Mesh(needleShaftGeo, needleMat);
    needleShaft.position.y = (DIAL_RADIUS - 0.18) / 2;
    needleShaft.castShadow = true;
    this.needleGroup.add(needleShaft);

    const hubGeo = new THREE.CylinderGeometry(0.38, 0.44, 0.26, 32);
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, brassMat);
    hub.castShadow = true;
    this.needleGroup.add(hub);

    const capGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 24);
    capGeo.rotateX(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, needleMat);
    this.needleGroup.add(cap);

    this.consoleRoot.add(this.needleGroup);

    // Invisible dial hit disc for smooth pointer raycasting
    const hitGeo = new THREE.CircleGeometry(DIAL_RADIUS + 0.5, 48, 0, Math.PI);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    this.dialHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.dialHitMesh.position.z = 0.35;
    this.consoleRoot.add(this.dialHitMesh);

    // 3D Spectrum Card mounted in front brass slot
    const cardGeo = new THREE.BoxGeometry(5.1, 1.8, 0.08);
    const cardFaceMat = new THREE.MeshStandardMaterial({
      map: createSpectrumCardTexture({ category: '心靈光譜', left: '左極端', right: '右極端' }),
      roughness: 0.4,
      metalness: 0.1,
    });
    this.spectrumCardMesh = new THREE.Mesh(cardGeo, [
      brassMat,
      brassMat,
      brassMat,
      brassMat,
      cardFaceMat,
      darkNavyMat,
    ]);
    this.spectrumCardMesh.position.set(0, -1.32, 0.44);
    this.spectrumCardMesh.castShadow = true;
    this.consoleRoot.add(this.spectrumCardMesh);

    // 3D Left/Right Prediction Token
    const tokenGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.18, 6);
    const tokenMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0x996b00,
      emissiveIntensity: 0.45,
      metalness: 0.55,
      roughness: 0.25,
    });
    this.predictionToken = new THREE.Mesh(tokenGeo, tokenMat);
    this.predictionToken.rotation.x = Math.PI / 2;
    this.predictionToken.visible = false;
    this.consoleRoot.add(this.predictionToken);

    // 3D Score Crystal Pips on Left & Right wings (10 each)
    this.team1Pips = [];
    this.team2Pips = [];
    const pipGeo = new THREE.OctahedronGeometry(0.16, 0);
    for (let i = 0; i < 10; i++) {
      const col = i >= 5 ? 1 : 0;
      const row = i % 5;

      const mat1 = new THREE.MeshStandardMaterial({
        color: 0x1b2b44,
        emissive: 0x000000,
        roughness: 0.3,
        metalness: 0.5,
      });
      const pip1 = new THREE.Mesh(pipGeo, mat1);
      pip1.position.set(-4.35 - col * 0.45, -1.7 + row * 0.45, 0.35);
      this.consoleRoot.add(pip1);
      this.team1Pips.push(pip1);

      const mat2 = new THREE.MeshStandardMaterial({
        color: 0x2b1b2c,
        emissive: 0x000000,
        roughness: 0.3,
        metalness: 0.5,
      });
      const pip2 = new THREE.Mesh(pipGeo, mat2);
      pip2.position.set(4.35 + col * 0.45, -1.7 + row * 0.45, 0.35);
      this.consoleRoot.add(pip2);
      this.team2Pips.push(pip2);
    }
  }

  initParticles() {
    const geo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 90; i++) {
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

  burst(color, count = 32) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.2;
      p.active = true;
      p.life = 0.65 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.8 + Math.random() * 4.8;
      p.vz = Math.sin(a) * spd;
      p.mesh.position.set(0, 3.3, 0.4);
      p.mesh.scale.setScalar(1);
      p.mesh.material.color.setHex(color);
      p.mesh.material.opacity = 1;
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  setSpectrumCard(card) {
    const tex = createSpectrumCardTexture(card);
    const mat = this.spectrumCardMesh.material[4];
    if (mat.map) mat.map.dispose();
    mat.map = tex;
    mat.needsUpdate = true;
  }

  setTargetAngle(deg, spin = true) {
    this.targetDeg = deg;
    const baseRad = -THREE.MathUtils.degToRad(deg);
    this.targetWheelAngleRad = spin ? baseRad - Math.PI * 2 : baseRad;
    if (!spin) {
      this.wheelAngleRad = baseRad;
      this.targetWheel.rotation.z = baseRad;
    }
  }

  setShutterOpen(open) {
    this.shutterOpen = Boolean(open);
    this.shutterAngleRad = open ? -Math.PI : 0;
  }

  setNeedleInteractive(enabled) {
    this.needleInteractive = Boolean(enabled);
    if (!enabled) this.isDraggingNeedle = false;
  }

  setNeedleDeg(deg, silent = false) {
    const clamped = THREE.MathUtils.clamp(deg, -MAX_NEEDLE_DEG, MAX_NEEDLE_DEG);
    this.targetNeedleDeg = clamped;
    const tickStep = Math.round(clamped / 4);
    if (!silent && tickStep !== this.lastTickStep) {
      this.lastTickStep = tickStep;
      this.onDialTick?.();
    }
    this.onNeedleChange?.(clamped);
  }

  setPredictionSide(side) {
    if (!side) {
      this.predictionToken.visible = false;
      return;
    }
    this.predictionToken.visible = true;
    const x = side === 'left' ? -3.65 : 3.65;
    this.predictionToken.position.set(x, 0.65, 0.42);
  }

  setScores(score1, score2) {
    this.team1Pips.forEach((pip, i) => {
      const lit = i < score1;
      pip.material.color.setHex(lit ? 0x45d6ff : 0x1b2b44);
      pip.material.emissive.setHex(lit ? 0x1482b8 : 0x000000);
      pip.material.emissiveIntensity = lit ? 1.2 : 0;
    });
    this.team2Pips.forEach((pip, i) => {
      const lit = i < score2;
      pip.material.color.setHex(lit ? 0xff5484 : 0x2b1b2c);
      pip.material.emissive.setHex(lit ? 0xb51b48 : 0x000000);
      pip.material.emissiveIntensity = lit ? 1.2 : 0;
    });
  }

  setCameraPreset(preset) {
    if (preset === 'front') {
      this.targetCamYaw = 0;
      this.targetCamPitch = 0.22;
      this.targetCamDist = 11.0;
    } else if (preset === 'angle') {
      this.targetCamYaw = 0.42;
      this.targetCamPitch = 0.36;
      this.targetCamDist = 11.8;
    } else if (preset === 'top') {
      this.targetCamYaw = 0;
      this.targetCamPitch = 0.72;
      this.targetCamDist = 12.2;
    }
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  updateNDC(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  computeAngleFromPointer(clientX, clientY) {
    this.updateNDC(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // Build plane matching consoleRoot's front dial plane
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(this.consoleRoot.quaternion);
    const origin = new THREE.Vector3(0, 0, 0.35).applyMatrix4(this.consoleRoot.matrixWorld);
    this.dialPlane.setFromNormalAndCoplanarPoint(normal, origin);

    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.dialPlane, hit)) return null;

    this.consoleRoot.worldToLocal(hit);
    const rad = Math.atan2(hit.x, Math.max(0.08, hit.y));
    return THREE.MathUtils.radToDeg(rad);
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.updateNDC(e.clientX, e.clientY);

      if (this.needleInteractive) {
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObject(this.dialHitMesh, false);
        if (hits.length) {
          this.isDraggingNeedle = true;
          const deg = this.computeAngleFromPointer(e.clientX, e.clientY);
          if (deg !== null) this.setNeedleDeg(deg);
          return;
        }
      }

      this.isOrbiting = true;
      this.orbitStartX = e.clientX;
      this.orbitStartY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (this.isDraggingNeedle) {
        const deg = this.computeAngleFromPointer(e.clientX, e.clientY);
        if (deg !== null) this.setNeedleDeg(deg);
        return;
      }

      if (this.isOrbiting) {
        const dx = e.clientX - this.orbitStartX;
        const dy = e.clientY - this.orbitStartY;
        this.orbitStartX = e.clientX;
        this.orbitStartY = e.clientY;
        this.targetCamYaw = THREE.MathUtils.clamp(this.targetCamYaw - dx * 0.005, -0.78, 0.78);
        this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch + dy * 0.004, 0.08, 0.85);
        return;
      }

      if (this.needleInteractive) {
        this.updateNDC(e.clientX, e.clientY);
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObject(this.dialHitMesh, false);
        this.canvas.style.cursor = hits.length ? 'pointer' : 'grab';
      } else {
        this.canvas.style.cursor = 'grab';
      }
    });

    window.addEventListener('pointerup', () => {
      this.isDraggingNeedle = false;
      this.isOrbiting = false;
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.targetCamDist = THREE.MathUtils.clamp(this.targetCamDist + e.deltaY * 0.008, 8.2, 16.5);
      },
      { passive: false }
    );
  }

  animate(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    // Smooth camera orbit
    this.camYaw = THREE.MathUtils.lerp(this.camYaw, this.targetCamYaw, 1 - Math.exp(-8 * dt));
    this.camPitch = THREE.MathUtils.lerp(this.camPitch, this.targetCamPitch, 1 - Math.exp(-8 * dt));
    this.camDist = THREE.MathUtils.lerp(this.camDist, this.targetCamDist, 1 - Math.exp(-8 * dt));

    this.camera.position.set(
      Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist,
      this.lookTarget.y + Math.sin(this.camPitch) * this.camDist,
      Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist
    );
    this.camera.lookAt(this.lookTarget);

    // Needle rotation
    this.needleDeg = THREE.MathUtils.lerp(this.needleDeg, this.targetNeedleDeg, 1 - Math.exp(-18 * dt));
    this.needleGroup.rotation.z = -THREE.MathUtils.degToRad(this.needleDeg);

    // Internal target wheel spin
    this.wheelAngleRad = THREE.MathUtils.lerp(
      this.wheelAngleRad,
      this.targetWheelAngleRad,
      1 - Math.exp(-6.5 * dt)
    );
    this.targetWheel.rotation.z = this.wheelAngleRad;

    // Mechanical shutter hinge
    this.shutterGroup.rotation.z = THREE.MathUtils.lerp(
      this.shutterGroup.rotation.z,
      this.shutterAngleRad,
      1 - Math.exp(-9.5 * dt)
    );

    // Gentle hover animation on prediction token
    if (this.predictionToken.visible) {
      this.predictionToken.rotation.z += dt * 1.4;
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
      p.vy -= 11 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 6 * dt;
      p.mesh.rotation.y += 6 * dt;
      const t = p.life / p.maxLife;
      p.mesh.material.opacity = t;
      p.mesh.scale.setScalar(Math.max(0.08, t));
    }

    this.dust.rotation.y += dt * 0.02;
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.animate);
  }
}
