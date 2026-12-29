(function () {
  'use strict';
  const { el } = VK;

  function escRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function wordForms(w) {
    const s = String(w || '').trim().toLowerCase();
    if (!s) return [];
    const forms = new Set([s, s + 's', s + 'es']);
    if (/[^aeiou]y$/.test(s)) forms.add(s.slice(0, -1) + 'ies');
    if (s.endsWith('f')) forms.add(s.slice(0, -1) + 'ves');
    if (s.endsWith('fe')) forms.add(s.slice(0, -2) + 'ves');
    if (s.endsWith('ies') && s.length > 4) forms.add(s.slice(0, -3) + 'y');
    if (/(?:ss|sh|ch|x|z)es$/.test(s)) forms.add(s.slice(0, -2));
    if (s.endsWith('s') && !s.endsWith('ss') && s.length > 3) forms.add(s.slice(0, -1));
    return [...forms];
  }

  function wholeWordRe(list) {
    const sorted = [...list].sort((a, b) => b.length - a.length).map(escRe);
    return new RegExp('\\b(?:' + sorted.join('|') + ')\\b', 'gi');
  }

  function inSentence(w, sentence) {
    if (!sentence) return false;
    const forms = wordForms(w);
    return forms.length > 0 && wholeWordRe(forms).test(sentence);
  }

  function buildHighlightedSentence(sentence, targetWord) {
    const box = el('div', { class: 'en spot-sent', lang: 'en' });
    const text = String(sentence || '');
    const target = String(targetWord || '').trim();
    if (!text) return box;
    if (!target) {
      box.append(document.createTextNode(text));
      return box;
    }
    let re = wholeWordRe([target]);
    if (!re.test(text)) re = wholeWordRe(wordForms(target));
    re.lastIndex = 0;
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) box.append(document.createTextNode(text.slice(last, m.index)));
      const mark = el('mark', { class: 'spot-hit' });
      mark.textContent = m[0];
      box.append(mark);
      last = re.lastIndex;
      if (!m[0].length) re.lastIndex++;
    }
    if (last < text.length) box.append(document.createTextNode(text.slice(last)));
    return box;
  }

  function makeWaves() {
    const wrap = el('span', { class: 'spot-waves', 'aria-hidden': 'true' });
    for (let i = 0; i < 9; i++) {
      wrap.append(el('span', { class: 'spot-bar spot-bar-' + i }));
    }
    return wrap;
  }

  VK.registerGame({
    id: 'spot',
    en: 'Sentence Spy',
    th: 'หูไวจับคำ',
    icon: '{spot}',
    desc: 'ฟังประโยค แล้วแตะภาพของคำที่ได้ยิน',
    start(root, ctx) {
      const { words, pool, grade } = ctx;
      const isK = grade === 'k';
      const timers = new Set();
      let index = 0;
      let speakSeq = 0;

      function clearTimers() {
        for (const id of timers) clearTimeout(id);
        timers.clear();
      }

      function later(fn, ms) {
        const id = setTimeout(() => {
          timers.delete(id);
          if (ctx.alive()) fn();
        }, ms);
        timers.add(id);
        return id;
      }

      function pause(ms) {
        return new Promise(resolve => {
          const id = setTimeout(() => {
            timers.delete(id);
            resolve();
          }, ms);
          timers.add(id);
        });
      }

      ctx.onCleanup(() => {
        clearTimers();
        speakSeq++;
        VK.hush();
      });

      function pickChoices(word) {
        const need = isK ? 2 : grade === 'low' ? 3 : 5;
        const targetKey = String(word.w || '').toLowerCase();
        const safePool = (pool || []).filter(item =>
          item && item.w &&
          item.w.toLowerCase() !== targetKey &&
          !inSentence(item.w, word.ex)
        );
        const distractors = VK.distractors(word, safePool, need) || [];
        const seen = new Set([targetKey]);
        const picks = [word];
        for (const d of distractors) {
          if (!d || !d.w) continue;
          const key = d.w.toLowerCase();
          if (seen.has(key) || inSentence(d.w, word.ex)) continue;
          seen.add(key);
          picks.push(d);
          if (picks.length === need + 1) break;
        }
        return VK.shuffle(picks);
      }

      function show() {
        if (!ctx.alive()) return;
        ctx.progress(index, words.length);
        if (index >= words.length) return ctx.finish();

        const word = words[index];
        const sentence = word.ex || word.w;
        const choices = pickChoices(word);
        let solved = false;
        let advanced = false;
        let repeatTimer = null;

        const top = el('div', { class: 'spot-top' }, '{spot} ฟังประโยค แล้วแตะภาพที่ได้ยิน');
        const stage = el('div', { class: 'spot-stage', role: 'status', 'aria-live': 'polite' });
        const gridClass = choices.length <= 3 ? 'spot-n3' : choices.length <= 4 ? 'spot-n4' : 'spot-n6';
        const grid = el('div', { class: 'spot-grid ' + gridClass });
        const foot = el('div', { class: 'spot-foot' }, el('div', { class: 'spot-tip' }, '{tap} แตะภาพที่ได้ยิน'));

        function setSpeaking(on) {
          if (ctx.alive()) stage.classList.toggle('spot-speaking', on);
        }

        async function playSentence(autoWord) {
          if (!ctx.alive() || solved) return;
          const sid = ++speakSeq;
          setSpeaking(true);
          let ok = false;
          try {
            ok = await VK.speak(sentence);
          } finally {
            if (ctx.alive() && speakSeq === sid && !(autoWord && ok !== false && !solved)) {
              setSpeaking(false);
            }
          }
          if (!ctx.alive() || solved || speakSeq !== sid || !autoWord || ok === false) return;
          await pause(240);
          if (!ctx.alive() || solved || speakSeq !== sid) return;
          try {
            await VK.speak(word.w);
          } finally {
            if (ctx.alive() && speakSeq === sid) setSpeaking(false);
          }
        }

        async function playHint() {
          if (!ctx.alive() || solved) return;
          if (repeatTimer) {
            clearTimeout(repeatTimer);
            timers.delete(repeatTimer);
            repeatTimer = null;
          }
          const sid = ++speakSeq;
          setSpeaking(true);
          try {
            await VK.speak(word.w);
          } finally {
            if (ctx.alive() && speakSeq === sid) setSpeaking(false);
          }
        }

        function advance(withTap) {
          if (advanced || !ctx.alive()) return;
          advanced = true;
          clearTimers();
          speakSeq++;
          VK.hush();
          if (withTap) VK.sfx('tap');
          show();
        }

        function speakSolved(autoNext) {
          const sid = ++speakSeq;
          VK.speak(word.w, { th: word }).finally(() => {
            if (ctx.alive() && autoNext && !advanced && speakSeq === sid) {
              later(() => { if (speakSeq === sid) advance(false); }, 1200);
            }
          });
        }

        const listenBtn = el('button', {
          type: 'button',
          class: 'btn spot-listen',
          'aria-label': 'ฟังประโยค',
          onclick: () => playSentence(isK)
        }, el('span', { class: 'spot-play-disc', 'aria-hidden': 'true' }, VK.ico('sound')), makeWaves());

        const hintBtn = el('button', {
          type: 'button',
          class: 'btn spot-hint',
          'aria-label': 'คำใบ้ ฟังคำศัพท์',
          onclick: playHint
        }, '{sound} คำใบ้');

        stage.append(listenBtn, hintBtn);

        const cards = [];
        for (const choice of choices) {
          const card = el('button', {
            type: 'button',
            class: 'btn spot-card',
            'aria-label': choice.th,
            onclick() {
              if (solved || repeatTimer || card.disabled || !ctx.alive()) return;
              if (choice !== word) {
                card.disabled = true;
                card.classList.add('spot-wrong');
                card.append(el('span', { class: 'spot-x', 'aria-hidden': 'true' }));
                ctx.wrong(word);
                if (repeatTimer) {
                  clearTimeout(repeatTimer);
                  timers.delete(repeatTimer);
                }
                repeatTimer = later(() => {
                  repeatTimer = null;
                  if (!solved) playSentence(isK);
                }, 320);
                return;
              }

              solved = true;
              if (repeatTimer) {
                clearTimeout(repeatTimer);
                timers.delete(repeatTimer);
                repeatTimer = null;
              }
              speakSeq++;
              grid.classList.add('spot-done');
              card.classList.add('spot-right');
              card.append(el('span', { class: 'spot-check', 'aria-hidden': 'true' }, VK.ico('check')));
              for (const c of cards) c.disabled = true;

              stage.classList.remove('spot-speaking');
              stage.classList.add('spot-solved');
              const reveal = el('div', { class: 'spot-reveal' });
              if (isK) {
                const only = el('div', { class: 'en spot-word-only', lang: 'en' });
                const mark = el('mark', { class: 'spot-hit' });
                mark.textContent = word.w;
                only.append(mark);
                reveal.append(only);
              } else {
                reveal.append(buildHighlightedSentence(sentence, word.w));
                if (word.exTh) {
                  const thLine = el('div', { class: 'spot-th' });
                  thLine.textContent = word.exTh;
                  reveal.append(thLine);
                }
              }
              const replayBtn = el('button', {
                type: 'button',
                class: 'btn spot-replay',
                'aria-label': 'ฟังอีกครั้ง',
                onclick: () => speakSolved(isK)
              }, VK.ico('sound'));
              stage.replaceChildren(
                el('span', { class: 'spot-ok-ico', 'aria-hidden': 'true' }, VK.ico('check')),
                reveal,
                replayBtn
              );

              const isLast = index + 1 >= words.length;
              const nextBtn = el('button', {
                type: 'button',
                class: 'btn spot-next',
                onclick: () => advance(true)
              }, isLast ? 'เสร็จแล้ว {next}' : 'ต่อไป {next}');
              foot.replaceChildren(nextBtn);

              ctx.correct(word);
              index++;
              ctx.progress(index, words.length);
              speakSolved(isK);
            }
          }, VK.pic(choice, 'spot-pic'));
          cards.push(card);
          grid.append(card);
        }

        root.replaceChildren(el('div', { class: 'spot-game' + (isK ? ' spot-k' : '') }, top, stage, grid, foot));
        playSentence(isK);
      }

      if (!words || !words.length) {
        ctx.progress(0, 0);
        return ctx.finish();
      }

      ctx.progress(0, words.length);
      const intro = el('div', { class: 'spot-game spot-intro-wrap' },
        el('div', { class: 'spot-intro spot-speaking' },
          el('div', { class: 'spot-intro-ico', 'aria-hidden': 'true' }, VK.ico('spot')),
          makeWaves(),
          el('div', { class: 'spot-intro-text' }, 'ฟังประโยค แล้วแตะภาพของคำที่ได้ยิน')
        )
      );
      root.replaceChildren(intro);

      const introSpeech = VK.sayHow ? VK.sayHow('spot') : Promise.resolve();
      Promise.resolve(introSpeech).finally(() => {
        if (ctx.alive()) show();
      });
    }
  });
})();
