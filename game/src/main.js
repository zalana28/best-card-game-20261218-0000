// Emberfall Duel — UI. Renders engine state into the court table and turns
// clicks/keys into engine moves. Morvain's turn is paced one action at a
// time (ai.js) so the player can follow every play.
//
// Screenshot / demo scenes: ?shot=title|table|win|loss builds a fixed,
// rich mid-duel position deterministically. ?seed=N fixes the shuffle.

import { CARDS, HOUSES, RARITY_COLOR } from './cards.js';
import {
  attack, attackTargets, canPlay, endTurn, log, makeCreature, newGame, nextUid, playCard,
} from './engine.js';
import { aiStep } from './ai.js';
import { isMuted, setMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const app = document.getElementById('app');

let difficulty = 'standard';
let screen = 'title'; // title | game
let state = null;
let selected = null; // { kind:'hand'|'attacker', uid }
let helpOpen = false;
let aiBusy = false;
let justPlayed = new Set();

/* ---------------- card & hero markup ---------------- */

function kwChips(def) {
  if (!def.kw?.length) return '';
  return `<div class="kw-row">${def.kw.map((k) => `<span class="kw">${k}</span>`).join('')}</div>`;
}

function cardHtml(cardId, opts = {}) {
  const def = CARDS[cardId];
  const house = HOUSES[def.house];
  const atk = opts.atk ?? def.atk;
  const hp = opts.hp ?? def.hp;
  const hurt = def.kind === 'creature' && hp < (opts.maxHp ?? def.hp);
  const stats = def.kind === 'creature'
    ? `<div class="stats"><span class="badge atk" title="Attack">${atk}</span><span class="badge hp${hurt ? ' hurt' : ''}" title="Health">${hp}</span></div>`
    : `<div class="stats"><span class="kw" style="margin:0 auto">${def.house} spell</span></div>`;
  return `<div class="card ${def.kind} ${opts.cls ?? ''}" ${opts.attrs ?? ''}
      style="--house:${house.color};--deep:${house.deep};--rarity:${RARITY_COLOR[def.rarity]}"
      title="${def.name} — ${def.text}">
    <span class="cost" title="Ember cost">${def.cost}</span>
    <div class="art">${def.glyph}<span class="suit">${house.suit}</span></div>
    <div class="cname">${def.name}</div>
    ${kwChips(def)}
    <div class="ctext">${def.text}</div>
    ${stats}
  </div>`;
}

function heroBar(side) {
  const hero = state.heroes[side];
  const targetable = isTargetable({ side, hero: true });
  const pips = Array.from({ length: 8 }, (_, i) =>
    `<span class="pip ${i < hero.energy ? 'on' : ''}"></span>`).join('');
  return `<div class="hero-bar ${side === 1 ? 'foe' : ''} ${targetable ? 'targetable' : ''}"
      data-hero="${side}" title="${targetable ? 'Click to target' : ''}">
    <div class="portrait">${hero.glyph}</div>
    <div>
      <div class="hero-name">${hero.name}</div>
      <div class="hero-title">${hero.title}</div>
      <div class="energy" title="Ember">${pips}<span class="deck-chip">&nbsp;${hero.energy}/${hero.maxEnergy} ember</span></div>
    </div>
    <div class="deck-chip">🂠 Deck<br><b>${hero.deck.length}</b> cards</div>
    <div class="life-wrap">
      <div class="life-num">♥ ${Math.max(0, hero.life)}<small>/${hero.maxLife} LIFE</small>${hero.shield ? ` <span class="shield-chip">🛡 ${hero.shield}</span>` : ''}</div>
      <div class="life-bar"><div class="life-fill" style="width:${Math.max(0, hero.life / hero.maxLife * 100)}%"></div></div>
    </div>
  </div>`;
}

function boardHtml(side) {
  const hero = state.heroes[side];
  if (!hero.board.length) {
    return `<div class="empty-slot">${side === 0 ? 'Your creatures<br>stand here' : "Morvain's creatures<br>stand here"}</div>`;
  }
  return hero.board.map((c) => {
    const classes = [];
    if (justPlayed.has(c.uid)) classes.push('just-played');
    if (side === 0 && state.active === 0 && c.ready && state.phase === 'play') classes.push('ready');
    if (side === 0 && !c.ready) classes.push('spent');
    if (selected?.kind === 'attacker' && selected.uid === c.uid) classes.push('selected');
    if (isTargetable({ side, uid: c.uid })) classes.push(side === 1 ? 'targetable' : 'friendly-target');
    const aegis = c.aegis ? ' · Aegis up' : '';
    return cardHtml(c.id, {
      atk: c.atk, hp: c.hp, maxHp: c.maxHp, cls: classes.join(' '),
      attrs: `data-board="${side}:${c.uid}" data-aegis="${aegis}"`,
    });
  }).join('');
}

function foeHandHtml() {
  const hero = state.heroes[1];
  if (!hero.hand.length) return '<div class="empty-slot">Morvain holds<br>no cards</div>';
  return hero.hand.map((c) => cardHtml(c.id, { cls: justPlayed.has(c.uid) ? 'just-played' : '' })).join('');
}

function myHandHtml() {
  const hero = state.heroes[0];
  if (!hero.hand.length) return '<div class="empty-slot">Your hand<br>is empty</div>';
  return hero.hand.map((c, i) => {
    const playable = canPlay(state, 0, c) && !aiBusy;
    const classes = [playable ? 'playable' : 'unplayable'];
    if (selected?.kind === 'hand' && selected.uid === c.uid) classes.push('selected');
    return cardHtml(c.id, {
      cls: classes.join(' '),
      attrs: `data-hand="${c.uid}" data-key="${i + 1}"`,
    });
  }).join('');
}

function isTargetable(target) {
  if (!selected || state.phase !== 'play' || state.active !== 0) return false;
  if (selected.kind === 'attacker') {
    return attackTargets(state, 0).some((t) => t.hero === target.hero && t.uid === target.uid && t.side === target.side);
  }
  const card = state.heroes[0].hand.find((c) => c.uid === selected.uid);
  if (!card) return false;
  const def = CARDS[card.id];
  if (def.target === 'any') return true;
  if (def.target === 'friend') return target.side === 0 && !target.hero;
  return false;
}

function hintText() {
  if (state.phase === 'over') return state.winner === 0 ? 'The court is yours.' : 'Morvain keeps the court.';
  if (aiBusy) return 'Morvain is plotting… watch his open hand.';
  if (selected?.kind === 'attacker') return 'Choose a target — Guards must be attacked first. Click the creature again to cancel.';
  if (selected?.kind === 'hand') return 'Choose a target for your spell. Click the card again to cancel.';
  const ready = state.heroes[0].board.some((c) => c.ready);
  return ready
    ? 'Play cards from your hand, then click a glowing creature to attack. Keys 1–8 play, E ends turn.'
    : 'Click a glowing card to play it. Both hands are open — plan around what Morvain holds.';
}

/* ---------------- screens ---------------- */

function titleHtml() {
  const fan = ['umbral_dragon', 'pyre_knight', 'elder_treant', 'storm_serpent']
    .map((id) => cardHtml(id)).join('');
  const diffs = [
    ['casual', 'Casual', 'Morvain at 24 Life'],
    ['standard', 'Standard', 'Morvain at 30 Life'],
    ['ruthless', 'Ruthless', '36 Life + Shield'],
  ].map(([id, label, sub]) =>
    `<button class="diff ${difficulty === id ? 'on' : ''}" data-diff="${id}">${label}<small>${sub}</small></button>`).join('');
  return `<div class="overlay">
    <h1>EMBERFALL</h1>
    <h2>Duel · Cards of the Ashen Court</h2>
    <p class="tagline">An open-court card duel: <b>both hands face-up</b>, every ember counted.
      Out-read Morvain the Ashen Regent — Guard, Rush, Drain and Aegis decide who keeps the throne.</p>
    <div class="fan">${fan}</div>
    <div class="diff-row">${diffs}</div>
    <div style="display:flex;gap:12px">
      <button class="btn big" data-action="start">⚔ &nbsp;Begin the Duel</button>
      <button class="btn big ghost" data-action="help">How to Play</button>
    </div>
    <div class="keys">Mouse or keys 1–8 to play · E end turn · H help · M mute &nbsp;|&nbsp; First to reduce the rival hero from 30 Life to 0 wins</div>
  </div>`;
}

function helpHtml() {
  return `<div class="overlay">
    <h1 style="font-size:46px">HOW TO PLAY</h1>
    <div class="help-grid" style="margin-top:20px">
      <p><b>The open court.</b> Both hands are face-up — yours below, Morvain's above. There is no luck of the hidden card: read his hand, count his ember, and play around what he holds.</p>
      <p><b>Ember.</b> You gain +1 maximum ember each turn (up to 8) and refill fully. A card's cost is the gold disc in its corner. Keys <b>1–8</b> play cards, <b>E</b> ends your turn.</p>
      <p><b>Creatures</b> show attack (orange) and health (red). Click a glowing creature, then a target. They fight back for their attack. New creatures wait a turn — unless they have <b>Rush</b>.</p>
      <p><b>Guard</b> must be attacked first. <b>Drain</b> heals its hero for the damage dealt. <b>Aegis</b> shrugs off the first hit. <b>Shield</b> soaks hero damage before Life.</p>
      <p><b>Winning.</b> Reduce Morvain from 30 Life to 0. If a deck runs dry, fatigue bites harder every draw — so don't stall forever.</p>
    </div>
    <button class="btn big" data-action="close-help" style="margin-top:14px">Back to the Court</button>
  </div>`;
}

function endHtml() {
  const won = state.winner === 0;
  const [p, f] = state.heroes;
  const stat = (v, k) => `<div class="end-stat"><div class="v">${v}</div><div class="k">${k}</div></div>`;
  return `<div class="overlay" style="background:radial-gradient(820px 500px at 50% 38%, rgba(46,32,12,.82), rgba(8,6,3,.9) 78%)">
    <h1 style="font-size:84px">${won ? '🏆 VICTORY' : '💀 DEFEAT'}</h1>
    <h2>${won ? 'Morvain falls — the Ashen Court is yours' : 'You fall — Morvain keeps the court'}</h2>
    <p class="tagline">${won
      ? `You read the open court better, finishing at ♥ ${Math.max(0, p.life)} Life with ${p.hand.length} cards still in hand.`
      : `Morvain finished at ♥ ${Math.max(0, f.life)} Life. His hand was open all along — read it closer next duel.`}</p>
    <div class="end-stats">
      ${stat(state.turn, 'Turns')}
      ${stat(state.stats.damage, 'Damage dealt')}
      ${stat(state.stats.kills, 'Creatures felled')}
      ${stat(state.stats.cards, 'Cards played')}
      ${stat(`${Math.max(0, p.life)} ♥`, 'Your Life left')}
    </div>
    <div style="display:flex;gap:12px;margin-top:16px">
      <button class="btn big" data-action="rematch">⚔ &nbsp;Rematch</button>
      <button class="btn big ghost" data-action="title">Title Screen</button>
    </div>
    <div class="keys">Press Enter for a rematch</div>
  </div>`;
}

function gameHtml() {
  const [p, f] = state.heroes;
  const banner = state.phase === 'over'
    ? (state.winner === 0 ? '🏆 VICTORY' : '💀 DEFEAT')
    : aiBusy ? '♚ Morvain\'s turn' : `♜ Your turn · Round ${state.turn}`;
  const logLines = state.log.slice(-7).map((l) => `<p>${l}</p>`).join('');
  return `<div id="table">
    <div id="felt">
      ${heroBar(1)}
      <div class="zone-label"><span>Morvain's hand — <b>open court, face-up</b></span><span>${f.hand.length} cards · watch his ember</span></div>
      <div class="hand foe-hand">${foeHandHtml()}</div>
      <div class="board">${boardHtml(1)}</div>
      <div id="center-strip"><div class="rule"></div><div id="banner">${banner}</div><div class="rule"></div></div>
      <div class="board">${boardHtml(0)}</div>
      <div id="hint">${hintText()}</div>
      <div class="hand my-hand">${myHandHtml()}</div>
      ${heroBar(0)}
    </div>
    <div id="rail">
      <div class="panel">
        <h3>⚔ Duel Score</h3>
        <div class="score-grid">
          <span>Your Life <b>♥ ${Math.max(0, p.life)}</b></span>
          <span>Morvain <b>♥ ${Math.max(0, f.life)}</b></span>
          <span>Round <b>${state.turn}</b></span>
          <span>Damage dealt <b>${state.stats.damage}</b></span>
          <span>Creatures felled <b>${state.stats.kills}</b></span>
          <span>Cards played <b>${state.stats.cards}</b></span>
        </div>
      </div>
      <div class="panel" id="log-panel" style="flex:1;display:flex;flex-direction:column">
        <h3>📜 Court Chronicle</h3>
        <div id="log">${logLines}</div>
      </div>
      <button class="btn" data-action="end" ${aiBusy || state.phase !== 'play' ? 'disabled' : ''}>End Turn ⏭</button>
      <div class="rail-row">
        <button class="btn ghost" data-action="help">? Help (H)</button>
        <button class="btn ghost" data-action="mute">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button>
        <button class="btn ghost" data-action="concede">Concede</button>
      </div>
    </div>
  </div>
  ${state.phase === 'over' ? endHtml() : ''}`;
}

function render() {
  let inner;
  if (helpOpen) inner = helpHtml();
  else if (screen === 'title') inner = titleHtml();
  else inner = gameHtml();
  app.innerHTML = `<div id="stage">${inner}</div>`;
  fitStage();
}

function fitStage() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);

