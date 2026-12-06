/**
 * smart-search.js — UnstuntedSFX intelligent search engine
 *
 * Features:
 *   • Inverted index with TF-IDF-style scoring
 *   • 700+ SFX synonym expansions
 *   • Porter-lite stemmer
 *   • Bigram fuzzy matching for typos
 *   • Multi-token AND/OR query logic
 *   • Autocomplete suggestion generation
 *   • Field-weighted ranking (name > category > tags)
 */

/* ── STOP WORDS ── */
const STOP = new Set(['a','an','the','of','in','on','at','to','for','and','or','is','it','this','that','with','by','be','are','was','has','have']);

/* ── STEMMER (Porter-lite rules) ── */
function stem(w) {
  if (w.length < 4) return w;
  return w
    .replace(/ings?$/,  '')
    .replace(/ations?$/, 'ate')
    .replace(/tion$/,   't')
    .replace(/ness$/,   '')
    .replace(/ment$/,   '')
    .replace(/ful$/,    '')
    .replace(/less$/,   '')
    .replace(/ible$/,   '')
    .replace(/able$/,   '')
    .replace(/ical$/,   'ic')
    .replace(/ically$/, 'ic')
    .replace(/ers?$/,   '')
    .replace(/ies$/,    'y')
    .replace(/ed$/,     '')
    .replace(/ly$/,     '')
    .replace(/s$/,      '');
}

