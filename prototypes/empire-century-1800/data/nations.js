// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 1800년의 국가들. cap: 수도 [경도, 위도] · eff: 행정·징병 효율 · res: 연구 속도 · pers: 역사적 성향
// (agg 호전형 · bld 내정형 · stb 안정형 · dip 외교형) · law: conscription 징병제 | volunteer 모병제
// flag: 코드로 그리는 단순한 기 (v3 세로 삼색 · h3 가로 삼색 · cross 십자 · plain 단색+문장 · h2 가로 이색)
// dormant: 처음엔 없고 사건으로 생겨나는 나라.
(function () {
const N = [
  // ---- 유럽 ----
  { id: 'FRA', name: '프랑스', color: '#7f9fe0', cap: [2.35, 48.85], eff: 1.0, res: 1.0, pers: 'agg', law: 'conscription', parliament: true, prestige: 60, flag: { t: 'v3', c: ['#2b4a9c', '#f2efe6', '#c23a33'] } },
  { id: 'GBR', name: '영국', color: '#e07a72', cap: [-0.12, 51.5], eff: 1.05, res: 1.05, pers: 'dip', law: 'volunteer', parliament: true, prestige: 70, flag: { t: 'cross', c: ['#2b3f86', '#c23a33', '#f2efe6'] } },
  { id: 'ESP', name: '에스파냐', color: '#e9cf72', cap: [-3.7, 40.4], eff: 0.75, res: 0.75, pers: 'stb', law: 'volunteer', parliament: false, prestige: 35, flag: { t: 'h3', c: ['#b8322c', '#e8c34a', '#b8322c'] } },
  { id: 'POR', name: '포르투갈', color: '#6fae74', cap: [-9.14, 38.72], eff: 0.75, res: 0.75, pers: 'stb', law: 'volunteer', parliament: false, prestige: 20, flag: { t: 'h2', c: ['#f2efe6', '#2b4a9c'] } },
  { id: 'AUS', name: '오스트리아', color: '#f1efe4', cap: [16.37, 48.2], eff: 0.9, res: 0.9, pers: 'stb', law: 'conscription', parliament: false, prestige: 50, flag: { t: 'h2', c: ['#1c1c1c', '#e8c34a'] } },
  { id: 'PRU', name: '프로이센', color: '#8394a6', cap: [13.4, 52.52], eff: 1.0, res: 0.95, pers: 'agg', law: 'conscription', parliament: false, prestige: 40, flag: { t: 'h2', c: ['#1c1c1c', '#f2efe6'] } },
  { id: 'RUS', name: '러시아', color: '#86b56e', cap: [30.3, 59.94], eff: 0.6, res: 0.6, pers: 'agg', law: 'conscription', parliament: false, prestige: 50, flag: { t: 'h3', c: ['#f2efe6', '#2b4a9c', '#c23a33'] } },
  { id: 'OTT', name: '오스만 제국', color: '#c6dcae', cap: [28.97, 41.0], eff: 0.5, res: 0.5, pers: 'stb', law: 'conscription', parliament: false, prestige: 35, flag: { t: 'plain', c: ['#b8322c', '#f2efe6'] } },
  { id: 'SWE', name: '스웨덴', color: '#5b86c4', cap: [18.07, 59.33], eff: 0.9, res: 0.9, pers: 'stb', law: 'conscription', parliament: true, prestige: 20, flag: { t: 'cross', c: ['#2b5aa0', '#e8c34a', '#e8c34a'] } },
  { id: 'DEN', name: '덴마크-노르웨이', color: '#d29a9a', cap: [12.57, 55.68], eff: 0.9, res: 0.9, pers: 'stb', law: 'conscription', parliament: false, prestige: 15, flag: { t: 'cross', c: ['#c23a33', '#f2efe6', '#f2efe6'] } },
  { id: 'NED', name: '네덜란드', color: '#eba35a', cap: [4.9, 52.37], eff: 0.95, res: 0.95, pers: 'dip', law: 'volunteer', parliament: true, prestige: 20, flag: { t: 'h3', c: ['#c23a33', '#f2efe6', '#2b4a9c'] } },
  { id: 'SUI', name: '스위스', color: '#c4616e', cap: [7.45, 46.95], eff: 0.9, res: 0.9, pers: 'stb', law: 'conscription', parliament: true, prestige: 8, flag: { t: 'plain', c: ['#c23a33', '#f2efe6'] } },
  { id: 'BAV', name: '바이에른', color: '#9cc3e6', cap: [11.58, 48.14], eff: 0.85, res: 0.85, pers: 'bld', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'h2', c: ['#f2efe6', '#4a86c8'] } },
  { id: 'SAX', name: '작센', color: '#98c995', cap: [13.74, 51.05], eff: 0.85, res: 0.9, pers: 'bld', law: 'conscription', parliament: false, prestige: 8, flag: { t: 'h2', c: ['#f2efe6', '#3f8a46'] } },
  { id: 'HAN', name: '하노버', color: '#dcbc78', cap: [9.73, 52.37], eff: 0.85, res: 0.85, pers: 'dip', law: 'volunteer', parliament: false, prestige: 8, flag: { t: 'h2', c: ['#e8c34a', '#f2efe6'] } },
  { id: 'WUR', name: '뷔르템베르크', color: '#d79bb8', cap: [9.18, 48.78], eff: 0.85, res: 0.85, pers: 'bld', law: 'conscription', parliament: false, prestige: 6, flag: { t: 'h2', c: ['#1c1c1c', '#c23a33'] } },
  { id: 'BAD', name: '바덴', color: '#e3d3a0', cap: [8.4, 49.0], eff: 0.85, res: 0.85, pers: 'bld', law: 'conscription', parliament: false, prestige: 5, flag: { t: 'h3', c: ['#c23a33', '#e8c34a', '#c23a33'] } },
  { id: 'HES', name: '헤센', color: '#ad9fd6', cap: [9.5, 51.3], eff: 0.85, res: 0.85, pers: 'bld', law: 'conscription', parliament: false, prestige: 5, flag: { t: 'h2', c: ['#c23a33', '#f2efe6'] } },
  { id: 'SAR', name: '사르데냐', color: '#77b0aa', cap: [7.68, 45.07], eff: 0.8, res: 0.8, pers: 'stb', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#2b4a9c', '#f2efe6'] } },
  { id: 'CIS', name: '치살피나', color: '#a7c8ec', cap: [9.19, 45.46], eff: 0.85, res: 0.85, pers: 'dip', law: 'conscription', parliament: true, prestige: 6, flag: { t: 'v3', c: ['#3f8a46', '#f2efe6', '#c23a33'] } },
  { id: 'TUS', name: '토스카나', color: '#bb95d6', cap: [11.25, 43.77], eff: 0.8, res: 0.85, pers: 'bld', law: 'volunteer', parliament: false, prestige: 5, flag: { t: 'h3', c: ['#c23a33', '#f2efe6', '#c23a33'] } },
  { id: 'PAP', name: '교황령', color: '#f3e4a8', cap: [12.48, 41.9], eff: 0.6, res: 0.7, pers: 'stb', law: 'volunteer', parliament: false, prestige: 15, flag: { t: 'v3', c: ['#e8c34a', '#f2efe6', '#f2efe6'] } },
  { id: 'NAP', name: '나폴리', color: '#e6a982', cap: [14.27, 40.85], eff: 0.6, res: 0.65, pers: 'stb', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#f2efe6', '#c23a33'] } },
  // ---- 아프리카·서아시아 ----
  { id: 'MOR', name: '모로코', color: '#cc8462', cap: [-5.0, 34.03], eff: 0.4, res: 0.35, pers: 'stb', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#b8322c', '#3f8a46'] } },
  { id: 'ALG', name: '알제', color: '#dcc092', cap: [3.06, 36.75], eff: 0.4, res: 0.35, pers: 'agg', law: 'conscription', parliament: false, prestige: 6, flag: { t: 'h3', c: ['#c23a33', '#e8c34a', '#3f8a46'] } },
  { id: 'TUN', name: '튀니스', color: '#e7a6a6', cap: [10.18, 36.8], eff: 0.4, res: 0.35, pers: 'stb', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#c23a33', '#f2efe6'] } },
  { id: 'TRI', name: '트리폴리타니아', color: '#ccc48f', cap: [13.19, 32.89], eff: 0.35, res: 0.3, pers: 'agg', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'h3', c: ['#c23a33', '#3f8a46', '#c23a33'] } },
  { id: 'ETH', name: '에티오피아', color: '#94ad70', cap: [37.47, 12.6], eff: 0.3, res: 0.3, pers: 'stb', law: 'conscription', parliament: false, prestige: 8, flag: { t: 'h3', c: ['#3f8a46', '#e8c34a', '#c23a33'] } },
  { id: 'FUN', name: '센나르', color: '#c9a971', cap: [33.6, 13.55], eff: 0.25, res: 0.25, pers: 'stb', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'plain', c: ['#3f8a46', '#e8c34a'] } },
  { id: 'DAR', name: '다르푸르', color: '#ad8a62', cap: [24.9, 13.6], eff: 0.25, res: 0.25, pers: 'agg', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'plain', c: ['#7a4a2a', '#e8c34a'] } },
  { id: 'BOR', name: '보르누', color: '#b88f6e', cap: [13.6, 12.6], eff: 0.25, res: 0.25, pers: 'stb', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#3f8a46', '#f2efe6'] } },
  { id: 'OYO', name: '오요', color: '#c98670', cap: [4.2, 8.6], eff: 0.25, res: 0.25, pers: 'agg', law: 'conscription', parliament: false, prestige: 5, flag: { t: 'h2', c: ['#c23a33', '#3f8a46'] } },
  { id: 'ASH', name: '아샨티', color: '#dba852', cap: [-1.6, 6.7], eff: 0.3, res: 0.25, pers: 'agg', law: 'conscription', parliament: false, prestige: 5, flag: { t: 'h3', c: ['#e8c34a', '#3f8a46', '#1c1c1c'] } },
  { id: 'DAH', name: '다호메이', color: '#a5765f', cap: [2.0, 7.2], eff: 0.3, res: 0.25, pers: 'agg', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#e8c34a', '#c23a33'] } },
  { id: 'SEG', name: '세구', color: '#bc9f6e', cap: [-6.27, 13.45], eff: 0.25, res: 0.25, pers: 'agg', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#c9a04a', '#1c1c1c'] } },
  { id: 'KON', name: '콩고', color: '#a084a0', cap: [14.2, -6.0], eff: 0.2, res: 0.2, pers: 'stb', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'plain', c: ['#c23a33', '#e8c34a'] } },
  { id: 'LUN', name: '룬다', color: '#ae8f60', cap: [22.5, -8.5], eff: 0.2, res: 0.2, pers: 'stb', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'plain', c: ['#7a4a2a', '#f2efe6'] } },
  { id: 'BUG', name: '부간다', color: '#80a77f', cap: [32.58, 0.32], eff: 0.25, res: 0.2, pers: 'bld', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'h3', c: ['#2b4a9c', '#e8c34a', '#2b4a9c'] } },
  { id: 'MER', name: '메리나', color: '#cc8fa0', cap: [47.5, -18.9], eff: 0.3, res: 0.25, pers: 'agg', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'h2', c: ['#f2efe6', '#c23a33'] } },
  { id: 'OMA', name: '오만', color: '#b8665e', cap: [58.4, 23.6], eff: 0.35, res: 0.3, pers: 'dip', law: 'volunteer', parliament: false, prestige: 8, flag: { t: 'plain', c: ['#c23a33', '#f2efe6'] } },
  { id: 'SAU', name: '사우드', color: '#d2dca4', cap: [46.57, 24.73], eff: 0.3, res: 0.25, pers: 'agg', law: 'conscription', parliament: false, prestige: 6, flag: { t: 'plain', c: ['#3f8a46', '#f2efe6'] } },
  { id: 'YEM', name: '예멘', color: '#ada57e', cap: [44.2, 15.35], eff: 0.3, res: 0.25, pers: 'stb', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#c23a33', '#f2efe6'] } },
  { id: 'PER', name: '페르시아', color: '#eeac92', cap: [51.4, 35.7], eff: 0.45, res: 0.4, pers: 'agg', law: 'conscription', parliament: false, prestige: 20, flag: { t: 'h3', c: ['#3f8a46', '#f2efe6', '#c23a33'] } },
  { id: 'AFG', name: '두라니', color: '#cdb87e', cap: [69.17, 34.53], eff: 0.35, res: 0.3, pers: 'agg', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#1c1c1c', '#f2efe6'] } },
  { id: 'BUK', name: '부하라', color: '#dbc77e', cap: [64.42, 39.77], eff: 0.35, res: 0.3, pers: 'stb', law: 'conscription', parliament: false, prestige: 6, flag: { t: 'plain', c: ['#3f8a46', '#e8c34a'] } },
  { id: 'KHI', name: '히바', color: '#cbab7e', cap: [60.36, 41.38], eff: 0.3, res: 0.3, pers: 'agg', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#c23a33', '#e8c34a'] } },
  { id: 'KOK', name: '코칸트', color: '#bda585', cap: [70.94, 40.53], eff: 0.3, res: 0.3, pers: 'agg', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#2b4a9c', '#e8c34a'] } },
  { id: 'KAZ', name: '카자흐', color: '#cfc199', cap: [68.0, 47.0], eff: 0.2, res: 0.2, pers: 'stb', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#4a86c8', '#e8c34a'] } },
  // ---- 남·동아시아 ----
  { id: 'SIK', name: '시크', color: '#e3b566', cap: [74.34, 31.55], eff: 0.45, res: 0.35, pers: 'agg', law: 'conscription', parliament: false, prestige: 8, flag: { t: 'plain', c: ['#e8a03a', '#2b4a9c'] } },
  { id: 'MAR', name: '마라타', color: '#f0a64a', cap: [73.85, 18.52], eff: 0.35, res: 0.3, pers: 'agg', law: 'conscription', parliament: false, prestige: 20, flag: { t: 'plain', c: ['#e8803a', '#e8c34a'] } },
  { id: 'HYD', name: '하이데라바드', color: '#74a891', cap: [78.47, 17.38], eff: 0.35, res: 0.3, pers: 'stb', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#e8c34a', '#3f8a46'] } },
  { id: 'AWA', name: '아와드', color: '#a8c87a', cap: [80.95, 26.85], eff: 0.35, res: 0.3, pers: 'bld', law: 'conscription', parliament: false, prestige: 6, flag: { t: 'plain', c: ['#3f8a46', '#e8c34a'] } },
  { id: 'NEP', name: '네팔', color: '#c66870', cap: [85.32, 27.7], eff: 0.35, res: 0.3, pers: 'agg', law: 'conscription', parliament: false, prestige: 5, flag: { t: 'plain', c: ['#c23a33', '#2b4a9c'] } },
  { id: 'BUR', name: '버마', color: '#dba876', cap: [96.05, 21.9], eff: 0.35, res: 0.3, pers: 'agg', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#e8c34a', '#c23a33'] } },
  { id: 'SIA', name: '시암', color: '#d9b8d9', cap: [100.5, 13.75], eff: 0.4, res: 0.35, pers: 'stb', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#c23a33', '#f2efe6'] } },
  { id: 'VIE', name: '대월', color: '#e9d478', cap: [107.58, 16.46], eff: 0.4, res: 0.35, pers: 'agg', law: 'conscription', parliament: false, prestige: 10, flag: { t: 'plain', c: ['#e8c34a', '#c23a33'] } },
  { id: 'CHN', name: '청', color: '#f1da96', cap: [116.4, 39.9], eff: 0.22, res: 0.4, pers: 'stb', law: 'conscription', parliament: false, prestige: 55, flag: { t: 'plain', c: ['#e8c34a', '#2b4a9c'] } },
  { id: 'KOR', name: '조선', color: '#a6cbe2', cap: [126.98, 37.57], eff: 0.45, res: 0.45, pers: 'stb', law: 'conscription', parliament: false, prestige: 12, flag: { t: 'plain', c: ['#f2efe6', '#2b4a9c'] } },
  { id: 'JAP', name: '일본', color: '#e3a6a0', cap: [139.69, 35.69], eff: 0.6, res: 0.5, pers: 'stb', law: 'conscription', parliament: false, prestige: 20, flag: { t: 'plain', c: ['#f2efe6', '#c23a33'] } },
  { id: 'ACE', name: '아체', color: '#90a870', cap: [95.3, 5.55], eff: 0.3, res: 0.25, pers: 'stb', law: 'conscription', parliament: false, prestige: 4, flag: { t: 'plain', c: ['#c23a33', '#1c1c1c'] } },
  { id: 'HAW', name: '하와이', color: '#78b8a8', cap: [-157.8, 21.3], eff: 0.3, res: 0.3, pers: 'bld', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'h3', c: ['#f2efe6', '#c23a33', '#2b4a9c'] } },
  // ---- 아메리카 ----
  { id: 'USA', name: '미국', color: '#97b6d8', cap: [-77.04, 38.9], eff: 0.9, res: 0.9, pers: 'dip', law: 'volunteer', parliament: true, prestige: 15, flag: { t: 'h3', c: ['#c23a33', '#f2efe6', '#2b3f86'] } },
  { id: 'COM', name: '코만치', color: '#bf9070', cap: [-101.0, 33.0], eff: 0.15, res: 0.15, pers: 'agg', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'plain', c: ['#7a4a2a', '#e8c34a'] } },
  { id: 'LAK', name: '라코타', color: '#a88470', cap: [-101.0, 44.0], eff: 0.15, res: 0.15, pers: 'agg', law: 'conscription', parliament: false, prestige: 3, flag: { t: 'plain', c: ['#7a4a2a', '#f2efe6'] } },
  // ---- 사건으로 생겨나는 나라 ----
  { id: 'MEX', name: '멕시코', color: '#a3c48a', cap: [-99.13, 19.43], eff: 0.45, res: 0.4, pers: 'stb', law: 'conscription', parliament: true, prestige: 10, dormant: true, flag: { t: 'v3', c: ['#3f8a46', '#f2efe6', '#c23a33'] } },
  { id: 'GCO', name: '그란콜롬비아', color: '#e6c86e', cap: [-74.07, 4.71], eff: 0.4, res: 0.4, pers: 'stb', law: 'conscription', parliament: true, prestige: 8, dormant: true, flag: { t: 'h3', c: ['#e8c34a', '#2b4a9c', '#c23a33'] } },
  { id: 'ARG', name: '리오데라플라타', color: '#9cc6e6', cap: [-58.38, -34.6], eff: 0.45, res: 0.4, pers: 'stb', law: 'conscription', parliament: true, prestige: 8, dormant: true, flag: { t: 'h3', c: ['#7ab0e0', '#f2efe6', '#7ab0e0'] } },
  { id: 'CHL', name: '칠레', color: '#d77f84', cap: [-70.65, -33.45], eff: 0.45, res: 0.4, pers: 'stb', law: 'conscription', parliament: true, prestige: 6, dormant: true, flag: { t: 'h2', c: ['#f2efe6', '#c23a33'] } },
  { id: 'PEU', name: '페루', color: '#d6a2b4', cap: [-77.04, -12.05], eff: 0.4, res: 0.35, pers: 'stb', law: 'conscription', parliament: true, prestige: 6, dormant: true, flag: { t: 'v3', c: ['#c23a33', '#f2efe6', '#c23a33'] } },
  { id: 'BRA', name: '브라질', color: '#7fbf7f', cap: [-43.2, -22.9], eff: 0.45, res: 0.4, pers: 'stb', law: 'conscription', parliament: true, prestige: 12, dormant: true, flag: { t: 'plain', c: ['#3f8a46', '#e8c34a'] } },
  { id: 'HAI', name: '아이티', color: '#8a7fc0', cap: [-72.33, 18.54], eff: 0.35, res: 0.3, pers: 'stb', law: 'conscription', parliament: false, prestige: 5, dormant: true, flag: { t: 'h2', c: ['#2b4a9c', '#c23a33'] } },
  { id: 'GRE', name: '그리스', color: '#8fb4e6', cap: [23.73, 37.98], eff: 0.6, res: 0.6, pers: 'stb', law: 'conscription', parliament: true, prestige: 8, dormant: true, flag: { t: 'cross', c: ['#2b5aa0', '#f2efe6', '#f2efe6'] } },
  { id: 'EGY', name: '이집트', color: '#e3c78a', cap: [31.24, 30.04], eff: 0.5, res: 0.45, pers: 'agg', law: 'conscription', parliament: false, prestige: 12, dormant: true, flag: { t: 'plain', c: ['#c23a33', '#f2efe6'] } },
  { id: 'SRB', name: '세르비아', color: '#c8737a', cap: [20.46, 44.8], eff: 0.6, res: 0.55, pers: 'agg', law: 'conscription', parliament: true, prestige: 6, dormant: true, flag: { t: 'h3', c: ['#c23a33', '#2b4a9c', '#f2efe6'] } },
  { id: 'ROM', name: '루마니아', color: '#e8d27a', cap: [26.1, 44.43], eff: 0.6, res: 0.55, pers: 'stb', law: 'conscription', parliament: true, prestige: 6, dormant: true, flag: { t: 'v3', c: ['#2b4a9c', '#e8c34a', '#c23a33'] } },
  { id: 'BUL', name: '불가리아', color: '#9cc490', cap: [23.32, 42.7], eff: 0.6, res: 0.55, pers: 'agg', law: 'conscription', parliament: true, prestige: 6, dormant: true, flag: { t: 'h3', c: ['#f2efe6', '#3f8a46', '#c23a33'] } },
  { id: 'CSA', name: '남부 연합', color: '#b7a2a2', cap: [-77.43, 37.54], eff: 0.8, res: 0.8, pers: 'agg', law: 'conscription', parliament: true, prestige: 8, dormant: true, flag: { t: 'h3', c: ['#c23a33', '#f2efe6', '#c23a33'] } },
];
const api = { list: N };
if (typeof window !== 'undefined') window.NATIONS = api;
if (typeof module !== 'undefined') module.exports = api;
})();
