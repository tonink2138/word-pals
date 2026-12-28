/* Meet the Sound: the letter's name, its sound, and three picture words that use it. */
(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'meet', en: 'Meet the Sound', th: 'รู้จักเสียง', icon: '{meet}', desc: 'ฟังชื่อและเสียงของตัวอักษร', base: true,
    start(root, ctx) {
      const list = ctx.letters.length ? ctx.letters : ['a', 'b']; let i = 0;
      ctx.onCleanup(() => VK.hush()); show();
      function show() {
        if (!ctx.alive()) return;
        ctx.progress(i, list.length); if (i === list.length) return ctx.finish();
        const L = list[i], single = L.length === 1, found = single && !['x'].includes(L) ? VK.wordsStarting(L) : VK.wordsWith(L);
        const own = single ? [VK.letterWord(L)] : [], words = own.concat(found.filter(w => !own.includes(w)).slice(0, 12)).slice(0, 3), heard = new Set();
        const next = el('button', { class: 'btn yes', disabled: true, text: 'ต่อไป {next}', onclick: () => { if (next.disabled) return; next.disabled = true; if (single) ctx.correct(VK.letterWord(L)); i++; show(); } });
        const big = el('button', { class: 'meet-big en', lang: 'en', 'aria-label': 'ฟังเสียง ' + L, onclick: intro }, single ? L.toUpperCase() + L : L);
        const cards = words.map(w => {
          const at = VK.units(w).findIndex(u => u.letters === L);
          const c = el('button', { class: 'btn meet-card', onclick: async () => { VK.sfx('pop'); c.classList.add('heard'); heard.add(w); if (heard.size === words.length) next.disabled = false; if (await VK.sayLetterSound(L) && ctx.alive()) VK.speak(w.w, { th: w }); } }, VK.pic(w),
            el('span', { class: 'en', lang: 'en' }, VK.units(w).map((u, n) => n === at ? el('mark', { text: u.letters }) : u.letters)));
          return c;
        });
        root.replaceChildren(el('div', { class: 'meet' }, el('div', { class: 'row' }, single && el('button', { class: 'btn', onclick: () => VK.sayLetter(L) }, '{sound} ชื่อ'), big, el('button', { class: 'btn', onclick: () => VK.sayLetterSound(L) }, '{phonics} เสียง')),
          el('p', { text: '{down} แตะทุกภาพ' }), el('div', { class: 'meet-cards' }, cards), next));
        intro();
        async function intro() { if (single && !await VK.sayLetter(L)) return; if (!ctx.alive() || !big.isConnected) return; big.classList.remove('hop'); void big.offsetWidth; big.classList.add('hop'); await VK.sayLetterSound(L); }
      }
    }
  });
})();
