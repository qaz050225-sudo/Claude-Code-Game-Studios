// Lobby, redesigned with the unslop method (.claude/skills/unslop, CC BY 4.0, Damir Sokolovsky).
//
// Direction
//   Product    a single-player story card RPG in a city where dusk never lifts
//   Character  hushed, worn, lamp-warm
//   World      wet cobbles, soot, sodium street lamps
//   Moment     the lamp-lit street itself, the one bright element on the screen
//   Signature  the chosen character waits under the lamp as a silhouette; the menu is
//              plain text on the dark side of the street, one primary action
//
// No illustrations here (design/game-brief.md: busts are for dialogue only). Chrome stays
// quiet: tinted neutrals, one amber accent, no glow, sentence case, a 4px grid.
import { CLASSES } from '../data/characters.js';
import { ownedCharacters, growthOf } from '../data/progression.js';
import { PAL } from '../art/palette.js';
import { createBattleStage, FLOOR_Y } from '../art/battle-stage.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { text, measure, Button, panel } from '../engine/draw.js';
import { attendance, checkIn, attendanceReward, ATTENDANCE } from '../data/modes.js';
import { drawStamina } from '../ui/stamina.js';
import { W, H } from '../engine/screen.js';
import { DUR, tween, breath } from '../engine/motion.js';
import { drawPixelIconAt } from '../ui/icons.js';

/** The lobby's entrance plays once a session: words rise in, the menu follows. */
let introPlayed = false;

/** Runs draw() faded and lifted by the button's entrance (`intro` 0..1, 1 = in place). */
function entering(btn, ctx, draw) {
  const k = btn.intro == null ? 1 : btn.intro;
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.translate(0, Math.round((1 - k) * 8));
  draw();
  ctx.restore();
}

/** Menu entries; `ready` marks what this build already has (build order steps). */
const MENU = [
  { id: 'gacha', label: '캐릭터 뽑기', ready: true },
  { id: 'members', label: '멤버', ready: true },
  { id: 'cards', label: '카드', ready: true },
  { id: 'deck', label: '덱', ready: true },
  { id: 'equip', label: '장비', ready: true, scene: 'deck', params: { tab: 'hero' } },
  { id: 'settings', label: '설정', ready: true },
];
const LEFT = 36;
/** The chosen character stands this far from the right edge, under the lamp. */
const CHAR_FROM_RIGHT = 152;

/** The one primary action: a solid amber block with dark text; it sinks 1px when pressed. */
class PrimaryAction {
  constructor(o) { Object.assign(this, { hover: false, down: 0 }, o); }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    entering(this, ctx, () => {
      const pressed = this.down > 0;
      const y = this.y + (pressed ? 1 : 0);
      ctx.fillStyle = pressed ? PAL.amberLo : this.hover ? PAL.amberHi : PAL.amber;
      ctx.fillRect(this.x, y, this.w, this.h);
      ctx.fillStyle = '#000';
      ctx.fillRect(this.x, this.y + this.h, this.w, 1);
      text(ctx, this.label, this.x + 16, y + this.h / 2, { size: 12, bold: true, color: PAL.onAccent, baseline: 'middle', shadow: false });
      text(ctx, this.sub, this.x + this.w - 12, y + this.h / 2, { size: 10, color: '#4a3418', baseline: 'middle', align: 'right', shadow: false });
    });
  }
}

/** A quiet text row: no frame, a short rule on hover or while pressed. */
class TextRow {
  constructor(o) { Object.assign(this, { hover: false, down: 0 }, o); }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    entering(this, ctx, () => {
      const on = (this.hover || this.down > 0) && this.ready;
      if (on) { ctx.fillStyle = PAL.amber; ctx.fillRect(this.x - 12, this.y + 7, 6, 2); }
      text(ctx, this.label, this.x, this.y + 2, { size: 12, color: this.ready ? (on ? PAL.ink : PAL.inkDim) : PAL.inkFaint });
      if (!this.ready) text(ctx, '준비 중', this.x + measure(ctx, this.label, 12) + 8, this.y + 4, { size: 10, color: PAL.inkOff, shadow: false });
    });
  }
}

