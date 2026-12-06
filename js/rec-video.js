/* "Record video" button on every 3D view (.fx-view): records the canvas while you work and downloads a .webm file.
   Uses the browser's MediaRecorder; nothing is uploaded. */
(() => {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return;
  const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!type) return;
  const name = (location.pathname.split('/').pop() || 'page').replace('.html', '');
  function attach(view) {
    if (view.querySelector('.rec-btn')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn sm rec-btn'; b.textContent = '🎥 تسجيل فيديو';
    b.title = 'سجّل ما يحدث في المشهد ثم نزّله كملف فيديو';
    let rec = null, chunks = [], t0 = 0, tick = null;
    b.onclick = () => {
      if (rec) { rec.stop(); return; }
      const cv = view.querySelector('canvas'); if (!cv) return;
      chunks = []; rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 });
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        clearInterval(tick); rec = null; b.classList.remove('on'); b.textContent = '🎥 تسجيل فيديو';
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
        a.download = `powerlogic-${name}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.webm`;
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      };
      rec.start(500); t0 = Date.now(); b.classList.add('on');
      const show = () => (b.textContent = `⏺ إيقاف وتنزيل ${Math.round((Date.now() - t0) / 1000)} ث`);
      show(); tick = setInterval(show, 500);
    };
    view.appendChild(b);
  }
  const scan = () => document.querySelectorAll('.fx-view').forEach(v => v.querySelector('canvas') && attach(v));
  addEventListener('load', () => { scan(); setTimeout(scan, 1500); });
})();
