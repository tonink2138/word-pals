/* Big & Small: match capital-letter houses with small-letter cards (drag or tap-tap). */
(function () {
  'use strict';
  const { el } = VK, ALPH = [...'abcdefghijklmnopqrstuvwxyz'];

  function pickLetters(ctx) {
    const want = { k: 4, low: 5, high: 6 }[ctx.grade] || 5;
    const given = [...new Set((ctx.letters || []).map(x => String(x).toLowerCase()).filter(x => /^[a-z]$/.test(x)))];
    const base = given.slice(0, Math.min(6, Math.max(want, given.length)));
    const extra = VK.sample(ALPH.filter(l => !base.includes(l)), Math.max(0, want - base.length));
    return VK.shuffle(base.concat(extra));
  }

  function diffOrder(list) {
    let out = VK.shuffle(list);
    if (list.length > 1 && out.every((v, i) => v === list[i])) out = out.slice(1).concat(out[0]);
    return out;
  }

  VK.registerGame({
    id: 'twins', en: 'Big & Small', th: 'ตัวใหญ่ตัวเล็ก', icon: '{twins}',
    desc: 'จับคู่ตัวพิมพ์ใหญ่กับตัวพิมพ์เล็ก', base: true,
    start(root, ctx) {
      const letters = pickLetters(ctx), total = letters.length;
      const topList = VK.shuffle(letters), botList = diffOrder(topList);
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (ctx.alive()) fn(); }, ms); timers.add(t); return t; };
      ctx.onCleanup(() => { timers.forEach(clearTimeout); timers.clear(); VK.hush(); });

      let done = 0, selTop = null, selBot = null, drag = null, skipClick = 0;
      const tip = el('p', { class: 'twins-tip', role: 'status' },
        el('span', { class: 'twins-demo en', lang: 'en', 'aria-hidden': 'true', text: 'A {swap} a' }),
        ' ลากหรือแตะจับคู่ตัวใหญ่กับตัวเล็ก');
      const topRow = el('div', { class: 'twins-row twins-houses' });
      const cue = el('div', { class: 'twins-cue', 'aria-hidden': 'true', text: '{up}' });
      const botRow = el('div', { class: 'twins-row twins-cards' });
      root.append(el('div', { class: 'twins' }, tip, topRow, cue, botRow));
      ctx.progress(0, total);

      const houses = topList.map((letter, idx) => {
        const pair = el('span', { class: 'twins-pair en', lang: 'en' },
          el('b', { text: letter.toUpperCase() }),
          el('span', { class: 'twins-slot', text: '?' }));
        const btn = el('button', {
          class: 'btn twins-house', 'data-i': idx % 6, 'aria-label': `บ้านตัวใหญ่ ${letter.toUpperCase()}`,
          onclick: () => tapHouse(btn)
        }, el('span', { class: 'twins-roof', 'aria-hidden': 'true' }), pair);
        btn._l = letter;
        topRow.append(btn);
        return btn;
      });

      const cards = botList.map(letter => {
        const btn = el('button', {
          class: 'btn twins-card en', lang: 'en', 'aria-label': `ตัวเล็ก ${letter}`, 'aria-pressed': 'false',
          text: letter,
          onclick: () => { if (Date.now() - skipClick >= 350) tapCard(btn); },
          onpointerdown: e => startDrag(e, btn),
          onpointermove: moveDrag,
          onpointerup: endDrag,
          onpointercancel: cancelDrag,
          onlostpointercapture: cancelDrag
        });
        btn._l = letter;
        botRow.append(btn);
        return btn;
      });

      function clearSel() {
        if (selTop) { selTop.classList.remove('twins-sel'); selTop.removeAttribute('aria-pressed'); selTop = null; }
        if (selBot) { selBot.classList.remove('twins-sel'); selBot.setAttribute('aria-pressed', 'false'); selBot = null; }
      }

      function tapHouse(h) {
        if (!ctx.alive() || h.disabled) return;
        if (selBot) return tryPair(h, selBot);
        if (selTop === h) { clearSel(); return; }
        clearSel(); selTop = h; h.classList.add('twins-sel'); h.setAttribute('aria-pressed', 'true');
        VK.sfx('tap');
      }

      function tapCard(c) {
        if (!ctx.alive() || c.disabled) return;
        if (selTop) return tryPair(selTop, c);
        if (selBot === c) { clearSel(); return; }
        clearSel(); selBot = c; c.classList.add('twins-sel'); c.setAttribute('aria-pressed', 'true');
        VK.sfx('tap');
      }

      function hitHouse(x, y, box) {
        const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
        return houses.find(h => {
          if (h.disabled) return false;
          const r = h.getBoundingClientRect(), pad = 12;
          return (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) ||
            (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad);
        }) || null;
      }

      function setHover(target) {
        houses.forEach(h => h.classList.toggle('twins-over', h === target));
      }

      function startDrag(e, card) {
        if (!ctx.alive() || drag || card.disabled || e.button !== 0) return;
        card.setPointerCapture(e.pointerId);
        drag = { card, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      }

      function moveDrag(e) {
        if (!drag || drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 6) return;
        if (!drag.moved) {
          drag.moved = true;
          clearSel();
          drag.card.classList.add('twins-drag');
        }
        drag.card.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
        setHover(hitHouse(e.clientX, e.clientY, drag.card.getBoundingClientRect()));
      }

      function cancelDrag(e) {
        if (!drag || (e && drag.id !== e.pointerId)) return;
        drag.card.style.transform = '';
        drag.card.classList.remove('twins-drag');
        setHover(null);
        drag = null;
      }

      function endDrag(e) {
        if (!drag || drag.id !== e.pointerId) return;
        const { card, moved } = drag;
        const target = moved ? hitHouse(e.clientX, e.clientY, card.getBoundingClientRect()) : null;
        cancelDrag(e);
        skipClick = Date.now();
        if (!moved) return tapCard(card);
        if (target) tryPair(target, card);
      }

      async function sayPair(letter) {
        await VK.sayLetter(letter);
        if (!ctx.alive()) return;
        await VK.sayLetterSound(letter);
      }

      function tryPair(house, card) {
        if (!ctx.alive() || house.disabled || card.disabled) return;
        clearSel();
        const l = house._l;
        if (l !== card._l) {
          ctx.wrong(VK.letterWord(l));
          house.classList.remove('twins-miss'); card.classList.remove('twins-miss');
          void house.offsetWidth;
          house.classList.add('twins-miss'); card.classList.add('twins-miss');
          later(() => { house.classList.remove('twins-miss'); card.classList.remove('twins-miss'); }, 450);
          return;
        }
        house.disabled = card.disabled = true;
        house.classList.add('twins-ok');
        house.querySelector('.twins-slot').textContent = l;
        card.classList.add('twins-used');
        done++;
        ctx.correct(VK.letterWord(l));
        ctx.progress(done, total);
        const last = done === total;
        sayPair(l).then(() => { if (last && ctx.alive()) later(() => ctx.finish(), 320); });
      }
    }
  });
})();
