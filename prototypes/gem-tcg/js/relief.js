// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 카드와 이펙트가 함께 쓰는 물감과 글자 도구. 카드 틀과 그림은 plate.js와 art/가 그린다.
// 글자 좌표는 카드 폭을 100, 높이를 140으로 본다(5:7).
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
R.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const paths = {}; const icon = R.icon = k => paths[k] ??= new Path2D(ICONS[k]);
R.drawIcon = (g, k, x, y, s) => { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 512, s / 512); g.fill(icon(k)); g.restore(); };

const font = (g, k, s) => { const [f, w] = R.FONT[k]; g.font = `${w} ${s}px "${f}", serif`; };
/** 숫자는 글꼴 상자가 아니라 실제 잉크의 한가운데를 맞춘다 */
const numeral = (g, t, x, y, s, c) => { t = String(t); font(g, 'num', s * (t.length > 2 ? .58 : t.length > 1 ? .84 : 1)); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = t.length > 1 ? -s * .035 + 'px' : '0px'; const m = g.measureText(t), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight; g.fillStyle = c; g.fillText(t, x - w / 2 + m.actualBoundingBoxLeft, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.letterSpacing = '0px'; };
R.HURT = '#ffd27a';
/** 효과 글을 폭에 맞춰 나눈다. 낱말을 쪼개지 않고, 핵심 낱말은 굵게 쓴다. */
const lines = (g, t, s, W) => { const out = [[]]; let w = 0; font(g, 'body', s); const sp = g.measureText(' ').width; for (const word of t.split(' ')) { const parts = word.split(R.kw || /$^/).map((x, i) => ({ x, b: i % 2 === 1 })).filter(p => p.x); let ww = 0; for (const p of parts) { font(g, p.b ? 'strong' : 'body', s); p.w = g.measureText(p.x).width; ww += p.w; } if (w && w + sp + ww > W) { out.push([]); w = 0; } out.at(-1).push({ parts, at: w ? w + sp : 0 }); w = (w ? w + sp : 0) + ww; out.at(-1).w = w; } return out; };
const effect = (g, t, x, y0, y1, W, top = 6.7) => { t = t.replace(/(^| )이 /g, '$1이\u00a0').replace(/피해 (?=\d)/g, '피해\u00a0'); let s = top, L; for (; s > 3.9; s -= .15) { L = lines(g, t, s, W); if (L.length * s * 1.42 <= y1 - y0) break; } for (let w = W - 3; L.length > 1 && w > W * .5; w -= 3) { const M = lines(g, t, s, w); if (M.length > L.length) break; L = M; } const lh = s * 1.42; let y = (y0 + y1) / 2 - (L.length - 1) * lh / 2 + s * .35; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; for (const l of L) { for (const w of l) { let q = x - l.w / 2 + w.at; for (const p of w.parts) { font(g, p.b ? 'strong' : 'body', s); g.fillStyle = p.b ? '#ffdf9e' : R.PAPER; g.fillText(p.x, q, y); q += p.w; } } y += lh; } };
/** 이름을 폭 W 안에 넣는다. 한 줄로 안 되면 낱말을 살려 두 줄로 나누고, 그래도 크면 줄인다 */
const title = (g, t, z0, W, two) => { let z = z0; const w = x => (font(g, 'name', z), g.measureText(x).width); if (w(t) <= W) return [z, [t]]; const s = t.split(' '); if (two && s.length > 1) { let best = null; for (let i = 1; i < s.length; i++) { const L = [s.slice(0, i).join(' '), s.slice(i).join(' ')], m = Math.max(...L.map(w)); if (!best || m < best[0]) best = [m, L]; } while (z > 5.5 && Math.max(...best[1].map(w)) > W) z -= .2; return [z, best[1]]; } while (z > 5 && w(t) > W) z -= .2; return [z, [t]]; };
R.tool = { font, numeral, effect, title };
}
