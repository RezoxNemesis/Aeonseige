// Deterministic battle simulation. Pure logic: no THREE, no DOM.
// The same base + the same list of inputs always gives the same battle,
// which is what lets the replay timeline scrub backwards and forwards.
import { BUILDINGS, TROOPS, POWERS, GRID, TICK, BATTLE_TIME, SCOUT_TIME, stat } from './data.js';

const LOOT_SHARE = { core: 0.25, vault: 0.2, tank: 0.2, mine: 0.6, well: 0.6 };
const RESOURCE = new Set(['core', 'mine', 'well', 'vault', 'tank']);
const HIST_EVERY = 15; // ticks between health-history samples (0.5 s)
const HIST_LEN = 9; // 4 s of history

export function rng(seed) {
  // mulberry32 stored as a number in state so snapshots stay plain data
  let a = (seed += 0x6d2b79f5);
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return [((a ^ (a >>> 14)) >>> 0) / 4294967296, seed];
}

export const onIsland = (x, z) => {
  const c = GRID / 2, dx = x - c, dz = z - c;
  return dx * dx + dz * dz <= (GRID / 2 + 0.5) ** 2;
};

/**
 * Create a battle.
 * base: { buildings: [{type, lvl, x, z}], loot?: {sun, aether} }  (x,z = top-left tile)
 * army: { troops: {type: count}, powers: {type: count}, troopLvl, powerLvl }
 */
export function createBattle(base, army, seed = 1) {
  const occ = new Int16Array(GRID * GRID).fill(-1);
  const buildings = base.buildings.map((b, i) => {
    const d = BUILDINGS[b.type];
    const size = d.size;
    for (let x = b.x; x < b.x + size; x++) for (let z = b.z; z < b.z + size; z++) if (x >= 0 && z >= 0 && x < GRID && z < GRID) occ[z * GRID + x] = i;
    const hp = stat(d.hp, b.lvl);
    return {
      id: i, type: b.type, lvl: b.lvl, x: b.x, z: b.z, size, cx: b.x + size / 2, cz: b.z + size / 2,
      hp, maxHp: hp, dead: false, cool: 0, aim: (i * 1.7) % 6.28, target: -1, burst: 0, burstT: 0,
      loot: { sun: 0, aether: 0 }, taken: { sun: 0, aether: 0 }, def: d.cat === 'defence', wall: d.cat === 'wall',
      frozen: false, hitT: 0,
    };
  });
  // spread the base's loot over its resource buildings
  const pool = base.loot || { sun: 0, aether: 0 };
  for (const key of ['sun', 'aether']) {
    const holders = buildings.filter((b) => RESOURCE.has(b.type) && (b.type === 'core' || (key === 'sun' ? ['mine', 'vault'] : ['well', 'tank']).includes(b.type)));
    const w = holders.reduce((s, b) => s + (b.type === 'core' ? 1 : b.type === 'mine' || b.type === 'well' ? 0.6 : 1.4), 0) || 1;
    for (const b of holders) b.loot[key] = Math.floor((pool[key] * (b.type === 'core' ? 1 : b.type === 'mine' || b.type === 'well' ? 0.6 : 1.4)) / w);
  }
  const counted = buildings.filter((b) => !b.wall).length;
  return {
    static: { occ },
    tick: 0, t: 0, seed: seed >>> 0, phase: 'scout', battleT: 0, scoutT: SCOUT_TIME,
    buildings, troops: [], projs: [], zones: [], events: [], nextId: 1,
    army: { troops: { ...army.troops }, powers: { ...(army.powers || {}) }, troopLvl: army.troopLvl || 1, powerLvl: army.powerLvl || 1 },
    deployedAny: false, counted, destroyed: 0, pct: 0, stars: 0, coreDown: false, loot: { sun: 0, aether: 0 },
    ended: false, result: null,
  };
}

function rand(s) { const [v, n] = rng(s.seed); s.seed = n; return v; }

