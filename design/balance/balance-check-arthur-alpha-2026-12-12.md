# Balance Check: 아서 α + 2차 모험가 카드 (2026-12-12)

Skills: `balance-check` (this repo), rules from `godot-monte-carlo-balancer` and `godot-genre-card-game`
(Game-Dev-Agentic-Skills). AI vs AI, every 아서 kit against the 49 other champion·combos, 8 seeds,
both seats (360 games per kit), 95 % Wilson interval. Band .40–.60 (`design/gdd/duel.md` §7.2,
`design/gdd/duel-adventurer.md`).

## Data sources
`src/duel/cards-adventurer.js`, `src/duel/champions.js`, `src/duel/loadout.js`, `src/duel/config.js`,
`design/gdd/duel.md`, `design/gdd/duel-adventurer.md`. `design/registry/entities.yaml` has no duel values.

## Health summary: CONCERNS

## Findings
| 아서 | Win (95 % CI) | Verdict |
|---|---|---|
| α, first measure | .48 [.43, .53] | NOT ASSESSED for the new cards: the default deck held none of the 2차 cards (0 plays) |
| α, deck takes 2차 cards ×3 | .42 [.37, .48] | overlaps the band, curve too heavy (no 1–2 cost allies) |
| **α, 2차 allies ×2 (fixed)** | **.46 [.41, .51]** | **inside the band** |
| 기본 | .70 [.65, .75] | too strong: base passive +0/+1 (.54 without it) |
| β | .64 [.59, .69] | slightly strong |
| γ | .76 [.71, .80] | too strong: the cheap 22-ally aggro deck; health and 가속 do not move it |
| 일반 | .71 [.67, .76] | too strong |

α by opponent (40 games each, wide error): 멀린 .55, 로웨나 .38, 랜슬롯 .23, 틸다 .38, 가웨인 .80,
가레스 .53, 갤러해드 .53, 바스 .47, 모드레드 .30.

## Degenerate strategies
- 뒤를 부탁해 handed on α's +2/+2 aura, which the passive then gave again — **fixed**: the aura stays.
- No loops found (heal ↔ attack, attack gain ↔ health, given personalities).

## Code (card-game rules)
- No array is changed while it is looped over (hand hooks and deaths loop over copies) — pass.
- Empty deck is handled by fatigue — pass.

## Recommendations
| Priority | Issue | Fix | Status |
|---|---|---|---|
| 1 | α default deck skipped the 2차 cards | α takes its own cards first, 2차 allies two copies each | done |
| 2 | 아서 기본·γ·일반 .70–.76 | base passive (user's design) and γ/일반 (to be redesigned) | user decides |
| 3 | α vs 랜슬롯 .23, 모드레드 .30 | re-measure with more games per matchup first | open |
| 4 | 뒤를 부탁해 counted the aura twice | aura not handed on | done |

Not done: sign-off needs ≥1000 games per cell (`godot-monte-carlo-balancer`); this is a search-mode
check (360). Human play is not modelled.
