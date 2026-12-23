import { CharacterDef, KartState } from '../types';
import { CAMERA_PITCH_Y, worldToScreenY } from './tracks';

export function formatTimeMs(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(clamped / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const centis = Math.floor((clamped % 1000) / 10);
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const cc = String(centis).padStart(2, '0');
  return `${mm}:${ss}:${cc}`;
}

// 7-segment bitmask: [top, topRight, bottomRight, bottom, bottomLeft, topLeft, middle]
const SEG_MAP: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
};

export function drawSevenSegmentText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  digitW: number,
  digitH: number,
  color: string,
  dimColor = 'rgba(24, 255, 109, 0.11)',
): void {
  let curX = x;
  const t = Math.max(1.8, digitW * 0.2);
  const halfH = digitH * 0.5;

  ctx.save();
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ':') {
      ctx.fillStyle = color;
      ctx.fillRect(curX + t * 0.4, y + digitH * 0.26, t * 1.05, t * 1.05);
      ctx.fillRect(curX + t * 0.4, y + digitH * 0.66, t * 1.05, t * 1.05);
      curX += t * 2.1;
      continue;
    }
    if (ch === ' ') {
      curX += digitW * 0.7;
      continue;
    }

    const mask = SEG_MAP[ch] ?? [0, 0, 0, 0, 0, 0, 0];
    const segRects: [number, number, number, number][] = [
      [curX + t * 0.5, y, digitW - t, t], // top
      [curX + digitW - t, y + t * 0.5, t, halfH - t * 0.6], // topRight
      [curX + digitW - t, y + halfH + t * 0.1, t, halfH - t * 0.6], // bottomRight
      [curX + t * 0.5, y + digitH - t, digitW - t, t], // bottom
      [curX, y + halfH + t * 0.1, t, halfH - t * 0.6], // bottomLeft
      [curX, y + t * 0.5, t, halfH - t * 0.6], // topLeft
      [curX + t * 0.5, y + halfH - t * 0.5, digitW - t, t], // middle
    ];

    for (let s = 0; s < 7; s++) {
      const [rx, ry, rw, rh] = segRects[s];
      ctx.fillStyle = mask[s] ? color : dimColor;
      ctx.fillRect(rx, ry, rw, rh);
    }
    curX += digitW + t * 1.25;
  }
  ctx.restore();
}

export interface FaceDrawOptions {
  blink?: boolean;
  boosting?: boolean;
  dizzy?: boolean;
  withSteeringWheel?: boolean;
}

