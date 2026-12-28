/* Sort It: sort 8 pictures one at a time into two clearly different category baskets. */
(function () {
  'use strict';
  const { el } = VK;
  const SAFE = ['animals', 'food', 'fruit', 'clothes', 'transport', 'body'];
  const FOOD = ['food', 'fruit'];
  const PEOPLE = ['family', 'jobs', 'feelings', 'actions'];
  const THINGS = ['clothes', 'toys', 'home', 'school', 'science', 'transport'];

  function pickSecondCat(catA, allCats) {
    const blocked = new Set([catA.id]);
    if (FOOD.includes(catA.id)) FOOD.forEach(x => blocked.add(x));
    if (PEOPLE.includes(catA.id)) blocked.add('body');
    if (THINGS.includes(catA.id)) { blocked.add('clothes'); blocked.add('transport'); }
    const ok = SAFE.filter(id => !blocked.has(id)).map(id => allCats.find(c => c.id === id)).filter(Boolean);
    return VK.sample(ok, 1)[0] || allCats.find(c => c.id !== catA.id);
  }

  function coverWord(cat) {
    return (VK.byKey && VK.byKey[cat.cover]) || cat.words.find(w => w.key === cat.cover) || cat.words[0];
  }

  function pickFromCat(cat, prefer, avoidSpellings, count, grade) {
    const pool = cat.words.filter(w => !avoidSpellings.has(w.w));
    const maxLen = grade === 'k' ? 5 : grade === 'low' ? 7 : 99;
    const chosen = [];
    const add = w => { if (w && chosen.length < count && !chosen.includes(w) && !avoidSpellings.has(w.w)) chosen.push(w); };
    VK.shuffle(prefer.filter(w => w.cat === cat.id)).forEach(add);
    VK.shuffle(pool.filter(w => w.len <= maxLen)).forEach(add);
    VK.shuffle(pool).forEach(add);
    return chosen;
  }

  VK.registerGame({
    id: 'sort', en: 'Sort It', th: 'แยกใส่ตะกร้า', icon: '{sort}',
    desc: 'แยกภาพใส่ตะกร้าให้ถูกหมวด', base: true,
    start(root, ctx) {
      const allCats = VK.cats || window.VK_DATA.cats;
      const catA = allCats.find(c => c.id === ctx.words.find(w => SAFE.includes(w.cat))?.cat) || allCats.find(c => c.id === 'animals') || allCats[0];
      const catB = pickSecondCat(catA, allCats);
      const wordsA = pickFromCat(catA, ctx.words, new Set(), 4, ctx.grade);
      const wordsB = pickFromCat(catB, [], new Set(wordsA.map(w => w.w)), 4, ctx.grade);
      const deck = VK.shuffle(wordsA.concat(wordsB)), total = deck.length;
      const cats = VK.shuffle([catA, catB]);

      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (ctx.alive()) fn(); }, ms); timers.add(t); return t; };
      ctx.onCleanup(() => { timers.forEach(clearTimeout); timers.clear(); VK.hush(); });

      let at = 0, locked = false, drag = null, skipClick = 0;
      const tip = el('p', { class: 'sort-tip', role: 'status', text: 'ลากภาพหรือแตะตะกร้าให้ถูกหมวด' });
      const stage = el('div', { class: 'sort-stage' });
      const basketsRow = el('div', { class: 'sort-baskets' });
      root.append(el('div', { class: 'sort' }, tip, stage, basketsRow));

      const baskets = cats.map(c => {
        const tray = el('div', { class: 'sort-tray', 'aria-hidden': 'true' });
        const btn = el('button', {
          class: 'btn sort-basket', style: '--bc:' + c.color,
          'aria-label': `ตะกร้า ${c.en} ${c.th}`,
          onclick: () => tryDrop(btn)
        },
          el('div', { class: 'sort-bhead' },
            VK.pic(coverWord(c), 'sort-bpic'),
            el('div', { class: 'sort-blabel' },
              el('b', { class: 'en', lang: 'en', text: c.en }),
              el('span', { text: c.th }))),
          tray);
        btn._cat = c.id;
        btn._tray = tray;
        basketsRow.append(btn);
        return btn;
      });

      let curCard = null;
      ctx.progress(0, total);
      showCard();

      function showCard() {
        if (!ctx.alive()) return;
        if (at >= total) return ctx.finish();
        locked = false; drag = null;
        const word = deck[at];
        const card = el('button', {
          class: 'btn sort-card', 'aria-label': `ฟังคำว่า ${word.w} ${word.th}`,
          onclick: () => { if (Date.now() - skipClick >= 350 && !locked) VK.speak(word.w, { th: word }); },
          onpointerdown: e => startDrag(e, card),
          onpointermove: moveDrag,
          onpointerup: endDrag,
          onpointercancel: cancelDrag,
          onlostpointercapture: cancelDrag
        }, VK.pic(word), el('span', { class: 'sort-say', 'aria-hidden': 'true', text: '{sound}' }));
        card._w = word;
        curCard = card;
        stage.replaceChildren(card);
        VK.speak(word.w, { th: word });
      }

      function hitBasket(x, y, box) {
        const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
        return baskets.find(b => {
          const r = b.getBoundingClientRect(), pad = 12;
          return (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) ||
            (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad);
        }) || null;
      }

      function setHover(target) {
        baskets.forEach(b => b.classList.toggle('sort-over', b === target));
      }

      function startDrag(e, card) {
        if (!ctx.alive() || locked || drag || e.button !== 0) return;
        card.setPointerCapture(e.pointerId);
        drag = { card, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      }

      function moveDrag(e) {
        if (!drag || drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 6) return;
        if (!drag.moved) { drag.moved = true; drag.card.classList.add('sort-drag'); }
        drag.card.style.transform = `translate(${dx}px,${dy}px) scale(0.95)`;
        setHover(hitBasket(e.clientX, e.clientY, drag.card.getBoundingClientRect()));
      }

      function cancelDrag(e) {
        if (!drag || (e && drag.id !== e.pointerId)) return;
        drag.card.style.transform = '';
        drag.card.classList.remove('sort-drag');
        setHover(null);
        drag = null;
      }

      function endDrag(e) {
        if (!drag || drag.id !== e.pointerId) return;
        const { card, moved } = drag;
        const target = moved ? hitBasket(e.clientX, e.clientY, card.getBoundingClientRect()) : null;
        cancelDrag(e);
        skipClick = Date.now();
        if (!moved) { if (!locked) VK.speak(card._w.w, { th: card._w }); return; }
        if (target) tryDrop(target);
      }

      function tryDrop(basket) {
        if (!ctx.alive() || locked || !curCard) return;
        const word = curCard._w;
        if (basket._cat !== word.cat) {
          ctx.wrong(word);
          basket.classList.remove('sort-miss'); curCard.classList.remove('sort-miss');
          void basket.offsetWidth;
          basket.classList.add('sort-miss'); curCard.classList.add('sort-miss');
          later(() => { basket.classList.remove('sort-miss'); curCard?.classList.remove('sort-miss'); }, 450);
          return;
        }
        locked = true;
        curCard.disabled = true;
        curCard.classList.add('sort-ok');
        basket.classList.add('sort-yes');
        basket._tray.append(VK.pic(word, 'sort-mini'));
        ctx.correct(word);
        at++;
        ctx.progress(at, total);
        later(() => {
          basket.classList.remove('sort-yes');
          showCard();
        }, 620);
      }
    }
  });
})();
