// Aeon Siege online server: a Cloudflare Worker with a D1 database (free tier).
// Accounts are anonymous (id + secret token). Every attack on another player is re-simulated here with the
// same deterministic battle code the game uses, so stars, loot and trophies cannot be faked by a client.
import { createBattle, applyInput, step } from '../src/sim.js';
import { toBattleBase } from '../src/layout.js';
import { TROOPS, HEROES, POWERS, trophyGain } from '../src/data.js';
import PRIVACY from '../store/privacy.html';

const H = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: H });
const fail = (msg, status = 400) => json({ error: msg }, status);
const now = () => Date.now();
const rid = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(36).padStart(2, '0').slice(-2)).join('').slice(0, n);
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const P = (s) => { try { return JSON.parse(s); } catch { return null; } };

const SHIELD = { 0: 0, 1: 4 * 3600e3, 2: 8 * 3600e3, 3: 12 * 3600e3 };
const WAR_LEN = 24 * 3600e3;
const WAR_ATTACKS = 2;
const MAX_TICKS = 30 * 240;

// ---------------------------------------------------------------- battle verification
export function verifyBattle(base, army, seed, inputs) {
  const s = createBattle(base, army, seed);
  const ins = (inputs || []).filter((i) => i && Number.isFinite(i.tick)).sort((a, b) => a.tick - b.tick).slice(0, 2000);
  let k = 0;
  while (!s.ended && s.tick < MAX_TICKS) {
    while (k < ins.length && ins[k].tick <= s.tick) applyInput(s, ins[k++]);
    step(s);
    s.events.length = 0;
  }
  return s.result || { stars: s.stars, pct: s.pct, loot: { ...s.loot }, why: 'time' };
}
// the army a player brings must fit what their profile says they own
export function checkArmy(army, caps) {
  if (!army || !caps) return 'No army';
  let space = 0;
  for (const [t, n] of Object.entries(army.troops || {})) {
    if (!TROOPS[t] || TROOPS[t].gate >= 99 || !(n >= 0) || n > 300) return 'Bad troop ' + t;
    space += TROOPS[t].space * n;
    if ((army.levels?.[t] || 1) > (caps.levels?.[t] || 1)) return 'Troop level too high';
  }
  if (space > (caps.space || 0) + 1) return 'Army too big';
  let pw = 0;
  for (const [p, n] of Object.entries(army.powers || {})) { if (!POWERS[p]) return 'Bad power'; pw += n; if ((army.powerLevels?.[p] || 1) > (caps.powerLevels?.[p] || 1)) return 'Power level too high'; }
  if (pw > (caps.powerSlots || 0)) return 'Too many powers';
  for (const [h, l] of Object.entries(army.heroes || {})) if (!HEROES[h] || l > (caps.heroes?.[h] || 0)) return 'Hero not owned';
  let kp = 0; for (const n of Object.values(army.keep || {})) kp += n;
  if (kp > (caps.keepRoom || 0) + 1) return 'Keep too full';
  return null;
}

// ---------------------------------------------------------------- handlers
async function auth(req, env) {
  const h = req.headers.get('authorization') || '';
  const m = /^Bearer ([a-z0-9]+)\.([a-z0-9]+)$/.exec(h);
  if (!m) return null;
  const p = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(m[1]).first();
  if (!p || p.token_hash !== (await sha(m[2]))) return null;
  return p;
}
const pub = (p) => ({ id: p.id, name: p.name, trophies: p.trophies, core: p.core, clan: p.clan });

async function clanInfo(env, id) {
  if (!id) return null;
  const c = await env.DB.prepare('SELECT * FROM clans WHERE id = ?').bind(id).first();
  return c;
}

