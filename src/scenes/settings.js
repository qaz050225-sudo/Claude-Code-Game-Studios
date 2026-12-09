// Settings: account (Google or email sign-in, cloud save), text speed, auto speed, effects and music volume, screen shake, vibration, text size, colour aid, data reset.
// Unslop: rows of plain labels with segmented options on a hairline grid, one accent for
// the chosen option, nothing framed that does not need to be.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, panel, text, rule } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { OPTIONS, defaultSave } from '../engine/save.js';
import { openEmailSheet } from '../engine/email-sheet.js';

const ROWS = [
  { key: 'battleMode', label: '전투 방식', hint: '결투 카드 전투, 또는 이전 전투' },
  { key: 'textSpeed', label: '텍스트 속도', hint: '대사가 한 글자씩 나오는 속도' },
  { key: 'autoSpeed', label: '자동 진행', hint: '다음 대사까지 기다리는 시간' },
  { key: 'volume', label: '효과음', hint: '타격, 드로우, 회복, 터치 소리' },
  { key: 'music', label: '배경음', hint: '로비, 이야기, 전투 음악' },
  { key: 'shake', label: '화면 흔들림', hint: '연출의 흔들림과 번쩍임' },
  { key: 'vibrate', label: '진동', hint: '카드 사용, 피격, 높은 등급 뽑기' },
  { key: 'textSize', label: '글자 크기', hint: '작은 글씨를 한 단계 크게' },
  { key: 'colorAid', label: '색 구분 보조', hint: '적록 색약에도 갈리는 색으로' },
];
const X = 24;
const TOP = 102;
const ROW = 26;
const OPT_W = 64;
const CLOUD = { idle: '클라우드 저장 켜짐', pending: '클라우드에 저장하는 중', synced: '클라우드에 저장됨', error: '클라우드 저장 실패 · 이 기기에는 저장돼요', off: '이 기기에 저장돼요' };
/** The account line's save status. */
const cloudLine = (game) => CLOUD[(game.cloud && game.cloud.status) || 'off'] || CLOUD.off;

/**
 * @param {{save:object, persist:Function, screen:object, auth:object, sound?:object}} game
 */
