// Campaign islands, rival matchmaking and AI raiders that attack your base while you're away.
import { generateBase, rivalIdentity } from './layout.js';
import { createBattle, applyInput, step, rng, canDeploy } from './sim.js';
import { TROOPS, GRID } from './data.js';

export const CAMPAIGN = [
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

export function campaignBase(i) {
  const c = CAMPAIGN[i];
  return { buildings: generateBase(c.lvl, 9001 + i * 77), loot: { sun: c.reward[0] * 2, aether: c.reward[1] * 2 } };
}

// a rival matched to your strength
export function findRival(core, trophies, seed) {
  const [r1, s1] = rng(seed);
  const [r2] = rng(s1);
  const lvl = Math.max(1, Math.min(6, core - 0.4 + r1 * 0.9 + Math.min(0.3, trophies / 3000)));
  const id = rivalIdentity(seed);
  const lootScale = 400 * Math.pow(lvl, 1.9);
  return {
    seed, lvl, ...id,
    trophies: Math.max(0, Math.round(trophies + (r2 - 0.5) * 120)),
    buildings: generateBase(lvl, seed),
    loot: { sun: Math.round(lootScale * (0.8 + r1 * 0.8)), aether: Math.round(lootScale * (0.8 + r2 * 0.8)) },
  };
}

// ------------------------------------------------------------ AI attacker
// Picks a side, sends tanks first, then breakers, then the main wave; powers on hot spots.
export function aiArmy(strength) {
  const s = Math.max(1, Math.min(6, strength));
  const t = { sentinel: Math.round(8 + s * 4), archer: Math.round(6 + s * 4) };
  if (s >= 2) { t.raider = Math.round(s * 2); t.sapper = Math.round(s); }
  if (s >= 3) t.colossus = Math.floor(s / 2);
  if (s >= 4) t.skyray = Math.floor(s / 2);
  if (s >= 5) t.mender = 1;
  const p = { starfall: 1 };
  if (s >= 2) p.haste = 1;
  if (s >= 4) p.stasis = 1;
  return { troops: t, powers: p, troopLvl: Math.max(1, Math.min(5, Math.round(s - 1))), powerLvl: s >= 5 ? 3 : s >= 3 ? 2 : 1 };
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
  const order = ['colossus', 'sapper', 'sentinel', 'skyray', 'archer', 'raider', 'mender'];
  for (const type of order) {
    const n = s.army.troops[type] || 0;
    for (let i = 0; i < n; i++) {
      const p = spot(type === 'colossus' ? 0.4 : 1.1);
      if (p) inputs.push({ tick, k: 'troop', type, x: p[0], z: p[1] });
      tick += type === 'colossus' ? 20 : 3;
    }
    tick += 45;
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
export function simulateRaid(baseRecords, loot, strength, seed) {
  const army = aiArmy(strength);
  const base = { buildings: baseRecords.map(({ type, lvl, x, z }) => ({ type, lvl: Math.max(1, lvl), x, z })), loot };
  const s = createBattle(base, army, seed);
  const inputs = aiPlan(s, seed + 1);
  // inputs were planned on a fresh battle; replay them through the clock
  let k = 0;
  while (!s.ended && s.tick < 30 * 200) {
    while (k < inputs.length && inputs[k].tick === s.tick) applyInput(s, inputs[k++]);
    step(s);
    s.events.length = 0;
    if (k >= inputs.length && s.tick > 60 && s.troops.every((t) => t.dead) && Object.values(s.army.troops).every((n) => n === 0)) break;
  }
  return { result: s.result || { stars: s.stars, pct: s.pct, loot: s.loot, why: 'army' }, inputs, army, seed, base };
}
