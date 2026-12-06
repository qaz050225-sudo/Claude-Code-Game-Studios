// The 10 playable characters: the protagonist and the Round Table members from the
// scenario, plus three originals (로웨나, 틸다, 바스). Supporting cast (나모, 나 조원,
// 가 팀장 …) are not playable: they appear as companion scroll cards instead.
//
// Each character: 5 skills (their 15-card skill deck is built from these, see `deck`),
// one 혼향 ultimate, base stats, and the pixel-silhouette recipe used on screen.
// Rarity and stats are provisional (design/game-brief.md).

const dmg = (v, extra = {}) => ({ t: 'dmg', v, ...extra });
const st = (s, v, target = 'enemy') => ({ t: 'status', s, v, target });
const self = (s, v) => st(s, v, 'self');
const mind = (v, target = 'enemy') => ({ t: 'mind', v, target });

/**
 * @typedef {{id:string, name:string, cost:number, type:'attack'|'defense'|'support', effects:object[]}} Skill
 */

/** @type {object[]} */
/** The six classes. General equipment names the classes that may wear it. */
export const CLASSES = {
  knight: { name: '기사', desc: '판금과 장검. 방어와 버팀' },
  mage: { name: '마법사', desc: '로브와 지팡이. 혼향과 스크롤' },
  rogue: { name: '도적', desc: '가죽과 단검. 환멸과 일격' },
  brawler: { name: '격투가', desc: '도복과 너클. 체력과 환희' },
  adventurer: { name: '모험가', desc: '여행 장비. 고른 능력치' },
  priest: { name: '사제', desc: '제의와 메이스. 정신력과 회복' },
};

