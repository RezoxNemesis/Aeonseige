// Automated tests: node tests/run.mjs
import { createBattle, applyInput, step, runTo, snapshot, restore, canDeploy } from '../src/sim.js';
import { generateBase, generateGarrison, encodeBase, decodeBase } from '../src/layout.js';
import { campaignBase, CAMPAIGN, aiArmy, aiPlan, simulateRaid, findRival } from '../src/content.js';
import { BUILDINGS, LIMITS, TROOPS, HEROES, POWERS, stat } from '../src/data.js';
import * as St from '../src/state.js';

let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('FAIL:', msg); } };

// ---------- data sanity
for (const [k, d] of Object.entries(BUILDINGS)) {
  ok(LIMITS[k], `${k} has limits`);
  ok(d.hp.length === d.cost.length && d.cost.length === d.time.length, `${k} level arrays match (${d.hp.length}/${d.cost.length}/${d.time.length})`);
  const mx = Math.max(...LIMITS[k].max);
  ok(mx <= d.hp.length, `${k} max level ${mx} within ${d.hp.length}`);
  for (let i = 1; i < d.cost.length; i++) if (Array.isArray(d.cost[i]) && Array.isArray(d.cost[i - 1])) ok(d.cost[i][0] >= d.cost[i - 1][0], `${k} cost rises at ${i + 1}`);
  for (let c = 1; c < 10; c++) ok(LIMITS[k].max[c] >= LIMITS[k].max[c - 1] && LIMITS[k].count[c] >= LIMITS[k].count[c - 1], `${k} limits never shrink at core ${c + 1}`);
}

