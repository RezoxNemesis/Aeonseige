// All game data. Numbers per level come from growth curves so the economy can be modelled and tested.

export const GRID = 40; // the island grid is GRID x GRID tiles
export const TICK = 1 / 30; // battle simulation step (s)
export const BATTLE_TIME = 180;
export const SCOUT_TIME = 30;
export const MAX_CORE = 10;

export const RES = { sun: 'Sunstone', aether: 'Aether', shard: 'Chrono Shards' };

// geometric curve: n values starting at a, growing by g, rounded to "nice" numbers
export function geo(a, g, n, nice = true) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const v = a * Math.pow(g, i);
    out.push(nice ? niceRound(v) : Math.round(v));
  }
  return out;
}
function niceRound(v) {
  if (v < 100) return Math.round(v);
  const p = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / p) * p;
}
const cost = (a, g, n, k) => geo(a, g, n).map((v) => [v, k]);
const L = (...a) => a;

export const BUILDINGS = {
  core: {
    name: 'Aeon Core', size: 4, cat: 'core', hp: geo(1500, 1.24, 10),
    cost: [0, ...cost(1200, 2.05, 9, 'sun')], time: [0, 20, 60, 150, 300, 600, 1200, 2400, 3600, 5400],
    store: geo(1000, 1.75, 10),
    desc: 'The heart of your citadel. Upgrade it to unlock new buildings, troops and powers. Destroy the enemy Core for a star.',
  },
  mine: { name: 'Sunstone Mine', size: 3, cat: 'economy', hp: geo(400, 1.18, 10), cost: cost(150, 1.95, 10, 'aether'), time: geo(5, 1.85, 10), rate: geo(200, 1.3, 10), cap: geo(1000, 1.45, 10), desc: 'Pulls golden Sunstone from the island rock.' },
  well: { name: 'Aether Well', size: 3, cat: 'economy', hp: geo(400, 1.18, 10), cost: cost(150, 1.95, 10, 'sun'), time: geo(5, 1.85, 10), rate: geo(200, 1.3, 10), cap: geo(1000, 1.45, 10), desc: 'Draws violet Aether up from the sea of time.' },
  vault: { name: 'Sunstone Vault', size: 3, cat: 'economy', hp: geo(700, 1.2, 10), cost: cost(300, 1.95, 10, 'aether'), time: geo(10, 1.85, 10), store: geo(3000, 1.75, 10), desc: 'Keeps your Sunstone safe. Raiders love it.' },
  tank: { name: 'Aether Tank', size: 3, cat: 'economy', hp: geo(700, 1.2, 10), cost: cost(300, 1.95, 10, 'sun'), time: geo(10, 1.85, 10), store: geo(3000, 1.75, 10), desc: 'A glass reservoir of Aether.' },
  hut: { name: "Builder's Hut", size: 2, cat: 'economy', hp: L(250), cost: L([0, 'shard']), time: L(0), desc: 'Home of a builder. Each hut can work on one building at a time.' },
  gate: { name: 'Rift Gate', size: 3, cat: 'army', hp: geo(500, 1.18, 9), cost: cost(200, 2.0, 9, 'aether'), time: geo(10, 1.9, 9), desc: 'Opens a rift to summon troops. Each level unlocks a new troop.' },
  camp: { name: 'War Camp', size: 4, cat: 'army', hp: geo(400, 1.15, 8), cost: cost(250, 2.1, 8, 'aether'), time: geo(10, 1.95, 8), housing: L(20, 30, 40, 50, 60, 70, 80, 90), desc: 'Your army rests here. Each camp adds room for more troops.' },
  lab: { name: 'Laboratory', size: 3, cat: 'army', hp: geo(500, 1.18, 8), cost: cost(1500, 2.0, 8, 'aether'), time: geo(60, 1.8, 8), desc: 'Research stronger troops and Chrono Powers. One study at a time.' },
  keep: { name: 'Clan Keep', size: 3, cat: 'army', hp: geo(1000, 1.2, 6), cost: cost(2000, 2.2, 6, 'sun'), time: geo(60, 2, 6), housing: L(10, 15, 20, 25, 30, 35), desc: 'Holds reinforcement troops. They help when you attack, and burst out to defend when raiders come close.' },
  altar_kairo: { name: 'Altar of Kairo', size: 3, cat: 'hero', hero: 'kairo', hp: geo(600, 1.1, 10), cost: cost(5000, 1.45, 10, 'aether'), time: geo(120, 1.45, 10), desc: 'Kairo the Time-Mage rests here. Upgrading the altar levels him up. He guards the altar when you are raided.' },
  altar_valka: { name: 'Altar of Valka', size: 3, cat: 'hero', hero: 'valka', hp: geo(600, 1.1, 10), cost: cost(20000, 1.4, 10, 'sun'), time: geo(240, 1.4, 10), desc: 'Valka the Warrior Queen rests here. Upgrading the altar levels her up.' },
  altar_gear: { name: 'Altar of Gearhawk', size: 3, cat: 'hero', hero: 'gear', hp: geo(600, 1.1, 10), cost: cost(60000, 1.35, 10, 'aether'), time: geo(480, 1.35, 10), desc: 'Gearhawk the Mechanical Archer rests here. Upgrading the altar levels him up.' },

  pulse: { name: 'Pulse Tower', size: 3, cat: 'defence', hp: geo(400, 1.17, 10), cost: cost(800, 2.0, 10, 'sun'), time: geo(15, 1.95, 10), dmg: geo(16, 1.2, 10), rate: 0.9, range: 8.5, air: true, ground: true, proj: 'bolt', speed: 30, desc: 'Fires fast pulses at ground and air troops. Its rings recharge between shots.' },
  cannon: { name: 'Arc Cannon', size: 3, cat: 'defence', hp: geo(500, 1.18, 10), cost: cost(600, 2.0, 10, 'sun'), time: geo(15, 1.95, 10), dmg: geo(55, 1.2, 10), rate: 1.6, range: 7.5, air: false, ground: true, proj: 'ball', speed: 22, splash: 0.9, desc: 'Heavy brass cannon. Ground only. Its barrel glows hot and recoils on every shot.' },
  lance: { name: 'Sky Lance', size: 3, cat: 'defence', hp: geo(450, 1.18, 9), cost: cost(2500, 1.95, 9, 'sun'), time: geo(30, 1.9, 9), dmg: geo(70, 1.22, 9), rate: 2.2, range: 10, air: true, ground: false, proj: 'lance', speed: 34, burst: 3, desc: 'Launches a burst of three crystal lances. Deadly to anything that flies.' },
  coil: { name: 'Storm Coil', size: 2, cat: 'defence', hp: geo(600, 1.18, 8), cost: cost(4000, 1.95, 8, 'sun'), time: geo(45, 1.9, 8), dmg: geo(38, 1.22, 8), rate: 1.4, range: 6, air: true, ground: true, proj: 'chain', chain: 4, desc: 'Arcs lightning from troop to troop. You can see it build charge in its glass coil.' },
  mortar: { name: 'Comet Mortar', size: 3, cat: 'defence', hp: geo(450, 1.18, 8), cost: cost(5000, 1.95, 8, 'sun'), time: geo(60, 1.85, 8), dmg: geo(42, 1.22, 8), rate: 4.5, range: 13, min: 4, air: false, ground: true, proj: 'comet', speed: 11, splash: 1.8, desc: 'Lobs burning comets far across the island. It cannot hit troops right next to it.' },
  spire: { name: 'Chrono Spire', size: 2, cat: 'defence', hp: geo(700, 1.2, 7), cost: cost(9000, 1.95, 7, 'sun'), time: geo(90, 1.85, 7), dmg: geo(20, 1.25, 7), rate: 1.0, range: 7, air: true, ground: true, proj: 'bolt', speed: 26, slow: 0.45, desc: 'Bends time around it. Troops in its field move and attack at half speed.' },
  beam: { name: 'Ember Beam', size: 2, cat: 'defence', hp: geo(1400, 1.15, 5), cost: cost(250000, 1.5, 5, 'sun'), time: geo(1800, 1.4, 5), dmg: geo(20, 1.25, 5), rate: 0.2, range: 7.5, air: true, ground: true, proj: 'beam', ramp: 9, desc: 'Locks a burning beam onto one troop. The longer it holds, the hotter it gets: up to nine times the damage.' },
  hydra: { name: 'Hydra Spire', size: 3, cat: 'defence', hp: geo(2200, 1.15, 4), cost: cost(450000, 1.5, 4, 'sun'), time: geo(2400, 1.4, 4), dmg: geo(48, 1.2, 4), rate: 0.85, range: 9, air: true, ground: true, proj: 'bolt', speed: 32, heads: 3, desc: 'Three heads, three targets. Each head picks its own troop.' },
  bastion: { name: 'Time Bastion', size: 4, cat: 'defence', hp: geo(4000, 1.2, 3), cost: cost(900000, 1.6, 3, 'sun'), time: geo(3600, 1.5, 3), dmg: geo(160, 1.3, 3), rate: 3.5, range: 11, air: true, ground: true, proj: 'erase', erase: 3, desc: 'The ultimate tower. Its lance erases a troop\'s last three seconds: it is thrown back to where it stood, and pays for it in health.' },
  wall: { name: 'Phase Wall', size: 1, cat: 'wall', hp: geo(300, 1.5, 10), cost: cost(50, 2.4, 10, 'sun'), time: geo(0, 1, 10), desc: 'Sandstone wall threaded with phase-light. Blocks ground troops.' },
  // hidden traps: invisible to the attacker until they go off
  spring: { name: 'Spring Trap', size: 1, cat: 'trap', hp: L(1, 1, 1, 1), cost: cost(2000, 2.2, 4, 'sun'), time: L(0, 30, 120, 300), trigger: 1.0, launch: L(10, 12, 15, 18), desc: 'Flings ground troops off the island. Holds up to its limit of army room.' },
  amine: { name: 'Aether Mine', size: 1, cat: 'trap', hp: L(1, 1, 1, 1), cost: cost(400, 2.4, 4, 'sun'), time: L(0, 20, 90, 240), trigger: 1.4, dmg: geo(90, 1.35, 4), splash: 2.4, ground: true, desc: 'A buried aether charge. Bursts when ground troops step close.' },
  airbomb: { name: 'Sky Mine', size: 1, cat: 'trap', hp: L(1, 1, 1, 1), cost: cost(4000, 2.2, 4, 'sun'), time: L(0, 60, 180, 420), trigger: 4, dmg: geo(110, 1.35, 4), splash: 3, air: true, desc: 'Floats unseen and bursts among flying troops.' },
  // story bosses
  anchor: { name: 'Anchor Stone', size: 2, cat: 'boss', hp: L(4200), cost: L([0, 'sun']), time: L(0), desc: 'Holds the Rewinding Citadel to its past. While any Anchor stands, the citadel heals back to how it was eight seconds before.' },
  // obstacles on your own island (clear them for shards)
  tree: { name: 'Old Tree', size: 2, cat: 'obstacle', hp: L(1), cost: L([300, 'sun']), time: L(10), desc: 'Clear it to make room. Sometimes hides Chrono Shards.' },
  rock: { name: 'Boulder', size: 2, cat: 'obstacle', hp: L(1), cost: L([500, 'aether']), time: L(15), desc: 'Clear it to make room. Sometimes hides Chrono Shards.' },
};

