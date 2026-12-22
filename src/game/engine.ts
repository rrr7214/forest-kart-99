import {
  CcClass,
  GameMode,
  InputState,
  KartState,
  LapRecordEntry,
  Particle,
  ScreenState,
  SkidMark,
  StorageData,
  TrackGeometry,
} from '../types';
import { computeCpuInput } from './ai';
import { SoundEngine } from './audio';
import { CHARACTERS, getCharacterById } from './characters';
import {
  KartControlInput,
  resolveKartCollisions,
  spawnBoostBurst,
  stepKartPhysics,
  updateRaceRanks,
} from './physics';
import { GameRenderer, RenderContextState } from './renderer';
import {
  createPlayerSlot,
  getSelectedPlayer,
  loadStorage,
  recordLapBest,
  saveStorage,
  setControlScheme,
  updatePlayerSlot,
} from './storage';
import { CANVAS_HEIGHT, CANVAS_WIDTH, RACE_WIDTH, TRACK_GEOMETRIES } from './tracks';

function normalizeAngle(a: number): number {
  let angle = a;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  private audio = new SoundEngine();
  private storage: StorageData;

  private pixelScale = 1;
  private screen: ScreenState = 'title';
  private mode: GameMode = 'grandprix';
  private roundIndex = 0;
  private selectedTrackIdx = 0;
  private p2CharacterId = 'yellow_fox';
  private entryTab: 'name' | 'char' | 'class' = 'char';
  private editingName = '';
  private isTypingName = false;

  private karts: KartState[] = [];
  private particles: Particle[] = [];
  private skids: SkidMark[] = [];
  private best8: LapRecordEntry[] = [];

  private raceElapsedMs = 0;
  private countdownTimer = 0;
  private countdownPhase = 0;
  private preRoundTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private bannerSpeedLines = false;
  private finishDelayTimer = -1;
  private throttleHoldTimeInCountdown = 0;
  private gamepadPauseHeld = false;

  private animTime = 0;
  private lastFrameTime = 0;
  private rafId = 0;
  private hoverButtonId: string | null = null;

  private input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    p2Up: false,
    p2Down: false,
    p2Left: false,
    p2Right: false,
    p2Drift: false,
    mouseX: 380,
    mouseY: 360,
    mouseDown: false,
    mouseRightDown: false,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context not available');
    this.ctx = context;
    this.storage = loadStorage();
    this.audio.setMuted(this.storage.muted);
    this.syncCanvasResolution();
    this.bindEvents();
  }

  private syncCanvasResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const cssScale = (rect.width || CANVAS_WIDTH) / CANVAS_WIDTH;
    const targetScale = Math.min(2.5, Math.max(1.25, dpr * Math.max(1, cssScale)));
    this.pixelScale = targetScale;

    const targetW = Math.round(CANVAS_WIDTH * targetScale);
    const targetH = Math.round(CANVAS_HEIGHT * targetScale);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(targetScale, 0, 0, targetScale, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
    this.renderer.setPixelScale(targetScale);
  }

  public start(): void {
    this.syncCanvasResolution();
    this.lastFrameTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  private getCurrentGeometry(): TrackGeometry {
    const idx = this.mode === 'grandprix' ? this.roundIndex : this.selectedTrackIdx;
    const baseGeom = TRACK_GEOMETRIES[idx] ?? TRACK_GEOMETRIES[0];
    if (this.mode === 'timeattack' && baseGeom.def.laps !== this.storage.timeAttackLaps) {
      return {
        ...baseGeom,
        def: { ...baseGeom.def, laps: this.storage.timeAttackLaps },
      };
    }
    return baseGeom;
  }

  private getCanvasCoords(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / (rect.width || CANVAS_WIDTH);
    const scaleY = CANVAS_HEIGHT / (rect.height || CANVAS_HEIGHT);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  private togglePause(): void {
    if (this.screen === 'racing') {
      this.screen = 'paused';
      this.audio.updateEngine(0, false);
      this.audio.updateDrift(0, false);
    } else if (this.screen === 'paused') {
      this.screen = 'racing';
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      this.syncCanvasResolution();
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      this.audio.unlock();

      if (this.screen === 'entry' && this.isTypingName) {
        if (e.key === 'Enter') {
          this.commitNameEdit();
        } else if (e.key === 'Escape') {
          this.isTypingName = false;
        } else if (e.key === 'Backspace') {
          this.editingName = this.editingName.slice(0, -1);
        } else if (e.key.length === 1 && this.editingName.length < 10) {
          this.editingName += e.key;
        }
        return;
      }

      if (this.screen === 'pre_round') {
        this.startCountdownPhase();
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        this.togglePause();
        return;
      }

      switch (e.code) {
        case 'ArrowUp':
          this.input.up = true;
          e.preventDefault();
          break;
        case 'ArrowDown':
          this.input.down = true;
          e.preventDefault();
          break;
        case 'ArrowLeft':
          this.input.left = true;
          e.preventDefault();
          break;
        case 'ArrowRight':
          this.input.right = true;
          e.preventDefault();
          break;
        case 'Space':
        case 'ShiftRight':
        case 'KeyZ':
          this.input.drift = true;
          e.preventDefault();
          break;
        case 'ShiftLeft':
          if (this.mode === 'versus_2p') {
            this.input.p2Drift = true;
          } else {
            this.input.drift = true;
          }
          break;
        case 'KeyW':
          this.input.p2Up = true;
          break;
        case 'KeyS':
          this.input.p2Down = true;
          break;
        case 'KeyA':
          this.input.p2Left = true;
          break;
        case 'KeyD':
          this.input.p2Right = true;
          break;
        case 'KeyQ':
        case 'KeyE':
          this.input.p2Drift = true;
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'ArrowUp':
          this.input.up = false;
          break;
        case 'ArrowDown':
          this.input.down = false;
          break;
        case 'ArrowLeft':
          this.input.left = false;
          break;
        case 'ArrowRight':
          this.input.right = false;
          break;
        case 'Space':
        case 'ShiftRight':
        case 'KeyZ':
          this.input.drift = false;
          break;
        case 'ShiftLeft':
          this.input.drift = false;
          this.input.p2Drift = false;
          break;
        case 'KeyW':
          this.input.p2Up = false;
          break;
        case 'KeyS':
          this.input.p2Down = false;
          break;
        case 'KeyA':
          this.input.p2Left = false;
          break;
        case 'KeyD':
          this.input.p2Right = false;
          break;
        case 'KeyQ':
        case 'KeyE':
          this.input.p2Drift = false;
          break;
      }
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const pos = this.getCanvasCoords(e.clientX, e.clientY);
      this.input.mouseX = pos.x;
      this.input.mouseY = pos.y;
      const hit = this.renderer.buttons.find(
        (b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h,
      );
      const nextHover = hit ? hit.id : null;
      if (nextHover !== this.hoverButtonId && nextHover !== null) {
        this.audio.playHover();
      }
      this.hoverButtonId = nextHover;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.unlock();
      if (e.button === 0) {
        this.input.mouseDown = true;
        const pos = this.getCanvasCoords(e.clientX, e.clientY);
        this.handleClick(pos.x, pos.y);
      } else if (e.button === 2) {
        this.input.mouseRightDown = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.input.mouseDown = false;
      } else if (e.button === 2) {
        this.input.mouseRightDown = false;
      }
    });
  }

  private handleClick(x: number, y: number): void {
    if (this.screen === 'pre_round') {
      this.startCountdownPhase();
      return;
    }

    const hit = this.renderer.buttons.find(
      (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
    );
    if (!hit) return;

    this.audio.playClick();
    const id = hit.id;

    if (id === 'mode_gp') {
      this.mode = 'grandprix';
      this.roundIndex = 0;
      this.screen = 'entry';
    } else if (id === 'mode_vs') {
      this.mode = 'versus_cpu';
      this.screen = 'entry';
    } else if (id === 'mode_ta') {
      this.mode = 'timeattack';
      this.screen = 'entry';
    } else if (id === 'mode_rec') {
      this.screen = 'records';
    } else if (id === 'title_ctrl') {
      setControlScheme(this.storage, this.storage.controlScheme === 'keyboard' ? 'mouse' : 'keyboard');
    } else if (id === 'title_mute' || id === 'hud_mute') {
      this.storage.muted = !this.storage.muted;
      this.audio.setMuted(this.storage.muted);
      saveStorage(this.storage);
    } else if (id === 'hud_pause') {
      this.togglePause();
    } else if (id === 'pause_resume') {
      this.screen = 'racing';
    } else if (id === 'pause_retry' || id === 'res_retry') {
      this.beginPreRound();
    } else if (
      id === 'pause_title' ||
      id === 'res_title' ||
      id === 'entry_back' ||
      id === 'records_back' ||
      id === 'podium_title'
    ) {
      this.audio.updateEngine(0, false);
      this.audio.updateDrift(0, false);
      this.audio.startBgm('title');
      this.isTypingName = false;
      this.screen = 'title';
    } else if (id === 'entry_start') {
      if (this.isTypingName) this.commitNameEdit();
      this.roundIndex = 0;
      this.beginPreRound();
    } else if (id.startsWith('slot_')) {
      if (id === 'slot_new') {
        const cur = getSelectedPlayer(this.storage);
        createPlayerSlot(
          this.storage,
          `RACER ${this.storage.players.length + 1}`,
          cur.characterId,
          cur.ccClass,
        );
      } else if (id === 'slot_rename') {
        if (this.isTypingName) {
          this.commitNameEdit();
        } else {
          this.editingName = getSelectedPlayer(this.storage).name;
          this.isTypingName = true;
        }
      } else {
        this.storage.selectedPlayerId = id.slice(5);
        saveStorage(this.storage);
      }
    } else if (id.startsWith('char_')) {
      const charId = id.slice(5);
      const p = getSelectedPlayer(this.storage);
      updatePlayerSlot(this.storage, p.id, { characterId: charId });
    } else if (id.startsWith('class_')) {
      const cc = id.slice(6) as CcClass;
      const p = getSelectedPlayer(this.storage);
      updatePlayerSlot(this.storage, p.id, { ccClass: cc });
    } else if (id === 'toggle_vs_type') {
      this.mode = this.mode === 'versus_cpu' ? 'versus_2p' : 'versus_cpu';
    } else if (id === 'cycle_track') {
      this.selectedTrackIdx = (this.selectedTrackIdx + 1) % TRACK_GEOMETRIES.length;
    } else if (id === 'toggle_ta_laps') {
      this.storage.timeAttackLaps = this.storage.timeAttackLaps === 10 ? 5 : 10;
      saveStorage(this.storage);
    } else if (id === 'res_next') {
      if (this.roundIndex < TRACK_GEOMETRIES.length - 1) {
        this.roundIndex += 1;
        this.beginPreRound();
      } else {
        this.screen = 'podium';
        this.audio.startBgm('results');
        this.audio.playGoal();
      }
    }
  }

  private commitNameEdit(): void {
    const p = getSelectedPlayer(this.storage);
    updatePlayerSlot(this.storage, p.id, { name: this.editingName || p.name });
    this.isTypingName = false;
  }

  private beginPreRound(): void {
    this.setupRace();
    this.preRoundTimer = 2.6;
    this.screen = 'pre_round';
    this.audio.updateEngine(0, false);
    this.audio.updateDrift(0, false);
    this.audio.setFinalLapMode(false);
    this.audio.startBgm('none');
  }

  private startCountdownPhase(): void {
    this.screen = 'racing';
    this.countdownPhase = 1;
    this.countdownTimer = 0.55;
    this.throttleHoldTimeInCountdown = 0;
    this.audio.playSignal(false);
    this.audio.setFinalLapMode(false);
    this.audio.startBgm('race');
  }

  private setupRace(): void {
    const geom = this.getCurrentGeometry();
    const playerSlot = getSelectedPlayer(this.storage);
    const p1Char = getCharacterById(playerSlot.characterId);

    this.particles = [];
    this.skids = [];
    this.best8 = [];
    this.raceElapsedMs = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.bannerSpeedLines = false;
    this.finishDelayTimer = -1;

    const otherChars = CHARACTERS.filter((c) => c.id !== p1Char.id);
    const p2Char = getCharacterById(
      this.p2CharacterId === p1Char.id ? otherChars[0].id : this.p2CharacterId,
    );

    const karts: KartState[] = [];
    const p0 = geom.samples[0];
    const t0 = geom.tangents[0];
    const n0 = geom.normals[0];
    const startHeading = Math.atan2(t0.y, t0.x);

    const makeKart = (
      id: string,
      name: string,
      char: typeof p1Char,
      isPlayer: boolean,
      playerIndex: 0 | 1 | -1,
      gridIdx: number,
    ): KartState => {
      const row = Math.floor(gridIdx / 2);
      const col = gridIdx % 2 === 0 ? -1 : 1;
      const backDist = 26 + row * 28;
      const sideOffset = col * 18;
      return {
        id,
        name,
        character: char,
        isPlayer,
        playerIndex,
        x: p0.x - t0.x * backDist + n0.x * sideOffset,
        y: p0.y - t0.y * backDist + n0.y * sideOffset,
        vx: 0,
        vy: 0,
        heading: startHeading,
        steerInput: 0,
        speed: 0,
        zOffset: 0,
        vz: 0,
        wheelSpin: 0,
        bodyRoll: 0,
        throttleAmount: 0,
        isDrifting: false,
        driftDir: 0,
        driftCharge: 0,
        boostTimer: 0,
        boostStrength: 1.0,
        lap: 1,
        nextWaypoint: 1,
        passedHalfway: false,
        finished: false,
        finishTimeMs: 0,
        currentLapStartMs: 0,
        lapTimesMs: [],
        bestLapMs: null,
        rank: gridIdx + 1,
        rankPopupTimer: 0,
        rankPopupValue: gridIdx + 1,
        aiLateralOffset: sideOffset * 0.5,
        aiTargetOffset: sideOffset * 0.5,
        aiSkill: 0.95 + (gridIdx % 3) * 0.025,
        hitFlashTimer: 0,
        skidIntensity: 0,
      };
    };

    if (this.mode === 'timeattack') {
      karts.push(makeKart('p1', playerSlot.name, p1Char, true, 0, 0));
    } else if (this.mode === 'versus_2p') {
      const cpuChars = CHARACTERS.filter((c) => c.id !== p1Char.id && c.id !== p2Char.id);
      cpuChars.forEach((c, idx) => {
        karts.push(makeKart(`cpu_${idx}`, c.name, c, false, -1, idx));
      });
      karts.push(makeKart('p2', 'PLAYER 2', p2Char, true, 1, 3));
      karts.push(makeKart('p1', playerSlot.name, p1Char, true, 0, 4));
    } else {
      otherChars.forEach((c, idx) => {
        karts.push(makeKart(`cpu_${idx}`, c.name, c, false, -1, idx));
      });
      karts.push(makeKart('p1', playerSlot.name, p1Char, true, 0, 4));
    }

    this.karts = karts;
  }

  private pollGamepad(padIndex = 0): KartControlInput | null {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    const pad = pads[padIndex];
    if (!pad || !pad.connected) return null;

    if (padIndex === 0) {
      const pausePressed = Boolean(pad.buttons[9]?.pressed);
      if (pausePressed && !this.gamepadPauseHeld) {
        this.gamepadPauseHeld = true;
        this.togglePause();
      } else if (!pausePressed) {
        this.gamepadPauseHeld = false;
      }
    }

    const rawX = pad.axes[0] ?? 0;
    const dpadLeft = pad.buttons[14]?.pressed ? -1 : 0;
    const dpadRight = pad.buttons[15]?.pressed ? 1 : 0;
    const stickX = Math.abs(rawX) > 0.14 ? rawX : 0;
    const steer = Math.max(-1, Math.min(1, stickX + dpadLeft + dpadRight));

    const accelVal = Math.max(
      pad.buttons[0]?.pressed ? 1 : 0,
      pad.buttons[7]?.value ?? 0,
      pad.buttons[12]?.pressed ? 1 : 0,
    );
    const brakeVal = Math.max(
      pad.buttons[1]?.pressed ? 1 : 0,
      pad.buttons[6]?.value ?? 0,
      pad.buttons[13]?.pressed ? 1 : 0,
    );
    const drift = Boolean(
      pad.buttons[2]?.pressed || pad.buttons[4]?.pressed || pad.buttons[5]?.pressed,
    );

    if (accelVal === 0 && brakeVal === 0 && steer === 0 && !drift) {
      return null;
    }

    return {
      throttle: accelVal > 0.05 ? accelVal : brakeVal > 0.05 ? -brakeVal : 0,
      steer,
      drift,
    };
  }

  private getPlayer1Input(kart: KartState): KartControlInput {
    const padCtrl = this.pollGamepad(0);
    if (padCtrl) return padCtrl;

    if (this.storage.controlScheme === 'mouse') {
      const mx = Math.min(RACE_WIDTH, this.input.mouseX);
      const my = this.input.mouseY;
      const dx = mx - kart.x;
      const dy = my - kart.y;
      const dist = Math.hypot(dx, dy);
      let steer = 0;
      if (dist > 14) {
        const desired = Math.atan2(dy, dx);
        const diff = normalizeAngle(desired - kart.heading);
        steer = Math.max(-1, Math.min(1, diff * 1.9));
      }
      const accel = this.input.mouseDown || this.input.up || this.input.p2Up;
      const brake = this.input.down || this.input.p2Down;
      return {
        throttle: accel ? 1 : brake ? -1 : 0,
        steer,
        drift: this.input.mouseRightDown || this.input.drift,
      };
    }

    const up = this.input.up || (this.mode !== 'versus_2p' && this.input.p2Up);
    const down = this.input.down || (this.mode !== 'versus_2p' && this.input.p2Down);
    const left = this.input.left || (this.mode !== 'versus_2p' && this.input.p2Left);
    const right = this.input.right || (this.mode !== 'versus_2p' && this.input.p2Right);

    return {
      throttle: up ? 1 : down ? -1 : 0,
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      drift: this.input.drift,
    };
  }

  private getPlayer2Input(): KartControlInput {
    const padCtrl = this.pollGamepad(1);
    if (padCtrl) return padCtrl;

    return {
      throttle: this.input.p2Up ? 1 : this.input.p2Down ? -1 : 0,
      steer: (this.input.p2Right ? 1 : 0) - (this.input.p2Left ? 1 : 0),
      drift: this.input.p2Drift,
    };
  }

  private isP1HoldingThrottle(): boolean {
    if (this.input.up || (this.mode !== 'versus_2p' && this.input.p2Up)) return true;
    if (this.storage.controlScheme === 'mouse' && this.input.mouseDown) return true;
    const pad = this.pollGamepad(0);
    return Boolean(pad && pad.throttle > 0.2);
  }

  private update(dt: number): void {
    this.animTime += dt;

    if (this.screen === 'title') {
      this.audio.startBgm('title');
      return;
    }

    if (this.screen === 'pre_round') {
      this.preRoundTimer -= dt;
      if (this.preRoundTimer <= 0) {
        this.startCountdownPhase();
      }
      return;
    }

    if (this.screen !== 'racing') return;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }

    // Countdown sequence + Rocket Start timing check
    if (this.countdownPhase >= 0) {
      if (this.isP1HoldingThrottle()) {
        this.throttleHoldTimeInCountdown += dt;
        // Revving vibration & exhaust puff on grid
        const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
        if (p1) {
          p1.throttleAmount = 0.9;
          this.audio.updateEngine(120, true, false);
        }
      } else {
        this.throttleHoldTimeInCountdown = 0;
        const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
        if (p1) p1.throttleAmount = 0;
        this.audio.updateEngine(20, true, false);
      }

      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        if (this.countdownPhase < 5) {
          this.countdownPhase += 1;
          this.countdownTimer = 0.55;
          this.audio.playSignal(false);
        } else {
          this.countdownPhase = -1;
          const rocketOk =
            this.throttleHoldTimeInCountdown >= 0.04 &&
            this.throttleHoldTimeInCountdown <= 0.65;

          if (rocketOk) {
            const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
            if (p1) {
              p1.boostTimer = 0.75;
              p1.boostStrength = 1.26;
              const fx = Math.cos(p1.heading);
              const fy = Math.sin(p1.heading);
              spawnBoostBurst(this.particles, p1.x - fx * 12, p1.y - fy * 12, fx, fy, '#ff9f1a');
            }
            this.bannerText = 'ROCKET START!!';
            this.audio.playBoost(2);
          } else {
            this.bannerText = 'START';
          }
          this.bannerTimer = 1.15;
          this.bannerSpeedLines = rocketOk;
          this.audio.playSignal(true);
        }
      }
      return;
    }

    this.raceElapsedMs += dt * 1000;
    const geom = this.getCurrentGeometry();
    const playerSlot = getSelectedPlayer(this.storage);
    const ccClass = playerSlot.ccClass;

    const callbacks = {
      onWallHit: (kart: KartState, intensity: number) => {
        if (kart.isPlayer) this.audio.playBump(intensity);
      },
      onKartHit: (a: KartState, b: KartState, intensity: number) => {
        if (a.isPlayer || b.isPlayer) this.audio.playBump(intensity);
      },
      onMoundBounce: (kart: KartState) => {
        if (kart.isPlayer) this.audio.playBump(0.5);
      },
      onHop: (kart: KartState) => {
        if (kart.isPlayer) this.audio.playHop();
      },
      onBoost: (kart: KartState, level: 1 | 2) => {
        if (kart.isPlayer) this.audio.playBoost(level);
      },
      onLapComplete: (kart: KartState, lapTimeMs: number) => {
        const isTrackBest =
          kart.isPlayer &&
          recordLapBest(this.storage, geom.def.id, lapTimeMs, playerSlot).isNewTrackBest;

        this.best8.push({
          timeMs: lapTimeMs,
          name: kart.name,
          characterId: kart.character.id,
          isNewRecord: isTrackBest,
        });
        this.best8.sort((a, b) => a.timeMs - b.timeMs);
        if (this.best8.length > 8) this.best8.length = 8;

        if (kart.isPlayer && kart.playerIndex === 0) {
          if (kart.lap > geom.def.laps) {
            kart.finished = true;
            kart.finishTimeMs = this.raceElapsedMs;
            this.bannerText = 'GOAL';
            this.bannerTimer = 2.2;
            this.bannerSpeedLines = true;
            this.finishDelayTimer = 1.9;
            this.audio.playGoal();
          } else if (kart.lap === geom.def.laps) {
            this.bannerText = 'Final Lap!!';
            this.bannerTimer = 1.6;
            this.bannerSpeedLines = false;
            this.audio.setFinalLapMode(true);
            this.audio.playFinalLap();
          } else {
            this.audio.playLap();
          }
        } else if (kart.lap > geom.def.laps) {
          kart.finished = true;
          kart.finishTimeMs = this.raceElapsedMs;
        }
      },
    };

    for (const kart of this.karts) {
      let ctrl: KartControlInput;
      if (kart.finished) {
        ctrl = computeCpuInput(kart, this.karts, geom, dt);
        ctrl.throttle *= 0.65;
      } else if (kart.isPlayer && kart.playerIndex === 0) {
        ctrl = this.getPlayer1Input(kart);
      } else if (kart.isPlayer && kart.playerIndex === 1) {
        ctrl = this.getPlayer2Input();
      } else {
        ctrl = computeCpuInput(kart, this.karts, geom, dt);
      }

      stepKartPhysics(
        kart,
        ctrl,
        geom,
        ccClass,
        dt,
        this.raceElapsedMs,
        this.particles,
        this.skids,
        callbacks,
      );
    }

    resolveKartCollisions(this.karts, this.particles, callbacks);
    updateRaceRanks(this.karts, geom);

    // Update continuous engine & drift audio for 1P
    const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
    if (p1) {
      this.audio.updateEngine(p1.speed, !p1.finished, p1.boostTimer > 0);
      this.audio.updateDrift(p1.skidIntensity, !p1.finished && p1.speed > 80);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    // Finish delay -> Results screen
    if (this.finishDelayTimer > 0) {
      this.finishDelayTimer -= dt;
      if (this.finishDelayTimer <= 0) {
        this.audio.updateEngine(0, false);
        this.audio.updateDrift(0, false);
        this.audio.startBgm('results');
        this.screen = 'results';
      }
    }
  }

  private render(): void {
    const playerSlot = getSelectedPlayer(this.storage);
    const state: RenderContextState = {
      screen: this.screen,
      mode: this.mode,
      geom: this.getCurrentGeometry(),
      karts: this.karts,
      particles: this.particles,
      skids: this.skids,
      storage: this.storage,
      raceElapsedMs: this.raceElapsedMs,
      countdownPhase: this.countdownPhase,
      bannerText: this.bannerText,
      bannerTimer: this.bannerTimer,
      bannerSpeedLines: this.bannerSpeedLines,
      best8: this.best8,
      preRoundTimer: this.preRoundTimer,
      roundIndex: this.roundIndex,
      ccClass: playerSlot.ccClass,
      p2CharacterId: this.p2CharacterId,
      entryTab: this.entryTab,
      editingName: this.editingName,
      isTypingName: this.isTypingName,
      selectedTrackIdx: this.selectedTrackIdx,
      animTime: this.animTime,
      hoverButtonId: this.hoverButtonId,
      mouseX: this.input.mouseX,
      mouseY: this.input.mouseY,
    };
    this.ctx.setTransform(this.pixelScale, 0, 0, this.pixelScale, 0, 0);
    this.renderer.render(this.ctx, state);
  }
}
