// Ashen Banner — static data: board geometry, terrain, unit classes and the
// three campaign chapters. Everything the rules and the painter need to agree
// on lives here, so a balance tweak is a one-file change.

export const COLS = 11;
export const ROWS = 8;
export const TILE = 72;
export const BOARD_X = 28;
export const BOARD_Y = 96;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Terrain: move cost to enter, flat defence, evasion (hit-chance penalty for
// an attacker shooting in), and the line shown in the forecast panel.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, evade: 0, note: 'Open ground' },
  F: { name: 'Pinewood', cost: 2, def: 1, evade: 18, note: '+1 DEF, 18% harder to hit' },
  H: { name: 'High ground', cost: 2, def: 0, evade: 0, note: '+2 damage, +10% hit from here' },
  R: { name: 'Old ruins', cost: 1, def: 2, evade: 10, note: '+2 DEF, 10% harder to hit' },
  '~': { name: 'River', cost: Infinity, def: 0, evade: 0, note: 'Impassable' },
  B: { name: 'Banner beacon', cost: 1, def: 1, evade: 0, note: 'End a turn here to claim it' },
};

// Unit classes. range is [min, max] in Manhattan tiles. special names the
// ability the rules engine executes; cd is its cooldown in activations.
export const CLASSES = {
  knight: {
    title: 'Banner Knight', hp: 30, atk: 10, def: 4, move: 4, speed: 5,
    range: [1, 1], acc: 6, eva: 2, crit: 8, weapon: 'Oathblade',
    special: 'Bulwark', cd: 3,
    blurb: 'Armoured anchor. Bulwark guards herself and adjacent allies.',
  },
  archer: {
    title: 'Thorn Archer', hp: 20, atk: 9, def: 1, move: 4, speed: 8,
    range: [2, 3], acc: 10, eva: 8, crit: 16, weapon: 'Yew longbow',
    special: 'Arrow Rain', cd: 3,
    blurb: 'Deadly at 2–3 tiles, helpless up close. Arrow Rain splashes a cross.',
  },
  mage: {
    title: 'Embercaller', hp: 18, atk: 11, def: 0, move: 4, speed: 6,
    range: [1, 2], acc: 4, eva: 4, crit: 10, weapon: 'Cinder staff',
    special: 'Ember Nova', cd: 3,
    blurb: 'Fragile artillery. Ember Nova burns a whole cross of tiles.',
  },
  mender: {
    title: 'Field Mender', hp: 21, atk: 7, def: 2, move: 5, speed: 7,
    range: [1, 2], acc: 6, eva: 6, crit: 5, weapon: 'Dawn mace',
    special: 'Mend', cd: 2,
    blurb: 'Keeps the banner standing. Mend restores 12 HP at range 3.',
  },
  rider: {
    title: 'Vale Rider', hp: 24, atk: 9, def: 2, move: 6, speed: 9,
    range: [1, 1], acc: 8, eva: 10, crit: 12, weapon: 'Ash lance',
    special: 'Swift Gallop', cd: 3,
    blurb: 'Fastest on the field. +3 damage after moving 3+ tiles; Gallop adds move.',
  },
  brute: {
    title: 'Cinder Brute', hp: 32, atk: 11, def: 3, move: 4, speed: 4,
    range: [1, 1], acc: 2, eva: 0, crit: 6, weapon: 'Maul',
    special: 'Slam', cd: 3,
    blurb: 'A wall that hits back. Slam shakes every adjacent foe.',
  },
  slinger: {
    title: 'Ash Slinger', hp: 19, atk: 8, def: 1, move: 5, speed: 8,
    range: [2, 3], acc: 8, eva: 8, crit: 12, weapon: 'Sling',
    special: 'Tar Shot', cd: 3,
    blurb: 'Pebbles from the treeline. Tar Shot slows its target.',
  },
  hexer: {
    title: 'Gloam Hexer', hp: 18, atk: 10, def: 0, move: 4, speed: 6,
    range: [1, 2], acc: 6, eva: 5, crit: 8, weapon: 'Hex rod',
    special: 'Withering Hex', cd: 3,
    blurb: 'Curses from the ruins. The hex burns and slows.',
  },
  wolf: {
    title: 'Soot Wolf', hp: 20, atk: 9, def: 1, move: 6, speed: 10,
    range: [1, 1], acc: 10, eva: 12, crit: 14, weapon: 'Fangs',
    special: 'Savage Lunge', cd: 2,
    blurb: 'First to move, hard to pin down. Lunges for bonus damage.',
  },
  captain: {
    title: 'Ash Captain', hp: 38, atk: 12, def: 4, move: 4, speed: 7,
    range: [1, 1], acc: 8, eva: 4, crit: 12, weapon: 'Black sabre',
    special: 'Rally', cd: 3,
    blurb: 'Commands the ash host. Rally mends his wounded soldiers.',
  },
};

