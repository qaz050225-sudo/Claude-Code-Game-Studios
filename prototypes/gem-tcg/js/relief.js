// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 카드 앞면. 그림은 미리 구운 겹종이 조각(assets/cards), 숫자와 글자는 화면 픽셀 크기에 맞춰 벡터로 그린다.
// 좌표는 카드 폭을 100, 높이를 140으로 본다(5:7).
{
const R = globalThis.Relief = {};
/** 계열별 물감: 바탕, 어두운 면, 밝은 면, 이펙트 색 */
R.MAT = {
  c: { enamel: '#2f6a55', deep: '#12302a', metal: '#d9cda9', fx: ['#7fc79f', '#d7e8b4', '#3f8f6c'] },
  a: { enamel: '#a33a26', deep: '#3a1210', metal: '#f0c98a', fx: ['#f08a4a', '#ffd08a', '#c8452c'] },
  b: { enamel: '#2d4b86', deep: '#101a36', metal: '#cfd9e6', fx: ['#7ba6e6', '#d3e2f7', '#4a6cc0'] },
  u: { enamel: '#4d6786', deep: '#182130', metal: '#e6d5ac', fx: ['#e8c98a', '#fbf0d2', '#8fabc6'] },
  p: { enamel: '#1f7a7d', deep: '#0b2b31', metal: '#f0cb86', fx: ['#58bdb2', '#ffd88e', '#e79a52'] },
  h: { enamel: '#a8476f', deep: '#3d172e', metal: '#f6d9d6', fx: ['#ec8fae', '#ffd3dc', '#c0567f'] },
};
R.MAT.f = R.MAT.h;
R.INK = '#14202e'; R.PAPER = '#f5ebd6'; R.DIM = '#d8ccb4'; R.BRASS = '#bd995c'; R.RED = '#a3302c';
R.FONT = { name: ['Hahmlet', 700], num: ['Spectral', 800], body: ['IBM Plex Sans KR', 400], strong: ['IBM Plex Sans KR', 600] };
/* ---------- 구운 카드 그림. 작은 것(512)은 세력마다 한 파일, 큰 것(1024)은 카드마다 한 파일 ---------- */
globalThis.CARD_ART = {}; const files = {}, kept = new Map();
const file = src => files[src] ??= Arena.script(`assets/cards/${src}.js`).catch(e => { delete files[src]; throw e; });
const group = id => id === 'back' ? 'back' : { h: 'f' }[DEFS[id].nat] ?? DEFS[id].nat;
/** 카드 그림 텍스처. big이면 1024폭. 다 쓰면 Relief.free로 돌려준다. */
R.art = async (id, big) => {
  const key = id + (big ? '_l' : ''); let e = kept.get(key);
  if (!e) { e = { key, big, n: 0 }; kept.set(key, e); e.wait = file(big ? id : 'm_' + group(id)).then(async () => {
    const b = await createImageBitmap(new Blob([Uint8Array.from(atob(CARD_ART[key]), c => c.charCodeAt(0))], { type: 'image/webp' })); if (big) { delete CARD_ART[key]; delete files[id]; }
    const t = e.t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { b.close(); t.onUpdate = null; }; View.ren.initTexture(t); }).catch(x => { kept.delete(key); throw x; }); }
  e.n++; kept.delete(key); kept.set(key, e); await e.wait; trim(); return e;
};
R.free = e => { e.n--; };
/** 작은 그림 묶음을 미리 읽어 둔다. 한 번에 하나씩, 화면을 막지 않게 */
R.warm = async () => { for (const k of ['back', 'f', ...'abcup']) await file('m_' + k).catch(() => {}); };
/** 안 쓰는 그림을 오래된 것부터 비운다 */
const trim = () => { for (const [big, max] of [[true, 4], [false, matchMedia('(pointer: coarse)').matches ? 48 : 96]]) { let over = [...kept.values()].filter(e => e.big === big).length - max; for (const [k, e] of kept) { if (over <= 0) break; if (e.big === big && e.n <= 0 && e.t) { e.t.dispose(); kept.delete(k); over--; } } } };

R.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const paths = {}; const icon = R.icon = k => paths[k] ??= new Path2D(ICONS[k]);
R.drawIcon = (g, k, x, y, s) => { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 512, s / 512); g.fill(icon(k)); g.restore(); };