// how many of each building each Aeon Core level allows, and their max level (index = core - 1)
const C10 = (...a) => a;
export const LIMITS = {
  core: { count: C10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  mine: { count: C10(1, 2, 3, 4, 5, 6, 6, 7, 7, 7), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  well: { count: C10(1, 2, 3, 4, 5, 6, 6, 7, 7, 7), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  vault: { count: C10(1, 1, 2, 2, 3, 3, 4, 4, 4, 4), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  tank: { count: C10(1, 1, 2, 2, 3, 3, 4, 4, 4, 4), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  hut: { count: C10(2, 2, 3, 3, 4, 5, 5, 5, 5, 5), max: C10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1) },
  gate: { count: C10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 9) },
  camp: { count: C10(1, 2, 2, 3, 3, 4, 4, 4, 4, 4), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 8, 8) },
  lab: { count: C10(0, 0, 1, 1, 1, 1, 1, 1, 1, 1), max: C10(0, 0, 1, 2, 3, 4, 5, 6, 7, 8) },
  keep: { count: C10(0, 0, 1, 1, 1, 1, 1, 1, 1, 1), max: C10(0, 0, 1, 2, 2, 3, 4, 5, 6, 6) },
  altar_kairo: { count: C10(0, 0, 0, 1, 1, 1, 1, 1, 1, 1), max: C10(0, 0, 0, 2, 4, 5, 6, 8, 9, 10) },
  altar_valka: { count: C10(0, 0, 0, 0, 0, 1, 1, 1, 1, 1), max: C10(0, 0, 0, 0, 0, 2, 4, 6, 8, 10) },
  altar_gear: { count: C10(0, 0, 0, 0, 0, 0, 0, 1, 1, 1), max: C10(0, 0, 0, 0, 0, 0, 0, 3, 6, 10) },
  pulse: { count: C10(1, 2, 2, 3, 4, 5, 5, 6, 6, 7), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  cannon: { count: C10(1, 2, 2, 3, 3, 4, 5, 5, 6, 6), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  lance: { count: C10(0, 1, 1, 2, 2, 3, 3, 4, 4, 4), max: C10(0, 1, 2, 3, 4, 5, 6, 7, 8, 9) },
  coil: { count: C10(0, 0, 1, 1, 2, 2, 3, 3, 4, 4), max: C10(0, 0, 1, 2, 3, 4, 5, 6, 7, 8) },
  mortar: { count: C10(0, 0, 1, 1, 2, 2, 3, 3, 3, 4), max: C10(0, 0, 1, 2, 3, 4, 5, 6, 7, 8) },
  spire: { count: C10(0, 0, 0, 1, 1, 2, 2, 2, 3, 3), max: C10(0, 0, 0, 1, 2, 3, 4, 5, 6, 7) },
  beam: { count: C10(0, 0, 0, 0, 0, 0, 1, 1, 2, 2), max: C10(0, 0, 0, 0, 0, 0, 1, 2, 3, 5) },
  hydra: { count: C10(0, 0, 0, 0, 0, 0, 0, 1, 1, 2), max: C10(0, 0, 0, 0, 0, 0, 0, 1, 2, 4) },
  bastion: { count: C10(0, 0, 0, 0, 0, 0, 0, 0, 1, 1), max: C10(0, 0, 0, 0, 0, 0, 0, 0, 1, 3) },
  wall: { count: C10(20, 40, 60, 90, 120, 160, 200, 240, 260, 280), max: C10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) },
  spring: { count: C10(0, 0, 1, 2, 3, 4, 4, 5, 6, 6), max: C10(0, 0, 1, 1, 2, 2, 3, 3, 4, 4) },
  amine: { count: C10(0, 1, 2, 3, 4, 5, 6, 6, 7, 8), max: C10(0, 1, 1, 2, 2, 3, 3, 4, 4, 4) },
  airbomb: { count: C10(0, 0, 0, 1, 2, 2, 3, 3, 4, 4), max: C10(0, 0, 0, 1, 1, 2, 2, 3, 4, 4) },
  anchor: { count: C10(0, 0, 0, 0, 0, 0, 0, 0, 0, 0), max: C10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1) },
  tree: { count: C10(99, 99, 99, 99, 99, 99, 99, 99, 99, 99), max: C10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1) },
  rock: { count: C10(99, 99, 99, 99, 99, 99, 99, 99, 99, 99), max: C10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1) },
};

