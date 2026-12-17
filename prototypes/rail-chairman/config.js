// PROTOTYPE - NOT FOR PRODUCTION
// Question: 선로 하나를 어디에 어떤 높이로 깔고, 어떤 차량과 배차 간격을 넣고, 운임을 얼마로 매기는지를 고르는 일이 경쟁사와의 점유율 싸움으로 30분 이상 이어지는가?
// Date: 2026-12-17
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
// Money is in "M" (millions of the base unit); distances are game km; time is game days.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- Time ----
  daysPerSecond1: { value: 0.45, min: 0.1, max: 3, step: 0.05 },   // game days per real second at 1x
  daysPerSecond2: { value: 1.4, min: 0.2, max: 6, step: 0.1 },     // at 2x
  daysPerSecond3: { value: 4, min: 0.5, max: 12, step: 0.5 },      // at 3x
  trainVisualScale: { value: 24, min: 4, max: 120, step: 1 },      // game seconds of train motion per real second

  // ---- Map ----
  cellKm: { value: 0.5, min: 0.25, max: 1, step: 0.05 },           // terrain grid cell, km
  virtualAreaMinKm2: { value: 10000, min: 5000, max: 1000000, step: 5000 },       // virtual country area, km²
  virtualAreaMaxKm2: { value: 30000000, min: 50000, max: 30000000, step: 50000 }, // drawn log-uniform: small countries are common
  regionsMin: { value: 6, min: 3, max: 12, step: 1 },
  regionsMax: { value: 11, min: 4, max: 16, step: 1 },
  citiesMin: { value: 12, min: 3, max: 48, step: 1 },   // more in bigger countries, still random
  citiesMax: { value: 48, min: 4, max: 60, step: 1 },
  townsMin: { value: 16, min: 4, max: 72, step: 1 },
  townsMax: { value: 72, min: 6, max: 90, step: 1 },
  maxMountainKm: { value: 1.6, min: 0.4, max: 3, step: 0.1 },      // highest peak
  buildingDensity: { value: 1, min: 0.3, max: 1.5, step: 0.05 },   // share of blocks that get buildings
  zoneOverlayOpacity: { value: 0.4, min: 0.1, max: 0.9, step: 0.05 }, // 0.4 opacity = 60% see-through

  // ---- Construction (M per km unless noted) ----
  costGroundKm: { value: 1.1, min: 0.2, max: 5, step: 0.1 },
  costEarthworkPerM: { value: 0.035, min: 0, max: 0.2, step: 0.005 }, // per km per metre of cut or fill
  costElevatedKm: { value: 2.6, min: 1, max: 10, step: 0.1 },
  costElevatedPerM: { value: 0.05, min: 0, max: 0.3, step: 0.01 },    // per km per metre above 10 m
  costTunnelKm: { value: 6, min: 2, max: 20, step: 0.1 },
  costTunnelPerM: { value: 0.025, min: 0, max: 0.3, step: 0.01 },      // per km per metre below 15 m
  waterFactor: { value: 1.9, min: 1, max: 4, step: 0.1 },             // over or under the sea
  riverBridgeM: { value: 1.2, min: 0, max: 5, step: 0.1 },            // each river crossing at grade
  urbanLandFactor: { value: 1.7, min: 1, max: 4, step: 0.1 },         // at-grade track inside a city
  costElectrifyKm: { value: 0.45, min: 0, max: 2, step: 0.05 },
  highSpeedFactor: { value: 1.45, min: 1, max: 3, step: 0.05 },
  costStationGround: { value: 1.6, min: 0.2, max: 10, step: 0.1 },
  costStationElevated: { value: 3.6, min: 0.5, max: 15, step: 0.1 },
  costStationUnder: { value: 13, min: 1, max: 30, step: 0.5 },
  buildDaysGroundKm: { value: 0.6, min: 0, max: 5, step: 0.1 },
  buildDaysElevatedKm: { value: 1.2, min: 0, max: 8, step: 0.1 },
  buildDaysTunnelKm: { value: 2.2, min: 0, max: 10, step: 0.1 },
  buildDaysStation: { value: 6, min: 0, max: 60, step: 1 },
  maxGrade: { value: 0.035, min: 0.01, max: 0.08, step: 0.005 },      // ramp grade the profile is smoothed to
  maxEarthworkM: { value: 32, min: 5, max: 80, step: 1 },              // deeper cut or higher fill is refused
  minElevatedM: { value: 8, min: 5, max: 20, step: 1 },
  maxElevatedM: { value: 70, min: 20, max: 150, step: 1 },
  minTunnelM: { value: 12, min: 6, max: 30, step: 1 },
  maxTunnelM: { value: 60, min: 20, max: 120, step: 1 },
  catchmentKm: { value: 1.1, min: 0.3, max: 2, step: 0.05 },
  refundShare: { value: 0.35, min: 0, max: 1, step: 0.05 },           // money back when demolishing
  trainResale: { value: 0.55, min: 0, max: 1, step: 0.05 },

  // ---- Demand ----
  tripsPerResident: { value: 9, min: 2, max: 40, step: 1 },          // motorised trips a resident makes a month
  distanceDecayKm: { value: 22, min: 5, max: 80, step: 1 },
  longTripShare: { value: 0.06, min: 0, max: 0.3, step: 0.01 },   // weight of long-distance travel between cities
  longDecayKm: { value: 320, min: 50, max: 1500, step: 10 },
  logitPerMin: { value: 0.055, min: 0.01, max: 0.2, step: 0.005 },
  carMinutesFixed: { value: 9, min: 0, max: 30, step: 1 },
  carKmh: { value: 42, min: 15, max: 90, step: 1 },
  carCostPerKm: { value: 0.00014, min: 0, max: 0.001, step: 0.00001 }, // M per passenger-km for driving
  valueOfTimePerMin: { value: 0.0000045, min: 0.000001, max: 0.00002, step: 0.0000005 }, // M per minute, average income
  walkMinPerKm: { value: 13, min: 5, max: 25, step: 1 },
  transferMin: { value: 7, min: 0, max: 20, step: 1 },
  waitWeight: { value: 1.6, min: 1, max: 3, step: 0.1 },
  peakShare: { value: 0.11, min: 0.05, max: 0.25, step: 0.01 },       // share of a day's riders in the peak hour

  // ---- Fares (M) ----
  fareBase: { value: 0.0000012, min: 0, max: 0.00001, step: 0.0000001 }, // 1.2 base units
  farePerKm: { value: 0.00000011, min: 0, max: 0.000001, step: 0.00000001 },

  // ---- Operating costs (M per month) ----
  maintGroundKm: { value: 0.0045, min: 0, max: 0.05, step: 0.0005 },
  maintElevatedKm: { value: 0.0075, min: 0, max: 0.05, step: 0.0005 },
  maintTunnelKm: { value: 0.011, min: 0, max: 0.08, step: 0.0005 },
  maintCatenaryKm: { value: 0.0012, min: 0, max: 0.02, step: 0.0002 },
  stationCostGround: { value: 0.012, min: 0, max: 0.2, step: 0.001 },
  stationCostElevated: { value: 0.018, min: 0, max: 0.2, step: 0.001 },
  stationCostUnder: { value: 0.03, min: 0, max: 0.3, step: 0.001 },
  staffPerTrainHour: { value: 0.000045, min: 0, max: 0.001, step: 0.000005 }, // one driver
  kwhPerCarKm: { value: 3.2, min: 1, max: 10, step: 0.1 },
  electricityPerKwh: { value: 0.00000013, min: 0, max: 0.000001, step: 0.00000001 },
  dieselPerCarKm: { value: 0.0000011, min: 0, max: 0.00001, step: 0.0000001 },
  carMaintPerMonth: { value: 0.0045, min: 0, max: 0.05, step: 0.0005 },
  taxRate: { value: 0.2, min: 0, max: 0.5, step: 0.01 },
  retailPerJob: { value: 0.0000009, min: 0, max: 0.00001, step: 0.0000001 }, // station shop rent per covered commercial job a month

  // ---- Money and failure ----
  startCash: { value: 110, min: 10, max: 400, step: 5 },
  loanBase: { value: 70, min: 0, max: 300, step: 5 },
  loanAssetShare: { value: 0.5, min: 0, max: 1, step: 0.05 },
  loanRateYear: { value: 0.045, min: 0, max: 0.2, step: 0.005 },
  graceMonths: { value: 6, min: 1, max: 24, step: 1 },                // months over the limit or out of cash before bankruptcy
  winShare: { value: 0.5, min: 0.2, max: 0.9, step: 0.05 },
  winMinMonths: { value: 24, min: 0, max: 120, step: 1 },        // the title is judged only after this many months
  winHoldMonths: { value: 3, min: 1, max: 12, step: 1 },          // months in a row the share must hold

  // ---- Rivals ----
  rivalsMin: { value: 2, min: 1, max: 6, step: 1 },
  rivalsMax: { value: 6, min: 1, max: 8, step: 1 },
  rivalStartCash: { value: 100, min: 10, max: 400, step: 5 },
  rivalThinkDays: { value: 28, min: 5, max: 120, step: 1 },
  rivalFirstBuildDay: { value: 50, min: 0, max: 400, step: 5 },     // rivals hold off a little so the first minute is yours
  rivalUndercut: { value: 0.9, min: 0.5, max: 1, step: 0.01 },
  rivalUndercutAfterMonths: { value: 18, min: 0, max: 60, step: 1 }, // aggressive rivals start a price war after this

  // ---- Growth ----
  cityGrowthYear: { value: 0.012, min: -0.05, max: 0.08, step: 0.001 },
  stationGrowthBonus: { value: 0.01, min: 0, max: 0.05, step: 0.001 },
};
