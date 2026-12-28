/* Read & spell, one lesson route: for each word see it, hear it, spell it and say it, then put its letters in order. */
(function () {
  'use strict';
  const { el } = VK;
  VK.registerGame({
    id: 'readspell', en: 'Read & Spell', th: 'อ่านและสะกดคำ', icon: '{spell}', desc: 'ฟัง อ่าน แล้วเรียงตัวอักษร', hidden: true,
    start(root, ctx) {
      const words = ctx.words, spell = VK.games.find(g => g.id === 'spell'); let index = Math.min(ctx.from || 0, words.length), clean = [];
      const tidy = () => { clean.forEach(f => f()); clean = []; };
      ctx.onCleanup(() => { tidy(); VK.hush(); VK.stopListening(); });
      read();
      function read() {
        ctx.progress(index, words.length);
        if (index === words.length) return ctx.finish();
        const word = words[index], card = el('div', { class: 'jigsaw-card jigsaw-talk' }, el('div', { class: 'jigsaw-board jigsaw-done' }, VK.scenePic(word)));
        root.replaceChildren(card);
        VK.speakPanel(card, word, () => { if (ctx.alive() && words[index] === word) { VK.hush(); build(word); } }, true);
      }
      function build(word) {
        ctx.progress(index + .5, words.length);
        spell.start(root, { ...ctx, words: [word], letterNames: true, progress() { }, onCleanup: f => clean.push(f), finish() { tidy(); index++; if (ctx.onWord) ctx.onWord(index); read(); } });
      }
    }
  });
})();
