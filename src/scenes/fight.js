// 전투: the hub the lobby's primary action opens, and its two new modes.
//   fight    스토리 · 탐색 · 단속, with today's 행동력
//   explore  five endless XP dungeons (src/data/modes.js DUNGEONS)
//   raid     bosses × easy/medium/hard/Sin, level-gated (RAID_BOSSES); the many-part 독룡 takes a party of three
// Unslop like the other menus: a dimmed street, plain labels on a hairline grid, one amber
// accent for the chosen thing, the 행동력 readout top right.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { Button, panel, text, rule, wrap, leading } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { chapterName } from '../story/chapters.js';
import { ensureGrowth, ownedCharacters, raidParty } from '../data/progression.js';
import { drawDragon, DRAGON_W } from '../art/dragon.js';
import {
  STAMINA, DUNGEONS, EXPLORE, RAID_BOSSES, DIFFS, bossDiffs, canEnter, raidReward, spendStamina, stamina, exploreXp, getBoss,
} from '../data/modes.js';
import { drawStamina } from '../ui/stamina.js';
import { battleSceneFor } from '../duel/mode.js';

const X = 24;

/** The dimmed street every battle menu sits on. */
function backdrop(ctx, t, title, sub) {
  drawBackground(ctx, { raw: '카멜롯 거리 · 밤', time: 'night' }, t);
  ctx.fillStyle = PAL.veil;
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, X, 18, { size: 16, bold: true, color: PAL.ink });
  if (sub) text(ctx, sub, X + 52, 22, { size: 10, color: PAL.inkDim });
  rule(ctx, X, 44, W - X * 2);
}

const level = (game) => ensureGrowth(game.save).account.level;

/**
 * 전투 hub: 스토리, 탐색, 단속.
 * @param {{save:object, persist:Function, stages:object[]}} game
 */
export function fightScene(game) {
  const CARDS = [
    { id: 'story', label: '스토리', go: 'story',
      sub: () => { const st = game.stages.find((s) => !game.save.progress.cleared[s.id]); return st ? `${chapterName(st.act)} · ${st.id}` : '모든 이야기를 봤어요'; },
      note: `전투가 있는 스테이지 · 행동력 ${STAMINA.storyBattle}` },
    { id: 'explore', label: '탐색', go: 'explore', sub: () => `경험치 던전 ${DUNGEONS.length}곳`,
      note: `입장 ${STAMINA.exploreEntry} · ${STAMINA.roundFrom}라운드부터 라운드마다 ${STAMINA.perRound}` },
    { id: 'raid', label: '단속', go: 'raid', sub: () => `보스 ${RAID_BOSSES.length}명 · Easy~Sin`, note: '입장마다 행동력 10~50' },
  ];
  return {
    buttons: [],
    enter() { this.build(); },
    layout() { this.build(); },
    build() {
      const cw = Math.floor((W - X * 2 - 16) / 3);
      this.cards = CARDS.map((c, i) => ({ ...c, x: X + i * (cw + 8), y: 76, w: cw, h: 196 }));
      this.buttons = [
        ...this.cards.map((c) => new Button({ x: c.x, y: c.y, w: c.w, h: c.h, label: '', kind: 'ghost', onClick: () => this.director.go(c.go) })),
        new Button({ x: W - X - 72, y: 12, w: 72, h: 24, label: '로비로', kind: 'text', onClick: () => this.director.go('lobby') }),
      ];
    },
    draw(ctx, t) {
      backdrop(ctx, t, '전투', '');
      drawStamina(ctx, game.save, W - X - 84, 18);
      const s = stamina(game.save);
      text(ctx, `하루 최대 ${s.max} · 레벨마다 +${STAMINA.perLevel} · 날짜가 바뀌면 다시 차요`, X, 290, { size: 10, color: PAL.inkFaint });
    },
    drawOver(ctx, t) {
      for (const [i, c] of (this.cards || []).entries()) {
        const hover = this.buttons[i] && this.buttons[i].hover;
        ctx.fillStyle = hover ? PAL.amber : PAL.line; ctx.fillRect(c.x, c.y, c.w, 2);
        drawGlyph(ctx, c.id, c.x + c.w / 2, c.y + 74, t, hover);
        text(ctx, c.label, c.x + c.w / 2, c.y + 120, { size: 16, bold: true, align: 'center', color: hover ? PAL.amberHi : PAL.ink });
        text(ctx, c.sub(), c.x + c.w / 2, c.y + 148, { size: 10, align: 'center', color: PAL.inkDim });
        wrap(ctx, c.note, c.w - 20, 10).forEach((l, k) => text(ctx, l, c.x + c.w / 2, c.y + 166 + k * leading(10, 13), { size: 10, align: 'center', color: PAL.inkFaint, shadow: false }));
      }
    },
    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      const n = { 1: 'story', 2: 'explore', 3: 'raid' }[e.key];
      if (n) this.director.go(n);
    },
  };
}

