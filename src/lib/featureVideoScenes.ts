export interface VideoScene {
  id: string;
  chapter: string;
  durationMs: number;
  subtitle: string;
  narration: string;
}

export const VIDEO_WIDTH = 720;
export const VIDEO_HEIGHT = 1080;

export const VIDEO_SCENES: VideoScene[] = [
  {
    id: 'intro',
    chapter: 'Overview',
    durationMs: 4200,
    subtitle: 'Track bottle stock fast on your phone. Simple 3-step workflow.',
    narration:
      'Welcome to CHPL Bottle. Track all your bottle stock right from your phone in three simple steps.',
  },
  {
    id: 'login',
    chapter: 'Sign In',
    durationMs: 4500,
    subtitle: 'Tap your saved name to start work in one second.',
    narration:
      'First, tap your saved worker name or type a new name to sign in quickly.',
  },
  {
    id: 'location',
    chapter: '1. Location',
    durationMs: 5200,
    subtitle: 'Tap the rack card, pick your rack, and it closes by itself.',
    narration:
      'Step one: tap the location card, choose your rack like A03, and the list closes automatically.',
  },
  {
    id: 'search',
    chapter: '2. Search Bottle',
    durationMs: 5200,
    subtitle: 'Tap Search Bottle, type name or code, and select the item.',
    narration:
      'Step two: tap Search Bottle, type the item name or code, and select the matching bottle.',
  },
  {
    id: 'count',
    chapter: '3. Boxes & Save',
    durationMs: 6000,
    subtitle: 'Enter full boxes, check total pieces, then tap In, Out, or Check.',
    narration:
      'Step three: enter full boxes using plus buttons. Pieces calculate automatically. Then tap Stock In, Stock Out, or Check Count.',
  },
  {
    id: 'rackmap',
    chapter: 'Rack Map',
    durationMs: 6200,
    subtitle: 'Red = Full, Yellow = Used, Green = Empty. A01–C06 hold 600 boxes.',
    narration:
      'Open All Stock to view the color-coded Rack Space Map. Red means full, yellow means used, and green means empty. Racks A01 to C06 hold 600 boxes, and others hold 200 boxes.',
  },
  {
    id: 'sync',
    chapter: 'Sync & Excel',
    durationMs: 5500,
    subtitle: 'Auto-syncs every 10s, exports Excel (.xlsx), and works offline.',
    narration:
      'Stock updates automatically for every user every ten seconds. Save full Excel reports anytime, and keep working safely even without internet.',
  },
];

export const TOTAL_VIDEO_DURATION_MS = VIDEO_SCENES.reduce(
  (sum, s) => sum + s.durationMs,
  0
);

// Theme palette matching index.css
const C = {
  bg: '#F4F4EC',
  surface: '#FFFFFF',
  border: '#DFDFD3',
  text: '#1E2118',
  muted: '#66695D',
  accent: '#3E4F2C',
  accentSoft: '#EBF0E4',
  amber: '#D97706',
  amberSoft: '#FEF3C7',
  emerald: '#047857',
  emeraldSoft: '#ECFDF5',
  emeraldBorder: '#34D399',
  red: '#B91C1C',
  redSoft: '#FEE2E2',
  redBorder: '#EF4444',
  blue: '#1D4ED8',
  blueSoft: '#EFF6FF',
  dark: '#191C15',
};

const FONT_SANS = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, monospace';

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOut(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 2
) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawTapRipple(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  localT: number
) {
  if (localT < 0 || localT > 1) return;
  const e = easeOutCubic(localT);
  const alpha = 1 - localT;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 18 + e * 54, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(217, 119, 6, ${alpha * 0.9})`;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 16 + e * 8, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(217, 119, 6, ${alpha * 0.35})`;
  ctx.fill();
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: CanvasTextAlign = 'left'
) {
  ctx.textAlign = align;
  const words = text.split(' ');
  let line = '';
  let currY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, currY);
  return currY;
}

function drawPhoneFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  scale = 1
) {
  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  // Soft shadow
  ctx.shadowColor = 'rgba(25, 28, 21, 0.16)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 20;
  fillRoundRect(ctx, x, y, w, h, 44, '#1F231A');
  ctx.shadowColor = 'transparent';

  // Inner screen
  const pad = 12;
  fillRoundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 34, C.bg);

  // Notch
  fillRoundRect(ctx, cx - 54, y + 20, 108, 22, 11, '#1F231A');

  return {
    sx: x + pad,
    sy: y + pad + 34,
    sw: w - pad * 2,
    sh: h - pad * 2 - 34,
    restore: () => ctx.restore(),
  };
}

