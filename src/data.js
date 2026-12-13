// All game data: buildings, troops, powers, unlocks. Numbers are per level (index 0 = level 1).

export const GRID = 40; // island grid is GRID x GRID tiles
export const TICK = 1 / 30; // battle simulation step (s)
export const BATTLE_TIME = 180;
export const SCOUT_TIME = 30;

// resource keys
export const RES = { sun: 'Sunstone', aether: 'Aether', shard: 'Chrono Shards' };

// helper: build per-level arrays
const L = (...a) => a;

export const BUILDINGS = {
  core: {
    name: 'Aeon Core', size: 4, cat: 'core', hp: L(1500, 2200, 3000, 3900, 5000, 6400),
    cost: L(0, [1200, 'sun'], [4500, 'sun'], [12000, 'sun'], [30000, 'sun'], [70000, 'sun']),
    time: L(0, 20, 60, 150, 300, 600),
    store: L(1000, 2500, 5000, 10000, 20000, 40000),
    desc: 'The heart of your citadel. Upgrade it to unlock new buildings, troops and powers. Destroy the enemy Core for a star.',
  },
  mine: {
    name: 'Sunstone Mine', size: 3, cat: 'economy', hp: L(400, 520, 660, 820, 1000),
    cost: L([150, 'aether'], [400, 'aether'], [1100, 'aether'], [3000, 'aether'], [8000, 'aether']),
    time: L(5, 15, 40, 90, 180), rate: L(200, 400, 700, 1100, 1600), cap: L(1000, 2000, 3500, 6000, 10000),
    desc: 'Pulls golden Sunstone from the island rock.',
  },
  well: {
    name: 'Aether Well', size: 3, cat: 'economy', hp: L(400, 520, 660, 820, 1000),
    cost: L([150, 'sun'], [400, 'sun'], [1100, 'sun'], [3000, 'sun'], [8000, 'sun']),
    time: L(5, 15, 40, 90, 180), rate: L(200, 400, 700, 1100, 1600), cap: L(1000, 2000, 3500, 6000, 10000),
    desc: 'Draws violet Aether up from the sea of time.',
  },
  vault: {
    name: 'Sunstone Vault', size: 3, cat: 'economy', hp: L(700, 950, 1250, 1600, 2000),
    cost: L([300, 'aether'], [900, 'aether'], [2500, 'aether'], [7000, 'aether'], [18000, 'aether']),
    time: L(10, 30, 70, 150, 300), store: L(3000, 8000, 18000, 40000, 90000),
    desc: 'Keeps your Sunstone safe. Raiders love it.',
  },
  tank: {
    name: 'Aether Tank', size: 3, cat: 'economy', hp: L(700, 950, 1250, 1600, 2000),
    cost: L([300, 'sun'], [900, 'sun'], [2500, 'sun'], [7000, 'sun'], [18000, 'sun']),
    time: L(10, 30, 70, 150, 300), store: L(3000, 8000, 18000, 40000, 90000),
    desc: 'A glass reservoir of Aether.',
  },
  hut: {
    name: "Builder's Hut", size: 2, cat: 'economy', hp: L(250), cost: L([0, 'shard']), time: L(0),
    desc: 'Home of a builder. Each hut can work on one building at a time.',
  },
  gate: {
    name: 'Rift Gate', size: 3, cat: 'army', hp: L(500, 650, 820, 1000, 1200),
    cost: L([200, 'aether'], [800, 'aether'], [2400, 'aether'], [6000, 'aether'], [15000, 'aether']),
    time: L(10, 40, 100, 200, 400),
    desc: 'Opens a rift to summon troops. Higher levels unlock stronger troops.',
  },
  camp: {
    name: 'War Camp', size: 4, cat: 'army', hp: L(400, 500, 620, 760, 900),
    cost: L([250, 'aether'], [1500, 'aether'], [5000, 'aether'], [14000, 'aether'], [32000, 'aether']),
    time: L(10, 45, 120, 240, 420), housing: L(20, 30, 40, 50, 60),
    desc: 'Your army rests here. Each camp adds room for more troops.',
  },
  pulse: {
    name: 'Pulse Tower', size: 3, cat: 'defence', hp: L(400, 480, 570, 670, 780, 900),
    cost: L([800, 'sun'], [2000, 'sun'], [5000, 'sun'], [11000, 'sun'], [24000, 'sun'], [50000, 'sun']),
    time: L(15, 45, 100, 200, 360, 600),
    dmg: L(16, 20, 25, 31, 38, 46), rate: 0.9, range: 8.5, air: true, ground: true, proj: 'bolt', speed: 30,
    desc: 'Fires fast pulses at ground and air troops. Watch its rings recharge between shots.',
  },
  cannon: {
    name: 'Arc Cannon', size: 3, cat: 'defence', hp: L(500, 600, 720, 860, 1020, 1200),
    cost: L([600, 'sun'], [1600, 'sun'], [4200, 'sun'], [9500, 'sun'], [21000, 'sun'], [45000, 'sun']),
    time: L(15, 40, 90, 180, 330, 560),
    dmg: L(55, 68, 84, 102, 124, 150), rate: 1.6, range: 7.5, air: false, ground: true, proj: 'ball', speed: 22, splash: 0.9,
    desc: 'Heavy brass cannon. Ground only. Its barrel glows hot and recoils on every shot.',
  },
  lance: {
    name: 'Sky Lance', size: 3, cat: 'defence', hp: L(450, 540, 650, 780, 930), unlock: 2,
    cost: L([2500, 'sun'], [6000, 'sun'], [13000, 'sun'], [27000, 'sun'], [55000, 'sun']),
    time: L(30, 90, 200, 360, 600),
    dmg: L(70, 90, 115, 145, 180), rate: 2.2, range: 10, air: true, ground: false, proj: 'lance', speed: 34, burst: 3,
    desc: 'Launches a burst of three crystal lances. Deadly to anything that flies.',
  },
  coil: {
    name: 'Storm Coil', size: 2, cat: 'defence', hp: L(600, 720, 860, 1020, 1200), unlock: 3,
    cost: L([4000, 'sun'], [9000, 'sun'], [19000, 'sun'], [38000, 'sun'], [70000, 'sun']),
    time: L(45, 120, 240, 420, 720),
    dmg: L(38, 48, 60, 74, 90), rate: 1.4, range: 6, air: true, ground: true, proj: 'chain', chain: 4,
    desc: 'Arcs lightning from troop to troop. You can see it build charge in its glass coil.',
  },
  mortar: {
    name: 'Comet Mortar', size: 3, cat: 'defence', hp: L(450, 540, 650, 780, 930), unlock: 3,
    cost: L([5000, 'sun'], [11000, 'sun'], [23000, 'sun'], [46000, 'sun'], [85000, 'sun']),
    time: L(60, 150, 300, 480, 780),
    dmg: L(42, 52, 64, 78, 95), rate: 4.5, range: 13, min: 4, air: false, ground: true, proj: 'comet', speed: 11, splash: 1.8,
    desc: 'Lobs burning comets far across the island. It cannot hit troops right next to it.',
  },
  spire: {
    name: 'Chrono Spire', size: 2, cat: 'defence', hp: L(700, 850, 1020, 1220), unlock: 4,
    cost: L([9000, 'sun'], [20000, 'sun'], [42000, 'sun'], [80000, 'sun']),
    time: L(90, 240, 420, 720),
    dmg: L(20, 26, 33, 41), rate: 1.0, range: 7, air: true, ground: true, proj: 'bolt', speed: 26, slow: 0.45,
    desc: 'Bends time around it. Troops in its field move and attack at half speed.',
  },
  wall: {
    name: 'Phase Wall', size: 1, cat: 'wall', hp: L(300, 600, 1000, 1600, 2400, 3500),
    cost: L([50, 'sun'], [200, 'sun'], [800, 'sun'], [2500, 'sun'], [7000, 'sun'], [18000, 'sun']),
    time: L(0, 0, 0, 0, 0, 0),
    desc: 'Sandstone wall threaded with phase-light. Blocks ground troops.',
  },
};

