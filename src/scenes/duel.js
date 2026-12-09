// The duel battle (design/gdd/duel.md): the main way to fight. Story, 탐색 and 단속 battles come
// here unless settings choose the old battle (src/scenes/battle.js stays playable as '이전').
// The rules and the board live in src/duel/core.js; this scene builds both sides from the save
// and the old encounter data, and hands out the same rewards and next steps the old battle did.
import { PAL } from '../art/palette.js';
import { Button, text } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { battleTrack } from '../engine/music.js';
import { duel } from '../duel/core.js';
import { sideFor } from '../duel/loadout.js';
import { foeSide } from '../duel/foes.js';
import { ENCOUNTERS, ENEMIES, scaledEnemy } from '../data/encounters.js';
import { getDungeon, getBoss, roundEnemies, raidEnemies, isBossRound, exploreXp, EXPLORE, raidReward, roundCost, spendStamina, DIFFS } from '../data/modes.js';
import { fighterForStage, awardBattle, addXp, ensureGrowth, equipped, raidParty } from '../data/progression.js';

/** Seconds the victory stays up before the story continues by itself. */
const WIN_HOLD = 2.2;

/** @param {{save:object, persist:Function, sound?:object, stages?:object[]}} game */
export function duelScene(game) {
  return {
    buttons: [],

    exit() { if (game.sound && game.sound.silence) game.sound.silence(); },
    /** Same params as the old battle scene: a story stage, 탐색 (mode 'explore') or 단속 (mode 'raid'). */
    enter({ stageId, resumeAt = 0, bg, heroId, mode, dungeonId, round = 1, bossId, diff, resume, party }) {
      if (resume && this.running) { this.menu = false; this.playMusic(); this.build(); return; }
      this.mode = null;
      if (mode === 'explore' && getDungeon(dungeonId)) this.mode = { kind: 'explore', dungeon: getDungeon(dungeonId), round, xp: 0, echo: 0, best: 0 };
      if (mode === 'raid' && getBoss(bossId) && DIFFS[diff]) this.mode = { kind: 'raid', boss: getBoss(bossId), diff, party: party || null };
      if (this.mode) { this.stageId = null; this.enc = null; this.resumeAt = 0; }
      else {
        this.stageId = ENCOUNTERS[stageId] ? stageId : '0-2';
        this.enc = ENCOUNTERS[this.stageId];
        const stage = game.stages && game.stages.find((x) => x.id === this.stageId);
        this.resumeAt = resumeAt || (stage ? stage.commands.findIndex((c) => c.type === 'battle') + 1 : 0);
      }
      this.bg = bg;
      this.heroId = heroId;
      this.start();
    },

    /** Builds both sides and starts a fresh duel. */
    start() {
      ensureGrowth(game.save);
      const m = this.mode;
      // shortcut: a many-part 단속 boss is fought by the party's first member alone
      const partyIds = m && m.kind === 'raid' && m.boss.parts ? (m.party && m.party.length ? m.party : raidParty(game.save, m.boss.party)) : null;
      const heroId = (partyIds && partyIds[0]) || this.heroId || (m ? game.save.fighter : fighterForStage(game.save, this.stageId)) || (this.enc && this.enc.hero) || 'protagonist';
      const enemies = !m ? [...this.enc.enemies, ...(this.enc.reinforce || [])].filter((id) => ENEMIES[id]).map((id) => ({ id, ...scaledEnemy(ENEMIES[id], this.stageId, this.enc) }))
        : m.kind === 'explore' ? roundEnemies(m.dungeon, m.round) : raidEnemies(m.boss, m.diff);
      const act = m ? (m.kind === 'raid' ? 3 : 2) : Number(String(this.stageId).split('-')[0]) || 0;
      const boss = m ? m.kind === 'raid' || isBossRound(m.round) : enemies.some((e) => e.phase2);
      const me = sideFor(game.save, heroId, equipped(game.save, heroId));
      // the tutorial fights cannot be lost in the old battle; here the champion simply has room to learn
      if (this.enc && this.enc.noDeath) me.hp += 10;
      const seed = m ? (m.kind === 'explore' ? 500 + m.round * 13 : 900 + m.boss.id.length * 7) : (this.enc.seed || 1);
      duel.start({ seed, me, foe: foeSide(enemies, { act, boss, seed }) }, { volume: () => game.save.settings.volume ?? 0.7 });
      this.fighterId = heroId;
      this.enemyIds = enemies.map((e) => e.id);
      this.isBoss = boss;
      Object.assign(this, { running: true, menu: false, award: null, wonT: 0, returning: false, outcome: null });
      this.playMusic();
      this.build();
    },

    playMusic() {
      if (game.sound && game.sound.ambience) { game.sound.ambience('긴장감', { music: false }); game.sound.music(battleTrack(this.enemyIds, this.isBoss)); }
    },

    layout() { this.build(); },

    /** The menu, and the buttons after the duel ends (none during play: the board takes every tap). */
    build() {
      const m = this.mode;
      if (this.menu) {
        this.buttons = [
          new Button({ x: W / 2 - 80, y: 142, w: 160, h: 28, label: '계속하기', kind: 'primary', onClick: () => this.toggleMenu(false) }),
          new Button({ x: W / 2 - 80, y: 178, w: 160, h: 28, label: '설정', onClick: () => this.director.go('settings', { from: 'duel' }) }),
          new Button({ x: W / 2 - 80, y: 214, w: 160, h: 28, label: '전투에서 나가기', accent: PAL.blood, onClick: () => this.leave() }),
        ];
        return;
      }
      const o = this.outcome;
      this.buttons = [];
      if (!o) { this.buttons.push(new Button({ x: 2, y: 2, w: 40, h: 18, label: '메뉴', size: 10, kind: 'text', onClick: () => this.toggleMenu(true) })); return; }
      const won = o === 'win';
      if (m && m.kind === 'explore' && won) {
        const cost = roundCost(m.round + 1);
        this.buttons.push(new Button({ x: W / 2 - 124, y: 232, w: 120, h: 28, label: '그만하기', onClick: () => this.leave() }));
        this.buttons.push(new Button({ x: W / 2 + 4, y: 232, w: 120, h: 28, label: '계속 탐색', sub: cost ? `행동력 ${cost}` : '', kind: 'primary', onClick: () => this.nextRound() }));
      } else if (m && m.kind === 'explore') {
        this.buttons.push(new Button({ x: W / 2 - 60, y: 232, w: 120, h: 28, label: '탐색으로', kind: 'primary', onClick: () => this.leave() }));
      } else if (m) {
        const cost = m.boss.cost[m.diff];
        this.buttons.push(new Button({ x: W / 2 - 124, y: 232, w: 120, h: 28, label: '단속으로', onClick: () => this.leave() }));
        this.buttons.push(new Button({ x: W / 2 + 4, y: 232, w: 120, h: 28, label: '다시 도전', sub: `행동력 ${cost}`, kind: won ? 'ghost' : 'primary', onClick: () => this.retryRaid() }));
      } else if (!won) {
        this.buttons.push(new Button({ x: W / 2 - 114, y: 214, w: 110, h: 28, label: '다시 하기', kind: 'primary', onClick: () => this.start() }));
        this.buttons.push(new Button({ x: W / 2 + 4, y: 214, w: 110, h: 28, label: '스토리로', onClick: () => this.director.go('story') }));
      }
    },

    toggleMenu(on = !this.menu) { if (on && this.outcome) return; this.menu = on; this.build(); },

    /** Back: an open overlay closes first, then the menu; after the duel it moves on. */
    back() {
      if (this.outcome) { if (this.mode || this.outcome === 'lose') this.leave(); else this.returnToStory(); return true; }
      if (!this.menu && duel.closeOverlay()) return true;
      this.toggleMenu();
      return true;
    },

    leave() {
      const m = this.mode;
      this.running = false;
      if (m && m.kind === 'explore') {
        if (m.xp) this.director.notify(`탐색 종료 · ${m.best}라운드까지 · 경험치 +${m.xp}${m.echo ? ` · 잔향석 +${m.echo}` : ''}`, 3);
        this.director.go('explore');
      } else if (m) this.director.go('raid', { bossId: m.boss.id });
      else this.director.go('story');
    },
    nextRound() {
      const m = this.mode, cost = roundCost(m.round + 1);
      if (cost && !spendStamina(game.save, cost)) { this.director.notify('행동력이 모자라요'); return; }
      game.persist(); m.round += 1; this.start();
    },
    retryRaid() {
      const m = this.mode;
      if (!spendStamina(game.save, m.boss.cost[m.diff])) { this.director.notify('행동력이 모자라요'); return; }
      game.persist(); this.start();
    },
    returnToStory() {
      if (this.returning) return;
      this.returning = true; this.running = false;
      this.director.go('dialogue', { stageId: this.stageId, at: this.resumeAt });
    },

    /** The old battle's rewards, once per win: XP, 잔향석, drops. */
    giveAward() {
      if (this.award) return;
      const m = this.mode;
      if (m && m.kind === 'explore') {
        const xp = exploreXp(m.dungeon, m.round), echo = isBossRound(m.round) ? EXPLORE.bossEcho : 0;
        game.save.currency.echo = (game.save.currency.echo || 0) + echo;
        const r = addXp(game.save, xp);
        m.xp += xp; m.echo += echo; m.best = Math.max(m.best, m.round);
        this.award = { xp, echo, from: r.from, to: r.to };
      } else if (m) {
        const rw = raidReward(m.boss, m.diff);
        game.save.currency.echo = (game.save.currency.echo || 0) + rw.echo;
        const r = addXp(game.save, rw.xp);
        game.save.raids = game.save.raids || {};
        game.save.raids[`${m.boss.id}.${m.diff}`] = (game.save.raids[`${m.boss.id}.${m.diff}`] || 0) + 1;
        this.award = { xp: rw.xp, echo: rw.echo, from: r.from, to: r.to };
      } else this.award = awardBattle(game.save, this.stageId, this.fighterId);
      game.persist();
    },

    update(dt) {
      if (!this.running) return;
      if (!this.menu) {
        const pt = this.director && this.director.pointer;
        if (pt) duel.move(pt, 'mouse');
        duel.update(dt);
      }
      const r = duel.result;
      if (r && !this.outcome) {
        this.outcome = r;
        if (r === 'win') this.giveAward();
        this.build();
      }
      if (this.outcome === 'win' && !this.mode) { this.wonT += dt; if (this.wonT >= WIN_HOLD) this.returnToStory(); }
    },

    press(p) { if (!this.menu && !this.outcome) duel.press(p, this.director && this.director.pointer ? 'mouse' : 'touch'); },
    drag(p) { if (!this.menu && !this.outcome) duel.move(p); },
    release(p) {
      if (this.outcome === 'win' && !this.mode && this.wonT > 0.6) { this.returnToStory(); return; }
      if (!this.menu && !this.outcome) duel.release(p);
    },
    key(e) {
      if (e.key === 'Escape') { this.back(); return; }
      if (!this.menu && !this.outcome) duel.key(e.code);
    },

    draw(ctx) {
      duel.draw(ctx, W);
      if (this.menu || this.outcome) { ctx.fillStyle = PAL.veil; ctx.fillRect(0, 0, W, H); }
      if (this.outcome) this.drawResult(ctx);
    },

    drawResult(ctx) {
      const won = this.outcome === 'win', m = this.mode, a = this.award;
      ctx.fillStyle = won ? PAL.amber : PAL.blood; ctx.fillRect(W / 2 - 12, 116, 24, 2);
      text(ctx, won ? '승리' : '패배', W / 2, 128, { size: 24, bold: true, align: 'center', color: PAL.ink });
      let line = '';
      if (won && a) {
        const parts = [];
        if (a.xp) parts.push(`경험치 +${a.xp}`);
        if (a.echo) parts.push(`잔향석 +${a.echo}`);
        if (a.drop) parts.push(`${a.drop.name || '장비'} 획득`);
        if (a.to > a.from) parts.push(`Lv ${a.to}`);
        line = parts.join(' · ');
      } else if (!won) line = m && m.kind === 'explore' ? `${m.round}라운드에서 탐색이 끝났어요 · 모은 경험치 ${m.xp}` : '';
      if (line) text(ctx, line, W / 2, 164, { size: 12, align: 'center', color: PAL.inkDim });
      if (m && m.kind === 'explore' && won) text(ctx, `${m.round}라운드 돌파`, W / 2, 186, { size: 10, align: 'center', color: PAL.inkFaint });
    },
  };
}
