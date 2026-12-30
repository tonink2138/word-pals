/* Levels, companion and the eight regions of the adventure. The pages that use them are in app.js. */
(function () {
  'use strict';
  const { el } = VK;

  // ---------- levels: 10 EXP a right answer, 20 a star, extra for new stages and bosses ----------
  VK.XP = { word: 10, star: 20, stage: 40, boss: 150 };
  const need = lv => 100 + 25 * (lv - 1), TOP = 99; // EXP from this level to the next
  VK.levelOf = xp => { let lv = 1; while (lv < TOP && xp >= need(lv)) xp -= need(lv++); return { lv, into: lv < TOP ? xp : need(lv), need: need(lv) }; };

  // ---------- companion ----------
  VK.PALS = [
    { id: 'dragon', th: 'ปุยไฟ', what: 'มังกรน้อย', en: 'Ember', color: '#ffcf9e' },
    { id: 'bunny', th: 'ปุยเมฆ', what: 'กระต่ายเมฆ', en: 'Cloudy', color: '#cfe9ff' },
    { id: 'fox', th: 'ใบชา', what: 'จิ้งจอกใบไม้', en: 'Leafy', color: '#d6f3cf' },
    { id: 'cat', th: 'ดาวเหนือ', what: 'แมวดวงดาว', en: 'Starry', color: '#e6d6fb' }
  ];
  VK.FORMS = [[1, 'ไข่วิเศษ'], [3, 'ตัวน้อย'], [10, 'นักผจญภัย'], [25, 'ฮีโร่']];
  const formAt = lv => VK.FORMS.filter(f => lv >= f[0]).length - 1;
  VK.formAt = formAt;
  /** Level the child has already been shown; a new one is celebrated on the next result page, never spoiled before it. */
  const seen = me => { const lv = VK.levelOf(me ? me.xp : 0).lv; return me && me.seenLv ? Math.min(me.seenLv, lv) : lv; };
  VK.palOf = me => VK.PALS.find(p => p.id === (me || VK.me || {}).pal) || VK.PALS[0];
  VK.palUrl = (me, form) => { me = me || VK.me; return `adv/pal-${VK.palOf(me).id}-${form == null ? formAt(seen(me)) : form}.webp`; };
  const img = (src, cls) => el('img', { src, class: cls || '', alt: '', draggable: 'false' });
  VK.palPic = (cls, form, pal) => img(pal ? `adv/pal-${pal}-${form}.webp` : VK.palUrl(null, form), 'pal-pic ' + (cls || ''));

  // ---------- regions ----------
  VK.REGIONS = [
    { en: 'Sunny Meadow', th: 'ทุ่งหญ้าแสนสดใส', color: '#96ae12', boss: { en: 'Mushroom King', th: 'ราชาเห็ด' } },
    { en: 'Whisper Woods', th: 'ป่ากระซิบ', color: '#698610', boss: { en: 'Stump Giant', th: 'ยักษ์ตอไม้' } },
    { en: 'Shell Beach', th: 'หาดเปลือกหอย', color: '#f8c18c', boss: { en: 'Crab Queen', th: 'ราชินีปู' } },
    { en: 'Golden Desert', th: 'ทะเลทรายสีทอง', color: '#f8b055', boss: { en: 'Cactus Chief', th: 'หัวหน้ากระบองเพชร' } },
    { en: 'Snowy Peak', th: 'ยอดเขาหิมะ', color: '#7cc5f3', boss: { en: 'Fluffy Yeti', th: 'เยติขนฟู' } },
    { en: 'Crystal Cave', th: 'ถ้ำคริสตัล', color: '#99ebe9', boss: { en: 'Crystal Golem', th: 'ยักษ์คริสตัล' } },
    { en: 'Sky Island', th: 'เกาะลอยฟ้า', color: '#6eaf4d', boss: { en: 'Storm Cloud', th: 'เมฆพายุ' } },
    { en: 'Star Castle', th: 'ปราสาทดวงดาว', color: '#8858b9', boss: { en: 'Star King', th: 'ราชาดวงดาว' } }
  ];
  VK.sceneUrl = n => `adv/scene-${n}.webp`;
  VK.bossUrl = (n, happy) => `adv/boss-${n}-${happy ? 'b' : 'a'}.webp`;
  /** Split the stages into regions of whole groups; the last stage of a region is its boss. */
  VK.makeRegions = function (stages) {
    const ends = stages.map((s, i) => s.review ? i : -1).filter(i => i >= 0); if (ends[ends.length - 1] !== stages.length - 1) ends[ends.length - 1] = stages.length - 1;
    const n = VK.REGIONS.length; let from = 0;
    VK.REGIONS.forEach((r, k) => {
      const to = ends[Math.round((k + 1) * ends.length / n) - 1]; r.from = from; r.to = to; from = to + 1;
      const part = stages.slice(r.from, to), b = stages[to], ws = [...new Set(part.flatMap(s => s.words).concat(b.words))].filter(w => w.cat !== 'calendar');
      Object.assign(b, { boss: k, review: true, name: r.boss.th, words: ws, pool: ws.length > 11 ? ws : b.pool });
    });
    VK.regionOf = i => VK.REGIONS.findIndex(r => i <= r.to);
  };
  VK.friends = me => VK.REGIONS.map((r, n) => n).filter(n => me.path[VK.stages[VK.REGIONS[n].to].id]);

  // ---------- level bar, EXP and level-up ----------
  VK.levelBar = function (from) {
    const x = VK.levelOf(from == null ? VK.me.xp : from), fill = el('i', { style: `width:${x.into / x.need * 100}%` }), lv = el('b', { class: 'lv-n', text: 'Lv.' + x.lv }), txt = el('small', { text: `${x.into}/${x.need} EXP` });
    const box = el('span', { class: 'lv', role: 'img', 'aria-label': `เลเวล ${x.lv} มี ${x.into} จาก ${x.need} EXP` }, lv, el('span', { class: 'bar lv-bar' }, fill), txt);
    box.to = xp => { const y = VK.levelOf(xp); fill.style.width = y.into / y.need * 100 + '%'; lv.textContent = 'Lv.' + y.lv; txt.textContent = `${y.into}/${y.need} EXP`; box.setAttribute('aria-label', `เลเวล ${y.lv} มี ${y.into} จาก ${y.need} EXP`); };
    return box;
  };
  VK.addXp = n => { if (!VK.me.seenLv) VK.me.seenLv = VK.levelOf(VK.me.xp).lv; VK.me.xp += n; VK.me.updated = Date.now(); VK.save(); };
  /** On the result page: the bar fills up, then a level-up card if a new level was reached. */
  VK.xpPanel = function (from, note, quiet) {
    const to = VK.me.xp, was = seen(VK.me), b = VK.levelOf(to), bar = VK.levelBar(from);
    const box = el('section', { class: 'panel xp-panel' }, VK.palPic('', formAt(was)), el('div', {}, to > from && el('b', { class: 'xp-gain', text: `+${to - from} EXP` }), note && el('span', { text: note }), bar));
    const live = f => () => { if (box.isConnected) f(); };
    setTimeout(live(() => bar.to(to)), 500);
    if (b.lv > was && !quiet) setTimeout(live(() => { VK.me.seenLv = b.lv; VK.save(); levelUp(was, b.lv); }), 1500);
    return box;
  };
  const becomes = (p, f) => f === 1 ? `${p.th}จะฟักออกจากไข่` : `${p.th}จะโตเป็น${VK.FORMS[f][1]}`;
  function levelUp(a, b) {
    const p = VK.palOf(), grew = formAt(b) > formAt(a), next = VK.FORMS[formAt(b) + 1];
    const pic = VK.palPic('lvup-pic', formAt(grew ? a : b)), text = el('p', { text: grew ? `${p.th}กำลังโตขึ้น...` : next ? `อีก ${next[0] - b} เลเวล ${becomes(p, formAt(b) + 1)}` : `${p.th}โตเต็มที่แล้ว!` });
    const d = VK.dialog(el('h2', { text: 'เลเวลอัป!' }), el('div', { class: 'lvup-stage' }, pic), el('b', { class: 'lvup-n', text: 'Lv.' + b }), text, el('button', { class: 'btn yes', text: 'เย้! ไปต่อ', onclick: () => d.close() }));
    d.classList.add('lvup'); VK.sfx('win'); VK.confetti();
    if (grew) { pic.classList.add('growing'); setTimeout(() => { if (!d.isConnected) return; pic.src = VK.palUrl(null, formAt(b)); pic.classList.remove('growing'); pic.classList.add('grown'); text.textContent = formAt(b) === 1 ? `${p.th}ฟักออกจากไข่แล้ว!` : `${p.th}โตเป็น${VK.FORMS[formAt(b)][1]}แล้ว!`; VK.sfx('win'); VK.confetti(); }, 1500); }
  }

  // ---------- pages ----------
  VK.choosePal = function (done, first) {
    VK.show('grade', el('h1', { text: first ? 'เลือกไข่คู่หูของหนู' : 'เปลี่ยนคู่หู' }), el('p', { text: 'ยิ่งเล่นเก่ง เลเวลยิ่งขึ้น คู่หูจะฟักออกจากไข่และโตไปด้วยกัน' }),
      el('div', { class: 'grade-list pal-list' }, VK.PALS.map(p => el('button', { class: 'btn grade-card pal-card', style: '--c:' + p.color, onclick: () => { VK.me.pal = p.id; VK.me.updated = Date.now(); VK.save(); VK.sfx('good'); done(); } }, img(`adv/pal-${p.id}-${formAt(VK.levelOf(VK.me.xp).lv)}.webp`, 'pal-pic'), el('b', { text: p.th }), el('small', { text: p.what })))));
  };
  VK.palPage = function () {
    const p = VK.palOf(), lv = VK.levelOf(VK.me.xp).lv, form = formAt(lv), got = VK.friends(VK.me), pic = VK.palPic('pal-big');
    VK.show('pal', el('header', { class: 'top' }, VK.back('#/home'), el('h1', {}, p.th, el('small', { text: p.what }))),
      el('section', { class: 'panel pal-main', style: '--c:' + p.color }, el('button', { class: 'pal-touch', 'aria-label': `ทักทาย${p.th}`, onclick: () => { VK.sfx('pop'); pic.classList.remove('hop'); void pic.offsetWidth; pic.classList.add('hop'); } }, pic), VK.levelBar(),
        el('p', { text: VK.FORMS[form + 1] ? `ถึงเลเวล ${VK.FORMS[form + 1][0]} ${becomes(p, form + 1)}` : `${p.th}เป็นฮีโร่เต็มตัวแล้ว!` }), el('button', { class: 'btn', text: 'เปลี่ยนคู่หู', onclick: () => VK.choosePal(VK.palPage) })),
      el('section', { class: 'panel' }, el('h2', { text: 'ร่างของคู่หู' }), el('div', { class: 'forms' }, VK.FORMS.map((f, i) => el('div', { class: 'form' + (i > form ? ' off' : '') }, VK.palPic('', i), el('b', { text: f[1] }), el('small', { text: 'Lv.' + f[0] }))))),
      el('section', { class: 'panel' }, el('h2', { text: `เพื่อนที่ได้จากดินแดน ${got.length}/${VK.REGIONS.length}` }), el('div', { class: 'forms' }, VK.REGIONS.map((r, n) => { const ok = got.includes(n); return el('div', { class: 'form' + (ok ? '' : ' off') }, img(VK.bossUrl(n, true), 'pal-pic'), el('b', { text: ok ? r.boss.th : '???' }), el('small', { class: 'en', lang: 'en', text: ok ? r.boss.en : r.en })); }))));
  };

  /** A region is open when the child has reached it or has already played in it. */
  VK.landOpen = (k, at) => at >= VK.REGIONS[k].from || VK.stages.slice(VK.REGIONS[k].from, VK.REGIONS[k].to + 1).some(s => VK.me.path[s.id]);

  // ---------- where to start: a short test that climbs or drops one word-length level at a time ----------
  VK.chooseStart = function () {
    const r = VK.REGIONS[VK.regionOf(VK.gradeStart(VK.me.grade))];
    VK.show('grade', VK.palPic('big-pal'), el('h1', { text: 'จะเริ่มผจญภัยที่ไหนดี?' }), el('div', { class: 'grade-list' },
      el('a', { class: 'btn yes grade-card', href: '#/placement' }, VK.ico('hint'), el('b', { text: 'ทดสอบหาจุดเริ่ม' }), el('small', { text: 'ตอบคำถามสั้นๆ ไม่กี่ข้อ ถ้าเก่งแล้วไม่ต้องเริ่มด่านแรก' })),
      el('button', { class: 'btn grade-card', onclick: () => { VK.me.start = VK.gradeStart(VK.me.grade); VK.save(); VK.go('#/home'); dispatchEvent(new HashChangeEvent('hashchange')); } }, VK.ico('map'), el('b', { text: 'เริ่มตามชั้นเรียน' }), el('small', { text: 'เริ่มที่' + r.th }))));
  };
  const LV = [3, 4, 5, 6, 7, 8, 9], levelWords = b => VK.allWords.filter(w => (w.len <= 3 ? 3 : Math.min(9, w.len)) === b && w.cat !== 'calendar');
  VK.placement = function () {
    const me = VK.me, small = me.grade === 'k', used = new Set(), passed = new Set(), failed = new Set(), bar = el('i'), root = el('div', { class: 'place' });
    let b = { k: 3, p12: 3, p34: 5, p56: 6 }[me.grade], right = 0, wrong = 0, asked = 0, timer, alive = true;
    VK.show('play', el('header', { class: 'top' }, VK.back('#/home', 'ออกจากแบบทดสอบ'), el('div', { class: 'bar big', role: 'img', 'aria-label': 'ความคืบหน้า' }, bar), el('b', { class: 'g-name', text: 'ทดสอบหาจุดเริ่ม' })), root);
    VK.onLeave(() => { alive = false; clearTimeout(timer); VK.hush(); });
    ask();
    function ask() {
      if (!alive) return;
      const pool = levelWords(b), word = VK.sample(pool.filter(w => !used.has(w.key)), 1)[0]; used.add(word.key); asked++;
      const read = !small && asked % 2 === 0, options = VK.shuffle([word, ...VK.distractors(word, pool, 3)]); let done = false;
      bar.style.width = Math.min(95, asked * 6) + '%';
      const answer = o => { if (done || !alive) return; done = true;
        const ok = o === word; ok ? right++ : wrong++; VK.sfx(ok ? 'good' : 'tap');
        grid.querySelectorAll('button').forEach(x => { x.disabled = true; if (x._w === word) x.classList.add('place-yes'); });
        timer = setTimeout(right === 3 ? () => level(true) : wrong === 2 ? () => level(false) : ask, ok ? 650 : 1100); };
      const grid = el('div', { class: 'place-grid' + (read ? ' place-read' : '') }, options.map(o => { const x = el('button', { class: 'btn', 'aria-label': read ? null : o.th, onclick: () => answer(o) }, read ? el('span', { class: 'en', lang: 'en', text: o.w }) : VK.pic(o)); x._w = o; x._ok = o === word; return x; }));
      root.replaceChildren(el('p', { role: 'status', text: read ? 'ภาพนี้คือคำไหน' : 'ฟังแล้วแตะภาพ' }), read ? VK.pic(word, 'place-pic') : el('button', { class: 'btn yes place-say', 'aria-label': 'ฟังอีกครั้ง', onclick: () => !done && VK.speak(word.w) }, '{sound} ฟังอีกครั้ง'), grid, el('button', { class: 'btn', text: 'ยังไม่รู้จักคำนี้', onclick: () => answer(null) }));
      if (!read) VK.speak(word.w);
    }
    function level(ok) {
      if (!alive) return; (ok ? passed : failed).add(b); right = wrong = 0;
      const next = LV[LV.indexOf(b) + (ok ? 1 : -1)];
      if (next && !passed.has(next) && !failed.has(next)) { b = next; return ask(); }
      finish();
    }
    function finish() {
      const top = Math.max(0, ...passed), at = top ? VK.stages.findIndex(s => s.level > top) : 0, to = at < 0 ? VK.stages.findIndex(s => s.level === 9) : at;
      const played = VK.stages.some(s => me.path[s.id]), begin = VK.stages.some((s, i) => i >= to && me.path[s.id]) ? Math.max(to, Math.min(me.start, VK.stages.length - 1)) : to, k = VK.regionOf(begin), r = VK.REGIONS[k];
      me.start = begin; me.updated = Date.now(); VK.save();
      VK.show('grade', VK.palPic('big-pal'), el('h1', { text: begin ? 'เก่งมาก! พบจุดเริ่มของหนูแล้ว' : 'พร้อมเริ่มผจญภัยแล้ว!' }), el('div', { class: 'land place-land', style: `background-image:url(${VK.sceneUrl(k)})` }, el('b', { text: `${r.th} ด่าน ${begin - r.from + 1}` })),
        el('div', { class: 'row' }, el('a', { class: 'btn yes', href: '#/path', text: 'เริ่มผจญภัย {next}' }), begin > 0 && !played && el('button', { class: 'btn', text: 'ขอเริ่มจากด่านแรก', onclick: () => { me.start = 0; VK.save(); VK.go('#/path'); } })), el('p', { text: 'ด่านก่อนหน้าเปิดให้เล่นได้ทั้งหมด' }));
      VK.sfx('win'); VK.confetti();
    }
  };

  /** Region map: stages along a winding path. at = first stage not done yet. */
  VK.regionMap = function (n, at) {
    const me = VK.me, r = VK.REGIONS[n], wide = innerWidth > 720, cols = wide ? 6 : 4, H = wide ? 132 : 112, list = VK.stages.slice(r.from, r.to + 1), rows = Math.ceil((list.length - 1) / cols), total = rows * H + 310;
    const spot = i => { if (i === list.length - 1) return [50, total - 136]; const row = Math.floor(i / cols), c = i % cols, x = (c + .5) / cols * 100; return [row % 2 ? 100 - x : x, 150 + row * H + (c % 2 ? 14 : -10)]; };
    const pts = list.map((_, i) => spot(i)), done = list.filter(s => me.path[s.id]).length;
    const road = `<svg class="road" viewBox="0 0 100 ${total}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map(p => p.join()).join(' ')}"/><polyline class="dash" points="${pts.map(p => p.join()).join(' ')}"/></svg>`;
    const map = el('div', { class: 'map', style: `height:${total}px;background-color:${r.color}` }); map.innerHTML = `<div class="sky" style="background-image:url(${VK.sceneUrl(n)})"></div>` + road;
    list.forEach((s, k) => {
      const i = r.from + k, stars = me.path[s.id] || 0, boss = s.boss != null, jump = boss && i > at && !stars, locked = i > at && !stars && !jump, far = locked && i > at + 1, now = i === at, pos = `left:${pts[k][0]}%;top:${pts[k][1]}px`;
      const inner = [boss ? img(VK.bossUrl(n, !!stars), 'node-boss') : far ? null : locked ? VK.ico('lock') : s.review ? VK.ico('star') : VK.pic(s.words[0]), el('b', { class: 'node-n', text: boss ? s.name : String(k + 1) }), stars ? el('span', { class: 'node-stars', 'aria-label': `ได้ ${stars} ดาว`, text: '{star}'.repeat(stars) }) : null, now && VK.palPic('node-pal'), jump && el('span', { class: 'node-jump', text: 'เก่งแล้ว? ท้าบอสข้ามดินแดน' })];
      map.append(locked ? el('div', { class: 'node locked' + (far ? ' far' : '') + (boss ? ' boss' : ''), style: pos, 'aria-label': `ด่าน ${k + 1} ยังไม่เปิด` }, inner) : el('a', { class: 'node' + (boss ? ' boss' : '') + (now ? ' now' : stars ? ' done' : ''), style: pos, href: '#/stage/' + i + (jump ? '/skip' : ''), 'aria-label': jump ? `ท้า${s.name}เพื่อข้ามดินแดน` : `ด่าน ${k + 1} ${s.name}` }, inner));
    });
    const canSkip = r.to > at && !me.path[VK.stages[r.to].id];
    const tabs = el('nav', { class: 'lands', 'aria-label': 'ดินแดน' }, VK.REGIONS.map((x, k) => { const open = VK.landOpen(k, at); return el(open ? 'a' : 'span', { class: 'land' + (open ? '' : ' off'), href: open ? '#/path/' + k : null, 'aria-current': k === n ? 'page' : null, style: `background-image:url(${VK.sceneUrl(k)})` }, open ? null : VK.ico('lock'), el('b', { text: x.th })); }));
    VK.show('path', el('header', { class: 'top' }, VK.back('#/lessons'), el('h1', {}, r.th, el('small', {}, el('span', { class: 'en', lang: 'en', text: r.en }), ` ผ่านแล้ว ${done} จาก ${list.length} ด่าน`)), VK.levelBar()), tabs, canSkip && el('div', { class: 'skip-row' }, el('span', { text: 'ด่านง่ายไปไหม?' }), el('a', { class: 'btn', href: `#/stage/${r.to}/skip`, text: 'ท้าบอสข้ามดินแดน' }), el('a', { class: 'btn', href: '#/placement', text: 'ทดสอบหาจุดเริ่ม' })), map);
    const cur = map.querySelector('.node.now'); if (cur) cur.scrollIntoView({ block: 'center' }); const tab = tabs.querySelector('[aria-current]'); if (tab) tabs.scrollLeft = tab.offsetLeft - tabs.offsetLeft - 40;
  };
})();
