/* Shared toolkit: DOM helper, pictures, voice, sounds, speech checking, saved progress, game registry. */
(function () {
  'use strict';
  const VK = (window.VK = { games: [] });

  // ---------- helpers ----------
  // Small drawn pictures (ui/*.webp) for games and buttons: "{sound} ฟัง" in any text shows the loudspeaker picture.
  VK.ico = name => { const i = document.createElement('img'); i.className = 'ico ico-' + name; i.src = `ui/${{ back: 'next', up: 'down' }[name] || name}.webp`; i.alt = ''; i.draggable = false; return i; };
  VK.rich = text => String(text).split(/(\{[a-z]+\})/).filter(Boolean).map(t => /^\{[a-z]+\}$/.test(t) ? VK.ico(t.slice(1, -1)) : t);
  VK.put = (node, text) => node.replaceChildren(...VK.rich(text));
  VK.el = function (tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') VK.put(n, v);
      else if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && c !== false && n.append(...(typeof c === 'string' ? VK.rich(c) : [c])));
    return n;
  };
  const el = VK.el;
  VK.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  VK.sample = (a, n) => VK.shuffle(a).slice(0, n);
  /** n other words from the pool, never the same spelling as `word`. */
  VK.distractors = (word, pool, n) => { const seen = new Set([word.w, word.th]), all = VK.shuffle(pool).filter(x => !seen.has(x.w) && !seen.has(x.th) && seen.add(x.w).add(x.th)), clear = all.filter(x => !alike(word.w, x.w)); return clear.concat(all.filter(x => alike(word.w, x.w))).slice(0, Math.min(n, Math.max(clear.length, 3))); };
  // Pictures a child could fairly confuse are not offered side by side.
  const ALIKE = 'bird duck|bird peacock|bird ostrich|bird penguin|bird chick|bird hen|bird rooster|bird chicken|bird turkey|insect ant|insect beetle|insect spider|man king|man boy|woman queen|car taxi|car van|nut peanut acorn|puppy dog|kitten cat|rooster chicken hen chick turkey|eagle bird parrot owl|lizard gecko crocodile|beetle ant spider|donkey horse zebra|hamster mouse squirrel|lobster crab|jelly pudding|bagel doughnut|cupcake muffin cake|pancake waffle|cracker cookie pretzel|meatball dumpling|milkshake milk|bread bagel|carpet doormat|teapot kettle|cushion pillow|wardrobe bookcase shelf|armchair chair sofa|cradle bed mattress|napkin blanket|doorbell bell door|dustpan broom brush|curtain window|lotus tulip daisy orchid flower petal|pebble rock sand|puddle lake raindrop river|raindrop rain|sunset sun|snowflake snow ice iceberg|seaweed grass coral|clover leaf grass|wind windy storm rainy lightning|day sunny summer morning|night evening|cloudy fog storm|snowy winter|mom woman aunt sister girl grandma|dad man uncle grandpa|boy brother friend sister|sea beach island|boat ship|mouth lip teeth tongue|eye eyebrow eyelash|face cheek head forehead chin hair|foot heel ankle toe|hand finger thumb wrist|arm elbow shoulder|leg knee|chest stomach neck|boot shoe|tired sleepy|clean new|dirty old|square cube rectangle diamond|oval circle|gray silver white|gold yellow orange|lunch breakfast dinner|happy excited surprised|sad scared|lemon lime|shop market restaurant|doctor nurse vet dentist scientist|toilet bathroom shower|up right|near far|go come|push pull|full empty|tall short|heavy strong|planet earth|house hotel|pen pencil|cup mug|sing listen talk|bike motorcycle|across through between|broom sweep brush comb|lamp lightbulb flashlight lantern candle bright|pan pot cook|road tunnel|laptop tablet screen computer television keyboard phone|shout loud speaker|cough sneeze sick fever|laugh smile happy funny excited|worried nervous scared shy confused|bored tired lazy sleepy yawn lonely|ring bracelet necklace|shorts pants jeans|sandals slippers shoe boot|letter envelope mailbox stamp|coin money wallet|medicine pill|lake river sea island|boat canoe yacht sailboat ferry ship|wave surfing sea beach|chicken chick hen|hill mountain volcano|tall high|thin narrow|thick wide|low short|jacket coat vest shirt|buffalo cow|cookie doughnut pancake|smart student study|proud medal trophy|share gift kind|water glass empty drink thirsty|sunglasses glasses|bag backpack|tie scarf|cut scissors|paint draw artist painter|dance dancer|firefighter police soldier|baker chef|angry shout|snowman snowy|insect butterfly bee|board clipboard|clock watch|root tree branch|forest tree park garden|seed bean|electricity lightning|sweet candy|party celebrate|temple castle palace|bus train subway|ticket stamp|bandage cast|doll baby|fly bird plane|blow balloon|wake morning|feed eat|bookshelf shelf|crab octopus|whale shark dolphin fish|frog tadpole|caterpillar cocoon|brave strong|busy tired|calm quiet|slide down|ride bike|swim swimming pool|basketball volleyball football ball|hat cap|tea coffee cup|cry sad|table desk|spaceship rocket|stove oven kitchen|bathtub bathroom|theater cafe|bakery shop pharmacy market restaurant cafe'.split('|').map(g => g.split(' '));
  const alike = VK.alike = (a, b) => ALIKE.some(g => g.includes(a) && g.includes(b));
  /** Can w stand next to every word of the group without two pictures, names or meanings a child could mix up? */
  VK.fits = (w, group) => group.every(t => t.w !== w.w && t.th !== w.th && !alike(t.w, w.w));
  /** Cuts words into groups of up to n; a word that is easily mixed up with one in the group waits for a later group. */
  VK.groups = (words, n) => { const left = words.slice(), out = []; while (left.length) { const g = [left.shift()]; while (g.length < n && left.length) { const i = left.findIndex(w => VK.fits(w, g)); if (i < 0) break; g.push(left.splice(i, 1)[0]); } out.push(g); } return out; };

  // ---------- saved progress (one device, many students) ----------
  const KEY = 'vocab-kids-v2';
  const num = v => (Number.isFinite(v) && v >= 0 ? v : 0);
  const counts = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => !(k in {})).map(([k, v]) => [String(k).slice(0, 40), num(v)]));
  /** Build a student record from anything (new, saved or imported), dropping unknown or broken fields. */
  VK.student = s => {
    s = s || {}; const days = {};
    Object.entries(s.days && typeof s.days === 'object' ? s.days : {}).forEach(([d, v]) => { if (/^\d{4}-\d\d-\d\d$/.test(d) && v) days[d] = { ok: num(v.ok), miss: num(v.miss), rounds: num(v.rounds), sec: num(v.sec) }; });
    return {
      id: String(s.id || '').replace(/[^\w-]/g, '').slice(0, 40) || Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      code: /^\d{4}$/.test(s.code) ? s.code : '', name: String(s.name || '').trim().slice(0, 20), avatar: String(s.avatar || 'animals/cat').slice(0, 40),
      grade: ['k', 'p12', 'p34', 'p56'].includes(s.grade) ? s.grade : '', stars: num(s.stars), pal: String(s.pal || '').slice(0, 20),
      start: Number.isInteger(s.start) && s.start >= 0 && s.start < 1000 ? Math.min(s.start, VK.stages ? VK.stages.length - 1 : 999) : -1, // first stage of the adventure for this child; -1 = by grade
      xp: Number.isFinite(s.xp) ? num(s.xp) : num(s.stars) * 20 + Object.values(counts(s.hits)).reduce((a, n) => a + n, 0) * 10, // older records: work it out from stars and answers
      hits: counts(s.hits), miss: counts(s.miss), seenLv: num(s.seenLv), path: counts(s.path), half: counts(s.half), last: String(s.last || '').slice(0, 40), due: counts(s.due), gap: counts(s.gap), days, updated: num(s.updated)
    };
  };
  const db = { device: { sound: true, micMode: '', thai: true, music: true }, teacher: null, students: [], guest: VK.student({ id: 'guest' }) };
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}');
    Object.assign(db.device, old.device); db.teacher = old.teacher || null;
    if (Array.isArray(old.students)) db.students = old.students.map(VK.student);
    if (old.guest) db.guest = VK.student(old.guest);
  } catch (e) { /* start fresh */ }
  const state = db.device; // device-wide settings used below
  VK.db = db; VK.device = state; VK.me = null; // VK.me = the student who is playing
  VK.save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } };
  VK.today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  /** Add to today's log of the current student: VK.log({ok:1}) */
  VK.log = add => { if (!VK.me) return; const t = VK.me.days[VK.today()] ||= { ok: 0, miss: 0, rounds: 0, sec: 0 }; for (const k in add) t[k] += add[k]; VK.me.updated = Date.now(); VK.save(); };
  // Words come back on the right day: 1, 3, 7, 14 and then 30 days after they were last remembered; a mistake brings them back tomorrow.
  const GAPS = [1, 3, 7, 14, 30]; VK.dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  VK.remember = (w, ok) => {
    const me = VK.me, day = VK.dayNo(); if (!me) return;
    if (!ok) { me.gap[w.key] = 0; me.due[w.key] = day + 1; return; }
    if (me.due[w.key] > day) return; // already seen today
    const g = me.due[w.key] ? Math.min((me.gap[w.key] || 0) + 1, GAPS.length - 1) : 0; me.gap[w.key] = g; me.due[w.key] = day + GAPS[g];
  };
  /** Words answered before whose day has come, the longest waiting first. */
  VK.dueWords = () => { const me = VK.me, day = VK.dayNo(); return VK.allWords.filter(w => me.hits[w.key] && (me.due[w.key] || 0) <= day).sort((a, b) => (me.due[a.key] || 0) - (me.due[b.key] || 0) || (me.hits[a.key] || 0) - (me.hits[b.key] || 0)); };
  VK.MASTER = 3;
  VK.isMastered = w => !!VK.me && (VK.me.hits[w.key] || 0) >= VK.MASTER;

  /** Shown when too many pictures could not be loaded: the round is neither passed nor failed. */
  VK.noPics = root => { VK.hush(); root.replaceChildren(el('div', { class: 'panel no-pics', role: 'alert' }, VK.ico('tryagain'), el('h2', { text: 'ภาพยังมาไม่ครบ' }), el('p', { text: 'ต่ออินเทอร์เน็ต แล้วลองใหม่อีกครั้งนะ' }), el('button', { class: 'btn yes', text: 'ลองใหม่', onclick: () => location.reload() }))); };

  // ---------- pictures ----------
  const svg = s => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">' + s + '</svg>');
  const INK = '#4a2f27', LINE = `stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
  const face = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="-24" r="7" fill="${INK}"/><circle cx="24" r="7" fill="${INK}"/><path d="M-12 12q12 13 24 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><ellipse cx="-42" cy="13" rx="9" ry="6" fill="#ff8fa3" opacity=".7"/><ellipse cx="42" cy="13" rx="9" ry="6" fill="#ff8fa3" opacity=".7"/></g>`;
  const HEX = { red: '#ef3e42', blue: '#2f7de1', pink: '#ff8fc0', gray: '#9a9a9a', gold: '#e0a81c', green: '#3fae49', black: '#2b2b2b', white: '#ffffff', brown: '#8a5a34', orange: '#ff8a1f', purple: '#8b4fc9', yellow: '#ffd92e', silver: '#c9d0d6' };
  const splat = c => `<path d="M150 38c24 0 30 22 50 24s40 2 48 24-10 34-6 54 22 36 8 58-36 8-54 18-24 42-48 42-28-26-46-34-44 4-56-18 8-36 6-56-22-34-10-56 34-16 54-24 30-32 54-32z" fill="${c}" ${LINE}/>`;
  const poly = (pts, c, fx, fy) => `<polygon points="${pts}" fill="${c}" ${LINE}/>` + face(fx, fy);
  const SHAPES = {
    oval: `<ellipse cx="150" cy="150" rx="118" ry="78" fill="#7ccdf2" ${LINE}/>` + face(150, 145),
    circle: `<circle cx="150" cy="150" r="108" fill="#ff9d5c" ${LINE}/>` + face(150, 145),
    square: `<rect x="50" y="50" width="200" height="200" fill="#8bd17c" ${LINE}/>` + face(150, 145),
    rectangle: `<rect x="28" y="85" width="244" height="130" fill="#c79bf0" ${LINE}/>` + face(150, 145),
    triangle: poly('150,38 268,248 32,248', '#ffd34d', 150, 180),
    diamond: poly('150,28 250,150 150,272 50,150', '#7ce0d3', 150, 145),
    pentagon: poly('150,36 266,121 222,256 78,256 34,121', '#ff9fc3', 150, 155),
    hexagon: poly('90,46 210,46 270,150 210,254 90,254 30,150', '#9ab8ff', 150, 145),
    heart: `<path d="M150 256C40 180 30 130 38 98 52 46 120 44 150 94c30-50 98-48 112 4 8 32-2 82-112 158z" fill="#ff6f7d" ${LINE}/>` + face(150, 145),
    arrow: `<path d="M34 118h122V60l112 90-112 90v-58H34z" fill="#ff8f6b" ${LINE}/>` + face(150, 145),
    cube: `<g fill="#8fc7ff" ${LINE}><path d="M50 110l60-54h140l-60 54z" fill="#bfe0ff"/><path d="M190 110l60-54v134l-60 60z" fill="#5fa4e6"/><rect x="50" y="110" width="140" height="140"/></g>` + face(120, 175),
    cone: `<path d="M150 34L52 226c0 44 196 44 196 0z" fill="#ffb35c" ${LINE}/><path d="M52 226c0-36 196-36 196 0" fill="none" ${LINE} stroke-dasharray="4 18"/>` + face(150, 170),
    cylinder: `<g ${LINE}><path d="M62 78v146c0 40 176 40 176 0V78z" fill="#8bdcae"/><ellipse cx="150" cy="78" rx="88" ry="32" fill="#c8f3d8"/></g>` + face(150, 170)
  };
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
  Object.assign(NUM, { thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000 });
  VK.numberOf = w => NUM[w];
  function numberPic(w) {
    const n = NUM[w];
    if (n > 20) return `<text x="150" y="200" text-anchor="middle" font-family="Chalkboard SE,Comic Sans MS,Arial Rounded MT Bold,sans-serif" font-weight="bold" font-size="${n > 999 ? 118 : n > 99 ? 145 : 180}" fill="${['#ff6f7d', '#2f9be1', '#3fae49', '#ff8a1f', '#8b4fc9'][n / 10 % 5]}" stroke="${INK}" stroke-width="7" paint-order="stroke">${n}</text>`;
    const cols = n > 10 ? 10 : 5; const rows = Math.ceil(n / cols); const r = n > 10 ? 9 : 14, gap = n > 10 ? 25 : 42;
    let dots = '';
    for (let i = 0; i < n; i++) { const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols); dots += `<circle cx="${150 + (i % cols - (inRow - 1) / 2) * gap}" cy="${(rows > 1 ? 222 : 240) + row * gap}" r="${r}" fill="${['#ff6f7d', '#ffb02e', '#3fae49', '#2f7de1', '#8b4fc9'][i % 5]}" stroke="${INK}" stroke-width="4"/>`; }
    return `<text x="150" y="178" text-anchor="middle" font-family="Chalkboard SE,Comic Sans MS,Arial Rounded MT Bold,sans-serif" font-weight="bold" font-size="170" fill="${['#ff6f7d', '#2f9be1', '#3fae49', '#ff8a1f', '#8b4fc9'][n % 5]}" stroke="${INK}" stroke-width="7" paint-order="stroke">${n}</text>` + dots;
  }
  const DAY = { Monday: ['จ.', '#ffd92e'], Tuesday: ['อ.', '#ff9fc3'], Wednesday: ['พ.', '#5cc36a'], Thursday: ['พฤ.', '#ff9d4a'], Friday: ['ศ.', '#6cb8f5'], Saturday: ['ส.', '#b88be8'], Sunday: ['อา.', '#ff6f6f'] };
  const MONTH = { January: 'ม.ค.', February: 'ก.พ.', March: 'มี.ค.', April: 'เม.ย.', May: 'พ.ค.', June: 'มิ.ย.', July: 'ก.ค.', August: 'ส.ค.', September: 'ก.ย.', October: 'ต.ค.', November: 'พ.ย.', December: 'ธ.ค.' };
  function calendarPic(w) {
    const d = DAY[w], text = d ? d[0] : MONTH[w], color = d ? d[1] : ['#8fc7ff', '#ffb8c9', '#ffd34d', '#8bdcae'][Object.keys(MONTH).indexOf(w) % 4];
    return `<rect x="36" y="52" width="228" height="212" rx="24" fill="#fff" ${LINE}/><path d="M36 108V76q0-24 24-24h180q24 0 24 24v32z" fill="${color}" ${LINE}/><path d="M94 32v38M206 32v38" ${LINE}/><text x="150" y="192" text-anchor="middle" font-family="Sukhumvit Set,Noto Sans Thai,Leelawadee UI,Thonburi,sans-serif" font-weight="bold" font-size="78" fill="${INK}">${text}</text>` + face(150, 228, .8);
  }
  /** Square picture URL; usable in <img src> and CSS background-image. */
  VK.picUrl = function (word) {
    if (word.cat === 'colors') return svg(splat(HEX[word.w]) + (word.w === 'black' ? '' : face(150, 140)));
    if (word.cat === 'shapes') return svg(SHAPES[word.w]);
    if (word.cat === 'calendar') return svg(calendarPic(word.w));
    if (word.cat === 'numbers') return svg(numberPic(word.w));
    return `img/${word.pic || word.cat + '-' + word.w}.webp`;
  };
  VK.pic = (word, cls) => el('img', { class: 'pic ' + (cls || ''), src: VK.picUrl(word), alt: '', draggable: 'false' });

  // ---------- voice ----------
  const synth = window.speechSynthesis;
  let voice = null;
  const PREFER = ['Samantha', 'Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Ava', 'Allison', 'Microsoft Zira', 'Karen', 'Daniel', 'Google UK English Female'];
  function pickVoice() {
    if (!synth) return;
    const en = synth.getVoices().filter(v => /^en/i.test(v.lang));
    voice = PREFER.map(p => en.find(v => v.name.includes(p))).find(Boolean) || en.find(v => /US/i.test(v.lang)) || en[0] || null;
  }
  pickVoice();
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice);
  VK.hasVoice = () => !!synth && (!!voice || !synth.getVoices().length);
  let speakToken = 0, stopClip = null;
  // Online edition: Safari lets a page use the device's voice only after one use inside a touch.
  if (window.VK_DEVICE_VOICE && synth) addEventListener('click', () => { if (!synth.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'th-TH'; synth.speak(u); } }, { once: true, capture: true });
  const player = new Audio(); player.preload = 'auto';
  // iOS only lets a page play sound after a touch; unlock the shared player on the first one.
  addEventListener('pointerdown', () => { if (!player.src) { player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; player.play().catch(() => { }); } }, { once: true, capture: true });
  function playClip(file, rate) { // resolves true when played or stopped, false when the file cannot play
    if (window.VK_DEVICE_VOICE && VK_DEVICE_VOICE.test(file)) return Promise.resolve(false); // online edition: these parts are read by the device's own voice
    return new Promise(resolve => {
      const end = ok => { if (stopClip !== end) return; stopClip = null; clearTimeout(guard); clearTimeout(slow); player.onended = player.onerror = null; resolve(ok); };
      const guard = setTimeout(() => { player.pause(); end(true); }, 12000);
      const slow = setTimeout(() => { if (stopClip === end && !player.currentTime) { player.pause(); end(false); } }, 4000); // a clip that never starts must not hold the game up
      stopClip = end; player.onended = () => end(true); player.onerror = () => end(false);
      player.src = 'audio/' + file + '.m4a'; player.preservesPitch = true; player.defaultPlaybackRate = player.playbackRate = rate || 1;
      player.play().catch(e => { if (e.name !== 'AbortError') end(e.name === 'NotAllowedError'); });
    });
  }
  let hushed = 0; const hush = () => { if (synth && (synth.speaking || synth.pending)) { synth.cancel(); hushed = performance.now(); } };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function synthSay(text, slow, lang) {
    if (!synth) return;
    const token = speakToken;
    for (let go = 0; go < 2; go++) { // Safari on iPad loses a sentence that starts right after another was stopped, so leave a moment, and say it again if it never began
      const rest = 140 - (performance.now() - hushed); if (rest > 0) await wait(rest);
      if (token !== speakToken) return;
      if (synth.paused) synth.resume();
      const began = await new Promise(resolve => {
        const u = new SpeechSynthesisUtterance(text); let on = false;
        if (lang === 'th') { u.lang = 'th-TH'; const th = synth.getVoices().filter(v => /^th/i.test(v.lang)), v = th.find(v => /enhanced|premium|natural/i.test(v.name + v.voiceURI)) || th.find(v => v.localService) || th[0]; if (v) u.voice = v; } else { if (!voice) pickVoice(); if (voice) u.voice = voice; u.lang = voice ? voice.lang : 'en-US'; }
        u.rate = slow ? 0.5 : 0.85;
        const late = setTimeout(() => { if (!on && !synth.speaking) resolve(false); }, 1500), guard = setTimeout(() => resolve(true), 2500 + text.length * 180), end = ok => { clearTimeout(late); clearTimeout(guard); resolve(ok); };
        u.onstart = () => { on = true; }; u.onend = () => end(true); u.onerror = e => end(on || token !== speakToken || e.error === 'interrupted' || e.error === 'canceled');
        VK._utter = u; synth.speak(u); // keep a reference: Chrome garbage-collects it otherwise
      });
      if (began) return;
      synth.cancel(); hushed = performance.now();
    }
  }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  let mine = null; // the child's own recording being played back
  const dropMine = () => { if (mine) { mine.pause(); URL.revokeObjectURL(mine.src); mine = null; } };
  function silence() { dropMine(); if (stopClip) { player.pause(); stopClip(true); } hush(); }
  /** Play parts one after another: {file, text, lang, rate, gap, on}. A newer call replaces an older one. Resolves true if it played to the end. */
  VK.speaking = () => !!stopClip || !!mine || !!(synth && synth.speaking);
  async function sequence(parts) {
    const token = ++speakToken; silence();
    for (const p of parts) {
      if (p.on) p.on();
      const ok = p.file ? await playClip(p.file, p.rate) : false;
      if (token !== speakToken) return false;
      if (!ok && p.text) await synthSay(p.text, p.rate < 1, p.lang);
      if (token !== speakToken) return false;
      if (p.gap) { await pause(p.gap); if (token !== speakToken) return false; }
    }
    return true;
  }
  const known = {}, sentence = {};
  window.VK_DATA.cats.forEach(c => c.words.forEach(w => { known[w.w] = known[w.w] || w; sentence[w.ex] = w; }));
  const fileOf = w => w.key.replace('/', '-');
  const thPart = w => ({ file: 'th/' + fileOf(w), text: w.th, lang: 'th' });
  /** Say an English word or sentence. opts.slow; opts.th = Word: follow with its Thai meaning (if switched on). */
  VK.speak = function (text, opts) {
    opts = opts || {}; text = String(text);
    const file = known[text] ? 'en/' + text : sentence[text] ? 'ex/' + fileOf(sentence[text]) : null;
    const parts = [{ file, text, rate: opts.slow ? 0.65 : 1, gap: opts.th && VK.device.thai ? 180 : 0 }];
    if (opts.th && VK.device.thai) parts.push(thPart(opts.th));
    return sequence(parts);
  };
  VK.sayThai = w => sequence([thPart(w)]);
  VK.sayThaiSentence = w => sequence([{ file: 'exth/' + fileOf(w), text: w.exTh, lang: 'th' }]);
  const letterPart = l => ({ file: 'abc/' + l.toLowerCase(), text: l.length > 1 ? 'double ' + l[0].toUpperCase() : l });
  /** Name of a letter; 'ee' is read "double E". */
  VK.sayLetter = l => sequence([letterPart(l)]);
  // Spoken instructions for children who cannot read yet; `then` = a word to say right after.
  const HOW = { match: 'ฟังคำศัพท์ แล้วลากเส้นไปหาภาพที่ถูกต้อง', choose: 'ฟังคำศัพท์ แล้วแตะภาพที่ใช่', beats: 'ฟังคำศัพท์ ตีกลองตามจำนวนพยางค์ที่ได้ยิน แล้วแตะปุ่มสีเหลืองนะคะ', echo: 'ตั้งใจฟัง แล้วแตะภาพตามลำดับที่ได้ยิน',
    shop: 'ฟังว่าลูกค้าอยากได้อะไร หยิบของใส่ตะกร้าให้ครบ แล้วแตะปุ่มสีเหลืองนะคะ', hide: 'จำไว้นะคะ ว่าภาพไหนอยู่หลังประตูบานไหน', hide2: 'ฟังคำศัพท์ แล้วเปิดประตูให้ถูกบาน', spot: 'ฟังประโยค แล้วแตะภาพของคำที่ได้ยิน', robot: 'ฟังหุ่นยนต์พูด แล้วช่วยดูว่า พูดตรงกับภาพไหม' };
  VK.sayHow = (k, then) => sequence([{ file: 'how/' + k, text: HOW[k], lang: 'th', gap: then ? 250 : 0 }, ...(then ? [{ file: 'en/' + then.w, text: then.w }] : [])]);
  /** Say several English words in a row. on(i) runs as word i starts; gap = ms of silence between words. */
  VK.speakList = (words, on, gap = 450) => sequence(words.map((w, i) => ({ file: 'en/' + w.w, text: w.w, on: () => on && on(i), gap: i < words.length - 1 ? gap : 0 })));
  /** Syllables of a word as written: ['rab', 'bit'], or null when the split is not certain. */
  VK.syl = w => (w.syl ? w.syl.split('-') : null);
  VK.hush = () => { speakToken++; silence(); };
  VK.hasVoice = () => true;

  // ---------- phonics ----------
  /** [{letters:'sh', sounds:['sh']}]; sounds is empty for silent letters. */
  VK.units = w => w.ph.split(' ').map(u => { const [letters, s] = u.split(':'); return { letters, sounds: s === '-' ? [] : s.split('+') }; });
  const soundParts = (u, gap, on) => u.sounds.map((s, i) => ({ file: 'ph/' + s, on: i ? null : on, gap: i === u.sounds.length - 1 ? gap : 0 }));
  VK.saySound = u => sequence(soundParts(u, 0));
  /** Say each sound, then the whole word. onUnit(i) highlights; i = -1 means whole word. */
  VK.sayPhonics = (w, onUnit, noWord, th) => {
    const parts = VK.units(w).flatMap((u, i) => soundParts(u, 230, () => onUnit && onUnit(i)));
    if (!noWord) { parts.push({ file: 'en/' + w.w, text: w.w, on: () => onUnit && onUnit(-1), gap: th && VK.device.thai ? 180 : 0 }); if (th && VK.device.thai) parts.push(thPart(w)); }
    return sequence(parts);
  };
  /** The letters of a word as they are read when spelling: bee -> [{i:0, text:'b'}, {i:1, text:'ee'}]. The same letter twice is one part, "double E". */
  VK.spellParts = text => { const out = []; for (let i = 0; i < text.length; i++) { const two = text[i + 1] && text[i].toLowerCase() === text[i + 1].toLowerCase(); out.push({ i, text: two ? text.slice(i, i + 2) : text[i] }); if (two) i++; } return out; };
  /** Spell a word aloud with letter names: c - a - t, b - double e. on(i, n) highlights n letters from i on, on(null) at the end. */
  VK.saySpell = (w, on) => sequence(VK.spellParts(w.w).map(p => ({ ...letterPart(p.text), gap: 280, on: () => on && on(p.i, p.text.length) }))).then(ok => { if (ok && on) on(null); return ok; });
  // Foundations: letters, first sounds, word families.
  VK.LETTER_SOUND = { a: 'ae', b: 'b', c: 'k', d: 'd', e: 'eh', f: 'f', g: 'g', h: 'hh', i: 'ih', j: 'jh', k: 'k', l: 'l', m: 'm', n: 'n', o: 'aa', p: 'p', q: 'k+w', r: 'r', s: 's', t: 't', u: 'ah', v: 'v', w: 'w', x: 'k+s', y: 'y', z: 'z', sh: 'sh', ch: 'ch', th: 'th', wh: 'w', ck: 'k', ng: 'ng', ee: 'iy', oo: 'uw', ai: 'ey', oa: 'ow', ar: 'ar', or: 'or' };
  /** Say the sound of a letter or letter team ('s', 'sh'). */
  VK.sayLetterSound = l => VK.saySound({ letters: l, sounds: VK.LETTER_SOUND[l].split('+') });
  const allWords = window.VK_DATA.cats.flatMap(c => c.words);
  VK.allWords = allWords;
  /** Picture words that START with this letter making its basic sound, shortest first. */
  const byLen = [...allWords].sort((a, b) => a.len - b.len);
  VK.wordsStarting = l => byLen.filter(w => { const [u, v] = VK.units(w); return l === 'q' ? u.letters === 'q' && v.sounds[0] === 'w' : u.letters === l && u.sounds.join('+') === VK.LETTER_SOUND[l]; });
  /** Picture words containing this letter team with its basic sound. */
  VK.wordsWith = l => byLen.filter(w => VK.units(w).some(u => u.letters === l && u.sounds.join('+') === VK.LETTER_SOUND[l]));
  VK.letterWord = l => { const [c, w] = window.VK_DATA.abc[l].split('/'); return allWords.find(x => x.cat === c && x.w === w); };
  /** Rhyming families: [{rime:'at', words:[cat, bat, hat]}], 3+ words each. */
  VK.families = (() => {
    const map = {};
    allWords.filter(w => w.len <= 5 && w.w === w.w.toLowerCase()).forEach(w => { const us = w.ph.split(' '); for (let i = 1; i < us.length; i++) { const tail = us.slice(i); if (/:(ae|eh|ih|aa|ah|ey|iy|ay|ow|uw|uh|aw|ao|ar|or|air|er)$/.test(tail[0]) && !us.slice(0, i).some(u => /[aeiou]/.test(u.split(':')[0]))) { const k = tail.join(' '); (map[k] ||= { rime: tail.map(u => u.split(':')[0]).join(''), ph: k, words: [] }).words.push(w); } } });
    return Object.values(map).filter(f => f.rime.length > 1 && f.words.length > 2).sort((a, b) => a.rime.length - b.rime.length || b.words.length - a.words.length);
  })();
  /** Row of tappable sound tiles. Element gets .play() to blend the word, tile by tile. */
  VK.phonicsRow = function (w) {
    const us = VK.units(w), tiles = us.map(u => el('button', { class: 'ph-tile en' + (u.sounds.length ? '' : ' mute'), lang: 'en', 'aria-label': u.sounds.length ? 'เสียงของ ' + u.letters : u.letters + ' ไม่ออกเสียง', text: u.letters, onclick: () => { if (row.guard && row.guard()) return; if (row.onTap) row.onTap(); light(us.indexOf(u)); if (u.sounds.length) VK.saySound(u).then(ok => ok && light(null)); else setTimeout(() => light(null), 500); } }));
    const light = i => tiles.forEach((t, j) => t.classList.toggle('on', i === j || (i === -1 && us[j].sounds.length > 0)));
    const row = el('div', { class: 'ph-row' + (us.length > 7 ? ' many' : '') }, tiles);
    row.clear = () => light(null);
    row.play = (noWord, th) => VK.sayPhonics(w, light, noWord, th).then(done => { if (done || !stopClip) light(null); return done; });
    return row;
  };

  // ---------- an English word always stays whole on one line; its letters shrink to fit instead ----------
  function fitWord(e) {
    const t = e.textContent.trim(); if (t.length < 6 || /\s/.test(t) || !e.isConnected) return;
    e.style.fontSize = e.style.whiteSpace = '';
    const box = e.tagName === 'BUTTON' ? e : e.parentElement, c = getComputedStyle(box), room = box.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
    e.style.whiteSpace = 'nowrap'; if (room < 20) return;
    const r = document.createRange(); r.selectNodeContents(e);
    for (let i = 0; i < 3; i++) { const w = r.getBoundingClientRect().width; if (w <= room) break; e.style.fontSize = Math.floor(parseFloat(getComputedStyle(e).fontSize) * room / w * 9.7) / 10 + 'px'; }
  }
  const fitAll = root => { if (root.matches('.en')) fitWord(root); root.querySelectorAll('.en').forEach(fitWord); };
  new MutationObserver(list => { for (const m of list) { if (m.target.closest('.en')) fitWord(m.target.closest('.en')); m.addedNodes.forEach(n => n.nodeType === 1 && n.isConnected && fitAll(n)); } }).observe(document.documentElement, { childList: true, subtree: true });
  let fitTimer; addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => fitAll(document.body), 120); });
  if (document.fonts) document.fonts.ready.then(() => document.body && fitAll(document.body));

  // ---------- sound effects ----------
  let ac;
  function tone(freq, at, dur, type, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol || 0.16, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(ac.destination); o.start(at); o.stop(at + dur + 0.02);
  }
  const TUNES = { press: [[540, 0, .07, 'sine', .07], [810, .012, .05, 'sine', .025]], tap: [[620, 0, .07]], pop: [[880, 0, .06], [420, .03, .09]], snap: [[520, 0, .06], [780, .05, .09]], good: [[660, 0, .12], [880, .1, .2]], bad: [[240, 0, .16], [200, .12, .2]], win: [[523, 0, .15], [659, .13, .15], [784, .26, .15], [1047, .39, .4]] };
  VK.lastSfx = -1e9;
  /** The one shared sound mixer; call it inside a touch so that phones and tablets allow it. */
  VK.audio = function () { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { /* no audio */ } return ac; };
  VK.sfx = function (name) {
    if (!state.sound || !TUNES[name]) return;
    VK.lastSfx = performance.now();
    try { VK.audio(); TUNES[name].forEach(([f, d, l, type, vol]) => tone(f, ac.currentTime + d, l, type, vol)); } catch (e) { /* no audio */ }
  };

  // ---------- checking a spoken word ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  VK.canRecognise = !!SR && window.isSecureContext !== false; // browsers block the microphone on plain http from another machine
  VK.canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  const SAME = { eye: ['i', 'aye', 'hi'], pear: ['pair', 'pare', 'bear'], sea: ['see', 'c'], sun: ['son'], two: ['to', 'too'], four: ['for'], one: ['won'], eight: ['ate'], ten: ['tan'], pea: ['p', 'pee'], deer: ['dear'], nose: ['knows'], hair: ['hare'], aunt: ['ant', 'aren\'t'], ant: ['aunt'], plane: ['plain'], flower: ['flour'], bear: ['bare'], king: ['kin'], leaf: ['leave'], sheep: ['ship'], ship: ['sheep'], tire: ['tired'], write: ['right'], read: ['reed'], hen: ['when'], gray: ['grey'], bee: ['b'], sock: ['sok'], pen: ['pan'], key: ['ki'], doll: ['dole'], sad: ['said'] };
  const clean = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').trim();
  function distance(a, b) {
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
    return p[b.length];
  }
  /** 0..1: how close the best heard phrase is to the target word. */
  VK.scoreSpeech = function (target, heard) {
    target = clean(target); let best = 0;
    heard.map(clean).forEach(h => {
      [h, h.replace(/ /g, ''), ...h.split(' ')].filter(Boolean).forEach(x => {
        if (x === target || (SAME[target] || []).includes(x) || String(NUM[target]) === x) best = 1;
        else best = Math.max(best, 1 - distance(x, target) / Math.max(x.length, target.length));
      });
    });
    return best;
  };
  function recognise() { // resolves {heard:[...]} or {error}
    return new Promise(res => {
      const r = new SR(); let done = false; const end = v => { if (!done) { done = true; clearTimeout(t); res(v); } };
      r.lang = 'en-US'; r.maxAlternatives = 5; r.interimResults = false;
      r.onresult = e => end({ heard: Array.from(e.results[0]).map(a => a.transcript) });
      r.onerror = e => end({ error: e.error }); r.onend = () => end({ error: 'no-speech' });
      const t = setTimeout(() => { try { r.abort(); } catch (e) { /* ended */ } end({ error: 'no-speech' }); }, 8000);
      VK._stopListening = () => { try { r.abort(); } catch (e) { /* ended */ } end({ error: 'aborted' }); };
      try { r.start(); } catch (e) { end({ error: 'busy' }); }
    });
  }
  async function record(ms) { // resolves object URL or null; audio never leaves the device
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream), parts = [];
      rec.ondataavailable = e => parts.push(e.data);
      const stopped = new Promise(r => { rec.onstop = r; });
      rec.start(); VK._stopListening = () => rec.state !== 'inactive' && rec.stop();
      const t = setTimeout(() => rec.state !== 'inactive' && rec.stop(), ms);
      await stopped; clearTimeout(t);
      return URL.createObjectURL(new Blob(parts, { type: rec.mimeType }));
    } catch (e) { return null; } finally { if (stream) stream.getTracks().forEach(t => t.stop()); }
  }
  VK.stopListening = () => { if (VK._stopListening) { VK._stopListening(); VK._stopListening = null; } };

  /**
   * Speaking practice box. Appended to `root`; says the word, lets the child speak, and
   * calls onDone({passed, skipped}) exactly once when the child moves on. Never blocks progress.
   */
  VK.speakPanel = function (root, word, onDone, full) {
    let finished = false, tries = 0, busy = false, passed = false;
    const TURN = 'ตาหนูแล้ว กดไมค์แล้วพูดตาม';
    const msg = el('p', { class: 'say-msg', role: 'status', text: 'ฟัง แล้วกดไมค์เพื่อพูดตาม' });
    const next = el('button', { class: 'btn', text: 'ไปต่อ', onclick: () => done(passed) });
    const mic = el('button', { class: 'mic', 'aria-label': 'กดแล้วพูดคำว่า ' + word.w, onclick: go }, el('span', { text: '{mic}' }));
    const phon = VK.phonicsRow(word);
    const letters = [...word.w].map(c => el('span', { text: c })), spelt = VK.spellParts(word.w);
    const light = (i, n = 1) => { letters.forEach((x, j) => x.classList.toggle('on', i !== null && j >= i && j < i + n)); keys.forEach((x, k) => x.classList.toggle('on', spelt[k].i === i)); };
    // full = the lesson card: hear it, spell it, then the word with its Thai meaning. Plays through once, then each button repeats its part.
    // Each letter tile says its name; a double letter is one tile.
    const keys = full ? spelt.map(({ i, text: c }) => el('button', { class: 'ph-tile key en' + (c.length > 1 ? ' pair' : ''), lang: 'en', 'aria-label': 'ตัวอักษร ' + c, text: c, onclick: () => { if (busy) return; calm(); if (!tries) msg.textContent = TURN; light(i, c.length); VK.sayLetter(c).then(ok => ok && light(null)); } })) : [];
    const spellRow = el('div', { class: 'ph-row' + (keys.length > 7 ? ' many' : '') }, keys);
    const parts = [['sound', 'ฟังคำ', () => VK.speak(word.w)], ['spell', 'สะกด', () => VK.saySpell(word, light)], ['learn', 'ความหมาย', () => VK.speak(word.w, { th: word })]];
    const tabs = parts.map(([ico, t, play]) => el('button', { class: 'btn say-tab', onclick: () => { if (!busy) part(tabs.indexOf(tabs.find(x => x._play === play))); } }, VK.ico(ico), t)); tabs.forEach((t, i) => { t._play = parts[i][2]; });
    const calm = () => { light(null); phon.clear(); tabs.forEach(t => t.classList.remove('on')); };
    const part = async (i, auto) => { calm(); tabs[i].classList.add('on'); const ok = await parts[i][2](); if (ok) { tabs[i].classList.remove('on'); if (!tries && !busy && (!auto || i === 2)) msg.textContent = TURN; } return ok; };
    const intro = async () => { for (let i = 0; i < parts.length; i++) { if (i === 2 && !VK.device.thai) { if (!tries) msg.textContent = TURN; return; } if (!await part(i, true) || !box.isConnected || busy) return; await pause(260); if (!box.isConnected || busy || tabs.some(t => t.classList.contains('on'))) return; } };
    const box = el('div', { class: 'say' + (full ? ' say-full' : '') },
      el('div', { class: 'say-word' }, el('b', { class: 'en', lang: 'en', 'aria-label': word.w }, letters), el('span', { text: word.th })), full ? spellRow : phon, full && el('div', { class: 'say-tabs' }, tabs),
      full ? el('div', { class: 'say-row' }, mic, next) : el('div', { class: 'say-row' },
        el('button', { class: 'btn round', 'aria-label': 'ฟังเสียง', onclick: () => !busy && VK.speak(word.w) }, '{sound}'), mic,
        el('button', { class: 'btn round', 'aria-label': 'ฟังทีละเสียง', onclick: () => !busy && phon.play() }, '{slow}')),
      msg, !full && next);
    root.append(box); if (full) { msg.textContent = 'ฟังก่อนนะ'; intro(); } else VK.speak(word.w);
    function done(passed) { if (finished) return; finished = true; VK.stopListening(); onDone({ passed, skipped: !passed }); }
    async function go() {
      if (busy) return VK.stopListening();
      busy = true; VK.hush(); calm();
      if (!state.micMode && VK.canRecognise) { state.micMode = await askMic(); VK.save(); if (!box.isConnected || finished) return; }
      mic.classList.add('on'); msg.textContent = 'กำลังฟัง... พูดเลย!';
      if (state.micMode === 'auto' && VK.canRecognise) {
        const r = await recognise(); stop(); if (!box.isConnected) return;
        if (r.error === 'not-allowed' || r.error === 'service-not-allowed') return void (msg.textContent = 'ยังไม่ได้อนุญาตไมโครโฟน ให้ผู้ใหญ่ช่วยเปิดให้นะ');
        if (r.error === 'network' || r.error === 'language-not-supported') { state.micMode = 'local'; msg.textContent = 'ตรวจเสียงอัตโนมัติไม่ได้ตอนนี้ กดไมค์อีกครั้งเพื่ออัดเสียงแล้วฟังเอง'; return; }
        if (r.error) return void (msg.textContent = 'ยังไม่ได้ยินเลย ลองพูดดังๆ อีกครั้ง');
        tries++; const s = VK.scoreSpeech(word.w, r.heard);
        if (s >= 0.7) { busy = true; mic.disabled = true; passed = true; VK.sfx('good'); box.classList.add('ok'); VK.put(msg, s > 0.95 ? '{star}{star}{star} เยี่ยมมาก!' : '{star}{star} เก่งมาก!'); setTimeout(() => box.isConnected && done(true), 1300); }
        else { msg.textContent = tries > 2 ? 'พยายามดีมาก! ฟังอีกครั้งหรือไปต่อได้เลย' : 'เกือบแล้ว! ฟังแล้วลองอีกครั้ง'; full ? VK.speak(word.w) : phon.play(); }
      } else if (VK.canRecord) {
        const url = await record(2600); stop(); if (!box.isConnected) return;
        if (!url) return void (msg.textContent = 'ยังไม่ได้อนุญาตไมโครโฟน ให้ผู้ใหญ่ช่วยเปิดให้นะ');
        msg.textContent = 'ฟังเสียงของหนู แล้วเทียบกับต้นแบบ';
        VK.hush(); const a = mine = new Audio(url); a.onended = () => { if (mine !== a) return; dropMine(); if (box.isConnected && !finished && !busy) VK.speak(word.w); }; a.play().catch(() => { });
        passed = true; next.textContent = 'พูดได้แล้ว!'; next.classList.add('yes');
      } else { stop(); msg.textContent = 'พูดตามเสียงดังๆ ได้เลย แล้วกดไปต่อ'; VK.speak(word.w); }
    }
    function stop() { busy = false; mic.classList.remove('on'); VK._stopListening = null; }
    return box;
  };
  function askMic() {
    return new Promise(res => {
      const pick = v => { d.close(); d.remove(); res(v); };
      const d = el('dialog', { class: 'dlg' }, el('h2', { text: 'ให้ผู้ใหญ่เลือก' }),
        el('p', { text: 'จะฝึกพูดแบบไหนดี เปลี่ยนทีหลังได้ในหน้าตั้งค่า' }),
        VK.canRecord && el('button', { class: 'btn wide', onclick: () => pick('local') }, 'อัดเสียงแล้วฟังเอง', el('small', { text: 'เสียงอยู่ในเครื่องนี้เท่านั้น' })),
        el('button', { class: 'btn wide yes', onclick: () => pick('auto') }, 'ให้เครื่องตรวจเสียง', el('small', { text: 'เบราว์เซอร์อาจส่งเสียงไปตรวจที่ Google หรือ Apple' })));
      d.addEventListener('cancel', e => { e.preventDefault(); pick(VK.canRecord ? 'local' : ''); });
      document.body.append(d); d.showModal();
    });
  }

  // ---------- celebration ----------
  VK.confetti = function () {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = el('div', { class: 'confetti', 'aria-hidden': 'true' });
    for (let i = 0; i < 40; i++) box.append(el('i', { style: `left:${Math.random() * 100}%;background:${['#ff6f7d', '#ffd34d', '#5cc36a', '#4aa8ee', '#b07be8'][i % 5]};animation-delay:${Math.random() * .5}s;animation-duration:${1.6 + Math.random()}s` }));
    document.body.append(box); setTimeout(() => box.remove(), 3300);
  };

  /** See docs/GAME_API.md */
  VK.registerGame = g => VK.games.push(g);
})();
