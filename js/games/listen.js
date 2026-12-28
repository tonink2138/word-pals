(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'listen', en: 'Listen & Tap', th: 'ฟังแล้วแตะ', icon: '{listen}',
    desc: 'ฟังคำศัพท์แล้วแตะภาพที่ตรงกัน',
    start(root, ctx) {
      const { words, grade, pool } = ctx;
      let index = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });

      function show() {
        if (!ctx.alive()) return;
        ctx.progress(index, words.length);
        if (index === words.length) return ctx.finish();
        const word = words[index];
        let solved = false;
        const play = slow => !solved && ctx.alive() && VK.speak(word.w, { slow });
        const prompt = el('div', { class: 'listen-prompt', role: 'status' }, 'ฟังแล้วแตะภาพ');
        const controls = el('div', { class: 'listen-controls' },
          el('button', { class: 'btn', onclick: () => play(false) }, '{sound} ฟังอีกครั้ง'),
          el('button', { class: 'btn', onclick: () => play(true) }, '{slow} ฟังช้า ๆ'));
        const grid = el('div', { class: 'listen-grid' });
        for (const choice of VK.shuffle([word, ...VK.distractors(word, pool, grade === 'k' ? 2 : 3)])) {
          const card = el('button', { class: 'btn listen-card', 'aria-label': choice.th, onclick() {
            if (solved || card.disabled || !ctx.alive()) return;
            card.disabled = true;
            if (choice !== word) {
              card.classList.add('listen-wrong');
              return ctx.wrong(word);
            }
            solved = true;
            card.classList.add('listen-right');
            prompt.replaceChildren(el('span', { class: 'en', lang: 'en' }, word.w));
            ctx.correct(word);
            index++;
            VK.speak(word.w, { th: word }).then(() => { if (ctx.alive()) timer = setTimeout(show, 350); });
          } }, VK.pic(choice));
          grid.append(card);
        }
        root.replaceChildren(el('div', { class: 'listen-game' }, prompt, controls, grid));
        play(false);
      }
      show();
    }
  });
})();
