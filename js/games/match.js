/* Match Lines: draw a line from each English word (left) to its meaning (right), then choose what each word means.
   Kindergarten and P.1-2 (may not read yet): cards talk when touched, meanings are big pictures, instructions are spoken. */
(() => {
  'use strict';
  const { el } = VK, NS = 'http://www.w3.org/2000/svg', COLORS = ['#ff6f7d', '#4aa8ee', '#5cc36a', '#b07be8', '#f29a2e'];
  VK.registerGame({
    id: 'match', en: 'Match Lines', th: 'โยงเส้นจับคู่', icon: '{match}', desc: 'โยงคำกับความหมาย แล้วเลือกคำแปล',
    start(root, ctx) {
      const words = ctx.words.slice(0, 8), kid = ['k', 'p12'].includes(VK.me.grade), most = kid ? 3 : 5, size = Math.ceil(words.length / Math.ceil(words.length / most));
      // Never two pictures side by side that both fit a word (hat and cap); a word left alone borrows a neighbour from a bigger group.
      const groups = VK.groups(words, size);
      groups.filter(g => g.length === 1).forEach(g => { const from = groups.find(x => x.length > 2 && x.some(w => VK.fits(w, g))); if (from) g.push(from.splice(from.findIndex(w => VK.fits(w, g)), 1)[0]); });
      let done = 0, timer; const total = words.length * 2, cleaners = [];
      ctx.onCleanup(() => { clearTimeout(timer); cleaners.forEach(f => f()); VK.hush(); });
      const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (ctx.alive()) f(); }, ms); };
      const point = () => ctx.progress(++done, total);
      ctx.progress(0, total); lines(0);

      function lines(g) {
        const ws = groups[g]; let right = VK.shuffle(ws), left = ws.length, picked = null, drag = null;
        if (ws.length > 1 && right.every((w, i) => w === ws[i])) right = [...ws.slice(1), ws[0]];
        const net = document.createElementNS(NS, 'svg'); net.setAttribute('class', 'match-net'); net.setAttribute('aria-hidden', 'true');
        const live = document.createElementNS(NS, 'line'); live.setAttribute('class', 'match-live'); net.append(live);
        const card = (w, side) => { const b = el('button', { class: `btn match-card match-${side}`, 'aria-pressed': 'false', 'aria-label': side === 'pic' ? w.th : w.w, onclick: e => { if (!e.detail) pick(b); }, onpointerdown: e => begin(e, b), onpointermove: move, onpointerup: drop, onpointercancel: stop, onlostpointercapture: stop }, side === 'pic' ? [VK.pic(w), !kid && el('span', { text: w.th })] : [kid && VK.ico('sound'), el('span', { class: 'en', lang: 'en', text: w.w })]); b._w = w; b._side = side; return b; };
        const A = ws.map(w => card(w, 'word')), B = right.map(w => card(w, 'pic')), box = el('div', { class: 'match', style: `--n:${ws.length}` }, el('div', { class: 'match-col' }, A), el('div', { class: 'match-col' }, B), net);
        root.replaceChildren(el('p', { class: 'match-tip', role: 'status', text: kid ? 'ฟังคำ แล้วลากเส้นไปหาภาพ' : 'ลากเส้นจากคำศัพท์ไปหาความหมาย' }), box);
        if (kid) { box.classList.add('match-kid'); if (!g) VK.sayHow('match'); }
        const joined = [], slips = new Set(); // one word counts as one mistake
        const spot = b => { const r = b.getBoundingClientRect(), o = box.getBoundingClientRect(); return [b._side === 'word' ? r.right - o.left : r.left - o.left, r.top - o.top + r.height / 2]; };
        const put = (l, [a, b], [c, d]) => { l.setAttribute('x1', a); l.setAttribute('y1', b); l.setAttribute('x2', c); l.setAttribute('y2', d); };
        const redraw = () => joined.forEach(([l, a, b]) => put(l, spot(a), spot(b)));
        addEventListener('resize', redraw); cleaners.push(() => removeEventListener('resize', redraw));
        function pick(b) {
          if (b.disabled) return;
          if (picked && picked !== b && picked._side !== b._side) { const a = picked; mark(null); return join(a, b); }
          mark(picked === b ? null : b); talk(b);
        }
        const talk = b => b._side === 'word' ? VK.speak(b._w.w) : kid ? VK.sayThai(b._w) : VK.sfx('tap');
        function mark(b) { if (picked) picked.setAttribute('aria-pressed', 'false'); picked = b; if (b) b.setAttribute('aria-pressed', 'true'); }
        function begin(e, b) { if (drag || e.button !== 0 || b.disabled) return; b.setPointerCapture(e.pointerId); drag = { b, id: e.pointerId, x: e.clientX, y: e.clientY }; }
        function move(e) {
          if (!drag || drag.id !== e.pointerId) return;
          if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
          if (!drag.moved) { drag.moved = true; mark(drag.b); live.classList.add('on'); if (kid) talk(drag.b); }
          const o = box.getBoundingClientRect(); put(live, spot(drag.b), [e.clientX - o.left, e.clientY - o.top]);
        }
        function stop(e) { if (!drag || (e && drag.id !== e.pointerId)) return; live.classList.remove('on'); drag = null; }
        function drop(e) {
          if (!drag || drag.id !== e.pointerId) return; const { b, moved } = drag; stop(e);
          if (!moved) return pick(b);
          mark(null); const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.match-card');
          if (t && box.contains(t) && !t.disabled && t._side !== b._side) join(b, t);
        }
        function join(a, b) {
          if (!ctx.alive()) return;
          if (a._w !== b._w) { [a, b].forEach(x => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); }); const w = (a._side === 'word' ? a : b)._w; if (slips.has(w)) VK.sfx('bad'); else { slips.add(w); ctx.wrong(w); } return; }
          const l = document.createElementNS(NS, 'line'), color = COLORS[joined.length % COLORS.length]; l.setAttribute('class', 'match-line'); l.style.stroke = color; net.append(l); joined.push([l, a, b]); put(l, spot(a), spot(b));
          [a, b].forEach(x => { x.disabled = true; x.style.setProperty('--m', color); x.classList.add('match-ok'); });
          left--; point(); ctx.correct(a._w);
          const last = !left, said = VK.speak(a._w.w, { th: a._w });
          if (last) said.then(() => later(() => g + 1 < groups.length ? lines(g + 1) : choose(0), 500));
        }
      }

      const order = VK.shuffle(words);
      function choose(i) {
        if (!ctx.alive()) return; if (i === order.length) return ctx.finish();
        const word = order[i], near = [...VK.shuffle(words), ...VK.shuffle(ctx.pool)].reduce((a, o) => a.length < 2 && VK.fits(o, [word, ...a]) ? [...a, o] : a, []); let over = false, slip = false;
        const note = el('p', { class: 'match-note', role: 'status' }), pic = VK.pic(word, 'match-hide'), say = el('button', { class: 'btn yes match-say', 'aria-label': 'ฟังอีกครั้ง', onclick: () => !over && VK.speak(word.w) }, '{sound}', el('span', { class: 'en', lang: 'en', text: word.w }));
        const opts = VK.shuffle([word, ...near]).map(o => { const b = el('button', { class: 'btn match-choice', onclick: () => {
          if (over || b.disabled || !ctx.alive()) return;
          if (o !== word) { b.disabled = true; b.classList.add('shake'); if (slip) VK.sfx('bad'); else { slip = true; ctx.wrong(word); } return void VK.speak(word.w); }
          over = true; b.classList.add('match-yes'); if (kid) note.textContent = o.th; pic.classList.remove('match-hide'); VK.sfx('good'); point();
          VK.speak(word.w, { th: word }).then(() => later(() => choose(i + 1), 350));
        } }, kid ? VK.pic(o) : el('span', { text: o.th })); if (kid) b.setAttribute('aria-label', o.th); b._ok = o === word; return b; });
        root.replaceChildren(el('div', { class: 'match-quiz' }, el('p', { class: 'match-tip', role: 'status', text: kid ? 'ฟังคำ แล้วแตะภาพที่ใช่' : 'คำนี้แปลว่าอะไร' }), !kid && el('div', { class: 'match-frame' }, pic), say, el('div', { class: 'match-choices' + (kid ? ' with-pics' : '') }, opts), kid && note));
        if (kid && !i) VK.sayHow('choose', word); else VK.speak(word.w);
      }
    }
  });
})();
