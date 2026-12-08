// Every place in the scenario, painted as lit planes (src/art/lit.js, the pixelcore method).
// Painters lay down shapes, materials and albedo steps only; light comes from the scene's
// ambient, key and lamps. Each place also names its moving parts (smoke, steam, flicker,
// scrolling scenery), drawn per frame in whole pixels and held steps.
//
// Planes are PW wide (the widest screen plus a parallax margin) and 360 tall; the middle
// 640 px is the safe area every screen shows.
import { createLitScene, rng } from './lit.js';

export const H = 360;
/** Widest logical screen width the game supports (src/engine/screen.js). */
export const W_MAX = 864;
const M = 32;
/** Plane width: the widest screen plus a margin each side for parallax and sway. */
export const PW = W_MAX + 2 * M;
const CX = PW / 2;

/** Light and air for a time of day. */
const TIMES = {
  night: {
    sky: ['#04040a', '#070710', '#0a0a16', '#0e0d1c', '#131122', '#181528'],
    env: { ambient: 0.16, ambientColor: '#4a4a6a', key: { x: 0.5, y: -0.8, power: 0.3, color: '#8a96c8' }, haze: '#14121e' },
    win: '#f0a858', winDim: '#6a4224', lamp: '#ffb45a', moon: true,
  },
  dusk: {
    sky: ['#170e1e', '#2a1424', '#441a24', '#682824', '#963e28', '#c4622e', '#de8a3e'],
    env: { ambient: 0.2, ambientColor: '#6a3a40', key: { x: -0.7, y: -0.5, power: 0.42, color: '#ff8a4a' }, haze: '#3a1c22' },
    win: '#ffc070', winDim: '#7a4428', lamp: '#ffc070', sun: true,
  },
  day: {
    sky: ['#3e4a5a', '#4e5a66', '#626a70', '#7a7c76', '#948c7a', '#ae9c80'],
    env: { ambient: 0.34, ambientColor: '#8a8a90', key: { x: 0.4, y: -0.8, power: 0.4, color: '#f0e2c4' }, haze: '#6a6660' },
    win: '#8a8270', winDim: '#4a4640', lamp: '#f0d8a8',
  },
  none: { sky: ['#000000'], env: { ambient: 0, key: { x: 0, y: -1, power: 0, color: '#000000' } }, win: '#000', winDim: '#000', lamp: '#000' },
};

// ---------- shared pieces ----------

function paintSky(p, T, R, horizon) {
  const bands = T.sky;
  const bh = Math.ceil(horizon / Math.max(1, bands.length - 1));
  for (let k = 0; k < bands.length; k++) p.emitRect(0, k * bh, PW, k === bands.length - 1 ? H : bh + 1, bands[k]);
  // dithered seams, two px deep (clusters, not speckle)
  for (let k = 1; k < bands.length; k++) {
    for (let x = 0; x < PW; x += 4) { p.emitRect(x, k * bh - 2, 2, 2, bands[k]); p.emitRect(x + 2, k * bh, 2, 2, bands[k - 1]); }
  }
  if (T.moon) {
    p.ellipse(CX + 170, 44, 9, 9, null, 0, { emit: '#cfc6ae' });
    p.ellipse(CX + 167, 42, 3, 2, null, 0, { emit: '#aaa08a' });
    for (let i = 0; i < 46; i++) p.emitRect(Math.floor(R() * PW), Math.floor(R() * horizon * 0.55), 2, 1, R() < 0.3 ? '#7a7690' : '#3a3850');
  }
  if (T.sun) {
    p.ellipse(CX - 150, horizon - 26, 22, 22, null, 0, { emit: '#f2a050' });
    p.ellipse(CX - 150, horizon - 26, 15, 15, null, 0, { emit: '#ffd08a' });
  }
}

/** A row of buildings with roofs, chimneys and lit windows in clusters. */
function skyline(p, R, T, base, minH, maxH, mat, lit, wmin = 22, wmax = 60, win = 3) {
  let x = -8;
  while (x < PW) {
    const w = Math.floor(wmin + R() * (wmax - wmin));
    const h = Math.floor(minH + R() * (maxH - minH));
    const top = base - h;
    p.rect(x, top, w, h + 2, mat, R() < 0.5 ? 0 : -1);
    const roof = R();
    if (roof < 0.3) p.poly([[x, top], [x + w / 2, top - 10], [x + w, top]], mat, 0);
    else if (roof < 0.5) p.rect(x + 2, top - 4, w - 4, 4, mat, -1);
    if (R() < 0.5) p.rect(x + 4 + Math.floor(R() * (w - 10)), top - 14, 4, 14, mat, -1);
    for (let wy = top + 6; wy < base - 8; wy += win * 3) {
      for (let wx = x + 4; wx < x + w - 5; wx += win * 2 + 2) {
        const r = R();
        if (r < lit) p.emitRect(wx, wy, win, win + 1, T.win);
        else if (r < lit + 0.2) p.emitRect(wx, wy, win, win + 1, T.winDim);
      }
    }
    x += w + (R() < 0.25 ? 2 + Math.floor(R() * 6) : 0);
  }
}

/** Brick courses: mortar a step darker, bricks a step apart. */
const brickBase = (R) => (x, y) => {
  const row = Math.floor(y / 5);
  const off = row % 2 ? 6 : 0;
  if (y % 5 === 0 || (x + off) % 12 === 0) return -2;
  return ((x + off) / 12 + row * 7) % 5 < 1 ? 1 : (((x * 13 + row * 29) % 11) < 2 ? -1 : 0);
};

/** Cobbles on a tilted plane: rows grow toward the viewer, joints a step down. */
function cobbles(p, horizon, R, mat = 'stone') {
  let y = horizon;
  let row = 0;
  while (y < H) {
    const h = Math.max(2, Math.round(2 + (y - horizon) * 0.06));
    const sw = Math.round(h * 2.6);
    const off = row % 2 ? Math.floor(sw / 2) : 0;
    for (let x = -off; x < PW; x += sw) {
      const b = R() < 0.18 ? -1 : 0;
      p.rect(x, y, sw, h, mat, -2, { floor: true, ny: -1 });
      p.rect(x + 1, y + 1, sw - 2, h - 1, mat, b, { floor: true, ny: -1 });
      if (h >= 4) p.rect(x + 2, y + 1, sw - 5, 1, mat, b + 1, { floor: true, ny: -1 });
    }
    y += h; row++;
  }
}

function boards(p, horizon, mat = 'wood') {
  let y = horizon;
  let k = 0;
  while (y < H) {
    const h = Math.max(2, Math.round(2 + (y - horizon) * 0.08));
    p.rect(0, y, PW, h, mat, k % 3 === 0 ? -1 : 0, { floor: true, ny: -1 });
    p.rect(0, y, PW, 1, mat, -2, { floor: true, ny: -1 });
    y += h; k++;
  }
}

/** A lamp post on the near plane, with its light. */
function lampPost(sc, p, x, top, floorY, dir, T, power = 1.15) {
  p.rect(x - 1, top, 3, floorY - top, 'metal', 0);
  p.rect(x - 4, floorY - 6, 9, 6, 'metal', 0);
  p.rect(x, top, 14 * dir, 2, 'metal', 0);
  p.rect(x + 12 * dir - 3, top + 2, 7, 4, 'metal', 1);
  p.emitRect(x + 12 * dir - 2, top + 6, 5, 3, T.lamp);
  sc.lamp({ x: x + 12 * dir, y: top + 8, r: 120, power, color: T.lamp, plane: p.id, flicker: true, down: 2.2 });
}

