# AEON SIEGE — Game Design

*A 3D base-building strategy game where you bend time in battle.*

## The world
The old world shattered. Its pieces, the **Shards**, drift through the **Aeon**: a golden sea of time and cloud.
Clans build citadels on floating islands and raid each other for **Sunstone** and **Aether**.
You are a young **Chronarch**. You can see every battle from outside time: from any angle, at any speed, forwards and backwards.

**Look:** stylised, warm and painterly. Sandstone, brass and teal crystal; domes, chhatris and arches; floating islands above a sea of dusk clouds.

## The core loop
1. **Build.** Grow your citadel on a 40×40 island grid. Collect resources, upgrade the **Aeon Core**, unlock defences and troops.
2. **Train.** Open the **Rift Gate** to summon an army that fits your **War Camps**.
3. **Attack.** Raid a rival island:
   - **Scout** with the free camera first.
   - **Deploy** troops at the edge and cast **Chrono Powers**.
   - Earn up to 3 stars, plus loot and trophies.
4. **Relive.** Every battle is recorded. Scrub through it in the **Timeline**: rewind, slow-mo, fly the camera anywhere.
5. **Defend.** Rivals raid you while you're away. Watch their attack replays, fix the weak spots, and repeat.

## The 4th dimension (what makes it different)
- **Free camera in battle.** Orbit, pan, zoom and tilt anywhere. Tap a troop to ride behind it, or tap a defence to look down its sights.
- **Chrono Lens.** Change the battle speed live: 0.25× slow-mo, 1× or 2×. The effects stay smooth in slow-mo.
- **Visible reloads.** Every defence shows its state in the world:
  - charge rings that fill up;
  - crystals that re-form;
  - barrels that recoil and cool from orange back to steel.
  You can time your troops into the gaps.
- **Real destruction.** Buildings are made of blocks:
  - they crack and smoke when damaged;
  - pieces break off;
  - on collapse they burst into physical debris that tumbles, bounces and settles as rubble, with dust and screen shake.
- **Timeline replays.** The battle is deterministic, so any moment can be rebuilt. Drag the time slider back and forth and the battle plays both ways.
- **Time powers:** **Stasis** freezes defences and their shots in mid-air; **Rewind** restores troops' health to what it was 4 seconds ago.

## Content (v1)
### Buildings
- **Aeon Core** (town hall, levels 1–6).
- **Economy:** Sunstone Mine, Aether Well, Sunstone Vault, Aether Tank, Builder's Hut.
- **Army:** Rift Gate (training), War Camp (army size).
- **Defences:**

| Defence | Role |
|---|---|
| Pulse Tower | fast single shots; hits ground and air |
| Arc Cannon | heavy, ground only |
| Sky Lance | anti-air burst |
| Storm Coil | chain lightning |
| Comet Mortar | long range, splash, blind up close |
| Chrono Spire | slows troops in range |
| Phase Walls | blocks ground troops |

### Troops (all original)
| Troop | Role |
|---|---|
| Sentinel | sword and shield |
| Ember Archer | ranged |
| Raider | fast; goes for loot |
| Sapper | wall bomber |
| Colossus | stone tank; attacks only defences |
| Skyray | flying manta |
| Mender | healer drone |

### Chrono Powers
| Power | Effect |
|---|---|
| Starfall | meteors |
| Haste | faster troops |
| Renewal | healing |
| Stasis | time-stop for defences |
| Rewind | restores troops' health |

### Modes
- **The Shattered Path:** a 12-island campaign with a short story.
- **Rival Clans:** matchmaking against generated rivals of your level. Rivals have names, clans and trophies.
- **Defence log:** rival raids on your base, with replays.
- **Friendly Challenge:** share your base as a code; friends paste it in to attack your exact layout. This is real multiplayer without a server.
- **Your clan:** a name, emblem and colours, shown on banners across your island.

## Tech
- three.js. One offline HTML file, wrapped as an Android WebView APK and built by GitHub Actions.
- The battle simulation (`sim.js`) is pure, deterministic logic with a fixed 30 Hz step and a seeded random generator. This is what makes the timeline replays and defence replays possible.
- Rendering only reads from the simulation and adds effects (debris, dust, sparks) on top.
- Saves are kept on the device.
- Online accounts and live clans are left for a future server-backed version.