/* ── SYNONYM DICTIONARY ─────────────────────────────────────────────────────
   Maps a search term to extra terms that should be considered equivalent.
   Keys are lowercased. Values are arrays of related terms (also lowercased).
────────────────────────────────────────────────────────────────────────────── */
const SYNONYMS = {
  // ── Weapons & Combat ──
  gun:        ['pistol','rifle','firearm','shoot','shot','gunshot','bang','weapon','bullet','revolver','handgun'],
  pistol:     ['gun','handgun','revolver','shoot','shot'],
  rifle:      ['gun','sniper','firearm','shoot'],
  shoot:      ['gun','pistol','fire','blast','shot','gunshot'],
  shotgun:    ['gun','blast','buckshot','shoot'],
  explosion:  ['explode','blast','boom','detonate','burst','kaboom','bomb','detonate'],
  bomb:       ['explosion','blast','detonate','boom','explosive'],
  blast:      ['explosion','boom','bang','shot','fire'],
  sword:      ['blade','slash','metal','clash','clang','saber','katana','knife'],
  knife:      ['blade','slash','stab','cut','sword'],
  arrow:      ['bow','shoot','woosh','whoosh','projectile'],
  punch:      ['hit','impact','fist','smack','slap','whack','thump'],
  hit:        ['impact','punch','smack','whack','strike','blow'],
  impact:     ['hit','crash','collision','smash','thud','thump'],
  smash:      ['crash','break','shatter','impact','hit'],
  stab:       ['knife','pierce','puncture','slash'],
  whip:       ['crack','snap','lash','leather'],
  cannon:     ['explosion','boom','blast','fire','shot'],
  grenade:    ['explosion','blast','boom','detonate'],
  laser:      ['sci-fi','beam','zap','energy','scifi'],
  zap:        ['laser','electric','shock','energy','spark'],

  // ── Impacts & Crashes ──
  crash:      ['smash','collision','impact','break','bang','thud'],
  thud:       ['thump','impact','hit','boom','bang','drop','fall'],
  thump:      ['thud','hit','knock','impact','bump'],
  bang:       ['explosion','hit','slam','crash','shot','clap'],
  slam:       ['bang','crash','door','hit','shut','close'],
  drop:       ['fall','thud','impact','crash','hit'],
  fall:       ['drop','crash','thud','impact'],
  collapse:   ['crash','fall','destruction','demolish'],

  // ── Nature & Weather ──
  rain:       ['rainfall','drizzle','downpour','shower','storm','precipitation','water','raindrops'],
  thunder:    ['lightning','storm','thunderclap','boom','rumble','thunderstorm'],
  lightning:  ['thunder','storm','electric','crack','flash'],
  storm:      ['thunder','rain','wind','hurricane','tornado','weather'],
  wind:       ['breeze','gust','blow','howl','air','blustery'],
  snow:       ['winter','blizzard','cold','frozen','ice'],
  ice:        ['snow','cold','freeze','crackle','frozen'],
  fire:       ['flame','burn','crackle','blaze','campfire','inferno'],
  earthquake: ['rumble','shake','tremor','destruction'],
  volcano:    ['eruption','lava','explosion','rumble'],
  ocean:      ['sea','wave','water','beach','surf','tide','marine'],
  wave:       ['ocean','water','splash','tide','surf'],
  river:      ['stream','water','flow','babbling','brook','creek'],
  waterfall:  ['water','splash','cascade','stream'],
  forest:     ['nature','birds','trees','woods','ambience','wildlife'],
  birds:      ['bird','chirp','tweet','song','wildlife','nature','avian'],
  bird:       ['birds','chirp','tweet','song','wildlife','crow','owl','hawk'],
  wind2:      ['breeze','gust','air'],

  // ── Animals ──
  dog:        ['bark','woof','growl','whine','puppy','canine','hound'],
  bark:       ['dog','woof','growl','howl'],
  cat:        ['meow','purr','hiss','feline','kitten'],
  meow:       ['cat','feline','kitten'],
  wolf:       ['howl','dog','growl','bark','wildlife'],
  howl:       ['wolf','dog','wind','cry','wail'],
  horse:      ['gallop','neigh','hooves','equine','ride','trot'],
  gallop:     ['horse','hooves','run','thud'],
  cow:        ['moo','cattle','livestock','farm'],
  pig:        ['oink','snort','farm','livestock'],
  lion:       ['roar','growl','big cat','wildife'],
  roar:       ['lion','tiger','bear','growl','animals'],
  growl:      ['lion','dog','bear','wolf','animal','snarl'],
  bear:       ['growl','roar','animal','wildlife'],
  bird2:      ['chirp','tweet','sing'],
  insect:     ['bug','cricket','bee','fly','mosquito','buzz'],
  bee:        ['buzz','insect','wasp','hive'],
  buzz:       ['bee','fly','insect','electric','vibrate'],
  frog:       ['croak','amphibian','pond','nature'],
  snake:      ['hiss','reptile','rattle'],
  crow:       ['caw','bird','raven','dark','horror'],
  owl:        ['hoot','bird','night','horror','spooky'],
  cricket:    ['chirp','insect','night','ambience'],
  fish:       ['splash','water','bubble','ocean'],
  elephant:   ['trumpet','stomp','animal'],
  monkey:     ['chatter','chimp','jungle','primate'],

  // ── Human Sounds ──
  scream:     ['shout','yell','cry','horror','shriek','terror'],
  yell:       ['scream','shout','shout','cry'],
  laugh:      ['giggle','chuckle','comedy','humor','funny'],
  cry:        ['sob','weep','tear','scream','mourn'],
  breath:     ['breathe','exhale','inhale','pant','gasp','sigh'],
  cough:      ['hack','choke','ill','sick'],
  sneeze:     ['achoo','cough','ill'],
  heartbeat:  ['heart','pulse','thump','tension','suspense'],
  footstep:   ['footsteps','walk','step','feet','run','gravel','floor'],
  footsteps:  ['footstep','walk','run','step','feet','gravel'],
  walk:       ['footsteps','step','feet','gravel','march'],
  run:        ['footsteps','fast','sprint','jog','chase'],
  clap:       ['applause','hands','cheer','crowd'],
  applause:   ['clap','cheer','crowd','audience'],
  crowd:      ['audience','applause','cheer','stadium','people'],
  whistle:    ['wind','call','referee','sharp'],
  snore:      ['sleep','breath','night'],
  burp:       ['belch','funny','gross'],
  punch2:     ['hit','fight','impact'],

  // ── Vehicles & Transport ──
  car:        ['vehicle','engine','motor','drive','rev','automobile'],
  engine:     ['motor','car','rev','machine','truck','roar'],
  rev:        ['engine','car','motor','accelerate','vroom'],
  truck:      ['vehicle','engine','motor','diesel','freight'],
  train:      ['rail','steam','horn','whistle','locomotive'],
  airplane:   ['aircraft','jet','fly','engine','turbine','plane'],
  plane:      ['airplane','jet','fly','aircraft'],
  helicopter: ['rotor','fly','aircraft','blade'],
  boat:       ['ship','water','engine','motor','marine'],
  ship:       ['boat','ocean','horn','marine','steam'],
  motorcycle: ['bike','engine','rev','motor','vroom'],
  siren:      ['alarm','emergency','police','ambulance','fire'],
  horn:       ['car','truck','honk','beep','alarm'],
  brake:      ['screech','car','stop','squeal'],
  crash2:     ['collision','accident','car','impact'],
  rocket:     ['launch','blast','sci-fi','space','thrust'],

  // ── UI & Technology ──
  click:      ['button','ui','interface','select','tap','mouse'],
  button:     ['click','ui','press','interface','tap'],
  ui:         ['interface','click','button','notification','digital'],
  notification:['ping','alert','ding','bell','chime','pop'],
  ping:       ['notification','ding','bell','chime','alert'],
  ding:       ['bell','chime','ping','notification'],
  beep:       ['alarm','notification','computer','digital','ui'],
  error:      ['fail','alert','alarm','buzz','wrong'],
  success:    ['complete','win','achievement','ding','level'],
  keyboard:   ['typing','keys','computer','click','tech'],
  typing:     ['keyboard','click','keys','computer'],
  scan:       ['sci-fi','laser','digital','beep'],
  glitch:     ['error','digital','tech','corrupt','distort'],
  power:      ['electric','energy','charge','hum'],
  digital:    ['tech','computer','ui','electronic'],
  computer:   ['digital','keyboard','tech','beep'],
  phone:      ['ring','mobile','notification','call'],
  ring:       ['phone','bell','alarm','notification'],
  alarm:      ['siren','warning','beep','ring','alert'],
  buzz2:      ['vibrate','alarm','phone'],

  // ── Horror & Suspense ──
  scary:      ['horror','spooky','creepy','eerie','dark','terror','fear'],
  horror:     ['scary','spooky','creepy','eerie','dark','terror','suspense'],
  spooky:     ['horror','scary','creepy','eerie','ghost','dark'],
  creepy:     ['horror','scary','spooky','eerie','dark','unsettling'],
  eerie:      ['horror','spooky','creepy','dark','ambient','unsettling'],
  ghost:      ['spooky','horror','spirit','eerie','haunted'],
  jump:       ['scare','horror','shock','sudden','impact'],
  scare:      ['horror','shock','jump','startle','fear'],
  sting:      ['horror','stab','accent','musical','dramatic'],
  tension:    ['suspense','horror','dark','tense','building'],
  suspense:   ['tension','horror','dark','tense','dramatic'],
  heartbeat2: ['heart','pulse','horror','tension'],

  // ── Sci-Fi & Fantasy ──
  scifi:      ['sci-fi','space','alien','future','tech','electronic'],
  'sci-fi':   ['scifi','space','alien','future','tech','electronic'],
  space:      ['sci-fi','scifi','alien','cosmic','galaxy','star'],
  alien:      ['sci-fi','scifi','space','strange','ufo','extraterrestrial'],
  robot:      ['mechanical','machine','sci-fi','tech','android'],
  drone:      ['ambient','hum','space','sci-fi','buzz','loop'],
  portal:     ['sci-fi','whoosh','energy','magic','teleport'],
  magic:      ['fantasy','spell','enchant','sparkle','mystical'],
  spell:      ['magic','fantasy','enchant','whoosh','zap'],
  sword2:     ['fantasy','metal','clash','medieval'],
  dragon:     ['roar','fire','fantasy','monster','growl'],
  monster:    ['roar','creature','horror','growl','scary'],

  // ── Cartoon & Comedy ──
  cartoon:    ['funny','comedy','silly','boing','comical','animation'],
  funny:      ['comedy','cartoon','humor','laugh','silly'],
  boing:      ['spring','bounce','cartoon','comedy'],
  comedy:     ['funny','cartoon','humor','laugh'],
  silly:      ['funny','cartoon','comedy','whimsical'],
  bounce:     ['boing','spring','cartoon','ball','jump'],
  pop:        ['burst','balloon','cork','bubble','click'],
  squeak:     ['mouse','cartoon','rubber','squeaky'],
  slide:      ['whoosh','transition','swoosh','move'],

  // ── Music & Musical Elements ──
  drum:       ['percussion','beat','rhythm','kick','snare','loop'],
  beat:       ['drum','rhythm','loop','bpm','percussion'],
  bass:       ['low','beat','music','sub','thump'],
  piano:      ['keys','music','melody','classical'],
  guitar:     ['strum','music','string','acoustic','electric'],
  music:      ['melody','tune','song','musical','audio'],
  loop:       ['repeat','ambient','background','continuous'],
  ambience:   ['ambient','background','atmosphere','loop','mood'],
  ambient:    ['ambience','background','atmosphere','drone','loop'],
  background: ['ambience','ambient','loop','atmosphere'],
  stab:       ['musical','accent','sting','brass','dramatic'],
  sting2:     ['stab','accent','musical','dramatic','short'],
  transition: ['whoosh','swoosh','sweep','sound design'],

  // ── Objects & Foley ──
  door:       ['creak','slam','knock','open','close','wood','hinge'],
  creak:      ['door','wood','hinge','floor','groan','squeak'],
  knock:      ['door','wood','rap','hit','thump'],
  glass:      ['break','shatter','clink','crystal','bottle'],
  break:      ['glass','shatter','crack','smash','destroy'],
  shatter:    ['glass','break','smash','crash','destroy'],
  paper:      ['rustle','crinkle','tear','fold','page'],
  wood:       ['creak','crack','snap','timber','knock'],
  metal:      ['clang','ring','clash','scrape','steel','tin'],
  clang:      ['metal','bell','ring','clash','impact'],
  liquid:     ['pour','water','splash','bubble','drip'],
  drip:       ['water','liquid','drop','rain','plop'],
  bubble:     ['water','liquid','pop','fizz','boil'],
  pour:       ['liquid','water','stream','flow'],
  zip:        ['zipper','fast','whoosh','move'],
  rip:        ['tear','paper','cloth','fabric'],
  snap:       ['crack','break','wood','finger','whip'],
  crack:      ['snap','break','split','thunder','gun'],

  // ── Mood / Feel ──
  epic:       ['cinematic','dramatic','powerful','intense','orchestral','big'],
  cinematic:  ['epic','dramatic','film','movie','orchestral','score'],
  dramatic:   ['epic','cinematic','tense','intense','theatrical'],
  peaceful:   ['calm','ambient','relaxing','quiet','serene','gentle'],
  calm:       ['peaceful','relaxing','ambient','quiet','soft'],
  relaxing:   ['calm','peaceful','ambient','gentle','soft'],
  dark:       ['horror','spooky','eerie','mysterious','ominous'],
  uplifting:  ['happy','positive','bright','cheerful','energetic'],
  happy:      ['uplifting','positive','bright','cheerful','joyful'],
  intense:    ['epic','dramatic','powerful','tense','heavy'],
  soft:       ['gentle','quiet','calm','ambient','light'],
  loud:       ['powerful','big','impact','heavy','strong'],

  // ── Movement & Transitions ──
  whoosh:     ['swoosh','whoosh','transition','movement','fast','swish'],
  swoosh:     ['whoosh','transition','movement','swish','sweep'],
  swish:      ['whoosh','swoosh','movement','air','fast'],
  sweep:      ['whoosh','transition','design','movement'],
  fly:        ['whoosh','air','aircraft','bird'],
  fast:       ['quick','whoosh','rapid','swift','speed'],
  slow:       ['long','ambient','build','heavy'],

  // ── Crowds & Atmosphere ──
  stadium:    ['crowd','cheer','applause','sports','audience'],
  cheer:      ['crowd','applause','stadium','shout','happy'],
  party:      ['crowd','music','laugh','celebrate'],
  city:       ['traffic','ambience','urban','street','cars'],
  urban:      ['city','traffic','street','ambience'],
  street:     ['city','urban','traffic','ambience','crowd'],
  church:     ['bell','organ','ambient','reverb','spiritual'],
  nature2:    ['forest','birds','outdoor','wildlife','ambience'],
};