// island usable radius grows with the Core (tiles from the centre)
export const ISLAND_RADIUS = [13, 14, 15, 16, 17, 18, 18.5, 19, 19.5, 20];

// ---------------------------------------------------------------- troops (8 research levels)
const T = (o) => ({ levels: 8, ...o });
export const TROOPS = {
  sentinel: T({ name: 'Sentinel', space: 1, gate: 1, cost: 25, time: 4, hp: geo(110, 1.2, 8), dmg: geo(14, 1.2, 8), rate: 1.0, range: 0.9, speed: 2.4, air: false, target: 'any', color: 0x3f7fd9, desc: 'Sword-and-shield guardian of the rift. Steady and brave.' }),
  archer: T({ name: 'Ember Archer', space: 1, gate: 1, cost: 40, time: 5, hp: geo(45, 1.2, 8), dmg: geo(13, 1.2, 8), rate: 1.0, range: 4.2, speed: 2.7, air: false, target: 'any', proj: 'arrow', color: 0xe0603a, desc: 'Shoots burning arrows over walls from a safe distance.' }),
  raider: T({ name: 'Raider', space: 1, gate: 2, cost: 50, time: 5, hp: geo(55, 1.2, 8), dmg: geo(12, 1.2, 8), rate: 0.8, range: 0.8, speed: 4.2, air: false, target: 'loot', lootMul: 2, color: 0x2fa36b, desc: 'Quick masked thief. Goes straight for Sunstone and Aether and hits them hard.' }),
  sapper: T({ name: 'Sapper', space: 2, gate: 2, cost: 120, time: 8, hp: geo(40, 1.2, 8), dmg: geo(320, 1.25, 8), rate: 1, range: 0.6, speed: 3.6, air: false, target: 'wall', bomb: 1.6, color: 0xc9a227, desc: 'Carries an unstable aether charge. Throws itself at walls and blows a hole.' }),
  colossus: T({ name: 'Colossus', space: 5, gate: 3, cost: 300, time: 20, hp: geo(1100, 1.2, 8), dmg: geo(40, 1.2, 8), rate: 2.0, range: 1.2, speed: 1.4, air: false, target: 'defence', color: 0x8a7f6c, desc: 'A walking statue of island stone. Ignores everything except defences.' }),
  skyray: T({ name: 'Skyray', space: 4, gate: 4, cost: 280, time: 16, hp: geo(260, 1.2, 8), dmg: geo(48, 1.2, 8), rate: 1.4, range: 2.8, speed: 3.0, air: true, target: 'any', proj: 'bolt', color: 0x46c3d6, desc: 'A glowing manta that glides over walls and spits plasma.' }),
  mender: T({ name: 'Mender', space: 5, gate: 5, cost: 450, time: 24, hp: geo(380, 1.18, 8), heal: geo(32, 1.22, 8), rate: 1.0, range: 3.5, speed: 2.6, air: true, target: 'heal', color: 0xf06fa4, desc: 'A floating lotus drone that heals troops around it. It cannot attack.' }),
  phantom: T({ name: 'Phantom', space: 3, gate: 6, cost: 320, time: 14, hp: geo(220, 1.2, 8), dmg: geo(70, 1.22, 8), rate: 1.1, range: 0.9, speed: 3.4, air: false, target: 'defence', stealth: 4, color: 0x6a5acd, desc: 'Steps out of phase. Defences cannot see it until it strikes, and it fades again after.' }),
  weaver: T({ name: 'Weaver', space: 6, gate: 7, cost: 500, time: 26, hp: geo(420, 1.2, 8), dmg: geo(30, 1.2, 8), rate: 1.3, range: 4.5, speed: 2.2, air: false, target: 'any', proj: 'bolt', summon: 'wisp', summonEvery: 7, summonN: 2, color: 0x9a6bff, desc: 'Weaves time-thread into wisps: two little fighters every seven seconds.' }),
  wisp: T({ name: 'Wisp', space: 0, gate: 99, cost: 0, time: 0, hp: geo(60, 1.2, 8), dmg: geo(16, 1.2, 8), rate: 0.8, range: 0.7, speed: 3.8, air: false, target: 'any', color: 0xc9a2ff, life: 14, desc: 'A spark of woven time. It fades after a while.' }),
  ram: T({ name: 'Siege Ram', space: 10, gate: 7, cost: 900, time: 45, hp: geo(2600, 1.18, 8), dmg: geo(260, 1.2, 8), wallMul: 3, rate: 1.6, range: 1.3, speed: 1.8, air: false, target: 'core', color: 0x7a5a3a, desc: 'A rolling battering ram. It drives straight at the Aeon Core and smashes walls in the way.' }),
  aegis: T({ name: 'Aegis', space: 6, gate: 8, cost: 600, time: 28, hp: geo(1500, 1.18, 8), dmg: geo(35, 1.2, 8), rate: 1.4, range: 1.0, speed: 2.0, air: false, target: 'any', aura: 3.5, shield: 0.3, color: 0xd9c27a, desc: 'Raises a shield dome. Troops near it take 30% less damage.' }),
  king: T({ name: 'The Still King', space: 0, gate: 99, cost: 0, time: 0, hp: geo(15000, 1, 8), dmg: geo(170, 1, 8), rate: 1.5, range: 1.8, aoe: 2.6, speed: 1.9, air: false, target: 'any', color: 0xc9d8ff, desc: 'The last Timekeeper\'s student, who would stop every clock.' }),
  hawk: T({ name: 'Storm Hawk', space: 5, gate: 9, cost: 520, time: 22, hp: geo(400, 1.2, 8), dmg: geo(85, 1.2, 8), rate: 1.6, range: 2.4, speed: 4.4, air: true, target: 'defence', proj: 'bolt', color: 0x2fa8ff, desc: 'A fast mechanical hawk that dives only at defences.' }),
};
export const ARMY_TROOPS = Object.keys(TROOPS).filter((k) => TROOPS[k].gate < 99);
export const SWIFT_TIME = 90;

