/* Common problems page: safety + method first, then a searchable, filterable list of problems. */
(() => {
  const { CATS, SAFETY, METHOD, P } = TroubleData;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = s => s.replace(/<[^>]+>/g, '');
  // Arabic-tolerant search: ignore diacritics and unify alef / ta marbuta / alef maqsura forms.
  const norm = s => strip(s).toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const hay = P.map(p => norm([p.t, ...p.causes, ...p.test, ...p.fix, CATS[p.cat][1]].join(' ')));
  let cat = params.get('cat') && CATS[params.get('cat')] ? params.get('cat') : 'all', q = '';

  $('#safety').innerHTML = SAFETY.map(s => `<li>${s}</li>`).join('');
  $('#method').innerHTML = METHOD.map(s => `<li>${s}</li>`).join('');
  $('#cats').innerHTML = `<button data-c="all">الكل <small>${P.length}</small></button>` + Object.entries(CATS).map(([k, [i, n]]) => `<button data-c="${k}">${i} ${n} <small>${P.filter(p => p.cat === k).length}</small></button>`).join('');

  function render() {
    $$('#cats button').forEach(b => b.classList.toggle('on', b.dataset.c === cat));
    const words = norm(q).split(/\s+/).filter(Boolean);
    const list = P.map((p, i) => [p, i]).filter(([p, i]) => (cat === 'all' || p.cat === cat) && words.every(w => hay[i].includes(w)));
    $('#count').textContent = `${list.length} مشكلة`;
    $('#list').innerHTML = list.length ? list.map(([p, i]) => `
      <details class="card tr-item" id="p${i}">
        <summary><span class="tr-cat">${CATS[p.cat][0]} ${CATS[p.cat][1]}</span><b>${esc(p.t)}</b>${p.danger ? '<span class="tr-warn">⚠ خطر</span>' : ''}</summary>
        <div class="tr-body">
          ${p.danger ? `<div class="msg bad">⚠ ${esc(p.danger)}</div>` : ''}
          <div class="tr-cols">
            <section><h4>🔍 الأسباب المحتملة <small>(الأكثر شيوعاً أولاً)</small></h4><ol>${p.causes.map(c => `<li>${c}</li>`).join('')}</ol></section>
            <section><h4>📏 كيف تفحص</h4><ol>${p.test.map(c => `<li>${c}</li>`).join('')}</ol></section>
            <section><h4>🔧 الحل</h4><ul>${p.fix.map(c => `<li>${c}</li>`).join('')}</ul></section>
          </div>
          <div class="tr-acts"><button type="button" class="btn pri sm" data-film="${i}">🎬 شاهد الحل على الدائرة</button>${p.go ? `<a class="btn sm" href="${p.go[0]}">▶ ${esc(p.go[1])}</a>` : ''}</div>
        </div>
      </details>`).join('') : '<p class="muted">لا توجد نتائج. جرّب كلمة أخرى مثل «يطن» أو «يفصل» أو «حساس».</p>';
  }
  $('#cats').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; render(); };
  $('#q').oninput = e => { q = e.target.value; render(); };
  // The problem as a film: its own simulator in a window, with js/guide.js showing each check and the repair on it.
  $('#list').addEventListener('click', e => {
    const b = e.target.closest('[data-film]'); if (!b || !window.Guide) return; const i = +b.dataset.film, d = document.createElement('dialog');
    d.className = 'tr-film'; d.setAttribute('aria-label', P[i].t);
    d.innerHTML = `<header><b>🎬 ${esc(P[i].t)}</b><button type="button" aria-label="إغلاق">✕</button></header><iframe title="${esc(P[i].t)}" src="${esc(Guide.filmUrl(P[i], i))}"></iframe>`;
    d.querySelector('button').onclick = () => d.close(); d.onclose = () => d.remove(); document.body.appendChild(d); d.showModal();
  });
  render();
  // ?p=<n> opens one problem directly (links from lessons and exercises)
  const open = params.get('p') && $('#p' + params.get('p'));
  if (open) { open.open = true; open.scrollIntoView({ block: 'start' }); }
})();
