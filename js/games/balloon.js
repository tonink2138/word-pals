(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'balloon', en: 'Balloon Pop', th: 'จิ้มลูกโป่ง', icon: '{balloon}',
    desc: 'แตะลูกโป่งที่มีภาพตรงกับคำ',
    start(root, ctx) {
      const { words, pool } = ctx;
      const kinder = ctx.grade === 'k';
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      let index = 0, timer, frame;
      ctx.onCleanup(() => { clearTimeout(timer); cancelAnimationFrame(frame); VK.hush(); });

      function show() {
        if (!ctx.alive()) return;
        ctx.progress(index, words.length);
        if (index === words.length) return ctx.finish();
        const word = words[index];
        let solved = false;
        const play = () => !solved && ctx.alive() && VK.speak(word.w);
        const target = el('button', { class: 'btn balloon-target', onclick: play }, '{sound} ',
          el('span', { class: 'en', lang: 'en' }, word.w), kinder && ' ' + word.th);
        const field = el('div', { class: 'balloon-field' });
        const choices = VK.shuffle([word, ...VK.distractors(word, pool, kinder ? 2 : 3)]);
        const balloons = choices.map(choice => {
          const button = el('button', { class: 'btn balloon-body', 'aria-label': choice.th, onclick() {
            if (solved || button.disabled || !ctx.alive()) return;
            button.disabled = true;
            if (choice !== word) {
              button.classList.add('balloon-wrong');
              return ctx.wrong(word);
            }
            solved = true;
            cancelAnimationFrame(frame);
            button.classList.add('balloon-right');
            VK.sfx('pop');
            ctx.correct(word);
            index++;
            VK.speak(word.w, { th: word }).then(() => { if (ctx.alive()) timer = setTimeout(show, 350); });
          } }, VK.pic(choice));
          field.append(el('div', { class: 'balloon-lane' }, button));
          return button;
        });
        root.replaceChildren(el('div', { class: 'balloon-game' }, 'แตะลูกโป่งให้ตรงกับคำ', target, field));
        play();

        // Each lane wraps independently, keeping the entire picture in bounds.
        let previous, elapsed = 0;
        function float(now) {
          if (solved || !ctx.alive()) return;
          if (previous !== undefined) elapsed += Math.min(50, now - previous);
          previous = now;
          const travel = Math.max(0, field.clientHeight - balloons[0].offsetHeight - 28);
          balloons.forEach((button, i) => {
            const phase = (0.12 + (i * 0.41) % 0.7 + elapsed / ((kinder ? 14000 : 9000) + i * 650)) % 1;
            button.style.transform = 'translateY(' + (1 - phase) * travel + 'px)';
          });
          if (!motion.matches) frame = requestAnimationFrame(float);
        }
        float(performance.now());
      }
      show();
    }
  });
})();
