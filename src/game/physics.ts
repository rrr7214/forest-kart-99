import {
  CcClass,
  KartState,
  Particle,
  SkidMark,
  TrackGeometry,
} from '../types';
import { findNearestTrackPoint } from './tracks';

export const KART_RADIUS = 12;

export interface ClassSpec {
  baseTopSpeed: number;
  accel: number;
  turnRate: number;
  cpuSpeedScale: number;
}

export const CLASS_SPECS: Record<CcClass, ClassSpec> = {
  '50cc': {
    baseTopSpeed: 196,
    accel: 255,
    turnRate: 3.55,
    cpuSpeedScale: 0.86,
  },
  '80cc': {
    baseTopSpeed: 234,
    accel: 305,
    turnRate: 3.78,
    cpuSpeedScale: 0.94,
  },
  '100cc': {
    baseTopSpeed: 270,
    accel: 350,
    turnRate: 3.98,
    cpuSpeedScale: 1.01,
  },
};

export interface PhysicsCallbacks {
  onWallHit?: (kart: KartState, intensity: number) => void;
  onKartHit?: (a: KartState, b: KartState, intensity: number) => void;
  onLapComplete?: (kart: KartState, lapTimeMs: number) => void;
  onMoundBounce?: (kart: KartState) => void;
  onHop?: (kart: KartState) => void;
  onBoost?: (kart: KartState, level: 1 | 2) => void;
}

export interface KartControlInput {
  throttle: number; // -1..1
  steer: number; // -1..1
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

  // Manage boost timer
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
  const accel = spec.accel * kart.character.accelMod * (kart.boostTimer > 0 ? 1.45 : 1.0);

  if (kart.hitFlashTimer > 0) {
    kart.hitFlashTimer = Math.max(0, kart.hitFlashTimer - dt);
  }
  if (kart.rankPopupTimer > 0) {
    kart.rankPopupTimer = Math.max(0, kart.rankPopupTimer - dt);
  }

  // Vertical bounce physics (dirt mounds & drift hop)
  if (kart.zOffset > 0 || kart.vz !== 0) {
    kart.zOffset += kart.vz * dt;
    kart.vz -= 340 * dt;
    if (kart.zOffset <= 0) {
      kart.zOffset = 0;
      kart.vz = 0;
    }
  }

  // Progressive analog-feel steering smoothing:
  // Fast snap back to center / counter-steer, smooth progressive turn-in
  const isCounterOrRelease =
    Math.abs(input.steer) < 0.05 || input.steer * kart.steerInput < 0;
  const steerLerpRate = isCounterOrRelease ? 22 : 12.5;
  kart.steerInput += (input.steer - kart.steerInput) * Math.min(1, dt * steerLerpRate);
  kart.throttleAmount += (input.throttle - kart.throttleAmount) * Math.min(1, dt * 12);

  const prevX = kart.x;
  const prevY = kart.y;

  const fx = Math.cos(kart.heading);
  const fy = Math.sin(kart.heading);
  const rx = -fy;
  const ry = fx;

  let vForward = kart.vx * fx + kart.vy * fy;
  let vLateral = kart.vx * rx + kart.vy * ry;

  // Drift hop initiation & release logic
  const wantsDrift = Boolean(input.drift);
  if (wantsDrift && !kart.isDrifting && vForward > 95 && Math.abs(input.steer) > 0.18) {
    kart.isDrifting = true;
    kart.driftDir = input.steer > 0 ? 1 : -1;
    kart.driftCharge = 0;
    if (kart.zOffset === 0) {
      kart.vz = 56;
      callbacks.onHop?.(kart);
    }
  } else if (kart.isDrifting) {
    if (!wantsDrift || vForward < 70) {
      if (kart.driftCharge >= 1.1) {
        kart.boostTimer = 0.85;
        kart.boostStrength = 1.27;
        callbacks.onBoost?.(kart, 2);
        spawnBoostBurst(particles, kart.x - fx * 12, kart.y - fy * 12, fx, fy, '#ff9f1a');
      } else if (kart.driftCharge >= 0.45) {
        kart.boostTimer = 0.52;
        kart.boostStrength = 1.18;
        callbacks.onBoost?.(kart, 1);
        spawnBoostBurst(particles, kart.x - fx * 12, kart.y - fy * 12, fx, fy, '#48dbfb');
      }
      kart.isDrifting = false;
      kart.driftDir = 0;
      kart.driftCharge = 0;
    }
  }

  // Steering & Drift angular dynamics
  const speedRatio = Math.min(1, Math.abs(vForward) / 82);
  const steerDir = vForward >= -15 ? 1 : -1;

