// Visual-novel busts (assets/portraits/<id>/<expression>.webp, cut by tools/portraits.py).
// Each entry lists its expressions, how the scenario's tags map onto them, and which
// face to use in battle moments. Characters without art keep their pixel silhouette.

/** @type {Record<string, {name:string, expressions:string[], base:string, tags:Record<string,string>, battle:Record<string,string>}>} */
export const PORTRAITS = {
  protagonist: {
    name: '아서',
    expressions: ['neutral', 'nervous', 'serious', 'surprised', 'sad', 'angry'],
    base: 'neutral',
    tags: { 긴장: 'nervous', 불안: 'nervous', 당황: 'nervous', 진지: 'serious', 결의: 'serious', 놀람: 'surprised', 충격: 'surprised', 슬픔: 'sad', 힘없음: 'sad', 시무룩: 'sad', 분노: 'angry' },
    battle: { idle: 'serious', attack: 'angry', hurt: 'nervous', shaken: 'nervous', win: 'neutral', ult: 'angry' },
  },
  merlin: {
    name: '멀린',
    expressions: ['smile', 'neutral', 'cold'],
    base: 'neutral',
    tags: { 미소: 'smile', 밝음: 'smile', 웃음: 'smile', 멋쩍음: 'neutral', 진지: 'cold', 분노: 'cold', 냉담: 'cold' },
    battle: { idle: 'smile', attack: 'cold', hurt: 'neutral', shaken: 'cold', win: 'smile', ult: 'smile' },
  },
  galahad: {
    name: '갤러해드',
    expressions: ['neutral', 'gaze', 'smile', 'weary', 'worried', 'resolute'],
    base: 'neutral',
    tags: { 놀람: 'worried', 미소: 'smile', 웃음: 'smile', 응시: 'gaze', 피곤: 'weary', 한숨: 'weary', 걱정: 'worried', 충격: 'worried', 고민: 'worried', 당황: 'worried', 진지: 'resolute', 결의: 'resolute' },
    battle: { idle: 'resolute', attack: 'resolute', hurt: 'worried', shaken: 'weary', win: 'smile', ult: 'gaze' },
  },
  lancelot: {
    name: '랜슬롯',
    expressions: ['neutral', 'stern', 'unimpressed', 'frown', 'angry', 'smile'],
    base: 'neutral',
    tags: { 놀람: 'stern', 진지: 'stern', 무심: 'unimpressed', 시큰둥: 'unimpressed', 불만: 'frown', 짜증: 'frown', 분노: 'angry', 미소: 'smile', 웃음: 'smile' },
    battle: { idle: 'stern', attack: 'angry', hurt: 'frown', shaken: 'frown', win: 'smile', ult: 'angry' },
  },
  gawain: {
    name: '가웨인',
    expressions: ['smile', 'laugh', 'serious', 'prayer', 'troubled', 'confident'],
    base: 'smile',
    tags: { 놀람: 'troubled', 충격: 'troubled', 미소: 'smile', 웃음: 'laugh', 밝음: 'laugh', 진지: 'serious', 기도: 'prayer', 경건: 'prayer', 걱정: 'troubled', 곤란: 'troubled', 자신감: 'confident', 결의: 'serious' },
    battle: { idle: 'confident', attack: 'serious', hurt: 'troubled', shaken: 'troubled', win: 'laugh', ult: 'prayer' },
  },
  gareth: {
    name: '가레스',
    expressions: ['grin', 'excited', 'surprised', 'laugh', 'chatter', 'pout'],
    base: 'chatter',
    tags: { 결의: 'grin', 웃음: 'laugh', 미소: 'grin', 신남: 'excited', 흥분: 'excited', 놀람: 'surprised', 당황: 'surprised', 수다: 'chatter', 시무룩: 'pout', 삐침: 'pout', 분노: 'pout', 충격: 'surprised', 긴장: 'surprised' },
    battle: { idle: 'grin', attack: 'excited', hurt: 'surprised', shaken: 'pout', win: 'laugh', ult: 'excited' },
  },
  mordred: {
    name: '모드레드',
    expressions: ['neutral', 'sidelong', 'surprised', 'flustered', 'gloomy', 'smile'],
    base: 'sidelong',
    tags: { 진지: 'gloomy', 낯가림: 'sidelong', 외면: 'sidelong', 놀람: 'surprised', 당황: 'flustered', 부끄러움: 'flustered', 우울: 'gloomy', 시무룩: 'gloomy', 미소: 'smile' },
    battle: { idle: 'neutral', attack: 'neutral', hurt: 'flustered', shaken: 'gloomy', win: 'smile', ult: 'neutral' },
  },
  namo: {
    name: '나모',
    expressions: ['smile', 'awkward', 'serious', 'laugh', 'surprised', 'troubled'],
    base: 'smile',
    tags: { 미소: 'smile', 밝음: 'laugh', 웃음: 'laugh', '작게 웃음': 'smile', 멋쩍음: 'awkward', 헛기침: 'awkward', 진지: 'serious', 당황: 'surprised', 불안: 'surprised', 시무룩: 'troubled', 고민: 'troubled', 걱정: 'troubled', 힘없음: 'troubled' },
    battle: { idle: 'serious', attack: 'serious', hurt: 'surprised', shaken: 'troubled', win: 'smile', ult: 'laugh' },
  },
  urban: {
    name: '어반',
    expressions: ['frown', 'neutral', 'weary'],
    base: 'neutral',
    tags: { 진지: 'neutral', 놀람: 'neutral', 당황: 'frown', 분노: 'frown', 짜증: 'frown', 피곤: 'weary', 한숨: 'weary', 시무룩: 'weary' },
    battle: { idle: 'neutral', attack: 'frown', hurt: 'weary', shaken: 'weary', win: 'neutral', ult: 'frown' },
  },
  najo: {
    name: '나 조원',
    expressions: ['grin', 'smirk', 'annoyed', 'laugh', 'glare', 'worried'],
    base: 'grin',
    tags: { 웃음: 'laugh', 미소: 'smirk', 장난: 'smirk', 투덜: 'annoyed', 짜증: 'annoyed', 진지: 'glare', 의아: 'worried', 걱정: 'worried', 충격: 'worried', 분노: 'glare', 시무룩: 'worried', 힘없음: 'worried' },
    battle: { idle: 'grin', attack: 'glare', hurt: 'worried', shaken: 'worried', win: 'laugh', ult: 'glare' },
  },
};

