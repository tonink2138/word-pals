/* Pop Quiz: a word on top, tap its picture. The grid grows with every streak; missed words are taught and come back. */
(function () {
  'use strict';
  const { el } = VK, SIZES = [2, 4, 6, 9, 12];
  VK.registerGame({
    id: 'pop', en: 'Pop Quiz', th: 'ป๊อปควิซ', icon: '{pop}', desc: 'แตะภาพให้ตรงกับคำ ยิ่งเก่งภาพยิ่งเยอะ',
    start(root, ctx) {
      const queue = ctx.words.slice(), total = queue.length, top = { k: 2, low: 3, high: 4 }[ctx.grade];
      let level = ctx.grade === 'k' ? 0 : 1, streak = 0, hearts = 3, done = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      const life = el('div', { class: 'pop-hearts', role: 'img' }), title = el('button', { class: 'btn pop-word' }), grid = el('div', { class: 'pop-grid' }), note = el('p', { class: 'pop-note', role: 'status' });
      root.append(el('div', { class: 'pop' }, life, title, grid, note));
      const drawLife = () => { life.setAttribute('aria-label', `หัวใจ ${hearts} ดวง`); life.replaceChildren(...[1, 2, 3].map(i => el('span', { class: i <= hearts ? '' : 'off', text: '{heart}' }))); };
      drawLife(); next();
      function next() {
        if (!ctx.alive()) return;
        ctx.progress(done, total);
        if (!queue.length || (ctx.lesson && !hearts)) return ctx.finish();
        const word = queue.shift(); let missed = false, solved = false;
        note.textContent = '';
        title.replaceChildren(VK.ico('sound'), el('span', { class: 'en', lang: 'en', text: word.w }));
        title.onclick = () => !solved && VK.speak(word.w);
        const options = VK.shuffle([word, ...VK.distractors(word, ctx.pool, SIZES[level] - 1)]);
        grid.dataset.n = options.length;
        grid.replaceChildren(...options.map(o => {
          const b = el('button', { class: 'btn pop-pic', 'aria-label': o.th, onclick: () => {
            if (solved || b.disabled || !ctx.alive()) return;
            b.disabled = true;
            if (o !== word) {
              b.classList.add('pop-no'); b.append(el('span', { class: 'en', lang: 'en', text: o.w }));
              note.textContent = `นี่คือ ${o.w} = ${o.th}`; VK.speak(o.w, { th: o });
              ctx.wrong(word); streak = 0;
              if (!missed) { missed = true; queue.push(word); hearts = Math.max(0, hearts - 1); if (ctx.onMiss) ctx.onMiss(word, hearts); level = Math.max(0, level - 1); drawLife(); }
              return;
            }
            solved = true; b.classList.add('pop-yes'); VK.put(note, '{check} ' + word.th);
            if (!missed) { ctx.correct(word); done++; if (++streak % 2 === 0) level = Math.min(top, level + 1); } else VK.sfx('good');
            VK.speak(word.w, { th: word }).then(() => { if (ctx.alive()) timer = setTimeout(next, 300); });
          } }, VK.pic(o));
          return b;
        }));
        VK.speak(word.w);
      }
    }
  });
})();