// distance from point to a building footprint (0 inside)
function distToB(b, x, z) {
  const dx = Math.max(b.x - x, 0, x - (b.x + b.size));
  const dz = Math.max(b.z - z, 0, z - (b.z + b.size));
  return Math.hypot(dx, dz);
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

// apply one input: {k:'troop'|'power'|'end', type, x, z}
export function applyInput(s, inp) {
  if (s.ended) return false;
  if (inp.k === 'end') { finish(s, 'surrender'); return true; }
  if (inp.k === 'troop') {
    if (!(s.army.troops[inp.type] > 0)) return false;
    const d = TROOPS[inp.type];
    if (!d.air && !canDeploy(s, inp.x, inp.z)) return false;
    if (d.air && (!onIsland(inp.x, inp.z) || !canDeploy(s, inp.x, inp.z))) return false;
    s.army.troops[inp.type]--;
    const lvl = s.army.troopLvl;
    const hp = stat(d.hp, lvl);
    const t = {
      id: s.nextId++, type: inp.type, lvl, x: inp.x, z: inp.z, y: d.air ? 2.6 : 0, hp, maxHp: hp, dead: false, air: !!d.air,
      target: -1, heal: -1, path: null, pi: 0, cool: 0.3 + rand(s) * 0.4, face: 0, moving: false, attacking: false,
      hist: [hp], deadT: 0, slowed: false, hasted: false, bornT: s.t,
    };
    s.troops.push(t);
    s.events.push({ e: 'deploy', id: t.id, type: t.type, x: t.x, z: t.z });
    startBattle(s);
    return true;
  }
  if (inp.k === 'power') {
    if (!(s.army.powers[inp.type] > 0)) return false;
    if (!onIsland(inp.x, inp.z)) return false;
    s.army.powers[inp.type]--;
    const p = POWERS[inp.type];
    const z = { id: s.nextId++, type: inp.type, x: inp.x, z: inp.z, r: p.radius, t: 0, dur: p.dur || 0.5, lvl: s.army.powerLvl, acc: 0 };
    s.zones.push(z);
    s.events.push({ e: 'power', type: inp.type, x: inp.x, z: inp.z, r: p.radius });
    if (inp.type === 'rewind') doRewind(s, z);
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
    if (Math.hypot(t.x - z.x, t.z - z.z) > z.r) continue;
    const old = t.hist[0];
    if (t.dead) {
      // brought back if it fell within the last 4 seconds
      if (s.t - t.deadT <= 4 && old > 0) { t.dead = false; t.hp = old; t.target = -1; t.path = null; s.events.push({ e: 'revive', id: t.id }); }
    } else if (old > t.hp) { t.hp = Math.min(t.maxHp, old); s.events.push({ e: 'rewound', id: t.id }); }
  }
}

// ---------------------------------------------------------------- pathfinding
// A* over tiles. Buildings block (except the goal); walls are passable at a high cost,
// so troops route around walls when they can and break through when they must.
const OPEN = new Int32Array(GRID * GRID * 8);
const G = new Float32Array(GRID * GRID);
const F = new Float32Array(GRID * GRID);
const FROM = new Int32Array(GRID * GRID);
const STAMP = new Int32Array(GRID * GRID);
let stampN = 0;

function findPath(s, sx, sz, goal, range) {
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
    // pop min F (small open lists: linear scan is fine and deterministic)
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
        if (B[ob].wall) cost += 9 + B[ob].hp / 120; else continue;
      }
      if (d >= 4) {
        // no corner cutting through solid buildings
        const a = occ[cz * GRID + nx], b = occ[nz * GRID + cx];
        if ((a >= 0 && !B[a].dead && !B[a].wall && B[a] !== goal) || (b >= 0 && !B[b].dead && !B[b].wall && B[b] !== goal)) continue;
      }
      const g = G[cur] + cost;
      if (STAMP[ni] === stampN && g >= G[ni]) continue;
      const fresh = STAMP[ni] !== stampN;
      STAMP[ni] = stampN; G[ni] = g; F[ni] = g + h(ni) * 1.05; FROM[ni] = cur;
      if (fresh || true) { if (n < OPEN.length) OPEN[n++] = ni; }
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
  const d = TROOPS[t.type];
  const want = d.target;
  let best = -1, bd = 1e9;
  const consider = (filter) => {
    for (const b of s.buildings) {
      if (b.dead || !filter(b)) continue;
      const dist = distToB(b, t.x, t.z);
      if (dist < bd) { bd = dist; best = b.id; }
    }
  };
  if (want === 'defence') consider((b) => b.def);
  else if (want === 'loot') consider((b) => RESOURCE.has(b.type));
  else if (want === 'wall') { consider((b) => b.wall); }
  if (best < 0) consider((b) => !b.wall);
  return best;
}

