// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 배경 음악. 로비는 두 곡을 번갈아, 전투는 공통 두 곡과 내 덱 세력의 곡을 섞어 끝없이 튼다. 끝나 갈 때 작아지고, 잠깐 쉰 뒤 다음 곡이 나온다.
{
const LIST = { lobby: ['boundless_imagination', 'the_gathering'], battle: ['hidden_deck', 'strategic_horizons'] };
/** 내 덱의 세력에 따라 전투 공통 두 곡에 더하는 곡 */
const OWN = { east: ['mystic_bamboo_grove', 'misty_mountain_strategy', 'drifting_cherry_blossoms'], west: ['iron_empire', 'libertys_march', 'hms_victory_at_sea'], sand: ['achaemenid_procession'] };
const M = globalThis.Music = { muted: false, place: null, theme: null, state: 'off', name: null, el: null }, bag = {}; let lobby = 0, prev = null;
/** 이 자리에서 나올 수 있는 곡 */
M.pool = (place, theme) => place === 'battle' ? [...LIST.battle, ...(OWN[theme] ?? [])] : LIST[place];
/** 다음 곡. 전투는 섞은 묶음을 다 틀면 다시 섞으므로 고르게 나오고, 대전이 바뀌어도 바로 앞에 나온 곡은 다시 고르지 않는다 */
M.pick = (place, theme) => {
  if (place !== 'battle') return LIST[place][lobby++ % LIST[place].length];
  const k = theme ?? '', full = () => { const L = [...M.pool(place, theme)]; for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };
  if (!bag[k]?.length) bag[k] = full(); let i = bag[k].findIndex(n => n !== prev); if (i < 0) { bag[k].push(...full()); i = bag[k].findIndex(n => n !== prev); }
  return prev = bag[k].splice(i, 1)[0];
};
let on = false, gain, ac, wait = 0, leave = 0, last = 0;
const a = M.el = new Audio(); a.preload = 'auto';
/** 파일로 열면 오디오 요소의 음량을, 서버에서 열면(아이폰은 요소 음량을 못 바꾼다) Web Audio를 쓴다. */
const level = v => { if (gain) gain.gain.value = v; else a.volume = Math.max(0, Math.min(1, v)); };
const load = () => { M.name = M.pick(M.place, M.theme); a.src = `assets/music/${M.name}.mp3`; M.state = 'play'; leave = 0; level(0); a.play().catch(e => { if (e.name !== 'AbortError') M.state = 'off'; }); }; /* 읽는 도중 자리를 옮기거나 화면이 가려져 멈춘 것(AbortError)은 막힌 것이 아니다. 꺼 버리면 다음에 누를 때까지 조용해진다 */
const rest = s => { a.pause(); M.state = 'rest'; wait = s; };
/** 지금 있어야 할 크기: 곡의 앞뒤와 자리를 옮길 때 완만하게 */
M.gain = (t, len, out = 0) => { const f = tune.music_fade, up = Math.min(1, t / tune.music_in), down = len ? Math.max(0, Math.min(1, (len - t) / f)) : 1, k = Math.min(up, down) * Math.max(0, 1 - out); return k * k * (3 - 2 * k); };
M.tick = dt => {
  if (!on || !M.place) return;
  if (M.state === 'rest') { wait -= dt; if (wait <= 0) load(); return; }
  if (M.state === 'off') return;
  if (M.next && (M.next !== M.place || !M.pool(M.place, M.theme).includes(M.name))) { /* 덱을 바꿔 곧바로 다시 대전하면 앞 세력의 곡도 물러난다 */ leave += dt / tune.music_switch; if (leave >= 1) { M.place = M.next; rest(.4); return; } } else leave = Math.max(0, leave - dt / tune.music_switch);
  level(M.gain(a.currentTime, a.duration || 0, leave) * (M.muted ? 0 : tune.music * (M.loud ?? 1)));
  if (a.ended || (a.duration && a.currentTime >= a.duration - .05)) rest(tune.music_gap);
};
/** 어디에 있는지 알려 준다: 'lobby' 또는 'battle'. theme은 내 덱의 세력 */
M.go = (p, theme) => { M.next = p; if (theme) M.theme = theme; if (!M.place || (M.state !== 'play' && M.place !== p)) { M.place = p; if (M.state === 'rest') wait = Math.min(wait, .6); } };
/** 브라우저는 첫 손짓 전에는 소리를 막는다 */
const start = () => {
  if (!on) { on = true; if (/^http/.test(location.protocol)) try { ac = new (window.AudioContext || webkitAudioContext)(); gain = ac.createGain(); ac.createMediaElementSource(a).connect(gain).connect(ac.destination); } catch { gain = null; } last = performance.now(); setInterval(() => { const t = performance.now(); M.tick(Math.min(1, (t - last) / 1000)); last = t; }, 50); }
  if (ac?.state === 'suspended') ac.resume(); if (M.state === 'off' && M.place) load();
};
addEventListener('pointerdown', start, true); addEventListener('keydown', start, true);
document.addEventListener('visibilitychange', () => { if (!on || M.state !== 'play') return; if (document.hidden) a.pause(); else a.play().catch(() => {}); });
}
