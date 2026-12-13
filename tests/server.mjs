// Online server tests: run `npx wrangler dev --local` then `node tests/server.mjs [url]`
import { generateBase, generateGarrison, toBattleBase } from '../src/layout.js';
import { aiArmy, aiPlan } from '../src/content.js';
import { createBattle, applyInput, step } from '../src/sim.js';

const URL0 = process.argv[2] || 'http://localhost:8787';
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
async function api(tok, method, path, body) {
  const r = await fetch(URL0 + path, { method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json()) };
}
const caps = { levels: Object.fromEntries(['sentinel', 'archer', 'raider', 'sapper', 'colossus', 'skyray', 'mender', 'phantom', 'weaver', 'ram', 'aegis', 'hawk'].map((t) => [t, 8])), powerLevels: { starfall: 5, haste: 5, renewal: 5, stasis: 5, rewind: 5, gravity: 5, echo: 5, fastfwd: 5 }, powerSlots: 10, heroes: { kairo: 10, valka: 10, gear: 10 }, space: 400, keepRoom: 35 };
async function player(name, lvl, seed) {
  const r = await api(null, 'POST', '/api/register', { name });
  ok(r.id && r.token, 'register ' + name);
  const tok = r.id + '.' + r.token;
  const base = generateBase(lvl, seed);
  const s = await api(tok, 'PUT', '/api/save', { save: { name, hello: 1 }, base, garrison: generateGarrison(lvl, seed), keepLvl: 3, loot: { sun: 100000, aether: 80000 }, caps, core: lvl, name });
  ok(s.ok, 'save ' + name);
  return { tok, id: r.id, name };
}
function play(base, seed, strength, s0 = 9) {
  const army = aiArmy(strength);
  const s = createBattle(base, army, seed);
  const inputs = aiPlan(s, s0);
  return { army, inputs };
}

const A = await player('Asha', 6, 11), B = await player('Bron', 6, 22), C = await player('Cyra', 7, 33), D = await player('Dex', 5, 44);
ok((await api('bad.token', 'GET', '/api/me')).status === 401, 'bad token is refused');
const me = await api(A.tok, 'GET', '/api/me');
ok(me.name === 'Asha' && me.hasSave, 'me works');
ok((await api(A.tok, 'GET', '/api/save')).save.hello === 1, 'cloud save restores');

// a verified attack
const m = await api(A.tok, 'POST', '/api/match', {});
ok(m.match && m.base && m.opponent && m.opponent.id !== A.id, 'match finds another player');
const { army, inputs } = play(m.base, m.seed, 7);
const local = createBattle(m.base, army, m.seed); let k = 0;
while (!local.ended && local.tick < 7200) { while (k < inputs.length && inputs[k].tick <= local.tick) applyInput(local, inputs[k++]); step(local); local.events.length = 0; }
const res = await api(A.tok, 'POST', '/api/attack', { match: m.match, army, inputs });
ok(res.stars === local.result.stars && res.pct === local.result.pct, `server result matches the game (${res.stars}* ${res.pct}% vs ${local.result.stars}* ${local.result.pct}%)`);
ok((await api(A.tok, 'POST', '/api/attack', { match: m.match, army, inputs })).error, 'a match cannot be submitted twice');
// cheating: a bigger army than owned
const m2 = await api(A.tok, 'POST', '/api/match', {});
const cheat = await api(A.tok, 'POST', '/api/attack', { match: m2.match, army: { troops: { colossus: 500 }, powers: {}, levels: {}, powerLevels: {}, heroes: {}, keep: {} }, inputs: [] });
ok(cheat.error, 'an oversized army is refused: ' + cheat.error);
const cheat2 = await api(A.tok, 'POST', '/api/attack', { match: m2.match, army: { troops: { sentinel: 5 }, powers: {}, levels: { sentinel: 9 }, powerLevels: {}, heroes: {}, keep: {} }, inputs: [] });
ok(cheat2.error, 'a troop level above the lab is refused');
// faked result fields are ignored: inputs that deploy nothing give 0 stars
const m3 = await api(A.tok, 'POST', '/api/match', {});
const none = await api(A.tok, 'POST', '/api/attack', { match: m3.match, army, inputs: [], stars: 3, pct: 100 });
ok(none.stars === 0 && none.pct === 0, 'a client cannot claim stars it did not earn');
// the defender sees the raid with a replay
const def = [B, C, D].find((p) => p.id === m.opponent.id);
const raids = await api(def.tok, 'GET', '/api/raids');
ok(raids.raids.length >= 1 && raids.raids[0].inputs.length === inputs.length && raids.raids[0].name === 'Asha', 'defender receives the raid and replay');
ok((await api(def.tok, 'POST', '/api/raids/ack', { upTo: raids.raids.at(-1).id })).ok, 'raids ack');
ok((await api(def.tok, 'GET', '/api/raids')).raids.length === 0, 'acked raids are gone');
const rev = await api(def.tok, 'POST', '/api/revenge', { id: A.id });
ok(rev.match || rev.error, 'revenge answers');

