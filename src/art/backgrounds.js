// Pixel backgrounds painted in code on a 320×180 grid and scaled ×2.
// The [배경] line picks a painter by keywords; time of day picks the sky.
import { PAL } from './palette.js';

const BW = 320;
const BH = 180;

/** Deterministic pseudo random numbers from a seed. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

const SKY = {
  dusk: ['#1a1022', '#2e1626', '#4f1f24', '#7a3424', '#b0542a', '#d9803a'],
  night: ['#05050a', '#08080f', '#0c0b15', '#110f1c', '#151322', '#1a1726'],
  day: ['#4a4b55', '#5b5a60', '#6e6a66', '#857b6c', '#9b8a70', '#ae9874'],
  none: ['#000', '#000', '#000', '#000', '#000', '#000'],
};

function sky(g, time, h = BH) {
  const bands = SKY[time] || SKY.night;
  const bh = Math.ceil(h / bands.length);
  bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * bh, BW, bh + 1); });
  // dithered seams between bands
  for (let i = 1; i < bands.length; i++) {
    g.fillStyle = bands[i];
    for (let x = (i % 2); x < BW; x += 2) g.fillRect(x, i * bh - 1, 1, 1);
  }
  if (time === 'night') {
    const r = rng(7);
    g.fillStyle = '#3a3646';
    for (let i = 0; i < 40; i++) g.fillRect(Math.floor(r() * BW), Math.floor(r() * h * 0.5), 1, 1);
  }
}

function towers(g, time, seed, baseY, color, lit) {
  const r = rng(seed);
  let x = -4;
  while (x < BW) {
    const w = 8 + Math.floor(r() * 18);
    const h = 30 + Math.floor(r() * 70);
    g.fillStyle = color;
    g.fillRect(x, baseY - h, w, h);
    if (r() < 0.3) g.fillRect(x + Math.floor(w / 2), baseY - h - 8, 1, 8);
    if (r() < 0.25) { g.fillRect(x + 2, baseY - h - 14, 3, 14); } // chimney
    if (time !== 'day') {
      for (let wy = baseY - h + 3; wy < baseY - 2; wy += 4) {
        for (let wx = x + 2; wx < x + w - 1; wx += 3) {
          if (r() < lit) { g.fillStyle = r() < 0.8 ? '#c98a3a' : '#e8d28a'; g.fillRect(wx, wy, 1, 2); }
        }
      }
    }
    x += w + 1 + Math.floor(r() * 4);
  }
}

function smoke(g, t, y0, count = 5) {
  for (let i = 0; i < count; i++) {
    const x = ((i * 71 + t * (6 + i)) % (BW + 60)) - 30;
    const y = y0 + Math.sin(t * 0.3 + i) * 3;
    g.fillStyle = 'rgba(60,56,66,0.35)';
    g.fillRect(Math.round(x), Math.round(y), 26, 4);
    g.fillRect(Math.round(x) + 5, Math.round(y) - 3, 16, 3);
  }
}

function lamp(g, x, groundY, on = true, t = 0) {
  g.fillStyle = '#16141a';
  g.fillRect(x, groundY - 40, 2, 40);
  g.fillRect(x - 3, groundY - 41, 8, 2);
  if (!on) { g.fillStyle = '#2a2730'; g.fillRect(x - 1, groundY - 39, 4, 3); return; }
  const flick = 0.85 + Math.sin(t * 9 + x) * 0.05;
  for (let rr = 18; rr > 0; rr -= 6) {
    g.fillStyle = `rgba(255,179,71,${(0.06 + (18 - rr) * 0.008) * flick})`;
    g.beginPath(); g.arc(x + 1, groundY - 36, rr, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = PAL.lamp;
  g.fillRect(x - 1, groundY - 39, 4, 3);
  g.fillStyle = 'rgba(255,179,71,0.12)';
  g.beginPath(); g.ellipse(x + 1, groundY, 16, 3, 0, 0, Math.PI * 2); g.fill();
}

function ground(g, y, color = '#141217', line = '#1f1c22') {
  g.fillStyle = color; g.fillRect(0, y, BW, BH - y);
  g.fillStyle = line;
  for (let x = 0; x < BW; x += 12) g.fillRect(x, y + 4 + (x % 24 ? 0 : 6), 8, 1);
}

function lowWalls(g, y, seed, color = '#1b1820') {
  const r = rng(seed);
  for (let x = 0; x < BW; x += 30 + Math.floor(r() * 30)) {
    const w = 20 + Math.floor(r() * 30); const h = 14 + Math.floor(r() * 18);
    g.fillStyle = color; g.fillRect(x, y - h, w, h);
    g.fillStyle = '#26222a'; g.fillRect(x, y - h, w, 1);
    if (r() < 0.6) { g.fillStyle = '#c98a3a'; g.fillRect(x + 4, y - h + 5, 3, 3); }
  }
}

const PAINTERS = [
  ['검은 화면', (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, BW, BH); }],
  ['객실', (g, time, t) => {
    sky(g, 'day', 120);
    // moving fields through the windows
    g.fillStyle = '#5a5642'; g.fillRect(0, 70, BW, 50);
    const off = Math.floor(t * 40) % 80;
    g.fillStyle = '#3f3c30';
    for (let x = -off; x < BW; x += 80) { g.fillRect(x, 78, 30, 3); g.fillRect(x + 40, 92, 26, 2); }
    g.fillStyle = '#2d2a26';
    for (let x = -Math.floor(t * 70) % 160; x < BW; x += 160) g.fillRect(x, 64, 12, 8); // broken walls
    // cabin wall with window frames
    g.fillStyle = '#2b1f18'; g.fillRect(0, 0, BW, 30); g.fillRect(0, 118, BW, 62);
    for (let x = 0; x < BW; x += 106) { g.fillStyle = '#2b1f18'; g.fillRect(x, 30, 14, 88); g.fillStyle = '#4a3324'; g.fillRect(x + 12, 30, 2, 88); }
    g.fillStyle = '#3d2a1e'; g.fillRect(0, 118, BW, 4);
    // seats
    g.fillStyle = '#4a1f1c';
    for (let x = 20; x < BW; x += 106) { g.fillRect(x, 126, 70, 30); g.fillStyle = '#5c2622'; g.fillRect(x, 126, 70, 3); g.fillStyle = '#4a1f1c'; }
    g.fillStyle = '#1a120e'; g.fillRect(0, 160, BW, 20);
  }],
  ['승강장', (g, time, t) => {
    sky(g, time);
    towers(g, time, 11, 110, '#1c1420', 0.15);
    g.fillStyle = '#16121a'; g.fillRect(0, 20, BW, 6); // roof
    for (let x = 10; x < BW; x += 60) g.fillRect(x, 26, 4, 96);
    // train
    g.fillStyle = '#231c1c'; g.fillRect(0, 84, 250, 40);
    g.fillStyle = '#2f2420'; g.fillRect(0, 84, 250, 3);
    for (let x = 8; x < 240; x += 26) { g.fillStyle = '#d9a35a'; g.fillRect(x, 92, 14, 9); g.fillStyle = '#231c1c'; g.fillRect(x + 4, 92, 1, 9); g.fillRect(x + 9, 92, 1, 9); }
    g.fillStyle = '#3a2a24'; g.fillRect(250, 78, 30, 46);
    smoke(g, t, 60, 4);
    g.fillStyle = 'rgba(200,200,210,0.25)'; g.fillRect(256 + Math.sin(t) * 3, 60, 18, 18);
    ground(g, 124, '#18151a');
    g.fillStyle = '#3a3030'; g.fillRect(0, 124, BW, 2);
    lamp(g, 290, 160, true, t);
  }],
  ['사무실 문', (g, time, t) => {
    g.fillStyle = '#16131a'; g.fillRect(0, 0, BW, BH);
    g.fillStyle = '#1e1a22'; for (let y = 0; y < 150; y += 10) g.fillRect(0, y, BW, 1);
    g.fillStyle = '#2a1e16'; g.fillRect(118, 34, 84, 120);
    g.fillStyle = '#3a2a1e'; g.fillRect(122, 38, 76, 116);
    g.fillStyle = '#52402e'; g.fillRect(134, 50, 52, 26);
    g.fillStyle = '#c9a96a'; g.fillRect(186, 98, 4, 4);
    g.fillStyle = 'rgba(255,200,120,0.18)'; g.fillRect(122, 150, 76, 4); // light under the door
    g.fillStyle = '#0f0d12'; g.fillRect(0, 154, BW, 26);
    lamp(g, 70, 154, true, t);
  }],
  ['사무실', (g, time, t) => {
    g.fillStyle = '#17141b'; g.fillRect(0, 0, BW, BH);
    // window at night
    g.fillStyle = '#0a0a12'; g.fillRect(200, 22, 90, 60);
    towers(g, 'night', 21, 82, '#121019', 0.1);
    g.fillStyle = '#17141b'; g.fillRect(0, 0, 200, 90); g.fillRect(290, 0, 30, 90); g.fillRect(200, 0, 90, 22);
    g.fillStyle = '#2a2230'; g.fillRect(200, 50, 90, 2); g.fillRect(244, 22, 2, 60);
    // pneumatic tube on the wall
    g.fillStyle = '#5a4a36'; g.fillRect(40, 0, 6, 70); g.fillRect(34, 66, 18, 10); g.fillStyle = '#806a4a'; g.fillRect(36, 70, 14, 2);
    // shelves of files
    g.fillStyle = '#231d18'; g.fillRect(70, 30, 70, 70);
    for (let y = 38; y < 98; y += 15) { g.fillStyle = '#3a2e22'; g.fillRect(70, y, 70, 2); for (let x = 74; x < 136; x += 5) { g.fillStyle = (x * y) % 3 ? '#5a4a3a' : '#7a6448'; g.fillRect(x, y - 10, 4, 10); } }
    // desk with papers and coffee
    g.fillStyle = '#2d2219'; g.fillRect(110, 112, 130, 10); g.fillRect(116, 122, 6, 40); g.fillRect(228, 122, 6, 40);
    g.fillStyle = '#c9bea4'; g.fillRect(124, 104, 22, 8); g.fillRect(150, 106, 18, 6); g.fillRect(128, 100, 16, 4);
    g.fillStyle = '#e8e2d0'; g.fillRect(200, 106, 6, 6);
    g.fillStyle = '#3a2a1e'; g.fillRect(0, 160, BW, 20);
    // hanging lamp
    g.fillStyle = '#0e0c10'; g.fillRect(174, 0, 1, 40);
    g.fillStyle = PAL.lamp; g.fillRect(170, 40, 9, 3);
    g.fillStyle = 'rgba(255,179,71,0.08)'; g.beginPath(); g.moveTo(174, 43); g.lineTo(100, 160); g.lineTo(250, 160); g.fill();
  }],
  ['공터', (g, time, t) => {
    sky(g, 'night');
    g.fillStyle = '#d8d0c0'; g.fillRect(250, 26, 10, 10); g.fillStyle = '#05050a'; g.fillRect(254, 26, 6, 6); // thin moon
    towers(g, 'night', 33, 116, '#0d0c13', 0.04);
    lowWalls(g, 128, 34, '#121017');
    ground(g, 128, '#0f0e12', '#18161c');
    lamp(g, 40, 128, false); lamp(g, 280, 128, false);
    g.fillStyle = 'rgba(120,10,10,0.25)'; g.beginPath(); g.ellipse(160, 150, 40, 6, 0, 0, Math.PI * 2); g.fill();
  }],
  ['지하실', (g, time, t) => {
    g.fillStyle = '#0c0a0e'; g.fillRect(0, 0, BW, BH);
    g.fillStyle = '#16121a';
    for (let y = 0; y < 130; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < BW; x += 16) g.fillRect(x, y, 15, 7);
    // round table
    g.fillStyle = '#2a1e16'; g.beginPath(); g.ellipse(160, 140, 90, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a2a1e'; g.beginPath(); g.ellipse(160, 137, 90, 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a1210'; g.fillRect(150, 150, 20, 30);
    // lamp on the table
    const f = 0.9 + Math.sin(t * 7) * 0.05;
    for (let rr = 60; rr > 0; rr -= 12) { g.fillStyle = `rgba(255,179,71,${0.025 * f})`; g.beginPath(); g.arc(160, 122, rr, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = PAL.lamp; g.fillRect(157, 118, 6, 8); g.fillStyle = '#2a2020'; g.fillRect(156, 126, 8, 2);
    g.fillStyle = 'rgba(80,120,160,0.4)'; g.fillRect(300, 0, 2, 40); // dripping water
    g.fillRect(300, (t * 40) % 120 + 40, 2, 3);
  }],
  ['신고 현장', 'alleyDark'], ['골목', 'alley'],
  ['큰길', 'street'], ['거리', 'street'],
];

function alley(g, time, t, dark) {
  sky(g, dark ? 'night' : time, 60);
  g.fillStyle = '#0e0c12'; g.fillRect(0, 0, 90, BH); g.fillRect(230, 0, 90, BH);
  g.fillStyle = '#16131a';
  for (let y = 10; y < 140; y += 18) { g.fillRect(10, y, 14, 10); g.fillRect(50, y + 6, 12, 8); g.fillRect(250, y + 3, 14, 10); g.fillRect(290, y + 9, 12, 8); }
  if (!dark) { g.fillStyle = '#c98a3a'; g.fillRect(52, 52, 12, 8); g.fillRect(292, 94, 12, 8); }
  // far end of the alley
  g.fillStyle = '#121017'; g.fillRect(90, 40, 140, 100);
  lowWalls(g, 140, 9, '#18151d');
  ground(g, 140, '#0f0d12', '#1a171e');
  g.fillStyle = '#211c24'; g.fillRect(100, 132, 14, 8); g.fillRect(200, 128, 10, 12); // crates
  lamp(g, 120, 140, !dark, t);
  lamp(g, 214, 140, !dark, t);
  if (dark) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, BW, BH); }
}

function street(g, time, t) {
  sky(g, time);
  towers(g, time, 3, 112, time === 'dusk' ? '#2a1a26' : '#121019', 0.18);
  towers(g, time, 5, 124, time === 'dusk' ? '#1e1420' : '#0e0d14', 0.1);
  smoke(g, t, 40, 6);
  lowWalls(g, 136, 12, '#18151d');
  ground(g, 136);
  g.fillStyle = '#24202a'; g.fillRect(0, 150, BW, 2);
  const cartX = (t * 18) % (BW + 60) - 40;
  g.fillStyle = '#2a201a'; g.fillRect(Math.round(cartX), 140, 30, 10);
  g.fillStyle = '#0c0a0e'; g.fillRect(Math.round(cartX) + 3, 149, 6, 5); g.fillRect(Math.round(cartX) + 21, 149, 6, 5);
  for (let x = 30; x < BW; x += 90) lamp(g, x, 150, time !== 'day', t);
}

/**
 * Paints the background for a [배경] place on a 320×180 buffer.
 * @param {CanvasRenderingContext2D} g buffer context
 * @param {{place:string, time:string}} bg
 * @param {number} t seconds, for animation
 */
export function paintBackground(g, bg, t) {
  const place = bg.raw || bg.place || '';
  const hit = PAINTERS.find(([k]) => place.includes(k));
  const p = hit ? hit[1] : 'street';
  if (p === 'alley') alley(g, bg.time, t, false);
  else if (p === 'alleyDark') alley(g, bg.time, t, true);
  else if (p === 'street') street(g, bg.time === 'none' ? 'night' : bg.time, t);
  else p(g, bg.time, t);
}

/** Background buffer size. */
export const BG_W = BW;
export const BG_H = BH;

let buffer = null;

/**
 * Draws a background scaled ×2 to fill the 640×360 screen.
 * @param {CanvasRenderingContext2D} ctx screen context (logical units)
 */
export function drawBackground(ctx, bg, t) {
  if (!buffer) { buffer = document.createElement('canvas'); buffer.width = BW; buffer.height = BH; }
  const g = buffer.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, BW, BH);
  paintBackground(g, bg, t);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buffer, 0, 0, BW * 2, BH * 2);
}
