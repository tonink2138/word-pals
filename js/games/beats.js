(function () {
  'use strict';
  const { el, syl } = VK;
  const english = text => el('span', { class: 'en', lang: 'en', text });

  const sound = p => (/^(y|ey|ie|ee)$/i.test(p) ? 'ee' : /^(er|or|ar|ure)$/i.test(p) ? 'er' : p.toLowerCase()); // endings that sound the same are not offered together
  function endings([first, last]) {
    const known = new Set(VK.allWords.map(w => w.w.toLowerCase()));
    const choices = [last];
    for (const w of VK.shuffle(VK.allWords)) {
      const s = syl(w), part = s?.length === 2 && s[1].toLowerCase();
      if (!part || part === last.toLowerCase() || choices.some(c => sound(c) === sound(part))) continue;
      if (!known.has(first.toLowerCase() + part)) choices.push(part);
      if (choices.length === 3) break;
    }
    return VK.shuffle(choices);
  }

  VK.registerGame({
    id: 'beats', en: 'Syllable Drum', th: 'ตีกลองพยางค์', icon: '{beats}',
    desc: 'ฟังคำแล้วตีกลองให้ครบทุกพยางค์',
    async start(root, ctx) {
      const kid = ctx.grade === 'k', size = kid ? 5 : 6;
      const words = [], seen = new Set();
      const add = w => {
        if (syl(w) && !seen.has(w.w)) { words.push(w); seen.add(w.w); }
      };
      ctx.words.forEach(add);
      const pool = VK.shuffle(ctx.pool.filter(syl));
      pool.sort((a, b) => Number(syl(b).length === 2) - Number(syl(a).length === 2));
      for (const w of pool) if (words.length < size) add(w);

      let index = 0, timer;
      const wait = ms => new Promise(resolve => { timer = setTimeout(resolve, ms); });
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      root.append(el('b', { class: 'beats-tip' }, '{beats} ฟังแล้วตีกลอง'));
      await VK.sayHow('beats');
      if (ctx.alive()) next();

      function next() {
        ctx.progress(index, words.length);
        if (index === words.length) return ctx.finish();
        const word = words[index], parts = syl(word), n = parts.length;
        let count = 0, misses = 0, busy = false;
        const tip = el('b', { role: 'status' }, 'ฟังแล้วตีกลองตามพยางค์');
        const replay = el('button', { class: 'btn', onclick: say }, '{sound} ฟังอีกครั้ง');
        const dots = el('div', { class: 'beats-dots', 'aria-live': 'polite' });
        const drum = el('button', { class: 'btn beats-drum', 'aria-label': 'ตีกลอง', onclick() {
          if (drum.disabled || !ctx.alive()) return;
          VK.sfx('pop');
          drum.classList.remove('beats-hit');
          void drum.offsetWidth;
          drum.classList.add('beats-hit');
          count++;
          draw();
        } }, VK.ico('drum'), VK.ico('tap'));
        const undo = el('button', { class: 'btn', onclick() { if (count) { count--; draw(); } } }, '{back} ลบ');
        const check = el('button', { class: 'btn beats-check', onclick: confirm }, '{check} ตรวจ');
        const actions = el('div', { class: 'beats-actions' }, undo, check);
        root.replaceChildren(el('div', { class: 'beats-game' }, tip,
          el('div', { class: 'beats-cue' }, VK.pic(word), replay), dots, drum, actions));
        draw();
        say();

        async function say() { // everything waits until the word has been heard
          if (busy || !ctx.alive()) return;
          busy = replay.disabled = true;
          const parts2 = [...actions.querySelectorAll('.beats-part:enabled')];
          parts2.forEach(b => { b.disabled = true; });
          if (drum.isConnected) draw();
          await VK.speak(word.w);
          if (!ctx.alive()) return;
          busy = replay.disabled = false;
          parts2.forEach(b => { b.disabled = false; });
          if (drum.isConnected) { draw(); drum.focus({ preventScroll: true }); }
        }

        function draw(mode = '') {
          const length = mode || misses >= 2 ? Math.max(n, count) : count;
          dots.className = 'beats-dots ' + mode;
          dots.setAttribute('aria-label', 'ตีแล้ว ' + count + ' ครั้ง');
          dots.replaceChildren(...Array.from({ length }, (_, i) =>
            el('b', { class: i < count ? 'beats-lit' : 'beats-empty' },
              mode === 'beats-right' && !kid && english(parts[i]))));
          drum.disabled = busy || !!mode || count >= Math.max(6, n);
          undo.disabled = check.disabled = busy || !!mode || !count;
        }

        async function confirm() {
          if (check.disabled || !ctx.alive()) return;
          replay.disabled = true;
          if (count !== n) {
            ctx.wrong(word);
            misses++;
            count = 0;
            draw('beats-hint');
            drum.classList.add('beats-miss');
            await Promise.all([VK.speak(word.w, { slow: true }), wait(1200)]);
            if (!ctx.alive()) return;
            drum.classList.remove('beats-miss');
            replay.disabled = false;
            draw();
            return drum.focus({ preventScroll: true });
          }
          draw('beats-right');
          VK.put(tip, '{check} ' + word.th);
          const choices = !kid && n === 2 ? endings(parts) : [];
          if (choices.length < 2) return finishWord();
          dots.lastChild.replaceChildren();
          dots.lastChild.className = 'beats-empty';
          await VK.speak(word.w, { th: word });
          if (!ctx.alive()) return;
          replay.disabled = false;
          tip.textContent = 'เลือกพยางค์ท้าย';
          drum.remove();
          actions.replaceChildren(...choices.map(part => {
            const card = el('button', { class: 'btn beats-part', onclick() {
              if (card.disabled || !ctx.alive()) return;
              if (part !== parts[1]) {
                card.disabled = true;
                card.classList.add('beats-miss');
                return ctx.wrong(word);
              }
              for (const b of actions.children) b.disabled = true;
              card.classList.add('beats-good');
              draw('beats-right');
              finishWord();
            } }, english(part));
            return card;
          }));
        }

        async function finishWord() {
          replay.disabled = true;
          VK.put(tip, '{check} ' + word.th);
          ctx.correct(word);
          ctx.progress(++index, words.length);
          await Promise.all([VK.speak(word.w, { th: word }), wait(800)]);
          if (ctx.alive()) next();
        }
      }
    }
  });
})();
