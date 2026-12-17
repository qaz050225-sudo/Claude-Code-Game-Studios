// PROTOTYPE - NOT FOR PRODUCTION
// Shared helpers: seeded randoms for world generation, noise, maths, money format, names.
'use strict';

const U = {};

/** A seeded generator for world generation; gameplay randomness uses rng() in index.html. */
U.makeRng = function (s) {
  let a = s >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  return f;
};

// ---- 2D simplex noise (Gustavson), seeded permutation ----
U.makeNoise = function (r) {
  const perm = new Uint8Array(512), p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  function n2(xin, yin) {
    const s = (xin + yin) * F2, i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2, x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) { const g = grad[perm[ii + perm[jj]] & 7]; t0 *= t0; n += t0 * t0 * (g[0] * x0 + g[1] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) { const g = grad[perm[ii + i1 + perm[jj + j1]] & 7]; t1 *= t1; n += t1 * t1 * (g[0] * x1 + g[1] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) { const g = grad[perm[ii + 1 + perm[jj + 1]] & 7]; t2 *= t2; n += t2 * t2 * (g[0] * x2 + g[1] * y2); }
    return 70 * n; // about -1..1
  }
  n2.fbm = (x, y, oct = 5, lac = 2, gain = 0.5) => {
    let a = 1, f = 1, s = 0, norm = 0;
    for (let o = 0; o < oct; o++) { s += a * n2(x * f, y * f); norm += a; a *= gain; f *= lac; }
    return s / norm;
  };
  n2.ridge = (x, y, oct = 5) => {
    let a = 1, f = 1, s = 0, norm = 0;
    for (let o = 0; o < oct; o++) { const v = 1 - Math.abs(n2(x * f, y * f)); s += a * v * v; norm += a; a *= 0.5; f *= 2.03; }
    return s / norm;
  };
  return n2;
};

/** Samples fn(x,z) on a coarse grid once and returns a bilinear lookup: smooth noise is cheap to reuse. */
U.field = function (width, height, step, fn) {
  const nx = Math.ceil(width / step) + 2, nz = Math.ceil(height / step) + 2;
  const a = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = fn(i * step, j * step);
  return (x, z) => {
    let fx = x / step, fz = z / step;
    fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * nx + i;
    const top = a[k] + (a[k + 1] - a[k]) * tx, bot = a[k + nx] + (a[k + nx + 1] - a[k + nx]) * tx;
    return top + (bot - top) * tz;
  };
};

U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
U.lerp = (a, b, t) => a + (b - a) * t;
U.smooth = (a, b, v) => { const t = U.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
U.dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/** Segment intersection test in the XZ plane; returns t on the first segment or -1. */
U.segHit = function (ax, az, bx, bz, cx, cz, dx, dz) {
  const rX = bx - ax, rZ = bz - az, sX = dx - cx, sZ = dz - cz;
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-12) return -1;
  const t = ((cx - ax) * sZ - (cz - az) * sX) / den, u = ((cx - ax) * rZ - (cz - az) * rX) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? t : -1;
};

/** Even-odd point in polygon; ring is a flat [x0,z0,x1,z1,...] array. */
U.inRing = function (x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

/** Fills grid cells whose centres fall inside the ring (scanline, even-odd per ring). */
U.rasterRing = function (ring, cell, gw, gh, ox, oz, fn) {
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 1; i < ring.length; i += 2) { minZ = Math.min(minZ, ring[i]); maxZ = Math.max(maxZ, ring[i]); }
  const r0 = Math.max(0, Math.floor((minZ - oz) / cell)), r1 = Math.min(gh - 1, Math.ceil((maxZ - oz) / cell));
  const xs = [];
  for (let r = r0; r <= r1; r++) {
    const z = oz + (r + 0.5) * cell;
    xs.length = 0;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const zi = ring[i + 1], zj = ring[j + 1];
      if ((zi > z) !== (zj > z)) xs.push(ring[i] + ((ring[j] - ring[i]) * (z - zi)) / (zj - zi));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - ox) / cell - 0.5)), c1 = Math.min(gw - 1, Math.floor((xs[k + 1] - ox) / cell - 0.5));
      for (let c = c0; c <= c1; c++) fn(c, r);
    }
  }
};

