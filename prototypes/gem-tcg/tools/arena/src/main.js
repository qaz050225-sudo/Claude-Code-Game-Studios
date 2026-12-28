// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
import { bake, tableCam, T } from './lib.js';
import hanok from './hanok.js'; import sakura from './sakura.js'; import paris from './paris.js'; import fleet from './fleet.js'; import azure from './azure.js'; import apadana from './apadana.js';
const S = { hanok, sakura, paris, fleet, azure, apadana };
window.run = async a => { const s = await S[a.name](), pano = a.view === 'pano'; T.DefaultLoadingManager.onError = u => console.log('못 읽음', u); await new Promise(k => setTimeout(k, 1500)); const c = pano ? { w: 2400, h: 1350, ...s.pano } : tableCam(); return bake(s.w, { ...s.light, lamps: s.lamps, pano, name: a.name + (pano ? '_pano' : ''), scale: a.scale, nsky: a.sky, suns: a.suns, persp: c, ...(pano ? s.panoLight : {}) }); };
