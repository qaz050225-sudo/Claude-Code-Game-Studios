// Parses the scenario Markdown (the writers' own format) into playable stages.
// Format: see "표기 규칙과 등장인물" in assets/story/scenario.md.
//   **[배경]** text  **[BGM]** text  **[SE]** text  **[CG]** text  **[연출]** text  **[전투 돌입]** text
//   **이름 (표정)** 「대사」
//   any other paragraph = narration (the protagonist's monologue)

const STAGE_RE = /^##\s+(?:(\d+)막\s+)?(\d+)스테이지\s*·\s*(.+?)(?:\s*\((전투 전|전투 후)\))?\s*$/;
const TAG_RE = /\*\*\[([^\]]+)\]\*\*\s*/g;
const LINE_RE = /^\*\*([^*]+?)\*\*\s*「([\s\S]*)」\s*$/;
const KNOWN_TAGS = { '배경': 'bg', 'BGM': 'bgm', 'SE': 'se', 'CG': 'cg', '연출': 'direction', '전투 돌입': 'battle' };

/** Removes Markdown escapes (\[ \] \~ \*) and stray bold markers. */
export function unescapeMd(text) {
  return text.replace(/\\([\[\]~*_#()])/g, '$1').replace(/\*\*/g, '').trim();
}

/**
 * Splits a line holding one or more `**[태그]** 내용` pairs into commands.
 * @param {string} line raw Markdown line (escapes allowed)
 * @returns {{type:string, text:string}[]} empty when the line holds no tag
 */
export function parseTags(line) {
  const clean = line.replace(/\\([\[\]])/g, '$1');
  const found = [...clean.matchAll(TAG_RE)];
  if (found.length === 0 || found[0].index !== 0) return [];
  return found.map((m, i) => {
    const end = i + 1 < found.length ? found[i + 1].index : clean.length;
    const text = unescapeMd(clean.slice(m.index + m[0].length, end));
    return { type: KNOWN_TAGS[m[1]] || 'note', tag: m[1], text };
  });
}

/**
 * Parses a dialogue line `**이름 (표정)** 「대사」`.
 * @returns {{type:'say', name:string, expr:string|null, text:string}|null}
 */
export function parseLine(line) {
  const m = line.match(LINE_RE);
  if (!m) return null;
  const head = m[1].trim();
  const em = head.match(/^(.+?)\s*\(([^)]+)\)$/);
  return {
    type: 'say',
    name: em ? em[1].trim() : head,
    expr: em ? em[2].trim() : null,
    text: unescapeMd(m[2]),
  };
}

/**
 * Parses the whole scenario into stages, in document order.
 * Writer notes (the paragraph right under a stage heading, and the paragraph after a
 * battle line) are kept apart in `notes` and never played.
 * @param {string} md the scenario Markdown
 * @returns {{id:string, act:number, num:number, title:string, commands:object[], notes:string[], hasBattle:boolean}[]}
 */
export function parseScenario(md) {
  const stages = [];
  const byId = new Map();
  let cur = null;
  let noteMode = false; // true while the next plain paragraphs are writer notes

  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('## ')) {
      const m = line.match(STAGE_RE);
      if (!m) { cur = null; continue; }
      const act = m[1] ? Number(m[1]) : 0;
      const num = Number(m[2]);
      const id = `${act}-${num}`;
      cur = byId.get(id);
      if (!cur) {
        cur = { id, act, num, title: m[3].trim(), commands: [], notes: [], hasBattle: false };
        byId.set(id, cur);
        stages.push(cur);
      }
      noteMode = true;
      continue;
    }
    if (!cur) continue;
    if (line.startsWith('#')) { noteMode = false; continue; } // ### 전투 전 / 전투 후
    if (line.startsWith('|') || line.startsWith('- ')) continue;

    const tags = parseTags(line);
    if (tags.length) {
      noteMode = false;
      for (const t of tags) {
        cur.commands.push(t);
        if (t.type === 'battle') { cur.hasBattle = true; noteMode = true; }
      }
      continue;
    }
    const say = parseLine(line);
    if (say) { noteMode = false; cur.commands.push(say); continue; }

    const text = unescapeMd(line);
    if (noteMode) cur.notes.push(text);
    else cur.commands.push({ type: 'narration', text });
  }
  return stages;
}
