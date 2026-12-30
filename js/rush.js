/* The test, a Pop Quiz against the clock: nine subjects (all learned words, then the eight worlds), three speeds each. The time suits the grade; losing never takes anything away. */
(function () {
  'use strict';
  const { el } = VK, LV = [['ช้า', 'animals/turtle', 1], ['เร็ว', 'animals/rabbit', .76], ['สายฟ้า', 'transport/rocket', .56]];
  /** Per grade: questions, seconds of thinking time at the slowest speed, right answers needed, pictures to choose from. */
  const RULE = { k: [5, 60, 3, 3, 'listen'], p12: [8, 64, 6, 4, 'listen'], p34: [10, 70, 8, 4, 'mix'], p56: [12, 72, 10, 6, 'mix'] };
  const MIX = { th: 'รวมทุกคำที่รู้จัก', en: 'All my words', bg: 'adv/world-rush.webp' }, trackOf = t => t === 'all' ? MIX : VK.WORLDS[+t];
  const AIM = { k: 3, p12: 4, p34: 5, p56: 7 }; // word length that suits new words in each grade
  const key = (t, lv) => `r-${t}-${lv}`, got = (t, lv) => VK.me.path[key(t, lv)] || 0;
  const HARD = ['calendar', 'position', 'opposites']; // pictures that are not clear enough to choose against a clock
  const poolOf = t => VK.cats.filter(c => (t === 'all' || VK.WORLDS[+t].cats.includes(c.id)) && !HARD.includes(c.id)).flatMap(c => c.words);
  const tries = {}; // child + track + speed -> lost rounds in this visit; each one gives a little more time
  const starRow = n => el('span', { class: 'ch-stars', role: 'img', 'aria-label': `ได้ ${n} ดาว` }, [1, 2, 3].map(k => el('i', { class: k <= n ? 'on' : '' }, '{star}')));

  /** Words the child has met come first (weak ones before strong ones), then new ones of a suitable length. */
  function wordsFor(t, n, fit) {
    const me = VK.me, max = VK.GRADES[me.grade][2], pool = poolOf(t).filter(w => !fit || w.len <= max), met = new Set(VK.stages.filter(s => !s.review && me.path[s.id]).flatMap(s => s.words.map(w => w.key)));
    const known = VK.shuffle(pool.filter(w => met.has(w.key) || me.hits[w.key])).sort((a, b) => (me.miss[b.key] || 0) - (me.miss[a.key] || 0) + (Math.random() - .5) * 4).filter((w, i, a) => a.findIndex(x => x.w === w.w) === i).slice(0, n); // orange is a colour and a fruit: once is enough
    const easy = VK.shuffle(pool.filter(w => !known.includes(w) && w.len <= max)).sort((a, b) => Math.abs(a.len - AIM[me.grade]) - Math.abs(b.len - AIM[me.grade])).slice(0, n * 3), seen = new Set(known.map(w => w.w));
    const more = [...VK.shuffle(easy), ...VK.shuffle(pool)].filter(w => !seen.has(w.w) && seen.add(w.w));
    return VK.shuffle([...known, ...more.slice(0, Math.max(0, n - known.length))]);
  }

  VK.mixWords = n => wordsFor('all', n, true); // for games: never longer than the grade can read
  VK.mixPool = () => poolOf('all');
  let speed = 0; // the speed chosen on the page; stays for this visit
  /** The test page: choose a speed, then what to be tested on. Everything is open; stars belong to the chosen speed. */
  VK.testPage = function (t, lv) {
    if (t && lv && trackOf(t) && LV[+lv]) { speed = +lv; return play(t, speed); }
    const [n, sec, need] = RULE[VK.me.grade], me = VK.me;
    const card = tr => { const x = trackOf(tr), s = got(tr, speed), pics = tr === 'all' ? ['animals/cat', 'fruit/apple', 'transport/car'] : x.pics; return el('a', { class: 'world' + (tr === 'all' ? ' test-all' : ''), href: `#/test/${tr}/${speed}` }, el('b', { text: x.th }), el('span', { class: 'world-pics' }, pics.map(k => VK.byKey[k] && VK.pic(VK.byKey[k]))), s ? el('span', { class: 'world-n' }, starRow(s)) : el('span', { class: 'world-n go', text: 'เริ่มทดสอบ' })); };
    const cards = el('nav', { class: 'worlds', 'aria-label': 'เลือกเรื่องที่จะทดสอบ' }), rule = el('p', { class: 'test-rule', role: 'status' });
    const draw = () => { VK.put(rule, `{rush} ${n} ข้อ ใน ${Math.round(sec * LV[speed][2])} วินาที ตอบถูก ${need} ข้อขึ้นไปถือว่าผ่าน`); cards.replaceChildren(...['all', ...VK.WORLDS.map((_, i) => String(i))].map(tr => { const c = card(tr); c.style.backgroundImage = `url(${trackOf(tr).bg})`; return c; })); picks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === speed))); };
    const picks = LV.map(([name, pic], i) => el('button', { class: 'btn speed-pick', onclick: () => { speed = i; draw(); } }, VK.pic(VK.byKey[pic]), name));
    VK.show('test-page', VK.partsBar('test'), el('div', { class: 'speed-row', role: 'group', 'aria-label': 'เลือกความเร็ว' }, picks), rule, cards); draw();
  };

  function play(t, lv) {
    const [n, sec, need, options, ask] = RULE[VK.me.grade], k = key(t, lv), mine = VK.me.id + k, lost = tries[mine] || 0, seconds = Math.round(sec * LV[lv][2] * Math.min(1.5, 1 + lost * .25)), words = wordsFor(t, n), me = VK.me, from = me.xp;
    let r = null; const again = () => play(t, lv), list = el('a', { class: 'btn', href: '#/test', text: 'เลือกเรื่องอื่น' });
    VK.run(VK.games.find(g => g.id === 'rush'), words, poolOf(t), '#/test', () => {
      if (!r) return VK.go('#/test');
      if (r.right < need) {
        tries[mine] = lost + 1;
        return VK.result(1, r.missed.length ? r.missed : words, { title: r.right ? `ตอบถูก ${r.right} จาก ${r.total} ข้อ${need - r.right < 3 ? ' เกือบแล้ว!' : ''}` : 'มาลองกันอีกทีนะ', soft: true, from, note: `อีก ${need - r.right} ข้อก็ผ่านแล้ว` + (lost < 2 ? ' รอบหน้าได้เวลาเพิ่ม' : ''), hint: 'แตะภาพเพื่อฟังคำก่อนลองใหม่' },
          el('button', { class: 'btn yes', onclick: again }, VK.ico('rush'), 'ลองอีกครั้ง'), el('button', { class: 'btn', text: 'ฝึกแบบไม่จับเวลา', onclick: () => calm(t, lv, [...new Set([...r.missed, ...words])].slice(0, Math.max(4, new Set(r.missed).size))) }), list);
      }
      const stars = 1 + (r.right === r.total) + (r.left >= seconds * .3), first = !me.path[k]; delete tries[mine];
      if (first) VK.addXp(VK.XP.stage); VK.addXp(stars * VK.XP.star); me.stars += stars; me.path[k] = Math.max(me.path[k] || 0, stars); VK.save();
      const up = lv < 2 ? [t, lv + 1] : t === 'all' ? ['0', 0] : VK.WORLDS[+t + 1] ? [String(+t + 1), 0] : null;
      VK.result(stars, r.missed.length ? r.missed : words, { title: `ผ่านแล้ว! ถูก ${r.right} จาก ${r.total} ข้อ`, hint: r.missed.length ? 'คำที่ตอบพลาด แตะเพื่อฟังอีกครั้ง' : '', from, note: `เหลือเวลา ${Math.floor(r.left)} วินาที` + (first ? ' รวมโบนัสผ่านครั้งแรก' : '') },
        up && el('a', { class: 'btn yes', href: `#/test/${up[0]}/${up[1]}`, text: lv < 2 ? `ลองระดับ${LV[lv + 1][0]} {next}` : 'ทดสอบเรื่องต่อไป {next}' }), el('button', { class: 'btn', text: 'เล่นซ้ำ', onclick: again }), list);
    }, { quiet: true, rush: { seconds, need, options, ask }, onRush: x => { r = x; } });
  }
  function calm(t, lv, words) {
    VK.run(VK.games.find(g => g.id === 'pop'), words, poolOf(t), '#/test', stars => { VK.me.stars += stars; VK.save(); VK.result(stars, words, el('button', { class: 'btn yes', onclick: () => play(t, lv) }, VK.ico('rush'), 'พร้อมแล้ว ทดสอบอีกครั้ง'), el('a', { class: 'btn', href: '#/test', text: 'เลือกเรื่องอื่น' })); }, { calm: true });
  }
})();