/**
 * @param {{save:object, persist:Function, stages?:object[]}} game shared save and its writer
 */
export function lobbyScene(game) {
  const scene = {
    buttons: [],
    charIndex: 0,
    enter() {
      this.list = ownedCharacters(game.save);
      this.charIndex = Math.max(0, this.list.findIndex((c) => c.id === game.save.lobbyCharacter));
      if (!this.street) this.street = createBattleStage({ time: 'dusk', raw: '카멜롯 거리 · 해 질 녘' });
      this.introT = introPlayed ? 99 : 0;
      introPlayed = true;
      this.build();
      // attendance: the card opens by itself on the first lobby visit of a day
      if (!attendance(game.save).done) this.openAttendance();
    },
    /** The menu, or the attendance card's buttons while it is open. */
    build() {
      if (this.att) {
        const st = attendance(game.save);
        this.buttons = [
          new Button({ x: W / 2 - 104, y: 292, w: 100, h: 28, label: '닫기', onClick: () => { this.att = null; this.build(); } }),
          new Button({ x: W / 2 + 4, y: 292, w: 100, h: 28, label: st.done ? '받았어요' : '출석하기', kind: 'primary', disabled: st.done, onClick: () => this.stamp() }),
        ];
        return;
      }
      this.buttons = [
        new PrimaryAction({ x: LEFT, y: 156, w: 184, h: 32, label: '전투', sub: '스토리 · 탐색 · 단속',
          onClick: () => this.director.go('fight') }),
        ...MENU.map((m, i) => new TextRow({ x: LEFT + 12, y: 204 + i * 24, w: 160, h: 20, label: m.label, ready: !!m.ready,
          onClick: () => {
            if (m.ready) this.director.go(m.scene || m.id, m.params);
            else this.director.notify(`${m.label}은(는) ${m.step}단계에서 만들어요`);
          } })),
        // attendance: the pixel calendar at the top right
        new Button({ x: W - 40, y: 4, w: 32, h: 32, label: '', kind: 'text', onClick: () => this.openAttendance() }),
      ];
    },
    openAttendance() { this.att = { t: 0, stampT: -1 }; this.build(); },
    /** Stamps today and pays out. */
    stamp() {
      const r = checkIn(game.save);
      if (!r) return;
      game.persist();
      this.att.stampT = 0;
      this.att.day = r.day;
      if (game.sound) game.sound.play('buff');
      this.build();
    },
    back() { if (this.att) { this.att = null; this.build(); return true; } return false; },
    update(dt) {
      this.introT = (this.introT || 0) + dt;
      // the menu follows the wordmark in, one row after another (DUR.enter, 40ms apart)
      if (!this.att) this.buttons.forEach((b, i) => { b.intro = tween(this.introT, DUR.enter, 0.3 + i * 0.04); });
      if (this.att) { this.att.t += dt; if (this.att.stampT >= 0) this.att.stampT += dt; } },
    layout() { this.charX = W - CHAR_FROM_RIGHT; this.build(); },
    cycle(dir) {
      this.charIndex = (this.charIndex + dir + this.list.length) % this.list.length;
      game.save.lobbyCharacter = this.list[this.charIndex].id;
      game.persist();
    },
    draw(ctx, t) {
      this.street.draw(ctx, t, 0, 0);
      // the menu side of the street falls into shadow, in dithered steps, so text sits on calm space
      for (let x = 0; x < 300; x += 4) {
        const a = Math.max(0, 0.86 - (x / 300) * 0.86);
        // stepped, not smooth: four-px bands
        ctx.fillStyle = `rgba(6,5,8,${a.toFixed(3)})`;
        ctx.fillRect(x, 0, 4, H);
      }
      const c = this.list[this.charIndex];
      const CHAR_X = this.charX || W - CHAR_FROM_RIGHT;
      // the chosen character waits under the right-hand lamp
      const breath = Math.floor((t * 1.2) % 2) ? 2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(CHAR_X - 16, FLOOR_Y + 2, 32, 2);
      drawSilhouette(ctx, c.silhouette, c.color, CHAR_X, FLOOR_Y + 4 - breath, 1);
      this.street.drawFront(ctx, t, 0);

      // wordmark and the one line under it, rising in on the first visit (lines 80ms apart)
      const rise = (d) => { const k = tween(this.introT == null ? 99 : this.introT, DUR.enter, d); return { a: k, dy: Math.round((1 - k) * 8) }; };
      const w1 = rise(0); const w2 = rise(0.08); const w3 = rise(0.16);
      text(ctx, '카멜롯', LEFT, 72 + w1.dy, { size: 24, bold: true, color: PAL.ink, alpha: w1.a });
      text(ctx, '황혼이 끝나지 않는 도시', LEFT, 104 + w2.dy, { size: 10, color: PAL.inkDim, alpha: w2.a });
      ctx.save(); ctx.globalAlpha = w3.a; ctx.fillStyle = PAL.amber; ctx.fillRect(LEFT, 128, 24, 2); ctx.restore();
      const acc = game.auth && game.auth.account;
      text(ctx, `${acc ? acc.name : '게스트'} · 잔향석 ${game.save.currency.echo}`, W - 48, 8, { size: 10, color: PAL.inkDim, align: 'right' });
      drawStamina(ctx, game.save, W - 48, 24);
      drawCalendar(ctx, W - 38, 8, t, !attendance(game.save).done);

      // who waits under the lamp
      text(ctx, c.name, CHAR_X, FLOOR_Y + 16, { size: 12, bold: true, align: 'center', color: PAL.ink });
      text(ctx, `${CLASSES[c.cls].name} · Lv ${growthOf(game.save, c.id).level} · ${c.title}`, CHAR_X, FLOOR_Y + 36, { size: 10, align: 'center', color: PAL.inkDim });
      drawPixelIconAt(ctx, 'left', CHAR_X - 72, FLOOR_Y + 22, PAL.inkFaint, 2);
      drawPixelIconAt(ctx, 'right', CHAR_X + 72, FLOOR_Y + 22, PAL.inkFaint, 2);
      text(ctx, `${this.charIndex + 1} / ${this.list.length}`, CHAR_X, FLOOR_Y + 56, { size: 10, align: 'center', color: PAL.inkFaint, shadow: false });
    },
    drawOver(ctx, t) {
      if (!this.att) return;
      ctx.fillStyle = PAL.scrim;
      ctx.fillRect(0, 0, W, H);
      const pw = 7 * 52 + 24;
      const px = Math.round((W - pw) / 2);
      panel(ctx, px, 30, pw, 300, {});
      ctx.fillStyle = PAL.amber; ctx.fillRect(px, 30, 24, 2);
      const st = attendance(game.save);
      text(ctx, '출석 체크', px + 12, 42, { size: 12, bold: true, color: PAL.ink });
      text(ctx, `${ATTENDANCE.days}일 동안 매일 잔향석 · 7일마다 ${ATTENDANCE.weekly} · 마지막 날 ${ATTENDANCE.last}`, px + 12, 62, { size: 10, color: PAL.inkDim });
      for (let i = 0; i < ATTENDANCE.days; i++) {
        const n = i + 1;
        const cx = px + 12 + (i % 7) * 52;
        const cy = 84 + Math.floor(i / 7) * 66;
        const stamped = n <= st.count;
        const today = !st.done && n === st.next;
        const big = n % 7 === 0;
        // days are ground steps inside the panel, not boxes in a box: only today gets a ring,
        // a weekly day a short rust bar on top
        ctx.fillStyle = stamped ? '#1c1610' : today ? PAL.panelSel : PAL.panelHi;
        ctx.fillRect(cx, cy, 48, 60);
        if (today) { ctx.fillStyle = PAL.amber; ctx.fillRect(cx, cy, 48, 1); ctx.fillRect(cx, cy + 59, 48, 1); ctx.fillRect(cx, cy, 1, 60); ctx.fillRect(cx + 47, cy, 1, 60); }
        else if (big) { ctx.fillStyle = PAL.rustHi; ctx.fillRect(cx, cy, 16, 2); }
        text(ctx, `${n}일`, cx + 6, cy + 4, { size: 10, color: today ? PAL.amberHi : PAL.inkDim, shadow: false });
        drawEcho(ctx, cx + 24, cy + 30, big ? 2 : 1, n === ATTENDANCE.days ? PAL.amberHi : big ? PAL.amber : '#9ab0c8');
        text(ctx, String(attendanceReward(n)), cx + 24, cy + 44, { size: 10, align: 'center', color: big ? PAL.amberHi : PAL.ink, shadow: false });
        if (stamped) {
          // the stamp: a red ring, pressed in with a short bounce on the day just taken
          const fresh = this.att.day === n && this.att.stampT >= 0 && this.att.stampT < 0.3;
          const r = fresh ? 18 - this.att.stampT * 20 : 14;
          ctx.strokeStyle = PAL.bloodHi; ctx.lineWidth = 2;
          ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.arc(cx + 24, cy + 32, r, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
          text(ctx, '출석', cx + 24, cy + 27, { size: 10, bold: true, align: 'center', color: PAL.bloodHi, shadow: false });
        }
      }
      for (const b of this.buttons) b.draw(ctx);
    },
    click(p) {
      if (this.att) return;
      const CHAR_X = this.charX || W - CHAR_FROM_RIGHT;
      if (p.y > FLOOR_Y + 8 && p.y < FLOOR_Y + 60 && Math.abs(p.x - CHAR_X) < 96) this.cycle(p.x < CHAR_X ? -1 : 1);
      else if (Math.abs(p.x - CHAR_X) < 48 && p.y > 40 && p.y <= FLOOR_Y + 8) this.cycle(1);
    },
    key(e) {
      if (this.att) { if (e.key === 'Escape') { this.att = null; this.build(); } if (e.key === 'Enter') this.stamp(); return; }
      if (e.key === 'Escape') { this.director.confirmExit(); return; }
      if (e.key === 'ArrowLeft') this.cycle(-1);
      if (e.key === 'ArrowRight') this.cycle(1);
      if (e.key === 'Enter') this.director.go('fight');
    },
  };
  return scene;
}

/** The attendance calendar: a 28×28 pixel desk calendar with two rings, a red header and a dot for today. */
function drawCalendar(ctx, x, y, t, fresh) {
  const P = (c, px, py, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x + px, y + py, w, h); };
  P('#05040a', 1, 4, 26, 24); // shadow
  P('#e8dcc6', 0, 3, 26, 23); // page
  P('#c0392b', 0, 3, 26, 7); // header
  P('#e5533f', 0, 3, 26, 2);
  P('#7a1e16', 0, 9, 26, 1);
  for (const rx of [6, 18]) { P('#2a2228', rx, 0, 2, 6); P('#8a8490', rx, 0, 1, 5); }
  // the grid of days
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) P('#a39a8c', 3 + i * 4, 13 + j * 4, 2, 2);
  P('#c0392b', 15, 17, 2, 2); // today
  P('#a8967a', 0, 25, 26, 1);
  if (fresh && breath(t) >= 0.5) { P('#ffd894', 22, 0, 5, 5); P('#e8b46a', 23, 1, 3, 3); }
}

/** A 잔향석: a small faceted gem, 7×9 at scale s. */
function drawEcho(ctx, cx, cy, s, color) {
  const rows = ['..###..', '.#####.', '#######', '#######', '.#####.', '..###..', '...#...'];
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') { ctx.fillStyle = (i + j) % 3 === 0 ? '#ffffff' : color; ctx.fillRect(cx - 3.5 * s + i * s, cy - 6 * s + j * s, s, s); } });
}