// The player's five, in roster order. Names are shown on cards and in the log.
export const ROSTER = [
  { cls: 'knight', name: 'Ser Branna' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage', name: 'Odile' },
  { cls: 'mender', name: 'Brother Fen' },
  { cls: 'rider', name: 'Kael' },
];

// Three chapters, each a hand-laid map. Player spawns are shared in spirit
// (west side) but tuned per map; enemies list [class, name, x, y].
export const CHAPTERS = [
  {
    title: 'Chapter I — The Ford at Dusk',
    objective: 'Defeat the ash raiders holding the ford.',
    map: [
      '..F....F...',
      '.F..H....F.',
      '....~~..R..',
      '.R..~~.....',
      '....~~..F..',
      '..F.B~.....',
      '....~~..H..',
      '.H....F....',
    ],
    spawns: [[1, 3], [0, 1], [0, 5], [1, 6], [0, 3]],
    enemies: [
      ['brute', 'Ghor', 8, 3],
      ['slinger', 'Pell', 9, 1],
      ['wolf', 'Sootfang', 7, 5],
      ['hexer', 'Mirela', 9, 6],
      ['slinger', 'Tarn', 10, 4],
    ],
  },
  {
    title: 'Chapter II — Ruins of the Old Road',
    objective: 'Break the ambush among the ruins. Claim the beacon if you can.',
    map: [
      '.F..R...F..',
      '....R..H...',
      '..F....R.F.',
      '.H..B......',
      '....R..F...',
      '.R.....H.R.',
      '..F..R.....',
      '....F...F..',
    ],
    spawns: [[1, 3], [0, 1], [0, 6], [1, 5], [0, 3]],
    enemies: [
      ['brute', 'Ghor the Wall', 8, 3],
      ['archer', 'Vess', 10, 1],
      ['hexer', 'Mirela', 8, 5],
      ['wolf', 'Sootfang', 7, 6],
      ['slinger', 'Pell', 9, 7],
      ['knight', 'Ser Vane', 9, 3],
    ],
  },
  {
    title: 'Chapter III — The Ash Captain',
    objective: 'Defeat Captain Corvath and end the burning of the vale.',
    map: [
      '..F..H..F..',
      '.R...~~....',
      '....F~~.R..',
      '.H...B.....',
      '.....~~..F.',
      '..F..~~....',
      '.R...H..R..',
      '....F......',
    ],
    spawns: [[1, 3], [0, 1], [0, 6], [1, 5], [0, 3]],
    enemies: [
      ['captain', 'Capt. Corvath', 9, 3],
      ['brute', 'Ghor the Wall', 8, 4],
      ['hexer', 'Mirela', 9, 6],
      ['archer', 'Vess', 10, 1],
      ['wolf', 'Sootfang', 7, 2],
      ['slinger', 'Tarn', 10, 5],
      ['knight', 'Ser Vane', 8, 3],
    ],
  },
];

export const DIFFICULTIES = {
  story: { label: 'Story', enemyHp: 0.85, enemyAtk: -1, note: 'A gentler vale' },
  banner: { label: 'Banner', enemyHp: 1, enemyAtk: 0, note: 'The intended fight' },
  ash: { label: 'Ash', enemyHp: 1.15, enemyAtk: 1, note: 'For tacticians' },
};
