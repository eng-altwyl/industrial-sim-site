/* Save, open and export a drawing (schematic or panel) made on a WireBoard.
   SheetIO({ host, board, kind, title, many, size:[w,h], onLoad(data) })
   - named saves in localStorage '<kind>-files' (synced with the account like the other keys)
   - a .plx file (JSON) that opens again here; the file is checked before it is loaded (board.load keeps known parts only)
   - a PNG image and a print / PDF page, with a title strip (name, date, site) under the drawing.
   Texts are written in both languages here (T(arabic, english)) because they carry the drawing's own name. */
(function () {
  const EN = window.LANG === 'en', T = (ar, en) => (EN ? en : ar);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const safeName = s => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || T('مخطط', 'drawing');
  const when = (t, date) => (date ? t.toLocaleDateString(EN ? 'en-GB' : 'ar-EG-u-nu-latn') : t.toLocaleString(EN ? 'en-GB' : 'ar-EG-u-nu-latn'));
  const STYLE = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline', 'r', 'display', 'visibility'];

  // Copy the computed look of every SVG element into inline styles, so the drawing renders the same outside the page.
  function inline(src, dst) {
    const cs = getComputedStyle(src);
    dst.setAttribute('style', STYLE.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';'));
    for (let i = 0; i < src.children.length; i++) dst.children[i] && inline(src.children[i], dst.children[i]);
  }

  // Parts list (bill of materials) with each part's settings, and the wiring schedule, read from the board itself.
  const PL = { rating: ['التيار المقنن', 'Rating', 'A'], curve: ['المنحنى', 'Curve', ''], Ir: ['ضبط Ir', 'Ir setting', 'A'], min: ['من', 'from', 'A'], max: ['إلى', 'to', 'A'],
    t: ['الزمن', 'Time', 's'], kW: ['القدرة', 'Power', 'kW'], load: ['الحمل', 'Load', '%'], color: ['اللون', 'Colour', ''], tag: ['الاسم', 'Tag', ''] };
  const COLW = { '#8b4513': ['L1 بني', 'L1 brown'], '#1f2937': ['L2 أسود', 'L2 black'], '#6b7280': ['L3 رمادي', 'L3 grey'], '#dc2626': ['تحكم أحمر', 'control red'], '#2563eb': ['N أزرق', 'N blue'], '#16a34a': ['PE أخضر/أصفر', 'PE green/yellow'], '#111111': ['أسود', 'black'] };
  const en = s => (EN && window.I18N_EN && window.I18N_EN.dict[s]) || s;
  const LAMP = { green: ['أخضر', 'green'], red: ['أحمر', 'red'], amber: ['أصفر', 'amber'], white: ['أبيض', 'white'], blue: ['أزرق', 'blue'], grey: ['رمادي', 'grey'], pe: ['أرضي PE', 'earth PE'] };
  const partName = (board, p) => { const t = board.types[p.type] || {}; return en(t.name || (p.type === 'drive' ? T('إنفيرتر', 'Inverter (VFD)') : p.type === 'pot' ? T('مقاومة متغيرة 10kΩ', 'Potentiometer 10 kΩ') : p.type)); };
  const partProps = p => Object.entries(p.props || {}).filter(([, v]) => v !== '' && v != null)
    .map(([k, v]) => { const l = PL[k]; return l ? `${T(l[0], l[1])}: ${k === 'color' && LAMP[v] ? T(...LAMP[v]) : en(String(v))}${l[2] ? ' ' + l[2] : ''}` : `${k}: ${v}`; }).join(' · ');
  const bom = board => board.parts.map(p => [p.id, partName(board, p), partProps(p)]);
  const wireRows = board => board.wires.map((w, i) => [i + 1, w.a, w.b, (COLW[w.c] || [w.c, w.c])[EN ? 1 : 0], (w.s || 2.5) + ' mm²']);
  function bomSvg(board, w, y0) {
    const rows = bom(board), rh = 24, head = 34, h = head + rh * (rows.length + 1) + 12;
    const col = EN ? [16, 110, 360] : [w - 16, w - 110, w - 360], anchor = EN ? 'start' : 'end', dir = EN ? 'ltr' : 'rtl';
    const cell = (x, y, s, bold) => `<text x="${x}" y="${y}" text-anchor="${anchor}" direction="${dir}" font-size="13"${bold ? ' font-weight="700"' : ''} fill="#0f172a">${esc(s)}</text>`;
    let out = `<g font-family="Tahoma, Arial, sans-serif"><rect x="0" y="${y0}" width="${w}" height="${h}" fill="#fff" stroke="#045BCC" stroke-width="2"/>
      <text x="${EN ? 16 : w - 16}" y="${y0 + 23}" text-anchor="${anchor}" direction="${dir}" font-size="16" font-weight="700" fill="#045BCC">${T(`قائمة القطع وخصائصها (${rows.length} قطعة)`, `Parts list and settings (${rows.length} parts)`)}</text>`;
    const y1 = y0 + head;
    out += `<rect x="8" y="${y1}" width="${w - 16}" height="${rh}" fill="#eff6ff"/>` + cell(col[0], y1 + 17, T('الرمز', 'Tag'), 1) + cell(col[1], y1 + 17, T('القطعة', 'Part'), 1) + cell(col[2], y1 + 17, T('الخصائص', 'Settings'), 1);
    rows.forEach((r, i) => { const y = y1 + rh * (i + 1); if (i % 2) out += `<rect x="8" y="${y}" width="${w - 16}" height="${rh}" fill="#f8fafc"/>`; out += cell(col[0], y + 17, r[0], 1) + cell(col[1], y + 17, r[1]) + cell(col[2], y + 17, r[2] || '—'); });
    return [out + '</g>', h];
  }

  // The whole sheet (not the zoomed view), a title strip, and the parts list, as an SVG string.
  function sheetSvg(svg, [w, h], name, board) {
    const c = svg.cloneNode(true); inline(svg, c);
    c.setAttribute('viewBox', `0 0 ${w} ${h}`); c.setAttribute('width', w); c.setAttribute('height', h); c.removeAttribute('class');
    const x = EN ? 16 : w - 16, anchor = EN ? 'start' : 'end', dir = EN ? 'ltr' : 'rtl';
    const strip = `<g font-family="Tahoma, Arial, sans-serif"><rect x="0" y="${h}" width="${w}" height="54" fill="#fff" stroke="#045BCC" stroke-width="2"/>
      <rect x="${EN ? w - 8 : 0}" y="${h}" width="8" height="54" fill="#F79C0C"/>
      <text x="${x}" y="${h + 24}" text-anchor="${anchor}" font-size="18" font-weight="700" fill="#0f172a" direction="${dir}">${esc(name)}</text>
      <text x="${x}" y="${h + 44}" text-anchor="${anchor}" font-size="12" fill="#475569" direction="${dir}">${T('التاريخ', 'Date')}: ${esc(when(new Date(), true))}</text>
      <text x="${EN ? w - 20 : 20}" y="${h + 33}" text-anchor="${EN ? 'end' : 'start'}" font-size="16" font-weight="700" fill="#045BCC">PowerLogic · ${T('مختبر التحكم الصناعي', 'Industrial Control Lab')}</text></g>`;
    const [table, th] = board ? bomSvg(board, w, h + 62) : ['', -8], H = h + 62 + th;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}"><rect width="${w}" height="${H}" fill="#fff"/>${new XMLSerializer().serializeToString(c)}${strip}${table}</svg>`;
  }
  function toPng(svgText, scale = 2) {
    return new Promise((ok, bad) => {
      const img = new Image(), url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
      img.onload = () => {
        const cv = document.createElement('canvas'); cv.width = img.width * scale; cv.height = img.height * scale;
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); ok(cv);
      };
      img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('render')); };
      img.src = url;
    });
  }
  const download = (blob, file) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };

  window.SheetIO = function ({ host, board, kind, title, many, size, onLoad }) {
    if (EN) [title, many] = kind === 'schematic' ? ['drawing', 'drawings'] : ['panel', 'panels'];
    const KEY = kind + '-files';
    const files = () => { try { const f = JSON.parse(localStorage.getItem(KEY)); return f && typeof f === 'object' && !Array.isArray(f) ? f : {}; } catch { return {}; } };
    let current = sessionStorage.getItem(kind + '-name') || '';
    const setName = n => { current = n; sessionStorage.setItem(kind + '-name', n); };
    const open = (d, name) => { if (!d || !Array.isArray(d.parts)) throw new Error('bad'); onLoad(d); if (name) setName(name); };
    const mine = T(`${many}ي`, `My ${many}`);

    host.insertAdjacentHTML('beforeend', `<span class="sio">
      <button class="btn pri" data-io="save" type="button">💾 ${T('حفظ', 'Save')}</button><button class="btn" data-io="list" type="button">📁 ${esc(mine)}</button>
      <button class="btn" data-io="file" type="button">⬇ ${T('تصدير ملف', 'Export file')}</button><button class="btn" data-io="open" type="button">📂 ${T('فتح ملف', 'Open file')}</button>
      <button class="btn" data-io="png" type="button">🖼 ${T('صورة PNG', 'PNG image')}</button><button class="btn" data-io="print" type="button">🖨 ${T('طباعة / PDF', 'Print / PDF')}</button>
      <input type="file" accept=".plx,.json,application/json" hidden></span>`);
    const box = host.querySelector('.sio'), fileIn = box.querySelector('input');
    const toast = (m, bad) => { let t = document.querySelector('.sio-toast'); if (!t) { t = document.createElement('div'); t.className = 'sio-toast'; document.body.appendChild(t); } t.textContent = m; t.classList.toggle('bad', !!bad); t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); };

    function list() {
      let d = document.querySelector('dialog.sio-dlg');
      if (!d) { d = document.createElement('dialog'); d.className = 'sio-dlg'; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
      const f = files(), names = Object.keys(f).sort((a, b) => (f[b].at || 0) - (f[a].at || 0));
      d.innerHTML = `<div class="sio-head"><b>📁 ${esc(T(`${many}ي المحفوظة`, `My saved ${many}`))}</b><button type="button" class="btn sm" data-x>✕</button></div>
        ${names.length ? `<ul>${names.map(n => `<li><span><b>${esc(n)}</b><small>${esc(when(new Date(f[n].at || 0)))}${n === current ? T(' · مفتوح الآن', ' · open now') : ''}</small></span>
          <button type="button" class="btn sm pri" data-open="${esc(n)}">${T('فتح', 'Open')}</button><button type="button" class="btn sm danger" data-del="${esc(n)}">${T('حذف', 'Delete')}</button></li>`).join('')}</ul>`
          : `<p class="muted">${esc(T(`لا توجد ${many} محفوظة بعد. ارسم ثم اضغط «💾 حفظ».`, `No saved ${many} yet. Draw, then press "💾 Save".`))}</p>`}
        <p class="muted" style="font-size:.8rem">${T('تُحفظ في هذا المتصفح، وإذا سجّلت دخولك تُحفظ في حسابك أيضاً. لنقلها لجهاز آخر أو مشاركتها استخدم «⬇ تصدير ملف».', 'Saved in this browser, and in your account too when you are signed in. To move one to another device or share it, use "⬇ Export file".')}</p>`;
      d.onclick = e => {
        if (e.target === d || e.target.closest('[data-x]')) return d.close();
        const o = e.target.closest('[data-open]'), del = e.target.closest('[data-del]');
        if (o) { open(files()[o.dataset.open].d, o.dataset.open); d.close(); toast(T('تم فتح: ', 'Opened: ') + o.dataset.open); }
        if (del && confirm(T(`حذف «${del.dataset.del}» نهائياً؟`, `Delete "${del.dataset.del}" permanently?`))) { const g = files(); delete g[del.dataset.del]; localStorage.setItem(KEY, JSON.stringify(g)); list(); }
      };
      if (!d.open) d.showModal();
    }

    box.addEventListener('click', async e => {
      const a = e.target.closest('[data-io]')?.dataset.io; if (!a) return;
      if (a === 'save') {
        const n = prompt(T(`اسم ال${title}:`, `Name of the ${title}:`), current || ''); if (n === null) return;
        const name = safeName(n), f = files();
        if (f[name] && name !== current && !confirm(T(`يوجد ${title} بنفس الاسم. استبداله؟`, `A ${title} with this name exists. Replace it?`))) return;
        f[name] = { d: board.save(), at: Date.now() }; localStorage.setItem(KEY, JSON.stringify(f)); setName(name); toast(T('✓ تم الحفظ: ', '✓ Saved: ') + name);
      }
      if (a === 'list') list();
      if (a === 'file') {
        const name = safeName(current || prompt(T('اسم الملف:', 'File name:'), title) || title);
        download(new Blob([JSON.stringify({ app: 'PowerLogic', kind, name, v: 1, at: new Date().toISOString(), data: board.save() }, null, 1)], { type: 'application/json' }), name + '.plx');
        toast(T('✓ تم تصدير الملف. افتحه لاحقاً من «📂 فتح ملف».', '✓ File exported. Open it later with "📂 Open file".'));
      }
      if (a === 'open') fileIn.click();
      if (a === 'png' || a === 'print') {
        const name = current || title;
        try {
          const cv = await toPng(sheetSvg(board.svg, size, name, board));
          if (a === 'png') cv.toBlob(b => { download(b, safeName(name) + '.png'); toast(T('✓ تم حفظ الصورة مع قائمة القطع.', '✓ Image saved with the parts list.')); }, 'image/png');
          else {
            const w = window.open('', '_blank'); if (!w) return toast(T('اسمح بالنوافذ المنبثقة للطباعة.', 'Allow pop-ups to print.'), true);
            // Page 1: the drawing with its parts list. Page 2: the wiring schedule, one row per wire, for the panel builder.
            const tr = r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`;
            const wires = wireRows(board);
            w.document.write(`<!doctype html><html dir="${EN ? 'ltr' : 'rtl'}"><title>${esc(name)}</title><style>@page{size:A4 landscape;margin:8mm}body{margin:0;font-family:Tahoma,Arial,sans-serif}img{width:100%;height:auto}
              h2{color:#045BCC;margin:0 0 8px;font-size:18px;break-before:page}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:start}th{background:#eff6ff}tr:nth-child(even) td{background:#f8fafc}</style>
              <img src="${cv.toDataURL('image/png')}">${wires.length ? `<h2>${T(`جدول التوصيل (${wires.length} سلك)`, `Wiring schedule (${wires.length} wires)`)} — ${esc(name)}</h2>
              <table><tr><th>#</th><th>${T('من', 'From')}</th><th>${T('إلى', 'To')}</th><th>${T('السلك', 'Wire')}</th><th>${T('المقطع', 'Section')}</th></tr>${wires.map(tr).join('')}</table>` : ''}
              <script>addEventListener('load',()=>setTimeout(()=>print(),300))<\/script></html>`);
            w.document.close();
          }
        } catch { toast(T('تعذّر إنشاء الصورة.', 'Could not create the image.'), true); }
      }
    });
    fileIn.onchange = async () => {
      const f = fileIn.files[0]; fileIn.value = ''; if (!f) return;
      if (f.size > 2e6) return toast(T('الملف كبير جداً.', 'The file is too large.'), true);
      try {
        const j = JSON.parse(await f.text()), d = j && j.app === 'PowerLogic' ? j.data : j; // also accepts the older plain panel.json export
        if (j && j.kind && j.kind !== kind) return toast(j.kind === 'schematic' ? T('هذا الملف مخطط، افتحه من صفحته.', 'This file is a drawing; open it from its own page.') : T('هذا الملف لوحة، افتحه من صفحته.', 'This file is a panel; open it from its own page.'), true);
        open(d, safeName(j.name || f.name.replace(/\.(plx|json)$/i, ''))); toast(T('✓ تم فتح: ', '✓ Opened: ') + current);
      } catch { toast(T('ملف غير صالح.', 'Invalid file.'), true); }
    };
    return { files, get name() { return current; } };
  };
  window.SheetIO.svg = sheetSvg;
  window.SheetIO.bom = bom;
})();
