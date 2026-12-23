import {
  CcClass,
  KartState,
  Particle,
  SkidMark,
  TrackGeometry,
} from '../types';
import { findNearestTrackPoint } from './tracks';

export const KART_RADIUS = 13;
export const KART_BODY_COLLISION_RADIUS = 18;

export interface ClassSpec {
  baseTopSpeed: number;
  accel: number;
  turnRate: number;
  cpuSpeedScale: number;
}

export const CLASS_SPECS: Record<CcClass, ClassSpec> = {
  '50cc': {
    baseTopSpeed: 236,
    accel: 295,
    turnRate: 4.45,
    cpuSpeedScale: 0.7,
  },
  '80cc': {
    baseTopSpeed: 274,
    accel: 345,
    turnRate: 4.8,
    cpuSpeedScale: 0.78,
  },
  '100cc': {
    baseTopSpeed: 310,
    accel: 395,
    turnRate: 5.1,
    cpuSpeedScale: 0.86,
  },
};

export interface PhysicsCallbacks {
  onWallHit?: (kart: KartState, intensity: number) => void;
  onTireHit?: (kart: KartState, intensity: number) => void;
  onKartHit?: (a: KartState, b: KartState, intensity: number) => void;
  onLapComplete?: (kart: KartState, lapTimeMs: number, crossTimeMs: number) => void;
  onOutLapCrossed?: (kart: KartState) => void;
  onMoundBounce?: (kart: KartState) => void;
  onHop?: (kart: KartState) => void;
  onBoost?: (kart: KartState, level: 1 | 2) => void;
}

export interface KartControlInput {
  throttle: number; // -1..1 (1 = gas, -1 = brake/reverse key)
  steer: number; // -1..1
  brake?: boolean; // Dedicated hard brake button (stops to 0 without accidental reverse, overrides gas)
  drift?: boolean;
}

