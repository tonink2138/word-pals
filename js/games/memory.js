(() => {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'memory', en: 'Memory Match', th: 'จับคู่ความจำ', icon: '{memory}', desc: 'เปิดไพ่จับคู่ภาพกับคำ',
    start(root, ctx) {
      const words = ctx.words.slice(0, { k: 4, low: 6, high: 8 }[ctx.grade]);
      const grid = el('div', { class: 'memory-grid' });
      let first, locked = false, done = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      ctx.progress(0, words.length);
      if (!words.length) return ctx.finish();
      root.append(el('div', { class: 'memory-tip' }, 'เปิดไพ่ฟ้าหาภาพ เปิดไพ่เหลืองหาคำ'), grid);
      const deck = words.flatMap(word => [{ word, picture: true }, { word }]);
      VK.shuffle(deck).forEach(({ word, picture }, i) => {
        const face = picture ? VK.pic(word, 'memory-pic') : el('span', { class: 'en', lang: 'en' }, word.w);
        const card = el('button', { class: 'btn memory-card', onclick: flip });
        card.classList.add(picture ? 'memory-p' : 'memory-w');
        close();
        grid.append(card);
        function close() {
          card.classList.remove('memory-open', 'memory-miss');
          card.setAttribute('aria-label', (picture ? 'ไพ่ภาพ' : 'ไพ่คำ') + ' ใบที่ ' + (i+1));
          card.replaceChildren(picture ? VK.ico('question') : el('span', { class: 'en memory-abc', lang: 'en', text: 'Abc' }));
        }
        function flip() {
          if (locked || card.disabled || first?.card === card || !ctx.alive()) return;
          card.replaceChildren(face);
          card.setAttribute('aria-label', picture ? word.th : word.w);
          card.classList.add('memory-open');
          const speech = VK.speak(word.w, first?.word === word ? { th: word } : {});
          if (!first) {
            first = { word, card, close };
            return;
          }
          const other = first;
          first = null;
          if (other.word === word) {
            for (const c of [card, other.card]) {
              c.disabled = true;
              c.append(el('span', { class: 'memory-check' }, '{check}'));
            }
            ctx.correct(word);
            ctx.progress(++done, words.length);
            if (done === words.length) {
              locked = true;
              timer = setTimeout(async () => {
                if (!ctx.alive()) return;
                await speech;
                if (ctx.alive()) ctx.finish();
              }, 650);
            }
          } else {
            locked = true;
            for (const c of [card, other.card]) c.classList.add('memory-miss');
            timer = setTimeout(() => {
              if (!ctx.alive()) return;
              close();
              other.close();
              locked = false;
            }, ctx.grade === 'high' ? 1050 : 1500);
          }
        }
      });
    }
  });
})();