export function settingsScene(game) {
  return {
    buttons: [],
    confirm: false,
    from: null,
    enter(params = {}) { this.confirm = false; this.from = params.from || null; this.build(); },
    /** Back: to the fight that opened settings from its menu, else the lobby. */
    back() { if (this.confirm) { this.confirm = false; this.build(); return true; } this.leave(); return true; },
    leave() { if (this.from === 'battle' || this.from === 'duel') this.director.go(this.from, { resume: true }); else this.director.go('lobby'); },
    layout() { this.build(); },
    build() {
      const ox = Math.max(220, W - 24 - 4 * (OPT_W + 4));
      const b = [];
      const acc = game.auth && game.auth.account;
      let ax = W - 24;
      if (acc) {
        ax -= 96;
        b.push(new Button({ x: ax, y: 56, w: 96, h: 28, label: '로그아웃', kind: 'ghost', onClick: () => game.auth.signOut() }));
      } else {
        ax -= 112;
        b.push(new Button({ x: ax, y: 56, w: 112, h: 28, label: '구글로 로그인', kind: 'primary',
          onClick: () => game.auth.signIn().then((ok) => { if (!ok) this.director.notify(game.auth.message, 3.2); }) }));
        ax -= 8 + 88;
        b.push(new Button({ x: ax, y: 56, w: 88, h: 28, label: '이메일', kind: 'ghost',
          onClick: () => openEmailSheet({ auth: game.auth, rotated: !!(game.screen && game.screen.rotated) }) }));
      }
      // installable app: the browser's own dialog, or the iPhone steps
      const mode = game.installer ? game.installer.mode() : 'none';
      if (mode === 'prompt' || mode === 'ios') {
        b.push(new Button({ x: ax - 8 - 104, y: 56, w: 104, h: 28, label: '앱으로 설치', kind: 'ghost',
          onClick: () => {
            if (mode === 'ios') { this.director.notify('공유 버튼 → 홈 화면에 추가를 눌러 주세요', 3.6); return; }
            game.installer.install().then((r) => { if (r === 'accepted') this.director.notify('홈 화면에 카멜롯을 설치했어요'); });
          } }));
      }
      ROWS.forEach((row, r) => {
        OPTIONS[row.key].forEach((o, i) => {
          b.push(new Button({
            x: ox + i * (OPT_W + 4), y: TOP + r * ROW + 1, w: OPT_W, h: 22, label: o.label, size: 10,
            selected: game.save.settings[row.key] === o.id,
            onClick: () => {
              game.save.settings[row.key] = o.id;
              game.persist();
              if (row.key === 'volume' && game.sound) game.sound.play('touch');
              if (game.applySettings) game.applySettings();
              this.build();
            },
          }));
        });
      });
      // reset lives in the header (behind its confirm) so the eight rows keep their 30 px rhythm at large text
      b.push(new Button({ x: W - 24 - 72 - 8 - 96, y: 12, w: 96, h: 24, label: '데이터 초기화', size: 10, kind: 'text', accent: PAL.blood, onClick: () => { this.confirm = true; this.build(); } }));
      b.push(new Button({ x: W - 24 - 72, y: 12, w: 72, h: 24, label: this.from === 'battle' || this.from === 'duel' ? '전투로' : '로비로', kind: 'text', onClick: () => this.leave() }));
      if (this.confirm) {
        this.buttons = [
          new Button({ x: W / 2 - 104, y: 204, w: 100, h: 28, label: '취소', onClick: () => { this.confirm = false; this.build(); } }),
          new Button({ x: W / 2 + 4, y: 204, w: 100, h: 28, label: '지우기', kind: 'primary', accent: PAL.blood, onClick: () => {
            Object.assign(game.save, defaultSave());
            game.persist();
            if (game.applySettings) game.applySettings();
            this.confirm = false;
            this.build();
            this.director.notify('저장 데이터를 지웠어요');
          } }),
        ];
      } else {
        this.buttons = b;
      }
    },
    draw(ctx, t) {
      drawBackground(ctx, { raw: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = PAL.veil;
      ctx.fillRect(0, 0, W, H);
      text(ctx, '설정', X, 20, { size: 16, bold: true, color: PAL.ink });
      rule(ctx, X, 46, W - X * 2);
      const acc = game.auth && game.auth.account;
      text(ctx, '계정', X, 58, { size: 12, color: PAL.ink });
      text(ctx, acc ? `${acc.name} · ${cloudLine(game)}` : '게스트 · 로그인하면 클라우드에 저장돼요', X, 76, { size: 10, color: acc ? PAL.ink : PAL.inkFaint });
      rule(ctx, X, 94, W - X * 2);
      ROWS.forEach((row, r) => {
        const y = TOP + r * ROW;
        text(ctx, row.label, X, y + 2, { size: 12, color: PAL.ink });
        text(ctx, row.hint, X, y + 16, { size: 10, color: PAL.inkFaint });
      });
    },
    drawOver(ctx) {
      if (!this.confirm) return;
      ctx.fillStyle = PAL.scrim;
      ctx.fillRect(0, 0, W, H);
      panel(ctx, W / 2 - 128, 128, 256, 120, {});
      text(ctx, '저장 데이터를 지울까요?', W / 2, 148, { size: 12, bold: true, align: 'center' });
      text(ctx, '스토리 진행도와 설정이 모두 사라져요', W / 2, 172, { size: 10, color: PAL.inkDim, align: 'center' });
      for (const b of this.buttons) b.draw(ctx);
    },
    key(e) { if (e.key === 'Escape') { if (this.confirm) { this.confirm = false; this.build(); } else this.leave(); } },
  };
}