function normalizeAngle(a: number): number {
  let angle = a;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function stepKartPhysics(
  kart: KartState,
  input: KartControlInput,
  geom: TrackGeometry,
  ccClass: CcClass,
  dt: number,
  raceElapsedMs: number,
  particles: Particle[],
  skids: SkidMark[],
  callbacks: PhysicsCallbacks,
): void {
  const spec = CLASS_SPECS[ccClass];

  if (kart.boostTimer > 0) {
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    if (kart.boostTimer === 0) {
      kart.boostStrength = 1.0;
    }
  }
  const activeBoostMult = kart.boostTimer > 0 ? kart.boostStrength : 1.0;

  const baseMaxSpeed =
    spec.baseTopSpeed *
    kart.character.topSpeedMod *
    (kart.isPlayer ? 1.0 : spec.cpuSpeedScale * kart.aiSkill);
  const maxSpeed = baseMaxSpeed * activeBoostMult;
  const accel =
    spec.accel *
    kart.character.accelMod *
    (kart.isPlayer ? 1.0 : 0.85) *
    (kart.boostTimer > 0 ? 1.45 : 1.0);

  if (kart.hitFlashTimer > 0) {
    kart.hitFlashTimer = Math.max(0, kart.hitFlashTimer - dt);
  }
  if (kart.rankPopupTimer > 0) {
    kart.rankPopupTimer = Math.max(0, kart.rankPopupTimer - dt);
  }

  // Vertical bounce physics
  if (kart.zOffset > 0 || kart.vz !== 0) {
    kart.zOffset += kart.vz * dt;
    kart.vz -= 350 * dt;
    if (kart.zOffset <= 0) {
      kart.zOffset = 0;
      kart.vz = 0;
    }
  }

  const isCounterOrRelease =
    Math.abs(input.steer) < 0.05 || input.steer * kart.steerInput < 0;
  const steerLerpRate = isCounterOrRelease ? 22 : 12.5;
  kart.steerInput += (input.steer - kart.steerInput) * Math.min(1, dt * steerLerpRate);

  const prevX = kart.x;
  const prevY = kart.y;

  const fx = Math.cos(kart.heading);
  const fy = Math.sin(kart.heading);
  const rx = -fy;
  const ry = fx;

  let vForward = kart.vx * fx + kart.vy * fy;
  let vLateral = kart.vx * rx + kart.vy * ry;

  // Determine active Braking state (Dedicated Brake button OR Down/Reverse while moving forward)
  const dedicatedBrake = Boolean(input.brake);
  const reverseOrBrakeKey = input.throttle < -0.05;
  const activelyBrakingForward =
    (dedicatedBrake && vForward > 2) || (reverseOrBrakeKey && vForward > 6);

  kart.isBraking = dedicatedBrake || activelyBrakingForward;
  kart.brakeIntensity = activelyBrakingForward
    ? Math.min(1, vForward / 150)
    : dedicatedBrake
      ? 0.35
      : 0;

  const visualThrottle = kart.isBraking ? -1 : input.throttle;
  kart.throttleAmount += (visualThrottle - kart.throttleAmount) * Math.min(1, dt * 14);

  // Drift hop initiation & release
  const wantsDrift = Boolean(input.drift) && !dedicatedBrake;
  if (wantsDrift && !kart.isDrifting && vForward > 95 && Math.abs(input.steer) > 0.18) {
    kart.isDrifting = true;
    kart.driftDir = input.steer > 0 ? 1 : -1;
    kart.driftCharge = 0;
    if (kart.zOffset === 0) {
      kart.vz = 58;
      callbacks.onHop?.(kart);
    }
  } else if (kart.isDrifting) {
    if (!wantsDrift || vForward < 70) {
      if (kart.driftCharge >= 1.1) {
        kart.boostTimer = 0.85;
        kart.boostStrength = 1.27;
        callbacks.onBoost?.(kart, 2);
        spawnBoostBurst(particles, kart.x - fx * 13, kart.y - fy * 13, fx, fy, '#ff9f1a');
      } else if (kart.driftCharge >= 0.45) {
        kart.boostTimer = 0.52;
        kart.boostStrength = 1.18;
        callbacks.onBoost?.(kart, 1);
        spawnBoostBurst(particles, kart.x - fx * 13, kart.y - fy * 13, fx, fy, '#48dbfb');
      }
      kart.isDrifting = false;
      kart.driftDir = 0;
      kart.driftCharge = 0;
    }
  }

  const speedRatio = Math.min(1, Math.abs(vForward) / 85);
  const steerDir = vForward >= -15 ? 1 : -1;
  // Front-end weight transfer under braking gives +38% crisp nose-in cornering authority!
  const brakeTurnBonus = activelyBrakingForward && vForward > 40 ? 1.38 : input.throttle <= 0 && vForward > 80 ? 1.16 : 1.0;
  const effectiveTurnRate = spec.turnRate * (kart.isPlayer ? 1.0 : 0.92);

  let angularVel = 0;
  if (kart.isDrifting && kart.driftDir !== 0) {
    const mod = input.steer * kart.driftDir;
    const driftTurnFactor = 0.82 + mod * 0.44;
    angularVel = kart.driftDir * effectiveTurnRate * driftTurnFactor * speedRatio;
    vLateral -= kart.driftDir * 140 * dt;
    kart.driftCharge += dt * (0.85 + Math.max(0, mod) * 0.45);
  } else {
    angularVel =
      kart.steerInput * effectiveTurnRate * (0.34 + 0.66 * speedRatio) * brakeTurnBonus * steerDir;
  }

  kart.heading += angularVel * dt;

  const targetRoll = Math.max(-1, Math.min(1, (angularVel / 4.2) * (vForward / 190)));
  kart.bodyRoll += (targetRoll - kart.bodyRoll) * Math.min(1, dt * 12);

  const nfx = Math.cos(kart.heading);
  const nfy = Math.sin(kart.heading);
  const nrx = -nfy;
  const nry = nfx;

  // Longitudinal Acceleration / Dedicated Brake / Stop-Buffer Reverse
  const brakeDecel = spec.accel * 2.45 * (geom.def.surface === 'ice' ? 0.68 : 1.0);

  if (dedicatedBrake) {
    // Dedicated brake button: powerful stop to 0 without accidental reverse!
    kart.brakeStopHoldTimer = 0.22;
    if (vForward > 0) {
      vForward = Math.max(0, vForward - brakeDecel * dt);
    } else if (vForward < 0) {
      vForward = Math.min(0, vForward + brakeDecel * dt);
    }
  } else if (reverseOrBrakeKey) {
    if (vForward > 5) {
      // Braking from forward speed: reset stop-hold buffer so tapping Down never reverses!
      vForward = Math.max(0, vForward - brakeDecel * dt);
      kart.brakeStopHoldTimer = 0.2;
    } else if (kart.brakeStopHoldTimer > 0) {
      vForward = 0;
      kart.brakeStopHoldTimer = Math.max(0, kart.brakeStopHoldTimer - dt);
    } else {
      // Smooth reverse gear
      vForward -= accel * 0.75 * dt;
    }
  } else if (input.throttle > 0) {
    kart.brakeStopHoldTimer = 0;
    if (vForward < 0) {
      vForward = Math.min(maxSpeed, vForward + brakeDecel * dt);
    } else if (vForward < maxSpeed) {
      const lowEndBoost = vForward < maxSpeed * 0.45 ? 1.2 : 1.0;
      vForward = Math.min(maxSpeed, vForward + accel * lowEndBoost * input.throttle * dt);
    }
  } else {
    kart.brakeStopHoldTimer = 0;
    vForward *= Math.exp(-1.35 * dt);
  }

  const reverseMax = -baseMaxSpeed * 0.36;
  if (vForward > maxSpeed) {
    vForward += (maxSpeed - vForward) * Math.min(1, dt * 5.2);
  } else if (vForward < reverseMax) {
    vForward = reverseMax;
  }

  const nearestPre = findNearestTrackPoint(geom, kart.x, kart.y, kart.lastSampleIndex);
  kart.lastSampleIndex = nearestPre.sampleIndex;
  const halfTrack = geom.def.trackWidth * 0.5;
  const onCurb = nearestPre.distance > halfTrack - KART_RADIUS * 1.5;

  const effectiveGrip = Math.min(0.98, geom.def.grip * kart.character.gripMod);
  let lateralDamp =
    geom.def.surface === 'ice'
      ? 2.6 + effectiveGrip * 2.4
      : geom.def.surface === 'dirt'
        ? 4.8 + effectiveGrip * 4.6
        : 6.8 + effectiveGrip * 7.6;

  if (kart.isDrifting) {
    lateralDamp *= 0.62;
  } else if (activelyBrakingForward) {
    // Braking settles lateral slide slightly faster on asphalt for crisp corner entry
    lateralDamp *= 1.12;
  }

  vLateral *= Math.exp(-lateralDamp * dt);

  const slipAmount = Math.abs(vLateral);
  kart.skidIntensity = Math.min(1, (slipAmount + (kart.isDrifting ? 35 : 0)) / 85);

  // Automatic corner-exit mini-boost for 4-key & trail-brake players
  if (!kart.isDrifting && kart.isPlayer) {
    if (activelyBrakingForward && Math.abs(kart.steerInput) > 0.45 && vForward > 85) {
      kart.driftCharge = Math.min(0.85, kart.driftCharge + dt * 1.35);
    } else if (slipAmount > 38 && vForward > 130) {
      kart.driftCharge = Math.min(0.8, kart.driftCharge + dt * 0.65);
    } else if (slipAmount < 22 && !activelyBrakingForward) {
      if (kart.driftCharge >= 0.5 && kart.boostTimer <= 0) {
        kart.boostTimer = 0.38;
        kart.boostStrength = 1.15;
        callbacks.onBoost?.(kart, 1);
        spawnBoostBurst(particles, kart.x - nfx * 13, kart.y - nfy * 13, nfx, nfy, '#48dbfb');
      }
      kart.driftCharge = Math.max(0, kart.driftCharge - dt * 1.8);
    }
  }

  if (slipAmount > 44 && Math.abs(vForward) > 75 && !kart.isDrifting) {
    vForward *= Math.exp(-0.2 * dt);
  }
  if (onCurb && vForward > 130 && geom.def.surface !== 'ice') {
    vForward *= Math.exp(-0.12 * dt);
  }

  kart.vx = nfx * vForward + nrx * vLateral;
  kart.vy = nfy * vForward + nry * vLateral;
  kart.speed = Math.hypot(kart.vx, kart.vy);
  kart.wheelSpin += (vForward * dt) / 5.5;

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // Hard Braking tire smoke & twin black lockup marks!
  if (activelyBrakingForward && vForward > 95) {
    if (Math.random() < 0.75) {
      particles.push({
        x: kart.x - nfx * 8 + (Math.random() - 0.5) * 10,
        y: kart.y - nfy * 8 + (Math.random() - 0.5) * 10,
        z: 2,
        vx: -kart.vx * 0.15 + (Math.random() - 0.5) * 20,
        vy: -kart.vy * 0.15 + (Math.random() - 0.5) * 20,
        vz: 16,
        size: 3.8 + Math.random() * 3.2,
        alpha: 0.76,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.15,
        color: 'rgba(240, 244, 248, 0.78)',
        shape: 'circle',
      });
    }
    if (skids.length < 560) {
      const rearX = kart.x - nfx * 8;
      const rearY = kart.y - nfy * 8;
      const prevRearX = prevX - nfx * 8;
      const prevRearY = prevY - nfy * 8;
      const brakeSkidCol =
        geom.def.surface === 'dirt'
          ? 'rgba(72, 38, 16, 0.36)'
          : geom.def.surface === 'ice'
            ? 'rgba(220, 245, 255, 0.42)'
            : 'rgba(20, 22, 26, 0.34)';
      for (const side of [-6, 6]) {
        skids.push({
          x1: prevRearX + nrx * side,
          y1: prevRearY + nry * side,
          x2: rearX + nrx * side,
          y2: rearY + nry * side,
          alpha: 0.4,
          color: brakeSkidCol,
        });
      }
    }
  }

  // Boost flame exhaust particles
  if (kart.boostTimer > 0 && Math.random() < 0.85) {
    const flameColor = kart.boostStrength > 1.22 ? '#ff9f1a' : '#48dbfb';
    for (const side of [-5, 5]) {
      particles.push({
        x: kart.x - nfx * 15 + nrx * side,
        y: kart.y - nfy * 15 + nry * side,
        z: 4,
        vx: -nfx * 95 + (Math.random() - 0.5) * 18,
        vy: -nfy * 95 + (Math.random() - 0.5) * 18,
        size: 3.4 + Math.random() * 2.4,
        alpha: 0.95,
        life: 0,
        maxLife: 0.14 + Math.random() * 0.08,
        color: flameColor,
        shape: 'flame',
        rotation: kart.heading,
      });
    }
  }

  // Drift charge sparks
  if (kart.driftCharge >= 0.45 && (kart.isDrifting || slipAmount > 34)) {
    const isSuper = kart.driftCharge >= 1.1;
    const sparkColor = isSuper ? '#ffa801' : '#00d8d6';
    if (Math.random() < 0.75) {
      const side = (kart.driftDir || (vLateral > 0 ? -1 : 1)) * 7;
      particles.push({
        x: kart.x - nfx * 11 + nrx * side,
        y: kart.y - nfy * 11 + nry * side,
        z: 2,
        vx: -nfx * 55 + nrx * side * 4 + (Math.random() - 0.5) * 40,
        vy: -nfy * 55 + nry * side * 4 + (Math.random() - 0.5) * 40,
        size: isSuper ? 3.2 : 2.5,
        alpha: 1,
        life: 0,
        maxLife: 0.18 + Math.random() * 0.1,
        color: sparkColor,
        shape: 'spark',
      });
    }
  }

  // Tire smoke puffs & skid marks when drifting
  if ((kart.isDrifting || slipAmount > 32 || (geom.def.surface === 'dirt' && kart.speed > 135)) && kart.speed > 70) {
    const smokeColor =
      geom.def.surface === 'dirt'
        ? 'rgba(198, 148, 96, 0.72)'
        : geom.def.surface === 'ice'
          ? 'rgba(235, 248, 255, 0.78)'
          : 'rgba(236, 240, 245, 0.72)';

    if (Math.random() < 0.65) {
      particles.push({
        x: kart.x - nfx * 12 + (Math.random() - 0.5) * 8,
        y: kart.y - nfy * 12 + (Math.random() - 0.5) * 8,
        z: 3,
        vx: -kart.vx * 0.1 + (Math.random() - 0.5) * 22,
        vy: -kart.vy * 0.1 + (Math.random() - 0.5) * 22,
        vz: 14,
        size: 4.2 + Math.random() * 3.8,
        alpha: 0.7,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.2,
        color: smokeColor,
        shape: 'circle',
      });
    }

    if ((kart.isDrifting || slipAmount > 38) && skids.length < 560) {
      const rearX = kart.x - nfx * 8;
      const rearY = kart.y - nfy * 8;
      const prevRearX = prevX - nfx * 8;
      const prevRearY = prevY - nfy * 8;
      const skidColor =
        geom.def.surface === 'dirt'
          ? 'rgba(88, 50, 22, 0.30)'
          : geom.def.surface === 'ice'
            ? 'rgba(215, 240, 255, 0.38)'
            : 'rgba(28, 30, 36, 0.25)';
      skids.push({
        x1: prevRearX + nrx * 6,
        y1: prevRearY + nry * 6,
        x2: rearX + nrx * 6,
        y2: rearY + nry * 6,
        alpha: 0.35,
        color: skidColor,
      });
      skids.push({
        x1: prevRearX - nrx * 6,
        y1: prevRearY - nry * 6,
        x2: rearX - nrx * 6,
        y2: rearY - nry * 6,
        alpha: 0.35,
        color: skidColor,
      });
    }
  }

  // Track barrier containment with smooth wall-gliding alignment assist
  const nearest = findNearestTrackPoint(geom, kart.x, kart.y, kart.lastSampleIndex);
  kart.lastSampleIndex = nearest.sampleIndex;
  const maxOffset = geom.def.trackWidth * 0.5 - KART_RADIUS;
  if (nearest.distance > maxOffset) {
    const dx = kart.x - nearest.point.x;
    const dy = kart.y - nearest.point.y;
    const dist = nearest.distance || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    kart.x = nearest.point.x + nx * maxOffset;
    kart.y = nearest.point.y + ny * maxOffset;

    const vn = kart.vx * nx + kart.vy * ny;
    if (vn > 0) {
      kart.vx -= 1.22 * vn * nx;
      kart.vy -= 1.22 * vn * ny;
      kart.vx *= 0.91;
      kart.vy *= 0.91;

      const tDot = Math.cos(kart.heading) * nearest.tangent.x + Math.sin(kart.heading) * nearest.tangent.y;
      if (tDot > 0.15) {
        const tangentAngle = Math.atan2(nearest.tangent.y, nearest.tangent.x);
        const diff = normalizeAngle(tangentAngle - kart.heading);
        kart.heading += diff * Math.min(1, dt * 8.0);
      }

      if (vn > 52) {
        kart.hitFlashTimer = 0.11;
        callbacks.onWallHit?.(kart, Math.min(1, vn / 190));
        spawnSparkParticles(particles, kart.x + nx * KART_RADIUS, kart.y + ny * KART_RADIUS, 5);
      }
    }
  }

  // Obstacle collisions
  for (const obs of geom.def.obstacles) {
    if (obs.visualOnly) continue;

    if (obs.type === 'dirtMound') {
      const dx = kart.x - obs.x;
      const dy = kart.y - obs.y;
      const d = Math.hypot(dx, dy);
      if (d < obs.radius + KART_RADIUS * 0.6) {
        kart.vx *= Math.exp(-2.8 * dt);
        kart.vy *= Math.exp(-2.8 * dt);
        if (kart.zOffset === 0 && kart.speed > 75) {
          kart.vz = 68;
          callbacks.onMoundBounce?.(kart);
          spawnDustBurst(particles, kart.x, kart.y);
        }
      }
      continue;
    }

    if (obs.type === 'guardBar') {
      const angle = obs.angle ?? 0;
      const halfLen = (obs.length ?? 56) * 0.5;
      const ax = obs.x - Math.cos(angle) * halfLen;
      const ay = obs.y - Math.sin(angle) * halfLen;
      const bx = obs.x + Math.cos(angle) * halfLen;
      const by = obs.y + Math.sin(angle) * halfLen;
      const abx = bx - ax;
      const aby = by - ay;
      const abLenSq = abx * abx + aby * aby || 1;
      const t = Math.max(0, Math.min(1, ((kart.x - ax) * abx + (kart.y - ay) * aby) / abLenSq));
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const dx = kart.x - cx;
      const dy = kart.y - cy;
      const dist = Math.hypot(dx, dy);
      const minDist = KART_RADIUS + 6;
      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : -Math.sin(angle);
        const ny = dist > 0.001 ? dy / dist : Math.cos(angle);
        kart.x = cx + nx * minDist;
        kart.y = cy + ny * minDist;
        const vn = kart.vx * nx + kart.vy * ny;
        if (vn < 0) {
          kart.vx -= 1.32 * vn * nx;
          kart.vy -= 1.32 * vn * ny;
          kart.vx *= 0.87;
          kart.vy *= 0.87;
          if (Math.abs(vn) > 35) {
            callbacks.onWallHit?.(kart, Math.min(1, Math.abs(vn) / 160));
            spawnSparkParticles(particles, cx + nx * 6, cy + ny * 6, 4);
          }
        }
      }
      continue;
    }

    const dx = kart.x - obs.x;
    const dy = kart.y - obs.y;
    const dist = Math.hypot(dx, dy);
    const minDist = KART_RADIUS + obs.radius * 0.82;
    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0;
      kart.x = obs.x + nx * minDist;
      kart.y = obs.y + ny * minDist;
      const vn = kart.vx * nx + kart.vy * ny;
      if (vn < 0) {
        const bounce = obs.type === 'tireStack' ? 1.55 : 1.35;
        kart.vx -= bounce * vn * nx;
        kart.vy -= bounce * vn * ny;
        kart.vx *= obs.type === 'tireStack' ? 0.88 : 0.84;
        kart.vy *= obs.type === 'tireStack' ? 0.88 : 0.84;
        if (Math.abs(vn) > 32) {
          kart.hitFlashTimer = 0.1;
          if (obs.type === 'tireStack') {
            callbacks.onTireHit?.(kart, Math.min(1, Math.abs(vn) / 150));
          } else {
            callbacks.onWallHit?.(kart, Math.min(1, Math.abs(vn) / 160));
          }
          spawnSparkParticles(particles, obs.x + nx * obs.radius, obs.y + ny * obs.radius, 5);
        }
      }
    }
  }

  updateWaypointProgress(kart, prevX, prevY, dt, geom, raceElapsedMs, callbacks);
}

