// PROTOTYPE - NOT FOR PRODUCTION
// 카드 그림의 면 짜임을 검사한다: 면 사이에 뚫린 구멍, 겹친 면, 없는 점. 쓰는 법: node tools/art/check.js [id...]
const fs = require('fs'), path = require('path'), vm = require('vm'), dir = path.join(__dirname, '../../js/art'), c = { console, Math }; c.globalThis = c; vm.createContext(c);
for (const f of ['kit.js', 'draw.js', ...fs.readdirSync(dir).filter(f => !/^(kit|draw)\.js$/.test(f))]) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c);
const area = p => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0) / 2; let bad = 0; const want = process.argv.slice(2), say = (...a) => { bad++; console.log(...a); };
for (const [id, src] of Object.entries(c.ART)) {
  // 새 붓으로 그린 그림: 끝까지 그려지는지, 수가 아닌 좌표나 면 아닌 면이 없는지, 창 밖에만 있는 면이 많지 않은지, 보이는 창을 빈틈없이 덮는지
  if (typeof src === 'function') {
    if (want.length && !want.includes(id)) continue; let S; try { S = c.Draw.build(id); } catch (e) { say(id, '!!', e.message); continue; }
    const F = S.flat(), out = F.filter(([, p]) => p.every(([x]) => x < 60) || p.every(([x]) => x > 940) || p.every(([, y]) => y < 40) || p.every(([, y]) => y > 1400)).length;
    for (const [h, p] of F) { if (!/^#[0-9a-f]{6}$/.test(h)) say(id, '이상한 색', h); if (p.length < 3) say(id, '점이 모자란 면'); if (p.some(v => !v.every(Number.isFinite))) say(id, '수가 아닌 점'); }
    if (F.length < 25) say(id, '면이 너무 적다', F.length); if (out > F.length * .15) say(id, '창 밖에만 있는 면', out, '/', F.length); const b = S[0][0]?.[1] || []; if (Math.abs(area(b)) < 1.4e6) say(id, '배경이 창을 다 덮지 않는다'); continue;
  }
  if (typeof src !== 'string' || (want.length && !want.includes(id))) continue;
  try { c.Kit.build(src, 'a'); } catch (e) { say(id, '!!', e.message); continue; }
  src.split('\n').forEach((s, n) => {
    if (!/^[_&%]*\^/.test(s)) return; const [A, F] = s.split('|'), V = {}; for (const t of A.trim().split(/\s+/).slice(1)) V[t[0]] = t.slice(1).split(',').map(Number);
    const L = F.trim().split(/\s+/).map(t => t.match(/^[A-Za-z]+/)[0]), E = {}; let sum = 0; for (const f of L) { const P = [...f].map(k => V[k]); sum += Math.abs(area(P)); const cw = area(P) > 0 ? [...f] : [...f].reverse(); cw.forEach((k, i) => { const m = cw[(i + 1) % cw.length]; if (E[k + m]) say(id, n + 1, '겹침', k + m, f); E[k + m] = f; }); }
    const B = {}; for (const e in E) if (!E[e[1] + e[0]]) (B[e[0]] ??= []).push(e[1]); const loops = []; while (Object.keys(B).length) { let k = Object.keys(B)[0], q = ''; while (B[k]) { q += k; const m = B[k].pop(); if (!B[k].length) delete B[k]; k = m; } loops.push(q); }
    loops.sort((a, b) => Math.abs(area([...b].map(k => V[k]))) - Math.abs(area([...a].map(k => V[k])))); if (loops.length > 1) say(id, n + 1, s.slice(0, 4), '구멍', loops.slice(1).join(' ')); const un = Object.keys(V).filter(k => !L.some(f => f.includes(k))); if (un.length) say(id, n + 1, '안 쓴 점', un.join(''));
  });
}
console.log(bad ? `문제 ${bad}개` : '면 짜임 이상 없음'); process.exitCode = bad ? 1 : 0;
