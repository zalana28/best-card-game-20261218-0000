// Emberfall Duel — the card pool. Four houses, each with its own suit and
// colour, so a hand can be read at a glance: Ember (fire, aggression),
// Tide (water, draw and tempo), Thorn (nature, guards and growth) and
// Gloam (shadow, drain and removal). Costs run 1-7 ember; creatures carry
// attack/health, spells carry a single clear effect.
//
// Keywords:
//   Guard  — enemies must attack this creature first.
//   Rush   — can attack the turn it is played.
//   Drain  — damage it deals also heals its hero.
//   Aegis  — shrugs off the first damage it would take.

export const HOUSES = {
  ember: { name: 'Ember', suit: '♦', color: '#ff7a45', deep: '#7a2410' },
  tide:  { name: 'Tide',  suit: '♠', color: '#4fc3e8', deep: '#0d3d5c' },
  thorn: { name: 'Thorn', suit: '♣', color: '#7ed957', deep: '#1e4d14' },
  gloam: { name: 'Gloam', suit: '♥', color: '#c792ff', deep: '#3d145e' },
};

export const CARDS = {
  // ---- Ember: cheap, hot, face-first ------------------------------------
  ash_whelp:    { name: 'Ash Whelp',    house: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, glyph: '🐉', rarity: 'common', text: 'Rush.', kw: ['rush'] },
  cinder_imp:   { name: 'Cinder Imp',   house: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, glyph: '👹', rarity: 'common', text: 'It giggles as it burns.', kw: [] },
  flame_lancer: { name: 'Flame Lancer', house: 'ember', kind: 'creature', cost: 3, atk: 4, hp: 3, glyph: '🔱', rarity: 'rare',   text: 'Rush.', kw: ['rush'] },
  pyre_knight:  { name: 'Pyre Knight',  house: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 5, glyph: '♞', rarity: 'epic',   text: 'Guard.', kw: ['guard'] },
  searing_bolt: { name: 'Searing Bolt', house: 'ember', kind: 'spell',    cost: 2, glyph: '⚡', rarity: 'common', text: 'Deal 3 damage to any target.', effect: 'burn', amount: 3, target: 'any' },
  wildfire:     { name: 'Wildfire',     house: 'ember', kind: 'spell',    cost: 5, glyph: '🔥', rarity: 'epic',   text: 'Deal 2 damage to ALL enemy creatures.', effect: 'nova', amount: 2, target: 'none' },

  // ---- Tide: draw, shields, patience ------------------------------------
  mist_sprite:  { name: 'Mist Sprite',  house: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 2, glyph: '🧚', rarity: 'common', text: 'Aegis.', kw: ['aegis'] },
  reef_warden:  { name: 'Reef Warden',  house: 'tide', kind: 'creature', cost: 3, atk: 2, hp: 6, glyph: '🐢', rarity: 'rare',   text: 'Guard. Aegis.', kw: ['guard', 'aegis'] },
  storm_serpent:{ name: 'Storm Serpent',house: 'tide', kind: 'creature', cost: 6, atk: 7, hp: 6, glyph: '🐍', rarity: 'epic',   text: 'Rush.', kw: ['rush'] },
  deep_insight: { name: 'Deep Insight', house: 'tide', kind: 'spell',    cost: 2, glyph: '🔮', rarity: 'common', text: 'Draw 2 cards.', effect: 'draw', amount: 2, target: 'none' },
  tidal_aegis:  { name: 'Tidal Aegis',  house: 'tide', kind: 'spell',    cost: 3, glyph: '🛡', rarity: 'rare',   text: 'Gain 6 Shield. Draw a card.', effect: 'shield', amount: 6, target: 'none' },

  // ---- Thorn: big bodies, growth ----------------------------------------
  thorn_sprout: { name: 'Thorn Sprout', house: 'thorn', kind: 'creature', cost: 2, atk: 2, hp: 3, glyph: '🌱', rarity: 'common', text: 'Guard.', kw: ['guard'] },
  bramble_bear: { name: 'Bramble Bear', house: 'thorn', kind: 'creature', cost: 4, atk: 4, hp: 6, glyph: '🐻', rarity: 'rare',   text: 'It hibernates standing up.', kw: [] },
  elder_treant: { name: 'Elder Treant', house: 'thorn', kind: 'creature', cost: 7, atk: 8, hp: 9, glyph: '🌳', rarity: 'legendary', text: 'Guard.', kw: ['guard'] },
  wild_growth:  { name: 'Wild Growth',  house: 'thorn', kind: 'spell',    cost: 2, glyph: '🍃', rarity: 'common', text: 'Give a friendly creature +2/+3.', effect: 'buff', amount: 2, target: 'friend' },
  renewal:      { name: 'Renewal',      house: 'thorn', kind: 'spell',    cost: 3, glyph: '🌸', rarity: 'rare',   text: 'Restore 7 Life to your hero.', effect: 'heal', amount: 7, target: 'none' },

  // ---- Gloam: drain and finishers ---------------------------------------
  shade_stalker:{ name: 'Shade Stalker',house: 'gloam', kind: 'creature', cost: 3, atk: 3, hp: 3, glyph: '🦇', rarity: 'rare',   text: 'Drain.', kw: ['drain'] },
  grave_herald: { name: 'Grave Herald', house: 'gloam', kind: 'creature', cost: 4, atk: 5, hp: 4, glyph: '💀', rarity: 'rare',   text: 'Drain.', kw: ['drain'] },
  umbral_dragon:{ name: 'Umbral Dragon',house: 'gloam', kind: 'creature', cost: 7, atk: 9, hp: 7, glyph: '🐲', rarity: 'legendary', text: 'Drain.', kw: ['drain'] },
  soul_siphon:  { name: 'Soul Siphon',  house: 'gloam', kind: 'spell',    cost: 3, glyph: '🩸', rarity: 'rare',   text: 'Deal 3 damage to any target. Restore 3 Life.', effect: 'siphon', amount: 3, target: 'any' },
};

// A 26-card court deck: two copies of the workhorses, one of each finisher,
// so games have a curve (cheap plays early, dragons late) and variety.
export const DECK_RECIPE = [
  'ash_whelp', 'ash_whelp', 'cinder_imp', 'cinder_imp', 'mist_sprite', 'mist_sprite',
  'thorn_sprout', 'thorn_sprout', 'searing_bolt', 'searing_bolt', 'deep_insight',
  'flame_lancer', 'flame_lancer', 'reef_warden', 'shade_stalker', 'wild_growth',
  'bramble_bear', 'bramble_bear', 'grave_herald', 'soul_siphon', 'renewal',
  'tidal_aegis', 'pyre_knight', 'wildfire', 'storm_serpent', 'elder_treant', 'umbral_dragon',
];

export const RARITY_COLOR = {
  common: '#b8c4ce', rare: '#4fc3e8', epic: '#c792ff', legendary: '#ffb52e',
};