function updateWaypointProgress(
  kart: KartState,
  prevX: number,
  prevY: number,
  dt: number,
  geom: TrackGeometry,
  raceElapsedMs: number,
  callbacks: PhysicsCallbacks,
): void {
  if (kart.finished) return;
  const wps = geom.waypoints;
  const numWp = wps.length;

  // Control line (waypoint 0 === geom.samples[0]): update lap ONLY when actually crossing the line plane (along >= 0)!
  if (kart.nextWaypoint === 0) {
    const p0 = geom.samples[0];
    const t0 = geom.tangents[0];
    const n0 = geom.normals[0];
    const dx = kart.x - p0.x;
    const dy = kart.y - p0.y;
    const along = dx * t0.x + dy * t0.y;
    const lateral = Math.abs(dx * n0.x + dy * n0.y);

    if (along >= 0 && along < 120 && lateral <= geom.def.trackWidth * 0.95) {
      const prevAlong = (prevX - p0.x) * t0.x + (prevY - p0.y) * t0.y;
      let crossMs = raceElapsedMs;
      if (prevAlong < 0 && along > prevAlong) {
        const frac = -prevAlong / (along - prevAlong);
        crossMs = Math.max(0, raceElapsedMs - (1 - frac) * dt * 1000);
      }

      if (kart.lap === 0) {
        // Qualifying Out-Lap crossed control line -> start Timed Flying Lap 1!
        kart.lap = 1;
        kart.passedHalfway = false;
        kart.currentLapStartMs = crossMs;
        kart.nextWaypoint = 1;
        callbacks.onOutLapCrossed?.(kart);
      } else if (kart.passedHalfway) {
        kart.passedHalfway = false;
        kart.nextWaypoint = 1;
        const lapTimeMs = Math.max(500, crossMs - kart.currentLapStartMs);
        kart.lapTimesMs.push(lapTimeMs);
        if (kart.bestLapMs === null || lapTimeMs < kart.bestLapMs) {
          kart.bestLapMs = lapTimeMs;
        }
        kart.currentLapStartMs = crossMs;
        kart.lap += 1;
        kart.rankPopupTimer = 1.3;
        kart.rankPopupValue = kart.rank;
        callbacks.onLapComplete?.(kart, lapTimeMs, crossMs);
      } else {
        kart.nextWaypoint = 1;
      }
    }
    return;
  }

  const targetWp = wps[kart.nextWaypoint];
  const dist = Math.hypot(kart.x - targetWp.x, kart.y - targetWp.y);

  const captureRadius = geom.def.trackWidth * 0.94;
  if (dist < captureRadius) {
    const reachedIdx = kart.nextWaypoint;
    if (reachedIdx >= Math.floor(numWp * 0.45)) {
      kart.passedHalfway = true;
    }
    kart.nextWaypoint = (reachedIdx + 1) % numWp;
  }
}