/** Speaker name in the scenario → portrait id. */
export const PORTRAIT_BY_NAME = { ...Object.fromEntries(Object.entries(PORTRAITS).map(([id, p]) => [p.name, id])), '당신': 'protagonist' };

/** Tags that also fade the bust (a dying or drained character). */
export const FADING_TAGS = new Set(['힘없음']);

/**
 * Picks the expression for a scenario tag. Unknown or empty tags keep `fallback`.
 * @param {string} id portrait id
 * @param {string|null} tag scenario tag, e.g. "피곤"
 * @param {string} [fallback] expression to keep when the tag says nothing
 */
export function expressionFor(id, tag, fallback) {
  const p = PORTRAITS[id];
  if (!p) return null;
  if (tag && p.expressions.includes(tag)) return tag;
  if (tag && p.tags[tag]) return p.tags[tag];
  return fallback || p.base;
}

const images = new Map();

/**
 * Returns the loaded image for a bust, or null while it loads (callers draw a silhouette meanwhile).
 * @param {string} id
 * @param {string} expr
 */
export function portraitImage(id, expr) {
  const key = `${id}/${expr}`;
  let rec = images.get(key);
  if (!rec) {
    rec = { img: new Image(), ok: false, dark: null };
    rec.img.onload = () => { rec.ok = true; };
    rec.img.src = `portraits/${key}.webp`;
    images.set(key, rec);
  }
  return rec.ok ? rec : null;
}

/** Starts loading every bust so expression swaps never flash. */
export function preloadPortraits() {
  for (const [id, p] of Object.entries(PORTRAITS)) for (const e of p.expressions) portraitImage(id, e);
}

/**
 * Draws a bust with its bottom-centre at (x, bottom).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{dim?:boolean, fade?:boolean, alpha?:number, height?:number}} [opt]
 * @returns {boolean} false when the image is not loaded yet
 */
export function drawPortrait(ctx, id, expr, x, bottom, opt = {}) {
  const rec = portraitImage(id, expr);
  if (!rec) return false;
  const h = opt.height || 240;
  const w = (rec.img.width / rec.img.height) * h;
  let src = rec.img;
  if (opt.dim || opt.fade) {
    if (!rec.dark) rec.dark = {};
    const k = opt.fade ? 'fade' : 'dim';
    if (!rec.dark[k]) {
      const c = document.createElement('canvas');
      c.width = rec.img.width; c.height = rec.img.height;
      const g = c.getContext('2d');
      g.drawImage(rec.img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = opt.fade ? 'rgba(40,30,40,0.55)' : 'rgba(5,4,8,0.58)';
      g.fillRect(0, 0, c.width, c.height);
      rec.dark[k] = c;
    }
    src = rec.dark[k];
  }
  ctx.save();
  ctx.globalAlpha *= opt.alpha ?? 1;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, Math.round(x - w / 2), Math.round(bottom - h), Math.round(w), Math.round(h));
  ctx.restore();
  return true;
}