export function drawAnimalFace(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  cx: number,
  cy: number,
  r: number,
  lookDir = 0, // -1 (left) to +1 (right)
  opts?: FaceDrawOptions,
): void {
  const clampedLook = Math.max(-1, Math.min(1, lookDir));
  const shift = clampedLook * r * 0.28;
  ctx.save();
  ctx.translate(cx, cy);

  // Optional 3D bust shoulders & steering wheel (for HUD portrait like the classic game!)
  if (opts?.withSteeringWheel) {
    // Shoulders / racing suit
    const suitGrad = ctx.createLinearGradient(0, r * 0.6, 0, r * 1.35);
    suitGrad.addColorStop(0, char.kartColor);
    suitGrad.addColorStop(1, '#182026');
    ctx.fillStyle = suitGrad;
    ctx.beginPath();
    ctx.ellipse(0, r * 1.05, r * 0.85, r * 0.48, 0, Math.PI, 0);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#182026';
    ctx.stroke();
  }

  // Drop shadow behind head
  ctx.beginPath();
  ctx.ellipse(0, r * 0.08, r * 0.92, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fill();

  // Draw upright 3D ears (back ear shifts slightly opposite to front face for 3D parallax!)
  drawCharacterEars(ctx, char, r, shift, true);

  // 3D Spherical Head Base
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.9, r * 0.84, 0, 0, Math.PI * 2);
  const headGrad = ctx.createRadialGradient(-r * 0.28 + shift * 0.4, -r * 0.34, r * 0.08, 0, 0, r * 1.02);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(0.2, char.furColor);
  headGrad.addColorStop(1, char.earColor);
  ctx.fillStyle = char.id === 'white_rabbit' ? '#f5f7fb' : headGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.075);
  ctx.strokeStyle = '#182026';
  ctx.stroke();

  // Protruding 3D Muzzle Sphere (shifts strongly with lookDir for 3/4 depth!)
  const muzX = shift * 1.25;
  const muzY = r * 0.23;
  ctx.beginPath();
  ctx.ellipse(muzX, muzY, r * 0.48, r * 0.33, 0, 0, Math.PI * 2);
  const muzGrad = ctx.createRadialGradient(muzX - r * 0.1, muzY - r * 0.1, r * 0.04, muzX, muzY, r * 0.5);
  muzGrad.addColorStop(0, '#ffffff');
  muzGrad.addColorStop(
    1,
    char.id === 'brown_bear'
      ? '#d8b48e'
      : char.id === 'yellow_fox'
        ? '#f8e6b8'
        : char.id === 'blue_cat'
          ? '#d6ecff'
          : '#eceff4',
  );
  ctx.fillStyle = muzGrad;
  ctx.fill();

  // Rosy cheek blushes
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.5 + shift * 0.9, r * 0.15, r * 0.14, r * 0.085, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 107, 129, 0.36)';
    ctx.fill();
  }

  // Eyes
  const eyeY = -r * 0.12;
  for (const side of [-1, 1]) {
    // Perspective foreshortening on the far eye when turning head!
    const eyeScaleX = side * clampedLook < 0 ? 1 - Math.abs(clampedLook) * 0.22 : 1;
    const ex = side * r * 0.33 * eyeScaleX + shift * 1.02;
    if (opts?.dizzy) {
      ctx.strokeStyle = '#1e272e';
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * r * 0.12, eyeY - r * 0.1);
      ctx.lineTo(ex + side * r * 0.08, eyeY);
      ctx.lineTo(ex - side * r * 0.12, eyeY + r * 0.1);
      ctx.stroke();
    } else if (opts?.blink) {
      ctx.strokeStyle = '#1e272e';
      ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath();
      ctx.arc(ex, eyeY + r * 0.04, r * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      // White sclera + dark pupil + bright highlight (classic 90s 3D CGI animal look!)
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, r * 0.16 * eyeScaleX, r * 0.21, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(ex + shift * 0.08, eyeY + r * 0.01, r * 0.105 * eyeScaleX, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fillStyle = char.eyeColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex - r * 0.03, eyeY - r * 0.05, r * 0.048, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      if (opts?.boosting) {
        ctx.strokeStyle = '#182026';
        ctx.lineWidth = Math.max(1.4, r * 0.065);
        ctx.beginPath();
        ctx.moveTo(ex - side * r * 0.16, eyeY - r * 0.24);
        ctx.lineTo(ex + side * r * 0.12, eyeY - r * 0.15);
        ctx.stroke();
      }
    }
  }

  // 3D Glossy Nose Button
  const noseX = shift * 1.42;
  const noseY = r * 0.14;
  ctx.beginPath();
  ctx.ellipse(noseX, noseY, r * 0.14, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = char.id === 'white_rabbit' ? '#ff6b81' : '#181c22';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(noseX - r * 0.04, noseY - r * 0.03, r * 0.038, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill();

  // Smile
  ctx.beginPath();
  ctx.arc(shift * 1.28, r * 0.25, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = Math.max(1.3, r * 0.06);
  ctx.strokeStyle = '#2d3436';
  ctx.stroke();

  // Steering wheel in foreground of HUD portrait (rotates as you steer!)
  if (opts?.withSteeringWheel) {
    ctx.save();
    ctx.translate(shift * 0.45, r * 1.02);
    ctx.rotate(clampedLook * 0.48);
    ctx.lineWidth = r * 0.16;
    ctx.strokeStyle = '#222831';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.56, r * 0.34, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    // Paws holding wheel
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.5, -r * 0.08, r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#182026';
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawCharacterEars(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  r: number,
  shift: number,
  showInner: boolean,
): void {
  const earParallax = -shift * 0.25;
  if (char.id === 'blue_cat' || char.id === 'yellow_fox') {
    const tall = char.id === 'yellow_fox' ? 1.18 : 1.08;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.74 + earParallax, -r * 0.32);
      ctx.lineTo(side * r * 0.94 + earParallax * 1.2, -r * tall);
      ctx.lineTo(side * r * 0.18 + earParallax, -r * 0.76);
      ctx.closePath();
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.3, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      if (showInner) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.64 + earParallax, -r * 0.46);
        ctx.lineTo(side * r * 0.8 + earParallax * 1.2, -r * (tall - 0.18));
        ctx.lineTo(side * r * 0.32 + earParallax, -r * 0.71);
        ctx.closePath();
        ctx.fillStyle = char.id === 'yellow_fox' ? '#2d3436' : '#ff9ff3';
        ctx.fill();
      }
    }
  } else if (char.id === 'brown_bear') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.68 + earParallax, -r * 0.68, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.3, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();
      if (showInner) {
        ctx.beginPath();
        ctx.arc(side * r * 0.68 + earParallax, -r * 0.68, r * 0.18, 0, Math.PI * 2);
        ctx.fillStyle = '#d7b38c';
        ctx.fill();
      }
    }
  } else if (char.id === 'white_rabbit') {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.36 + earParallax, -r * 0.72);
      ctx.rotate(side * 0.15);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.38, r * 0.24, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.3, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();
      if (showInner) {
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.35, r * 0.12, r * 0.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = char.earColor;
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    // Cream mouse: large round ears (like the mouse in the screenshot!)
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.76 + earParallax, -r * 0.64, r * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.3, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();
      if (showInner) {
        ctx.beginPath();
        ctx.arc(side * r * 0.76 + earParallax, -r * 0.64, r * 0.31, 0, Math.PI * 2);
        ctx.fillStyle = '#ff6b81';
        ctx.fill();
      }
    }
  }
}

