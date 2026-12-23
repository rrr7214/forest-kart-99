import { KartState, TrackGeometry } from '../types';
import { KartControlInput, computeKartProgressScore } from './physics';

function normalizeAngle(a: number): number {
  let angle = a;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function computeCpuInput(
  kart: KartState,
  allKarts: KartState[],
  geom: TrackGeometry,
  dt: number,
  isQualifying = false,
): KartControlInput {
  const wps = geom.waypoints;
  const numWp = wps.length;

  const targetIdx = kart.nextWaypoint;
  const lookAheadIdx = (targetIdx + 1) % numWp;
  const wpA = wps[targetIdx];
  const wpB = wps[lookAheadIdx];

  const distToA = Math.hypot(wpA.x - kart.x, wpA.y - kart.y);
  const blend = Math.max(0, Math.min(0.42, (1 - distToA / 72) * 0.42));

  // Smoothly wander lateral line slightly in normal races; hold clean racing line in Qualifying!
  if (isQualifying) {
    kart.aiTargetOffset = 0;
  } else if (Math.random() < dt * 0.5) {
    const maxLat = geom.def.trackWidth * 0.24;
    kart.aiTargetOffset = (Math.random() * 2 - 1) * maxLat;
  }
  kart.aiLateralOffset += (kart.aiTargetOffset - kart.aiLateralOffset) * Math.min(1, dt * 1.4);

  const tx = wpA.x * (1 - blend) + wpB.x * blend;
  const ty = wpA.y * (1 - blend) + wpB.y * blend;

  const segDx = wpB.x - wpA.x;
  const segDy = wpB.y - wpA.y;
  const segLen = Math.hypot(segDx, segDy) || 1;
  const nx = -segDy / segLen;
  const ny = segDx / segLen;

  let aimX = tx + nx * kart.aiLateralOffset;
  let aimY = ty + ny * kart.aiLateralOffset;

  let throttle = 1.0;
  const fx = Math.cos(kart.heading);
  const fy = Math.sin(kart.heading);

  if (!isQualifying) {
    for (const other of allKarts) {
      if (other.id === kart.id) continue;
      const dx = other.x - kart.x;
      const dy = other.y - kart.y;
      const d = Math.hypot(dx, dy);
      if (d < 72 && d > 1) {
        const forwardDot = (dx / d) * fx + (dy / d) * fy;
        if (forwardDot > 0.55) {
          const sideCross = fx * dy - fy * dx;
          aimX += (sideCross >= 0 ? -ny : ny) * 44;
          aimY += (sideCross >= 0 ? nx : -nx) * 44;
          if (!kart.isPlayer) throttle = 0.84;
          break;
        }
      }
    }
  }

  // Player-friendly rubber-banding in Final Race; pure hot-lap skill in Qualifying!
  if (isQualifying) {
    kart.aiSkill = Math.min(1.03, kart.aiBaseSkill * 1.03);
  } else {
    const player = allKarts.find((k) => k.isPlayer && k.playerIndex === 0);
    if (player && !player.finished && !kart.finished) {
      const pScore = computeKartProgressScore(player, geom);
      const cScore = computeKartProgressScore(kart, geom);
      const diff = pScore - cScore; // >0 means player is ahead, <0 means CPU is ahead
      let targetSkill = kart.aiBaseSkill;
      if (diff < -2200) {
        // CPU is ahead of player: ease off smoothly
        const leadFactor = Math.min(1, (-diff - 2200) / 8000);
        targetSkill = Math.max(0.8, kart.aiBaseSkill - 0.06 - leadFactor * 0.07);
      } else if (diff > 7500) {
        // CPU is > half a lap behind: gentle catch-up without cheating past 1.0
        targetSkill = Math.min(1.0, kart.aiBaseSkill + 0.03);
      }
      kart.aiSkill += (targetSkill - kart.aiSkill) * Math.min(1, dt * 0.8);
    }
  }

  const desiredAngle = Math.atan2(aimY - kart.y, aimX - kart.x);
  const angleDiff = normalizeAngle(desiredAngle - kart.heading);

  const steerGain = kart.isPlayer ? 2.5 : 2.05;
  const steer = Math.max(-1, Math.min(1, angleDiff * steerGain));
  if (Math.abs(angleDiff) > 0.7 && kart.speed > 105) {
    throttle = kart.isPlayer ? 0.55 : 0.44;
  } else if (Math.abs(angleDiff) > 0.42 && kart.speed > 140) {
    throttle = kart.isPlayer ? 0.85 : 0.74;
  }

  return { throttle, steer };
}