  // Trail-braking turn-in bonus when easing off throttle into tight hairpins
  const trailBrakeBonus = input.throttle <= 0 && vForward > 80 ? 1.14 : 1.0;

  let angularVel = 0;
  if (kart.isDrifting && kart.driftDir !== 0) {
    // Base drift turn in driftDir, modulated by player's stick/arrow input
    // Steering into drift tightens corner; steering opposite widens line cleanly
    const mod = input.steer * kart.driftDir; // +1 = tighten, -1 = widen, 0 = neutral slide
    const driftTurnFactor = 0.82 + mod * 0.44;
    angularVel = kart.driftDir * spec.turnRate * driftTurnFactor * speedRatio;
    // Kick tail outward for authentic slip angle
    vLateral -= kart.driftDir * 135 * dt;
    kart.driftCharge += dt * (0.85 + Math.max(0, mod) * 0.45);
  } else {
    angularVel =
      kart.steerInput * spec.turnRate * (0.34 + 0.66 * speedRatio) * trailBrakeBonus * steerDir;
  }

  kart.heading += angularVel * dt;

  // Smooth visual body roll
  const targetRoll = Math.max(-1, Math.min(1, (angularVel / 4.2) * (vForward / 180)));
  kart.bodyRoll += (targetRoll - kart.bodyRoll) * Math.min(1, dt * 12);

  // Recompute basis after heading update
  const nfx = Math.cos(kart.heading);
  const nfy = Math.sin(kart.heading);
  const nrx = -nfy;
  const nry = nfx;

  // Acceleration / braking / reverse
  if (input.throttle > 0) {
    // Snappier low-end launch torque
    const lowEndBoost = vForward < maxSpeed * 0.45 ? 1.18 : 1.0;
    vForward += accel * lowEndBoost * input.throttle * dt;
  } else if (input.throttle < 0) {
    if (vForward > 12) {
      vForward -= accel * 1.65 * dt;
    } else {
      vForward -= accel * 0.72 * dt;
    }
  } else {
    // Smooth coasting drag
    vForward *= Math.exp(-1.35 * dt);
  }

  // Clamp forward/reverse speed (soft decay when boost ends so momentum carries nicely)
  const reverseMax = -baseMaxSpeed * 0.36;
  if (vForward > maxSpeed) {
    vForward += (maxSpeed - vForward) * Math.min(1, dt * 5.2);
  } else if (vForward < reverseMax) {
    vForward = reverseMax;
  }

  // Surface grip & lateral drift damping
  const nearestPre = findNearestTrackPoint(geom, kart.x, kart.y);
  const halfTrack = geom.def.trackWidth * 0.5;
  const onCurb = nearestPre.distance > halfTrack - KART_RADIUS * 1.55;

  const effectiveGrip = Math.min(0.98, geom.def.grip * kart.character.gripMod);
  let lateralDamp =
    geom.def.surface === 'ice'
      ? 2.5 + effectiveGrip * 2.2
      : geom.def.surface === 'dirt'
        ? 4.8 + effectiveGrip * 4.6
        : 6.8 + effectiveGrip * 7.6;

  if (kart.isDrifting) {
    lateralDamp *= 0.62;
  }

  vLateral *= Math.exp(-lateralDamp * dt);

  const slipAmount = Math.abs(vLateral);
  kart.skidIntensity = Math.min(1, (slipAmount + (kart.isDrifting ? 35 : 0)) / 85);

  // Automatic natural corner drift charge for 4-key players not using hop button
  if (!kart.isDrifting && kart.isPlayer) {
    if (slipAmount > 38 && vForward > 125) {
      kart.driftCharge = Math.min(0.8, kart.driftCharge + dt * 0.65);
    } else if (slipAmount < 20) {
      if (kart.driftCharge >= 0.52 && kart.boostTimer <= 0) {
        kart.boostTimer = 0.36;
        kart.boostStrength = 1.14;
        callbacks.onBoost?.(kart, 1);
        spawnBoostBurst(particles, kart.x - nfx * 12, kart.y - nfy * 12, nfx, nfy, '#48dbfb');
      }
      kart.driftCharge = Math.max(0, kart.driftCharge - dt * 1.8);
    }
  }

  // Minimal cornering speed loss so carving feels fast and exhilarating
  if (slipAmount > 42 && Math.abs(vForward) > 70 && !kart.isDrifting) {
    vForward *= Math.exp(-0.22 * dt);
  }
  if (onCurb && vForward > 120 && geom.def.surface !== 'ice') {
    // Subtle curb rumble vibration
    vForward *= Math.exp(-0.15 * dt);
  }

