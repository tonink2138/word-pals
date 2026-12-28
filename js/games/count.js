(function () {
  'use strict';
  const { el } = VK;
  const names = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
  VK.registerGame({
    id: 'count', base: true, en: 'Count & Tap', th: 'นับแล้วแตะ', icon: '{count}', desc: 'แตะนับทีละรูป แล้วเลือกตัวเลข',
    start(root, ctx) {
      const numbers = names.map(name =>
        VK.allWords.find(w => w.cat === 'numbers' && w.w === name));
      const requested = new Set(ctx.words.filter(w => w.cat === 'numbers').map(w => w.w));
      const lesson = [...requested].map(name => numbers.find(w => w.w === name)).filter(Boolean);
      const rounds = lesson.length ? lesson : VK.sample(numbers.slice(0, 10), ctx.words.length || 4);
      const pictures = VK.sample(VK.allWords.filter(w => ['animals', 'fruit', 'toys'].includes(w.cat)), rounds.length);
      const box = el('div', { class: 'count' });
      root.append(box);
      let index = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      next();
      function next() {
        if (!ctx.alive()) return;
        ctx.progress(index, rounds.length);
        if (index === rounds.length) return ctx.finish();
        const word = rounds[index], n = numbers.indexOf(word) + 1;
        const hint = el('div', { role: 'status' }, '{tap} แตะนับทีละรูป');
        const grid = el('div', { class: 'count-grid', style: '--cols:' + Math.min(5, Math.ceil(Math.sqrt(n * 1.5))) });
        const cards = el('div', { class: 'count-cards' });
        box.replaceChildren(hint, grid, cards);
        let total = 0, solved = false, voice = Promise.resolve();
        for (let i = 0; i < n; i++) {
          const b = el('button', { class: 'btn count-item', 'aria-label': 'นับ ' + pictures[index].th, onclick: () => {
            if (!ctx.alive() || b.disabled) return;
            b.disabled = true;
            const name = names[total++];
            b.append(el('b', {}, String(total)));
            // Queue quick taps so the next number never cuts off the previous one.
            voice = voice.then(() => ctx.alive() && VK.speak(name));
            if (total === n) voice.then(() => {
              if (!ctx.alive()) return;
              VK.put(hint, '{down} มีกี่รูปเอ่ย');
              const pool = numbers.slice(0, Math.max(10, n + 2));
              VK.shuffle([word, ...VK.distractors(word, pool, 2)]).forEach(choice => {
                const card = el('button', { class: 'btn count-card', onclick: () => {
                  if (solved || card.disabled || !ctx.alive()) return;
                  card.disabled = true;
                  if (choice !== word) {
                    card.classList.add('count-no'); ctx.wrong(word); return;
                  }
                  solved = true; index++;
                  card.classList.add('count-yes'); ctx.correct(word);
                  VK.speak(word.w).then(() => { if (ctx.alive()) timer = setTimeout(next, 400); });
                } }, el('b', {}, String(numbers.indexOf(choice) + 1)), el('span', { class: 'en', lang: 'en' }, choice.w));
                cards.append(card);
              });
            });
          } }, VK.pic(pictures[index]));
          grid.append(b);
        }
      }
    }
  });
})();
