// Player save and economy: resources, building, upgrading, collecting, training.
import { BUILDINGS, LIMITS, TROOPS, POWERS, POWER_SLOTS, stat } from './data.js';
import { starterBase, fits } from './layout.js';

const KEY = 'aeon-siege-save-v1';
let uid = 1;

export function newSave() {
  const now = Date.now();
  return {
    v: 1, name: 'Chronarch', clan: null, created: now,
    res: { sun: 1500, aether: 1500, shard: 250 },
    trophies: 0, xp: 0,
    base: starterBase().map((b) => ({ ...b, id: uid++, last: now, stored: 0, upg: null })),
    army: { troops: { sentinel: 10, archer: 8 }, powers: { starfall: 1 } },
    queue: [],
    campaign: {}, wins: 0, attacks: 0, destroyed: 0,
    log: [], lastSeen: now, nextRaid: now + 15 * 60 * 1000,
    settings: { quality: 'auto', sound: 0.8, music: true },
    tutorial: 0,
  };
}

export const store = { data: null };
export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    store.data = raw ? JSON.parse(raw) : newSave();
  } catch (e) { store.data = newSave(); }
  const d = store.data;
  for (const b of d.base) { if (!b.id) b.id = uid++; uid = Math.max(uid, b.id + 1); }
  return d;
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store.data)); } catch (e) { /* storage full or blocked */ }
}
export function reset() { localStorage.removeItem(KEY); store.data = newSave(); save(); }

// ------------------------------------------------------------ queries
export const S = () => store.data;
export const coreLevel = () => S().base.find((b) => b.type === 'core')?.lvl || 1;
export function capacity(key) {
  if (key === 'shard') return Infinity;
  let c = stat(BUILDINGS.core.store, coreLevel());
  for (const b of S().base) if (b.lvl > 0 && !b.upg?.building && b.type === (key === 'sun' ? 'vault' : 'tank')) c += stat(BUILDINGS[b.type].store, b.lvl);
  return c;
}
export function housing() {
  let h = 0;
  for (const b of S().base) if (b.type === 'camp' && !b.upg?.building) h += stat(BUILDINGS.camp.housing, b.lvl);
  return h;
}
export function armySpace(troops = S().army.troops) { return Object.entries(troops).reduce((a, [k, n]) => a + TROOPS[k].space * n, 0); }
export function queueSpace() { return S().queue.reduce((a, q) => a + TROOPS[q.type].space, 0); }
export function gateLevel() { const g = S().base.find((b) => b.type === 'gate'); return g && !g.upg?.building ? g.lvl : 0; }
export function builders() { return S().base.filter((b) => b.type === 'hut').length; }
export function busyBuilders() { return S().base.filter((b) => b.upg).length; }
export function count(type) { return S().base.filter((b) => b.type === type).length; }
export function maxCount(type) { return LIMITS[type].count[coreLevel() - 1]; }
export function maxLevelNow(type) { return type === 'core' ? BUILDINGS.core.hp.length : LIMITS[type].max[coreLevel() - 1]; }
export function costOf(type, lvl) { const c = stat(BUILDINGS[type].cost, lvl); return Array.isArray(c) ? { n: c[0], k: c[1] } : { n: 0, k: 'sun' }; }
export function timeOf(type, lvl) { return stat(BUILDINGS[type].time, lvl) || 0; }
export function troopLevel() { return [1, 1, 2, 3, 4, 5][coreLevel() - 1]; }
export function powerLevel() { return coreLevel() >= 5 ? 3 : coreLevel() >= 3 ? 2 : 1; }
export function powerSlots() { return POWER_SLOTS[coreLevel() - 1]; }
export const shardsFor = (seconds) => Math.max(1, Math.ceil(seconds / 20));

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
  for (const b of d.base) {
    if (b.upg && now >= b.upg.end) {
      b.lvl = b.upg.to; b.upg = null; b.last = now;
      done.push(b);
      d.xp += 10 + b.lvl * 5;
    }
  }
  // training queue runs one at a time
  while (d.queue.length && now >= d.queue[0].end) {
    const q = d.queue.shift();
    d.army.troops[q.type] = (d.army.troops[q.type] || 0) + 1;
    if (d.queue.length) {
      // the next one starts when this one finished
      const start = Math.max(q.end, now - 0);
      let t = q.end;
      for (const n of d.queue) { n.end = t + TROOPS[n.type].time * 1000; t = n.end; if (n.end > now) break; }
    }
  }
  return done;
}

