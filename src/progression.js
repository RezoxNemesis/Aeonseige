// Daily quests, achievements, a free season track, weekly league rewards and shields.
import { league, LEAGUES } from './data.js';
import { S, save, gain } from './state.js';

const DAY = 86400000;
const QUEST_POOL = [
  { id: 'win', text: 'Win {n} battles', n: [2, 3, 4], xp: 40, reward: [300, 'sun'] },
  { id: 'stars', text: 'Earn {n} stars', n: [4, 6, 9], xp: 40, reward: [300, 'aether'] },
  { id: 'defences', text: 'Destroy {n} defences', n: [8, 15, 25], xp: 35, reward: [5, 'shard'] },
  { id: 'collect', text: 'Collect {n} resources', n: [2000, 5000, 12000], xp: 25, reward: [3, 'shard'] },
  { id: 'train', text: 'Summon {n} troops', n: [20, 40, 70], xp: 25, reward: [250, 'sun'] },
  { id: 'power', text: 'Cast {n} Chrono Powers', n: [2, 4, 6], xp: 35, reward: [300, 'aether'] },
  { id: 'upgrade', text: 'Start {n} upgrades', n: [1, 2, 3], xp: 30, reward: [4, 'shard'] },
  { id: 'ability', text: 'Use {n} hero abilities', n: [1, 2, 3], xp: 35, reward: [5, 'shard'] },
  { id: 'replay', text: 'Watch {n} battles on the Timeline', n: [1, 2, 3], xp: 20, reward: [200, 'aether'] },
  { id: 'cores', text: 'Destroy {n} Aeon Cores', n: [1, 2, 3], xp: 40, reward: [400, 'sun'] },
];
export const ACHIEVEMENTS = [
  { id: 'wins', name: 'Conqueror', text: 'Win battles', tiers: [10, 50, 200], reward: [20, 50, 150] },
  { id: 'story', name: 'The Shattered Path', text: 'Stars in the story', tiers: [15, 50, 96], reward: [30, 80, 250] },
  { id: 'destroyed', name: 'Wrecker', text: 'Destroy buildings', tiers: [200, 2000, 10000], reward: [20, 60, 200] },
  { id: 'cores', name: 'Core Breaker', text: 'Destroy Aeon Cores', tiers: [10, 75, 300], reward: [20, 60, 200] },
  { id: 'defended', name: 'Unbroken', text: 'Defend against raids', tiers: [3, 20, 75], reward: [20, 50, 150] },
  { id: 'echoes', name: 'Echo of Time', text: 'Use Time Echo', tiers: [1, 10, 40], reward: [20, 50, 120] },
  { id: 'photos', name: 'Chronicler', text: 'Take photos', tiers: [1, 15, 60], reward: [10, 30, 80] },
  { id: 'abilities', name: 'Legend', text: 'Use hero abilities', tiers: [10, 100, 400], reward: [20, 60, 200] },
  { id: 'trophies', name: 'Climber', text: 'Reach trophies', tiers: [500, 1400, 2800], reward: [30, 100, 300], max: true },
  { id: 'core', name: 'Architect', text: 'Upgrade the Aeon Core', tiers: [4, 7, 10], reward: [30, 100, 300], max: true },
];
// season: 28 days, 30 tiers of free rewards
export const SEASON_DAYS = 28;
export const SEASON_TIERS = Array.from({ length: 30 }, (_, i) => ({
  xp: 100 + i * 15,
  reward: i % 5 === 4 ? [20 + i * 2, 'shard'] : i % 2 ? [500 + i * 300, 'aether'] : [500 + i * 300, 'sun'],
}));

function ensure() {
  const d = S();
  d.prog = d.prog || { stats: {}, ach: {}, quests: null, questDay: 0, season: null, week: 0, shield: 0 };
  const p = d.prog;
  const day = Math.floor(Date.now() / DAY);
  if (p.questDay !== day || !p.quests) {
    p.questDay = day;
    // three new quests a day, picked by the day number so they feel fixed for that day
    const pool = [...QUEST_POOL];
    p.quests = [];
    for (let k = 0; k < 3; k++) {
      const q = pool.splice((day * 7 + k * 13) % pool.length, 1)[0];
      const lvl = Math.min(2, Math.floor((d.trophies || 0) / 700));
      p.quests.push({ id: q.id, need: q.n[lvl], have: 0, done: false, claimed: false });
    }
  }
  const sNo = Math.floor(Date.now() / (DAY * SEASON_DAYS));
  if (!p.season || p.season.no !== sNo) p.season = { no: sNo, xp: 0, claimed: [] };
  return p;
}

