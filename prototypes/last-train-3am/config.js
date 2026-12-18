// PROTOTYPE - NOT FOR PRODUCTION
// Question: 주사위 풀 배정 + 승객 시너지 + 정신력 왜곡만으로 20역 한 구간이 끝까지 재미있는가?
// Date: 2026-12-18
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- Combat ----
  turn_limit: { value: 5, min: 2, max: 10, step: 1 },          // turns per fight before overtime
  overtime_sanity: { value: 4, min: 0, max: 12, step: 1 },     // sanity lost each turn past the limit
  fast_win_turns: { value: 3, min: 1, max: 8, step: 1 },       // win within this many turns: boss comes 1 station sooner
  hero_dice: { value: 2, min: 1, max: 4, step: 1 },            // dice the protagonist throws each turn
  enemy_hp_mult: { value: 1, min: 0.5, max: 2, step: 0.05 },   // every enemy's health
  enemy_growth: { value: 0.035, min: 0, max: 0.1, step: 0.005 }, // enemy health per station travelled
  enemy_dmg_step: { value: 6, min: 2, max: 20, step: 1 },      // every N stations, enemy dice +1
  elite_station: { value: 8, min: 4, max: 14, step: 1 },       // the first elite stands on this station

  // ---- The boss ----
  boss_station: { value: 20, min: 10, max: 26, step: 1 },      // where the boss waits before any choice moves it
  boss_min_station: { value: 11, min: 6, max: 20, step: 1 },   // it never comes sooner than this
  boss_max_station: { value: 26, min: 20, max: 26, step: 1 },  // the map's last station
  boss_scale: { value: 0.06, min: 0, max: 0.15, step: 0.01 },  // boss strength per station past boss_min_station

  // ---- Sanity ----
  sanity_uneasy: { value: 0.5, min: 0.2, max: 0.8, step: 0.05 },  // below this share: dice -1, choices start to warp
  sanity_panic: { value: 0.25, min: 0.05, max: 0.5, step: 0.05 }, // below this share: another dice -1
  distort_max: { value: 0.8, min: 0, max: 0.95, step: 0.05 },      // at 0 sanity, gains shrink by this share and losses grow by it

  // ---- Map and travel ----
  map_reveal: { value: 3, min: 1, max: 8, step: 1 },           // stations ahead whose type you can read
  rest_heal: { value: 0.3, min: 0.1, max: 0.6, step: 0.05 },   // share of max health a rest restores
  start_tickets: { value: 1, min: 0, max: 5, step: 1 },
  ticket_drop: { value: 0.3, min: 0, max: 1, step: 0.05 },     // chance a won fight drops a ticket
  transfer_good: { value: 0.55, min: 0, max: 1, step: 0.05 },  // base chance a transfer line is a good one

  // ---- Rewards: rarity weights ----
  w_common: { value: 55, min: 0, max: 100, step: 1 },
  w_rare: { value: 27, min: 0, max: 100, step: 1 },
  w_epic: { value: 11, min: 0, max: 100, step: 1 },
  w_legend: { value: 3, min: 0, max: 100, step: 1 },
  w_curse: { value: 4, min: 0, max: 100, step: 1 },
  passenger_card: { value: 0.4, min: 0, max: 1, step: 0.05 }, // chance one of three reward cards is a passenger

  // ---- Presentation ----
  roll_time: { value: 0.9, min: 0.3, max: 2, step: 0.05 },     // seconds the dice tumble
  text_speed: { value: 70, min: 10, max: 400, step: 10 },      // letters per second for event text
  transition_time: { value: 0.7, min: 0.2, max: 1.5, step: 0.05 }, // seconds a screen change takes
};