export function resolveKartCollisions(
  karts: KartState[],
  particles: Particle[],
  callbacks: PhysicsCallbacks,
): void {
  const minDist = KART_BODY_COLLISION_RADIUS * 2;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const shareA = a.isPlayer && !b.isPlayer ? 0.34 : !a.isPlayer && b.isPlayer ? 0.66 : 0.5;
        const shareB = 1 - shareA;
        const overlap = minDist - dist;
        a.x -= nx * overlap * shareA;
        a.y -= ny * overlap * shareA;
        b.x += nx * overlap * shareB;
        b.y += ny * overlap * shareB;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const closingSpeed = -velAlongNormal;
          const totalImpulse = Math.max(46, 1.65 * closingSpeed);
          a.vx -= totalImpulse * shareA * nx;
          a.vy -= totalImpulse * shareA * ny;
          b.vx += totalImpulse * shareB * nx;
          b.vy += totalImpulse * shareB * ny;

          // Arcade bumper deflection: if a player bumps a CPU from behind, nudge CPU slightly off-line instead of straight ahead
          if (a.isPlayer !== b.isPlayer) {
            const player = a.isPlayer ? a : b;
            const cpu = a.isPlayer ? b : a;
            const toCpuX = cpu.x - player.x;
            const toCpuY = cpu.y - player.y;
            const pSpeed = Math.hypot(player.vx, player.vy) || 1;
            const pfx = player.vx / pSpeed;
            const pfy = player.vy / pSpeed;
            if (toCpuX * pfx + toCpuY * pfy > 0) {
              const cross = pfx * toCpuY - pfy * toCpuX;
              const sideSign = cross >= 0 ? 1 : -1;
              const latImpulse = Math.min(65, totalImpulse * 0.42);
              cpu.vx += -pfy * sideSign * latImpulse;
              cpu.vy += pfx * sideSign * latImpulse;
            }
          }

          if (closingSpeed > 12) {
            a.hitFlashTimer = 0.1;
            b.hitFlashTimer = 0.1;
            if (closingSpeed > 38) {
              if (a.zOffset === 0) a.vz = 24;
              if (b.zOffset === 0) b.vz = 24;
            }
            const intensity = Math.max(0.45, Math.min(1, (closingSpeed + 25) / 145));
            callbacks.onKartHit?.(a, b, intensity);
            spawnSparkParticles(particles, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 8);
          }
        }
      }
    }
  }
}

