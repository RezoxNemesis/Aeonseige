// Deterministic battle simulation. Pure logic: no THREE, no DOM.
// The same base + the same list of inputs always gives the same battle,
// which is what lets the replay timeline scrub backwards and forwards.
import { BUILDINGS, TROOPS, HEROES, POWERS, GRID, TICK, BATTLE_TIME, SCOUT_TIME, stat } from './data.js';

const RESOURCE = new Set(['core', 'mine', 'well', 'vault', 'tank']);
const HIST_EVERY = 15; // ticks between history samples (0.5 s)
const HIST_LEN = 9; // 4 s of history

export function rng(seed) {
  let a = (seed += 0x6d2b79f5);
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return [((a ^ (a >>> 14)) >>> 0) / 4294967296, seed];
}
export const onIsland = (x, z) => {
  const c = GRID / 2, dx = x - c, dz = z - c;
  return dx * dx + dz * dz <= (GRID / 2 + 0.5) ** 2;
};
// unit definition: troops and heroes share one shape
export const unitDef = (type) => TROOPS[type] || HEROES[type];

/**
 * base: { buildings: [{type,lvl,x,z}], loot?: {sun,aether}, garrison?: {type:n}, garrisonLvl? }
 * army: { troops:{type:n}, powers:{type:n}, levels:{type:lvl}, powerLevels:{type:lvl}, heroes:{kairo:lvl}, keep:{type:n} }
 */
export function createBattle(base, army, seed = 1) {
  const occ = new Int16Array(GRID * GRID).fill(-1);
  const list = base.buildings.filter((b) => BUILDINGS[b.type] && BUILDINGS[b.type].cat !== 'obstacle');
  const buildings = list.map((b, i) => {
    const d = BUILDINGS[b.type];
    const size = d.size, trap = d.cat === 'trap';
    const mover = base.boss?.type === 'crawler' && b.type === 'core';
    if (!trap && !mover) for (let x = b.x; x < b.x + size; x++) for (let z = b.z; z < b.z + size; z++) if (x >= 0 && z >= 0 && x < GRID && z < GRID) occ[z * GRID + x] = i;
    const hp = stat(d.hp, b.lvl);
    return {
      id: i, type: b.type, lvl: b.lvl, x: b.x, z: b.z, size, cx: b.x + size / 2, cz: b.z + size / 2,
      hp, maxHp: hp, dead: false, cool: 0, aim: (i * 1.7) % 6.28, target: -1, targets: [], burst: 0, burstT: 0, ramp: 0,
      loot: { sun: 0, aether: 0 }, taken: { sun: 0, aether: 0 }, def: d.cat === 'defence', wall: d.cat === 'wall', trap, hidden: trap,
      frozen: false, fast: 1, hitT: 0, released: false, hh: [hp],
      mover: mover ? { r: base.boss.r || 4.5, a: 0, speed: base.boss.speed || 0.06 } : null,
    };
  });
  const pool = base.loot || { sun: 0, aether: 0 };
  for (const key of ['sun', 'aether']) {
    const w8 = (b) => (b.type === 'core' ? 1 : b.type === 'mine' || b.type === 'well' ? 0.6 : 1.4);
    const holders = buildings.filter((b) => b.type === 'core' || (key === 'sun' ? ['mine', 'vault'] : ['well', 'tank']).includes(b.type));
    const w = holders.reduce((s, b) => s + w8(b), 0) || 1;
    for (const b of holders) b.loot[key] = Math.floor((pool[key] * w8(b)) / w);
  }
  const counted = buildings.filter((b) => !b.wall && !b.trap).length;
  const s = {
    static: { occ },
    tick: 0, t: 0, seed: seed >>> 0, phase: 'scout', battleT: 0, scoutT: SCOUT_TIME,
    buildings, troops: [], projs: [], zones: [], events: [], nextId: 1,
    army: {
      troops: { ...army.troops }, powers: { ...(army.powers || {}) }, levels: { ...(army.levels || {}) }, powerLevels: { ...(army.powerLevels || {}) },
      heroes: { ...(army.heroes || {}) }, keep: { ...(army.keep || {}) }, troopLvl: army.troopLvl || 1, powerLvl: army.powerLvl || 1,
      used: {}, abilities: {},
    },
    garrison: { ...(base.garrison || {}) }, garrisonLvl: base.garrisonLvl || 1,
    boss: base.boss ? { ...base.boss } : null, phase2: false, limit: base.limit || BATTLE_TIME, rewT: 0,
    deployedAny: false, counted, destroyed: 0, pct: 0, stars: 0, coreDown: false, loot: { sun: 0, aether: 0 },
    ended: false, result: null,
  };
  // defending heroes stand at their altars
  for (const b of buildings) {
    const hero = BUILDINGS[b.type].hero;
    if (hero) spawnUnit(s, hero, 'def', b.cx, b.cz + b.size / 2 + 0.4, b.lvl, { home: b.id, hero: true });
  }
  return s;
}

function rand(s) { const [v, n] = rng(s.seed); s.seed = n; return v; }
function lvlOf(s, type) { return s.army.levels[type] || s.army.troopLvl || 1; }
function powLvl(s, type) { return s.army.powerLevels[type] || s.army.powerLvl || 1; }

function distToB(b, x, z) {
  const dx = Math.max(b.x - x, 0, x - (b.x + b.size));
  const dz = Math.max(b.z - z, 0, z - (b.z + b.size));
  return Math.hypot(dx, dz);
}

function spawnUnit(s, type, team, x, z, lvl, extra = {}) {
  const d = unitDef(type);
  const hp = stat(d.hp, lvl);
  const t = {
    id: s.nextId++, type, team, lvl, x, z, y: d.air ? 2.6 : 0, hp, maxHp: hp, dead: false, air: !!d.air,
    target: -1, foe: -1, path: null, pi: 0, cool: 0.3 + rand(s) * 0.4, face: team === 'def' ? Math.PI : 0, moving: false, attacking: false,
    hist: [hp], hx: [x], hz: [z], deadT: 0, slowed: false, hasted: false, bornT: s.t, hero: !!HEROES[type],
    hidden: !!d.stealth, seenT: 0, summonT: d.summonEvery || 0, life: d.life || 0, whirlT: 0, ...extra,
  };
  s.troops.push(t);
  return t;
}