/** A brick facade with a doorway and a couple of shuttered windows. */
function facade(p, R, T, x0, x1, top, base, doorAt) {
  p.rect(x0, top, x1 - x0, base - top, 'brick', brickBase(R));
  p.rect(x0, top, x1 - x0, 3, 'stone', 0);
  const dx = doorAt;
  p.rect(dx, base - 44, 26, 44, null);
  p.rect(dx - 3, base - 47, 32, 3, 'stone', 0);
  p.rect(dx + 2, base - 42, 22, 42, 'wood', -2);
  for (let wy = top + 16; wy < base - 60; wy += 34) {
    for (let wx = x0 + 10; wx < x1 - 24; wx += 40) {
      if (Math.abs(wx - dx) < 30) continue;
      p.rect(wx, wy, 16, 20, 'glass', 0);
      if (R() < 0.35) p.emitRect(wx + 2, wy + 2, 12, 16, T.win);
      p.rect(wx - 2, wy + 20, 20, 2, 'stone', 1);
      p.rect(wx + 7, wy, 2, 20, 'wood', 0);
    }
  }
}

// ---------- places ----------

function street(sc, T, R, o) {
  const hz = o.horizon;
  paintSky(sc.plane('sky'), T, R, hz);
  skyline(sc.plane('far', { par: 0.1, haze: 0.5, ambient: 0.1 }), R, T, hz + 2, 60, 130, 'far', 0.05, 18, 46, 2);
  skyline(sc.plane('mid', { par: 0.25, haze: 0.22 }), R, T, hz + 2, 40, 96, 'slate', 0.12, 40, 90, 3);
  const near = sc.plane('near', { par: 0.5, haze: 0.05 });
  facade(near, R, T, 0, CX - 210, 30, hz + 4, CX - 300);
  facade(near, R, T, CX + 200, PW, 26, hz + 4, CX + 250);
  // awnings over the shopfronts
  near.poly([[CX - 260, hz - 58], [CX - 210, hz - 58], [CX - 200, hz - 44], [CX - 270, hz - 44]], 'cloth', 0);
  near.poly([[CX + 210, hz - 62], [CX + 270, hz - 62], [CX + 280, hz - 48], [CX + 200, hz - 48]], 'cloth', -1);
  const floor = sc.plane('floor', { par: 0.6 });
  cobbles(floor, hz, R);
  lampPost(sc, near, CX - 226, hz - 100, hz + 40, 1, T);
  lampPost(sc, near, CX + 226, hz - 104, hz + 40, -1, T);
  sc.lamp({ x: CX - 214, y: hz + 30, r: 130, power: 0.9, color: T.lamp, plane: 'floor', flicker: true, squash: 3.2 });
  sc.lamp({ x: CX + 214, y: hz + 30, r: 130, power: 0.9, color: T.lamp, plane: 'floor', flicker: true, squash: 3.2 });
  if (o.front) front(sc, T);
  return { smoke: 5, smokeY: [40, 120] };
}

function alley(sc, T, R, o) {
  const hz = o.horizon;
  const market = o.kind === 'market';
  paintSky(sc.plane('sky'), T, R, hz);
  // the far end of the alley: a lit back wall, stairs, a window
  const far = sc.plane('far', { par: 0.12, haze: 0.4 });
  skyline(far, R, T, hz - 30, 30, 80, 'far', 0.04, 20, 40, 2);
  far.rect(CX - 170, hz - 110, 340, 114, 'brick', brickBase(R));  // wider than the gap between the walls, so no sky shows at their feet
  far.rect(CX - 30, hz - 70, 22, 28, 'glass', 0); far.emitRect(CX - 28, hz - 68, 18, 24, T.win);
  for (let k = 0; k < 8; k++) far.rect(CX + 30 + k * 6, hz - k * 6, 30, 6, 'stone', 0);
  sc.lamp({ x: CX - 19, y: hz - 56, r: 60, power: 0.6, color: T.win, plane: 'far' });
  // the walls: two tall planes close on both sides
  const near = sc.plane('near', { par: 0.45, haze: 0.05 });
  const wl = CX - 150; const wr = CX + 150;
  near.poly([[0, 0], [wl, 30], [wl, hz + 4], [0, hz + 40]], 'brick', brickBase(R));
  near.poly([[PW, 0], [wr, 26], [wr, hz + 4], [PW, hz + 40]], 'brick', brickBase(R));
  // pipes, a door, a laundry line
  near.rect(wl - 26, 30, 4, hz - 30, 'metal', 0);
  near.rect(wr + 30, 26, 4, hz - 22, 'metal', 0);
  near.rect(wl - 70, hz - 40, 30, 46, 'wood', -1);
  for (let x = wl + 4; x < wr - 4; x += 2) near.rect(x, 60 + Math.round(Math.sin((x - wl) / (wr - wl) * Math.PI) * 14), 2, 1, 'metal', -1);
  [[wl + 40, 'cloth', 18], [wl + 90, 'paper', 14], [wl + 150, 'cloth', 20], [wl + 210, 'paper', 16]].forEach(([x, m, h]) => {
    const y = 62 + Math.round(Math.sin((x - wl) / (wr - wl) * Math.PI) * 14);
    near.rect(x, y, 14, h, m, 0);
  });
  if (market) {
    near.poly([[wl - 120, hz - 70], [wl - 10, hz - 64], [wl - 4, hz - 50], [wl - 126, hz - 54]], 'cloth', 0);
    near.poly([[wr + 10, hz - 66], [wr + 120, hz - 72], [wr + 126, hz - 56], [wr + 4, hz - 50]], 'cloth', -1);
  }
  const floor = sc.plane('floor', { par: 0.6 });
  cobbles(floor, hz, R);
  // crates and barrels on the floor plane, against the walls
  const crates = (x, y, n) => { for (let k = 0; k < n; k++) { floor.rect(x + k * 4, y - 18 - k * 16, 22, 18, 'wood', 0); floor.rect(x + k * 4, y - 9 - k * 16, 22, 1, 'wood', -2); } };
  crates(wl - 60, hz + 26, 2);
  floor.ellipse(wr + 50, hz + 12, 10, 16, 'wood', 0);
  floor.rect(wr + 40, hz + 2, 20, 2, 'metal', 0);
  if (market) { crates(wr + 74, hz + 30, 1); for (let k = 0; k < 6; k++) floor.ellipse(wr + 80 + k * 3, hz + 8 - (k % 2) * 2, 2, 2, 'cloth', 1); }
  // a puddle that catches the window light
  floor.ellipse(CX + 10, hz + 70, 34, 4, 'glass', 0, { floor: true, ny: -1 });
  floor.emitRect(CX - 2, hz + 69, 10, 1, T.winDim);
  // one bracket lamp on the left wall
  near.rect(wl - 4, hz - 112, 18, 2, 'metal', 0);
  near.rect(wl + 10, hz - 110, 6, 5, 'metal', 1);
  near.emitRect(wl + 11, hz - 105, 4, 3, T.lamp);
  sc.lamp({ x: wl + 13, y: hz - 100, r: 150, power: 1.1, color: T.lamp, plane: 'near', flicker: true, down: 2.4 });
  sc.lamp({ x: wl + 30, y: hz + 34, r: 120, power: 0.8, color: T.lamp, plane: 'floor', flicker: true, squash: 3 });
  if (o.front) front(sc, T);
  return { smoke: 3, smokeY: [70, 140] };
}

