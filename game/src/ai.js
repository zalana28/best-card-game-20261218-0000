// Morvain, the Ashen Regent — the opposing duellist. Because the court is
// open (both hands face-up), Morvain plays with the same information you do:
// he holds removal for your biggest threat, trades up where he can, races
// when he is ahead, and goes for lethal the moment he sees it.
//
// aiStep performs ONE action and returns a short label, so the UI can pace
// his turn with animation instead of resolving it instantly.

import { CARDS } from './cards.js';
import { attack, attackTargets, canPlay, playCard } from './engine.js';

const SIDE = 1;

function boardPower(hero) {
  return hero.board.reduce((sum, c) => sum + c.atk + c.hp * 0.6, 0);
}

function bestSpellTarget(state, def) {
  const foe = state.heroes[0]; // the player
  const me = state.heroes[SIDE];
  if (def.effect === 'burn' || def.effect === 'siphon') {
    // Lethal first.
    if (foe.life + foe.shield <= def.amount) return { side: 0, hero: true };
    // Kill the scariest creature the spell can finish.
    const killable = foe.board
      .filter((c) => !c.aegis && c.hp <= def.amount)
      .sort((a, b) => b.atk - a.atk)[0];
    if (killable && killable.atk >= 3) return { side: 0, uid: killable.uid };
    // Siphon is fine to point at the face for the heal; plain burn is held
    // unless it kills something or the game is late.
    if (def.effect === 'siphon' && me.life <= 18) return { side: 0, hero: true };
    if (state.turn >= 7) return { side: 0, hero: true };
    return null; // hold it
  }
  if (def.effect === 'buff') {
    const c = [...me.board].sort((a, b) => b.hp - a.hp)[0];
    return c ? { side: SIDE, uid: c.uid } : null;
  }
  return null;
}

function spellWorthPlaying(state, def) {
  const me = state.heroes[SIDE];
  const foe = state.heroes[0];
  switch (def.effect) {
    case 'nova': return foe.board.length >= 2;
    case 'heal': return me.life <= me.maxLife - 5;
    case 'shield': return me.life <= 20 || foe.board.length >= 2;
    case 'draw': return true;
    case 'buff': return me.board.length > 0;
    default: return bestSpellTarget(state, def) !== null;
  }
}

export function aiStep(state) {
  if (state.phase !== 'play' || state.active !== SIDE) return null;
  const me = state.heroes[SIDE];
  const foe = state.heroes[0];

  // 1) Play cards: biggest affordable creature first, then worthwhile spells,
  //    looping because draw/shield spells can unlock more plays.
  const playable = me.hand.filter((c) => canPlay(state, SIDE, c));
  const creatures = playable
    .filter((c) => CARDS[c.id].kind === 'creature')
    .sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost);
  if (creatures.length) {
    const card = creatures[0];
    playCard(state, SIDE, card.uid);
    return `plays ${CARDS[card.id].name}`;
  }
  const spells = playable
    .filter((c) => CARDS[c.id].kind === 'spell' && spellWorthPlaying(state, CARDS[c.id]))
    .sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost);
  if (spells.length) {
    const card = spells[0];
    const def = CARDS[card.id];
    playCard(state, SIDE, card.uid, bestSpellTarget(state, def));
    return `casts ${def.name}`;
  }

  // 2) Attack with each ready creature, biggest first.
  const ready = me.board.filter((c) => c.ready).sort((a, b) => b.atk - a.atk);
  if (ready.length) {
    const attacker = ready[0];
    const targets = attackTargets(state, SIDE);
    const guardTargets = targets.filter((t) => !t.hero);
    const hasGuard = foe.board.some((c) => c.guard);
    let target;
    if (hasGuard) {
      // Cheapest guard to remove, unless we can kill a bigger one cleanly.
      target = guardTargets
        .map((t) => ({ t, c: foe.board.find((x) => x.uid === t.uid) }))
        .sort((a, b) => a.c.hp - b.c.hp)[0].t;
    } else {
      const faceDamage = ready.reduce((s, c) => s + c.atk, 0);
      const lethal = faceDamage >= foe.life + foe.shield;
      const ahead = boardPower(me) > boardPower(foe) + 4;
      // Trade up: kill a creature worth more than the attacker, surviving.
      const goodTrade = foe.board
        .filter((c) => !c.aegis && c.hp <= attacker.atk && attacker.hp > c.atk && c.atk >= attacker.atk)
        .sort((a, b) => b.atk - a.atk)[0];
      // Desperate defence: remove a huge threat even at a loss.
      const bigThreat = foe.board
        .filter((c) => !c.aegis && c.hp <= attacker.atk && c.atk >= 6)
        .sort((a, b) => b.atk - a.atk)[0];
      if (lethal || ahead) target = { side: 0, hero: true };
      else if (goodTrade) target = { side: 0, uid: goodTrade.uid };
      else if (bigThreat && me.life <= 16) target = { side: 0, uid: bigThreat.uid };
      else target = { side: 0, hero: true };
    }
    attack(state, SIDE, attacker.uid, target);
    return `${CARDS[attacker.id].name} attacks`;
  }

  return null; // nothing left — end the turn
}
