/* PLC training scenes. Each scene: inputs [[addr,label,kind]] (kind: push|switch|sensor),
   outputs [[addr,label]], example program, mount(el), step(dt, mem) for physics + sensors, draw(mem). */
(function () {
  const { NO, NC, rung: R } = Ladder;
  const START_STOP = R([[NO('I0.0'), NO('M0.0')], NC('I0.1')], 'coil', 'M0.0');
  const q = (el, id) => el.querySelector('#' + id);

  const traffic = {
    id: 'traffic', name: 'إشارة مرور',
    task: 'عند الضغط على تشغيل: أحمر 5 ث ← أخضر 5 ث ← أصفر 2 ث، وتتكرر الدورة. الإيقاف يطفئ كل اللمبات. السيارة تقف عند الخط إذا كانت الإشارة حمراء أو صفراء.',
    inputs: [['I0.0', 'تشغيل', 'push'], ['I0.1', 'إيقاف', 'push']],
    outputs: [['Q0.0', 'لمبة حمراء'], ['Q0.1', 'لمبة صفراء'], ['Q0.2', 'لمبة خضراء']],
    example: [
      START_STOP,
      R([NO('M0.0'), NC('T3')], 'ton', 'T1', 5),
      R([NO('T1')], 'ton', 'T2', 5),
      R([NO('T2')], 'ton', 'T3', 2),
      R([NO('M0.0'), NC('T1')], 'coil', 'Q0.0'),
      R([NO('T1'), NC('T2')], 'coil', 'Q0.2'),
      R([NO('T2')], 'coil', 'Q0.1'),
    ],
    mount(el) {
      this.el = el; this.x = -90;
      el.innerHTML = `<svg viewBox="0 0 600 360" class="scene">
        <rect x="0" y="0" width="600" height="250" fill="#13204a"/>
        <rect x="0" y="250" width="600" height="90" fill="#2b2f36"/>
        <line x1="0" y1="300" x2="600" y2="300" stroke="#fff8" stroke-width="3" stroke-dasharray="24 18"/>
        <rect x="294" y="250" width="8" height="50" fill="#fff"/>
        <rect x="338" y="150" width="8" height="100" fill="#666"/>
        <rect x="318" y="30" width="48" height="130" rx="10" fill="#111" stroke="#444" stroke-width="2"/>
        <circle id="tl0" cx="342" cy="58" r="15"/><circle id="tl1" cx="342" cy="95" r="15"/><circle id="tl2" cx="342" cy="132" r="15"/>
        <g id="car"><rect y="262" width="74" height="26" rx="6" fill="#3b82f6"/><rect x="14" y="252" width="40" height="14" rx="4" fill="#93c5fd"/>
          <circle cx="16" cy="290" r="8" fill="#111"/><circle cx="58" cy="290" r="8" fill="#111"/></g>
      </svg>`;
    },
    step(dt, m) {
      const go = m.bits['Q0.2'] || !(m.bits['Q0.0'] || m.bits['Q0.1']);
      const next = this.x + 110 * dt, front = this.x + 74;
      if (!(!go && front <= 292 && next + 74 > 292)) this.x = next;
      if (this.x > 620) this.x = -90;
    },
    draw(m) {
      const c = [['#ef4444', '#3a1414', 'Q0.0'], ['#facc15', '#3a3410', 'Q0.1'], ['#22c55e', '#123a1e', 'Q0.2']];
      c.forEach(([on, off, a], i) => q(this.el, 'tl' + i).setAttribute('fill', m.bits[a] ? on : off));
      q(this.el, 'car').setAttribute('transform', `translate(${this.x} 0)`);
    },
  };

  const sort = {
    id: 'sort', name: 'فرز حسب الارتفاع',
    task: 'شغّل السير الناقل. عندما يكشف الحساس عبوة عالية يتوقف السير ويدفعها الدافع إلى صندوق المرفوضات، ثم يرجع ويكمل. العبوات القصيرة تكمل إلى نهاية الخط. C1 يعد المرفوضات.',
    inputs: [['I0.0', 'تشغيل', 'push'], ['I0.1', 'إيقاف', 'push'], ['I0.2', 'حساس العبوة العالية', 'sensor'], ['I0.3', 'الدافع ممدود', 'sensor']],
    outputs: [['Q0.0', 'محرك السير'], ['Q0.1', 'أسطوانة الدافع'], ['Q0.2', 'لمبة تشغيل']],
    example: [
      START_STOP,
      R([NO('M0.0'), NC('Q0.1')], 'coil', 'Q0.0'),
      R([NO('M0.0')], 'coil', 'Q0.2'),
      R([NO('M0.0'), NO('I0.2')], 'set', 'Q0.1'),
      R([NO('I0.3')], 'reset', 'Q0.1'),
      R([NO('I0.3')], 'ctu', 'C1', 100),
    ],
    mount(el) {
      Object.assign(this, { el, boxes: [], ext: 0, off: 0, feedT: 0, auto: true, ok: 0, rej: 0, err: 0 });
      el.innerHTML = `<svg viewBox="0 0 600 360" class="scene">
        <rect x="40" y="140" width="520" height="80" fill="#374151" stroke="#1f2937" stroke-width="3"/>
        <line id="st1" x1="40" y1="150" x2="560" y2="150" stroke="#4b5563" stroke-width="4" stroke-dasharray="14 16"/>
        <line id="st2" x1="40" y1="210" x2="560" y2="210" stroke="#4b5563" stroke-width="4" stroke-dasharray="14 16"/>
        <rect x="262" y="250" width="76" height="80" rx="6" fill="#3f1d1d" stroke="#b91c1c" stroke-width="2"/>
        <text x="300" y="320" fill="#fca5a5" font-size="13" text-anchor="middle">مرفوضات</text>
        <rect x="560" y="130" width="38" height="100" fill="#14321f" stroke="#16a34a" stroke-width="2"/>
        <text x="579" y="245" fill="#86efac" font-size="12" text-anchor="middle">سليم</text>
        <rect x="282" y="20" width="36" height="60" rx="4" fill="#64748b"/>
        <rect id="rod" x="296" y="80" width="8" height="20" fill="#cbd5e1"/>
        <rect id="plate" x="272" y="100" width="56" height="12" rx="3" fill="#f59e0b"/>
        <line id="beam" x1="300" y1="140" x2="300" y2="220" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 4"/>
        <rect x="292" y="222" width="16" height="10" fill="#ef4444"/>
        <g id="boxes"></g>
        <text id="cnt" x="20" y="30" fill="#e9eefb" font-size="14"></text>
        <circle id="lamp" cx="40" cy="80" r="12"/><text x="40" y="110" fill="#97a3c4" font-size="11" text-anchor="middle">تشغيل</text>
      </svg>
      <div class="row" style="margin-top:8px">
        <button class="btn sm" data-add="0">+ عبوة قصيرة</button><button class="btn sm" data-add="1">+ عبوة عالية</button>
        <label><input type="checkbox" checked data-auto> تغذية تلقائية</label>
      </div>`;
      el.querySelectorAll('[data-add]').forEach(b => (b.onclick = () => this.add(b.dataset.add === '1')));
      el.querySelector('[data-auto]').onchange = e => (this.auto = e.target.checked);
    },
    add(tall) { if (!this.boxes.some(b => b.x < 90 && !b.pushed)) this.boxes.push({ x: 42, y: 160, tall, pushed: false }); },
    step(dt, m) {
      const run = m.bits['Q0.0'];
      this.ext = clamp(this.ext + (m.bits['Q0.1'] ? 1.6 : -1.6) * dt, 0, 1);
      const plateY = 100 + this.ext * 150;
      if (run) {
        this.off -= 80 * dt;
        this.feedT += dt;
        if (this.auto && this.feedT > 2.2) { this.feedT = 0; this.add(Math.random() < 0.4); }
      }
      for (const b of this.boxes) {
        if (run && !b.pushed) b.x += 80 * dt;
        if (b.x + 40 > 272 && b.x < 328 && plateY + 12 > b.y) { b.y = plateY + 12; b.pushed = b.y > 162; }
      }
      this.boxes = this.boxes.filter(b => {
        if (b.y >= 250) { b.tall ? this.rej++ : this.err++; return false; }
        if (b.x > 545) { b.tall ? this.err++ : this.ok++; return false; }
        return true;
      });
      m.bits['I0.2'] = this.boxes.some(b => b.tall && !b.pushed && Math.abs(b.x + 20 - 300) < 10);
      m.bits['I0.3'] = this.ext >= 0.98;
    },
    draw(m) {
      const el = this.el;
      q(el, 'st1').setAttribute('stroke-dashoffset', this.off); q(el, 'st2').setAttribute('stroke-dashoffset', this.off);
      q(el, 'rod').setAttribute('height', 20 + this.ext * 150);
      q(el, 'plate').setAttribute('y', 100 + this.ext * 150);
      q(el, 'beam').setAttribute('stroke', m.bits['I0.2'] ? '#fde047' : '#ef4444');
      q(el, 'lamp').setAttribute('fill', m.bits['Q0.2'] ? '#22c55e' : '#1f3a2a');
      q(el, 'boxes').innerHTML = this.boxes.map(b => `<g transform="translate(${b.x} ${b.y})"><rect width="40" height="40" rx="4" fill="${b.tall ? '#c2410c' : '#d6a65a'}" stroke="#0006" stroke-width="2"/><text x="20" y="26" text-anchor="middle" font-size="13" fill="#111" font-weight="700">${b.tall ? 'عالي' : 'قصير'}</text></g>`).join('');
      q(el, 'cnt').textContent = `سليم: ${this.ok}   مرفوض: ${this.rej}   أخطاء فرز: ${this.err}`;
    },
  };

  const tank = {
    id: 'tank', name: 'عملية الخزان',
    task: 'دفعات متكررة: املأ الخزان بالمضخة حتى الحساس العلوي، شغّل الخلاط 5 ث، ثم افتح صمام التصريف حتى الحساس السفلي وكرر.',
    inputs: [['I0.0', 'تشغيل', 'push'], ['I0.1', 'إيقاف', 'push'], ['I0.2', 'حساس المستوى المنخفض', 'sensor'], ['I0.3', 'حساس المستوى العالي', 'sensor']],
    outputs: [['Q0.0', 'مضخة التعبئة'], ['Q0.1', 'صمام التصريف'], ['Q0.2', 'محرك الخلاط']],
    example: [
      START_STOP,
      R([NO('M0.0'), NC('I0.2'), NC('M0.2'), NC('M0.3')], 'set', 'M0.1'),
      R([NO('M0.1'), NO('I0.3')], 'set', 'M0.2'),
      R([NO('M0.2')], 'reset', 'M0.1'),
      R([NO('M0.2')], 'ton', 'T1', 5),
      R([NO('T1')], 'set', 'M0.3'),
      R([NO('M0.3')], 'reset', 'M0.2'),
      R([NO('M0.3'), NC('I0.2')], 'reset', 'M0.3'),
      R([NO('M0.1'), NO('M0.0')], 'coil', 'Q0.0'),
      R([NO('M0.2'), NO('M0.0')], 'coil', 'Q0.2'),
      R([NO('M0.3'), NO('M0.0')], 'coil', 'Q0.1'),
    ],
    mount(el) {
      Object.assign(this, { el, L: 5, ang: 0, t: 0 });
      el.innerHTML = `<svg viewBox="0 0 600 360" class="scene">
        <path id="pin" d="M110 290 V40 H260 V62" fill="none" stroke="#475569" stroke-width="10"/>
        <circle id="pump" cx="110" cy="300" r="22" fill="#334155" stroke="#94a3b8" stroke-width="3"/><text x="110" y="340" fill="#97a3c4" font-size="12" text-anchor="middle">مضخة</text>
        <rect x="220" y="60" width="160" height="240" rx="10" fill="#0b1226" stroke="#94a3b8" stroke-width="3"/>
        <rect id="liq" x="223" y="300" width="154" height="0" fill="#38bdf8" opacity=".75"/>
        <rect x="285" y="22" width="30" height="24" rx="3" fill="#64748b"/><line x1="300" y1="46" x2="300" y2="250" stroke="#cbd5e1" stroke-width="4"/>
        <g transform="translate(300 250)"><g id="blade"><rect x="-40" y="-4" width="80" height="8" rx="3" fill="#cbd5e1"/></g></g>
        <rect id="sh" x="380" y="104" width="22" height="10" fill="#555"/><text x="410" y="113" fill="#97a3c4" font-size="12">LH 80%</text>
        <rect id="sl" x="380" y="248" width="22" height="10" fill="#555"/><text x="410" y="257" fill="#97a3c4" font-size="12">LL 20%</text>
        <path id="pout" d="M300 300 V330 H540" fill="none" stroke="#475569" stroke-width="10"/>
        <path id="valve" d="M430 318 L430 342 L460 318 L460 342 Z" stroke="#111" stroke-width="2"/>
        <text x="445" y="310" fill="#97a3c4" font-size="12" text-anchor="middle">صمام تصريف</text>
        <text id="lvl" x="300" y="190" fill="#fff" font-size="22" font-weight="700" text-anchor="middle"></text>
      </svg>`;
    },
    step(dt, m) {
      this.L = clamp(this.L + ((m.bits['Q0.0'] ? 9 : 0) - (m.bits['Q0.1'] ? 7 : 0)) * dt, 0, 100);
      if (m.bits['Q0.2']) this.ang += dt * 9;
      this.t += dt;
      m.bits['I0.2'] = this.L >= 20; m.bits['I0.3'] = this.L >= 80;
    },
    draw(m) {
      const el = this.el, h = 237 * this.L / 100;
      q(el, 'liq').setAttribute('y', 300 - h - 1); q(el, 'liq').setAttribute('height', h);
      q(el, 'lvl').textContent = Math.round(this.L) + '%';
      q(el, 'blade').setAttribute('transform', `scale(${Math.cos(this.ang).toFixed(3)} 1)`);
      q(el, 'pin').setAttribute('stroke', m.bits['Q0.0'] ? '#38bdf8' : '#475569');
      q(el, 'pump').setAttribute('fill', m.bits['Q0.0'] ? '#0e7490' : '#334155');
      q(el, 'pout').setAttribute('stroke', m.bits['Q0.1'] && this.L > 0 ? '#38bdf8' : '#475569');
      q(el, 'valve').setAttribute('fill', m.bits['Q0.1'] ? '#22c55e' : '#7f1d1d');
      q(el, 'sh').setAttribute('fill', m.bits['I0.3'] ? '#facc15' : '#555');
      q(el, 'sl').setAttribute('fill', m.bits['I0.2'] ? '#facc15' : '#555');
    },
  };

  const gate = {
    id: 'gate', name: 'بوابة مستودع',
    task: 'زر فتح يفتح البوابة حتى حساس الفتح، وزر غلق يغلقها حتى حساس الغلق، وزر إيقاف يوقفها بأي لحظة. لا يعمل الاتجاهان معاً، والخلية الضوئية تمنع الغلق إذا وُجد عائق. اللمبة تومض أثناء الحركة.',
    inputs: [['I0.0', 'فتح', 'push'], ['I0.1', 'غلق', 'push'], ['I0.2', 'إيقاف', 'push'], ['I0.3', 'حساس نهاية الفتح', 'sensor'], ['I0.4', 'حساس نهاية الغلق', 'sensor'], ['I0.5', 'خلية ضوئية (عائق)', 'sensor']],
    outputs: [['Q0.0', 'محرك فتح'], ['Q0.1', 'محرك غلق'], ['Q0.2', 'لمبة تحذير']],
    example: [
      R([[NO('I0.0'), NO('Q0.0')], NC('I0.2'), NC('I0.3'), NC('Q0.1')], 'coil', 'Q0.0'),
      R([[NO('I0.1'), NO('Q0.1')], NC('I0.2'), NC('I0.4'), NC('Q0.0'), NC('I0.5')], 'coil', 'Q0.1'),
      R([[NO('Q0.0'), NO('Q0.1')]], 'coil', 'Q0.2'),
    ],
    mount(el) {
      Object.assign(this, { el, pos: 0, obst: false, t: 0, crash: false });
      el.innerHTML = `<svg viewBox="0 0 600 360" class="scene">
        <rect x="0" y="300" width="600" height="60" fill="#3f3f46"/>
        <g id="car" opacity="0"><rect x="220" y="240" width="140" height="44" rx="10" fill="#dc2626"/><rect x="245" y="214" width="90" height="34" rx="8" fill="#fca5a5"/>
          <circle cx="250" cy="292" r="12" fill="#111"/><circle cx="330" cy="292" r="12" fill="#111"/></g>
        <g id="panel"></g>
        <rect x="440" y="120" width="160" height="180" fill="#57534e"/><text x="520" y="215" fill="#d6d3d1" font-size="14" text-anchor="middle">جدار</text>
        <rect x="140" y="110" width="16" height="190" fill="#78716c"/>
        <circle id="lamp" cx="148" cy="98" r="12"/>
        <line id="beam" x1="156" y1="270" x2="440" y2="270" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 5"/>
        <text id="warn" x="300" y="60" fill="#fca5a5" font-size="18" text-anchor="middle" font-weight="700"></text>
        <text id="pct" x="300" y="30" fill="#e9eefb" font-size="14" text-anchor="middle"></text>
      </svg>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-obst>🚗 وضع/إزالة عائق</button></div>`;
      el.querySelector('[data-obst]').onclick = () => (this.obst = !this.obst);
    },
    step(dt, m) {
      const o = m.bits['Q0.0'], c = m.bits['Q0.1'];
      this.t += dt; this.crash = false; this.both = o && c;
      if (o && !c) this.pos += 0.18 * dt;
      if (c && !o) { if (this.obst && this.pos < 0.45) this.crash = true; else this.pos -= 0.18 * dt; }
      this.pos = clamp(this.pos, 0, 1);
      m.bits['I0.3'] = this.pos >= 0.999; m.bits['I0.4'] = this.pos <= 0.001; m.bits['I0.5'] = this.obst;
    },
    draw(m) {
      const el = this.el, x = 156 + this.pos * 284;
      let bars = `<rect x="${x}" y="150" width="290" height="10" fill="#a1a1aa"/><rect x="${x}" y="280" width="290" height="10" fill="#a1a1aa"/>`;
      for (let i = 0; i <= 290; i += 26) bars += `<rect x="${x + i}" y="150" width="6" height="140" fill="#d4d4d8"/>`;
      q(el, 'panel').innerHTML = bars;
      q(el, 'car').setAttribute('opacity', this.obst ? 1 : 0);
      q(el, 'beam').setAttribute('stroke', this.obst ? '#fde047' : '#ef4444');
      q(el, 'lamp').setAttribute('fill', m.bits['Q0.2'] && Math.floor(this.t * 3) % 2 ? '#f59e0b' : '#44403c');
      q(el, 'warn').textContent = this.both ? '⚠ أمر فتح وغلق معاً!' : this.crash ? '⚠ البوابة اصطدمت بالعائق!' : '';
      q(el, 'pct').textContent = `الفتح: ${Math.round(this.pos * 100)}%`;
    },
  };

  window.SCENES = [traffic, sort, tank, gate];
})();
