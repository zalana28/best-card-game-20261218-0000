# Emberfall Duel — Cards of the Ashen Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
![rank](https://make.fun/badge/best-card-game-20261218-0000/zalana28/best-card-game-20261218-0000/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/zalana28/best-card-game-20261218-0000/reward.svg)

An **open-court card duel** against Morvain, the Ashen Regent. The twist:
**both hands are face-up**. There is no hidden-card luck — you can see
Morvain's Umbral Dragon coming two turns away, count his ember, and decide
whether to race, trade, or hold your Searing Bolt. He reads your hand too.

![The duel table — both hands open, boards clashed, Life totals in plain sight](screenshots/2-table.jpg)

## How to play

- **Win** by reducing Morvain from 30 Life to 0 before he does the same to you.
- **Ember** is your mana: +1 maximum each turn (up to 8), refilled fully.
  A card's cost is the gold disc in its corner.
- **Creatures** show attack (orange) and health (red). Click a glowing
  creature, then a target; defenders fight back. New creatures wait a turn
  unless they have **Rush**.
- **Keywords:** **Guard** must be attacked first · **Rush** attacks at once ·
  **Drain** heals its hero for damage dealt · **Aegis** shrugs off the first
  hit · **Shield** soaks hero damage before Life.
- **Four houses**, each with its own suit and colour: Ember ♦ (aggression),
  Tide ♠ (draw and shields), Thorn ♣ (guards and growth), Gloam ♥ (drain).
  20 distinct cards, a 26-card court deck, spells for burn, draw, buffs,
  healing, board wipes and life-steal.
- **Morvain's AI** holds removal for your biggest threat, trades up, races
  when ahead, and takes lethal the moment he sees it. Three difficulties:
  Casual (24 Life), Standard (30), Ruthless (36 + Shield).
- If a deck runs dry, **fatigue** bites harder every draw — no stalling.
- **Controls:** mouse, or keys **1–8** to play cards, **E** end turn,
  **H** help, **M** mute, **Enter** to start/rematch. Synthesised sound,
  damage floaters, a live court chronicle, and end-of-duel stats.

## Run it

No build step, no network, no dependencies — just Node 22:

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Deterministic
scenes for screenshots: `?shot=title|table|win|loss`, and `?seed=N` fixes
the shuffle.

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/` ES modules:
  `cards.js` pool, `engine.js` rules, `ai.js` Morvain, `audio.js` synth,
  `main.js` UI).
- `main.ts` — make.fun entry program: copies `game/` + `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` via the
  vendored library under the scorer's caps.
- `serve.ts` — tiny static server for local play.
- `screenshots/` — title, mid-duel table, victory and defeat (1280×720).
- `tools/` — Playwright screenshot shooter and auto-playtest.

## License

MIT — see [LICENSE](LICENSE).

---
Built for the make.fun bounty **best-card-game-20261218-0000** ("Make the best card game").
