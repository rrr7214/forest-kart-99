import { CharacterDef, KartState } from '../types';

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

export interface FaceDrawOptions {
  blink?: boolean;
  boosting?: boolean;
  dizzy?: boolean;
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
  const shift = Math.max(-1, Math.min(1, lookDir)) * r * 0.25;
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow behind head for 3D pop
  ctx.beginPath();
  ctx.ellipse(0, r * 0.1, r * 0.94, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fill();

  // Ears behind head
  if (char.id === 'blue_cat') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.72 + shift * 0.3, -r * 0.35);
      ctx.lineTo(side * r * 0.92 + shift * 0.42, -r * 1.1);
      ctx.lineTo(side * r * 0.2 + shift * 0.3, -r * 0.78);
      ctx.closePath();
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(side * r * 0.64 + shift * 0.3, -r * 0.48);
      ctx.lineTo(side * r * 0.79 + shift * 0.4, -r * 0.92);
      ctx.lineTo(side * r * 0.32 + shift * 0.3, -r * 0.72);
      ctx.closePath();
      ctx.fillStyle = '#ff9ff3';
      ctx.fill();
    }
  } else if (char.id === 'yellow_fox') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.78 + shift * 0.3, -r * 0.3);
      ctx.lineTo(side * r * 0.96 + shift * 0.45, -r * 1.16);
      ctx.lineTo(side * r * 0.16 + shift * 0.3, -r * 0.78);
      ctx.closePath();
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(side * r * 0.66 + shift * 0.3, -r * 0.46);
      ctx.lineTo(side * r * 0.83 + shift * 0.4, -r * 0.96);
      ctx.lineTo(side * r * 0.3 + shift * 0.3, -r * 0.72);
      ctx.closePath();
      ctx.fillStyle = '#2d3436';
      ctx.fill();
    }
  } else if (char.id === 'brown_bear') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.68 + shift * 0.3, -r * 0.68, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(side * r * 0.68 + shift * 0.3, -r * 0.68, r * 0.19, 0, Math.PI * 2);
      ctx.fillStyle = '#d7b38c';
      ctx.fill();
    }
  } else if (char.id === 'white_rabbit') {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.38 + shift * 0.3, -r * 0.72);
      ctx.rotate(side * 0.14 + lookDir * 0.06);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.37, r * 0.25, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, -r * 0.34, r * 0.13, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = char.earColor;
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Cream mouse: large round ears
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.75 + shift * 0.25, -r * 0.66, r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(side * r * 0.75 + shift * 0.25, -r * 0.66, r * 0.27, 0, Math.PI * 2);
      ctx.fillStyle = char.earColor;
      ctx.fill();
    }
  }

  // Head base with subtle 3D radial shading
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.92, r * 0.86, 0, 0, Math.PI * 2);
  const headGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.1, 0, 0, r * 1.0);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(0.22, char.furColor);
  headGrad.addColorStop(1, char.earColor);
  ctx.fillStyle = char.id === 'white_rabbit' ? '#f8f9fc' : headGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.075);
  ctx.strokeStyle = '#182026';
  ctx.stroke();

  // Cute racing headband / goggles resting on forehead (when r >= 18)
  if (r >= 16) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.91, r * 0.85, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = '#2d3436';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.88, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Twin goggle lenses on forehead
    for (const side of [-1, 1]) {
      const gx = side * r * 0.3 + shift * 0.65;
      const gy = -r * 0.56;
      ctx.beginPath();
      ctx.ellipse(gx, gy, r * 0.22, r * 0.15, side * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = char.kartColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#dfe6e9';
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(gx - r * 0.04, gy - r * 0.03, r * 0.12, r * 0.07, side * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fill();
    }
    ctx.restore();
  }

  // Muzzle / cheeks
  ctx.beginPath();
  ctx.ellipse(shift, r * 0.25, r * 0.5, r * 0.33, 0, 0, Math.PI * 2);
  ctx.fillStyle =
    char.id === 'brown_bear'
      ? '#e2c29d'
      : char.id === 'yellow_fox'
        ? '#fff7df'
        : char.id === 'blue_cat'
          ? '#e8f4ff'
          : '#ffffff';
  ctx.fill();

  // Rosy cheek blushes
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.52 + shift * 0.85, r * 0.14, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 107, 129, 0.38)';
    ctx.fill();
  }

  // Eyes
  const eyeY = -r * 0.1;
  for (const side of [-1, 1]) {
    const ex = side * r * 0.34 + shift * 0.95;
    if (opts?.dizzy) {
      // > < wince eyes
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
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, r * 0.135, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fillStyle = char.eyeColor;
      ctx.fill();
      // Primary & secondary eye sparkles
      ctx.beginPath();
      ctx.arc(ex - r * 0.04, eyeY - r * 0.06, r * 0.052, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + r * 0.04, eyeY + r * 0.06, r * 0.025, 0, Math.PI * 2);
      ctx.fill();

      if (opts?.boosting) {
        // Determined racing eyebrows
        ctx.strokeStyle = '#1e272e';
        ctx.lineWidth = Math.max(1.4, r * 0.065);
        ctx.beginPath();
        ctx.moveTo(ex - side * r * 0.16, eyeY - r * 0.22);
        ctx.lineTo(ex + side * r * 0.12, eyeY - r * 0.14);
        ctx.stroke();
      }
    }
  }

  // Nose
  ctx.beginPath();
  ctx.ellipse(shift * 1.15, r * 0.15, r * 0.13, r * 0.09, 0, 0, Math.PI * 2);
  ctx.fillStyle = char.id === 'white_rabbit' ? '#ff7675' : '#222831';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(shift * 1.15 - r * 0.04, r * 0.13, r * 0.032, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();

  // Smile / open happy mouth when boosting
  if (opts?.boosting) {
    ctx.beginPath();
    ctx.arc(shift * 1.1, r * 0.25, r * 0.16, 0, Math.PI);
    ctx.fillStyle = '#e84118';
    ctx.fill();
    ctx.lineWidth = Math.max(1.1, r * 0.05);
    ctx.strokeStyle = '#2d3436';
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(shift * 1.1, r * 0.24, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = Math.max(1.3, r * 0.06);
    ctx.strokeStyle = '#2d3436';
    ctx.stroke();
  }

  // Whiskers
  if (char.id === 'blue_cat' || char.id === 'cream_mouse') {
    ctx.lineWidth = Math.max(1, r * 0.042);
    ctx.strokeStyle = '#2d3436';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.44 + shift * 0.7, r * 0.18);
      ctx.lineTo(side * r * 0.86 + shift * 0.5, r * 0.12);
      ctx.moveTo(side * r * 0.44 + shift * 0.7, r * 0.28);
      ctx.lineTo(side * r * 0.85 + shift * 0.5, r * 0.33);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spinPhase: number,
): void {
  ctx.fillStyle = '#191d22';
  drawRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, 1.8);
  ctx.fill();

  // Animated tread highlight bands
  ctx.fillStyle = '#3d4652';
  const offset = ((spinPhase % 1) + 1) % 1;
  const tx = -w * 0.35 + offset * (w * 0.5);
  ctx.fillRect(tx, -h * 0.38, 1.6, h * 0.76);

  ctx.strokeStyle = '#0e1114';
  ctx.lineWidth = 0.9;
  drawRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, 1.8);
  ctx.stroke();
}