export function computeKartProgressScore(kart: KartState, geom: TrackGeometry): number {
  if (kart.finished) {
    return 1_000_000_000 - kart.finishTimeMs;
  }
  const numWp = geom.waypoints.length;
  if (kart.lap === 0) {
    const sampleIdx = kart.lastSampleIndex ?? findNearestTrackPoint(geom, kart.x, kart.y).sampleIndex;
    return -numWp * 1000 + (sampleIdx / Math.max(1, geom.samples.length)) * numWp * 1000;
  }
  const wpCompleted = kart.nextWaypoint === 0 ? numWp - 1 : kart.nextWaypoint - 1;
  const target = geom.waypoints[kart.nextWaypoint];
  const distToNext = Math.min(999, Math.hypot(kart.x - target.x, kart.y - target.y));
  return (kart.lap - 1) * numWp * 1000 + wpCompleted * 1000 + (1000 - distToNext);
}

export function updateRaceRanks(karts: KartState[], geom: TrackGeometry): void {
  const sorted = [...karts].sort(
    (a, b) => computeKartProgressScore(b, geom) - computeKartProgressScore(a, geom),
  );
  sorted.forEach((k, idx) => {
    k.rank = idx + 1;
  });
}

export function compareQualifyingKarts(a: KartState, b: KartState, geom: TrackGeometry): number {
  if (a.bestLapMs !== null && b.bestLapMs !== null) {
    if (a.bestLapMs !== b.bestLapMs) return a.bestLapMs - b.bestLapMs;
  } else if (a.bestLapMs !== null) {
    return -1;
  } else if (b.bestLapMs !== null) {
    return 1;
  }
  return computeKartProgressScore(b, geom) - computeKartProgressScore(a, geom);
}