// ---------------------------------------------------------------- deploy rules
export function canDeploy(s, x, z) {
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

// inputs: {k:'troop'|'hero'|'keep'|'ability'|'power'|'end', type, x, z}
export function applyInput(s, inp) {
  if (s.ended) return false;
  const A = s.army;
  if (inp.k === 'end') { finish(s, 'surrender'); return true; }
  if (inp.k === 'troop' || inp.k === 'hero' || inp.k === 'keep') {
    if (!canDeploy(s, inp.x, inp.z)) return false;
    if (inp.k === 'troop') {
      if (!(A.troops[inp.type] > 0)) return false;
      A.troops[inp.type]--;
      const t = spawnUnit(s, inp.type, 'atk', inp.x, inp.z, lvlOf(s, inp.type));
      s.events.push({ e: 'deploy', id: t.id, type: t.type, x: t.x, z: t.z });
    } else if (inp.k === 'hero') {
      if (!A.heroes[inp.type] || A.used[inp.type]) return false;
      A.used[inp.type] = true;
      const t = spawnUnit(s, inp.type, 'atk', inp.x, inp.z, A.heroes[inp.type]);
      s.events.push({ e: 'deploy', id: t.id, type: t.type, x: t.x, z: t.z, hero: true });
    } else {
      if (A.used.keep || !Object.values(A.keep).some((n) => n > 0)) return false;
      A.used.keep = true;
      let k = 0;
      for (const [type, n] of Object.entries(A.keep)) for (let i = 0; i < n; i++, k++) {
        const a = k * 2.4;
        const t = spawnUnit(s, type, 'atk', inp.x + Math.cos(a) * 0.4, inp.z + Math.sin(a) * 0.4, lvlOf(s, type));
        s.events.push({ e: 'deploy', id: t.id, type: t.type, x: t.x, z: t.z });
      }
      A.keep = {};
    }
    startBattle(s);
    return true;
  }
  if (inp.k === 'ability') {
    const h = s.troops.find((t) => t.type === inp.type && t.team === 'atk' && t.hero && !t.dead);
    if (!h || A.abilities[inp.type]) return false;
    A.abilities[inp.type] = true;
    heroAbility(s, h);
    return true;
  }
  if (inp.k === 'power') {
    if (!(A.powers[inp.type] > 0) || !onIsland(inp.x, inp.z)) return false;
    A.powers[inp.type]--;
    const p = POWERS[inp.type];
    const lvl = powLvl(s, inp.type);
    const z = { id: s.nextId++, type: inp.type, x: inp.x, z: inp.z, r: p.radius, t: 0, dur: stat(p.dur, lvl) || 0.5, lvl, acc: 0 };
    s.zones.push(z);
    s.events.push({ e: 'power', type: inp.type, x: inp.x, z: inp.z, r: p.radius, dur: z.dur });
    if (inp.type === 'rewind') doRewind(s, z);
    if (inp.type === 'echo') doEcho(s, z);
    startBattle(s);
    return true;
  }
  return false;
}

function startBattle(s) {
  if (s.phase === 'scout') { s.phase = 'battle'; s.events.push({ e: 'start' }); }
  s.deployedAny = true;
}

function doRewind(s, z) {
  for (const t of s.troops) {
    if (t.team !== 'atk' || Math.hypot(t.x - z.x, t.z - z.z) > z.r) continue;
    const old = t.hist[0];
    if (t.dead) {
      if (s.t - t.deadT <= 4 && old > 0 && !t.launched) { t.dead = false; t.hp = old; t.target = -1; t.path = null; s.events.push({ e: 'revive', id: t.id }); }
    } else if (old > t.hp) { t.hp = Math.min(t.maxHp, old); s.events.push({ e: 'rewound', id: t.id }); }
  }
}
function doEcho(s, z) {
  const copy = POWERS.echo.copy;
  const src = s.troops.filter((t) => t.team === 'atk' && !t.dead && !t.echo && Math.hypot(t.x - z.x, t.z - z.z) <= z.r);
  for (const t of src) {
    const e = spawnUnit(s, t.type, 'atk', t.x + 0.4, t.z + 0.4, t.lvl, { echo: true, life: z.dur });
    e.hp = e.maxHp = Math.max(1, Math.round(t.maxHp * copy));
    s.events.push({ e: 'echo', id: e.id, from: t.id });
  }
}

function heroAbility(s, h) {
  const H = HEROES[h.type].ability;
  s.events.push({ e: 'ability', id: h.id, type: h.type, x: h.x, z: h.z });
  if (h.type === 'kairo') {
    s.zones.push({ id: s.nextId++, type: 'hourglass', x: h.x, z: h.z, r: H.radius, t: 0, dur: H.dur, lvl: 1, acc: 0 });
    h.hp = Math.min(h.maxHp, h.hp + h.maxHp * H.heal);
  } else if (h.type === 'valka') {
    h.whirlT = H.dur;
  } else if (h.type === 'gear') {
    const dmg = stat(HEROES.gear.dmg, h.lvl) * H.dmgMul;
    const tgt = h.target >= 0 ? s.buildings[h.target] : null;
    const cx = tgt ? tgt.cx : h.x + Math.sin(h.face) * 4, cz = tgt ? tgt.cz : h.z + Math.cos(h.face) * 4;
    for (let i = 0; i < H.shots; i++) {
      const a = rand(s) * Math.PI * 2, r = Math.sqrt(rand(s)) * H.radius;
      s.projs.push({ id: s.nextId++, kind: 'arrow', x: h.x, y: 1.2, z: h.z, sx: h.x, sy: 1.2, sz: h.z, tx: cx + Math.cos(a) * r, ty: 0.4, tz: cz + Math.sin(a) * r, arc: 2.5, flight: 0.7 + i * 0.04, dmg, areaB: 1.2, t: 0, from: h.id });
    }
  }
}

// ---------------------------------------------------------------- pathfinding
const OPEN = new Int32Array(GRID * GRID * 8);
const G = new Float32Array(GRID * GRID);
const F = new Float32Array(GRID * GRID);
const FROM = new Int32Array(GRID * GRID);
const STAMP = new Int32Array(GRID * GRID);
let stampN = 0;

function findPath(s, sx, sz, goal, range, wallCost = 1) {
  const occ = s.static.occ, B = s.buildings;
  const start = Math.max(0, Math.min(GRID - 1, Math.floor(sz))) * GRID + Math.max(0, Math.min(GRID - 1, Math.floor(sx)));
  stampN++;
  const isGoal = (i) => distToB(goal, (i % GRID) + 0.5, Math.floor(i / GRID) + 0.5) <= range + 0.2;
  const h = (i) => Math.max(0, distToB(goal, (i % GRID) + 0.5, Math.floor(i / GRID) + 0.5) - range);
  let n = 0;
  STAMP[start] = stampN; G[start] = 0; F[start] = h(start); FROM[start] = -1;
  OPEN[n++] = start;
  let found = -1, iter = 0;
  while (n > 0 && iter++ < 4000) {
    let bi = 0;
    for (let k = 1; k < n; k++) if (F[OPEN[k]] < F[OPEN[bi]]) bi = k;
    const cur = OPEN[bi];
    OPEN[bi] = OPEN[--n];
    if (isGoal(cur)) { found = cur; break; }
    const cx = cur % GRID, cz = (cur / GRID) | 0;
    for (let d = 0; d < 8; d++) {
      const dx = [1, -1, 0, 0, 1, 1, -1, -1][d], dz = [0, 0, 1, -1, 1, -1, 1, -1][d];
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue;
      const ni = nz * GRID + nx;
      if (!onIsland(nx + 0.5, nz + 0.5)) continue;
      const ob = occ[ni];
      let cost = d < 4 ? 1 : 1.4142;
      if (ob >= 0 && !B[ob].dead && B[ob] !== goal) {
        if (B[ob].wall) cost += (9 + B[ob].hp / 120) * wallCost; else continue;
      }
      if (d >= 4) {
        const a = occ[cz * GRID + nx], b = occ[nz * GRID + cx];
        if ((a >= 0 && !B[a].dead && !B[a].wall && B[a] !== goal) || (b >= 0 && !B[b].dead && !B[b].wall && B[b] !== goal)) continue;
      }
      const g = G[cur] + cost;
      if (STAMP[ni] === stampN && g >= G[ni]) continue;
      STAMP[ni] = stampN; G[ni] = g; F[ni] = g + h(ni) * 1.05; FROM[ni] = cur;
      if (n < OPEN.length) OPEN[n++] = ni;
    }
  }
  if (found < 0) return null;
  const path = [];
  for (let i = found; i !== -1 && i !== start; i = FROM[i]) path.push(i);
  path.reverse();
  return path;
}

// ---------------------------------------------------------------- targeting
function pickTarget(s, t) {
  const want = unitDef(t.type).target;
  let best = -1, bd = 1e9;
  const consider = (filter) => {
    for (const b of s.buildings) {
      if (b.dead || b.trap || !filter(b)) continue;
      const dist = distToB(b, t.x, t.z);
      if (dist < bd) { bd = dist; best = b.id; }
    }
  };
  if (want === 'defence') consider((b) => b.def);
  else if (want === 'loot') consider((b) => RESOURCE.has(b.type));
  else if (want === 'wall') consider((b) => b.wall);
  else if (want === 'core') consider((b) => b.type === 'core');
  if (best < 0) consider((b) => !b.wall);
  return best;
}
function retarget(s, t) {
  t.target = -1;
  // groups stick together: take the target a nearby ally of the same kind is already going for
  if (!t.air && t.team === 'atk') {
    for (const o of s.troops) {
      if (o === t || o.dead || o.team !== 'atk' || o.type !== t.type || o.target < 0) continue;
      const b = s.buildings[o.target];
      if (b.dead || b.wall || Math.hypot(o.x - t.x, o.z - t.z) > 1.6) continue;
      if (unitDef(t.type).target === 'defence' && !b.def) continue;
      t.target = o.target;
      break;
    }
  }
  if (t.target < 0) t.target = pickTarget(s, t);
  t.path = null; t.pi = 0;
  if (t.target < 0 || t.air) return;
  const d = unitDef(t.type);
  const goal = s.buildings[t.target];
  const path = findPath(s, t.x, t.z, goal, d.range, d.wallMul ? 0.25 : 1);
  if (!path) { t.path = []; return; }
  const occ = s.static.occ;
  for (let k = 0; k < path.length; k++) {
    const ob = occ[path[k]];
    if (ob >= 0 && s.buildings[ob].wall && !s.buildings[ob].dead && s.buildings[ob] !== goal) {
      t.target = ob; t.path = path.slice(0, Math.max(0, k)); t.pi = 0;
      return;
    }
  }
  t.path = path;
}

// ---------------------------------------------------------------- damage
function damageBuilding(s, b, amt, src) {
  if (b.dead || amt <= 0 || b.trap) return;
  b.hp -= amt;
  b.hitT = 0.15;
  for (const k of ['sun', 'aether']) {
    if (!b.loot[k]) continue;
    const due = Math.floor(b.loot[k] * (1 - Math.max(0, b.hp) / b.maxHp));
    if (due > b.taken[k]) { s.loot[k] += due - b.taken[k]; b.taken[k] = due; }
  }
  if (b.hp <= 0) {
    b.hp = 0; b.dead = true;
    if (b.type === 'core' && s.boss?.type === 'king' && !s.phase2) s.pendingPhase2 = true;
    s.events.push({ e: 'destroyed', id: b.id, type: b.type, src });
    if (!b.wall) { s.destroyed++; s.pct = Math.floor((s.destroyed / s.counted) * 100); }
    if (b.type === 'core') s.coreDown = true;
    updateStars(s);
    for (const t of s.troops) if (!t.dead && t.target === b.id) { t.target = -1; t.path = null; }
    if (b.wall) for (const t of s.troops) if (!t.dead && !t.air && t.target >= 0 && s.buildings[t.target].wall) t.target = -1;
  }
}
function guardOf(s, t) {
  // damage reduction from Valka's banner, an Aegis shield, or Valka's own whirl
  if (t.team !== 'atk') return 1;
  let red = 0;
  if (t.whirlT > 0) red = 0.5;
  for (const o of s.troops) {
    if (o.dead || o.team !== 'atk' || o === t) continue;
    const r = Math.hypot(o.x - t.x, o.z - t.z);
    if (o.type === 'valka' && r <= HEROES.valka.passive.radius) red = Math.max(red, HEROES.valka.passive.guard);
    if (o.type === 'aegis' && r <= TROOPS.aegis.aura) red = Math.max(red, TROOPS.aegis.shield);
  }
  if (t.type === 'aegis') red = Math.max(red, TROOPS.aegis.shield);
  return 1 - red;
}
function damageUnit(s, t, amt, kind) {
  if (t.dead) return;
  t.hp -= amt * guardOf(s, t);
  if (t.hp <= 0) {
    t.hp = 0; t.dead = true; t.deadT = s.t;
    s.events.push({ e: 'death', id: t.id, type: t.type, team: t.team, kind });
    if (t.boss) { s.destroyed++; s.pct = Math.floor((s.destroyed / s.counted) * 100); s.events.push({ e: 'bossdown', id: t.id }); updateStars(s); }
  }
}

function updateStars(s) {
  const st = (s.pct >= 50 ? 1 : 0) + (s.coreDown ? 1 : 0) + (s.pct >= 100 ? 1 : 0);
  if (st > s.stars) { s.stars = st; s.events.push({ e: 'star', n: st }); }
  if (s.pct >= 100) finish(s, 'cleared');
}
function finish(s, why) {
  if (s.ended) return;
  s.ended = true;
  s.result = { why, stars: s.stars, pct: s.pct, loot: { ...s.loot }, time: s.battleT };
  s.events.push({ e: 'end', why });
}

// ---------------------------------------------------------------- main step
export function step(s) {
  if (s.ended) return;
  const dt = TICK;
  s.tick++;
  s.t += dt;
  if (s.phase === 'scout') {
    s.scoutT -= dt;
    if (s.scoutT <= 0) { s.phase = 'battle'; s.events.push({ e: 'start' }); }
    return;
  }
  s.battleT += dt;
  if (s.battleT >= s.limit) { finish(s, 'time'); return; }
  bossStep(s, dt);

  zonesStep(s, dt);
  const inZone = (type, x, z) => {
    for (const q of s.zones) if (q.type === type && (x - q.x) ** 2 + (z - q.z) ** 2 <= q.r * q.r) return q;
    return null;
  };
  const atk = s.troops.filter((t) => !t.dead && t.team === 'atk');
  const visible = (t) => !t.hidden;

  // ---- traps
  for (const b of s.buildings) {
    if (!b.trap || b.dead) continue;
    const d = BUILDINGS[b.type];
    const hit = atk.find((t) => (b.type === 'airbomb' ? t.air : !t.air) && Math.hypot(t.x - b.cx, t.z - b.cz) <= d.trigger);
    if (!hit) continue;
    b.dead = true; b.hidden = false;
    s.events.push({ e: 'trap', id: b.id, type: b.type, x: b.cx, z: b.cz });
    if (b.type === 'spring') {
      let room = stat(d.launch, b.lvl);
      const ids = [];
      for (const t of atk) {
        const sp = (TROOPS[t.type]?.space ?? 25);
        if (t.air || t.hero || Math.hypot(t.x - b.cx, t.z - b.cz) > 1.3 || sp > room) continue;
        room -= sp; t.launched = true; ids.push(t.id);
        damageUnit(s, t, 1e9, 'spring');
      }
      s.events.push({ e: 'launch', ids, x: b.cx, z: b.cz });
    } else {
      const dmg = stat(d.dmg, b.lvl);
      for (const t of atk) if ((b.type === 'airbomb' ? t.air : !t.air) && Math.hypot(t.x - b.cx, t.z - b.cz) <= d.splash) damageUnit(s, t, dmg, b.type);
    }
  }

  // ---- clan keep: garrison bursts out when raiders come close
  for (const b of s.buildings) {
    if (b.type !== 'keep' || b.released || !Object.values(s.garrison).some((n) => n > 0)) continue;
    if (!atk.some((t) => Math.hypot(t.x - b.cx, t.z - b.cz) <= 7) && !b.dead) continue;
    b.released = true;
    let k = 0;
    for (const [type, n] of Object.entries(s.garrison)) for (let i = 0; i < n; i++, k++) {
      const a = k * 2.4;
      spawnUnit(s, type, 'def', b.cx + Math.cos(a) * (b.size / 2 + 0.4), b.cz + Math.sin(a) * (b.size / 2 + 0.4), s.garrisonLvl, { home: b.id });
    }
    s.events.push({ e: 'garrison', id: b.id });
  }

  // ---- defences
  for (const b of s.buildings) {
    if (b.hitT > 0) b.hitT -= dt;
    if (b.dead || !b.def) continue;
    b.frozen = !!(inZone('stasis', b.cx, b.cz) || inZone('hourglass', b.cx, b.cz));
    if (b.frozen) continue;
    const ff = inZone('fastfwd', b.cx, b.cz);
    const bdt = dt * (ff ? POWERS.fastfwd.mul : 1);
    const d = BUILDINGS[b.type];
    if (b.cool > 0) b.cool -= bdt;
    const reach = d.range + b.size * 0.35;
    const valid = (t) => !t.dead && t.team === 'atk' && visible(t) && (t.air ? d.air : d.ground) && (() => { const r = Math.hypot(t.x - b.cx, t.z - b.cz); return r <= reach && (!d.min || r >= d.min); })();
    let tgt = b.target >= 0 ? s.troops.find((t) => t.id === b.target) : null;
    if (!tgt || !valid(tgt) || (d.splash && s.tick % 60 === 0)) {
      tgt = null; let bd = 1e9;
      for (const t of atk) {
        if (!valid(t)) continue;
        let score = Math.hypot(t.x - b.cx, t.z - b.cz);
        // splash guns aim at the thickest crowd; the Ember Beam locks onto the toughest troop
        if (d.splash) { let n = 0; for (const o of atk) if (!o.air && Math.hypot(o.x - t.x, o.z - t.z) <= d.splash) n++; score -= n * 1.0; }
        if (d.ramp) score -= t.maxHp / 200;
        if (score < bd) { bd = score; tgt = t; }
      }
      if ((tgt ? tgt.id : -1) !== b.target) b.ramp = 0;
      b.target = tgt ? tgt.id : -1;
    }
    if (tgt) {
      const want = Math.atan2(tgt.x - b.cx, tgt.z - b.cz);
      let da = want - b.aim; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      b.aim += Math.max(-bdt * 6, Math.min(bdt * 6, da));
    }
    if (b.burst > 0) {
      b.burstT -= bdt;
      if (b.burstT <= 0 && tgt) { fire(s, b, d, tgt); b.burst--; b.burstT = 0.14; }
      if (!tgt) b.burst = 0;
      continue;
    }
    if (b.cool <= 0 && tgt) {
      if (d.heads) {
        // Hydra: each head takes a different troop
        const picks = atk.filter(valid).sort((p, q) => Math.hypot(p.x - b.cx, p.z - b.cz) - Math.hypot(q.x - b.cx, q.z - b.cz)).slice(0, d.heads);
        b.targets = picks.map((t) => t.id);
        for (const t of picks) fire(s, b, d, t);
      } else fire(s, b, d, tgt);
      b.cool = d.rate;
      if (d.burst) { b.burst = d.burst - 1; b.burstT = 0.14; }
    }
  }

  // ---- projectiles
  for (const p of s.projs) {
    if (inZone('stasis', p.x, p.z) && p.from !== undefined && !p.atkShot) { p.frozen = true; continue; }
    p.frozen = false;
    p.t += dt;
    let tx = p.tx, tz = p.tz, ty = p.ty;
    if (p.target) {
      const t = p.toB ? s.buildings[p.target] : s.troops.find((q) => q.id === p.target);
      if (t && !t.dead) { tx = p.toB ? t.cx : t.x; tz = p.toB ? t.cz : t.z; ty = p.toB ? 1.2 : t.y + 0.7; p.tx = tx; p.tz = tz; p.ty = ty; }
    }
    if (p.arc) {
      const k = Math.min(1, p.t / p.flight);
      p.x = p.sx + (p.tx - p.sx) * k; p.z = p.sz + (p.tz - p.sz) * k;
      p.y = p.sy + (p.ty - p.sy) * k + Math.sin(k * Math.PI) * p.arc;
      if (k >= 1) p.hit = true;
    } else {
      const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, dist = Math.hypot(dx, dy, dz);
      const mv = p.speed * dt;
      if (dist <= mv) { p.x = tx; p.y = ty; p.z = tz; p.hit = true; } else { p.x += (dx / dist) * mv; p.y += (dy / dist) * mv; p.z += (dz / dist) * mv; }
    }
    if (p.hit) {
      if (p.areaB) {
        for (const b of s.buildings) if (!b.dead && !b.trap && distToB(b, p.x, p.z) <= p.areaB) damageBuilding(s, b, p.dmg, 'troop');
      } else if (p.toB) {
        const b = s.buildings[p.target];
        if (b) damageBuilding(s, b, p.dmg, 'troop');
      } else if (p.splash) {
        for (const t of s.troops) if (!t.dead && t.team === p.hits && !t.air && Math.hypot(t.x - p.x, t.z - p.z) <= p.splash) damageUnit(s, t, p.dmg, p.kind);
      } else {
        const t = s.troops.find((q) => q.id === p.target);
        if (t && !t.dead && Math.hypot(t.x - p.x, t.z - p.z) < 1.2) {
          if (p.kind === 'erase') eraseHit(s, t, p.dmg);
          else damageUnit(s, t, p.dmg, p.kind);
        }
      }
      s.events.push({ e: 'impact', kind: p.kind, x: p.x, y: p.y, z: p.z, toB: !!(p.toB || p.areaB) });
    }
  }
  s.projs = s.projs.filter((p) => !p.hit);

  // ---- units
  const alive = s.troops.filter((t) => !t.dead);
  for (const t of alive) unitStep(s, t, alive, dt, inZone);
  // gentle separation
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
      a.x -= (dx / r) * push; a.z -= (dz / r) * push;
      c.x += (dx / r) * push; c.z += (dz / r) * push;
    }
  }

  // out of troops with nothing left fighting
  const left = Object.values(s.army.troops).reduce((a, b) => a + b, 0)
    + Object.keys(s.army.heroes).filter((h) => !s.army.used[h]).length
    + (Object.values(s.army.keep).some((n) => n > 0) && !s.army.used.keep ? 1 : 0);
  if (s.deployedAny && left === 0 && !s.troops.some((t) => !t.dead && t.team === 'atk' && unitDef(t.type).target !== 'heal') && !s.projs.some((p) => p.toB || p.areaB) && !s.zones.some((z) => z.type === 'starfall' || z.type === 'gravity')) finish(s, 'army');
}

