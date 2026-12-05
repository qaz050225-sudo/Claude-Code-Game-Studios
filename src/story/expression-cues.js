// Expressions for lines the scenario leaves untagged, kept beside the script so the
// writers' file stays exactly as written. Each cue names a stage, a speaker ('' for
// narration, shown as the protagonist's inner face) and a piece of the line that finds
// exactly one line in that stage (tests/unit/story/cues.test.mjs checks this).
// expr is a portrait expression id (src/art/portraits.js).

/** @type {{stage:string, name:string, match:string, expr:string}[]} */
export const EXPRESSION_CUES = [
  // 0-1 · the train and the city
  { stage: '0-1', name: '주인공', match: '오늘부터입니다', expr: 'serious' },
  { stage: '0-1', name: '주인공', match: '첫날 말고 다른 날', expr: 'nervous' },
  { stage: '0-1', name: '', match: '수당이 괜히 세겠어', expr: 'serious' },
  { stage: '0-1', name: '', match: '웃는 쪽이 더 무서웠다', expr: 'nervous' },
  { stage: '0-1', name: '', match: '숨을 한 번 고르고', expr: 'serious' },

  // 0-2 · first mission
  { stage: '0-2', name: '주인공', match: '오늘부로 제1단속팀', expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '혼자서요', expr: 'surprised' },
  { stage: '0-2', name: '주인공', match: "'좀'이 아니었나", expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '조금요', expr: 'neutral' },
  { stage: '0-2', name: '주인공', match: '제일 먼저요', expr: 'surprised' },
  { stage: '0-2', name: '', match: '그걸 웃으면서 말할 일인가', expr: 'nervous' },
  { stage: '0-2', name: '주인공', match: '수당이 센 데는', expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '이미 들었는데요', expr: 'neutral' },
  { stage: '0-2', name: '', match: '방금 웃기려고 한 건가', expr: 'surprised' },
  { stage: '0-2', name: '주인공', match: '뭘 하면 됩니까', expr: 'nervous' },
  { stage: '0-2', name: '', match: '안 무섭다면 거짓말이다', expr: 'nervous' },
  { stage: '0-2', name: '', match: '손끝이 조금 떨렸다', expr: 'nervous' },
  { stage: '0-2', name: '주인공', match: '강제로 내려놓게', expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '좀 떨었습니다', expr: 'sad' },
  { stage: '0-2', name: '주인공', match: '뚜껑을 덮어', expr: 'serious' },
  { stage: '0-2', name: '주인공', match: '진짜 별로였어요', expr: 'neutral' },

  // 0-3 · night patrol
  { stage: '0-3', name: '주인공', match: '찾는 게 더 빠르겠는데요', expr: 'neutral' },
  { stage: '0-3', name: '주인공', match: '지갑 돌려줘', expr: 'serious' },
  { stage: '0-3', name: '주인공', match: '오늘 몫. 채웠다면서', expr: 'neutral' },
  { stage: '0-3', name: '주인공', match: '말투랑은 상관없습니다', expr: 'nervous' },

  // 0-4 · the collective's business
  { stage: '0-4', name: '주인공', match: '누가 말했습니까', expr: 'angry' },
  { stage: '0-4', name: '주인공', match: '데려갈 권리는', expr: 'serious' },
  { stage: '0-4', name: '주인공', match: '그냥 보고 있으라는', expr: 'angry' },
  { stage: '0-4', name: '주인공', match: '오늘 한 건 뭡니까', expr: 'sad' },

  // 0-5 · the lamps that went out
  { stage: '0-5', name: '', match: '칼자국이 두 개', expr: 'surprised' },
  { stage: '0-5', name: '주인공', match: '토할 것 같습니다', expr: 'sad' },
  { stage: '0-5', name: '주인공', match: '우연 같지 않습니다', expr: 'serious' },

  // 0-6 · payday
  { stage: '0-6', name: '주인공', match: '빚지는 건 싫습니다', expr: 'serious' },
  { stage: '0-6', name: '주인공', match: '밥 먹으러 온 건데요', expr: 'nervous' },
  { stage: '0-6', name: '주인공', match: '왜 황혼에 들어왔습니까', expr: 'neutral' },
  { stage: '0-6', name: '', match: "그 '다음'은 오지 않았다", expr: 'sad' },

  // 0-7 · the false report
  { stage: '0-7', name: '주인공', match: '셔터 내리기 전에', expr: 'neutral' },
  { stage: '0-7', name: '주인공', match: '비켜 주세요', expr: 'serious' },
  { stage: '0-7', name: '주인공', match: '치우고 가죠', expr: 'angry' },
  { stage: '0-7', name: '주인공', match: '남쪽 골목이랑 똑같아요', expr: 'serious' },
  { stage: '0-7', name: '주인공', match: '흩어지는 건 내키지', expr: 'nervous' },
  { stage: '0-7', name: '', match: '마지막으로 본 웃는 얼굴', expr: 'sad' },
  { stage: '0-7', name: '', match: '비명. 뒤쪽이었다', expr: 'surprised' },
  { stage: '0-7', name: '', match: '공터 한가운데에 누군가', expr: 'surprised' },
  { stage: '0-7', name: '주인공', match: '...나모 씨.', expr: 'surprised' },
  { stage: '0-7', name: '주인공', match: '말하지 마요', expr: 'nervous' },
  { stage: '0-7', name: '주인공', match: '……', expr: 'sad' },
  { stage: '0-7', name: '', match: '다음은 나다', expr: 'angry' },

  // 1-1 · the Round Table
  { stage: '1-1', name: '', match: '머리가 깨질 듯 아프다', expr: 'sad' },
  { stage: '1-1', name: '', match: '웃음은 안 나왔다', expr: 'serious' },
  { stage: '1-1', name: '주인공', match: '왜 하필 접니까', expr: 'serious' },
  { stage: '1-1', name: '주인공', match: '약하지 않습니다', expr: 'angry' },
  { stage: '1-1', name: '주인공', match: '감사합니다', expr: 'sad' },
  { stage: '1-1', name: '주인공', match: '말이 많으시네요', expr: 'neutral' },
  { stage: '1-1', name: '', match: '나모 씨도 그랬다', expr: 'sad' },
  { stage: '1-1', name: '주인공', match: '가장 깊은 곳이요', expr: 'surprised' },
  { stage: '1-1', name: '', match: '약속은 끝내 지키지 못했다', expr: 'sad' },
  { stage: '1-1', name: '', match: '아발론으로 내려간다', expr: 'serious' },

  // 1-2 .. 1-15 · down to the third gate
  { stage: '1-2', name: '주인공', match: '이게 침식입니까', expr: 'nervous' },
  { stage: '1-2', name: '', match: '그게 더 기분 나빴다', expr: 'angry' },
  { stage: '1-2', name: '주인공', match: '처음부터 약하지 않다고', expr: 'serious' },
  { stage: '1-3', name: '주인공', match: '괜찮습니다', expr: 'sad' },
  { stage: '1-3', name: '주인공', match: '안 웃었습니다', expr: 'neutral' },
  { stage: '1-4', name: '주인공', match: '포모르한테도 기도합니까', expr: 'surprised' },
  { stage: '1-4', name: '', match: '좋은 선배였다', expr: 'sad' },
  { stage: '1-5', name: '주인공', match: '동화에 나오는', expr: 'nervous' },
  { stage: '1-6', name: '', match: '그런데 손바닥이 뜨거워졌다', expr: 'surprised' },
  { stage: '1-6', name: '주인공', match: '그래서 저를 데려온 겁니까', expr: 'serious' },
  { stage: '1-6', name: '', match: '콩죽은 맛이 없었다', expr: 'sad' },
  { stage: '1-7', name: '', match: '처음부터 아니었다', expr: 'sad' },
  { stage: '1-8', name: '', match: '이상하게 오래 남았다', expr: 'sad' },
  { stage: '1-9', name: '주인공', match: 'C는 무슨 뜻입니까', expr: 'serious' },
  { stage: '1-10', name: '', match: '카멜롯이 뚜껑이었다', expr: 'angry' },
  { stage: '1-11', name: '주인공', match: '잠이 안 옵니다', expr: 'neutral' },
  { stage: '1-11', name: '', match: '아직은 아니었다', expr: 'serious' },
  { stage: '1-13', name: '주인공', match: '갑옷은 그보다 적어', expr: 'serious' },
  { stage: '1-15', name: '', match: '대답은, 어쩌면 이 아래에', expr: 'serious' },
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
