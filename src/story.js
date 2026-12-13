// The campaign: "The Shattered Path" — 3 acts, 32 islands, characters, scenes and bosses.

export const CHARACTERS = {
  sela: { name: 'Sela', title: 'the Last Timekeeper', color: '#6ff6e6' },
  riven: { name: 'Riven', title: 'Rival Chronarch', color: '#ff6a5a' },
  ghorran: { name: 'Ghorran', title: 'Warlord of the Wastes', color: '#f2a541' },
  ysra: { name: 'Ysra', title: 'Oracle of the Canopy', color: '#7fe08a' },
  king: { name: 'The Still King', title: 'who would end all time', color: '#c9d8ff' },
  you: { name: 'You', title: 'Chronarch', color: '#f2c14e' },
};

export const ACTS = [
  { id: 1, name: 'The Ember Wastes', biome: 'desert', blurb: 'Sand islands burning under a red sun. A warlord\'s fortress walks the dunes.' },
  { id: 2, name: 'The Drowned Canopy', biome: 'jungle', blurb: 'Jungle islands where the rain falls upwards and an oracle turns back her own wounds.' },
  { id: 3, name: 'The Frozen Crown', biome: 'frost', blurb: 'Islands frozen in a single moment. At the end of them waits the Heart of the Aeon.' },
];

