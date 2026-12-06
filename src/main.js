// Boot: load the pixel fonts, parse the scenario, set up the screen and scenes, run the loop.
// URL options for testing and review: ?scene=lobby|settings|story|dialogue|battle|cards|deck|gacha&stage=0-2&at=40
import scenarioMd from '../assets/story/scenario.md';
import { createScreen } from './engine/screen.js';
import { createDirector } from './engine/scenes.js';
import { loadSave, writeSave } from './engine/save.js';
import { parseScenario } from './story/parser.js';
import { titleScene } from './scenes/title.js';
import { lobbyScene } from './scenes/lobby.js';
import { settingsScene } from './scenes/settings.js';
import { storyScene } from './scenes/story.js';
import { dialogueScene } from './scenes/dialogue.js';
import { battleScene } from './scenes/battle.js';
import { cardsScene } from './scenes/cards.js';
import { deckScene } from './scenes/deck.js';
import { gachaScene } from './scenes/gacha.js';
import { preloadPortraits } from './art/portraits.js';
import { createSound } from './engine/sound.js';
import { createAuth } from './engine/auth.js';
import { createInstaller } from './engine/app-install.js';
import { SCROLLS } from './data/scrolls.js';
import { drawBackground } from './art/backgrounds.js';

async function boot() {
  const game = {
    save: null,
    stages: parseScenario(scenarioMd),
    persist: () => writeSave(game.save, game.auth.account && game.auth.account.id),
    screen: null,
    sound: createSound(() => Number(game.save.settings.volume) || 0, () => Number(game.save.settings.music ?? 0.55) || 0),
  };
  // each Google account keeps its own save in this browser; a first sign-in carries the guest save over
  game.auth = createAuth({
    isRotated: () => !!(game.screen && game.screen.rotated),
    onChange: (account) => {
      const id = account && account.id;
      let next = loadSave(id);
      if (id && !Object.keys(next.progress.cleared).length && Object.keys(game.save.progress.cleared).length) next = game.save;
      game.save = next;
      game.persist();
      if (game.director) {
        game.director.notify(account ? `${account.name} 님으로 로그인했어요` : '로그아웃했어요');
        if (['lobby', 'settings', 'story', 'cards', 'deck', 'gacha'].includes(game.director.name)) game.director.current.enter({});
      }
    },
  });
  game.save = loadSave(game.auth.account && game.auth.account.id);
  // installable app: service worker + the browser's install prompt (settings shows the button)
  game.installer = createInstaller({ onChange: () => { if (game.director && game.director.name === 'settings') game.director.current.build(); } });
  preloadPortraits();
  game.screen = createScreen(document.getElementById('game'));

  try {
    await Promise.race([
      Promise.all(['12px Galmuri11', 'bold 12px Galmuri11', '10px Galmuri9'].map((f) => document.fonts.load(f, '카멜롯'))),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch { /* draw with the fallback font */ }

  const director = createDirector(game.screen, game.sound);
  game.director = director;
  // menus share the dusk piece; story and battle scenes choose their own music
  const MENU_SCENES = new Set(['title', 'lobby', 'story', 'cards', 'deck', 'gacha', 'settings']);
  director.onEnter = (name) => { if (MENU_SCENES.has(name)) game.sound.music('dusk'); };
  director.add('title', titleScene());
  director.add('lobby', lobbyScene(game));
  director.add('settings', settingsScene(game));
  director.add('story', storyScene(game));
  director.add('dialogue', dialogueScene(game));
  director.add('battle', battleScene(game));
  director.add('cards', cardsScene(game));
  director.add('deck', deckScene(game));
  director.add('gacha', gachaScene(game));

  const q = new URLSearchParams(location.search);
  const start = q.get('scene') || 'title';
  const stageId = q.get('stage') || (start === 'battle' ? '0-2' : '0-1');
  director.go(start, { stageId, at: Number(q.get('at') || 0), resumeAt: Number(q.get('at') || 0), heroId: q.get('hero') || undefined }, true);

  window.__camelot = { director, game, scrolls: SCROLLS, drawBackground };

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    director.update(dt);
    director.draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot();
