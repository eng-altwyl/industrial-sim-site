// Home videos in control-panel frames (.iv-panel): a muted preview plays when a panel comes into view (browsers allow only
// muted autoplay); the START button restarts it with its music and controls. The pilot lamps are the chapters: amber while
// playing, green once passed, click to jump. Starting one video pauses the other.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, save = navigator.connection && navigator.connection.saveData;
  // The real production line in the PLC section: a silent loop that starts with the page, so it is already running when
  // the visitor scrolls to it (not with data saver or reduced motion).
  document.querySelectorAll('.fl-panel video').forEach(v => {
    if (calm || save) return;
    const go = () => { if (v.paused) v.play().catch(() => {}); };
    go(); v.addEventListener('canplay', go, { once: true }); // a play() sent before the data arrives can be refused
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => e.isIntersecting && go()).observe(v);
  });
  const panels = [...document.querySelectorAll('.iv-panel')]; if (!panels.length) return;
  const vids = panels.map(p => p.querySelector('video'));
  panels.forEach(box => {
    const v = box.querySelector('video'), start = box.querySelector('.iv-start'), lamps = [...box.querySelectorAll('.iv-lamps button')], bar = box.querySelector('.iv-bus i');
    const at = lamps.map(b => +b.dataset.t);
    const run = from => {
      vids.forEach(o => { if (o !== v && !o.paused) o.pause(); });
      box.classList.add('on'); v.loop = false; v.volume = .35; v.muted = false; // quiet by default, the player's own slider can raise it v.controls = true; if (from != null) v.currentTime = from; v.play().catch(() => {});
    };
    start.onclick = () => run(0);
    lamps.forEach((b, i) => b.onclick = () => run(at[i]));
    v.addEventListener('timeupdate', () => {
      const t = v.currentTime; let k = -1; at.forEach((s, i) => { if (t >= s) k = i; });
      lamps.forEach((b, i) => { b.classList.toggle('now', i === k); b.classList.toggle('done', i < k); });
      if (bar) bar.style.width = (v.duration ? t / v.duration * 100 : 0) + '%';
    });
    v.addEventListener('ended', () => { box.classList.remove('on'); v.controls = false; v.muted = true; if (!calm && !save) { v.loop = true; v.play().catch(() => {}); } });
    // The silent preview starts as soon as the page opens and loops (browsers allow only muted autoplay); not with data
    // saver or reduced motion. It pauses while scrolled out of view, and never restarts once the visitor pressed START.
    if (!calm && !save) {
      v.loop = true; v.preload = 'auto'; v.play().catch(() => {});
      if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
        if (box.classList.contains('on')) return;
        if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
      }, { threshold: 0 }).observe(box);
    }
  });
})();
