var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/data.js
var GRID = 40;
var TICK = 1 / 30;
var BATTLE_TIME = 180;
var SCOUT_TIME = 30;
function geo(a, g, n, nice = true) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const v = a * Math.pow(g, i);
    out.push(nice ? niceRound(v) : Math.round(v));
  }
  return out;
}
__name(geo, "geo");
function niceRound(v) {
  if (v < 100) return Math.round(v);
  const p = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / p) * p;
}
__name(niceRound, "niceRound");
var cost = /* @__PURE__ */ __name((a, g, n, k) => geo(a, g, n).map((v) => [v, k]), "cost");
var L = /* @__PURE__ */ __name((...a) => a, "L");
var BUILDINGS = {
  core: {
    name: "Aeon Core",
    size: 4,
    cat: "core",
    hp: geo(1500, 1.24, 10),
    cost: [0, ...cost(1200, 2.05, 9, "sun")],
    time: [0, 20, 60, 150, 300, 600, 1200, 2400, 3600, 5400],
    store: geo(1e3, 1.75, 10),
    desc: "The heart of your citadel. Upgrade it to unlock new buildings, troops and powers. Destroy the enemy Core for a star."
  },
  mine: { name: "Sunstone Mine", size: 3, cat: "economy", hp: geo(400, 1.18, 10), cost: cost(150, 1.95, 10, "aether"), time: geo(5, 1.85, 10), rate: geo(200, 1.3, 10), cap: geo(1e3, 1.45, 10), desc: "Pulls golden Sunstone from the island rock." },
  well: { name: "Aether Well", size: 3, cat: "economy", hp: geo(400, 1.18, 10), cost: cost(150, 1.95, 10, "sun"), time: geo(5, 1.85, 10), rate: geo(200, 1.3, 10), cap: geo(1e3, 1.45, 10), desc: "Draws violet Aether up from the sea of time." },
  vault: { name: "Sunstone Vault", size: 3, cat: "economy", hp: geo(700, 1.2, 10), cost: cost(300, 1.95, 10, "aether"), time: geo(10, 1.85, 10), store: geo(3e3, 1.75, 10), desc: "Keeps your Sunstone safe. Raiders love it." },
  tank: { name: "Aether Tank", size: 3, cat: "economy", hp: geo(700, 1.2, 10), cost: cost(300, 1.95, 10, "sun"), time: geo(10, 1.85, 10), store: geo(3e3, 1.75, 10), desc: "A glass reservoir of Aether." },
  hut: { name: "Builder's Hut", size: 2, cat: "economy", hp: L(250), cost: L([0, "shard"]), time: L(0), desc: "Home of a builder. Each hut can work on one building at a time." },
  gate: { name: "Rift Gate", size: 3, cat: "army", hp: geo(500, 1.18, 9), cost: cost(200, 2, 9, "aether"), time: geo(10, 1.9, 9), desc: "Opens a rift to summon troops. Each level unlocks a new troop." },
  camp: { name: "War Camp", size: 4, cat: "army", hp: geo(400, 1.15, 8), cost: cost(250, 2.1, 8, "aether"), time: geo(10, 1.95, 8), housing: L(20, 30, 40, 50, 60, 70, 80, 90), desc: "Your army rests here. Each camp adds room for more troops." },
  lab: { name: "Laboratory", size: 3, cat: "army", hp: geo(500, 1.18, 8), cost: cost(1500, 2, 8, "aether"), time: geo(60, 1.8, 8), desc: "Research stronger troops and Chrono Powers. One study at a time." },
  keep: { name: "Clan Keep", size: 3, cat: "army", hp: geo(1e3, 1.2, 6), cost: cost(2e3, 2.2, 6, "sun"), time: geo(60, 2, 6), housing: L(10, 15, 20, 25, 30, 35), desc: "Holds reinforcement troops. They help when you attack, and burst out to defend when raiders come close." },
  altar_kairo: { name: "Altar of Kairo", size: 3, cat: "hero", hero: "kairo", hp: geo(600, 1.1, 10), cost: cost(5e3, 1.45, 10, "aether"), time: geo(120, 1.45, 10), desc: "Kairo the Time-Mage rests here. Upgrading the altar levels him up. He guards the altar when you are raided." },
  altar_valka: { name: "Altar of Valka", size: 3, cat: "hero", hero: "valka", hp: geo(600, 1.1, 10), cost: cost(2e4, 1.4, 10, "sun"), time: geo(240, 1.4, 10), desc: "Valka the Warrior Queen rests here. Upgrading the altar levels her up." },
  altar_gear: { name: "Altar of Gearhawk", size: 3, cat: "hero", hero: "gear", hp: geo(600, 1.1, 10), cost: cost(6e4, 1.35, 10, "aether"), time: geo(480, 1.35, 10), desc: "Gearhawk the Mechanical Archer rests here. Upgrading the altar levels him up." },
  pulse: { name: "Pulse Tower", size: 3, cat: "defence", hp: geo(400, 1.17, 10), cost: cost(800, 2, 10, "sun"), time: geo(15, 1.95, 10), dmg: geo(16, 1.2, 10), rate: 0.9, range: 8.5, air: true, ground: true, proj: "bolt", speed: 30, desc: "Fires fast pulses at ground and air troops. Its rings recharge between shots." },
  cannon: { name: "Arc Cannon", size: 3, cat: "defence", hp: geo(500, 1.18, 10), cost: cost(600, 2, 10, "sun"), time: geo(15, 1.95, 10), dmg: geo(55, 1.2, 10), rate: 1.6, range: 7.5, air: false, ground: true, proj: "ball", speed: 22, splash: 0.9, desc: "Heavy brass cannon. Ground only. Its barrel glows hot and recoils on every shot." },
  lance: { name: "Sky Lance", size: 3, cat: "defence", hp: geo(450, 1.18, 9), cost: cost(2500, 1.95, 9, "sun"), time: geo(30, 1.9, 9), dmg: geo(70, 1.22, 9), rate: 2.2, range: 10, air: true, ground: false, proj: "lance", speed: 34, burst: 3, desc: "Launches a burst of three crystal lances. Deadly to anything that flies." },
  coil: { name: "Storm Coil", size: 2, cat: "defence", hp: geo(600, 1.18, 8), cost: cost(4e3, 1.95, 8, "sun"), time: geo(45, 1.9, 8), dmg: geo(38, 1.22, 8), rate: 1.4, range: 6, air: true, ground: true, proj: "chain", chain: 4, desc: "Arcs lightning from troop to troop. You can see it build charge in its glass coil." },
  mortar: { name: "Comet Mortar", size: 3, cat: "defence", hp: geo(450, 1.18, 8), cost: cost(5e3, 1.95, 8, "sun"), time: geo(60, 1.85, 8), dmg: geo(42, 1.22, 8), rate: 4.5, range: 13, min: 4, air: false, ground: true, proj: "comet", speed: 11, splash: 1.8, desc: "Lobs burning comets far across the island. It cannot hit troops right next to it." },
  spire: { name: "Chrono Spire", size: 2, cat: "defence", hp: geo(700, 1.2, 7), cost: cost(9e3, 1.95, 7, "sun"), time: geo(90, 1.85, 7), dmg: geo(20, 1.25, 7), rate: 1, range: 7, air: true, ground: true, proj: "bolt", speed: 26, slow: 0.45, desc: "Bends time around it. Troops in its field move and attack at half speed." },
  beam: { name: "Ember Beam", size: 2, cat: "defence", hp: geo(1400, 1.15, 5), cost: cost(25e4, 1.5, 5, "sun"), time: geo(1800, 1.4, 5), dmg: geo(20, 1.25, 5), rate: 0.2, range: 7.5, air: true, ground: true, proj: "beam", ramp: 9, desc: "Locks a burning beam onto one troop. The longer it holds, the hotter it gets: up to nine times the damage." },
  hydra: { name: "Hydra Spire", size: 3, cat: "defence", hp: geo(2200, 1.15, 4), cost: cost(45e4, 1.5, 4, "sun"), time: geo(2400, 1.4, 4), dmg: geo(48, 1.2, 4), rate: 0.85, range: 9, air: true, ground: true, proj: "bolt", speed: 32, heads: 3, desc: "Three heads, three targets. Each head picks its own troop." },
  bastion: { name: "Time Bastion", size: 4, cat: "defence", hp: geo(4e3, 1.2, 3), cost: cost(9e5, 1.6, 3, "sun"), time: geo(3600, 1.5, 3), dmg: geo(160, 1.3, 3), rate: 3.5, range: 11, air: true, ground: true, proj: "erase", erase: 3, desc: "The ultimate tower. Its lance erases a troop's last three seconds: it is thrown back to where it stood, and pays for it in health." },
  wall: { name: "Phase Wall", size: 1, cat: "wall", hp: geo(300, 1.5, 10), cost: cost(50, 2.4, 10, "sun"), time: geo(0, 1, 10), desc: "Sandstone wall threaded with phase-light. Blocks ground troops." },
  // hidden traps: invisible to the attacker until they go off
  spring: { name: "Spring Trap", size: 1, cat: "trap", hp: L(1, 1, 1, 1), cost: cost(2e3, 2.2, 4, "sun"), time: L(0, 30, 120, 300), trigger: 1, launch: L(10, 12, 15, 18), desc: "Flings ground troops off the island. Holds up to its limit of army room." },
  amine: { name: "Aether Mine", size: 1, cat: "trap", hp: L(1, 1, 1, 1), cost: cost(400, 2.4, 4, "sun"), time: L(0, 20, 90, 240), trigger: 1.4, dmg: geo(90, 1.35, 4), splash: 2.4, ground: true, desc: "A buried aether charge. Bursts when ground troops step close." },
  airbomb: { name: "Sky Mine", size: 1, cat: "trap", hp: L(1, 1, 1, 1), cost: cost(4e3, 2.2, 4, "sun"), time: L(0, 60, 180, 420), trigger: 4, dmg: geo(110, 1.35, 4), splash: 3, air: true, desc: "Floats unseen and bursts among flying troops." },
  // story bosses
  anchor: { name: "Anchor Stone", size: 2, cat: "boss", hp: L(4200), cost: L([0, "sun"]), time: L(0), desc: "Holds the Rewinding Citadel to its past. While any Anchor stands, the citadel heals back to how it was eight seconds before." },
  // obstacles on your own island (clear them for shards)
  tree: { name: "Old Tree", size: 2, cat: "obstacle", hp: L(1), cost: L([300, "sun"]), time: L(10), desc: "Clear it to make room. Sometimes hides Chrono Shards." },
  rock: { name: "Boulder", size: 2, cat: "obstacle", hp: L(1), cost: L([500, "aether"]), time: L(15), desc: "Clear it to make room. Sometimes hides Chrono Shards." }
};
var C10 = /* @__PURE__ */ __name((...a) => a, "C10");
var LIMITS = {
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
  rock: { count: C10(99, 99, 99, 99, 99, 99, 99, 99, 99, 99), max: C10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1) }
};
var T = /* @__PURE__ */ __name((o) => ({ levels: 8, ...o }), "T");
var TROOPS = {
  sentinel: T({ name: "Sentinel", space: 1, gate: 1, cost: 25, time: 4, hp: geo(110, 1.2, 8), dmg: geo(14, 1.2, 8), rate: 1, range: 0.9, speed: 2.4, air: false, target: "any", color: 4161497, desc: "Sword-and-shield guardian of the rift. Steady and brave." }),
  archer: T({ name: "Ember Archer", space: 1, gate: 1, cost: 40, time: 5, hp: geo(45, 1.2, 8), dmg: geo(13, 1.2, 8), rate: 1, range: 4.2, speed: 2.7, air: false, target: "any", proj: "arrow", color: 14704698, desc: "Shoots burning arrows over walls from a safe distance." }),
  raider: T({ name: "Raider", space: 1, gate: 2, cost: 50, time: 5, hp: geo(55, 1.2, 8), dmg: geo(12, 1.2, 8), rate: 0.8, range: 0.8, speed: 4.2, air: false, target: "loot", lootMul: 2, color: 3122027, desc: "Quick masked thief. Goes straight for Sunstone and Aether and hits them hard." }),
  sapper: T({ name: "Sapper", space: 2, gate: 2, cost: 120, time: 8, hp: geo(40, 1.2, 8), dmg: geo(320, 1.25, 8), rate: 1, range: 0.6, speed: 3.6, air: false, target: "wall", bomb: 1.6, color: 13214247, desc: "Carries an unstable aether charge. Throws itself at walls and blows a hole." }),
  colossus: T({ name: "Colossus", space: 5, gate: 3, cost: 300, time: 20, hp: geo(1100, 1.2, 8), dmg: geo(40, 1.2, 8), rate: 2, range: 1.2, speed: 1.4, air: false, target: "defence", color: 9076588, desc: "A walking statue of island stone. Ignores everything except defences." }),
  skyray: T({ name: "Skyray", space: 4, gate: 4, cost: 280, time: 16, hp: geo(260, 1.2, 8), dmg: geo(48, 1.2, 8), rate: 1.4, range: 2.8, speed: 3, air: true, target: "any", proj: "bolt", color: 4637654, desc: "A glowing manta that glides over walls and spits plasma." }),
  mender: T({ name: "Mender", space: 5, gate: 5, cost: 450, time: 24, hp: geo(380, 1.18, 8), heal: geo(32, 1.22, 8), rate: 1, range: 3.5, speed: 2.6, air: true, target: "heal", color: 15757220, desc: "A floating lotus drone that heals troops around it. It cannot attack." }),
  phantom: T({ name: "Phantom", space: 3, gate: 6, cost: 320, time: 14, hp: geo(220, 1.2, 8), dmg: geo(70, 1.22, 8), rate: 1.1, range: 0.9, speed: 3.4, air: false, target: "defence", stealth: 4, color: 6970061, desc: "Steps out of phase. Defences cannot see it until it strikes, and it fades again after." }),
  weaver: T({ name: "Weaver", space: 6, gate: 7, cost: 500, time: 26, hp: geo(420, 1.2, 8), dmg: geo(30, 1.2, 8), rate: 1.3, range: 4.5, speed: 2.2, air: false, target: "any", proj: "bolt", summon: "wisp", summonEvery: 7, summonN: 2, color: 10120191, desc: "Weaves time-thread into wisps: two little fighters every seven seconds." }),
  wisp: T({ name: "Wisp", space: 0, gate: 99, cost: 0, time: 0, hp: geo(60, 1.2, 8), dmg: geo(16, 1.2, 8), rate: 0.8, range: 0.7, speed: 3.8, air: false, target: "any", color: 13214463, life: 14, desc: "A spark of woven time. It fades after a while." }),
  ram: T({ name: "Siege Ram", space: 10, gate: 7, cost: 900, time: 45, hp: geo(2600, 1.18, 8), dmg: geo(260, 1.2, 8), wallMul: 3, rate: 1.6, range: 1.3, speed: 1.8, air: false, target: "core", color: 8018490, desc: "A rolling battering ram. It drives straight at the Aeon Core and smashes walls in the way." }),
  aegis: T({ name: "Aegis", space: 6, gate: 8, cost: 600, time: 28, hp: geo(1500, 1.18, 8), dmg: geo(35, 1.2, 8), rate: 1.4, range: 1, speed: 2, air: false, target: "any", aura: 3.5, shield: 0.3, color: 14271098, desc: "Raises a shield dome. Troops near it take 30% less damage." }),
  king: T({ name: "The Still King", space: 0, gate: 99, cost: 0, time: 0, hp: geo(15e3, 1, 8), dmg: geo(170, 1, 8), rate: 1.5, range: 1.8, aoe: 2.6, speed: 1.9, air: false, target: "any", color: 13228287, desc: "The last Timekeeper's student, who would stop every clock." }),
  hawk: T({ name: "Storm Hawk", space: 5, gate: 9, cost: 520, time: 22, hp: geo(400, 1.2, 8), dmg: geo(85, 1.2, 8), rate: 1.6, range: 2.4, speed: 4.4, air: true, target: "defence", proj: "bolt", color: 3123455, desc: "A fast mechanical hawk that dives only at defences." })
};
var ARMY_TROOPS = Object.keys(TROOPS).filter((k) => TROOPS[k].gate < 99);
var HEROES = {
  kairo: {
    name: "Kairo",
    title: "the Time-Mage",
    altar: "altar_kairo",
    hp: geo(650, 1.12, 10),
    dmg: geo(45, 1.12, 10),
    rate: 1.2,
    range: 4.5,
    speed: 2.6,
    air: false,
    proj: "bolt",
    target: "any",
    color: 8350719,
    ability: { name: "Hourglass", desc: "Freezes every defence near Kairo for 6 seconds and heals him.", radius: 6, dur: 6, heal: 0.4 },
    passive: { name: "Quickening", desc: "Troops near Kairo attack 15% faster.", radius: 4, haste: 0.15 }
  },
  valka: {
    name: "Valka",
    title: "the Warrior Queen",
    altar: "altar_valka",
    hp: geo(1600, 1.12, 10),
    dmg: geo(80, 1.12, 10),
    rate: 1.1,
    range: 1.1,
    speed: 2.4,
    air: false,
    target: "any",
    color: 14241615,
    ability: { name: "Crimson Whirl", desc: "Spins for 5 seconds, hitting everything around her, and takes half damage.", radius: 2.2, dur: 5, dmgMul: 2.5 },
    passive: { name: "Banner", desc: "Troops near Valka take 15% less damage.", radius: 4, guard: 0.15 }
  },
  gear: {
    name: "Gearhawk",
    title: "the Mechanical Archer",
    altar: "altar_gear",
    hp: geo(900, 1.12, 10),
    dmg: geo(90, 1.12, 10),
    rate: 1.4,
    range: 6.5,
    speed: 2.5,
    air: false,
    proj: "arrow",
    target: "defence",
    color: 4637654,
    ability: { name: "Clockwork Volley", desc: "Fires ten arrows that burst on everything in a wide area.", radius: 4, shots: 10, dmgMul: 1.6 },
    passive: { name: "Long Sight", desc: "Shoots over walls from very far away.", radius: 0 }
  }
};
var POWERS = {
  starfall: { name: "Starfall", core: 1, cost: 200, radius: 3.2, dmg: geo(220, 1.25, 5), dur: 2.4, color: 16752704, desc: "Calls down a shower of meteors on an area." },
  haste: { name: "Haste", core: 2, cost: 250, radius: 4.5, dur: geo(8, 1.08, 5, false), color: 16732080, desc: "Troops in the circle move and attack twice as fast." },
  renewal: { name: "Renewal", core: 3, cost: 300, radius: 4.5, heal: geo(30, 1.3, 5), dur: 8, color: 8380554, desc: "Heals troops standing in the circle, every second." },
  stasis: { name: "Stasis", core: 4, cost: 400, radius: 4, dur: geo(5, 1.1, 5, false), color: 8378623, desc: "Stops time. Defences and their shots freeze in mid-air." },
  rewind: { name: "Rewind", core: 5, cost: 500, radius: 4.5, back: 4, color: 13214463, desc: "Turns troops back 4 seconds in time, to the health they had then. Fallen troops return." },
  gravity: { name: "Gravity Well", core: 6, cost: 550, radius: 3.6, dmg: geo(60, 1.25, 5), dur: 5, color: 5925887, desc: "A crushing well. Walls inside crumble and buildings take heavy damage every second." },
  echo: { name: "Echo", core: 7, cost: 650, radius: 3.5, dur: 12, copy: 0.45, color: 15132415, desc: "Every troop inside casts an echo of itself: a ghostly copy with less health that fights for 12 seconds." },
  fastfwd: { name: "Fast-Forward", core: 8, cost: 700, radius: 4.5, dur: 4, mul: 3, color: 16769359, desc: "Time runs three times faster inside: your troops, but also any defence caught in it." }
};
function stat(arr, lvl) {
  if (!Array.isArray(arr)) return arr;
  return arr[Math.min(arr.length - 1, Math.max(0, lvl - 1))];
}
__name(stat, "stat");
var trophyGain = /* @__PURE__ */ __name((stars, a, d) => stars ? Math.max(4, Math.round(8 + stars * 6 + (d - a) / 60)) : -Math.max(4, Math.round(10 + (a - d) / 80)), "trophyGain");