/** Each hub card's pixel emblem: an open book, a lantern, a badge. */
function drawGlyph(ctx, id, cx, cy, t, hot) {
  const c = hot ? PAL.amberHi : PAL.amber;
  const px = 3;
  const art = {
    story: ['.....................', '.#######.....#######.', '#.......#...#.......#', '#.#####..#.#..#####.#', '#.......#.#.#.......#', '#.#####..#.#..#####.#', '#.......#.#.#.......#', '#.####...#.#...####.#', '#.......#.#.#.......#', '.#######.#.#.#######.', '.........###.........'],
    explore: ['.......###.......', '......#...#......', '.....#######.....', '....#.......#....', '....#..###..#....', '....#.#####.#....', '....#..###..#....', '....#...#...#....', '.....#######.....', '......#####......'],
    raid: ['......#####......', '....##.....##....', '...#..#####..#...', '..#..#.....#..#..', '..#.#..###..#.#..', '..#.#.#####.#.#..', '..#.#..###..#.#..', '...#..#...#..#...', '....##.###.##....', '......#####......'],
  }[id];
  const w = art[0].length * px;
  const flick = id === 'explore' && Math.floor(t * 3) % 2 ? 1 : 0;
  art.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') { ctx.fillStyle = c; ctx.fillRect(cx - w / 2 + i * px, cy - 18 + j * px - flick, px, px); } });
}

/**
 * 탐색: pick one of five dungeons and go; rounds run until you stop.
 */
export function exploreScene(game) {
  return {
    buttons: [],
    selected: 0,
    enter() { this.build(); },
    layout() { this.build(); },
    build() {
      const lv = level(game);
      this.buttons = [
        ...DUNGEONS.map((d, i) => new Button({ x: X, y: 60 + i * 44, w: 220, h: 40, label: d.name, sub: `권장 Lv ${d.rec}${lv < d.rec ? ' · 어려워요' : ''}`,
          align: 'left', selected: this.selected === i, onClick: () => { this.selected = i; this.build(); } })),
        new Button({ x: W - X - 160, y: H - 56, w: 160, h: 32, label: '탐색 시작', sub: `행동력 ${STAMINA.exploreEntry}`, kind: 'primary', onClick: () => this.go() }),
        new Button({ x: W - X - 72, y: 12, w: 72, h: 24, label: '전투로', kind: 'text', onClick: () => this.director.go('fight') }),
      ];
    },
    go() {
      const d = DUNGEONS[this.selected];
      if (!spendStamina(game.save, STAMINA.exploreEntry)) { this.director.notify(`행동력이 모자라요 · 필요 ${STAMINA.exploreEntry}`); return; }
      game.persist();
      this.director.go(battleSceneFor(game.save), { mode: 'explore', dungeonId: d.id, round: 1 });
    },
    draw(ctx, t) {
      backdrop(ctx, t, '탐색', '경험치 던전');
      drawStamina(ctx, game.save, W - X - 84, 18);
      const d = DUNGEONS[this.selected];
      const x = 268;
      const tw = W - x - X;
      text(ctx, d.name, x, 64, { size: 16, bold: true, color: PAL.ink });
      text(ctx, `권장 Lv ${d.rec} · 지금 Lv ${level(game)}`, x, 90, { size: 10, color: PAL.inkDim });
      rule(ctx, x, 108, 24, PAL.amber);
      wrap(ctx, d.desc, tw, 12).forEach((l, k) => text(ctx, l, x, 120 + k * 18, { color: PAL.ink, shadow: false }));
      const rows = [
        `끝없이 이어져요. 이기면 계속하거나 그만둘 수 있어요`,
        `${EXPLORE.bossEvery}라운드마다 보스 · 경험치 ${EXPLORE.bossXp}배와 잔향석 ${EXPLORE.bossEcho}`,
        `입장 행동력 ${STAMINA.exploreEntry}(1~${STAMINA.roundFrom - 1}라운드) · ${STAMINA.roundFrom}라운드부터 라운드마다 ${STAMINA.perRound}`,
        `경험치 · 1라운드 ${exploreXp(d, 1)} · 5라운드 보스 ${exploreXp(d, 5)} · 라운드가 오를수록 더 많이`,
        '지면 탐색이 끝나요. 받은 경험치는 그대로예요',
      ];
      // each note takes as many lines as it wraps to, with a gap after it
      let ry = 172;
      const L = leading(10, 12);
      rows.forEach((r) => { for (const l of wrap(ctx, `· ${r}`, tw, 10)) { text(ctx, l, x, ry, { size: 10, color: PAL.inkDim, shadow: false }); ry += L; } ry += 22 - L; });
    },
    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      if (e.key === 'ArrowDown') { this.selected = Math.min(DUNGEONS.length - 1, this.selected + 1); this.build(); }
      if (e.key === 'ArrowUp') { this.selected = Math.max(0, this.selected - 1); this.build(); }
      if (e.key === 'Enter') this.go();
    },
  };
}