function floater(text, selector, cls = '') {
  const stage = document.getElementById('stage');
  const el = stage?.querySelector(selector);
  if (!el) return;
  const s = stage.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const scale = s.width / 1280;
  const div = document.createElement('div');
  div.className = `floater ${cls}`;
  div.textContent = text;
  div.style.left = `${(r.left + r.width / 2 - s.left) / scale}px`;
  div.style.top = `${(r.top + r.height / 2 - s.top) / scale}px`;
  stage.appendChild(div);
  setTimeout(() => div.remove(), 1050);
}

/* ---------------- flow ---------------- */

function startGame(seed) {
  state = newGame(seed ?? (params.has('seed') ? Number(params.get('seed')) : undefined), difficulty);
  screen = 'game';
  selected = null;
  aiBusy = false;
  justPlayed = new Set();
  render();
}

function afterPlayerAction() {
  selected = null;
  render();
  if (state.phase === 'over') sfx[state.winner === 0 ? 'win' : 'lose']();
}

function runAiTurn() {
  if (state.phase !== 'play') { aiBusy = false; render(); return; }
  aiBusy = true;
  render();
  const step = () => {
    if (state.phase !== 'play') {
      aiBusy = false;
      render();
      sfx[state.winner === 0 ? 'win' : 'lose']();
      return;
    }
    const before = state.heroes[0].life;
    const label = aiStep(state);
    if (label) {
      sfx.hit();
      render();
      if (state.heroes[0].life < before) floater(`-${before - state.heroes[0].life} ♥`, '.hero-bar:not(.foe)');
      setTimeout(step, 720);
    } else {
      endTurn(state);
      aiBusy = false;
      sfx.turn();
      render();
    }
  };
  setTimeout(step, 650);
}

