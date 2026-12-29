(function () {
  'use strict';

  const { el, ico, pic } = VK;
  const CFG = {
    k: { grid: 4, len: 3, gap: 360 },
    low: { grid: 6, len: 4, gap: 260 },
    high: { grid: 8, len: 5, gap: 240 }
  };

  VK.registerGame({
    id: 'echo',
    en: 'Echo Parade',
    th: 'ขบวนจำเสียง',
    icon: '{echo}',
    desc: 'ฟังแล้วแตะภาพตามลำดับ ยิ่งจำยิ่งยาว',

    start(root, ctx) {
      const { words, pool, grade } = ctx;
      const cfg = CFG[grade] || CFG.low;
      const timers = new Set();
      const credited = new Set();
      let speechToken = 0;
      let finished = false;

      function wait(ms) {
        return new Promise(resolve => {
          const id = setTimeout(() => {
            timers.delete(id);
            resolve();
          }, ms);
          timers.add(id);
        });
      }

      ctx.onCleanup(() => {
        speechToken++;
        for (const id of timers) clearTimeout(id);
        timers.clear();
        VK.hush();
      });

      function endRound() {
        if (finished || !ctx.alive()) return;
        finished = true;
        ctx.finish();
      }

      function pickExtras(existing, count, avoidSet) {
        if (count <= 0) return [];
        const taken = new Set(existing.map(x => x.w));
        const out = [];

        function pull(source) {
          let cands = source.filter(x => x && !taken.has(x.w));
          for (const base of existing.concat(out)) {
            if (!cands.length) break;
            cands = VK.distractors(base, cands, cands.length);
          }
          while (out.length < count && cands.length) {
            const next = cands.shift();
            if (!next || taken.has(next.w)) continue;
            taken.add(next.w);
            out.push(next);
            cands = VK.distractors(next, cands, cands.length);
          }
        }

        pull(pool.filter(x => x && !avoidSet.has(x.w)));
        if (out.length < count) pull(pool);
        return out;
      }

      function buildPlans() {
        const uniqueWords = [];
        const seen = new Set();
        for (const w of words) {
          if (w && !seen.has(w.w)) {
            seen.add(w.w);
            uniqueWords.push(w);
          }
        }
        const avoid = new Set(seen);
        const list = [];
        for (const chunk of VK.groups(uniqueWords, cfg.len)) {
          const fillers = pickExtras(chunk, cfg.len - chunk.length, avoid);
          for (const f of fillers) avoid.add(f.w);
          const chain = chunk.concat(fillers);
          const decoys = pickExtras(chain, cfg.grid - chain.length, avoid);
          const cards = VK.shuffle(chain.concat(decoys));
          list.push({ chain, cards });
        }
        return list;
      }

      const plans = buildPlans();
      const totalSteps = plans.reduce((sum, p) => sum + p.chain.length, 0);
      if (!plans.length || !totalSteps) {
        ctx.progress(0, 0);
        endRound();
        return;
      }

      let planIdx = 0;
      let chainLen = 1;
      let tapIdx = 0;
      let mistakes = 0;
      let doneSteps = 0;
      let locked = true;
      let celebrating = false;
      let picked = new Set();

      let gameEl, statusEl, replayBtn, gridEl, paradeLine, countEl;
      let cardMap = new Map();
      let slotEls = [];

      function currentPlan() {
        return plans[planIdx];
      }

      function currentActive() {
        return currentPlan().chain.slice(0, chainLen);
      }

      function setStatus(iconNode, text, pulsing) {
        const icoWrap = el('span', {
          class: pulsing ? 'echo-status-ico echo-pulse' : 'echo-status-ico'
        }, iconNode);
        statusEl.replaceChildren(icoWrap, el('span', { class: 'echo-status-text' }, text));
      }

      function clearCardGlows() {
        for (const btn of cardMap.values()) btn.classList.remove('echo-glow');
      }

      function clearHints() {
        for (const btn of cardMap.values()) btn.classList.remove('echo-hint');
      }

      function clearSlotHear() {
        for (const s of slotEls) s.classList.remove('echo-slot-hear');
      }

      function updateHintGlow() {
        clearHints();
        if (mistakes >= 2 && !locked && !celebrating && tapIdx < chainLen) {
          const nextWord = currentPlan().chain[tapIdx];
          const card = nextWord && cardMap.get(nextWord.w);
          if (card) card.classList.add('echo-hint');
        }
      }

      function renderParadeSlots() {
        const plan = currentPlan();
        slotEls = [];
        paradeLine.classList.remove('echo-march-out', 'echo-line-cheer');
        paradeLine.replaceChildren();
        countEl.textContent = chainLen + ' / ' + plan.chain.length;
        for (let i = 0; i < chainLen; i++) {
          const slot = el('div', { class: 'echo-slot', 'aria-hidden': 'true' },
            el('span', { class: 'echo-slot-num' }, String(i + 1)));
          slotEls.push(slot);
          paradeLine.append(slot);
        }
      }

      function resetAttempt() {
        tapIdx = 0;
        picked = new Set();
        for (const btn of cardMap.values()) btn.classList.remove('echo-picked', 'echo-wrong');
        clearHints();
        renderParadeSlots();
      }

      function setListeningUI(isListening) {
        gridEl.classList.toggle('echo-locked', isListening);
        replayBtn.disabled = isListening || celebrating;
        if (isListening) {
          setStatus(ico('sound'), 'ตั้งใจฟังนะ', true);
        } else {
          setStatus(ico('tap'), 'แตะภาพตามลำดับ', false);
        }
      }

      async function playChain() {
        if (!ctx.alive() || celebrating) return;
        const tok = ++speechToken;
        locked = true;
        clearHints();
        clearCardGlows();
        clearSlotHear();
        setListeningUI(true);

        const active = currentActive();
        try {
          await VK.speakList(active, i => {
            if (!ctx.alive() || tok !== speechToken) return;
            clearSlotHear();
            if (slotEls[i]) slotEls[i].classList.add('echo-slot-hear');
            if (grade === 'k') {
              clearCardGlows();
              const card = active[i] && cardMap.get(active[i].w);
              if (card) card.classList.add('echo-glow');
            }
          }, cfg.gap);
        } catch (_) {
          // Always restore interactive state if speech fails
        } finally {
          if (ctx.alive() && tok === speechToken) {
            clearCardGlows();
            clearSlotHear();
            locked = false;
            setListeningUI(false);
            updateHintGlow();
          }
        }
      }

      async function celebratePlan() {
        const plan = currentPlan();
        const tok = ++speechToken;
        celebrating = true;
        locked = true;
        replayBtn.disabled = true;
        clearHints();
        clearCardGlows();

        await wait(380);
        if (!ctx.alive() || tok !== speechToken) return;

        gameEl.classList.add('echo-celebrate');
        gridEl.classList.add('echo-locked');
        setStatus(ico('star'), 'ขบวนครบแล้ว!', false);

        try {
          await VK.speakList(plan.chain, i => {
            if (!ctx.alive() || tok !== speechToken) return;
            slotEls.forEach((s, idx) => s.classList.toggle('echo-slot-bounce', idx === i));
            const word = plan.chain[i];
            if (word) {
              statusEl.replaceChildren(
                el('span', { class: 'echo-status-ico' }, ico('star')),
                el('span', { class: 'en echo-word', lang: 'en' }, word.w)
              );
            }
          }, 260);
        } catch (_) {
          // Continue to next plan even if speech is interrupted
        } finally {
          slotEls.forEach(s => s.classList.remove('echo-slot-bounce'));
        }

        if (!ctx.alive() || tok !== speechToken) return;
        await wait(240);
        if (!ctx.alive() || tok !== speechToken) return;

        paradeLine.classList.add('echo-march-out');
        await wait(520);
        if (!ctx.alive() || tok !== speechToken) return;

        celebrating = false;
        planIdx++;
        if (planIdx < plans.length) {
          chainLen = 1;
          mistakes = 0;
          renderPlan();
          playChain();
        } else {
          endRound();
        }
      }

      async function onCardTap(word, card) {
        if (locked || celebrating || !ctx.alive() || picked.has(word.w)) return;
        const plan = currentPlan();
        const active = currentActive();
        const expected = active[tapIdx];

        if (word.w !== expected.w) {
          locked = true;
          replayBtn.disabled = true;
          mistakes++;
          clearHints();
          ctx.wrong(expected);
          card.classList.add('echo-wrong');
          setStatus(ico('sound'), 'ลองฟังอีกครั้งนะ', false);
          await wait(650);
          if (!ctx.alive()) return;
          card.classList.remove('echo-wrong');
          resetAttempt();
          playChain();
          return;
        }

        VK.sfx('snap');
        picked.add(word.w);
        card.classList.add('echo-picked');
        clearHints();

        const slot = slotEls[tapIdx];
        if (slot) {
          slot.classList.add('echo-slot-filled');
          slot.replaceChildren(
            el('span', { class: 'echo-walker' }, pic(word, 'echo-parade-pic')),
            el('span', { class: 'echo-slot-step', 'aria-hidden': 'true' }, String(tapIdx + 1))
          );
        }

        tapIdx++;
        if (tapIdx < active.length) {
          updateHintGlow();
          return;
        }

        locked = true;
        replayBtn.disabled = true;
        if (!credited.has(expected.w)) {
          credited.add(expected.w);
          ctx.correct(expected);
        }
        doneSteps++;
        ctx.progress(doneSteps, totalSteps);
        mistakes = 0;

        if (chainLen < plan.chain.length) {
          setStatus(ico('star'), 'เก่งมาก! เพิ่มอีก 1 คำ', false);
          paradeLine.classList.add('echo-line-cheer');
          await wait(680);
          if (!ctx.alive()) return;
          paradeLine.classList.remove('echo-line-cheer');
          chainLen++;
          resetAttempt();
          playChain();
        } else {
          celebratePlan();
        }
      }

      function renderPlan() {
        const plan = currentPlan();
        const n = plan.cards.length;
        const cols = n <= 4 ? 2 : n <= 6 ? 3 : 4;
        cardMap = new Map();
        picked = new Set();
        tapIdx = 0;

        statusEl = el('div', { class: 'echo-status', role: 'status', 'aria-live': 'polite' });
        replayBtn = el('button', {
          type: 'button',
          class: 'btn echo-replay',
          disabled: true,
          onclick() {
            if (!locked && !celebrating && ctx.alive()) playChain();
          }
        }, '{sound} ฟังซ้ำ');

        gridEl = el('div', { class: 'echo-grid echo-cols-' + cols + ' echo-locked' });
        for (const choice of plan.cards) {
          const card = el('button', {
            type: 'button',
            class: 'btn echo-card',
            'aria-label': choice.th,
            onclick() { onCardTap(choice, card); }
          },
            pic(choice, 'echo-pic'),
            el('span', { class: 'echo-card-badge', 'aria-hidden': 'true' }, ico('check'))
          );
          cardMap.set(choice.w, card);
          gridEl.append(card);
        }

        countEl = el('span', { class: 'echo-count' });
        const paradeHead = el('div', { class: 'echo-parade-head' },
          el('span', { class: 'echo-parade-title' }, ico('echo'), ' ขบวนคำศัพท์'),
          el('span', { class: 'echo-parade-stars', 'aria-hidden': 'true' }, ico('star'), ico('star')),
          countEl
        );
        paradeLine = el('div', { class: 'echo-parade-line' });
        const parade = el('div', { class: 'echo-parade' }, paradeHead, paradeLine);

        gameEl = el('div', { class: 'echo-game' },
          el('div', { class: 'echo-top' }, statusEl, replayBtn),
          gridEl,
          parade
        );
        root.replaceChildren(gameEl);
        renderParadeSlots();
      }

      ctx.progress(0, totalSteps);
      renderPlan();
      setStatus(ico('echo'), 'ฟังแล้วแตะภาพตามลำดับ', true);

      (async () => {
        try {
          await VK.sayHow('echo');
        } catch (_) {
          // Continue even if intro speech is interrupted
        }
        if (!ctx.alive()) return;
        await wait(220);
        if (ctx.alive()) playChain();
      })();
    }
  });
})();
