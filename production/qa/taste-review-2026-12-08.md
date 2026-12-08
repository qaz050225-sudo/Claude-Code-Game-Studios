# Vision review — Taste Receptor Atlas v2

Scored against `godot-agent-vision/references/taste-receptors.md` (Game-Dev-Agentic-Skills), by eye, on
all 13 screens at 960×540 (title, lobby, settings, story, cards, members, deck, gacha, fight, explore,
raid, battle, dialogue), plus 4× crops where a receptor was in doubt. One score for the set: a
receptor is 2 only when every screen it applies to passes.

- **Paths:** `production/qa/evidence/taste-before-*.png`, `taste-after-*.png`
- **N/A:** TV/overscan, minimap, diegetic HUD, quest log, input glyphs, DOF, motion blur and smears
  (a 2D card game on phones), and MOT receptors that need a moving frame.
- **Applicable max:** 372 pts (186 receptors × 2)
- **Score before:** 295 / 372 (**79%**) — Grade B
- **Score after fixes:** 302 / 372 (**81%**) — Grade B
- **Hard gates:** none tripped.

### Family subtotals (after)

| Family | Score | Max | % |
|--------|------:|----:|--:|
| HIER | 22 | 28 | 79 |
| CTRST | 22 | 28 | 79 |
| TYPE | 50 | 60 | 83 |
| AFF | 20 | 24 | 83 |
| SPACE | 23 | 28 | 82 |
| COLOR | 23 | 28 | 82 |
| ICON | 19 | 24 | 79 |
| COMP | 25 | 32 | 78 |
| LIGHT | 22 | 28 | 79 |
| MOT | 12 | 16 | 75 |
| SLOP | 26 | 28 | 93 |
| ORIG | 15 | 20 | 75 |
| ID | 23 | 28 | 82 |

### Zeroes only (fix fuel) — every receptor scored 0, all fixed

- `CTRST-SIMULTANEOUS` / `TYPE-PLATE-TYPE` — title: 눌러서 시작, the only call to action, was
  10 px dim grey straight on the brick floor (about 1.3:1). Now 12 px ink on its own scrim plate.
- `SPACE-GUTTER` — members: a right-aligned value sat 8 px from the next column's label
  (`720 공격` read as one pair). The gutter is now 18 px, wider than any label-to-value gap.
- `SPACE-PROX-CLUSTER` (large text) — settings: the new 진동 row squeezed rows to 28 px and each hint
  touched the next row's label at large text. Data reset moved into the header (still behind its
  confirm dialog); rows are back to 30 px.

### Scored 1, left as is (noted, not fixed)

- `HIER-WEIGHT-MATH` — battle shows the hero's HP twice (top bar and under the figure).
- `CTRST-OVERLAP-LEG` — fanned hand cards clip the value line of the card underneath (genre norm).
- `TYPE-PAIR-DNA` — raid difficulty labels are English (Easy … Sin) on a Korean UI, by request.
- `AFF-DISABLED` — gacha pull buttons with too little 잔향석 are dimmed only, no lock mark.
- `COLOR-RED` — 데이터 초기화 is a plain text button, not marked in the danger colour.
