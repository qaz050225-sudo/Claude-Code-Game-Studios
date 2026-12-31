// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-30
// 효과음 이름이 빠짐없이 이어져 있는지 본다. 소리 자체는 tools/qa/flow.js의 S 시험이 브라우저에서 확인한다.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
for (const f of ['config', 'js/cards', 'js/themes']) require(path.join(root, f + '.js'));
const ctx = { Sound: { feed: d => { ctx.data = d; } } }; vm.runInNewContext(read('js/sfx.js'), ctx);
const web = { addEventListener() {}, document: { addEventListener() {} }, setTimeout() {}, tune }; web.globalThis = web; vm.runInNewContext(read('js/sound.js'), web);
const spells = Object.entries(DEFS).filter(([, d]) => d.type === 'spell').map(([id]) => id), code = ['battle', 'app', 'dev', 'sound'].map(f => read(`js/${f}.js`)).join('\n');

test('코드가 부르는 소리는 모두 구워져 있다', () => {
  const asked = new Set([...code.matchAll(/(?:Sound|S)\.play\(([^;]*?)\)/g)].flatMap(m => [...m[1].matchAll(/'([a-z_]+)'/g)].map(x => x[1])).filter(n => !['hero', 'evolve_', 'east', '저항', '회피'].includes(n)));
  for (const n of [...asked, 'evolve_east', 'evolve_west', 'evolve_sand', ...spells.map(web.Sound.spell)]) assert(ctx.data[n]?.length, '없는 소리: ' + n);
  const made = Object.keys(ctx.data).filter(n => !/^(evolve|sp)_/.test(n)); for (const n of made) assert(code.includes(`'${n}'`), '쓰이지 않는 소리: ' + n);
});
test('주문 61장이 저마다 어울리는 묶음에 한 번씩 들어 있다', () => {
  const ids = Object.values(web.Sound.SPELL).flatMap(s => s.split(' ')); assert.equal(spells.length, 61); assert.deepEqual([...ids].sort(), [...spells].sort());
});
test('효과음 파일은 1.5MB를 넘지 않는다', () => { assert(fs.statSync(path.join(root, 'js/sfx.js')).size < 1.5e6); });
