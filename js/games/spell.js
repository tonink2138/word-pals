(() => {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'spell', en: 'Spell It', th: 'สะกดคำ', icon: '{spell}', desc: 'เรียงตัวอักษรให้เป็นคำ',
    start(root, ctx) {
      let index = 0, timer, type;
      const keydown = e => {
        if (!ctx.alive() || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
        if (/^[a-z]$/i.test(e.key) || e.key === 'Backspace') {
          e.preventDefault();
          type(e.key.toLowerCase());
        }
      };
      document.addEventListener('keydown', keydown);
      ctx.onCleanup(() => {
        clearTimeout(timer);
        document.removeEventListener('keydown', keydown);
        VK.hush();
      });
      next();
      function next() {
        ctx.progress(index, ctx.words.length);
        if (index === ctx.words.length) return ctx.finish();
        const word = ctx.words[index], answer = word.w.toLowerCase();
        const extras = [...'abcdefghijklmnopqrstuvwxyz'].filter(c => !answer.includes(c));
        const letters = VK.shuffle([...answer, ...VK.sample(extras, { k: 0, low: 1, high: 2 }[ctx.grade])]);
        if (letters.slice(0, answer.length).join('') === answer) {
          const j = letters.findIndex(c => c !== letters[0]);
          if (j > 0) [letters[0], letters[j]] = [letters[j], letters[0]];
        }
        let locked = false;
        const filled = Array(answer.length).fill(null);
        const tiles = letters.map(c => {
          const tile = el('button', { class: 'btn spell-tile en', lang: 'en', onclick: () => put(tile) }, c);
          return tile;
        });
        const slots = [...answer].map((_, i) => el('button', {
          class: 'btn spell-slot en', lang: 'en', disabled: true, onclick: () => remove(i)
        }));
        const row = el('div', { class: 'spell-row' }, slots);
        const hint = el('button', { class: 'btn spell-hint', onclick: help }, '{hint} ใบ้');
        const hear = el('button', { class: 'btn spell-hear', onclick: () => {
          if (!locked && ctx.alive()) VK.speak(word.w);
        } }, '{sound} ฟัง');
        root.replaceChildren(el('div', { class: 'spell' },
          VK.pic(word, 'spell-pic'), el('div', { class: 'spell-clue' }, hear, word.th, hint),
          row, el('div', { class: 'spell-bank' }, tiles)));

        type = key => {
          if (key === 'backspace') remove(filled.findLastIndex(Boolean));
          else put(available(key));
        };
        function available(c) {
          return tiles.find(t => !t.disabled && t.textContent === c);
        }
        function clear(i) {
          filled[i].disabled = false;
          filled[i] = null;
          slots[i].textContent = '';
          slots[i].disabled = true;
          slots[i].classList.remove('spell-miss', 'spell-ok');
        }
        function remove(i) {
          if (!locked && filled[i] && ctx.alive()) clear(i);
        }
        function help() {
          if (locked || !ctx.alive()) return;
          const i = filled.indexOf(null), c = answer[i];
          const tile = available(c) || filled.find((t, j) => t?.textContent === c && answer[j] !== c);
          if (!tile) return;
          if (tile.disabled) clear(filled.indexOf(tile));
          put(tile, i);
        }
        const twin = i => VK.spellParts(slots.map(s => s.textContent || ' ').join('')).some(p => p.text.length > 1 && p.i === i - 1); // b, e, e is read "B, E, double E"
        function put(tile, i = filled.indexOf(null)) {
          if (locked || !tile || tile.disabled || i < 0 || !ctx.alive()) return;
          filled[i] = tile;
          tile.disabled = true;
          slots[i].disabled = false;
          slots[i].textContent = tile.textContent;
          const c = tile.textContent;
          if (filled.includes(null)) return ctx.letterNames ? VK.sayLetter(twin(i) ? c + c : c) : VK.sfx('tap');
          locked = true;
          const bad = [];
          slots.forEach((s, j) => {
            const right = s.textContent === answer[j];
            s.classList.add(right ? 'spell-ok' : 'spell-miss');
            if (!right) bad.push(j);
          });
          if (bad.length) {
            ctx.wrong(word);
            timer = setTimeout(() => {
              if (!ctx.alive()) return;
              bad.forEach(clear);
              locked = false;
            }, 560);
            return;
          }
          ctx.correct(word);
          ctx.progress(++index, ctx.words.length);
          const said = twin(i) ? tile.textContent + tile.textContent : tile.textContent, speech = ctx.letterNames ? VK.sayLetter(said).then(ok => ok && ctx.alive() && VK.speak(word.w, { th: word })) : VK.speak(word.w, { th: word });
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
