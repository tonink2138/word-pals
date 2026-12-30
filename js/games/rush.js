/* Beat the Clock: only charge time between the first reading and the answer. */
(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'rush', en: 'Beat the Clock', th: 'Pop Quiz จับเวลา', icon: '{rush}', desc: 'ฟังคำ แล้วแตะภาพให้ทันเวลา', hidden: true,
    start(root, ctx) {
      const { seconds, need, options, ask } = ctx.rush, total = ctx.words.length, missed = [];
      const game = el('div', { class: 'rush-game' });
      const skip = el('button', { class: 'btn rush-count' }, el('strong', { text: '3' }), 'แตะเพื่อเริ่ม');
      const fill = el('div', { class: 'rush-fill' });
      const bar = el('div', { class: 'rush-bar', role: 'progressbar', 'aria-label': 'เวลาที่เหลือ',
        'aria-valuemin': '0', 'aria-valuemax': String(seconds), 'aria-valuenow': String(seconds) }, fill);
      const number = el('strong', { class: 'rush-number', text: String(seconds) });
      const dots = el('div', { class: 'rush-dots', role: 'img' }, ...Array.from({ length: need }, () => el('i')));
      const runner = el('span', { class: 'rush-runner' }, VK.palPic('rush-pal')); // the child's companion runs along with the time
      const top = el('div', { class: 'rush-top' }, VK.ico('rush'), el('div', { class: 'rush-track' }, bar, runner), number, dots);
      const prompt = el('button', { class: 'btn rush-prompt' }), grid = el('div', { class: 'rush-grid' });
      const english = w => el('span', { class: 'en', lang: 'en', text: w.w });
      // Pictures are fetched one question ahead, and the clock waits for them: a slow connection never costs time.
      const sets = ctx.words.map(w => VK.shuffle([w, ...VK.distractors(w, ctx.pool, options - 1)])), ready = {}, lost = new Set(); // lost: pictures that can not be shown (no network, not saved yet)
      const load = i => ready[i] ||= Promise.race([new Promise(f => setTimeout(f, 30000)), Promise.all((sets[i] || []).map(o => { const im = new Image(); im.src = VK.picUrl(o); return im.decode().catch(() => { lost.add(o); }); }))]);
      load(0); load(1);
      let index = 0, right = 0, skipped = 0, remaining = seconds * 1000, delay = 3000, phase = 'count';
      let frame, last = performance.now(), announced = last, choices, reading = false;
      const blocked = () => document.hidden || document.querySelector('dialog[open]');
      const resetTime = () => { last = performance.now(); };
      document.addEventListener('visibilitychange', resetTime);
      game.addEventListener('click', tap);
      ctx.onCleanup(() => {
        phase = 'end';
        cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', resetTime);
        game.removeEventListener('click', tap);
        VK.hush();
      });
      root.append(game);
      game.append(skip);
      frame = requestAnimationFrame(tick);

      function finish() {
        if (phase === 'end') return;
        phase = 'end';
        cancelAnimationFrame(frame);
        if (right < need && right + skipped >= need) return VK.noPics(root); // the missing pictures decided it, not the child
        ctx.onRush({ right, total, left: Math.ceil(remaining / 1000), missed });
        ctx.finish();
      }
      async function next() {
        ctx.progress(index, total);
        if (index === total) return finish();
        const word = ctx.words[index], turn = index, reverse = ask === 'mix' && index % 2 === 1;
        phase = 'answer';
        reading = true;
        dots.setAttribute('aria-label', `ตอบถูก ${right} เป้าหมาย ${need}`);
        prompt.replaceChildren(VK.ico('sound'), reverse ? VK.pic(word, 'rush-clue') : english(word));
        prompt.setAttribute('aria-label', reverse ? 'ฟังคำ' : 'ฟังคำอีกครั้ง');
        choices = sets[index];
        grid.dataset.n = choices.length;
        grid.classList.toggle('rush-text', reverse);
        grid.replaceChildren(...choices.map(o => {
          const card = el('button', { class: 'btn rush-card' }, reverse ? english(o) : VK.pic(o));
          if (!reverse) card.setAttribute('aria-label', o.th);
          return card;
        }));
        game.replaceChildren(top, prompt, grid);
        resetTime();
        grid.querySelectorAll('img').forEach(im => { im.loading = 'eager'; });
        load(index + 1);
        await Promise.all([load(index), !reverse && VK.speak(word.w)]);
        if (!ctx.alive() || turn !== index || phase !== 'answer') return;
        if (lost.has(word)) { skipped++; index++; return next(); } // nobody could answer this one
        if (!reverse) [...grid.children].forEach((c, i) => { if (lost.has(choices[i])) c.style.visibility = 'hidden'; });
        reading = false;
        resetTime();
      }
      function tap(e) {
        if (!ctx.alive() || blocked()) return;
        if (phase === 'count') return next();
        if (phase !== 'answer') return;
        const word = ctx.words[index];
        if (prompt.contains(e.target)) return reading || VK.speak(word.w); // the first reading is not cut short, so the clock stays fair
        const card = e.target.closest('.rush-card');
        if (!card || !grid.contains(card)) return;
        const answer = grid.children[choices.indexOf(word)];
        phase = 'feedback';
        reading = false;
        resetTime();
        answer.classList.add('rush-yes');
        answer.append(el('span', { class: 'rush-check' }, VK.ico('check')));
        if (card === answer) {
          delay = 500;
          if (right < need) dots.children[right].classList.add('rush-hit');
          right++;
          dots.setAttribute('aria-label', `ตอบถูก ${right} เป้าหมาย ${need}`);
          ctx.correct(word);
        } else {
          delay = 1300;
          card.classList.add('rush-no');
          missed.push(word);
          ctx.wrong(word);
          VK.speak(word.w);
        }
      }
      function tick() {
        if (!ctx.alive() || phase === 'end') return;
        const now = performance.now(), dt = now - last;
        last = now;
        frame = requestAnimationFrame(tick);
        if (blocked() || reading) return;
        if (phase !== 'answer') {
          delay -= dt;
          if (delay <= 0) {
            if (phase === 'feedback') index++;
            next();
          } else if (phase === 'count') skip.firstChild.textContent = Math.ceil(delay / 1000);
          return;
        }
        remaining = Math.max(0, remaining - dt);
        const fraction = remaining / (seconds * 1000), left = String(Math.ceil(remaining / 1000));
        fill.style.transform = `scaleX(${fraction})`; runner.style.transform = `translateX(${(fraction - 1) * 100}%)`;
        fill.classList.toggle('rush-low', fraction <= .2);
        if (number.textContent !== left) number.textContent = left;
        if (now - announced >= 1000 && bar.getAttribute('aria-valuenow') !== left) {
          bar.setAttribute('aria-valuenow', left);
          announced = now;
        }
        if (!remaining) finish();
      }
    }
  });
})();
