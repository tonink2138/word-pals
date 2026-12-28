(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'quiz', en: 'Name It', th: 'ทายคำจากภาพ', icon: '{quiz}',
    desc: 'ดูภาพแล้วแตะคำที่ตรงกัน',
    start(root, ctx) {
      const { words, grade, pool } = ctx;
      let index = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });

      function show() {
        if (!ctx.alive()) return;
        ctx.progress(index, words.length);
        if (index === words.length) return ctx.finish();
        const word = words[index];
        const count = grade === 'k' ? 2 : 3;
        const others = VK.distractors(word, pool, grade === 'high' ? pool.length : count);
        if (grade === 'high') {
          const gap = x => Math.abs(x.w.length - word.w.length);
          others.sort((a, b) => gap(a) - gap(b));
        }
        const prompt = el('div', { class: 'quiz-prompt', role: 'status' }, 'ภาพนี้คือคำไหน?');
        const grid = el('div', { class: 'quiz-grid' });
        let solved = false;
        for (const choice of VK.shuffle([word, ...others.slice(0, count)])) {
          const button = el('button', { class: 'btn quiz-choice', onclick() {
            if (solved || button.disabled || !ctx.alive()) return;
            button.disabled = true;
            if (choice !== word) {
              button.classList.add('quiz-wrong');
              VK.speak(choice.w);
              return ctx.wrong(word);
            }
            solved = true;
            button.classList.add('quiz-right');
            VK.put(prompt, '{check} ' + word.th);
            ctx.correct(word);
            index++;
            VK.speak(word.w, { th: word }).then(() => { if (ctx.alive()) timer = setTimeout(show, 350); });
          } }, el('span', { class: 'en', lang: 'en' }, choice.w));
          grid.append(button);
        }
        root.replaceChildren(el('div', { class: 'quiz-game' }, VK.pic(word, 'quiz-picture'), prompt, grid));
      }
      show();
    }
  });
})();