// ---------------------------------------------------------------- heroes (10 levels via their altar)
export const HEROES = {
  kairo: {
    name: 'Kairo', title: 'the Time-Mage', altar: 'altar_kairo', hp: geo(650, 1.12, 10), dmg: geo(45, 1.12, 10), rate: 1.2, range: 4.5, speed: 2.6, air: false, proj: 'bolt', target: 'any', color: 0x7f6bff,
    ability: { name: 'Hourglass', desc: 'Freezes every defence near Kairo for 6 seconds and heals him.', radius: 6, dur: 6, heal: 0.4 },
    passive: { name: 'Quickening', desc: 'Troops near Kairo attack 15% faster.', radius: 4, haste: 0.15 },
  },
  valka: {
    name: 'Valka', title: 'the Warrior Queen', altar: 'altar_valka', hp: geo(1600, 1.12, 10), dmg: geo(80, 1.12, 10), rate: 1.1, range: 1.1, speed: 2.4, air: false, target: 'any', color: 0xd94f4f,
    ability: { name: 'Crimson Whirl', desc: 'Spins for 5 seconds, hitting everything around her, and takes half damage.', radius: 2.2, dur: 5, dmgMul: 2.5 },
    passive: { name: 'Banner', desc: 'Troops near Valka take 15% less damage.', radius: 4, guard: 0.15 },
  },
  gear: {
    name: 'Gearhawk', title: 'the Mechanical Archer', altar: 'altar_gear', hp: geo(900, 1.12, 10), dmg: geo(90, 1.12, 10), rate: 1.4, range: 6.5, speed: 2.5, air: false, proj: 'arrow', target: 'defence', color: 0x46c3d6,
    ability: { name: 'Clockwork Volley', desc: 'Fires ten arrows that burst on everything in a wide area.', radius: 4, shots: 10, dmgMul: 1.6 },
    passive: { name: 'Long Sight', desc: 'Shoots over walls from very far away.', radius: 0 },
  },
};

