// Hindi option: every visible text is translated as it appears on screen.
// Exact phrases come from the dictionary; text with numbers goes through patterns.
import { HI_STORY } from './story_hi.js';

export const HI = {
  // ---- core UI
  'Attack': 'हमला', 'Build': 'निर्माण', 'Army': 'सेना', 'Clan': 'कबीला', 'Defence': 'रक्षा', 'Settings': 'सेटिंग्स', 'Quests': 'खोज', 'Edit': 'संपादन',
  'Enter the Aeon': 'ईऑन में प्रवेश', 'Your name, Chronarch': 'आपका नाम, क्रोनार्क', 'Build a citadel in the sky. Bend time to conquer.': 'आसमान में किला बनाओ। जीतने के लिए समय को मोड़ो।',
  'Gathering the Shards…': 'टुकड़े इकट्ठे हो रहे हैं…', 'Carving the island…': 'द्वीप तराशा जा रहा है…',
  'Info': 'जानकारी', 'Upgrade': 'उन्नत करें', 'Move': 'हटाएँ', 'Collect': 'इकट्ठा करें', 'Train': 'प्रशिक्षण', 'Research': 'अनुसंधान', 'Reinforce': 'सहायता', 'Clear': 'साफ़ करें', 'Finish': 'पूरा करें',
  'Scout': 'टोह', 'Battle': 'युद्ध', 'Chrono Lens': 'क्रोनो लेंस', 'End battle': 'युद्ध समाप्त', 'End battle?': 'युद्ध समाप्त करें?', 'Keep fighting': 'लड़ते रहो',
  'Timeline': 'समयरेखा', 'Done': 'हो गया', 'Victory': 'विजय', 'Defeat': 'पराजय', 'Return home': 'घर लौटें', 'Relive on the Timeline': 'समयरेखा पर दोबारा देखें', 'Highlights': 'मुख्य क्षण', 'Next island ▸': 'अगला द्वीप ▸',
  'Skip': 'छोड़ें', 'Tap to continue ▸': 'आगे बढ़ने के लिए टैप करें ▸', 'Skip tutorial': 'ट्यूटोरियल छोड़ें', 'Back': 'वापस',
  'Defences': 'रक्षा', 'Traps': 'जाल', 'Resources': 'संसाधन', 'Heroes': 'नायक', 'Walls': 'दीवारें', 'Troops': 'सैनिक', 'Chrono Powers': 'क्रोनो शक्तियाँ',
  'The Shattered Path': 'टूटा हुआ मार्ग', 'Rival Clans': 'प्रतिद्वंद्वी कबीले', 'Friendly Challenge': 'मैत्री चुनौती', 'Enter a code': 'कोड डालें',
  'Daily quests': 'दैनिक खोज', 'Season': 'सीज़न', 'Achievements': 'उपलब्धियाँ', 'Claim': 'लें', 'Claimed': 'ले लिया', 'Complete': 'पूर्ण', 'Claim!': 'लें!',
  'Profile': 'प्रोफ़ाइल', 'Leaderboard': 'लीडरबोर्ड', 'Leagues': 'लीग', 'Chronarch': 'क्रोनार्क', 'Level': 'स्तर', 'League': 'लीग', 'Aeon Core': 'ईऑन कोर', 'Victories': 'जीत', 'Story': 'कहानी', 'Destroyed': 'नष्ट', 'Defences won': 'सफल रक्षा', 'Time Echoes': 'टाइम इको',
  'Hero Hall': 'नायक कक्ष', '♛ Hero Hall': '♛ नायक कक्ष', 'Laboratory': 'प्रयोगशाला', 'Clan Keep': 'कबीला दुर्ग', 'Defence Log': 'रक्षा लॉग', 'Watch': 'देखें', 'Revenge': 'बदला',
  'Undo': 'वापस लें', 'Wall line': 'दीवार रेखा', 'Save 1': 'सहेजें 1', 'Save 2': 'सहेजें 2', 'Save 3': 'सहेजें 3', 'Load 1': 'लोड 1', 'Load 2': 'लोड 2', 'Load 3': 'लोड 3',
  'Name': 'नाम', 'Graphics': 'ग्राफ़िक्स', 'Sound': 'ध्वनि', 'Music': 'संगीत', 'Language': 'भाषा', 'Progress': 'प्रगति', 'On': 'चालू', 'Off': 'बंद', 'Start over': 'फिर से शुरू करें',
  'Natural': 'स्वाभाविक', 'Warm': 'गर्म', 'Vivid': 'चटक', 'Dream': 'सपना', 'Frost': 'पाला', 'Noir': 'श्याम-श्वेत', 'Drag to orbit · pinch to zoom': 'घुमाने के लिए खींचें · ज़ूम के लिए पिंच करें',
  'Time Echo': 'टाइम इको', 'Cancel': 'रद्द करें', 'Boss island.': 'बॉस द्वीप।', 'Boss': 'बॉस', 'Air only': 'केवल वायु', 'No powers': 'शक्तियाँ नहीं', 'Heroes only': 'केवल नायक', '90 seconds': '90 सेकंड',
  'Enemy strength': 'शत्रु शक्ति', 'First win': 'पहली जीत', 'Best': 'सर्वश्रेष्ठ', 'Army room': 'सेना स्थान', 'Room': 'स्थान', 'Request reinforcements': 'सहायता माँगें', 'Upgrade the Laboratory': 'प्रयोगशाला उन्नत करें',
  'Health': 'स्वास्थ्य', 'Damage': 'क्षति', 'Damage per shot': 'प्रति वार क्षति', 'Reload': 'रीलोड', 'Range': 'सीमा', 'Targets': 'लक्ष्य', 'Ground & air': 'ज़मीन और हवा', 'Air': 'हवा', 'Ground': 'ज़मीन', 'Production': 'उत्पादन', 'Capacity': 'क्षमता', 'Storage': 'भंडार', 'Time': 'समय', 'Hero': 'नायक', 'Hero level': 'नायक स्तर', 'Hero health': 'नायक स्वास्थ्य', 'Hero damage': 'नायक क्षति', 'Hidden': 'छिपा', 'Attackers cannot see it': 'हमलावर इसे देख नहीं सकते',
  'Your base code': 'आपका बेस कोड', 'Attack a friend': 'मित्र पर हमला', 'Copy': 'कॉपी', 'Copied!': 'कॉपी हो गया!',
  'Found a Clan': 'कबीला बनाएँ', 'Your Clan': 'आपका कबीला', 'Clan name': 'कबीले का नाम', 'Emblem': 'प्रतीक', 'Colours': 'रंग', 'Save': 'सहेजें', 'Found clan': 'कबीला बनाएँ',
  "Let's begin": 'चलिए शुरू करें', 'Not enough Sunstone': 'पर्याप्त सूर्यपत्थर नहीं', 'Not enough Aether': 'पर्याप्त ईथर नहीं', 'Not enough Chrono Shards': 'पर्याप्त क्रोनो टुकड़े नहीं', 'Not enough Shards': 'पर्याप्त टुकड़े नहीं',
  'All builders busy': 'सभी कारीगर व्यस्त हैं', 'Max level': 'अधिकतम स्तर', 'Summon troops first': 'पहले सैनिक बुलाएँ', 'The siege has begun!': 'घेराबंदी शुरू हो गई!', 'Ready': 'तैयार',
  'Tap a troop below to start summoning': 'बुलाना शुरू करने के लिए नीचे किसी सैनिक पर टैप करें', 'Scout the island. Pick a troop below and tap the grass outside the red zone to attack.': 'द्वीप की टोह लें। नीचे से सैनिक चुनें और हमले के लिए लाल क्षेत्र के बाहर घास पर टैप करें।',
  'Laboratory upgrades them': 'प्रयोगशाला इन्हें उन्नत करती है', 'Finish now': 'अभी पूरा करें', 'Empty. Ask your clan for troops.': 'खाली। अपने कबीले से सैनिक माँगें।', 'Find a match': 'मुकाबला खोजें', 'Next tier': 'अगला स्तर', 'Season ends': 'सीज़न समाप्त', 'Tier': 'स्तर',
  'Earn season XP from quests and battles. Every reward is free.': 'खोज और युद्धों से सीज़न XP कमाएँ। हर इनाम मुफ़्त है।', 'Chronarchs near your rank. Global boards arrive with online play.': 'आपकी रैंक के पास के क्रोनार्क। वैश्विक बोर्ड ऑनलाइन खेल के साथ आएँगे।',
  'Every battle is recorded.': 'हर युद्ध रिकॉर्ड होता है।', 'Time Echo: one extra power, cast into the past': 'टाइम इको: अतीत में एक अतिरिक्त शक्ति',
  'Play online': 'ऑनलाइन खेलें', 'Online': 'ऑनलाइन', 'Save to cloud': 'क्लाउड में सहेजें', 'Restore from cloud': 'क्लाउड से वापस लाएँ', 'Delete online account': 'ऑनलाइन खाता हटाएँ', 'Tap again to delete for good': 'हमेशा के लिए हटाने को फिर टैप करें',
  'Real rivals, clans, chat and wars. Free, no email needed.': 'असली प्रतिद्वंद्वी, कबीले, चैट और युद्ध। मुफ़्त, ईमेल की ज़रूरत नहीं।', 'Clans': 'कबीले', 'Chat': 'चैट', 'Members': 'सदस्य', 'Donations': 'दान', 'Clan War': 'कबीला युद्ध', 'Send': 'भेजें', 'Search': 'खोजें', 'Search clans': 'कबीले खोजें', 'Found a clan': 'कबीला बनाएँ', 'Join': 'जुड़ें', 'Ask for troops': 'सैनिक माँगें', 'Start a war': 'युद्ध शुरू करें', 'Leave clan': 'कबीला छोड़ें', 'Say something to your clan': 'अपने कबीले से कुछ कहें', 'Connected': 'जुड़े हुए', 'Offline right now': 'अभी ऑफ़लाइन', 'real player': 'असली खिलाड़ी', 'Revenge!': 'बदला!',
  'Sunstone': 'सूर्यपत्थर', 'Aether': 'ईथर', 'Chrono Shards': 'क्रोनो टुकड़े',
  // ---- buildings
  'Sunstone Mine': 'सूर्यपत्थर खदान', 'Aether Well': 'ईथर कुआँ', 'Sunstone Vault': 'सूर्यपत्थर तिजोरी', 'Aether Tank': 'ईथर टंकी', "Builder's Hut": 'कारीगर की झोपड़ी', 'Rift Gate': 'दरार द्वार', 'War Camp': 'युद्ध शिविर',
  'Altar of Kairo': 'कैरो की वेदी', 'Altar of Valka': 'वाल्का की वेदी', 'Altar of Gearhawk': 'गियरहॉक की वेदी', 'Pulse Tower': 'स्पंद मीनार', 'Arc Cannon': 'चाप तोप', 'Sky Lance': 'आकाश भाला', 'Storm Coil': 'तूफ़ान कुंडली',
  'Comet Mortar': 'धूमकेतु मोर्टार', 'Chrono Spire': 'क्रोनो शिखर', 'Ember Beam': 'अंगार किरण', 'Hydra Spire': 'हाइड्रा शिखर', 'Time Bastion': 'काल दुर्ग', 'Phase Wall': 'चरण दीवार', 'Spring Trap': 'स्प्रिंग जाल', 'Aether Mine': 'ईथर बारूद', 'Sky Mine': 'आकाश बारूद',
  'Old Tree': 'पुराना पेड़', 'Boulder': 'चट्टान', 'Anchor Stone': 'लंगर पत्थर',
  // ---- troops, heroes, powers
  'Sentinel': 'प्रहरी', 'Ember Archer': 'अंगार धनुर्धर', 'Raider': 'लुटेरा', 'Sapper': 'सुरंगकार', 'Colossus': 'महाकाय', 'Skyray': 'आकाशमीन', 'Mender': 'उपचारक', 'Phantom': 'छाया', 'Weaver': 'बुनकर', 'Wisp': 'चिंगारी', 'Siege Ram': 'घेराबंदी भेड़ा', 'Aegis': 'कवच', 'Storm Hawk': 'तूफ़ान बाज़',
  'Kairo': 'कैरो', 'Valka': 'वाल्का', 'Gearhawk': 'गियरहॉक', 'the Time-Mage': 'काल-जादूगर', 'the Warrior Queen': 'योद्धा रानी', 'the Mechanical Archer': 'यांत्रिक धनुर्धर',
  'Starfall': 'तारापात', 'Haste': 'तीव्रता', 'Renewal': 'नवीकरण', 'Stasis': 'स्थिरता', 'Rewind': 'पीछे लौटें', 'Gravity Well': 'गुरुत्व कूप', 'Echo': 'प्रतिध्वनि', 'Fast-Forward': 'तेज़ आगे',
  'Hourglass': 'रेतघड़ी', 'Quickening': 'त्वरण', 'Crimson Whirl': 'रक्तिम भँवर', 'Banner': 'ध्वज', 'Clockwork Volley': 'घड़ीयंत्र बौछार', 'Long Sight': 'दूर दृष्टि',
  // ---- characters and acts
  'Sela': 'सेला', 'Riven': 'रिवेन', 'Ghorran': 'घोरन', 'Ysra': 'इस्रा', 'The Still King': 'स्थिर सम्राट', 'You': 'आप',
  'the Last Timekeeper': 'अंतिम समयपाल', 'Rival Chronarch': 'प्रतिद्वंद्वी क्रोनार्क', 'Warlord of the Wastes': 'बंजर का सरदार', 'Oracle of the Canopy': 'वनछत्र की भविष्यवक्ता', 'who would end all time': 'जो समय का अंत करना चाहता है',
  'The Ember Wastes': 'अंगार बंजर', 'The Drowned Canopy': 'डूबा वनछत्र', 'The Frozen Crown': 'जमा हुआ मुकुट',
  // ---- leagues
  'Dust': 'धूल', 'Bronze': 'कांस्य', 'Silver': 'रजत', 'Gold': 'स्वर्ण', 'Crystal': 'स्फटिक', 'Aeon': 'ईऑन', 'Eternal': 'शाश्वत',
};