const routes = {
  'POST /api/register': async (req, env, b) => {
    const name = clean(b.name, 18) || 'Chronarch';
    const id = rid(12), token = rid(24);
    await env.DB.prepare('INSERT INTO players (id, token_hash, name, trophies, created, updated) VALUES (?, ?, ?, ?, ?, ?)').bind(id, await sha(token), name, Math.max(0, Math.min(400, b.trophies | 0)), now(), now()).run();
    return json({ id, token });
  },
  'GET /api/me': async (req, env, b, me) => {
    const clan = await clanInfo(env, me.clan);
    const raids = await env.DB.prepare('SELECT COUNT(*) AS n FROM raids WHERE defender = ? AND seen = 0').bind(me.id).first();
    return json({ ...pub(me), shieldUntil: me.shield_until, clan: clan && { id: clan.id, name: clan.name, emblem: clan.emblem, color: clan.color, leader: clan.leader === me.id }, newRaids: raids?.n || 0, hasSave: !!me.save });
  },
  // cloud save + the public profile other players attack
  'PUT /api/save': async (req, env, b, me) => {
    const save = JSON.stringify(b.save || {});
    if (save.length > 400000) return fail('Save too big');
    const base = Array.isArray(b.base) ? b.base.slice(0, 400).map((q) => ({ type: String(q.type).slice(0, 16), lvl: q.lvl | 0, x: q.x | 0, z: q.z | 0 })) : [];
    const name = clean(b.name, 18) || me.name;
    await env.DB.prepare('UPDATE players SET save = ?, base = ?, garrison = ?, keep_lvl = ?, loot_sun = ?, loot_ae = ?, caps = ?, core = ?, name = ?, updated = ? WHERE id = ?')
      .bind(save, JSON.stringify(base), JSON.stringify(b.garrison || {}), b.keepLvl | 0, Math.max(0, b.loot?.sun | 0), Math.max(0, b.loot?.aether | 0), JSON.stringify(b.caps || {}), Math.max(1, Math.min(10, b.core | 0)), name, now(), me.id).run();
    return json({ ok: true, trophies: me.trophies });
  },
  'GET /api/save': async (req, env, b, me) => json({ save: P(me.save), trophies: me.trophies }),
  'DELETE /api/account': async (req, env, b, me) => {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM players WHERE id = ?').bind(me.id),
      env.DB.prepare('DELETE FROM raids WHERE defender = ? OR attacker = ?').bind(me.id, me.id),
      env.DB.prepare('DELETE FROM chat WHERE player = ?').bind(me.id),
      env.DB.prepare('DELETE FROM requests WHERE player = ?').bind(me.id),
    ]);
    if (me.clan) await leaveClan(env, me);
    return json({ ok: true });
  },

  // ------------------------------------------------ multiplayer attacks
  'POST /api/match': async (req, env, b, me) => {
    const t = now();
    const q = 'SELECT * FROM players WHERE id != ? AND base IS NOT NULL AND length(base) > 40 AND shield_until < ? AND locked_until < ? AND ABS(trophies - ?) < ? AND (clan IS NULL OR clan != ?) ORDER BY RANDOM() LIMIT 1';
    let d = null;
    for (const range of [250, 600, 1500, 100000]) { d = await env.DB.prepare(q).bind(me.id, t, t, me.trophies, range, me.clan || '-').first(); if (d) break; }
    if (!d) return json({ none: true });
    const loot = { sun: Math.floor(d.loot_sun * 0.2), aether: Math.floor(d.loot_ae * 0.2) };
    const base = toBattleBase(P(d.base) || [], loot, P(d.garrison) || {}, Math.max(1, d.keep_lvl));
    const id = rid(14), seed = (crypto.getRandomValues(new Uint32Array(1))[0] >>> 0);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO matches (id, attacker, defender, base, seed, created) VALUES (?, ?, ?, ?, ?, ?)').bind(id, me.id, d.id, JSON.stringify(base), seed, t),
      env.DB.prepare('UPDATE players SET locked_until = ? WHERE id = ?').bind(t + 4 * 60e3, d.id),
    ]);
    const clan = await clanInfo(env, d.clan);
    return json({ match: id, seed, base, opponent: { ...pub(d), clanName: clan?.name || '', emblem: clan?.emblem ?? 0, color: clan?.color ?? 0 } });
  },
  'POST /api/attack': async (req, env, b, me) => {
    const m = await env.DB.prepare('SELECT * FROM matches WHERE id = ? AND attacker = ?').bind(String(b.match), me.id).first();
    if (!m || m.done) return fail('Unknown or finished match');
    if (now() - m.created > 15 * 60e3) return fail('Match expired');
    const bad = checkArmy(b.army, P(me.caps)); if (bad) return fail(bad);
    const base = P(m.base);
    const r = verifyBattle(base, b.army, m.seed, b.inputs);
    const d = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(m.defender).first();
    const stmts = [env.DB.prepare('UPDATE matches SET done = 1 WHERE id = ?').bind(m.id)];
    let tro = 0;
    if (m.war) {
      stmts.push(env.DB.prepare('INSERT INTO war_attacks (war, attacker, target, clan, stars, pct, created) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (war, attacker, target) DO UPDATE SET stars = MAX(stars, excluded.stars), pct = MAX(pct, excluded.pct)').bind(m.war, me.id, m.defender, me.clan, r.stars, r.pct, now()));
    } else if (d) {
      tro = trophyGain(r.stars, me.trophies, d.trophies);
      const lost = -Math.round(tro * 0.8);
      const clan = await clanInfo(env, me.clan);
      stmts.push(
        env.DB.prepare('UPDATE players SET trophies = MAX(0, trophies + ?) WHERE id = ?').bind(tro, me.id),
        env.DB.prepare('UPDATE players SET trophies = MAX(0, trophies + ?), loot_sun = MAX(0, loot_sun - ?), loot_ae = MAX(0, loot_ae - ?), shield_until = MAX(shield_until, ?), locked_until = 0 WHERE id = ?').bind(lost, r.loot.sun, r.loot.aether, r.stars ? now() + SHIELD[r.stars] : 0, d.id),
        env.DB.prepare('INSERT INTO raids (defender, attacker, attacker_name, attacker_clan, stars, pct, sun, ae, tro, base, army, seed, inputs, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(d.id, me.id, me.name, clan?.name || '', r.stars, r.pct, r.loot.sun, r.loot.aether, lost, m.base, JSON.stringify(b.army), m.seed, JSON.stringify(b.inputs || []).slice(0, 200000), now()),
      );
    }
    await env.DB.batch(stmts);
    return json({ stars: r.stars, pct: r.pct, loot: r.loot, tro, war: !!m.war });
  },
  'GET /api/raids': async (req, env, b, me) => {
    const rows = (await env.DB.prepare('SELECT * FROM raids WHERE defender = ? AND seen = 0 ORDER BY id LIMIT 20').bind(me.id).all()).results;
    return json({ raids: rows.map((r) => ({ id: r.id, name: r.attacker_name, clan: r.attacker_clan, stars: r.stars, pct: r.pct, lost: { sun: r.sun, aether: r.ae }, tro: r.tro, base: P(r.base), army: P(r.army), seed: r.seed, inputs: P(r.inputs), when: r.created, attacker: r.attacker })), trophies: me.trophies, shieldUntil: me.shield_until });
  },
  'POST /api/raids/ack': async (req, env, b, me) => {
    await env.DB.prepare('UPDATE raids SET seen = 1 WHERE defender = ? AND id <= ?').bind(me.id, b.upTo | 0).run();
    await env.DB.prepare('DELETE FROM raids WHERE created < ?').bind(now() - 14 * 86400e3).run();
    return json({ ok: true });
  },
  'POST /api/revenge': async (req, env, b, me) => {
    const d = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(String(b.id)).first();
    if (!d || !d.base) return fail('That Chronarch is gone');
    if (d.shield_until > now()) return fail('They are shielded');
    if (d.locked_until > now()) return fail('They are under attack right now');
    const loot = { sun: Math.floor(d.loot_sun * 0.2), aether: Math.floor(d.loot_ae * 0.2) };
    const base = toBattleBase(P(d.base) || [], loot, P(d.garrison) || {}, Math.max(1, d.keep_lvl));
    const id = rid(14), seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
    await env.DB.batch([
      env.DB.prepare('INSERT INTO matches (id, attacker, defender, base, seed, created) VALUES (?, ?, ?, ?, ?, ?)').bind(id, me.id, d.id, JSON.stringify(base), seed, now()),
      env.DB.prepare('UPDATE players SET locked_until = ? WHERE id = ?').bind(now() + 4 * 60e3, d.id),
    ]);
    return json({ match: id, seed, base, opponent: pub(d) });
  },
  'GET /api/leaderboard': async (req, env, b, me) => {
    const top = (await env.DB.prepare('SELECT p.id, p.name, p.trophies, c.name AS clan FROM players p LEFT JOIN clans c ON c.id = p.clan ORDER BY p.trophies DESC LIMIT 100').all()).results;
    const rank = (await env.DB.prepare('SELECT COUNT(*) AS n FROM players WHERE trophies > ?').bind(me.trophies).first()).n + 1;
    const clans = (await env.DB.prepare('SELECT c.id, c.name, c.emblem, c.color, SUM(p.trophies) AS trophies, COUNT(p.id) AS members FROM clans c JOIN players p ON p.clan = c.id GROUP BY c.id ORDER BY trophies DESC LIMIT 50').all()).results;
    const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM players').first()).n;
    return json({ top, rank, total, clans });
  },

  // ------------------------------------------------ clans
  'GET /api/clans': async (req, env, b, me, url) => {
    const q = clean(url.searchParams.get('q'), 24);
    const rows = (await env.DB.prepare(`SELECT c.id, c.name, c.emblem, c.color, COUNT(p.id) AS members, COALESCE(SUM(p.trophies),0) AS trophies FROM clans c LEFT JOIN players p ON p.clan = c.id ${q ? 'WHERE c.name LIKE ?' : ''} GROUP BY c.id ORDER BY members DESC LIMIT 30`).bind(...(q ? ['%' + q + '%'] : [])).all()).results;
    return json({ clans: rows });
  },
  'POST /api/clan/create': async (req, env, b, me) => {
    if (me.clan) return fail('Leave your clan first');
    const name = clean(b.name, 20); if (name.length < 3) return fail('Clan name needs 3 letters or more');
    if (await env.DB.prepare('SELECT 1 FROM clans WHERE name = ?').bind(name).first()) return fail('That name is taken');
    const id = rid(10);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO clans (id, name, emblem, color, leader, created) VALUES (?, ?, ?, ?, ?, ?)').bind(id, name, b.emblem | 0, b.color | 0, me.id, now()),
      env.DB.prepare('UPDATE players SET clan = ? WHERE id = ?').bind(id, me.id),
      env.DB.prepare('INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)').bind(id, '', '', `${me.name} founded the clan.`, now()),
    ]);
    return json({ id, name });
  },
  'POST /api/clan/join': async (req, env, b, me) => {
    if (me.clan) return fail('Leave your clan first');
    const c = await clanInfo(env, String(b.id)); if (!c) return fail('No such clan');
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM players WHERE clan = ?').bind(c.id).first()).n;
    if (n >= 30) return fail('That clan is full (30)');
    await env.DB.batch([
      env.DB.prepare('UPDATE players SET clan = ? WHERE id = ?').bind(c.id, me.id),
      env.DB.prepare('INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)').bind(c.id, '', '', `${me.name} joined.`, now()),
    ]);
    return json({ id: c.id, name: c.name, emblem: c.emblem, color: c.color });
  },
  'POST /api/clan/leave': async (req, env, b, me) => { if (me.clan) await leaveClan(env, me); return json({ ok: true }); },
  'GET /api/clan': async (req, env, b, me, url) => {
    if (!me.clan) return json({ clan: null });
    const c = await clanInfo(env, me.clan);
    const since = +url.searchParams.get('since') || 0;
    const [members, chat, reqs] = await Promise.all([
      env.DB.prepare('SELECT id, name, trophies, core FROM players WHERE clan = ? ORDER BY trophies DESC').bind(me.clan).all(),
      env.DB.prepare('SELECT id, player, name, text, created FROM chat WHERE clan = ? AND id > ? ORDER BY id DESC LIMIT 60').bind(me.clan, since).all(),
      env.DB.prepare('SELECT id, player, name, want, got, created FROM requests WHERE clan = ? AND claimed = 0 AND created > ? ORDER BY id DESC LIMIT 20').bind(me.clan, now() - 8 * 3600e3).all(),
    ]);
    return json({ clan: { id: c.id, name: c.name, emblem: c.emblem, color: c.color, leader: c.leader }, members: members.results, chat: chat.results.reverse(), requests: reqs.results.map((r) => ({ ...r, got: P(r.got) || {} })), war: await warState(env, me) });
  },
  'POST /api/clan/chat': async (req, env, b, me) => {
    if (!me.clan) return fail('Join a clan first');
    const text = clean(b.text, 200); if (!text) return fail('Empty message');
    if (now() - me.last_chat < 1500) return fail('Slow down a little');
    await env.DB.batch([
      env.DB.prepare('INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)').bind(me.clan, me.id, me.name, text, now()),
      env.DB.prepare('UPDATE players SET last_chat = ? WHERE id = ?').bind(now(), me.id),
      env.DB.prepare('DELETE FROM chat WHERE clan = ? AND id < (SELECT MIN(id) FROM (SELECT id FROM chat WHERE clan = ? ORDER BY id DESC LIMIT 200))').bind(me.clan, me.clan),
    ]);
    return json({ ok: true });
  },
  'POST /api/clan/request': async (req, env, b, me) => {
    if (!me.clan) return fail('Join a clan first');
    if (now() - me.last_req < 20 * 60e3) return fail('You can ask again in ' + Math.ceil((20 * 60e3 - (now() - me.last_req)) / 60e3) + ' min');
    const want = Math.max(1, Math.min(40, b.want | 0));
    await env.DB.batch([
      env.DB.prepare('INSERT INTO requests (clan, player, name, want, got, created) VALUES (?, ?, ?, ?, ?, ?)').bind(me.clan, me.id, me.name, want, '{}', now()),
      env.DB.prepare('UPDATE players SET last_req = ? WHERE id = ?').bind(now(), me.id),
    ]);
    return json({ ok: true });
  },
  'POST /api/clan/donate': async (req, env, b, me) => {
    const r = await env.DB.prepare('SELECT * FROM requests WHERE id = ? AND clan = ? AND claimed = 0').bind(b.id | 0, me.clan || '-').first();
    if (!r) return fail('That request is gone');
    if (r.player === me.id) return fail('You cannot fill your own request');
    const t = String(b.type); if (!TROOPS[t] || TROOPS[t].gate >= 99) return fail('Bad troop');
    const got = P(r.got) || {};
    const used = Object.entries(got).reduce((a, [k, n]) => a + TROOPS[k].space * n, 0);
    if (used + TROOPS[t].space > r.want) return fail('Request is full');
    got[t] = (got[t] || 0) + 1;
    await env.DB.prepare('UPDATE requests SET got = ? WHERE id = ?').bind(JSON.stringify(got), r.id).run();
    return json({ ok: true, got });
  },
  'POST /api/clan/claim': async (req, env, b, me) => {
    const rows = (await env.DB.prepare("SELECT * FROM requests WHERE player = ? AND claimed = 0 AND got != '{}'").bind(me.id).all()).results;
    const troops = {};
    for (const r of rows) for (const [k, n] of Object.entries(P(r.got) || {})) troops[k] = (troops[k] || 0) + n;
    if (rows.length) await env.DB.prepare("UPDATE requests SET claimed = 1 WHERE player = ? AND claimed = 0 AND got != '{}'").bind(me.id).run();
    return json({ troops });
  },

  // ------------------------------------------------ clan wars
  'POST /api/war/search': async (req, env, b, me) => {
    if (!me.clan) return fail('Join a clan first');
    const c = await clanInfo(env, me.clan);
    if (c.leader !== me.id) return fail('Only the clan leader can start a war');
    if ((await warState(env, me))?.live) return fail('Your clan is already at war');
    const other = await env.DB.prepare('SELECT clan FROM war_queue WHERE clan != ? ORDER BY created LIMIT 1').bind(c.id).first();
    if (!other) { await env.DB.prepare('INSERT OR REPLACE INTO war_queue (clan, created) VALUES (?, ?)').bind(c.id, now()).run(); return json({ searching: true }); }
    const id = rid(12);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM war_queue WHERE clan IN (?, ?)').bind(c.id, other.clan),
      env.DB.prepare('INSERT INTO wars (id, clan_a, clan_b, starts, ends) VALUES (?, ?, ?, ?, ?)').bind(id, other.clan, c.id, now(), now() + WAR_LEN),
      env.DB.prepare('UPDATE clans SET war = ? WHERE id IN (?, ?)').bind(id, c.id, other.clan),
      env.DB.prepare('INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)').bind(c.id, '', '', 'A clan war has begun! 24 hours, 2 attacks each.', now(), other.clan, '', '', 'A clan war has begun! 24 hours, 2 attacks each.', now()),
    ]);
    return json({ war: id });
  },
  'POST /api/war/attack': async (req, env, b, me) => {
    const w = await warState(env, me);
    if (!w || !w.live) return fail('No war right now');
    const mine = w.attacks.filter((a) => a.attacker === me.id);
    if (mine.length >= WAR_ATTACKS && !mine.some((a) => a.target === b.target)) return fail('You have used both war attacks');
    const d = await env.DB.prepare('SELECT * FROM players WHERE id = ? AND clan = ?').bind(String(b.target), w.enemy.id).first();
    if (!d || !d.base) return fail('Not an enemy base');
    const base = toBattleBase(P(d.base) || [], { sun: 0, aether: 0 }, P(d.garrison) || {}, Math.max(1, d.keep_lvl));
    const id = rid(14), seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
    await env.DB.prepare('INSERT INTO matches (id, attacker, defender, base, seed, created, war) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, me.id, d.id, JSON.stringify(base), seed, now(), w.id).run();
    return json({ match: id, seed, base, opponent: pub(d) });
  },
};

