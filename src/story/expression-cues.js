// Expressions for lines the scenario leaves untagged, kept beside the script so the
// writers' file stays exactly as written. Each cue names a stage, a speaker ('' for
// narration, shown as the protagonist's inner face) and a piece of the line that finds
// exactly one line in that stage (tests/unit/story/cues.test.mjs checks this).
// expr is a portrait expression id (src/art/portraits.js).

/** @type {{stage:string, name:string, match:string, expr:string}[]} */
export const EXPRESSION_CUES = [
  // 0-1 · the train and the city
  { stage: '0-1', name: '주인공', match: '오늘부터입니다', expr: 'serious' },
  { stage: '0-1', name: '주인공', match: '참고하겠습니다', expr: 'neutral' },
  { stage: '0-1', name: '', match: '웃는 쪽이 더 무서웠다', expr: 'nervous' },
  { stage: '0-1', name: '', match: '숨을 한 번 고르고', expr: 'serious' },

  // 0-2 · first mission
  { stage: '0-2', name: '주인공', match: '오늘부로 제1단속팀', expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '그렇군요. 잘 부탁', expr: 'neutral' },
  { stage: '0-2', name: '주인공', match: '혼자 말입니까', expr: 'surprised' },
  { stage: '0-2', name: '주인공', match: "'좀'은 아니었나", expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '조금 많습니다', expr: 'neutral' },
  { stage: '0-2', name: '주인공', match: '제일 먼저 말입니까', expr: 'surprised' },
  { stage: '0-2', name: '', match: '그걸 웃으면서 말할 일인가', expr: 'nervous' },
  { stage: '0-2', name: '주인공', match: '목숨값이군요', expr: 'serious' },
  { stage: '0-2', name: '', match: '방금 웃기려고 한 건가', expr: 'surprised' },
  { stage: '0-2', name: '주인공', match: '못 들은 걸로 하겠습니다', expr: 'neutral' },
  { stage: '0-2', name: '주인공', match: '뭘 하면 됩니까', expr: 'nervous' },
  { stage: '0-2', name: '', match: '안 무섭다면 거짓말이다', expr: 'nervous' },
  { stage: '0-2', name: '', match: '손끝이 조금 떨렸다', expr: 'nervous' },
  { stage: '0-2', name: '주인공', match: '강제로 내려놓게', expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '생각보다 빨랐습니다', expr: 'neutral' },
  { stage: '0-2', name: '주인공', match: '저도 조금 떨렸습니다', expr: 'sad' },
  { stage: '0-2', name: '주인공', match: '도시 전체가 둑', expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '그 농담은 별로입니다', expr: 'neutral' },
  { stage: '0-2', name: '주인공', match: '내일도 잘 부탁드립니다', expr: 'neutral' },

  // 0-7 · the false report
  { stage: '0-7', name: '주인공', match: '비싼 곳은 싫습니다', expr: 'nervous' },
  { stage: '0-7', name: '주인공', match: '적당한 곳은 괜찮습니다', expr: 'neutral' },
  { stage: '0-7', name: '주인공', match: '비켜 주십시오', expr: 'serious' },
  { stage: '0-7', name: '주인공', match: '비키게 하겠습니다', expr: 'angry' },
  { stage: '0-7', name: '주인공', match: '우연은 아닌 것 같습니다', expr: 'serious' },
  { stage: '0-7', name: '주인공', match: '흩어지는 건 싫습니다', expr: 'nervous' },
  { stage: '0-7', name: '', match: '마지막으로 본 웃는 얼굴', expr: 'sad' },
  { stage: '0-7', name: '', match: '비명. 뒤쪽이었다', expr: 'surprised' },
  { stage: '0-7', name: '', match: '공터 한가운데에 누군가', expr: 'surprised' },
  { stage: '0-7', name: '주인공', match: '...나모 씨.', expr: 'surprised' },
  { stage: '0-7', name: '주인공', match: '말하지 마십시오', expr: 'nervous' },
  { stage: '0-7', name: '주인공', match: '……', expr: 'sad' },
  { stage: '0-7', name: '', match: '다음은 나다', expr: 'angry' },

  // 1-1 · the Round Table
  { stage: '1-1', name: '', match: '머리가 깨질 듯 아프다', expr: 'sad' },
  { stage: '1-1', name: '주인공', match: '제 뒤를 쳤습니까', expr: 'angry' },
  { stage: '1-1', name: '주인공', match: '믿기 어렵습니다', expr: 'angry' },
  { stage: '1-1', name: '', match: '나모 씨의 눈만 자꾸', expr: 'sad' },
  { stage: '1-1', name: '주인공', match: '데려온 이유는', expr: 'serious' },
  { stage: '1-1', name: '주인공', match: '납치를 하셨습니까', expr: 'angry' },
  { stage: '1-1', name: '주인공', match: '안 갔을 겁니다', expr: 'serious' },
  { stage: '1-1', name: '주인공', match: '가겠습니다', expr: 'sad' },
  { stage: '1-1', name: '랜슬롯', match: '약해 보이는데', expr: 'unimpressed' },
  { stage: '1-1', name: '주인공', match: '약하지 않습니다', expr: 'angry' },
  { stage: '1-1', name: '랜슬롯', match: '두고 보지', expr: 'smile' },
  { stage: '1-1', name: '가웨인', match: '신의 가호가', expr: 'prayer' },
  { stage: '1-1', name: '주인공', match: '감사합니다', expr: 'surprised' },
  { stage: '1-1', name: '가레스', match: '진짜 황혼 출신이에요', expr: 'excited' },
  { stage: '1-1', name: '가웨인', match: '가레스.', expr: 'serious' },
  { stage: '1-1', name: '가레스', match: '입 다물게요', expr: 'pout' },
  { stage: '1-1', name: '가레스', match: '근데요', expr: 'chatter' },
  { stage: '1-1', name: '주인공', match: '말이 많으시군요', expr: 'neutral' },
  { stage: '1-1', name: '가레스', match: '어떻게 알았어요', expr: 'surprised' },
  { stage: '1-1', name: '갤러해드', match: '가장 깊은 곳까지', expr: 'gaze' },
  { stage: '1-1', name: '주인공', match: '가장 깊은 곳 말입니까', expr: 'surprised' },
  { stage: '1-1', name: '모드레드', match: '……', expr: 'sidelong' },
  { stage: '1-1', name: '', match: '밥 약속은 끝내', expr: 'sad' },
  { stage: '1-1', name: '', match: '아발론으로 내려간다', expr: 'serious' },
];

/**
 * Finds the cue for a line.
 * @param {string} stageId
 * @param {string} name speaker, '' for narration
 * @param {string} line the line's text
 * @returns {string|null} expression id
 */
export function cueFor(stageId, name, line) {
  const c = EXPRESSION_CUES.find((x) => x.stage === stageId && x.name === (name || '') && line.includes(x.match));
  return c ? c.expr : null;
}
