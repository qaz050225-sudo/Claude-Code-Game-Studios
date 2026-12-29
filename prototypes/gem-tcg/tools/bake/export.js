// PROTOTYPE - NOT FOR PRODUCTION
// 전장 여섯 곳의 둘레 풍경(world.js)을 Blender가 읽을 JSON으로 내보낸다. node tools/bake/export.js 출력폴더
const fs = require('fs'), vm = require('vm'), path = require('path'), out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
globalThis.Draw = { tone: c => c }; vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'world.js'), 'utf8'));
for (const id of Object.keys(Board.LIST)) { const r = Board.raw(id); fs.writeFileSync(`${out}/${id}.json`, JSON.stringify(r)); console.log(id, r.faces.length, Object.keys(r.pal).length); }