function lot(sc, T, R, o) {
  const hz = o.horizon;
  paintSky(sc.plane('sky'), T, R, hz);
  skyline(sc.plane('far', { par: 0.1, haze: 0.5 }), R, T, hz, 40, 110, 'far', 0.03, 20, 50, 2);
  const mid = sc.plane('mid', { par: 0.3, haze: 0.15 });
  // a broken fence across the lot
  for (let x = 0; x < PW; x += 14) {
    if (R() < 0.18) continue;
    const h = 24 + Math.floor(R() * 14);
    mid.rect(x, hz - h + 4, 8, h, 'wood', R() < 0.3 ? -1 : 0);
  }
  mid.rect(0, hz - 14, PW, 3, 'wood', -1);
  const floor = sc.plane('floor', { par: 0.6 });
  floor.rect(0, hz, PW, H - hz, 'stone', (x, y) => ((x * 7 + y * 13) % 17 < 2 ? -1 : 0), { floor: true, ny: -1 });
  for (let i = 0; i < 70; i++) floor.rect(Math.floor(R() * PW), hz + 4 + Math.floor(R() * (H - hz - 8)), 3 + Math.floor(R() * 4), 2, 'green', 0, { floor: true, ny: -1 });
  // one far lamp, the moon does the rest
  lampPost(sc, mid, CX + 260, hz - 70, hz + 4, -1, T, 0.7);
  return { smoke: 2, smokeY: [90, 150] };
}

function office(sc, T, R, o) {
  const hz = 262;
  const out = sc.plane('out');
  paintSky(out, T, R, 150);
  skyline(out, R, T, 160, 30, 80, 'far', 0.18, 14, 34, 2);
  const room = sc.plane('room', { ambient: 0.14 });
  room.rect(0, 0, PW, hz, 'plaster', (x, y) => ((x * 3 + y * 5) % 23 < 1 ? -1 : 0));
  room.rect(0, hz - 30, PW, 30, 'wood', 0);
  room.rect(0, hz - 31, PW, 2, 'wood', 1);
  // the window onto the city
  const wx = CX + 70; const wy = 40;
  room.rect(wx, wy, 160, 120, null);
  room.rect(wx - 4, wy - 4, 168, 4, 'wood', 0); room.rect(wx - 4, wy + 120, 168, 6, 'wood', 1);
  room.rect(wx - 4, wy, 4, 120, 'wood', 0); room.rect(wx + 160, wy, 4, 120, 'wood', 0);
  room.rect(wx + 78, wy, 4, 120, 'wood', 0); room.rect(wx, wy + 58, 160, 3, 'wood', 0);
  // a bookshelf, full and uneven
  const bx = CX - 250;
  room.rect(bx, 40, 140, 190, 'wood', -1);
  for (let sy = 52; sy < 220; sy += 34) {
    room.rect(bx, sy + 26, 140, 4, 'wood', 1);
    let x = bx + 4;
    while (x < bx + 134) {
      const w = 4 + Math.floor(R() * 5); const h = 16 + Math.floor(R() * 9);
      room.rect(x, sy + 26 - h, w, h, ['cloth', 'leather', 'paper', 'green'][Math.floor(R() * 4)], R() < 0.4 ? -1 : 0);
      x += w + (R() < 0.15 ? 4 : 0);
    }
  }
  // filing cabinet and a coat stand
  room.rect(CX + 260, 150, 50, 82, 'metal', 0);
  for (let k = 0; k < 3; k++) { room.rect(CX + 262, 154 + k * 26, 46, 1, 'metal', -2); room.rect(CX + 280, 162 + k * 26, 10, 2, 'metal', 2); }
  room.rect(CX - 60, 70, 3, 160, 'wood', 0); room.rect(CX - 70, 70, 23, 3, 'wood', 0);
  room.ellipse(CX - 64, 92, 9, 22, 'cloth', -1);
  const fl = sc.plane('floor');
  boards(fl, hz);
  // the desk in front, with papers and a mug
  const fore = sc.plane('fore');
  fore.rect(CX - 150, 196, 300, 10, 'wood', 1);
  fore.rect(CX - 146, 206, 14, 60, 'wood', -1); fore.rect(CX + 132, 206, 14, 60, 'wood', -1);
  fore.rect(CX - 120, 190, 40, 6, 'paper', 1); fore.rect(CX - 112, 186, 34, 4, 'paper', 2);
  fore.rect(CX + 60, 182, 10, 14, 'plaster', 2);
  // the hanging lamp is the room's light
  fore.rect(CX - 1, 0, 2, 60, 'metal', 0);
  fore.poly([[CX - 16, 74], [CX + 16, 74], [CX + 8, 60], [CX - 8, 60]], 'metal', 1);
  fore.emitRect(CX - 10, 74, 20, 2, T.lamp === '#000' ? '#ffb45a' : '#ffb45a');
  for (const id of ['room', 'floor', 'fore']) sc.lamp({ x: CX, y: 80, r: 260, power: 1.1, color: '#ffb45a', plane: id, down: 1.4, squash: 1.6 });
  sc.lamp({ x: wx + 80, y: wy + 60, r: 120, power: T.sun ? 0.7 : 0.25, color: T.sun ? '#ff8a4a' : '#6a7aa8', plane: 'room' });
  return { dust: true };
}

function officeDoor(sc, T, R) {
  const hz = 262;
  const wall = sc.plane('wall', { ambient: 0.1 });
  wall.rect(0, 0, PW, hz, 'plaster', (x, y) => ((x * 5 + y * 3) % 29 < 1 ? -1 : 0));
  wall.rect(0, hz - 60, PW, 60, 'wood', (x) => (x % 30 === 0 ? -2 : 0));
  wall.rect(0, hz - 62, PW, 3, 'wood', 1);
  // the door, its glass lit from the office inside
  wall.rect(CX - 50, 60, 100, hz - 60, 'wood', 0);
  wall.rect(CX - 56, 54, 112, 6, 'wood', 1);
  wall.rect(CX - 36, 76, 72, 70, 'glass', 0);
  wall.emitRect(CX - 34, 78, 68, 66, '#c48a4a');
  wall.rect(CX - 1, 76, 2, 70, 'wood', 0);
  wall.rect(CX - 30, 160, 60, 16, 'paper', 1);
  wall.rect(CX + 34, 180, 6, 4, 'metal', 2);
  sc.lamp({ x: CX, y: 110, r: 140, power: 0.6, color: '#ffb45a', plane: 'wall' });
  // a sconce down the corridor
  wall.rect(CX + 200, 90, 8, 12, 'metal', 0); wall.emitRect(CX + 201, 84, 6, 6, '#ffb45a');
  sc.lamp({ x: CX + 204, y: 86, r: 150, power: 0.9, color: '#ffb45a', plane: 'wall', flicker: true });
  const fl = sc.plane('floor');
  boards(fl, hz);
  sc.lamp({ x: CX, y: hz + 10, r: 160, power: 0.5, color: '#ffb45a', plane: 'floor', squash: 2.5 });
  return {};
}