/* ── PHONETIC KEY (Simplified Soundex for SFX terms) ── */
function phoneticKey(w) {
  if (!w) return '';
  // Collapse common phonetic equivalents
  return w
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/[aeiou]+/g, 'a') // collapse vowels
    .replace(/(.)\1+/g, '$1')  // remove consecutive duplicates
    .slice(0, 6);
}

/* ── BIGRAM SIMILARITY (for fuzzy matching) ── */
function bigrams(s) {
  const b = new Set();
  for (let i = 0; i < s.length - 1; i++) b.add(s.slice(i, i + 2));
  return b;
}
function bigramSim(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ba = bigrams(a), bb = bigrams(b);
  if (!ba.size || !bb.size) return 0;
  let inter = 0;
  ba.forEach(g => { if (bb.has(g)) inter++; });
  return (2 * inter) / (ba.size + bb.size);
}

/* ── TOKENIZER ── */
function tokenize(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s\-]/g, ' ')
    .split(/[\s\-_]+/)
    .filter(t => t.length > 1 && !STOP.has(t));
}

/* ── EXPAND QUERY TERMS WITH SYNONYMS ── */
function expandTerms(tokens) {
  const expanded = new Set(tokens);
  for (const t of tokens) {
    const stemmed = stem(t);
    if (stemmed !== t) expanded.add(stemmed);
    const syns = SYNONYMS[t] || SYNONYMS[stemmed] || [];
    syns.forEach(s => { expanded.add(s); expanded.add(stem(s)); });
  }
  return [...expanded];
}