// ---------- battles at every level: run, determinism, replay seek
const SEEN = new Set();
function attack(level, seed, extra = {}) {
  const base = { buildings: generateBase(level, seed), loot: { sun: 50000, aether: 50000 }, garrison: generateGarrison(level, seed), garrisonLvl: 2 };
  const army = aiArmy(level + 0.5);
  Object.assign(army, extra);
  const s = createBattle(base, army, seed);
  const inputs = aiPlan(s, seed + 1);
  let k = 0;
  const t0 = Date.now();
  while (!s.ended && s.tick < 30 * 215) {
    while (k < inputs.length && inputs[k].tick === s.tick) applyInput(s, inputs[k++]);
    step(s);
    for (const e of s.events) SEEN.add(e.e + (e.type ? ':' + e.type : ''));
    s.events.length = 0;
  }
  return { s, base, army, inputs, ms: Date.now() - t0 };
}
for (let lvl = 1; lvl <= 10; lvl++) {
  const { s, base, army, inputs, ms } = attack(lvl, 100 + lvl);
  ok(s.ended, `battle at level ${lvl} ends`);
  ok(ms < 4000, `battle at level ${lvl} runs fast (${ms} ms)`);
  ok(!s.troops.some((t) => !Number.isFinite(t.x) || !Number.isFinite(t.hp)), `level ${lvl}: no NaN units`);
  // stuck troops: anyone alive at the end should have moved or be fighting
  const s2 = createBattle(base, army, 100 + lvl);
  runTo(s2, inputs, s.tick);
  ok(s2.pct === s.pct && s2.loot.sun === s.loot.sun, `level ${lvl}: replay matches (${s.pct}% vs ${s2.pct}%)`);
  if (s.result.why === 'time') { const al = s.troops.filter((t) => !t.dead && t.team === 'atk'); console.log('   time-out, alive:', al.slice(0, 5).map((t) => `${t.type}@${t.x.toFixed(1)},${t.z.toFixed(1)} tgt=${s.buildings[t.target]?.type} foe=${t.foe} mv=${t.moving} at=${t.attacking} path=${t.path?.length}/${t.pi}`).join(' | ')); }
  console.log(`  core ${lvl}: ${s.result.stars}* ${s.pct}% ${s.result.why} · ${s.troops.length} units · ${ms} ms`);
}
for (const e of ['trap:amine', 'trap:spring', 'launch', 'garrison', 'shot:hydra', 'beam', 'erase', 'ability:kairo', 'ability:valka']) ok(SEEN.has(e), `normal battles include ${e}`);
// ---------- stress: 150 troops against a maxed base
{
  const base = { buildings: generateBase(10, 4242), loot: { sun: 1e5, aether: 1e5 }, garrison: generateGarrison(10, 4242), garrisonLvl: 8 };
  const types = ['sentinel', 'archer', 'raider', 'sapper', 'skyray', 'phantom', 'weaver', 'aegis', 'hawk', 'mender'];
  const troops = {}; types.forEach((t) => (troops[t] = 15));
  const army = { troops, powers: {}, levels: Object.fromEntries(types.map((t) => [t, 6])), powerLevels: {}, heroes: {}, keep: {} };
  const s = createBattle(base, army, 4242);
  let n = 0;
  for (let i = 0; i < 360 && n < 150; i++) {
    const a = (i / 360) * Math.PI * 2, r = 19.5;
    const before = s.troops.length;
    applyInput(s, { tick: 0, k: 'troop', type: types[n % types.length], x: 20 + Math.cos(a) * r, z: 20 + Math.sin(a) * r });
    if (s.troops.length > before) n++;
  }
  ok(n >= 140, `stress: ${n} troops deployed`);
  let worst = 0; const t0 = Date.now();
  for (let i = 0; i < 30 * 60 && !s.ended; i++) { const a = performance.now(); step(s); s.events.length = 0; worst = Math.max(worst, performance.now() - a); }
  const avg = (Date.now() - t0) / Math.max(1, s.tick);
  ok(avg < 4, `stress: average sim step ${avg.toFixed(2)} ms (budget 4 ms)`);
  console.log(`  stress: ${n} troops + ${base.buildings.length} buildings, avg ${avg.toFixed(2)} ms/step, worst ${worst.toFixed(1)} ms, ${s.pct}%`);
}
// snapshot / restore mid-battle gives the same end
{
  const { s, base, army, inputs } = attack(6, 777);
  const a = createBattle(base, army, 777);
  runTo(a, inputs, 1200);
  const snap = snapshot(a);
  const b = restore(snap, a.static);
  runTo(b, inputs, s.tick);
  ok(b.pct === s.pct, `snapshot restore matches (${b.pct} vs ${s.pct})`);
}
// every hero ability, every power, every trap type does something
{
  const base = { buildings: generateBase(9.5, 5), loot: { sun: 1000, aether: 1000 } };
  const army = { troops: { sentinel: 30, phantom: 4, weaver: 2, ram: 1, aegis: 1, hawk: 2 }, powers: Object.fromEntries(Object.keys(POWERS).map((k) => [k, 1])), heroes: { kairo: 5, valka: 5, gear: 5 } };
  const s = createBattle(base, army, 9);
  const seen = new Set();
  const spot = (a0) => { for (let a = a0; a < a0 + 6.3; a += 0.05) for (const r of [19.3, 18.6, 17.8]) { const x = 20 + Math.cos(a) * r, z = 20 + Math.sin(a) * r; if (canDeploy(s, x, z)) return [x, z]; } return [1, 20]; };
  const dep = (k, type, x, z) => { if (x === undefined) [x, z] = spot(0); return applyInput(s, { k, type, x, z }); };
  for (let i = 0; i < 30; i++) dep('troop', 'sentinel');
  for (const t of ['phantom', 'weaver', 'ram', 'aegis', 'hawk']) dep('troop', t);
  for (const h of ['kairo', 'valka', 'gear']) ok(dep('hero', h), `hero ${h} deploys`);
  while (!s.ended && s.tick < 30 * 180) {
    if (s.tick === 300) for (const h of ['kairo', 'valka', 'gear']) ok(applyInput(s, { k: 'ability', type: h }) || s.troops.find((t) => t.type === h).dead, `ability ${h}`);
    if (s.tick === 400) { const nearest = s.troops.filter((t) => !t.dead && t.team === 'atk')[0]; Object.keys(POWERS).forEach((p) => ok(applyInput(s, { k: 'power', type: p, x: nearest ? nearest.x : 20, z: nearest ? nearest.z : 20 }), `power ${p}`)); }
    step(s);
    for (const e of s.events) seen.add(e.e + (e.type ? ':' + e.type : ''));
    s.events.length = 0;
  }
  for (const e of ['summon', 'ability:kairo', 'ability:valka', 'ability:gear', 'power:echo', 'pulse:gravity', 'echo', 'whirl']) ok(seen.has(e), `event ${e} happened`);
  console.log('  events seen:', [...seen].filter((e) => /trap|beam|erase|garrison|launch/.test(e)).join(' '));
}