function train(sc, T, R) {
  // scenery outside, painted tileable so it can scroll past
  const out = sc.plane('out', { haze: 0.15 });
  paintSky(out, TIMES.day, R, 150);
  let y = 120;
  for (let x = 0; x < PW; x += 2) { const h = Math.round(18 + Math.sin(x / 70) * 10 + Math.sin(x / 23) * 4); out.rect(x, y - h, 2, 200, 'green', -1); }
  for (let x = 0; x < PW; x += 2) { const h = Math.round(8 + Math.sin(x / 41 + 2) * 6); out.rect(x, 150 - h, 2, 200, 'green', 0); }
  for (let x = 20; x < PW; x += 150) { out.rect(x, 88, 3, 80, 'wood', 0); out.rect(x - 8, 92, 19, 2, 'wood', 0); }
  y = 0;
  const cabin = sc.plane('cabin', { ambient: 0.2 });
  cabin.rect(0, 0, PW, 300, 'wood', (x, yy) => ((x % 46) === 0 ? -2 : yy % 40 === 0 ? -1 : 0));
  cabin.rect(0, 20, PW, 4, 'metal', 1);
  for (let x = CX - 360; x < CX + 360; x += 180) {
    cabin.rect(x, 50, 120, 100, null);
    cabin.rect(x - 4, 46, 128, 4, 'wood', 2); cabin.rect(x - 4, 150, 128, 6, 'wood', 2);
    cabin.rect(x - 14, 40, 14, 130, 'cloth', 0); cabin.rect(x + 120, 40, 14, 130, 'cloth', -1);
    sc.lamp({ x: x + 60, y: 100, r: 150, power: 0.75, color: '#e8dcc0', plane: 'cabin', down: 1.8 });
    sc.lamp({ x: x + 60, y: 230, r: 120, power: 0.5, color: '#e8dcc0', plane: 'seats', down: 1.4 });
  }
  cabin.rect(0, 30, PW, 4, 'metal', 0);
  const seats = sc.plane('seats');
  for (let x = CX - 400; x < CX + 400; x += 180) {
    seats.rect(x, 170, 70, 90, 'leather', 0); seats.rect(x + 4, 174, 62, 30, 'leather', 1);
    seats.rect(x, 252, 70, 12, 'wood', -1);
  }
  boards(seats, 280);
  return { scroll: 'out' };
}

function platform(sc, T, R, o) {
  const hz = 236;
  paintSky(sc.plane('sky'), T, R, hz);
  skyline(sc.plane('far', { par: 0.1, haze: 0.45 }), R, T, hz - 20, 40, 100, 'far', 0.06, 18, 40, 2);
  const roof = sc.plane('roof', { par: 0.3 });
  roof.rect(0, 0, PW, 26, 'slate', 0);
  for (let x = 0; x < PW; x += 60) {
    roof.rect(x, 26, 6, hz - 26, 'metal', 0);
    roof.poly([[x + 6, 26], [x + 30, 26], [x + 6, 50]], 'metal', -1);
  }
  for (let x = 30; x < PW; x += 120) {
    roof.rect(x, 26, 2, 30, 'metal', 0); roof.rect(x - 6, 56, 14, 6, 'metal', 1);
    roof.emitRect(x - 3, 62, 8, 2, T.lamp);
    sc.lamp({ x, y: 66, r: 110, power: 0.9, color: T.lamp, plane: 'roof', flicker: true, down: 2.4 });
    sc.lamp({ x, y: hz + 30, r: 90, power: 0.6, color: T.lamp, plane: 'floor', squash: 2.6 });
  }
  // the train at the platform: body, windows, wheels
  const tr = sc.plane('train', { par: 0.4 });
  tr.rect(0, 100, CX - 40, hz - 90, 'metal', 0);
  tr.rect(0, 96, CX - 40, 6, 'metal', 1);
  for (let x = 20; x < CX - 70; x += 52) { tr.rect(x, 116, 34, 30, 'glass', 0); if (R() < 0.6) tr.emitRect(x + 2, 118, 30, 26, T.win); }
  for (let x = 30; x < CX - 50; x += 70) tr.ellipse(x, hz + 2, 12, 12, 'metal', -1);
  const fl = sc.plane('floor', { par: 0.6 });
  fl.rect(0, hz, PW, H - hz, 'stone', (x, y) => ((x % 40 === 0 || (y - hz) % 18 === 0) ? -2 : 0), { floor: true, ny: -1 });
  fl.rect(0, hz + 4, PW, 3, 'paper', 1, { floor: true, ny: -1 });
  return { steam: true, smokeY: [80, 200] };
}

function basement(sc, T, R) {
  const hz = 250;
  const wall = sc.plane('wall', { ambient: 0.05, haze: 0.1 });
  wall.rect(0, 0, PW, hz, 'stone', (x, y) => { const row = Math.floor(y / 9); const off = row % 2 ? 9 : 0; return (y % 9 === 0 || (x + off) % 18 === 0) ? -2 : (((x + row * 31) % 7) < 1 ? -1 : 0); });
  // arches
  for (const ax of [CX - 260, CX, CX + 260]) {
    wall.rect(ax - 50, 40, 100, hz - 40, null);
    wall.ellipse(ax, 40, 50, 30, null);
    wall.rect(ax - 50, 40, 100, hz - 40, 'stone', -3);
    wall.ellipse(ax, 40, 50, 30, 'stone', -3);
    wall.ellipse(ax, 40, 44, 24, 'stone', -4);
    wall.rect(ax - 44, 40, 88, hz - 40, 'stone', -4);
  }
  // shelves with jars and books in the side arches
  for (const ax of [CX - 260, CX + 260]) {
    for (let sy = 100; sy < 230; sy += 40) {
      wall.rect(ax - 40, sy, 80, 3, 'wood', 1);
      for (let x = ax - 36; x < ax + 36; x += 8) wall.rect(x, sy - 12 - Math.floor(R() * 6), 6, 12, ['glass', 'leather', 'paper'][Math.floor(R() * 3)], 0);
    }
  }
  const fl = sc.plane('floor');
  fl.rect(0, hz, PW, H - hz, 'stone', (x, y) => ((x % 24 === 0 || (y - hz) % 12 === 0) ? -2 : 0), { floor: true, ny: -1 });
  const fore = sc.plane('fore');
  fore.ellipse(CX, 262, 150, 26, 'wood', 1, { ny: -1 });
  fore.rect(CX - 150, 262, 300, 14, 'wood', -1);
  fore.rect(CX - 10, 276, 20, 40, 'wood', -2);
  // candles on the round table: the only warm light down here
  [[-80, 252], [0, 246], [80, 252]].forEach(([dx, cy], k) => {
    fore.rect(CX + dx - 2, cy - 10, 4, 10, 'paper', 2);
    fore.emitRect(CX + dx - 1, cy - 14, 2, 4, '#ffcc66');
    for (const id of ['wall', 'floor', 'fore']) sc.lamp({ x: CX + dx, y: cy - 14, r: 170, power: 0.75, color: '#ff9a40', plane: id, flicker: k === 1, down: 1.2, squash: 2 });
  });
  return { dust: true };
}