function zonesStep(s, dt) {
  for (const z of s.zones) {
    z.t += dt;
    if (z.type === 'starfall') {
      z.acc += dt;
      while (z.acc >= 0.2 && z.t <= z.dur) {
        z.acc -= 0.2;
        const a = rand(s) * Math.PI * 2, r = Math.sqrt(rand(s)) * z.r;
        const mx = z.x + Math.cos(a) * r, mz = z.z + Math.sin(a) * r;
        const per = stat(POWERS.starfall.dmg, z.lvl) / 12;
        s.events.push({ e: 'meteor', x: mx, z: mz });
        for (const b of s.buildings) if (!b.dead && !b.trap && distToB(b, mx, mz) < 1.4) damageBuilding(s, b, b.wall ? per * 0.4 : per, 'power');
        for (const t of s.troops) if (!t.dead && t.team === 'def' && Math.hypot(t.x - mx, t.z - mz) < 1.4) damageUnit(s, t, per, 'power');
      }
    } else if (z.type === 'renewal' || z.type === 'gravity') {
      z.acc += dt;
      if (z.acc >= 1) {
        z.acc -= 1;
        if (z.type === 'renewal') {
          const h = stat(POWERS.renewal.heal, z.lvl);
          for (const t of s.troops) if (!t.dead && t.team === 'atk' && Math.hypot(t.x - z.x, t.z - z.z) <= z.r) t.hp = Math.min(t.maxHp, t.hp + h);
        } else {
          const dmg = stat(POWERS.gravity.dmg, z.lvl);
          for (const b of s.buildings) if (!b.dead && !b.trap && distToB(b, z.x, z.z) <= z.r) damageBuilding(s, b, b.wall ? dmg * 5 : dmg, 'power');
          for (const t of s.troops) if (!t.dead && t.team === 'def' && Math.hypot(t.x - z.x, t.z - z.z) <= z.r) damageUnit(s, t, dmg, 'power');
          s.events.push({ e: 'pulse', type: 'gravity', x: z.x, z: z.z, r: z.r });
        }
      }
    }
  }
  s.zones = s.zones.filter((z) => z.t < z.dur);
}