// text with numbers or names inside
const PATTERNS = [
  [/^Level (\d+)$/, 'स्तर $1'], [/^Level (\d+)\/(\d+)/, 'स्तर $1/$2'], [/^Lv ?(\d+)$/, 'स्तर $1'], [/^x(\d+)$/, 'x$1'],
  [/^Island (\d+)$/, 'द्वीप $1'], [/^Island (\d+) of (\d+)$/, 'द्वीप $1 / $2'], [/^Act (I+) · Island (\d+) of (\d+)$/, 'अध्याय $1 · द्वीप $2 / $3'],
  [/^Needs Aeon Core (\d+)$/, 'ईऑन कोर $1 चाहिए'], [/^Unlocks at Aeon Core (\d+)$/, 'ईऑन कोर $1 पर खुलेगा'], [/^Needs Rift Gate level (\d+)$/, 'दरार द्वार स्तर $1 चाहिए'], [/^Rift Gate level (\d+)$/, 'दरार द्वार स्तर $1'],
  [/^Aeon Core (\d+)$/, 'ईऑन कोर $1'], [/^Upgrade to level (\d+)$/, 'स्तर $1 तक उन्नत करें'], [/^(\d+)% destroyed/, '$1% नष्ट'], [/^Win (\d+) battles$/, '$1 युद्ध जीतें'], [/^Earn (\d+) stars$/, '$1 सितारे कमाएँ'],
  [/^Destroy ([\d,]+) defences$/, '$1 रक्षाएँ नष्ट करें'], [/^Collect ([\d,K]+) resources$/, '$1 संसाधन इकट्ठा करें'], [/^Summon (\d+) troops$/, '$1 सैनिक बुलाएँ'], [/^Cast (\d+) Chrono Powers$/, '$1 क्रोनो शक्तियाँ चलाएँ'],
  [/^Start (\d+) upgrades$/, '$1 उन्नयन शुरू करें'], [/^Use (\d+) hero abilities$/, '$1 नायक क्षमताएँ उपयोग करें'], [/^Watch (\d+) battles on the Timeline$/, 'समयरेखा पर $1 युद्ध देखें'], [/^Destroy (\d+) Aeon Cores$/, '$1 ईऑन कोर नष्ट करें'],
  [/^(\d+) ready \+ (\d+) summoning \/ (\d+)$/, '$1 तैयार + $2 आ रहे / $3'], [/^New quests in (.+)$/, 'नई खोज $1 में'], [/^Shield (.+)$/, 'ढाल $1'], [/^From (\d+) trophies$/, '$1 ट्रॉफ़ी से'],
  [/^Have (\d+) · room (\d+)(?: · Lv (\d+))?$/, 'पास $1 · स्थान $2'], [/^Built (\d+)\/(\d+) · (.+)$/, 'बने $1/$2 · $3'], [/^(.+) destroyed$/, (m, a) => `${tr(a)} नष्ट`],
];

