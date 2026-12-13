// Player save and economy: resources, building, upgrading, collecting, training, research.
import { BUILDINGS, LIMITS, TROOPS, HEROES, POWERS, POWER_SLOTS, POWER_MAX_LEVEL, ISLAND_RADIUS, GRID, ARMY_TROOPS, stat } from './data.js';
import { starterBase, fits } from './layout.js';

const KEY = 'aeon-siege-save-v1';
export const SAVE_VERSION = 2;
let uid = 1;
const hasLS = typeof localStorage !== 'undefined';

export function newSave(now = Date.now()) {
  const d = {
    v: 1, name: 'Chronarch', clan: null, created: now,
    res: { sun: 1500, aether: 1500, shard: 250 },
    trophies: 0, xp: 0,
    base: starterBase().map((b) => ({ ...b, id: uid++, last: now, stored: 0, upg: null })),
    army: { troops: { sentinel: 10, archer: 8 }, powers: { starfall: 1 } },
    queue: [],
    campaign: {}, wins: 0, attacks: 0, destroyed: 0,
    log: [], lastSeen: now, nextRaid: now + 15 * 60 * 1000,
    settings: { quality: 'auto', sound: 0.8, music: true, lang: 'en' },
    tutorial: 0,
  };
  return migrate(d, now);
}

// bring any older save up to date without losing progress
export function migrate(d, now = Date.now()) {
  if (!d.v || d.v < 2) {
    d.levels = d.levels || {};
    d.powerLevels = d.powerLevels || {};
    d.research = d.research || null;
    d.keep = d.keep || {};
    d.keepReady = d.keepReady || 0;
    d.settings = { lang: 'en', ...(d.settings || {}) };
    for (const b of d.base) { if (!b.id) b.id = uid++; uid = Math.max(uid, b.id + 1); }
    if (!d.base.some((b) => b.type === 'tree' || b.type === 'rock')) addObstacles(d, now);
    d.v = 2;
  }
  return d;
}
function addObstacles(d, now) {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let n = 0;
  for (let i = 0; i < 400 && n < 14; i++) {
    const a = rnd() * Math.PI * 2, r = 10 + rnd() * 9;
    const x = Math.round(GRID / 2 + Math.cos(a) * r - 1), z = Math.round(GRID / 2 + Math.sin(a) * r - 1);
    const type = rnd() < 0.6 ? 'tree' : 'rock';
    if (fits(d.base, type, x, z)) { d.base.push({ id: uid++, type, lvl: 1, x, z, last: now, stored: 0, upg: null }); n++; }
  }
}

export const store = { data: null };
export function load() {
  try {
    const raw = hasLS && localStorage.getItem(KEY);
    store.data = raw ? JSON.parse(raw) : newSave();
  } catch (e) { store.data = newSave(); }
  const d = migrate(store.data);
  for (const b of d.base) { if (!b.id) b.id = uid++; uid = Math.max(uid, b.id + 1); }
  return d;
}
export function save() { try { if (hasLS) localStorage.setItem(KEY, JSON.stringify(store.data)); } catch (e) { /* storage full */ } }
export function reset() { if (hasLS) localStorage.removeItem(KEY); store.data = newSave(); save(); }

