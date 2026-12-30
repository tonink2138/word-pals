/* Learn & Spell: meet the word, hear its sounds, say it, then build it from its sound tiles. */
(function () {
  'use strict';
  const { el } = VK, STEPS = ['รู้จักคำ', 'ฟังทีละเสียง', 'พูดตาม', 'สะกดคำ'];
  VK.registerGame({
    id: 'learn', en: 'Learn & Spell', th: 'เรียนพูดและสะกด', icon: '{learn}', desc: 'ฟัง ผสมเสียง พูด แล้วสะกดคำ',
    start(root, ctx) {
      const words = ctx.words.length > 5 ? ctx.words.slice(0, ctx.grade === 'k' ? 3 : 4) : ctx.words; let wi = 0, step = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); VK.stopListening(); });
      ctx.count(words.length); show();
      function advance() { if (!ctx.alive()) return; VK.hush(); if (++step === STEPS.length) { step = 0; wi++; } show(); }
      function show() {
        ctx.progress(wi * STEPS.length + step, words.length * STEPS.length);
        if (wi === words.length) return ctx.finish();
        const word = words[wi], body = el('div', { class: 'learn-body' });
        const nextBtn = el('button', { class: 'btn yes learn-next', text: 'ต่อไป {next}', onclick: () => { nextBtn.disabled = true; advance(); } });
        root.replaceChildren(el('div', { class: 'learn' },
          el('ol', { class: 'learn-steps' }, STEPS.map((s, i) => el('li', { class: i < step ? 'past' : '', 'aria-current': i === step ? 'step' : null, text: s }))),
          VK.pic(word, 'learn-pic'), body));
        if (step === 0) {
          body.append(el('button', { class: 'learn-word', 'aria-label': 'ฟังอีกครั้ง', onclick: () => VK.speak(word.w, { th: word }) }, el('b', { class: 'en', lang: 'en', text: word.w }), el('span', { text: '{sound} ' + word.th })), nextBtn);
          VK.speak(word.w, { th: word });
        } else if (step === 1) {
          const row = VK.phonicsRow(word);
          body.append(el('p', { text: 'แตะตัวอักษรเพื่อฟังเสียง' }), row, el('div', { class: 'row' }, el('button', { class: 'btn', text: '{sound} ผสมเสียง', onclick: () => row.play() }), nextBtn));
          row.play();
        } else if (step === 2) { VK.speakPanel(body, word, advance); } else spell(word, body);
      }
      function spell(word, body) {
        const units = VK.units(word), slots = units.map(() => el('span', { class: 'learn-slot en', lang: 'en' })); let at = 0;
        const mark = () => slots.forEach((s, i) => s.classList.toggle('now', i === at));
        let order = VK.shuffle(units); if (units.length > 1 && order.every((u, i) => u.letters === units[i].letters)) order = units.slice().reverse();
        const tip = el('p', { role: 'status', text: 'แตะตัวอักษรเรียงให้เป็นคำ' });
        const bank = el('div', { class: 'learn-bank' }, order.map(u => {
          const b = el('button', { class: 'btn learn-tile en', lang: 'en', text: u.letters, onclick: () => {
            if (b.disabled || !ctx.alive()) return;
            if (u.letters !== units[at].letters) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); ctx.wrong(word); if (units[at].sounds.length) { tip.textContent = 'ฟังเสียงนี้ แล้วหาตัวอักษร'; VK.saySound(units[at]); } else tip.textContent = 'ตัวต่อไปไม่ออกเสียง ลองหาดูนะ'; return; }
            b.disabled = true; slots[at].textContent = u.letters; slots[at].classList.add('ok'); const now = units[at]; at++; mark();
            if (at < units.length) { VK.sfx('snap'); if (now.sounds.length) VK.saySound(now); return; }
            VK.put(tip, `{check} ${word.w} = ${word.th}`); ctx.correct(word);
            VK.sayPhonics(word, null, false, true).then(() => { if (ctx.alive()) timer = setTimeout(advance, 350); });
          } }); return b;
        }));
        mark(); body.append(tip, el('div', { class: 'learn-slots' }, slots), bank, el('button', { class: 'btn', text: '{sound} ฟังคำ', onclick: () => at < units.length && VK.speak(word.w) }));
        VK.speak(word.w);
      }
    }
  });
})();
