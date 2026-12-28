(function () {
  'use strict';
  const { el } = VK;
  // Cap line 10, waist 50, baseline 110, descenders 146. Each entry is one pen-down.
  const oval = 'M50 10C-2 10 -2 110 50 110S102 10 50 10';
  const bowl = 'M78 80C78 40 22 40 22 80S78 120 78 80';
  const hump = 'M24 77Q24 50 50 50T76 77V110';
  const paths = {
    A:['M50 10L10 110','M50 10L90 110','M24 75H76'],
    B:['M20 10V110','M20 10H50C90 10 90 58 50 58H20','M20 58H53C98 58 98 110 53 110H20'],
    C:['M86 25C62 -7 10 12 10 60S62 127 86 95'],
    D:['M18 10V110','M18 10H40C104 10 104 110 40 110H18'],
    E:['M20 10V110','M20 10H82','M20 59H72','M20 110H82'],
    F:['M20 10V110','M20 10H82','M20 59H72'],
    G:['M86 25C62 -7 10 12 10 60S62 127 86 95','M86 95V64H55'],
    H:['M15 10V110','M85 10V110','M15 60H85'],
    I:['M50 10V110','M21 10H79','M21 110H79'],
    J:['M72 10V80C72 120 16 120 16 80','M38 10H94'],
    K:['M19 10V110','M83 10L19 65','M42 45L85 110'],
    L:['M22 10V110','M22 110H83'],
    M:['M7 10V110','M7 10L50 81L93 10','M93 10V110'],
    N:['M15 10V110','M15 10L85 110','M85 10V110'],
    O:[oval], P:['M20 10V110','M20 10H51C94 10 94 64 51 64H20'],
    Q:[oval,'M60 84L93 118'],
    R:['M20 10V110','M20 10H51C94 10 94 62 51 62H20','M46 62L86 110'],
    S:['M81 23C57 -5 18 13 18 34C18 65 83 52 83 84C83 111 40 121 14 96'],
    T:['M9 10H91','M50 10V110'],
    U:['M15 10V74C15 122 85 122 85 74V10'],
    V:['M10 10L50 110L90 10'], W:['M2 10L26 110L50 37L74 110L98 10'],
    X:['M14 10L86 110','M86 10L14 110'],
    Y:['M12 10L50 60','M88 10L50 60V110'], Z:['M15 10H85L15 110H85'],
    a:[bowl,'M78 50V110'], b:['M22 10V110','M22 80C22 40 78 40 78 80S22 120 22 80'],
    c:['M76 59C60 40 22 51 22 80S60 120 76 101'], d:[bowl,'M78 10V110'],
    e:['M22 79H78C78 40 22 40 22 79C22 110 56 119 75 101'],
    f:['M78 16Q42 -4 42 38V110','M21 50H70'],
    g:[bowl,'M78 50V119C78 151 40 154 24 133'],
    h:['M24 10V110',hump], i:['M50 50V110','M50 24v1'],
    j:['M61 50V121Q61 154 29 141','M61 24v1'],
    k:['M24 10V110','M74 50L24 85','M45 70L78 110'], l:['M50 10V110'],
    m:['M8 50V110','M8 74C8 42 50 42 50 74V110','M50 74C50 42 92 42 92 74V110'],
    n:['M24 50V110',hump], o:[bowl],
    p:['M22 50V146','M22 80C22 40 78 40 78 80S22 120 22 80'],
    q:[bowl,'M78 50V146'], r:['M31 50V110','M31 81Q31 50 71 50'],
    s:['M72 58C54 42 26 51 26 65C26 84 74 75 74 95C74 110 44 117 23 101'],
    t:['M42 23V94Q42 116 69 107','M20 50H68'],
    u:['M24 50V84C24 119 76 119 76 84','M76 50V110'],
    v:['M20 50L50 110L80 50'], w:['M4 50L27 110L50 61L73 110L96 50'],
    x:['M24 50L76 110','M76 50L24 110'], y:['M19 50L50 110','M81 50L32 146'],
    z:['M24 50H76L24 110H76']
  };
  VK.registerGame({
    id: 'trace', base: true, en: 'Trace It', th: 'ลากตัวอักษร', icon: '{trace}', desc: 'ลากตามจุดจากตัวใหญ่ไปตัวเล็ก',
    start(root, ctx) {
      const letters = ctx.letters.length ? ctx.letters : ctx.words.map(w => w.w[0]);
      const queue = [...letters.join('').toLowerCase()].flatMap(l => [l.toUpperCase(), l]);
      const box = el('div', { class: 'trace' }), scored = new Set();
      root.append(box);
      let index = 0, frame, timer;
      ctx.onCleanup(() => { cancelAnimationFrame(frame); clearTimeout(timer); VK.hush(); });
      next();
      function next() {
        if (!ctx.alive()) return;
        ctx.progress(index, queue.length);
        if (index === queue.length) return ctx.finish();
        const ch = queue[index], l = ch.toLowerCase(), word = VK.letterWord(l);
        const board = el('div', { class: 'trace-board' });
        const show = el('button', { class: 'btn' }, '{eyes} ดูตัวอย่าง');
        const fill = el('button', { class: 'btn' }, '{trace} เติมเส้น');
        box.replaceChildren(el('div', {}, el('span', {}, '{tap} ลากตามจุด ', el('b', { class: 'en', lang: 'en' }, ch))), board,
          el('div', { class: 'trace-actions' }, show, fill));
        const layer = cls => paths[ch].map(d => `<path class="trace-${cls}" d="${d}"/>`).join('');
        board.innerHTML = `<svg viewBox="-34 -10 168 168">
          <path stroke="#c7e6fa" stroke-width="1" d="M-34 10H134M-34 50H134M-34 110H134"/>
          <g fill="none" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
            ${layer('road')}${layer('dash')}${layer('ink')}
            <path class="trace-demo"/></g>
          <g class="trace-start"><circle r="10" fill="#ffd34d" stroke="currentColor" stroke-width="1.5"/>
          <text y="4" text-anchor="middle" font-size="12" fill="currentColor"/></g>
          <circle class="trace-guide" r="4" fill="#ff5269"/></svg>`;
        const svg = board.firstChild, inks = svg.querySelectorAll('.trace-ink');
        const start = svg.querySelector('g.trace-start'), guide = svg.lastChild, demo = svg.querySelector('.trace-demo');
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let stroke = 0, ink, length, pos, pointer, showing = false;
        const place = (node, p) => node.setAttribute('transform', `translate(${p.x} ${p.y})`);
        function paint(node, distance) {
          node.style.visibility = distance ? 'visible' : 'hidden';
          node.setAttribute('stroke-dasharray', distance + ' 1000');
        }
        inks.forEach(path => paint(path, 0));
        function begin() {
          ink = inks[stroke]; length = ink.getTotalLength(); pos = 0;
          place(start, ink.getPointAtLength(0)); start.querySelector('text').textContent = stroke + 1;
          animate(false);
        }
        function animate(full) {
          cancelAnimationFrame(frame); showing = full;
          demo.setAttribute('d', ink.getAttribute('d')); paint(demo, 0);
          const time = performance.now();
          function tick(now) {
            if (!ctx.alive()) return;
            const t = Math.max(0, now - time) / Math.max(900, length * 10);
            const d = reduced ? length : Math.min(length, pos + (t % 1) * (length - pos));
            place(guide, ink.getPointAtLength(d));
            if (full) paint(demo, reduced ? length : Math.min(1, t) * length);
            if (full && t >= 1) return animate(false);
            if (!reduced || full) frame = requestAnimationFrame(tick);
          }
          tick(time);
        }
        show.onclick = () => { if (ctx.alive() && !show.disabled && pointer == null) animate(true); };
        fill.onclick = () => { if (ctx.alive() && !fill.disabled && pointer == null) complete(); };
        svg.onpointerdown = e => {
          if (!ctx.alive() || pointer != null || fill.disabled || e.button !== 0) return;
          if (showing) animate(false);
          if (!track(e, true)) return;
          pointer = e.pointerId; svg.setPointerCapture(pointer);
          if (length <= 2) complete();
        };
        svg.onpointermove = e => { if (ctx.alive() && pointer === e.pointerId) track(e, false); };
        svg.onpointerup = svg.onpointercancel = svg.onlostpointercapture = e => {
          if (pointer === e.pointerId) pointer = null;
        };
        function track(e, down) {
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
          const distance = d => { const q = ink.getPointAtLength(d); return Math.hypot(p.x - q.x, p.y - q.y); };
          // Local search prevents shortcuts across loops and nearby parallel strokes.
          if (down) return distance(pos) <= 15;
          let best = pos, error = distance(pos);
          for (let d = pos + 1; d <= Math.min(length, pos + 30); d++) {
            const delta = distance(d);
            if (delta < error) { best = d; error = delta; }
          }
          if (error > 14 || best === pos) return;
          pos = best; paint(ink, pos); place(start, ink.getPointAtLength(pos));
          if (length - pos < 7) complete();
        }
        async function complete() {
          pointer = null; cancelAnimationFrame(frame); demo.removeAttribute('d');
          paint(ink, length); VK.sfx('snap');
          if (++stroke < inks.length) return begin();
          fill.disabled = show.disabled = true;
          start.remove(); guide.remove(); board.classList.add('trace-yes');
          ctx.progress(++index, queue.length);
          if (ch === l && !scored.has(word.key)) { scored.add(word.key); ctx.correct(word); }
          await VK.sayLetter(l);
          if (!ctx.alive()) return;
          await VK.sayLetterSound(l);
          if (!ctx.alive()) return;
          board.replaceChildren(VK.pic(word), el('b', { class: 'en', lang: 'en' }, word.w), VK.ico('check'));
          await VK.speak(word.w, word.key ? { th: word } : {});
          if (ctx.alive()) timer = setTimeout(next, 650);
        }
        begin();
      }
    }
  });
})();