/**
 * Draw upright 360-degree 3D animal driver head in oblique view!
 * Always stands upright (-Y), smoothly rotating between front, 3/4 side, side profile, and rear head!
 */
function drawDriverHead3D(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  sx: number,
  sy: number,
  r: number,
  headYaw: number,
  hitFlash: boolean,
): void {
  const fx = Math.cos(headYaw); // +1 right, -1 left
  const fy = Math.sin(headYaw); // +1 toward camera (down), -1 away from camera (up)
  const facingFront = fy >= -0.15;

  ctx.save();
  ctx.translate(sx, sy);

  // If facing mostly toward camera, ears are behind head; if facing away, ears are on top/behind
  if (facingFront) {
    drawCharacterEars(ctx, char, r, fx * r * 0.24, true);
  }

  // Protruding snout in 3/4 side or rear-3/4 profile (drawn BEFORE cranium if fy < 0 so cranium overlaps snout!)
  const drawMuzzle = () => {
    const muzX = fx * r * 0.62;
    const muzY = r * 0.16 + fy * r * 0.14;
    ctx.beginPath();
    ctx.ellipse(muzX, muzY, r * 0.42, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle =
      char.id === 'brown_bear'
        ? '#d8b48e'
        : char.id === 'yellow_fox'
          ? '#fff3d1'
          : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#182026';
    ctx.stroke();

    // Nose tip
    ctx.beginPath();
    ctx.arc(muzX + fx * r * 0.24, muzY - r * 0.04, r * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = char.id === 'white_rabbit' ? '#ff6b81' : '#181c22';
    ctx.fill();
  };

  if (!facingFront && Math.abs(fx) > 0.32) {
    drawMuzzle();
  }

  // 3D Cranium sphere
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.88, r * 0.84, 0, 0, Math.PI * 2);
  if (hitFlash) {
    ctx.fillStyle = '#ffffff';
  } else {
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, char.furColor);
    grad.addColorStop(1, char.earColor);
    ctx.fillStyle = char.id === 'white_rabbit' ? '#f5f7fb' : grad;
  }
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#182026';
  ctx.stroke();

  if (facingFront) {
    drawMuzzle();

    // Visible eyes on front / 3/4 front hemisphere
    for (const side of [-1, 1]) {
      // Eye normal angle relative to headYaw
      const eyeWorldX = fx * 0.75 - side * fy * 0.48;
      const eyeDepth = fy * 0.75 + side * fx * 0.48;
      if (eyeDepth > -0.1) {
        const ex = eyeWorldX * r * 0.56;
        const ey = -r * 0.1 + fy * r * 0.08;
        ctx.beginPath();
        ctx.ellipse(ex, ey, r * 0.15, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + fx * r * 0.04, ey, r * 0.095, 0, Math.PI * 2);
        ctx.fillStyle = char.eyeColor;
        ctx.fill();
      }
    }
  } else {
    // Facing away from camera: draw ears on back/top of head (inner ear hidden!)
    drawCharacterEars(ctx, char, r, fx * r * 0.2, false);
  }

  ctx.restore();
}

