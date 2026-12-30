/* Jigsaw: drag 4, 6 or 8 pieces onto the grey shadow, then hear, spell and say the word. Piece shapes by Codex. */
(() => {
  'use strict';
  const { el } = VK, W = 400, H = 300;
  let serial = 0;
  function svg(tag, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  }

  // Walk clockwise. Adjacent edges use opposite normals and the same symmetric curve.
  function outline(x, y, w, h) {
    let d = 'M0 0';
    function edge(a, b, dx, dy, sign) {
      const size = Math.min(w, h), length = Math.hypot(dx, dy);
      function point(t, depth = 0) {
        const along = .5 + t * size / length, out = sign * depth * size / length;
        return (a + dx * along + dy * out) + ' ' + (b + dy * along - dx * out) + ' ';
      }
      if (sign) d += 'L' + point(-.13) +
        'C' + point(-.035) + point(-.16,.2) + point(0,.2) +
        'C' + point(.16,.2) + point(.035) + point(.13);
      d += 'L' + (a + dx) + ' ' + (b + dy);
    }
    const s = (x + y) % 2 ? 1 : -1;
    edge(0, 0, w, 0, y ? s : 0);
    edge(w, 0, 0, h, (x + 1) * w < W - 1 ? -s : 0);
    edge(w, h, -w, 0, (y + 1) * h < H - 1 ? s : 0);
    edge(0, h, 0, -h, x ? -s : 0);
    return d + 'Z';
  }

  /** The whole picture: the word standing in its world. */
  const scene = (word, x = 0, y = 0, attrs = {}) => svg('g', attrs, svg('g', { transform: `translate(${-x} ${-y})` },
    svg('rect', { width: W, height: H, fill: '#d8f5f2' }),
    svg('image', { href: VK.sceneOf(word.cat), width: W, height: H, preserveAspectRatio: 'xMidYMid slice' }),
    svg('ellipse', { cx: W / 2, cy: 272, rx: 92, ry: 15, fill: '#2b1a14', opacity: .22 }),
    svg('image', { href: VK.picUrl(word), x: 72, y: 26, width: 256, height: 256 })));
  VK.scenePic = (word, cls) => { const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, scene(word)); s.classList.add('scene-pic'); if (cls) s.classList.add(cls); return s; };

  const gridOf = (word, grade) => word.len >= 6 && grade !== 'k' ? [4, 2] : word.len <= 3 ? [2, 2] : [3, 2];

  VK.registerGame({
    id: 'jigsaw', en: 'Jigsaw', th: 'ต่อจิ๊กซอว์', icon: '{jigsaw}', desc: 'ต่อภาพแล้วพูดตาม',
    start(root, ctx) {
      const words = ctx.lesson ? ctx.words : ctx.words.slice(0, 4);
      let index = Math.min(ctx.from || 0, words.length), timer, missTimer;
      ctx.onCleanup(() => { clearTimeout(timer); clearTimeout(missTimer); VK.hush(); VK.stopListening(); });
      next();
      function next() {
        ctx.progress(index, words.length);
        if (index === words.length) return ctx.finish();
        const word = words[index], [cols, rows] = gridOf(word, ctx.grade), w = W / cols, h = H / rows;
        const board = el('div', { class: 'jigsaw-board' }, el('div', { class: 'jigsaw-ghost', 'aria-hidden': 'true' }, el('img', { src: VK.sceneOf(word.cat), alt: '', draggable: 'false' }), el('img', { class: 'jigsaw-shade', src: VK.picUrl(word), alt: '', draggable: 'false' })));
        const tray = el('div', { class: 'jigsaw-tray' });
        const game = el('div', { class: 'jigsaw', style: `--cols:${cols};--rows:${rows}` }, tray, board);
        const tip = el('div', { class: 'jigsaw-tip', role: 'status' }, `คำที่ ${index + 1} จาก ${words.length} ลากชิ้นภาพไปวางให้ครบ`);
        const pieces = [];
        let selected, drag, count = 0, misses = 0;
        for (let i = 0; i < cols * rows; i++) {
          const x = i % cols, y = Math.floor(i / cols);
          const d = outline(x, y, w, h), id = 'jigsaw-' + ++serial;
          const viewBox = `0 0 ${w} ${h}`;
          const line = () => svg('path', { d, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linejoin': 'round' });
          const art = svg('svg', { viewBox },
            svg('defs', {}, svg('clipPath', { id }, svg('path', { d }))),
            scene(word, x * w, y * h, { 'clip-path': 'url(#' + id + ')' }), line());
          const spot = el('button', { class: 'btn jigsaw-spot', 'aria-label': `แถว ${y+1} ช่อง ${x+1}`,
            onclick: () => { if (selected && !drag) place(selected, spot); } }, svg('svg', { viewBox }, line()));
          const piece = el('button', { class: 'btn jigsaw-piece', 'aria-pressed': 'false',
            onclick: e => { if (!e.detail && !drag) select(piece); },
            onpointerdown: e => begin(e, piece), onpointermove: move, onpointerup: drop,
            onlostpointercapture: cancel, onpointercancel: cancel }, art);
          piece._spot = spot;
          board.append(spot);
          pieces.push(piece);
        }
        VK.shuffle(pieces).forEach((p, i) => {
          p.setAttribute('aria-label', 'ชิ้นที่ ' + (i+1));
          tray.append(p);
        });
        root.replaceChildren(tip, game);

        function select(p) {
          selected?.setAttribute('aria-pressed', 'false');
          selected = p;
          p.setAttribute('aria-pressed', 'true');
        }
        function begin(e, p) {
          if (drag || e.button !== 0 || p.disabled) return;
          p.setPointerCapture(e.pointerId);
          const r = p.getBoundingClientRect(), target = p._spot.getBoundingClientRect();
          drag = { p, id: e.pointerId, x: e.clientX, y: e.clientY, scale: target.width / r.width };
          select(p);
        }
        function move(e) {
          if (drag?.id !== e.pointerId) return;
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (!drag.moved && Math.hypot(dx, dy) < 6) return;
          if (!drag.moved) { drag.moved = true; drag.p.classList.add('jigsaw-fly'); }
          drag.p.style.transform = `translate(${dx}px,${dy}px) scale(${drag.scale})`;
        }
        function cancel(e) {
          if (drag?.id !== e.pointerId) return;
          drag.p.style.transform = ''; drag.p.classList.remove('jigsaw-fly');
          drag = null;
        }
        function drop(e) {
          if (drag?.id !== e.pointerId) return;
          move(e);
          const { p, moved } = drag, a = p.getBoundingClientRect(), b = board.getBoundingClientRect();
          cancel(e);
          if (!moved) return;
          // Snaps when the middle of the piece is near its place; anywhere else on the board counts as a try.
          const near = (r, f) => Math.abs(a.left + a.width / 2 - r.left - r.width / 2) <= r.width * f && Math.abs(a.top + a.height / 2 - r.top - r.height / 2) <= r.height * f;
          if (near(p._spot.getBoundingClientRect(), .62)) return place(p, p._spot);
          const cx = a.left + a.width / 2, cy = a.top + a.height / 2;
          if (cx > b.left && cx < b.right && cy > b.top && cy < b.bottom) hint(p);
        }
        function hint(p) { // the second wrong try shows where the piece goes
          if (++misses < 2) return;
          clearTimeout(missTimer);
          pieces.forEach(x => x._spot.classList.remove('jigsaw-hint'));
          p._spot.classList.add('jigsaw-hint');
          missTimer = setTimeout(() => p._spot.classList.remove('jigsaw-hint'), 1600);
        }
        function place(p, spot) {
          if (!ctx.alive() || p.disabled || spot.disabled) return;
          if (p._spot !== spot) {
            spot.classList.remove('jigsaw-miss');
            void spot.offsetWidth;
            spot.classList.add('jigsaw-miss');
            return hint(p);
          }
          selected = null; misses = 0;
          p.disabled = spot.disabled = true;
          spot.classList.remove('jigsaw-hint');
          spot.replaceChildren(p.firstChild);
          VK.sfx('snap');
          if (++count !== pieces.length) return;
          VK.sfx('good');
          const done = el('div', { class: 'jigsaw-board jigsaw-done' }, VK.scenePic(word));
          const card = el('div', { class: 'jigsaw-card' }, done);
          root.replaceChildren(card);
          timer = setTimeout(() => {
            if (!ctx.alive()) return;
            card.classList.add('jigsaw-talk');
            VK.speakPanel(card, word, () => {
              if (!ctx.alive() || words[index] !== word) return;
              VK.hush();
              index++;
              ctx.correct(word);
              if (ctx.onWord) ctx.onWord(index);
              next();
            }, true);
          }, 900);
        }
      }
    }
  });
})();