function drawMiniHeader(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  user = 'Vikram'
) {
  ctx.fillStyle = C.surface;
  ctx.fillRect(sx, sy, sw, 64);
  ctx.fillStyle = C.border;
  ctx.fillRect(sx, sy + 64, sw, 1.5);

  fillRoundRect(ctx, sx + 18, sy + 13, 38, 38, 10, C.accent);
  // Minimal box glyph inside brand mark
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(sx + 28, sy + 23, 18, 18);
  ctx.beginPath();
  ctx.moveTo(sx + 28, sy + 30);
  ctx.lineTo(sx + 46, sy + 30);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.font = `800 18px ${FONT_SANS}`;
  ctx.fillText('CHPL Bottle', sx + 66, sy + 31);
  ctx.fillStyle = C.muted;
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillText(user, sx + 66, sy + 49);

  fillRoundRect(ctx, sx + sw - 92, sy + 15, 74, 34, 10, C.accentSoft);
  ctx.fillStyle = C.accent;
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Video', sx + sw - 55, sy + 37);
}

function drawMiniBottomNav(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  active: 0 | 1 | 2
) {
  const navH = 66;
  const ny = sy + sh - navH;
  ctx.fillStyle = C.surface;
  ctx.fillRect(sx, ny, sw, navH);
  ctx.fillStyle = C.border;
  ctx.fillRect(sx, ny, sw, 1.5);

  const labels = ['Add Stock', 'My List', 'All Stock'];
  const colW = sw / 3;
  labels.forEach((label, i) => {
    const cx = sx + colW * i + colW / 2;
    const isAct = i === active;
    ctx.strokeStyle = isAct ? C.accent : C.muted;
    ctx.lineWidth = isAct ? 3 : 2;
    if (i === 0) {
      ctx.beginPath();
      ctx.arc(cx, ny + 24, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 5, ny + 24);
      ctx.lineTo(cx + 5, ny + 24);
      ctx.moveTo(cx, ny + 19);
      ctx.lineTo(cx, ny + 29);
      ctx.stroke();
    } else if (i === 1) {
      ctx.beginPath();
      ctx.arc(cx, ny + 24, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, ny + 18);
      ctx.lineTo(cx, ny + 24);
      ctx.lineTo(cx + 5, ny + 27);
      ctx.stroke();
    } else {
      ctx.fillStyle = isAct ? C.accent : C.muted;
      ctx.fillRect(cx - 10, ny + 24, 5, 10);
      ctx.fillRect(cx - 2.5, ny + 16, 5, 18);
      ctx.fillRect(cx + 5, ny + 20, 5, 14);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isAct ? C.accent : C.muted;
    ctx.font = `${isAct ? 800 : 600} 12px ${FONT_SANS}`;
    ctx.fillText(label, cx, ny + 51);
  });
}

function drawHighlightBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  progress: number,
  r = 18
) {
  const p = clamp(progress);
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha = p;
  roundRectPath(ctx, x - 5, y - 5, w + 10, h + 10, r + 4);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 8;
  ctx.stroke();

  roundRectPath(ctx, x - 2, y - 2, w + 4, h + 4, r + 2);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 4;
  ctx.setLineDash([1200]);
  ctx.lineDashOffset = (1 - easeOutCubic(p)) * 1200;
  ctx.stroke();
  ctx.restore();
}

function drawSceneIntro(ctx: CanvasRenderingContext2D, p: number) {
  const enter = easeOutCubic(p / 0.35);
  ctx.save();
  ctx.globalAlpha = enter;

  // Big brand mark
  const logoY = 230 - (1 - enter) * 24;
  fillRoundRect(ctx, VIDEO_WIDTH / 2 - 58, logoY, 116, 116, 30, C.accent);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.strokeRect(VIDEO_WIDTH / 2 - 28, logoY + 30, 56, 56);
  ctx.beginPath();
  ctx.moveTo(VIDEO_WIDTH / 2 - 28, logoY + 48);
  ctx.lineTo(VIDEO_WIDTH / 2 + 28, logoY + 48);
  ctx.moveTo(VIDEO_WIDTH / 2, logoY + 48);
  ctx.lineTo(VIDEO_WIDTH / 2, logoY + 86);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = C.text;
  ctx.font = `800 58px ${FONT_SANS}`;
  ctx.fillText('CHPL Bottle', VIDEO_WIDTH / 2, logoY + 190);

  ctx.fillStyle = C.muted;
  ctx.font = `600 26px ${FONT_SANS}`;
  drawWrappedText(
    ctx,
    'Fast Warehouse Stock Guide',
    VIDEO_WIDTH / 2,
    logoY + 236,
    560,
    36,
    'center'
  );
  ctx.restore();

  // 3 animated feature step rows
  const steps = [
    { num: '1', title: 'Choose Location', desc: 'Tap rack A01 to D17 & P-series', color: C.accent },
    { num: '2', title: 'Search Bottle', desc: 'Type name or code to pick fast', color: C.amber },
    { num: '3', title: 'Count Boxes & Live Sync', desc: 'Rack map, Excel & offline safe', color: C.emerald },
  ];

  steps.forEach((step, idx) => {
    const t = easeOutCubic((p - 0.18 - idx * 0.12) / 0.25);
    if (t <= 0) return;
    const cardY = 540 + idx * 106 + (1 - t) * 28;
    ctx.save();
    ctx.globalAlpha = t;
    fillRoundRect(ctx, 84, cardY, VIDEO_WIDTH - 168, 86, 22, C.surface, C.border, 2);
    fillRoundRect(ctx, 104, cardY + 17, 52, 52, 16, step.color);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 26px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(step.num, 130, cardY + 52);

    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `800 24px ${FONT_SANS}`;
    ctx.fillText(step.title, 174, cardY + 40);
    ctx.fillStyle = C.muted;
    ctx.font = `500 18px ${FONT_SANS}`;
    ctx.fillText(step.desc, 174, cardY + 66);
    ctx.restore();
  });
}