// ------------------------------------------------------------ queries
export const S = () => store.data;
const built = (b) => b.lvl > 0 && !b.upg?.building;
export const coreLevel = () => S().base.find((b) => b.type === 'core')?.lvl || 1;
export const islandRadius = () => ISLAND_RADIUS[coreLevel() - 1];
export function capacity(key) {
  if (key === 'shard') return Infinity;
  let c = stat(BUILDINGS.core.store, coreLevel());
  for (const b of S().base) if (built(b) && b.type === (key === 'sun' ? 'vault' : 'tank')) c += stat(BUILDINGS[b.type].store, b.lvl);
  return c;
}
export function housing() {
  let h = 0;
  for (const b of S().base) if (b.type === 'camp' && built(b)) h += stat(BUILDINGS.camp.housing, b.lvl);
  return h;
}
const space = (type) => TROOPS[type]?.space ?? 0;
export function armySpace(troops = S().army.troops) { return Object.entries(troops).reduce((a, [k, n]) => a + space(k) * n, 0); }
export function queueSpace() { return S().queue.reduce((a, q) => a + space(q.type), 0); }
export function levelOf(type) { const b = S().base.find((x) => x.type === type); return b && built(b) ? b.lvl : 0; }
export const gateLevel = () => levelOf('gate');
export const labLevel = () => levelOf('lab');
export const keepLevel = () => levelOf('keep');
export function builders() { return S().base.filter((b) => b.type === 'hut').length; }
export function busyBuilders() { return S().base.filter((b) => b.upg).length; }
export function count(type) { return S().base.filter((b) => b.type === type).length; }
export function maxCount(type) { return LIMITS[type].count[coreLevel() - 1]; }
export function maxLevelNow(type) { return type === 'core' ? BUILDINGS.core.hp.length : LIMITS[type].max[coreLevel() - 1]; }
export function costOf(type, lvl) { const c = stat(BUILDINGS[type].cost, lvl); return Array.isArray(c) ? { n: c[0], k: c[1] } : { n: 0, k: 'sun' }; }
export function timeOf(type, lvl) { return stat(BUILDINGS[type].time, lvl) || 0; }
export function troopLvl(type) { return S().levels[type] || 1; }
export function powerLvl(type) { return S().powerLevels[type] || 1; }
export function powerSlots() { return POWER_SLOTS[coreLevel() - 1]; }
export const shardsFor = (seconds) => Math.max(1, Math.ceil(seconds / 20));
export function heroes() {
  const h = {};
  for (const [k, H] of Object.entries(HEROES)) { const b = S().base.find((x) => x.type === H.altar); if (b && built(b) && !b.upg) h[k] = b.lvl; }
  return h;
}
export function canAfford(c) { return S().res[c.k] >= c.n; }
export function spend(c) { if (!canAfford(c)) return false; S().res[c.k] -= c.n; return true; }
export function gain(key, n) {
  const d = S();
  const room = capacity(key) - d.res[key];
  const g = Math.max(0, Math.min(room, Math.floor(n)));
  d.res[key] += g;
  return g;
}

// ------------------------------------------------------------ time-based things
export function tick(now = Date.now()) {
  const d = S();
  const done = [];
  for (const b of [...d.base]) {
    if (b.upg && now >= b.upg.end) {
      if (b.upg.clear) { d.base.splice(d.base.indexOf(b), 1); d.res.shard += b.upg.reward || 0; done.push({ ...b, cleared: true }); continue; }
      b.lvl = b.upg.to; b.upg = null; b.last = now;
      done.push(b);
      d.xp += 10 + b.lvl * 5;
    }
  }
  while (d.queue.length && now >= d.queue[0].end) {
    const q = d.queue.shift();
    d.army.troops[q.type] = (d.army.troops[q.type] || 0) + 1;
    let t = q.end;
    for (const n of d.queue) { n.end = t + TROOPS[n.type].time * 1000; t = n.end; if (n.end > now) break; }
  }
  if (d.research && now >= d.research.end) {
    const r = d.research;
    (r.kind === 'troop' ? d.levels : d.powerLevels)[r.type] = r.to;
    d.research = null;
    done.push({ research: r });
  }
  return done;
}
export function ready(b, now = Date.now()) {
  const def = BUILDINGS[b.type];
  if (!def.rate || b.upg) return b.stored || 0;
  const h = (now - (b.last || now)) / 3600000;
  return Math.min(stat(def.cap, b.lvl), (b.stored || 0) + h * stat(def.rate, b.lvl) * 6);
}
export function collect(b, now = Date.now()) {
  const key = b.type === 'mine' ? 'sun' : 'aether';
  const amt = ready(b, now);
  const got = gain(key, amt);
  b.stored = amt - got;
  b.last = now;
  return got;
}