/**
 * Lets an indoor painter drawn for one horizon serve another (battles stand on a higher floor).
 * Every y is remapped piecewise: the wall [0, from] onto [0, to], the floor [from, H] onto [to, H].
 * @returns {object} a scene with the same plane()/lamp() calls
 */
function reflow(sc, from, to) {
  if (from === to) return sc;
  const Y = (y) => (y <= from ? y * to / from : to + (y - from) * (H - to) / (H - from));
  const S = (y, h) => Y(y + h) - Y(y);
  const wrap = (p) => ({
    rect: (x, y, w, h, ...a) => p.rect(x, Math.round(Y(y)), w, Math.max(1, Math.round(S(y, h))), ...a),
    ellipse: (cx, cy, rx, ry, ...a) => p.ellipse(cx, Math.round(Y(cy)), rx, Math.max(1, Math.round(ry * (cy <= from ? to / from : (H - to) / (H - from)))), ...a),
    emitRect: (x, y, w, h, c) => p.emitRect(x, Math.round(Y(y)), w, Math.max(1, Math.round(S(y, h))), c),
  });
  return {
    plane: (id, o) => wrap(sc.plane(id, o)),
    lamp: (l) => sc.lamp({ ...l, y: Math.round(Y(l.y)) }),
  };
}

/** 제3관문: a colossal stone double door with carved bands, pillars, scattered old armour and erosion mist. */
function gate(scene, T, R, o = {}) {
  const hz = 245;
  const sc = reflow(scene, hz, o.front ? o.horizon : hz);
  const wall = sc.plane('wall', { ambient: 0.05, haze: 0.2 });
  wall.rect(0, 0, PW, hz, 'stone', (x, y) => (((x * 5 + y * 11) % 29) < 2 ? -2 : 0));
  // the door: two leaves under a round arch, carved in bands
  wall.ellipse(CX, 70, 150, 60, 'stone', 1);
  wall.rect(CX - 150, 70, 300, hz - 70, 'stone', 1);
  wall.rect(CX - 130, 60, 260, hz - 60, 'slate', -1);
  wall.rect(CX - 2, 60, 4, hz - 60, 'slate', -4);
  for (let y = 80; y < hz - 10; y += 26) {
    wall.rect(CX - 124, y, 248, 3, 'slate', 1);
    for (let x = CX - 116; x < CX + 116; x += 20) if (x < CX - 6 || x > CX + 6) wall.rect(x, y + 8, 10, 10, 'slate', 0);
  }
  // the crack of light down the middle: the door is about to give
  wall.emitRect(CX - 1, 90, 2, hz - 100, '#3f7a52');
  // pillars
  for (const px of [CX - 200, CX + 172]) {
    wall.rect(px, 20, 28, hz - 20, 'stone', 2);
    wall.rect(px - 4, 14, 36, 8, 'stone', 1);
    wall.rect(px - 4, hz - 10, 36, 10, 'stone', 1);
  }
  // erosion veins climbing the stone
  for (let k = 0; k < 12; k++) {
    let x = Math.floor(R() * PW); let y = hz - 10 - Math.floor(R() * 60);
    for (let n = 0; n < 18; n++) { wall.emitRect(x, y, 2, 2, n % 3 ? '#3f6a4a' : '#6fbf7a'); x += Math.floor(R() * 5) - 2; y -= 3; }
  }
  const fl = sc.plane('floor');
  fl.rect(0, hz, PW, H - hz, 'stone', (x, y) => ((x % 40 === 0 || (y - hz) % 18 === 0) ? -2 : 0), { floor: true, ny: -1 });
  // old armour left lying where it fell
  for (let k = 0; k < 9; k++) {
    const x = Math.floor(R() * (PW - 40)) + 20; const y = hz + 8 + Math.floor(R() * (H - hz - 30));
    fl.ellipse(x, y, 6, 4, 'metal', 0); fl.rect(x + 6, y - 1, 10, 3, 'metal', -1);
  }
  // low erosion mist and two braziers of green fire
  for (const bx of [CX - 186, CX + 186]) {
    fl.rect(bx - 8, hz - 4, 16, 10, 'metal', 0);
    fl.emitRect(bx - 5, hz - 10, 10, 6, '#6fdc8a');
    for (const id of ['wall', 'floor']) sc.lamp({ x: bx, y: hz - 8, r: 160, power: 0.7, color: '#5fd08a', plane: id, flicker: true, down: 1.2 });
  }
  sc.lamp({ x: CX, y: 150, r: 120, power: 0.4, color: '#5fd08a', plane: 'wall' });
  if (o.front) front(scene);
  return { dust: true };
}

/** 아발론 갱도: a dug tunnel with timber props, a rail track, glowing fungus and one hanging lamp. */
function tunnel(scene, T, R, o = {}) {
  const hz = 240;
  const sc = reflow(scene, hz, o.front ? o.horizon : hz);
  const back = sc.plane('wall', { ambient: 0.04, haze: 0.2 });
  back.rect(0, 0, PW, hz, 'stone', (x, y) => (((x * 7 + y * 13) % 23) < 2 ? -2 : (((x + y * 3) % 11) < 1 ? 1 : 0)));
  // the tunnel mouth going on into the dark
  back.ellipse(CX, 150, 120, 110, 'stone', -5);
  back.rect(CX - 120, 150, 240, hz - 150, 'stone', -5);
  back.ellipse(CX, 160, 70, 70, 'far', -2);
  back.rect(CX - 70, 160, 140, hz - 160, 'far', -2);
  // timber frames
  for (const fx of [CX - 330, CX - 150, CX + 150, CX + 330]) {
    back.rect(fx - 10, 40, 14, hz - 40, 'wood', 0);
    back.rect(fx + 4, 40, 3, hz - 40, 'wood', -2);
  }
  back.rect(CX - 360, 34, 240, 12, 'wood', 0);
  back.rect(CX + 120, 34, 240, 12, 'wood', 0);
  // erosion: veins of sickly green light in the rock
  for (let k = 0; k < 9; k++) {
    let x = Math.floor(R() * PW); let y = 30 + Math.floor(R() * 160);
    for (let n = 0; n < 14; n++) { back.emitRect(x, y, 2, 2, n % 3 ? '#3f6a4a' : '#6fbf7a'); x += Math.floor(R() * 5) - 2; y += 2; }
  }
  const fl = sc.plane('floor');
  fl.rect(0, hz, PW, H - hz, 'stone', (x, y) => (((x * 3 + y * 7) % 17) < 2 ? -2 : 0), { floor: true, ny: -1 });
  // rails into the mouth
  for (let y = hz + 4; y < H; y += 10) fl.rect(CX - 60 - (y - hz) * 0.6, y, 120 + (y - hz) * 1.2, 3, 'wood', -1);
  fl.rect(CX - 40, hz, 3, H - hz, 'metal', 1); fl.rect(CX + 37, hz, 3, H - hz, 'metal', 1);
  // fungus clumps at the foot of the walls
  for (const [x, y] of [[CX - 290, hz + 6], [CX + 260, hz + 10], [CX - 120, hz + 4]]) {
    for (let k = 0; k < 6; k++) fl.emitRect(x + k * 4, y - (k % 3) * 2, 3, 3, k % 2 ? '#5aa070' : '#8fe0a0');
    sc.lamp({ x: x + 12, y, r: 90, power: 0.4, color: '#5fd08a', plane: 'floor', down: 1 });
    sc.lamp({ x: x + 12, y, r: 70, power: 0.25, color: '#5fd08a', plane: 'wall', down: 1 });
  }
  // the one hanging lamp
  const fore = sc.plane('fore');
  fore.rect(CX + 190, 0, 2, 70, 'metal', -1);
  fore.rect(CX + 184, 70, 14, 12, 'metal', 0);
  fore.emitRect(CX + 187, 73, 8, 7, T.lamp || '#ffb45a');
  for (const id of ['wall', 'floor', 'fore']) sc.lamp({ x: CX + 191, y: 78, r: 180, power: 0.8, color: '#ff9a48', plane: id, flicker: true, down: 1.3, squash: 1.6 });
  if (o.front) front(scene);
  return { dust: true };
}

