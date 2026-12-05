// Settings: text speed, auto speed, screen scale, sound volume, screen shake, and data reset.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, panel, text } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { OPTIONS, defaultSave } from '../engine/save.js';

const ROWS = [
  { key: 'textSpeed', label: '텍스트 속도', hint: '대사가 한 글자씩 나오는 속도' },
  { key: 'autoSpeed', label: '자동 진행', hint: '자동 모드에서 다음 대사까지 기다리는 시간' },
  { key: 'scale', label: '화면 배율', hint: '픽셀이 또렷하도록 정수 배율만 써요' },
  { key: 'volume', label: '효과음', hint: '타격·드로우·회복·터치 소리 크기' },
  { key: 'shake', label: '화면 흔들림', hint: '연출의 흔들림과 번쩍임' },
];

/**
 * @param {{save:object, persist:Function, screen:object}} game
 */
export function settingsScene(game) {
  return {
    buttons: [],
    confirm: false,
    enter() { this.confirm = false; this.build(); },
    build() {
      const b = [];
      ROWS.forEach((row, r) => {
        const opts = OPTIONS[row.key];
        opts.forEach((o, i) => {
          b.push(new Button({
            x: 250 + i * 86, y: 70 + r * 42, w: 80, h: 26, label: o.label,
            selected: game.save.settings[row.key] === o.id,
            onClick: () => {
              game.save.settings[row.key] = o.id;
              game.persist();
              if (row.key === 'scale') game.screen.resize();
              if (row.key === 'volume' && game.sound) game.sound.play('touch');
              this.build();
            },
          }));
        });
      });
      b.push(new Button({ x: 250, y: 284, w: 120, h: 26, label: '데이터 초기화', accent: PAL.blood, onClick: () => { this.confirm = true; this.build(); } }));
      b.push(new Button({ x: 20, y: 316, w: 100, h: 28, label: '← 로비', onClick: () => this.director.go('lobby') }));
      if (this.confirm) {
        this.buttons = [
          new Button({ x: 230, y: 206, w: 80, h: 26, label: '취소', onClick: () => { this.confirm = false; this.build(); } }),
          new Button({ x: 330, y: 206, w: 80, h: 26, label: '초기화', accent: PAL.blood, onClick: () => {
            Object.assign(game.save, defaultSave());
            game.persist();
            game.screen.resize();
            this.confirm = false;
            this.build();
            this.director.notify('저장 데이터를 초기화했어요');
          } }),
        ];
      } else {
        this.buttons = b;
      }
    },
    draw(ctx, t) {
      drawBackground(ctx, { place: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = 'rgba(5,5,7,0.7)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, '설정', 20, 20, { size: 16, bold: true, color: PAL.amber });
      ctx.fillStyle = PAL.blood; ctx.fillRect(20, 44, 600, 1);
      ROWS.forEach((row, r) => {
        const y = 70 + r * 42;
        text(ctx, row.label, 30, y + 2, { size: 12, color: PAL.ink });
        text(ctx, row.hint, 30, y + 18, { size: 10, color: PAL.inkFaint });
      });
      text(ctx, '데이터', 30, 286, { color: PAL.ink });
      text(ctx, '진행도와 설정을 처음 상태로', 30, 302, { size: 10, color: PAL.inkFaint });
    },
    drawOver(ctx) {
      if (!this.confirm) return;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, W, H);
      panel(ctx, 200, 130, 240, 116, { border: PAL.blood });
      text(ctx, '정말 초기화할까요?', W / 2, 150, { size: 14, bold: true, align: 'center' });
      text(ctx, '스토리 진행도와 설정이 모두 지워져요', W / 2, 176, { size: 10, color: PAL.inkDim, align: 'center' });
      for (const b of this.buttons) b.draw(ctx);
    },
    key(e) { if (e.key === 'Escape') { if (this.confirm) { this.confirm = false; this.build(); } else this.director.go('lobby'); } },
  };
}