// mods: airOnly · noPowers · heroTrial · swift (90 s) · ram (siege only)
// lvl = enemy strength (Aeon Core 1–10, with fractions for upgrades)
const I = (act, name, lvl, reward, intro, outro, extra = {}) => ({ act, name, lvl, reward, intro, outro, ...extra });
export const ISLANDS = [
  // ------------------------------------------------ ACT I
  I(1, 'Ember Landing', 1.0, [500, 500, 20], [
    ['sela', 'You can see it too, can\'t you? The way the battle hangs in the air, like a held breath.'],
    ['sela', 'Only a Chronarch sees time from the outside. I am Sela. I kept the clocks of the old world before it broke.'],
    ['sela', 'That island is held by sand-raiders. Show me what you can do.'],
  ], [['sela', 'Good. You watched the whole fight at once. Remember that feeling — it is your weapon.']], { tutorial: true }),
  I(1, 'Dune Gate', 1.2, [650, 650, 20], [['sela', 'Ghorran\'s raiders guard the way through the Wastes. Break their gate.']], [['sela', 'The Shards are drifting faster than they should. Something is pulling at time itself.']]),
  I(1, 'Copper Mesa', 1.4, [800, 800, 20], [['riven', 'Another Chronarch? I thought Sela had given up on finding one.'], ['riven', 'This mesa is mine. Try to take it.']], [['riven', 'Hm. Lucky. We\'ll meet again, and I won\'t be so polite.']]),
  I(1, 'The Dry Wells', 1.7, [1000, 1000, 20], [['sela', 'The wells here have been drained. Raiders hoard the Aether behind thin walls.']], [['sela', 'Every Shard you take back drifts a little slower. Keep going.']]),
  I(1, 'Scorpion Ridge', 1.9, [1200, 1200, 25], [['sela', 'Only flyers can cross the ridge winds. Send what can fly.']], [['sela', 'You think in three dimensions. Soon you will think in four.']], { mod: 'airOnly', note: 'Only flying troops can be deployed.' }),
  I(1, 'Glasswind', 2.2, [1600, 1600, 25], [['riven', 'You keep following my trail. Are you scouting for Ghorran, or hunting him?'], ['you', 'Hunting.'], ['riven', '...Then don\'t get in my way.']], [['riven', 'Fine. You\'re not useless.']]),
  I(1, 'Sun Forge', 2.5, [2000, 2000, 25], [['sela', 'The forge where Ghorran casts his cannons. No powers will light here — the heat swallows them.']], [['sela', 'Without his forge, his fortress cannot be repaired. Now we strike.']], { mod: 'noPowers', note: 'Chrono Powers cannot be used here.' }),
  I(1, 'Bone Orchard', 2.8, [2600, 2600, 30], [['ghorran', 'Little clock-mender! You break my forge, I break your bones. Come.']], [['ghorran', 'Grr... the Keep will crush you. It walks. It never stops walking.']]),
  I(1, 'Mirage Spires', 3.1, [3200, 3200, 30], [['riven', 'Ghorran\'s Keep is on the next island. I tried it alone. It nearly killed me.'], ['riven', 'Take my advice: don\'t chase it. Get ahead of it.']], [['riven', 'If you\'re going in, I\'m watching from the cliffs.']]),
  I(1, 'The Crawling Keep', 3.5, [5000, 5000, 60], [
    ['ghorran', 'HA! Here it comes! My Keep walks on iron legs, and its heart walks with it!'],
    ['sela', 'The Aeon Core is built into the Keep. It moves across the island. Get ahead of it — it cannot turn quickly.'],
  ], [
    ['ghorran', 'My Keep... it stopped walking...'],
    ['sela', 'Act I is yours, Chronarch. But listen — the sand here is still. Not calm. Still. Like a clock with no hands.'],
    ['riven', 'You did it. Fine. Now I\'ll tell you what I found: someone is freezing the Shards, one by one. They call him the Still King.'],
  ], { boss: 'crawler' }),
  // ------------------------------------------------ ACT II
  I(2, 'Rainroot Landing', 3.8, [6000, 6000, 30], [['sela', 'The Canopy. Here the monsoon falls upward and the rivers loop back on themselves.'], ['sela', 'Ysra the Oracle rules it. She can see a few seconds into the future. Or the past. I was never sure which.']], [['sela', 'Careful. Her islands remember being whole.']], { weather: 'rain' }),
  I(2, 'Lotus Reach', 4.1, [7000, 7000, 30], [['riven', 'Ysra knows where the Still King is. She won\'t say. Maybe she\'ll say it to someone who beats her.']], [['riven', 'That was quick. Too quick. She\'s letting you in.']], { weather: 'rain' }),
  I(2, 'Vine Bastion', 4.4, [8000, 8000, 30], [['sela', 'Walls on walls on walls. Use your sappers — or something heavier.']], [['sela', 'Good. The Canopy\'s walls are old. Older than the Shattering.']]),
  I(2, 'The Hanging Pools', 4.7, [9500, 9500, 35], [['ysra', 'Chronarch. I saw you coming three days ago. I also saw you lose here.'], ['ysra', 'Let us see which future is true.']], [['ysra', 'Interesting. The future I saw was wrong. That has not happened in a long time.']], { weather: 'rain' }),
  I(2, 'Monsoon Steps', 3.6, [11000, 11000, 35], [['sela', 'The storm is so loud the Rift Gate can barely hold. Only your heroes can cross.']], [['sela', 'Your heroes are growing into legends. Good. You will need legends.']], { mod: 'heroTrial', note: 'Only your heroes fight on this island.' }),
  I(2, 'Firefly Hollow', 5.3, [12500, 12500, 35], [['riven', 'Fireflies here blink in the same order every night. Exactly the same. Time is looping.']], [['riven', 'Someone is cutting moments out of the Canopy and freezing them. We\'re running out of days.']], { weather: 'rain' }),
  I(2, 'Rope Bridges', 5.6, [14000, 14000, 40], [['sela', 'Ysra has a minute\'s warning of everything we do. So do it fast. You have ninety seconds.']], [['sela', 'Speed beats foresight. Remember that against the King.']], { mod: 'swift', note: 'The battle lasts only 90 seconds.' }),
  I(2, 'Green Cathedral', 5.9, [16000, 16000, 40], [['ysra', 'You are stubborn. The Still King is not your enemy, Chronarch. He is ending all loss. All endings.'], ['you', 'He is ending everything else, too.']], [['ysra', '...Perhaps.']], { weather: 'rain' }),
  I(2, 'The Twin Falls', 6.1, [18000, 18000, 45], [['riven', 'I went to the Frozen Crown alone. I saw a whole island stopped mid-battle. Soldiers frozen with swords raised. For a hundred years.'], ['riven', 'I\'m done competing with you. Let\'s finish this.']], [['riven', 'Ysra\'s citadel is next. It heals itself backwards. Break its anchors first.']], { weather: 'rain' }),
  I(2, 'Mirror Mangroves', 6.3, [20000, 20000, 45], [['sela', 'The water here shows the island as it was ten seconds ago. Don\'t trust your reflection.']], [['sela', 'One more island and Ysra will have to face you herself.']], { weather: 'rain' }),
  I(2, 'The Rewinding Citadel', 6.6, [30000, 30000, 80], [
    ['ysra', 'My citadel remembers every moment of its life. Every crack you make, it will forget.'],
    ['sela', 'Three Anchor Stones hold her rewind. While they stand, the citadel heals back to how it was eight seconds before. Break them first!'],
  ], [
    ['ysra', 'You... broke my memory.'],
    ['ysra', 'Very well. The Still King sits at the Heart of the Aeon, beyond the Frozen Crown. He was once a Timekeeper. Like Sela.'],
    ['sela', '...Yes. He was my student. And he never forgave the world for its endings.'],
  ], { boss: 'rewinder', weather: 'rain' }),
  // ------------------------------------------------ ACT III
  I(3, 'Hoarfrost Landing', 6.9, [32000, 32000, 40], [['sela', 'The Frozen Crown. Every island here was stopped in the middle of something. A wedding. A battle. A child\'s first step.']], [['sela', 'You thaw them as you go. Can you hear it? The clocks starting again.']], { weather: 'snow' }),
  I(3, 'Silent Harbour', 7.1, [36000, 36000, 40], [['riven', 'Ships hang in the air here, frozen in the middle of sailing off the edge.']], [['riven', 'They\'re moving again. Falling, but moving. Better than forever.']], { weather: 'snow' }),
  I(3, 'Icebell Tower', 7.4, [40000, 40000, 45], [['sela', 'The King\'s wardens can feel your powers coming. Fight with steel alone.']], [['sela', 'You don\'t need to bend time to win. You only need to understand it.']], { mod: 'noPowers', note: 'Chrono Powers cannot be used here.', weather: 'snow' }),
  I(3, 'Glacier Halls', 7.7, [45000, 45000, 45], [['king', 'Chronarch. Do you know why I stop the clocks? Because every clock is counting down to a loss.']], [['king', 'You are only delaying the inevitable. Every moment you free will end.']], { weather: 'snow' }),
  I(3, 'Crystal Fields', 7.2, [50000, 50000, 50], [['riven', 'Air only. The ground here is too thin. One heavy step and we fall through.']], [['riven', 'Not bad. Your flyers look like stars from down here.']], { mod: 'airOnly', note: 'Only flying troops can be deployed.', weather: 'snow' }),
  I(3, 'The Frozen Choir', 8.3, [56000, 56000, 50], [['sela', 'A hundred singers, stopped on one note. Free them.']], [['sela', 'Did you hear the end of their song? It was worth waiting a century for.']], { weather: 'snow' }),
  I(3, 'Winter Keep', 8.6, [62000, 62000, 55], [['king', 'Sela taught me that time heals all wounds. She lied. Time IS the wound.']], [['sela', 'I never lied to him. He stopped listening before the end of the sentence.']], { weather: 'snow' }),
  I(3, 'Crown of Ice', 8.9, [70000, 70000, 60], [['riven', 'Last gate before the Heart. Whatever happens past this, I\'m glad it was you.']], [['riven', 'Go. I\'ll hold the bridge.']], { weather: 'snow' }),
  I(3, 'Edge of the Aeon', 9.2, [80000, 80000, 60], [['sela', 'Past here, the sea of time is so thick you can see it move. Ninety seconds before it swallows the island.']], [['sela', 'The Heart is close. I can hear it — one beat, held for a hundred years.']], { mod: 'swift', note: 'The battle lasts only 90 seconds.', biome: 'heart' }),
  I(3, 'The Last Lighthouse', 9.5, [90000, 90000, 70], [['king', 'This lighthouse guided the Shards home once. I turned its light off. Nobody needs to come home if nobody leaves.']], [['king', 'Then come to the Heart, Chronarch. Come and see a perfect moment.']], { biome: 'heart' }),
  I(3, 'Heart of the Aeon', 10.0, [150000, 150000, 250], [
    ['king', 'Welcome to the Heart. Here it is always the instant before loss. Nothing ends here. Nothing.'],
    ['sela', 'When his Core falls, he will come out himself and turn back time around him. Be ready for a second fight.'],
    ['you', 'Then I will win it twice.'],
  ], [
    ['king', 'The clock... is moving...'],
    ['sela', 'It\'s over. Listen — every Shard is moving again. Some will fall. Some will drift home.'],
    ['riven', 'Not bad, Chronarch. Not bad at all.'],
    ['sela', 'Time will end things. That is what makes them precious. Thank you for giving it back.'],
  ], { boss: 'king', biome: 'heart' }),
];

export const actOf = (i) => ISLANDS[i].act;
export const isBoss = (i) => !!ISLANDS[i].boss;
export function biomeOf(i) { const isl = ISLANDS[i]; return isl.biome || ACTS[isl.act - 1].biome; }
