// Online play: anonymous account, cloud save, real-player attacks, raids, clans, chat, donations, wars.
// Everything is optional: with no account (or no network) the game plays fully offline.
import * as St from './state.js';
import { POWER_SLOTS } from './data.js';

export const SERVER = (typeof localStorage !== 'undefined' && localStorage.getItem('aeon-server')) || 'https://aeon-siege.prakasharuntandon634.workers.dev';
const KEY = 'aeon-online-v1';
let acct = null;
try { acct = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { acct = null; }

export const account = () => acct;
export const isOn = () => !!acct;

export async function call(method, path, body, timeout = 12000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(SERVER + path, {
      method, signal: ctl.signal,
      headers: { 'content-type': 'application/json', ...(acct ? { authorization: `Bearer ${acct.id}.${acct.token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && acct) { acct = null; localStorage.removeItem(KEY); }
    if (!r.ok || j.error) throw new Error(j.error || 'Server error ' + r.status);
    return j;
  } catch (e) {
    if (e.name === 'AbortError' || e instanceof TypeError) throw new Error('No connection to the Aeon. Check your internet.');
    throw e;
  } finally { clearTimeout(t); }
}

export async function register(name, trophies) {
  const r = await call('POST', '/api/register', { name, trophies });
  acct = { id: r.id, token: r.token, since: Date.now() };
  localStorage.setItem(KEY, JSON.stringify(acct));
  return acct;
}
export async function deleteAccount() { await call('DELETE', '/api/account'); acct = null; localStorage.removeItem(KEY); }

// what other players attack, plus what the server checks an attacking army against
export function profile() {
  const d = St.S();
  const core = St.coreLevel();
  return {
    name: d.name,
    save: d,
    base: d.base.filter((b) => b.lvl > 0).map(({ type, lvl, x, z }) => ({ type, lvl, x, z })),
    garrison: d.keep,
    keepLvl: St.keepLevel(),
    loot: { sun: Math.floor(d.res.sun), aether: Math.floor(d.res.aether) },
    core,
    caps: { levels: { ...d.levels }, powerLevels: { ...d.powerLevels }, powerSlots: POWER_SLOTS[core - 1], heroes: St.heroes(), space: St.housing(), keepRoom: St.keepRoom() },
  };
}
let lastSync = 0, syncing = false;
export async function sync(force = false) {
  if (!acct || syncing || (!force && Date.now() - lastSync < 20000)) return null;
  syncing = true;
  try { const r = await call('PUT', '/api/save', profile()); lastSync = Date.now(); return r; } finally { syncing = false; }
}
export const restore = () => call('GET', '/api/save');
export const me = () => call('GET', '/api/me');
export const match = () => call('POST', '/api/match', {});
export const revenge = (id) => call('POST', '/api/revenge', { id });
export const attack = (matchId, army, inputs) => call('POST', '/api/attack', { match: matchId, army, inputs }, 30000);
export const raids = () => call('GET', '/api/raids');
export const ackRaids = (upTo) => call('POST', '/api/raids/ack', { upTo });
export const leaderboard = () => call('GET', '/api/leaderboard');
export const clans = (q = '') => call('GET', '/api/clans?q=' + encodeURIComponent(q));
export const clan = (since = 0) => call('GET', '/api/clan?since=' + since);
export const createClan = (name, emblem, color) => call('POST', '/api/clan/create', { name, emblem, color });
export const joinClan = (id) => call('POST', '/api/clan/join', { id });
export const leaveClan = () => call('POST', '/api/clan/leave', {});
export const chat = (text) => call('POST', '/api/clan/chat', { text });
export const request = (want) => call('POST', '/api/clan/request', { want });
export const donate = (id, type) => call('POST', '/api/clan/donate', { id, type });
export const claim = () => call('POST', '/api/clan/claim', {});
export const warSearch = () => call('POST', '/api/war/search', {});
export const warAttack = (target) => call('POST', '/api/war/attack', { target });
