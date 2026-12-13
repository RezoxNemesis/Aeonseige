// Base layouts: free-space checks, the starting base, generated rival bases and share codes.
import { BUILDINGS, LIMITS, GRID, ISLAND_RADIUS } from './data.js';
import { onIsland, rng } from './sim.js';

export function fits(buildings, type, x, z, ignore = -1, radius = GRID / 2) {
  const size = BUILDINGS[type].size;
  for (let i = x; i < x + size; i++) for (let k = z; k < z + size; k++) {
    if (i < 1 || k < 1 || i >= GRID - 1 || k >= GRID - 1 || !onIsland(i + 0.5, k + 0.5)) return false;
    if (Math.hypot(i + 0.5 - GRID / 2, k + 0.5 - GRID / 2) > radius) return false;
  }
  for (let n = 0; n < buildings.length; n++) {
    if (n === ignore) continue;
    const b = buildings[n], s = BUILDINGS[b.type].size;
    if (x < b.x + s && x + size > b.x && z < b.z + s && z + size > b.z) return false;
  }
  return true;
}

export function starterBase() {
  return [
    { type: 'core', lvl: 1, x: 18, z: 18 },
    { type: 'mine', lvl: 1, x: 12, z: 19 },
    { type: 'well', lvl: 1, x: 25, z: 19 },
    { type: 'vault', lvl: 1, x: 18, z: 13 },
    { type: 'tank', lvl: 1, x: 19, z: 24 },
    { type: 'gate', lvl: 1, x: 12, z: 25 },
    { type: 'camp', lvl: 1, x: 25, z: 25 },
    { type: 'pulse', lvl: 1, x: 23, z: 14 },
    { type: 'cannon', lvl: 1, x: 14, z: 14 },
    { type: 'hut', lvl: 1, x: 9, z: 16 },
    { type: 'hut', lvl: 1, x: 30, z: 16 },
  ];
}

/**
 * A rival base for a given strength (1..6 core level, plus fraction for upgrades).
 * Layout style: core in the middle, defences around it inside walls, economy outside.
 */
export function generateBase(level, seed, opts = {}) {
  let st = seed >>> 0;
  const r = () => { const [v, n] = rng(st); st = n; return v; };
  const core = Math.max(1, Math.min(10, Math.floor(level)));
  const frac = level - core;
  const lv = (type) => {
    const max = LIMITS[type].max[core - 1];
    if (!max) return 0;
    const v = Math.max(1, Math.round(max - 1 + frac + (r() - 0.6)));
    return Math.min(max, v);
  };
  const cnt = (type, scale = 1) => Math.round(LIMITS[type].count[core - 1] * scale);
  const out = [];
  const place = (type, cx, cz, spread = 0) => {
    const size = BUILDINGS[type].size;
    for (let tries = 0; tries < 60; tries++) {
      const a = r() * Math.PI * 2, d = spread * Math.sqrt(r()) + tries * 0.15;
      const x = Math.round(cx + Math.cos(a) * d - size / 2), z = Math.round(cz + Math.sin(a) * d - size / 2);
      if (fits(out, type, x, z) && !nearWallRing(x, z, size)) {
        out.push({ type, lvl: type === 'hut' ? 1 : lv(type) || 1, x, z });
        if (BUILDINGS[type].cat === 'trap' && nearWallRingAny(x, z)) { out.pop(); continue; }
        return true;
      }
    }
    return false;
  };
  // wall ring (a rounded square) around the inner keep
  const W = Math.min(12, 6 + core); // half size of the walled area
  const C = GRID / 2;
  const ring = new Set();
  const wallLv = lv('wall');
  const wallBudget = cnt('wall');
  const wallTiles = [];
  for (let i = -W; i <= W; i++) {
    for (const [x, z] of [[C + i, C - W], [C + i, C + W], [C - W, C + i], [C + W, C + i]]) {
      const k = x + ',' + z;
      if (ring.has(k)) continue;
      ring.add(k);
      wallTiles.push([x, z]);
    }
  }
  function nearWallRingAny(x, z) { return ring.has(x + ',' + z); }
  function nearWallRing(x, z, size) {
    for (let i = x - 0; i < x + size; i++) for (let k = z; k < z + size; k++) if (ring.has(i + ',' + k)) return true;
    return false;
  }
  // core
  out.push({ type: 'core', lvl: core, x: C - 2, z: C - 2 });
  // defences inside the walls, spread in a ring
  const defs = [];
  for (const t of ['pulse', 'cannon', 'lance', 'coil', 'mortar', 'spire', 'beam', 'hydra', 'bastion']) for (let n = 0; n < cnt(t); n++) defs.push(t);
  defs.forEach((t, i) => {
    const a = (i / defs.length) * Math.PI * 2 + r() * 0.4;
    const d = t === 'mortar' || t === 'spire' || t === 'bastion' || t === 'hydra' ? 3.8 : W - 3;
    if (!place(t, C + Math.cos(a) * d, C + Math.sin(a) * d, 1.5)) place(t, C, C, W - 2);
  });
  // storages inside too
  for (let n = 0; n < cnt('vault'); n++) place('vault', C, C, W - 2);
  for (let n = 0; n < cnt('tank'); n++) place('tank', C, C, W - 2);
  // economy and army outside the walls
  const outer = (t, n) => { for (let k = 0; k < n; k++) { const a = r() * Math.PI * 2, d = W + 4 + r() * 4; place(t, C + Math.cos(a) * d, C + Math.sin(a) * d, 2); } };
  outer('mine', cnt('mine'));
  outer('well', cnt('well'));
  outer('gate', 1);
  outer('camp', cnt('camp'));
  outer('hut', Math.min(3, cnt('hut')));
  for (const t of ['lab', 'keep', 'altar_kairo', 'altar_valka', 'altar_gear']) if (cnt(t)) { if (!place(t, C, C, W - 2)) outer(t, 1); }
  // walls last, up to the budget; leave a few gaps on low levels
  let used = 0;
  for (const [x, z] of wallTiles) {
    if (used >= wallBudget) break;
    if (core <= 2 && r() < 0.12) continue;
    if (fits(out, 'wall', x, z)) { out.push({ type: 'wall', lvl: wallLv || 1, x, z }); used++; }
  }
  // extra inner walls around the core on high levels
  if (core >= 4) {
    const w2 = core >= 8 ? 5 : 4;
    for (let i = -w2; i <= w2 && used < wallBudget; i++) for (const [x, z] of [[C + i, C - w2], [C + i, C + w2 - 1], [C - w2, C + i], [C + w2 - 1, C + i]]) {
      if (used >= wallBudget) break;
      if (fits(out, 'wall', x, z)) { out.push({ type: 'wall', lvl: wallLv || 1, x, z }); used++; }
    }
  }
  // hidden traps in the gaps inside the walls
  for (const t of ['amine', 'spring', 'airbomb']) for (let n = 0; n < cnt(t); n++) place(t, C, C, W - 1);
  return out;
}

