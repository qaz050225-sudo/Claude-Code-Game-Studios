// PROTOTYPE - NOT FOR PRODUCTION
// 카드 id마다 이름, 종류, 그림 파일, 소재를 적은 표를 만든다. 소재는 그림 코드 바로 위 설명에서 읽는다. node tools/art/list.js > cards.md
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '../..'), dir = path.join(root, 'js/art');
const c = { console, Math }; c.globalThis = c; vm.createContext(c); for (const f of ['config.js', 'js/icons.js', 'js/cards.js', 'js/themes.js']) if (fs.existsSync(path.join(root, f))) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), c);
const DEFS = vm.runInContext('DEFS', c), S = {};
for (const f of fs.readdirSync(dir)) { const L = fs.readFileSync(path.join(dir, f), 'utf8').split('\n'); L.forEach((s, i) => { const m = s.match(/^ART\.(\w+)\s*=/); if (!m) return; const t = (L[i - 1] || '').match(/^\/\/\s*(.+)/); S[m[1]] = [f, t ? t[1].replace(/^[^:]{1,24}:\s*/, '') : '']; }); }
const K = { unit: '유닛', spell: '주문', hero: '영웅' }, T = { east: '대천경', west: '임페라토르', sand: '카이반' }, ids = Object.keys(DEFS), out = ids.map(i => { const d = DEFS[i], s = S[i] || ['없음', '']; return `| ${i} | ${d.name} | ${T[d.theme] || '공용'} ${K[d.type] || d.type}${d.token ? ' (만들어지는 카드)' : ''} | ${s[1].replace(/\|/g, ',')} | \`js/art/${s[0]}\` |`; });
const no = ids.filter(i => !S[i]), bare = ids.filter(i => S[i] && !S[i][1]);
console.log(`<!-- PROTOTYPE - NOT FOR PRODUCTION / Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가? / Date: 2026-12-29 / node tools/art/list.js 로 다시 만든다 -->\n# 카드 그림 목록\n\n카드 ${ids.length}장, 그림 ${ids.length - no.length}장${no.length ? `, 그림 없음: ${no.join(', ')}` : ''}. 모두 SVG 다각형 좌표를 코드로 적은 그림이고 그림 파일은 쓰지 않는다. 그림을 고칠 때 카드 이름, 능력치, 효과는 건드리지 않는다. 한눈에 보는 그림은 \`evidence/cards_all.webp\`.\n\n| id | 이름 | 종류 | 그린 것 | 파일 |\n|---|---|---|---|---|\n${out.join('\n')}`);
if (bare.length) console.error('설명 없는 그림:', bare.join(' '));
