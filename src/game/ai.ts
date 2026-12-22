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
): KartControlInput {
  const wps = geom.waypoints;
  const numWp = wps.length;

  // Look ahead slightly to smooth cornering
  const targetIdx = kart.nextWaypoint;
  const lookAheadIdx = (targetIdx + 1) % numWp;
  const wpA = wps[targetIdx];
  const wpB = wps[lookAheadIdx];

  const distToA = Math.hypot(wpA.x - kart.x, wpA.y - kart.y);
  const blend = Math.max(0, Math.min(0.45, (1 - distToA / 65) * 0.45));

  // Smoothly drift lateral offset over time
  if (Math.random() < dt * 0.55) {
    const maxLat = geom.def.trackWidth * 0.24;
    kart.aiTargetOffset = (Math.random() * 2 - 1) * maxLat;
  }
  kart.aiLateralOffset += (kart.aiTargetOffset - kart.aiLateralOffset) * Math.min(1, dt * 1.5);

  const tx = wpA.x * (1 - blend) + wpB.x * blend;
  const ty = wpA.y * (1 - blend) + wpB.y * blend;

  // Direction vector for lateral offset
  const segDx = wpB.x - wpA.x;
  const segDy = wpB.y - wpA.y;
  const segLen = Math.hypot(segDx, segDy) || 1;
  const nx = -segDy / segLen;
  const ny = segDx / segLen;

  let aimX = tx + nx * kart.aiLateralOffset;
  let aimY = ty + ny * kart.aiLateralOffset;

  // Gentle avoidance if another kart is directly ahead
  let throttle = 1.0;
  const fx = Math.cos(kart.heading);
  const fy = Math.sin(kart.heading);

  for (const other of allKarts) {
    if (other.id === kart.id) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    const d = Math.hypot(dx, dy);
    if (d < 46 && d > 1) {
      const forwardDot = (dx / d) * fx + (dy / d) * fy;
      if (forwardDot > 0.65) {
        // Steer around the kart ahead
        const sideCross = fx * dy - fy * dx;
        aimX += (sideCross >= 0 ? -ny : ny) * 26;
        aimY += (sideCross >= 0 ? nx : -nx) * 26;
        throttle = 0.88;
        break;
      }
    }
  }

  // Mild rubber-banding relative to 1P
  const player = allKarts.find((k) => k.isPlayer && k.playerIndex === 0);
  if (player && !player.finished && !kart.finished) {
    const pScore = computeKartProgressScore(player, geom);
    const cScore = computeKartProgressScore(kart, geom);
    const diff = pScore - cScore;
    if (diff > 35000) {
      // CPU is noticeably behind: slight boost
      kart.aiSkill = Math.min(1.06, kart.aiSkill + dt * 0.12);
    } else if (diff < -45000) {
      // CPU is far ahead: ease off slightly
      kart.aiSkill = Math.max(0.91, kart.aiSkill - dt * 0.12);
    } else {
      kart.aiSkill += (0.98 - kart.aiSkill) * Math.min(1, dt * 0.25);
    }
  }

  const desiredAngle = Math.atan2(aimY - kart.y, aimX - kart.x);
  const angleDiff = normalizeAngle(desiredAngle - kart.heading);

  const steer = Math.max(-1, Math.min(1, angleDiff * 2.5));
  if (Math.abs(angleDiff) > 0.75 && kart.speed > 105) {
    throttle = 0.42;
  }

  return { throttle, steer };
}