// ---------- campaign: every island playable, bosses do their thing
{
  const res = [];
  for (let i = 0; i < CAMPAIGN.length; i++) {
    const c = CAMPAIGN[i];
    const base = campaignBase(i);
    const army = aiArmy(c.lvl + 0.8);
    if (c.mod === 'airOnly') { army.troops = { skyray: 6 + Math.round(c.lvl), hawk: c.lvl > 7 ? 4 : 0, mender: 1 }; army.heroes = {}; }
    if (c.mod === 'noPowers') army.powers = {};
    if (c.mod === 'heroTrial') { army.troops = {}; army.heroes = { kairo: 5, valka: 4 }; }
    const s = createBattle(base, army, 50 + i);
    const inputs = aiPlan(s, 60 + i);
    const seen = new Set();
    let k = 0;
    while (!s.ended && s.tick < 30 * 215) {
      while (k < inputs.length && inputs[k].tick === s.tick) applyInput(s, inputs[k++]);
      step(s);
      for (const e of s.events) seen.add(e.e);
      s.events.length = 0;
    }
    if (c.boss === 'crawler') { const core = s.buildings.find((b) => b.type === 'core'); ok(core.mover && core.mover.a > 0.5, 'crawler core walks'); }
    if (c.boss === 'rewinder') ok(seen.has('rewindbase'), 'citadel rewinds');
    if (c.boss === 'king') ok(seen.has('phase2') || s.pct < 60, `king phase 2 appears when the core falls (${s.pct}%)`);
    if (c.mod === 'swift') ok(s.battleT <= 91, 'swift island lasts 90 s');
    res.push(`${i + 1}:${s.stars}*${s.pct}%`);
  }
  console.log('  campaign with a matching army: ' + res.join(' '));
  // the final boss can be beaten by a maxed army
  const base = campaignBase(31);
  const army = aiArmy(10); army.troops = { ...army.troops, colossus: 10, ram: 2, aegis: 3, sentinel: 60, archer: 50 }; army.levels = Object.fromEntries(Object.keys(army.troops).map((k) => [k, 8])); army.heroes = { kairo: 10, valka: 10, gear: 10 };
  const s = createBattle(base, army, 4);
  const inputs = aiPlan(s, 5); let k = 0; const seen = new Set();
  while (!s.ended && s.tick < 30 * 215) { while (k < inputs.length && inputs[k].tick === s.tick) applyInput(s, inputs[k++]); step(s); for (const e of s.events) seen.add(e.e); s.events.length = 0; }
  console.log(`  final boss vs maxed army: ${s.stars}* ${s.pct}% phase2=${seen.has('phase2')} kingDown=${seen.has('bossdown')}`);
  ok(seen.has('phase2'), 'maxed army reaches the King');
}

// ---------- economy model: how long does a free player take per Core level?
{
  const rows = [];
  let total = 0;
  for (let c = 1; c < 10; c++) {
    // cost of maxing everything available at this core level (rough)
    let sun = 0, ae = 0, secs = 0;
    for (const [k, L] of Object.entries(LIMITS)) {
      if (BUILDINGS[k].cat === 'obstacle') continue;
      const n = L.count[c - 1], from = c > 1 ? L.max[c - 2] : 0, to = L.max[c - 1];
      for (let l = from + 1; l <= to; l++) {
        const cc = stat(BUILDINGS[k].cost, l);
        if (Array.isArray(cc)) { if (cc[1] === 'sun') sun += cc[0] * n; else if (cc[1] === 'aether') ae += cc[0] * n; }
        secs += (stat(BUILDINGS[k].time, l) || 0) * (k === 'wall' ? 0 : n);
      }
    }
    const income = (stat(BUILDINGS.mine.rate, c) * 6) * LIMITS.mine.count[c - 1] + 2500 * c; // mines + raids per hour
    const hours = Math.max((sun + ae) / 2 / income, secs / 3600 / Math.min(5, LIMITS.hut.count[c - 1]));
    total += hours;
    rows.push(`core ${c}->${c + 1}: ~${hours.toFixed(1)} h of play (sun ${Math.round(sun / 1000)}k, aether ${Math.round(ae / 1000)}k, build ${(secs / 3600).toFixed(1)} h)`);
  }
  console.log('  ' + rows.join('\n  '));
  ok(total > 20 && total < 400, `whole game takes a reasonable time (${total.toFixed(0)} h)`);
}

// ---------- saves: new save, v1 -> v2 migration, share codes
{
  const d = St.newSave(0);
  ok(d.v === 2 && d.levels && d.base.some((b) => b.type === 'tree'), 'new save is v2 with obstacles');
  const v1 = JSON.parse(JSON.stringify(d)); delete v1.levels; delete v1.powerLevels; delete v1.keep; v1.v = 1; v1.base = v1.base.filter((b) => b.type !== 'tree' && b.type !== 'rock');
  const m = St.migrate(v1, 0);
  ok(m.v === 2 && m.levels && m.keep && m.base.length > v1.base.length - 1, 'v1 save migrates');
  St.store.data = m;
  ok(St.coreLevel() === 1 && St.capacity('sun') > 0 && St.housing() === 20, 'economy queries on migrated save');
  const b = generateBase(7, 3); ok(JSON.stringify(decodeBase(encodeBase(b))) === JSON.stringify(b), 'share code round trip');
}
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
