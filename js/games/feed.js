(function () {
  'use strict';
  const { el } = VK;
  // Fill gaps in the recorded vocabulary without adding synthetic words to student records.
  const TH = { otter: 'นาก', ox: 'วัวตัวผู้', question: 'คำถาม', quilt: 'ผ้านวม' };
  const extras = { o: ['otter', 'ox'], q: ['question', 'quilt'] };
  const monster = `<svg viewBox="0 0 260 220" aria-hidden="true" fill="#86dfbd" stroke="currentColor" stroke-width="6" stroke-linejoin="round">
    <path fill="#ffd34d" d="M48 74Q18 55 40 12Q52 39 85 39M212 74Q242 55 220 12Q208 39 175 39"/>
    <path d="M28 125C28 -16 232 -16 232 125Q232 207 130 207T28 125Z"/>
    <g class="feed-eyes" fill="white"><circle cx="95" cy="78" r="26"/><circle cx="165" cy="78" r="26"/>
      <path stroke-width="16" stroke-linecap="round" d="M100 84v3M160 84v3"/></g>
    <path stroke="#ff8999" stroke-width="13" stroke-linecap="round" d="M52 114h13M195 114h13"/>
    <g class="feed-mouth"><ellipse cx="130" cy="141" rx="57" ry="38" fill="#522638"/>
      <path fill="#ff8999" d="M89 165Q130 135 171 165Q130 194 89 165Z"/>
      <path fill="white" d="M94 112L109 133L118 105M142 105L151 133L166 112"/></g>
    <path d="M47 173C-2 137 3 220 60 201M213 173C262 137 257 220 200 201"/></svg>`;
  VK.registerGame({
    id: 'feed', base: true, en: 'Feed the Monster', th: 'ป้อนมอนสเตอร์', icon: '{feed}', desc: 'ฟังเสียงแล้วป้อนรูปที่ใช่',
    start(root, ctx) {
      const letters = ctx.letters.length ? ctx.letters : [...new Set(ctx.words.map(w => w.w[0].toLowerCase()))];
      const box = el('div', { class: 'feed' }), scored = new Set();
      root.append(box);
      let index = 0, timer;
      ctx.onCleanup(() => { clearTimeout(timer); VK.hush(); });
      next();
      function next() {
        if (!ctx.alive()) return;
        ctx.progress(index * 3, letters.length * 3);
        if (index === letters.length) return ctx.finish();
        const l = letters[index], initial = l.length === 1 && l !== 'x';
        // The dictionary splits qu into two phonics units.
        const matches = l === 'q' ? VK.allWords.filter(w => /^qu/i.test(w.w) &&
          VK.units(w).flatMap(u => u.sounds).slice(0, 2).join('+') === 'k+w')
          : initial ? VK.wordsStarting(l) : VK.wordsWith(l);
        const unique = list => [...new Map(list.map(w => [w.w, w])).values()];
        const good = VK.sample(unique(matches), 3);
        for (const w of extras[l] || []) {
          if (good.length < 3 && !good.some(item => item.w === w)) good.push({ w, ui: w, th: TH[w] });
        }
        const sounds = VK.LETTER_SOUND[l].split('+');
        const clear = VK.allWords.filter(w => !w.w.toLowerCase().includes(l) &&
          !VK.units(w).some(u => u.sounds.some(s => sounds.includes(s))));
        const wrong = VK.distractors(good[0], unique(clear), ctx.grade === 'k' ? 2 : 3);
        let busy = false, eaten = 0, drag = null;
        const face = el('div', { class: 'feed-face' });
        face.innerHTML = monster;
        const replay = () => { if (ctx.alive() && !busy && !drag) VK.sayLetterSound(l); };
        const sign = el('button', { class: 'btn feed-sign', onclick: replay }, '{sound} ', el('b', { class: 'en', lang: 'en' }, l));
        const tray = el('div', { class: 'feed-tray' });
        box.replaceChildren(el('div', {}, el('span', {}, initial ? '{tap} แตะรูปที่ขึ้นต้นด้วยเสียงนี้' : '{tap} แตะรูปที่มีเสียงนี้')), face, sign, tray);
        VK.shuffle([...good, ...wrong]).forEach(word => {
          const b = el('button', { class: 'btn feed-food', 'aria-label': word.th || word.w },
            word.ui ? VK.ico(word.ui) : VK.pic(word));
          tray.append(b);
          let moved = false;
          const ready = () => ctx.alive() && !busy && !b.disabled && !drag && box.contains(b);
          b.onclick = e => { if (ready() && (!e.detail || !moved)) eat(); };
          b.onpointerdown = e => {
            if (!ready() || e.button !== 0) return;
            moved = false; drag = e; b.setPointerCapture(e.pointerId);
          };
          function near(e) {
            const r = face.getBoundingClientRect();
            return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height * .64) < r.width * .32;
          }
          b.onpointermove = e => {
            if (!ctx.alive() || drag?.pointerId !== e.pointerId) return;
            const x = e.clientX - drag.clientX, y = e.clientY - drag.clientY;
            if (!moved && Math.hypot(x, y) < 7) return;
            moved = true; b.classList.add('feed-drag');
            b.style.transform = `translate(${x}px,${y}px)`;
            face.classList.toggle('feed-open', near(e));
          };
          b.onpointerup = b.onlostpointercapture = b.onpointercancel = e => {
            if (!ctx.alive() || drag?.pointerId !== e.pointerId) return;
            drag = null; face.classList.remove('feed-open'); b.classList.remove('feed-drag');
            b.style.transform = '';
            if (moved && e.type === 'pointerup' && near(e)) eat();
          };
          async function eat() {
            busy = true;
            const yes = good.includes(word);
            face.classList.add(yes ? 'feed-yum' : 'feed-no');
            if (yes) {
              b.disabled = true; b.replaceChildren(VK.ico('check')); eaten++;
              ctx.progress(index * 3 + eaten, letters.length * 3);
              const credit = word.key ? word : eaten === 3 && !good[0].key ? VK.letterWord(l) : null;
              if (credit && !scored.has(credit.key)) { scored.add(credit.key); ctx.correct(credit); }
              else VK.sfx('good');
            } else {
              b.classList.add('feed-no'); ctx.wrong(good[0].key ? good[0] : VK.letterWord(l));
            }
            await VK.speak(word.w, word.key ? { th: word } : {});
            if (!ctx.alive()) return;
            timer = setTimeout(() => {
              if (!ctx.alive()) return;
              if (eaten === 3) { index++; next(); return; }
              face.classList.remove('feed-yum', 'feed-no'); b.classList.remove('feed-no'); busy = false;
            }, 350);
          }
        });
        replay();
      }
    }
  });
})();