// ---- Money: internal unit is M (a million base units); shown in the country's currency ----
U.currency = { name: '환', mult: 1000 };
U.koreanAmount = function (n) {
  const neg = n < 0; n = Math.abs(n);
  let s;
  if (n >= 1e12) s = (n / 1e12).toFixed(n >= 1e13 ? 1 : 2).replace(/\.?0+$/, '') + '조';
  else if (n >= 1e8) s = (n / 1e8).toFixed(n >= 1e10 ? 0 : n >= 1e9 ? 1 : 2).replace(/\.0+$|(\.\d*?)0+$/, '$1') + '억';
  else if (n >= 1e4) s = Math.round(n / 1e4).toLocaleString('ko-KR') + '만';
  else s = Math.round(n).toLocaleString('ko-KR');
  return (neg ? '−' : '') + s;
};
U.money = (m, withUnit = true) => U.koreanAmount(m * 1e6 * U.currency.mult) + (withUnit ? ' ' + U.currency.name : '');
U.fare = m => { const v = m * 1e6 * U.currency.mult; return (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v.toFixed(2)) + ' ' + U.currency.name; };
U.people = n => (n >= 1e4 ? U.koreanAmount(n) + '명' : Math.round(n).toLocaleString('ko-KR') + '명');
U.pct = (v, d = 0) => (v * 100).toFixed(d) + '%';
U.km = v => (v >= 10 ? v.toFixed(0) : v.toFixed(1)) + 'km';

// ---- Names: syllable sets per culture, all written in Hangul ----
// East: k (peninsula-like), j (island-like), c (continental). West: g (Germanic), r (Romance), a (Anglo), s (Slavic).
U.CULTURES = {
  k: {
    style: 'east', admin: '도', capitalAdmin: '특별시', currency: { name: '환', mult: 1000 },
    a: ['청', '율', '한', '서', '강', '평', '안', '영', '진', '해', '남', '동', '금', '광', '상', '송', '운', '월', '보', '신', '덕', '명', '화', '계', '양', '연', '단', '여', '목', '태', '홍', '봉', '익', '삼', '죽', '풍'],
    b: ['주', '천', '산', '양', '원', '포', '진', '성', '해', '안', '창', '평', '릉', '제', '흥', '덕', '곡', '수', '전', '령'],
    country: ['{n} 공화국', '{n}국', '{n} 연합공화국'], companies: ['{n}철도', '{n}전철', '{n}레일', '{n}급행', '{n}교통'],
  },
  j: {
    style: 'east', admin: '현', capitalAdmin: '도', currency: { name: '몬', mult: 140 },
    a: ['나가', '타카', '미야', '카와', '야마', '오오', '히로', '아키', '사쿠', '후지', '마츠', '이와', '키타', '미나', '시라', '쿠로', '아사', '토요', '하야', '시모', '카미', '니시', '와카', '오가'],
    b: ['사키', '하라', '무라', '시마', '자와', '타', '노', '가와', '오카', '즈', '쿠라', '마치', '하마', '토', '미', '세', '베', '츠'],
    country: ['{n}국', '{n} 연합국'], companies: ['{n}전철', '{n}철도', '{n}급행전철', '{n}고속철도'],
  },
  c: {
    style: 'east', admin: '성', capitalAdmin: '직할시', currency: { name: '량', mult: 7 },
    a: ['링', '샹', '후이', '안', '펑', '칭', '룽', '화', '양', '진', '난', '베이', '둥', '핑', '첸', '우', '쑤', '자오', '창', '허', '란', '하이', '광', '위'],
    b: ['저우', '안', '양', '닝', '청', '링', '산', '허', '위안', '핑', '창', '청', '장', '시', '난'],
    country: ['{n} 인민공화국', '{n}국', '{n} 연방'], companies: ['{n}철로', '{n}철도', '{n}고속철로', '{n}궤도교통'],
  },
  g: {
    style: 'west', admin: '주', capitalAdmin: '특별주', currency: { name: '탈러', mult: 0.9 },
    a: ['로텐', '할', '베르', '크로', '아이젠', '발', '슈타인', '노이', '알텐', '그륀', '하르', '리히', '마이', '프라이', '오버', '바이', '로젠', '에르', '헬', '빌', '돈', '하겐'],
    b: ['부르크', '하임', '도르프', '펠트', '바흐', '슈타트', '하우젠', '베르크', '브뤼크', '탈', '아우', '링겐', '보른'],
    country: ['{n} 연방공화국', '{n} 공화국', '{n} 대공국'], companies: ['{n} 레일', '{n} 철도', '{n} 반', '{n} 철도 그룹'],
  },
  r: {
    style: 'west', admin: '도', capitalAdmin: '수도주', currency: { name: '솔도', mult: 0.9 },
    a: ['몬테', '빌라', '산타', '카스텔', '포르', '바', '리', '베', '로', '피', '카', '마르', '루', '산', '발', '테라', '아스'],
    m: ['라', '리', '노', '레', '로', '사', '테', ''],
    b: ['노', '레아', '비아', '리오', '엔자', '토', '나', '오네', '아노', '이나', '에토'],
    country: ['{n} 공화국', '{n} 왕국'], companies: ['{n} 철도', '페로비아 {n}', '{n} 레일', '{n} 급행'],
  },
  a: {
    style: 'west', admin: '주', capitalAdmin: '수도구', currency: { name: '크라운', mult: 0.8 },
    a: ['애시', '노스', '웨스트', '브룩', '페어', '그린', '스톤', '하트', '킹스', '밀', '크로스', '올드', '레이', '헤이', '오크', '윈', '브래드', '칼'],
    b: ['턴', '필드', '브리지', '포드', '버리', '웰', '햄', '우드', '게이트', '몬트', '데일', '홀름', '스톡'],
    country: ['{n} 연방', '{n} 연합왕국', '{n} 공화국'], companies: ['{n} 레일웨이', '{n} 라인', '{n} & 웨스턴', '{n} 커뮤터'],
  },
  s: {
    style: 'west', admin: '주', capitalAdmin: '수도주', currency: { name: '그로시', mult: 4 },
    a: ['노보', '즐라', '비엘', '크라스', '리', '고', '브라', '스베', '모', '드보', '로', '체르', '야', '보'],
    b: ['그라드', '스크', '노', '비차', '오보', '리체', '고라', '스타프', '예보', '니크'],
    country: ['{n} 공화국', '{n} 연방'], companies: ['{n} 철도', '{n} 레일', '{n}스카 철도'],
  },
};

