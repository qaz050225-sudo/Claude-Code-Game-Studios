// Boot: load the pixel fonts, parse the scenario, set up the screen and scenes, run the loop.
// URL options for testing and review: ?scene=lobby|settings|story|dialogue|battle|duel|cards|deck|gacha|fight|explore|raid&stage=0-2&at=40
import scenarioMd from '../assets/story/scenario.md';
import { createScreen } from './engine/screen.js';
import { createDirector } from './engine/scenes.js';
import { loadSave, writeSave } from './engine/save.js';
import { setTextSize } from './engine/draw.js';
import { setColorAid } from './ui/color-aid.js';
import { parseScenario } from './story/parser.js';
import { titleScene } from './scenes/title.js';
import { lobbyScene } from './scenes/lobby.js';
import { settingsScene } from './scenes/settings.js';
import { storyScene } from './scenes/story.js';
import { dialogueScene } from './scenes/dialogue.js';
import { battleScene } from './scenes/battle.js';
import { duelScene } from './scenes/duel.js';
import { duel } from './duel/core.js';
import { cardsScene } from './scenes/cards.js';
import { membersScene } from './scenes/members.js';
import { deckScene } from './scenes/deck.js';
import { gachaScene } from './scenes/gacha.js';
import { fightScene, exploreScene, raidScene } from './scenes/fight.js';
import { preloadPortraits } from './art/portraits.js';
import { createSound } from './engine/sound.js';
import { createAuth } from './engine/auth.js';
import { createCloudSave, pickSave } from './engine/cloud-save.js';
import { createInstaller } from './engine/app-install.js';
import { startAppShell } from './engine/app-shell.js';
import { SCROLLS } from './data/scrolls.js';
import { applyDev } from './data/dev.js';
import { drawBackground } from './art/backgrounds.js';

// when this device's save for an account last changed (ms), to compare with the cloud copy
const stamp = (id, at) => { try { localStorage.setItem(`camelot.savedAt.${id}`, String(at)); } catch { /* private mode */ } };
const stampOf = (id) => { try { return Number(localStorage.getItem(`camelot.savedAt.${id}`) || 0); } catch { return 0; } };

async function boot() {
  const game = {
    save: null,
    stages: parseScenario(scenarioMd),
    persist: () => {
      const id = game.auth.account && game.auth.account.id;
      applyDev(game.save, game.auth.account);
      writeSave(game.save, id);
      if (id) { stamp(id, Date.now()); game.cloud.schedule(game.save); }
    },
    screen: null,
    sound: createSound(() => Number(game.save.settings.volume) || 0, () => Number(game.save.settings.music ?? 0.55) || 0),
  };
  // cloud save in Firestore (saves/{uid}) for signed-in players
  game.cloud = createCloudSave({ onError: (m) => game.director && game.director.notify(m, 3) });
  /** Applies the settings that change how everything draws: text size, colour aid. */
  game.applySettings = () => {
    setTextSize(game.save.settings.textSize);
    setColorAid(!!game.save.settings.colorAid);
  };
  const refresh = () => {
    game.applySettings();
    if (game.director && ['lobby', 'settings', 'story', 'cards', 'members', 'deck', 'gacha', 'fight', 'explore', 'raid'].includes(game.director.name)) game.director.current.enter({});
  };
  // on sign-in pull the cloud save and keep whichever has more cleared stages (then the newer)
  const syncCloud = async (id) => {
    const remote = await game.cloud.pull(id);
    if ((game.auth.account && game.auth.account.id) !== id) return;
    const at = stampOf(id);
    if (pickSave({ save: game.save, at }, remote) === 'remote') {
      game.save = remote.save;
      applyDev(game.save, game.auth.account);
      writeSave(game.save, id);
      stamp(id, remote.at || Date.now());
      if (game.director) game.director.notify('클라우드 저장을 불러왔어요');
      refresh();
    } else {
      await game.cloud.pushNow(id, game.save);
    }
  };
  // each account keeps its own save slot in this browser; a first sign-in carries the guest save over
  game.auth = createAuth({
    onChange: (account) => {
      const id = account && account.id;
      let next = loadSave(id);
      if (id && !Object.keys(next.progress.cleared).length && Object.keys(game.save.progress.cleared).length) next = game.save;
      game.save = next;
      applyDev(game.save, account);
      game.cloud.use(id);
      writeSave(game.save, id);
      if (game.director) game.director.notify(account ? `${account.name} 님으로 로그인했어요` : '로그아웃했어요');
      refresh();
      if (id) syncCloud(id);
    },
  });
  game.save = loadSave(game.auth.account && game.auth.account.id);
  applyDev(game.save, game.auth.account);
  game.applySettings();
  if (game.auth.account) { game.cloud.use(game.auth.account.id); syncCloud(game.auth.account.id); }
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
  const MENU_SCENES = new Set(['title', 'lobby', 'story', 'cards', 'members', 'deck', 'gacha', 'settings', 'fight', 'explore', 'raid']);
  director.onEnter = (name) => { if (MENU_SCENES.has(name)) game.sound.music('menu'); };
  director.add('title', titleScene());
  director.add('lobby', lobbyScene(game));
  director.add('settings', settingsScene(game));
  director.add('story', storyScene(game));
  director.add('dialogue', dialogueScene(game));
  director.add('battle', battleScene(game));
  director.add('duel', duelScene(game));
  director.add('cards', cardsScene(game));
  director.add('members', membersScene(game));
  director.add('deck', deckScene(game));
  director.add('gacha', gachaScene(game));
  director.add('fight', fightScene(game));
  director.add('explore', exploreScene(game));
  director.add('raid', raidScene(game));

  // back button, leaving the game, background behaviour (Android app and browsers)
  game.shell = startAppShell({ director, sound: game.sound, persist: () => game.persist(), auth: game.auth });

  const q = new URLSearchParams(location.search);
  const start = q.get('scene') || 'title';
  const stageId = q.get('stage') || (start === 'battle' || start === 'duel' ? '0-2' : '0-1');
  director.go(start, { stageId, at: Number(q.get('at') || 0), resumeAt: Number(q.get('at') || 0), heroId: q.get('hero') || undefined }, true);

  window.__camelot = { director, game, scrolls: SCROLLS, drawBackground, duel };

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
