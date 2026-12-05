// Turns the free text of **[연출]**, **[CG]** and **[배경]** lines into actions the
// dialogue scene can play. Keyword based, so writers keep writing plain Korean.

/**
 * Interprets one [연출] text.
 * @param {string} text e.g. "암전 — 1스테이지 끝", "침묵 2초", "멀린 등장 · 이름 표시"
 * @returns {{blackout:boolean, end:boolean, shake:number, flash:string|null, wait:number, banner:string|null, run:boolean}}
 */
export function parseDirection(text) {
  const t = text || '';
  const sec = t.match(/(\d+(?:\.\d+)?)\s*초/);
  const appear = t.match(/^(.+?)\s*등장/);
  return {
    blackout: t.includes('암전'),
    end: /끝\s*$/.test(t),
    shake: t.includes('흔들') ? (t.includes('크게') ? 2 : 1) : 0,
    flash: t.includes('붉') ? 'red' : null,
    wait: sec ? Number(sec[1]) : 0,
    banner: appear && t.includes('이름 표시') ? appear[1].trim() : null,
    run: t.includes('달리'),
  };
}

/**
 * Splits a [CG] text into a title and the quoted document lines.
 * "발령장 클로즈업 — 「발령지: 카멜롯 / 소속: …」" → {title:'발령장 클로즈업', lines:['발령지: 카멜롯','소속: …']}
 */
export function parseCg(text) {
  const q = text.match(/「([^」]*)」/);
  const title = text.replace(/—?\s*「[^」]*」/, '').replace(/\s*—\s*$/, '').trim();
  return { title, lines: q ? q[1].split('/').map((s) => s.trim()).filter(Boolean) : [] };
}

/**
 * Splits a [배경] text into place and time of day.
 * "카멜롯 거리 · 해 질 무렵" → {place:'카멜롯 거리', time:'dusk', raw:'카멜롯 거리 · 해 질 무렵'}
 */
export function parseBackground(text) {
  const [place, when = ''] = text.split('·').map((s) => s.trim());
  let time = 'night';
  if (when.includes('해 질') || when.includes('저녁')) time = 'dusk';
  else if (when.includes('오후') || when.includes('낮') || when.includes('아침')) time = 'day';
  else if (!when && place.includes('검은 화면')) time = 'none';
  return { place, time, raw: text };
}

/** Builds a short caption for a [SE] line ("증기기관 소리, 멀리서 울리는 기적" stays as is). */
export function seCaption(text) {
  return text.replace(/\s*—\s*/, ' — ');
}