/**
 * Draw an upright 3D cylindrical wheel in oblique perspective with golden/yellow hubcap!
 */
function drawWheel3D(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  radius: number,
  width: number,
  wheelYaw: number,
  spinPhase: number,
): void {
  const cosY = Math.cos(wheelYaw);
  const sinY = Math.sin(wheelYaw);
  // Axle direction in world ground plane is (-sinY, cosY)
  const axleScreenX = -sinY * (width * 0.5);
  const axleScreenY = cosY * (width * 0.5) * CAMERA_PITCH_Y;

  // Horizontal radius of a vertical disk facing along (-sinY, cosY)
  const diskRx = Math.max(1.8, radius * Math.abs(cosY));
  const diskRy = radius;

  ctx.save();
  // Dark rubber tire body (connect inner & outer disk faces)
  ctx.fillStyle = '#181c22';
  ctx.strokeStyle = '#0d1014';
  ctx.lineWidth = 1.2;

  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sx + axleScreenX * side, sy + axleScreenY * side, diskRx + 1.1, diskRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Center tire tread bridge
  ctx.beginPath();
  ctx.ellipse(sx, sy, diskRx + Math.abs(axleScreenX) + 0.8, diskRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#222830';
  ctx.fill();
  ctx.stroke();

  // Outer visible face (whichever side of the axle points more toward camera/viewer!)
  const camSide = cosY >= 0 ? 1 : -1;
  const hubX = sx + axleScreenX * camSide * 0.85;
  const hubY = sy + axleScreenY * camSide * 0.85;

  if (diskRx > 2.3) {
    // Bright gold/yellow wheel rim (signature look from 90s 3/4 kart games!)
    ctx.beginPath();
    ctx.ellipse(hubX, hubY, diskRx * 0.58, diskRy * 0.58, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f6b93b';
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = '#181c22';
    ctx.stroke();

    // Spinning spoke dot
    const spokeA = spinPhase * 2.2;
    ctx.beginPath();
    ctx.arc(
      hubX + Math.cos(spokeA) * diskRx * 0.25,
      hubY + Math.sin(spokeA) * diskRy * 0.25,
      1.1,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = '#fff200';
    ctx.fill();
  }
  ctx.restore();
}

/**
 * True 2.5D Oblique / Quarter-View Kart Renderer!
 * Transforms 3D kart geometry (lx, ly, lz) into oblique screen coordinates with back-to-front depth sorting.
 */
export function drawKart(
  ctx: CanvasRenderingContext2D,
  kart: KartState,
  showPlayerTag: boolean,
  customScale = 1,
): void {
  const sx0 = kart.x;
  const groundSy = worldToScreenY(kart.y, 0);
  const sy0 = worldToScreenY(kart.y, kart.zOffset * 0.85);

  const cosH = Math.cos(kart.heading);
  const sinH = Math.sin(kart.heading);

  const proj = (lx: number, ly: number, lz: number) => {
    const lzRoll = lz - ly * kart.bodyRoll * 0.16;
    const wx = (lx * cosH - ly * sinH) * customScale;
    const wy = (lx * sinH + ly * cosH) * customScale;
    return {
      x: sx0 + wx,
      y: sy0 + wy * CAMERA_PITCH_Y - lzRoll * customScale,
      depth: wy,
    };
  };

  // 1. Drift charge glow ellipse on ground plane
  if (kart.driftCharge >= 0.45) {
    const isSuper = kart.driftCharge >= 1.1;
    ctx.save();
    ctx.translate(sx0, groundSy + 1);
    ctx.scale(1, CAMERA_PITCH_Y);
    ctx.rotate(kart.heading);
    ctx.beginPath();
    ctx.ellipse(-3 * customScale, 0, 19 * customScale, 15 * customScale, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isSuper ? 'rgba(255, 184, 0, 0.82)' : 'rgba(0, 228, 255, 0.72)';
    ctx.lineWidth = (isSuper ? 3.2 : 2.4) * customScale;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Foreshortened ground shadow ellipse (flat on tilted ground plane!)
  const shadowScale = Math.max(0.72, 1 - kart.zOffset * 0.008) * customScale;
  ctx.save();
  ctx.translate(sx0 + 3 * customScale, groundSy + 4 * customScale);
  ctx.scale(1, CAMERA_PITCH_Y);
  ctx.rotate(kart.heading);
  ctx.beginPath();
  ctx.ellipse(0, 0, 17.5 * shadowScale, 13.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fill();
  ctx.restore();

  // 3. Prepare 4 wheels in 3D space and split into FAR wheels (behind chassis) and NEAR wheels (in front of chassis)
  const steerYaw = kart.heading + kart.steerInput * 0.42;
  const wheelDefs = [
    { lx: 9.5, ly: -10.8, r: 5.0, w: 4.4, yaw: steerYaw },
    { lx: 9.5, ly: 10.8, r: 5.0, w: 4.4, yaw: steerYaw },
    { lx: -9.5, ly: -11.6, r: 6.0, w: 5.2, yaw: kart.heading },
    { lx: -9.5, ly: 11.6, r: 6.0, w: 5.2, yaw: kart.heading },
  ].map((wd) => {
    const p = proj(wd.lx, wd.ly, wd.r * 0.9);
    return { ...wd, p };
  });

  const farWheels = wheelDefs.filter((w) => w.p.depth < 0).sort((a, b) => a.p.depth - b.p.depth);
  const nearWheels = wheelDefs.filter((w) => w.p.depth >= 0).sort((a, b) => a.p.depth - b.p.depth);

  for (const w of farWheels) {
    drawWheel3D(ctx, w.p.x, w.p.y, w.r * customScale, w.w * customScale, w.yaw, kart.wheelSpin);
  }

  // 4. Extruded 3D Kart Chassis Deck (lz = 2.2 bottom -> lz = 7.2 top)
  const hullPts: [number, number][] = [
    [15.5, -4.5],
    [15.5, 4.5],
    [7.5, 9.2],
    [-12.5, 9.8],
    [-14.5, 0],
    [-12.5, -9.8],
    [7.5, -9.2],
  ];
  const botPoly = hullPts.map(([lx, ly]) => proj(lx, ly, 2.2));
  const topPoly = hullPts.map(([lx, ly]) => proj(lx, ly, 7.2));

  // Side skirt walls of 3D chassis
  ctx.fillStyle = kart.hitFlashTimer > 0 ? '#dfe6e9' : '#1e272e';
  ctx.strokeStyle = '#101418';
  ctx.lineWidth = 1.1 * customScale;
  for (let i = 0; i < hullPts.length; i++) {
    const next = (i + 1) % hullPts.length;
    // Draw side wall quad if either vertex is on the camera-facing side
    if (botPoly[i].y > topPoly[i].y) {
      ctx.beginPath();
      ctx.moveTo(topPoly[i].x, topPoly[i].y);
      ctx.lineTo(topPoly[next].x, topPoly[next].y);
      ctx.lineTo(botPoly[next].x, botPoly[next].y);
      ctx.lineTo(botPoly[i].x, botPoly[i].y);
      ctx.closePath();
      ctx.fillStyle = kart.hitFlashTimer > 0 ? '#ffffff' : kart.character.kartColor;
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fill();
      ctx.stroke();
    }
  }

  // Top Deck of Chassis
  ctx.beginPath();
  ctx.moveTo(topPoly[0].x, topPoly[0].y);
  for (let i = 1; i < topPoly.length; i++) {
    ctx.lineTo(topPoly[i].x, topPoly[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = kart.hitFlashTimer > 0 ? '#ffffff' : kart.character.kartColor;
  ctx.fill();
  ctx.lineWidth = 1.4 * customScale;
  ctx.strokeStyle = '#14181c';
  ctx.stroke();

  // Front nose accent cowl
  const nosePoly = [
    proj(15, -3.5, 7.5),
    proj(15, 3.5, 7.5),
    proj(4, 4.5, 8.2),
    proj(4, -4.5, 8.2),
  ];
  ctx.beginPath();
  ctx.moveTo(nosePoly[0].x, nosePoly[0].y);
  for (let i = 1; i < nosePoly.length; i++) ctx.lineTo(nosePoly[i].x, nosePoly[i].y);
  ctx.closePath();
  ctx.fillStyle = kart.character.kartAccent;
  ctx.fill();

  // 5. Depth-sorted Upper Structures: Rear Engine/Pipes, Black Bucket Seat, Driver Torso+Head, Steering Column!
  interface UpperPart {
    depth: number;
    draw: () => void;
  }
  const upperParts: UpperPart[] = [];

  // Part A: Rear Engine Block & Exhaust Pipes + Boost Flame
  const enginePos = proj(-11.5, 0, 10.5);
  upperParts.push({
    depth: enginePos.depth,
    draw: () => {
      ctx.fillStyle = '#2d3436';
      ctx.strokeStyle = '#111518';
      ctx.lineWidth = 1.2 * customScale;
      drawRoundRect(
        ctx,
        enginePos.x - 5.5 * customScale,
        enginePos.y - 3.5 * customScale,
        11 * customScale,
        7 * customScale,
        2 * customScale,
      );
      ctx.fill();
      ctx.stroke();

      // Twin chrome pipes
      for (const side of [-4.2, 4.2]) {
        const pipeTip = proj(-15.5, side, 9.5);
        ctx.beginPath();
        ctx.arc(pipeTip.x, pipeTip.y, 2.1 * customScale, 0, Math.PI * 2);
        ctx.fillStyle = '#dfe6e9';
        ctx.fill();
        ctx.stroke();

        if (kart.boostTimer > 0 || kart.throttleAmount > 0.75) {
          const isBoost = kart.boostTimer > 0;
          const fLen = (isBoost ? 10 + Math.random() * 6 : 4 + Math.random() * 2) * customScale;
          const flameEnd = proj(-15.5 - fLen / customScale, side, 9.5);
          ctx.beginPath();
          ctx.moveTo(pipeTip.x, pipeTip.y - 1.8 * customScale);
          ctx.lineTo(flameEnd.x, flameEnd.y);
          ctx.lineTo(pipeTip.x, pipeTip.y + 1.8 * customScale);
          ctx.closePath();
          ctx.fillStyle = isBoost
            ? kart.boostStrength > 1.22
              ? '#ff9f1a'
              : '#48dbfb'
            : '#ff793f';
          ctx.fill();
        }
      }

      // Bright Red Twin Brake Lamps when braking!
      if (kart.isBraking || kart.throttleAmount < -0.2) {
        ctx.save();
        ctx.fillStyle = '#ff2424';
        ctx.shadowColor = '#ff2424';
        ctx.shadowBlur = 9 * customScale;
        for (const side of [-6.2, 6.2]) {
          const lamp = proj(-13.4, side, 8.2);
          ctx.beginPath();
          ctx.arc(lamp.x, lamp.y, 2.4 * customScale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    },
  });

  // Part B: Iconic High-Back Black Bucket Seat
  const seatPos = proj(-6.2, 0, 12.5);
  upperParts.push({
    depth: seatPos.depth,
    draw: () => {
      const sL = proj(-5.8, -5.8, 7.5);
      const sR = proj(-5.8, 5.8, 7.5);
      const sTL = proj(-7.2, -5.2, 16.5);
      const sTR = proj(-7.2, 5.2, 16.5);
      ctx.beginPath();
      ctx.moveTo(sL.x, sL.y);
      ctx.lineTo(sR.x, sR.y);
      ctx.lineTo(sTR.x, sTR.y);
      ctx.lineTo(sTL.x, sTL.y);
      ctx.closePath();
      ctx.fillStyle = '#191d24';
      ctx.fill();
      ctx.lineWidth = 1.3 * customScale;
      ctx.strokeStyle = '#0a0c0e';
      ctx.stroke();
    },
  });

  // Part C: Steering Column & Wheel
  const steerPos = proj(6.2, 0, 12.5);
  upperParts.push({
    depth: steerPos.depth,
    draw: () => {
      const base = proj(7.8, 0, 7.5);
      ctx.strokeStyle = '#2d3436';
      ctx.lineWidth = 2.4 * customScale;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(steerPos.x, steerPos.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(steerPos.x, steerPos.y, 3.8 * customScale, 2.6 * customScale, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#181c22';
      ctx.lineWidth = 1.8 * customScale;
      ctx.stroke();
    },
  });

  // Part D: Upright Sitting Animal Driver (Torso + Arms + 3D Head!)
  const driverTorso = proj(-1.2, 0, 11.5);
  const driverHead = proj(-1.6, 0, 20.5);
  upperParts.push({
    depth: driverTorso.depth,
    draw: () => {
      // Upright torso / racing suit
      ctx.beginPath();
      ctx.ellipse(
        driverTorso.x,
        driverTorso.y,
        5.8 * customScale,
        6.5 * customScale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = kart.character.kartAccent;
      ctx.fill();
      ctx.lineWidth = 1.3 * customScale;
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      // Arms reaching toward steering wheel
      ctx.strokeStyle = kart.character.furColor;
      ctx.lineWidth = 2.6 * customScale;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const shoulder = proj(-1.0, side * 4.5, 13.5);
        const hand = proj(5.4, side * 3.0, 12.8);
        ctx.beginPath();
        ctx.moveTo(shoulder.x, shoulder.y);
        ctx.lineTo(hand.x, hand.y);
        ctx.stroke();
      }

      // Upright 3D Animal Head!
      const headYaw = kart.heading + kart.steerInput * 0.38;
      drawDriverHead3D(
        ctx,
        kart.character,
        driverHead.x,
        driverHead.y,
        8.2 * customScale,
        headYaw,
        kart.hitFlashTimer > 0,
      );
    },
  });

  upperParts.sort((a, b) => a.depth - b.depth);
  for (const part of upperParts) {
    part.draw();
  }

  // 6. Near Wheels (occlude chassis cleanly in foreground!)
  for (const w of nearWheels) {
    drawWheel3D(ctx, w.p.x, w.p.y, w.r * customScale, w.w * customScale, w.yaw, kart.wheelSpin);
  }

  // 7. Retro 1P / 2P Marker (`1P` text + downward pink/red triangle pointer right above driver!)
  if (showPlayerTag && kart.isPlayer) {
    const tag = kart.playerIndex === 0 ? '1P' : '2P';
    const fillCol = kart.playerIndex === 0 ? '#ff3f6c' : '#18dcff';
    const strokeCol = kart.playerIndex === 0 ? '#3c1e70' : '#0c2461';
    const tx = driverHead.x;
    const ty = driverHead.y - 14 * customScale;

    ctx.save();
    // Downward pointer triangle ▼
    ctx.beginPath();
    ctx.moveTo(tx - 6.5, ty - 4);
    ctx.lineTo(tx + 6.5, ty - 4);
    ctx.lineTo(tx, ty + 4);
    ctx.closePath();
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = strokeCol;
    ctx.stroke();

    // Bold "1P" label above triangle
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = strokeCol;
    ctx.strokeText(tag, tx, ty - 5);
    ctx.fillStyle = '#ff9ff3';
    if (kart.playerIndex === 1) ctx.fillStyle = '#7efff5';
    ctx.fillText(tag, tx, ty - 5);
    ctx.restore();
  }

  // 8. Bold Arcade Yellow Rank Popup (`1位`〜`5位`) when crossing control line!
  if (kart.rankPopupTimer > 0) {
    const lift = (1.3 - kart.rankPopupTimer) * 14;
    const alpha = Math.min(1, kart.rankPopupTimer * 2.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'italic 900 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = `${kart.rankPopupValue}位`;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#181c22';
    ctx.strokeText(text, driverHead.x - 16, driverHead.y - 18 - lift);
    ctx.fillStyle = '#fff200';
    ctx.fillText(text, driverHead.x - 16, driverHead.y - 18 - lift);
    ctx.restore();
  }
}

export function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
