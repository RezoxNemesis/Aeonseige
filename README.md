# Aeon Siege

A 3D base-building strategy game set on floating islands. You build a citadel, train an army and raid rival clans, and you can bend time during battles.

- **Free "4D" camera in battle:** pan, orbit, tilt and zoom anywhere, follow a troop, or tap a defence to look through its sights.
- **Chrono Lens:** play the battle at ¼×, ½×, 1× or 2× speed.
- **Timeline replays:** rewind any battle and watch it again from any angle, including raids on your own base.
- **Visible reloads:** every defence shows its reload in the world (rings, heat glow, crystals, a forming comet).
- **Real destruction:** buildings break apart into blocks that tumble, bounce and settle as rubble.
- **Content:**
  - 7 troops and 5 Chrono Powers, including Stasis (stops time) and Rewind (restores troops' health from 4 seconds earlier).
  - 15 buildings, with Aeon Core levels 1–6.
  - A 12-island campaign.
- **Opponents:**
  - Rival matchmaking with trophies and leagues.
  - AI raids on your base, which you can watch afterwards.
  - Friendly Challenge base codes.
- **Clans** with your own name, emblem and colours.
- **Audio:** all sound is generated in the game, including the music (a raag Bhupali-style melody over a drone).

See [DESIGN.md](DESIGN.md) for the full design.

## Build
```
npm i --no-save esbuild@0.24.0 @fontsource/rajdhani @fontsource/cinzel
node tools/build-single.mjs   # dist/AeonSiege.html: one offline file
```
GitHub Actions wraps that file in an Android app (`android/`) and publishes an `aeon-N` release containing `AeonSiege.apk` and `AeonSiege.html`.

## Code map
```
src/data.js      buildings, troops, powers, levels
src/sim.js       deterministic battle simulation (pathfinding, targeting, damage, powers)
src/layout.js    base generation, placement rules, share codes
src/content.js   campaign, rivals, AI raiders
src/state.js     save, economy, building/upgrading, training
src/models.js    procedural 3D models, instanced troop rigs, walls
src/world.js     sky, floating island, cloud sea, lighting
src/view.js      draws bases and battles, damage states, effects
src/fx.js        particles, debris physics, lightning, projectiles, health bars
src/camera.js    free camera (pan / orbit / tilt / zoom / follow / defence view)
src/audio.js     synthesised sound and music
src/main.js      game flow, menus, battle and timeline UI
```
