# Emberfall Duel — design & verification notes

Bounty: best-card-game-20261218-0000 ("Make the best card game", $100 pot
top 50, deadline 2026-12-19T00:00Z, free, program/v1).

## Design

Original open-information card battler. The signature rule — both hands
face-up — is both the mechanic (perfect-information planning: read the
rival's hand and ember, play around known removal/finishers) and the
screenshot story (a single table shot shows your hand, Morvain's hand, both
boards, costs, attack/health, keywords, Life totals, score rail and log).

- 20 distinct cards in 4 suited houses (Ember ♦, Tide ♠, Thorn ♣, Gloam ♥),
  costs 1–7, rarity-coloured borders, glyph art on house-gradient panels.
- 26-card deck with a real curve; ember grows 1→8; draw 4, then 1/turn;
  hand cap 8 (burn), board cap 5, fatigue on deck-out.
- Keywords: Guard, Rush, Drain, Aegis, plus Shield. Spells: targeted burn,
  life-steal siphon, board nova, draw, shield+draw, heal, +2/+3 buff.
- AI (Morvain): plays biggest affordable creature, holds burn for ≥3-attack
  kills or lethal, novas only vs 2+ creatures, heals/shields when low,
  trades up when it survives, removes 6+ threats when desperate, races when
  ahead, always takes lethal. Same engine functions as human clicks.
- 3 difficulties, help overlay, chronicle log, score rail, damage floaters,
  WebAudio synth SFX + mute, keyboard play (1–8/E/H/M/Enter), rematch.
- Deterministic `?seed=N` shuffle and `?shot=title|table|win|loss` scenes.

## Kit note

GET /api/competitions/best-card-game-20261218-0000/kit returned the kit
manifest JSON (not a tarball) on 2026-12-18. The manifest lists
`starter/vendor/makefun-game.ts` sha256
dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129 (56282
bytes); `vendor/makefun-game.ts` in this entry is byte-identical to that
hash (verified with sha256sum), taken from a prior unpacked kit whose file
matches this bounty's manifest exactly.

## Verification (2026-12-18)

- Screenshots rendered with Playwright headless Chromium at 1280×720 via
  `tools/shots.mjs`; all four visually inspected (title fan, mid-duel table
  with both hands + boards + Life totals, victory, defeat). Hero-bar
  overlap and title-fan clipping found on first render and fixed, re-shot.
- 0 console errors in both screenshot and playtest runs.
- Auto-playtest (`tools/playtest.mjs`): 8 seeded full duels, greedy player
  vs Morvain — all 8 finished (3 wins / 5 losses, turns 5–12), so win and
  loss are both reachable and no game stalls.
- `main.ts` run twice into separate output dirs; dossier.json
  byte-identical (see final report for hashes).