// something happened: count it everywhere it matters
export function track(kind, n = 1) {
  const p = ensure();
  p.stats[kind] = (p.stats[kind] || 0) + n;
  for (const q of p.quests) if (q.id === kind && !q.done) { q.have = Math.min(q.need, q.have + n); if (q.have >= q.need) q.done = true; }
  return p;
}
export function quests() { const p = ensure(); return p.quests.map((q) => ({ ...q, def: QUEST_POOL.find((x) => x.id === q.id) })); }
export function claimQuest(i) {
  const p = ensure(), q = p.quests[i];
  if (!q || !q.done || q.claimed) return false;
  q.claimed = true;
  const def = QUEST_POOL.find((x) => x.id === q.id);
  grant(def.reward);
  p.season.xp += def.xp;
  save();
  return true;
}
function grant([n, k]) { if (k === 'shard') S().res.shard += n; else gain(k, n); }

export function achievementState(a) {
  const p = ensure(), d = S();
  let have = a.max ? (a.id === 'trophies' ? d.trophies : a.id === 'core' ? (d.base.find((b) => b.type === 'core')?.lvl || 1) : 0)
    : a.id === 'story' ? Object.values(d.campaign).reduce((x, y) => x + y, 0) : p.stats[a.id] || 0;
  const got = p.ach[a.id] || 0; // tiers claimed
  return { have, got, next: a.tiers[got], reward: a.reward[got], ready: got < a.tiers.length && have >= a.tiers[got] };
}
export function claimAchievement(a) {
  const st = achievementState(a);
  if (!st.ready) return false;
  S().res.shard += st.reward;
  ensure().ach[a.id] = st.got + 1;
  save();
  return true;
}

export function season() {
  const p = ensure();
  let xp = p.season.xp, tier = 0;
  while (tier < SEASON_TIERS.length && xp >= SEASON_TIERS[tier].xp) { xp -= SEASON_TIERS[tier].xp; tier++; }
  const ends = (p.season.no + 1) * DAY * SEASON_DAYS;
  return { tier, into: xp, need: SEASON_TIERS[tier]?.xp || 0, claimed: p.season.claimed, ends };
}
export function addSeasonXp(n) { ensure().season.xp += n; }
export function claimSeason(i) {
  const p = ensure(), st = season();
  if (i >= st.tier || p.season.claimed.includes(i)) return false;
  p.season.claimed.push(i);
  grant(SEASON_TIERS[i].reward);
  save();
  return true;
}

// weekly league reward, based on the league you hold when the week turns
export function weeklyLeague() {
  const p = ensure(), d = S();
  const week = Math.floor(Date.now() / (DAY * 7));
  if (!p.week) { p.week = week; return null; }
  if (week === p.week) return null;
  p.week = week;
  const lg = league(d.trophies);
  const shards = [5, 15, 30, 60, 100, 160, 250][lg.index];
  d.res.shard += shards;
  save();
  return { league: lg.name, shards };
}

// shields: after a heavy raid nobody can attack you for a while
export function shieldLeft() { return Math.max(0, (ensure().shield || 0) - Date.now()); }
export function giveShield(stars) { const p = ensure(); const h = stars >= 3 ? 8 : stars === 2 ? 4 : 0; if (h) p.shield = Math.max(p.shield || 0, Date.now() + h * 3600000); return h; }
export function attentionCount() {
  const p = ensure();
  return p.quests.filter((q) => q.done && !q.claimed).length + ACHIEVEMENTS.filter((a) => achievementState(a).ready).length + (season().tier - p.season.claimed.length > 0 ? 1 : 0);
}
export { LEAGUES };