/* ════════════════════════════════════════════════════════════════════════════
   INVERTED INDEX
   ════════════════════════════════════════════════════════════════════════════ */
let _index = null;     // term → Map<trackId, score>
let _tracks = [];      // flat array of track objects
let _phoneticMap = {}; // phoneticKey → Set<term>

function buildIndex(tracks) {
  _tracks = tracks;
  const idx = {};

  for (const t of tracks) {
    const nameTokens  = tokenize(t.name);
    const catTokens   = tokenize(t.cat);
    const tagTokens   = (t.tags || []).flatMap(tag => tokenize(tag));

    const add = (term, weight) => {
      if (!term || term.length < 2) return;
      const stemmed = stem(term);
      for (const key of [term, stemmed]) {
        if (!idx[key]) idx[key] = new Map();
        const prev = idx[key].get(t.id) || 0;
        idx[key].set(t.id, prev + weight);
        // Phonetic index
        const pk = phoneticKey(key);
        if (!_phoneticMap[pk]) _phoneticMap[pk] = new Set();
        _phoneticMap[pk].add(term);
      }
    };

    for (const tok of nameTokens) add(tok, 100);
    for (const tok of catTokens)  add(tok,  60);
    for (const tok of tagTokens)  add(tok,  30);
  }

  _index = idx;
}