const font = (g, k, s) => { const [f, w] = R.FONT[k]; g.font = `${w} ${s}px "${f}", serif`; };
/** 한 겹 얹은 종이: 왼쪽 위에서 빛이 온다 */
const paper = (g, k, fill, path, lift = 1) => { g.save(); g.shadowColor = 'rgba(8,9,12,.55)'; g.shadowBlur = 2.2 * lift * k; g.shadowOffsetX = .5 * lift * k; g.shadowOffsetY = .9 * lift * k; g.fillStyle = fill; g.fill(path); g.restore(); };
const disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; };
/** 공격 표식: 아래로 뾰족한 칼끝 */
const blade = (x, y, r) => { const p = new Path2D(); p.moveTo(x - r * .92, y - r * .86); p.quadraticCurveTo(x, y - r * 1.12, x + r * .92, y - r * .86); p.lineTo(x + r * .92, y + r * .2); p.quadraticCurveTo(x + r * .72, y + r * .82, x, y + r * 1.26); p.quadraticCurveTo(x - r * .72, y + r * .82, x - r * .92, y + r * .2); p.closePath(); return p; };
/** 체력 표식: 보석과 같은 육각 */
const hexa = (x, y, r) => { const p = new Path2D(); for (let i = 0; i < 6; i++) p.lineTo(x + Math.sin(i / 6 * Math.PI * 2) * r * 1.03, y - Math.cos(i / 6 * Math.PI * 2) * r * 1.12); p.closePath(); return p; };
/** 숫자는 글꼴 상자가 아니라 실제 잉크의 한가운데를 맞춘다 */
const numeral = (g, t, x, y, s, c) => { t = String(t); font(g, 'num', s * (t.length > 2 ? .58 : t.length > 1 ? .84 : 1)); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = t.length > 1 ? -s * .035 + 'px' : '0px'; const m = g.measureText(t), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight; g.fillStyle = c; g.fillText(t, x - w / 2 + m.actualBoundingBoxLeft, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.letterSpacing = '0px'; };
R.UP = '#3f7d46'; R.HURT = '#ffd27a';
/** 효과 글을 폭에 맞춰 나눈다. 낱말을 쪼개지 않고, 핵심 낱말은 굵게 쓴다. */
const lines = (g, t, s, W) => { const out = [[]]; let w = 0; font(g, 'body', s); const sp = g.measureText(' ').width; for (const word of t.split(' ')) { const parts = word.split(R.kw || /$^/).filter(Boolean).map((x, i, a) => ({ x, b: R.kw && new RegExp('^' + R.kw.source + '$').test(x) })); let ww = 0; for (const p of parts) { font(g, p.b ? 'strong' : 'body', s); p.w = g.measureText(p.x).width; ww += p.w; } if (w && w + sp + ww > W) { out.push([]); w = 0; } out.at(-1).push({ parts, at: w ? w + sp : 0 }); w = (w ? w + sp : 0) + ww; out.at(-1).w = w; } return out; };
const effect = (g, t, x, y0, y1, W, top = 6.7) => { t = t.replace(/(^| )이 /g, '$1이\u00a0'); let s = top, L; for (; s > 3.9; s -= .15) { L = lines(g, t, s, W); if (L.length * s * 1.42 <= y1 - y0) break; } for (let w = W - 3; L.length > 1 && w > W * .5; w -= 3) { const M = lines(g, t, s, w); if (M.length > L.length) break; L = M; } const lh = s * 1.42; let y = (y0 + y1) / 2 - (L.length - 1) * lh / 2 + s * .35; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; for (const l of L) { for (const w of l) { let q = x - l.w / 2 + w.at; for (const p of w.parts) { font(g, p.b ? 'strong' : 'body', s); g.fillStyle = p.b ? '#ffdf9e' : R.PAPER; g.fillText(p.x, q, y); q += p.w; } } y += lh; } };
/** 이름을 폭 W 안에 넣는다. 한 줄로 안 되면 낱말을 살려 두 줄로 나누고, 그래도 크면 줄인다 */
const title = (g, t, z0, W, two) => { let z = z0; const w = x => (font(g, 'name', z), g.measureText(x).width); if (w(t) <= W) return [z, [t]]; const s = t.split(' '); if (two && s.length > 1) { let best = null; for (let i = 1; i < s.length; i++) { const L = [s.slice(0, i).join(' '), s.slice(i).join(' ')], m = Math.max(...L.map(w)); if (!best || m < best[0]) best = [m, L]; } while (z > 5.5 && Math.max(...best[1].map(w)) > W) z -= .2; return [z, best[1]]; } while (z > 5 && w(t) > W) z -= .2; return [z, [t]]; };
R.tool = { font, numeral, effect, title };
/** 숫자와 이름. o: {atk, hp, max, cost, kw, n, field, full, hand} full이면 효과 글까지 쓴다. small은 화면에서 작게 보이는 카드라 이름을 올리고 효과 글을 키운다. hand는 손에 든 카드가 옆 카드에 가려지지 않고 보이는 폭(0~1) */
R.label = (c, id, o = {}) => {
  if (globalThis.ART?.[id]) return Plate.label(c, id, o);
  const d = DEFS[id], g = c.getContext('2d'), k = c.width / 100, hero = d.type === 'hero', spell = d.type === 'spell', F = o.field, full = o.full; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 100, 140);
  const kw = (o.kw || d.kw).filter(x => ICONS[x]), hand = !F && !full && o.hand, see = hand ? hand * 100 : 100, sy = F ? 120 : full ? 126 : hand ? 114 : 123, r = F ? 15.5 : full ? 10.2 : hand ? 12 : 13;
  if (!F) {
    const side = hand && see < 96, [z, L] = title(g, d.name, full ? 9.4 : 11.6, side ? see - 10 : 86, side); font(g, 'name', z);
    const low = full && o.small ? 8 : 0, y = full ? (spell ? 95 : 94) - low : hand ? (spell ? 100 : 94) - (L.length - 1) * 3 : spell ? 118 : 101; g.textAlign = side ? 'left' : 'center'; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px'; g.fillStyle = R.PAPER; L.forEach((t, i) => g.fillText(t, side ? 6 : 50, y + z * .35 + (i - (L.length - 1) / 2) * z * 1.12));
    if (full && d.text) effect(g, d.text, 50, y + 6.4, spell ? 133 : 115.6 - low / 8, low ? 90 : 87, low ? 7.8 : 6.7);
    if (!hero) { const n = o.cost ?? d.cost, q = full ? 9.6 : 12.2, a = full ? 13 : 14.6; paper(g, k, R.INK, disc(a, a, q)); g.lineWidth = .9; g.strokeStyle = n < d.cost ? '#8fce8f' : R.BRASS; g.stroke(disc(a, a, q - 1.5)); numeral(g, n, a, a, q * 1.36, n < d.cost ? '#a9e2a2' : n > d.cost ? '#ffb3a3' : R.PAPER); }
    if (o.n) { const p = new Path2D(); p.roundRect(72, 5, 23, 15.5, 2.2); paper(g, k, R.PAPER, p); numeral(g, '×' + o.n, 83.5, 12.8, 13.5, R.INK); }
  }
  if (!spell) {
    const a = o.atk ?? d.atk, h = o.hp ?? d.hp, x = o.max ?? d.hp, q = r + 4.2, z = r * 1.42;
    paper(g, k, R.PAPER, blade(q, sy, r)); numeral(g, a, q, sy + r * .02, z, a > d.atk ? R.UP : a < d.atk ? '#8c3a2c' : R.INK);
    const hx = Math.min(100 - q, see - q + 1); paper(g, k, R.RED, hexa(hx, sy, r)); g.lineWidth = r * .085; g.strokeStyle = 'rgba(245,235,214,.5)'; g.stroke(hexa(hx, sy, r * .84)); numeral(g, h, hx, sy, z, h < x ? R.HURT : x > d.hp ? '#c9efb9' : '#fff6e6');
  }
  if (kw.length && !(full && spell) && !(hand && see < 96)) { const s = F ? 15 : full ? 9 : 12, gp = s * 1.16, w = kw.length * gp + s * .3, y = F ? 12.5 : sy + (F ? 0 : 1); if (F) { const p = new Path2D(); p.roundRect(50 - w / 2, y - s * .68, w, s * 1.36, 2.4); paper(g, k, R.INK, p); } kw.forEach((x, i) => { g.fillStyle = F ? R.PAPER : R.DIM; R.drawIcon(g, x, 50 + (i - (kw.length - 1) / 2) * gp, y, s); }); }
};
}
