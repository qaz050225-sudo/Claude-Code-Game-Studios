// PROTOTYPE - NOT FOR PRODUCTION
// 기본 덱끼리 AI 대전을 돌려 승률을 표로 낸다: node tests/sim.js [판 수]
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai']) require('../' + f + '.js');
const N = +process.argv[2] || 20, L = STARTERS.length; let seed = 1; const evo = {}, rounds = [], first = [0, 0]; const t0 = Date.now(); let games = 0, stuck = 0, late = 0, decked = 0;
const win = STARTERS.map(() => [0, 0]);
for (let i = 0; i < L; i++) { const row = [];
  for (let j = 0; j < L; j++) { let w = 0; if (i === j) { row.push('  -  '); continue; }
    for (let k = 0; k < N; k++) { const r = aiMatch([STARTERS[i], STARTERS[j]], seed++); games++; if (r.winner === null) stuck++; if (r.winner === 0) w++; first[r.winner === r.first ? 0 : 1]++; rounds.push(r.rounds);
      if (r.state.P.some(P => !P.deck.length)) decked++; if (r.rounds > 6) late++;
      STARTERS[i].heroes.forEach(h => { (evo[h] ??= []).push(r.evo['0' + h] || 0); }); }
    win[i][0] += w; win[i][1] += N; win[j][0] += N - w; win[j][1] += N; row.push((w / N * 100).toFixed(0).padStart(4) + '%'); }
  console.log(STARTERS[i].name.padEnd(7, '　'), row.join(' ')); }
console.log('총 승률', win.map((w, i) => STARTERS[i].name + ' ' + (w[0] / w[1] * 100).toFixed(0) + '%').join(', '));
console.log(`선공 승률 ${(first[0] / games * 100).toFixed(0)}%  평균 ${(rounds.reduce((a, b) => a + b) / games).toFixed(1)}라운드  6라운드 안에 끝남 ${((1 - late / games) * 100).toFixed(0)}%  덱 소진 ${decked}  미종료 ${stuck}  ${((Date.now() - t0) / games).toFixed(0)}ms/판`);
for (const h in evo) { const e = evo[h].filter(Boolean); console.log(DEFS[h].name, `진화율 ${(e.length / evo[h].length * 100).toFixed(0)}% 평균 ${(e.reduce((a, b) => a + b, 0) / (e.length || 1)).toFixed(1)}라운드`); }
