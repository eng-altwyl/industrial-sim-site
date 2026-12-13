// ورشة تصميم الروبوت: the student builds a robot step by step like a lesson (chassis, motors, driver, brain, power,
// sensors, modules, behaviour, test). Each step explains why the choice matters; a live blueprint shows the robot growing;
// the page works out the engineering numbers, writes the Arduino sketch, and runs that sketch (or the student's edit)
// through js/robo-code.js on an arena: rooms, a line track, a sumo ring, a maze, a lamp, checkpoints for remote driving.
// Data, spec(), sketch(), advise(), turnMs() and Arena (headless when no canvas) work in node for tests.
(function (root) {
  // ---------- the parts library: our own approximate numbers for common hobby parts ----------
  // g grams · mA running current · $ price · pins the Arduino pins it takes (shared I2C/serial pins counted once)
  const CAT = {
    chassis: [
      { id: '2wd', name: 'عجلتان + عجلة حرة', g: 120, $: 8, motors: 2, turn: 1, r: 22, note: 'يدور حول نفسه بدقة، خفيف ورخيص. هيكل أغلب روبوتات التعلم.' },
      { id: 'mini', name: 'روبوت دائري صغير', g: 60, $: 6, motors: 2, turn: 1.15, r: 17, note: 'صغير وسريع الالتفاف، يناسب المتاهات والمحركات الصغيرة.' },
      { id: '4wd', name: 'أربع عجلات', g: 260, $: 15, motors: 4, turn: 0.7, r: 26, note: 'ثابت وقوي الدفع، لكنه يدور بانزلاق ويستهلك ضعف التيار.' },
      { id: 'track', name: 'جنزير', g: 320, $: 22, motors: 2, turn: 0.55, r: 26, note: 'قبضة ممتازة على السجاد والعوائق، ودورانه أبطأ.' },
    ],
    motor: [
      { id: 'tt', name: 'محرك TT أصفر', g: 30, mA: 200, rpm: 150, kg: 0.45, $: 2, note: 'الأشهر: رخيص، عزم متوسط، تروس بلاستيك.' },
      { id: 'n20', name: 'محرك N20 معدني صغير', g: 10, mA: 120, rpm: 300, kg: 0.26, $: 4, note: 'سريع وخفيف جداً، لكن عزمه لا يحمل روبوتاً ثقيلاً.' },
      { id: 'metal', name: 'محرك 25GA بتروس معدنية', g: 70, mA: 350, rpm: 200, kg: 1.2, $: 9, note: 'عزم كبير للروبوتات الثقيلة والسومو.' },
    ],
    driver: [
      { id: 'l298', name: 'L298N', g: 30, mA: 36, drop: 2, $: 3, note: 'متين وشائع، لكنه يحرق نحو 2 فولت حرارةً.' },
      { id: 'tb6612', name: 'TB6612FNG', g: 3, mA: 2, drop: 0.3, $: 4, note: 'صغير وفعّال: يضيّع 0.3 فولت فقط.' },
      { id: 'drv8833', name: 'DRV8833', g: 2, mA: 2, drop: 0.2, $: 3, note: 'الأصغر، ممتاز للمحركات الصغيرة حتى 1.5 أمبير.' },
    ],
    board: [
      { id: 'uno', name: 'Arduino Uno', g: 25, mA: 50, pins: 20, v: 5, $: 25, note: 'الأسهل للتعلم، 20 رجلاً.' },
      { id: 'nano', name: 'Arduino Nano', g: 7, mA: 20, pins: 22, v: 5, $: 6, note: 'Uno في حجم إصبع: الأنسب للروبوت.' },
      { id: 'mega', name: 'Arduino Mega', g: 37, mA: 70, pins: 70, v: 5, $: 40, note: '70 رجلاً للمشاريع الكبيرة، لكنه ثقيل.' },
      { id: 'esp32', name: 'ESP32', g: 10, mA: 110, pins: 25, v: 3.3, bt: true, $: 7, note: 'سريع وفيه واي فاي وبلوتوث مدمجان، أرجله 3.3 فولت.' },
      { id: 'pico', name: 'Raspberry Pi Pico', g: 4, mA: 25, pins: 26, v: 3.3, $: 4, note: 'نواتان بسعر زهيد، أرجله 3.3 فولت.' },
    ],
    power: [
      { id: 'aa4', name: '4 بطاريات AA', g: 96, mAh: 2000, v: 6, r: 0.6, $: 3, note: '6 فولت، في كل بقالة.' },
      { id: '18650', name: 'بطاريتا ليثيوم 18650', g: 95, mAh: 2600, v: 7.4, r: 0.15, $: 10, note: '7.4 فولت، تيار قوي، تُشحن مئات المرات.' },
      { id: 'lipo', name: 'بطارية LiPo 2S', g: 60, mAh: 1000, v: 7.4, r: 0.05, $: 12, note: 'خفيفة وتيارها هائل، للسباقات. تحتاج شاحناً خاصاً.' },
      { id: '9v', name: 'بطارية 9 فولت', g: 45, mAh: 500, v: 9, r: 1.7, $: 2, note: 'خفيفة، لكنها لا تعطي تياراً للمحركات.' },
    ],
    sensor: [
      { id: 'sonar', name: 'حساس مسافة HC-SR04', g: 9, mA: 15, pins: [10, 11], v5: true, $: 2, note: 'يرى العوائق أمامه حتى 2 متر بالصدى.' },
      { id: 'servo', name: 'رادار: سيرفو SG90 يدير الحساس', g: 9, mA: 100, pins: [9], $: 2, note: 'ينظر يميناً ويساراً قبل أن يقرر.' },
      { id: 'ir', name: 'حساسا خط IR', g: 10, mA: 40, pins: [15, 16], $: 2, note: 'يميّزان الأسود من الأبيض تحت الروبوت.' },
      { id: 'ldr', name: 'حساسا ضوء LDR', g: 4, mA: 2, pins: [17, 18], $: 1, note: 'يقيسان الضوء يميناً ويساراً.' },
      { id: 'bump', name: 'مفتاح صدمة أمامي', g: 10, mA: 0, pins: [3], $: 1, note: 'يعرف أنه اصطدم: أبسط حساس وأوثقه.' },
      { id: 'imu', name: 'جيروسكوب MPU6050', g: 2, mA: 4, pins: [18, 19], sim: false, $: 3, note: 'يقيس زاوية الدوران بدقة (I2C على A4 وA5).' },
      { id: 'enc', name: 'عدّادا دوران للعجلات', g: 6, mA: 20, pins: [2, 3], sim: false, $: 3, note: 'يعدّان لفات العجلة لقياس المسافة بدقة.' },
    ],
    module: [
      { id: 'bt', name: 'بلوتوث HC-05', g: 4, mA: 40, pins: [0, 1], $: 4, note: 'يستقبل الأوامر من تطبيق على الجوال.' },
      { id: 'buzzer', name: 'جرس صوتي', g: 2, mA: 30, pins: [14], $: 1, note: 'يصدر صوتاً عند الأحداث: تسمع ما يفكر فيه الروبوت.' },
      { id: 'leds', name: 'أضواء أمامية LED', g: 2, mA: 40, pins: [13], $: 1, note: 'تضيء أثناء الحركة وتومض عند الخطر.' },
      { id: 'oled', name: 'شاشة OLED صغيرة', g: 4, mA: 20, pins: [18, 19], sim: false, $: 4, note: 'تعرض المسافة والحالة على الروبوت نفسه.' },
      { id: 'grip', name: 'ملقط بسيرفو', g: 25, mA: 150, pins: [2], sim: false, $: 6, note: 'يمسك الأشياء وينقلها.' },
    ],
    behavior: [
      { id: 'avoid', name: 'يتجنب العوائق', needs: [['sonar', 'bump']], scene: 'room', note: 'يسير ويتفادى ما أمامه.' },
      { id: 'line', name: 'يتبع خطاً أسود', needs: [['ir']], scene: 'track', note: 'يدور حول المضمار على الخط.' },
      { id: 'light', name: 'يتجه نحو الضوء', needs: [['ldr']], scene: 'lamp', note: 'مثل النبتة: يبحث عن المصباح.' },
      { id: 'sumo', name: 'مصارع سومو', needs: [['sonar'], ['ir']], scene: 'ring', note: 'يبحث عن الخصم ويدفعه خارج الحلبة.' },
      { id: 'maze', name: 'يحل المتاهة', needs: [['sonar']], scene: 'maze', note: 'يتحسس الجدران ويجد طريق الخروج.' },
      { id: 'remote', name: 'تتحكم فيه من الجوال', needs: [['bt']], scene: 'flags', note: 'أنت السائق عبر البلوتوث.' },
      { id: 'explore', name: 'مستكشف حر', needs: [], scene: 'room', note: 'يتجول ويغيّر اتجاهه عشوائياً.' },
    ],
  };
  const ALL = Object.fromEntries(Object.entries(CAT).flatMap(([k, l]) => l.map(o => [k + ':' + o.id, o])));
  const by = (k, id) => CAT[k].find(x => x.id === id) || CAT[k][0];
  const extra = id => CAT.sensor.find(x => x.id === id) || CAT.module.find(x => x.id === id);
  const PIN = { ENA: 5, IN1: 4, IN2: 7, ENB: 6, IN3: 8, IN4: 12, TRIG: 10, ECHO: 11, EYE: 9, IR_L: 15, IR_R: 16, LDR_L: 17, LDR_R: 18, BUMP: 3, BUZZ: 14, LIGHTS: 13 };
  const PINNAME = p => (p >= 14 ? 'A' + (p - 14) : 'D' + p);

  // ---------- the engineering numbers ----------
  function spec(d) {
    const ch = by('chassis', d.chassis), bd = by('board', d.board), mo = by('motor', d.motor), dr = by('driver', d.driver), pw = by('power', d.power), be = by('behavior', d.behavior);
    const X = [...new Set(d.sensors || [])].map(extra).filter(Boolean);
    const has = id => X.some(s => s.id === id), hasBT = () => has('bt') || bd.bt;
    const g = ch.g + bd.g + mo.g * ch.motors + dr.g + pw.g + X.reduce((a, s) => a + s.g, 0) + 25; // + wires, screws
    const mA = Math.round(mo.mA * ch.motors * (ch.id === 'track' ? 1.3 : 1) + bd.mA + dr.mA + X.reduce((a, s) => a + s.mA, 0));
    const sag = pw.v - (mA / 1000) * pw.r, vm = Math.max(0, sag - dr.drop);
    const load = g / 1000 / ((mo.kg * ch.motors) / 2);
    const vf = Math.min(1.35, vm / 6), lf = load > 1 ? 1 / load : 1;
    const speed = Math.round(((mo.rpm * Math.PI * 6.5) / 60) * vf * lf * (ch.id === 'track' ? 0.8 : 1)); // cm/s, 65 mm wheels
    const life = Math.round(((pw.mAh * 0.8) / mA) * 60);
    // pins: every part's pins, the six motor pins, and who else wants the same pin
    const use = {}; const take = (p, who) => (use[p] ||= []).push(who);
    [4, 5, 6, 7, 8, 12].forEach(p => take(p, 'المشغّل'));
    X.forEach(s => s.pins.forEach(p => take(p, s.name)));
    const i2c = ['imu', 'oled'].filter(has).length > 1; // I2C parts share A4/A5 legally
    const clash = Object.entries(use).filter(([, w]) => w.length > 1 && !(i2c && w.every(n => /MPU6050|OLED/.test(n)))).map(([p, w]) => ({ p: +p, w }));
    const pins = Object.keys(use).length, $ = ch.$ + bd.$ + mo.$ * ch.motors + dr.$ + pw.$ + X.reduce((a, s) => a + s.$, 0);
    const W = [];
    be.needs.forEach(grp => { if (!grp.some(id => (id === 'bt' ? hasBT() : has(id)))) W.push({ k: 'bug', t: `سلوك «${be.name}» يحتاج ${grp.map(id => extra(id).name).join(' أو ')}.`, fix: { add: grp[0] } }); });
    if (has('servo') && !has('sonar')) W.push({ k: 'bug', t: 'السيرفو وحده لا يرى شيئاً: الرادار يحتاج حساس المسافة مركّباً عليه.', fix: { add: 'sonar' } });
    if (pins > bd.pins) W.push({ k: 'bug', t: `التصميم يحتاج ${pins} رجلاً و${bd.name} فيه ${bd.pins} فقط.`, fix: { set: ['board', 'mega'] } });
    clash.forEach(c => W.push({ k: 'bug', t: `الرجل ${PINNAME(c.p)} يريدها جزءان: ${c.w.join(' و')}. في الواقع تحتاج نقل أحدهما إلى رجل أخرى.` }));
    if (pw.id === '9v') W.push({ k: 'bug', t: `بطارية 9 فولت مقاومتها الداخلية كبيرة: عند ${mA} مللي أمبير ينهار جهدها إلى ${sag.toFixed(1)} فولت.`, fix: { set: ['power', '18650'] } });
    if (load > 1) W.push({ k: 'bug', t: `المحركات ضعيفة على ${g} غراماً: سيتحرك ببطء شديد أو لا يتحرك.`, fix: { set: ['motor', 'metal'] } });
    if (bd.v === 3.3 && has('sonar')) W.push({ k: 'warn', t: `رجل ECHO تخرج 5 فولت وأرجل ${bd.name} تتحمل 3.3: ضع مقسم جهد (1k و2k).` });
    if (bd.v === 3.3 && has('bt')) W.push({ k: 'tip', t: `${bd.name} يعمل على 3.3 فولت مثل HC-05، فلا يحتاج مقسم جهد على RX.` });
    if (bd.bt && has('bt')) W.push({ k: 'tip', t: `${bd.name} فيه بلوتوث مدمج: وحدة HC-05 زائدة.`, fix: { del: 'bt' } });
    if (has('bt') && !bd.bt) W.push({ k: 'tip', t: 'HC-05 على الرجلين 0 و1: افصله أثناء رفع الكود من USB وإلا يفشل الرفع.' });
    if (dr.id === 'l298' && pw.v <= 7.4) W.push({ k: 'warn', t: `L298N يضيّع 2 فولت: يصل المحرك ${vm.toFixed(1)} فولت فقط.`, fix: { set: ['driver', 'tb6612'] } });
    if (dr.id === 'drv8833' && mo.id === 'metal' && ch.motors === 4) W.push({ k: 'warn', t: 'أربعة محركات معدنية تتجاوز 1.5 أمبير لكل قناة في DRV8833.', fix: { set: ['driver', 'l298'] } });
    if (bd.id === 'mega' && (ch.id === '2wd' || ch.id === 'mini')) W.push({ k: 'tip', t: 'Mega كبير على هذا الهيكل وأغلب أرجله ستبقى فارغة. Nano يكفي ويخفف الوزن.', fix: { set: ['board', 'nano'] } });
    if (life < 25 && pw.id !== '9v') W.push({ k: 'warn', t: `عمر البطارية ${life} دقيقة فقط.`, fix: { set: ['power', '18650'] } });
    if (be.id === 'sumo' && ch.id !== '4wd' && ch.id !== 'track') W.push({ k: 'tip', t: 'في السومو الوزن والقبضة يفوزان: الجنزير أو 4 عجلات يدفعان أقوى.', fix: { set: ['chassis', 'track'] } });
    if (be.id === 'maze' && !has('servo')) W.push({ k: 'tip', t: 'في المتاهة رادار السيرفو يرى اليمين واليسار دون أن يدور الروبوت كله.', fix: { add: 'servo' } });
    if (!has('buzzer') && !has('leds')) W.push({ k: 'tip', t: 'أضف جرساً أو أضواء: تعرف بالصوت والضوء ما يقرره الروبوت لحظة بلحظة، وهذا أسرع طريق لاكتشاف الأخطاء.', fix: { add: 'buzzer' } });
    X.filter(s => s.sim === false).forEach(s => W.push({ k: 'tip', t: `${s.name} محسوب في الوزن والتيار والأرجل، ولا يُحاكى في الحلبة بعد.` }));
    if (!W.some(w => w.k === 'bug')) W.unshift({ k: 'ok', t: 'التصميم سليم هندسياً: كل جزء يخدم الآخر.' });
    const score = Math.max(0, Math.min(100, 100 - W.filter(w => w.k === 'bug').length * 30 - W.filter(w => w.k === 'warn').length * 8 + (life >= 60 ? 3 : 0) + (speed >= 25 && speed <= 80 ? 3 : 0)));
    return { ch, bd, mo, dr, pw, be, X, g, mA, sag, vm, speed, life, pins, use, clash, $, load, W, score, has, hasBT };
  }
  // How long a spin of `deg` degrees takes at `pwm`, so the sketch's timed turns match the robot that was designed.
  const PX = 3;
  function turnMs(S, deg = 90, pwm = 180) {
    const v = (S.speed * PX * pwm) / 255, w = (v / S.ch.r) * S.ch.turn;
    return w > 0 ? Math.round(((deg * Math.PI) / 180 / w) * 1000) : 600;
  }

  // ---------- the Arduino sketch for the design ----------
  function sketch(d, name) {
    const s = spec(d), has = s.has, be = s.be.id, eye = has('servo') && has('sonar'), T90 = turnMs(s), buzz = has('buzzer');
    const ev = buzz ? ['    beep(60);'] : [];
    const L = [`// ${name || 'روبوتي'}: ${s.be.name}`, `// ${s.ch.name} · ${s.mo.name} × ${s.ch.motors} · ${s.dr.name} · ${s.bd.name} · ${s.pw.name}`];
    if (eye) L.push('#include <Servo.h>');
    L.push('', '// ---- الأرجل: اسم لكل رجل، فيصبح الكود مقروءاً وتغيير التوصيل في سطر واحد ----', `const int ENA = ${PIN.ENA}, IN1 = ${PIN.IN1}, IN2 = ${PIN.IN2};   // المحرك الأيسر`, `const int ENB = ${PIN.ENB}, IN3 = ${PIN.IN3}, IN4 = ${PIN.IN4};  // المحرك الأيمن`);
    if (has('sonar')) L.push(`const int TRIG = ${PIN.TRIG}, ECHO = ${PIN.ECHO};  // حساس المسافة`);
    if (eye) L.push(`const int EYE = ${PIN.EYE};               // سيرفو الرادار`, 'Servo eye;');
    if (has('ir')) L.push('const int IR_L = A1, IR_R = A2;          // HIGH فوق ' + (be === 'sumo' ? 'الحافة البيضاء' : 'الأسود'));
    if (has('ldr')) L.push('const int LDR_L = A3, LDR_R = A4;        // أكبر = أسطع');
    if (has('bump')) L.push(`const int BUMP = ${PIN.BUMP};              // LOW عند الاصطدام`);
    if (buzz) L.push('const int BUZZ = A0;                     // الجرس');
    if (has('leds')) L.push('const int LIGHTS = 13;                   // الأضواء الأمامية');
    L.push('', '// ---- أرقام ضبطتها لهذا التصميم: غيّرها وراقب الفرق ----', `const int SPEED = ${be === 'line' ? 170 : be === 'maze' ? 190 : 210};      // سرعة السير 0..255`, `const int TURN90 = ${T90};     // زمن استدارة 90 درجة بالمللي ثانية`);
    if (be === 'remote') L.push("char cmd = 'S';                // آخر أمر من الجوال");
    L.push('', '// موجب = أمام، سالب = خلف. أقل من نحو 60 لا يحرك المحرك (منطقة ميتة).', 'void drive(int left, int right) {',
      '  digitalWrite(IN1, left > 0);  digitalWrite(IN2, left < 0);  analogWrite(ENA, constrain(abs(left), 0, 255));',
      '  digitalWrite(IN3, right > 0); digitalWrite(IN4, right < 0); analogWrite(ENB, constrain(abs(right), 0, 255));', '}');
    if (has('sonar')) L.push('', '// المسافة بالسنتيمتر: الصدى يقطع الطريق مرتين، وكل 58 ميكروثانية = 1 سم', 'long distanceCm() {',
      '  digitalWrite(TRIG, LOW);  delayMicroseconds(2);', '  digitalWrite(TRIG, HIGH); delayMicroseconds(10);', '  digitalWrite(TRIG, LOW);',
      '  long d = pulseIn(ECHO, HIGH) / 58;', '  if (d == 0) d = 300;               // لا صدى = الطريق مفتوح', '  return d;', '}');
    if (buzz) L.push('', 'void beep(int ms) {', '  digitalWrite(BUZZ, HIGH); delay(ms); digitalWrite(BUZZ, LOW);', '}');
    const xs = s.X.filter(x => x.sim === false);
    if (xs.length) L.push('', '// قطع للتوسعة لاحقاً (تُحسب في التقرير ولا تُحاكى هنا):', ...xs.map(x => '//   ' + x.name + ': ' + { imu: 'مكتبة Adafruit_MPU6050 لقراءة زاوية الدوران.', enc: 'attachInterrupt على D2 وD3 لعدّ النبضات.', oled: 'مكتبة Adafruit_SSD1306 للكتابة على الشاشة.', grip: 'كائن Servo ثانٍ على D2: write(0) يفتح، write(90) يغلق.' }[x.id]));
    L.push('', 'void setup() {', '  pinMode(ENA, OUTPUT); pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT);', '  pinMode(ENB, OUTPUT); pinMode(IN3, OUTPUT); pinMode(IN4, OUTPUT);');
    if (has('sonar')) L.push('  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);');
    if (eye) L.push('  eye.attach(EYE); eye.write(90);   // 90 = ينظر للأمام');
    if (has('ir')) L.push('  pinMode(IR_L, INPUT); pinMode(IR_R, INPUT);');
    if (has('bump')) L.push('  pinMode(BUMP, INPUT_PULLUP);');
    if (buzz) L.push('  pinMode(BUZZ, OUTPUT);');
    if (has('leds')) L.push('  pinMode(LIGHTS, OUTPUT); digitalWrite(LIGHTS, HIGH);');
    L.push('  Serial.begin(9600);' + (be === 'remote' ? '   // HC-05 يتكلم بسرعة 9600' : ''), '  Serial.println("ready");');
    if (buzz) L.push('  beep(120);                       // أنا جاهز');
    L.push('}', '', 'void loop() {');
    const look = ['    drive(-150, -150); delay(200);   // خطوة للخلف: مساحة لتدور دون أن تحتك', '    drive(0, 0);', '    eye.write(170); delay(300); long left = distanceCm();   // انظر يساراً', '    eye.write(10);  delay(300); long right = distanceCm();  // انظر يميناً', '    eye.write(90);  delay(200);',
      '    Serial.print("L="); Serial.print(left); Serial.print(" R="); Serial.println(right);'];
    const turnAway = eye ? [...look, '    if (left > right) drive(-180, 180); else drive(180, -180);   // نحو الأوسع', '    delay(TURN90);']
      : ['    drive(-160, -160); delay(300);    // تراجع قليلاً', '    drive(180, -180);  delay(random(TURN90 / 2, TURN90 * 2));   // زاوية مختلفة كل مرة'];
    if (be === 'line' && has('ir')) L.push('  int l = digitalRead(IR_L);', '  int r = digitalRead(IR_R);',
      '  if (l == LOW && r == LOW) drive(SPEED, SPEED);   // الخط بين الحساسين', '  else if (l == HIGH) drive(20, SPEED);           // انحرف يميناً: صحّح يساراً', '  else if (r == HIGH) drive(SPEED, 20);           // انحرف يساراً: صحّح يميناً', '  delay(5);');
    else if (be === 'sumo' && has('ir') && has('sonar')) L.push('  int l = digitalRead(IR_L);', '  int r = digitalRead(IR_R);',
      '  if (l == HIGH || r == HIGH) {     // الحافة البيضاء: الخروج = الخسارة', ...ev, '    drive(-220, -220); delay(350);', '    drive(200, -200);  delay(TURN90);', '    return;', '  }',
      '  long d = distanceCm();', '  if (d < 70) drive(255, 255);      // رأيته: هجوم بكامل القوة', '  else drive(140, -140);            // أبحث: أدور حول نفسي', '  delay(10);');
    else if (be === 'maze' && has('sonar')) L.push('  long d = distanceCm();', '  if (d > 24) { drive(SPEED, SPEED); delay(30); return; }   // الطريق مفتوح', ...ev,
      ...(eye ? [...look, '    // لاحظ: هذه الأسطر خارج if، فالمسافة 4 بدل 2', '  if (left > right) drive(-180, 180); else drive(180, -180);', '  delay(TURN90);', '  drive(0, 0); delay(120);'].map(x => x.replace(/^ {4}/, '  ')).filter(x => !/لاحظ/.test(x))
        : ['  drive(0, 0); delay(150);', '  drive(180, -180); delay(TURN90);   // جرّب اليمين', '  drive(0, 0); delay(150);', '  if (distanceCm() < 30) { drive(180, -180); delay(TURN90 * 2); }   // مسدود: إلى اليسار', '  drive(0, 0); delay(120);']));
    else if (be === 'remote') L.push('  if (Serial.available()) {          // وصل أمر من الجوال؟', '    cmd = Serial.read();', '    Serial.print("cmd "); Serial.println(cmd);', '  }',
      ...(has('sonar') ? ["  if (cmd == 'F' && distanceCm() < 15) {   // حماية: لا تصطدم حتى لو أمرك السائق", "    cmd = 'S';", '    Serial.println("obstacle: stop");', ...ev.map(x => x.replace(/^ {2}/, '')), '  }'] : []),
      "  if (cmd == 'F') drive(SPEED, SPEED);", "  else if (cmd == 'B') drive(-SPEED, -SPEED);", "  else if (cmd == 'L') drive(-170, 170);", "  else if (cmd == 'R') drive(170, -170);", '  else drive(0, 0);', '  delay(20);');
    else if (be === 'light' && has('ldr')) L.push(...(has('sonar') || has('bump') ? [`  if (${[has('bump') && 'digitalRead(BUMP) == LOW', has('sonar') && 'distanceCm() < 20'].filter(Boolean).join(' || ')}) {   // عائق: الأمان قبل الهدف`, ...ev,
      '    drive(-150, -150); delay(250);', '    drive(-180, 180);  delay(TURN90);', '    drive(SPEED, SPEED); delay(400);   // التفّ حوله ثم عُد للبحث', '    return;', '  }'] : []),
      '  int l = analogRead(LDR_L);', '  int r = analogRead(LDR_R);', '  int diff = l - r;                 // موجب: الضوء على اليسار',
      '  if (l + r > 1700) { drive(0, 0); Serial.println("found the light"); delay(500); return; }', '  drive(constrain(150 - diff, -200, 220), constrain(150 + diff, -200, 220));', '  delay(30);');
    else {
      const sense = [];
      if (has('bump')) sense.push('digitalRead(BUMP) == LOW');
      if (has('sonar')) L.push('  long d = distanceCm();'), sense.push('d < 25');
      if (be === 'explore') L.push('  if (random(0, 100) < 2) { drive(170, -170); delay(random(150, 450)); }   // فضول: التفاتة عشوائية');
      if (sense.length) L.push(`  if (${sense.join(' || ')}) {`, ...ev, ...turnAway, '  } else {', '    drive(SPEED, SPEED);', '  }');
      else L.push('  drive(SPEED, SPEED);', '  delay(1500);', '  drive(180, -180);  delay(random(TURN90 / 2, TURN90 * 2));   // بلا حساسات: يمشي ويستدير بالوقت فقط');
      L.push('  delay(30);');
    }
    L.push('}');
    return L.join('\n');
  }

  // ---------- big projects: a design to start from, a place, and a goal ----------
  const PROJECTS = [
    { id: 'racer', title: 'سبّاق الخط', level: 'مبتدئ', scene: 'track', icon: 'flag', story: 'أكمل لفّتين حول المضمار في أقل من 40 ثانية دون أن تفقد الخط.', skills: ['حساسات IR', 'if / else if', 'ضبط السرعة'],
      d: { chassis: 'mini', board: 'nano', motor: 'n20', driver: 'drv8833', power: 'lipo', behavior: 'line', sensors: ['ir', 'leds'] },
      goal: s => ({ pct: Math.min(1, s.laps / 2), text: `لفّات ${s.laps}/2`, win: s.laps >= 2 && s.t < 40000, lose: s.t >= 40000 && s.laps < 2 }) },
    { id: 'sumo', title: 'مصارع السومو', level: 'متوسط', scene: 'ring', icon: 'target', story: 'ادفع الخصم خارج الحلبة خلال 30 ثانية، ولا تخرج أنت.', skills: ['دمج حساسين', 'الأولويات في الكود', 'العزم والقبضة'],
      d: { chassis: 'track', board: 'nano', motor: 'metal', driver: 'tb6612', power: '18650', behavior: 'sumo', sensors: ['sonar', 'ir', 'buzzer'] },
      goal: s => ({ pct: s.oppOut ? 1 : Math.min(0.9, s.push / 120), text: s.outRing ? 'خرجت من الحلبة' : s.oppOut ? 'الخصم خارج الحلبة' : 'ادفعه للخارج', win: s.oppOut && !s.outRing, lose: s.outRing || s.t >= 30000 }) },
    { id: 'maze', title: 'حلّال المتاهة', level: 'متقدم', scene: 'maze', icon: 'map', story: 'اخرج من المتاهة إلى المربع الأخضر خلال دقيقتين ونصف.', skills: ['رادار السيرفو', 'قرار من قياسين', 'زوايا دقيقة'],
      d: { chassis: 'mini', board: 'nano', motor: 'tt', driver: 'tb6612', power: '18650', behavior: 'maze', sensors: ['sonar', 'servo', 'buzzer'] },
      goal: s => ({ pct: s.mazeP, text: s.exit ? 'خرج من المتاهة' : `التقدم ${Math.round(s.mazeP * 100)}%`, win: s.exit, lose: s.t >= 150000 }) },
    { id: 'rover', title: 'مستكشف المريخ', level: 'مبتدئ', scene: 'flags', icon: 'chat', story: 'قُد الروبوت بنفسك عبر البلوتوث إلى الأعلام الأربعة بالترتيب في أقل من 90 ثانية. حساس المسافة يحميك من الاصطدام.', skills: ['Serial.read', 'الأوامر النصية', 'حماية تلقائية'],
      d: { chassis: '4wd', board: 'uno', motor: 'tt', driver: 'tb6612', power: '18650', behavior: 'remote', sensors: ['bt', 'sonar', 'leds', 'buzzer'] },
      goal: s => ({ pct: s.cp / 4, text: `الأعلام ${s.cp}/4`, win: s.cp >= 4, lose: s.t >= 90000 }) },
    { id: 'sun', title: 'عبّاد الشمس', level: 'متوسط', scene: 'lamp', icon: 'bulb', story: 'اعثر على المصباح خلف الجدار في أقل من 45 ثانية.', skills: ['analogRead', 'التوجيه التناسبي', 'تجنب العوائق'],
      d: { chassis: '2wd', board: 'nano', motor: 'tt', driver: 'tb6612', power: '18650', behavior: 'light', sensors: ['ldr', 'sonar'] },
      goal: s => ({ pct: s.lit ? 1 : s.near, text: s.lit ? 'وصل إلى الضوء' : 'يبحث عن الضوء', win: s.lit, lose: s.t >= 45000 }) },
    { id: 'guard', title: 'حارس الغرفة', level: 'مبتدئ', scene: 'room', icon: 'robot', story: 'تجول 8 أمتار في الغرفة المزدحمة باصطدام واحد على الأكثر.', skills: ['حساس المسافة', 'التراجع والالتفاف', 'العشوائية المفيدة'],
      d: { chassis: '2wd', board: 'nano', motor: 'tt', driver: 'tb6612', power: '18650', behavior: 'avoid', sensors: ['sonar', 'servo', 'bump', 'leds'] },
      goal: s => ({ pct: Math.min(1, s.dist / 800), text: `${(s.dist / 100).toFixed(1)} / 8 م · اصطدام ${s.hits}`, win: s.dist >= 800 && s.hits <= 1, lose: s.hits > 1 || s.t >= 60000 }) },
  ];

  // ---------- the arena: physics, sensors, scenes; draws only when it has a canvas ----------
  const W = 900, H = 560, TR = { cx: 450, cy: 280, a: 210, R: 150, w: 22 }, RING = { x: 450, y: 280, R: 240, edge: 22 };
  const SCENES = {
    pad: { name: 'أرضية فارغة', start: [450, 420, -Math.PI / 2], obs: [] },
    box: { name: 'صندوق صغير', start: [450, 300, -Math.PI / 2], obs: [[150, 70, 600, 12], [150, 480, 600, 12], [150, 70, 12, 422], [738, 70, 12, 422]] },
    room: { name: 'غرفة فيها عوائق', start: [120, 470, -Math.PI / 2], obs: [[300, 120, 90, 70], [560, 300, 70, 140], [180, 260, 120, 40], [700, 90, 120, 50], [420, 440, 100, 40]] },
    track: { name: 'مضمار بخط أسود', start: [450, 130, 0], obs: [], line: true },
    track2: { name: 'مضمار عليه عائق', start: [450, 130, 0], obs: [[521, 400, 30, 60]], line: true },
    lamp: { name: 'غرفة فيها مصباح', start: [130, 450, 0], obs: [[430, 200, 60, 160]], lamp: [780, 110] },
    ring: { name: 'حلبة سومو', start: [370, 280, -Math.PI / 2], obs: [], ring: true, opp: [560, 300] },
    maze: { name: 'متاهة', start: [115, 70, Math.PI / 2], obs: [[220, 0, 12, 400], [440, 160, 12, 400], [660, 0, 12, 400]], exit: [690, 10, 200, 110],
      route: [[115, 70], [115, 480], [330, 480], [330, 80], [550, 80], [550, 480], [780, 480], [780, 60]] },
    flags: { name: 'أرض المريخ', start: [450, 480, -Math.PI / 2], obs: [[250, 230, 90, 60], [560, 200, 60, 110], [420, 90, 70, 40]], flags: [[150, 120], [760, 110], [770, 440], [150, 430]] },
  };
  const onTrack = (x, y) => { const px = Math.max(TR.cx - TR.a, Math.min(TR.cx + TR.a, x)); return Math.abs(Math.hypot(x - px, y - TR.cy) - TR.R) < TR.w / 2; };

  function Arena(opt = {}) {
    const cv = opt.canvas, cx = cv && cv.getContext('2d');
    let S, d, sc, rb, opp, trail, st, WL, mach = null, running = false, raf = 0, lastT = 0, mode = 'arena', focusK = null, seen = 0;
    const R = () => S.ch.r;
    function setup(design, sceneId) {
      d = design; S = spec(d); sc = SCENES[sceneId || S.be.scene] || SCENES.room; const [x, y, a] = sc.start;
      rb = { x, y, a, vl: 0, vr: 0, hit: false, eye: 90, x0: x, y0: y };
      opp = sc.opp ? { x: sc.opp[0], y: sc.opp[1], r: 24 } : null;
      WL = [[0, 0, W, 10], [0, H - 10, W, 10], [0, 0, 10, H], [W - 10, 0, 10, H], ...sc.obs];
      trail = []; st = { t: 0, dist: 0, hits: 0, line: 0, lineT: 0, lit: false, near: 0, laps: 0, lapArm: false, push: 0, oppOut: false, outRing: false, exit: false, mazeP: 0, cp: 0, rot: 0, toggles: 0, back: 0, backAfterHit: 0, sinceHit: 1e9, maxFar: 0, led: 0 };
    }
    const hitsAt = (x, y) => WL.some(([rx, ry, rw, rh]) => { const nx = Math.max(rx, Math.min(rx + rw, x)), ny = Math.max(ry, Math.min(ry + rh, y)); return Math.hypot(x - nx, y - ny) < R(); });
    function ray(x, y, a, max) {
      for (let s = 0; s < max; s += 2) {
        const px = x + Math.cos(a) * s, py = y + Math.sin(a) * s;
        if (WL.some(([rx, ry, rw, rh]) => px >= rx && px <= rx + rw && py >= ry && py <= ry + rh)) return s;
        if (opp && Math.hypot(px - opp.x, py - opp.y) < opp.r) return s;
      }
      return max;
    }
    const at = (dx, dy) => [rb.x + Math.cos(rb.a) * dx - Math.sin(rb.a) * dy, rb.y + Math.sin(rb.a) * dx + Math.cos(rb.a) * dy];
    const eyeDir = () => rb.a - ((rb.eye - 90) * Math.PI) / 180;
    const floor = (x, y) => (sc.ring ? Math.hypot(x - RING.x, y - RING.y) > RING.R - RING.edge : sc.line ? onTrack(x, y) : false);
    const env = () => ({
      read: p => (p === PIN.IR_L ? +floor(...at(R() + 4, -16)) : p === PIN.IR_R ? +floor(...at(R() + 4, 16)) : p === PIN.BUMP ? (rb.hit ? 0 : 1) : 1),
      aread: p => {
        if (!sc.lamp || (p !== PIN.LDR_L && p !== PIN.LDR_R)) return 0;
        const [sx, sy] = at(R(), p === PIN.LDR_L ? -14 : 14), dl = Math.hypot(sc.lamp[0] - sx, sc.lamp[1] - sy);
        const facing = Math.cos(Math.atan2(sc.lamp[1] - sy, sc.lamp[0] - sx) - (rb.a + (p === PIN.LDR_L ? -0.6 : 0.6)));
        const blocked = ray(sx, sy, Math.atan2(sc.lamp[1] - sy, sc.lamp[0] - sx), dl) < dl - 20;
        return Math.round(Math.min(1023, 60 + 900 * Math.max(0.05, facing) * Math.min(1, (100 / (dl + 1)) ** 2) * (blocked ? 0.35 : 1)));
      },
      // the HC-SR04 hears echoes from a ~30 degree cone, so it sees corners a single line would miss
      sonar: () => { if (!S.has('sonar')) return 0; const p = at(R(), 0), s = Math.min(...[-0.26, -0.13, 0, 0.13, 0.26].map(k => ray(...p, eyeDir() + k, 600))); return s >= 600 ? 0 : Math.round(s / PX); },
    });
    function step(dt) {
      const before = mach.st.out[13] > 0;
      mach.step(dt);
      if (mach.st.error) { const e = mach.st.error; stop(); opt.onError && opt.onError(e); return false; }
      if ((mach.st.out[13] > 0) !== before) st.toggles++;
      const o = mach.st.out, side = (en, a, b) => { const pwm = o[en] || 0, dir = (o[a] > 0) - (o[b] > 0); return pwm < 60 ? 0 : (dir * pwm) / 255; };
      rb.eye = mach.st.servo[PIN.EYE] ?? 90;
      const vmax = S.speed * PX, k = Math.min(1, dt / 120);
      rb.vl += (side(PIN.ENA, PIN.IN1, PIN.IN2) * vmax - rb.vl) * k; rb.vr += (side(PIN.ENB, PIN.IN3, PIN.IN4) * vmax - rb.vr) * k;
      const s = dt / 1000, v = (rb.vl + rb.vr) / 2, w = ((rb.vl - rb.vr) / (R() * 2)) * S.ch.turn; // screen y is down: a faster left wheel turns clockwise
      rb.a += w * s; st.rot += Math.abs(w * s) * 57.3;
      const dx = Math.cos(rb.a) * v * s, dy = Math.sin(rb.a) * v * s;
      let nx = rb.x + dx, ny = rb.y + dy, hit = hitsAt(nx, ny);
      if (hit) { if (!hitsAt(rb.x + dx, rb.y)) { ny = rb.y; hit = 'slide'; } else if (!hitsAt(rb.x, rb.y + dy)) { nx = rb.x; hit = 'slide'; } else { nx = rb.x; ny = rb.y; } }
      // pushing the sumo opponent
      if (opp) { const dd = Math.hypot(nx - opp.x, ny - opp.y), m = R() + opp.r; if (dd < m) { const ux = (opp.x - nx) / (dd || 1), uy = (opp.y - ny) / (dd || 1), push = (m - dd) * 0.85; opp.x += ux * push; opp.y += uy * push; st.push += push / PX; nx -= ux * (m - dd) * 0.15; ny -= uy * (m - dd) * 0.15; } }
      const moved = Math.hypot(nx - rb.x, ny - rb.y);
      st.dist += moved / PX; if (v < -5) { st.back += moved / PX; if (st.sinceHit < 1500) st.backAfterHit += moved / PX; }
      rb.x = nx; rb.y = ny;
      if (hit && !rb.hit && st.sinceHit > 700) { st.hits++; st.sinceHit = 0; cv && window.SFX && SFX.play('relay'); }
      rb.hit = !!hit; st.sinceHit += dt; st.t += dt; st.maxFar = Math.max(st.maxFar, Math.hypot(rb.x - rb.x0, rb.y - rb.y0) / PX);
      if (sc.line) { st.lineT += dt; if (onTrack(rb.x, rb.y) || onTrack(...at(R(), 0))) st.line += dt;
        if (rb.y < 200 && Math.abs(rb.x - 450) < 30) { if (st.lapArm && rb.x >= 450) { st.laps++; st.lapArm = false; } } else if (rb.y > 360) st.lapArm = true; }
      if (sc.lamp) { const dl = Math.hypot(sc.lamp[0] - rb.x, sc.lamp[1] - rb.y); st.near = Math.max(st.near, Math.min(0.95, 1 - dl / 800)); if (dl < 130) st.lit = true; }
      if (sc.ring) { if (Math.hypot(rb.x - RING.x, rb.y - RING.y) > RING.R) st.outRing = true; if (opp && Math.hypot(opp.x - RING.x, opp.y - RING.y) > RING.R + 4) st.oppOut = true; }
      if (sc.exit) { const [ex, ey, ew, eh] = sc.exit; if (rb.x > ex && rb.x < ex + ew && rb.y > ey && rb.y < ey + eh) st.exit = true;
        const r = sc.route; let best = 0; for (let i = 0; i < r.length - 1; i++) { const [ax, ay] = r[i], [bx, by] = r[i + 1], L2 = (bx - ax) ** 2 + (by - ay) ** 2, u = Math.max(0, Math.min(1, ((rb.x - ax) * (bx - ax) + (rb.y - ay) * (by - ay)) / L2)); if (Math.hypot(ax + u * (bx - ax) - rb.x, ay + u * (by - ay) - rb.y) < 90) best = Math.max(best, (i + u) / (r.length - 1)); } st.mazeP = Math.max(st.mazeP, st.exit ? 1 : best); }
      if (sc.flags && st.cp < 4) { const [fx, fy] = sc.flags[st.cp]; if (Math.hypot(fx - rb.x, fy - rb.y) < 45) { st.cp++; cv && window.SFX && SFX.play('contactor'); } }
      if (cv && (!trail.length || Math.hypot(trail[trail.length - 1][0] - rb.x, trail[trail.length - 1][1] - rb.y) > 4)) { trail.push([rb.x, rb.y]); if (trail.length > 700) trail.shift(); }
      return true;
    }
    function run(prog) { mach = (opt.Machine || root.RoboSim.Machine)(prog, env); mach.start(); seen = 0; }
    // Runs a sketch without drawing, as fast as the computer can: for checking lessons and projects.
    function simulate(design, sceneId, prog, ms) {
      setup(design, sceneId); run(prog);
      for (let t = 0; t < ms; t += 20) if (!step(20)) break;
      return { st: { ...st }, serial: mach.st.serial.slice(), error: mach.st.error, out: { ...mach.st.out }, pose: { x: rb.x, y: rb.y, a: rb.a } };
    }
    function tick(now) {
      if (!running) return;
      const dt = Math.min(100, now - (lastT || now)); lastT = now;
      for (let i = 0; i < 4; i++) if (!step(dt / 4)) return;
      draw();
      opt.onTick && opt.onTick(st, mach.st);
      const ser = mach.st.serial; if (ser.length !== seen) { seen = ser.length; opt.onSerial && opt.onSerial(ser); }
      raf = requestAnimationFrame(tick);
    }
    function start(prog) { stop(); setup(d, sc && sc.id); run(prog); running = true; lastT = 0; mode = 'arena'; raf = requestAnimationFrame(tick); }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

    // ---------- drawing ----------
    function drawRobot(c, scale, lit) {
      const r = R(), tr = S.ch.id === 'track', out = (mach && mach.st.out) || {}, glow = k => (focusK && focusK === k ? '#fbbf24' : null);
      c.save(); c.translate(rb.x, rb.y); c.rotate(rb.a); c.scale(scale, scale);
      if (S.has('leds') && out[13] > 0 && lit) { const g = c.createRadialGradient(r + 10, 0, 2, r + 40, 0, 70); g.addColorStop(0, 'rgba(255,245,200,.75)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(r, -12); c.lineTo(r + 90, -45); c.lineTo(r + 90, 45); c.lineTo(r, 12); c.fill(); }
      c.fillStyle = glow('motor') || '#1f2937';
      if (tr) { c.fillRect(-r - 2, -r - 7, r * 2 + 4, 11); c.fillRect(-r - 2, r - 4, r * 2 + 4, 11); c.fillStyle = '#4b5563'; for (let i = -r; i < r; i += 6) { c.fillRect(i, -r - 7, 2, 11); c.fillRect(i, r - 4, 2, 11); } }
      else (S.ch.id === '4wd' ? [-r * 0.55, r * 0.55] : [0]).forEach(wx => { c.fillRect(wx - 9, -r - 7, 18, 9); c.fillRect(wx - 9, r - 2, 18, 9); });
      if (S.ch.id === '2wd') { c.fillStyle = '#6b7280'; c.beginPath(); c.arc(-r + 6, 0, 4, 0, 7); c.fill(); }
      c.fillStyle = glow('chassis') || d.color || '#0f766e'; c.beginPath();
      if (S.ch.id === 'mini') c.arc(0, 0, r, 0, 7); else if (c.roundRect) c.roundRect(-r, -r + 2, r * 2, r * 2 - 4, 9); else c.rect(-r, -r + 2, r * 2, r * 2 - 4);
      c.fill();
      c.fillStyle = glow('board') || (S.bd.id === 'esp32' || S.bd.id === 'pico' ? '#1e293b' : '#0e6fa8'); c.fillRect(-r * 0.45, -r * 0.42, r * 0.85, r * 0.84);
      c.fillStyle = '#e5e7eb'; c.fillRect(-r * 0.3, -r * 0.18, r * 0.32, r * 0.36);
      c.fillStyle = glow('power') || '#334155'; c.fillRect(-r + 4, -r * 0.55, 7, r * 1.1);
      c.fillStyle = glow('driver') || '#b91c1c'; c.fillRect(-r * 0.45, r * 0.48, r * 0.5, 5);
      if (S.has('sonar')) { c.save(); c.translate(r - 3, 0); c.rotate(-((rb.eye - 90) * Math.PI) / 180); c.fillStyle = glow('sensor') || '#2563eb'; c.fillRect(-4, -11, 8, 22); c.fillStyle = '#cbd5e1'; c.beginPath(); c.arc(4, -6, 4, 0, 7); c.arc(4, 6, 4, 0, 7); c.fill(); c.restore(); }
      if (S.has('ir')) [-16, 16].forEach(y => { const on = floor(...at(r + 4, y)); c.fillStyle = on ? '#ef4444' : glow('sensor') || '#64748b'; c.beginPath(); c.arc(r + 4, y, 4, 0, 7); c.fill(); });
      if (S.has('ldr')) [-14, 14].forEach(y => { c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(r - 2, y, 4, 0, 7); c.fill(); });
      if (S.has('bump')) { c.strokeStyle = rb.hit ? '#ef4444' : glow('sensor') || '#e2e8f0'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 8, -0.7, 0.7); c.stroke(); }
      if (S.has('bt') || S.has('buzzer') || S.has('leds')) { c.fillStyle = glow('module') || '#7c3aed'; if (S.has('bt')) c.fillRect(r * 0.15, -r * 0.62, 9, 6); if (S.has('buzzer')) { c.beginPath(); c.arc(-r * 0.6, r * 0.55, 4, 0, 7); c.fill(); } if (S.has('leds')) { c.fillStyle = out[13] > 0 ? '#fef08a' : '#94a3b8'; c.fillRect(r - 2, -r + 4, 3, 5); c.fillRect(r - 2, r - 9, 3, 5); } }
      if (out[14] > 0) { c.strokeStyle = '#f59e0b'; c.lineWidth = 2; [8, 14].forEach(k => { c.beginPath(); c.arc(-r * 0.6, r * 0.55, k, 0, 7); c.stroke(); }); }
      c.restore();
    }
    function drawScene() {
      cx.fillStyle = '#eef2f6'; cx.fillRect(0, 0, W, H);
      cx.strokeStyle = '#dde3ea'; cx.lineWidth = 1; for (let x = 0; x < W; x += 30) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, H); cx.stroke(); } for (let y = 0; y < H; y += 30) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }
      if (sc.ring) { cx.fillStyle = '#f8fafc'; cx.beginPath(); cx.arc(RING.x, RING.y, RING.R, 0, 7); cx.fill(); cx.fillStyle = '#111827'; cx.beginPath(); cx.arc(RING.x, RING.y, RING.R - RING.edge, 0, 7); cx.fill(); cx.strokeStyle = '#7f1d1d'; cx.lineWidth = 4; [-1, 1].forEach(k => { cx.beginPath(); cx.moveTo(RING.x + k * 40, RING.y - 30); cx.lineTo(RING.x + k * 40, RING.y + 30); cx.stroke(); }); }
      if (sc.line) { cx.strokeStyle = '#111827'; cx.lineWidth = TR.w; cx.beginPath(); cx.arc(TR.cx - TR.a, TR.cy, TR.R, Math.PI / 2, Math.PI * 1.5); cx.lineTo(TR.cx + TR.a, TR.cy - TR.R); cx.arc(TR.cx + TR.a, TR.cy, TR.R, -Math.PI / 2, Math.PI / 2); cx.closePath(); cx.stroke(); cx.fillStyle = '#ef4444'; cx.fillRect(448, TR.cy - TR.R - 22, 4, 44); }
      if (sc.exit) { const [ex, ey, ew, eh] = sc.exit; cx.fillStyle = 'rgba(22,163,74,.18)'; cx.fillRect(ex, ey, ew, eh); cx.fillStyle = '#15803d'; cx.font = 'bold 22px sans-serif'; cx.textAlign = 'center'; cx.fillText('EXIT', ex + ew / 2, ey + eh / 2 + 8); }
      if (sc.flags) sc.flags.forEach(([fx, fy], i) => { const done = i < st.cp; cx.fillStyle = done ? '#16a34a' : i === st.cp ? '#f59e0b' : '#94a3b8'; cx.beginPath(); cx.arc(fx, fy, 30, 0, 7); cx.globalAlpha = 0.18; cx.fill(); cx.globalAlpha = 1; cx.fillRect(fx - 2, fy - 22, 4, 30); cx.beginPath(); cx.moveTo(fx + 2, fy - 22); cx.lineTo(fx + 22, fy - 15); cx.lineTo(fx + 2, fy - 8); cx.fill(); cx.fillStyle = '#14213D'; cx.font = 'bold 15px sans-serif'; cx.textAlign = 'center'; cx.fillText(i + 1, fx, fy + 26); });
      if (sc.lamp) { const [lx, ly] = sc.lamp, g = cx.createRadialGradient(lx, ly, 5, lx, ly, 260); g.addColorStop(0, 'rgba(255,214,90,.95)'); g.addColorStop(0.25, 'rgba(255,214,90,.35)'); g.addColorStop(1, 'rgba(255,214,90,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); cx.fillStyle = '#f59e0b'; cx.beginPath(); cx.arc(lx, ly, 16, 0, 7); cx.fill(); }
      WL.forEach(([x, y, w, h], i) => { cx.fillStyle = i < 4 ? '#475569' : '#94a3b8'; cx.fillRect(x, y, w, h); if (i >= 4 && h > 14) { cx.fillStyle = '#7b8aa0'; cx.fillRect(x, y + h - 6, w, 6); } });
      if (opp) { cx.fillStyle = '#7f1d1d'; cx.beginPath(); cx.arc(opp.x, opp.y, opp.r, 0, 7); cx.fill(); cx.fillStyle = '#fca5a5'; cx.beginPath(); cx.arc(opp.x - 7, opp.y - 5, 4, 0, 7); cx.arc(opp.x + 7, opp.y - 5, 4, 0, 7); cx.fill(); }
      if (trail.length > 1) { cx.strokeStyle = (d.color || '#0f766e') + '66'; cx.lineWidth = 3; cx.beginPath(); trail.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.stroke(); }
      if (S.has('sonar')) { const [sx, sy] = at(R(), 0), a = eyeDir(), dist = ray(sx, sy, a, 600); cx.fillStyle = 'rgba(20,184,166,.13)'; cx.beginPath(); cx.moveTo(sx, sy); cx.arc(sx, sy, dist, a - 0.13, a + 0.13); cx.closePath(); cx.fill(); cx.strokeStyle = 'rgba(15,118,110,.6)'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(sx + Math.cos(a) * dist, sy + Math.sin(a) * dist); cx.stroke(); }
      drawRobot(cx, 1, true);
    }
    // The blueprint: the robot drawn large on engineering paper, each part labelled; the part being chosen glows.
    function drawBlue() {
      cx.fillStyle = '#0b2545'; cx.fillRect(0, 0, W, H);
      cx.strokeStyle = 'rgba(125,211,252,.10)'; cx.lineWidth = 1; for (let x = 0; x < W; x += 20) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, H); cx.stroke(); } for (let y = 0; y < H; y += 20) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }
      cx.strokeStyle = 'rgba(125,211,252,.22)'; for (let x = 0; x < W; x += 100) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, H); cx.stroke(); } for (let y = 0; y < H; y += 100) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }
      const save = { ...rb }; rb.x = 450; rb.y = 290; rb.a = -Math.PI / 2; rb.eye = 90; rb.hit = false;
      const K = 4.2, r = R() * K;
      drawRobot(cx, K, false);
      // dimension line: width in cm
      cx.strokeStyle = '#7dd3fc'; cx.fillStyle = '#7dd3fc'; cx.lineWidth = 1.2; cx.font = '14px Consolas, monospace'; cx.textAlign = 'center';
      cx.beginPath(); cx.moveTo(450 - r, 290 + r + 50); cx.lineTo(450 + r, 290 + r + 50); cx.moveTo(450 - r, 290 + r + 42); cx.lineTo(450 - r, 290 + r + 58); cx.moveTo(450 + r, 290 + r + 42); cx.lineTo(450 + r, 290 + r + 58); cx.stroke();
      cx.fillText(Math.round((R() * 2) / PX) + ' cm', 450, 290 + r + 70);
      // callouts
      const tags = [['chassis', S.ch.name, [-0.75, -0.75]], ['motor', `${S.mo.name} × ${S.ch.motors}`, [-1.05, 0.1]], ['board', S.bd.name, [0.05, 0.1]], ['power', S.pw.name, [0.05, 0.85]], ['driver', S.dr.name, [0.6, 0.35]]];
      S.X.forEach((x, i) => tags.push([CAT.sensor.includes(x) ? 'sensor' : 'module', x.name, [i % 2 ? 0.9 : -0.9, -0.95 + (i >> 1) * 0.12]]));
      const L = [], Rr = [];
      tags.forEach(t => (t[2][0] < 0 ? L : Rr).push(t));
      const callout = (list, side) => list.forEach(([k, txt, [px, py]], i) => {
        const ax = 450 + py * r * 0.8 * (side < 0 ? 1 : 1) * 0 + px * r * 0.6, ay = 290 + py * r * 0.7, tx = side < 0 ? 40 : W - 40, ty = 60 + i * (440 / Math.max(1, list.length));
        const on = focusK === k;
        cx.strokeStyle = on ? '#fbbf24' : 'rgba(125,211,252,.7)'; cx.fillStyle = cx.strokeStyle; cx.lineWidth = on ? 2 : 1;
        cx.beginPath(); cx.arc(ax, ay, 3, 0, 7); cx.fill(); cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(tx + (side < 0 ? 170 : -170), ty); cx.lineTo(tx, ty); cx.stroke();
        cx.font = (on ? 'bold ' : '') + '15px system-ui, sans-serif'; cx.textAlign = side < 0 ? 'left' : 'right'; cx.fillStyle = on ? '#fde68a' : '#e0f2fe'; cx.fillText(txt, tx, ty - 6);
      });
      callout(L, -1); callout(Rr, 1);
      cx.textAlign = 'left'; cx.fillStyle = 'rgba(224,242,254,.55)'; cx.font = '12px Consolas, monospace'; cx.fillText('POWER LOGIC ROBOTICS · BLUEPRINT · ' + (d.name || '').slice(0, 24), 16, H - 16);
      Object.assign(rb, save);
    }
    function draw() { if (!cx || !sc) return; cx.clearRect(0, 0, W, H); if (mode === 'blue') drawBlue(); else drawScene(); }
    return {
      setup(design, sceneId) { stop(); setup(design, sceneId); draw(); }, start, stop, simulate, draw,
      set mode(m) { mode = m; draw(); }, get mode() { return mode; }, set focus(k) { focusK = k; draw(); },
      get running() { return running; }, get stat() { return st; }, get scene() { return sc; },
      command(c) { if (mach && running) mach.st.rx.push(c); },
    };
  }
  Object.keys(SCENES).forEach(k => (SCENES[k].id = k));

  // ---------------- the workshop UI (browser) ----------------
  // Small drawings of each part for the option cards: our own simple vector art.
  function art(k, o) {
    const s = b => `<svg viewBox="0 0 64 44" aria-hidden="true">${b}</svg>`;
    const wheel = (x, y) => `<rect x="${x}" y="${y}" width="12" height="7" rx="2" fill="#1f2937"/>`;
    if (k === 'chassis') return s(o.id === 'mini' ? `<circle cx="32" cy="22" r="15" fill="#0f766e"/>${wheel(26, 4)}${wheel(26, 33)}`
      : o.id === 'track' ? `<rect x="10" y="7" width="44" height="7" rx="3" fill="#374151"/><rect x="10" y="30" width="44" height="7" rx="3" fill="#374151"/><rect x="13" y="12" width="38" height="20" rx="4" fill="#0f766e"/>`
      : `<rect x="12" y="11" width="40" height="22" rx="5" fill="#0f766e"/>${o.id === '4wd' ? wheel(15, 4) + wheel(37, 4) + wheel(15, 33) + wheel(37, 33) : wheel(26, 4) + wheel(26, 33) + '<circle cx="15" cy="22" r="3" fill="#6b7280"/>'}`);
    if (k === 'motor') return s(o.id === 'n20' ? `<rect x="14" y="17" width="26" height="11" rx="3" fill="#94a3b8"/><rect x="40" y="19" width="9" height="7" fill="#cbd5e1"/><rect x="49" y="21" width="6" height="3" fill="#475569"/>`
      : o.id === 'metal' ? `<rect x="8" y="13" width="30" height="18" rx="3" fill="#64748b"/><rect x="38" y="15" width="12" height="14" fill="#a3a3a3"/><rect x="50" y="20" width="7" height="4" fill="#475569"/>`
      : `<rect x="10" y="12" width="34" height="20" rx="4" fill="#facc15"/><rect x="44" y="17" width="10" height="10" fill="#e5e7eb"/><rect x="24" y="32" width="6" height="6" fill="#facc15"/>`);
    if (k === 'driver') return s(`<rect x="10" y="8" width="44" height="28" rx="2" fill="${o.id === 'l298' ? '#b91c1c' : '#7c2d12'}"/>${o.id === 'l298' ? '<rect x="22" y="2" width="20" height="14" fill="#111827"/><path d="M22 4h20M22 8h20M22 12h20" stroke="#374151"/>' : '<rect x="24" y="16" width="16" height="12" fill="#111827"/>'}<path d="M12 36v4M18 36v4M24 36v4M40 36v4M46 36v4M52 36v4" stroke="#d4a017" stroke-width="2"/>`);
    if (k === 'board') return s(`<rect x="6" y="6" width="52" height="32" rx="3" fill="${o.id === 'esp32' || o.id === 'pico' ? '#1e293b' : o.id === 'nano' ? '#0b4f7a' : '#0e6fa8'}"/><rect x="24" y="14" width="${o.id === 'mega' ? 18 : 14}" height="14" fill="#111827"/><path d="M10 9h44M10 35h44" stroke="#111827" stroke-width="3" stroke-dasharray="2 2"/>${o.id === 'uno' || o.id === 'mega' ? '<rect x="2" y="12" width="9" height="10" fill="#cbd5e1"/>' : ''}${o.id === 'esp32' ? '<rect x="44" y="10" width="12" height="24" fill="#cbd5e1"/><path d="M47 13h6v4h-6v4h6" stroke="#64748b" fill="none"/>' : ''}`);
    if (k === 'power') return s(o.id === '9v' ? `<rect x="18" y="8" width="28" height="32" rx="3" fill="#1f2937"/><rect x="22" y="3" width="7" height="6" fill="#9ca3af"/><rect x="35" y="3" width="7" height="6" fill="#9ca3af"/><text x="32" y="30" font-size="11" fill="#fbbf24" text-anchor="middle" font-weight="bold">9V</text>`
      : o.id === 'lipo' ? `<rect x="8" y="12" width="44" height="22" rx="3" fill="#2563eb"/><text x="30" y="27" font-size="10" fill="#fff" text-anchor="middle" font-weight="bold">LiPo 2S</text><path d="M52 18h8M52 26h8" stroke="#ef4444" stroke-width="2"/>`
      : o.id === '18650' ? `<rect x="6" y="9" width="48" height="11" rx="5" fill="#16a34a"/><rect x="6" y="24" width="48" height="11" rx="5" fill="#16a34a"/><rect x="54" y="12" width="4" height="5" fill="#9ca3af"/><rect x="54" y="27" width="4" height="5" fill="#9ca3af"/>`
      : [8, 18, 28, 38].map(x => `<rect x="${x + 6}" y="8" width="9" height="28" rx="3" fill="#ea580c"/><rect x="${x + 8}" y="5" width="5" height="4" fill="#9ca3af"/>`).join(''));
    if (k === 'sensor' || k === 'module') return s({
      sonar: '<rect x="6" y="12" width="52" height="20" rx="2" fill="#2563eb"/><circle cx="20" cy="22" r="8" fill="#cbd5e1"/><circle cx="44" cy="22" r="8" fill="#cbd5e1"/><circle cx="20" cy="22" r="4" fill="#64748b"/><circle cx="44" cy="22" r="4" fill="#64748b"/>',
      servo: '<rect x="14" y="14" width="30" height="18" rx="2" fill="#1d4ed8"/><circle cx="24" cy="23" r="5" fill="#f8fafc"/><rect x="22" y="9" width="26" height="5" rx="2" fill="#f8fafc"/><path d="M44 23h12" stroke="#f59e0b" stroke-width="2"/>',
      ir: '<rect x="8" y="10" width="20" height="24" rx="2" fill="#1e3a8a"/><rect x="36" y="10" width="20" height="24" rx="2" fill="#1e3a8a"/><circle cx="18" cy="18" r="3" fill="#111827"/><circle cx="18" cy="27" r="3" fill="#e5e7eb"/><circle cx="46" cy="18" r="3" fill="#111827"/><circle cx="46" cy="27" r="3" fill="#e5e7eb"/>',
      ldr: '<circle cx="20" cy="20" r="9" fill="#fde68a" stroke="#b45309"/><circle cx="44" cy="20" r="9" fill="#fde68a" stroke="#b45309"/><path d="M14 20q3-5 6 0t6 0M38 20q3-5 6 0t6 0" stroke="#b91c1c" fill="none"/><path d="M18 29v10M22 29v10M42 29v10M46 29v10" stroke="#9ca3af" stroke-width="2"/>',
      bump: '<rect x="20" y="16" width="20" height="14" rx="2" fill="#111827"/><path d="M8 12q24-10 48 0" stroke="#e5e7eb" stroke-width="3" fill="none"/><rect x="26" y="10" width="8" height="7" fill="#ef4444"/>',
      imu: '<rect x="12" y="8" width="40" height="28" rx="2" fill="#1d4ed8"/><rect x="26" y="16" width="12" height="12" fill="#111827"/><path d="M14 32h36" stroke="#d4a017" stroke-width="2" stroke-dasharray="2 3"/>',
      enc: '<circle cx="32" cy="22" r="16" fill="#e5e7eb" stroke="#475569"/>' + Array.from({ length: 10 }, (_, i) => `<rect x="31" y="7" width="2" height="6" fill="#111827" transform="rotate(${i * 36} 32 22)"/>`).join(''),
      bt: '<rect x="14" y="6" width="36" height="32" rx="2" fill="#2563eb"/><path d="M28 14l8 7-8 7V14l8 7" stroke="#fff" stroke-width="2" fill="none"/>',
      buzzer: '<circle cx="32" cy="22" r="13" fill="#111827"/><circle cx="32" cy="22" r="3" fill="#374151"/><path d="M50 14q5 8 0 16M54 10q8 12 0 24" stroke="#f59e0b" stroke-width="2" fill="none"/>',
      leds: '<path d="M16 12a6 6 0 0 1 12 0v14H16zM36 12a6 6 0 0 1 12 0v14H36z" fill="#fef9c3" stroke="#eab308"/><path d="M19 26v12M25 26v10M39 26v12M45 26v10" stroke="#9ca3af" stroke-width="2"/>',
      oled: '<rect x="8" y="6" width="48" height="32" rx="2" fill="#1e3a8a"/><rect x="12" y="10" width="40" height="20" fill="#020617"/><path d="M15 16h20M15 22h28" stroke="#38bdf8" stroke-width="2"/>',
      grip: '<rect x="24" y="22" width="16" height="16" fill="#1d4ed8"/><path d="M26 22l-8-16M38 22l8-16" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>',
    }[o.id] || '');
    return s(`<rect x="14" y="10" width="36" height="24" rx="12" fill="#0f766e"/>`);
  }

  // The nine workshop steps: each is a short lesson that explains the choice before you make it.
  const STEPS = [
    { k: 'chassis', t: 'الهيكل', lesson: 'كل روبوت بعجلتين يتحرك بطريقة «القيادة التفاضلية»: لا يوجد مقود. إذا دارت العجلتان بنفس السرعة يسير مستقيماً، وإذا اختلفت السرعتان يلتف، وإذا دارتا بعكس بعض يدور حول نفسه. لهذا يُختار الهيكل قبل أي شيء: هو الذي يحدد كيف سيلتف الروبوت وكم يزن.', think: 'روبوت سيعمل على سجاد سميك وعليه عتبات صغيرة: أي هيكل تختار؟ ولماذا لا يصلح الصغير الدائري؟' },
    { k: 'motor', t: 'المحركات', lesson: 'المحرك يعطيك أحد شيئين على حساب الآخر: السرعة (لفات في الدقيقة) أو العزم (قوة الدفع). علبة التروس تبادل بينهما. محرك سريع بعزم قليل يقف عاجزاً إذا ثقل الروبوت، ومحرك قوي بطيء ممتاز للسومو.', think: 'إذا ضاعفت وزن الروبوت، ماذا يحدث للسرعة مع محرك N20؟ جرّب وانظر إلى رقم السرعة في التقرير.' },
    { k: 'driver', t: 'مشغّل المحركات', lesson: 'رجل Arduino تعطي 20 مللي أمبير والمحرك يحتاج 200 أو أكثر. المشغّل (جسر H) يأخذ الأوامر الصغيرة من Arduino ويفتح للمحرك تياراً كبيراً من البطارية، ويعكس الاتجاه بتبديل القطبية. لكن كل مشغّل يأكل جزءاً من الجهد.', think: 'لماذا يصبح الروبوت أسرع عند تبديل L298N بـ TB6612 دون تغيير المحرك ولا البطارية؟' },
    { k: 'board', t: 'العقل', lesson: 'المتحكم ينفّذ الكود ويقرأ الحساسات ويأمر المشغّل. اختره بعدد الأرجل التي تحتاجها، وجهده (5 أو 3.3 فولت)، وما فيه من اتصال لاسلكي. الأكبر ليس الأفضل: وزن زائد وأرجل فارغة.', think: 'كم رجلاً يحتاج روبوتك الآن؟ انظر إلى «الأرجل» في التقرير، ثم قرر: هل يكفي Nano؟' },
    { k: 'power', t: 'الطاقة', lesson: 'البطارية تُقاس بالجهد (فولت) والسعة (mAh) والمقاومة الداخلية. المقاومة الداخلية هي السر: عندما تسحب المحركات تياراً كبيراً، ينخفض جهد البطارية الضعيفة فجأة فيُعاد تشغيل Arduino أو يبطؤ الروبوت.', think: 'سعة 2000 mAh وروبوت يسحب 500 mA: كم دقيقة يعمل؟ قارن حسابك بعمر البطارية في التقرير.' },
    { k: 'sensor', t: 'الحساسات', multi: true, lesson: 'الحساسات هي ما يعرفه الروبوت عن العالم. لا يوجد حساس كامل: الصدى يرى بعيداً لكن بزاوية ضيقة، ومفتاح الصدمة لا يخطئ لكنه يعرف متأخراً، وحساس الخط يرى ما تحته فقط. المهندس يجمع حساسين يغطي كل منهما ضعف الآخر.', think: 'ما الذي لا يستطيع حساس المسافة رؤيته؟ (فكّر في جسم رفيع جداً، أو قماش يمتص الصوت). أي حساس يكمّله؟' },
    { k: 'module', t: 'وحدات إضافية', multi: true, lesson: 'الوحدات تجعل الروبوت يتواصل: بلوتوث يستقبل أوامرك، جرس وأضواء تخبرك بما يقرره، شاشة تعرض القيم. انتبه: كل وحدة تأخذ أرجلاً وتياراً، وبعضها يتشارك نفس الأرجل.', think: 'أضف الشاشة والجيروسكوب معاً: لماذا لا يظهر تعارض في الأرجل رغم أنهما على A4 وA5 نفسيهما؟' },
    { k: 'behavior', t: 'السلوك', lesson: 'السلوك هو الخوارزمية: حلقة لا تنتهي من «اقرأ، قرّر، تحرّك». المختبر يكتب لك كوداً أولياً لكل سلوك ويضبط أرقامه على تصميمك (مثل زمن استدارة 90 درجة). كل سلوك يحتاج حساسات معينة، فراقب التقرير.', think: 'كيف تحل المتاهة بحساس مسافة واحد ثابت بلا سيرفو؟ (تلميح: الروبوت كله يستطيع أن يدور لينظر).' },
    { k: 'test', t: 'اختبر', lesson: 'الآن شغّل روبوتك في الحلبة. الكود أسفل الحلبة: عدّله وشغّله مرة أخرى. المهندس لا يقبل «يعمل تقريباً»: راقب الاصطدامات والوقت، وغيّر رقماً واحداً في كل مرة.', think: 'غيّر رقم TURN90 إلى نصفه: ماذا يحدث؟ ولماذا لا يعمل الرقم نفسه على هيكل آخر؟' },
  ];

  function RoboDesign(host) {
    const IC = window.RB_IC || {}, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const KEY = 'robo-design', COLORS = ['#0f766e', '#2563eb', '#dc2626', '#f59e0b', '#7c3aed', '#14213D'];
    const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
    let d = Object.assign({ name: 'روبوتي الأول', color: COLORS[0], chassis: '2wd', board: 'nano', motor: 'tt', driver: 'tb6612', power: '18650', behavior: 'avoid', sensors: ['sonar'], step: 0, project: null }, saved);
    d.sensors = d.sensors.filter(extra);
    host.innerHTML = `
      <div class="rd-head"><div><h2>${IC.robot || ''} ورشة تصميم الروبوت</h2><p class="muted">صمّم روبوتك خطوة بخطوة مثل مهندس: في كل خطوة تتعلم لماذا تختار، ويكبر المخطط أمامك. ثم شغّله في الحلبة بكود كُتب لتصميمك، وعدّله كما تشاء.</p></div></div>
      <div class="rd-projects" id="rdProjects" aria-label="مشاريع كبرى"></div>
      <ol class="rd-steps" id="rdSteps"></ol>
      <div class="rd-grid">
        <div class="rd-lessonpane" id="rdLesson"></div>
        <div class="rd-main">
          <div class="rd-arena"><canvas id="rdCanvas" width="900" height="560" tabindex="0" aria-label="المخطط والحلبة"></canvas>
            <div class="rd-hud" id="rdHud"></div><div class="rd-goal" id="rdGoal" hidden></div>
            <div class="rd-pad" id="rdPad" hidden><button type="button" data-cmd="F" aria-label="أمام">▲</button><button type="button" data-cmd="L" aria-label="يسار">◀</button><button type="button" data-cmd="S" aria-label="قف">■</button><button type="button" data-cmd="R" aria-label="يمين">▶</button><button type="button" data-cmd="B" aria-label="خلف">▼</button></div></div>
          <div class="rd-bar"><div class="rb-seg rd-viewseg"><button type="button" data-mode="blue">المخطط</button><button type="button" data-mode="arena">الحلبة</button></div>
            <button type="button" class="btn pri" id="rdRun">${IC.play || ''} شغّل</button><button type="button" class="btn" id="rdReset">${IC.undo || ''} من البداية</button>
            <button type="button" class="btn rd-ask" id="rdAsk">${IC.chat || ''} رأي المساعد</button></div>
          <div class="rd-metrics" id="rdMetrics"></div>
        </div>
      </div>
      <div class="rd-report" id="rdReport"></div>
      <details class="rb-acc rd-codeacc" id="rdCodeAcc"><summary><span class="rb-acc-i">${IC.code || ''}</span><span class="rb-acc-t"><b>كود الروبوت</b><small>كُتب لتصميمك وضُبطت أرقامه عليه. عدّله ثم شغّل، والروبوت ينفّذ كودك أنت.</small></span><span class="rb-acc-c"></span></summary>
        <div class="rb-codebox"><div class="rb-codebar"><span dir="ltr">robot.ino</span><span class="rb-codeacts"><button type="button" class="rb-copy" id="rdRegen">${IC.undo || ''}من التصميم</button><button type="button" class="rb-copy" id="rdCopy">${IC.copy || ''}نسخ</button><button type="button" class="rb-copy" id="rdPrint">اطبع التقرير</button></span></div>
          <div class="rb-ed"><pre class="rb-gut" id="rdGut" aria-hidden="true"></pre><textarea id="rdCode" dir="ltr" spellcheck="false" autocomplete="off" aria-label="كود الروبوت"></textarea></div>
          <div class="rb-codetools"><button type="button" class="btn pri" id="rdRunCode">${IC.play || ''} شغّل كودي</button><button type="button" class="btn" id="rdExplain">${IC.chat || ''} اشرح لي الكود</button><button type="button" class="btn" id="rdReview">${IC.search || ''} راجع كودي</button></div>
          <div class="rb-codemsg" id="rdMsg" aria-live="polite"></div></div>
        <pre class="rd-serial" id="rdSerial" dir="ltr" aria-label="الشاشة التسلسلية"></pre>
      </details>`;
    const $h = s => host.querySelector(s), ed = $h('#rdCode'), C = window.RoboCode;
    let S = spec(d), edited = false, result = null;
    const P = () => PROJECTS.find(p => p.id === d.project);
    const save = () => localStorage.setItem(KEY, JSON.stringify(d));
    const arena = Arena({
      canvas: $h('#rdCanvas'),
      onError: e => { const w = C.why(e); runBtn(false); msg([{ kind: 'bad', msg: 'توقف الروبوت: ' + w.msg, hint: w.hint }]); $h('#rdCodeAcc').open = true; },
      onSerial: ser => { const p = $h('#rdSerial'); p.textContent = ser.slice(-30).join('\n'); p.scrollTop = p.scrollHeight; },
      onTick: st => hud(st),
    });
    const sceneId = () => (P() ? P().scene : S.be.scene);

    function hud(st) {
      const t = st.t / 1000, parts = [`${IC.flag || ''} ${t.toFixed(1)} ث`, `${(st.dist / 100).toFixed(2)} م`, `اصطدام ${st.hits}`];
      if (arena.scene.line) parts.push(`على الخط ${st.lineT ? Math.round((100 * st.line) / st.lineT) : 0}%`);
      $h('#rdHud').innerHTML = arena.mode === 'arena' ? parts.map(x => `<span>${x}</span>`).join('') : `<span>${IC.layers || ''} ${esc(arena.scene.name)}</span>`;
      const p = P(), g = $h('#rdGoal');
      g.hidden = !p || arena.mode !== 'arena';
      if (p && arena.mode === 'arena') {
        const r = p.goal(st);
        g.className = 'rd-goal' + (r.win ? ' win' : r.lose ? ' lose' : '');
        g.innerHTML = `<b>${esc(p.title)}</b><span>${esc(r.text)}</span><i><u style="width:${Math.round(r.pct * 100)}%"></u></i>${r.win ? `<em>${IC.check || ''} نجحت المهمة في ${t.toFixed(1)} ث</em>` : r.lose ? '<em>لم تنجح هذه المرة: عدّل التصميم أو الكود وأعد المحاولة</em>' : ''}`;
        if ((r.win || r.lose) && arena.running && !result) {
          result = r; arena.stop(); runBtn(false);
          if (r.win) { window.SFX && SFX.play('contactor'); const best = JSON.parse(localStorage.getItem('robo-progress') || '{}'); const k = 'p-' + p.id; if (!best[k] || best[k] > st.t) { best[k] = Math.round(st.t); localStorage.setItem('robo-progress', JSON.stringify(best)); } drawProjects(); }
          else window.SFX && SFX.play('trip');
        }
      }
    }
    const runBtn = on => ($h('#rdRun').innerHTML = (on ? IC.stop + ' أوقف' : IC.play + ' شغّل'));
    function start() {
      const r = C.compile(ed.value);
      if (r.errors.length) { $h('#rdCodeAcc').open = true; msg(r.errors.map(x => ({ ...x, kind: 'bad' }))); window.SFX && SFX.play('trip'); return; }
      msg(edited ? [{ kind: 'ok', msg: 'يعمل الروبوت الآن بكودك المعدّل.' }] : null);
      result = null; setMode('arena'); arena.setup(d, sceneId()); arena.start(r.prog); runBtn(true);
      $h('#rdPad').hidden = S.be.id !== 'remote'; if (S.be.id === 'remote') $h('#rdCanvas').focus();
    }
    function setMode(m) { arena.mode = m; host.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m)); if (m === 'blue') { arena.stop(); runBtn(false); $h('#rdPad').hidden = true; } hud(arena.stat); }
    function msg(list) { const b = $h('#rdMsg'); b.innerHTML = (list || []).map(x => `<div class="rb-cm-${x.kind}">${x.line ? `<button type="button" class="rb-ln" data-line="${x.line}">سطر ${x.line}</button>` : ''}<b>${esc(x.msg)}</b>${x.hint ? `<p>${esc(x.hint)}</p>` : ''}</div>`).join(''); }
    const bar = (v, max, good) => `<i style="width:${Math.min(100, (100 * v) / max)}%;background:${good ? '#0f766e' : '#dc2626'}"></i>`;
    function metrics() {
      const s = S, ring = `conic-gradient(${s.score >= 75 ? '#16a34a' : s.score >= 50 ? '#f59e0b' : '#dc2626'} ${s.score * 3.6}deg,#e2e8f0 0)`;
      $h('#rdMetrics').innerHTML = `<div class="rd-score"><div class="rd-ring" style="background:${ring}"><b>${s.score}</b></div><small>تقييم المهندس</small></div>
        ${[['الوزن', s.g + ' غ', bar(s.g, 900, s.load <= 1)], ['التيار', s.mA + ' mA', bar(s.mA, 1800, s.mA < 1200)], ['البطارية', s.life + ' دقيقة', bar(s.life, 180, s.life >= 25)], ['السرعة', s.speed + ' سم/ث', bar(s.speed, 110, s.speed >= 15)],
          ['جهد المحرك', s.vm.toFixed(1) + ' V', bar(s.vm, 8, s.vm >= 4.5)], ['الأرجل', `<span dir="ltr">${s.pins} / ${s.bd.pins}</span>`, bar(s.pins, s.bd.pins, s.pins <= s.bd.pins && !s.clash.length)], ['التكلفة', s.$ + ' $', bar(s.$, 150, true)]]
          .map(([k, v, b]) => `<div><small>${k}</small><b>${v}</b><span>${b}</span></div>`).join('')}`;
      $h('#rdReport').innerHTML = `<h3>${IC.search || ''} ملاحظات المهندس على تصميمك</h3><ul class="rb-rev">${s.W.map((w, i) => `<li class="rb-rev-${w.k}">${IC[{ bug: 'bug', warn: 'alert', tip: 'bulb', ok: 'check' }[w.k]] || ''}<span>${esc(w.t)}</span>${w.fix ? `<button type="button" class="rd-fix" data-fix="${i}">طبّق الحل</button>` : ''}</li>`).join('')}</ul>`;
    }
    function drawSteps() {
      $h('#rdSteps').innerHTML = STEPS.map((x, i) => `<li><button type="button" data-step="${i}" class="${i === d.step ? 'on' : i < d.step ? 'done' : ''}"><span>${i < d.step ? IC.check || '' : i + 1}</span><small>${x.t}</small></button></li>`).join('');
      const x = STEPS[d.step], opts = x.k === 'test' ? null : CAT[x.k];
      const chips = o => (x.k === 'behavior' ? '' : [o.g != null && o.g + ' غ', o.mA != null && o.mA + ' mA', o.rpm && o.rpm + ' rpm', o.drop != null && '−' + o.drop + ' V', o.pins && (typeof o.pins === 'number' ? o.pins + ' رجل' : o.pins.map(PINNAME).join(' ')), o.mAh && o.mAh + ' mAh', o.v && o.v + ' V', o.$ != null && o.$ + ' $'].filter(Boolean).map(c => `<i dir="ltr">${c}</i>`).join(''));
      const sel = o => (x.multi ? d.sensors.includes(o.id) : d[x.k] === o.id);
      const p = P();
      $h('#rdLesson').innerHTML = `<div class="rd-l-top"><small>الخطوة ${d.step + 1} من ${STEPS.length}</small>${p ? `<span class="rd-l-proj">${IC.flag || ''} ${esc(p.title)}</span>` : ''}</div>
        <h3>${x.t}</h3><p class="rd-l-text">${x.lesson}</p>
        <div class="rd-think">${IC.spark || ''}<span><b>فكّر قبل أن تختار</b>${x.think}</span></div>
        ${opts ? `<div class="rd-cards" role="${x.multi ? 'group' : 'radiogroup'}">${opts.map(o => `<button type="button" class="rd-card${sel(o) ? ' on' : ''}" data-k="${x.k}" data-id="${o.id}" aria-pressed="${sel(o)}">${art(x.k, o)}<b>${esc(o.name)}</b><small>${esc(o.note)}</small><span class="rd-chips">${chips(o)}</span>${o.sim === false ? '<em>تقرير فقط</em>' : ''}</button>`).join('')}</div>`
          : `<div class="rd-final"><label>اسم الروبوت<input id="rdName" maxlength="24" value="${esc(d.name)}"></label><div class="rd-colors" role="radiogroup" aria-label="لون الهيكل">${COLORS.map(c => `<button type="button" role="radio" data-color="${c}" style="--c:${c}" aria-checked="${c === d.color}" aria-label="لون"></button>`).join('')}</div>
            <p>${p ? esc(p.story) : 'اختر مهمة كبرى من الأعلى لتحصل على هدف ووقت، أو شغّل روبوتك بحرية.'}</p></div>`}
        <div class="rd-l-nav">${d.step ? `<button type="button" class="btn" data-go="-1">السابق</button>` : '<span></span>'}${d.step < STEPS.length - 1 ? `<button type="button" class="btn pri" data-go="1">التالي: ${STEPS[d.step + 1].t}</button>` : `<button type="button" class="btn pri" id="rdRun2">${IC.play || ''} شغّل في الحلبة</button>`}</div>`;
      arena.focus = x.k === 'test' || x.k === 'behavior' ? null : x.k;
      if (x.k !== 'test' && arena.mode !== 'blue' && !arena.running) setMode('blue');
    }
    function drawProjects() {
      const best = JSON.parse(localStorage.getItem('robo-progress') || '{}');
      $h('#rdProjects').innerHTML = `<div class="rd-pj-head"><b>${IC.flag || ''} مشاريع كبرى</b><small>كل مشروع يبدأ بتصميم مقترح وهدف يُقاس. غيّر ما تشاء وحاول أن تتفوق عليه.</small></div><div class="rd-pj-row">${PROJECTS.map(p => `<button type="button" class="rd-pj${d.project === p.id ? ' on' : ''}" data-project="${p.id}"><span class="rd-pj-i">${IC[p.icon] || ''}</span><b>${esc(p.title)}</b><small>${esc(p.story)}</small><span class="rd-pj-meta"><i>${esc(p.level)}</i>${best['p-' + p.id] ? `<i class="ok">${IC.check || ''} ${(best['p-' + p.id] / 1000).toFixed(1)} ث</i>` : ''}</span></button>`).join('')}</div>`;
    }
    const gutter = () => { $h('#rdGut').textContent = ed.value.split('\n').map((_, i) => i + 1).join('\n'); $h('#rdGut').scrollTop = ed.scrollTop; };
    function sync(regen) {
      S = spec(d); save();
      if (regen || !edited) { ed.value = sketch(d, d.name); edited = false; gutter(); }
      if (!arena.running) arena.setup(d, sceneId());
      metrics(); drawSteps(); drawProjects(); hud(arena.stat);
    }
    // apply a fix the advisor or the report suggests: { set: [k, id] } | { add: id } | { del: id }
    function apply(f) {
      if (f.set) d[f.set[0]] = f.set[1];
      if (f.add && !d.sensors.includes(f.add)) d.sensors = [...d.sensors, f.add];
      if (f.del) d.sensors = d.sensors.filter(x => x !== f.del);
      sync(); window.SFX && SFX.play('relay');
    }
    // the chosen part flies from its card onto the robot on the blueprint, like mounting it by hand
    function mount(card) {
      const art = card.querySelector('svg'), cv = $h('#rdCanvas'); if (!art || !cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (arena.mode !== 'blue') setMode('blue');
      const a = art.getBoundingClientRect(), r = cv.getBoundingClientRect(), g = art.cloneNode(true);
      Object.assign(g.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', zIndex: 60, pointerEvents: 'none' });
      document.body.appendChild(g); window.SFX && SFX.play('relay');
      const dx = r.left + r.width / 2 - a.left - a.width / 2, dy = r.top + r.height * 0.52 - a.top - a.height / 2;
      g.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 80}px) scale(1.25)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.45)`, opacity: 0 }], { duration: 650, easing: 'ease-in-out', fill: 'forwards' }); setTimeout(() => g.remove(), 700);
    }
    host.addEventListener('click', e => {
      const t = e.target;
      const c = t.closest('.rd-card'); if (c) { const k = c.dataset.k, id = c.dataset.id, adding = (k === 'sensor' || k === 'module') ? !d.sensors.includes(id) : d[k] !== id; if (k === 'sensor' || k === 'module') d.sensors = d.sensors.includes(id) ? d.sensors.filter(x => x !== id) : [...d.sensors, id]; else d[k] = id; if (adding) mount(c); sync(); return; }
      const st = t.closest('[data-step]'); if (st) { d.step = +st.dataset.step; save(); drawSteps(); if (STEPS[d.step].k === 'test') setMode('arena'); return; }
      const go = t.closest('[data-go]'); if (go) { d.step = Math.max(0, Math.min(STEPS.length - 1, d.step + +go.dataset.go)); save(); drawSteps(); if (STEPS[d.step].k === 'test') setMode('arena'); $h('#rdSteps').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      const pj = t.closest('[data-project]'); if (pj) { const p = PROJECTS.find(x => x.id === pj.dataset.project); if (d.project === p.id) { d.project = null; sync(); return; } Object.assign(d, JSON.parse(JSON.stringify(p.d)), { project: p.id, step: STEPS.length - 1 }); edited = false; sync(true); setMode('arena'); return; }
      const col = t.closest('[data-color]'); if (col) { d.color = col.dataset.color; sync(); return; }
      const m = t.closest('[data-mode]'); if (m) { setMode(m.dataset.mode); return; }
      const fx = t.closest('.rd-fix'); if (fx) { apply(S.W[+fx.dataset.fix].fix); return; }
      if (t.closest('#rdRun2')) { start(); return; }
      const ln = t.closest('.rb-ln'); if (ln) { const n = +ln.dataset.line, L = ed.value.split('\n'), a = L.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0); ed.focus(); ed.setSelectionRange(a, a + L[n - 1].length); }
    });
    host.addEventListener('input', e => { if (e.target.id === 'rdName') { d.name = e.target.value; save(); if (!edited) { ed.value = sketch(d, d.name); gutter(); } } });
    $h('#rdRun').onclick = () => (arena.running ? (arena.stop(), runBtn(false)) : start());
    $h('#rdRunCode').onclick = start;
    $h('#rdReset').onclick = () => { arena.stop(); runBtn(false); arena.setup(d, sceneId()); result = null; hud(arena.stat); };
    $h('#rdPrint').onclick = () => {
      if (!root.ArdMentor) return;
      const was = arena.mode; setMode('blue'); arena.draw(); const img = $h('#rdCanvas').toDataURL('image/png'); if (was !== 'blue') setMode(was);
      root.ArdMentor.print({ title: d.name || 'روبوتي', sub: 'ورشة تصميم الروبوت · مختبر الروبوتات', who: localStorage.getItem('ard-who') || localStorage.getItem('site-user') || '', img,
        parts: [[S.ch.name, 1, 'الهيكل'], [S.mo.name, S.ch.motors, 'المحركات'], [S.dr.name, 1, 'مشغّل المحركات'], [S.bd.name, 1, 'المتحكم'], [S.pw.name, 1, 'البطارية'], ...S.X.map(x => [x.name, 1, CAT.sensor.includes(x) ? 'حساس' : 'وحدة'])],
        facts: [['التقييم', S.score + ' / 100'], ['الوزن', S.g + ' غ'], ['التيار', S.mA + ' mA'], ['البطارية', S.life + ' دقيقة'], ['السرعة', S.speed + ' سم/ث'], ['التكلفة', S.$ + ' $'], ['السلوك', S.be.name], ['الأرجل', S.pins + ' / ' + S.bd.pins]],
        circuit: [{ name: 'ملاحظات المهندس على التصميم', lines: S.W.map(w => w.t) }], code: ed.value });
    };
    $h('#rdRegen').onclick = () => { sync(true); msg([{ kind: 'ok', msg: 'أُعيد كتابة الكود من التصميم.' }]); };
    $h('#rdCopy').onclick = () => navigator.clipboard && navigator.clipboard.writeText(ed.value).then(() => msg([{ kind: 'ok', msg: 'نُسخ الكود. الصقه في Arduino IDE.' }]));
    ed.addEventListener('input', () => { edited = true; gutter(); });
    ed.addEventListener('scroll', () => ($h('#rdGut').scrollTop = ed.scrollTop));
    ed.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); ed.setRangeText('  ', ed.selectionStart, ed.selectionEnd, 'end'); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); start(); } });
    // remote driving: hold a pad button or an arrow key
    const pad = $h('#rdPad'), keyCmd = { ArrowUp: 'F', ArrowDown: 'B', ArrowLeft: 'L', ArrowRight: 'R', ' ': 'S' };
    pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-cmd]'); if (b) { arena.command(b.dataset.cmd); b.setPointerCapture(e.pointerId); } });
    pad.addEventListener('pointerup', e => { if (e.target.closest('[data-cmd]')) arena.command('S'); });
    $h('#rdCanvas').addEventListener('keydown', e => { if (keyCmd[e.key] && !pad.hidden) { e.preventDefault(); if (!e.repeat) arena.command(keyCmd[e.key]); } });
    $h('#rdCanvas').addEventListener('keyup', e => { if (keyCmd[e.key] && !pad.hidden) arena.command('S'); });
    // the assistant: explains the code, reviews it, and gives design advice with one-click fixes
    const tell = h => (window.coachShow ? window.coachShow(h, 120000, '✓ فهمت') : msg([{ kind: 'tip', msg: h.replace(/<[^>]+>/g, ' ') }]));
    const revHtml = () => { const er = C.lint(ed.value); return er.length ? `<ul>${er.map(x => `<li><b>سطر ${x.line}:</b> ${esc(x.msg)} <span class="muted">${esc(x.hint)}</span></li>`).join('')}</ul>` : `<ul class="rb-rev">${C.review(ed.value).map(x => `<li class="rb-rev-${x.kind}"><span>${esc(x.text)}</span></li>`).join('')}</ul>`; };
    $h('#rdExplain').onclick = () => tell(`<b>كيف يفكر كود «${esc(d.name)}»</b><p class="muted">الروبوت يكرر loop() عشرات المرات في الثانية: يقرأ حساساته، يقرر، ثم يحرّك العجلات عبر drive().</p><ol class="rb-explain">${C.explain(ed.value).map(x => `<li><code dir="ltr">${esc(x.code)}</code><span>${esc(x.text)}</span></li>`).join('')}</ol><p><b>مراجعة المبرمج</b></p>${revHtml()}<p><b>جرّب:</b> غيّر SPEED أو TURN90 أو مسافة القرار، وشغّل ولاحظ كيف يتغير السلوك.</p>`);
    $h('#rdReview').onclick = () => { const er = C.lint(ed.value); msg(er.length ? er.map(x => ({ ...x, kind: 'bad' })) : C.review(ed.value).map(x => ({ kind: x.kind, msg: x.text }))); tell(`<b>مراجعة كود الروبوت</b>${revHtml()}`); };
    $h('#rdAsk').onclick = () => {
      const s = S, fixes = s.W.map((w, i) => [w, i]).filter(([w]) => w.fix);
      tell(`<b>رأيي في «${esc(d.name)}»</b><p>${s.score >= 85 ? 'تصميم متوازن. ' : s.score >= 60 ? 'تصميم جيد، وفيه ما يمكن تحسينه. ' : 'قبل أن تشتري القطع، صحّح هذه النقاط. '}يزن ${s.g} غراماً، يسحب ${s.mA} مللي أمبير، ويعمل نحو ${s.life} دقيقة بسرعة ${s.speed} سم/ث.</p>
        ${fixes.length ? `<ol class="rd-advice">${fixes.map(([w, i]) => `<li><span>${esc(w.t)}</span><button type="button" class="btn sm pri" data-rd-fix="${i}">طبّق</button></li>`).join('')}</ol>` : '<p>لا أقترح تغييرات الآن. جرّب مشروعاً كبيراً من الأعلى.</p>'}
        <p class="muted"><b>فكّر كمهندس:</b> غيّر جزءاً واحداً فقط ثم راقب أي الأرقام تغيّر. هكذا تفهم العلاقة بين القطع.</p>`);
    };
    document.addEventListener('click', e => { const b = e.target.closest('[data-rd-fix]'); if (b && S.W[+b.dataset.rdFix] && S.W[+b.dataset.rdFix].fix) { apply(S.W[+b.dataset.rdFix].fix); b.textContent = '✓ طُبّق'; b.disabled = true; } });
    (window.COACH ||= []).push(() => (host.isConnected && !(host.closest('.rx-sec') || {}).hidden ? S.W.filter(w => w.k === 'bug').slice(0, 1).map(w => ({ id: 'design-' + w.t.length, title: 'مشكلة في تصميم الروبوت', think: 'قبل أن تشتري القطع: هل كل جزء يستطيع أن يخدم الآخر؟ فكّر في الطاقة والأرجل والوزن.', hint: w.t, fix: 'اضغط «طبّق الحل» بجانب الملاحظة في التقرير، وراقب التقييم يرتفع.' })) : []));
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting && arena.running) { arena.stop(); runBtn(false); } })).observe($h('#rdCanvas'));
    sync(false); setMode(STEPS[d.step].k === 'test' ? 'arena' : 'blue');
    return { spec: () => S, apply, start };
  }

  const api = { CAT, PIN, STEPS, PROJECTS, SCENES, spec, sketch, turnMs, Arena, art, RoboDesign };
  if (typeof module !== 'undefined') module.exports = api; else Object.assign(root, { RoboDesign, RoboDesignLib: api });
})(typeof window !== 'undefined' ? window : globalThis);