// ------------------------------------------------------------ build / upgrade
export function freeBuilder() { return busyBuilders() < builders(); }
export function minCoreFor(type, lvl) {
  for (let c = 1; c <= 10; c++) if (LIMITS[type].max[c - 1] >= lvl) return c;
  return 10;
}
const resName = (k) => (k === 'sun' ? 'Sunstone' : k === 'aether' ? 'Aether' : 'Shards');
export function canUpgrade(b) {
  const next = b.lvl + 1;
  if (b.upg) return 'Already working';
  if (b.type === 'hut' || BUILDINGS[b.type].cat === 'obstacle') return 'Max level';
  if (next > BUILDINGS[b.type].hp.length) return 'Max level';
  if (next > maxLevelNow(b.type)) return `Needs Aeon Core ${minCoreFor(b.type, next)}`;
  if (b.type !== 'wall' && timeOf(b.type, next) > 0 && !freeBuilder()) return 'All builders busy';
  if (!canAfford(costOf(b.type, next))) return 'Not enough ' + resName(costOf(b.type, next).k);
  return null;
}
export function upgrade(b) {
  if (canUpgrade(b)) return false;
  const next = b.lvl + 1;
  spend(costOf(b.type, next));
  if (BUILDINGS[b.type].rate) b.stored = ready(b);
  const t = timeOf(b.type, next);
  if (t <= 0) { b.lvl = next; S().xp += 3; } else b.upg = { end: Date.now() + t * 1000, to: next, start: Date.now() };
  return true;
}
export function canPlace(type) {
  if (count(type) >= maxCount(type)) return maxCount(type) === 0 ? `Unlocks at Aeon Core ${minCoreFor(type, 1)}` : 'Limit reached — upgrade your Aeon Core';
  const c = type === 'hut' ? { n: hutCost(), k: 'shard' } : costOf(type, 1);
  if (!canAfford(c)) return 'Not enough ' + resName(c.k);
  if (type !== 'wall' && type !== 'hut' && timeOf(type, 1) > 0 && !freeBuilder()) return 'All builders busy';
  return null;
}
export const hutCost = () => [0, 0, 250, 500, 1000, 2000][Math.min(5, count('hut'))];
export function fitsHome(type, x, z, ignore = -1) { return fits(S().base, type, x, z, ignore, islandRadius()); }
export function place(type, x, z) {
  if (canPlace(type)) return null;
  if (!fitsHome(type, x, z)) return null;
  const c = type === 'hut' ? { n: hutCost(), k: 'shard' } : costOf(type, 1);
  spend(c);
  const t = type === 'hut' ? 0 : timeOf(type, 1);
  const b = { id: uid++, type, lvl: t > 0 ? 0 : 1, x, z, last: Date.now(), stored: 0, upg: t > 0 ? { end: Date.now() + t * 1000, to: 1, start: Date.now(), building: true } : null };
  S().base.push(b);
  return b;
}
export function finishNow(b) {
  const left = Math.max(0, (b.upg.end - Date.now()) / 1000);
  if (!spend({ n: shardsFor(left), k: 'shard' })) return false;
  b.upg.end = Date.now();
  tick();
  return true;
}
export function clearObstacle(b) {
  if (b.upg) return 'Already clearing';
  if (!freeBuilder()) return 'All builders busy';
  const c = costOf(b.type, 1);
  if (!spend(c)) return 'Not enough ' + resName(c.k);
  const reward = [0, 0, 1, 2, 3, 4, 6][(b.id * 7 + b.x * 3 + b.z) % 7];
  b.upg = { end: Date.now() + timeOf(b.type, 1) * 1000, start: Date.now(), clear: true, reward };
  return null;
}

