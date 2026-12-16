import * as THREE from 'three';
import { SoundEngine } from './audio.js';
import { BASE_SPEED, COLORS, MAX_SPEED, SPEED_ACCEL } from './constants.js';
import { ParticleSystem } from './particles.js';
import { PlayerShip } from './player.js';
import { TrackSpawner } from './spawner.js';
import { CyberWorld } from './world.js';

const STORAGE_KEY = 'cyber_runner_3d_best';

/**
 * Main Three.js game controller managing state, rendering, input, and HUD.
 */
export class CyberRunnerGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.orbs = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.nextMilestone = 500;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.exhaustTimer = 0;
    this.toastTimer = 0;

    this.bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);

    this.sound = new SoundEngine();
    this.initRendererAndScene();
    this.bindUI();
    this.bindInputs();
    this.updateBestDisplays();

    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  initRendererAndScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.bg);
    this.scene.fog = new THREE.FogExp2(COLORS.fog, 0.0115);

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 260);
    this.cameraBasePos = new THREE.Vector3(0, 3.85, 7.6);
    this.camera.position.copy(this.cameraBasePos);
    this.camera.lookAt(0, 1.35, -18);

    // Lighting
    const ambient = new THREE.AmbientLight(0x8bb8ff, 0.85);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(8, 18, 10);
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(COLORS.magenta, 1.1);
    rimLight.position.set(-10, 6, -24);
    this.scene.add(rimLight);

    this.world = new CyberWorld(this.scene);
    this.player = new PlayerShip(this.scene);
    this.spawner = new TrackSpawner(this.scene);
    this.particles = new ParticleSystem(this.scene);

    window.addEventListener('resize', () => this.onResize());
  }

  bindUI() {
    this.ui = {
      hud: document.getElementById('hud'),
      score: document.getElementById('score-val'),
      combo: document.getElementById('combo-val'),
      dist: document.getElementById('dist-val'),
      speed: document.getElementById('speed-val'),
      best: document.getElementById('best-val'),
      shieldBadge: document.getElementById('shield-badge'),
      toast: document.getElementById('toast'),
      startScreen: document.getElementById('start-screen'),
      startBest: document.getElementById('start-best'),
      pauseScreen: document.getElementById('pause-screen'),
      gameoverScreen: document.getElementById('gameover-screen'),
      finalScore: document.getElementById('final-score'),
      finalDist: document.getElementById('final-dist'),
      finalOrbs: document.getElementById('final-orbs'),
      finalBest: document.getElementById('final-best'),
      newRecordBadge: document.getElementById('new-record-badge'),
      muteBtn: document.getElementById('mute-btn'),
      pauseBtn: document.getElementById('pause-btn'),
    };

    document.getElementById('start-btn').addEventListener('click', () => this.startRun());
    document.getElementById('restart-btn').addEventListener('click', () => this.startRun());
    document.getElementById('resume-btn').addEventListener('click', () => this.togglePause());
    document.getElementById('pause-restart-btn').addEventListener('click', () => this.startRun());
    this.ui.pauseBtn.addEventListener('click', () => this.togglePause());
    this.ui.muteBtn.addEventListener('click', () => this.toggleMute());
  }

  bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;

      if (e.code === 'KeyM') {
        this.toggleMute();
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.state === 'playing' || this.state === 'paused') {
          this.togglePause();
        }
        return;
      }

      if (this.state === 'gameover' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        this.startRun();
        return;
      }

      if (this.state === 'menu' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        this.startRun();
        return;
      }

      if (this.state !== 'playing') return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (this.player.moveLane(-1)) this.sound.playLaneSwitch();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (this.player.moveLane(1)) this.sound.playLaneSwitch();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        if (this.player.requestJump()) this.sound.playJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        this.player.setDuck(true);
        this.sound.playDuck();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        this.player.setDuck(false);
      }
    });

    // Touch swipe controls
    let touchStartX = 0;
    let touchStartY = 0;
    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 0) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    this.canvas.addEventListener(
      'touchend',
      (e) => {
        if (this.state !== 'playing' || e.changedTouches.length === 0) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;

        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 26) {
          if (this.player.moveLane(dx > 0 ? 1 : -1)) this.sound.playLaneSwitch();
        } else if (Math.abs(dy) > 26) {
          if (dy < 0) {
            if (this.player.requestJump()) this.sound.playJump();
          } else {
            this.player.setDuck(true);
            this.sound.playDuck();
            setTimeout(() => this.player.setDuck(false), 520);
          }
        }
      },
      { passive: true }
    );
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  toggleMute() {
    this.sound.unlock();
    const muted = !this.sound.muted;
    this.sound.setMuted(muted);
    this.ui.muteBtn.textContent = muted ? '🔇' : '🔊';
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.ui.pauseScreen.classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.ui.pauseScreen.classList.add('hidden');
      this.lastTime = performance.now();
    }
  }

  startRun() {
    this.sound.unlock();
    this.state = 'playing';
    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.orbs = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.nextMilestone = 500;
    this.shakeTimer = 0;
    this.toastTimer = 0;

    this.player.reset();
    this.spawner.reset();
    this.particles.clear();

    this.ui.startScreen.classList.add('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.gameoverScreen.classList.add('hidden');
    this.ui.toast.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');
    this.updateHUD();
  }

  triggerGameOver() {
    this.state = 'gameover';
    this.sound.playCrash();
    this.particles.burst(this.player.group.position, COLORS.magenta, 34, 14);
    this.particles.burst(this.player.group.position, COLORS.cyan, 20, 11);
    this.player.group.visible = false;
    this.triggerShake(0.42, 0.45);

    const finalScore = Math.floor(this.score);
    const isNewRecord = finalScore > this.bestScore;
    if (isNewRecord) {
      this.bestScore = finalScore;
      localStorage.setItem(STORAGE_KEY, String(this.bestScore));
    }

    this.updateBestDisplays();
    this.ui.finalScore.textContent = finalScore.toLocaleString();
    this.ui.finalDist.textContent = `${Math.floor(this.distance)} m`;
    this.ui.finalOrbs.textContent = String(this.orbs);
    this.ui.finalBest.textContent = this.bestScore.toLocaleString();
    this.ui.newRecordBadge.classList.toggle('hidden', !isNewRecord);
    this.ui.gameoverScreen.classList.remove('hidden');
  }

  triggerShake(duration, intensity) {
    this.shakeTimer = duration;
    this.shakeIntensity = intensity;
  }

  showToast(text) {
    this.ui.toast.textContent = text;
    this.ui.toast.classList.remove('hidden');
    this.toastTimer = 1.8;
  }

  updateBestDisplays() {
    this.ui.best.textContent = this.bestScore.toLocaleString();
    this.ui.startBest.textContent = this.bestScore.toLocaleString();
  }

  updateHUD() {
    this.ui.score.textContent = Math.floor(this.score).toLocaleString();
    this.ui.combo.textContent = `x${this.combo}`;
    this.ui.dist.textContent = `${Math.floor(this.distance)} m`;
    this.ui.speed.textContent = `${Math.round(this.speed * 4.5)} km/h`;
    this.ui.shieldBadge.classList.toggle('hidden', !this.player.hasShield);
  }

  update(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.ui.toast.classList.add('hidden');
      }
    }

    if (this.state === 'menu') {
      this.world.update(dt, BASE_SPEED * 0.65);
      this.player.update(dt);
      return;
    }

    if (this.state === 'gameover') {
      this.particles.update(dt);
      this.updateCamera(dt);
      return;
    }

    if (this.state !== 'playing') return;

    // Speed progression
    this.speed = Math.min(MAX_SPEED, this.speed + SPEED_ACCEL * dt);
    const frameDist = this.speed * dt;
    this.distance += frameDist;
    this.score += frameDist * 2.5;

    if (this.distance >= this.nextMilestone) {
      this.showToast(`${this.nextMilestone}M HYPER-SPEED!`);
      this.sound.playMilestone();
      this.nextMilestone += 500;
    }

    // Combo decay
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    this.world.update(dt, this.speed);
    this.player.update(dt);
    this.spawner.update(dt, this.speed, this.player.hasShield);
    this.particles.update(dt);

    // Thruster trail particles
    this.exhaustTimer += dt;
    if (this.exhaustTimer >= 0.035) {
      this.exhaustTimer = 0;
      this.particles.spawnExhaust(this.player.group.position, COLORS.cyan);
    }

    // Collisions
    const { hitObstacle, picked } = this.spawner.checkCollisions(this.player.getHitbox());

    for (const item of picked) {
      if (item.kind === 'orb') {
        this.orbs += 1;
        this.combo = Math.min(10, this.combo + 1);
        this.comboTimer = 3.2;
        this.score += 100 * this.combo;
        this.sound.playOrb(this.combo);
        this.particles.burst(item.position, COLORS.gold, 12, 7);
      } else if (item.kind === 'shield') {
        if (this.player.hasShield) {
          this.score += 300;
          this.showToast('SHIELD OVERCHARGE +300');
        } else {
          this.player.grantShield();
          this.showToast('ENERGY SHIELD EQUIPPED');
        }
        this.sound.playShieldPickup();
        this.particles.burst(item.position, COLORS.emerald, 18, 9);
      }
    }

    if (hitObstacle && this.player.invulnTimer <= 0) {
      if (this.player.hasShield) {
        this.player.consumeShield();
        this.combo = 1;
        this.sound.playShieldBreak();
        this.triggerShake(0.28, 0.25);
        this.particles.burst(this.player.group.position, COLORS.emerald, 24, 11);
        this.showToast('SHIELD ABSORBED IMPACT!');
      } else {
        this.triggerGameOver();
        return;
      }
    }

    this.updateCamera(dt);
    this.updateHUD();
  }

  updateCamera(dt) {
    // Dynamic speed FOV + smooth follow on player X
    const speedRatio = (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED);
    const targetFov = 64 + speedRatio * 14;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    }

    let targetX = this.player.group.position.x * 0.42;
    let targetY = this.cameraBasePos.y + (this.player.group.position.y - 0.72) * 0.28;
    let targetZ = this.cameraBasePos.z;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer * 2.2;
      targetX += (Math.random() - 0.5) * this.shakeIntensity * decay;
      targetY += (Math.random() - 0.5) * this.shakeIntensity * decay;
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, 1 - Math.exp(-8 * dt));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetY, 1 - Math.exp(-8 * dt));
    this.camera.position.z = targetZ;
    this.camera.lookAt(this.player.group.position.x * 0.35, 1.35, -18);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.renderer.render(this.scene, this.camera);

    requestAnimationFrame(this.loop);
  }
}