export const CHARACTERS = [
  {
    id: 'protagonist', cls: 'adventurer', name: '아서', title: '황혼의 신입', affiliation: '원탁 (전 황혼 제1단속팀)',
    rarity: 4, role: '균형 · 버팀', color: '#e8b46a', starter: true,
    bio: '정부 단속반 시험에 합격해 카멜롯으로 발령받은 신입. 조용하지만 할 말은 하고 겁은 있지만 해야 할 땐 한다.',
    stats: { hp: 720, atk: 0, def: 0 },
    silhouette: { height: 86, build: 1.0, hair: 'short', coat: 'jacket', acc: 'baton' },
    skills: [
      { id: 'pro_baton', name: '단속봉 타격', cost: 1, type: 'attack', effects: [dmg(60)] },
      { id: 'pro_warn', name: '경고', cost: 1, type: 'defense', effects: [st('regret', 2), mind(10), self('guard', 30)] },
      { id: 'pro_subdue', name: '제압', cost: 2, type: 'attack', effects: [dmg(70), st('stun', 1)] },
      { id: 'pro_watch', name: '뒤를 본다', cost: 1, type: 'defense', effects: [self('guard', 60), { t: 'draw', kind: 'skill', v: 1 }] },
      { id: 'pro_enforce', name: '강제 집행', cost: 3, type: 'attack', effects: [dmg(140, { if: 'sanityBelow50', bonus: 60 })] },
    ],
    soul: { name: '심연의 메아리', desc: '아직 아무도 모르는 혼향. 제3관문 너머와 공명한다.',
      ultimate: { id: 'pro_ult', name: '가장 깊은 곳', cost: 0, type: 'attack', effects: [dmg(200, { target: 'all' }), { t: 'cleanse', s: 'erosion' }, { t: 'sanity', v: 30 }] } },
  },
  {
    id: 'merlin', cls: 'mage', name: '멀린', title: '원탁의 주인', affiliation: '원탁',
    rarity: 5, role: '스크롤 연계 · 지휘', color: '#b48cff',
    bio: '가냘프지만 단단한 얼굴 뒤에 사람을 이끄는 힘이 있다. 싸움터에서는 눈을 떼기 어려울 만큼 화려하다. 과거를 아는 사람은 없다.',
    stats: { hp: 620, atk: 10, def: 0 },
    silhouette: { height: 84, build: 0.85, hair: 'long', coat: 'tailcoat', acc: 'staff' },
    skills: [
      { id: 'mer_whip', name: '별빛 채찍', cost: 1, type: 'attack', effects: [dmg(50, { if: 'scrollThisTurn', bonus: 40 })] },
      { id: 'mer_mirage', name: '환영 분신', cost: 1, type: 'defense', effects: [self('guard', 50), { t: 'draw', kind: 'scroll', v: 1 }] },
      { id: 'mer_chant', name: '연쇄 영창', cost: 2, type: 'attack', effects: [dmg(50, { target: 'all' })] },
      { id: 'mer_delay', name: '시간 유예', cost: 2, type: 'support', effects: [{ t: 'will', v: 3 }, { t: 'sanity', v: -5 }] },
      { id: 'mer_command', name: '왕관 없는 지휘', cost: 3, type: 'support', effects: [self('joy', 3), { t: 'draw', kind: 'scroll', v: 2 }] },
    ],
    soul: { name: '무대의 막', desc: '스크롤을 쓸수록 막이 오른다.',
      ultimate: { id: 'mer_ult', name: '대단원', cost: 0, type: 'attack', effects: [dmg(120, { target: 'all', scale: { scrollsUsed: true, per: 20 } })] } },
  },
  {
    id: 'lancelot', cls: 'brawler', name: '랜슬롯', title: '원탁의 기둥', affiliation: '원탁',
    rarity: 5, role: '중장 · 일격', color: '#d9573b',
    bio: '원탁에서 가장 강한 사람. 투박한 주먹 앞에서 웃을 수 있는 자는 없다. 행동도 생각도 단순하지만… 의외로 귀엽다.',
    stats: { hp: 900, atk: 20, def: 10 },
    silhouette: { height: 94, build: 1.45, hair: 'spiky', coat: 'armor', acc: 'fists' },
    skills: [
      { id: 'lan_punch', name: '주먹', cost: 1, type: 'attack', effects: [dmg(70)] },
      { id: 'lan_hold', name: '버티기', cost: 1, type: 'defense', effects: [self('guard', 80)] },
      { id: 'lan_smash', name: '박살', cost: 2, type: 'attack', effects: [dmg(120, { pierce: true })] },
      { id: 'lan_pillar', name: '기둥', cost: 2, type: 'defense', effects: [self('guard', 100), self('joy', 2)] },
      { id: 'lan_break', name: '무너뜨리기', cost: 3, type: 'attack', effects: [dmg(180), st('despair', 2)] },
    ],
    soul: { name: '부서지지 않는 기둥', desc: '맞을수록 단단해진다. 피격 시 혼향 충전 2배.', hitMult: 2,
      ultimate: { id: 'lan_ult', name: '일격', cost: 0, type: 'attack', effects: [dmg(400)] } },
  },
  {
    id: 'gawain', cls: 'knight', name: '가웨인', title: '정오의 기사', affiliation: '원탁',
    rarity: 5, role: '차오름 축적 · 회복', color: '#f2d45c',
    bio: '로그레스 성공회의 독실한 신자. 해가 높을수록 강해지는 은총을 지녔지만 빛 한 줄 들지 않는 아발론으로 내려간다.',
    stats: { hp: 800, atk: 10, def: 10 },
    silhouette: { height: 90, build: 1.1, hair: 'neat', coat: 'robe', acc: 'sword' },
    skills: [
      { id: 'gaw_slash', name: '성광 베기', cost: 1, type: 'attack', effects: [dmg(50), self('rise', 1)] },
      { id: 'gaw_pray', name: '기도', cost: 1, type: 'support', effects: [{ t: 'heal', v: 40 }, self('rise', 1)] },
      { id: 'gaw_noon', name: '정오의 맹세', cost: 2, type: 'support', effects: [self('rise', 3), { t: 'sanity', v: 10 }] },
      { id: 'gaw_sunblade', name: '태양검', cost: 2, type: 'attack', effects: [dmg(40, { scale: { status: 'rise', per: 20, on: 'self' } })] },
      { id: 'gaw_grace', name: '신의 가호', cost: 3, type: 'defense', effects: [self('guard', 120), self('rise', 2)] },
    ],
    soul: { name: '정오', desc: '지하에서도 마음속 태양은 진다.',
      ultimate: { id: 'gaw_ult', name: '태양 강림', cost: 0, type: 'support', effects: [self('rise', 10), st('disillusion', 2, 'all')] } },
  },
  {
    id: 'gareth', cls: 'knight', name: '가레스', title: '말 많은 견습 기사', affiliation: '원탁',
    rarity: 4, role: '저비용 연타 · 공포', color: '#7fd1a8',
    bio: '가웨인의 동생. 말이 많다. 정말 많다. 랜슬롯을 진심으로 존경해서 랜슬롯 이야기가 나오면 끝나지 않는다.',
    stats: { hp: 660, atk: 10, def: 0 },
    silhouette: { height: 80, build: 0.95, hair: 'messy', coat: 'tunic', acc: 'shortsword' },
    skills: [
      { id: 'gar_talk', name: '쉴 새 없는 말', cost: 0, type: 'support', effects: [st('fear', 2), mind(10)] },
      { id: 'gar_copy', name: '따라 하기', cost: 1, type: 'attack', effects: [dmg(60)] },
      { id: 'gar_cutin', name: '끼어들기', cost: 1, type: 'attack', effects: [dmg(30), st('regret', 1)] },
      { id: 'gar_barrage', name: '질문 공세', cost: 2, type: 'support', effects: [st('fear', 3, 'all'), st('regret', 1, 'all'), mind(10, 'all')] },
      { id: 'gar_lookatme', name: '형님, 저 봐요!', cost: 2, type: 'support', effects: [self('joy', 3), { t: 'draw', kind: 'skill', v: 1 }] },
    ],
    soul: { name: '멈추지 않는 입', desc: '0비용 카드를 쓸 때 혼향이 더 찬다.',
      ultimate: { id: 'gar_ult', name: '대연설', cost: 0, type: 'support', effects: [st('stun', 1, 'all'), st('fear', 5, 'all')] } },
  },
  {
    id: 'galahad', cls: 'priest', name: '갤러해드', title: '성배를 찾는 기사', affiliation: '원탁',
    rarity: 5, role: '정화 · 지속력', color: '#9fe3ff',
    bio: '카멜롯에서 이름을 모르는 사람이 드문 기사. 아발론 가장 깊은 곳에 잠든, 어떤 소원이든 들어주는 성배를 찾는다.',
    stats: { hp: 780, atk: 10, def: 10 },
    silhouette: { height: 88, build: 0.95, hair: 'long', coat: 'cape', acc: 'spear' },
    skills: [
      { id: 'gal_spear', name: '순례의 창', cost: 1, type: 'attack', effects: [dmg(60)] },
      { id: 'gal_purify', name: '정화', cost: 1, type: 'support', effects: [{ t: 'cleanse' }, self('eclipse', 1), { t: 'sanity', v: 5 }] },
      { id: 'gal_call', name: '성배의 부름', cost: 2, type: 'support', effects: [{ t: 'heal', v: 100 }] },
      { id: 'gal_gaze', name: '심연 응시', cost: 2, type: 'support', effects: [st('despair', 2), st('disillusion', 1)] },
      { id: 'gal_charge', name: '맹세의 돌진', cost: 3, type: 'attack', effects: [dmg(130), { t: 'heal', v: 50 }] },
    ],
    soul: { name: '성배의 잔향', desc: '가장 깊은 곳의 무언가가 그녀를 부른다.',
      ultimate: { id: 'gal_ult', name: '소원', cost: 0, type: 'support', effects: [{ t: 'healFull' }, { t: 'sanity', v: 50 }] } },
  },
  {
    id: 'mordred', cls: 'rogue', name: '모드레드', title: '그림자 속의 기사', affiliation: '원탁',
    rarity: 4, role: '환멸 · 처형', color: '#c43a5a',
    bio: '방 구석 그림자 속에 있는 사람. 눈이 마주치면 곧바로 고개를 돌린다. 낯을 많이 가린다.',
    stats: { hp: 640, atk: 20, def: 0 },
    silhouette: { height: 82, build: 0.9, hair: 'hood', coat: 'cloak', acc: 'crossbow' },
    skills: [
      { id: 'mor_wire', name: '그림자 철사', cost: 1, type: 'attack', effects: [dmg(40), st('disillusion', 1)] },
      { id: 'mor_hide', name: '숨기', cost: 1, type: 'defense', effects: [self('guard', 60), self('joy', 2)] },
      { id: 'mor_trap', name: '덫', cost: 2, type: 'support', effects: [st('disillusion', 2), st('regret', 1)] },
      { id: 'mor_snipe', name: '석궁 저격', cost: 2, type: 'attack', effects: [dmg(100, { if: 'targetDebuffed', bonus: 50 })] },
      { id: 'mor_execute', name: '침묵의 처형', cost: 3, type: 'attack', effects: [dmg(60, { if: 'targetManifest', bonus: 140 })] },
    ],
    soul: { name: '그림자 속', desc: '보이지 않는 곳에서 혼향이 짙어진다.',
      ultimate: { id: 'mor_ult', name: '소리 없는 밤', cost: 0, type: 'support', effects: [st('disillusion', 3, 'all')] } },
  },
  {
    id: 'rowena', cls: 'mage', name: '로웨나', title: '카이어웬트의 시제품 기술자', affiliation: '카이어웬트 (원탁 협력)',
    rarity: 4, role: '설치 · 광역', color: '#ff9f43', original: true,
    bio: '카이어웬트 공방에서 쫓겨나다시피 나온 마공학 기술자. "진짜 선도란 길을 직접 만드는 것"이라는 말을 누구보다 문자 그대로 믿는다. 자기가 만든 포탑에 이름을 붙인다.',
    stats: { hp: 680, atk: 10, def: 0 },
    silhouette: { height: 78, build: 1.05, hair: 'goggles', coat: 'overalls', acc: 'cannon' },
    skills: [
      { id: 'row_rivet', name: '리벳 사격', cost: 1, type: 'attack', effects: [dmg(40, { hits: 2 })] },
      { id: 'row_steam', name: '증기 방패', cost: 1, type: 'defense', effects: [self('guard', 70)] },
      { id: 'row_turret', name: '자동 포탑 설치', cost: 2, type: 'support', effects: [{ t: 'turret', turns: 3, each: [dmg(40)] }] },
      { id: 'row_overload', name: '과부하', cost: 2, type: 'support', effects: [self('joy', 3), { t: 'selfDmg', v: 30 }] },
      { id: 'row_cannon', name: '마도 철포', cost: 3, type: 'attack', effects: [dmg(100, { target: 'all' }), st('disillusion', 1, 'all')] },
    ],
    soul: { name: '최초의 설계도', desc: '머릿속 설계도가 완성되는 순간.',
      ultimate: { id: 'row_ult', name: '철마 돌진', cost: 0, type: 'attack', effects: [dmg(250, { target: 'all' })] } },
  },
  {
    id: 'tilda', cls: 'brawler', name: '틸다', title: '사슬을 끊은 탐색자', affiliation: '전 카얼리온 선도대 (원탁 협력)',
    rarity: 4, role: '체력 소모 · 폭발', color: '#a3b18a', original: true,
    bio: '카얼리온이 끌어온 노예 출신으로, 선도대의 맨 앞에서 아발론에 내려갔다 혼자 살아 돌아왔다. 족쇄를 끊은 사슬을 그대로 낫에 감아 쓴다. 처음 번 동전을 아직 갖고 있다.',
    stats: { hp: 840, atk: 20, def: 0 },
    silhouette: { height: 85, build: 1.0, hair: 'ponytail', coat: 'rags', acc: 'scythe' },
    skills: [
      { id: 'til_scythe', name: '사슬 낫', cost: 1, type: 'attack', effects: [dmg(60), st('disillusion', 1)] },
      { id: 'til_break', name: '끊어낸 사슬', cost: 0, type: 'support', effects: [{ t: 'selfDmg', v: 40 }, { t: 'will', v: 2 }] },
      { id: 'til_lead', name: '선도', cost: 2, type: 'attack', effects: [dmg(90), { t: 'willNext', v: 1 }] },
      { id: 'til_spin', name: '낫 회전', cost: 2, type: 'attack', effects: [dmg(60, { target: 'all' }), st('disillusion', 1, 'all')] },
      { id: 'til_free', name: '해방', cost: 3, type: 'attack', effects: [dmg(0, { scale: { lostHpPct: 0.5 } })] },
    ],
    soul: { name: '풀린 쇠사슬', desc: '잃은 만큼 자유로워진다.',
      ultimate: { id: 'til_ult', name: '자유의 낫', cost: 0, type: 'attack', effects: [dmg(300), { t: 'heal', v: 150 }] } },
  },
  {
    id: 'bas', cls: 'priest', name: '바스', title: '탑에서 내려온 감찰관', affiliation: '카사르 감찰국 (원탁 감시역)',
    rarity: 4, role: '디버프 · 정신력', color: '#8aa4c8', original: true,
    bio: '카사르가 원탁에 붙인 감찰관. 향수 냄새를 풍기며 늘 냉소적이지만 썩은 탑 안에서 혼자 장부를 바로 맞추려다 밀려났다는 소문이 있다. 지팡이에 총을 숨겼다.',
    stats: { hp: 660, atk: 10, def: 10 },
    silhouette: { height: 92, build: 0.9, hair: 'tophat', coat: 'longcoat', acc: 'cane' },
    skills: [
      { id: 'bas_audit', name: '감찰', cost: 1, type: 'support', effects: [st('despair', 2), mind(10)] },
      { id: 'bas_order', name: '명령서', cost: 1, type: 'support', effects: [st('regret', 2), { t: 'draw', kind: 'scroll', v: 1 }] },
      { id: 'bas_cane', name: '지팡이 총', cost: 2, type: 'attack', effects: [dmg(90)] },
      { id: 'bas_purge', name: '숙청 목록', cost: 2, type: 'attack', effects: [dmg(80, { target: 'all', if: 'targetDebuffed', bonus: 40 })] },
      { id: 'bas_perfume', name: '탑의 향수', cost: 3, type: 'support', effects: [st('fear', 3, 'all'), st('regret', 2, 'all'), mind(15, 'all'), { t: 'sanity', v: 15 }] },
    ],
    soul: { name: '높은 탑의 시선', desc: '모든 죄는 장부에 남는다.',
      ultimate: { id: 'bas_ult', name: '판결', cost: 0, type: 'attack', effects: [dmg(120, { scale: { debuffKinds: true, per: 80 } })] } },
  },
];

/**
 * Builds a character's 15-card skill deck from its 5 skills (3 copies each).
 * @param {object} character
 * @param {Record<string, object>} [overrides] skill id → replacement skill (from set bonuses)
 * @returns {object[]} 15 skills
 */
export function buildSkillDeck(character, overrides = {}) {
  return character.skills.flatMap((s) => Array(SKILL_COPIES).fill(overrides[s.id] || s));
}

/** Copies of each of a character's five skills in a skill deck (5 × 4 = 20). */
export const SKILL_COPIES = 4;

/** Looks a character up by id. */
export function getCharacter(id) {
  return CHARACTERS.find((c) => c.id === id);
}