// ------------------------------------------------------------ army
export function train(type) {
  const d = S();
  const t = TROOPS[type];
  if (t.gate > gateLevel()) return `Needs Rift Gate level ${t.gate}`;
  if (armySpace() + queueSpace() + t.space > housing()) return 'War Camps are full';
  if (!spend({ n: t.cost, k: 'aether' })) return 'Not enough Aether';
  const last = d.queue.length ? d.queue[d.queue.length - 1].end : Date.now();
  d.queue.push({ type, end: Math.max(last, Date.now()) + t.time * 1000 });
  return null;
}
export function untrain(i) {
  const d = S();
  const q = d.queue[i]; if (!q) return;
  d.queue.splice(i, 1);
  gain('aether', TROOPS[q.type].cost);
  let t = Date.now();
  for (const n of d.queue) { n.end = t + TROOPS[n.type].time * 1000; t = n.end; }
}
export function trainNow() {
  const d = S();
  const left = d.queue.length ? (d.queue[d.queue.length - 1].end - Date.now()) / 1000 : 0;
  if (left <= 0) return true;
  if (!spend({ n: shardsFor(left), k: 'shard' })) return false;
  for (const q of d.queue) q.end = Date.now();
  tick();
  return true;
}
export function buyPower(type) {
  const d = S(), p = POWERS[type];
  if (p.core > coreLevel()) return `Unlocks at Aeon Core ${p.core}`;
  const n = Object.values(d.army.powers).reduce((a, b) => a + b, 0);
  if (n >= powerSlots()) return 'Power slots full';
  if (!spend({ n: p.cost, k: 'aether' })) return 'Not enough Aether';
  d.army.powers[type] = (d.army.powers[type] || 0) + 1;
  return null;
}
export function battleArmy() {
  const d = S();
  const troops = {}, powers = {};
  for (const [k, n] of Object.entries(d.army.troops)) if (n > 0) troops[k] = n;
  for (const [k, n] of Object.entries(d.army.powers)) if (n > 0) powers[k] = n;
  return { troops, powers, levels: { ...d.levels }, powerLevels: { ...d.powerLevels }, heroes: heroes(), keep: keepLevel() ? { ...d.keep } : {} };
}

// ------------------------------------------------------------ laboratory
export function researchMax(kind) { const l = labLevel(); return kind === 'troop' ? Math.min(8, l + 1) : Math.min(POWER_MAX_LEVEL, Math.ceil(l / 2) + 1); }
export function researchCost(kind, type, to) {
  const base = kind === 'troop' ? TROOPS[type].cost * 40 : POWERS[type].cost * 30;
  return { n: Math.round((base * Math.pow(2.1, to - 2)) / 10) * 10, k: 'aether' };
}
export function researchTime(kind, to) { return Math.round(120 * Math.pow(2.2, to - 2)); }
export function canResearch(kind, type) {
  const d = S();
  if (!labLevel()) return 'Build a Laboratory first';
  if (d.research) return 'The Laboratory is busy';
  const cur = kind === 'troop' ? troopLvl(type) : powerLvl(type);
  if (cur >= researchMax(kind)) return cur >= (kind === 'troop' ? 8 : POWER_MAX_LEVEL) ? 'Max level' : 'Upgrade the Laboratory';
  if (kind === 'troop' && TROOPS[type].gate > gateLevel()) return 'Unlock it at the Rift Gate first';
  if (kind === 'power' && POWERS[type].core > coreLevel()) return 'Unlock it first';
  if (!canAfford(researchCost(kind, type, cur + 1))) return 'Not enough Aether';
  return null;
}
export function startResearch(kind, type) {
  const why = canResearch(kind, type);
  if (why) return why;
  const cur = kind === 'troop' ? troopLvl(type) : powerLvl(type);
  spend(researchCost(kind, type, cur + 1));
  S().research = { kind, type, to: cur + 1, start: Date.now(), end: Date.now() + researchTime(kind, cur + 1) * 1000 };
  return null;
}

// ------------------------------------------------------------ clan keep
export function keepRoom() { return keepLevel() ? stat(BUILDINGS.keep.housing, keepLevel()) : 0; }
export function requestReinforcements(now = Date.now()) {
  const d = S();
  if (!keepLevel()) return 'Build a Clan Keep first';
  if (now < d.keepReady) return 'Clanmates are on their way';
  if (armySpace(d.keep) >= keepRoom()) return 'The Keep is full';
  const pool = ARMY_TROOPS.filter((k) => TROOPS[k].gate <= Math.max(2, gateLevel()) && TROOPS[k].space <= 6);
  let room = keepRoom() - armySpace(d.keep), i = 0;
  while (room > 0 && i++ < 40) {
    const k = pool[(i * 7 + d.wins) % pool.length];
    if (TROOPS[k].space > room) continue;
    d.keep[k] = (d.keep[k] || 0) + 1; room -= TROOPS[k].space;
  }
  d.keepReady = now + 20 * 60 * 1000;
  return null;
}
export function playerLevel() { return 1 + Math.floor(Math.sqrt(S().xp / 30)); }
