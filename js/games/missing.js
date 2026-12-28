(() => {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'missing', en: 'Missing Letter', th: 'เติมตัวอักษร', icon: '{missing}', desc: 'เติมตัวอักษรที่หายไป',
    start(root, ctx) {
      const level = { k: 1, low: 2, high: 3 }[ctx.grade];
      let index = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      next();
      function next() {
        ctx.progress(index, ctx.words.length);
        if (index === ctx.words.length) return ctx.finish();
        const word = ctx.words[index], letters = [...word.w.toLowerCase()];
        const blanks = VK.sample([...letters.keys()], Math.min(level, Math.floor(letters.length / 2))).sort((a,b) => a-b);
        const choices = [...new Set(blanks.map(i => letters[i]))];
        const extras = [...'abcdefghijklmnopqrstuvwxyz'].filter(c => !choices.includes(c));
        choices.push(...VK.sample(extras, level + 3 - choices.length));
        const slots = letters.map((c, i) => el('span', { class: 'missing-slot' }, blanks.includes(i) ? '_' : c));
        const row = el('div', { class: 'missing-row en', lang: 'en' }, slots);
        const bank = el('div', { class: 'missing-bank' });
        let locked = false;
        for (const c of VK.shuffle(choices)) {
          const tile = el('button', { class: 'btn missing-tile en', lang: 'en', onclick: () => choose(c, tile) }, c);
          bank.append(tile);
        }
        root.replaceChildren(el('div', { class: 'missing' },
          'เติมตัวอักษรจากซ้ายไปขวา', VK.pic(word, 'missing-pic'), word.th, row, bank));
        if (blanks.length) slots[blanks[0]].classList.add('missing-next');
        else complete();

        function choose(c, tile) {
          if (locked || !ctx.alive()) return;
          const i = blanks[0];
          if (letters[i] !== c) {
            locked = true;
            ctx.wrong(word);
            tile.classList.add('missing-miss');
            timer = setTimeout(() => {
              if (!ctx.alive()) return;
              tile.classList.remove('missing-miss');
              locked = false;
            }, 440);
            return;
          }
          slots[i].textContent = c;
          slots[i].classList.replace('missing-next', 'missing-ok');
          blanks.shift();
          if (!blanks.length) return complete();
          VK.sfx('snap');
          slots[blanks[0]].classList.add('missing-next');
        }
        function complete() {
          locked = true;
          ctx.correct(word);
          ctx.progress(++index, ctx.words.length);
          const speech = VK.speak(word.w, { th: word });
          timer = setTimeout(async () => {
            if (!ctx.alive()) return;
            await speech;
            if (ctx.alive()) next();
          }, 800);
        }
      }
    }
  });
})();
