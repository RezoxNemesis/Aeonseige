// Campaign islands, rival matchmaking and AI raiders that attack your base while you're away.
import { generateBase, rivalIdentity, generateGarrison } from './layout.js';
import { createBattle, applyInput, step, rng, canDeploy } from './sim.js';
import { TROOPS, GRID } from './data.js';

import { ISLANDS } from './story.js';
import { BUILDINGS, GRID as G2 } from './data.js';
export const OLD_CAMPAIGN = [
  { name: 'Ember Landing', lvl: 1.0, reward: [500, 500, 20], story: 'The first Shard drifts close. Its keepers are few and their walls are thin. Take it, Chronarch.' },
  { name: 'Lotus Reach', lvl: 1.4, reward: [800, 800, 20], story: 'Lotus Reach hoards Aether in glass tanks. Raiders will love this one.' },
  { name: 'Tidecliff', lvl: 1.9, reward: [1200, 1200, 25], story: 'A cannon fortress on a falling cliff. Hit it before the cliff drops into the Aeon.' },
  { name: 'Brass Hollow', lvl: 2.3, reward: [1800, 1800, 25], story: 'The Brass Hollow clan forged the first Sky Lances. Send no flyers.' },
  { name: 'Sunspire', lvl: 2.8, reward: [2600, 2600, 30], story: 'A citadel built around a fallen star. Its Core burns gold.' },
  { name: 'Storm Gardens', lvl: 3.2, reward: [3600, 3600, 30], story: 'Storm Coils hum between the flowers. Spread your troops out.' },
  { name: 'Comet Ridge', lvl: 3.7, reward: [5000, 5000, 35], story: 'Mortars on the ridge rain comets. Get close and they cannot touch you.' },
  { name: 'Silent Keep', lvl: 4.2, reward: [7000, 7000, 40], story: 'Time moves slowly at Silent Keep. The Chrono Spires drag every step.' },
  { name: 'Jade Wardens', lvl: 4.7, reward: [9500, 9500, 45], story: 'The Jade Wardens have never lost a siege. Freeze their defences and prove them wrong.' },
  { name: 'Crimson Pact', lvl: 5.2, reward: [13000, 13000, 50], story: 'Three clans sealed a pact here. Their walls are triple thick.' },
  { name: 'The Last Lighthouse', lvl: 5.7, reward: [18000, 18000, 60], story: 'It guided the Shards home once. Now it guides only cannon fire.' },
  { name: 'Heart of the Aeon', lvl: 6.0, reward: [30000, 30000, 150], story: 'The Shard where time began. Conquer it and the Aeon is yours.' },
];

export const CAMPAIGN = ISLANDS;
export function campaignBase(i) {
  const c = ISLANDS[i];
  let buildings = generateBase(c.lvl, 9001 + i * 77);
  const base = { buildings, loot: { sun: c.reward[0] * 2, aether: c.reward[1] * 2 }, garrison: generateGarrison(c.lvl, 9001 + i), garrisonLvl: Math.max(1, Math.floor(c.lvl) - 1) };
  const C = G2 / 2;
  const far = (b, cx, cz, r) => { const s = BUILDINGS[b.type].size; return Math.hypot(b.x + s / 2 - cx, b.z + s / 2 - cz) > r + s / 2; };
  if (c.boss === 'crawler') {
    // clear a ring-shaped courtyard for the walking Keep
    const R = 5;
    base.buildings = buildings.filter((b) => b.type === 'core' || b.type === 'wall' || Math.abs(Math.hypot(b.x + BUILDINGS[b.type].size / 2 - C, b.z + BUILDINGS[b.type].size / 2 - C) - R) > 3 + BUILDINGS[b.type].size / 2);
    base.buildings = base.buildings.filter((b) => !(b.type === 'wall' && Math.abs(Math.hypot(b.x + 0.5 - C, b.z + 0.5 - C) - R) < 3));
    const core = base.buildings.find((b) => b.type === 'core'); core.x = C + R - 2; core.z = C - 2;
    base.boss = { type: 'crawler', r: R, speed: 0.07 };
  } else if (c.boss === 'rewinder') {
    const spots = [0, 2.1, 4.2].map((a) => [C + Math.cos(a) * 8, C + Math.sin(a) * 8]);
    base.buildings = buildings.filter((b) => b.type === 'core' || spots.every(([x, z]) => far(b, x, z, 1.8)));
    for (const [x, z] of spots) base.buildings.push({ type: 'anchor', lvl: 1, x: Math.round(x - 1), z: Math.round(z - 1) });
    base.boss = { type: 'rewinder' };
  } else if (c.boss === 'king') base.boss = { type: 'king' };
  if (c.mod === 'swift') base.limit = 90;
  // the first island teaches the basics: one tower, low walls
  if (c.tutorial) base.buildings = base.buildings.filter((b) => b.type !== 'cannon' && !(b.type === 'wall' && (b.x + b.z) % 3 === 0));
  return base;
}

