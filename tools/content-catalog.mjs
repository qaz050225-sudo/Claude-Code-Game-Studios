// Writes design/content-catalog.md from the game data, so the catalog and the game
// can never disagree. Run: npm run catalog
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '../src/data/characters.js';
import { SCROLLS, RARITY, CATEGORY } from '../src/data/scrolls.js';
import { SETS } from '../src/data/equipment.js';
import { STATUSES, SLOTS, BATTLE_RULES } from '../src/data/statuses.js';
import { describeEffects } from '../src/data/describe.js';

const TYPE = { attack: '공격', defense: '방어', support: '보조' };
const slotName = Object.fromEntries(SLOTS.map((s) => [s.id, s.name]));
const STAT = { hp: '체력', atk: '공격력', def: '방어', sanityRes: '정신력 저항', soul: '혼향 충전' };
const fmtStats = (o) => Object.entries(o).map(([k, v]) => `${STAT[k]} +${v}${k === 'sanityRes' || k === 'soul' ? '%' : ''}`).join(', ');
const esc = (s) => String(s).replace(/\|/g, '\\|');

const out = [];
out.push('# 카멜롯 콘텐츠 카탈로그');
out.push('');
out.push('> `npm run catalog`이 `src/data/`에서 자동으로 만드는 문서예요. 직접 고치지 말고 데이터 파일을 고친 뒤 다시 만들어 주세요.');
out.push('> 모든 수치는 임시값(provisional)이에요.');
out.push('');
out.push(`플레이어블 캐릭터 ${CHARACTERS.length}명 · 스크롤 카드 ${SCROLLS.length}장 (동료 ${SCROLLS.filter((s) => s.category === 'companion').length}장 포함) · 장비 세트 ${SETS.length}개 (${SETS.length * SLOTS.length}개 아이템)`);
out.push('');
out.push('## 목차');
out.push('- [전투 기본 규칙](#전투-기본-규칙)');
out.push('- [상태이상](#상태이상)');
out.push('- [캐릭터](#캐릭터)');
out.push('- [스크롤 카드](#스크롤-카드)');
out.push('- [장비 세트](#장비-세트)');
out.push('');

out.push('## 전투 기본 규칙');
out.push('');
out.push('| 항목 | 값 |');
out.push('| --- | --- |');
const R = BATTLE_RULES;
[
  ['덱', `스킬 ${R.deckSkill}장 + 스크롤 ${R.deckScroll}장`],
  ['시작 손패', `스킬 ${R.startHandSkill}장 + 스크롤 ${R.startHandScroll}장`],
  ['턴마다 드로우', `스킬 ${R.drawPerTurnSkill}장 + 스크롤 ${R.drawPerTurnScroll}장`],
  ['손패 상한', `종류별 ${R.handLimitPerKind}장`],
  ['의지', `${R.willStart}에서 시작, 매 턴 +${R.willGrowth}, 최대 ${R.willMax}`],
  ['정신력', `최대 ${R.sanityMax}, ${R.sanityShaken} 미만이면 동요 (카드 위력 −${R.shakenPowerPenalty}), 0이면 공황 (1턴 행동 불가 후 ${R.panicRecoverTo}으로 회복)`],
  ['덱 소진', `뽑을 카드가 없는 종류마다 정신력 −${R.emptyDeckSanityLoss}`],
  ['혼향', `최대 ${R.soulMax}, 카드 사용 +${R.soulPerCard}, 피격 +${R.soulPerHit}. 가득 차면 필살 카드가 손패에 들어옴`],
].forEach(([k, v]) => out.push(`| ${k} | ${v} |`));
out.push('');

out.push('## 상태이상');
out.push('');
out.push('| 이름 | 종류 | 효과 |');
out.push('| --- | --- | --- |');
for (const s of Object.values(STATUSES)) out.push(`| ${s.name} | ${s.kind === 'buff' ? '버프' : '디버프'} | ${s.desc} |`);
out.push('');