// ---------------------------------------------------------------- story bosses
function bossStep(s, dt) {
  const B = s.boss;
  if (!B) return;
  if (B.type === 'crawler') {
    // the Crawling Keep: its Core walks a slow circle round the courtyard
    const core = s.buildings.find((b) => b.mover);
    if (core && !core.dead) {
      const m = core.mover;
      m.a += m.speed * dt;
      core.cx = GRID / 2 + Math.cos(m.a) * m.r; core.cz = GRID / 2 + Math.sin(m.a) * m.r;
      core.x = core.cx - core.size / 2; core.z = core.cz - core.size / 2;
      core.aim = -m.a;
      if (s.tick % 45 === 0) for (const t of s.troops) if (!t.dead && t.target === core.id) { t.path = null; t.target = -1; }
      // anything it walks into gets crushed
      if (s.tick % 15 === 0) for (const t of s.troops) if (!t.dead && t.team === 'atk' && !t.air && distToB(core, t.x, t.z) < 0.2) damageUnit(s, t, 120, 'crush');
    }
  }
  if (B.type === 'rewinder') {
    if (s.tick % HIST_EVERY === 0) for (const b of s.buildings) if (!b.dead) { b.hh.push(b.hp); if (b.hh.length > 17) b.hh.shift(); }
    s.rewT += dt;
    if (s.rewT >= 20) {
      s.rewT = 0;
      if (s.buildings.some((b) => b.type === 'anchor' && !b.dead)) {
        let n = 0;
        for (const b of s.buildings) if (!b.dead && b.type !== 'anchor' && b.hh[0] > b.hp) { b.hp = Math.min(b.maxHp, b.hh[0]); n++; }
        s.events.push({ e: 'rewindbase', n });
      }
    }
  }
  if (B.type === 'king' && s.pendingPhase2 && !s.phase2) {
    // the Core falls, the King comes out, and time runs backwards around him
    s.phase2 = true; s.pendingPhase2 = false;
    const C = GRID / 2;
    const k = spawnUnit(s, 'king', 'def', C, C, 1, { home: -1, boss: true });
    s.counted++;
    let revived = 0;
    for (const b of s.buildings) if (b.dead && b.def && Math.hypot(b.cx - C, b.cz - C) <= 9) { b.dead = false; b.hp = b.maxHp * 0.5; s.destroyed--; revived++; }
    s.pct = Math.floor((s.destroyed / s.counted) * 100);
    for (const t of s.troops) if (!t.dead && t.team === 'atk') t.stunT = 2;
    s.events.push({ e: 'phase2', id: k.id, revived });
  }
}

