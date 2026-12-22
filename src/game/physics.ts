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
    baseTopSpeed: 192,
    accel: 235,
    turnRate: 3.35,
    cpuSpeedScale: 0.86,
  },
  '80cc': {
    baseTopSpeed: 230,
    accel: 280,
    turnRate: 3.55,
    cpuSpeedScale: 0.94,
  },
  '100cc': {
    baseTopSpeed: 266,
    accel: 325,
    turnRate: 3.75,
    cpuSpeedScale: 1.01,
  },
};

export interface PhysicsCallbacks {
  onWallHit?: (kart: KartState, intensity: number) => void;
  onKartHit?: (a: KartState, b: KartState, intensity: number) => void;
  onLapComplete?: (kart: KartState, lapTimeMs: number) => void;
  onMoundBounce?: (kart: KartState) => void;
}

export interface KartControlInput {
  throttle: number; // -1..1
  steer: number; // -1..1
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
  const maxSpeed =
    spec.baseTopSpeed *
    kart.character.topSpeedMod *
    (kart.isPlayer ? 1.0 : spec.cpuSpeedScale * kart.aiSkill);
  const accel = spec.accel * kart.character.accelMod;

  if (kart.hitFlashTimer > 0) {
    kart.hitFlashTimer = Math.max(0, kart.hitFlashTimer - dt);
  }
  if (kart.rankPopupTimer > 0) {
    kart.rankPopupTimer = Math.max(0, kart.rankPopupTimer - dt);
  }

  // Vertical bounce physics (e.g. dirt mounds)
  if (kart.zOffset > 0 || kart.vz !== 0) {
    kart.zOffset += kart.vz * dt;
    kart.vz -= 290 * dt;
    if (kart.zOffset <= 0) {
      kart.zOffset = 0;
      kart.vz = 0;
    }
  }

  // Smooth steer input for visual face turning
  kart.steerInput += (input.steer - kart.steerInput) * Math.min(1, dt * 14);

  const prevX = kart.x;
  const prevY = kart.y;

  const fx = Math.cos(kart.heading);
  const fy = Math.sin(kart.heading);
  const rx = -fy;
  const ry = fx;

  let vForward = kart.vx * fx + kart.vy * fy;
  let vLateral = kart.vx * rx + kart.vy * ry;

  // Steering scales with speed (reverse flips steering)
  const speedRatio = Math.min(1, Math.abs(vForward) / 90);
  const steerDir = vForward >= -15 ? 1 : -1;
  kart.heading += input.steer * spec.turnRate * (0.28 + 0.72 * speedRatio) * steerDir * dt;

  // Recompute basis after heading update
  const nfx = Math.cos(kart.heading);
  const nfy = Math.sin(kart.heading);
  const nrx = -nfy;
  const nry = nfx;

  // Acceleration / braking / reverse
  if (input.throttle > 0) {
    vForward += accel * input.throttle * dt;
  } else if (input.throttle < 0) {
    if (vForward > 10) {
      vForward -= accel * 1.45 * dt;
    } else {
      vForward -= accel * 0.65 * dt;
    }
  } else {
    // Rolling drag
    vForward *= Math.exp(-1.55 * dt);
  }

  // Clamp forward/reverse speed
  const reverseMax = -maxSpeed * 0.35;
  if (vForward > maxSpeed) {
    vForward += (maxSpeed - vForward) * Math.min(1, dt * 6);
  } else if (vForward < reverseMax) {
    vForward = reverseMax;
  }

  // Surface grip & lateral drift damping
  const effectiveGrip = Math.min(0.98, geom.def.grip * kart.character.gripMod);
  // Higher grip = stronger damping of lateral velocity
  const lateralDamp =
    geom.def.surface === 'ice'
      ? 2.4 + effectiveGrip * 2.1
      : geom.def.surface === 'dirt'
        ? 4.6 + effectiveGrip * 4.5
        : 6.2 + effectiveGrip * 7.2;

  vLateral *= Math.exp(-lateralDamp * dt);

  // Subtle cornering scrub when drifting hard
  const slipAmount = Math.abs(vLateral);
  kart.skidIntensity = Math.min(1, slipAmount / 85);
  if (slipAmount > 35 && Math.abs(vForward) > 60) {
    vForward *= Math.exp(-0.38 * dt);
  }