// clans
const cA = await api(A.tok, 'POST', '/api/clan/create', { name: 'Sunwardens', emblem: 2, color: 1 });
ok(cA.id, 'clan created');
ok((await api(B.tok, 'POST', '/api/clan/create', { name: 'Sunwardens' })).error, 'duplicate clan name refused');
ok((await api(B.tok, 'POST', '/api/clan/join', { id: cA.id })).name === 'Sunwardens', 'join clan');
const cC = await api(C.tok, 'POST', '/api/clan/create', { name: 'Frostbound', emblem: 4, color: 3 });
ok((await api(D.tok, 'POST', '/api/clan/join', { id: cC.id })).id, 'join second clan');
ok((await api(B.tok, 'POST', '/api/clan/chat', { text: 'hello <b>clan</b>' })).ok, 'chat');
const clan = await api(A.tok, 'GET', '/api/clan');
ok(clan.members.length === 2 && clan.chat.some((c) => c.text === 'hello bclan/b'), 'clan view with members and cleaned chat');
ok((await api(A.tok, 'GET', '/api/clans?q=frost')).clans[0].name === 'Frostbound', 'clan search');
ok((await api(B.tok, 'POST', '/api/clan/request', { want: 10 })).ok, 'troop request');
ok((await api(B.tok, 'POST', '/api/clan/request', { want: 10 })).error, 'request cooldown');
const rq = (await api(A.tok, 'GET', '/api/clan')).requests[0];
ok((await api(A.tok, 'POST', '/api/clan/donate', { id: rq.id, type: 'archer' })).got.archer === 1, 'donate');
ok((await api(B.tok, 'POST', '/api/clan/donate', { id: rq.id, type: 'archer' })).error, 'cannot donate to yourself');
ok((await api(B.tok, 'POST', '/api/clan/claim', {})).troops.archer === 1, 'claim donated troops');
ok(Object.keys((await api(B.tok, 'POST', '/api/clan/claim', {})).troops).length === 0, 'claim only once');

// war
ok((await api(B.tok, 'POST', '/api/war/search', {})).error, 'only the leader starts a war');
ok((await api(A.tok, 'POST', '/api/war/search', {})).searching, 'clan A searches');
const w = await api(C.tok, 'POST', '/api/war/search', {});
ok(w.war, 'clan C is matched into a war');
const ws = (await api(A.tok, 'GET', '/api/clan')).war;
ok(ws.live && ws.enemy.name === 'Frostbound' && ws.targets.length === 2, 'war state lists enemy bases');
const wm = await api(A.tok, 'POST', '/api/war/attack', { target: ws.targets[0].id });
ok(wm.match, 'war attack starts');
const p2 = play(wm.base, wm.seed, 9, 4);
const wr = await api(A.tok, 'POST', '/api/attack', { match: wm.match, army: p2.army, inputs: p2.inputs });
ok(wr.war && Number.isFinite(wr.stars), 'war attack verified: ' + wr.stars + '*');
ok((await api(A.tok, 'GET', '/api/clan')).war.stars === wr.stars, 'war stars counted');

const lb = await api(A.tok, 'GET', '/api/leaderboard');
ok(lb.top.length >= 4 && lb.rank >= 1 && lb.clans.length >= 2, 'leaderboards');
ok((await api(D.tok, 'DELETE', '/api/account')).ok, 'delete account');
ok((await api(D.tok, 'GET', '/api/me')).status === 401, 'deleted account is gone');
for (const p of [A, B, C]) await api(p.tok, 'DELETE', '/api/account');
console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
