#!/usr/bin/env python3
"""Runs the vendored im-not-ai (humanize-korean) checks over the game's script.

Pulls every line and narration out of assets/story/scenario.md (writer notes, tags and
tables stay out), writes them per stage to a work folder, then runs the skill's lexical
check and its metrics shim. It reports what it finds and judges nothing: the writer
reads the hits and decides. Usage: python3 tools/humanize-script.py [--out DIR] [--stage 1-3]
"""
import argparse, json, os, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL = ROOT / '.claude/skills/humanize-korean'
STAGE_RE = re.compile(r'^##\s+(?:(\d+)막\s+)?(\d+)스테이지\s*·\s*(.+?)(?:\s*\((전투 전|전투 후)\))?\s*$')
LINE_RE = re.compile(r'^\*\*([^*]+?)\*\*\s*「([\s\S]*)」\s*$')


def extract(md):
    """Yields (stage_id, speaker or '', text) for every played line, in order."""
    stage, note = None, False
    for raw in md.splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith('## '):
            m = STAGE_RE.match(line)
            stage = f"{m.group(1) or 0}-{m.group(2)}" if m else None
            note = True
            continue
        if not stage or line.startswith('#') or line.startswith('|') or line.startswith('- '):
            if line.startswith('#'):
                note = False
            continue
        if line.startswith('**\\[') or line.startswith('**['):
            note = '전투 돌입' in line
            continue
        m = LINE_RE.match(line)
        text = re.sub(r'\\([\[\]~*_#()])', r'\1', (m.group(2) if m else line)).replace('**', '').strip()
        if m:
            note = False
            yield stage, re.sub(r'\s*\(.*\)$', '', m.group(1)).strip(), text
        elif not note:
            yield stage, '', text


# Patterns from the skill's quick-rules (references/quick-rules.md) that apply to game lines.
# Each is (id, what it catches, regex). These are observations for the writer, not verdicts.
PATTERNS = [
    ('C-8', '대구 A가 아니라 B · ~것이 아니라 · ~것은 아니다', re.compile(r'(?:이|가) 아니라|것이 아니라|게 아니라|것은 아니|건 아니')),
    ('C-11', '연결어미 직후 쉼표', re.compile(r'(?:[가-힣](?:고|며|지만|면서|아서|어서|해서)),')),
    ('D-9', '논리 결산 결국 · ~로 이어진다', re.compile(r'결국|로 이어진다|에 직결')),
    ('D-10', '~하는 이유다 도치 결산', re.compile(r'이유다\.?$|이유였다\.?$')),
    ('D-13', '성찰 부사 어쩌면 · 비로소 · 천천히 ~됐다', re.compile(r'어쩌면|비로소|천천히 [가-힣]+ 됐')),
    ('D-14', '사람 0건 사전 은유', re.compile(r'잠식|청사진|적신호|경고등|신호탄|움켜쥐|뿌리내리|짓누르')),
    ('I-3', '~다는 것이다 · ~다는 뜻이다 결말', re.compile(r'다는 (?:것이다|뜻이다|거다|말이다)')),
    ('X-1', '상투 대비 「X했지만, Y는 Y하지 않았다」', re.compile(r'눈은 웃|웃고 있었지만|웃었지만')),
    ('X-2', '상투 예고 「마지막으로 본 · 오지 않았다」', re.compile(r'마지막으로 본|오지 않았다|그때는 몰랐다|알지 못했다')),
    ('X-3', '「A인지 B인지 알 수 없었다」', re.compile(r'인지,? [가-힣 ]+인지 (?:알 수 없|모르)')),
]
ENDING_RE = re.compile(r'(었다|았다|였다|했다|겠다|ㄴ다|는다|이다|있다|없다|였다)[.…]*$')


def scan(rows):
    """Lists pattern hits and runs of 4+ narration sentences with the same ending (E-2)."""
    hits = []
    for i, (sid, who, text) in enumerate(rows):
        for pid, what, rx in PATTERNS:
            if rx.search(text):
                hits.append((pid, sid, who or '나레이션', text))
    run = []
    def flush():
        if len(run) >= 4:
            hits.append(('E-2', run[0][0], '나레이션', ' / '.join(t for _, t, _ in run)))
    for sid, who, text in rows:
        sent = [x for x in re.split(r'(?<=[.?!])\s+', text) if x]
        for st in sent:
            m = ENDING_RE.search(st.strip()) if not who else None
            if m and run and run[-1][2] == m.group(1) and run[-1][0] == sid:
                run.append((sid, st, m.group(1)))
            else:
                flush(); run = [(sid, st, m.group(1))] if m else []
    flush()
    return hits


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--out', default=str(ROOT / '_workspace/script-scan'))
    ap.add_argument('--stage', default=None)
    ap.add_argument('--data', action='store_true', help='also scan flavour, bio and desc strings in src/data/*.js')
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    rows = [r for r in extract((ROOT / 'assets/story/scenario.md').read_text('utf8')) if not a.stage or r[0] == a.stage]
    if a.data:
        field = re.compile(r"(?:flavor|bio|desc|text):\s*'((?:[^'\\]|\\.)*[가-힣](?:[^'\\]|\\.)*)'")
        for f in sorted((ROOT / 'src/data').glob('*.js')):
            for m in field.finditer(f.read_text('utf8')):
                rows.append((f'data:{f.stem}', '', m.group(1)))
    by = {}
    for sid, who, text in rows:
        by.setdefault(sid, []).append(text)
    (out / '01_input.txt').write_text('\n\n'.join('\n'.join(v) for v in by.values()) + '\n', 'utf8')
    (out / 'lines.json').write_text(json.dumps([{'stage': s, 'who': w, 'text': t} for s, w, t in rows], ensure_ascii=False, indent=1), 'utf8')
    print(f'lines: {len(rows)} in {len(by)} stages -> {out}')
    py = sys.executable
    failed = []
    for name, args in [('지표 shim', ['prepare_monolith_input.py', '--run-dir', str(out), '--genre', 'essay']),
                       ('어휘 점검', ['lexical_layer.py', 'hints', '--input', str(out / '01_input.txt')])]:
        script = SKILL / 'scripts' / args[0]
        if not script.exists():
            failed.append(f'{name}: NOT ASSESSED — {script} 없음')
            continue
        r = subprocess.run([py, str(script), *args[1:]], check=False)
        if r.returncode != 0:
            failed.append(f'{name}: NOT ASSESSED — 종료 코드 {r.returncode}')
    hits = scan(rows)
    print(f'\n[대사 패턴] {len(hits)}건')
    for pid, sid, who, text in hits:
        print(f'- {pid} {sid} {who}: {text}')
    (out / 'hits.json').write_text(json.dumps([dict(id=a, stage=b, who=c, text=d) for a, b, c, d in hits], ensure_ascii=False, indent=1), 'utf8')
    for f in failed:
        print(f)
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