// How many of each building each Aeon Core level allows, and max level.
// count[coreLevel-1], maxLvl[coreLevel-1]
export const LIMITS = {
  core: { count: [1, 1, 1, 1, 1, 1], max: [1, 2, 3, 4, 5, 6] },
  mine: { count: [1, 2, 3, 4, 5, 6], max: [1, 2, 3, 4, 5, 5] },
  well: { count: [1, 2, 3, 4, 5, 6], max: [1, 2, 3, 4, 5, 5] },
  vault: { count: [1, 1, 2, 2, 3, 3], max: [1, 2, 3, 4, 5, 5] },
  tank: { count: [1, 1, 2, 2, 3, 3], max: [1, 2, 3, 4, 5, 5] },
  hut: { count: [2, 2, 3, 3, 4, 5], max: [1, 1, 1, 1, 1, 1] },
  gate: { count: [1, 1, 1, 1, 1, 1], max: [1, 2, 3, 4, 5, 5] },
  camp: { count: [1, 2, 2, 3, 3, 4], max: [1, 2, 3, 4, 5, 5] },
  pulse: { count: [1, 2, 2, 3, 4, 5], max: [1, 2, 3, 4, 5, 6] },
  cannon: { count: [1, 2, 2, 3, 3, 4], max: [1, 2, 3, 4, 5, 6] },
  lance: { count: [0, 1, 1, 2, 2, 3], max: [0, 1, 2, 3, 4, 5] },
  coil: { count: [0, 0, 1, 1, 2, 2], max: [0, 0, 1, 2, 3, 5] },
  mortar: { count: [0, 0, 1, 1, 2, 2], max: [0, 0, 1, 2, 3, 5] },
  spire: { count: [0, 0, 0, 1, 1, 2], max: [0, 0, 0, 1, 2, 4] },
  wall: { count: [20, 40, 60, 90, 120, 160], max: [1, 2, 3, 4, 5, 6] },
};