/** 카이어웬트 정비창: a high workshop of iron girders, gears, a half-built machine and furnace light. */
function workshop(scene, T, R, o = {}) {
  const hz = 250;
  const sc = reflow(scene, hz, o.front ? o.horizon : hz);
  const wall = sc.plane('wall', { ambient: 0.07, haze: 0.15 });
  wall.rect(0, 0, PW, hz, 'brick', (x, y) => { const row = Math.floor(y / 6); return (y % 6 === 0 || (x + (row % 2 ? 6 : 0)) % 12 === 0) ? -2 : 0; });
  // tall windows with the city's smoke behind
  for (const wx of [CX - 300, CX - 120, CX + 60, CX + 240]) {
    wall.rect(wx, 30, 60, 120, 'glass', 0);
    for (let k = 1; k < 4; k++) wall.rect(wx + k * 15, 30, 2, 120, 'metal', -1);
    wall.rect(wx, 88, 60, 2, 'metal', -1);
    wall.emitRect(wx + 4, 34, 52, 24, '#2a2024');
  }
  // girders
  wall.rect(0, 160, PW, 10, 'metal', 1);
  for (let x = 0; x < PW; x += 40) wall.rect(x, 170, 3, 20, 'metal', -1);
  // big gears on the wall
  for (const [gx, gy, r] of [[CX - 230, 205, 34], [CX - 180, 220, 20], [CX + 300, 200, 40]]) {
    wall.ellipse(gx, gy, r, r, 'metal', 1);
    wall.ellipse(gx, gy, r - 8, r - 8, 'metal', -1);
    wall.ellipse(gx, gy, 5, 5, 'metal', 2);
    for (let a = 0; a < 8; a++) wall.rect(gx + Math.round(Math.cos(a * Math.PI / 4) * r) - 3, gy + Math.round(Math.sin(a * Math.PI / 4) * r) - 3, 6, 6, 'metal', 0);
  }
  const fl = sc.plane('floor');
  fl.rect(0, hz, PW, H - hz, 'metal', (x, y) => ((x % 32 === 0 || (y - hz) % 16 === 0) ? -2 : ((x * y) % 29 === 0 ? 1 : 0)), { floor: true, ny: -1 });
  // the half-built machine on its stand
  const fore = sc.plane('fore');
  fore.rect(CX - 70, 200, 140, 50, 'metal', 0);
  fore.rect(CX - 50, 170, 100, 30, 'metal', 1);
  fore.rect(CX - 20, 140, 40, 30, 'metal', 0);
  fore.emitRect(CX - 8, 150, 16, 6, '#6fa8d6');
  fore.rect(CX - 90, 250, 180, 8, 'wood', -1);
  // furnace on the left: the warm key light
  fore.rect(CX - 380, 180, 70, 80, 'brick', -1);
  fore.emitRect(CX - 368, 206, 46, 30, '#ff7a2a');
  for (const id of ['wall', 'floor', 'fore']) sc.lamp({ x: CX - 345, y: 220, r: 190, power: 0.85, color: '#ff7a30', plane: id, flicker: true, down: 1.1 });
  sc.lamp({ x: CX, y: 150, r: 70, power: 0.5, color: '#6fa8d6', plane: 'fore' });
  if (o.front) front(scene);
  return { steam: true, smokeY: [40, 150] };
}

/** 카사르 탑 기록실: tall shelves of ledgers, a marble floor, a stained window and a reading lamp. */
function tower(scene, T, R, o = {}) {
  const hz = 255;
  const sc = reflow(scene, hz, o.front ? o.horizon : hz);
  const wall = sc.plane('wall', { ambient: 0.06, haze: 0.1 });
  wall.rect(0, 0, PW, hz, 'plaster', (x, y) => ((x % 60 === 0) ? -2 : 0));
  // shelves to the ceiling
  for (const sx of [CX - 420, CX - 300, CX + 180, CX + 300]) {
    wall.rect(sx, 10, 110, hz - 10, 'wood', -2);
    for (let sy = 24; sy < hz - 10; sy += 30) {
      wall.rect(sx, sy + 24, 110, 4, 'wood', 1);
      for (let x = sx + 4; x < sx + 104; x += 7) wall.rect(x, sy + 4 + Math.floor(R() * 6), 6, 20, ['leather', 'cloth', 'paper', 'green'][Math.floor(R() * 4)], 0);
    }
  }
  // the stained window in the middle
  wall.ellipse(CX, 70, 50, 50, 'stone', -1);
  wall.rect(CX - 50, 70, 100, 110, 'stone', -1);
  const pane = ['#3a5a8a', '#8a3a3a', '#c8a050', '#3a6a4a'];
  for (let y = 30; y < 176; y += 12) for (let x = CX - 44; x < CX + 44; x += 12) {
    const dx = x + 6 - CX; const dy = y + 6 - 70;
    if (y < 70 && dx * dx + dy * dy > 44 * 44) continue;
    wall.emitRect(x + 1, y + 1, 10, 10, pane[(Math.floor(x / 12) + Math.floor(y / 12)) % 4]);
  }
  const fl = sc.plane('floor');
  fl.rect(0, hz, PW, H - hz, 'slate', (x, y) => (((Math.floor(x / 20) + Math.floor((y - hz) / 10)) % 2) ? 1 : -1), { floor: true, ny: -1 });
  // reading desk and lamp
  const fore = sc.plane('fore');
  fore.rect(CX - 110, 262, 220, 10, 'wood', 1);
  fore.rect(CX - 100, 272, 10, 40, 'wood', -1); fore.rect(CX + 90, 272, 10, 40, 'wood', -1);
  for (let k = 0; k < 5; k++) fore.rect(CX - 80 + k * 22, 254 - k % 2 * 3, 18, 8, 'paper', 1);
  fore.rect(CX + 60, 236, 4, 26, 'metal', 0);
  fore.rect(CX + 52, 228, 20, 8, 'metal', 1);
  fore.emitRect(CX + 56, 234, 12, 3, '#ffd894');
  for (const id of ['wall', 'floor', 'fore']) sc.lamp({ x: CX + 62, y: 236, r: 220, power: 0.75, color: '#ffc070', plane: id, down: 1.4, squash: 1.8 });
  if (o.front) front(scene);
  return { dust: true };
}

/**
 * 카얼리온 본부 옥상: the top of the eighty-floor tower, where the fight happens. The city
 * lies far below the parapet; behind the fighters stands the top floor, a curtain wall of
 * glass panels in a grid of metal mullions under a concrete crown with Caerleon's gear.
 * Planes: sky · the city below · the curtain wall · masts and plant · the rooftop deck.
 * The glass is baked dark: backgrounds.js lights it from inside per frame (motion.curtain),
 * light swelling behind the panels with the mullions dark against it and spilling onto the deck.
 */
