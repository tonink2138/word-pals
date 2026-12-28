(function () {
  'use strict';
  const { el } = VK;
  const english = text => el('b', { class: 'en', lang: 'en', text });
  // Real English words made from v, z, f, j + a rime: never shown as "not a word".
  const REAL = new Set('fat vat fall fake fill fight fig jig zig jet vet jog fog jeep zap zone fee vain fain fan van fin fun jam zoo foil fail jail vail vale fame fan fold fell jell fed fad jar far for fir jay fay zip zit fit jab fab job fob jot jut jug fug jump fang fling fine vine vote jack zed fear veer jeer fire vice face fact fast vast vest zest jest feed feel fool food foot fond find found fought fake jake jaw flaw joke zoom fern fox vex fix fizz jazz fuzz five jive few view foe joe'.split(' '));
  VK.registerGame({
    id: 'family', base: true, en: 'Word Wheel', th: 'วงล้อตระกูลคำ', icon: '{family}', desc: 'หมุนหาคำที่ลงท้ายเหมือนกัน',
    start(root, ctx) {
      const { rime, words } = ctx.family || VK.sample(VK.families, 1)[0];
      const onset = w => w.w.slice(0, -rime.length);
      const targets = new Map(words.slice(0, 5).map(w => [onset(w), w]));
      const extra = [...'vzfj'].filter(s => !REAL.has(s + rime) && !VK.allWords.some(w => w.w.toLowerCase() === s + rime));
      const options = VK.shuffle([...targets.keys(), ...VK.sample(extra, ctx.grade === 'k' ? 1 : 2)]);
      const quiz = VK.sample([...targets.values()], 3), total = targets.size + quiz.length;
      const wheel = el('div', { class: 'family-wheel' }), tile = el('div', { class: 'family-tile' }, english(rime));
      const result = el('div', { class: 'family-result', role: 'status' }, el('span', {}, '{tap} แตะตัวอักษร'));
      const shelf = el('div', { class: 'family-shelf' });
      const box = el('div', { class: 'family' }, el('div', { class: 'family-row' }, wheel, tile), result, shelf);
      root.append(box);
      let busy = false, done = 0, angle = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      ctx.progress(0, total);
      const step = 360 / options.length;
      const buttons = options.map((s, i) => el('button', {
        class: 'btn family-letter', style: '--a:' + i * step + 'deg', onclick: () => turn(i)
      }, english(s)));
      wheel.append(...buttons, el('button', { class: 'btn family-spin', 'aria-label': 'หมุนวงล้อ', onclick: () => {
        const remaining = buttons.map((b, i) => i).filter(i => !buttons[i].disabled);
        if (remaining.length) turn(VK.sample(remaining, 1)[0]);
      } }, '{spin}'));
      function later(fn) { timer = setTimeout(() => { if (ctx.alive()) fn(); }, 850); }
      async function turn(i) {
        if (!ctx.alive() || busy || buttons[i].disabled) return;
        busy = true;
        const s = options[i], word = targets.get(s);
        angle += 360 - ((angle + i * step) % 360);
        wheel.style.setProperty('--turn', angle + 'deg');
        result.replaceChildren(english(s + ' + ' + rime));
        // Split on spelling so multi-letter onsets and silent letters stay intact.
        const units = VK.units(word || words[0]);
        let split = 0, length = onset(word || words[0]).length;
        while (length > 0 && split < units.length) length -= units[split++].letters.length;
        const say = group => VK.saySound({ sounds: group.flatMap(u => u.sounds) });
        buttons[i].classList.add('family-lit');
        await (word ? say(units.slice(0, split)) : VK.sayLetterSound(s));
        if (!ctx.alive()) return;
        buttons[i].classList.remove('family-lit'); tile.classList.add('family-lit');
        await say(units.slice(split));
        if (!ctx.alive()) return;
        tile.classList.remove('family-lit');
        buttons[i].disabled = true;
        if (word) {
          result.replaceChildren(VK.pic(word), english(word.w), word.th);
          shelf.append(el('span', {}, VK.pic(word), '{check}'));
          ctx.correct(word); ctx.progress(++done, total);
          await VK.speak(word.w, word.key ? { th: word } : {});
          if (!ctx.alive()) return;
        } else {
          result.replaceChildren(english(s + rime), 'ยังไม่ใช่คำ ', VK.ico('tryagain'));
        }
        later(() => {
          if (done === targets.size) check();
          else busy = false;
        });
      }
      function check() {
        if (!quiz.length) return ctx.finish();
        const word = quiz.shift();
        busy = false;
        const replay = () => { if (!busy && ctx.alive()) VK.speak(word.w); };
        const row = el('div', { class: 'family-choices' });
        box.replaceChildren(el('button', { class: 'btn', onclick: replay }, '{sound} ฟังแล้วแตะรูป'), row);
        VK.shuffle([word, ...VK.distractors(word, [...targets.values()], 2)]).forEach(choice => {
          const b = el('button', { class: 'btn', 'aria-label': choice.th, onclick: () => {
            if (busy || b.disabled || !ctx.alive() || !box.contains(b)) return;
            b.disabled = true;
            if (choice !== word) { b.classList.add('family-no'); ctx.wrong(word); replay(); return; }
            busy = true; b.classList.add('family-yes');
            VK.sfx('good'); ctx.progress(++done, total); later(check);
          } }, VK.pic(choice));
          row.append(b);
        });
        replay();
      }
    }
  });
})();
