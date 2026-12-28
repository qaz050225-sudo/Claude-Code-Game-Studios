// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 전장 여섯 곳. 테마마다 두 곳이 있고, 대전을 시작할 때 내 덱의 테마에서 한 곳이 무작위로 정해진다.
{
/** sun: 해 방향, light: 카드에 닿는 빛, sky: 하늘빛, k: 밝기, mote: 떠다니는 것 [모양, 색, 크기, 초당 개수, 떨어지는 속도] */
const LIST = {
  hanok: { theme: 'east', name: '기와 마을', sun: [-.62, .62, .42], light: '#ffe2bd', sky: '#dfe6ee', k: 1, mote: [4, ['#c98a3a', '#a9652c', '#8f9a4a'], .2, 1.2, -.5] },
  sakura: { theme: 'east', name: '벚꽃 수로', sun: [.75, .55, .3], light: '#ffd9c4', sky: '#c4c0ea', k: .86, mote: [2, ['#ffc3d4', '#ffe0e8', '#f59ab6'], .2, 5, -.5] },
  paris: { theme: 'west', name: '개선 대로', sun: [-.7, .55, .5], light: '#ffdcae', sky: '#dcdfe8', k: .95, mote: [4, ['#d9a441', '#b9792c'], .17, 1.2, -.5] },
  fleet: { theme: 'west', name: '함대 정박지', sun: [-.55, .7, .45], light: '#fff1d8', sky: '#cfe2ee', k: 1, mote: [0, ['#e8f5f8'], .1, 2, .02] },
  azure: { theme: 'sand', name: '푸른 타일 궁전', sun: [.6, .58, .5], light: '#ffe8c4', sky: '#d6e2ee', k: 1, mote: [0, ['#ffe6b0'], .08, 3, .03] },
  apadana: { theme: 'sand', name: '만 기둥 대전', sun: [-.5, .62, .35], light: '#d8dcff', sky: '#a9aede', k: .8, mote: [1, ['#ffb24a', '#ff8428'], .09, 6, .35] },
};
const A = globalThis.Arena = { LIST, ids: Object.keys(LIST) };
const wait = {}, once = src => new Promise((ok, no) => { const s = document.createElement('script'); s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); no(new Error('그림을 읽지 못했어요: ' + src)); }; s.src = src; document.head.append(s); });
/** 스크립트로 담은 그림을 읽는다. 못 읽으면 조금 쉬었다가 두 번 더 해 본다. */
A.script = async src => { for (let i = 0; ; i++) { try { return await once(src); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 300 * (i + 1))); } } };
/** 화면이 큰 그림(폭 3840)을 다 보여 줄 만큼 촘촘한가. 휴대폰은 작은 그림으로도 화소가 남고 메모리를 아낀다 */
A.big = () => innerWidth * devicePixelRatio > 1700 && !matchMedia('(pointer: coarse)').matches && !/cheap/.test(location.search) && (globalThis.View?.ren?.capabilities.maxTextureSize ?? 4096) >= 4096;
/** 그림 한 장을 읽어 온다. 그림은 스크립트 안에 들어 있어서 파일을 바로 열어도 보인다. */
A.load = key => wait[key] ??= A.script(`assets/arena/${key}.js`).then(() => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('그림이 깨졌어요: ' + key)); i.src = 'data:image/webp;base64,' + ARENA_DATA[key]; delete ARENA_DATA[key]; })).finally(() => { delete wait[key]; });
/** 화면에 맞는 크기로 읽고, 큰 그림이 없으면 작은 그림으로 */
A.best = async key => { if (A.big()) try { return Object.assign(await A.load(key + '_l'), { big: true }); } catch {} return A.load(key); };
/** 덱 테마의 전장 두 곳 가운데 하나 */
A.pick = (theme, seed) => { const L = A.ids.filter(k => LIST[k].theme === theme); let x = (seed ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return L[((x ^ x >>> 15) >>> 0) % L.length] ?? A.ids[0]; };
}
