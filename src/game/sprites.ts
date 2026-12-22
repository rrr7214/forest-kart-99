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

export function drawAnimalFace(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  cx: number,
  cy: number,
  r: number,
  lookDir = 0, // -1 (left) to +1 (right)
): void {
  const shift = lookDir * r * 0.24;
  ctx.save();
  ctx.translate(cx, cy);

  // Ears behind head
  if (char.id === 'blue_cat') {
    // Pointed cat ears
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.72 + shift * 0.3, -r * 0.35);
      ctx.lineTo(side * r * 0.88 + shift * 0.4, -r * 1.05);
      ctx.lineTo(side * r * 0.22 + shift * 0.3, -r * 0.78);
      ctx.closePath();
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(side * r * 0.64 + shift * 0.3, -r * 0.48);
      ctx.lineTo(side * r * 0.76 + shift * 0.38, -r * 0.88);
      ctx.lineTo(side * r * 0.34 + shift * 0.3, -r * 0.72);
      ctx.closePath();
      ctx.fillStyle = char.earColor;
      ctx.fill();
    }
  } else if (char.id === 'yellow_fox') {
    // Tall triangular fox ears
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.78 + shift * 0.3, -r * 0.3);
      ctx.lineTo(side * r * 0.92 + shift * 0.45, -r * 1.12);
      ctx.lineTo(side * r * 0.18 + shift * 0.3, -r * 0.78);
      ctx.closePath();
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(side * r * 0.65 + shift * 0.3, -r * 0.45);
      ctx.lineTo(side * r * 0.8 + shift * 0.4, -r * 0.92);
      ctx.lineTo(side * r * 0.32 + shift * 0.3, -r * 0.72);
      ctx.closePath();
      ctx.fillStyle = '#2d3436';
      ctx.fill();
    }
  } else if (char.id === 'brown_bear') {
    // Round bear ears
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.68 + shift * 0.3, -r * 0.68, r * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(side * r * 0.68 + shift * 0.3, -r * 0.68, r * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = char.earColor;
      ctx.fill();
    }
  } else if (char.id === 'white_rabbit') {
    // Long upright rabbit ears
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.38 + shift * 0.3, -r * 0.72);
      ctx.rotate(side * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.35, r * 0.24, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, -r * 0.32, r * 0.12, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fillStyle = char.earColor;
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Cream mouse: large round ears
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.74 + shift * 0.25, -r * 0.66, r * 0.44, 0, Math.PI * 2);
      ctx.fillStyle = char.furColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(side * r * 0.74 + shift * 0.25, -r * 0.66, r * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = char.earColor;
      ctx.fill();
    }
  }

  // Head base
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.92, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fillStyle = char.furColor;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.strokeStyle = '#1e272e';
  ctx.stroke();

  // Muzzle / cheeks
  ctx.beginPath();
  ctx.ellipse(shift, r * 0.24, r * 0.48, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fillStyle =
    char.id === 'brown_bear'
      ? '#d7b38c'
      : char.id === 'yellow_fox'
        ? '#fff5d6'
        : char.id === 'blue_cat'
          ? '#dff0ff'
          : '#ffffff';
  ctx.fill();

  // Eyes
  const eyeY = -r * 0.12;
  for (const side of [-1, 1]) {
    const ex = side * r * 0.34 + shift * 0.95;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, r * 0.13, r * 0.17, 0, 0, Math.PI * 2);
    ctx.fillStyle = char.eyeColor;
    ctx.fill();
    // Eye sparkle
    ctx.beginPath();
    ctx.arc(ex - r * 0.04, eyeY - r * 0.05, r * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // Nose
  ctx.beginPath();
  ctx.ellipse(shift * 1.15, r * 0.14, r * 0.13, r * 0.09, 0, 0, Math.PI * 2);
  ctx.fillStyle = char.id === 'white_rabbit' ? '#ff7675' : '#2d3436';
  ctx.fill();

  // Smile
  ctx.beginPath();
  ctx.arc(shift * 1.1, r * 0.24, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.strokeStyle = '#2d3436';
  ctx.stroke();

  // Cat whiskers
  if (char.id === 'blue_cat' || char.id === 'cream_mouse') {
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.strokeStyle = '#2d3436';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.44 + shift * 0.7, r * 0.18);
      ctx.lineTo(side * r * 0.85 + shift * 0.5, r * 0.12);
      ctx.moveTo(side * r * 0.44 + shift * 0.7, r * 0.28);
      ctx.lineTo(side * r * 0.84 + shift * 0.5, r * 0.32);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawKart(
  ctx: CanvasRenderingContext2D,
  kart: KartState,
  showPlayerTag: boolean,
): void {
  const bounceY = -kart.zOffset * 0.65;

  // Ground shadow
  ctx.save();
  ctx.translate(kart.x + 3, kart.y + 5);
  ctx.rotate(kart.heading);
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fill();
  ctx.restore();

  // Kart body
  ctx.save();
  ctx.translate(kart.x, kart.y + bounceY);
  ctx.rotate(kart.heading);

  // Rear tires
  ctx.fillStyle = '#1e272e';
  drawRoundRect(ctx, -12, -11.5, 8, 5, 1.5);
  ctx.fill();
  drawRoundRect(ctx, -12, 6.5, 8, 5, 1.5);
  ctx.fill();

  // Front tires (turn visually with steerInput)
  const wheelSteer = kart.steerInput * 0.35;
  for (const wy of [-9, 9]) {
    ctx.save();
    ctx.translate(8, wy);
    ctx.rotate(wheelSteer);
    ctx.fillStyle = '#1e272e';
    drawRoundRect(ctx, -3.5, -2.3, 7, 4.6, 1.5);
    ctx.fill();
    ctx.restore();
  }

  // Chassis
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(8, -8);
  ctx.lineTo(-11, -8.5);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-11, 8.5);
  ctx.lineTo(8, 8);
  ctx.closePath();
  ctx.fillStyle = kart.hitFlashTimer > 0 ? '#ffffff' : kart.character.kartColor;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#1a1f24';
  ctx.stroke();

  // Racing stripe / nose accent
  ctx.beginPath();
  ctx.moveTo(12.5, 0);
  ctx.lineTo(4, -3.8);
  ctx.lineTo(-8, -3.8);
  ctx.lineTo(-8, 3.8);
  ctx.lineTo(4, 3.8);
  ctx.closePath();
  ctx.fillStyle = kart.character.kartAccent;
  ctx.fill();

  // Rear spoiler
  ctx.fillStyle = '#2d3436';
  ctx.fillRect(-13.5, -7, 3, 14);

  // Driver head (slightly tilted in top-down 3/4)
  ctx.save();
  ctx.translate(-1, 0);
  ctx.rotate(Math.PI * 0.5); // Face forward along kart heading
  drawAnimalFace(ctx, kart.character, 0, 0, 7.6, kart.steerInput * 0.8);
  ctx.restore();

  ctx.restore();

  // 1P / 2P tag above kart
  if (showPlayerTag && kart.isPlayer) {
    const tag = kart.playerIndex === 0 ? '1P' : '2P';
    const tagColor = kart.playerIndex === 0 ? '#e84118' : '#0097e6';
    const ty = kart.y + bounceY - 22;
    ctx.save();
    ctx.fillStyle = tagColor;
    drawRoundRect(ctx, kart.x - 13, ty - 11, 26, 14, 4);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, kart.x, ty - 4);
    ctx.restore();
  }

  // Yellow rank popup on lap crossing
  if (kart.rankPopupTimer > 0) {
    const lift = (1.25 - kart.rankPopupTimer) * 14;
    const alpha = Math.min(1, kart.rankPopupTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = `${kart.rankPopupValue}位`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#1e272e';
    ctx.strokeText(text, kart.x, kart.y - 32 - lift);
    ctx.fillStyle = '#ffd32a';
    ctx.fillText(text, kart.x, kart.y - 32 - lift);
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