  kart.vx = nfx * vForward + nrx * vLateral;
  kart.vy = nfy * vForward + nry * vLateral;
  kart.speed = Math.hypot(kart.vx, kart.vy);

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // Tire smoke & skid marks when drifting or on dirt
  if ((slipAmount > 34 || (geom.def.surface === 'dirt' && kart.speed > 135)) && kart.speed > 65) {
    const smokeColor =
      geom.def.surface === 'dirt'
        ? 'rgba(195, 145, 95, 0.7)'
        : geom.def.surface === 'ice'
          ? 'rgba(235, 248, 255, 0.75)'
          : 'rgba(245, 245, 245, 0.75)';

    if (Math.random() < 0.65) {
      particles.push({
        x: kart.x - nfx * 9 + (Math.random() - 0.5) * 8,
        y: kart.y - nfy * 9 + (Math.random() - 0.5) * 8,
        vx: -kart.vx * 0.12 + (Math.random() - 0.5) * 24,
        vy: -kart.vy * 0.12 + (Math.random() - 0.5) * 24,
        size: 3 + Math.random() * 4,
        alpha: 0.7,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.2,
        color: smokeColor,
      });
    }

    if (slipAmount > 42 && skids.length < 420) {
      const rearX = kart.x - nfx * 8;
      const rearY = kart.y - nfy * 8;
      const prevRearX = prevX - nfx * 8;
      const prevRearY = prevY - nfy * 8;
      const skidColor =
        geom.def.surface === 'dirt'
          ? 'rgba(90, 52, 24, 0.28)'
          : geom.def.surface === 'ice'
            ? 'rgba(210, 235, 255, 0.35)'
            : 'rgba(35, 35, 40, 0.24)';
      skids.push({
        x1: prevRearX + nrx * 5,
        y1: prevRearY + nry * 5,
        x2: rearX + nrx * 5,
        y2: rearY + nry * 5,
        alpha: 0.35,
        color: skidColor,
      });
      skids.push({
        x1: prevRearX - nrx * 5,
        y1: prevRearY - nry * 5,
        x2: rearX - nrx * 5,
        y2: rearY - nry * 5,
        alpha: 0.35,
        color: skidColor,
      });
    }
  }

  // Track barrier containment (prevents ever getting stuck outside)
  const nearest = findNearestTrackPoint(geom, kart.x, kart.y);
  const maxOffset = geom.def.trackWidth * 0.5 - KART_RADIUS;
  if (nearest.distance > maxOffset) {
    const dx = kart.x - nearest.point.x;
    const dy = kart.y - nearest.point.y;
    const dist = nearest.distance || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    // Push cleanly back inside track boundary
    kart.x = nearest.point.x + nx * maxOffset;
    kart.y = nearest.point.y + ny * maxOffset;

    const vn = kart.vx * nx + kart.vy * ny;
    if (vn > 0) {
      kart.vx -= 1.35 * vn * nx;
      kart.vy -= 1.35 * vn * ny;
      kart.vx *= 0.82;
      kart.vy *= 0.82;
      if (vn > 45) {
        kart.hitFlashTimer = 0.12;
        callbacks.onWallHit?.(kart, Math.min(1, vn / 180));
        spawnSparkParticles(particles, kart.x + nx * KART_RADIUS, kart.y + ny * KART_RADIUS, 4);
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
        kart.vx *= Math.exp(-3.5 * dt);
        kart.vy *= Math.exp(-3.5 * dt);
        if (kart.zOffset === 0 && kart.speed > 75) {
          kart.vz = 58;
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
          kart.vx -= 1.4 * vn * nx;
          kart.vy -= 1.4 * vn * ny;
          kart.vx *= 0.84;
          kart.vy *= 0.84;
          if (Math.abs(vn) > 35) {
            callbacks.onWallHit?.(kart, Math.min(1, Math.abs(vn) / 160));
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
        kart.vx -= 1.4 * vn * nx;
        kart.vy -= 1.4 * vn * ny;
        kart.vx *= 0.8;
        kart.vy *= 0.8;
        if (Math.abs(vn) > 35) {
          kart.hitFlashTimer = 0.1;
          callbacks.onWallHit?.(kart, Math.min(1, Math.abs(vn) / 160));
          spawnSparkParticles(particles, obs.x + nx * obs.radius, obs.y + ny * obs.radius, 4);
        }
      }
    }
  }

  // Waypoint & Lap progression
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

  // Generous capture radius based on trackWidth so wide corners always register
  const captureRadius = geom.def.trackWidth * 0.92;
  if (dist < captureRadius) {
    const reachedIdx = kart.nextWaypoint;
    if (reachedIdx >= Math.floor(numWp * 0.45)) {
      kart.passedHalfway = true;
    }

    kart.nextWaypoint = (reachedIdx + 1) % numWp;

    // Crossing waypoint 0 after passing halfway completes a lap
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
          if (impact > 40) {
            a.hitFlashTimer = 0.08;
            b.hitFlashTimer = 0.08;
            callbacks.onKartHit?.(a, b, Math.min(1, impact / 180));
            spawnSparkParticles(particles, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 5);
          }
        }
      }
    }
  }
}

export function computeKartProgressScore(kart: KartState, geom: TrackGeometry): number {
  if (kart.finished) {
    // Finished karts rank above unfinished; earlier finishTimeMs = higher score
    return 1_000_000_000 - kart.finishTimeMs;
  }
  const numWp = geom.waypoints.length;
  // Waypoints completed in current lap (nextWaypoint === 0 means just before 0, i.e. 15/16)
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

function spawnSparkParticles(particles: Particle[], x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 40 + Math.random() * 85;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size: 2.2 + Math.random() * 2,
      alpha: 1,
      life: 0,
      maxLife: 0.18 + Math.random() * 0.12,
      color: i % 2 === 0 ? '#ffeaa7' : '#ffffff',
    });
  }
}

function spawnDustBurst(particles: Particle[], x: number, y: number): void {
  for (let i = 0; i < 6; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 25 + Math.random() * 45;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size: 4 + Math.random() * 3,
      alpha: 0.85,
      life: 0,
      maxLife: 0.3 + Math.random() * 0.15,
      color: 'rgba(186, 130, 78, 0.85)',
    });
  }
}