// what a collector has ready right now
export function ready(b, now = Date.now()) {
  const def = BUILDINGS[b.type];
  if (!def.rate || b.upg) return b.stored || 0;
  const h = (now - (b.last || now)) / 3600000;
  return Math.min(stat(def.cap, b.lvl), (b.stored || 0) + h * stat(def.rate, b.lvl) * 6); // 6x faster than real-world idle games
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
export function canUpgrade(b) {
  const next = b.lvl + 1;
  if (b.upg) return 'Already working';
  if (b.type === 'hut') return 'Max level';
  if (next > BUILDINGS[b.type].hp.length) return 'Max level';
  if (next > maxLevelNow(b.type)) return `Needs Aeon Core ${minCoreFor(b.type, next)}`;
  if (b.type !== 'wall' && !freeBuilder()) return 'All builders busy';
  if (!canAfford(costOf(b.type, next))) return 'Not enough ' + (costOf(b.type, next).k === 'sun' ? 'Sunstone' : costOf(b.type, next).k === 'aether' ? 'Aether' : 'Shards');
  return null;
}
export function minCoreFor(type, lvl) {
  for (let c = 1; c <= 6; c++) if (LIMITS[type].max[c - 1] >= lvl) return c;
  return 6;
}
export function upgrade(b) {
  if (canUpgrade(b)) return false;
  const next = b.lvl + 1;
  spend(costOf(b.type, next));
  if (BUILDINGS[b.type].rate) { b.stored = ready(b); }
  const t = timeOf(b.type, next);
  if (t <= 0) { b.lvl = next; S().xp += 3; }
  else b.upg = { end: Date.now() + t * 1000, to: next, start: Date.now() };
  return true;
}
export function canPlace(type) {
  if (count(type) >= maxCount(type)) return maxCount(type) === 0 ? `Unlocks at Aeon Core ${minCoreFor(type, 1)}` : 'Limit reached — upgrade your Aeon Core';
  const c = type === 'hut' ? { n: hutCost(), k: 'shard' } : costOf(type, 1);
  if (!canAfford(c)) return 'Not enough ' + (c.k === 'sun' ? 'Sunstone' : c.k === 'aether' ? 'Aether' : 'Shards');
  if (type !== 'wall' && type !== 'hut' && timeOf(type, 1) > 0 && !freeBuilder()) return 'All builders busy';
  return null;
}
export const hutCost = () => [0, 0, 250, 500, 1000, 2000][Math.min(5, count('hut'))];
export function place(type, x, z) {
  if (canPlace(type)) return null;
  if (!fits(S().base, type, x, z)) return null;
  const c = type === 'hut' ? { n: hutCost(), k: 'shard' } : costOf(type, 1);
  spend(c);
  const t = type === 'hut' ? 0 : timeOf(type, 1);
  const b = { id: uid++, type, lvl: t > 0 ? 0 : 1, x, z, last: Date.now(), stored: 0, upg: t > 0 ? { end: Date.now() + t * 1000, to: 1, start: Date.now(), building: true } : null };
  S().base.push(b);
  return b;
}
export function finishNow(b) {
  const left = Math.max(0, (b.upg.end - Date.now()) / 1000);
  const c = { n: shardsFor(left), k: 'shard' };
  if (!spend(c)) return false;
  b.upg.end = Date.now();
  tick();
  return true;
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

export function playerLevel() { return 1 + Math.floor(Math.sqrt(S().xp / 30)); }