---

# Upgrade plan: v2 → finished game

**Repo:** RezoxNemesis/Aeonseige (main). Every milestone ships an APK.

| Milestone | What's in it |
|---|---|
| **M1 — Content & systems** (done) | Aeon Core 1–10. Ember Beam (heat-ramping beam), Hydra Spire (3 targets), Time Bastion (erases a troop's last 3 s). Spring Trap, Aether Mine, Sky Mine (hidden). 3 heroes: Kairo (Hourglass freeze), Valka (Crimson Whirl), Gearhawk (Clockwork Volley); they defend their altars. 5 troops: Phantom (stealth), Weaver (summons wisps), Siege Ram, Aegis (shield aura), Storm Hawk. 3 powers: Gravity Well, Echo, Fast-Forward. Laboratory research (troops 1–8, powers 1–5). Clan Keep reinforcements and defending garrison. Obstacles that hide shards. An island that grows with the Core. Save v2 with migration. Automated tests (`node tests/run.mjs`). |
| **M2 — Story** (done) | 3 acts, 30+ islands, biomes, characters with portraits and dialogue, boss mechanics, play-based tutorial. |
| **M3 — 4th dimension** (done) | Timeline event icons, Time Echo mode, cinematic auto-camera, photo mode, clip export, smarter AI, richer destruction, hit-stop, Core slow-mo, highlight reel. |
| **M4 — Progression & UI** | Quests, achievements, season track, leagues, shields, base editor with layouts, new screens, music and sound expansion, Hindi option. |
| **M5 — Art & release** (done) | Level visuals, terrain, weather and day-night, post-processing, LOD and auto tier, stress test, signing via secrets, privacy policy, store assets. |
| **M6 — Online** (done) | Accounts, cloud save, real bases, real raids, leaderboards, clans, chat, donations, wars, server-side verification (needs one backend account). |

**Economy model** (from `tests/run.mjs`): Core 1→2 takes about 0.5 h of play, Core 9→10 about 140 h, and the whole game about 280 h.

## Release (M5)
- Test APKs (every push) are signed with the public development key in `android/aeon-release.keystore`, so each one installs over the last. Never upload these to the Play Store.
- Store bundles (`AeonSiege-store.aab`) are signed with the upload key, which lives only in GitHub Secrets `AEON_KEYSTORE_B64` and `AEON_KEY_PASS`. CI skips the bundle when the secrets are missing.
- Version: `versionCode` = CI run number, `versionName` = 1.0.<run>. Target API 36 (Play requirement from 31 Aug 2026).
- Store assets: `store/` (privacy policy, listing text, data-safety answers, icon, feature graphic, six screenshots).
- Performance: auto tier steps down pixel ratio, then bloom, then shadows when fps < 40/45/34. Below High the shadow map is cached (refreshed every 4 frames in battle, 15 at home) and troops use blob shadows. Stress test: 150 troops vs a 193-building base, 0.4 ms per sim step.

## Online (M6)
- Server: `server/worker.js` (Cloudflare Worker) + D1 database `aeonsiege` (schema in `server/migrations`). Config in `wrangler.toml`. Free tier.
- Accounts are anonymous: id + secret token (only its SHA-256 is stored). No email.
- Cloud save, real-player matchmaking (trophy range widens 250 → 600 → 1500 → any), raids with full replays, revenge, shields, 4-minute attack lock.
- Server-side verification: the server picks the seed, keeps the defender's base, re-runs the battle with the same `src/sim.js`, checks the army against the attacker's lab levels, housing, power slots, heroes and Keep room. Stars, loot and trophies come only from the server's run.
- Clans (30 members), chat (200 chars, 1.5 s rate limit, last 200 kept), troop requests (20-minute cooldown) and donations, clan wars (24 h, 2 attacks each, best stars per target), global player and clan leaderboards, account deletion.
- Offline fallback: with no account or no network the game plays as before (AI rivals, AI raids). If no real player is free, a training rival is offered.
- Tests: `npx wrangler dev --local` then `node tests/server.mjs` (44 checks, including server/client result equality and cheating attempts).
