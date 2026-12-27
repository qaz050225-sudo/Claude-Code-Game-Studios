// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 배경 음악. 로비와 전투가 각자 두 곡을 번갈아 되풀이한다. 끝나 갈 때 작아지고, 잠깐 쉰 뒤 다음 곡이 나온다.
{
const LIST = { lobby: ['boundless_imagination', 'the_gathering'], battle: ['hidden_deck', 'strategic_horizons'] };
const M = globalThis.Music = { muted: false, place: null, state: 'off', name: null, el: null }, at = { lobby: 0, battle: 0 };
let on = false, gain, ac, wait = 0, leave = 0, last = 0;
const a = M.el = new Audio(); a.preload = 'auto';
/** 파일로 열면 오디오 요소의 음량을, 서버에서 열면(아이폰은 요소 음량을 못 바꾼다) Web Audio를 쓴다. */
const level = v => { if (gain) gain.gain.value = v; else a.volume = Math.max(0, Math.min(1, v)); };
const load = () => { const L = LIST[M.place]; M.name = L[at[M.place] % L.length]; at[M.place]++; a.src = `assets/music/${M.name}.mp3`; M.state = 'play'; leave = 0; level(0); a.play().catch(() => { M.state = 'off'; }); };
const rest = s => { a.pause(); M.state = 'rest'; wait = s; };
/** 지금 있어야 할 크기: 곡의 앞뒤와 자리를 옮길 때 완만하게 */
M.gain = (t, len, out = 0) => { const f = tune.music_fade, up = Math.min(1, t / tune.music_in), down = len ? Math.max(0, Math.min(1, (len - t) / f)) : 1, k = Math.min(up, down) * Math.max(0, 1 - out); return k * k * (3 - 2 * k); };
M.tick = dt => {
  if (!on || !M.place) return;
  if (M.state === 'rest') { wait -= dt; if (wait <= 0) load(); return; }
  if (M.state === 'off') return;
  if (M.next && M.next !== M.place) { leave += dt / tune.music_switch; if (leave >= 1) { M.place = M.next; rest(.4); return; } } else leave = Math.max(0, leave - dt / tune.music_switch);
  level(M.gain(a.currentTime, a.duration || 0, leave) * (M.muted ? 0 : tune.music));
  if (a.ended || (a.duration && a.currentTime >= a.duration - .05)) rest(tune.music_gap);
};
/** 어디에 있는지 알려 준다: 'lobby' 또는 'battle' */
M.go = p => { M.next = p; if (!M.place || (M.state !== 'play' && M.place !== p)) { M.place = p; if (M.state === 'rest') wait = Math.min(wait, .6); } };
/** 브라우저는 첫 손짓 전에는 소리를 막는다 */
const start = () => {
  if (!on) { on = true; if (/^http/.test(location.protocol)) try { ac = new (window.AudioContext || webkitAudioContext)(); gain = ac.createGain(); ac.createMediaElementSource(a).connect(gain).connect(ac.destination); } catch { gain = null; } last = performance.now(); setInterval(() => { const t = performance.now(); M.tick(Math.min(1, (t - last) / 1000)); last = t; }, 50); }
  if (ac?.state === 'suspended') ac.resume(); if (M.state === 'off' && M.place) load();
};
addEventListener('pointerdown', start, true); addEventListener('keydown', start, true);
document.addEventListener('visibilitychange', () => { if (!on || M.state !== 'play') return; if (document.hidden) a.pause(); else a.play().catch(() => {}); });
}