/** Real place, country and company names (assets/real-names.js). A made-up name that matches one is drawn again. */
U.REAL_NAMES = (typeof window !== 'undefined' && window.REAL_NAMES) || new Set();
U.isRealName = n => U.REAL_NAMES.has(n) || U.REAL_NAMES.has(n.replace(/\s+/g, ''));

U.makeNamer = function (culture, r) {
  const C = U.CULTURES[culture];
  const used = new Set();
  function raw0() {
    if (C.m) return r.pick(C.a) + r.pick(C.m) + r.pick(C.b);
    if (culture === 'k' && r.chance(0.12)) return r.pick(C.a) + r.pick(C.a) + r.pick(C.b).slice(0, 1);
    return r.pick(C.a) + r.pick(C.b);
  }
  // Draw until the name is not a real one; 40 tries is far more than the blocklist ever needs.
  function raw() { let n = raw0(); for (let i = 0; i < 40 && U.isRealName(n); i++) n = raw0(); return n; }
  function clean(fill) { for (let i = 0; i < 20; i++) { const n = fill(); if (!U.isRealName(n)) return n; } return fill(); }
  return {
    place() {
      for (let i = 0; i < 60; i++) { const n = raw(); if (!used.has(n) && n.length >= 2 && !U.isRealName(n)) { used.add(n); return n; } }
      const n = raw() + used.size; used.add(n); return n;
    },
    country() { return clean(() => r.pick(C.country).replace('{n}', raw())); },
    /** A company name; `n` (a town's first syllables) is used only when it is not a real name. */
    company(n) {
      const base = n && !U.isRealName(n) ? n : null;
      return clean(() => r.pick(C.companies).replace('{n}', base || raw()));
    },
  };
};

// Company colours: each distinct and readable over olive land and teal water. The player's is vermilion.
U.PLAYER_COLOR = 0xe2492a;
U.RIVAL_COLORS = [0x1f5fbf, 0x2f8f4e, 0xc79a12, 0x7a3fa0, 0x0f8f9a, 0x8a5a2b, 0x3a3f4a];
U.hex = c => '#' + c.toString(16).padStart(6, '0');