export function updateQualifyingRanks(karts: KartState[], geom: TrackGeometry): void {
  const sorted = [...karts].sort((a, b) => compareQualifyingKarts(a, b, geom));
  sorted.forEach((k, idx) => {
    k.rank = idx + 1;
  });
}

export function spawnBoostBurst(
  particles: Particle[],
  x: number,
  y: number,
  fx: number,
  fy: number,
  color: string,
): void {
  for (let i = 0; i < 10; i++) {
    const spread = (Math.random() - 0.5) * 0.9;
    const baseAngle = Math.atan2(-fy, -fx) + spread;
    const spd = 75 + Math.random() * 110;
    particles.push({
      x,
      y,
      z: 5,
      vx: Math.cos(baseAngle) * spd,
      vy: Math.sin(baseAngle) * spd,
      size: 3.2 + Math.random() * 2.8,
      alpha: 1,
      life: 0,
      maxLife: 0.2 + Math.random() * 0.12,
      color: i % 3 === 0 ? '#ffffff' : color,
      shape: 'flame',
      rotation: baseAngle + Math.PI,
    });
  }
}

function spawnSparkParticles(particles: Particle[], x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 50 + Math.random() * 95;
    particles.push({
      x,
      y,
      z: 4,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size: 2.5 + Math.random() * 2.2,
      alpha: 1,
      life: 0,
      maxLife: 0.18 + Math.random() * 0.14,
      color: i % 2 === 0 ? '#ffeaa7' : '#ffffff',
      shape: 'spark',
    });
  }
}

function spawnDustBurst(particles: Particle[], x: number, y: number): void {
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 25 + Math.random() * 52;
    particles.push({
      x,
      y,
      z: 3,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      vz: 18,
      size: 4.5 + Math.random() * 3.2,
      alpha: 0.88,
      life: 0,
      maxLife: 0.32 + Math.random() * 0.16,
      color: 'rgba(196, 140, 86, 0.88)',
      shape: 'circle',
    });
  }
}