  kart.vx = nfx * vForward + nrx * vLateral;
  kart.vy = nfy * vForward + nry * vLateral;
  kart.speed = Math.hypot(kart.vx, kart.vy);
  kart.wheelSpin += (vForward * dt) / 5.5;

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // Boost flame exhaust particles
  if (kart.boostTimer > 0 && Math.random() < 0.85) {
    const flameColor = kart.boostStrength > 1.22 ? '#ff9f1a' : '#48dbfb';
    for (const side of [-4.2, 4.2]) {
      particles.push({
        x: kart.x - nfx * 14 + nrx * side,
        y: kart.y - nfy * 14 + nry * side,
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

  // Drift charge sparks at rear wheels
  if (kart.driftCharge >= 0.45 && (kart.isDrifting || slipAmount > 34)) {
    const isSuper = kart.driftCharge >= 1.1;
    const sparkColor = isSuper ? '#ffa801' : '#00d8d6';
    if (Math.random() < 0.75) {
      const side = (kart.driftDir || (vLateral > 0 ? -1 : 1)) * 7;
      particles.push({
        x: kart.x - nfx * 10 + nrx * side,
        y: kart.y - nfy * 10 + nry * side,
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

  // Tire smoke & skid marks when drifting or sliding
  if ((kart.isDrifting || slipAmount > 32 || (geom.def.surface === 'dirt' && kart.speed > 130)) && kart.speed > 65) {
    const smokeColor =
      geom.def.surface === 'dirt'
        ? 'rgba(198, 148, 96, 0.72)'
        : geom.def.surface === 'ice'
          ? 'rgba(235, 248, 255, 0.78)'
          : 'rgba(248, 250, 252, 0.72)';

    if (Math.random() < 0.7) {
      particles.push({
        x: kart.x - nfx * 10 + (Math.random() - 0.5) * 9,
        y: kart.y - nfy * 10 + (Math.random() - 0.5) * 9,
        vx: -kart.vx * 0.12 + (Math.random() - 0.5) * 26,
        vy: -kart.vy * 0.12 + (Math.random() - 0.5) * 26,
        size: 3.2 + Math.random() * 4.2,
        alpha: 0.68,
        life: 0,
        maxLife: 0.3 + Math.random() * 0.2,
        color: smokeColor,
        shape: 'circle',
      });
    }

    if ((kart.isDrifting || slipAmount > 38) && skids.length < 520) {
      const rearX = kart.x - nfx * 8;
      const rearY = kart.y - nfy * 8;
      const prevRearX = prevX - nfx * 8;
      const prevRearY = prevY - nfy * 8;
      const skidColor =
        geom.def.surface === 'dirt'
          ? 'rgba(88, 50, 22, 0.30)'
          : geom.def.surface === 'ice'
            ? 'rgba(215, 240, 255, 0.38)'
            : 'rgba(28, 30, 36, 0.26)';
      skids.push({
        x1: prevRearX + nrx * 5.5,
        y1: prevRearY + nry * 5.5,
        x2: rearX + nrx * 5.5,
        y2: rearY + nry * 5.5,
        alpha: 0.35,
        color: skidColor,
      });
      skids.push({
        x1: prevRearX - nrx * 5.5,
        y1: prevRearY - nry * 5.5,
        x2: rearX - nrx * 5.5,
        y2: rearY - nry * 5.5,
        alpha: 0.35,
        color: skidColor,
      });
    }
  }

  // Track barrier containment with smooth wall-gliding alignment assist
  const nearest = findNearestTrackPoint(geom, kart.x, kart.y);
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
      // Soft restitution so karts glide along barriers instead of ping-ponging
      kart.vx -= 1.24 * vn * nx;
      kart.vy -= 1.24 * vn * ny;
      kart.vx *= 0.9;
      kart.vy *= 0.9;

      // Gently guide heading along track tangent when scraping wall
      const tDot = Math.cos(kart.heading) * nearest.tangent.x + Math.sin(kart.heading) * nearest.tangent.y;
      if (tDot > 0.15) {
        const tangentAngle = Math.atan2(nearest.tangent.y, nearest.tangent.x);
        const diff = normalizeAngle(tangentAngle - kart.heading);
        kart.heading += diff * Math.min(1, dt * 7.5);
      }

      if (vn > 48) {
        kart.hitFlashTimer = 0.11;
        callbacks.onWallHit?.(kart, Math.min(1, vn / 180));
        spawnSparkParticles(particles, kart.x + nx * KART_RADIUS, kart.y + ny * KART_RADIUS, 5);
      }
    }
  }

  // Obstacle collisions
  for (const obs of geom.def.obstacles) {
    if (obs.type === 'dirtMound') {
      const dx = kart.x - obs.x;
      const dy = kart.y - obs.y;
      const d = Math.hypot(dx, dy);
      if (d < obs.radius + KART_RADIUS * 0.6) {
        kart.vx *= Math.exp(-3.0 * dt);
        kart.vy *= Math.exp(-3.0 * dt);
        if (kart.zOffset === 0 && kart.speed > 75) {
          kart.vz = 64;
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

    // Circular solid obstacles (trees, drums, tire stacks)
    const dx = kart.x - obs.x;
    const dy = kart.y - obs.y;
    const dist = Math.hypot(dx, dy);
    const minDist = KART_RADIUS + obs.radius * 0.85;
    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0;
      kart.x = obs.x + nx * minDist;
      kart.y = obs.y + ny * minDist;
      const vn = kart.vx * nx + kart.vy * ny;
      if (vn < 0) {
        kart.vx -= 1.35 * vn * nx;
        kart.vy -= 1.35 * vn * ny;
        kart.vx *= 0.84;
        kart.vy *= 0.84;
        if (Math.abs(vn) > 35) {
          kart.hitFlashTimer = 0.1;
          callbacks.onWallHit?.(kart, Math.min(1, Math.abs(vn) / 160));
          spawnSparkParticles(particles, obs.x + nx * obs.radius, obs.y + ny * obs.radius, 5);
        }
      }
    }
  }

  updateWaypointProgress(kart, geom, raceElapsedMs, callbacks);
}

function updateWaypointProgress(
  kart: KartState,
  geom: TrackGeometry,
  raceElapsedMs: number,
  callbacks: PhysicsCallbacks,
): void {
  if (kart.finished) return;
  const wps = geom.waypoints;
  const numWp = wps.length;
  const targetWp = wps[kart.nextWaypoint];
  const dist = Math.hypot(kart.x - targetWp.x, kart.y - targetWp.y);

  const captureRadius = geom.def.trackWidth * 0.92;
  if (dist < captureRadius) {
    const reachedIdx = kart.nextWaypoint;
    if (reachedIdx >= Math.floor(numWp * 0.45)) {
      kart.passedHalfway = true;
    }

    kart.nextWaypoint = (reachedIdx + 1) % numWp;

    if (reachedIdx === 0 && kart.passedHalfway) {
      kart.passedHalfway = false;
      const lapTimeMs = Math.max(500, raceElapsedMs - kart.currentLapStartMs);
      kart.lapTimesMs.push(lapTimeMs);
      if (kart.bestLapMs === null || lapTimeMs < kart.bestLapMs) {
        kart.bestLapMs = lapTimeMs;
      }
      kart.currentLapStartMs = raceElapsedMs;
      kart.lap += 1;
      kart.rankPopupTimer = 1.25;
      kart.rankPopupValue = kart.rank;
      callbacks.onLapComplete?.(kart, lapTimeMs);
    }
  }
}

export function resolveKartCollisions(
  karts: KartState[],
  particles: Particle[],
  callbacks: PhysicsCallbacks,
): void {
  const minDist = KART_RADIUS * 2;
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
        const overlap = (minDist - dist) * 0.5;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const impulse = -(1 + 0.65) * velAlongNormal * 0.5;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;

          const impact = Math.abs(velAlongNormal);
          if (impact > 38) {
            a.hitFlashTimer = 0.08;
            b.hitFlashTimer = 0.08;
            callbacks.onKartHit?.(a, b, Math.min(1, impact / 180));
            spawnSparkParticles(particles, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 6);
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
  const wpCompleted = kart.nextWaypoint === 0 ? numWp : kart.nextWaypoint - 1;
  const target = geom.waypoints[kart.nextWaypoint];
  const distToNext = Math.hypot(kart.x - target.x, kart.y - target.y);
  return kart.lap * 100_000 + wpCompleted * 1000 - distToNext;
}

export function updateRaceRanks(karts: KartState[], geom: TrackGeometry): void {
  const sorted = [...karts].sort(
    (a, b) => computeKartProgressScore(b, geom) - computeKartProgressScore(a, geom),
  );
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
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size: 4.5 + Math.random() * 3.2,
      alpha: 0.88,
      life: 0,
      maxLife: 0.32 + Math.random() * 0.16,
      color: 'rgba(196, 140, 86, 0.88)',
      shape: 'circle',
    });
  }
}
