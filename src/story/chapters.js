// Chapter names the player sees instead of act numbers. Acts stay numbers in the data
// (stage ids such as '1-3'); screens show the chapter's name and the stage's place in it.

/** Chapter name by act number. */
export const CHAPTERS = {
  0: { name: '범죄자의 도시', place: '카멜롯 지상' },
  1: { name: '아발론으로', place: '제1관문 ~ 제3관문' },
  2: { name: '지명수배', place: '카멜롯 ~ 카얼리온 본부' },
  3: { name: '80층', place: '카얼리온 본부 1층 ~ 80층' },
};

/** The chapter name for an act ('' when unnamed). */
export function chapterName(act) {
  return (CHAPTERS[act] && CHAPTERS[act].name) || '';
}

/**
 * A stage's label for screens: "범죄자의 도시 · 3 · 야간 순찰".
 * @param {{act:number, num:number, title:string}} stage
 */
export function stageLabel(stage) {
  return [chapterName(stage.act), String(stage.num), stage.title].filter(Boolean).join(' · ');
}