// a rival matched to your strength
export function findRival(core, trophies, seed) {
  const [r1, s1] = rng(seed);
  const [r2] = rng(s1);
  const lvl = Math.max(1, Math.min(10, core - 0.4 + r1 * 0.9 + Math.min(0.3, trophies / 3000)));
  const id = rivalIdentity(seed);
  const lootScale = 400 * Math.pow(lvl, 1.9);
  return {
    seed, lvl, ...id,
    trophies: Math.max(0, Math.round(trophies + (r2 - 0.5) * 120)),
    buildings: generateBase(lvl, seed),
    garrison: generateGarrison(lvl, seed + 3), garrisonLvl: Math.max(1, Math.floor(lvl) - 2),
    loot: { sun: Math.round(lootScale * (0.8 + r1 * 0.8)), aether: Math.round(lootScale * (0.8 + r2 * 0.8)) },
  };
}

// ------------------------------------------------------------ AI attacker
// Picks a side, sends tanks first, then breakers, then the main wave; powers on hot spots.
export function aiArmy(strength) {
  const s = Math.max(1, Math.min(10, strength));
  const t = { sentinel: Math.round(8 + s * 3), archer: Math.round(6 + s * 3) };
  if (s >= 2) { t.raider = Math.round(s * 1.5); t.sapper = Math.round(s); }
  if (s >= 3) t.colossus = Math.floor(s / 2);
  if (s >= 4) t.skyray = Math.floor(s / 2);
  if (s >= 5) t.mender = 1;
  if (s >= 6) t.phantom = Math.floor(s / 2);
  if (s >= 7) { t.weaver = 1; t.ram = 1; }
  if (s >= 8) t.aegis = 1;
  if (s >= 9) t.hawk = 2;
  const p = { starfall: 1 };
  if (s >= 2) p.haste = 1;
  if (s >= 4) p.stasis = 1;
  if (s >= 6) p.gravity = 1;
  const lv = Math.max(1, Math.min(8, Math.round(s - 1)));
  const levels = {}; for (const k of Object.keys(t)) levels[k] = lv;
  const heroes = {};
  if (s >= 4) heroes.kairo = Math.min(10, Math.round((s - 3) * 1.5));
  if (s >= 6) heroes.valka = Math.min(10, Math.round((s - 5) * 2));
  return { troops: t, powers: p, levels, powerLevels: {}, heroes, keep: {}, troopLvl: lv, powerLvl: s >= 5 ? 3 : s >= 3 ? 2 : 1 };
}

export function aiPlan(s, seed) {
  let st = seed >>> 0;
  const r = () => { const [v, n] = rng(st); st = n; return v; };
  const side = r() * Math.PI * 2;
  const inputs = [];
  const spot = (spread) => {
    for (let k = 0; k < 40; k++) {
      const a = side + (r() - 0.5) * spread, d = GRID / 2 - 0.8 - r() * 2.5;
      const x = GRID / 2 + Math.cos(a) * d, z = GRID / 2 + Math.sin(a) * d;
      if (canDeploy(s, x, z)) return [x, z];
    }
    return null;
  };
  let tick = 60;
  const order = ['ram', 'colossus', 'aegis', 'sapper', 'sentinel', 'phantom', 'skyray', 'hawk', 'archer', 'weaver', 'raider', 'mender'];
  for (const type of order) {
    const n = s.army.troops[type] || 0;
    for (let i = 0; i < n; i++) {
      const p = spot(type === 'colossus' ? 0.4 : 1.1);
      if (p) inputs.push({ tick, k: 'troop', type, x: p[0], z: p[1] });
      tick += type === 'colossus' ? 20 : 3;
    }
    tick += 45;
  }
  for (const h of Object.keys(s.army.heroes)) {
    const p = spot(0.6);
    if (p) { inputs.push({ tick, k: 'hero', type: h, x: p[0], z: p[1] }); inputs.push({ tick: tick + 450, k: 'ability', type: h }); }
    tick += 30;
  }
  // powers: aimed later at the middle of the base on that side
  let pt = 600;
  for (const [type, n] of Object.entries(s.army.powers)) {
    for (let i = 0; i < n; i++) {
      const d = 5 + r() * 4;
      inputs.push({ tick: pt, k: 'power', type, x: GRID / 2 + Math.cos(side) * d, z: GRID / 2 + Math.sin(side) * d });
      pt += 240;
    }
  }
  inputs.sort((a, b) => a.tick - b.tick);
  return inputs;
}

// run an AI raid fully (used for the defence log); returns result + replay recipe
export function simulateRaid(baseRecords, loot, strength, seed, opts = {}) {
  const army = aiArmy(strength);
  const base = { buildings: baseRecords.filter((b) => b.type !== 'tree' && b.type !== 'rock').map(({ type, lvl, x, z }) => ({ type, lvl: Math.max(1, lvl), x, z })), loot, garrison: opts.garrison || {}, garrisonLvl: opts.garrisonLvl || 1 };
  const s = createBattle(base, army, seed);
  const inputs = aiPlan(s, seed + 1);
  // inputs were planned on a fresh battle; replay them through the clock
  let k = 0;
  while (!s.ended && s.tick < 30 * 200) {
    while (k < inputs.length && inputs[k].tick === s.tick) applyInput(s, inputs[k++]);
    step(s);
    s.events.length = 0;
    if (k >= inputs.length && s.tick > 60 && s.troops.every((t) => t.dead || t.team === 'def') && Object.values(s.army.troops).every((n) => n === 0)) break;
  }
  return { result: s.result || { stars: s.stars, pct: s.pct, loot: s.loot, why: 'army' }, inputs, army, seed, base };
}
