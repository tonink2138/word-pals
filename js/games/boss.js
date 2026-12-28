/* Boss Battle: answer questions so your companion throws magic stars to cheer up the grumpy boss. */
(function () {
  'use strict';
  const { el } = VK;

  function pickWrongUnits(word, targetLetters, pool, need) {
    const want = targetLetters.toLowerCase();
    const seen = new Set([want]);
    const sameLen = [], otherLen = [];
    const addFrom = list => {
      for (const w of VK.shuffle(list)) {
        if (!w || w.w === word.w || !w.ph) continue;
        for (const u of VK.units(w)) {
          const l = u.letters;
          if (!l || !u.sounds.length) continue;
          const low = l.toLowerCase();
          if (seen.has(low)) continue;
          seen.add(low);
          if (l.length === targetLetters.length) sameLen.push(l);
          else otherLen.push(l);
        }
      }
    };
    addFrom(pool || []);
    if (sameLen.length + otherLen.length < need && VK.allWords) addFrom(VK.allWords);
    const picked = VK.shuffle(sameLen).slice(0, need);
    if (picked.length < need) picked.push(...VK.shuffle(otherLen).slice(0, need - picked.length));
    return picked.slice(0, need);
  }

  VK.registerGame({
    id: 'boss',
    hidden: true,
    en: 'Boss Battle',
    th: 'ท้าบอส',
    icon: '{star}',
    desc: 'ตอบให้ถูกเพื่อทำให้บอสยิ้ม',
    start(root, ctx) {
      const queue = ctx.words.slice();
      const total = queue.length;
      if (!total) { ctx.finish(); return; }

      const bossIdx = ctx.boss ?? 0;
      const bossTh = (VK.REGIONS && VK.REGIONS[bossIdx] && VK.REGIONS[bossIdx].boss && VK.REGIONS[bossIdx].boss.th) || 'บอส';

      const timers = new Set();
      const later = (fn, ms) => {
        const t = setTimeout(() => {
          timers.delete(t);
          if (ctx.alive()) fn();
        }, ms);
        timers.add(t);
        return t;
      };
      ctx.onCleanup(() => {
        timers.forEach(clearTimeout);
        timers.clear();
        VK.hush();
      });

      let done = 0, turn = 0, hearts = 3, misses = 0;
      const lost = () => ctx.missMax != null && misses > ctx.missMax; // early challenge: too many misses, no new friend yet
      let halfShown = false, ending = false, finished = false;
      let refillTimer = null, puffTimer = null, wobbleTimer = null;

      // 1. Arena
      const heartsBox = el('div', { class: 'boss-hearts', role: 'img' });
      const segs = Array.from({ length: total }, () => el('span', { class: 'boss-seg' }));
      const grumpyBar = el('div', { class: 'boss-bar', role: 'img' }, segs);
      const bossHud = el('div', { class: 'boss-hud' },
        el('div', { class: 'boss-name', text: bossTh }),
        grumpyBar);

      const palImg = el('img', { class: 'boss-pal-img', src: VK.palUrl(), alt: '', draggable: 'false' });
      const palBubble = el('div', { class: 'boss-pal-bubble', role: 'status', hidden: true });
      const palWrap = el('div', { class: 'boss-pal' }, palBubble, palImg);

      const foeImg = el('img', { class: 'boss-foe-img', src: VK.bossUrl(ctx.boss, false), alt: '', draggable: 'false' });
      const foeBubble = el('div', { class: 'boss-bubble', role: 'status', hidden: true });
      const foeWrap = el('div', { class: 'boss-foe' }, foeBubble, foeImg);

      const arena = el('div', { class: 'boss-arena' },
        el('div', { class: 'boss-top' }, heartsBox, bossHud),
        palWrap,
        foeWrap);
      arena.style.backgroundImage = `url("${VK.sceneUrl(ctx.boss)}")`;
      arena.style.backgroundSize = 'cover';
      arena.style.backgroundPosition = 'center';

      // 2. Prompt & 3. Answers
      const status = el('p', { class: 'boss-status', role: 'status' });
      const promptBox = el('div', { class: 'boss-prompt' });
      const choicesBox = el('div', { class: 'boss-choices' });
      const wrap = el('div', { class: 'boss-game' }, arena, status, promptBox, choicesBox);
      root.append(wrap);

      function drawHearts() {
        heartsBox.setAttribute('aria-label', `หัวใจ ${hearts} จาก 3 ดวง`);
        heartsBox.replaceChildren(...[1, 2, 3].map(i =>
          el('span', { class: 'boss-heart' + (i <= hearts ? '' : ' boss-heart-off') }, VK.ico('heart'))
        ));
      }

      function drawBar() {
        const left = Math.max(0, total - done);
        grumpyBar.setAttribute('aria-label', `ความบึ้งของ${bossTh} เหลือ ${left} จาก ${total}`);
        segs.forEach((s, i) => s.classList.toggle('boss-seg-off', i >= left));
      }

      function flyStar() {
        const star = VK.ico('star');
        star.classList.add('boss-star');
        arena.append(star);
        later(() => star.remove(), 550);
      }

      function wobbleBoss() {
        if (wobbleTimer) { clearTimeout(wobbleTimer); timers.delete(wobbleTimer); }
        foeWrap.classList.remove('boss-wobble');
        void foeWrap.offsetWidth;
        foeWrap.classList.add('boss-wobble');
        wobbleTimer = later(() => {
          wobbleTimer = null;
          foeWrap.classList.remove('boss-wobble');
        }, 480);
      }

      function puffBoss() {
        if (puffTimer) { clearTimeout(puffTimer); timers.delete(puffTimer); }
        foeWrap.classList.remove('boss-puff');
        void foeWrap.offsetWidth;
        foeWrap.classList.add('boss-puff');
        puffTimer = later(() => {
          puffTimer = null;
          foeWrap.classList.remove('boss-puff');
        }, 450);
      }

      function showBossBubble(text, ms) {
        foeBubble.textContent = text;
        foeBubble.hidden = false;
        later(() => { foeBubble.hidden = true; }, ms);
      }

      function kindFor(t) {
        if (ctx.grade === 'k') return 'A';
        if (ctx.grade === 'high') return ['A', 'B', 'C'][t % 3];
        return ['A', 'B'][t % 2];
      }

      function finishBattle() {
        if (ending || !ctx.alive()) return;
        ending = true;
        ctx.progress(total, total);
        drawBar();
        if (refillTimer) { clearTimeout(refillTimer); timers.delete(refillTimer); refillTimer = null; }
        palBubble.hidden = true;
        foeBubble.hidden = true;
        if (!lost()) foeImg.src = VK.bossUrl(ctx.boss, true);
        foeWrap.classList.remove('boss-wobble', 'boss-puff');
        if (!lost()) foeWrap.classList.add('boss-happy');
        status.textContent = '';
        promptBox.replaceChildren(el('div', { class: 'boss-win', role: 'status', text: lost() ? `${bossTh}บอกว่า เกือบแล้ว ฝึกอีกนิดแล้วมาใหม่นะ!` : `${bossTh} เป็นเพื่อนกับเราแล้ว!` }));
        choicesBox.replaceChildren();
        if (!lost()) { VK.sfx('win'); VK.confetti(); }
        later(() => {
          if (finished) return;
          finished = true;
          ctx.finish();
        }, 2200);
      }

      drawHearts();
      drawBar();
      next();

      function next() {
        if (!ctx.alive() || ending) return;
        ctx.progress(done, total);
        if (!queue.length) return finishBattle();

        const word = queue.shift();
        const kind = kindFor(turn++);
        const choiceCount = ctx.grade === 'k' ? 3 : 4;
        let missed = false, solved = false;
        let blankSlot = null, targetUnit = null;

        const replay = () => { if (!solved && !ending && ctx.alive()) VK.speak(word.w); };

        function onChoice(btn) {
          if (solved || ending || btn.disabled || !ctx.alive()) return;
          if (!btn._ok) {
            btn.disabled = true;
            btn.classList.add('boss-no');
            ctx.wrong(word); misses++;
            if (!missed) {
              missed = true;
              queue.push(word);
            }
            puffBoss();
            if (hearts > 0) {
              hearts--;
              drawHearts();
              if (hearts === 0 && !refillTimer) {
                palBubble.textContent = 'พักแป๊บ แล้วลุยต่อ!';
                palBubble.hidden = false;
                refillTimer = later(() => {
                  refillTimer = null;
                  hearts = 3;
                  drawHearts();
                  palBubble.hidden = true;
                }, 1200);
              }
            }
            return;
          }

          solved = true;
          btn.classList.add('boss-yes');
          if (blankSlot && targetUnit) {
            blankSlot.textContent = targetUnit;
            blankSlot.classList.add('boss-blank-ok');
          }
          VK.put(status, '{check} ' + word.th);
          if (!missed) {
            ctx.correct(word);
            done++;
            ctx.progress(done, total);
            drawBar();
            if (!halfShown && done >= Math.floor(total / 2) && done < total) {
              halfShown = true;
              showBossBubble('อีกนิดเดียวนะ!', 1100);
            }
          } else {
            VK.sfx('good');
          }
          flyStar();
          later(wobbleBoss, 200);

          VK.speak(word.w, { th: word }).then(() => {
            if (!ctx.alive() || ending) return;
            later(next, 300);
          });
        }

        if (kind === 'A') {
          status.textContent = 'ฟังแล้วแตะภาพให้ตรงกับคำ';
          promptBox.replaceChildren(
            el('button', { class: 'btn boss-say', onclick: replay },
              '{sound} ', el('span', { class: 'en', lang: 'en', text: word.w }))
          );
          const options = VK.shuffle([word, ...VK.distractors(word, ctx.pool, choiceCount - 1)]);
          choicesBox.className = 'boss-choices boss-choices-pic boss-n-' + options.length;
          choicesBox.replaceChildren(...options.map(o => {
            const b = el('button', {
              class: 'btn boss-choice boss-choice-pic',
              'aria-label': o.th,
              onclick: () => onChoice(b)
            }, VK.pic(o));
            b._ok = o === word;
            return b;
          }));
          VK.speak(word.w);
        } else if (kind === 'B') {
          status.textContent = 'ดูภาพแล้วแตะคำภาษาอังกฤษ';
          promptBox.replaceChildren(
            el('button', {
              class: 'btn boss-cue-btn',
              'aria-label': 'แตะภาพเพื่อฟังเสียง',
              onclick: replay
            }, VK.pic(word, 'boss-cue-pic'), el('span', { class: 'boss-cue-say', 'aria-hidden': 'true', text: '{sound}' }))
          );
          const options = VK.shuffle([word, ...VK.distractors(word, ctx.pool, choiceCount - 1)]);
          choicesBox.className = 'boss-choices boss-choices-text';
          choicesBox.replaceChildren(...options.map(o => {
            const b = el('button', {
              class: 'btn boss-choice boss-choice-text',
              onclick: () => onChoice(b)
            }, el('span', { class: 'en', lang: 'en', text: o.w }));
            b._ok = o === word;
            return b;
          }));
        } else {
          status.textContent = 'เลือกตัวอักษรที่หายไป';
          const units = VK.units(word);
          const sounded = units.map((u, i) => (u.sounds.length ? i : -1)).filter(i => i >= 0);
          const pickFrom = sounded.length ? sounded : units.map((_, i) => i);
          const missIdx = VK.sample(pickFrom, 1)[0];
          targetUnit = units[missIdx].letters;

          const wordParts = units.map((u, i) => {
            if (i === missIdx) {
              blankSlot = el('span', { class: 'boss-blank', 'aria-label': 'ช่องว่าง' });
              return blankSlot;
            }
            return el('span', { class: 'boss-unit', text: u.letters });
          });

          promptBox.replaceChildren(
            el('div', { class: 'boss-c-row' },
              el('button', {
                class: 'btn boss-cue-mini',
                'aria-label': 'ฟังคำศัพท์อีกครั้ง',
                onclick: replay
              }, VK.pic(word, 'boss-cue-pic'), el('span', { class: 'boss-cue-say', 'aria-hidden': 'true', text: '{sound}' })),
              el('button', {
                class: 'btn boss-missing-btn',
                'aria-label': 'ฟังคำศัพท์',
                onclick: replay
              }, '{sound} ', el('span', { class: 'boss-missing-word en', lang: 'en' }, wordParts)))
          );

          const wrongUnits = pickWrongUnits(word, targetUnit, ctx.pool, choiceCount - 1);
          const options = VK.shuffle([targetUnit, ...wrongUnits]);
          choicesBox.className = 'boss-choices boss-choices-unit';
          choicesBox.replaceChildren(...options.map(letters => {
            const b = el('button', {
              class: 'btn boss-choice boss-choice-unit',
              onclick: () => onChoice(b)
            }, el('span', { class: 'en', lang: 'en', text: letters }));
            b._ok = letters === targetUnit;
            return b;
          }));
          VK.speak(word.w);
        }
      }
    }
  });
})();