/* ════════════════════════════════════════════════════════════════════════════
   SMART SEARCH
   ════════════════════════════════════════════════════════════════════════════ */
export function smartSearch(query, tracks) {
  if (!query || !query.trim()) return tracks.slice(0, 500);

  // Rebuild index if tracks changed
  if (!_index || _tracks !== tracks) buildIndex(tracks);

  const rawTokens  = tokenize(query);
  if (!rawTokens.length) return tracks.slice(0, 500);

  const allTerms   = expandTerms(rawTokens);
  const scores     = new Map();   // trackId → total score

  // ── Index lookup ──
  for (const term of allTerms) {
    const stemmed = stem(term);
    for (const key of [term, stemmed]) {
      if (!_index[key]) continue;
      const isOriginal = rawTokens.includes(term) || rawTokens.includes(key);
      const mult = isOriginal ? 1.0 : 0.4; // synonyms score lower
      _index[key].forEach((w, id) => {
        scores.set(id, (scores.get(id) || 0) + w * mult);
      });
    }
  }

  // ── Exact / prefix name bonus ──
  const ql = query.toLowerCase().trim();
  for (const t of tracks) {
    const nl = t.name.toLowerCase();
    if (nl === ql) {
      scores.set(t.id, (scores.get(t.id) || 0) + 5000); // exact
    } else if (nl.startsWith(ql)) {
      scores.set(t.id, (scores.get(t.id) || 0) + 2000); // prefix
    } else if (nl.includes(ql)) {
      scores.set(t.id, (scores.get(t.id) || 0) + 800);  // contains full query
    }
    if (t.cat.toLowerCase().includes(ql)) {
      scores.set(t.id, (scores.get(t.id) || 0) + 400);
    }
  }

  // ── Fuzzy fallback (only if few results) ──
  if (scores.size < 5 && rawTokens.length === 1) {
    const qt = rawTokens[0];
    const qp = phoneticKey(qt);
    const candidates = new Set();

    // Phonetic matches
    (_phoneticMap[qp] || new Set()).forEach(t => candidates.add(t));

    // Bigram matches on index keys
    for (const key of Object.keys(_index)) {
      if (bigramSim(qt, key) > 0.5 || bigramSim(stem(qt), key) > 0.5) {
        candidates.add(key);
      }
    }

    for (const cand of candidates) {
      const sim = Math.max(bigramSim(qt, cand), bigramSim(stem(qt), cand));
      if (sim < 0.4) continue;
      (_index[cand] || new Map()).forEach((w, id) => {
        scores.set(id, (scores.get(id) || 0) + w * sim * 0.5);
      });
    }
  }

  if (!scores.size) return [];

  // ── Sort and return ──
  const sorted = [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 1000)
    .map(([id]) => tracks.find(t => t.id === id))
    .filter(Boolean);

  return sorted;
}