async function leaveClan(env, me) {
  const c = await clanInfo(env, me.clan);
  await env.DB.prepare('UPDATE players SET clan = NULL WHERE id = ?').bind(me.id).run();
  if (!c) return;
  const next = await env.DB.prepare('SELECT id FROM players WHERE clan = ? ORDER BY trophies DESC LIMIT 1').bind(c.id).first();
  if (!next) { await env.DB.batch([env.DB.prepare('DELETE FROM clans WHERE id = ?').bind(c.id), env.DB.prepare('DELETE FROM chat WHERE clan = ?').bind(c.id), env.DB.prepare('DELETE FROM war_queue WHERE clan = ?').bind(c.id)]); return; }
  const stmts = [env.DB.prepare('INSERT INTO chat (clan, player, name, text, created) VALUES (?, ?, ?, ?, ?)').bind(c.id, '', '', `${me.name} left.`, now())];
  if (c.leader === me.id) stmts.push(env.DB.prepare('UPDATE clans SET leader = ? WHERE id = ?').bind(next.id, c.id));
  await env.DB.batch(stmts);
}

async function warState(env, me) {
  const c = await clanInfo(env, me.clan);
  if (!c) return null;
  const searching = !!(await env.DB.prepare('SELECT 1 FROM war_queue WHERE clan = ?').bind(c.id).first());
  if (!c.war) return { searching };
  const w = await env.DB.prepare('SELECT * FROM wars WHERE id = ?').bind(c.war).first();
  if (!w) return { searching };
  const enemyId = w.clan_a === c.id ? w.clan_b : w.clan_a;
  const enemy = await clanInfo(env, enemyId);
  const attacks = (await env.DB.prepare('SELECT attacker, target, clan, stars, pct FROM war_attacks WHERE war = ?').bind(w.id).all()).results;
  const ours = attacks.filter((a) => a.clan === c.id), theirs = attacks.filter((a) => a.clan !== c.id);
  const best = (list) => { const m = new Map(); for (const a of list) m.set(a.target, Math.max(m.get(a.target) || 0, a.stars)); return [...m.values()].reduce((x, y) => x + y, 0); };
  const live = now() < w.ends;
  const targets = live ? (await env.DB.prepare('SELECT id, name, trophies, core FROM players WHERE clan = ? ORDER BY trophies DESC').bind(enemyId).all()).results : [];
  const out = { id: w.id, live, ends: w.ends, enemy: { id: enemyId, name: enemy?.name || 'Lost clan', emblem: enemy?.emblem || 0, color: enemy?.color || 0 }, stars: best(ours), enemyStars: best(theirs), attacks: ours, targets: targets.map((t) => ({ ...t, stars: Math.max(0, ...ours.filter((a) => a.target === t.id).map((a) => a.stars)) })), searching };
  if (!live && !w.done) {
    await env.DB.batch([env.DB.prepare('UPDATE wars SET done = 1 WHERE id = ?').bind(w.id), env.DB.prepare('UPDATE clans SET war = NULL WHERE war = ? AND id IN (?, ?)').bind(w.id, w.clan_a, w.clan_b)]);
  }
  return out;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: H });
    const url = new URL(req.url);
    if (url.pathname === '/' || url.pathname === '/api') return json({ game: 'Aeon Siege', ok: true });
    if (url.pathname === '/privacy') return new Response(PRIVACY, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    const fn = routes[req.method + ' ' + url.pathname];
    if (!fn) return fail('Not found', 404);
    let body = {};
    if (req.method === 'POST' || req.method === 'PUT') { try { body = await req.json(); } catch { body = {}; } }
    try {
      if (req.method + ' ' + url.pathname === 'POST /api/register') return await fn(req, env, body);
      const me = await auth(req, env);
      if (!me) return fail('Sign-in expired', 401);
      return await fn(req, env, body, me, url);
    } catch (e) {
      return fail('Server error: ' + (e && e.message), 500);
    }
  },
};