out.push('## 캐릭터');
out.push('');
out.push('| 캐릭터 | 등급 | 소속 | 역할 | 체력 | 혼향 필살기 |');
out.push('| --- | --- | --- | --- | --- | --- |');
for (const c of CHARACTERS) out.push(`| **${c.name}**${c.original ? ' (창작)' : ''} | ${'★'.repeat(c.rarity)} | ${c.affiliation} | ${c.role} | ${c.stats.hp} | ${c.soul.ultimate.name} |`);
out.push('');
for (const c of CHARACTERS) {
  out.push(`### ${c.name} — ${c.title}`);
  out.push('');
  out.push(`${'★'.repeat(c.rarity)} · ${c.affiliation} · ${c.role}${c.original ? ' · 창작 캐릭터' : ''}`);
  out.push('');
  out.push(c.bio);
  out.push('');
  out.push(`능력치: 체력 ${c.stats.hp}, 공격력 +${c.stats.atk}, 방어 ${c.stats.def} · 실루엣: 키 ${c.silhouette.height}, 머리 ${c.silhouette.hair}, 옷 ${c.silhouette.coat}, 소품 ${c.silhouette.acc}`);
  out.push('');
  out.push('| 스킬 | 의지 | 종류 | 효과 |');
  out.push('| --- | --- | --- | --- |');
  for (const k of c.skills) out.push(`| ${k.name} | ${k.cost} | ${TYPE[k.type]} | ${esc(describeEffects(k.effects))} |`);
  out.push(`| **${c.soul.ultimate.name}** (혼향 「${c.soul.name}」) | 0 | 필살 | ${esc(describeEffects(c.soul.ultimate.effects))} |`);
  out.push('');
  out.push(`스킬 덱: 스킬 5종 × 3장 = 15장. 혼향: ${c.soul.desc}`);
  out.push('');
}

out.push('## 스크롤 카드');
out.push('');
out.push('캐릭터와 상관없는 마법 카드예요. 플레이어가 100장 중 15장을 골라 스크롤 덱을 짜요. 동료 카드는 조연을 잠깐 불러요: 바로 효과를 내고, "동행"이 붙은 카드는 몇 턴 동안 곁에 남아요.');
out.push('');
const counts = Object.keys(CATEGORY).map((k) => `${CATEGORY[k]} ${SCROLLS.filter((s) => s.category === k).length}`).join(' · ');
out.push(`분류: ${counts}`);
out.push('');
for (const [cat, label] of Object.entries(CATEGORY)) {
  out.push(`### ${label} 카드`);
  out.push('');
  out.push('| # | 이름 | 의지 | 등급 | 효과 | 문구 |');
  out.push('| --- | --- | --- | --- | --- | --- |');
  for (const s of SCROLLS.filter((x) => x.category === cat)) {
    out.push(`| ${s.id} | ${s.name} | ${s.cost} | ${RARITY[s.rarity]} | ${esc(describeEffects(s.effects))} | ${esc(s.flavor)} |`);
  }
  out.push('');
}

out.push('## 장비 세트');
out.push('');
out.push(`장비 칸: ${SLOTS.map((s) => s.name).join(', ')}. 세트는 캐릭터 전용이고, 그 캐릭터가 입었을 때만 효과가 나요.`);
out.push('');
out.push('- **3세트:** 능력치 보너스');
out.push('- **5세트:** 세트 시너지, 그리고 그 캐릭터의 스킬 2개가 새 스킬로 바뀌어요. 다 모으지 않아도 5개면 충분해요.');
out.push('- **8세트:** 혼향 필살기까지 바뀌어요 (선택)');
out.push('');
out.push('조각 하나의 기본 능력치 (칸별):');
out.push('');
out.push('| 칸 | 능력치 |');
out.push('| --- | --- |');
for (const [slot, st] of Object.entries(SETS[0].items.reduce((a, i) => ({ ...a, [i.slot]: i.stats }), {}))) out.push(`| ${slotName[slot]} | ${fmtStats(st)} |`);
out.push('');
for (const s of SETS) {
  const owner = CHARACTERS.find((c) => c.id === s.owner);
  out.push(`### ${s.name} — ${owner.name} 전용`);
  out.push('');
  out.push(`조각: ${s.items.map((i) => `${i.name}(${slotName[i.slot]})`).join(', ')}`);
  out.push('');
  out.push(`- **3세트:** ${s.bonus3.text}`);
  out.push(`- **5세트:** ${s.bonus5.text}`);
  for (const [from, to] of Object.entries(s.bonus5.skills)) {
    const orig = owner.skills.find((k) => k.id === from);
    out.push(`  - 「${orig.name}」 → **「${to.name}」** (의지 ${to.cost}): ${describeEffects(to.effects)}`);
  }
  out.push(`- **8세트:** 「${owner.soul.ultimate.name}」 → **「${s.bonus8.ultimate.name}」**: ${describeEffects(s.bonus8.ultimate.effects)}`);
  out.push('');
}

writeFileSync('design/content-catalog.md', out.join('\n'));
console.log(`design/content-catalog.md: ${out.length} lines`);