// ---------------------------------------------------------------- Chrono Powers (5 research levels)
export const POWERS = {
  starfall: { name: 'Starfall', core: 1, cost: 200, radius: 3.2, dmg: geo(220, 1.25, 5), dur: 2.4, color: 0xffa040, desc: 'Calls down a shower of meteors on an area.' },
  haste: { name: 'Haste', core: 2, cost: 250, radius: 4.5, dur: geo(8, 1.08, 5, false), color: 0xff4fb0, desc: 'Troops in the circle move and attack twice as fast.' },
  renewal: { name: 'Renewal', core: 3, cost: 300, radius: 4.5, heal: geo(30, 1.3, 5), dur: 8, color: 0x7fe08a, desc: 'Heals troops standing in the circle, every second.' },
  stasis: { name: 'Stasis', core: 4, cost: 400, radius: 4, dur: geo(5, 1.1, 5, false), color: 0x7fd8ff, desc: 'Stops time. Defences and their shots freeze in mid-air.' },
  rewind: { name: 'Rewind', core: 5, cost: 500, radius: 4.5, back: 4, color: 0xc9a2ff, desc: 'Turns troops back 4 seconds in time, to the health they had then. Fallen troops return.' },
  gravity: { name: 'Gravity Well', core: 6, cost: 550, radius: 3.6, dmg: geo(60, 1.25, 5), dur: 5, color: 0x5a6bff, desc: 'A crushing well. Walls inside crumble and buildings take heavy damage every second.' },
  echo: { name: 'Echo', core: 7, cost: 650, radius: 3.5, dur: 12, copy: 0.45, color: 0xe6e6ff, desc: 'Every troop inside casts an echo of itself: a ghostly copy with less health that fights for 12 seconds.' },
  fastfwd: { name: 'Fast-Forward', core: 8, cost: 700, radius: 4.5, dur: 4, mul: 3, color: 0xffe14f, desc: 'Time runs three times faster inside: your troops, but also any defence caught in it.' },
};

