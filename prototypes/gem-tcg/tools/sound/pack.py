# PROTOTYPE - NOT FOR PRODUCTION
# Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
# Date: 2026-12-30
"""효과음 스킬의 export 폴더(mp3)를 file://에서도 열리는 js/sfx.js 하나로 묶는다.
쓰기: python3 tools/sound/pack.py <export 폴더> js/sfx.js"""
import base64, json, pathlib, sys
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
m = json.loads((src / "manifest.json").read_text())
data = {}
for s in m["sounds"]:
    files = [f for f in s["files"] if f["format"] == "mp3"]
    data[pathlib.Path(files[0]["path"]).stem.rsplit("_", 1)[0]] = [base64.b64encode((src / f["path"]).read_bytes()).decode() for f in files]
head = "// PROTOTYPE - NOT FOR PRODUCTION\n// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?\n// Date: 2026-12-30\n// 구운 효과음(mp3). 손으로 고치지 않는다: tools/sound/build.py로 만들고 tools/sound/pack.py로 묶는다. 녹음의 출처는 assets/sfx-credits.md\n"
out.write_text(head + "Sound.feed(" + json.dumps(data, separators=(",", ":")).replace('],"', '],\n"') + ");\n")
print(len(data), "소리", sum(map(len, data.values())), "파일", out.stat().st_size // 1024, "KB")
