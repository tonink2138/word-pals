/* Shadow Match: pair pictures with their dark silhouettes in groups of 3-4. */
(function () {
  'use strict';
  const { el } = VK;

  function makeGroups(words) {
    const n = words.length;
    if (n <= 4) return n ? [words.slice()] : [];
    const count = Math.ceil(n / 4), out = [];
    let at = 0;
    for (let i = 0; i < count; i++) {
      const size = Math.ceil((n - at) / (count - i));
      out.push(words.slice(at, at + size));
      at += size;
    }
    return out;
  }

  function diffOrder(list) {
    let out = VK.shuffle(list);
    if (list.length > 1 && out.every((w, i) => w === list[i])) out = out.slice(1).concat(out[0]);
    return out;
  }

  VK.registerGame({
    id: 'shadow', en: 'Shadow Match', th: 'จับคู่เงา', icon: '{shadow}',
    desc: 'จับคู่ภาพกับเงาสีดำให้ตรงกัน', base: true,
    start(root, ctx) {
      const words = ctx.words.slice(), total = words.length;
      if (!total) return ctx.finish();
      const groups = makeGroups(words);
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (ctx.alive()) fn(); }, ms); timers.add(t); return t; };
      ctx.onCleanup(() => { timers.forEach(clearTimeout); timers.clear(); VK.hush(); });

      let gIdx = 0, done = 0;
      const tip = el('p', { class: 'shadow-tip', role: 'status', text: 'ลากหรือแตะภาพไปจับคู่กับเงา' });
      const picRow = el('div', { class: 'shadow-row shadow-pics' });
      const cue = el('div', { class: 'shadow-cue', 'aria-hidden': 'true', text: '{down}' });
      const silRow = el('div', { class: 'shadow-row shadow-sils' });
      const wordBar = el('p', { class: 'shadow-word', role: 'status' });
      root.append(el('div', { class: 'shadow' }, tip, picRow, cue, silRow, wordBar));
      ctx.progress(0, total);
      showGroup();

      function showGroup() {
        if (!ctx.alive()) return;
        if (gIdx >= groups.length) return ctx.finish();
        const group = groups[gIdx], silOrder = diffOrder(group);
        let left = group.length, selPic = null, selSil = null, drag = null, skipClick = 0;
        wordBar.replaceChildren();
        picRow.dataset.n = silRow.dataset.n = group.length;

        const silBtns = silOrder.map(w => {
          const btn = el('button', {
            class: 'btn shadow-sil', 'aria-label': 'เงาปริศนา',
            onclick: () => tapSil(btn)
          }, VK.pic(w));
          btn._w = w;
          return btn;
        });

        const picBtns = group.map(w => {
          const btn = el('button', {
            class: 'btn shadow-pic', 'aria-label': w.th, 'aria-pressed': 'false',
            onclick: () => { if (Date.now() - skipClick >= 350) tapPic(btn); },
            onpointerdown: e => startDrag(e, btn),
            onpointermove: moveDrag,
            onpointerup: endDrag,
            onpointercancel: cancelDrag,
            onlostpointercapture: cancelDrag
          }, VK.pic(w));
          btn._w = w;
          return btn;
        });

        picRow.replaceChildren(...picBtns);
        silRow.replaceChildren(...silBtns);

        function clearSel() {
          if (selPic) { selPic.classList.remove('shadow-sel'); selPic.setAttribute('aria-pressed', 'false'); selPic = null; }
          if (selSil) { selSil.classList.remove('shadow-sel'); selSil.removeAttribute('aria-pressed'); selSil = null; }
        }

        function tapPic(p) {
          if (!ctx.alive() || p.disabled) return;
          if (selSil) return tryMatch(p, selSil);
          if (selPic === p) { clearSel(); return; }
          clearSel(); selPic = p; p.classList.add('shadow-sel'); p.setAttribute('aria-pressed', 'true');
          VK.sfx('tap');
        }

        function tapSil(s) {
          if (!ctx.alive() || s.disabled) return;
          if (selPic) return tryMatch(selPic, s);
          if (selSil === s) { clearSel(); return; }
          clearSel(); selSil = s; s.classList.add('shadow-sel'); s.setAttribute('aria-pressed', 'true');
          VK.sfx('tap');
        }

        function hitSil(x, y, box) {
          const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
          return silBtns.find(s => {
            if (s.disabled) return false;
            const r = s.getBoundingClientRect(), pad = 12;
            return (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) ||
              (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad);
          }) || null;
        }

        function setHover(target) {
          silBtns.forEach(s => s.classList.toggle('shadow-over', s === target));
        }

        function startDrag(e, pic) {
          if (!ctx.alive() || drag || pic.disabled || e.button !== 0) return;
          pic.setPointerCapture(e.pointerId);
          drag = { pic, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        }

        function moveDrag(e) {
          if (!drag || drag.id !== e.pointerId) return;
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (!drag.moved && Math.hypot(dx, dy) < 6) return;
          if (!drag.moved) {
            drag.moved = true;
            clearSel();
            drag.pic.classList.add('shadow-drag');
          }
          drag.pic.style.transform = `translate(${dx}px,${dy}px) scale(1.06)`;
          setHover(hitSil(e.clientX, e.clientY, drag.pic.getBoundingClientRect()));
        }

        function cancelDrag(e) {
          if (!drag || (e && drag.id !== e.pointerId)) return;
          drag.pic.style.transform = '';
          drag.pic.classList.remove('shadow-drag');
          setHover(null);
          drag = null;
        }

        function endDrag(e) {
          if (!drag || drag.id !== e.pointerId) return;
          const { pic, moved } = drag;
          const target = moved ? hitSil(e.clientX, e.clientY, pic.getBoundingClientRect()) : null;
          cancelDrag(e);
          skipClick = Date.now();
          if (!moved) return tapPic(pic);
          if (target) tryMatch(pic, target);
        }

        function tryMatch(pic, sil) {
          if (!ctx.alive() || pic.disabled || sil.disabled) return;
          clearSel();
          const w = pic._w;
          if (w !== sil._w) {
            ctx.wrong(w);
            pic.classList.remove('shadow-miss'); sil.classList.remove('shadow-miss');
            void sil.offsetWidth;
            pic.classList.add('shadow-miss'); sil.classList.add('shadow-miss');
            later(() => { pic.classList.remove('shadow-miss'); sil.classList.remove('shadow-miss'); }, 450);
            return;
          }
          pic.disabled = sil.disabled = true;
          pic.classList.add('shadow-used');
          sil.classList.add('shadow-lit');
          sil.setAttribute('aria-label', `${w.w} ${w.th}`);
          sil.append(el('span', { class: 'shadow-tag en', lang: 'en', text: w.w }));
          wordBar.replaceChildren(el('b', { class: 'en', lang: 'en', text: w.w }), ' · ', w.th);
          done++;
          left--;
          ctx.correct(w);
          ctx.progress(done, total);
          const groupOver = left === 0;
          VK.speak(w.w, { th: w }).then(() => {
            if (groupOver && ctx.alive()) later(() => { gIdx++; showGroup(); }, 420);
          });
        }
      }
    }
  });
})();
