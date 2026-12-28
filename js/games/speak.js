(function () {
  'use strict';
  VK.registerGame({
    id: 'speak', en: 'Say It!', th: 'พูดตามกัน', icon: '{speak}',
    desc: 'ฟังเสียงแล้วลองพูดตามนะ',
    start(root, ctx) {
      const { words } = ctx;
      const game = VK.el('div', { class: 'speak-game' });
      root.append(game);
      ctx.onCleanup(() => { game.remove(); VK.stopListening(); VK.hush(); });

      function show(index) {
        if (!ctx.alive()) return;
        ctx.progress(index, words.length);
        if (index === words.length) return ctx.finish();
        const word = words[index];
        game.replaceChildren(VK.pic(word, 'speak-picture'));
        VK.speakPanel(game, word, ({ passed }) => {
          if (!ctx.alive()) return;
          VK.hush();
          if (passed) ctx.correct(word);
          show(index + 1);
        });
      }
      show(0);
    }
  });
})();