export const POWER_SLOTS = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
export const POWER_MAX_LEVEL = 5;

export const CORE_UNLOCK_TEXT = [
  '',
  'Sky Lance, Aether Mine, Raider, Sapper, Haste',
  'Storm Coil, Comet Mortar, Laboratory, Clan Keep, Spring Trap, Colossus, Renewal',
  'Chrono Spire, Sky Mine, Kairo the Time-Mage, Skyray, Stasis',
  'Mender, Rewind, more of everything',
  'Valka the Warrior Queen, Phantom, Gravity Well',
  'Ember Beam, Weaver, Siege Ram, Echo',
  'Hydra Spire, Gearhawk, Aegis, Fast-Forward',
  'Time Bastion, Storm Hawk',
  'Max level citadel',
];

export function stat(arr, lvl) {
  if (!Array.isArray(arr)) return arr;
  return arr[Math.min(arr.length - 1, Math.max(0, lvl - 1))];
}
export const maxLevel = (type) => BUILDINGS[type].hp.length;

export const LEAGUES = [
  [0, 'Dust', '#9a8f80'], [200, 'Bronze', '#c98a4a'], [500, 'Silver', '#b8c4d0'], [900, 'Gold', '#e8c45a'],
  [1400, 'Crystal', '#7fd8ff'], [2000, 'Aeon', '#c9a2ff'], [2800, 'Eternal', '#ffffff'],
];
export function league(t) {
  let l = LEAGUES[0], i = 0;
  LEAGUES.forEach((x, k) => { if (t >= x[0]) { l = x; i = k; } });
  return { name: l[1], color: l[2], index: i };
}

// trophies won (or lost) by an attacker with `a` trophies against a defender with `d` (shared with the online server)
export const trophyGain = (stars, a, d) => (stars ? Math.max(4, Math.round(8 + stars * 6 + (d - a) / 60)) : -Math.max(4, Math.round(10 + (a - d) / 80)));