// src/sim.js
var RESOURCE = /* @__PURE__ */ new Set(["core", "mine", "well", "vault", "tank"]);
var HIST_EVERY = 15;
var HIST_LEN = 9;
function rng(seed) {
  let a = seed += 1831565813;
  a = Math.imul(a ^ a >>> 15, a | 1);
  a ^= a + Math.imul(a ^ a >>> 7, a | 61);
  return [((a ^ a >>> 14) >>> 0) / 4294967296, seed];
}
__name(rng, "rng");
var onIsland = /* @__PURE__ */ __name((x, z) => {
  const c = GRID / 2, dx = x - c, dz = z - c;
  return dx * dx + dz * dz <= (GRID / 2 + 0.5) ** 2;
}, "onIsland");
var unitDef = /* @__PURE__ */ __name((type) => TROOPS[type] || HEROES[type], "unitDef");
function createBattle(base, army, seed = 1) {
  const occ = new Int16Array(GRID * GRID).fill(-1);
  const list = base.buildings.filter((b) => BUILDINGS[b.type] && BUILDINGS[b.type].cat !== "obstacle");
  const buildings = list.map((b, i) => {
    const d = BUILDINGS[b.type];
    const size = d.size, trap = d.cat === "trap";
    const mover = base.boss?.type === "crawler" && b.type === "core";
    if (!trap && !mover) {
      for (let x = b.x; x < b.x + size; x++) for (let z = b.z; z < b.z + size; z++) if (x >= 0 && z >= 0 && x < GRID && z < GRID) occ[z * GRID + x] = i;
    }
    const hp = stat(d.hp, b.lvl);
    return {
      id: i,
      type: b.type,
      lvl: b.lvl,
      x: b.x,
      z: b.z,
      size,
      cx: b.x + size / 2,
      cz: b.z + size / 2,
      hp,
      maxHp: hp,
      dead: false,
      cool: 0,
      aim: i * 1.7 % 6.28,
      target: -1,
      targets: [],
      burst: 0,
      burstT: 0,
      ramp: 0,
      loot: { sun: 0, aether: 0 },
      taken: { sun: 0, aether: 0 },
      def: d.cat === "defence",
      wall: d.cat === "wall",
      trap,
      hidden: trap,
      frozen: false,
      fast: 1,
      hitT: 0,
      released: false,
      hh: [hp],
      mover: mover ? { r: base.boss.r || 4.5, a: 0, speed: base.boss.speed || 0.06 } : null
    };
  });
  const pool = base.loot || { sun: 0, aether: 0 };
  for (const key of ["sun", "aether"]) {
    const w8 = /* @__PURE__ */ __name((b) => b.type === "core" ? 1 : b.type === "mine" || b.type === "well" ? 0.6 : 1.4, "w8");
    const holders = buildings.filter((b) => b.type === "core" || (key === "sun" ? ["mine", "vault"] : ["well", "tank"]).includes(b.type));
    const w = holders.reduce((s2, b) => s2 + w8(b), 0) || 1;
    for (const b of holders) b.loot[key] = Math.floor(pool[key] * w8(b) / w);
  }
  const counted = buildings.filter((b) => !b.wall && !b.trap).length;
  const s = {
    static: { occ },
    tick: 0,
    t: 0,
    seed: seed >>> 0,
    phase: "scout",
    battleT: 0,
    scoutT: SCOUT_TIME,
    buildings,
    troops: [],
    projs: [],
    zones: [],
    events: [],
    nextId: 1,
    army: {
      troops: { ...army.troops },
      powers: { ...army.powers || {} },
      levels: { ...army.levels || {} },
      powerLevels: { ...army.powerLevels || {} },
      heroes: { ...army.heroes || {} },
      keep: { ...army.keep || {} },
      troopLvl: army.troopLvl || 1,
      powerLvl: army.powerLvl || 1,
      used: {},
      abilities: {}
    },
    garrison: { ...base.garrison || {} },
    garrisonLvl: base.garrisonLvl || 1,
    boss: base.boss ? { ...base.boss } : null,
    phase2: false,
    limit: base.limit || BATTLE_TIME,
    rewT: 0,
    deployedAny: false,
    counted,
    destroyed: 0,
    pct: 0,
    stars: 0,
    coreDown: false,
    loot: { sun: 0, aether: 0 },
    ended: false,
    result: null
  };
  for (const b of buildings) {
    const hero = BUILDINGS[b.type].hero;
    if (hero) spawnUnit(s, hero, "def", b.cx, b.cz + b.size / 2 + 0.4, b.lvl, { home: b.id, hero: true });
  }
  return s;
}
__name(createBattle, "createBattle");
function rand(s) {
  const [v, n] = rng(s.seed);
  s.seed = n;
  return v;
}
__name(rand, "rand");
function lvlOf(s, type) {
  return s.army.levels[type] || s.army.troopLvl || 1;
}
__name(lvlOf, "lvlOf");
function powLvl(s, type) {
  return s.army.powerLevels[type] || s.army.powerLvl || 1;
}
__name(powLvl, "powLvl");
function distToB(b, x, z) {
  const dx = Math.max(b.x - x, 0, x - (b.x + b.size));
  const dz = Math.max(b.z - z, 0, z - (b.z + b.size));
  return Math.hypot(dx, dz);
}
__name(distToB, "distToB");
function spawnUnit(s, type, team, x, z, lvl, extra = {}) {
  const d = unitDef(type);
  const hp = stat(d.hp, lvl);
  const t = {
    id: s.nextId++,
    type,
    team,
    lvl,
    x,
    z,
    y: d.air ? 2.6 : 0,
    hp,
    maxHp: hp,
    dead: false,
    air: !!d.air,
    target: -1,
    foe: -1,
    path: null,
    pi: 0,
    cool: 0.3 + rand(s) * 0.4,
    face: team === "def" ? Math.PI : 0,
    moving: false,
    attacking: false,
    hist: [hp],
    hx: [x],
    hz: [z],
    deadT: 0,
    slowed: false,
    hasted: false,
    bornT: s.t,
    hero: !!HEROES[type],
    hidden: !!d.stealth,
    seenT: 0,
    summonT: d.summonEvery || 0,
    life: d.life || 0,
    whirlT: 0,
    ...extra
  };
  s.troops.push(t);
  return t;
}
__name(spawnUnit, "spawnUnit");
function canDeploy(s, x, z) {
  if (x < 0.5 || z < 0.5 || x > GRID - 0.5 || z > GRID - 0.5 || !onIsland(x, z)) return false;
  const tx = Math.floor(x), tz = Math.floor(z);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const ix = tx + dx, iz = tz + dz;
    if (ix < 0 || iz < 0 || ix >= GRID || iz >= GRID) continue;
    const bi = s.static.occ[iz * GRID + ix];
    if (bi >= 0 && !s.buildings[bi].dead) return false;
  }
  return true;
}
__name(canDeploy, "canDeploy");
function applyInput(s, inp) {
  if (s.ended) return false;
  const A = s.army;
  if (inp.k === "end") {
    finish(s, "surrender");
    return true;
  }
  if (inp.k === "troop" || inp.k === "hero" || inp.k === "keep") {
    if (!canDeploy(s, inp.x, inp.z)) return false;
    if (inp.k === "troop") {
      if (!(A.troops[inp.type] > 0)) return false;
      A.troops[inp.type]--;
      const t = spawnUnit(s, inp.type, "atk", inp.x, inp.z, lvlOf(s, inp.type));
      s.events.push({ e: "deploy", id: t.id, type: t.type, x: t.x, z: t.z });
    } else if (inp.k === "hero") {
      if (!A.heroes[inp.type] || A.used[inp.type]) return false;
      A.used[inp.type] = true;
      const t = spawnUnit(s, inp.type, "atk", inp.x, inp.z, A.heroes[inp.type]);
      s.events.push({ e: "deploy", id: t.id, type: t.type, x: t.x, z: t.z, hero: true });
    } else {
      if (A.used.keep || !Object.values(A.keep).some((n) => n > 0)) return false;
      A.used.keep = true;
      let k = 0;
      for (const [type, n] of Object.entries(A.keep)) for (let i = 0; i < n; i++, k++) {
        const a = k * 2.4;
        const t = spawnUnit(s, type, "atk", inp.x + Math.cos(a) * 0.4, inp.z + Math.sin(a) * 0.4, lvlOf(s, type));
        s.events.push({ e: "deploy", id: t.id, type: t.type, x: t.x, z: t.z });
      }
      A.keep = {};
    }
    startBattle(s);
    return true;
  }
  if (inp.k === "ability") {
    const h = s.troops.find((t) => t.type === inp.type && t.team === "atk" && t.hero && !t.dead);
    if (!h || A.abilities[inp.type]) return false;
    A.abilities[inp.type] = true;
    heroAbility(s, h);
    return true;
  }
  if (inp.k === "power") {
    if (!(A.powers[inp.type] > 0) || !onIsland(inp.x, inp.z)) return false;
    A.powers[inp.type]--;
    const p = POWERS[inp.type];
    const lvl = powLvl(s, inp.type);
    const z = { id: s.nextId++, type: inp.type, x: inp.x, z: inp.z, r: p.radius, t: 0, dur: stat(p.dur, lvl) || 0.5, lvl, acc: 0 };
    s.zones.push(z);
    s.events.push({ e: "power", type: inp.type, x: inp.x, z: inp.z, r: p.radius, dur: z.dur });
    if (inp.type === "rewind") doRewind(s, z);
    if (inp.type === "echo") doEcho(s, z);
    startBattle(s);
    return true;
  }
  return false;
}
__name(applyInput, "applyInput");
function startBattle(s) {
  if (s.phase === "scout") {
    s.phase = "battle";
    s.events.push({ e: "start" });
  }
  s.deployedAny = true;
}
__name(startBattle, "startBattle");
function doRewind(s, z) {
  for (const t of s.troops) {
    if (t.team !== "atk" || Math.hypot(t.x - z.x, t.z - z.z) > z.r) continue;
    const old = t.hist[0];
    if (t.dead) {
      if (s.t - t.deadT <= 4 && old > 0 && !t.launched) {
        t.dead = false;
        t.hp = old;
        t.target = -1;
        t.path = null;
        s.events.push({ e: "revive", id: t.id });
      }
    } else if (old > t.hp) {
      t.hp = Math.min(t.maxHp, old);
      s.events.push({ e: "rewound", id: t.id });
    }
  }
}
__name(doRewind, "doRewind");
function doEcho(s, z) {
  const copy = POWERS.echo.copy;
  const src = s.troops.filter((t) => t.team === "atk" && !t.dead && !t.echo && Math.hypot(t.x - z.x, t.z - z.z) <= z.r);
  for (const t of src) {
    const e = spawnUnit(s, t.type, "atk", t.x + 0.4, t.z + 0.4, t.lvl, { echo: true, life: z.dur });
    e.hp = e.maxHp = Math.max(1, Math.round(t.maxHp * copy));
    s.events.push({ e: "echo", id: e.id, from: t.id });
  }
}
__name(doEcho, "doEcho");
function heroAbility(s, h) {
  const H2 = HEROES[h.type].ability;
  s.events.push({ e: "ability", id: h.id, type: h.type, x: h.x, z: h.z });
  if (h.type === "kairo") {
    s.zones.push({ id: s.nextId++, type: "hourglass", x: h.x, z: h.z, r: H2.radius, t: 0, dur: H2.dur, lvl: 1, acc: 0 });
    h.hp = Math.min(h.maxHp, h.hp + h.maxHp * H2.heal);
  } else if (h.type === "valka") {
    h.whirlT = H2.dur;
  } else if (h.type === "gear") {
    const dmg = stat(HEROES.gear.dmg, h.lvl) * H2.dmgMul;
    const tgt = h.target >= 0 ? s.buildings[h.target] : null;
    const cx = tgt ? tgt.cx : h.x + Math.sin(h.face) * 4, cz = tgt ? tgt.cz : h.z + Math.cos(h.face) * 4;
    for (let i = 0; i < H2.shots; i++) {
      const a = rand(s) * Math.PI * 2, r = Math.sqrt(rand(s)) * H2.radius;
      s.projs.push({ id: s.nextId++, kind: "arrow", x: h.x, y: 1.2, z: h.z, sx: h.x, sy: 1.2, sz: h.z, tx: cx + Math.cos(a) * r, ty: 0.4, tz: cz + Math.sin(a) * r, arc: 2.5, flight: 0.7 + i * 0.04, dmg, areaB: 1.2, t: 0, from: h.id });
    }
  }
}
__name(heroAbility, "heroAbility");
var OPEN = new Int32Array(GRID * GRID * 8);
var G = new Float32Array(GRID * GRID);
var F = new Float32Array(GRID * GRID);
var FROM = new Int32Array(GRID * GRID);
var STAMP = new Int32Array(GRID * GRID);
var stampN = 0;
function findPath(s, sx, sz, goal, range, wallCost = 1) {
  const occ = s.static.occ, B = s.buildings;
  const start = Math.max(0, Math.min(GRID - 1, Math.floor(sz))) * GRID + Math.max(0, Math.min(GRID - 1, Math.floor(sx)));
  stampN++;
  const isGoal = /* @__PURE__ */ __name((i) => distToB(goal, i % GRID + 0.5, Math.floor(i / GRID) + 0.5) <= range + 0.2, "isGoal");
  const h = /* @__PURE__ */ __name((i) => Math.max(0, distToB(goal, i % GRID + 0.5, Math.floor(i / GRID) + 0.5) - range), "h");
  let n = 0;
  STAMP[start] = stampN;
  G[start] = 0;
  F[start] = h(start);
  FROM[start] = -1;
  OPEN[n++] = start;
  let found = -1, iter = 0;
  while (n > 0 && iter++ < 4e3) {
    let bi = 0;
    for (let k = 1; k < n; k++) if (F[OPEN[k]] < F[OPEN[bi]]) bi = k;
    const cur = OPEN[bi];
    OPEN[bi] = OPEN[--n];
    if (isGoal(cur)) {
      found = cur;
      break;
    }
    const cx = cur % GRID, cz = cur / GRID | 0;
    for (let d = 0; d < 8; d++) {
      const dx = [1, -1, 0, 0, 1, 1, -1, -1][d], dz = [0, 0, 1, -1, 1, -1, 1, -1][d];
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue;
      const ni = nz * GRID + nx;
      if (!onIsland(nx + 0.5, nz + 0.5)) continue;
      const ob = occ[ni];
      let cost2 = d < 4 ? 1 : 1.4142;
      if (ob >= 0 && !B[ob].dead && B[ob] !== goal) {
        if (B[ob].wall) cost2 += (9 + B[ob].hp / 120) * wallCost;
        else continue;
      }
      if (d >= 4) {
        const a = occ[cz * GRID + nx], b = occ[nz * GRID + cx];
        if (a >= 0 && !B[a].dead && !B[a].wall && B[a] !== goal || b >= 0 && !B[b].dead && !B[b].wall && B[b] !== goal) continue;
      }
      const g = G[cur] + cost2;
      if (STAMP[ni] === stampN && g >= G[ni]) continue;
      STAMP[ni] = stampN;
      G[ni] = g;
      F[ni] = g + h(ni) * 1.05;
      FROM[ni] = cur;
      if (n < OPEN.length) OPEN[n++] = ni;
    }
  }
  if (found < 0) return null;
  const path = [];
  for (let i = found; i !== -1 && i !== start; i = FROM[i]) path.push(i);
  path.reverse();
  return path;
}
__name(findPath, "findPath");
function pickTarget(s, t) {
  const want = unitDef(t.type).target;
  let best = -1, bd = 1e9;
  const consider = /* @__PURE__ */ __name((filter) => {
    for (const b of s.buildings) {
      if (b.dead || b.trap || !filter(b)) continue;
      const dist = distToB(b, t.x, t.z);
      if (dist < bd) {
        bd = dist;
        best = b.id;
      }
    }
  }, "consider");
  if (want === "defence") consider((b) => b.def);
  else if (want === "loot") consider((b) => RESOURCE.has(b.type));
  else if (want === "wall") consider((b) => b.wall);
  else if (want === "core") consider((b) => b.type === "core");
  if (best < 0) consider((b) => !b.wall);
  return best;
}
__name(pickTarget, "pickTarget");
function retarget(s, t) {
  t.target = -1;
  if (!t.air && t.team === "atk") {
    for (const o of s.troops) {
      if (o === t || o.dead || o.team !== "atk" || o.type !== t.type || o.target < 0) continue;
      const b = s.buildings[o.target];
      if (b.dead || b.wall || Math.hypot(o.x - t.x, o.z - t.z) > 1.6) continue;
      if (unitDef(t.type).target === "defence" && !b.def) continue;
      t.target = o.target;
      break;
    }
  }
  if (t.target < 0) t.target = pickTarget(s, t);
  t.path = null;
  t.pi = 0;
  if (t.target < 0 || t.air) return;
  const d = unitDef(t.type);
  const goal = s.buildings[t.target];
  const path = findPath(s, t.x, t.z, goal, d.range, d.wallMul ? 0.25 : 1);
  if (!path) {
    t.path = [];
    return;
  }
  const occ = s.static.occ;
  for (let k = 0; k < path.length; k++) {
    const ob = occ[path[k]];
    if (ob >= 0 && s.buildings[ob].wall && !s.buildings[ob].dead && s.buildings[ob] !== goal) {
      t.target = ob;
      t.path = path.slice(0, Math.max(0, k));
      t.pi = 0;
      return;
    }
  }
  t.path = path;
}
__name(retarget, "retarget");
function damageBuilding(s, b, amt, src) {
  if (b.dead || amt <= 0 || b.trap) return;
  b.hp -= amt;
  b.hitT = 0.15;
  for (const k of ["sun", "aether"]) {
    if (!b.loot[k]) continue;
    const due = Math.floor(b.loot[k] * (1 - Math.max(0, b.hp) / b.maxHp));
    if (due > b.taken[k]) {
      s.loot[k] += due - b.taken[k];
      b.taken[k] = due;
    }
  }
  if (b.hp <= 0) {
    b.hp = 0;
    b.dead = true;
    if (b.type === "core" && s.boss?.type === "king" && !s.phase2) s.pendingPhase2 = true;
    s.events.push({ e: "destroyed", id: b.id, type: b.type, src });
    if (!b.wall) {
      s.destroyed++;
      s.pct = Math.floor(s.destroyed / s.counted * 100);
    }
    if (b.type === "core") s.coreDown = true;
    updateStars(s);
    for (const t of s.troops) if (!t.dead && t.target === b.id) {
      t.target = -1;
      t.path = null;
    }
    if (b.wall) {
      for (const t of s.troops) if (!t.dead && !t.air && t.target >= 0 && s.buildings[t.target].wall) t.target = -1;
    }
  }
}
__name(damageBuilding, "damageBuilding");
function guardOf(s, t) {
  if (t.team !== "atk") return 1;
  let red = 0;
  if (t.whirlT > 0) red = 0.5;
  for (const o of s.troops) {
    if (o.dead || o.team !== "atk" || o === t) continue;
    const r = Math.hypot(o.x - t.x, o.z - t.z);
    if (o.type === "valka" && r <= HEROES.valka.passive.radius) red = Math.max(red, HEROES.valka.passive.guard);
    if (o.type === "aegis" && r <= TROOPS.aegis.aura) red = Math.max(red, TROOPS.aegis.shield);
  }
  if (t.type === "aegis") red = Math.max(red, TROOPS.aegis.shield);
  return 1 - red;
}
__name(guardOf, "guardOf");
function damageUnit(s, t, amt, kind) {
  if (t.dead) return;
  t.hp -= amt * guardOf(s, t);
  if (t.hp <= 0) {
    t.hp = 0;
    t.dead = true;
    t.deadT = s.t;
    s.events.push({ e: "death", id: t.id, type: t.type, team: t.team, kind });
    if (t.boss) {
      s.destroyed++;
      s.pct = Math.floor(s.destroyed / s.counted * 100);
      s.events.push({ e: "bossdown", id: t.id });
      updateStars(s);
    }
  }
}
__name(damageUnit, "damageUnit");
function updateStars(s) {
  const st = (s.pct >= 50 ? 1 : 0) + (s.coreDown ? 1 : 0) + (s.pct >= 100 ? 1 : 0);
  if (st > s.stars) {
    s.stars = st;
    s.events.push({ e: "star", n: st });
  }
  if (s.pct >= 100) finish(s, "cleared");
}
__name(updateStars, "updateStars");
function finish(s, why) {
  if (s.ended) return;
  s.ended = true;
  s.result = { why, stars: s.stars, pct: s.pct, loot: { ...s.loot }, time: s.battleT };
  s.events.push({ e: "end", why });
}
__name(finish, "finish");
function step(s) {
  if (s.ended) return;
  const dt = TICK;
  s.tick++;
  s.t += dt;
  if (s.phase === "scout") {
    s.scoutT -= dt;
    if (s.scoutT <= 0) {
      s.phase = "battle";
      s.events.push({ e: "start" });
    }
    return;
  }
  s.battleT += dt;
  if (s.battleT >= s.limit) {
    finish(s, "time");
    return;
  }
  bossStep(s, dt);
  zonesStep(s, dt);
  const inZone = /* @__PURE__ */ __name((type, x, z) => {
    for (const q of s.zones) if (q.type === type && (x - q.x) ** 2 + (z - q.z) ** 2 <= q.r * q.r) return q;
    return null;
  }, "inZone");
  const atk = s.troops.filter((t) => !t.dead && t.team === "atk");
  const visible = /* @__PURE__ */ __name((t) => !t.hidden, "visible");
  for (const b of s.buildings) {
    if (!b.trap || b.dead) continue;
    const d = BUILDINGS[b.type];
    const hit = atk.find((t) => (b.type === "airbomb" ? t.air : !t.air) && Math.hypot(t.x - b.cx, t.z - b.cz) <= d.trigger);
    if (!hit) continue;
    b.dead = true;
    b.hidden = false;
    s.events.push({ e: "trap", id: b.id, type: b.type, x: b.cx, z: b.cz });
    if (b.type === "spring") {
      let room = stat(d.launch, b.lvl);
      const ids = [];
      for (const t of atk) {
        const sp = TROOPS[t.type]?.space ?? 25;
        if (t.air || t.hero || Math.hypot(t.x - b.cx, t.z - b.cz) > 1.3 || sp > room) continue;
        room -= sp;
        t.launched = true;
        ids.push(t.id);
        damageUnit(s, t, 1e9, "spring");
      }
      s.events.push({ e: "launch", ids, x: b.cx, z: b.cz });
    } else {
      const dmg = stat(d.dmg, b.lvl);
      for (const t of atk) if ((b.type === "airbomb" ? t.air : !t.air) && Math.hypot(t.x - b.cx, t.z - b.cz) <= d.splash) damageUnit(s, t, dmg, b.type);
    }
  }
  for (const b of s.buildings) {
    if (b.type !== "keep" || b.released || !Object.values(s.garrison).some((n) => n > 0)) continue;
    if (!atk.some((t) => Math.hypot(t.x - b.cx, t.z - b.cz) <= 7) && !b.dead) continue;
    b.released = true;
    let k = 0;
    for (const [type, n] of Object.entries(s.garrison)) for (let i = 0; i < n; i++, k++) {
      const a = k * 2.4;
      spawnUnit(s, type, "def", b.cx + Math.cos(a) * (b.size / 2 + 0.4), b.cz + Math.sin(a) * (b.size / 2 + 0.4), s.garrisonLvl, { home: b.id });
    }
    s.events.push({ e: "garrison", id: b.id });
  }
  for (const b of s.buildings) {
    if (b.hitT > 0) b.hitT -= dt;
    if (b.dead || !b.def) continue;
    b.frozen = !!(inZone("stasis", b.cx, b.cz) || inZone("hourglass", b.cx, b.cz));
    if (b.frozen) continue;
    const ff = inZone("fastfwd", b.cx, b.cz);
    const bdt = dt * (ff ? POWERS.fastfwd.mul : 1);
    const d = BUILDINGS[b.type];
    if (b.cool > 0) b.cool -= bdt;
    const reach = d.range + b.size * 0.35;
    const valid = /* @__PURE__ */ __name((t) => !t.dead && t.team === "atk" && visible(t) && (t.air ? d.air : d.ground) && (() => {
      const r = Math.hypot(t.x - b.cx, t.z - b.cz);
      return r <= reach && (!d.min || r >= d.min);
    })(), "valid");
    let tgt = b.target >= 0 ? s.troops.find((t) => t.id === b.target) : null;
    if (!tgt || !valid(tgt) || d.splash && s.tick % 60 === 0) {
      tgt = null;
      let bd = 1e9;
      for (const t of atk) {
        if (!valid(t)) continue;
        let score = Math.hypot(t.x - b.cx, t.z - b.cz);
        if (d.splash) {
          let n = 0;
          for (const o of atk) if (!o.air && Math.hypot(o.x - t.x, o.z - t.z) <= d.splash) n++;
          score -= n * 1;
        }
        if (d.ramp) score -= t.maxHp / 200;
        if (score < bd) {
          bd = score;
          tgt = t;
        }
      }
      if ((tgt ? tgt.id : -1) !== b.target) b.ramp = 0;
      b.target = tgt ? tgt.id : -1;
    }
    if (tgt) {
      const want = Math.atan2(tgt.x - b.cx, tgt.z - b.cz);
      let da = want - b.aim;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      b.aim += Math.max(-bdt * 6, Math.min(bdt * 6, da));
    }
    if (b.burst > 0) {
      b.burstT -= bdt;
      if (b.burstT <= 0 && tgt) {
        fire(s, b, d, tgt);
        b.burst--;
        b.burstT = 0.14;
      }
      if (!tgt) b.burst = 0;
      continue;
    }
    if (b.cool <= 0 && tgt) {
      if (d.heads) {
        const picks = atk.filter(valid).sort((p, q) => Math.hypot(p.x - b.cx, p.z - b.cz) - Math.hypot(q.x - b.cx, q.z - b.cz)).slice(0, d.heads);
        b.targets = picks.map((t) => t.id);
        for (const t of picks) fire(s, b, d, t);
      } else fire(s, b, d, tgt);
      b.cool = d.rate;
      if (d.burst) {
        b.burst = d.burst - 1;
        b.burstT = 0.14;
      }
    }
  }
  for (const p of s.projs) {
    if (inZone("stasis", p.x, p.z) && p.from !== void 0 && !p.atkShot) {
      p.frozen = true;
      continue;
    }
    p.frozen = false;
    p.t += dt;
    let tx = p.tx, tz = p.tz, ty = p.ty;
    if (p.target) {
      const t = p.toB ? s.buildings[p.target] : s.troops.find((q) => q.id === p.target);
      if (t && !t.dead) {
        tx = p.toB ? t.cx : t.x;
        tz = p.toB ? t.cz : t.z;
        ty = p.toB ? 1.2 : t.y + 0.7;
        p.tx = tx;
        p.tz = tz;
        p.ty = ty;
      }
    }
    if (p.arc) {
      const k = Math.min(1, p.t / p.flight);
      p.x = p.sx + (p.tx - p.sx) * k;
      p.z = p.sz + (p.tz - p.sz) * k;
      p.y = p.sy + (p.ty - p.sy) * k + Math.sin(k * Math.PI) * p.arc;
      if (k >= 1) p.hit = true;
    } else {
      const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, dist = Math.hypot(dx, dy, dz);
      const mv = p.speed * dt;
      if (dist <= mv) {
        p.x = tx;
        p.y = ty;
        p.z = tz;
        p.hit = true;
      } else {
        p.x += dx / dist * mv;
        p.y += dy / dist * mv;
        p.z += dz / dist * mv;
      }
    }
    if (p.hit) {
      if (p.areaB) {
        for (const b of s.buildings) if (!b.dead && !b.trap && distToB(b, p.x, p.z) <= p.areaB) damageBuilding(s, b, p.dmg, "troop");
      } else if (p.toB) {
        const b = s.buildings[p.target];
        if (b) damageBuilding(s, b, p.dmg, "troop");
      } else if (p.splash) {
        for (const t of s.troops) if (!t.dead && t.team === p.hits && !t.air && Math.hypot(t.x - p.x, t.z - p.z) <= p.splash) damageUnit(s, t, p.dmg, p.kind);
      } else {
        const t = s.troops.find((q) => q.id === p.target);
        if (t && !t.dead && Math.hypot(t.x - p.x, t.z - p.z) < 1.2) {
          if (p.kind === "erase") eraseHit(s, t, p.dmg);
          else damageUnit(s, t, p.dmg, p.kind);
        }
      }
      s.events.push({ e: "impact", kind: p.kind, x: p.x, y: p.y, z: p.z, toB: !!(p.toB || p.areaB) });
    }
  }
  s.projs = s.projs.filter((p) => !p.hit);
  const alive = s.troops.filter((t) => !t.dead);
  for (const t of alive) unitStep(s, t, alive, dt, inZone);
  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    if (a.dead) continue;
    for (let j = i + 1; j < alive.length; j++) {
      const c = alive[j];
      if (c.dead || a.air !== c.air) continue;
      const dx = c.x - a.x, dz = c.z - a.z, r2 = dx * dx + dz * dz;
      const big = (unitDef(a.type).space ?? 5) >= 5 || (unitDef(c.type).space ?? 5) >= 5;
      const min = big ? 0.8 : 0.45;
      if (r2 > min * min || r2 < 1e-6) continue;
      const r = Math.sqrt(r2), push = (min - r) * 0.25;
      a.x -= dx / r * push;
      a.z -= dz / r * push;
      c.x += dx / r * push;
      c.z += dz / r * push;
    }
  }
  const left = Object.values(s.army.troops).reduce((a, b) => a + b, 0) + Object.keys(s.army.heroes).filter((h) => !s.army.used[h]).length + (Object.values(s.army.keep).some((n) => n > 0) && !s.army.used.keep ? 1 : 0);
  if (s.deployedAny && left === 0 && !s.troops.some((t) => !t.dead && t.team === "atk" && unitDef(t.type).target !== "heal") && !s.projs.some((p) => p.toB || p.areaB) && !s.zones.some((z) => z.type === "starfall" || z.type === "gravity")) finish(s, "army");
}
__name(step, "step");
function zonesStep(s, dt) {
  for (const z of s.zones) {
    z.t += dt;
    if (z.type === "starfall") {
      z.acc += dt;
      while (z.acc >= 0.2 && z.t <= z.dur) {
        z.acc -= 0.2;
        const a = rand(s) * Math.PI * 2, r = Math.sqrt(rand(s)) * z.r;
        const mx = z.x + Math.cos(a) * r, mz = z.z + Math.sin(a) * r;
        const per = stat(POWERS.starfall.dmg, z.lvl) / 12;
        s.events.push({ e: "meteor", x: mx, z: mz });
        for (const b of s.buildings) if (!b.dead && !b.trap && distToB(b, mx, mz) < 1.4) damageBuilding(s, b, b.wall ? per * 0.4 : per, "power");
        for (const t of s.troops) if (!t.dead && t.team === "def" && Math.hypot(t.x - mx, t.z - mz) < 1.4) damageUnit(s, t, per, "power");
      }
    } else if (z.type === "renewal" || z.type === "gravity") {
      z.acc += dt;
      if (z.acc >= 1) {
        z.acc -= 1;
        if (z.type === "renewal") {
          const h = stat(POWERS.renewal.heal, z.lvl);
          for (const t of s.troops) if (!t.dead && t.team === "atk" && Math.hypot(t.x - z.x, t.z - z.z) <= z.r) t.hp = Math.min(t.maxHp, t.hp + h);
        } else {
          const dmg = stat(POWERS.gravity.dmg, z.lvl);
          for (const b of s.buildings) if (!b.dead && !b.trap && distToB(b, z.x, z.z) <= z.r) damageBuilding(s, b, b.wall ? dmg * 5 : dmg, "power");
          for (const t of s.troops) if (!t.dead && t.team === "def" && Math.hypot(t.x - z.x, t.z - z.z) <= z.r) damageUnit(s, t, dmg, "power");
          s.events.push({ e: "pulse", type: "gravity", x: z.x, z: z.z, r: z.r });
        }
      }
    }
  }
  s.zones = s.zones.filter((z) => z.t < z.dur);
}
__name(zonesStep, "zonesStep");
function bossStep(s, dt) {
  const B = s.boss;
  if (!B) return;
  if (B.type === "crawler") {
    const core = s.buildings.find((b) => b.mover);
    if (core && !core.dead) {
      const m = core.mover;
      m.a += m.speed * dt;
      core.cx = GRID / 2 + Math.cos(m.a) * m.r;
      core.cz = GRID / 2 + Math.sin(m.a) * m.r;
      core.x = core.cx - core.size / 2;
      core.z = core.cz - core.size / 2;
      core.aim = -m.a;
      if (s.tick % 45 === 0) {
        for (const t of s.troops) if (!t.dead && t.target === core.id) {
          t.path = null;
          t.target = -1;
        }
      }
      if (s.tick % 15 === 0) {
        for (const t of s.troops) if (!t.dead && t.team === "atk" && !t.air && distToB(core, t.x, t.z) < 0.2) damageUnit(s, t, 120, "crush");
      }
    }
  }
  if (B.type === "rewinder") {
    if (s.tick % HIST_EVERY === 0) {
      for (const b of s.buildings) if (!b.dead) {
        b.hh.push(b.hp);
        if (b.hh.length > 17) b.hh.shift();
      }
    }
    s.rewT += dt;
    if (s.rewT >= 20) {
      s.rewT = 0;
      if (s.buildings.some((b) => b.type === "anchor" && !b.dead)) {
        let n = 0;
        for (const b of s.buildings) if (!b.dead && b.type !== "anchor" && b.hh[0] > b.hp) {
          b.hp = Math.min(b.maxHp, b.hh[0]);
          n++;
        }
        s.events.push({ e: "rewindbase", n });
      }
    }
  }
  if (B.type === "king" && s.pendingPhase2 && !s.phase2) {
    s.phase2 = true;
    s.pendingPhase2 = false;
    const C = GRID / 2;
    const k = spawnUnit(s, "king", "def", C, C, 1, { home: -1, boss: true });
    s.counted++;
    let revived = 0;
    for (const b of s.buildings) if (b.dead && b.def && Math.hypot(b.cx - C, b.cz - C) <= 9) {
      b.dead = false;
      b.hp = b.maxHp * 0.5;
      s.destroyed--;
      revived++;
    }
    s.pct = Math.floor(s.destroyed / s.counted * 100);
    for (const t of s.troops) if (!t.dead && t.team === "atk") t.stunT = 2;
    s.events.push({ e: "phase2", id: k.id, revived });
  }
}
__name(bossStep, "bossStep");
function eraseHit(s, t, dmg) {
  const k = 0;
  const ox = t.hx[k] ?? t.x, oz = t.hz[k] ?? t.z;
  s.events.push({ e: "erase", id: t.id, fx: t.x, fz: t.z, tx: ox, tz: oz });
  t.x = ox;
  t.z = oz;
  t.path = null;
  t.target = -1;
  t.hx = [ox];
  t.hz = [oz];
  damageUnit(s, t, dmg, "erase");
}
__name(eraseHit, "eraseHit");
function unitStep(s, t, alive, dt, inZone) {
  const d = unitDef(t.type);
  if (s.tick % HIST_EVERY === 0) {
    t.hist.push(t.hp);
    if (t.hist.length > HIST_LEN) t.hist.shift();
    t.hx.push(t.x);
    t.hz.push(t.z);
    if (t.hx.length > 7) {
      t.hx.shift();
      t.hz.shift();
    }
  }
  if (t.life) {
    t.life -= dt;
    if (t.life <= 0) {
      t.dead = true;
      t.deadT = s.t;
      s.events.push({ e: "fade", id: t.id });
      return;
    }
  }
  if (t.whirlT > 0) t.whirlT -= dt;
  if (t.stunT > 0) {
    t.stunT -= dt;
    t.moving = false;
    t.attacking = false;
    return;
  }
  if (d.stealth) {
    t.seenT -= dt;
    t.hidden = t.seenT <= 0;
  }
  t.hasted = !!inZone("haste", t.x, t.z);
  const ff = t.team === "atk" && inZone("fastfwd", t.x, t.z);
  t.slowed = false;
  if (t.team === "atk") for (const b2 of s.buildings) {
    if (b2.dead || b2.type !== "spire" || b2.frozen) continue;
    if (Math.hypot(t.x - b2.cx, t.z - b2.cz) <= BUILDINGS.spire.range) {
      t.slowed = true;
      break;
    }
  }
  let atkMul = 1;
  if (t.team === "atk") {
    for (const o of alive) if (o.type === "kairo" && o.team === "atk" && Math.hypot(o.x - t.x, o.z - t.z) <= HEROES.kairo.passive.radius) {
      atkMul = 1 + HEROES.kairo.passive.haste;
      break;
    }
  }
  const mul = (t.hasted ? 2 : 1) * (ff ? POWERS.fastfwd.mul : 1) * (t.slowed ? 1 - BUILDINGS.spire.slow : 1);
  const spd = d.speed * mul * dt;
  const dmg = stat(d.dmg, t.lvl);
  if (d.summon && t.team === "atk") {
    t.summonT -= dt * mul;
    if (t.summonT <= 0) {
      t.summonT = d.summonEvery;
      for (let i = 0; i < d.summonN; i++) {
        const a = rand(s) * 6.28;
        const w = spawnUnit(s, d.summon, "atk", t.x + Math.cos(a) * 0.6, t.z + Math.sin(a) * 0.6, t.lvl);
        s.events.push({ e: "summon", id: w.id, from: t.id });
      }
    }
  }
  if (d.target === "heal") {
    let best = null, bd = 1e9;
    for (const o of alive) {
      if (o === t || o.team !== t.team || unitDef(o.type).target === "heal") continue;
      const r = Math.hypot(o.x - t.x, o.z - t.z) - (o.hp < o.maxHp ? 3 : 0);
      if (r < bd) {
        bd = r;
        best = o;
      }
    }
    t.attacking = false;
    if (best) {
      let dx = 0, dz = 0, near = null, nd = 1e9;
      for (const b2 of s.buildings) {
        if (b2.dead || !b2.def) continue;
        const r = Math.hypot(b2.cx - best.x, b2.cz - best.z);
        if (r < nd) {
          nd = r;
          near = b2;
        }
      }
      if (near && nd < 14) {
        dx = (best.x - near.cx) / nd;
        dz = (best.z - near.cz) / nd;
      }
      const gx = best.x + dx * 2.2, gz = best.z + dz * 2.2;
      if (Math.hypot(gx - t.x, gz - t.z) > 0.6) moveTo(t, gx, gz, spd);
      else t.moving = false;
    } else t.moving = false;
    t.cool -= dt * mul;
    if (t.cool <= 0) {
      t.cool = d.rate;
      const h = stat(d.heal, t.lvl);
      let any = false;
      for (const o of alive) if (o !== t && o.team === t.team && !o.hero && o.hp < o.maxHp && Math.hypot(o.x - t.x, o.z - t.z) <= d.range) {
        o.hp = Math.min(o.maxHp, o.hp + h);
        any = true;
      }
      if (any) s.events.push({ e: "heal", id: t.id });
    }
    return;
  }
  if (t.whirlT > 0) {
    t.cool -= dt;
    if (t.cool <= 0) {
      t.cool = 0.5;
      const w = HEROES.valka.ability;
      for (const b2 of s.buildings) if (!b2.dead && !b2.trap && distToB(b2, t.x, t.z) <= w.radius) damageBuilding(s, b2, dmg * w.dmgMul * 0.5, "troop");
      for (const o of alive) if (o.team !== t.team && !o.dead && Math.hypot(o.x - t.x, o.z - t.z) <= w.radius) damageUnit(s, o, dmg * w.dmgMul * 0.5, "whirl");
      s.events.push({ e: "whirl", id: t.id });
    }
  }
  const foeTeam = t.team === "atk" ? "def" : "atk";
  let foe = t.foe >= 0 ? alive.find((o) => o.id === t.foe && !o.dead) : null;
  const canHit = /* @__PURE__ */ __name((o) => !o.dead && o.team === foeTeam && !o.hidden && (!o.air || d.proj || d.air), "canHit");
  if (!foe || !canHit(foe)) {
    foe = null;
    const aggro = t.team === "def" ? t.boss ? 40 : t.hero ? 7 : 9 : Math.max(2.5, d.range + 1);
    let bd = aggro;
    for (const o of alive) {
      if (!canHit(o)) continue;
      const r = Math.hypot(o.x - t.x, o.z - t.z);
      if (r < bd) {
        bd = r;
        foe = o;
      }
    }
    t.foe = foe ? foe.id : -1;
  }
  if (t.team === "def") {
    const home = t.home >= 0 && t.home !== void 0 ? s.buildings[t.home] : null;
    if (foe && home && Math.hypot(foe.x - home.cx, foe.z - home.cz) > 11) {
      foe = null;
      t.foe = -1;
    }
    if (!foe) {
      t.attacking = false;
      if (home) {
        const hx = home.cx, hz = home.cz + home.size / 2 + 0.4;
        if (Math.hypot(hx - t.x, hz - t.z) > 0.3) moveTo(t, hx, hz, spd * 0.8);
        else t.moving = false;
      } else t.moving = false;
      return;
    }
  }
  if (foe) {
    const r = Math.hypot(foe.x - t.x, foe.z - t.z);
    if (r <= d.range + 0.3) {
      t.moving = false;
      t.attacking = true;
      t.face = Math.atan2(foe.x - t.x, foe.z - t.z);
      t.cool -= dt * mul * atkMul;
      if (t.cool <= 0) {
        t.cool = d.rate;
        strikeReveal(t, d);
        if (d.proj) {
          s.projs.push({ id: s.nextId++, kind: d.proj, x: t.x, y: t.y + 1, z: t.z, sx: t.x, sy: t.y + 1, sz: t.z, tx: foe.x, ty: foe.y + 0.6, tz: foe.z, target: foe.id, speed: 18, dmg, t: 0, from: t.id, atkShot: t.team === "atk" });
          s.events.push({ e: "tshot", id: t.id, kind: d.proj });
        } else if (d.aoe) {
          for (const o of alive) if (!o.dead && o.team === foeTeam && Math.hypot(o.x - foe.x, o.z - foe.z) <= d.aoe) damageUnit(s, o, dmg, "slam");
          s.events.push({ e: "slam", id: t.id, x: foe.x, z: foe.z });
        } else {
          damageUnit(s, foe, dmg, "melee");
          s.events.push({ e: "clash", id: t.id, foe: foe.id });
        }
      }
    } else {
      t.attacking = false;
      moveTo(t, foe.x, foe.z, spd);
    }
    return;
  }
  if (t.target < 0 || s.buildings[t.target].dead) retarget(s, t);
  if (t.target < 0) {
    t.moving = false;
    t.attacking = false;
    return;
  }
  const b = s.buildings[t.target];
  const dist = distToB(b, t.x, t.z);
  if (dist <= d.range + 0.15) {
    t.moving = false;
    t.attacking = true;
    t.face = Math.atan2(b.cx - t.x, b.cz - t.z);
    t.cool -= dt * mul * atkMul;
    if (t.cool <= 0) {
      t.cool = d.rate;
      strikeReveal(t, d);
      if (d.bomb) {
        for (const o of s.buildings) {
          if (o.dead || o.trap) continue;
          if (distToB(o, t.x, t.z) <= d.bomb) damageBuilding(s, o, o.wall ? dmg : dmg * 0.08, "bomb");
        }
        s.events.push({ e: "blast", x: t.x, z: t.z });
        damageUnit(s, t, 1e9, "bomb");
        return;
      }
      let hit = dmg;
      if (d.lootMul && RESOURCE.has(b.type)) hit *= d.lootMul;
      if (d.wallMul && b.wall) hit *= d.wallMul;
      if (d.proj) {
        s.projs.push({ id: s.nextId++, kind: d.proj, x: t.x, y: t.y + 1, z: t.z, sx: t.x, sy: t.y + 1, sz: t.z, tx: b.cx, ty: 1.2, tz: b.cz, target: b.id, toB: true, speed: d.proj === "arrow" ? 16 : 18, dmg: hit, t: 0, from: t.id, atkShot: true });
        s.events.push({ e: "tshot", id: t.id, kind: d.proj });
      } else {
        damageBuilding(s, b, hit, "troop");
        s.events.push({ e: "strike", id: t.id, b: b.id, heavy: t.type === "ram" || t.type === "colossus" });
      }
    }
  } else {
    t.attacking = false;
    if (t.air) moveTo(t, b.cx, b.cz, spd);
    else if (t.path && t.pi < t.path.length) {
      const i = t.path[t.pi];
      if (moveTo(t, i % GRID + 0.5, (i / GRID | 0) + 0.5, spd) < 0.15) t.pi++;
    } else {
      moveTo(t, b.cx, b.cz, spd);
      if (t.path && t.path.length === 0) t.path = null;
    }
  }
}
__name(unitStep, "unitStep");
function strikeReveal(t, d) {
  if (d.stealth) {
    t.seenT = 2.5;
    t.hidden = false;
  }
}
__name(strikeReveal, "strikeReveal");
function moveTo(t, x, z, mv) {
  const dx = x - t.x, dz = z - t.z, r = Math.hypot(dx, dz);
  t.moving = r > 0.05;
  if (r > 1e-4) t.face = Math.atan2(dx, dz);
  if (r <= mv) {
    t.x = x;
    t.z = z;
    return 0;
  }
  t.x += dx / r * mv;
  t.z += dz / r * mv;
  return r - mv;
}
__name(moveTo, "moveTo");
function fire(s, b, d, tgt) {
  const dmg = stat(d.dmg, b.lvl);
  s.events.push({ e: "shot", id: b.id, type: b.type, target: tgt.id });
  const top = b.type === "mortar" ? 1.6 : b.type === "cannon" ? 1.3 : b.type === "bastion" ? 5 : 2.6;
  if (d.proj === "chain") {
    let cur = tgt;
    const hit = [tgt.id];
    const pts = [[b.cx, 2.6, b.cz], [tgt.x, tgt.y + 0.7, tgt.z]];
    damageUnit(s, tgt, dmg, "chain");
    for (let k = 1; k < d.chain; k++) {
      let nx = null, nd = 3.2;
      for (const t of s.troops) {
        if (t.dead || t.team !== "atk" || t.hidden || hit.includes(t.id)) continue;
        const r = Math.hypot(t.x - cur.x, t.z - cur.z);
        if (r < nd) {
          nd = r;
          nx = t;
        }
      }
      if (!nx) break;
      hit.push(nx.id);
      pts.push([nx.x, nx.y + 0.7, nx.z]);
      damageUnit(s, nx, dmg * 0.75, "chain");
      cur = nx;
    }
    s.events.push({ e: "chain", id: b.id, pts });
    return;
  }
  if (d.proj === "beam") {
    b.ramp = Math.min(d.ramp, b.ramp + d.rate / 1.5);
    damageUnit(s, tgt, dmg * (1 + b.ramp), "beam");
    s.events.push({ e: "beam", id: b.id, target: tgt.id, heat: b.ramp / d.ramp });
    return;
  }
  const p = {
    id: s.nextId++,
    kind: d.proj,
    x: b.cx,
    y: top,
    z: b.cz,
    sx: b.cx,
    sy: top,
    sz: b.cz,
    tx: tgt.x,
    ty: tgt.y + 0.6,
    tz: tgt.z,
    target: d.splash ? 0 : tgt.id,
    speed: d.speed || 30,
    dmg,
    splash: d.splash || 0,
    hits: "atk",
    t: 0,
    from: b.id
  };
  if (d.proj === "comet" || d.proj === "ball") {
    const r = Math.hypot(tgt.x - b.cx, tgt.z - b.cz);
    p.flight = r / d.speed + (d.proj === "comet" ? 0.6 : 0.05);
    p.arc = d.proj === "comet" ? 4 + r * 0.35 : 0.6;
    if (tgt.moving) {
      const lead = p.flight * unitDef(tgt.type).speed * 0.5;
      p.tx += Math.sin(tgt.face) * lead;
      p.tz += Math.cos(tgt.face) * lead;
    }
    p.ty = 0.3;
  }
  s.projs.push(p);
}
__name(fire, "fire");

