/* Worlds -> categories -> chapters. The child picks how to learn a chapter: jigsaw (then a review), read & spell, or straight to
   Pop Quiz. Passing Pop Quiz always passes the chapter. */
(function () {
  'use strict';
  const { el } = VK, cat = id => VK.cats.find(c => c.id === id);
  VK.WORLDS = [
    { th: 'สัตว์และธรรมชาติ', en: 'Animals & Nature', bg: 'adv/scene-0.webp', cats: ['animals', 'nature', 'weather'], pics: ['animals/lion', 'animals/rabbit', 'nature/rainbow'] },
    { th: 'ของกินแสนอร่อย', en: 'Yummy Food', bg: 'adv/world-food.webp', cats: ['fruit', 'food'], pics: ['fruit/apple', 'food/cake', 'fruit/banana'] },
    { th: 'ตัวฉันและครอบครัว', en: 'Me & My Family', bg: 'adv/world-family.webp', cats: ['body', 'family', 'feelings', 'health'], pics: ['family/mom', 'feelings/happy', 'body/hand'] },
    { th: 'บ้านและของใช้', en: 'Home & Things', bg: 'adv/world-home.webp', cats: ['home', 'clothes', 'daily', 'things', 'machines', 'tools'], pics: ['home/lamp', 'clothes/shirt', 'machines/camera'] },
    { th: 'เที่ยวรอบเมือง', en: 'Around Town', bg: 'adv/world-town.webp', cats: ['transport', 'places', 'jobs'], pics: ['transport/car', 'jobs/doctor', 'transport/bus'] },
    { th: 'เล่นสนุก ขยับตัว', en: 'Play & Move', bg: 'adv/world-play.webp', cats: ['toys', 'sports', 'actions', 'verbs'], pics: ['toys/robot', 'actions/run', 'sports/golf'] },
    { th: 'ห้องเรียนมหัศจรรย์', en: 'Magic Classroom', bg: 'adv/world-school.webp', cats: ['abc', 'colors', 'shapes', 'numbers', 'school', 'position', 'opposites', 'calendar'], pics: ['school/pencil', 'shapes/heart', 'numbers/three'] },
    { th: 'อวกาศและเทพนิยาย', en: 'Space & Fairy Tales', bg: 'adv/scene-7.webp', cats: ['science', 'festival'], pics: ['science/planet', 'festival/unicorn', 'science/telescope'] }
  ];
  const worldOf = id => Math.max(0, VK.WORLDS.findIndex(w => w.cats.includes(id)));
  VK.sceneOf = id => VK.WORLDS[worldOf(id)].bg;
  const STEPS = [['jigsaw', 'จิ๊กซอว์'], ['match', 'ทบทวน'], ['pop', 'Pop Quiz']], READ = [['spell', 'อ่านและสะกด'], ['pop', 'Pop Quiz']], HEARTS = 3;
  const READ_AT = 100; // me.half: 0-7 = place on the jigsaw route, 100 + n = place on the read & spell route

  // ---------- chapters ----------
  const BONUS = 10000, at = i => VK.stages[i] || VK.bonus[i - BONUS]; // chapter numbers from 10000 up are the extra chapters
  let index; // category -> [stage number, ...]
  const chaptersOf = id => { if (!index) { index = {}; VK.stages.forEach((s, i) => { if (!s.review) (index[s.cat] ||= []).push(i); }); VK.bonus.forEach((s, i) => (index[s.cat] ||= []).push(BONUS + i)); } return index[id] || []; };
  const passed = i => VK.me.path[at(i).id] || 0;
  const mainOf = id => chaptersOf(id).filter(i => !at(i).bonus); // the count of finished chapters leaves the extra ones out, so a finished category stays finished
  const doneIn = id => mainOf(id).filter(passed).length;
  const nextIn = id => chaptersOf(id).find(i => !passed(i));
  const isOpen = (list, k) => !k || at(list[k]).bonus || passed(list[k]) || passed(list[k - 1]) || list[k] <= VK.openTo();
  const nameOf = (list, k) => at(list[k]).bonus ? `คำ 2 พยางค์ ชุดที่ ${k - list.findIndex(j => at(j).bonus) + 1}` : `บทที่ ${k + 1}`;
  const stars = n => el('span', { class: 'ch-stars', role: 'img', 'aria-label': `ได้ ${n} ดาว` }, [1, 2, 3].map(k => el('i', { class: k <= n ? 'on' : '' }, '{star}')));

  /** Eight world cards for the home page. */
  VK.worldCards = () => el('nav', { class: 'worlds', 'aria-label': 'เลือกโลกคำศัพท์' }, VK.WORLDS.map((w, n) => {
    const all = w.cats.flatMap(mainOf), ok = all.filter(passed).length;
    return el('a', { class: 'world', href: '#/world/' + n, style: `background-image:url(${w.bg})` }, el('b', { text: w.th }), el('span', { class: 'world-pics' }, w.pics.map(k => VK.byKey[k] && VK.pic(VK.byKey[k]))), el('span', { class: 'world-n', 'aria-label': `ผ่าน ${ok} จาก ${all.length} บท` }, el('span', { class: 'bar' }, el('i', { style: `width:${ok / all.length * 100}%` })), `${ok}/${all.length}`));
  }));

  VK.worldPage = function (n) {
    const w = VK.WORLDS[+n]; if (!w) return VK.go('#/lessons');
    VK.show('world-page', el('header', { class: 'world-top', style: `background-image:url(${w.bg})` }, VK.back('#/lessons'), el('h1', {}, w.th, el('small', { class: 'en', lang: 'en', text: w.en }))),
      el('div', { class: 'cats' }, w.cats.map(id => {
        if (id === 'abc') return el('a', { class: 'cat', href: '#/abc', style: '--c:#ffd34d' }, el('span', { class: 'abc-cover en', lang: 'en', text: 'Aa' }), el('b', { text: 'ตัวอักษร' }), el('span', { class: 'en', lang: 'en', text: 'A - Z' }));
        const c = cat(id), all = mainOf(id).length, ok = doneIn(id);
        return el('a', { class: 'cat', href: '#/cat/' + id, style: '--c:' + c.color }, VK.pic(VK.byKey[c.cover]), el('b', { text: c.th }), el('span', { class: 'en', lang: 'en', text: c.en }),
          el('span', { class: 'bar', role: 'img', 'aria-label': `ผ่าน ${ok} จาก ${all} บท` }, el('i', { style: `width:${ok / all * 100}%` })), el('small', { text: ok === all ? 'ครบทุกบทแล้ว' : `${ok}/${all} บท` }));
      })));
  };

  VK.chapterList = function (id) {
    const c = cat(id); if (!c) return VK.go('#/home');
    const list = chaptersOf(id), next = nextIn(id), w = worldOf(id);
    VK.show('chapters', el('header', { class: 'world-top', style: `background-image:url(${VK.WORLDS[w].bg})` }, VK.back('#/world/' + w), el('h1', {}, c.th, el('small', { class: 'en', lang: 'en', text: c.en })), VK.pic(VK.byKey[c.cover], 'world-top-pic')),
      el('div', { class: 'ch-list' }, list.map((i, k) => {
        const s = at(i), open = isOpen(list, k), n = passed(i), now = i === next;
        return el(open ? 'a' : 'div', { class: 'ch' + (now ? ' now' : n ? ' done' : open ? '' : ' off'), href: open ? '#/learn/' + i : null, style: '--c:' + c.color, 'aria-label': `${nameOf(list, k)} ${open ? '' : 'ยังไม่เปิด'}` },
          el('span', { class: 'ch-head' }, el('b', { text: nameOf(list, k) }), n ? stars(n) : open ? el('span', { class: 'ch-go', text: VK.me.half[s.id] ? 'เล่นต่อ' : 'เริ่ม' }) : VK.ico('lock')),
          el('span', { class: 'ch-words' }, s.words.map(x => el('span', {}, VK.pic(x), el('small', { class: 'en', lang: 'en', text: x.w })))));
      })),
      el('div', { class: 'row' }, el('a', { class: 'btn', href: '#/book/' + id }, VK.ico('learn'), 'สมุดภาพ'), el('a', { class: 'btn', href: '#/games/' + id }, VK.ico('play'), 'เกมในหมวดนี้'), el('a', { class: 'btn', href: `#/test/${w}/0` }, VK.ico('rush'), 'ทดสอบ')));
    const cur = document.querySelector('.ch.now'); if (cur && list.indexOf(next) > 2) cur.scrollIntoView({ block: 'center' });
  };

  // ---------- one chapter ----------
  const stepper = (now, steps) => el('ol', { class: 'ch-steps' }, (steps || STEPS).map(([ico, t], i) => el('li', { class: i < now ? 'past' : '', 'aria-current': i === now ? 'step' : null }, VK.ico(i < now ? 'check' : ico), t)));
  /** i = stage number; from = 'map' when the child came from the adventure map; now = carry on with a chapter that was begun, without the start page. */
  VK.chapter = function (i, from, now) {
    const s = at(i), me = VK.me, list = s && chaptersOf(s.cat); if (!s || s.review) return VK.go('#/home');
    const k = list.indexOf(i), map = from === 'map', exit = map ? '#/path/' + VK.regionOf(i) : '#/cat/' + s.cat; if (!map && !isOpen(list, k)) return VK.go(exit);
    const words = s.words, saved = me.half[s.id] || 0, reading = saved >= READ_AT, readAt = reading ? Math.min(saved - READ_AT, words.length) : 0, half = reading ? 0 : Math.min(saved, words.length + 1), game = id => VK.games.find(g => g.id === id);
    let xp = me.xp; const show = (...a) => { VK.result(...a); xp = me.xp; };
    const keep = n => { me.half[s.id] = n; me.last = (map ? 'map:' : '') + s.id; VK.save(); };
    const play = (step, ws, extra, done) => VK.run(game(STEPS[step][0]), ws, s.pool, exit, done, { lesson: true, quiet: true, head: stepper(step), ...extra });
    const card = (step, title, text, label, go, ...more) => { VK.show('grade ch-card', el('header', { class: 'top' }, VK.back(exit, 'ออกจากบทเรียน')), stepper(step), VK.palPic('big-pal'), el('h1', { text: title }), text && el('p', { text }), el('div', { class: 'row' }, el('button', { class: 'btn yes big', onclick: go }, VK.ico(STEPS[step][0]), label), more)); setTimeout(() => { if (document.querySelector('.ch-card')) VK.sfx('win'); }, 350); };
    const jigsaw = n => play(0, words, { from: n, onWord: keep }, () => { keep(words.length); card(1, 'ต่อครบทุกภาพแล้ว!', 'มาทบทวนความหมายกันหน่อย', 'ทบทวน', review, el('button', { class: 'btn', onclick: () => { keep(words.length + 1); quiz(); } }, VK.ico('pop'), 'ข้ามไป Pop Quiz')); });
    // Read & spell goes straight on to Pop Quiz.
    const read = n => VK.run(game('readspell'), words, s.pool, exit, () => { keep(READ_AT + words.length); ready(true); }, { lesson: true, quiet: true, head: stepper(0, READ), from: n, onWord: k => keep(READ_AT + k) });
    const review = () => play(1, words, {}, () => { keep(words.length + 1); ready(); });
    const ready = r => card(2, 'พร้อมแล้ว ไปเล่น Pop Quiz!', `ตอบก่อนเวลาหมด มีหัวใจ ${HEARTS} ดวง ถ้ายังเหลือหัวใจ จะผ่านไปบทต่อไป`, 'เล่น Pop Quiz', quiz, r === true && el('button', { class: 'btn', onclick: review }, VK.ico('match'), 'ทบทวนก่อน'));
    function quiz() {
      // The new words plus up to three from chapters already passed in this category.
      const back = VK.dueWords().filter(w => w.cat !== 'calendar' && !words.includes(w)).slice(0, 1), old = [...back, ...VK.sample(list.slice(0, k).filter(passed).flatMap(j => at(j).words).filter(w => !back.includes(w)), 3 - back.length)], ws = VK.shuffle([...words, ...old]); let hearts = HEARTS; const missed = [];
      play(2, ws, { onMiss: (w, h) => { hearts = h; if (!missed.includes(w)) missed.push(w); } }, got => {
        if (!hearts) return show(1, missed, { title: 'เกือบแล้ว! ฝึกอีกนิดนะ', from: xp, soft: true, hint: 'คำเหล่านี้ยังจำสลับกันอยู่ แตะเพื่อฟัง' }, el('button', { class: 'btn yes', text: 'ทบทวนแล้วลองใหม่', onclick: review }), el('button', { class: 'btn', text: 'เล่น Pop Quiz อีกครั้ง', onclick: quiz }), el('button', { class: 'btn', text: 'ฝึกอ่านและสะกดคำ', onclick: () => read(0) }), el('a', { class: 'btn', href: exit, text: 'พักก่อน' }));
        const first = !me.path[s.id]; if (first) VK.addXp(VK.XP.stage); VK.addXp(got * VK.XP.star); me.stars += got; me.path[s.id] = Math.max(me.path[s.id] || 0, got); delete me.half[s.id]; VK.save();
        const open = Math.min(VK.openTo(), VK.stages.length - 1), to = map && !VK.stages[i + 1] && open === i ? null : map ? '#/stage/' + (VK.stages[i + 1] && (i + 1 <= open || passed(i + 1)) ? i + 1 : open) : list[k + 1] != null ? '#/learn/' + list[k + 1] : null;
        show(got, words, { title: `ผ่าน${nameOf(list, k)}แล้ว!`, from: xp, note: first ? 'รวมโบนัสผ่านบทใหม่' : '' }, to ? el('a', { class: 'btn yes', href: to, text: map ? 'ด่านต่อไป {next}' : 'บทต่อไป {next}' }) : map ? el('a', { class: 'btn yes', href: exit, text: 'ครบทุกด่านแล้ว ดูแผนที่' }) : doneIn(s.cat) < mainOf(s.cat).length ? el('a', { class: 'btn yes', href: exit, text: 'เลือกบทต่อไป {next}' }) : el('a', { class: 'btn yes', href: '#/world/' + worldOf(s.cat), text: 'ครบทั้งหมวดแล้ว เลือกหมวดใหม่' }), el('button', { class: 'btn', text: 'เล่นซ้ำ', onclick: () => VK.chapter(i, from) }), el('a', { class: 'btn', href: exit, text: map ? 'ดูแผนที่' : 'ดูบททั้งหมด' }));
      });
    }
    const done = passed(i), goOn = half > words.length ? ready : half === words.length ? review : () => jigsaw(half), readOn = () => readAt === words.length ? ready(true) : read(readAt);
    if (now && !done && (half || reading)) return reading ? readOn() : goOn();
    // Three ways to learn; each one ends in Pop Quiz, and the child may go there at once.
    const place = n => n < words.length ? `เล่นต่อ คำที่ ${n + 1}` : 'เล่นต่อ', way = (cls, ico, title, note, go, on) => el('button', { class: `way ${cls}${on ? ' on' : ''}`, onclick: go }, VK.ico(ico), el('span', {}, el('b', { text: title }), el('small', { text: note })));
    VK.show('ch-intro', el('header', { class: 'world-top', style: `background-image:url(${VK.sceneOf(s.cat)})` }, VK.back(exit), el('h1', {}, `${nameOf(list, k)}: ${s.name}`, el('small', { text: `คำใหม่ ${words.length} คำ` }))),
      el('h2', { class: 'way-title', text: done ? 'ผ่านแล้ว เล่นแบบไหนอีกดี?' : 'วันนี้อยากเรียนแบบไหน?' }),
      el('div', { class: 'ways' }, way('jig', 'jigsaw', 'ต่อจิ๊กซอว์', half ? place(half) : 'ต่อภาพ ฟัง แล้วพูดตาม', goOn, half), way('read', 'spell', 'อ่านและสะกดคำ', reading ? place(readAt) : 'ฟัง อ่าน แล้วเรียงตัวอักษร', readOn, reading), way('quiz', 'pop', 'Pop Quiz เลย', 'ผ่านแล้วไปด่านต่อไปได้ทันที', quiz)),
      el('p', { class: 'way-title', text: 'คำในบทนี้ แตะเพื่อฟัง' }),
      el('div', { class: 'words' + (words.length < 5 ? ' few' : '') }, words.map(w => el('button', { class: 'word', onclick: () => VK.speak(w.w, { th: w }) }, VK.pic(w), el('b', { class: 'en' + (w.len > 9 ? ' long' : ''), lang: 'en', text: w.w }), el('span', { text: w.th }), s.bonus && VK.syl(w) && el('small', { class: 'en syl', lang: 'en', text: VK.syl(w).join(' · ') })))),
      el('p', { class: 'way-title', text: 'เกมสนุกกับคำในบทนี้' }), el('div', { class: 'games fun-row' }, funFor(i).map(g => el('a', { class: 'game', href: `#/fun/${i}/${g.id}`, title: g.desc }, el('span', { class: 'g-ico', text: g.icon }), el('b', { text: g.th })))),
      saved > 0 && el('div', { class: 'row' }, el('button', { class: 'btn', text: 'เริ่มบทนี้ใหม่', onclick: () => { keep(0); VK.chapter(i, from); } })));
  };

  // ---------- quick games with the words of one chapter: three a day, so the choice keeps changing ----------
  const canPlay = (g, s) => g && (g.id !== 'beats' || s.words.every(VK.syl));
  function funFor(i) {
    const gs = VK.FUN.map(id => VK.games.find(g => g.id === id)).filter(g => canPlay(g, at(i))), n = gs.length, day = Math.floor(Date.now() / 864e5) + i;
    const two = at(i).bonus && gs.find(g => g.id === 'beats'), turn = gs.map((g, k) => gs[(day + k) % n]);
    return [...new Set(two ? [two, ...turn] : turn)].slice(0, 3);
  }
  VK.funGame = function (i, id) {
    const s = at(i), g = VK.games.find(x => x.id === id), home = '#/learn/' + i; if (!s || s.review || !VK.FUN.includes(id) || !canPlay(g, s)) return VK.go('#/home');
    const list = chaptersOf(s.cat); if (!isOpen(list, list.indexOf(i))) return VK.go('#/cat/' + s.cat);
    VK.run(g, s.words, s.pool, home, got => {
      const more = funFor(i).filter(x => x !== g)[0]; VK.me.stars += got; VK.save();
      VK.result(got, s.words, el('button', { class: 'btn yes', text: 'เล่นอีกครั้ง', onclick: () => VK.funGame(i, id) }), more && el('a', { class: 'btn', href: `#/fun/${i}/${more.id}` }, VK.ico(more.id), more.th), el('a', { class: 'btn', href: home, text: 'กลับบทเรียน' }));
    });
  };
})();
