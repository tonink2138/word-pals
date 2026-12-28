/* Beat the clock: nine tracks (all learned words, then the eight worlds), three speeds each. The time suits the grade; losing never takes anything away. */
(function () {
  'use strict';
  const { el } = VK, LV = [['ช้า', 'animals/turtle', 1], ['เร็ว', 'animals/rabbit', .76], ['สายฟ้า', 'transport/rocket', .56]];
  /** Per grade: questions, seconds of thinking time at the slowest speed, right answers needed, pictures to choose from. */
  const RULE = { k: [5, 60, 3, 3, 'listen'], p12: [8, 64, 6, 4, 'listen'], p34: [10, 70, 8, 4, 'mix'], p56: [12, 72, 10, 6, 'mix'] };
  const MIX = { th: 'รวมทุกคำที่รู้จัก', en: 'All my words', bg: 'adv/world-rush.webp' }, trackOf = t => t === 'all' ? MIX : VK.WORLDS[+t];
  const AIM = { k: 3, p12: 4, p34: 5, p56: 7 }; // word length that suits new words in each grade
  const key = (t, lv) => `r-${t}-${lv}`, got = (t, lv) => VK.me.path[key(t, lv)] || 0, isOpen = (t, lv) => !lv || got(t, lv - 1) || got(t, lv);
  const HARD = ['calendar', 'position', 'opposites']; // pictures that are not clear enough to choose against a clock
  const poolOf = t => VK.cats.filter(c => (t === 'all' || VK.WORLDS[+t].cats.includes(c.id)) && !HARD.includes(c.id)).flatMap(c => c.words);
  const tries = {}; // child + track + speed -> lost rounds in this visit; each one gives a little more time
  const starRow = n => el('span', { class: 'ch-stars', role: 'img', 'aria-label': `ได้ ${n} ดาว` }, [1, 2, 3].map(k => el('i', { class: k <= n ? 'on' : '' }, '{star}')));

  /** Words the child has met come first (weak ones before strong ones), then new ones of a suitable length. */
  function wordsFor(t, n) {
    const me = VK.me, max = VK.GRADES[me.grade][2], pool = poolOf(t), met = new Set(VK.stages.filter(s => !s.review && me.path[s.id]).flatMap(s => s.words.map(w => w.key)));
    const known = VK.shuffle(pool.filter(w => met.has(w.key) || me.hits[w.key])).sort((a, b) => (me.miss[b.key] || 0) - (me.miss[a.key] || 0) + (Math.random() - .5) * 4).slice(0, n);
    const easy = pool.filter(w => !known.includes(w) && w.len <= max).sort((a, b) => Math.abs(a.len - AIM[me.grade]) - Math.abs(b.len - AIM[me.grade])).slice(0, n * 3), seen = new Set(known.map(w => w.w));
    const more = [...VK.shuffle(easy), ...VK.shuffle(pool)].filter(w => !seen.has(w.w) && seen.add(w.w));
    return VK.shuffle([...known, ...more.slice(0, Math.max(0, n - known.length))]);
  }

  VK.rushPage = function (t, lv) {
    if (t && trackOf(t) && LV[+lv] && isOpen(t, +lv)) return play(t, +lv);
    const [n, sec, need] = RULE[VK.me.grade], next = tr => { const i = LV.findIndex((_, k) => !got(tr, k)); return i < 0 ? 2 : i; };
    const card = (tr, big) => { const x = trackOf(tr); return el('section', { class: 'track' + (big ? ' wide' : ''), style: `background-image:url(${x.bg})` }, el('h2', { text: x.th }), el('div', { class: 'speeds' }, LV.map(([name, pic], k) => { const open = isOpen(tr, k), s = got(tr, k); return el(open ? 'a' : 'span', { class: 'speed' + (open ? s ? ' done' : k === next(tr) ? ' next' : '' : ' off'), href: open ? `#/rush/${tr}/${k}` : null, 'aria-label': `${x.th} ${name}${open ? '' : ' ยังไม่เปิด'}` }, VK.pic(VK.byKey[pic]), !open && VK.ico('lock'), el('b', { text: name }), s ? starRow(s) : null); }))); };
    VK.show('rush-page', el('header', { class: 'world-top', style: `background-image:url(${MIX.bg})` }, VK.back('#/home'), el('h1', {}, 'ท้าเวลา', el('small', { text: `ตอบถูก ${need} จาก ${n} ข้อ ก่อนหมดเวลา` }))),
      card('all', true), el('div', { class: 'tracks' }, VK.WORLDS.map((_, i) => card(String(i)))));
  };

  function play(t, lv) {
    const [n, sec, need, options, ask] = RULE[VK.me.grade], k = key(t, lv), mine = VK.me.id + k, lost = tries[mine] || 0, seconds = Math.round(sec * LV[lv][2] * Math.min(1.5, 1 + lost * .25)), words = wordsFor(t, n), me = VK.me, from = me.xp;
    let r = null; const again = () => play(t, lv), list = el('a', { class: 'btn', href: '#/rush', text: 'เลือกสนามอื่น' });
    VK.run(VK.games.find(g => g.id === 'rush'), words, poolOf(t), '#/rush', () => {
      if (!r) return VK.go('#/rush');
      if (r.right < need) {
        tries[mine] = lost + 1;
        return VK.result(1, r.missed.length ? r.missed : words, { title: r.right ? `เก่งมาก ตอบถูก ${r.right} ข้อแล้ว!` : 'มาลองกันอีกทีนะ', soft: true, from, note: `อีก ${need - r.right} ข้อก็ผ่านแล้ว รอบหน้าได้เวลาเพิ่ม`, hint: 'แตะภาพเพื่อฟังคำก่อนลองใหม่' },
          el('button', { class: 'btn yes', onclick: again }, VK.ico('rush'), 'ลองอีกครั้ง'), el('button', { class: 'btn', text: 'ฝึกแบบไม่จับเวลา', onclick: () => calm(t, lv, words) }), list);
      }
      const stars = 1 + (r.right === r.total) + (r.left >= seconds * .3), first = !me.path[k]; delete tries[mine];
      if (first) VK.addXp(VK.XP.stage); VK.addXp(stars * VK.XP.star); me.stars += stars; me.path[k] = Math.max(me.path[k] || 0, stars); VK.save();
      const up = lv < 2 ? [t, lv + 1] : t === 'all' ? ['0', 0] : VK.WORLDS[+t + 1] ? [String(+t + 1), 0] : null;
      VK.result(stars, words, { title: `ทันเวลา! ถูก ${r.right} จาก ${r.total} ข้อ`, from, note: `เหลือเวลา ${Math.floor(r.left)} วินาที` + (first ? ' รวมโบนัสผ่านสนามใหม่' : '') },
        up && el('a', { class: 'btn yes', href: `#/rush/${up[0]}/${up[1]}`, text: lv < 2 ? `ความเร็วต่อไป: ${LV[lv + 1][0]} {next}` : 'สนามต่อไป {next}' }), el('button', { class: 'btn', text: 'เล่นซ้ำ', onclick: again }), list);
    }, { quiet: true, rush: { seconds, need, options, ask }, onRush: x => { r = x; } });
  }
  function calm(t, lv, words) {
    VK.run(VK.games.find(g => g.id === 'pop'), words, poolOf(t), '#/rush', stars => { VK.me.stars += stars; VK.save(); VK.result(stars, words, el('button', { class: 'btn yes', onclick: () => play(t, lv) }, VK.ico('rush'), 'พร้อมแล้ว ท้าเวลา'), el('a', { class: 'btn', href: '#/rush', text: 'เลือกสนามอื่น' })); });
  }
})();