// reinforcements waiting in a generated Clan Keep
export function generateGarrison(level, seed) {
  const core = Math.max(1, Math.min(10, Math.floor(level)));
  if (core < 3) return {};
  const room = [0, 0, 10, 15, 15, 20, 25, 30, 35, 35][core - 1];
  let st = seed >>> 0;
  const r = () => { const [v, n] = rng(st); st = n; return v; };
  const pick = r();
  if (pick < 0.4) return { archer: room };
  if (pick < 0.75) return { sentinel: Math.floor(room / 2), archer: Math.ceil(room / 2) };
  return core >= 5 ? { skyray: Math.floor(room / 4) } : { sentinel: room };
}

// ------------------------------------------------------------ share codes
// Base layout -> short text code friends can paste to attack your exact base.
const TYPES = Object.keys(BUILDINGS);
export function encodeBase(buildings) {
  const bytes = [];
  for (const b of buildings) bytes.push(TYPES.indexOf(b.type), b.lvl, b.x, b.z);
  let bin = '';
  for (const v of bytes) bin += String.fromCharCode(v);
  return 'AEON-' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeBase(code) {
  try {
    const raw = code.trim().replace(/^AEON-/i, '').replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(raw + '==='.slice((raw.length + 3) % 4));
    const out = [];
    for (let i = 0; i + 3 < bin.length; i += 4) {
      const type = TYPES[bin.charCodeAt(i)];
      if (!type) return null;
      out.push({ type, lvl: Math.max(1, Math.min(BUILDINGS[type].hp.length, bin.charCodeAt(i + 1))), x: bin.charCodeAt(i + 2), z: bin.charCodeAt(i + 3) });
    }
    if (!out.some((b) => b.type === 'core')) return null;
    return out;
  } catch (e) { return null; }
}

// ------------------------------------------------------------ rival names
const A = ['Ash', 'Dawn', 'Iron', 'Ember', 'Storm', 'Sky', 'Moon', 'Sun', 'Void', 'Jade', 'Rift', 'Star', 'Lotus', 'Thunder', 'Golden', 'Silent', 'Crimson', 'Azure'];
const B = ['Wardens', 'Riders', 'Keepers', 'Lions', 'Serpents', 'Ravens', 'Order', 'Legion', 'Fang', 'Covenant', 'Tide', 'Crown', 'Spears', 'Veil', 'Pact'];
const P = ['Arjun', 'Mira', 'Kael', 'Zara', 'Ravi', 'Nyx', 'Ira', 'Dev', 'Sana', 'Orin', 'Tara', 'Vikram', 'Lyra', 'Aarav', 'Nova', 'Kabir', 'Esha', 'Rohan', 'Aditi', 'Taro'];
const S = ['', '_X', '07', 'Prime', '99', 'Rex', '_IN', 'King', 'Hawk', 'Zen'];
export function rivalIdentity(seed) {
  let st = seed >>> 0;
  const r = () => { const [v, n] = rng(st); st = n; return v; };
  const pick = (a) => a[Math.floor(r() * a.length)];
  return { name: pick(P) + pick(S), clan: `${pick(A)} ${pick(B)}`, emblem: Math.floor(r() * 8), color: Math.floor(r() * 6) };
}

// The exact base a battle runs on (shared by the game and the online server, so both simulate the same thing).
export function toBattleBase(buildings, loot, garrison = {}, garrisonLvl = 1) {
  return { buildings: buildings.filter((b) => BUILDINGS[b.type]?.cat !== 'obstacle').map(({ type, lvl, x, z }) => ({ type, lvl: Math.max(1, lvl), x, z })), loot, garrison: garrison || {}, garrisonLvl: garrisonLvl || 1, boss: undefined, limit: undefined };
}