function retarget(s, t) {
  t.target = pickTarget(s, t);
  t.path = null; t.pi = 0;
  if (t.target < 0 || t.air) return;
  const goal = s.buildings[t.target];
  const range = TROOPS[t.type].range;
  const path = findPath(s, t.x, t.z, goal, range);
  if (!path) { t.path = []; return; }
  // first wall on the route becomes the target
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

// ---------------------------------------------------------------- damage
function damageBuilding(s, b, amt, src) {
  if (b.dead || amt <= 0) return;
  b.hp -= amt;
  b.hitT = 0.15;
  // loot comes out as the building is damaged
  for (const k of ['sun', 'aether']) {
    if (!b.loot[k]) continue;
    const due = Math.floor(b.loot[k] * (1 - Math.max(0, b.hp) / b.maxHp));
    if (due > b.taken[k]) { s.loot[k] += due - b.taken[k]; b.taken[k] = due; }
  }
  if (b.hp <= 0) {
    b.hp = 0; b.dead = true;
    s.events.push({ e: 'destroyed', id: b.id, type: b.type, src });
    if (!b.wall) {
      s.destroyed++;
      s.pct = Math.floor((s.destroyed / s.counted) * 100);
    }
    if (b.type === 'core') s.coreDown = true;
    updateStars(s);
    for (const t of s.troops) if (!t.dead && t.target === b.id) { t.target = -1; t.path = null; }
    // walls falling may open shorter routes
    if (b.wall) for (const t of s.troops) if (!t.dead && !t.air && t.path && t.target >= 0 && s.buildings[t.target].wall) { t.target = -1; }
  }
}

function damageTroop(s, t, amt, kind) {
  if (t.dead) return;
  t.hp -= amt;
  if (t.hp <= 0) {
    t.hp = 0; t.dead = true; t.deadT = s.t;
    s.events.push({ e: 'death', id: t.id, type: t.type, kind });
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
  if (s.battleT >= BATTLE_TIME) { finish(s, 'time'); return; }

  // ---- zones (powers)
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
        for (const b of s.buildings) if (!b.dead && distToB(b, mx, mz) < 1.4) damageBuilding(s, b, b.wall ? per * 0.4 : per, 'power');
      }
    } else if (z.type === 'renewal') {
      z.acc += dt;
      if (z.acc >= 1) {
        z.acc -= 1;
        const h = stat(POWERS.renewal.heal, z.lvl);
        for (const t of s.troops) if (!t.dead && Math.hypot(t.x - z.x, t.z - z.z) <= z.r) t.hp = Math.min(t.maxHp, t.hp + h);
      }
    }
  }
  s.zones = s.zones.filter((z) => z.t < z.dur);
  const inZone = (type, x, z) => {
    for (const q of s.zones) if (q.type === type && (x - q.x) ** 2 + (z - q.z) ** 2 <= q.r * q.r) return true;
    return false;
  };

  // ---- defences
  for (const b of s.buildings) {
    if (b.hitT > 0) b.hitT -= dt;
    if (b.dead || !b.def) continue;
    b.frozen = inZone('stasis', b.cx, b.cz);
    if (b.frozen) continue;
    const d = BUILDINGS[b.type];
    if (b.cool > 0) b.cool -= dt;
    // keep target if still valid
    const valid = (t) => !t.dead && (t.air ? d.air : d.ground) && (() => { const r = Math.hypot(t.x - b.cx, t.z - b.cz); return r <= d.range + b.size * 0.35 && (!d.min || r >= d.min); })();
    let tgt = b.target >= 0 ? s.troops.find((t) => t.id === b.target) : null;
    if (!tgt || !valid(tgt)) {
      tgt = null; let bd = 1e9;
      for (const t of s.troops) {
        if (!valid(t)) continue;
        const r = Math.hypot(t.x - b.cx, t.z - b.cz);
        if (r < bd) { bd = r; tgt = t; }
      }
      b.target = tgt ? tgt.id : -1;
    }
    if (tgt) {
      const want = Math.atan2(tgt.x - b.cx, tgt.z - b.cz);
      let da = want - b.aim; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      b.aim += Math.max(-dt * 6, Math.min(dt * 6, da));
    }
    // bursts (Sky Lance)
    if (b.burst > 0) {
      b.burstT -= dt;
      if (b.burstT <= 0 && tgt) { fire(s, b, d, tgt); b.burst--; b.burstT = 0.14; }
      if (!tgt) b.burst = 0;
      continue;
    }
    if (b.cool <= 0 && tgt) {
      fire(s, b, d, tgt);
      b.cool = d.rate;
      if (d.burst) { b.burst = d.burst - 1; b.burstT = 0.14; }
    }
  }

  // ---- projectiles
  for (const p of s.projs) {
    if (inZone('stasis', p.x, p.z)) { p.frozen = true; continue; }
    p.frozen = false;
    p.t += dt;
    let tx = p.tx, tz = p.tz, ty = p.ty;
    if (p.target) {
      const t = p.toB ? s.buildings[p.target] : s.troops.find((q) => q.id === p.target);
      if (t && !t.dead) { tx = p.toB ? t.cx : t.x; tz = p.toB ? t.cz : t.z; ty = p.toB ? 1.2 : t.y + 0.7; p.tx = tx; p.tz = tz; p.ty = ty; }
    }
    if (p.arc) {
      // lobbed: fixed flight time along a parabola
      const k = Math.min(1, p.t / p.flight);
      p.x = p.sx + (p.tx - p.sx) * k; p.z = p.sz + (p.tz - p.sz) * k;
      p.y = p.sy + (p.ty - p.sy) * k + Math.sin(k * Math.PI) * p.arc;
      if (k >= 1) p.hit = true;
    } else {
      const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, dist = Math.hypot(dx, dy, dz);
      const mv = p.speed * dt;
      if (dist <= mv) { p.x = tx; p.y = ty; p.z = tz; p.hit = true; }
      else { p.x += (dx / dist) * mv; p.y += (dy / dist) * mv; p.z += (dz / dist) * mv; }
    }
    if (p.hit) {
      if (p.toB) {
        const b = s.buildings[p.target];
        if (b) damageBuilding(s, b, p.dmg, 'troop');
      } else if (p.splash) {
        for (const t of s.troops) if (!t.dead && !t.air && Math.hypot(t.x - p.x, t.z - p.z) <= p.splash) damageTroop(s, t, p.dmg, p.kind);
      } else {
        const t = s.troops.find((q) => q.id === p.target);
        if (t && !t.dead && Math.hypot(t.x - p.x, t.z - p.z) < 1.2) damageTroop(s, t, p.dmg, p.kind);
      }
      s.events.push({ e: 'impact', kind: p.kind, x: p.x, y: p.y, z: p.z, toB: !!p.toB });
    }
  }
  s.projs = s.projs.filter((p) => !p.hit);

  // ---- troops
  const alive = s.troops.filter((t) => !t.dead);
  for (const t of alive) {
    const d = TROOPS[t.type];
    if (s.tick % HIST_EVERY === 0) { t.hist.push(t.hp); if (t.hist.length > HIST_LEN) t.hist.shift(); }
    t.hasted = inZone('haste', t.x, t.z);
    t.slowed = false;
    for (const b of s.buildings) {
      if (b.dead || b.type !== 'spire' || b.frozen) continue;
      if (Math.hypot(t.x - b.cx, t.z - b.cz) <= BUILDINGS.spire.range) { t.slowed = true; break; }
    }
    const mul = (t.hasted ? 2 : 1) * (t.slowed ? 1 - BUILDINGS.spire.slow : 1);

    // healers follow the army
    if (d.target === 'heal') {
      let best = null, bd = 1e9;
      for (const o of alive) {
        if (o === t || TROOPS[o.type].target === 'heal') continue;
        const r = Math.hypot(o.x - t.x, o.z - t.z) - (o.hp < o.maxHp ? 3 : 0);
        if (r < bd) { bd = r; best = o; }
      }
      t.attacking = false;
      if (best) {
        const r = Math.hypot(best.x - t.x, best.z - t.z);
        if (r > 2) moveTo(t, best.x, best.z, d.speed * mul * dt);
        else t.moving = false;
      } else t.moving = false;
      t.cool -= dt * mul;
      if (t.cool <= 0) {
        t.cool = d.rate;
        const h = stat(d.heal, t.lvl);
        let any = false;
        for (const o of alive) if (o !== t && o.hp < o.maxHp && Math.hypot(o.x - t.x, o.z - t.z) <= d.range) { o.hp = Math.min(o.maxHp, o.hp + h); any = true; }
        if (any) s.events.push({ e: 'heal', id: t.id });
      }
      continue;
    }

    if (t.target < 0 || s.buildings[t.target].dead) retarget(s, t);
    if (t.target < 0) { t.moving = false; t.attacking = false; continue; }
    const b = s.buildings[t.target];
    const dist = distToB(b, t.x, t.z);
    if (dist <= d.range + 0.15) {
      t.moving = false; t.attacking = true;
      t.face = Math.atan2(b.cx - t.x, b.cz - t.z);
      t.cool -= dt * mul;
      if (t.cool <= 0) {
        t.cool = d.rate;
        if (d.bomb) {
          // sapper: blast walls (and scratch anything else) then it's gone
          for (const o of s.buildings) {
            if (o.dead) continue;
            const r = distToB(o, t.x, t.z);
            if (r <= d.bomb) damageBuilding(s, o, o.wall ? stat(d.dmg, t.lvl) : stat(d.dmg, t.lvl) * 0.08, 'bomb');
          }
          s.events.push({ e: 'blast', x: t.x, z: t.z });
          damageTroop(s, t, t.hp + 1, 'bomb');
          continue;
        }
        let dmg = stat(d.dmg, t.lvl);
        if (d.lootMul && RESOURCE.has(b.type)) dmg *= d.lootMul;
        if (d.proj) {
          s.projs.push({ id: s.nextId++, kind: d.proj, x: t.x, y: t.y + 1.0, z: t.z, sx: t.x, sy: t.y + 1, sz: t.z, tx: b.cx, ty: 1.2, tz: b.cz, target: b.id, toB: true, speed: d.proj === 'arrow' ? 16 : 18, dmg, t: 0, from: t.id });
          s.events.push({ e: 'tshot', id: t.id, kind: d.proj });
        } else {
          damageBuilding(s, b, dmg, 'troop');
          s.events.push({ e: 'strike', id: t.id, b: b.id });
        }
      }
    } else {
      t.attacking = false;
      if (t.air) moveTo(t, b.cx, b.cz, d.speed * mul * dt);
      else if (t.path && t.pi < t.path.length) {
        const i = t.path[t.pi];
        const px = (i % GRID) + 0.5, pz = ((i / GRID) | 0) + 0.5;
        if (moveTo(t, px, pz, d.speed * mul * dt) < 0.15) t.pi++;
      } else {
        // path finished but not in range (blocked): walk straight in
        moveTo(t, b.cx, b.cz, d.speed * mul * dt);
        if (t.path && t.path.length === 0) t.path = null;
      }
    }
  }
  // gentle separation so troops don't stack on one spot
  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    if (a.dead) continue;
    for (let j = i + 1; j < alive.length; j++) {
      const c = alive[j];
      if (c.dead || a.air !== c.air) continue;
      const dx = c.x - a.x, dz = c.z - a.z, r2 = dx * dx + dz * dz;
      const min = (TROOPS[a.type].space >= 5 || TROOPS[c.type].space >= 5) ? 0.8 : 0.45;
      if (r2 > min * min || r2 < 1e-6) continue;
      const r = Math.sqrt(r2), push = (min - r) * 0.25;
      a.x -= (dx / r) * push; a.z -= (dz / r) * push;
      c.x += (dx / r) * push; c.z += (dz / r) * push;
    }
  }

  // out of troops and powers with nothing left on the field
  const left = Object.values(s.army.troops).reduce((a, b) => a + b, 0);
  if (s.deployedAny && left === 0 && !s.troops.some((t) => !t.dead && TROOPS[t.type].target !== 'heal') && !s.projs.some((p) => p.toB) && !s.zones.some((z) => z.type === 'starfall')) finish(s, 'army');
}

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
  const top = b.type === 'mortar' ? 1.6 : b.type === 'cannon' ? 1.3 : 2.6;
  if (d.proj === 'chain') {
    // instant lightning: jumps to the nearest troops in turn
    let cur = tgt; const hit = [tgt.id]; const pts = [[b.cx, 2.6, b.cz], [tgt.x, tgt.y + 0.7, tgt.z]];
    damageTroop(s, tgt, dmg, 'chain');
    for (let k = 1; k < d.chain; k++) {
      let nx = null, nd = 3.2;
      for (const t of s.troops) {
        if (t.dead || hit.includes(t.id)) continue;
        const r = Math.hypot(t.x - cur.x, t.z - cur.z);
        if (r < nd) { nd = r; nx = t; }
      }
      if (!nx) break;
      hit.push(nx.id); pts.push([nx.x, nx.y + 0.7, nx.z]);
      damageTroop(s, nx, dmg * 0.75, 'chain');
      cur = nx;
    }
    s.events.push({ e: 'chain', id: b.id, pts });
    return;
  }
  const p = {
    id: s.nextId++, kind: d.proj, x: b.cx, y: top, z: b.cz, sx: b.cx, sy: top, sz: b.cz,
    tx: tgt.x, ty: tgt.y + 0.6, tz: tgt.z, target: d.splash ? 0 : tgt.id, speed: d.speed, dmg, splash: d.splash || 0, t: 0, from: b.id,
  };
  if (d.proj === 'comet' || d.proj === 'ball') {
    const r = Math.hypot(tgt.x - b.cx, tgt.z - b.cz);
    p.flight = r / d.speed + (d.proj === 'comet' ? 0.6 : 0.05);
    p.arc = d.proj === 'comet' ? 4 + r * 0.35 : 0.6;
    // lead the target a little
    if (tgt.moving) { const lead = p.flight * TROOPS[tgt.type].speed * 0.5; p.tx += Math.sin(tgt.face) * lead; p.tz += Math.cos(tgt.face) * lead; }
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

// run inputs to time t (used by the replay timeline)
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