export function drawKart(
  ctx: CanvasRenderingContext2D,
  kart: KartState,
  showPlayerTag: boolean,
): void {
  const bounceY = -kart.zOffset * 0.7;
  const shadowScale = Math.max(0.75, 1 - kart.zOffset * 0.008);

  // Drift charge aura ring beneath rear of kart
  if (kart.driftCharge >= 0.45) {
    const isSuper = kart.driftCharge >= 1.1;
    ctx.save();
    ctx.translate(kart.x, kart.y + 2);
    ctx.rotate(kart.heading);
    ctx.beginPath();
    ctx.ellipse(-4, 0, 17, 13, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isSuper ? 'rgba(255, 168, 1, 0.75)' : 'rgba(0, 216, 214, 0.65)';
    ctx.lineWidth = isSuper ? 3 : 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  ctx.save();
  ctx.translate(kart.x + 3.5, kart.y + 5.5);
  ctx.rotate(kart.heading);
  ctx.scale(shadowScale, shadowScale);
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 11.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fill();
  ctx.restore();

  // Kart body with cornering roll lean
  ctx.save();
  ctx.translate(kart.x, kart.y + bounceY);
  ctx.rotate(kart.heading);
  const rollShift = kart.bodyRoll * 1.6;
  ctx.translate(0, rollShift * 0.4);

  // Twin Chrome Exhaust Pipes at rear
  ctx.fillStyle = '#95a5a6';
  ctx.strokeStyle = '#2d3436';
  ctx.lineWidth = 1;
  for (const ey of [-4.2, 4.2]) {
    ctx.fillRect(-15.5, ey - 1.6, 4.5, 3.2);
    ctx.strokeRect(-15.5, ey - 1.6, 4.5, 3.2);

    // Live exhaust flame cone on boost or full throttle
    if (kart.boostTimer > 0 || kart.throttleAmount > 0.75) {
      const isBoost = kart.boostTimer > 0;
      const flameLen = isBoost ? 9 + Math.random() * 6 : 3.5 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(-15.5, ey - 1.5);
      ctx.lineTo(-15.5 - flameLen, ey);
      ctx.lineTo(-15.5, ey + 1.5);
      ctx.closePath();
      ctx.fillStyle = isBoost
        ? kart.boostStrength > 1.22
          ? '#ff9f1a'
          : '#48dbfb'
        : '#ff793f';
      ctx.fill();
    }
  }

  // Rear tires
  ctx.save();
  ctx.translate(-9.5, -10.2);
  drawWheel(ctx, 8.6, 5.2, kart.wheelSpin);
  ctx.restore();

  ctx.save();
  ctx.translate(-9.5, 10.2);
  drawWheel(ctx, 8.6, 5.2, kart.wheelSpin);
  ctx.restore();

  // Front tires (turn visually with steerInput)
  const wheelSteer = Math.max(-0.48, Math.min(0.48, kart.steerInput * 0.42));
  for (const wy of [-9.4, 9.4]) {
    ctx.save();
    ctx.translate(8.2, wy);
    ctx.rotate(wheelSteer);
    drawWheel(ctx, 7.4, 4.6, kart.wheelSpin);
    ctx.restore();
  }

  // Side pods (3D depth)
  ctx.fillStyle = '#2d3436';
  drawRoundRect(ctx, -6, -9.8, 10, 19.6, 3);
  ctx.fill();

  // Main Chassis with glossy metallic gradient
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.quadraticCurveTo(13, -6.5, 7.5, -8.2);
  ctx.lineTo(-11, -8.8);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-11, 8.8);
  ctx.lineTo(7.5, 8.2);
  ctx.quadraticCurveTo(13, 6.5, 15, 0);
  ctx.closePath();

  if (kart.hitFlashTimer > 0) {
    ctx.fillStyle = '#ffffff';
  } else {
    const bodyGrad = ctx.createLinearGradient(0, -9, 0, 9);
    bodyGrad.addColorStop(0, kart.character.kartAccent);
    bodyGrad.addColorStop(0.35, kart.character.kartColor);
    bodyGrad.addColorStop(1, '#1e272e');
    ctx.fillStyle = bodyGrad;
  }
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#14181c';
  ctx.stroke();

  // Center racing stripe & nose cone highlight
  ctx.beginPath();
  ctx.moveTo(13.5, 0);
  ctx.lineTo(4.5, -3.5);
  ctx.lineTo(-8, -3.5);
  ctx.lineTo(-8, 3.5);
  ctx.lineTo(4.5, 3.5);
  ctx.closePath();
  ctx.fillStyle = kart.character.kartAccent;
  ctx.fill();

  // Cockpit dark seat well & steering wheel
  ctx.beginPath();
  ctx.ellipse(-1.5, 0, 5.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1e272e';
  ctx.fill();

  ctx.strokeStyle = '#dfe6e9';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(3.5, 0, 2.5, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();

  // Rear wing / spoiler with brake light strip
  ctx.fillStyle = kart.character.kartColor;
  drawRoundRect(ctx, -14.2, -7.8, 3.4, 15.6, 1.2);
  ctx.fill();
  ctx.strokeStyle = '#14181c';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (kart.throttleAmount < -0.1) {
    ctx.fillStyle = '#ff3838';
    ctx.shadowColor = '#ff3838';
    ctx.shadowBlur = 6;
    ctx.fillRect(-14.6, -4.5, 1.8, 9);
    ctx.shadowBlur = 0;
  }

  // Driver head (tilted slightly with steerInput)
  ctx.save();
  ctx.translate(-1.2, rollShift * 0.35);
  ctx.rotate(Math.PI * 0.5);
  drawAnimalFace(ctx, kart.character, 0, 0, 7.8, kart.steerInput * 0.85, {
    boosting: kart.boostTimer > 0,
    dizzy: kart.hitFlashTimer > 0,
  });
  ctx.restore();

  ctx.restore();

  // 1P / 2P floating badge with pointer triangle
  if (showPlayerTag && kart.isPlayer) {
    const tag = kart.playerIndex === 0 ? '1P' : '2P';
    const tagColor = kart.playerIndex === 0 ? '#eb2f06' : '#0097e6';
    const ty = kart.y + bounceY - 23;
    ctx.save();
    ctx.fillStyle = tagColor;
    drawRoundRect(ctx, kart.x - 13, ty - 11, 26, 14, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(kart.x - 3.5, ty + 3);
    ctx.lineTo(kart.x + 3.5, ty + 3);
    ctx.lineTo(kart.x, ty + 7);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    drawRoundRect(ctx, kart.x - 13, ty - 11, 26, 14, 4);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, kart.x, ty - 4);
    ctx.restore();
  }

  // Yellow rank popup on lap crossing
  if (kart.rankPopupTimer > 0) {
    const lift = (1.25 - kart.rankPopupTimer) * 15;
    const alpha = Math.min(1, kart.rankPopupTimer * 2.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = `${kart.rankPopupValue}位`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#14181c';
    ctx.strokeText(text, kart.x, kart.y - 34 - lift);
    ctx.fillStyle = '#ffd32a';
    ctx.fillText(text, kart.x, kart.y - 34 - lift);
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
