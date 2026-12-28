/* Paint Pots: hear & see a colour, tap the matching paint pot, then tap the highlighted area to fill it. */
(function () {
  'use strict';
  const { el } = VK, FILLS = 6, SKIP = new Set(['silver', 'gold', 'gray']);
  const HEX = {
    red: '#ef3e42', blue: '#2f7de1', pink: '#ff8fc0', green: '#3fae49',
    black: '#2b2b2b', white: '#ffffff', brown: '#8a5a34', orange: '#ff8a1f',
    purple: '#8b4fc9', yellow: '#ffd92e'
  };
  const S = 'stroke="#4a2f27" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
  const FACE = (x, y, s = 1) => `<g pointer-events="none" transform="translate(${x} ${y}) scale(${s})"><circle cx="-16" r="5" fill="#4a2f27"/><circle cx="16" r="5" fill="#4a2f27"/><path d="M-9 8q9 10 18 0" fill="none" stroke="#4a2f27" stroke-width="4.5" stroke-linecap="round"/></g>`;

  // 8 simple inline SVG outline drawings (1-3 paintable areas each).
  const DRAWINGS = [
    {
      name: 'balloon', areas: 1,
      svg: `<path d="M150 186q-16 24 6 42t-6 26" fill="none" ${S}/>` +
        `<g class="paint-area" data-a="0"><ellipse cx="150" cy="106" rx="68" ry="80" ${S}/><polygon points="140,185 160,185 150,198" ${S}/></g>` +
        `<path pointer-events="none" d="M112 72q12-22 30-26" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75"/>` + FACE(150, 110)
    },
    {
      name: 'star', areas: 1,
      svg: `<g class="paint-area" data-a="0"><polygon points="150,20 180,90 256,98 198,148 216,224 150,184 84,224 102,148 44,98 120,90" ${S}/></g>` + FACE(150, 134)
    },
    {
      name: 'fish', areas: 2,
      svg: `<g class="paint-area" data-a="1"><polygon points="212,130 274,76 264,130 274,184" ${S}/><path d="M126 70q24-38 56-10z" ${S}/></g>` +
        `<g class="paint-area" data-a="0"><ellipse cx="136" cy="130" rx="88" ry="60" ${S}/></g>` +
        `<g pointer-events="none"><circle cx="92" cy="116" r="10" fill="#fff" stroke="#4a2f27" stroke-width="5"/><circle cx="90" cy="116" r="4.5" fill="#4a2f27"/>` +
        `<path d="M62 146q16 12 30 0" fill="none" stroke="#4a2f27" stroke-width="5" stroke-linecap="round"/>` +
        `<circle cx="32" cy="84" r="7" fill="#fff" stroke="#4a2f27" stroke-width="4"/><circle cx="44" cy="60" r="5" fill="#fff" stroke="#4a2f27" stroke-width="4"/></g>`
    },
    {
      name: 'flower', areas: 2,
      svg: `<path pointer-events="none" d="M150 156v92" ${S}/><path pointer-events="none" d="M150 218q38-26 52 2-26 24-52-2z" fill="#5cc36a" ${S}/>` +
        `<g class="paint-area" data-a="0">` +
        `<circle cx="150" cy="54" r="34" ${S}/><circle cx="204" cy="84" r="34" ${S}/><circle cx="204" cy="144" r="34" ${S}/>` +
        `<circle cx="150" cy="174" r="34" ${S}/><circle cx="96" cy="144" r="34" ${S}/><circle cx="96" cy="84" r="34" ${S}/></g>` +
        `<g class="paint-area" data-a="1"><circle cx="150" cy="114" r="40" ${S}/></g>` + FACE(150, 114, .9)
    },
    {
      name: 'car', areas: 2,
      svg: `<g class="paint-area" data-a="1"><path d="M84 126l26-54h80l28 54z" ${S}/></g>` +
        `<g class="paint-area" data-a="0"><rect x="34" y="124" width="232" height="68" rx="22" ${S}/></g>` +
        `<g pointer-events="none"><path d="M114 84h30v32h-44zM156 84h28l14 32h-42z" fill="#dff4ff" stroke="#4a2f27" stroke-width="5" stroke-linejoin="round"/>` +
        `<circle cx="92" cy="196" r="26" fill="#4a2f27"/><circle cx="92" cy="196" r="11" fill="#ffd34d"/>` +
        `<circle cx="208" cy="196" r="26" fill="#4a2f27"/><circle cx="208" cy="196" r="11" fill="#ffd34d"/>` +
        `<circle cx="52" cy="154" r="8" fill="#ffd34d" stroke="#4a2f27" stroke-width="4"/></g>`
    },
    {
      name: 'ice cream', areas: 3,
      svg: `<g class="paint-area" data-a="2"><polygon points="102,134 198,134 150,248" ${S}/></g>` +
        `<g class="paint-area" data-a="0"><circle cx="150" cy="118" r="52" ${S}/></g>` +
        `<g class="paint-area" data-a="1"><circle cx="150" cy="68" r="40" ${S}/></g>` +
        `<g pointer-events="none"><line x1="120" y1="158" x2="180" y2="158" stroke="#4a2f27" stroke-width="4"/>` +
        `<line x1="132" y1="190" x2="168" y2="190" stroke="#4a2f27" stroke-width="4"/>` +
        `<circle cx="150" cy="24" r="12" fill="#ef3e42" stroke="#4a2f27" stroke-width="5"/></g>` + FACE(150, 70, .85)
    },
    {
      name: 'house', areas: 3,
      svg: `<rect pointer-events="none" x="196" y="34" width="26" height="46" rx="4" fill="#d9c2b2" ${S}/>` +
        `<g class="paint-area" data-a="1"><rect x="64" y="114" width="172" height="122" rx="8" ${S}/></g>` +
        `<g class="paint-area" data-a="0"><polygon points="42,120 150,28 258,120" ${S}/></g>` +
        `<g class="paint-area" data-a="2"><rect x="124" y="156" width="52" height="80" rx="10" ${S}/></g>` +
        `<g pointer-events="none"><rect x="82" y="142" width="30" height="30" rx="5" fill="#dff4ff" stroke="#4a2f27" stroke-width="5"/>` +
        `<rect x="188" y="142" width="30" height="30" rx="5" fill="#dff4ff" stroke="#4a2f27" stroke-width="5"/>` +
        `<circle cx="164" cy="198" r="4.5" fill="#4a2f27"/></g>`
    },
    {
      name: 'butterfly', areas: 3,
      svg: `<g class="paint-area" data-a="0"><ellipse cx="90" cy="96" rx="60" ry="48" ${S}/><ellipse cx="210" cy="96" rx="60" ry="48" ${S}/></g>` +
        `<g class="paint-area" data-a="1"><ellipse cx="98" cy="176" rx="48" ry="40" ${S}/><ellipse cx="202" cy="176" rx="48" ry="40" ${S}/></g>` +
        `<g class="paint-area" data-a="2"><rect x="132" y="64" width="36" height="150" rx="18" ${S}/></g>` +
        `<g pointer-events="none"><path d="M142 66q-16-28-32-24M158 66q16-28 32-24" fill="none" stroke="#4a2f27" stroke-width="5" stroke-linecap="round"/>` +
        `<circle cx="108" cy="42" r="5" fill="#4a2f27"/><circle cx="192" cy="42" r="5" fill="#4a2f27"/></g>` + FACE(150, 96, .7)
    }
  ];

  function pickDrawings() {
    const by = { 1: VK.shuffle(DRAWINGS.filter(d => d.areas === 1)), 2: VK.shuffle(DRAWINGS.filter(d => d.areas === 2)), 3: VK.shuffle(DRAWINGS.filter(d => d.areas === 3)) };
    const pattern = VK.sample([[3, 3], [3, 2, 1], [2, 2, 2], [2, 2, 1, 1]], 1)[0];
    return VK.shuffle(pattern.map(n => by[n].pop()));
  }

  function pickColors(ctx) {
    const valid = VK.allWords.filter(w => w.cat === 'colors' && !SKIP.has(w.w));
    const inWords = new Set((ctx.words || []).map(w => w.key));
    const pref = VK.shuffle(valid.filter(w => inWords.has(w.key)));
    const rest = VK.shuffle(valid.filter(w => !inWords.has(w.key)));
    return { valid, targets: pref.concat(rest).slice(0, FILLS) };
  }

  VK.registerGame({
    id: 'paint', en: 'Paint Pots', th: 'ระบายสี', icon: '{paint}',
    desc: 'เลือกสีให้ตรงแล้วแตะระบายภาพ', base: true,
    start(root, ctx) {
      const { valid, targets } = pickColors(ctx);
      const drawings = pickDrawings();
      const potCount = ctx.grade === 'k' ? 4 : 5;
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (ctx.alive()) fn(); }, ms); timers.add(t); return t; };
      ctx.onCleanup(() => { timers.forEach(clearTimeout); timers.clear(); VK.hush(); });

      let dIdx = 0, done = 0;
      const promptBtn = el('button', { class: 'btn paint-prompt' });
      const hint = el('p', { class: 'paint-hint', role: 'status' });
      const canvas = el('div', { class: 'paint-canvas' });
      const potsRow = el('div', { class: 'paint-pots' });
      root.append(el('div', { class: 'paint' }, promptBtn, hint, canvas, potsRow));
      ctx.progress(0, FILLS);
      showDrawing();

      function showDrawing() {
        if (!ctx.alive()) return;
        if (done >= FILLS || dIdx >= drawings.length) return ctx.finish();
        const drawing = drawings[dIdx];
        const needed = targets.slice(done, done + drawing.areas);
        const potWords = VK.shuffle(needed.concat(VK.sample(valid.filter(w => !needed.includes(w)), potCount - needed.length)));

        const wrap = el('div', { class: 'paint-svg-wrap' });
        wrap.innerHTML = `<svg class="paint-svg" viewBox="0 0 300 260" role="img" aria-label="${drawing.name}">${drawing.svg}</svg>`;
        canvas.replaceChildren(wrap);

        const areas = Array.from({ length: drawing.areas }, (_, i) => wrap.querySelector(`[data-a="${i}"]`));
        let areaIdx = 0, picked = false, busy = false;

        const pots = potWords.map(w => {
          const btn = el('button', {
            class: 'btn paint-pot' + (w.w === 'white' ? ' paint-white' : ''),
            style: '--pc:' + HEX[w.w],
            'aria-label': `กระป๋องสี ${w.th}`,
            'aria-pressed': 'false',
            onclick: () => tapPot(btn, w)
          },
            el('span', { class: 'paint-rim', 'aria-hidden': 'true' }),
            el('span', { class: 'paint-body', 'aria-hidden': 'true' }));
          btn._w = w;
          return btn;
        });
        potsRow.replaceChildren(...pots);

        areas.forEach((g, i) => {
          g.setAttribute('tabindex', '0');
          g.setAttribute('role', 'button');
          g.setAttribute('aria-label', `ช่องระบายสีที่ ${i + 1}`);
          const onAct = () => tapArea(i);
          g.addEventListener('click', onAct);
          g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAct(); } });
        });

        startArea();

        function currentWord() { return needed[areaIdx]; }

        function startArea() {
          if (!ctx.alive()) return;
          picked = false; busy = false;
          const w = currentWord();
          pots.forEach(p => { p.classList.remove('paint-picked'); p.setAttribute('aria-pressed', 'false'); });
          areas.forEach((g, i) => {
            g.classList.toggle('paint-target', i === areaIdx);
            g.classList.remove('paint-ready');
          });
          promptBtn.replaceChildren(VK.ico('sound'), el('span', { class: 'en', lang: 'en', text: w.w }));
          promptBtn.onclick = () => !busy && VK.speak(w.w, { th: w });
          hint.textContent = '1. แตะกระป๋องสีให้ตรง';
          VK.speak(w.w, { th: w });
        }

        function tapPot(btn, w) {
          if (!ctx.alive() || busy) return;
          const target = currentWord();
          if (w !== target) {
            ctx.wrong(target);
            btn.classList.remove('paint-miss');
            void btn.offsetWidth;
            btn.classList.add('paint-miss');
            VK.speak(w.w);
            later(() => btn.classList.remove('paint-miss'), 450);
            return;
          }
          picked = true;
          pots.forEach(p => { p.classList.toggle('paint-picked', p === btn); p.setAttribute('aria-pressed', String(p === btn)); });
          areas[areaIdx].classList.add('paint-ready');
          hint.textContent = '2. แตะช่องที่กะพริบเพื่อระบายสี!';
          VK.sfx('pop');
        }

        function tapArea(i) {
          if (!ctx.alive() || busy || i !== areaIdx) return;
          const target = currentWord();
          if (!picked) {
            potsRow.classList.remove('paint-nudge');
            void potsRow.offsetWidth;
            potsRow.classList.add('paint-nudge');
            later(() => potsRow.classList.remove('paint-nudge'), 420);
            VK.speak(target.w, { th: target });
            return;
          }
          busy = true;
          const g = areas[i];
          g.classList.remove('paint-target', 'paint-ready');
          g.classList.add('paint-filled');
          g.style.setProperty('--fill', HEX[target.w]);
          g.removeAttribute('tabindex');
          done++;
          ctx.correct(target);
          ctx.progress(done, FILLS);
          VK.put(hint, `{check} ${target.w} · ${target.th}`);
          canvas.classList.add('paint-ok');
          later(() => canvas.classList.remove('paint-ok'), 520);
          const doneDrawing = ++areaIdx >= drawing.areas;
          if (doneDrawing) wrap.classList.add('paint-done');
          VK.speak(target.w, { th: target }).then(() => {
            if (!ctx.alive()) return;
            later(() => {
              if (done >= FILLS) ctx.finish();
              else if (doneDrawing) { dIdx++; showDrawing(); }
              else startArea();
            }, doneDrawing ? 480 : 260);
          });
        }
      }
    }
  });
})();
