/* The home page's quiet piano, and the soft click of every button. */
(function () {
  'use strict';
  const HOME = /^(#\/((home|lessons|games|test)(\/\w+)?)?)?$/, LOUD = .3, QUIET = .05, FILE = 'audio/bgm/home.m4a';
  let gain, node, loading, touched = false, timer;
  const want = () => touched && VK.device.music !== false && HOME.test(location.hash) && !document.hidden;
  async function start() {
    const ac = VK.audio(); if (!ac || node || loading) return;
    loading = true;
    try {
      const data = await (await fetch(FILE)).arrayBuffer();
      const buf = await new Promise((ok, no) => ac.decodeAudioData(data, ok, no));
      if (!gain) { gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination); }
      node = ac.createBufferSource(); node.buffer = buf; node.loop = true; node.connect(gain); node.start();
    } catch (e) { /* no music: the game goes on without it */ }
    loading = false;
  }
  function tune() { // fade to where the music should be now: in, low while a word is spoken, or out
    const on = want(); clearTimeout(timer);
    if (on && !node) start().then(() => node && tune());
    if (!gain) return;
    const ac = VK.audio(), to = on ? (VK.speaking() ? QUIET : LOUD) : 0;
    gain.gain.cancelScheduledValues(ac.currentTime); gain.gain.setTargetAtTime(to, ac.currentTime, to ? .35 : .15);
    if (on) timer = setTimeout(tune, 300);
    else if (node) timer = setTimeout(() => { if (!want() && node) { node.stop(); node.disconnect(); node = null; } }, 900);
  }
  VK.music = on => { VK.device.music = on; VK.save(); tune(); };
  VK.musicButton = () => {
    const b = document.createElement('button'); b.className = 'btn round music'; b.append(VK.ico('music'));
    const show = () => { const on = VK.device.music !== false; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'ปิดเพลง' : 'เปิดเพลง'); };
    b.addEventListener('click', () => { VK.music(VK.device.music === false); show(); }); show(); return b;
  };
  addEventListener('hashchange', tune); document.addEventListener('visibilitychange', tune);
  // Browsers allow sound only from a real touch on, so everything starts at the first one.
  addEventListener('click', e => {
    VK.audio(); if (!touched) { touched = true; tune(); }
    const b = e.target.closest && e.target.closest('button, a[href], summary, select, input[type=checkbox], input[type=radio]');
    if (b && !b.disabled) { const t = performance.now(); setTimeout(() => { if (VK.lastSfx < t - 40) VK.sfx('press'); }, 0); } // not on top of a game's own sound
  }, true);
})();