function playerEndTurn() {
  if (aiBusy || state.phase !== 'play' || state.active !== 0) return;
  selected = null;
  endTurn(state);
  sfx.turn();
  render();
  if (state.phase === 'play') runAiTurn();
}

function clickHand(uid) {
  if (aiBusy || state.active !== 0 || state.phase !== 'play') return;
  const card = state.heroes[0].hand.find((c) => c.uid === uid);
  if (!card || !canPlay(state, 0, card)) return;
  const def = CARDS[card.id];
  if (def.kind === 'spell' && def.target !== 'none') {
    selected = selected?.uid === uid ? null : { kind: 'hand', uid };
    sfx.select();
    render();
    return;
  }
  const before = state.heroes[1].life;
  playCard(state, 0, uid);
  justPlayed = new Set(state.heroes[0].board.map((c) => c.uid));
  sfx[def.kind === 'spell' ? 'spell' : 'play']();
  afterPlayerAction();
  if (state.heroes[1].life < before) floater(`-${before - state.heroes[1].life} ♥`, '.hero-bar.foe');
}

function clickBoard(side, uid) {
  if (aiBusy || state.active !== 0 || state.phase !== 'play') return;
  // Targeting with a selected spell or attacker?
  if (selected && isTargetable({ side, uid })) {
    resolveTarget({ side, uid });
    return;
  }
  if (side === 0) {
    const c = state.heroes[0].board.find((x) => x.uid === uid);
    if (c?.ready) {
      selected = selected?.uid === uid ? null : { kind: 'attacker', uid };
      sfx.select();
      render();
    }
  }
}

