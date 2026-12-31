// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-29
// 전장 여섯 곳의 이름과 분위기. 판과 풍경은 tools/bake가 구워 assets/arena에 둔다. 테마마다 두 곳이 있고, 대전을 시작할 때 내 덱의 테마에서 한 곳이 무작위로 정해진다.
{
/** light: 카드에 닿는 빛, sky: 하늘빛, k: 밝기, mote: 떠다니는 것 [모양, 색, 크기, 초당 개수, 떨어지는 속도] */
const LIST = {
  hanok: { theme: 'east', name: '기와 마을', light: '#ffe2bd', sky: '#dfe6ee', k: 1, mote: [4, ['#c98a3a', '#a9652c', '#8f9a4a'], .2, 1, -.5] },
  sakura: { theme: 'east', name: '벚꽃 수로', light: '#ffd9c4', sky: '#c4c0ea', k: .9, mote: [2, ['#e2aebf', '#eccbd4', '#cf8ea3'], .18, 2.4, -.5] },
  paris: { theme: 'west', name: '개선 대로', light: '#ffdcae', sky: '#dcdfe8', k: .95, mote: [4, ['#d9a441', '#b9792c'], .17, 1, -.5] },
  fleet: { theme: 'west', name: '함대 정박지', light: '#fff1d8', sky: '#cfe2ee', k: 1, mote: [0, ['#8fb0c0'], .1, 1, .02] },
  azure: { theme: 'sand', name: '푸른 타일 궁전', light: '#ffe8c4', sky: '#d6e2ee', k: 1, mote: [0, ['#c9b48a'], .08, 1.4, .03] },
  apadana: { theme: 'sand', name: '만 기둥 대전', light: '#d8dcff', sky: '#a9aede', k: .85, mote: [1, ['#ffb24a', '#ff8428'], .09, 3, .35] },
};
/** SUN: 구운 그림의 해가 있는 쪽(tools/bake/bake.py와 같다). 카드 그림자가 같은 쪽으로 진다 */
const A = globalThis.Arena = { LIST, ids: Object.keys(LIST), SUN: [-.55, .72, -.42] }, got = {};
/** 구운 그림. what: board 위에서 본 판, vista 낮은 자리에서 본 풍경. 파일에서 바로 열어도 읽히도록 그림을 스크립트에 담아 두고 쓸 때 하나씩 부른다 */
A.src = (id, what) => what === 'mask' ? A.src(id, 'board').then(() => A.pic[id + '_mask']) : got[id + what] ??= new Promise((ok, no) => { const n = document.createElement('script'); n.src = `assets/arena/${id}_${what}.js`; n.onload = () => { n.remove(); ok(A.pic[id + '_' + what]); }; n.onerror = () => { n.remove(); delete got[id + what]; no(new Error('전장 그림을 읽지 못했어요: ' + id)); }; document.head.append(n); });
A.pic = {};
A.image = async (id, what) => { const im = new Image(); im.src = await A.src(id, what); await im.decode(); return im; };
/** 메뉴에서 보여 줄 덱의 전장. 같은 영웅이면 늘 같은 곳이다 */
A.home = (theme, heroes) => A.pick(theme ?? 'west', [...heroes.join()].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7));
/** 덱 테마의 전장 두 곳 가운데 하나 */
A.pick = (theme, seed) => { const L = A.ids.filter(k => LIST[k].theme === theme); let x = (seed ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return L[((x ^ x >>> 15) >>> 0) % L.length] ?? A.ids[0]; };
}
