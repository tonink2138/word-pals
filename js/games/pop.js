/* Pop Quiz: a word on top, tap its picture. The grid grows with every streak; missed words are taught and come back.
   Every question has a countdown (not in ctx.calm): it waits for the first reading and the pictures, and running out counts as a miss.
   Hearts are only for lessons, where losing all of them ends the round. */
(function () {
  'use strict';
  const { el } = VK, SIZES = [2, 4, 6, 9, 12], SECONDS = { k: 15, low: 12, high: 10 };
  VK.registerGame({
    id: 'pop', en: 'Pop Quiz', th: 'ป๊อปควิซ', icon: '{pop}', desc: 'แตะภาพให้ตรงกับคำ ยิ่งเก่งภาพยิ่งเยอะ',
    start(root, ctx) {
      const queue = ctx.words.slice(), total = queue.length, top = { k: 2, low: 3, high: 4 }[ctx.grade];
      let level = ctx.grade === 'k' ? 0 : 1, streak = 0, hearts = 3, done = 0, timer, frame, turn = 0, late = 0, wake, skipped = 0;
      ctx.onCleanup(() => { clearTimeout(timer); cancelAnimationFrame(frame); turn = -1; if (wake) root.removeEventListener('click', wake, true); VK.hush(); });
      const fill = el('div', { class: 'rush-fill' }), number = el('strong', { class: 'rush-number', 'aria-hidden': 'true' }), clock = el('div', { class: 'pop-clock', role: 'timer', 'aria-label': 'เวลานับถอยหลัง' }, VK.ico('rush'), el('div', { class: 'rush-bar' }, fill), number);
      const life = el('div', { class: 'pop-hearts', role: 'img' }), title = el('button', { class: 'btn pop-word' }), grid = el('div', { class: 'pop-grid' }), note = el('p', { class: 'pop-note', role: 'status' });
      root.append(el('div', { class: 'pop' }, (ctx.lesson || !ctx.calm) && el('div', { class: 'pop-top' }, ctx.lesson && life, !ctx.calm && clock), title, grid, note));
      const drawLife = () => { life.setAttribute('aria-label', `หัวใจ ${hearts} ดวง`); life.replaceChildren(...[1, 2, 3].map(i => el('span', { class: i <= hearts ? '' : 'off', text: '{heart}' }))); };
      drawLife(); next();
      /** Counts down one question; `out` is called once when the time is up. */
      function countdown(total, my, out) {
        let left = total * 1000, last = performance.now(), shown = 0;
        const step = now => {
          if (my !== turn || !ctx.alive()) return;
          if (!document.hidden && !document.querySelector('dialog[open]')) left -= Math.min(now - last, 250);
          last = now; const s = Math.max(0, Math.ceil(left / 1000));
          fill.style.transform = `scaleX(${Math.max(0, left / total / 1000)})`;
          if (s !== shown) { shown = s; number.textContent = s; const low = s <= 3; if (low && s && !fill.classList.contains('rush-low')) VK.sfx('tap'); fill.classList.toggle('rush-low', low); clock.classList.toggle('low', low); }
          if (left <= 0) return out();
          frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      }
      function next() {
        if (!ctx.alive()) return;
        const my = ++turn; cancelAnimationFrame(frame);
        ctx.progress(done, total);
        if (!queue.length && skipped * 3 > total) return VK.noPics(root); // too little was really answered
        if (!queue.length || (ctx.lesson && !hearts)) return ctx.finish();
        const word = queue.shift(); let missed = false, solved = false;
        note.textContent = '';
        title.replaceChildren(VK.ico('sound'), el('span', { class: 'en', lang: 'en', text: word.w }));
        title.onclick = () => !solved && VK.speak(word.w);
        const miss = () => { if (missed) return; missed = true; ctx.wrong(word); queue.splice(Math.min(2, queue.length), 0, word); /* soon again, but not at once */ hearts = Math.max(0, hearts - 1); if (ctx.onMiss) ctx.onMiss(word, hearts); level = Math.max(0, level - 1); drawLife(); };
        const options = VK.shuffle([word, ...VK.distractors(word, ctx.pool, SIZES[level] - 1)]);
        grid.dataset.n = options.length;
        grid.replaceChildren(...options.map(o => {
          const b = el('button', { class: 'btn pop-pic', 'aria-label': o.th, onclick: () => {
            if (solved || b.disabled || !ctx.alive()) return;
            late = 0;
            b.disabled = true;
            if (o !== word) {
              b.classList.add('pop-no'); b.append(el('span', { class: 'en', lang: 'en', text: o.w }));
              note.textContent = `นี่คือ ${o.w} = ${o.th}`; VK.speak(o.w, { th: o });
              streak = 0; if (missed) VK.sfx('bad'); else miss();
              return;
            }
            solved = true; turn++; b.classList.add('pop-yes'); VK.put(note, '{check} ' + word.th);
            if (!missed) { ctx.correct(word); done++; if (++streak % 2 === 0) level = Math.min(top, level + 1); } else VK.sfx('good');
            VK.speak(word.w, { th: word }).then(() => { if (ctx.alive()) timer = setTimeout(next, 300); });
          } }, VK.pic(o));
          return b;
        }));
        const said = VK.speak(word.w);
        const cards = [...grid.children], limit = SECONDS[ctx.grade] + (options.length > 6 ? 3 : 0); fill.style.transform = ''; fill.classList.remove('rush-low'); clock.classList.remove('low'); number.textContent = limit;
        const pics = Promise.all([...grid.querySelectorAll('img')].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); }));
        const wait = (p, ms) => Promise.race([p, new Promise(f => setTimeout(f, ms))]), dead = b => { const i = b.querySelector('img'); return !i || !i.naturalWidth; };
        const start = () => { if (my === turn && ctx.alive() && !solved) countdown(limit, my, timeUp); };
        // A picture that can not be shown (no network, not saved yet) never costs anything: it is taken away, or the question is left out.
        async function begin() {
          await Promise.all([wait(said, 5000), wait(pics, 30000)]); if (my !== turn || !ctx.alive() || solved) return;
          if (dead(grid.children[options.indexOf(word)])) { turn++; if (!missed) { done++; skipped++; } return next(); }
          [...grid.children].filter(dead).forEach(b => b.remove()); if (!ctx.calm) start();
        }
        // Nobody there? After two questions without an answer the clock waits for a touch.
        if (late > 1 && !ctx.calm) { note.textContent = 'แตะตรงไหนก็ได้เพื่อเล่นต่อ'; wake = async e => { e.stopPropagation(); wake = null; if (my !== turn || !ctx.alive()) return; late = 0; note.textContent = ''; await wait(VK.speak(word.w), 5000); begin(); }; return root.addEventListener('click', wake, { once: true, capture: true }); } // this touch only wakes the game, it is not an answer
        begin();
        function timeUp() {
          solved = true; turn++; late++; streak = 0;
          cards[options.indexOf(word)].classList.add('pop-yes');
          VK.put(note, `{rush} หมดเวลา! ${word.w} = ${word.th}`); miss();
          VK.speak(word.w, { th: word }).then(() => { if (ctx.alive()) timer = setTimeout(next, 500); });
        }
      }
    }
  });
})();