// Time Bastion: throw a troop back to where it stood seconds ago
function eraseHit(s, t, dmg) {
  const k = 0;
  const ox = t.hx[k] ?? t.x, oz = t.hz[k] ?? t.z;
  s.events.push({ e: 'erase', id: t.id, fx: t.x, fz: t.z, tx: ox, tz: oz });
  t.x = ox; t.z = oz; t.path = null; t.target = -1;
  t.hx = [ox]; t.hz = [oz];
  damageUnit(s, t, dmg, 'erase');
}

function unitStep(s, t, alive, dt, inZone) {
  const d = unitDef(t.type);
  if (s.tick % HIST_EVERY === 0) {
    t.hist.push(t.hp); if (t.hist.length > HIST_LEN) t.hist.shift();
    t.hx.push(t.x); t.hz.push(t.z); if (t.hx.length > 7) { t.hx.shift(); t.hz.shift(); }
  }
  // temporary units fade away
  if (t.life) { t.life -= dt; if (t.life <= 0) { t.dead = true; t.deadT = s.t; s.events.push({ e: 'fade', id: t.id }); return; } }
  if (t.whirlT > 0) t.whirlT -= dt;
  if (t.stunT > 0) { t.stunT -= dt; t.moving = false; t.attacking = false; return; }
  if (d.stealth) { t.seenT -= dt; t.hidden = t.seenT <= 0; }
  t.hasted = !!inZone('haste', t.x, t.z);
  const ff = t.team === 'atk' && inZone('fastfwd', t.x, t.z);
  t.slowed = false;
  if (t.team === 'atk') for (const b of s.buildings) {
    if (b.dead || b.type !== 'spire' || b.frozen) continue;
    if (Math.hypot(t.x - b.cx, t.z - b.cz) <= BUILDINGS.spire.range) { t.slowed = true; break; }
  }
  let atkMul = 1;
  if (t.team === 'atk') for (const o of alive) if (o.type === 'kairo' && o.team === 'atk' && Math.hypot(o.x - t.x, o.z - t.z) <= HEROES.kairo.passive.radius) { atkMul = 1 + HEROES.kairo.passive.haste; break; }
  const mul = (t.hasted ? 2 : 1) * (ff ? POWERS.fastfwd.mul : 1) * (t.slowed ? 1 - BUILDINGS.spire.slow : 1);
  const spd = d.speed * mul * dt;
  const dmg = stat(d.dmg, t.lvl);

  // summoner
  if (d.summon && t.team === 'atk') {
    t.summonT -= dt * mul;
    if (t.summonT <= 0) {
      t.summonT = d.summonEvery;
      for (let i = 0; i < d.summonN; i++) { const a = rand(s) * 6.28; const w = spawnUnit(s, d.summon, 'atk', t.x + Math.cos(a) * 0.6, t.z + Math.sin(a) * 0.6, t.lvl); s.events.push({ e: 'summon', id: w.id, from: t.id }); }
    }
  }

  // healers follow the army
  if (d.target === 'heal') {
    let best = null, bd = 1e9;
    for (const o of alive) {
      if (o === t || o.team !== t.team || unitDef(o.type).target === 'heal') continue;
      const r = Math.hypot(o.x - t.x, o.z - t.z) - (o.hp < o.maxHp ? 3 : 0);
      if (r < bd) { bd = r; best = o; }
    }
    t.attacking = false;
    if (best) {
      // stay a little behind the troop, on the side away from the closest defence
      let dx = 0, dz = 0, near = null, nd = 1e9;
      for (const b of s.buildings) { if (b.dead || !b.def) continue; const r = Math.hypot(b.cx - best.x, b.cz - best.z); if (r < nd) { nd = r; near = b; } }
      if (near && nd < 14) { dx = (best.x - near.cx) / nd; dz = (best.z - near.cz) / nd; }
      const gx = best.x + dx * 2.2, gz = best.z + dz * 2.2;
      if (Math.hypot(gx - t.x, gz - t.z) > 0.6) moveTo(t, gx, gz, spd); else t.moving = false;
    } else t.moving = false;
    t.cool -= dt * mul;
    if (t.cool <= 0) {
      t.cool = d.rate;
      const h = stat(d.heal, t.lvl);
      let any = false;
      for (const o of alive) if (o !== t && o.team === t.team && !o.hero && o.hp < o.maxHp && Math.hypot(o.x - t.x, o.z - t.z) <= d.range) { o.hp = Math.min(o.maxHp, o.hp + h); any = true; }
      if (any) s.events.push({ e: 'heal', id: t.id });
    }
    return;
  }

  // Valka's whirl hits everything around her
  if (t.whirlT > 0) {
    t.cool -= dt;
    if (t.cool <= 0) {
      t.cool = 0.5;
      const w = HEROES.valka.ability;
      for (const b of s.buildings) if (!b.dead && !b.trap && distToB(b, t.x, t.z) <= w.radius) damageBuilding(s, b, dmg * w.dmgMul * 0.5, 'troop');
      for (const o of alive) if (o.team !== t.team && !o.dead && Math.hypot(o.x - t.x, o.z - t.z) <= w.radius) damageUnit(s, o, dmg * w.dmgMul * 0.5, 'whirl');
      s.events.push({ e: 'whirl', id: t.id });
    }
  }

  // ---- fighting other units (defenders hunt attackers; attackers answer defenders close by)
  const foeTeam = t.team === 'atk' ? 'def' : 'atk';
  let foe = t.foe >= 0 ? alive.find((o) => o.id === t.foe && !o.dead) : null;
  const canHit = (o) => !o.dead && o.team === foeTeam && !o.hidden && (!o.air || d.proj || d.air);
  if (!foe || !canHit(foe)) {
    foe = null;
    const aggro = t.team === 'def' ? (t.boss ? 40 : t.hero ? 7 : 9) : Math.max(2.5, d.range + 1);
    let bd = aggro;
    for (const o of alive) {
      if (!canHit(o)) continue;
      const r = Math.hypot(o.x - t.x, o.z - t.z);
      if (r < bd) { bd = r; foe = o; }
    }
    t.foe = foe ? foe.id : -1;
  }
  if (t.team === 'def') {
    // leash: heroes and garrison don't wander far from home
    const home = t.home >= 0 && t.home !== undefined ? s.buildings[t.home] : null;
    if (foe && home && Math.hypot(foe.x - home.cx, foe.z - home.cz) > 11) { foe = null; t.foe = -1; }
    if (!foe) {
      t.attacking = false;
      if (home) { const hx = home.cx, hz = home.cz + home.size / 2 + 0.4; if (Math.hypot(hx - t.x, hz - t.z) > 0.3) moveTo(t, hx, hz, spd * 0.8); else t.moving = false; }
      else t.moving = false;
      return;
    }
  }
  if (foe) {
    const r = Math.hypot(foe.x - t.x, foe.z - t.z);
    if (r <= d.range + 0.3) {
      t.moving = false; t.attacking = true;
      t.face = Math.atan2(foe.x - t.x, foe.z - t.z);
      t.cool -= dt * mul * atkMul;
      if (t.cool <= 0) {
        t.cool = d.rate;
        strikeReveal(t, d);
        if (d.proj) {
          s.projs.push({ id: s.nextId++, kind: d.proj, x: t.x, y: t.y + 1, z: t.z, sx: t.x, sy: t.y + 1, sz: t.z, tx: foe.x, ty: foe.y + 0.6, tz: foe.z, target: foe.id, speed: 18, dmg, t: 0, from: t.id, atkShot: t.team === 'atk' });
          s.events.push({ e: 'tshot', id: t.id, kind: d.proj });
        } else if (d.aoe) {
          for (const o of alive) if (!o.dead && o.team === foeTeam && Math.hypot(o.x - foe.x, o.z - foe.z) <= d.aoe) damageUnit(s, o, dmg, 'slam');
          s.events.push({ e: 'slam', id: t.id, x: foe.x, z: foe.z });
        } else { damageUnit(s, foe, dmg, 'melee'); s.events.push({ e: 'clash', id: t.id, foe: foe.id }); }
      }
    } else { t.attacking = false; moveTo(t, foe.x, foe.z, spd); }
    return;
  }

  // ---- attacking buildings
  if (t.target < 0 || s.buildings[t.target].dead) retarget(s, t);
  if (t.target < 0) { t.moving = false; t.attacking = false; return; }
  const b = s.buildings[t.target];
  const dist = distToB(b, t.x, t.z);
  if (dist <= d.range + 0.15) {
    t.moving = false; t.attacking = true;
    t.face = Math.atan2(b.cx - t.x, b.cz - t.z);
    t.cool -= dt * mul * atkMul;
    if (t.cool <= 0) {
      t.cool = d.rate;
      strikeReveal(t, d);
      if (d.bomb) {
        for (const o of s.buildings) {
          if (o.dead || o.trap) continue;
          if (distToB(o, t.x, t.z) <= d.bomb) damageBuilding(s, o, o.wall ? dmg : dmg * 0.08, 'bomb');
        }
        s.events.push({ e: 'blast', x: t.x, z: t.z });
        damageUnit(s, t, 1e9, 'bomb');
        return;
      }
      let hit = dmg;
      if (d.lootMul && RESOURCE.has(b.type)) hit *= d.lootMul;
      if (d.wallMul && b.wall) hit *= d.wallMul;
      if (d.proj) {
        s.projs.push({ id: s.nextId++, kind: d.proj, x: t.x, y: t.y + 1.0, z: t.z, sx: t.x, sy: t.y + 1, sz: t.z, tx: b.cx, ty: 1.2, tz: b.cz, target: b.id, toB: true, speed: d.proj === 'arrow' ? 16 : 18, dmg: hit, t: 0, from: t.id, atkShot: true });
        s.events.push({ e: 'tshot', id: t.id, kind: d.proj });
      } else {
        damageBuilding(s, b, hit, 'troop');
        s.events.push({ e: 'strike', id: t.id, b: b.id, heavy: t.type === 'ram' || t.type === 'colossus' });
      }
    }
  } else {
    t.attacking = false;
    if (t.air) moveTo(t, b.cx, b.cz, spd);
    else if (t.path && t.pi < t.path.length) {
      const i = t.path[t.pi];
      if (moveTo(t, (i % GRID) + 0.5, ((i / GRID) | 0) + 0.5, spd) < 0.15) t.pi++;
    } else {
      moveTo(t, b.cx, b.cz, spd);
      if (t.path && t.path.length === 0) t.path = null;
    }
  }
}
function strikeReveal(t, d) { if (d.stealth) { t.seenT = 2.5; t.hidden = false; } }

