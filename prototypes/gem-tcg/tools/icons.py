# PROTOTYPE - NOT FOR PRODUCTION
# 새 테마 카드의 아이콘을 js/icons.js에 넣는다: python3 tools/icons.py <@iconify-json/game-icons의 icons.json>
import json, pathlib, re, subprocess, sys
root = pathlib.Path(__file__).parent.parent
want = json.loads(subprocess.check_output(['node', '-e', "for (const f of ['config','js/cards','js/themes']) require('./'+f+'.js'); console.log(JSON.stringify(CARD_ICONS))"], cwd=root))
src = json.load(open(sys.argv[1]))['icons']
missing = sorted({v for v in want.values() if v not in src})
if missing: sys.exit('없는 아이콘: ' + ', '.join(missing))
head, body = (root / 'js/icons.js').read_text().split('globalThis.ICONS = ')
out = json.loads(body.rstrip().rstrip(';'))
for card, name in want.items(): out[card] = ' '.join(re.findall(r'<path[^>]*? d="([^"]+)"', src[name]['body']))
(root / 'js/icons.js').write_text(head + 'globalThis.ICONS = ' + json.dumps(out, ensure_ascii=False, indent=0) + ';\n')
print(len(out), '개')
