/* Screens: login, home, category (picture dictionary + games), ABC, play, stickers, settings. */
(function () {
  'use strict';
  const { el } = VK, app = document.getElementById('app'), DATA = window.VK_DATA;
  const byKey = {}; DATA.cats.forEach(c => c.words.forEach(w => { byKey[w.key] = w; }));
  const abcWords = Object.entries(DATA.abc).map(([letter, k]) => ({ letter, word: byKey[k] }));
  const cats = [{ id: 'abc', en: 'A - Z', th: 'ตัวอักษร', color: '#ffd34d', words: abcWords.map(x => x.word).sort((a, b) => a.len - b.len) }, ...DATA.cats];
  const GRADES = { k: ['อนุบาล', 'ตัวอักษร เสียง และคำสั้น', 4], p12: ['ป.1 - ป.2', 'ผสมเสียง อ่านและสะกดคำสั้น', 5], p34: ['ป.3 - ป.4', 'คำไม่เกิน 7 ตัวอักษร', 7], p56: ['ป.5 - ป.6', 'ทุกคำ รวมคำยาก', 99] };
  const DIFF = { k: 'k', p12: 'low', p34: 'low', p56: 'high' }; // difficulty the games understand
  VK.byKey = byKey; VK.GRADES = GRADES; VK.cats = DATA.cats;
  const bucket = n => (n <= 3 ? 3 : n >= 9 ? 9 : n), bucketName = b => (b === 9 ? '9 ตัวขึ้นไป' : b + ' ตัวอักษร');
  const filters = {}; // category id -> chosen length bucket (0 = all)
  let leave = null;   // cleanup for the current screen

  const go = h => { location.hash = h; }, moved = h => location.replace(h); // moved = an old address, not kept for the back button
  const back = (to, label) => el('a', { class: 'btn round', href: to, 'aria-label': label || 'กลับ' }, '{back}');
  function show(cls, ...kids) {
    if (leave) { const f = leave; leave = null; f(); }
    VK.hush(); VK.stopListening();
    document.querySelectorAll('dialog').forEach(d => d.remove());
    app.className = cls; app.replaceChildren(...kids.flat().filter(Boolean)); window.scrollTo(0, 0);
  }
  VK.show = show; VK.go = go; VK.back = back;
  VK.onLeave = f => { leave = f; };
  VK.dialog = function (...kids) {
    const d = el('dialog', { class: 'dlg' }, ...kids);
    d.addEventListener('close', () => { VK.hush(); VK.stopListening(); d.remove(); });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    document.body.append(d); d.showModal(); return d;
  };

  // ---------- login ----------
  function login() {
    let code = '';
    const boxes = [0, 1, 2, 3].map(() => el('i')), msg = el('p', { class: 'hint', role: 'status', text: 'ใส่รหัส 4 ตัวของหนู' });
    const row = el('div', { class: 'code', 'aria-hidden': 'true' }, boxes);
    const draw = () => boxes.forEach((b, i) => { b.textContent = code[i] || ''; b.className = code[i] ? 'on' : ''; });
    function press(k) {
      if (code.length === 4) return;
      VK.sfx('tap'); code = k === 'del' ? code.slice(0, -1) : code + k; draw();
      if (code.length < 4) return;
      const s = VK.db.students.find(x => x.code === code);
      setTimeout(() => {
        if (s) return enter(s);
        code = ''; VK.sfx('bad'); row.classList.add('shake'); msg.textContent = VK.db.students.length ? 'ไม่พบรหัสนี้ ลองอีกครั้งนะ' : 'เครื่องนี้ยังไม่มีรายชื่อ ให้คุณครูเพิ่มก่อน';
        setTimeout(() => { row.classList.remove('shake'); draw(); }, 600);
      }, 180);
    }
    const onKey = e => { if (document.querySelector('dialog[open]')) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    // The code pad only helps when this device has pupils; otherwise playing comes first.
    const pin = el('div', { class: 'pin' }, msg, row, el('div', { class: 'pad' }, [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'].map(k => k === '' ? el('span') : el('button', { class: 'btn', 'aria-label': k === 'del' ? 'ลบ' : String(k), onclick: () => press(String(k)) }, k === 'del' ? '{erase}' : String(k)))));
    const known = VK.db.students.length > 0, start = () => enter(VK.db.guest), teacher = el('a', { class: 'btn', href: '#/teacher', text: 'สำหรับครู' }); pin.hidden = !known;
    const code4 = el('button', { class: 'btn', text: 'ใส่รหัส 4 ตัว', onclick: () => { VK.sfx('tap'); pin.hidden = false; code4.remove(); } });
    show('login' + (known ? ' has-pin' : ''),
      el('div', { class: 'parade', 'aria-hidden': 'true' }, ['animals/elephant', 'animals/dog', 'animals/rabbit', 'animals/lion'].map(k => VK.pic(byKey[k]))),
      el('h1', { class: 'logo en', lang: 'en', text: 'Word Pals' }), el('p', { class: 'tagline', text: 'ผจญภัยในโลกคำศัพท์ภาษาอังกฤษ' }),
      !known && el('button', { class: 'btn yes start', onclick: start }, VK.ico('play'), 'เล่นเลย'), pin,
      el('div', { class: 'login-foot' }, known ? el('button', { class: 'btn yes', text: 'เล่นเลย ไม่ใช้รหัส', onclick: start }) : code4, teacher));
    addEventListener('keydown', onKey); leave = () => removeEventListener('keydown', onKey);
  }
  function enter(s) {
    VK.me = s; try { sessionStorage.setItem('vk-me', s.id); } catch (e) { /* optional */ }
    VK.sfx('good'); go('#/home'); if (location.hash === '#/home') route();
  }
  function logout() { VK.me = null; try { sessionStorage.removeItem('vk-me'); } catch (e) { /* optional */ } go('#/'); }
  function chooseGrade(first) {
    const pick = g => { VK.me.grade = g; VK.save(); if (first) route(); else go('#/home'); };
    show('grade', el('h1', { text: 'หนูเรียนชั้นไหน?' }), el('div', { class: 'grade-list' }, Object.entries(GRADES).map(([g, [name, d]], i) =>
      el('button', { class: 'btn grade-card', onclick: () => pick(g) }, VK.pic(byKey[['animals/duck', 'animals/rabbit', 'animals/tiger', 'animals/elephant'][i]]), el('b', { text: name }), el('small', { text: d })))));
  }

  // ---------- home ----------
  const mastered = words => words.filter(VK.isMastered).length;
  /** The three parts of the program, always in the same order. */
  const PARTS = [['lessons', 'บทเรียน', 'learn', 'ฟัง พูด อ่าน สะกดคำ', 'adv/world-school.webp', ['animals/cat', 'fruit/apple', 'school/book']], ['games', 'เกม', 'play', 'เล่นสนุก ฝึกฟังและจำ', 'adv/world-play.webp', ['toys/robot', 'toys/ball', 'toys/kite']], ['test', 'ทดสอบ', 'rush', 'Pop Quiz จับเวลา', 'adv/world-rush.webp', ['animals/turtle', 'animals/rabbit', 'transport/rocket']]];
  /** Top of a main page: back to the start page, and one tap to the two other parts. */
  const partsBar = VK.partsBar = now => el('header', { class: 'top parts' }, back('#/home', 'หน้าหลัก'), el('nav', { class: 'tabs', 'aria-label': 'เมนูหลัก' }, PARTS.map(([id, th, ico]) => el('a', { class: 'btn tab', href: '#/' + id, 'aria-current': id === now ? 'page' : null }, VK.ico(ico), th))));
  function resume() { // what the big "go on" button starts: the foundations in kindergarten, otherwise the next lesson on the path
    const ns = nextStep(), to = openTo(), last = VK.me.last.replace(/^map:/, ''), at = stages.findIndex(s => s.id === last);
    if (at >= 0 && VK.me.half[last] > 0 && !VK.me.path[last]) return { href: VK.me.last === last ? `#/learn/${at}/go` : `#/stage/${at}/go`, name: stages[at].name, pic: stages[at].words[0] }; // the lesson that was left half done
    if (VK.me.grade === 'k' && ns) return { href: `#/base/${ns[0]}/${ns[1]}`, name: lessons[ns[0]].name, pic: lessons[ns[0]].pic };
    const st = stages[Math.min(to, stages.length - 1)]; return { href: to < stages.length ? `#/stage/${to}/go` : '#/path', name: st.boss != null ? 'ท้า' + st.name : st.name, pic: st.words[0] };
  }
  function home() {
    const me = VK.me, on = resume(), due = VK.dueWords(), pal = VK.palOf(), palCard = el('a', { class: 'pal-chip', href: '#/pal', style: '--c:' + pal.color, 'aria-label': `คู่หู ${pal.th}` }, VK.palPic(), VK.levelBar());
    show('home start-page' + (due.length ? ' has-review' : ''),
      el('header', { class: 'top' },
        el('button', { class: 'who', onclick: logout, 'aria-label': 'เปลี่ยนผู้เล่น' }, VK.pic(byKey[me.avatar] || byKey['animals/cat']), el('span', {}, el('b', { text: me.id === 'guest' ? 'ผู้เล่นทั่วไป' : me.name }), el('small', { text: 'เปลี่ยนผู้เล่น' }))),
        palCard, el('a', { class: 'btn', href: '#/stickers', 'aria-label': `สมุดสติกเกอร์ มี ${me.stars} ดาว` }, '{star} ', String(me.stars)), VK.musicButton(), el('a', { class: 'btn round', href: '#/settings', 'aria-label': 'ตั้งค่า' }, '{settings}')),
      el('nav', { class: 'trio', 'aria-label': 'เมนูหลัก' }, PARTS.map(([id, th, , note, bg, pics]) => el('a', { class: 'part ' + id, href: '#/' + id }, el('span', { class: 'part-art', 'aria-hidden': 'true', style: `background-image:url(${bg})` }, pics.map(k => byKey[k] && VK.pic(byKey[k]))), el('span', { class: 'part-text' }, el('b', { text: th }), el('small', { text: note }))))),
      el('a', { class: 'resume', href: on.href }, VK.pic(on.pic), el('span', {}, el('small', { text: me.stars ? 'เรียนต่อจากครั้งก่อน' : 'เริ่มบทแรก' }), el('b', { text: on.name })), el('span', { class: 'btn yes big' }, VK.ico('next'), me.stars ? 'เล่นต่อ' : 'เริ่ม')),
      due.length > 0 && el('a', { class: 'resume again', href: '#/review' }, VK.pic(due[0]), el('span', {}, el('small', { text: 'คำที่เคยเรียนแล้ว' }), el('b', { text: `ทบทวนวันนี้ ${Math.min(due.length, me.grade === 'k' ? 5 : 8)} คำ` })), el('span', { class: 'btn big' }, VK.ico('star'), 'ทบทวน')));
  }
  /** Today's words: the ones learned before whose day has come back, a few at a time and without a clock. */
  function reviewToday() {
    const n = VK.me.grade === 'k' ? 5 : 8, words = VK.dueWords().slice(0, n); if (!words.length) return go('#/home');
    const pool = [...new Map(words.flatMap(w => cats.find(c => c.id === w.cat).words).map(w => [w.key, w])).values()];
    run(VK.games.find(g => g.id === 'pop'), words, pool, '#/home', stars => { VK.me.stars += stars; VK.save(); const left = VK.dueWords().length; result(stars, words, { title: left ? 'จำได้เยอะเลย!' : 'ทบทวนครบแล้ว!', hint: 'คำที่ยังพลาดจะกลับมาพรุ่งนี้ แตะภาพเพื่อฟังอีกครั้ง' }, left ? el('button', { class: 'btn yes', text: 'ทบทวนต่อ', onclick: reviewToday }) : null, el('a', { class: 'btn' + (left ? '' : ' yes'), href: '#/home', text: 'หน้าหลัก' })); }, { calm: true });
  }
  function lessonsPage() {
    const me = VK.me, found = el('div', { class: 'words' }), grid = VK.worldCards();
    const search = el('input', { type: 'search', placeholder: 'ค้นหาคำ เช่น cat หรือ แมว', 'aria-label': 'ค้นหาคำศัพท์', autocomplete: 'off', oninput: () => {
      const q = search.value.trim().toLowerCase(); grid.hidden = heroes.hidden = pick.hidden = !!q;
      const hit = q ? Object.values(byKey).filter(w => w.w.toLowerCase().includes(q) || w.th.includes(q)).sort((a, b) => (a.w.toLowerCase().indexOf(q) + 99) % 99 - (b.w.toLowerCase().indexOf(q) + 99) % 99 || a.len - b.len).slice(0, 24) : [];
      found.replaceChildren(...hit.map(w => wordCard(w, hit)), ...(q && !hit.length ? [el('p', { text: 'ไม่พบคำนี้' })] : []));
    } });
    const to = openTo(), at = Math.min(to, stages.length - 1), st = stages[at], land = VK.regionOf(at), fresh = !stages.some(x => me.path[x.id]);
    // One tap on the scene starts (or continues) the next lesson.
    const hero = el('section', { class: 'hero adventure', style: `background-image:url(${VK.sceneUrl(land)})` },
      el('span', { class: 'hero-label' }, el('b', { text: `ด่าน ${at - VK.REGIONS[land].from + 1}: ${st.name}` }), el('span', { text: me.id === 'guest' ? VK.REGIONS[land].th : `ไปผจญภัยกัน ${me.name}` })),
      el('span', { class: 'hero-words', 'aria-hidden': 'true' }, st.boss != null ? el('img', { class: 'hero-boss', src: VK.bossUrl(land, false), alt: '' }) : st.words.slice(0, 4).map(w => VK.pic(w))),
      VK.palPic('hero-pal'), el('span', { class: 'hero-go' }, el('a', { class: 'btn', href: '#/path', text: '{map} แผนที่' }), el('a', { class: 'btn yes big hero-play', href: to < stages.length ? `#/stage/${at}/go` : '#/path' }, VK.ico('play'), fresh ? 'เริ่มเล่น' : 'เล่นต่อ')));
    const mode = (cls, href, pic, title, note) => el('a', { class: 'mode ' + cls, href }, pic, el('span', {}, el('b', { text: title }), el('small', { text: note })));
    const ns = nextStep(), base = mode('base', '#/basics', VK.pic(lessons[ns ? ns[0] : 0].pic), 'พื้นฐาน A-Z', ns ? `บทที่ ${ns[0] + 1}: ${lessons[ns[0]].name}` : 'เล่นครบทุกบทแล้ว!'), book = mode('sticker', '#/stickers', VK.ico('star'), 'สมุดสติกเกอร์', `ได้แล้ว ${Object.values(byKey).filter(VK.isMastered).length} ใบ`);
    const heroes = el('div', { class: 'heroes' }, me.grade === 'k' ? [el('div', { class: 'modes' }, base, book), hero] : [hero, el('div', { class: 'modes' }, base, book)]), pick = el('h2', { class: 'pick', text: 'เลือกหมวดคำศัพท์' });
    show('home lessons-page', partsBar('lessons'), el('label', { class: 'search' }, search), found, pick, grid, heroes);
  }

  // ---------- dictionary ----------
  function wordCard(w, list) {
    return el('button', { class: 'word' + (VK.isMastered(w) ? ' got' : ''), onclick: () => wordDialog(w, list) }, VK.pic(w), el('b', { class: 'en', lang: 'en', text: w.w }), el('span', { text: w.th }));
  }
  function wordDialog(word, list) {
    const d = VK.dialog(); d.classList.add('entry');
    const move = n => draw(list[(list.indexOf(word) + n + list.length) % list.length]);
    d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); });
    function draw(w) {
      word = w; VK.stopListening();
      const at = w.ex.search(new RegExp('\\b' + w.w + '\\b', 'i')), say = el('div'), phon = VK.phonicsRow(w);
      d.replaceChildren(el('button', { class: 'btn round shut', 'aria-label': 'ปิด', onclick: () => d.close() }, '{close}'),
        el('button', { class: 'entry-pic', 'aria-label': 'ฟังคำว่า ' + w.w, onclick: () => VK.speak(w.w) }, VK.pic(w)),
        el('h2', { class: 'en', lang: 'en', text: w.w }), el('button', { class: 'th', onclick: () => VK.sayThai(w) }, w.th, ' {sound}'), phon,
        el('button', { class: 'ex', onclick: () => VK.speak(w.ex).then(ok => ok && d.isConnected && VK.device.thai && VK.sayThaiSentence(w)) }, el('span', { class: 'en', lang: 'en' }, '{sound} ', w.ex.slice(0, at), el('mark', { text: w.ex.slice(at, at + w.w.length) }), w.ex.slice(at + w.w.length)), el('small', { text: w.exTh })),
        el('div', { class: 'row' }, el('button', { class: 'btn round', 'aria-label': 'คำก่อนหน้า', onclick: () => move(-1) }, '{back}'),
          el('button', { class: 'btn', onclick: () => VK.speak(w.w, { th: w }) }, '{sound} ฟัง'), el('button', { class: 'btn', onclick: () => phon.play() }, '{phonics} ทีละเสียง'),
          el('button', { class: 'btn yes', onclick: () => { say.replaceChildren(); VK.speakPanel(say, w, r => { if (r.passed) credit(w); say.replaceChildren(); }); say.scrollIntoView({ block: 'nearest' }); } }, '{mic} พูด'),
          el('button', { class: 'btn round', 'aria-label': 'คำถัดไป', onclick: () => move(1) }, '{next}')), say);
      VK.speak(w.w, { th: w });
    }
    draw(word);
  }
  function credit(w) { VK.remember(w, true); VK.me.hits[w.key] = (VK.me.hits[w.key] || 0) + 1; VK.log({ ok: 1 }); VK.addXp(VK.XP.word); }

  const onShelf = (g, id) => !g.hidden && (!g.base || g.id === 'shadow') && !(g.id === 'shadow' && ['colors', 'calendar'].includes(id)); // other foundation games need letters, not a category
  const FUN = VK.FUN = ['echo', 'shop', 'hide', 'spot', 'robot', 'beats'], SHELVES = [['ฟังแล้วจำ', FUN], ['ฟังและดูภาพ', ['learn', 'listen', 'pop', 'jigsaw', 'balloon', 'memory', 'shadow']], ['อ่านและสะกด', ['quiz', 'match', 'blend', 'missing', 'spell']], ['ฝึกพูด', ['speak']]];
  function category(id, tab) {
    const c = cats.find(x => x.id === id); if (!c) return go('#/home'); if (tab === 'games') return moved('#/games/' + id);
    const levels = [...new Set(c.words.map(w => bucket(w.len)))], f = filters[id] || 0;
    const set = v => { filters[id] = v; VK.sfx('tap'); category(id); };
    const chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'เลือกความยาวคำ' }, [0, ...levels].map(v => el('button', { class: 'btn chip', 'aria-pressed': String(v === f), text: v ? bucketName(v) : 'ทุกคำ', onclick: () => set(v) })));
    show('category', el('header', { class: 'world-top', style: `background-image:url(${VK.sceneOf(id)})` }, back(id === 'abc' ? '#/abc' : '#/cat/' + id), el('h1', {}, c.th, el('small', { class: 'en', lang: 'en', text: c.en })), c.cover && VK.pic(byKey[c.cover], 'world-top-pic')),
      chips,
      levels.filter(v => !f || v === f).map(v => { const ws = c.words.filter(w => bucket(w.len) === v); return el('section', { style: '--c:' + c.color }, el('h2', { text: bucketName(v) }), el('div', { class: 'words' }, ws.map(w => wordCard(w, c.words)))); }));
  }

  // ---------- games: choose the words (or leave them mixed), then a game ----------
  const MIXED = { id: 'all', th: 'รวมทุกหมวด', words: null };
  function gamesPage(id) {
    const c = id && id !== 'all' ? cats.find(x => x.id === id) : MIXED; if (!c) return go('#/games');
    const all = VK.games.filter(g => onShelf(g, c.id)), rest = all.filter(g => !SHELVES.some(s => s[1].includes(g.id))), card = (g, href) => el('a', { class: 'game', href, title: g.desc }, el('span', { class: 'g-ico', text: g.icon }), el('b', { text: g.th }));
    const chip = x => el('a', { class: 'cat-chip', href: x === MIXED ? '#/games' : '#/games/' + x.id, 'aria-current': x === c ? 'true' : null }, x === MIXED ? VK.ico('star') : x.id === 'abc' ? el('span', { class: 'en chip-abc', lang: 'en', text: 'Aa' }) : VK.pic(byKey[x.cover]), el('span', { text: x.th })), row = el('nav', { class: 'cat-chips', 'aria-label': 'เลือกหมวดคำ' }, [MIXED, ...cats].map(chip));
    show('games-page', partsBar('games'), row,
      SHELVES.map(([name, ids], i) => { const gs = [...ids.map(x => all.find(g => g.id === x)).filter(Boolean), ...(i === 1 ? rest : [])]; return gs.length > 0 && el('div', { class: 'shelf' }, el('h2', { text: name }), el('div', { class: 'games' }, gs.map(g => card(g, `#/play/${c.id}/${g.id}`)))); }),
      c === MIXED && el('div', { class: 'shelf' }, el('h2', { text: 'ตัวอักษร เลข และสี' }), el('div', { class: 'games' }, VK.games.filter(g => g.base && g.id !== 'shadow').map(g => card(g, '#/free/' + g.id)))));
    const cur = row.querySelector('[aria-current]'); if (cur) row.scrollLeft = cur.offsetLeft - row.offsetLeft - row.clientWidth / 2 + cur.offsetWidth / 2;
  }

  // ---------- A-Z ----------
  function abc(letter) {
    const i = abcWords.findIndex(x => x.letter === letter), at = i < 0 ? 0 : i, { word } = abcWords[at], L = abcWords[at].letter.toUpperCase();
    const say = async () => await VK.sayLetter(L) && await VK.sayLetterSound(L.toLowerCase()) && VK.speak(word.w, { th: word });
    show('abc', el('header', { class: 'top' }, back('#/world/6'), el('h1', {}, el('span', { class: 'en', lang: 'en', text: 'A - Z' }), el('small', { text: 'ตัวอักษร' })), el('a', { class: 'btn yes', href: '#/games/abc', text: '{play} เล่นเกม' })),
      el('div', { class: 'abc-main' }, el('button', { class: 'abc-card', onclick: say, 'aria-label': `ฟัง ${L} ${word.w}` }, el('span', { class: 'abc-big en', lang: 'en', text: L + L.toLowerCase() }), VK.pic(word),
        el('span', { class: 'abc-word en', lang: 'en' }, [...word.w].map(ch => ch === L.toLowerCase() ? el('mark', { text: ch }) : ch)), el('span', { text: word.th })),
        el('div', { class: 'abc-side' }, el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => VK.sayLetter(L) }, '{sound} ชื่อตัวอักษร'), el('button', { class: 'btn', onclick: () => VK.sayLetterSound(L.toLowerCase()) }, `{phonics} เสียงของ ${L.toLowerCase()}`)),
        el('nav', { class: 'abc-grid', 'aria-label': 'เลือกตัวอักษร' }, abcWords.map(x => el('button', { class: 'btn en', lang: 'en', 'aria-current': x.letter === L.toLowerCase() ? 'true' : null, text: x.letter.toUpperCase(), onclick: () => { history.replaceState(null, '', '#/abc/' + x.letter); abc(x.letter); } }))))));
    if (letter) say();
  }

  // ---------- play ----------
  function play(catId, gameId) {
    const mixed = catId === 'all', c = mixed ? MIXED : cats.find(x => x.id === catId), g = VK.games.find(x => x.id === gameId), home = mixed ? '#/games' : '#/games/' + catId; if (!c || !g || !onShelf(g, catId)) return go('#/games');
    const me = VK.me, max = GRADES[me.grade][2], size = me.grade === 'k' ? 5 : 8, pool = mixed ? VK.mixPool().filter(w => w.cat !== 'colors') : c.words;
    const fit = mixed ? VK.mixWords(size + 4).filter(w => w.cat !== 'colors') : c.words.filter(w => w.len <= max);
    // Words that are still hard come first; fill up with the nearest word lengths when a level is small.
    const need = w => (VK.isMastered(w) ? 2 : 0) - Math.min(1, (me.miss[w.key] || 0) / 3) + Math.random();
    let words = fit.map(w => [need(w), w]).sort((a, b) => a[0] - b[0]).slice(0, size).map(x => x[1]);
    if (words.length < 4) { const mid = max; words = words.concat(pool.filter(w => !words.includes(w)).sort((a, b) => Math.abs(a.len - mid) - Math.abs(b.len - mid)).slice(0, 4 - words.length)); }
    words = VK.shuffle(words).sort((a, b) => a.len - b.len);
    run(g, words, pool, home, (stars, used) => { me.stars += stars; VK.save(); result(stars, used.length > 2 ? used : words, el('button', { class: 'btn yes', text: 'เล่นอีกครั้ง', onclick: () => play(catId, gameId) }), el('a', { class: 'btn', href: home, text: 'เลือกเกมอื่น' })); });
  }
  /** Run one game round; done(stars) when it is finished. */
  function run(g, words, pool, exit, done, extra) {
    const me = VK.me, bar = el('i'), root = el('div', { class: 'play-root' }), cleanups = [], right = new Set(), start = Date.now();
    let alive = true, over = false, misses = 0, total = words.length, asked = 0; const used = new Map(); // the words really asked
    const from = me.xp, fresh = VK.levelBar(), buddy = el('span', { class: 'buddy' }, VK.palPic(), fresh);
    const cheer = () => { fresh.to(me.xp); buddy.classList.remove('hop'); void buddy.offsetWidth; buddy.classList.add('hop'); const f = el('i', { class: 'plus', text: '+' + VK.XP.word }); buddy.append(f); setTimeout(() => f.remove(), 900); };
    app.style.setProperty('--scene', `url("${new URL(words[0] && words[0].cat ? VK.sceneOf(words[0].cat) : 'adv/world-play.webp', document.baseURI).href}")`);
    show('play', el('header', { class: 'top' }, back(exit, 'ออกจากเกม'), el('div', { class: 'bar big', role: 'img', 'aria-label': 'ความคืบหน้า' }, bar), !extra?.head && el('b', { class: 'g-name', text: `${g.icon} ${g.th}` }), buddy), extra?.head, root);
    const spent = () => Math.min(900, Math.round((Date.now() - start) / 1000));
    leave = () => { alive = false; cleanups.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); if (!over) VK.log({ sec: spent() }); };
    g.start(root, {
      words, pool, letters: [], family: null, ...extra, grade: DIFF[me.grade], alive: () => alive, onCleanup: fn => cleanups.push(fn),
      progress: (n, t) => { total = Math.max(total, t || 0); bar.style.width = (t ? Math.min(100, n / t * 100) : 0) + '%'; },
      count: n => { asked = n; }, // words really played, when the progress bar counts smaller steps
      correct: w => { if (!alive || right.has(w.key)) return; right.add(w.key); used.set(w.key, w); VK.sfx('good'); credit(w); cheer(); },
      wrong: w => { if (!alive) return; misses++; used.set(w.key, w); VK.sfx('bad'); me.miss[w.key] = (me.miss[w.key] || 0) + 1; VK.remember(w, false); VK.log({ miss: 1 }); },
      finish: () => { if (!alive || over) return; over = true; VK.log({ rounds: 1, sec: spent() }); const n = asked || total, stars = misses <= n * .25 ? 3 : misses <= n * .75 ? 2 : 1; gainFrom = from; if (!extra?.quiet) VK.addXp(stars * VK.XP.star); done(stars, [...used.values()]); }
    });
  }
  VK.run = run;
  let gainFrom = 0; // EXP before the round, for the result page
  /** opt (optional object after the words): title, note, hint, from = EXP at the start, soft = no fanfare. */
  const result = VK.result = function (stars, words, ...buttons) {
    const opt = buttons[0] && !(buttons[0] instanceof Node) ? buttons.shift() : {}, xp = VK.xpPanel(opt.from ?? gainFrom, opt.note, opt.soft);
    show('result', !opt.soft && el('div', { class: 'result-stars', role: 'img', 'aria-label': `ได้ ${stars} ดาว` }, [1, 2, 3].map(n => el('span', { class: n <= stars ? 'on' : '', style: `animation-delay:${n * .18}s`, text: '{star}' }))),
      el('h1', { text: opt.title || ['ทำได้ดี!', 'เก่งมาก!', 'สุดยอดเลย!'][stars - 1] }), xp, el('div', { class: 'row' }, buttons), el('p', { text: opt.hint || 'แตะภาพเพื่อฟังอีกครั้ง' }),
      el('div', { class: 'words' + (words.length < 5 ? ' few' : '') }, words.map(w => el('button', { class: 'word' + (VK.isMastered(w) ? ' got' : ''), onclick: () => VK.speak(w.w, { th: w }) }, VK.pic(w), el('b', { class: 'en', lang: 'en', text: w.w }), el('span', { text: w.th })))));
    if (!opt.soft) { VK.sfx('win'); VK.confetti(); }
  };

  // ---------- chapters of 3-6 words, easy to hard; also the adventure path, where every 5th stop is a review ----------
  const stages = (() => {
    const out = [], left = {}; let run5 = [];
    for (const b of [3, 4, 5, 6, 7, 8, 9]) for (const c of DATA.cats) {
      const ws = (left[c.id] || []).concat(c.words.filter(w => !w.add && bucket(w.len) === b)); left[c.id] = [];
      while (ws.length) {
        if (ws.length < 4 && b < 9) { left[c.id] = ws; break; }
        const part = ws.splice(0, ws.length < 8 ? (ws.length > 5 ? 4 : ws.length) : 4), prev = out.findLast(x => !x.review && x.cat === c.id);
        if (part.length < 3 && prev) { // no 1-2 word chapters: borrow from the one before, or join it (never more than 6 words)
          const need = 3 - part.length;
          if (prev.words.length - need >= 3) part.unshift(...prev.words.splice(-need));
          else { prev.words.push(...part); run5.push(...part); continue; }
        }
        out.push({ id: part[0].key, cat: c.id, name: c.th, color: c.color, words: part, pool: c.words, level: b });
        run5.push(...part);
        if (out.filter(x => !x.review).length % 4 === 0) { out.push({ id: 'review-' + part[0].key, review: true, name: 'ทบทวน', color: '#ffd34d', words: run5, pool: Object.values(byKey).filter(w => w.len <= b && w.cat !== 'calendar'), level: b }); run5 = []; }
      }
    }
    const end = out[out.length - 1]; // the adventure always ends on a review (the last boss), never on a chapter
    if (!end.review) out.push({ id: 'review-end', review: true, name: 'ทบทวน', color: '#ffd34d', words: run5.length ? run5 : end.words, pool: Object.values(byKey).filter(w => w.cat !== 'calendar'), level: 9 });
    return out;
  })();
  VK.stages = stages; VK.makeRegions(stages);
  // Extra chapters for words added later: only in the worlds, always open, never on the adventure path.
  VK.bonus = DATA.cats.flatMap(c => { const ws = c.words.filter(w => w.add), out = []; for (let i = 0; i < ws.length; i += 4) out.push({ id: ws[i].key, cat: c.id, name: c.th, color: c.color, words: ws.slice(i, i + 4), pool: c.words, level: 9, bonus: true }); return out; });
  VK.gradeStart = g => ({ p34: stages.findIndex(s => s.level > 3), p56: stages.findIndex(s => s.level > 5) }[g] || 0);
  const openTo = VK.openTo = () => { const pre = VK.me.start >= 0 ? VK.me.start : VK.gradeStart(VK.me.grade); let i = stages.findIndex((s, n) => n >= pre && !VK.me.path[s.id]); return i < 0 ? stages.length : i; };
  function path(n) {
    const at = openTo(), k = n === undefined || n === '' ? VK.regionOf(Math.min(at, stages.length - 1)) : Number(n), r = VK.REGIONS[k];
    if (!r || !VK.landOpen(k, at)) return go('#/path'); VK.regionMap(k, at);
  }
  /** skip = the child challenges the boss of an open region early; a win (at most 1 miss in 4) opens the next region. */
  function stage(n, skip) {
    const i = Number(n), s = stages[i], me = VK.me, at = openTo(); if (!s) return go('#/path');
    const jump = skip === 'skip' && s.boss != null && i > at && VK.landOpen(s.boss, at); if (i > at && !me.path[s.id] && !jump) return go('#/path');
    if (!s.review) return VK.chapter(i, 'map', skip === 'go');
    const boss = s.boss != null, words = VK.sample(s.words, jump ? 10 : boss && me.grade === 'k' ? 6 : 8).sort((a, b) => a.len - b.len), map = '#/path/' + VK.regionOf(i);
    const missMax = Math.floor(words.length * .25);
    run(gameOf(boss ? 'boss' : 'pop'), words, s.pool, map, stars => {
      if (jump && stars < 3) {
        return result(stars, words, { title: 'เกือบแล้ว! ฝึกอีกนิดนะ', soft: true, note: `ยังข้ามไม่ได้ ต้องพลาดไม่เกิน ${missMax} ครั้ง` }, el('a', { class: 'btn yes', href: '#/stage/' + at, text: 'ฝึกในดินแดนนี้ก่อน {next}' }), el('button', { class: 'btn', text: 'ท้าอีกครั้ง', onclick: () => stage(n, skip) }), el('a', { class: 'btn', href: map, text: 'ดูแผนที่' }));
      }
      let note = ''; if (jump) me.start = Math.min(i + 1, stages.length - 1);
      if (!me.path[s.id]) { VK.addXp(boss ? VK.XP.boss : VK.XP.stage); note = boss ? `${s.name}เป็นเพื่อนใหม่ของหนูแล้ว!` : 'รวมโบนัสผ่านด่านใหม่'; }
      me.stars += stars; me.path[s.id] = Math.max(me.path[s.id] || 0, stars); VK.save();
      result(stars, words, { note }, stages[i + 1] && el('a', { class: 'btn yes', href: '#/stage/' + (i + 1), text: 'ด่านต่อไป {next}' }), el('button', { class: 'btn', text: 'เล่นซ้ำ', onclick: () => stage(n) }), el('a', { class: 'btn', href: map, text: 'ดูแผนที่' }));
    }, boss ? { boss: s.boss, missMax: jump ? missMax : null } : null);
  }

  // ---------- foundations (kindergarten - grade 2): sounds, letters, word families, numbers, colours, shapes ----------
  const lessons = (() => {
    const out = [], K = k => byKey[k], N = (...ws) => ws.map(w => K('numbers/' + w)), short = VK.allWords.filter(w => w.len <= 5 && w.cat !== 'calendar' && w.cat !== 'position');
    const add = (id, name, pic, color, steps) => out.push({ id, name, pic, color, steps: steps.map(([game, words, extra]) => ({ game, words: words.filter(Boolean), ...extra })) });
    const PLAY = ['listen', 'balloon', 'shadow', 'jigsaw', 'pop', 'memory', 'sort'], pairs = ['sa', 'tp', 'in', 'md', 'go', 'ck', 'eu', 'rh', 'bf', 'lj', 'vw', 'xy', 'zq'].map(x => [...x]);
    const teams = [['sh', 'ch'], ['th', 'ck'], ['ng', 'ee'], ['oo', 'ai'], ['oa', 'ar'], ['or', 'wh']], fams = VK.families.slice(0, 16); let f = 0; const seen = [];
    const family = () => { const x = fams[f++]; if (x) add('fam-' + x.rime + x.words[0].w, 'ตระกูลคำ -' + x.rime, x.words[0], '#ffd0a8', [['family', x.words.slice(0, 5), { family: x }], ['blend', x.words.slice(0, 5)], [f % 2 ? 'spell' : 'missing', x.words.slice(0, 5)]]); };
    const own = ls => { const a = ls.flatMap(l => (l.length > 1 || l === 'x' ? VK.wordsWith(l) : VK.wordsStarting(l)).filter(w => !['calendar', 'numbers', 'position'].includes(w.cat)).slice(0, 4)); for (const w of short) { if (a.length >= 5) break; if (!a.includes(w)) a.push(w); } return [...new Set(a)].sort((x, y) => x.len - y.len).slice(0, 8); };
    pairs.forEach((ls, i) => {
      seen.push(...ls); const ws = own(ls), read = ws.filter(w => VK.units(w).length <= 4).slice(0, 5);
      add('abc-' + ls.join(''), 'เสียง ' + ls.join(' และ '), VK.letterWord(ls[0]), '#ffe38a', [['meet', ws, { letters: ls }], ['trace', ws, { letters: ls }], ['feed', ws, { letters: ls }], [PLAY[i % PLAY.length], ws], ['blend', read.length > 2 ? read : ws.slice(0, 5)]]);
      if (i === 2) add('num-1', 'เลข 1-5', K('numbers/three'), '#a9dcff', [['count', N('one', 'two', 'three', 'four', 'five')], ['listen', N('one', 'two', 'three', 'four', 'five')], ['memory', N('one', 'two', 'three', 'four', 'five')]]);
      if (i === 4) add('col-1', 'สี 1', K('colors/red'), '#e3d0ff', [['paint', ['red', 'blue', 'green', 'yellow', 'pink'].map(c => K('colors/' + c))], ['pop', ['red', 'blue', 'green', 'yellow', 'pink'].map(c => K('colors/' + c))], ['learn', ['red', 'blue', 'pink'].map(c => K('colors/' + c))]]);
      if (i === 6) add('num-2', 'เลข 6-10', K('numbers/seven'), '#a9dcff', [['count', N('six', 'seven', 'eight', 'nine', 'ten')], ['balloon', N('six', 'seven', 'eight', 'nine', 'ten')], ['quiz', N('six', 'seven', 'eight', 'nine', 'ten')]]);
      if (i === 8) add('shape-1', 'รูปทรง 1', K('shapes/circle'), '#b9ecc4', [['shadow', ['circle', 'square', 'triangle', 'heart', 'oval'].map(c => K('shapes/' + c))], ['listen', ['circle', 'square', 'triangle', 'heart', 'oval'].map(c => K('shapes/' + c))], ['memory', ['circle', 'square', 'triangle', 'heart', 'oval'].map(c => K('shapes/' + c))]]);
      if (i === 10) add('col-2', 'สี 2', K('colors/purple'), '#e3d0ff', [['paint', ['black', 'white', 'brown', 'orange', 'purple'].map(c => K('colors/' + c))], ['balloon', ['black', 'white', 'brown', 'orange', 'purple'].map(c => K('colors/' + c))], ['quiz', ['black', 'white', 'brown', 'orange', 'purple'].map(c => K('colors/' + c))]]);
      if (i >= 3) family();
      if (i % 3 === 2 || i === 12) { const ls2 = seen.slice(-6), ws2 = own(ls2); add('rev-' + ls2.join(''), 'ทบทวน ' + ls2.join(' '), VK.letterWord(ls2[1]), '#ffb8c4', [['twins', ws2, { letters: ls2 }], ['train', ws2, { letters: ls2 }], ['pop', ws2]]); }
    });
    teams.forEach((ls, i) => { const ws = own(ls); add('team-' + ls.join('-'), 'เสียง ' + ls.join(' และ '), ws[0], '#c9ecff', [['meet', ws, { letters: ls }], ['feed', ws, { letters: ls }], ['blend', ws.slice(0, 5)], [i % 2 ? 'spell' : 'missing', ws.slice(0, 5)]]); family(); });
    add('num-3', 'เลข 11-15', K('numbers/twelve'), '#a9dcff', [['count', N('eleven', 'twelve', 'thirteen')], ['listen', N('eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen')], ['quiz', N('eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen')]]);
    add('num-4', 'เลข 16-20', K('numbers/twenty'), '#a9dcff', [['count', N('sixteen', 'twenty')], ['balloon', N('sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty')], ['memory', N('sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty')]]);
    while (f < fams.length) family();
    return out;
  })();
  VK.lessons = lessons;
  const stepKey = (l, n) => `b-${l.id}-${n}`, gameOf = id => VK.games.find(g => g.id === id);
  const poolFor = ws => { const c = DATA.cats.find(x => x.id === ws[0].cat); return ['numbers', 'colors', 'shapes'].includes(ws[0].cat) ? c.words : VK.allWords.filter(w => w.len <= 6 && !['numbers', 'colors', 'shapes', 'calendar', 'position'].includes(w.cat)); };
  const nextStep = () => { for (let l = 0; l < lessons.length; l++) for (let n = 0; n < lessons[l].steps.length; n++) if (!VK.me.path[stepKey(lessons[l], n)]) return [l, n]; return null; };
  function basics() {
    const me = VK.me, now = nextStep(), done = lessons.reduce((a, l) => a + l.steps.filter((_, n) => me.path[stepKey(l, n)]).length, 0);
    const SET = 6, sets = [...Array(Math.ceil(lessons.length / SET))].map((_, i) => lessons.slice(i * SET, i * SET + SET)), count = ls => ls.reduce((a, l) => a + l.steps.filter((_, n) => me.path[stepKey(l, n)]).length, 0);
    const card = (l, i) => el('section', { class: 'lesson' + (now && now[0] === i ? ' now' : ''), style: '--c:' + l.color }, VK.pic(l.pic), el('h2', { text: `${i + 1}. ${l.name}` }),
      el('div', { class: 'steps' }, l.steps.map((s, n) => { const g = gameOf(s.game), stars = me.path[stepKey(l, n)]; return el('a', { class: 'step' + (stars ? ' done' : now && now[0] === i && now[1] === n ? ' next' : ''), href: `#/base/${i}/${n}`, title: g.th, 'aria-label': `${g.th}${stars ? ` ได้ ${stars} ดาว` : ''}` }, el('span', { text: g.icon }), stars && el('small', { text: '{star}'.repeat(stars) })); })));
    const cur = now && lessons[now[0]], g = cur && gameOf(cur.steps[now[1]].game);
    show('basics', el('header', { class: 'top' }, back('#/lessons'), el('h1', {}, 'พื้นฐาน A-Z', el('small', { text: 'เสียง ตัวอักษร เลข สี และรูปทรง' }))),
      cur && el('a', { class: 'hero base', href: `#/base/${now[0]}/${now[1]}` }, VK.pic(cur.pic), el('span', {}, el('b', { text: `บทที่ ${now[0] + 1}: ${cur.name}` }), el('span', { text: `${g.th} (กิจกรรม ${now[1] + 1} จาก ${cur.steps.length})` })), el('span', { class: 'btn yes big' }, VK.ico('play'), done ? 'เล่นต่อ' : 'เริ่มเล่น')),
      sets.map((ls, k) => { const all = ls.reduce((a, l) => a + l.steps.length, 0), ok = count(ls), d = el('details', { class: 'set' }, el('summary', {}, el('b', { text: `ชุดที่ ${k + 1}` }), el('span', { class: 'set-pics', 'aria-hidden': 'true' }, ls.map(l => VK.pic(l.pic))), el('span', { class: 'set-n', text: ok === all ? '{check} ครบแล้ว' : `${ok}/${all}` }), VK.ico('down')), el('div', { class: 'lessons' }, ls.map((l, i) => card(l, k * SET + i)))); d.open = now ? Math.floor(now[0] / SET) === k : !k; return d; }));
  }
  function base(a, b) {
    const l = lessons[+a], n = +b, s = l && l.steps[n], me = VK.me; if (!s) return go('#/basics');
    run(gameOf(s.game), s.words, poolFor(s.words), '#/basics', stars => {
      const k = stepKey(l, n); me.path[k] = Math.max(me.path[k] || 0, stars); me.stars += stars; VK.save();
      const to = l.steps[n + 1] ? [+a, n + 1] : lessons[+a + 1] && [+a + 1, 0];
      result(stars, s.words, to && el('a', { class: 'btn yes', href: `#/base/${to[0]}/${to[1]}` }, 'ต่อไป ', gameOf(lessons[to[0]].steps[to[1]].game).icon), el('button', { class: 'btn', text: 'เล่นซ้ำ', onclick: () => base(a, b) }), el('a', { class: 'btn', href: '#/basics', text: 'แผนที่' }));
    }, { letters: s.letters || [], family: s.family || null });
  }
  function free(id) {
    const g = gameOf(id); if (!g || !g.base) return go('#/games');
    const easy = VK.allWords.filter(w => w.len <= 5 && !['calendar', 'position', 'numbers', 'colors', 'shapes'].includes(w.cat)), src = id === 'paint' ? DATA.cats.find(c => c.id === 'colors').words : id === 'count' ? DATA.cats.find(c => c.id === 'numbers').words.filter(w => VK.numberOf(w.w) <= 10) : id === 'sort' ? VK.sample(['animals', 'food', 'fruit', 'clothes', 'transport', 'body'], 1).flatMap(c => DATA.cats.find(x => x.id === c).words) : easy;
    const fam = VK.sample(VK.families, 1)[0], letters = VK.sample([...'abcdefghijklmnoprstuvwyz'], 3), words = id === 'family' ? fam.words.slice(0, 5) : ['meet', 'trace', 'feed', 'twins', 'train'].includes(id) ? letters.map(VK.letterWord) : VK.sample(src, 6).sort((x, y) => x.len - y.len);
    run(g, words, id === 'paint' || id === 'count' ? src : poolFor(words), '#/games', stars => { VK.me.stars += stars; VK.save(); result(stars, words, el('button', { class: 'btn yes', text: 'เล่นอีกครั้ง', onclick: () => free(id) }), el('a', { class: 'btn', href: '#/games', text: 'เลือกเกมอื่น' })); }, { letters, family: fam });
  }

  // ---------- stickers, settings ----------
  function stickers() {
    const got = Object.values(byKey).filter(VK.isMastered);
    show('stickers', el('header', { class: 'top' }, back('#/home'), el('h1', {}, 'สมุดสติกเกอร์', el('small', { text: `${got.length} จาก ${Object.keys(byKey).length} ใบ` }))),
      el('p', { class: 'hint', text: `ตอบคำเดิมถูกครบ ${VK.MASTER} ครั้ง จะได้สติกเกอร์ของคำนั้น` }),
      got.length ? el('div', { class: 'words' }, got.map(w => wordCard(w, got))) : el('div', { class: 'empty' }, VK.pic(byKey['animals/panda']), el('p', { text: 'ยังไม่มีสติกเกอร์ ไปเล่นเกมกันเถอะ' }), el('a', { class: 'btn yes', href: '#/games', text: 'ไปเล่นเกม' })));
  }
  function settings() {
    const pick = (cur, opts, set) => el('div', { class: 'row left' }, opts.map(([v, t]) => el('button', { class: 'btn chip', 'aria-pressed': String(v === cur), text: t, onclick: () => { set(v); VK.save(); settings(); } })));
    const d = VK.device;
    show('settings', el('header', { class: 'top' }, back('#/home'), el('h1', { text: 'ตั้งค่า' })),
      el('section', { class: 'panel' }, el('h2', { text: 'ระดับชั้น' }), pick(VK.me.grade, Object.entries(GRADES).map(([g, x]) => [g, x[0]]), v => { VK.me.grade = v; })),
      el('section', { class: 'panel' }, el('h2', { text: 'จุดเริ่มผจญภัย' }), el('p', { text: 'ถ้าด่านตอนนี้ง่ายไป ทำแบบทดสอบสั้นๆ เพื่อเริ่มในดินแดนที่เหมาะกับหนู' }), el('div', { class: 'row left' }, el('a', { class: 'btn', href: '#/placement', text: 'ทดสอบหาจุดเริ่ม' }))),
      el('section', { class: 'panel' }, el('h2', { text: 'เพลงเปียโนหน้าหลัก' }), pick(d.music !== false, [[true, 'เปิด'], [false, 'ปิด']], v => VK.music(v))),
      el('section', { class: 'panel' }, el('h2', { text: 'เสียงเอฟเฟกต์และเสียงกดปุ่ม' }), pick(d.sound, [[true, 'เปิด'], [false, 'ปิด']], v => { d.sound = v; })),
      el('section', { class: 'panel' }, el('h2', { text: 'เสียงคำแปลภาษาไทย' }), pick(d.thai, [[true, 'เปิด'], [false, 'ปิด']], v => { d.thai = v; })),
      el('section', { class: 'panel' }, el('h2', { text: 'การฝึกพูด' }), pick(d.micMode, [...(VK.canRecord ? [['local', 'อัดแล้วฟังเอง']] : []), ...(VK.canRecognise ? [['auto', 'ให้เครื่องตรวจเสียง']] : [])], v => { d.micMode = v; }),
        el('p', { text: 'แบบอัดเอง เสียงไม่ออกจากเครื่อง ส่วนแบบตรวจเสียง เบราว์เซอร์อาจส่งเสียงไปที่ Google หรือ Apple และมักต้องต่ออินเทอร์เน็ต' })),
      el('section', { class: 'panel' }, el('h2', { text: 'เล่นแบบไม่ใช้อินเทอร์เน็ต' }), el('p', { id: 'offline', role: 'status', text: offline })));
  }

  // ---------- routing ----------
  function route() {
    const [page, a, b] = location.hash.replace(/^#\//, '').split('/');
    if (page === 'teacher') return VK.teacher(); VK.lockTeacher();
    if (!VK.me) { let id; try { id = sessionStorage.getItem('vk-me'); } catch (e) { /* optional */ } VK.me = id === 'guest' ? VK.db.guest : VK.db.students.find(s => s.id === id) || null; }
    if (!page) return login();
    if (!VK.me) return go('#/');
    if (!VK.me.grade) return chooseGrade(true);
    if (!VK.me.pal) return VK.choosePal(route, true);
    if (page !== 'placement' && VK.me.start < 0 && VK.me.grade !== 'k' && !stages.some(s => VK.me.path[s.id])) return VK.chooseStart();
    ({ home, lessons: lessonsPage, games: () => gamesPage(a), test: () => VK.testPage(a, b), path: () => path(a), pal: VK.palPage, basics, base: () => base(a, b), free: () => free(a), stage: () => stage(a, b), placement: VK.placement, cat: () => VK.chapterList(a), book: () => category(a, b), rush: () => moved(['#/test', a, b].filter(Boolean).join('/')), world: () => VK.worldPage(a), learn: () => VK.chapter(+a, '', b === 'go'), review: () => reviewToday(), fun: () => VK.funGame(+a, b), abc: () => abc(a), play: () => play(a, b), stickers, settings }[page] || (() => go('#/home')))();
  }
  let offline = location.protocol === 'file:' ? 'เปิดจากไฟล์ในเครื่องอยู่แล้ว ไม่ต้องใช้อินเทอร์เน็ต' : 'ยังไม่ได้บันทึกลงเครื่อง';
  const setOffline = t => { offline = t; const n = document.getElementById('offline'); if (n) VK.put(n, t); };
  addEventListener('hashchange', route); route();

  // ---------- offline install ----------
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    let had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => {
      const fill = () => navigator.serviceWorker.ready.then(x => x.active && x.active.postMessage('fill')).catch(() => {});
      let last = Date.now(); // a tablet keeps the game open for days: look for a new edition when it comes back to the screen
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 6e5) { last = Date.now(); reg.update().catch(() => {}); fill(); } });
      fill(); addEventListener('online', fill); navigator.serviceWorker.addEventListener('controllerchange', fill); // go on with a download that was cut off, and fetch what a new edition changed
    }).catch(() => { /* still works online */ });
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.total) setOffline(e.data.done >= e.data.total ? '{check} บันทึกครบแล้ว เล่นได้แม้ไม่มีอินเทอร์เน็ต' : `กำลังบันทึกลงเครื่อง ${Math.floor(e.data.done / e.data.total * 100)}%`); });
    // a new edition starts by itself, but never in the middle of a game or lesson: then at the next menu page
    const menu = () => /^(#?\/?|#\/(home|lessons|games|test|path|pal|book|world|stickers|settings|cat)(\/[^/]*)?)$/.test(location.hash); let fresh = false;
    const renew = () => { if (fresh && menu()) { fresh = false; location.reload(); } };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { fresh = true; renew(); } had = true; }); addEventListener('hashchange', renew);
  }
})();
