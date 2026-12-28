/* Blend It: hear the sounds one by one, blend them in your head, tap the picture. */
(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'blend', en: 'Blend It', th: 'ผสมเสียง', icon: '{blend}', desc: 'ฟังทีละเสียง แล้วผสมเป็นคำ',
    start(root, ctx) {
      let index = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      next();
      function next() {
        if (!ctx.alive()) return;
        ctx.progress(index, ctx.words.length);
        if (index === ctx.words.length) return ctx.finish();
        const word = ctx.words[index], row = VK.phonicsRow(word); let solved = false;
        const tip = el('p', { class: 'blend-tip', role: 'status', text: 'ผสมเสียงแล้วได้คำว่าอะไร?' });
        const grid = el('div', { class: 'blend-grid' }, VK.shuffle([word, ...VK.distractors(word, ctx.pool, ctx.grade === 'k' ? 2 : 3)]).map(o => {
          const b = el('button', { class: 'btn blend-pic', 'aria-label': o.th, onclick: () => {
            if (solved || b.disabled || !ctx.alive()) return;
            b.disabled = true;
            if (o !== word) { b.classList.add('blend-no'); ctx.wrong(word); row.play(true); return; }
            solved = true; b.classList.add('blend-yes'); VK.put(tip, `{check} ${word.w} = ${word.th}`); ctx.correct(word); index++;
            row.play(false, true).then(() => { if (ctx.alive()) timer = setTimeout(next, 350); });
          } }, VK.pic(o));
          return b;
        }));
        root.replaceChildren(el('div', { class: 'blend' }, tip, row, el('button', { class: 'btn yes', onclick: () => !solved && row.play(true) }, '{sound} ฟังทีละเสียง'), grid));
        row.play(true);
      }
    }
  });
})();
