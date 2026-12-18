// Emberfall Duel — rules engine. Pure state transitions, no DOM: the UI
// (main.js) renders state and forwards clicks; the AI (ai.js) chooses moves
// through the same functions a human click uses, so both sides play by
// exactly the same rules.
//
// The court is OPEN: both hands are face-up. That is the game's signature —
// every decision is made with full information, so winning is about reading
// the table, not guessing. (It also means a screenshot shows the whole game.)

import { CARDS, DECK_RECIPE } from './cards.js';

let uidSeq = 1;
export const nextUid = () => uidSeq++;

// Deterministic PRNG (mulberry32) so ?seed= and the screenshot scenes are
// reproducible run after run.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledDeck(rng) {
  const deck = DECK_RECIPE.map((id) => ({ uid: nextUid(), id }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makeHero(name, title, glyph, rng) {
  return {
    name, title, glyph,
    life: 30, maxLife: 30, shield: 0,
    energy: 0, maxEnergy: 0,
    hand: [], board: [], deck: shuffledDeck(rng),
    fatigue: 0, played: 0,
  };
}

export function newGame(seed = (Math.random() * 1e9) | 0, difficulty = 'standard') {
  uidSeq = 1;
  const rng = makeRng(seed);
  const player = makeHero('You', 'Champion of the Ashen Court', '♜', rng);
  const foe = makeHero('Morvain', 'the Ashen Regent', '♚', rng);
  if (difficulty === 'casual') { foe.life = 24; foe.maxLife = 24; }
  if (difficulty === 'ruthless') { foe.life = 36; foe.maxLife = 36; foe.shield = 4; }
  const state = {
    seed, difficulty, rng,
    heroes: [player, foe],
    active: 0, turn: 1, phase: 'play', // play | over
    winner: null, log: [], stats: { damage: 0, kills: 0, cards: 0 },
    lastEvent: '',
  };
  for (let i = 0; i < 4; i++) { drawCard(state, 0, true); drawCard(state, 1, true); }
  beginTurn(state, 0, true);
  log(state, 'The court is open — both hands face-up. Read the table, then strike.');
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
  state.lastEvent = text;
}

export function drawCard(state, side, silent = false) {
  const hero = state.heroes[side];
  if (hero.deck.length === 0) {
    hero.fatigue += 1;
    damageHero(state, side, hero.fatigue, 'fatigue');
    if (!silent) log(state, `${hero.name} has no cards left — fatigue bites for ${hero.fatigue}.`);
    return null;
  }
  const card = hero.deck.pop();
  if (hero.hand.length >= 8) {
    if (!silent) log(state, `${hero.name}'s hand is full — ${CARDS[card.id].name} burns away.`);
    return null;
  }
  hero.hand.push(card);
  return card;
}

export function beginTurn(state, side, first = false) {
  const hero = state.heroes[side];
  state.active = side;
  hero.maxEnergy = Math.min(8, hero.maxEnergy + 1);
  hero.energy = hero.maxEnergy;
  for (const c of hero.board) c.ready = true;
  if (!first) drawCard(state, side);
}

export function endTurn(state) {
  if (state.phase !== 'play') return;
  const next = 1 - state.active;
  if (next === 0) state.turn += 1;
  beginTurn(state, next);
  log(state, next === 0 ? `— Your turn ${state.turn} —` : `— Morvain's turn —`);
  checkEnd(state);
}

export function makeCreature(cardId) {
  const def = CARDS[cardId];
  return {
    uid: nextUid(), id: cardId, atk: def.atk, hp: def.hp, maxHp: def.hp,
    ready: def.kw.includes('rush'), summoned: true,
    guard: def.kw.includes('guard'), drain: def.kw.includes('drain'),
    aegis: def.kw.includes('aegis'),
  };
}

export function canPlay(state, side, handCard) {
  const hero = state.heroes[side];
  const def = CARDS[handCard.id];
  if (state.phase !== 'play' || state.active !== side) return false;
  if (def.cost > hero.energy) return false;
  if (def.kind === 'creature' && hero.board.length >= 5) return false;
  if (def.effect === 'buff' && hero.board.length === 0) return false;
  return true;
}

// target: { side, uid } for a creature, { side, hero:true } for a hero, or null.
export function playCard(state, side, handUid, target = null) {
  const hero = state.heroes[side];
  const foe = state.heroes[1 - side];
  const idx = hero.hand.findIndex((c) => c.uid === handUid);
  if (idx < 0) return false;
  const handCard = hero.hand[idx];
  if (!canPlay(state, side, handCard)) return false;
  const def = CARDS[handCard.id];
  hero.hand.splice(idx, 1);
  hero.energy -= def.cost;
  hero.played += 1;
  if (side === 0) state.stats.cards += 1;

  if (def.kind === 'creature') {
    hero.board.push(makeCreature(handCard.id));
    log(state, `${hero.name} plays ${def.name} (${def.atk}/${def.hp}).`);
    return true;
  }
  // Spells.
  log(state, `${hero.name} casts ${def.name}.`);
  switch (def.effect) {
    case 'burn': hitTarget(state, side, target, def.amount); break;
    case 'siphon':
      hitTarget(state, side, target, def.amount);
      healHero(state, side, def.amount);
      break;
    case 'nova':
      for (const c of [...foe.board]) damageCreature(state, 1 - side, c, def.amount);
      break;
    case 'draw': for (let i = 0; i < def.amount; i++) drawCard(state, side); break;
    case 'shield': hero.shield += def.amount; drawCard(state, side); break;
    case 'heal': healHero(state, side, def.amount); break;
    case 'buff': {
      const c = hero.board.find((x) => x.uid === target?.uid);
      if (c) { c.atk += 2; c.hp += 3; c.maxHp += 3; log(state, `${CARDS[c.id].name} grows to ${c.atk}/${c.hp}.`); }
      break;
    }
    default: break;
  }
  sweep(state);
  checkEnd(state);
  return true;
}

export function hitTarget(state, fromSide, target, amount) {
  if (!target) return;
  if (target.hero) { damageHero(state, target.side, amount, 'spell'); return; }
  const c = state.heroes[target.side].board.find((x) => x.uid === target.uid);
  if (c) damageCreature(state, target.side, c, amount);
}

export function damageHero(state, side, amount, source = '') {
  const hero = state.heroes[side];
  const absorbed = Math.min(hero.shield, amount);
  hero.shield -= absorbed;
  hero.life -= (amount - absorbed);
  if (side === 1 && source !== 'fatigue') state.stats.damage += amount;
  log(state, `${hero.name} takes ${amount} damage${absorbed ? ` (${absorbed} absorbed by Shield)` : ''} — ${Math.max(0, hero.life)} Life left.`);
  checkEnd(state);
}

export function healHero(state, side, amount) {
  const hero = state.heroes[side];
  hero.life = Math.min(hero.maxLife, hero.life + amount);
  log(state, `${hero.name} restores ${amount} Life (${hero.life}/${hero.maxLife}).`);
}

export function damageCreature(state, side, creature, amount) {
  if (creature.aegis && amount > 0) {
    creature.aegis = false;
    log(state, `${CARDS[creature.id].name}'s Aegis shrugs off the blow.`);
    return 0;
  }
  creature.hp -= amount;
  return amount;
}

export function sweep(state) {
  for (let side = 0; side < 2; side++) {
    const hero = state.heroes[side];
    const dead = hero.board.filter((c) => c.hp <= 0);
    for (const c of dead) {
      log(state, `${CARDS[c.id].name} falls.`);
      if (side === 1) state.stats.kills += 1;
    }
    hero.board = hero.board.filter((c) => c.hp > 0);
  }
}

// Legal attack targets for a creature: Guards first, otherwise anything.
export function attackTargets(state, side) {
  const foe = state.heroes[1 - side];
  const guards = foe.board.filter((c) => c.guard);
  if (guards.length) return guards.map((c) => ({ side: 1 - side, uid: c.uid }));
  return [
    ...foe.board.map((c) => ({ side: 1 - side, uid: c.uid })),
    { side: 1 - side, hero: true },
  ];
}

export function attack(state, side, attackerUid, target) {
  const hero = state.heroes[side];
  const foe = state.heroes[1 - side];
  const attacker = hero.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || state.active !== side || state.phase !== 'play') return false;
  const legal = attackTargets(state, side);
  const ok = legal.some((t) => t.hero === target.hero && t.uid === target.uid);
  if (!ok) return false;
  attacker.ready = false;
  let dealt = 0;
  if (target.hero) {
    log(state, `${CARDS[attacker.id].name} strikes ${foe.name} for ${attacker.atk}.`);
    damageHero(state, 1 - side, attacker.atk, 'attack');
    dealt = attacker.atk;
  } else {
    const defender = foe.board.find((c) => c.uid === target.uid);
    log(state, `${CARDS[attacker.id].name} (${attacker.atk}/${attacker.hp}) attacks ${CARDS[defender.id].name} (${defender.atk}/${defender.hp}).`);
    dealt = damageCreature(state, 1 - side, defender, attacker.atk);
    damageCreature(state, side, attacker, defender.atk);
  }
  if (attacker.drain && dealt > 0) healHero(state, side, dealt);
  sweep(state);
  checkEnd(state);
  return true;
}

export function checkEnd(state) {
  if (state.phase !== 'play') return;
  const [p, f] = state.heroes;
  if (f.life <= 0 && p.life > 0) finish(state, 0);
  else if (p.life <= 0 && f.life > 0) finish(state, 1);
  else if (p.life <= 0 && f.life <= 0) finish(state, p.life >= f.life ? 0 : 1);
}

function finish(state, winner) {
  state.phase = 'over';
  state.winner = winner;
  log(state, winner === 0 ? 'Morvain falls. The Ashen Court is yours!' : 'You fall. Morvain keeps the court… this time.');
}
