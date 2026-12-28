/* ABC Train: fill missing consecutive letters on 4 cute trains; each rolls away saying its 5 letters. */
(function () {
  'use strict';
  const { el } = VK, ALPH = [...'abcdefghijklmnopqrstuvwxyz'], TRAINS = 4;
  const WCOLORS = ['#ffd34d', '#92d5ff', '#ffabb7', '#d7b6fa', '#a5e8ad'];

  function buildTrains(ctx, missCount) {
    const singles = [...new Set((ctx.letters || []).map(x => String(x).toLowerCase()).filter(x => /^[a-z]$/.test(x)))];
    const usedStarts = new Set(), usedMissing = new Set(), trains = [];
    for (let t = 0; t < TRAINS; t++) {
      let start;
      const target = singles.length ? singles[t % singles.length] : null;
      if (target) {
        const idx = ALPH.indexOf(target);
        const lo = Math.max(0, idx - 4), hi = Math.min(21, idx);
        const cands = [];
        for (let s = lo; s <= hi; s++) cands.push(s);
        const fresh = cands.filter(s => !usedStarts.has(s));
        start = VK.sample(fresh.length ? fresh : cands, 1)[0];
      } else {
        const cands = Array.from({ length: 22 }, (_, i) => i).filter(s => !usedStarts.has(s));
        start = VK.sample(cands, 1)[0];
      }
      usedStarts.add(start);
      const seq = ALPH.slice(start, start + 5);
      const missing = new Set();
      if (target && !usedMissing.has(target)) missing.add(seq.indexOf(target));
      const order = VK.shuffle([0, 1, 2, 3, 4].filter(i => !missing.has(i)))
        .sort((a, b) => (usedMissing.has(seq[a]) ? 1 : 0) - (usedMissing.has(seq[b]) ? 1 : 0));
      while (missing.size < missCount) missing.add(order.shift());
      missing.forEach(i => usedMissing.add(seq[i]));
      trains.push({ seq, missing });
    }
    return trains;
  }

  function makeLoco() {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 116 96');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', 'train-loco-svg');
    s.innerHTML =
      '<g class="train-puffs"><circle cx="28" cy="14" r="7" fill="#fff" stroke="#4a2f27" stroke-width="3"/>' +
      '<circle cx="42" cy="8" r="10" fill="#fff" stroke="#4a2f27" stroke-width="3"/></g>' +
      '<rect x="18" y="20" width="16" height="24" rx="4" fill="#ff6f7d" stroke="#4a2f27" stroke-width="4"/>' +
      '<rect x="14" y="16" width="24" height="8" rx="4" fill="#ffd34d" stroke="#4a2f27" stroke-width="4"/>' +
      '<rect x="58" y="14" width="46" height="58" rx="8" fill="#4aa8ee" stroke="#4a2f27" stroke-width="4"/>' +
      '<rect x="52" y="10" width="56" height="10" rx="5" fill="#ff6f7d" stroke="#4a2f27" stroke-width="4"/>' +
      '<rect x="68" y="25" width="26" height="20" rx="5" fill="#fff8df" stroke="#4a2f27" stroke-width="3.5"/>' +
      '<rect x="16" y="40" width="46" height="32" rx="8" fill="#ff6f7d" stroke="#4a2f27" stroke-width="4"/>' +
      '<polygon points="16,58 4,74 16,74" fill="#ffd34d" stroke="#4a2f27" stroke-width="4" stroke-linejoin="round"/>' +
      '<circle cx="16" cy="52" r="5" fill="#ffd34d" stroke="#4a2f27" stroke-width="3"/>' +
      '<g class="train-wheel" style="transform-origin:34px 78px"><circle cx="34" cy="78" r="12" fill="#4a2f27"/><circle cx="34" cy="78" r="5" fill="#ffd34d"/><line x1="34" y1="68" x2="34" y2="88" stroke="#fff" stroke-width="2.5"/></g>' +
      '<g class="train-wheel" style="transform-origin:84px 78px"><circle cx="84" cy="78" r="12" fill="#4a2f27"/><circle cx="84" cy="78" r="5" fill="#ffd34d"/><line x1="84" y1="68" x2="84" y2="88" stroke="#fff" stroke-width="2.5"/></g>';
    return s;
  }

  VK.registerGame({
    id: 'train', en: 'ABC Train', th: 'รถไฟ A-Z', icon: '{train}',
    desc: 'เติมตัวอักษรที่หายไปบนขบวนรถไฟ', base: true,
    start(root, ctx) {
      const missCount = ctx.grade === 'k' ? 2 : 3;
      const choiceCount = ctx.grade === 'k' ? 4 : 5;
      const trains = buildTrains(ctx, missCount), totalSlots = TRAINS * missCount;
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (ctx.alive()) fn(); }, ms); timers.add(t); return t; };
      ctx.onCleanup(() => { timers.forEach(clearTimeout); timers.clear(); VK.hush(); });

      let tIdx = 0, filledTotal = 0;
      const tip = el('p', { class: 'train-tip', role: 'status', text: 'ลากหรือแตะตัวอักษรใส่ตู้รถไฟที่ว่าง' });
      const stage = el('div', { class: 'train-stage' });
      const bank = el('div', { class: 'train-bank' });
      root.append(el('div', { class: 'train' }, tip, stage, bank));
      ctx.progress(0, totalSlots);
      showTrain();

      function showTrain() {
        if (!ctx.alive()) return;
        if (tIdx >= trains.length) return ctx.finish();
        const { seq, missing } = trains[tIdx];
        const needed = [...missing].map(i => seq[i]);
        const extras = VK.sample(ALPH.filter(l => !seq.includes(l)), choiceCount - needed.length);
        const choices = VK.shuffle(needed.concat(extras));

        let left = missing.size, rolling = false, selTile = null, selSlot = null, drag = null, skipClick = 0;
        const consist = el('div', { class: 'train-consist train-in' }, el('div', { class: 'train-loco' }, makeLoco()));
        const wagons = seq.map((l, i) => {
          const isMiss = missing.has(i);
          const body = el('button', {
            class: 'btn train-wagon en' + (isMiss ? ' train-empty' : ''),
            lang: 'en', style: '--wc:' + WCOLORS[i],
            'aria-label': isMiss ? `ตู้ที่ ${i + 1} ว่าง` : `ตัวอักษร ${l.toUpperCase()}`,
            text: isMiss ? '?' : l.toUpperCase(),
            onclick: () => tapWagon(body)
          });
          body._l = l;
          body._open = isMiss;
          const wheels = el('span', { class: 'train-wheels', 'aria-hidden': 'true' }, el('i'), el('i'));
          consist.append(el('div', { class: 'train-car' }, body, wheels));
          return body;
        });

        const track = el('div', { class: 'train-track', 'aria-hidden': 'true' });
        stage.replaceChildren(consist, track);

        const tiles = choices.map(l => {
          const btn = el('button', {
            class: 'btn train-tile en', lang: 'en', 'aria-label': `ตัวอักษร ${l.toUpperCase()}`, 'aria-pressed': 'false',
            text: l.toUpperCase(),
            onclick: () => { if (Date.now() - skipClick >= 350) tapTile(btn); },
            onpointerdown: e => startDrag(e, btn),
            onpointermove: moveDrag,
            onpointerup: endDrag,
            onpointercancel: cancelDrag,
            onlostpointercapture: cancelDrag
          });
          btn._l = l;
          return btn;
        });
        bank.replaceChildren(...tiles);
        later(() => consist.classList.remove('train-in'), 450);

        function clearSel() {
          if (selTile) { selTile.classList.remove('train-sel'); selTile.setAttribute('aria-pressed', 'false'); selTile = null; }
          if (selSlot) { selSlot.classList.remove('train-sel'); selSlot.removeAttribute('aria-pressed'); selSlot = null; }
        }

        function tapWagon(w) {
          if (!ctx.alive() || rolling) return;
          if (!w._open) { VK.sayLetter(w._l); return; }
          if (selTile) return tryPlace(selTile, w);
          if (selSlot === w) { clearSel(); return; }
          clearSel(); selSlot = w; w.classList.add('train-sel'); w.setAttribute('aria-pressed', 'true');
          VK.sfx('tap');
        }

        function tapTile(t) {
          if (!ctx.alive() || rolling || t.disabled) return;
          if (selSlot) return tryPlace(t, selSlot);
          if (selTile === t) { clearSel(); return; }
          clearSel(); selTile = t; t.classList.add('train-sel'); t.setAttribute('aria-pressed', 'true');
          VK.sayLetter(t._l);
        }

        function hitWagon(x, y, box) {
          const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
          return wagons.find(w => {
            if (!w._open) return false;
            const r = w.getBoundingClientRect(), pad = 12;
            return (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) ||
              (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad);
          }) || null;
        }

        function setHover(target) {
          wagons.forEach(w => w.classList.toggle('train-over', w === target));
        }

        function startDrag(e, tile) {
          if (!ctx.alive() || rolling || drag || tile.disabled || e.button !== 0) return;
          tile.setPointerCapture(e.pointerId);
          drag = { tile, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        }

        function moveDrag(e) {
          if (!drag || drag.id !== e.pointerId) return;
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (!drag.moved && Math.hypot(dx, dy) < 6) return;
          if (!drag.moved) { drag.moved = true; clearSel(); drag.tile.classList.add('train-drag'); }
          drag.tile.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
          setHover(hitWagon(e.clientX, e.clientY, drag.tile.getBoundingClientRect()));
        }

        function cancelDrag(e) {
          if (!drag || (e && drag.id !== e.pointerId)) return;
          drag.tile.style.transform = '';
          drag.tile.classList.remove('train-drag');
          setHover(null);
          drag = null;
        }

        function endDrag(e) {
          if (!drag || drag.id !== e.pointerId) return;
          const { tile, moved } = drag;
          const target = moved ? hitWagon(e.clientX, e.clientY, tile.getBoundingClientRect()) : null;
          cancelDrag(e);
          skipClick = Date.now();
          if (!moved) return tapTile(tile);
          if (target) tryPlace(tile, target);
        }

        async function rollAway() {
          rolling = true;
          clearSel();
          tiles.forEach(t => { t.disabled = true; });
          consist.classList.add('train-chug');
          for (let i = 0; i < 5; i++) {
            if (!ctx.alive()) return;
            wagons[i].classList.add('train-say');
            if (i === 3) consist.classList.add('train-roll');
            await VK.sayLetter(seq[i]);
            if (!ctx.alive()) return;
            wagons[i].classList.remove('train-say');
          }
          consist.classList.add('train-roll');
          later(() => { tIdx++; showTrain(); }, 550);
        }

        function tryPlace(tile, wagon) {
          if (!ctx.alive() || rolling || tile.disabled || !wagon._open) return;
          clearSel();
          if (tile._l !== wagon._l) {
            ctx.wrong(VK.letterWord(wagon._l));
            tile.classList.remove('train-miss'); wagon.classList.remove('train-miss');
            void wagon.offsetWidth;
            tile.classList.add('train-miss'); wagon.classList.add('train-miss');
            later(() => { tile.classList.remove('train-miss'); wagon.classList.remove('train-miss'); }, 450);
            return;
          }
          wagon._open = false;
          tile.disabled = true;
          tile.classList.add('train-used');
          wagon.classList.remove('train-empty');
          wagon.classList.add('train-ok');
          wagon.textContent = wagon._l.toUpperCase();
          wagon.setAttribute('aria-label', `ตัวอักษร ${wagon._l.toUpperCase()}`);
          VK.sfx('snap');
          ctx.correct(VK.letterWord(wagon._l));
          filledTotal++;
          left--;
          ctx.progress(filledTotal, totalSlots);
          if (left === 0) later(rollAway, 240);
          else VK.sayLetter(wagon._l);
        }
      }
    }
  });
})();
