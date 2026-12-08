// 색 구분 보조 (impeccable, the project's ui-code rule): colours that stay apart for red-green
// colour vision. Off, the game keeps its own amber, blue and red. On, the card kinds move to
// the Okabe-Ito set (orange, sky, reddish purple) and heal/hurt to sky blue against vermilion,
// pairs that stay distinct under protan and deutan vision. Shape always carries meaning too:
// buff and debuff chips carry a drawn arrow, damage a minus, healing a plus.
import { PAL } from '../art/palette.js';
import { KIND_COLOR, clearFaceCache } from './card-face.js';

const HOUSE = {
  kinds: { skill: PAL.amber, scroll: PAL.gear, ult: PAL.bloodHi },
  role: { heal: '#7fd68a', hurt: PAL.bloodHi, allyHp: '#7fd68a', buff: '#3c6a88', debuff: '#7a2a24' },
};
const AID = {
  kinds: { skill: '#e69f00', scroll: '#56b4e9', ult: '#cc79a7' },
  role: { heal: '#56b4e9', hurt: '#d55e00', allyHp: '#56b4e9', buff: '#3d7fb0', debuff: '#b05a1a' },
};

/** Colours by meaning, read at draw time: heal and hurt floats, ally HP, chip borders. */
export const ROLE = { ...HOUSE.role };

/** Turns colour aid on or off: moves KIND_COLOR and ROLE, and repaints cached card faces. */
export function setColorAid(on) {
  const set = on ? AID : HOUSE;
  Object.assign(KIND_COLOR, set.kinds);
  Object.assign(ROLE, set.role);
  clearFaceCache();
}

// Machado, Oliveira and Fernandes (2009), severity 1.0, applied to linear RGB
const MATRIX = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
const toLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toSrgb = (v) => { v = Math.max(0, Math.min(1, v)); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); };

/**
 * How an sRGB colour looks with protan or deutan colour vision (for tests and tuning).
 * @param {number[]} rgb 0..255
 * @param {'protan'|'deutan'} type
 * @returns {number[]} 0..255
 */
export function simulate(rgb, type) {
  const l = rgb.map(toLin);
  return MATRIX[type].map((row) => toSrgb(row[0] * l[0] + row[1] * l[1] + row[2] * l[2]));
}