let lang = 'en';
export const getLang = () => lang;
export function tr(text) {
  if (lang !== 'hi' || !text) return text;
  const k = text.trim();
  if (!k || /^[\d\s.,%:+×x/★☆·-]+$/.test(k)) return text;
  if (HI[k]) return text.replace(k, HI[k]);
  if (HI_STORY[k]) return text.replace(k, HI_STORY[k]);
  for (const [re, out] of PATTERNS) if (re.test(k)) return text.replace(k, k.replace(re, out));
  return text;
}

// watch the page and translate whatever appears
let observer = null;
function walk(node) {
  if (node.nodeType === 3) { const v = tr(node.nodeValue); if (v !== node.nodeValue) node.nodeValue = v; return; }
  if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.tagName === 'STYLE' || node.tagName === 'TEXTAREA') return;
  if (node.placeholder) node.placeholder = tr(node.placeholder);
  for (const c of node.childNodes) walk(c);
}
export function setLang(l) {
  lang = l;
  document.documentElement.lang = l === 'hi' ? 'hi' : 'en';
  if (observer) { observer.disconnect(); observer = null; }
  if (l !== 'hi') return;
  walk(document.body);
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') { const v = tr(m.target.nodeValue); if (v !== m.target.nodeValue) m.target.nodeValue = v; }
      else for (const n of m.addedNodes) walk(n);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}
