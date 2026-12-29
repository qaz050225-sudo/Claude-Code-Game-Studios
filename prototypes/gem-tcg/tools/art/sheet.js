// PROTOTYPE - NOT FOR PRODUCTION
// 카드 그림만 모아 한 장으로 뽑고, 읽히는 정도를 잰다. 재는 값은 살펴볼 순서를 정하는 데만 쓰고 좋고 나쁨은 눈으로 정한다.
//   node tools/art/sheet.js 나갈그림.png 한장폭 열수 [gray] id,id,...|green|red|blue|pink|west|sand|all
// 재는 값: lost 대상의 윤곽 가운데 배경과 밝기가 비슷해 묻히는 비율, sub 대상과 배경의 평균 밝기 차, tiny 작은 면(그림의 0.03% 아래)의 수, n 면의 수
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), root = path.join(__dirname, '../..');
(async () => {
  const a = process.argv.slice(2), gray = a.includes('gray'), [out, W, cols, set] = a.filter(x => x !== 'gray'), file = f => [...fs.readFileSync(path.join(root, `js/art/${f}.js`), 'utf8').matchAll(/^ART\.(\w+)/gm)].map(m => m[1]), G = ['green', 'red', 'blue', 'pink', 'west', 'sand'];
  const ids = set === 'all' ? ['war', ...G.flatMap(file)] : set.split(',').flatMap(x => G.includes(x) ? file(x) : [x]);
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('about:blank');
  for (const f of ['config.js', 'js/icons.js', 'js/cards.js', 'js/themes.js', 'js/art/kit.js', 'js/art/draw.js', 'js/art/a.js', ...G.map(g => `js/art/${g}.js`), 'js/relief.js', 'js/plate.js']) await p.addScriptTag({ path: path.join(root, f) });
  const r = await p.evaluate(async ([ids, W, cols, gray]) => {
    await document.fonts.ready; const H = Math.round(W * 898 / 880), T = 18, C = document.createElement('canvas'); C.width = cols * (W + 6); C.height = Math.ceil(ids.length / cols) * (H + T + 6); const g = C.getContext('2d'); g.fillStyle = '#14202e'; g.fillRect(0, 0, C.width, C.height);
    const L = (d, i) => .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2], M = [], draw = (id, w, only) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 898 / 880); const q = c.getContext('2d', { willReadFrequently: true }), k = w / 880; q.setTransform(k, 0, 0, k, -60 * k, -40 * k); Plate.scene(id).forEach((l, i) => { if (only && !only.includes(i)) return; for (const [col, pth, cl] of l) { q.save(); for (const z of cl || []) q.clip(z); q.fillStyle = q.strokeStyle = col; q.lineWidth = 1.4; q.fill(pth); q.stroke(pth); q.restore(); } }); return c; };
    ids.forEach((id, i) => { const x = i % cols * (W + 6), y = (i / cols | 0) * (H + T + 6); g.filter = gray ? 'grayscale(1)' : 'none'; g.drawImage(draw(id, W), x, y); g.filter = 'none';
      const w = 176, z = q => q.getContext('2d').getImageData(0, 0, q.width, q.height).data, s = z(draw(id, w, [1])), bk = z(draw(id, w, [0])), h = s.length / 4 / w; let e = 0, lost = 0, A = 0, B = 0, n = 0; for (let v = 3; v < h - 3; v++) for (let u = 3; u < w - 3; u++) { const j = (v * w + u) * 4; if (s[j + 3] < 250) continue; A += L(s, j); B += L(bk, j); n++; const o = [[2, 0], [-2, 0], [0, 2], [0, -2]].find(([p, r]) => s[((v + r) * w + u + p) * 4 + 3] < 5); if (!o) continue; e++; const t = ((v + o[1]) * w + u + o[0]) * 4, dl = Math.abs(L(s, j) - L(bk, t)), dc = Math.hypot(s[j] - bk[t], s[j + 1] - bk[t + 1], s[j + 2] - bk[t + 2]); if (dl < 16 && dc < 60) lost++; }
      const D = typeof ART[id] === 'function' ? Draw.build(id) : [[], [], []], ar = p => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0) / 2), ops = D.flat(), m = [id, DEFS[id]?.name, Math.round(lost / (e || 1) * 100), Math.round(Math.abs(A - B) / (n || 1)), ops.filter(o => ar(o[1]) < 240).length, ops.length]; M.push(m); g.fillStyle = '#e8dcc4'; g.font = '12px sans-serif'; g.fillText(`${id} ${m[1]}  ${m[2]}% ${m[3]}`, x + 2, y + H + 14); });
    return { u: C.toDataURL('image/png'), M };
  }, [ids, +W, +cols, gray]);
  fs.writeFileSync(out, Buffer.from(r.u.split(',')[1], 'base64')); console.log('id 이름 lost% sub tiny n'); for (const m of r.M.sort((a, b) => b[2] - a[2])) console.log(m.join(' ')); await b.close();
})();