// src/layout.js
var TYPES = Object.keys(BUILDINGS);
function toBattleBase(buildings, loot, garrison = {}, garrisonLvl = 1) {
  return { buildings: buildings.filter((b) => BUILDINGS[b.type]?.cat !== "obstacle").map(({ type, lvl, x, z }) => ({ type, lvl: Math.max(1, lvl), x, z })), loot, garrison: garrison || {}, garrisonLvl: garrisonLvl || 1, boss: void 0, limit: void 0 };
}
__name(toBattleBase, "toBattleBase");

// server/worker.js
import PRIVACY from "./1a9f345281cb8e5cf13a57afef44e2434752ff46-privacy.html";
var H = { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS" };
var json = /* @__PURE__ */ __name((o, status = 200) => new Response(JSON.stringify(o), { status, headers: H }), "json");
var fail = /* @__PURE__ */ __name((msg, status = 400) => json({ error: msg }, status), "fail");
var now = /* @__PURE__ */ __name(() => Date.now(), "now");
var rid = /* @__PURE__ */ __name((n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(36).padStart(2, "0").slice(-2)).join("").slice(0, n), "rid");
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
__name(sha, "sha");
var clean = /* @__PURE__ */ __name((s, n) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n), "clean");
var P = /* @__PURE__ */ __name((s) => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}, "P");
var SHIELD = { 0: 0, 1: 4 * 36e5, 2: 8 * 36e5, 3: 12 * 36e5 };
var WAR_LEN = 24 * 36e5;
var WAR_ATTACKS = 2;
var MAX_TICKS = 30 * 240;
function verifyBattle(base, army, seed, inputs) {
  const s = createBattle(base, army, seed);
  const ins = (inputs || []).filter((i) => i && Number.isFinite(i.tick)).sort((a, b) => a.tick - b.tick).slice(0, 2e3);
  let k = 0;
  while (!s.ended && s.tick < MAX_TICKS) {
    while (k < ins.length && ins[k].tick <= s.tick) applyInput(s, ins[k++]);
    step(s);
    s.events.length = 0;
  }
  return s.result || { stars: s.stars, pct: s.pct, loot: { ...s.loot }, why: "time" };
}
__name(verifyBattle, "verifyBattle");
function checkArmy(army, caps) {
  if (!army || !caps) return "No army";
  let space = 0;
  for (const [t, n] of Object.entries(army.troops || {})) {
    if (!TROOPS[t] || TROOPS[t].gate >= 99 || !(n >= 0) || n > 300) return "Bad troop " + t;
    space += TROOPS[t].space * n;
    if ((army.levels?.[t] || 1) > (caps.levels?.[t] || 1)) return "Troop level too high";
  }
  if (space > (caps.space || 0) + 1) return "Army too big";
  let pw = 0;
  for (const [p, n] of Object.entries(army.powers || {})) {
    if (!POWERS[p]) return "Bad power";
    pw += n;
    if ((army.powerLevels?.[p] || 1) > (caps.powerLevels?.[p] || 1)) return "Power level too high";
  }
  if (pw > (caps.powerSlots || 0)) return "Too many powers";
  for (const [h, l] of Object.entries(army.heroes || {})) if (!HEROES[h] || l > (caps.heroes?.[h] || 0)) return "Hero not owned";
  let kp = 0;
  for (const n of Object.values(army.keep || {})) kp += n;
  if (kp > (caps.keepRoom || 0) + 1) return "Keep too full";
  return null;
}
__name(checkArmy, "checkArmy");
async function auth(req, env) {
  const h = req.headers.get("authorization") || "";
  const m = /^Bearer ([a-z0-9]+)\.([a-z0-9]+)$/.exec(h);
  if (!m) return null;
  const p = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(m[1]).first();
  if (!p || p.token_hash !== await sha(m[2])) return null;
  return p;
}
__name(auth, "auth");
var pub = /* @__PURE__ */ __name((p) => ({ id: p.id, name: p.name, trophies: p.trophies, core: p.core, clan: p.clan }), "pub");
async function clanInfo(env, id) {
  if (!id) return null;
  const c = await env.DB.prepare("SELECT * FROM clans WHERE id = ?").bind(id).first();
  return c;
}
__name(clanInfo, "clanInfo");
var routes = {
  "POST /api/register": /* @__PURE__ */ __name(async (req, env, b) => {
    const name = clean(b.name, 18) || "Chronarch";
    const id = rid(12), token = rid(24);
    await env.DB.prepare("INSERT INTO players (id, token_hash, name, trophies, created, updated) VALUES (?, ?, ?, ?, ?, ?)").bind(id, await sha(token), name, Math.max(0, Math.min(400, b.trophies | 0)), now(), now()).run();
    return json({ id, token });
  }, "POST /api/register"),
  "GET /api/me": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const clan = await clanInfo(env, me.clan);
    const raids = await env.DB.prepare("SELECT COUNT(*) AS n FROM raids WHERE defender = ? AND seen = 0").bind(me.id).first();
    return json({ ...pub(me), shieldUntil: me.shield_until, clan: clan && { id: clan.id, name: clan.name, emblem: clan.emblem, color: clan.color, leader: clan.leader === me.id }, newRaids: raids?.n || 0, hasSave: !!me.save });
  }, "GET /api/me"),
  // cloud save + the public profile other players attack
  "PUT /api/save": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const save = JSON.stringify(b.save || {});
    if (save.length > 4e5) return fail("Save too big");
    const base = Array.isArray(b.base) ? b.base.slice(0, 400).map((q) => ({ type: String(q.type).slice(0, 16), lvl: q.lvl | 0, x: q.x | 0, z: q.z | 0 })) : [];
    const name = clean(b.name, 18) || me.name;
    await env.DB.prepare("UPDATE players SET save = ?, base = ?, garrison = ?, keep_lvl = ?, loot_sun = ?, loot_ae = ?, caps = ?, core = ?, name = ?, updated = ? WHERE id = ?").bind(save, JSON.stringify(base), JSON.stringify(b.garrison || {}), b.keepLvl | 0, Math.max(0, b.loot?.sun | 0), Math.max(0, b.loot?.aether | 0), JSON.stringify(b.caps || {}), Math.max(1, Math.min(10, b.core | 0)), name, now(), me.id).run();
    return json({ ok: true, trophies: me.trophies });
  }, "PUT /api/save"),
  "GET /api/save": /* @__PURE__ */ __name(async (req, env, b, me) => json({ save: P(me.save), trophies: me.trophies }), "GET /api/save"),
  "DELETE /api/account": /* @__PURE__ */ __name(async (req, env, b, me) => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM players WHERE id = ?").bind(me.id),
      env.DB.prepare("DELETE FROM raids WHERE defender = ? OR attacker = ?").bind(me.id, me.id),
      env.DB.prepare("DELETE FROM chat WHERE player = ?").bind(me.id),
      env.DB.prepare("DELETE FROM requests WHERE player = ?").bind(me.id)
    ]);
    if (me.clan) await leaveClan(env, me);
    return json({ ok: true });
  }, "DELETE /api/account"),
  // ------------------------------------------------ multiplayer attacks
  "POST /api/match": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const t = now();
    const q = "SELECT * FROM players WHERE id != ? AND base IS NOT NULL AND length(base) > 40 AND shield_until < ? AND locked_until < ? AND ABS(trophies - ?) < ? AND (clan IS NULL OR clan != ?) ORDER BY RANDOM() LIMIT 1";
    let d = null;
    for (const range of [250, 600, 1500, 1e5]) {
      d = await env.DB.prepare(q).bind(me.id, t, t, me.trophies, range, me.clan || "-").first();
      if (d) break;
    }
    if (!d) return json({ none: true });
    const loot = { sun: Math.floor(d.loot_sun * 0.2), aether: Math.floor(d.loot_ae * 0.2) };
    const base = toBattleBase(P(d.base) || [], loot, P(d.garrison) || {}, Math.max(1, d.keep_lvl));
    const id = rid(14), seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO matches (id, attacker, defender, base, seed, created) VALUES (?, ?, ?, ?, ?, ?)").bind(id, me.id, d.id, JSON.stringify(base), seed, t),
      env.DB.prepare("UPDATE players SET locked_until = ? WHERE id = ?").bind(t + 4 * 6e4, d.id)
    ]);
    const clan = await clanInfo(env, d.clan);
    return json({ match: id, seed, base, opponent: { ...pub(d), clanName: clan?.name || "", emblem: clan?.emblem ?? 0, color: clan?.color ?? 0 } });
  }, "POST /api/match"),
  "POST /api/attack": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const m = await env.DB.prepare("SELECT * FROM matches WHERE id = ? AND attacker = ?").bind(String(b.match), me.id).first();
    if (!m || m.done) return fail("Unknown or finished match");
    if (now() - m.created > 15 * 6e4) return fail("Match expired");
    const bad = checkArmy(b.army, P(me.caps));
    if (bad) return fail(bad);
    const base = P(m.base);
    const r = verifyBattle(base, b.army, m.seed, b.inputs);
    const d = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(m.defender).first();
    const stmts = [env.DB.prepare("UPDATE matches SET done = 1 WHERE id = ?").bind(m.id)];
    let tro = 0;
    if (m.war) {
      stmts.push(env.DB.prepare("INSERT INTO war_attacks (war, attacker, target, clan, stars, pct, created) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (war, attacker, target) DO UPDATE SET stars = MAX(stars, excluded.stars), pct = MAX(pct, excluded.pct)").bind(m.war, me.id, m.defender, me.clan, r.stars, r.pct, now()));
    } else if (d) {
      tro = trophyGain(r.stars, me.trophies, d.trophies);
      const lost = -Math.round(tro * 0.8);
      const clan = await clanInfo(env, me.clan);
      stmts.push(
        env.DB.prepare("UPDATE players SET trophies = MAX(0, trophies + ?) WHERE id = ?").bind(tro, me.id),
        env.DB.prepare("UPDATE players SET trophies = MAX(0, trophies + ?), loot_sun = MAX(0, loot_sun - ?), loot_ae = MAX(0, loot_ae - ?), shield_until = MAX(shield_until, ?), locked_until = 0 WHERE id = ?").bind(lost, r.loot.sun, r.loot.aether, r.stars ? now() + SHIELD[r.stars] : 0, d.id),
        env.DB.prepare("INSERT INTO raids (defender, attacker, attacker_name, attacker_clan, stars, pct, sun, ae, tro, base, army, seed, inputs, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(d.id, me.id, me.name, clan?.name || "", r.stars, r.pct, r.loot.sun, r.loot.aether, lost, m.base, JSON.stringify(b.army), m.seed, JSON.stringify(b.inputs || []).slice(0, 2e5), now())
      );
    }
    await env.DB.batch(stmts);
    return json({ stars: r.stars, pct: r.pct, loot: r.loot, tro, war: !!m.war });
  }, "POST /api/attack"),
  "GET /api/raids": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const rows = (await env.DB.prepare("SELECT * FROM raids WHERE defender = ? AND seen = 0 ORDER BY id LIMIT 20").bind(me.id).all()).results;
    return json({ raids: rows.map((r) => ({ id: r.id, name: r.attacker_name, clan: r.attacker_clan, stars: r.stars, pct: r.pct, lost: { sun: r.sun, aether: r.ae }, tro: r.tro, base: P(r.base), army: P(r.army), seed: r.seed, inputs: P(r.inputs), when: r.created, attacker: r.attacker })), trophies: me.trophies, shieldUntil: me.shield_until });
  }, "GET /api/raids"),
  "POST /api/raids/ack": /* @__PURE__ */ __name(async (req, env, b, me) => {
    await env.DB.prepare("UPDATE raids SET seen = 1 WHERE defender = ? AND id <= ?").bind(me.id, b.upTo | 0).run();
    await env.DB.prepare("DELETE FROM raids WHERE created < ?").bind(now() - 14 * 864e5).run();
    return json({ ok: true });
  }, "POST /api/raids/ack"),
  "POST /api/revenge": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const d = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(String(b.id)).first();
    if (!d || !d.base) return fail("That Chronarch is gone");
    if (d.shield_until > now()) return fail("They are shielded");
    if (d.locked_until > now()) return fail("They are under attack right now");
    const loot = { sun: Math.floor(d.loot_sun * 0.2), aether: Math.floor(d.loot_ae * 0.2) };
    const base = toBattleBase(P(d.base) || [], loot, P(d.garrison) || {}, Math.max(1, d.keep_lvl));
    const id = rid(14), seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO matches (id, attacker, defender, base, seed, created) VALUES (?, ?, ?, ?, ?, ?)").bind(id, me.id, d.id, JSON.stringify(base), seed, now()),
      env.DB.prepare("UPDATE players SET locked_until = ? WHERE id = ?").bind(now() + 4 * 6e4, d.id)
    ]);
    return json({ match: id, seed, base, opponent: pub(d) });
  }, "POST /api/revenge"),
  "GET /api/leaderboard": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const top = (await env.DB.prepare("SELECT p.id, p.name, p.trophies, c.name AS clan FROM players p LEFT JOIN clans c ON c.id = p.clan ORDER BY p.trophies DESC LIMIT 100").all()).results;
    const rank = (await env.DB.prepare("SELECT COUNT(*) AS n FROM players WHERE trophies > ?").bind(me.trophies).first()).n + 1;
    const clans = (await env.DB.prepare("SELECT c.id, c.name, c.emblem, c.color, SUM(p.trophies) AS trophies, COUNT(p.id) AS members FROM clans c JOIN players p ON p.clan = c.id GROUP BY c.id ORDER BY trophies DESC LIMIT 50").all()).results;
    const total = (await env.DB.prepare("SELECT COUNT(*) AS n FROM players").first()).n;
    return json({ top, rank, total, clans });
  }, "GET /api/leaderboard"),
  // ------------------------------------------------ clans
  "GET /api/clans": /* @__PURE__ */ __name(async (req, env, b, me, url) => {
    const q = clean(url.searchParams.get("q"), 24);
    const rows = (await env.DB.prepare(`SELECT c.id, c.name, c.emblem, c.color, COUNT(p.id) AS members, COALESCE(SUM(p.trophies),0) AS trophies FROM clans c LEFT JOIN players p ON p.clan = c.id ${q ? "WHERE c.name LIKE ?" : ""} GROUP BY c.id ORDER BY members DESC LIMIT 30`).bind(...q ? ["%" + q + "%"] : []).all()).results;
    return json({ clans: rows });
  }, "GET /api/clans"),
  "POST /api/clan/create": /* @__PURE__ */ __name(async (req, env, b, me) => {
    if (me.clan) return fail("Leave your clan first");
    const name = clean(b.name, 20);
    if (name.length < 3) return fail("Clan name needs 3 letters or more");
    if (await env.DB.prepare("SELECT 1 FROM clans WHERE name = ?").bind(name).first()) return fail("That name is taken");
    const id = rid(10);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO clans (id, name, emblem, color, leader, created) VALUES (?, ?, ?, ?, ?, ?)").bind(id, name, b.emblem | 0, b.color | 0, me.id, now()),
      env.DB.prepare("UPDATE players SET clan = ? WHERE id = ?").bind(id, me.id),
      env.DB.prepare("INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)").bind(id, "", "", `${me.name} founded the clan.`, now())
    ]);
    return json({ id, name });
  }, "POST /api/clan/create"),
  "POST /api/clan/join": /* @__PURE__ */ __name(async (req, env, b, me) => {
    if (me.clan) return fail("Leave your clan first");
    const c = await clanInfo(env, String(b.id));
    if (!c) return fail("No such clan");
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM players WHERE clan = ?").bind(c.id).first()).n;
    if (n >= 30) return fail("That clan is full (30)");
    await env.DB.batch([
      env.DB.prepare("UPDATE players SET clan = ? WHERE id = ?").bind(c.id, me.id),
      env.DB.prepare("INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)").bind(c.id, "", "", `${me.name} joined.`, now())
    ]);
    return json({ id: c.id, name: c.name, emblem: c.emblem, color: c.color });
  }, "POST /api/clan/join"),
  "POST /api/clan/leave": /* @__PURE__ */ __name(async (req, env, b, me) => {
    if (me.clan) await leaveClan(env, me);
    return json({ ok: true });
  }, "POST /api/clan/leave"),
  "GET /api/clan": /* @__PURE__ */ __name(async (req, env, b, me, url) => {
    if (!me.clan) return json({ clan: null });
    const c = await clanInfo(env, me.clan);
    const since = +url.searchParams.get("since") || 0;
    const [members, chat, reqs] = await Promise.all([
      env.DB.prepare("SELECT id, name, trophies, core FROM players WHERE clan = ? ORDER BY trophies DESC").bind(me.clan).all(),
      env.DB.prepare("SELECT id, player, name, text, created FROM chat WHERE clan = ? AND id > ? ORDER BY id DESC LIMIT 60").bind(me.clan, since).all(),
      env.DB.prepare("SELECT id, player, name, want, got, created FROM requests WHERE clan = ? AND claimed = 0 AND created > ? ORDER BY id DESC LIMIT 20").bind(me.clan, now() - 8 * 36e5).all()
    ]);
    return json({ clan: { id: c.id, name: c.name, emblem: c.emblem, color: c.color, leader: c.leader }, members: members.results, chat: chat.results.reverse(), requests: reqs.results.map((r) => ({ ...r, got: P(r.got) || {} })), war: await warState(env, me) });
  }, "GET /api/clan"),
  "POST /api/clan/chat": /* @__PURE__ */ __name(async (req, env, b, me) => {
    if (!me.clan) return fail("Join a clan first");
    const text = clean(b.text, 200);
    if (!text) return fail("Empty message");
    if (now() - me.last_chat < 1500) return fail("Slow down a little");
    await env.DB.batch([
      env.DB.prepare("INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)").bind(me.clan, me.id, me.name, text, now()),
      env.DB.prepare("UPDATE players SET last_chat = ? WHERE id = ?").bind(now(), me.id),
      env.DB.prepare("DELETE FROM chat WHERE clan = ? AND id < (SELECT MIN(id) FROM (SELECT id FROM chat WHERE clan = ? ORDER BY id DESC LIMIT 200))").bind(me.clan, me.clan)
    ]);
    return json({ ok: true });
  }, "POST /api/clan/chat"),
  "POST /api/clan/request": /* @__PURE__ */ __name(async (req, env, b, me) => {
    if (!me.clan) return fail("Join a clan first");
    if (now() - me.last_req < 20 * 6e4) return fail("You can ask again in " + Math.ceil((20 * 6e4 - (now() - me.last_req)) / 6e4) + " min");
    const want = Math.max(1, Math.min(40, b.want | 0));
    await env.DB.batch([
      env.DB.prepare("INSERT INTO requests (clan, player, name, want, got, created) VALUES (?, ?, ?, ?, ?, ?)").bind(me.clan, me.id, me.name, want, "{}", now()),
      env.DB.prepare("UPDATE players SET last_req = ? WHERE id = ?").bind(now(), me.id)
    ]);
    return json({ ok: true });
  }, "POST /api/clan/request"),
  "POST /api/clan/donate": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const r = await env.DB.prepare("SELECT * FROM requests WHERE id = ? AND clan = ? AND claimed = 0").bind(b.id | 0, me.clan || "-").first();
    if (!r) return fail("That request is gone");
    if (r.player === me.id) return fail("You cannot fill your own request");
    const t = String(b.type);
    if (!TROOPS[t] || TROOPS[t].gate >= 99) return fail("Bad troop");
    const got = P(r.got) || {};
    const used = Object.entries(got).reduce((a, [k, n]) => a + TROOPS[k].space * n, 0);
    if (used + TROOPS[t].space > r.want) return fail("Request is full");
    got[t] = (got[t] || 0) + 1;
    await env.DB.prepare("UPDATE requests SET got = ? WHERE id = ?").bind(JSON.stringify(got), r.id).run();
    return json({ ok: true, got });
  }, "POST /api/clan/donate"),
  "POST /api/clan/claim": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const rows = (await env.DB.prepare("SELECT * FROM requests WHERE player = ? AND claimed = 0 AND got != '{}'").bind(me.id).all()).results;
    const troops = {};
    for (const r of rows) for (const [k, n] of Object.entries(P(r.got) || {})) troops[k] = (troops[k] || 0) + n;
    if (rows.length) await env.DB.prepare("UPDATE requests SET claimed = 1 WHERE player = ? AND claimed = 0 AND got != '{}'").bind(me.id).run();
    return json({ troops });
  }, "POST /api/clan/claim"),
  // ------------------------------------------------ clan wars
  "POST /api/war/search": /* @__PURE__ */ __name(async (req, env, b, me) => {
    if (!me.clan) return fail("Join a clan first");
    const c = await clanInfo(env, me.clan);
    if (c.leader !== me.id) return fail("Only the clan leader can start a war");
    if ((await warState(env, me))?.live) return fail("Your clan is already at war");
    const other = await env.DB.prepare("SELECT clan FROM war_queue WHERE clan != ? ORDER BY created LIMIT 1").bind(c.id).first();
    if (!other) {
      await env.DB.prepare("INSERT OR REPLACE INTO war_queue (clan, created) VALUES (?, ?)").bind(c.id, now()).run();
      return json({ searching: true });
    }
    const id = rid(12);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM war_queue WHERE clan IN (?, ?)").bind(c.id, other.clan),
      env.DB.prepare("INSERT INTO wars (id, clan_a, clan_b, starts, ends) VALUES (?, ?, ?, ?, ?)").bind(id, other.clan, c.id, now(), now() + WAR_LEN),
      env.DB.prepare("UPDATE clans SET war = ? WHERE id IN (?, ?)").bind(id, c.id, other.clan),
      env.DB.prepare("INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)").bind(c.id, "", "", "A clan war has begun! 24 hours, 2 attacks each.", now(), other.clan, "", "", "A clan war has begun! 24 hours, 2 attacks each.", now())
    ]);
    return json({ war: id });
  }, "POST /api/war/search"),
  "POST /api/war/attack": /* @__PURE__ */ __name(async (req, env, b, me) => {
    const w = await warState(env, me);
    if (!w || !w.live) return fail("No war right now");
    const mine = w.attacks.filter((a) => a.attacker === me.id);
    if (mine.length >= WAR_ATTACKS && !mine.some((a) => a.target === b.target)) return fail("You have used both war attacks");
    const d = await env.DB.prepare("SELECT * FROM players WHERE id = ? AND clan = ?").bind(String(b.target), w.enemy.id).first();
    if (!d || !d.base) return fail("Not an enemy base");
    const base = toBattleBase(P(d.base) || [], { sun: 0, aether: 0 }, P(d.garrison) || {}, Math.max(1, d.keep_lvl));
    const id = rid(14), seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
    await env.DB.prepare("INSERT INTO matches (id, attacker, defender, base, seed, created, war) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, me.id, d.id, JSON.stringify(base), seed, now(), w.id).run();
    return json({ match: id, seed, base, opponent: pub(d) });
  }, "POST /api/war/attack")
};
async function leaveClan(env, me) {
  const c = await clanInfo(env, me.clan);
  await env.DB.prepare("UPDATE players SET clan = NULL WHERE id = ?").bind(me.id).run();
  if (!c) return;
  const next = await env.DB.prepare("SELECT id FROM players WHERE clan = ? ORDER BY trophies DESC LIMIT 1").bind(c.id).first();
  if (!next) {
    await env.DB.batch([env.DB.prepare("DELETE FROM clans WHERE id = ?").bind(c.id), env.DB.prepare("DELETE FROM chat WHERE clan = ?").bind(c.id), env.DB.prepare("DELETE FROM war_queue WHERE clan = ?").bind(c.id)]);
    return;
  }
  const stmts = [env.DB.prepare("INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)").bind(c.id, "", "", `${me.name} left.`, now())];
  if (c.leader === me.id) stmts.push(env.DB.prepare("UPDATE clans SET leader = ? WHERE id = ?").bind(next.id, c.id));
  await env.DB.batch(stmts);
}
__name(leaveClan, "leaveClan");
async function warState(env, me) {
  const c = await clanInfo(env, me.clan);
  if (!c) return null;
  const searching = !!await env.DB.prepare("SELECT 1 FROM war_queue WHERE clan = ?").bind(c.id).first();
  if (!c.war) return { searching };
  const w = await env.DB.prepare("SELECT * FROM wars WHERE id = ?").bind(c.war).first();
  if (!w) return { searching };
  const enemyId = w.clan_a === c.id ? w.clan_b : w.clan_a;
  const enemy = await clanInfo(env, enemyId);
  const attacks = (await env.DB.prepare("SELECT attacker, target, clan, stars, pct FROM war_attacks WHERE war = ?").bind(w.id).all()).results;
  const ours = attacks.filter((a) => a.clan === c.id), theirs = attacks.filter((a) => a.clan !== c.id);
  const best = /* @__PURE__ */ __name((list) => {
    const m = /* @__PURE__ */ new Map();
    for (const a of list) m.set(a.target, Math.max(m.get(a.target) || 0, a.stars));
    return [...m.values()].reduce((x, y) => x + y, 0);
  }, "best");
  const live = now() < w.ends;
  const targets = live ? (await env.DB.prepare("SELECT id, name, trophies, core FROM players WHERE clan = ? ORDER BY trophies DESC").bind(enemyId).all()).results : [];
  const out = { id: w.id, live, ends: w.ends, enemy: { id: enemyId, name: enemy?.name || "Lost clan", emblem: enemy?.emblem || 0, color: enemy?.color || 0 }, stars: best(ours), enemyStars: best(theirs), attacks: ours, targets: targets.map((t) => ({ ...t, stars: Math.max(0, ...ours.filter((a) => a.target === t.id).map((a) => a.stars)) })), searching };
  if (!live && !w.done) {
    await env.DB.batch([env.DB.prepare("UPDATE wars SET done = 1 WHERE id = ?").bind(w.id), env.DB.prepare("UPDATE clans SET war = NULL WHERE war = ? AND id IN (?, ?)").bind(w.id, w.clan_a, w.clan_b)]);
  }
  return out;
}
__name(warState, "warState");
var worker_default = {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: H });
    const url = new URL(req.url);
    if (url.pathname === "/" || url.pathname === "/api") return json({ game: "Aeon Siege", ok: true });
    if (url.pathname === "/privacy") return new Response(PRIVACY, { headers: { "content-type": "text/html; charset=utf-8" } });
    const fn = routes[req.method + " " + url.pathname];
    if (!fn) return fail("Not found", 404);
    let body = {};
    if (req.method === "POST" || req.method === "PUT") {
      try {
        body = await req.json();
      } catch {
        body = {};
      }
    }
    try {
      if (req.method + " " + url.pathname === "POST /api/register") return await fn(req, env, body);
      const me = await auth(req, env);
      if (!me) return fail("Sign-in expired", 401);
      return await fn(req, env, body, me, url);
    } catch (e) {
      return fail("Server error: " + (e && e.message), 500);
    }
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-275rBe/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-275rBe/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  checkArmy,
  middleware_loader_entry_default as default,
  verifyBattle
};
//# sourceMappingURL=worker.js.map
