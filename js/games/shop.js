(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'shop', en: 'Memory Market', th: 'ร้านของจำแม่น', icon: '{shop}',
    desc: 'ฟังว่าลูกค้าอยากได้อะไร แล้วหยิบให้ครบ',
    async start(root, ctx) {
      const { words, grade } = ctx, size = { k: 2, low: 3, high: 4 }[grade];
      const orders = VK.groups(words, size);
      let done = 0, customer = 0, timer;
      const wait = ms => new Promise(resolve => { timer = setTimeout(resolve, ms); });
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      root.append(el('b', { class: 'shop-tip' }, '{shop} ฟังแล้วหยิบของ'));
      await VK.sayHow('shop');
      if (ctx.alive()) next();

      function next() {
        ctx.progress(done, words.length);
        if (done === words.length) return ctx.finish();
        const order = orders[customer];
        const pool = ctx.pool.filter(w => VK.fits(w, order));
        let misses = 0;
        const stock = VK.shuffle([...order, ...VK.distractors(order[0], pool, size * 2 - order.length)]);
        const bag = [], kept = new Set();
        const missing = () => order.filter(w => !kept.has(w));
        const guest = VK.ico(['bear', 'catlady', 'bunny'][customer++ % 3]);
        const slots = order.map(() => el('i'));
        const bubble = el('div', { class: 'shop-bubble' }, '{sound}', slots);
        const shelf = el('div', { class: 'shop-shelf', style: '--cols:' + size });
        const basket = el('div', { class: 'shop-basket', 'aria-label': 'ตะกร้า' });
        const replay = el('button', { class: 'btn', onclick: listen }, '{sound} ฟังอีกครั้ง');
        const send = el('button', { class: 'btn shop-send', onclick: deliver }, '{check} ส่งของ');
        const cards = stock.map(w => el('button', { class: 'btn shop-card', 'aria-label': w.th,
          onclick() {
            if (replay.disabled || bag.length === order.length || bag.includes(w)) return;
            bag.push(w);
            VK.sfx('pop');
            draw();
          } }, VK.pic(w)));
        shelf.append(...cards);
        root.replaceChildren(el('div', { class: 'shop-game' },
          el('div', { class: 'shop-counter' }, VK.ico('stall'), guest, bubble),
          shelf, basket, el('div', { class: 'shop-actions' }, replay, send)));
        listen();

        function draw() {
          cards.forEach((card, i) => {
            card.disabled = replay.disabled || bag.includes(stock[i]) || bag.length === order.length;
            card.classList.toggle('shop-picked', bag.includes(stock[i]));
          });
          basket.replaceChildren(...order.map((_, i) => {
            const w = bag[i];
            if (!w) return el('div', { class: 'shop-slot' });
            const fixed = kept.has(w);
            return el('button', { class: 'btn shop-slot' + (fixed ? ' shop-kept' : ''),
              disabled: fixed || replay.disabled, 'aria-label': w.th, onclick() {
                bag.splice(i, 1);
                VK.sfx('tap');
                draw();
              } }, VK.pic(w), fixed && VK.ico('check'));
          }));
          send.disabled = replay.disabled || bag.length !== order.length;
        }

        async function listen() {
          replay.disabled = true;
          draw();
          shelf.classList.toggle('shop-covered', grade !== 'k' && misses < 2);
          const left = missing();
          slots.forEach((s, i) => { s.hidden = i >= left.length; });
          if (misses > 1) cards.forEach((card, i) => card.classList.toggle('shop-hint', left.includes(stock[i]))); // after two tries the pictures help
          await VK.speakList(left, i => {
            if (ctx.alive()) slots[i].classList.add('shop-said');
          });
          if (!ctx.alive()) return;
          slots.forEach(s => s.classList.remove('shop-said'));
          shelf.classList.remove('shop-covered');
          replay.disabled = false;
          draw();
        }

        async function deliver() {
          if (send.disabled || !ctx.alive()) return;
          replay.disabled = true;
          for (const w of bag) {
            if (!order.includes(w) || kept.has(w)) continue;
            kept.add(w);
            ctx.correct(w);
            ctx.progress(++done, words.length);
          }
          draw();
          if (missing().length) {
            misses++;
            ctx.wrong(missing()[0]);
            bag.forEach((w, i) => {
              if (!kept.has(w)) basket.children[i].classList.add('shop-return');
            });
            await wait(650);
            if (!ctx.alive()) return;
            for (let i = bag.length - 1; i >= 0; i--) if (!kept.has(bag[i])) bag.splice(i, 1);
            return listen();
          }
          guest.classList.add('shop-happy');
          VK.put(bubble, '{star} ขอบคุณ');
          await VK.speakList(order, i => {
            if (ctx.alive()) basket.children[bag.indexOf(order[i])].classList.add('shop-pop');
          });
          if (!ctx.alive()) return;
          await wait(450);
          if (ctx.alive()) next();
        }
      }
    }
  });
})();