function drawSceneLogin(ctx: CanvasRenderingContext2D, p: number) {
  const frameEnter = easeOutCubic(p / 0.25);
  const phone = drawPhoneFrame(ctx, 130, 150, 460, 740, 0.96 + frameEnter * 0.04);
  const { sx, sy, sw } = phone;

  ctx.textAlign = 'center';
  fillRoundRect(ctx, sx + sw / 2 - 36, sy + 52, 72, 72, 20, C.accent);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.strokeRect(sx + sw / 2 - 18, sy + 70, 36, 36);

  ctx.fillStyle = C.text;
  ctx.font = `800 30px ${FONT_SANS}`;
  ctx.fillText('Who is working?', sx + sw / 2, sy + 168);
  ctx.fillStyle = C.muted;
  ctx.font = `500 16px ${FONT_SANS}`;
  ctx.fillText('Tap your saved name to start.', sx + sw / 2, sy + 196);

  const workers = ['Vikram', 'Raju', 'Amit'];
  const tapTime = (p - 0.42) / 0.3;

  workers.forEach((name, idx) => {
    const wy = sy + 240 + idx * 82;
    const isSel = idx === 0 && p >= 0.45;
    fillRoundRect(
      ctx,
      sx + 28,
      wy,
      sw - 56,
      68,
      18,
      isSel ? C.accentSoft : C.surface,
      isSel ? C.accent : C.border,
      isSel ? 3 : 1.5
    );
    fillRoundRect(ctx, sx + 44, wy + 13, 42, 42, 12, isSel ? C.accent : C.bg);
    ctx.fillStyle = isSel ? '#FFFFFF' : C.accent;
    ctx.font = `800 20px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(name[0], sx + 65, wy + 41);

    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `800 22px ${FONT_SANS}`;
    ctx.fillText(name, sx + 102, wy + 42);

    if (isSel) {
      ctx.fillStyle = C.accent;
      ctx.font = `800 16px ${FONT_SANS}`;
      ctx.textAlign = 'right';
      ctx.fillText('Selected', sx + sw - 48, wy + 41);
    }
  });

  if (p >= 0.35 && p <= 0.72) {
    drawHighlightBox(ctx, sx + 28, sy + 240, sw - 56, 68, (p - 0.35) / 0.2, 18);
  }
  drawTapRipple(ctx, sx + sw / 2, sy + 274, tapTime);

  // Input field below
  fillRoundRect(ctx, sx + 28, sy + 506, sw - 56, 56, 16, C.surface, C.border, 1.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.muted;
  ctx.font = `500 16px ${FONT_SANS}`;
  ctx.fillText('Or type new worker name...', sx + 48, sy + 540);

  fillRoundRect(ctx, sx + 28, sy + 578, sw - 56, 56, 16, C.accent);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 19px ${FONT_SANS}`;
  ctx.fillText('Start Work', sx + sw / 2, sy + 613);

  phone.restore();
}

function drawSceneLocation(ctx: CanvasRenderingContext2D, p: number) {
  const phone = drawPhoneFrame(ctx, 130, 150, 460, 740, 1);
  const { sx, sy, sw, sh } = phone;
  drawMiniHeader(ctx, sx, sy, sw);

  const selected = p >= 0.65 ? 'A03' : 'A01';
  const pickerOpen = p >= 0.25 && p < 0.72;

  // Step 1 card
  const cardH = pickerOpen ? 390 : 142;
  fillRoundRect(ctx, sx + 18, sy + 82, sw - 36, cardH, 24, C.surface, C.border, 1.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.accent;
  ctx.font = `800 13px ${FONT_SANS}`;
  ctx.fillText('Step 1', sx + 36, sy + 110);
  ctx.fillStyle = C.text;
  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.fillText('Choose Location', sx + 36, sy + 136);

  // Current rack tap card
  fillRoundRect(ctx, sx + 36, sy + 150, sw - 72, 60, 16, C.bg, p >= 0.65 ? C.emerald : C.border, 2);
  fillRoundRect(ctx, sx + 48, sy + 160, 40, 40, 11, C.accentSoft);
  ctx.fillStyle = C.accent;
  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('P', sx + 68, sy + 187);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.font = `800 32px ${FONT_MONO}`;
  ctx.fillText(selected, sx + 104, sy + 191);

  if (p >= 0.68) {
    ctx.textAlign = 'right';
    ctx.fillStyle = C.emerald;
    ctx.font = `800 15px ${FONT_SANS}`;
    ctx.fillText('Saved ✓', sx + sw - 54, sy + 187);
  }

  // First tap opens picker
  drawTapRipple(ctx, sx + sw / 2, sy + 180, (p - 0.14) / 0.22);

  if (pickerOpen) {
    const gridAlpha = easeOutCubic((p - 0.25) / 0.15);
    ctx.save();
    ctx.globalAlpha = gridAlpha;
    const racks = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'B01', 'B02', 'B03', 'B04', 'C01', 'C02', 'C03', 'C04'];
    const gap = 8;
    const cellW = (sw - 72 - gap * 3) / 4;
    racks.forEach((rack, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const rx = sx + 36 + col * (cellW + gap);
      const ry = sy + 226 + row * 56;
      const isA03 = rack === 'A03' && p >= 0.5;
      fillRoundRect(
        ctx,
        rx,
        ry,
        cellW,
        48,
        12,
        isA03 ? C.accent : C.bg,
        isA03 ? C.accent : C.border,
        1.5
      );
      ctx.fillStyle = isA03 ? '#FFFFFF' : C.text;
      ctx.font = `800 16px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(rack, rx + cellW / 2, ry + 30);
    });

    if (p >= 0.45 && p < 0.72) {
      const a03x = sx + 36 + 2 * (cellW + gap);
      const a03y = sy + 226;
      drawHighlightBox(ctx, a03x, a03y, cellW, 48, (p - 0.45) / 0.15, 12);
      drawTapRipple(ctx, a03x + cellW / 2, a03y + 24, (p - 0.52) / 0.2);
    }
    ctx.restore();
  } else if (p < 0.25) {
    drawHighlightBox(ctx, sx + 36, sy + 150, sw - 72, 60, (p - 0.05) / 0.15, 16);
  }

  // Step 2 preview card below
  const s2y = sy + 82 + cardH + 18;
  fillRoundRect(ctx, sx + 18, s2y, sw - 36, 130, 24, C.surface, C.border, 1.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.accent;
  ctx.font = `800 13px ${FONT_SANS}`;
  ctx.fillText('Step 2', sx + 36, s2y + 28);
  ctx.fillStyle = C.text;
  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.fillText('Search Bottle', sx + 36, s2y + 54);
  fillRoundRect(ctx, sx + 36, s2y + 68, sw - 72, 46, 14, C.bg, C.border, 1.5);
  ctx.fillStyle = C.muted;
  ctx.font = `500 15px ${FONT_SANS}`;
  ctx.fillText('Search item name or code...', sx + 54, s2y + 96);

  drawMiniBottomNav(ctx, sx, sy, sw, sh, 0);
  phone.restore();
}

function drawSceneSearch(ctx: CanvasRenderingContext2D, p: number) {
  const phone = drawPhoneFrame(ctx, 130, 150, 460, 740, 1);
  const { sx, sy, sw, sh } = phone;
  drawMiniHeader(ctx, sx, sy, sw);

  // Compact Step 1 at top
  fillRoundRect(ctx, sx + 18, sy + 82, sw - 36, 86, 20, C.surface, C.border, 1.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.muted;
  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillText('Step 1 · Rack Selected', sx + 36, sy + 110);
  ctx.fillStyle = C.text;
  ctx.font = `800 28px ${FONT_MONO}`;
  ctx.fillText('A03', sx + 36, sy + 148);

  // Step 2 Search Bottle
  fillRoundRect(ctx, sx + 18, sy + 186, sw - 36, 404, 24, C.surface, C.border, 1.5);
  ctx.fillStyle = C.accent;
  ctx.font = `800 13px ${FONT_SANS}`;
  ctx.fillText('Step 2', sx + 36, sy + 216);
  ctx.fillStyle = C.text;
  ctx.font = `800 22px ${FONT_SANS}`;
  ctx.fillText('Search Bottle', sx + 36, sy + 244);

  const typedLen = Math.floor(clamp((p - 0.14) / 0.34) * 4);
  const queryText = 'F-10'.slice(0, typedLen);

  fillRoundRect(ctx, sx + 36, sy + 260, sw - 72, 54, 16, C.bg, C.accent, 2.5);
  ctx.fillStyle = queryText ? C.text : C.muted;
  ctx.font = `${queryText ? 700 : 500} 18px ${FONT_SANS}`;
  ctx.fillText(queryText || 'Search item name or code...', sx + 56, sy + 294);
  if (p >= 0.1 && p < 0.52 && Math.floor(p * 12) % 2 === 0) {
    const curX = sx + 56 + ctx.measureText(queryText).width + 3;
    ctx.fillStyle = C.accent;
    ctx.fillRect(curX, sy + 275, 2.5, 24);
  }

  // Dropdown results
  const items = [
    { name: 'BOTTLE F-10 B.C. 1 LIT', code: 'BBC52 · 100 PCS/Box' },
    { name: 'BOTTLE F-10 B.C. 500 ML', code: 'BBC49 · 100 PCS/Box' },
    { name: 'BOTTLE F-10 TC 750 ML', code: 'BTC91 · 80 PCS/Box' },
  ];

  const dropEnter = easeOutCubic((p - 0.18) / 0.18);
  ctx.save();
  ctx.globalAlpha = dropEnter;
  items.forEach((item, idx) => {
    const iy = sy + 328 + idx * 78;
    const isHit = idx === 0 && p >= 0.62;
    fillRoundRect(
      ctx,
      sx + 36,
      iy,
      sw - 72,
      68,
      14,
      isHit ? C.accentSoft : C.surface,
      isHit ? C.accent : C.border,
      isHit ? 2.5 : 1.5
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `700 16px ${FONT_SANS}`;
    ctx.fillText(item.name, sx + 52, iy + 30);
    ctx.fillStyle = C.muted;
    ctx.font = `600 13px ${FONT_MONO}`;
    ctx.fillText(item.code, sx + 52, iy + 52);
  });

  if (p >= 0.52) {
    drawHighlightBox(ctx, sx + 36, sy + 328, sw - 72, 68, (p - 0.52) / 0.15, 14);
    drawTapRipple(ctx, sx + sw / 2, sy + 362, (p - 0.62) / 0.25);
  }
  ctx.restore();

  drawMiniBottomNav(ctx, sx, sy, sw, sh, 0);
  phone.restore();
}

function drawSceneCount(ctx: CanvasRenderingContext2D, p: number) {
  const phone = drawPhoneFrame(ctx, 130, 150, 460, 740, 1);
  const { sx, sy, sw, sh } = phone;
  drawMiniHeader(ctx, sx, sy, sw);

  // Dimmed backdrop + sliding bottom sheet
  ctx.fillStyle = 'rgba(30, 33, 24, 0.45)';
  ctx.fillRect(sx, sy, sw, sh);

  const slide = easeOutCubic(p / 0.22);
  const sheetY = sy + sh - 555 + (1 - slide) * 560;
  fillRoundRect(ctx, sx, sheetY, sw, 560, 30, C.bg);
  fillRoundRect(ctx, sx + sw / 2 - 28, sheetY + 14, 56, 6, 3, C.border);

  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.font = `800 21px ${FONT_SANS}`;
  ctx.fillText('BOTTLE F-10 B.C. 1 LIT', sx + 26, sheetY + 60);
  ctx.fillStyle = C.muted;
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.fillText('Rack A03 · 100 PCS/Box', sx + 26, sheetY + 84);

  // Animated box count: 0 -> 1 -> 6 -> 11
  let boxes = 0;
  if (p >= 0.22) boxes = 1;
  if (p >= 0.36) boxes = 6;
  if (p >= 0.5) boxes = 11;
  const pieces = boxes * 100;

  // Big Total Pieces card
  fillRoundRect(ctx, sx + 26, sheetY + 106, sw - 52, 118, 22, C.surface, C.border, 1.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.muted;
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillText('Total Pieces', sx + sw / 2, sheetY + 136);
  ctx.fillStyle = C.text;
  ctx.font = `800 50px ${FONT_MONO}`;
  ctx.fillText(`${pieces.toLocaleString()}`, sx + sw / 2, sheetY + 188);
  ctx.fillStyle = C.muted;
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.fillText(`${boxes} boxes × 100 PCS`, sx + sw / 2, sheetY + 212);

  // Counter controls
  const ctrY = sheetY + 244;
  fillRoundRect(ctx, sx + 26, ctrY, 64, 64, 16, C.surface, C.border, 1.5);
  ctx.fillStyle = C.text;
  ctx.font = `800 32px ${FONT_SANS}`;
  ctx.fillText('−', sx + 58, ctrY + 42);

  ctx.fillStyle = C.text;
  ctx.font = `800 42px ${FONT_MONO}`;
  ctx.fillText(String(boxes), sx + sw / 2 - 22, ctrY + 46);

  fillRoundRect(ctx, sx + sw - 166, ctrY, 64, 64, 16, C.accent);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 32px ${FONT_SANS}`;
  ctx.fillText('+', sx + sw - 134, ctrY + 42);

  fillRoundRect(ctx, sx + sw - 92, ctrY, 66, 64, 16, C.surface, C.border, 1.5);
  ctx.fillStyle = C.text;
  ctx.font = `800 22px ${FONT_MONO}`;
  ctx.fillText('+5', sx + sw - 59, ctrY + 40);

  drawTapRipple(ctx, sx + sw - 134, ctrY + 32, (p - 0.19) / 0.14);
  drawTapRipple(ctx, sx + sw - 59, ctrY + 32, (p - 0.33) / 0.14);
  drawTapRipple(ctx, sx + sw - 59, ctrY + 32, (p - 0.47) / 0.14);

  // Action buttons
  ctx.textAlign = 'left';
  ctx.fillStyle = C.muted;
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillText('Step 3: Tap what you did', sx + 26, sheetY + 342);

  const actY = sheetY + 356;
  const acts = [
    { label: 'Stock In', sub: 'Added (+)', fill: C.emerald },
    { label: 'Stock Out', sub: 'Taken (-)', fill: C.red },
    { label: 'Check', sub: 'Total (=)', fill: C.blue },
  ];
  const btnW = (sw - 52 - 16) / 3;
  acts.forEach((a, i) => {
    const bx = sx + 26 + i * (btnW + 8);
    fillRoundRect(ctx, bx, actY, btnW, 82, 16, a.fill);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 16px ${FONT_SANS}`;
    ctx.fillText(a.label, bx + btnW / 2, actY + 38);
    ctx.font = `500 12px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.fillText(a.sub, bx + btnW / 2, actY + 59);
  });

  if (p >= 0.62) {
    drawHighlightBox(ctx, sx + 26, actY, btnW, 82, (p - 0.62) / 0.15, 16);
    drawTapRipple(ctx, sx + 26 + btnW / 2, actY + 41, (p - 0.7) / 0.2);
  }

  if (p >= 0.78) {
    const toastE = easeOutCubic((p - 0.78) / 0.14);
    ctx.save();
    ctx.globalAlpha = toastE;
    fillRoundRect(ctx, sx + 64, sy + 18, sw - 128, 48, 16, C.dark);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 16px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('Saved: 1,100 PCS ✓', sx + sw / 2, sy + 48);
    ctx.restore();
  }

  phone.restore();
}

function drawSceneRackMap(ctx: CanvasRenderingContext2D, p: number) {
  const phone = drawPhoneFrame(ctx, 130, 150, 460, 740, 1);
  const { sx, sy, sw, sh } = phone;
  drawMiniHeader(ctx, sx, sy, sw);

  fillRoundRect(ctx, sx + 18, sy + 82, sw - 36, 514, 24, C.surface, C.border, 1.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.fillText('Rack Space Map', sx + 34, sy + 116);
  ctx.fillStyle = C.muted;
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.fillText('A01–C06: 600 boxes · Others: 200 boxes', sx + 34, sy + 136);

  // Refresh button
  fillRoundRect(ctx, sx + sw - 108, sy + 96, 74, 34, 10, C.bg, C.border, 1.5);
  ctx.fillStyle = C.text;
  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Refresh', sx + sw - 71, sy + 118);

  // 3 color counters
  const cntW = (sw - 68 - 16) / 3;
  const counters = [
    { label: 'Full', val: '2', bg: C.redSoft, bd: C.redBorder, tx: '#7F1D1D' },
    { label: 'Used', val: '5', bg: C.amberSoft, bd: '#F59E0B', tx: '#78350F' },
    { label: 'Empty', val: '9', bg: C.emeraldSoft, bd: C.emeraldBorder, tx: '#064E3B' },
  ];
  counters.forEach((ct, i) => {
    const cx = sx + 34 + i * (cntW + 8);
    fillRoundRect(ctx, cx, sy + 150, cntW, 64, 16, ct.bg, ct.bd, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = ct.tx;
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillText(ct.label, cx + 14, sy + 173);
    ctx.font = `800 26px ${FONT_MONO}`;
    ctx.fillText(ct.val, cx + 14, sy + 202);
  });

  // 4-column color-coded rack tiles
  const racks = [
    { code: 'A01', used: 0, cap: 600, st: 'empty' },
    { code: 'A02', used: 600, cap: 600, st: 'full' },
    { code: 'A03', used: 420, cap: 600, st: 'partial' },
    { code: 'A04', used: 280, cap: 600, st: 'partial' },
    { code: 'B01', used: 0, cap: 600, st: 'empty' },
    { code: 'B02', used: 190, cap: 600, st: 'partial' },
    { code: 'C02', used: 600, cap: 600, st: 'full' },
    { code: 'D01', used: 90, cap: 200, st: 'partial' },
  ] as const;

  const gap = 8;
  const tileW = (sw - 68 - gap * 3) / 4;
  racks.forEach((r, i) => {
    const reveal = easeOutCubic((p - 0.08 - i * 0.04) / 0.22);
    if (reveal <= 0) return;
    const col = i % 4;
    const row = Math.floor(i / 4);
    const rx = sx + 34 + col * (tileW + gap);
    const ry = sy + 232 + row * 74;

    const bg = r.st === 'full' ? C.redSoft : r.st === 'partial' ? C.amberSoft : C.emeraldSoft;
    const bd = r.st === 'full' ? C.redBorder : r.st === 'partial' ? '#F59E0B' : C.emeraldBorder;
    const bar = r.st === 'full' ? C.red : r.st === 'partial' ? C.amber : C.emerald;

    ctx.save();
    ctx.globalAlpha = reveal;
    fillRoundRect(ctx, rx, ry, tileW, 64, 14, bg, r.code === 'A03' && p >= 0.52 ? C.text : bd, r.code === 'A03' && p >= 0.52 ? 3 : 1.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.text;
    ctx.font = `800 15px ${FONT_MONO}`;
    ctx.fillText(r.code, rx + tileW / 2, ry + 24);
    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.fillText(`${r.used}/${r.cap}`, rx + tileW / 2, ry + 42);

    fillRoundRect(ctx, rx + 10, ry + 49, tileW - 20, 7, 3.5, 'rgba(255,255,255,0.75)');
    const fillW = Math.max(0, (tileW - 20) * (r.used / r.cap) * reveal);
    if (fillW > 0) {
      fillRoundRect(ctx, rx + 10, ry + 49, fillW, 7, 3.5, bar);
    }
    ctx.restore();
  });

  // Tap inspect A03 detail drawer
  const a03x = sx + 34 + 2 * (tileW + gap);
  drawTapRipple(ctx, a03x + tileW / 2, sy + 264, (p - 0.48) / 0.2);

  if (p >= 0.54) {
    const de = easeOutCubic((p - 0.54) / 0.2);
    ctx.save();
    ctx.globalAlpha = de;
    fillRoundRect(ctx, sx + 34, sy + 392 + (1 - de) * 16, sw - 68, 178, 18, C.amberSoft, '#F59E0B', 2.5);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `800 22px ${FONT_MONO}`;
    ctx.fillText('A03 · Used', sx + 50, sy + 426);
    ctx.fillStyle = '#78350F';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillText('420 / 600 Boxes (70% full)', sx + 50, sy + 448);

    fillRoundRect(ctx, sx + 48, sy + 464, sw - 96, 42, 10, 'rgba(255,255,255,0.9)');
    ctx.fillStyle = C.text;
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillText('F-10 B.C. 1 LIT', sx + 60, sy + 490);
    ctx.textAlign = 'right';
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.fillText('240 box', sx + sw - 60, sy + 490);

    fillRoundRect(ctx, sx + 48, sy + 514, sw - 96, 42, 10, 'rgba(255,255,255,0.9)');
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillText('FLIPKART TC 1 LIT', sx + 60, sy + 540);
    ctx.textAlign = 'right';
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.fillText('180 box', sx + sw - 60, sy + 540);
    ctx.restore();
  }

  drawMiniBottomNav(ctx, sx, sy, sw, sh, 2);
  phone.restore();
}

function drawSceneSync(ctx: CanvasRenderingContext2D, p: number) {
  const enter = easeOutCubic(p / 0.25);
  ctx.save();
  ctx.globalAlpha = enter;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.text;
  ctx.font = `800 44px ${FONT_SANS}`;
  ctx.fillText('Always In Sync', VIDEO_WIDTH / 2, 232);
  ctx.fillStyle = C.muted;
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText('Built for fast daily warehouse work', VIDEO_WIDTH / 2, 272);
  ctx.restore();

  const cards = [
    {
      title: 'Live Sync Every 10s',
      sub: 'All workers see the same rack totals in real time.',
      color: C.accent,
      soft: C.accentSoft,
      tag: 'LIVE',
    },
    {
      title: 'Real Excel (.xlsx)',
      sub: 'Save Summary, Rack Map, Stock Balance & Logs.',
      color: C.emerald,
      soft: C.emeraldSoft,
      tag: 'XLS',
    },
    {
      title: 'Safe Even Offline',
      sub: 'Entries wait safely on phone and upload later.',
      color: C.amber,
      soft: C.amberSoft,
      tag: 'SAFE',
    },
  ];

  cards.forEach((c, idx) => {
    const t = easeOutCubic((p - 0.1 - idx * 0.16) / 0.26);
    if (t <= 0) return;
    const cy = 338 + idx * 160 + (1 - t) * 28;
    ctx.save();
    ctx.globalAlpha = t;
    fillRoundRect(ctx, 64, cy, VIDEO_WIDTH - 128, 134, 28, C.surface, C.border, 2);
    fillRoundRect(ctx, 90, cy + 29, 76, 76, 22, c.soft);
    ctx.fillStyle = c.color;
    ctx.font = `800 19px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(c.tag, 128, cy + 74);

    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `800 26px ${FONT_SANS}`;
    ctx.fillText(c.title, 186, cy + 56);
    ctx.fillStyle = C.muted;
    ctx.font = `500 20px ${FONT_SANS}`;
    drawWrappedText(ctx, c.sub, 186, cy + 90, 420, 27, 'left');
    ctx.restore();
  });

  // Ready CTA pill at bottom of canvas
  const cta = easeOutCubic((p - 0.62) / 0.25);
  if (cta > 0) {
    ctx.save();
    ctx.globalAlpha = cta;
    fillRoundRect(ctx, 130, 822, VIDEO_WIDTH - 260, 74, 22, C.accent);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 26px ${FONT_SANS}`;
    ctx.fillText('Tap Video Anytime to Replay', VIDEO_WIDTH / 2, 868);
    ctx.restore();
  }
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  globalTimeMs: number
) {
  const tClamped = clamp(globalTimeMs, 0, TOTAL_VIDEO_DURATION_MS);

  // Locate current scene & normalized progress
  let acc = 0;
  let sceneIndex = 0;
  let localTime = 0;
  for (let i = 0; i < VIDEO_SCENES.length; i++) {
    const dur = VIDEO_SCENES[i].durationMs;
    if (tClamped < acc + dur || i === VIDEO_SCENES.length - 1) {
      sceneIndex = i;
      localTime = clamp(tClamped - acc, 0, dur);
      break;
    }
    acc += dur;
  }

  const scene = VIDEO_SCENES[sceneIndex];
  const sceneProgress = localTime / scene.durationMs;

  // Base background canvas
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);

  // Soft architectural hairline grid pattern in background
  ctx.save();
  ctx.strokeStyle = 'rgba(62, 79, 44, 0.045)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= VIDEO_WIDTH; gx += 72) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, VIDEO_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 0; gy <= VIDEO_HEIGHT; gy += 72) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(VIDEO_WIDTH, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Top chapter header inside frame
  ctx.textAlign = 'left';
  ctx.fillStyle = C.accent;
  ctx.font = `800 19px ${FONT_MONO}`;
  ctx.fillText(
    `${String(sceneIndex + 1).padStart(2, '0')} / ${String(VIDEO_SCENES.length).padStart(2, '0')}`,
    40,
    72
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = C.text;
  ctx.font = `800 22px ${FONT_SANS}`;
  ctx.fillText(scene.chapter, VIDEO_WIDTH - 40, 72);

  // Smooth fade in/out transitions per scene
  const fadeIn = easeOutCubic(localTime / 280);
  const fadeOut =
    sceneIndex < VIDEO_SCENES.length - 1
      ? easeInOut(clamp((scene.durationMs - localTime) / 220))
      : 1;
  ctx.save();
  ctx.globalAlpha = Math.min(fadeIn, fadeOut);

  switch (scene.id) {
    case 'intro':
      drawSceneIntro(ctx, sceneProgress);
      break;
    case 'login':
      drawSceneLogin(ctx, sceneProgress);
      break;
    case 'location':
      drawSceneLocation(ctx, sceneProgress);
      break;
    case 'search':
      drawSceneSearch(ctx, sceneProgress);
      break;
    case 'count':
      drawSceneCount(ctx, sceneProgress);
      break;
    case 'rackmap':
      drawSceneRackMap(ctx, sceneProgress);
      break;
    case 'sync':
      drawSceneSync(ctx, sceneProgress);
      break;
  }
  ctx.restore();

  // Bottom dark contrast subtitle scrim (always legible even when exported)
  const scrimH = 148;
  const grad = ctx.createLinearGradient(
    0,
    VIDEO_HEIGHT - scrimH - 40,
    0,
    VIDEO_HEIGHT
  );
  grad.addColorStop(0, 'rgba(25, 28, 21, 0)');
  grad.addColorStop(0.28, 'rgba(25, 28, 21, 0.88)');
  grad.addColorStop(1, 'rgba(25, 28, 21, 0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, VIDEO_HEIGHT - scrimH - 40, VIDEO_WIDTH, scrimH + 40);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 25px ${FONT_SANS}`;
  drawWrappedText(
    ctx,
    scene.subtitle,
    VIDEO_WIDTH / 2,
    VIDEO_HEIGHT - 96,
    VIDEO_WIDTH - 96,
    34,
    'center'
  );

  // Subtle top video progress bar baked in
  ctx.fillStyle = 'rgba(30, 33, 24, 0.12)';
  ctx.fillRect(0, 0, VIDEO_WIDTH, 10);
  ctx.fillStyle = C.amber;
  ctx.fillRect(
    0,
    0,
    VIDEO_WIDTH * (tClamped / TOTAL_VIDEO_DURATION_MS),
    10
  );
}