function clickHero(side) {
  if (aiBusy || state.active !== 0 || state.phase !== 'play') return;
  if (selected && isTargetable({ side, hero: true })) resolveTarget({ side, hero: true });
}

function resolveTarget(target) {
  const beforeFoe = state.heroes[1].life;
  const beforeMe = state.heroes[0].life;
  if (selected.kind === 'hand') {
    playCard(state, 0, selected.uid, target);
    sfx.spell();
  } else {
    attack(state, 0, selected.uid, target);
    sfx.hit();
  }
  afterPlayerAction();
  if (state.heroes[1].life < beforeFoe) floater(`-${beforeFoe - state.heroes[1].life} ♥`, '.hero-bar.foe');
  if (state.heroes[0].life < beforeMe) floater(`-${beforeMe - state.heroes[0].life} ♥`, '.hero-bar:not(.foe)');
  if (state.heroes[0].life > beforeMe) floater(`+${state.heroes[0].life - beforeMe} ♥`, '.hero-bar:not(.foe)', 'heal');
}

app.addEventListener('click', (ev) => {
  const diffBtn = ev.target.closest('[data-diff]');
  if (diffBtn) { difficulty = diffBtn.dataset.diff; sfx.select(); render(); return; }
  const btn = ev.target.closest('[data-action]');
  if (btn && !btn.disabled) {
    const action = btn.dataset.action;
    if (action === 'start' || action === 'rematch') { sfx.play(); startGame(); }
    else if (action === 'title') { screen = 'title'; render(); }
    else if (action === 'help') { helpOpen = true; render(); }
    else if (action === 'close-help') { helpOpen = false; render(); }
    else if (action === 'end') playerEndTurn();
    else if (action === 'mute') { setMuted(!isMuted()); render(); }
    else if (action === 'concede' && state?.phase === 'play') {
      state.heroes[0].life = 0;
      state.phase = 'over';
      state.winner = 1;
      log(state, 'You concede the court to Morvain.');
      sfx.lose();
      render();
    }
    return;
  }
  const handEl = ev.target.closest('[data-hand]');
  if (handEl) { clickHand(Number(handEl.dataset.hand)); return; }
  const boardEl = ev.target.closest('[data-board]');
  if (boardEl) {
    const [side, uid] = boardEl.dataset.board.split(':').map(Number);
    clickBoard(side, uid);
    return;
  }
  const heroEl = ev.target.closest('[data-hero]');
  if (heroEl) clickHero(Number(heroEl.dataset.hero));
});

addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'h') { helpOpen = !helpOpen; render(); return; }
  if (key === 'm') { setMuted(!isMuted()); render(); return; }
  if (helpOpen) return;
  if (screen === 'title' && (key === 'enter' || key === ' ')) { startGame(); return; }
  if (screen !== 'game' || !state) return;
  if (state.phase === 'over' && key === 'enter') { startGame(); return; }
  if (key === 'e') { playerEndTurn(); return; }
  if (key === 'escape') { selected = null; render(); return; }
  const n = Number(key);
  if (n >= 1 && n <= 8) {
    const card = state.heroes[0].hand[n - 1];
    if (card) clickHand(card.uid);
  }
});

/* ---------------- screenshot scenes ---------------- */

function creatureOnBoard(side, id, hpDelta = 0, ready = true) {
  const c = makeCreature(id);
  c.hp += hpDelta;
  c.ready = ready;
  c.summoned = false;
  state.heroes[side].board.push(c);
  return c;
}

function handOf(side, ids) {
  state.heroes[side].hand = ids.map((id) => ({ uid: nextUid(), id }));
}

function shotTable() {
  state = newGame(20261218, 'standard');
  screen = 'game';
  const [p, f] = state.heroes;
  state.turn = 6;
  p.life = 22; f.life = 17; f.shield = 3;
  p.energy = 5; p.maxEnergy = 6;
  f.energy = 2; f.maxEnergy = 6;
  p.deck = p.deck.slice(0, 11);
  f.deck = f.deck.slice(0, 12);
  creatureOnBoard(1, 'pyre_knight', -2, false);
  creatureOnBoard(1, 'shade_stalker', 0, false);
  creatureOnBoard(1, 'mist_sprite', 0, false);
  creatureOnBoard(0, 'bramble_bear', -1, true);
  creatureOnBoard(0, 'flame_lancer', 0, true);
  creatureOnBoard(0, 'thorn_sprout', 0, false);
  handOf(1, ['umbral_dragon', 'soul_siphon', 'cinder_imp', 'wildfire']);
  handOf(0, ['searing_bolt', 'elder_treant', 'deep_insight', 'ash_whelp', 'wild_growth']);
  state.stats = { damage: 16, kills: 4, cards: 9 };
  state.log = [
    'Morvain plays Pyre Knight (6/5).',
    'Bramble Bear attacks Pyre Knight — both survive, bloodied.',
    'You cast Deep Insight and draw 2 cards.',
    'Shade Stalker strikes you for 3 and drains back to 17 Life.',
    '— Your turn 6 —',
    'His hand is open: Umbral Dragon lands next turn unless you race.',
  ];
  render();
}