/**
 * 단속: the bosses, each with its own difficulties and level gates. A boss with `party` lets
 * up to that many characters in together: they are picked here (in order; the first leads).
 */
export function raidScene(game) {
  return {
    buttons: [],
    selected: 0,
    diff: null,
    enter(params = {}) {
      const i = params.bossId ? RAID_BOSSES.findIndex((b) => b.id === params.bossId) : -1;
      if (i >= 0) this.selected = i;
      this.pickDiff();
      this.build();
    },
    layout() { this.build(); },
    /** The hardest difficulty this level may enter, else the first. */
    pickDiff() {
      const boss = RAID_BOSSES[this.selected];
      const lv = level(game);
      const open = bossDiffs(boss).filter((d) => canEnter(boss, d, lv));
      this.diff = open.length ? open[open.length - 1] : bossDiffs(boss)[0];
    },
    build() {
      const lv = level(game);
      const boss = RAID_BOSSES[this.selected];
      const x = 200;
      const diffs = bossDiffs(boss);
      const bw = Math.min(96, Math.floor((W - x - X - 6 * (diffs.length - 1)) / diffs.length));
      this.buttons = [
        ...RAID_BOSSES.map((b, i) => {
          const open = bossDiffs(b).some((d) => canEnter(b, d, lv));
          return new Button({ x: X, y: 52 + i * 36, w: 160, h: 32, label: b.name, sub: open ? b.title : `Lv ${Math.min(...Object.values(b.gates))}부터`,
            align: 'left', selected: this.selected === i, onClick: () => { this.selected = i; this.pickDiff(); this.build(); } });
        }),
        ...this.partyButtons(boss, x),
        ...diffs.map((d, k) => new Button({ x: x + k * (bw + 6), y: this.diffY(boss), w: bw, h: 36, label: DIFFS[d].name,
          sub: canEnter(boss, d, lv) ? `행동력 ${boss.cost[d]}` : `Lv ${boss.gates[d]}`, selected: this.diff === d,
          accent: d === 'sin' ? PAL.bloodHi : PAL.amber, onClick: () => { this.diff = d; this.build(); } })),
        new Button({ x: W - X - 160, y: H - 56, w: 160, h: 32, label: '단속 시작', sub: `행동력 ${boss.cost[this.diff]}`, kind: 'primary',
          disabled: !canEnter(boss, this.diff, lv) || (boss.party && !this.party().length), accent: this.diff === 'sin' ? PAL.blood : PAL.amber, onClick: () => this.go() }),
        new Button({ x: W - X - 72, y: 12, w: 72, h: 24, label: '전투로', kind: 'text', onClick: () => this.director.go('fight') }),
      ];
    },
    /** The picked party for a party boss (saved, owned members only). */
    party() { return raidParty(game.save, RAID_BOSSES[this.selected].party || 1); },
    /** Where the difficulty row sits: lower when the party picker is above it. */
    diffY(boss) { return boss.party ? Math.max(196, 152 + this.partyRows * 22 + 6) : 196; },
    /** One chip per owned character; a tap adds or removes it from the party. */
    partyButtons(boss, x) {
      this.partyRows = 0;
      if (!boss.party) return [];
      const owned = ownedCharacters(game.save);
      const cw = 56;
      const per = Math.max(1, Math.floor((W - x - X + 4) / (cw + 4)));
      this.partyRows = Math.ceil(owned.length / per);
      const party = this.party();
      return owned.map((c, i) => {
        const at = party.indexOf(c.id);
        return new Button({ x: x + (i % per) * (cw + 4), y: 152 + Math.floor(i / per) * 22, w: cw, h: 20, size: 10,
          label: at >= 0 ? `${at + 1} ${c.name}` : c.name, selected: at >= 0, onClick: () => this.toggleMember(c.id) });
      });
    },
    toggleMember(id) {
      const boss = RAID_BOSSES[this.selected];
      let party = this.party();
      if (party.includes(id)) party = party.filter((x) => x !== id);
      else if (party.length < boss.party) party = [...party, id];
      else { this.director.notify(`최대 ${boss.party}명까지 출전해요 · 먼저 한 명을 빼 주세요`); return; }
      // an empty saved list would refill itself; keep at least the one left
      game.save.raidParty = party.length ? party : [id];
      if (!party.length) this.director.notify('한 명은 꼭 출전해야 해요');
      game.persist();
      this.build();
    },
    go() {
      const boss = RAID_BOSSES[this.selected];
      if (!canEnter(boss, this.diff, level(game))) { this.director.notify(`Lv ${boss.gates[this.diff]}부터 들어갈 수 있어요`); return; }
      const cost = boss.cost[this.diff];
      if (!spendStamina(game.save, cost)) { this.director.notify(`행동력이 모자라요 · 필요 ${cost}`); return; }
      game.persist();
      this.director.go(battleSceneFor(game.save), { mode: 'raid', bossId: boss.id, diff: this.diff, party: boss.party ? this.party() : undefined });
    },
    draw(ctx, t) {
      backdrop(ctx, t, '단속', '보스');
      drawStamina(ctx, game.save, W - X - 84, 18);
      const boss = RAID_BOSSES[this.selected];
      const x = 200;
      text(ctx, boss.title, x, 56, { size: 10, color: PAL.inkDim });
      text(ctx, boss.name, x, 70, { size: 16, bold: true, color: PAL.ink });
      rule(ctx, x, 96, 24, PAL.amber);
      wrap(ctx, boss.desc, W - x - X - (boss.parts ? 150 : 120), 10).forEach((l, k) => text(ctx, l, x, 108 + k * leading(10, 14), { size: 10, color: PAL.ink, shadow: false }));
      if (boss.parts) {
        // too big for the corner: a small view of the head, chest and claw
        const k = 0.42;
        ctx.save();
        ctx.translate(W - X - Math.round(DRAGON_W * k), 142);
        ctx.scale(k, k);
        drawDragon(ctx, 0, 0, { t });
        ctx.restore();
        text(ctx, `출전 ${this.party().length}/${boss.party} · 누른 순서대로 · 1번이 대표 · 동료 카드는 그대로 2명`, x, 138, { size: 10, color: PAL.inkDim });
      } else {
        // the boss waits on the right, a silhouette like every fighter
        const e = boss.enemy;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(W - X - 70, 186, 44, 2);
        drawSilhouette(ctx, e.silhouette, e.color, W - X - 48, 188, 1);
      }
      const rw = raidReward(boss, this.diff);
      const done = (game.save.raids || {})[`${boss.id}.${this.diff}`] || 0;
      const iy = this.diffY(boss) + 48;
      text(ctx, `${DIFFS[this.diff].name} · 권장 Lv ${boss.gates[this.diff]} · 경험치 ${rw.xp} · 잔향석 ${rw.echo}${done ? ` · 처치 ${done}회` : ''}`, x, iy, { size: 10, color: this.diff === 'sin' ? PAL.bloodHi : PAL.ink });
      const notes = { easy: '2페이즈 없음', medium: '2페이즈 없음 · 더 단단해요', hard: '2페이즈와 부하 소환 · 시작부터 고양', sin: '가장 어려움 · 강한 고양과 보호를 두르고 시작' };
      const partNotes = { hard: '부위마다 체력 · 매 턴 스킬 2개 · 시작부터 고양', sin: '가장 어려움 · 강한 고양과 보호를 두르고 시작' };
      text(ctx, boss.parts ? partNotes[this.diff] : notes[this.diff], x, iy + 18, { size: 10, color: PAL.inkFaint });
      if (boss.parts) text(ctx, '앞발: 명중 −20% · 머리: 공격 −15% · 보석: 전 부위 체력 −30%', x, iy + 34, { size: 10, color: PAL.inkFaint });
      else if (boss.id === 'hengist') text(ctx, '헹기스트는 Hard와 Sin만 있어요', x, iy + 18 + 18, { size: 10, color: PAL.inkFaint });
    },
    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      if (e.key === 'ArrowDown') { this.selected = Math.min(RAID_BOSSES.length - 1, this.selected + 1); this.pickDiff(); this.build(); }
      if (e.key === 'ArrowUp') { this.selected = Math.max(0, this.selected - 1); this.pickDiff(); this.build(); }
      if (e.key === 'Enter') this.go();
    },
  };
}

export { getBoss };
