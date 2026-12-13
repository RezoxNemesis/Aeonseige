// Online screens and hooks, installed onto Game.prototype (like fourd.js).
import * as THREE from '../vendor/three.js';
import * as St from './state.js';
import * as Net from './online.js';
import * as Prog from './progression.js';
import { TROOPS, trophyGain } from './data.js';
import { CLAN_COLORS } from './models.js';
import { findRival } from './content.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hex = (i) => '#' + new THREE.Color(CLAN_COLORS[(i | 0) % CLAN_COLORS.length]).getHexString();
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };

export function installNet(G, EMBLEMS) {
  // ---------------------------------------------------------------- background loop
  G.netStart = function () {
    if (!Net.isOn()) return;
    this.netTick(true);
    clearInterval(this._netT);
    this._netT = setInterval(() => this.netTick(), 45000);
  };
  G.netTick = async function (first) {
    if (!Net.isOn() || this.mode !== 'home') return;
    try {
      if (first) { const m = await Net.me(); this.data.trophies = m.trophies; this.netClan = m.clan; if (m.clan) this.data.clan = { name: m.clan.name, emblem: m.clan.emblem, color: m.clan.color, online: m.clan.id }; else if (this.data.clan?.online) this.data.clan = null; }
      await Net.sync(first);
      await this.netRaids();
      if (this.netClan && St.keepLevel()) {
        const c = await Net.claim();
        const room = St.keepRoom(); let used = Object.entries(this.data.keep).reduce((a, [k, n]) => a + TROOPS[k].space * n, 0), got = 0;
        for (const [k, n] of Object.entries(c.troops || {})) for (let i = 0; i < n && used + TROOPS[k].space <= room; i++) { this.data.keep[k] = (this.data.keep[k] || 0) + 1; used += TROOPS[k].space; got++; }
        if (got) { St.save(); this.toast(`Your clan sent ${got} troops to the Keep!`, 'good'); this.audio.horn(); }
      }
      this.netOk = true;
    } catch (e) { this.netOk = false; }
    this.refreshHud?.(true);
  };
  // real raids on your base, replayable from the defence log
  G.netRaids = async function () {
    const r = await Net.raids();
    const d = this.data;
    if (!r.raids.length) { d.trophies = r.trophies; return; }
    for (const x of r.raids) {
      const lost = { sun: Math.min(Math.floor(d.res.sun), x.lost.sun), aether: Math.min(Math.floor(d.res.aether), x.lost.aether) };
      d.res.sun -= lost.sun; d.res.aether -= lost.aether;
      d.log.unshift({ when: x.when, name: x.name, clan: x.clan, emblem: 0, color: 0, stars: x.stars, pct: x.pct, lost, tro: x.tro, seen: false, base: x.base, army: x.army, seed: x.seed, inputs: x.inputs, online: x.attacker });
      if (x.stars) Prog.giveShield(x.stars); else Prog.track('defended');
    }
    d.log = d.log.slice(0, 15);
    d.trophies = r.trophies;
    St.save();
    await Net.ackRaids(r.raids.at(-1).id);
    const last = r.raids.at(-1);
    this.toast(last.stars ? `${last.name} raided your citadel! Watch it in the Defence Log.` : `Your defences drove off ${last.name}!`, last.stars ? 'err' : 'good');
    Net.sync(true).catch(() => {});
  };

  // ---------------------------------------------------------------- attacks
  G.netMatch = async function () {
    this.toast('Searching the Aeon for a rival…', '');
    let m;
    try { await Net.sync(true); m = await Net.match(); } catch (e) { return this.toast(e.message, 'err'); }
    if (m.none) {
      this.toast('No real players are free right now, so here is a training rival.', '');
      const r = findRival(St.coreLevel(), this.data.trophies, (Math.random() * 1e9) >>> 0);
      return this.startBattle({ kind: 'rival', buildings: r.buildings, loot: r.loot, title: r.name, sub: `${r.clan} · training rival`, emblem: r.emblem, color: r.color, rival: r });
    }
    const o = m.opponent;
    this.startBattle({ kind: 'online', match: m.match, seed: m.seed, buildings: m.base.buildings, loot: m.base.loot, garrison: m.base.garrison, garrisonLvl: m.base.garrisonLvl, title: o.name, sub: `${o.clanName || 'No clan'} · ${o.trophies} trophies · real player`, emblem: o.emblem || 0, color: o.color || 0, opp: o });
  };
  G.netRevenge = async function (l) {
    try {
      await Net.sync(true);
      const m = await Net.revenge(l.online);
      this.startBattle({ kind: 'online', match: m.match, seed: m.seed, buildings: m.base.buildings, loot: m.base.loot, garrison: m.base.garrison, garrisonLvl: m.base.garrisonLvl, title: m.opponent.name, sub: 'Revenge!', emblem: 0, color: 0, opp: m.opponent });
    } catch (e) { this.toast(e.message, 'err'); }
  };
  // called by endBattle: trophies are estimated now and corrected by the server's verified result
  G.netSubmit = function (o, r, tro) {
    Net.attack(o.match, this.rec.army, this.rec.inputs).then((v) => {
      if (v.war) { this.toast(`War attack recorded: ${v.stars} star${v.stars === 1 ? '' : 's'}`, 'good'); return; }
      const diff = v.tro - tro;
      if (diff) { this.data.trophies = Math.max(0, this.data.trophies + diff); St.save(); this.refreshHud(true); }
      if (v.stars !== r.stars) this.toast('The server re-ran your battle and corrected the result.', 'err');
    }).catch((e) => this.toast('Result not sent: ' + e.message, 'err'));
  };
  G.netTrophies = (o, stars, mine) => (o.kind === 'online' ? trophyGain(stars, mine, o.opp?.trophies ?? mine) : 0);

  // ---------------------------------------------------------------- settings: online section
  G.onlineSettings = function () {
    const a = Net.account();
    return a
      ? `<span>Online</span><div><span class="sub" style="display:inline">${this.netOk === false ? 'Offline right now' : 'Connected'} · id ${a.id}</span><div class="btns" style="justify-content:flex-start;margin-top:6px"><button class="pillbtn" id="oSync">Save to cloud</button><button class="pillbtn" id="oRestore">Restore from cloud</button><button class="pillbtn" id="oDel" style="color:#ff8a7a">Delete online account</button></div></div>`
      : `<span>Online</span><div><button class="pillbtn gold" id="oGo">Play online</button><span class="sub" style="display:block;margin-top:4px">Real rivals, clans, chat and wars. Free, no email needed.</span></div>`;
  };
  G.bindOnlineSettings = function () {
    const again = () => this.settingsModal();
    if ($('oGo')) $('oGo').onclick = async () => {
      try { if (/^Chronarch$/i.test(this.data.name)) { this.data.name = 'Chronarch ' + Math.floor(1000 + Math.random() * 9000); St.save(); } await Net.register(this.data.name, this.data.trophies); await Net.sync(true); this.toast('You are online! Rivals can now find your citadel.', 'good'); this.netStart(); again(); }
      catch (e) { this.toast(e.message, 'err'); }
    };
    if ($('oSync')) $('oSync').onclick = async () => { try { await Net.sync(true); this.toast('Saved to the cloud', 'good'); } catch (e) { this.toast(e.message, 'err'); } };
    if ($('oRestore')) $('oRestore').onclick = async () => {
      try {
        const r = await Net.restore();
        if (!r.save || !r.save.base) return this.toast('No cloud save yet', 'err');
        localStorage.setItem('aeon-siege-save-v1', JSON.stringify({ ...r.save, trophies: r.trophies }));
        location.reload();
      } catch (e) { this.toast(e.message, 'err'); }
    };
    if ($('oDel')) $('oDel').onclick = async () => {
      const el = $('oDel');
      if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to delete for good'; return; }
      try { await Net.deleteAccount(); clearInterval(this._netT); if (this.data.clan?.online) this.data.clan = null; St.save(); this.toast('Online account deleted. Your game on this device stays.', 'good'); again(); } catch (e) { this.toast(e.message, 'err'); }
    };
  };

  // ---------------------------------------------------------------- leaderboard
  G.netLeaderboard = async function (el) {
    try {
      const lb = await Net.leaderboard();
      const me = Net.account().id;
      el.innerHTML = `<p class="sub">You are #${lb.rank} of ${lb.total} Chronarchs.</p><div class="rowlist lb">${lb.top.map((r, i) => `<div class="row ${r.id === me ? 'me' : ''}"><span class="rank">${i + 1}</span><div class="grow"><b>${esc(r.name)}</b><small>${esc(r.clan || '')}</small></div><span>🏆 ${r.trophies}</span></div>`).join('')}</div>
        <h3 style="font-family:Cinzel;margin:16px 0 6px">Clans</h3><div class="rowlist lb">${lb.clans.map((c, i) => `<div class="row"><span class="rank">${i + 1}</span><div class="emblem" style="width:32px;height:36px;font-size:16px;background:linear-gradient(180deg,${hex(c.color)},#111)">${EMBLEMS[c.emblem % EMBLEMS.length]}</div><div class="grow"><b>${esc(c.name)}</b><small>${c.members} members</small></div><span>🏆 ${c.trophies}</span></div>`).join('')}</div>`;
    } catch (e) { el.innerHTML = `<p class="sub">${esc(e.message)}</p>`; }
  };

  // ---------------------------------------------------------------- clan hall
  G.clanHall = async function (tab = 'chat') {
    clearInterval(this._chatT);
    let c;
    try { c = await Net.clan(); } catch (e) { return this.toast(e.message, 'err'); }
    if (!c.clan) return this.clanBrowse();
    this.netClan = c.clan;
    this.data.clan = { name: c.clan.name, emblem: c.clan.emblem, color: c.clan.color, online: c.clan.id };
    St.save();
    const me = Net.account().id, leader = c.clan.leader === me;
    const tabs = ['chat', 'members', 'requests', 'war'].map((t) => `<button class="${t === tab ? 'on' : ''}" data-tab="${t}">${{ chat: 'Chat', members: 'Members', requests: 'Donations', war: 'Clan War' }[t]}</button>`).join('');
    let body = '';
    if (tab === 'chat') {
      body = `<div class="chat" id="chatLog">${c.chat.map((m) => (m.player ? `<div class="msg ${m.player === me ? 'mine' : ''}"><b>${esc(m.name)}</b><span>${esc(m.text)}</span><small>${ago(m.created)}</small></div>` : `<div class="sys">${esc(m.text)}</div>`)).join('')}</div>
        <div class="chatin"><input id="chatTx" maxlength="200" placeholder="Say something to your clan"><button class="pillbtn gold" id="chatGo">Send</button></div>`;
    } else if (tab === 'members') {
      body = `<div class="rowlist">${c.members.map((m, i) => `<div class="row ${m.id === me ? 'me' : ''}"><span class="rank">${i + 1}</span><div class="grow"><b>${esc(m.name)}${m.id === c.clan.leader ? ' ♛' : ''}</b><small>Core ${m.core}</small></div><span>🏆 ${m.trophies}</span></div>`).join('')}</div>
        <div class="btns" style="justify-content:flex-start"><button class="pillbtn" id="cLeave" style="color:#ff8a7a">Leave clan</button></div>`;
    } else if (tab === 'requests') {
      const have = Object.entries(this.data.army.troops).filter(([, n]) => n > 0);
      body = `<div class="btns" style="justify-content:flex-start;margin:0 0 10px"><button class="pillbtn gold" id="cAsk" ${St.keepLevel() ? '' : 'disabled'}>Ask for troops</button><span class="sub">${St.keepLevel() ? 'Clanmates fill your Clan Keep.' : 'Build a Clan Keep to receive troops.'}</span></div>
        <div class="rowlist">${c.requests.length ? c.requests.map((r) => { const used = Object.entries(r.got).reduce((a, [k, n]) => a + TROOPS[k].space * n, 0); return `<div class="row"><div class="grow"><b>${esc(r.name)}</b><small>${used}/${r.want} room filled · ${ago(r.created)}</small><div class="capbar"><em style="width:${(used / r.want) * 100}%"></em></div></div>${r.player === me ? '<span class="sub">yours</span>' : have.map(([k]) => `<button class="qi don" data-req="${r.id}" data-t="${k}" title="${TROOPS[k].name}"><img src="${this.thumbs['t_' + k]}"></button>`).join('') || '<span class="sub">no troops to give</span>'}</div>`; }).join('') : '<p class="desc">No open requests.</p>'}</div>`;
    } else {
      const w = c.war;
      if (!w || !w.id || !w.live) {
        body = `<p class="desc">${w?.id && !w.live ? `Last war: ${w.stars} ★ against ${w.enemy.name}'s ${w.enemyStars} ★. ${w.stars > w.enemyStars ? 'Victory!' : w.stars === w.enemyStars ? 'A draw.' : 'Defeat.'}<br>` : ''}Clan wars last 24 hours. Every member gets two attacks on the enemy clan's bases; the clan with more stars wins.</p>
          ${w?.searching ? '<p class="sub">Searching for an enemy clan…</p>' : leader ? '<button class="pillbtn gold" id="wGo">Start a war</button>' : '<p class="sub">Your leader can start a war.</p>'}`;
      } else {
        const used = w.attacks.filter((a) => a.attacker === me).length;
        body = `<div class="warhead"><div><b>${esc(c.clan.name)}</b><span class="big">${w.stars} ★</span></div><div class="vs">vs<small>${Math.max(0, Math.round((w.ends - Date.now()) / 3600e3))}h left</small></div><div><b>${esc(w.enemy.name)}</b><span class="big">${w.enemyStars} ★</span></div></div>
          <p class="sub">Your attacks: ${used}/2</p><div class="rowlist">${w.targets.map((t, i) => `<div class="row"><span class="rank">${i + 1}</span><div class="grow"><b>${esc(t.name)}</b><small>Core ${t.core} · 🏆 ${t.trophies}</small></div><span class="ministars">${'★'.repeat(t.stars)}${'☆'.repeat(3 - t.stars)}</span><button class="pillbtn gold" data-war="${t.id}">Attack</button></div>`).join('')}</div>`;
      }
    }
    this.modal(`${EMBLEMS[c.clan.emblem % EMBLEMS.length]} ${esc(c.clan.name)}`, `<div class="seg tabs" style="margin-bottom:12px">${tabs}</div>${body}`);
    this.modalKind = 'clan';
    $('mBody').querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => this.clanHall(b.dataset.tab)));
    if (tab === 'chat') {
      const log = $('chatLog'); log.scrollTop = log.scrollHeight;
      const send = async () => { const t = $('chatTx').value.trim(); if (!t) return; $('chatTx').value = ''; try { await Net.chat(t); this.clanHall('chat'); } catch (e) { this.toast(e.message, 'err'); } };
      $('chatGo').onclick = send; $('chatTx').onkeydown = (e) => { if (e.key === 'Enter') send(); };
      this._chatT = setInterval(() => { if (this.modalKind !== 'clan' || document.activeElement === $('chatTx') && $('chatTx').value) return; if (!$('chatLog')) return clearInterval(this._chatT); this.clanHall('chat'); }, 8000);
    }
    if ($('cLeave')) $('cLeave').onclick = async () => { try { await Net.leaveClan(); this.data.clan = null; this.netClan = null; St.save(); this.closeModal(); this.rebuildHome(); this.toast('You left the clan', ''); } catch (e) { this.toast(e.message, 'err'); } };
    if ($('cAsk')) $('cAsk').onclick = async () => { try { await Net.request(Math.max(1, St.keepRoom())); this.toast('Request sent to your clan', 'good'); this.clanHall('requests'); } catch (e) { this.toast(e.message, 'err'); } };
    $('mBody').querySelectorAll('.don').forEach((b) => (b.onclick = async () => {
      const t = b.dataset.t;
      if (!(this.data.army.troops[t] > 0)) return;
      try { await Net.donate(+b.dataset.req, t); this.data.army.troops[t]--; St.save(); Prog.track('donate'); this.audio.click(); this.clanHall('requests'); } catch (e) { this.toast(e.message, 'err'); }
    }));
    if ($('wGo')) $('wGo').onclick = async () => { try { const r = await Net.warSearch(); this.toast(r.war ? 'War begins!' : 'Searching for an enemy clan…', 'good'); this.clanHall('war'); } catch (e) { this.toast(e.message, 'err'); } };
    $('mBody').querySelectorAll('[data-war]').forEach((b) => (b.onclick = async () => {
      if (!Object.values(this.data.army.troops).some((n) => n > 0)) return this.toast('Summon troops first', 'err');
      try { await Net.sync(true); const m = await Net.warAttack(b.dataset.war); clearInterval(this._chatT); this.startBattle({ kind: 'war', match: m.match, seed: m.seed, buildings: m.base.buildings, loot: m.base.loot, garrison: m.base.garrison, garrisonLvl: m.base.garrisonLvl, title: m.opponent.name, sub: 'Clan War', emblem: 0, color: 3, opp: m.opponent }); }
      catch (e) { this.toast(e.message, 'err'); }
    }));
  };
  G.clanBrowse = async function (q = '') {
    let list = [];
    try { list = (await Net.clans(q)).clans; } catch (e) { return this.toast(e.message, 'err'); }
    this.modal('Clans', `<div class="chatin" style="margin-bottom:10px"><input id="cQ" placeholder="Search clans" value="${esc(q)}"><button class="pillbtn" id="cFind">Search</button><button class="pillbtn gold" id="cNew">Found a clan</button></div>
      <div class="rowlist">${list.map((c) => `<div class="row"><div class="emblem" style="width:36px;height:40px;font-size:18px;background:linear-gradient(180deg,${hex(c.color)},#111)">${EMBLEMS[c.emblem % EMBLEMS.length]}</div><div class="grow"><b>${esc(c.name)}</b><small>${c.members}/30 members · 🏆 ${c.trophies}</small></div><button class="pillbtn gold" data-join="${c.id}" ${c.members >= 30 ? 'disabled' : ''}>Join</button></div>`).join('') || '<p class="desc">No clans found. Found the first one!</p>'}</div>`);
    $('cFind').onclick = () => this.clanBrowse($('cQ').value.trim());
    $('cNew').onclick = () => this.clanModal(true);
    $('mBody').querySelectorAll('[data-join]').forEach((b) => (b.onclick = async () => {
      try { const c = await Net.joinClan(b.dataset.join); this.data.clan = { name: c.name, emblem: c.emblem, color: c.color, online: c.id }; this.netClan = c; St.save(); this.rebuildHome(); this.makeThumbs(); this.toast(`Welcome to ${c.name}!`, 'good'); this.clanHall(); }
      catch (e) { this.toast(e.message, 'err'); }
    }));
  };
  G.netFoundClan = async function (t) {
    const r = await Net.createClan(t.name, t.emblem, t.color);
    this.data.clan = { ...t, online: r.id }; this.netClan = { id: r.id };
  };
}
