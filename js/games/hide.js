(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'hide', en: 'Peek-a-Boo Doors', th: 'จ๊ะเอ๋หลังประตู', icon: '{hide}',
    desc: 'จำว่าภาพไหนอยู่หลังประตู แล้วฟังเสียงเปิดให้ถูก',
    async start(root, ctx) {
      const { grade, words } = ctx, size = { k: 3, low: 4, high: 6 }[grade];
      // One group of words per house; empty doors get other words that fit.
      const houses = VK.groups(words, size), extra = VK.shuffle(ctx.pool.filter(w => !words.includes(w)));
      for (const g of houses) for (const w of [...extra, ...VK.shuffle(words)]) if (g.length < size && VK.fits(w, g)) { g.push(w); if (extra.includes(w)) extra.splice(extra.indexOf(w), 1); }
      const total = houses.flat().length;
      let done = 0, timer, first = true;
      const wait = ms => new Promise(resolve => { timer = setTimeout(resolve, ms); });
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      root.append(el('b', { class: 'hide-tip' }, '{hide} จำภาพหลังประตู'));
      await VK.sayHow('hide');
      if (ctx.alive()) house();

      function house() {
        ctx.progress(done, total);
        if (!houses.length) return ctx.finish();
        const group = VK.shuffle(houses.shift());
        const queue = VK.shuffle(group);
        let phase, target;
        const tip = el('b', { role: 'status' });
        const replay = el('button', { class: 'btn', onclick() {
          if (phase === 'ready') memorize();
          else if (phase === 'ask') say('ฟังแล้วเปิดประตู');
        } }, '{sound} ฟังอีกครั้ง');
        const ready = el('button', { class: 'btn hide-ready', onclick: close }, 'จำได้แล้ว {next}');
        const doors = group.map((w, i) => el('button', {
          class: 'btn hide-door hide-open', style: '--tint:' + ['#ffe59d', '#f5d9ff', '#b7edff', '#ffd6de', '#d2ffc3', '#ffcf99'][i], 'aria-label': 'ประตู ' + (i + 1),
          onclick: () => choose(w)
        }, VK.ico('doorshut'), VK.ico('dooropen'), VK.pic(w), el('b', { text: String(i + 1) })));
        const grid = el('div', { class: 'hide-grid', style: '--cols:' + (group.length === 4 ? 2 : Math.min(3, group.length)) }, doors);
        root.replaceChildren(el('div', { class: 'hide-game' }, tip, grid,
          el('div', { class: 'hide-actions' }, replay, ready)));
        memorize();

        function setPhase(name, text) {
          phase = name;
          tip.textContent = text;
          replay.disabled = name !== 'ready' && name !== 'ask';
          ready.hidden = name !== 'ready';
          doors.forEach(d => { d.disabled = name !== 'ask' || d.classList.contains('hide-found'); });
        }

        async function memorize() {
          clearTimeout(timer);
          setPhase('show', 'จำภาพหลังประตู');
          await VK.speakList(group, i => {
            if (ctx.alive()) doors.forEach((d, j) => d.classList.toggle('hide-glow', i === j));
          });
          if (!ctx.alive()) return;
          doors.forEach(d => d.classList.remove('hide-glow'));
          setPhase('ready', 'จำได้หรือยัง');
          timer = setTimeout(close, grade === 'k' ? 5000 : 3000);
        }

        async function close() {
          if (!ctx.alive() || phase !== 'ready') return;
          clearTimeout(timer);
          setPhase('close', 'ฟังแล้วเปิดประตู');
          doors.forEach(d => d.classList.remove('hide-open'));
          VK.sfx('snap');
          await wait(400);
          if (!ctx.alive()) return;
          if (grade === 'high' && doors.length > 1) {
            tip.textContent = 'ดูให้ดี ประตูสลับที่';
            const [a, b] = VK.sample(doors, 2);
            const x = b.offsetLeft - a.offsetLeft, y = b.offsetTop - a.offsetTop;
            a.classList.add('hide-swap');
            b.classList.add('hide-swap');
            a.style.transform = 'translate(' + x + 'px,' + y + 'px)';
            b.style.transform = 'translate(' + -x + 'px,' + -y + 'px)';
            await wait(1250);
            if (!ctx.alive()) return;
            const layout = Array.from(grid.children);
            grid.replaceChildren(...layout.map(d => d === a ? b : d === b ? a : d));
            for (const d of [a, b]) {
              d.classList.remove('hide-swap');
              d.style.transform = '';
            }
          }
          if (first) {
            first = false;
            tip.textContent = 'ฟังแล้วเปิดประตู';
            await VK.sayHow('hide2');
            if (!ctx.alive()) return;
          }
          ask();
        }

        function ask() {
          target = queue.shift();
          if (!target) return house();
          say('ฟังแล้วเปิดประตู');
        }

        async function say(text) { // the doors wait until the word has been heard
          setPhase('say', text);
          await VK.speak(target.w);
          if (ctx.alive()) setPhase('ask', text);
        }

        async function choose(w) {
          const door = doors[group.indexOf(w)];
          if (phase !== 'ask' || door.disabled || !ctx.alive()) return;
          setPhase('peek', '');
          door.classList.add('hide-open');
          tip.append(el('span', { class: 'en', lang: 'en', text: w.w }));
          if (w !== target) {
            ctx.wrong(target);
            door.classList.add('hide-miss');
            await Promise.all([VK.speak(w.w), wait(1000)]);
            if (!ctx.alive()) return;
            door.classList.remove('hide-miss', 'hide-open');
            return say('ฟังอีกครั้ง');
          }
          door.classList.add('hide-found');
          door.append(VK.ico('check'));
          tip.append(' ', w.th);
          ctx.correct(w);
          ctx.progress(++done, total);
          await Promise.all([VK.speak(w.w, { th: w }), wait(800)]);
          if (ctx.alive()) ask();
        }
      }
    }
  });
})();