function moveTo(t, x, z, mv) {
  const dx = x - t.x, dz = z - t.z, r = Math.hypot(dx, dz);
  t.moving = r > 0.05;
  if (r > 1e-4) t.face = Math.atan2(dx, dz);
  if (r <= mv) { t.x = x; t.z = z; return 0; }
  t.x += (dx / r) * mv; t.z += (dz / r) * mv;
  return r - mv;
}

function fire(s, b, d, tgt) {
  const dmg = stat(d.dmg, b.lvl);
  s.events.push({ e: 'shot', id: b.id, type: b.type, target: tgt.id });
  const top = b.type === 'mortar' ? 1.6 : b.type === 'cannon' ? 1.3 : b.type === 'bastion' ? 5 : 2.6;
  if (d.proj === 'chain') {
    let cur = tgt; const hit = [tgt.id]; const pts = [[b.cx, 2.6, b.cz], [tgt.x, tgt.y + 0.7, tgt.z]];
    damageUnit(s, tgt, dmg, 'chain');
    for (let k = 1; k < d.chain; k++) {
      let nx = null, nd = 3.2;
      for (const t of s.troops) {
        if (t.dead || t.team !== 'atk' || t.hidden || hit.includes(t.id)) continue;
        const r = Math.hypot(t.x - cur.x, t.z - cur.z);
        if (r < nd) { nd = r; nx = t; }
      }
      if (!nx) break;
      hit.push(nx.id); pts.push([nx.x, nx.y + 0.7, nx.z]);
      damageUnit(s, nx, dmg * 0.75, 'chain');
      cur = nx;
    }
    s.events.push({ e: 'chain', id: b.id, pts });
    return;
  }
  if (d.proj === 'beam') {
    // Ember Beam: continuous, heating up while it holds the same troop
    b.ramp = Math.min(d.ramp, b.ramp + d.rate / 1.5);
    damageUnit(s, tgt, dmg * (1 + b.ramp), 'beam');
    s.events.push({ e: 'beam', id: b.id, target: tgt.id, heat: b.ramp / d.ramp });
    return;
  }
  const p = {
    id: s.nextId++, kind: d.proj, x: b.cx, y: top, z: b.cz, sx: b.cx, sy: top, sz: b.cz,
    tx: tgt.x, ty: tgt.y + 0.6, tz: tgt.z, target: d.splash ? 0 : tgt.id, speed: d.speed || 30, dmg, splash: d.splash || 0, hits: 'atk', t: 0, from: b.id,
  };
  if (d.proj === 'comet' || d.proj === 'ball') {
    const r = Math.hypot(tgt.x - b.cx, tgt.z - b.cz);
    p.flight = r / d.speed + (d.proj === 'comet' ? 0.6 : 0.05);
    p.arc = d.proj === 'comet' ? 4 + r * 0.35 : 0.6;
    if (tgt.moving) { const lead = p.flight * unitDef(tgt.type).speed * 0.5; p.tx += Math.sin(tgt.face) * lead; p.tz += Math.cos(tgt.face) * lead; }
    p.ty = 0.3;
  }
  s.projs.push(p);
}

// ---------------------------------------------------------------- snapshots
export function snapshot(s) {
  const { static: st, events, ...rest } = s;
  return JSON.parse(JSON.stringify(rest));
}
export function restore(snap, st) {
  const s = JSON.parse(JSON.stringify(snap));
  s.static = st; s.events = [];
  return s;
}
export function runTo(s, inputs, tick) {
  let k = 0;
  while (k < inputs.length && inputs[k].tick < s.tick) k++;
  while (s.tick < tick && !s.ended) {
    while (k < inputs.length && inputs[k].tick === s.tick) applyInput(s, inputs[k++]);
    step(s);
    s.events.length = 0;
  }
  return s;
}

export { distToB };
