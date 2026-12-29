(function () {
  'use strict';
  const { el } = VK;

  function hasRun4(arr) {
    for (let i = 3; i < arr.length; i++) {
      if (arr[i] === arr[i - 1] && arr[i] === arr[i - 2] && arr[i] === arr[i - 3]) return true;
    }
    return false;
  }

  function makeLies(n) {
    if (n <= 1) return [false];
    const lieCount = Math.floor(n / 2);
    const rest = [];
    for (let i = 0; i < n - 1; i++) rest.push(i < lieCount);
    for (let tries = 0; tries < 50; tries++) {
      const seq = [false, ...VK.shuffle(rest)];
      if (!hasRun4(seq)) return seq;
    }
    const fallback = [false];
    let liesLeft = lieCount;
    let truthsLeft = n - 1 - lieCount;
    while (fallback.length < n) {
      const prev = fallback[fallback.length - 1];
      if (!prev && liesLeft > 0) { fallback.push(true); liesLeft--; }
      else if (prev && truthsLeft > 0) { fallback.push(false); truthsLeft--; }
      else if (liesLeft > 0) { fallback.push(true); liesLeft--; }
      else { fallback.push(false); truthsLeft--; }
    }
    return fallback;
  }

  function makeThaiFlags(n, grade) {
    const flags = new Array(n).fill(false);
    if (grade !== 'high' || n < 2) return flags;
    const count = Math.min(n - 1, Math.max(1, Math.round(n / 3)));
    const idxs = [];
    for (let i = 1; i < n; i++) idxs.push(i);
    for (const i of VK.shuffle(idxs).slice(0, count)) flags[i] = true;
    return flags;
  }

  function pickChoices(spoken, mainWord, pool) {
    const raw = VK.distractors(spoken, pool, 4) || [];
    const seen = new Set([spoken.w]);
    const others = [];
    const add = list => {
      for (const d of list) {
        if (d && !seen.has(d.w)) {
          seen.add(d.w);
          others.push(d);
          if (others.length === 2) return true;
        }
      }
      return false;
    };
    if (!add(raw.filter(d => d && d.w !== mainWord.w))) {
      if (!add(raw)) add(VK.shuffle(pool));
    }
    return VK.shuffle([spoken, ...others]);
  }

  VK.registerGame({
    id: 'robot',
    en: 'Silly Robot',
    th: 'จับผิดหุ่นยนต์',
    icon: '{robot}',
    desc: 'หุ่นยนต์พูดถูกหรือพูดผิด ช่วยฟังหน่อย',

    start(root, ctx) {
      const { words, pool, grade } = ctx;
      const lies = makeLies(words.length);
      const thaiFlags = makeThaiFlags(words.length, grade);
      const timers = new Set();

      let index = 0;
      let finished = false;
      let speechId = 0;
      let phase = 'intro';
      let locked = true;
      let activeJudge = null;
      let activeReplay = null;

      function after(ms, fn) {
        const id = setTimeout(() => {
          timers.delete(id);
          if (ctx.alive()) fn();
        }, ms);
        timers.add(id);
        return id;
      }

      function clearTimers() {
        for (const id of timers) clearTimeout(id);
        timers.clear();
      }

      function onKey(e) {
        if (!ctx.alive() || phase !== 'judge' || locked || !activeJudge) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); activeJudge(true); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); activeJudge(false); }
      }

      document.addEventListener('keydown', onKey);
      ctx.onCleanup(() => {
        clearTimers();
        document.removeEventListener('keydown', onKey);
        VK.hush();
      });

      const prompt = el('div', { class: 'robot-prompt', role: 'status', 'aria-live': 'polite' });
      const waves = el('div', { class: 'robot-waves', 'aria-hidden': 'true' },
        el('span', { class: 'robot-bar' }),
        el('span', { class: 'robot-bar' }),
        el('span', { class: 'robot-bar' }),
        el('span', { class: 'robot-bar' }),
        el('span', { class: 'robot-bar' })
      );
      const replayBtn = el('button', {
        class: 'btn robot-replay',
        type: 'button',
        'aria-label': 'ฟังอีกครั้ง',
        onclick() {
          if (!locked && ctx.alive() && activeReplay) activeReplay();
        }
      }, '{sound} ฟังอีกที');
      const bubble = el('div', { class: 'robot-bubble' }, waves, replayBtn);
      const botFace = el('div', { class: 'robot-face' });
      const botWrap = el('div', { class: 'robot-bot' }, botFace);
      const actor = el('div', { class: 'robot-actor' }, bubble, botWrap);

      const picBox = el('div', { class: 'robot-pic-box' });
      const caption = el('div', { class: 'robot-caption' });
      const card = el('div', { class: 'robot-card' }, picBox, caption);

      const stage = el('div', { class: 'robot-stage' }, actor, card);
      const actions = el('div', { class: 'robot-actions' });
      const gameEl = el('div', { class: 'robot-game' }, prompt, stage, actions);
      root.replaceChildren(gameEl);

      function setPrompt(text, tone) {
        prompt.className = 'robot-prompt' + (tone ? ' robot-prompt-' + tone : '');
        VK.put(prompt, text);
      }

      function setRobot(iconName, anim) {
        botFace.replaceChildren(VK.ico(iconName));
        botWrap.classList.remove('robot-anim-joy', 'robot-anim-oops');
        if (anim) {
          void botWrap.offsetWidth;
          botWrap.classList.add('robot-anim-' + anim);
        }
      }

      function setSpeaking(on) {
        bubble.classList.toggle('robot-speaking', on);
        botWrap.classList.toggle('robot-talking', on);
      }

      function runSpeech(fn) {
        const id = ++speechId;
        setSpeaking(true);
        let p;
        try { p = fn(); } catch (_) { p = Promise.resolve(false); }
        return Promise.resolve(p).finally(() => {
          if (id === speechId && ctx.alive()) setSpeaking(false);
        });
      }

      function revealCaption(word) {
        caption.classList.add('robot-caption-show');
        caption.replaceChildren(
          el('span', { class: 'en robot-word-en', lang: 'en' }, word.w),
          el('span', { class: 'robot-word-th' }, word.th)
        );
      }

      function show() {
        if (!ctx.alive()) return;
        ctx.progress(index, words.length);
        if (index >= words.length) {
          if (!finished) { finished = true; ctx.finish(); }
          return;
        }

        const word = words[index];
        let isLie = lies[index];
        let wrongWord = isLie ? (VK.distractors(word, pool, 1) || [])[0] : null;
        if (isLie && !wrongWord) isLie = false;
        const spoken = isLie ? wrongWord : word;
        const useThai = thaiFlags[index];

        let wrongTries = 0;
        let completed = false;
        phase = 'judge';
        locked = false;

        const saySpoken = slow => runSpeech(() => (
          useThai ? VK.sayThai(spoken) : VK.speak(spoken.w, slow ? { slow: true } : undefined)
        ));
        // Answers open only when the robot has finished speaking.
        async function askRobot(slow) {
          locked = true;
          yesBtn.disabled = noBtn.disabled = replayBtn.disabled = true;
          await saySpoken(slow);
          if (!ctx.alive() || completed || phase !== 'judge') return;
          locked = false;
          yesBtn.disabled = noBtn.disabled = replayBtn.disabled = false;
        }
        activeReplay = () => (phase === 'judge' ? askRobot(false) : saySpoken(false));
        replayBtn.disabled = false;
        replayBtn.hidden = false;

        setRobot('robotsay');
        setPrompt('หุ่นยนต์พูดถูกไหม');
        card.className = 'robot-card';
        picBox.replaceChildren(VK.pic(word, 'robot-pic'));
        caption.className = 'robot-caption';
        caption.replaceChildren();

        const yesBtn = el('button', {
          class: 'btn robot-judge robot-yes',
          type: 'button',
          'aria-label': 'ถูก',
          onclick: () => judge(true)
        },
          el('span', { class: 'robot-ico-badge', 'aria-hidden': 'true' }, '{check}'),
          el('span', { class: 'robot-judge-txt' }, 'ถูก')
        );

        const noBtn = el('button', {
          class: 'btn robot-judge robot-no',
          type: 'button',
          'aria-label': 'ผิด',
          onclick: () => judge(false)
        },
          el('span', { class: 'robot-ico-badge', 'aria-hidden': 'true' },
            el('span', { class: 'robot-x' })
          ),
          el('span', { class: 'robot-judge-txt' }, 'ผิด'),
          el('span', { class: 'robot-ok-badge', 'aria-hidden': 'true' }, '{check}')
        );

        actions.replaceChildren(el('div', { class: 'robot-judge-row' }, yesBtn, noBtn));
        activeJudge = judge;

        function finishItem() {
          if (completed || !ctx.alive()) return;
          completed = true;
          phase = 'done';
          locked = true;
          activeJudge = null;
          replayBtn.disabled = true;
          card.classList.add('robot-card-ok');
          revealCaption(word);
          ctx.correct(word);
          runSpeech(() => VK.speak(word.w, { th: word })).finally(() => {
            if (!ctx.alive()) return;
            after(500, () => { index++; show(); });
          });
        }

        function startStep2() {
          if (!ctx.alive() || completed) return;
          phase = 'pick';
          locked = false;
          activeJudge = null;
          replayBtn.disabled = false;
          setPrompt('หุ่นยนต์พูดคำไหน', 'pick');

          const choices = pickChoices(spoken, word, pool);
          const grid = el('div', { class: 'robot-choices' });
          const buttons = [];

          for (const choice of choices) {
            const cBtn = el('button', {
              class: 'btn robot-choice',
              type: 'button',
              'aria-label': choice.th,
              onclick() {
                if (locked || completed || cBtn.disabled || !ctx.alive()) return;
                if (choice.w !== spoken.w) {
                  cBtn.disabled = true;
                  cBtn.classList.add('robot-choice-wrong');
                  ctx.wrong(spoken);
                  saySpoken(true);
                  return;
                }
                locked = true;
                for (const b of buttons) b.disabled = true;
                ctx.correct(spoken);
                cBtn.classList.add('robot-choice-right');
                cBtn.append(el('span', { class: 'robot-ok-badge', 'aria-hidden': 'true' }, '{check}'));
                setRobot('robotjoy', 'joy');
                setPrompt('{check} เก่งมาก!', 'ok');
                finishItem();
              }
            }, VK.pic(choice, 'robot-choice-pic'));
            buttons.push(cBtn);
            grid.append(cBtn);
          }

          actions.replaceChildren(grid);
          saySpoken(false);
        }

        function judge(sayTrue) {
          if (locked || completed || phase !== 'judge' || !ctx.alive()) return;
          const rightAnswer = !isLie;
          const btn = sayTrue ? yesBtn : noBtn;

          if (sayTrue !== rightAnswer) {
            wrongTries++;
            ctx.wrong(word);
            btn.classList.remove('robot-wrong');
            void btn.offsetWidth;
            btn.classList.add('robot-wrong');
            locked = true;

            if (wrongTries === 1) {
              setPrompt('ฟังช้า ๆ อีกทีนะ', 'warn');
              askRobot(true);
              after(420, () => btn.classList.remove('robot-wrong'));
            } else {
              replayBtn.disabled = true;
              setPrompt('ภาพนี้คือ ' + word.th, 'hint');
              revealCaption(word);
              runSpeech(() => VK.speak(word.w, { th: word })).finally(() => {
                if (!ctx.alive() || completed) return;
                after(260, () => {
                  btn.classList.remove('robot-wrong');
                  (rightAnswer ? yesBtn : noBtn).classList.add('robot-hint');
                  setPrompt('ลองตอบอีกทีนะ');
                  askRobot(true);
                });
              });
            }
            return;
          }

          locked = true;
          yesBtn.disabled = true;
          noBtn.disabled = true;
          yesBtn.classList.remove('robot-hint');
          noBtn.classList.remove('robot-hint');
          btn.classList.add('robot-right');

          if (!isLie) {
            setRobot('robotjoy', 'joy');
            setPrompt('{check} ถูกแล้ว!', 'ok');
            finishItem();
          } else {
            setRobot('robotoops', 'oops');
            setPrompt('{check} จับได้แล้ว!', 'ok');
            if (grade === 'k') {
              finishItem();
            } else {
              VK.sfx('pop');
              replayBtn.disabled = true;
              after(650, startStep2);
            }
          }
        }

        askRobot(false);
      }

      ctx.progress(0, words.length);
      setRobot('robotsay');
      setPrompt('หุ่นยนต์พูดถูกหรือพูดผิด ช่วยฟังหน่อย');
      replayBtn.hidden = true;
      card.classList.add('robot-card-intro');
      picBox.replaceChildren(VK.ico('robot'));
      runSpeech(() => VK.sayHow('robot')).finally(() => {
        if (ctx.alive()) show();
      });
    }
  });
})();