function shotEnd(won) {
  shotTable();
  const [p, f] = state.heroes;
  state.phase = 'over';
  state.winner = won ? 0 : 1;
  state.turn = won ? 9 : 11;
  if (won) { f.life = 0; f.shield = 0; p.life = 14; state.stats = { damage: 34, kills: 7, cards: 15 }; }
  else { p.life = 0; f.life = 9; f.shield = 0; state.stats = { damage: 24, kills: 5, cards: 13 }; }
  log(state, won ? 'Flame Lancer strikes Morvain for 4 — lethal!' : 'Umbral Dragon strikes you for 9 — lethal.');
  render();
}

/* ---------------- test hook (playtest automation) ---------------- */

// One greedy step for whichever side is active; returns false when the duel
// is over. Used by tools/playtest.mjs to prove a full game completes.
function testStep() {
  if (!state || state.phase !== 'play') return false;
  if (state.active === 1) {
    if (!aiStep(state)) endTurn(state);
    render();
    return true;
  }
  const me = state.heroes[0];
  const playable = me.hand.filter((c) => canPlay(state, 0, c))
    .sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost);
  for (const card of playable) {
    const def = CARDS[card.id];
    if (def.kind === 'creature') { playCard(state, 0, card.uid); render(); return true; }
    if (def.target === 'any') { playCard(state, 0, card.uid, { side: 1, hero: true }); render(); return true; }
    if (def.target === 'friend' && me.board.length) {
      playCard(state, 0, card.uid, { side: 0, uid: me.board[0].uid }); render(); return true;
    }
    if (def.target === 'none' && def.effect !== 'nova') { playCard(state, 0, card.uid); render(); return true; }
  }
  const ready = me.board.find((c) => c.ready);
  if (ready) {
    const targets = attackTargets(state, 0);
    attack(state, 0, ready.uid, targets.find((t) => t.hero) ?? targets[0]);
    render();
    return true;
  }
  endTurn(state);
  render();
  return true;
}
window.EMBER = { get state() { return state; }, startGame, testStep };

/* ---------------- boot ---------------- */

if (shot === 'table') shotTable();
else if (shot === 'win') shotEnd(true);
else if (shot === 'loss') shotEnd(false);
else if (shot === 'help') { screen = 'title'; helpOpen = true; render(); }
else render();