function hq(sc, T, R, o) {
  const hz = o.horizon;
  paintSky(sc.plane('sky'), T, R, hz);
  // the city far below: low roofs and a dense scatter of lit windows close to the horizon
  skyline(sc.plane('far', { par: 0.06, haze: 0.6, ambient: 0.06 }), R, T, hz + 2, 6, 34, 'far', 0.14, 10, 26, 2);
  const wall = sc.plane('wall', { par: 0.3, haze: 0.06, ambient: 0.1 });
  const cw = { x0: CX - 208, x1: CX + 208, y0: 64, y1: hz - 2, col: 26, row: 33, mull: 3, tran: 2 };
  // the crown: a concrete slab and parapet over the glass, the gear on its face
  wall.rect(cw.x0 - 14, 30, cw.x1 - cw.x0 + 28, 34, 'stone', (x, y) => ((y === 52 || (x - cw.x0) % 50 === 0) ? -1 : 0));
  wall.rect(cw.x0 - 18, 26, cw.x1 - cw.x0 + 36, 5, 'stone', 1);
  wall.ellipse(CX, 46, 11, 11, 'metal', 1);
  wall.ellipse(CX, 46, 5, 5, 'metal', -2);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; wall.rect(Math.round(CX + Math.cos(a) * 12) - 2, Math.round(46 + Math.sin(a) * 12) - 2, 4, 4, 'metal', 1); }
  // the curtain wall: glass panels with a faint diagonal sheen, mullions and transoms over them
  wall.rect(cw.x0, cw.y0, cw.x1 - cw.x0, cw.y1 - cw.y0, 'glass', (x, y) => (((x + y) % 61) < 3 ? 2 : ((x + y) % 61) < 6 ? 1 : 0));
  for (let x = cw.x0; x <= cw.x1; x += cw.col) wall.rect(x - 1, cw.y0, cw.mull, cw.y1 - cw.y0, 'metal', 0);
  for (let y = cw.y0; y <= cw.y1; y += cw.row) wall.rect(cw.x0, y, cw.x1 - cw.x0, cw.tran, 'metal', 1);
  wall.rect(cw.x0 - 6, cw.y0, 6, cw.y1 - cw.y0, 'stone', 0);
  wall.rect(cw.x1, cw.y0, 6, cw.y1 - cw.y0, 'stone', 0);
  // the doors in the middle bay: a darker frame
  wall.rect(CX - 26, cw.y1 - 48, 52, 3, 'metal', 1);
  // masts, a plant room and its vents on either side
  const plant = sc.plane('plant', { par: 0.42, ambient: 0.08 });
  plant.rect(CX - 330, hz - 46, 60, 48, 'metal', (x, y) => ((y % 6) ? 0 : -1));
  for (let k = 0; k < 3; k++) plant.ellipse(CX - 318 + k * 18, hz - 50, 7, 3, 'metal', 1);
  plant.rect(CX - 286, hz - 140, 3, 140, 'metal', 0);
  plant.rect(CX - 292, hz - 120, 15, 2, 'metal', 1); plant.rect(CX - 290, hz - 96, 11, 2, 'metal', 1);
  plant.rect(CX + 280, hz - 34, 46, 36, 'metal', (x) => ((x % 5) ? 0 : -1));
  plant.rect(CX + 300, hz - 160, 3, 126, 'metal', 0);
  plant.rect(CX + 293, hz - 140, 17, 2, 'metal', 1);
  // the rooftop deck: concrete slabs, a helipad ring and a yellow-grey edge
  const floor = sc.plane('floor', { par: 0.6 });
  floor.rect(0, hz, PW, H - hz, 'slate', (x, y) => (((x + Math.floor((y - hz) / 16) * 31) % 64) < 1 || (y - hz) % 16 === 0 ? -2 : -1), { floor: true, ny: -1 });
  floor.rect(0, hz, PW, 3, 'stone', 1, { floor: true, ny: -1 });
  for (let a = 0; a < Math.PI * 2; a += 0.02) {
    const x = Math.round(CX + Math.cos(a) * 150); const y = Math.round(hz + 70 + Math.sin(a) * 38);
    if (y > hz + 4) floor.rect(x, y, 3, 2, 'paper', -3, { floor: true, ny: -1 });
  }
  // deck lights along the parapet, and the masts' red lamps (blinking: backgrounds.js)
  for (const dx of [-210, -70, 70, 210]) {
    floor.emitRect(CX + dx - 1, hz + 1, 3, 2, '#ffc070');
    sc.lamp({ x: CX + dx, y: hz + 2, r: 60, power: 0.5, color: '#ffc070', plane: 'floor', squash: 3 });
  }
  if (o.front) front(sc);
  return {
    smoke: 2, smokeY: [80, 150],
    curtain: { plane: 'wall', ...cw, floorY: hz, masts: [{ x: CX - 285, y: hz - 142, plane: 'plant' }, { x: CX + 301, y: hz - 162, plane: 'plant' }] },
  };
}

/**
 * 카얼리온 본부 앞 광장: the foot of the eighty-floor tower. The tower fills the middle and
 * runs out of the top of the frame (pilasters and window bays climbing past the edge, so it
 * reads as too tall to see), on a granite podium with wide steps, tall bronze doors and the
 * gear of Caerleon over them, gear banners, two floodlit braziers, and a plaza of big slabs.
 * Planes: sky · the city · the tower · the podium · the plaza.
 */
