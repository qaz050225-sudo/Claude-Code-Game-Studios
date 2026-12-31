// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-29
// 전투 기록. 엔진이 남긴 사건을 순서대로 읽어 한 줄씩 적는다. 화면에 보이지 않는 카드(상대가 뽑은 카드, 상대 패)는 이름을 적지 않는다.
{
const C = globalThis.Chronicle = {}, nm = id => DEFS[id].name, W = { appear: '출현', prep: '대비', learn: '습득', sunrise: '일출', sunset: '일몰', aSummon: '능력', every: '능력', evolve: '진화' };
/** 새 기록. 지금 판에 있는 것들의 이름을 먼저 적어 둔다 */
C.make = s => { const L = { lines: [], names: {}, why: {}, open: [], round: s?.round ?? 0, cut: false }; if (s) for (const P of s.P) for (const e of [...P.heroes, ...P.field]) L.names[e.uid] = [e.id, e.p]; return L; };
/** 되돌리기용 사본 */
C.copy = L => JSON.parse(JSON.stringify(L));
const who = (L, t) => L.names[t] ? nm(L.names[t][0]) : '카드', side = (L, t) => L.names[t]?.[1] ?? null;
/** 받침에 맞는 조사를 붙인다 */
const josa = (a, b) => w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); }, obj = josa('을', '를'), and = josa('과', '와');
/** 능력치가 달라진 까닭. 앞서 열린 효과 가운데 수치가 실제로 맞는 것만 까닭으로 적고, 맞는 것이 없으면 모른다고 둔다 */
const ops = d => [...(d.ab || []), ...(d.evo?.ab || [])].flatMap(a => a.do || []);
const cause = (L, e) => {
  for (let i = L.open.length - 1; i >= 0; i--) { const o = L.open[i]; if (ops(DEFS[o.id]).some(x => x.op === 'buff' && x.a === e.a && x.h === e.h)) return o.how === 'cast' ? nm(o.id) : `${nm(o.id)}의 ${W[o.w] || '능력'}`; } return null;
};
const signed = n => (n > 0 ? '+' : '') + n;
/** 사건 묶음을 읽어 기록에 더한다. o.seen: 상대 패도 보이는 상태(개발자 모드) */
C.read = (L, evs, o = {}) => {
  const add = (p, k, t, low) => L.lines.push({ r: L.round, p, k, t, sub: !!low });
  for (const e of evs) {
    if (e.e && e.e.uid !== undefined) L.names[e.e.uid] = [e.e.id, e.e.p];
    switch (e.t) {
      case 'start': add(null, 'round', e.first === 0 ? '내가 먼저 시작' : '상대가 먼저 시작'); break;
      case 'round': L.round = e.round; L.open = []; add(null, 'round', `${e.round}라운드${e.right[0] && e.right[1] ? ', 서로 공격' : e.right[0] ? ', 내 공격' : e.right[1] ? ', 상대 공격' : ''}`); break;
      case 'sunset': L.open = []; break;
      case 'pass': L.open = []; add(e.p, 'pass', '넘김'); break;
      case 'free': add(e.p, 'mind', '무료 정신 +1'); break;
      case 'point': add(e.p, 'point', e.n ? `포인트 +${e.n}, 지금 ${e.now}` : '포인트가 가득 참', true); break;
      case 'trade': add(e.p, 'mind', `정신 ${tune.trade_mind}를 포인트로 바꿈`); break;
      case 'max': add(e.p, 'mind', `최대 정신 ${e.now}`, true); break;
      case 'seed': add(e.p, 'draw', `덱에 ${nm(e.id)} ${e.n}장 섞음`, true); break;
      case 'revert': L.why[e.uid] = (L.why[e.uid] || []).filter(w => w.h && w.by !== '진화').map(w => ({ ...w, a: 0 })); add(e.e.p, 'act', `${nm(e.e.id)}, 진화 전으로 돌아감`); break;
      case 'right': add(e.p, 'right', '공격권 얻음, 다음 라운드에 공격'); break;
      case 'play': L.open = []; add(e.p, 'play', `${nm(e.c.id)} ${e.mode === 'spell' ? '사용' : '소환'}${e.target ? `, 대상 ${who(L, e.target)}` : ''}`); break;
      case 'cast': L.open.push({ how: 'cast', id: e.c.id }); if (e.know) add(e.p, 'play', `지식 효과 발동`, true); break;
      case 'move': add(e.p, 'act', `${who(L, e.uid)}, ${e.swap ? `${and(who(L, e.swap))} 교체` : e.lane < 0 ? '뒤로 물러남' : '앞으로 나섬'}`); break;
      case 'trigger': L.open.push({ how: 'trigger', id: e.e.id, w: e.w, uid: e.uid }); add(e.e.p, 'act', `${nm(e.e.id)}의 ${W[e.w] || '능력'} 발동`, true); break;
      case 'clash': L.open = []; add(side(L, e.a), 'attack', `${who(L, e.a)}, ${obj(who(L, e.t))} 공격`); break;
      case 'clashEnd': L.open = []; break;
      case 'dmg': add(e.e.p, 'dmg', `${nm(e.e.id)} 피해 ${e.n}${e.from && e.src !== 'combat' && L.names[e.from] ? ` (${who(L, e.from)})` : ''}, 체력 ${Math.max(0, e.e.hp)}/${e.e.max}`, true); break;
      case 'block': add(e.e.p, 'guard', `${nm(e.e.id)}, ${e.by === '저항' ? '저항으로' : '회피로'} 피해를 받지 않음`, true); break;
      case 'heal': add(e.e.p, 'heal', `${nm(e.e.id)} 회복 ${e.n}, 체력 ${e.e.hp}/${e.e.max}`, true); break;
      case 'buff': { const by = cause(L, e); if (!e.a && !e.h) break; (L.why[e.uid] ??= []).push({ r: L.round, a: e.a, h: e.h, by }); add(e.e.p, 'buff', `${nm(e.e.id)} ${[e.a && `공격 ${signed(e.a)}`, e.h && `체력 ${signed(e.h)}`].filter(Boolean).join(', ')}${by ? ` (${by})` : ''}`, true); break; }
      case 'kw': add(e.e.p, 'buff', `${nm(e.e.id)}, ${e.k} 얻음`, true); break;
      case 'evolve': { const x = DEFS[e.e.id].evo; (L.why[e.uid] ??= []).push({ r: L.round, a: x.a, h: x.h, by: '진화' }); add(e.e.p, 'evolve', `${nm(e.e.id)} 진화`); break; }
      case 'recall': add(e.e.p, 'act', `${nm(e.e.id)}, 패로 돌아감`, true); delete L.why[e.uid]; break;
      case 'die': if (e.e.kind === 'hero') (L.fell ??= []).push({ r: L.round, p: e.e.p, id: e.e.id }); add(e.e.p, 'die', e.e.kind === 'hero' ? `${nm(e.e.id)} 쓰러짐` : `${nm(e.e.id)} 제거`); break;
      case 'hand': { const open = e.p === 0 || o.seen; add(e.p, 'draw', open ? `${nm(e.c.id)} ${{ draw: '뽑음', fetch: '덱에서 가져옴', make: '패에 만듦' }[e.how] || '패에 들어옴'}` : e.how === 'draw' ? '카드 1장 뽑음' : '패에 카드 1장 들어옴', true); break; }
      case 'burn': add(e.p, 'die', `패가 가득 차 ${nm(e.c.id)} 사라짐`, true); break;
      case 'handBuff': add(e.p, 'buff', '패의 카드 비용이 줄어듦', true); break;
      case 'win': add(e.p, 'round', e.p === 0 ? '승리' : '패배'); break;
    }
  }
  if (L.lines.length > 400) { L.lines.splice(0, L.lines.length - 400); L.cut = true; } return L;
};
}