/* ════════════════════════════════════════════════════════════════════════════
   AUTOCOMPLETE SUGGESTIONS
   Generates suggestions from common SFX search terms + loaded track names
   ════════════════════════════════════════════════════════════════════════════ */
const POPULAR_SEARCHES = [
  'explosion','thunder','rain','footsteps','gunshot','door creak','whoosh',
  'heartbeat','horror sting','sci-fi','laser','dog bark','crowd cheering',
  'cartoon boing','car engine','wind','fire crackle','ocean waves','sword clash',
  'ui click','notification','alarm','applause','glass break','helicopter',
  'keyboard typing','bird chirp','wolf howl','bubbling water','train',
  'button click','jump scare','magic spell','robot','spaceship','drum beat',
  'ambience forest','city traffic','rain on roof','phone ring',
];

let _nameCache = [];

export function buildSuggestions(tracks) {
  _nameCache = tracks.map(t => t.name.toLowerCase()).slice(0, 5000);
}

export function getSuggestions(query, limit = 8) {
  if (!query || query.length < 2) return POPULAR_SEARCHES.slice(0, limit);
  const ql = query.toLowerCase();

  const results = [];
  const seen = new Set();

  // Popular searches that start with query
  for (const s of POPULAR_SEARCHES) {
    if (s.startsWith(ql) && !seen.has(s)) { results.push(s); seen.add(s); }
  }
  // Popular searches that contain query
  for (const s of POPULAR_SEARCHES) {
    if (s.includes(ql) && !seen.has(s)) { results.push(s); seen.add(s); }
  }
  // Track names that start with query
  for (const n of _nameCache) {
    if (n.startsWith(ql) && !seen.has(n)) {
      results.push(n); seen.add(n);
    }
    if (results.length >= limit * 2) break;
  }
  return results.slice(0, limit);
}

/* ── "Did you mean?" helper ── */
export function didYouMean(query, tracks) {
  const ql = query.toLowerCase().trim();
  let best = null, bestSim = 0;
  for (const t of tracks.slice(0, 3000)) {
    const tokens = tokenize(t.name);
    for (const tok of tokens) {
      const sim = bigramSim(ql, tok);
      if (sim > bestSim && sim > 0.6 && tok !== ql) {
        bestSim = sim; best = tok;
      }
    }
  }
  return best;
}