function plaza(sc, T, R, o) {
  const hz = o.horizon;
  paintSky(sc.plane('sky'), T, R, hz);
  skyline(sc.plane('far', { par: 0.1, haze: 0.5, ambient: 0.1 }), R, T, hz + 2, 50, 140, 'far', 0.06, 18, 46, 2);
  skyline(sc.plane('mid', { par: 0.22, haze: 0.25 }), R, T, hz + 2, 60, 120, 'slate', 0.1, 40, 80, 3);
  const tw = sc.plane('tower', { par: 0.32, haze: 0.04, ambient: 0.1 });
  const x0 = CX - 236; const x1 = CX + 236;
  // the shaft: stone, a little lighter at the edges where it turns, off the top of the frame
  tw.rect(x0, 0, x1 - x0, hz - 40, 'stone', (x) => (x - x0 < 6 || x1 - x < 6 ? 1 : 0));
  // window bays between pilasters, lit here and there, climbing out of the frame
  for (let bx = x0 + 14; bx < x1 - 20; bx += 36) {
    tw.rect(bx + 26, 0, 8, hz - 40, 'stone', 1);
    for (let wy = hz - 64; wy > -10; wy -= 14) {
      tw.rect(bx, wy, 22, 9, 'glass', -1);
      const r = R();
      if (r < 0.2) tw.emitRect(bx + 1, wy + 1, 20, 7, T.win);
      else if (r < 0.36) tw.emitRect(bx + 1, wy + 1, 20, 7, T.winDim);
    }
  }
  // a cornice band every few floors, so the eye counts floors upward
  for (let y = hz - 50; y > 0; y -= 70) tw.rect(x0 - 4, y, x1 - x0 + 8, 4, 'stone', 2);
  // the podium: granite, darker, with the entrance
  const pod = sc.plane('podium', { par: 0.42, ambient: 0.08 });
  pod.rect(x0 - 40, hz - 44, x1 - x0 + 80, 46, 'slate', (x, y) => ((y - hz) % 11 === 0 || (x % 48) === 0 ? -1 : 0));
  pod.rect(x0 - 44, hz - 48, x1 - x0 + 88, 5, 'stone', 1);
  // tall bronze doors, a lit seam between the leaves
  pod.rect(CX - 38, hz - 100, 76, 100, 'stone', 1);
  pod.rect(CX - 32, hz - 92, 64, 92, 'metal', -1);
  pod.rect(CX - 1, hz - 90, 2, 90, 'metal', -3);
  pod.emitRect(CX - 1, hz - 86, 2, 80, T.win);
  // the gear of Caerleon over the doors
  pod.ellipse(CX, hz - 116, 14, 14, 'metal', 1);
  pod.ellipse(CX, hz - 116, 6, 6, 'metal', -2);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; pod.rect(Math.round(CX + Math.cos(a) * 16) - 3, Math.round(hz - 116 + Math.sin(a) * 16) - 3, 6, 6, 'metal', 1); }
  // gear banners hanging down the tower on both sides of the doors
  for (const bx of [CX - 150, CX - 90, CX + 74, CX + 134]) {
    pod.rect(bx, hz - 220, 16, 150, 'cloth', (x, y) => ((y % 30) < 2 ? -1 : 0));
    pod.poly([[bx, hz - 70], [bx + 8, hz - 62], [bx + 16, hz - 70]], 'cloth', -1);
    pod.ellipse(bx + 8, hz - 196, 4, 4, 'metal', 1);
  }
  // wide steps down to the plaza
  const floor = sc.plane('floor', { par: 0.6 });
  for (let k = 0; k < 4; k++) floor.rect(CX - 120 - k * 18, hz + k * 4, 240 + k * 36, 4, 'stone', k % 2 ? 0 : 1, { floor: true, ny: -1 });
  // the plaza: big slabs, joints a step down
  let y = hz + 16; let row = 0;
  while (y < H) {
    const h = Math.max(3, Math.round(3 + (y - hz) * 0.07));
    const sw = Math.round(h * 6);
    const off = row % 2 ? Math.floor(sw / 2) : 0;
    for (let x = -off; x < PW; x += sw) {
      floor.rect(x, y, sw, h, 'slate', -2, { floor: true, ny: -1 });
      floor.rect(x + 1, y + 1, sw - 2, h - 1, 'slate', R() < 0.2 ? -1 : 0, { floor: true, ny: -1 });
    }
    y += h; row++;
  }
  // two braziers flanking the steps
  const near = sc.plane('near', { par: 0.55 });
  for (const bx of [CX - 196, CX + 196]) {
    near.rect(bx - 3, hz - 30, 6, 46, 'metal', 0);
    near.rect(bx - 10, hz - 36, 20, 8, 'metal', 1);
    near.emitRect(bx - 7, hz - 42, 14, 6, '#ff9a3a');
    near.emitRect(bx - 4, hz - 46, 8, 4, '#ffd070');
    for (const id of ['tower', 'podium', 'floor', 'near']) sc.lamp({ x: bx, y: hz - 40, r: 150, power: 0.9, color: '#ff9a40', plane: id, flicker: true, down: 1.4 });
  }
  if (o.front) front(sc);
  return { smoke: 3, smokeY: [30, 110] };
}

/** Dark posts and chains at the screen edges, the nearest plane (battle and lobby). */
function front(sc) {
  const f = sc.plane('front', { par: 1.2, ambient: 0.04 });
  f.rect(M - 6, 0, 30, H, 'metal', -2); f.rect(M + 24, 250, 30, 8, 'metal', -2);
  f.rect(PW - M - 24, 0, 30, H, 'metal', -2); f.rect(PW - M - 54, 250, 30, 8, 'metal', -2);
  for (let x = M - 2; x < M + 54; x += 12) f.rect(x, 258, 4, H, 'metal', -2);
  for (let x = PW - M - 54; x < PW - M + 6; x += 12) f.rect(x, 258, 4, H, 'metal', -2);
  for (let y = 0; y < 60; y += 4) { f.rect(M + 80, y, 2, 3, 'metal', -1); f.rect(PW - M - 100, y, 2, 3, 'metal', -1); }
}

/** Which painter a [배경] line uses, by keyword, first match wins. */
const PLACES = [
  ['검은 화면', 'black'], ['본부 옥상', 'hq'], ['본부 앞', 'plaza'], ['정문 앞', 'plaza'], ['80층', 'hq'], ['옥상', 'hq'], ['돌문', 'gate'], ['문지기', 'gate'], ['침식의 벽', 'gate'], ['갱도', 'tunnel'], ['관문', 'tunnel'], ['아발론', 'tunnel'], ['정비창', 'workshop'], ['공방', 'workshop'], ['기록실', 'tower'], ['로비', 'tower'],
  // shortcut: act 3's floors reuse painters (lab and storeroom = workshop, stairs and halls = tower); paint a lab of its own if it reads wrong
  ['연구소', 'workshop'], ['부단장실', 'office'], ['지하 창고', 'basement'], ['창고', 'workshop'], ['계단', 'tower'], ['복도', 'tower'], ['홀', 'tower'], ['탑', 'tower'], ['객실', 'train'], ['승강장', 'platform'], [/(^|\s)역(\s|$)/, 'platform'], // a station on its own, never the 역 in 구역
  ['사무실 문', 'door'], ['사무실', 'office'], ['본거지', 'basement'], ['지하', 'basement'],
  ['시장', 'market'], ['공터', 'lot'], ['골목', 'alley'], ['큰길', 'street'], ['거리', 'street'],
];
const PAINT = { train, platform, door: officeDoor, office, basement, lot, street, alley, market: alley, tunnel, workshop, tower, gate, hq, plaza };

/** The painter id for a background. */
export function placeOf(bg) {
  const s = (bg && (bg.raw || bg.place)) || '';
  const hit = PLACES.find(([k]) => (k instanceof RegExp ? k.test(s) : s.includes(k)));
  return hit ? hit[1] : 'street';
}

/**
 * Builds and lights a place.
 * @param {{raw?:string, place?:string, time?:string}} bg
 * @param {{horizon?:number, front?:boolean, kind?:string}} [opt]
 * @returns {{planes:object[], motion:object, time:string, T:object}}
 */
export function buildPlace(bg, opt = {}) {
  const kind = opt.kind || placeOf(bg);
  const time = kind === 'black' ? 'none' : (bg && TIMES[bg.time] ? bg.time : 'night');
  const T = TIMES[time];
  const sc = createLitScene(PW, H, T.env);
  const R = rng([...(bg && bg.raw ? bg.raw : kind)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  let motion = {};
  if (kind === 'black') sc.plane('sky').emitRect(0, 0, PW, H, '#000000');
  else motion = PAINT[kind](sc, T, R, { horizon: opt.horizon || 200, front: opt.front, kind, raw: (bg && (bg.raw || bg.place)) || '' }) || {};
  const baked = sc.bake();
  return { planes: baked.planes, motion, time, T, kind };
}