export const TROOPS = {
  sentinel: {
    name: 'Sentinel', space: 1, gate: 1, cost: 25, time: 4, hp: L(110, 140, 175, 215, 260), dmg: L(14, 18, 23, 29, 36),
    rate: 1.0, range: 0.9, speed: 2.4, air: false, target: 'any',
    desc: 'Sword-and-shield guardian of the rift. Steady and brave.',
    color: 0x3f7fd9,
  },
  archer: {
    name: 'Ember Archer', space: 1, gate: 1, cost: 40, time: 5, hp: L(45, 58, 72, 88, 106), dmg: L(13, 17, 21, 26, 32),
    rate: 1.0, range: 4.2, speed: 2.7, air: false, target: 'any', proj: 'arrow',
    desc: 'Shoots burning arrows over walls from a safe distance.',
    color: 0xe0603a,
  },
  raider: {
    name: 'Raider', space: 1, gate: 2, cost: 50, time: 5, hp: L(55, 70, 88, 108, 130), dmg: L(12, 15, 19, 24, 30),
    rate: 0.8, range: 0.8, speed: 4.2, air: false, target: 'loot', lootMul: 2,
    desc: 'Quick masked thief. Goes straight for Sunstone and Aether and hits them hard.',
    color: 0x2fa36b,
  },
  sapper: {
    name: 'Sapper', space: 2, gate: 2, cost: 120, time: 8, hp: L(40, 50, 62, 76, 92), dmg: L(320, 420, 540, 680, 850),
    rate: 1, range: 0.6, speed: 3.6, air: false, target: 'wall', bomb: 1.6,
    desc: 'Carries an unstable aether charge. Throws itself at walls and blows a hole.',
    color: 0xc9a227,
  },
  colossus: {
    name: 'Colossus', space: 5, gate: 3, cost: 300, time: 20, hp: L(1100, 1350, 1650, 2000, 2400), dmg: L(40, 50, 62, 76, 92),
    rate: 2.0, range: 1.2, speed: 1.4, air: false, target: 'defence',
    desc: 'A walking statue of island stone. Ignores everything except defences.',
    color: 0x8a7f6c,
  },
  skyray: {
    name: 'Skyray', space: 4, gate: 4, cost: 280, time: 16, hp: L(260, 320, 390, 470, 560), dmg: L(48, 60, 74, 90, 108),
    rate: 1.4, range: 2.8, speed: 3.0, air: true, target: 'any', proj: 'bolt',
    desc: 'A glowing manta that glides over walls and spits plasma.',
    color: 0x46c3d6,
  },
  mender: {
    name: 'Mender', space: 5, gate: 5, cost: 450, time: 24, hp: L(380, 450, 530, 620, 720), heal: L(32, 40, 50, 62, 76),
    rate: 1.0, range: 3.5, speed: 2.6, air: true, target: 'heal',
    desc: 'A floating lotus drone that heals troops around it. It cannot attack.',
    color: 0xf06fa4,
  },
};

export const POWERS = {
  starfall: { name: 'Starfall', core: 1, cost: 200, radius: 3.2, dmg: L(220, 300, 400), dur: 2.4, color: 0xffa040, desc: 'Calls down a shower of meteors on an area.' },
  haste: { name: 'Haste', core: 2, cost: 250, radius: 4.5, dur: 8, color: 0xff4fb0, desc: 'Troops in the circle move and attack twice as fast.' },
  renewal: { name: 'Renewal', core: 3, cost: 300, radius: 4.5, heal: L(30, 42, 56), dur: 8, color: 0x7fe08a, desc: 'Heals troops standing in the circle, every second.' },
  stasis: { name: 'Stasis', core: 4, cost: 400, radius: 4, dur: 5, color: 0x7fd8ff, desc: 'Stops time. Defences and their shots freeze in mid-air.' },
  rewind: { name: 'Rewind', core: 5, cost: 500, radius: 4.5, back: 4, color: 0xc9a2ff, desc: 'Turns troops back 4 seconds in time, to the health they had then.' },
};

// power slots per core level
export const POWER_SLOTS = [1, 2, 2, 3, 3, 4];

export const CORE_UNLOCK_TEXT = [
  '',
  'Sky Lance, Raider, Sapper, Haste power',
  'Storm Coil, Comet Mortar, Colossus, Renewal power',
  'Chrono Spire, Skyray, Stasis power',
  'Mender, Rewind power, more of everything',
  'Max level citadel',
];

export const TROOP_LEVEL_FOR_CORE = [1, 1, 2, 3, 4, 5];

export function stat(arr, lvl) {
  if (!Array.isArray(arr)) return arr;
  return arr[Math.min(arr.length - 1, Math.max(0, lvl - 1))];
}
export const maxLevel = (type) => BUILDINGS[type].hp.length;

// league tiers by trophies
export const LEAGUES = [
  [0, 'Dust', '#9a8f80'], [200, 'Bronze', '#c98a4a'], [500, 'Silver', '#b8c4d0'], [900, 'Gold', '#e8c45a'],
  [1400, 'Crystal', '#7fd8ff'], [2000, 'Aeon', '#c9a2ff'],
];
export function league(t) {
  let l = LEAGUES[0];
  for (const x of LEAGUES) if (t >= x[0]) l = x;
  return { name: l[1], color: l[2] };
}
