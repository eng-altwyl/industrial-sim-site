/* English version of the classic-course lessons k1–k11 and b1–b18 (sections A and B) and of the photo markers.
   Loaded only in English mode (lesson.html, courses.html): it replaces the Arabic text of the same lesson fields,
   gallery items (same order), diagnosis cards, quiz (same answers order) and the photo markers (same order). */
(function () {
  const SEC_A = 'A. Know the parts in practice', SEC_B = 'B. Basic classic control panels', SEC_C = 'C. Advanced panels and diagnosis';
  const ASSEMBLY = `<ol><li><b>Plan on paper:</b> place every part on the mounting plate: breakers at the top, then contactors and timers, terminals at the bottom. Leave 30-40% spare space.</li>
<li><b>Rails and ducts:</b> cut the DIN rail and wiring duct to size and screw them down, leaving about 40-50 mm between duct and parts for the wires.</li>
<li><b>Mount the parts</b> in the order of the drawing, each with a name label (Q1, K1, F1, KT1...).</li>
<li><b>Wire the power circuit first</b> with the right cross-section and colours, then <b>the control</b> with 1 mm² or 1.5 mm² red wire, and neutral in blue.</li>
<li><b>Every flexible wire gets a ferrule</b> crimped with the proper tool, and a number at both ends matching its node in the drawing.</li>
<li><b>Tighten to the rated torque</b>, then tug every wire by hand to be sure it holds.</li>
<li><b>Dead test:</b> ohmmeter on each control line (below), then the megger for insulation.</li>
<li><b>First power-up:</b> motor disconnected first to try the control alone, then the motor, with the clamp meter on the phases.</li></ol>`;
  const L = {
    k1: { section: SEC_A, title: 'What are voltage, current and resistance?',
      explain: `<p>Before any panel, a professional designer thinks in three quantities only. Understand them well and you will understand every fault after them.</p>
<ul><li><b>Voltage V (volt):</b> the "pressure" that pushes the charges. Always measured <b>between two points</b>, in parallel. In our panels: 230 V between phase and neutral, 400 V between two phases.</li>
<li><b>Current I (ampere):</b> the amount of charge passing each second. Measured <b>inside the circuit</b> (in series) or with a clamp around one wire. Current is what heats the cable and burns parts.</li>
<li><b>Resistance R (ohm):</b> how much a material opposes current. Copper has very little, a contactor coil has hundreds of ohms, an insulator has megohms.</li></ul>
<p><b>Ohm's law:</b> V = I × R. Practical example: a relay coil of 650 Ω on 230 V draws about 230 ÷ 650 ≈ 0.35 A (on AC the impedance is higher than the resistance, so the real current is lower).</p>
<div class="tip">💡 <b>Designer mindset:</b> every part in the panel has a working voltage and a rated current. The first question before fitting anything: what voltage will it see, and what current will flow through it?</div>
<p><b>Short circuit:</b> almost zero resistance between phase and neutral, so the current becomes huge and the breaker must clear it within fractions of a second. <b>Open circuit:</b> infinite resistance, so no current flows even if the voltage is there.</p>
<div class="warn">⚠ Use the ohmmeter only with the circuit <b>switched off</b>. Measuring resistance on a live circuit gives a wrong reading and can damage the meter.</div>`,
      gallery: [
        { t: 'Digital multimeter', d: 'The first tool in any technician\'s bag. It measures AC and DC voltage, resistance and continuity (beep). Choose at least CAT III 600 V for panel work.' },
        { t: 'Digital multimeter with test leads', d: 'The COM socket is always for the black lead, V/Ω for the red. The 10 A socket is only for measuring current in series; forgetting the lead there and then measuring voltage = a short inside the meter.' },
        { t: 'Analogue multimeter (needle)', d: 'Still useful to see a value change or swing quickly, but less accurate. For daily maintenance the digital one is the better choice.' },
      ],
      faults: [
        { s: 'The meter reads 0 V between phase and neutral in a panel that should work', c: 'Breaker off, open neutral, or the meter on the wrong range (DC instead of AC).', k: 'Check the meter on a known source (a socket) first, then measure at the breaker input and output.', f: 'Reset the breaker once you know why it tripped, or repair the neutral, and set the meter to V~.' },
        { s: 'A coil resistance reading shows OL', c: 'The coil is open (burnt) or one of its terminals is not connected.', k: 'Switch off, disconnect one end of the coil and measure between A1 and A2 directly.', f: 'Replace the coil or the part, and find why it burnt (wrong voltage or frequent switching).' },
        { s: 'The resistance reading keeps changing', c: 'The circuit is still live, a capacitor is charged, or your hand touches the probes.', k: 'Confirm 0 V with the voltmeter before switching to Ω.', f: 'Switch off, wait for capacitors to discharge, and hold the probes by their insulation only.' },
      ],
      example: 'Choose "📏 Voltmeter" and measure X1.L1 to X1.N, then X1.L1 to X1.L2. Then switch the breakers off, choose "Ω Ohmmeter" and measure K1.A1 to K1.A2.',
      quiz: [
        ['Voltage is measured:', ['Inside the wire, in series', 'Between two points, in parallel', 'With the clamp around the wire'], 'Voltage is a difference between two points, so the voltmeter goes across two points without opening the circuit.'],
        ['What heats the cable and burns parts?', ['Voltage', 'Current', 'Frequency'], 'Heat in a conductor grows with the square of the current (I²R), so current sets the cable size.'],
        ['An ohmmeter reading of OL on a coil means:', ['The coil is fine', 'The coil is shorted', 'The coil is open'], 'OL means a resistance beyond the meter\'s range, i.e. no path: the coil is open (burnt).'],
        ['When do we measure resistance?', ['With the circuit live, to see the truth', 'Only with the circuit switched off', 'It does not matter'], 'The ohmmeter injects its own small current; any outside voltage spoils the reading and can damage the meter.'],
      ] },
    k2: { section: SEC_A, title: 'Types of electric current',
      explain: `<p>The type of current decides the parts you choose: a 24 V DC coil does not work on 24 V AC, and a breaker made for AC may not quench a DC arc.</p>
<ul><li><b>Direct current DC:</b> one fixed direction, from batteries and power supplies. In modern control <b>24 V DC</b> is the standard for sensors, PLCs and small relays because it is safe and stable.</li>
<li><b>Alternating current AC:</b> reverses direction 60 times a second (60 Hz in Saudi Arabia, 50 Hz in most other Arab countries). It is what the grid supplies because transformers step it up and down easily.</li>
<li><b>Single phase (1Ph):</b> phase + neutral = 230 V. For lighting, sockets and classic control circuits.</li>
<li><b>Three phase (3Ph):</b> three phases 120° apart, 400 V between any two (230 × √3). Gives constant power and a rotating field that turns an induction motor with no extra parts.</li></ul>
<table><tr><th>System</th><th>Voltage</th><th>Use</th></tr><tr><td>24 V DC</td><td>Safe</td><td>PLC, sensors, relays, modern pilot lights</td></tr><tr><td>230 V AC 1Ph</td><td>Phase to neutral</td><td>Classic control circuits, lighting, sockets</td></tr><tr><td>400 V AC 3Ph</td><td>Phase to phase</td><td>Motors and large loads</td></tr></table>
<div class="tip">💡 <b>Designer mindset:</b> write the voltage of every circuit on the drawing. A very common mistake: ordering a contactor with a 24 V DC coil and feeding it from a 230 V AC control circuit, where it burns at once.</div>
<p><b>Phase sequence:</b> the order L1-L2-L3 sets the motor's direction. Swapping any two phases reverses it, so the sequence is checked with a phase-rotation tester before connecting a pump or compressor that must turn one way.</p>`,
      gallery: [
        { t: 'Phase-rotation tester', d: 'Connects to L1 L2 L3 and shows whether the rotation is clockwise. Essential before running a pump, compressor or fan, which are damaged or useless when turning backwards.' },
        { t: 'Three-phase power cables', d: 'Note the inner insulation colours: brown, black and grey for phases, blue for neutral, green/yellow for earth. The colour tells you the conductor\'s job before you measure.' },
        { t: 'Three-phase induction motor', d: 'The most common industrial load. It needs 3 phases to build the rotating field; losing one phase while running makes it draw high current and overheat until it burns.' },
      ],
      faults: [
        { s: 'The motor turns the wrong way after cable maintenance', c: 'Two phases swapped when reconnecting.', k: 'Phase-rotation tester at the motor terminals or at the contactor output.', f: 'Swap any two phases on the motor side only (not at the supply, so other loads are not affected).' },
        { s: 'The motor hums and does not start', c: 'Lost phase (blown fuse or a breaker pole not making contact).', k: 'Measure 400 V between each pair of phases at the breaker output, then the contactor, and the current in all three wires with the clamp.', f: 'Switch off at once, repair the missing phase, and make sure the overload trips in this case.' },
        { s: 'A 24 V DC relay coil burnt right after installation', c: 'Fed from 230 V AC or 24 V AC by mistake.', k: 'Read the coil rating and measure the real supply on DC and then AC.', f: 'Replace with a relay of the circuit\'s voltage, and label the circuit with its voltage.' },
      ],
      example: 'Choose "↻ Phase sequence" and click X1.L1, then X1.L2, then X1.L3. Then click them in the order L1, L3, L2 and compare.',
      quiz: [
        ['The voltage between two phases in a 230/400 V system is:', ['230 V', '400 V', '690 V'], 'Phase-to-phase voltage = 230 × √3 ≈ 400 V.'],
        ['Swapping two phases of a motor supply:', ['Burns the motor', 'Reverses the rotation', 'Doubles the speed'], 'The phase order sets the direction of the rotating field; swapping any two reverses it.'],
        ['A relay with a 24 V DC coil fed with 230 V AC:', ['Works normally', 'Burns', 'Is not affected'], 'The voltage is far above its rating and of a different type; the coil burns within moments.'],
        ['Why is 24 V DC preferred for PLC and sensor circuits?', ['It is safe and stable', 'It gives more power', 'It needs no wires'], 'A low voltage that is safe to touch and stable for electronics, the standard in modern automation.'],
      ] },
    k3: { section: SEC_A, title: 'How to calculate electric power and energy',
      explain: `<p>Power calculation is what turns an "installer" into a "designer": from it you choose the breaker, the cable and the contactor.</p>
<ul><li><b>Resistive loads (heater):</b> P = V × I.</li>
<li><b>Single-phase inductive loads:</b> P = V × I × cosφ (power factor).</li>
<li><b>Three phase:</b> P = √3 × V × I × cosφ, so the current is I = P ÷ (1.732 × 400 × cosφ).</li>
<li><b>Motor:</b> the power on its plate is the mechanical output. Electrical input = P ÷ η (efficiency).</li></ul>
<p><b>Worked example:</b> 4 kW motor, 400 V, cosφ = 0.85, η = 0.88.<br>I = 4000 ÷ (1.732 × 400 × 0.85 × 0.88) ≈ <b>7.7 A</b>. Direct-on-line starting current ≈ 6 × 7.7 ≈ 46 A for a few seconds.</p>
<p><b>Energy</b> = power × time (kWh). The same motor running 10 hours a day at full load: 4 ÷ 0.88 × 10 ≈ 45 kWh a day. This is how you estimate a machine's bill and compare two solutions.</p>
<div class="tip">💡 <b>Designer mindset:</b> do not take the current from calculation alone when the motor plate is available: the rated current In is written on it. The calculation is for the first design, the nameplate for the final setting.</div>
<p><b>The golden rule for a 400 V motor:</b> current ≈ 2 × power in kW (4 kW ≈ 8 A). An excellent quick estimate on site.</p>`,
      gallery: [
        { t: 'The motor and its nameplate', d: 'Every motor has a nameplate on its body; look for: power kW, voltage and connection (Δ/Y), current In, cosφ, speed rpm. These numbers are the inputs for choosing the overload, contactor and cable.' },
        { t: 'Measuring the real current with the clamp', d: 'After starting, measure each phase and compare with the calculation: higher than In means the motor is overloaded; phases differing by more than 10% mean a supply or winding problem.' },
        { t: 'Motors from the inside', d: 'The copper windings turn electrical energy into a magnetic field. Their heat grows with the square of the current, which is why protecting them from overload matters most.' },
      ],
      faults: [
        { s: 'The breaker trips only at the moment the motor starts', c: 'The breaker curve cannot carry the starting current (B instead of C or D) or its rating is too small.', k: 'Starting current ≈ 6 × In; compare with the breaker\'s magnetic limit (B: 3-5×, C: 5-10×, D: 10-20×).', f: 'Use a motor protection breaker (MPCB) or a D curve at the right rating.' },
        { s: 'The machine\'s bill is higher than expected', c: 'A motor running unloaded for hours, or a low power factor.', k: 'Measure the current, log the running hours, and work out the kWh.', f: 'Add a timer to stop it when not needed, or an inverter for variable loads such as fans and pumps.' },
        { s: 'The motor current is higher than its nameplate', c: 'Mechanical overload, low voltage, or wrong connection (Y instead of Δ).', k: 'Measure the voltage between phases and the current in all three, and check the mechanical load (bearings, tight belt).', f: 'Fix the mechanical or electrical cause first; do not raise the overload setting to hide it.' },
      ],
      example: 'Enter a 7.5 kW motor and see the calculated current and the suggested breaker, overload and cable. Then compare with the rule "current ≈ 2 × kW".',
      quiz: [
        ['The current of a 4 kW motor on 400 V is about:', ['2 A', '8 A', '20 A'], 'I = P ÷ (√3 × V × cosφ × η) ≈ 7.7 A; the quick rule: 2 × kW.'],
        ['The power written on a motor\'s nameplate is:', ['The electrical input power', 'The mechanical output power', 'The starting power'], 'The nameplate gives the shaft power; the input = P ÷ η.'],
        ['A motor taking 5 kW running 8 hours uses:', ['13 kWh', '40 kWh', '5 kWh'], 'Energy = power × time = 5 × 8 = 40 kWh.'],
        ['A motor\'s direct-on-line starting current is about:', ['The same as the rated current', '6 to 8 times the rated current', 'Half the rated current'], 'At standstill there is no back-EMF, so the motor draws 6-8 × In for a few seconds.'],
      ] },
    k4: { section: SEC_A, title: 'What types of circuit breakers are there?',
      explain: `<p>A breaker is not an on/off switch; its job is to <b>protect the cable</b> (and sometimes the motor or a person) by quickly cutting a dangerous current. Each type has its place:</p>
<ul><li><b>MCB (miniature breaker):</b> up to 125 A, 6 or 10 kA breaking capacity. Thermal protection for overload + magnetic for short circuit. For lighting, sockets and control circuits.</li>
<li><b>MCCB (moulded case):</b> 16 to 1600 A, 25-150 kA breaking capacity, adjustable settings (Ir thermal, Im magnetic). For main and large sub-feeders.</li>
<li><b>ACB (air circuit breaker):</b> 630 to 6300 A. The main breaker of large boards and transformer outputs, with an electronic trip unit, often withdrawable for maintenance.</li>
<li><b>RCD / RCCB:</b> does not protect against overload! It compares outgoing and returning current and trips on earth leakage (30 mA for people, 100-300 mA against fire). <b>RCBO</b> = MCB + RCD in one part.</li>
<li><b>NH fuse:</b> very high breaking capacity at low cost. Type gG general purpose, type aM for motor short-circuit protection only (needs an overload with it).</li>
<li><b>MPCB (motor protection breaker):</b> adjustable thermal set to the motor current + magnetic that rides through starting. Replaces breaker + overload for small and medium motors.</li></ul>
<div class="tip">💡 <b>Designer mindset:</b> ask of every breaker: "what does it protect?". If a cable, size it on the cable; if a motor, choose an MPCB or breaker + overload; if a person, add an RCD.</div>`,
      gallery: [
        { t: 'Two-pole MCB on a DIN rail', d: 'The markings: the letter = curve (B/C/D), the number = rated current, e.g. C16. Used for lighting, sockets and control circuits (Q2 in our panels).' },
        { t: 'Four-pole MCB', d: 'Switches the three phases and the neutral together. Used where the neutral must be isolated too, such as a sub-board feeder.' },
        { t: 'MCCB, moulded case', d: 'For 16 to 1600 A. Choose it when the current exceeds 125 A or you need a higher breaking capacity or adjustable settings.' },
        { t: 'ACB, air circuit breaker', d: 'Main breaker of large boards (630 A and above). Its electronic trip unit allows fine settings and coordination with the breakers below it (selectivity).' },
        { t: 'Withdrawable ACB', d: 'Racks out on rails for maintenance without disconnecting cables. Preferred in plants that cannot afford long stops.' },
        { t: 'RCD / RCCB', d: 'Press the test button T monthly. 30 mA for people on sockets and wet areas. It does not replace an MCB.' },
        { t: 'Four-pole RCD', d: 'For three-phase circuits with neutral. Note IΔn = 0.03 A, the leakage current at which it trips.' },
        { t: 'NH fuses', d: 'Breaking capacity up to 120 kA at low cost. Replaced after blowing, and pulled with a special handle with the load off only.' },
        { t: 'NH fuses of different sizes', d: 'Each size (000, 00, 1, 2...) has its own base and current range. Read the fuse type: gG general, aM for motors.' },
        { t: 'MPCB with its symbol', d: 'Note the dial to set the motor current, and the symbol combining thermal and magnetic protection. It protects both the motor and the cable.' },
        { t: 'Another MPCB model', d: 'Usually mounted directly above the contactor with a link module, forming a neat compact "starter".' },
      ],
      faults: [
        { s: 'The RCD trips now and then for no clear reason', c: 'Earth leakage in a load (heater, submersible pump, wet cable) or a neutral shared between two circuits.', k: 'Disconnect the loads one by one and test each circuit\'s insulation with the megger (above 1 MΩ is acceptable).', f: 'Repair the insulation or separate shared neutrals; do not replace the RCD with a less sensitive one.' },
        { s: 'An MCB gets hot and trips after hours', c: 'A continuous load close to its rating, or a loose terminal screw.', k: 'Measure the current with the clamp, and feel or thermal-image the terminals.', f: 'Tighten terminals to torque; if the load is large, upsize the cable and the breaker together.' },
        { s: 'An NH fuse in one phase keeps blowing', c: 'A short in that phase\'s circuit or a fuse rated below the load.', k: 'Megger the cable and motor, and compare the three phase currents.', f: 'Clear the short; when replacing fuses on a motor replace all three and make sure there is phase-loss protection.' },
      ],
      quiz: [
        ['An RCD (residual current device) protects against:', ['Overload', 'A short between two phases', 'Earth leakage'], 'It compares outgoing and returning current; it does not see overload or phase-neutral shorts, so it needs an MCB with it.'],
        ['For a 1000 A main feeder we choose:', ['MCB', 'MCCB or ACB', 'RCD'], 'MCBs go up to 125 A only. Above that MCCB (up to 1600 A) or ACB for larger currents.'],
        ['An aM type fuse:', ['Protects the motor against short circuit only', 'Protects against overload and short circuit', 'Is for lighting'], 'aM does not protect against overload; it rides through starting and needs an overload with it.'],
        ['A motor protection breaker MPCB combines:', ['Adjustable thermal + magnetic protection', 'Leakage protection only', 'An on switch only'], 'It is set thermally to the motor In and magnetically rides through starting and clears shorts.'],
      ] },
    k5: { section: SEC_A, title: 'How do we choose a circuit breaker?',
      explain: `<p>Choosing a breaker follows fixed steps; take them in the same order every time:</p>
<ol><li><b>Load current Ib:</b> from calculation or the nameplate.</li>
<li><b>Breaker current In:</b> at least Ib, and the rule: <b>Ib ≤ In ≤ Iz</b> where Iz is the cable's current capacity. A breaker larger than the cable = the cable burns before the breaker trips.</li>
<li><b>Curve:</b> B (3-5 × In) for lighting and heaters, C (5-10 × In) for general use, D (10-20 × In) for motors and transformers with high inrush.</li>
<li><b>Breaking capacity Icu:</b> must exceed the prospective short-circuit current at the installation point. Near a transformer it can reach 25 kA or more, so a 6 kA MCB is not enough.</li>
<li><b>Number of poles:</b> 1P for control, 3P for a motor, 4P when the neutral must be switched.</li>
<li><b>Selectivity:</b> the breaker closest to the fault trips first, so the whole plant does not go dark because of one socket.</li></ol>
<p><b>Example:</b> 4 kW motor (In ≈ 8 A) with 48 A starting current: an MCB C16 trips magnetically between 80 and 160 A, so it will not trip at start ✓. But C16 does not protect the motor from overload (the motor burns at a steady 12 A and the breaker does not see it), so we add an <b>overload set to 8 A</b> or use an MPCB.</p>
<div class="tip">💡 Try it in the example: change breaker Q1 to curve B and the motor power, and see what happens at start.</div>`,
      gallery: [
        { t: 'Read it before you fit it', d: 'C16 = curve C, 16 A. The number in the box (e.g. 6000) is the breaking capacity in amps. The right breaker = current + curve + breaking capacity.' },
        { t: 'MCCB with adjustable settings', d: 'When the load is large or you need coordination with breakers below, set Ir to the load current and Im to ride through starting.' },
        { t: 'MPCB for motors', d: 'The best choice for a small or medium motor: set it exactly to the motor In. It protects against overload, short circuit and phase loss.' },
      ],
      faults: [
        { s: 'The motor burnt even though the breaker is fine', c: 'The breaker was chosen to protect the cable only (e.g. C32) and there is no overload set to the motor current.', k: 'Compare the breaker rating with the motor current on its nameplate.', f: 'Add an overload or replace the breaker with an MPCB set to In.' },
        { s: 'A short in the machine tripped the plant\'s main breaker', c: 'No selectivity: the main breaker is faster than the branch breaker.', k: 'Compare the two breakers\' curves and settings.', f: 'Give the main a short delay, or choose breakers of the same make with selectivity tables.' },
        { s: 'The breaker will not stay on (trips the moment it is raised)', c: 'A standing short in the circuit.', k: 'Disconnect the loads, then measure the resistance between phase, neutral and earth in each circuit.', f: 'Do not keep raising the breaker: every attempt weakens its contacts. Clear the short first.' },
      ],
      example: 'Click Q1 and change its trip curve to B, then click M1 and raise the power to 7.5 kW. Raise the breakers and start: what happened at start? Set the curve back to D.',
      quiz: [
        ['The right relation between load current Ib, breaker In and cable Iz:', ['In ≤ Ib ≤ Iz', 'Ib ≤ In ≤ Iz', 'Iz ≤ In ≤ Ib'], 'The breaker is above the load so it does not trip for nothing, and below the cable capacity so it protects it.'],
        ['For a motor with a high starting current we choose curve:', ['B', 'C or D', 'It does not matter'], 'B trips magnetically from 3 × In and may trip at start; D rides through up to 10-20 × In.'],
        ['The breaking capacity Icu must be:', ['Higher than the prospective short-circuit current at the installation point', 'Equal to the load current', 'Lower than In'], 'If the short is larger than the breaker can interrupt, it may explode and not quench the arc.'],
        ['Does a C16 breaker protect an 8 A motor from overload?', ['Yes, fully', 'No, it needs an overload set to 8 A', 'Yes, if the curve is C'], 'Its thermal part trips above 16 A; the motor burns at a steady 12 A without the breaker seeing it.'],
      ] },
    k6: { section: SEC_A, title: 'What types of electric wire are there and how do we choose them?',
      explain: `<p>The cable is the weakest link in the panel: too small and it heats up, the wrong type and it breaks or works loose in the terminal.</p>
<ul><li><b>Solid wire (H07V-U):</b> one conductor. Cheap and stiff, for fixed wiring in walls. Not for panels: it breaks with movement and vibration.</li>
<li><b>Stranded wire (H07V-R):</b> a few thick strands. For large cross-sections.</li>
<li><b>Flexible wire (H07V-K):</b> many fine strands. <b>The standard inside control panels</b> because it bends easily, and it must get a <b>ferrule</b> before the terminal.</li>
<li><b>Multicore cable:</b> several insulated cores in one sheath (e.g. NYY or XLPE). For feeding motors and loads outside the panel.</li></ul>
<table><tr><th>Cross-section (copper)</th><th>Approx. current</th><th>Common use</th></tr><tr><td>0.75 mm²</td><td>8 A</td><td>Signals, light control</td></tr><tr><td>1 - 1.5 mm²</td><td>11 - 15 A</td><td>230 V control circuits</td></tr><tr><td>2.5 mm²</td><td>21 A</td><td>Sockets, small motors</td></tr><tr><td>4 - 6 mm²</td><td>28 - 36 A</td><td>Medium motors</td></tr><tr><td>10 mm²</td><td>50 A</td><td>Feeders</td></tr></table>
<p>The values are approximate and drop with ambient heat and grouped cables. <b>Voltage drop</b> should not exceed about 5% for motors: on long runs you may need a larger section than the heat rating requires.</p>
<p><b>Colours (IEC):</b> L1 brown, L2 black, L3 grey, N blue, PE green/yellow (never used for anything else), control usually red for AC and dark blue for DC.</p>
<div class="tip">💡 Try the "📐 Change cable size" tool in the example: shrink the motor cable and watch its temperature in the system monitor.</div>`,
      gallery: [
        { t: 'Flexible versus solid wire', d: 'The many strands make it flexible for panels and moving parts. Never land it in a terminal without a ferrule: the strands splay and cause a short or come loose.' },
        { t: 'A coil of wire', d: 'Buy from a trusted source and read the print on the insulation: cross-section, voltage (450/750 V) and standard. Fake copper or an undersized section heats up.' },
        { t: 'Multicore power cables', d: 'For feeding motors from the panel. The armour and outer sheath protect against mechanical damage and oil. Size it on current and length together.' },
      ],
      faults: [
        { s: 'Burnt insulation near a terminal', c: 'A loose terminal or no ferrule, so the contact resistance rises and it heats.', k: 'Inspect the terminal, measure its temperature, and measure the voltage drop across it under load.', f: 'Cut off the burnt part, fit a new ferrule, and tighten to torque.' },
        { s: 'The motor starts slowly at the end of a long run', c: 'Large voltage drop from a cable too small for its length.', k: 'Measure the voltage at the panel and at the motor during start and compare.', f: 'Upsize the cable or use a starter that lowers the starting current.' },
        { s: 'Leakage current trips the RCD', c: 'Damaged cable insulation (moisture or a cut).', k: 'Disconnect the cable at both ends and megger each core to earth.', f: 'Replace the cable or the damaged length, and improve the cable entry with a proper gland.' },
      ],
      example: 'Choose 0.75 mm² from the list, then the "📐 Change cable size" tool and click the three motor wires. Start and watch the cable temperature in the system monitor.',
      quiz: [
        ['The standard wire inside control panels:', ['Solid', 'Flexible (fine strands) with a ferrule', 'Any type'], 'Flexible wire takes bending and vibration, and the ferrule stops the strands splaying in the terminal.'],
        ['The earth PE colour:', ['Blue', 'Black', 'Green/yellow'], 'Green/yellow is reserved for earth under IEC and is never used for anything else.'],
        ['A very long motor cable usually needs:', ['A larger section because of voltage drop', 'A smaller section', 'No change'], 'Voltage drop grows with length; the section may be chosen above the heat requirement.'],
        ['The approximate current for 2.5 mm² copper:', ['8 A', '21 A', '50 A'], 'About 21-24 A depending on installation method and temperature.'],
      ] },
    k7: { section: SEC_A, title: 'What is a relay and how do we choose it?',
      explain: `<p>A relay is a switch moved by a small electromagnet: a coil (A1-A2) and contacts. The difference from a contactor is <b>size and current</b>: relay contacts are for signals and small loads (usually up to 10 A resistive), never for running a motor directly.</p>
<p><b>Why use one?</b></p>
<ul><li><b>Multiplying contacts:</b> one sensor or button needs to control three circuits? It drives a relay with three contacts.</li>
<li><b>Isolation and voltage change:</b> a 24 V DC PLC output drives a relay, and the relay contact feeds a 230 V AC contactor coil.</li>
<li><b>Protecting delicate parts:</b> a float switch or limit switch has weak contacts; the relay carries the current for it.</li></ul>
<p><b>Terminal numbers:</b> 11 common (COM), 12 normally closed (NC), 14 normally open (NO). The second contact is 21-22-24, and so on.</p>
<p><b>How to choose:</b></p>
<ol><li>Coil voltage = control circuit voltage (24 V DC or 230 V AC).</li><li>Number and type of contacts (1CO, 2CO, 4CO).</li><li>Contact current and voltage for the load it feeds.</li><li>Mounting: in a DIN socket (easier to replace) or on a PCB.</li><li>Useful extras: LED indicator, diode for DC coils, manual test button.</li></ol>
<div class="tip">💡 <b>Designer mindset:</b> use socket relays in industrial panels: when one fails the technician swaps it in seconds without removing a single wire.</div>`,
      gallery: [
        { t: 'Relays on DIN sockets', d: 'The relay pulls out of its socket and the wires stay in place. The most common form in control panels.' },
        { t: '"Ice cube" relays with their sockets', d: 'Clear covers so you can see the contact move, some with a test button and lamp. Available with 2 or 4 changeover contacts.' },
        { t: 'Slim interface relays', d: 'About 6 mm wide. Used between PLC outputs and loads to save space and isolate. Usually one contact.' },
        { t: 'PCB relay', d: 'Soldered onto an electronic board. You find it inside devices (timers, controllers), not on its own in the panel.' },
      ],
      faults: [
        { s: 'The relay chatters and will not hold', c: 'Low coil voltage, or an AC coil on DC or the reverse.', k: 'Measure the voltage on A1-A2 while operating and compare with the rating.', f: 'Correct the supply or choose a relay of the right voltage.' },
        { s: 'The relay works (LED on) but the load does not', c: 'A worn contact, or wired to NC instead of NO.', k: 'Measure the voltage on 14 while operating, and continuity between 11 and 14.', f: 'Move the wire to 14, or replace the relay if the contact is damaged.' },
        { s: 'A relay contact is welded', c: 'A load above the contact rating (a motor or unprotected inductive load).', k: 'Measure the load current with the clamp and compare with the contact rating.', f: 'Put a contactor on the large load and let the relay drive only its coil.' },
      ],
      example: 'Raise Q1 and Q2 and turn S1 to 1. The pump runs. Click the float switch B1 (tank full): the relay drops, the pump stops and the blue lamp lights.',
      quiz: [
        ['Terminal 11 on a relay is:', ['The common COM', 'NO', 'The coil'], 'Numbering: 1 = common, 2 = NC, 4 = NO, and the first digit is the contact number (11, 21...).'],
        ['Why not run a motor from a relay contact directly?', ['Its contact is for small loads and cannot quench a motor arc', 'It is more expensive', 'It is slow'], 'Relay contacts are usually up to 10 A resistive; a motor needs a contactor with arc chutes.'],
        ['A 24 V DC PLC output must drive a 230 V AC contactor. Between them we put:', ['A timer', 'A relay with a 24 V DC coil', 'A breaker'], 'The relay isolates the two circuits and changes voltage: its coil from the PLC, its contact in the 230 V circuit.'],
        ['The main reason to use socket relays in a panel:', ['Looks', 'Easy replacement without removing wires', 'Price'], 'The relay is pulled and the new one plugged in within seconds, so the machine stops for less time.'],
      ] },
    k8: { section: SEC_A, title: 'How to test a relay',
      explain: `<p>A relay is tested in two stages: <b>de-energised</b>, then <b>energised</b>. Do not judge a relay by its click alone.</p>
<ol><li><b>Coil test (off):</b> ohmmeter between A1 and A2. A 24 V DC coil reads hundreds of ohms, a 230 V AC coil several kilohms. OL = open coil, near zero = shorted coil.</li>
<li><b>Contacts without power:</b> between 11 and 12 continuity (beep), between 11 and 14 nothing (OL).</li>
<li><b>Contacts with the coil energised:</b> feed the coil its voltage (or press the manual test button if it has one). The states must reverse: 11-14 continuity, 11-12 open.</li>
<li><b>Contact resistance:</b> a good contact is below about 0.1-0.5 Ω. A higher or unstable reading means a worn contact.</li>
<li><b>Diode and LED on DC coils:</b> they have polarity. Swapping A1 and A2 can stop it working or damage the diode.</li></ol>
<div class="warn">⚠ When testing inside the panel, switch off first and confirm with the voltmeter. A contact may be connected to another circuit still fed from a second source.</div>
<div class="tip">💡 Try it in the example: choose the ohmmeter, switch the breakers off, and measure KA1.A1 to KA1.A2, then KA1.11 to KA1.12.</div>`,
      gallery: [
        { t: 'The ohmmeter in continuity mode', d: 'The beep lets you watch the terminals, not the screen. Start by touching the two probes together to check the meter.' },
        { t: 'Terminal numbers printed on the relay and socket', d: 'Read the diagram on the side of the relay: it shows which terminal is COM, which is NC and NO, and the two coil terminals.' },
        { t: 'Voltage tester pen', d: 'Gives a quick sign of a live phase, but is not enough to prove a circuit dead before working. Always confirm with the voltmeter.' },
      ],
      faults: [
        { s: 'The ohmmeter reads OL on the relay coil', c: 'Burnt coil.', k: 'Confirm by pulling the relay from its socket and measuring on its pins directly.', f: 'Replace it with one of the same voltage and contacts, and find why it burnt (over-voltage).' },
        { s: 'Continuity between 11 and 14 without power', c: 'A welded contact (fused by over-current).', k: 'Tap the relay and measure again.', f: 'Replace it, and reduce the current on the contact or add a contactor.' },
        { s: 'The relay works in a new socket but not in the old one', c: 'A socket terminal spring loose or broken.', k: 'Measure the voltage on the socket terminals with the relay fitted.', f: 'Replace the socket: it is the cheapest and most neglected part.' },
      ],
      example: 'With the breakers off: choose "Ω Ohmmeter" and measure KA1.A1 to KA1.A2, then KA1.11 to KA1.12, then KA1.11 to KA1.14. What do you expect each reading to be?',
      quiz: [
        ['De-energised relay: between 11 and 12 you read:', ['Continuity', 'OL', 'The coil resistance'], '12 is NC, closed to the common 11 in the normal state.'],
        ['A reading near 0 Ω on coil A1-A2 means:', ['A healthy coil', 'A shorted coil', 'An open coil'], 'A healthy coil has hundreds or thousands of ohms. Near zero means shorted turns.'],
        ['Relay LED on but the load on 14 does not work. First measurement:', ['Replace the relay at once', 'The voltage on 14 while operating', 'Measure the coil'], 'The LED only shows the coil is fed. Measuring on 14 shows whether the contact passes the voltage.'],
        ['On a DC coil with a diode, swapping A1 and A2:', ['Does not matter', 'Can stop it working or damage the diode', 'Reverses the contacts'], 'The diode has polarity; reversed it shorts the supply or blocks the coil.'],
      ] },
    k9: { section: SEC_A, title: 'What is a contactor and how do we choose it?',
      explain: `<p>A contactor is a heavy-duty relay: <b>main contacts</b> (1-2, 3-4, 5-6) for the motor current, arc chutes to quench the arc, and <b>auxiliary contacts</b> for control (13-14 NO, 21-22 NC).</p>
<p><b>Utilisation categories (the heart of the choice):</b></p>
<ul><li><b>AC-1:</b> resistive loads such as heaters. The current here is higher than AC-3 for the same contactor.</li>
<li><b>AC-3:</b> starting and stopping a squirrel-cage motor while running. <b>This is the category you size motors by.</b></li>
<li><b>AC-4:</b> frequent inching (jog) and plugging. More wear, so choose one or two sizes larger.</li></ul>
<p><b>Choosing steps:</b></p>
<ol><li>Contactor AC-3 current ≥ motor current In. 4 kW motor (8 A) → 9 A AC-3 contactor.</li>
<li>Coil voltage = control circuit voltage (230 V AC, or 24 V DC with a PLC).</li>
<li>Required auxiliary contacts: one NO for the seal-in, one NC for interlocking in reversing circuits. An auxiliary block can be added on the front.</li>
<li>Mechanical and electrical life if it switches often.</li></ol>
<div class="tip">💡 <b>Designer mindset:</b> odd numbers come in from the supply (1-3-5), even numbers go out to the load (2-4-6). The last digit of an auxiliary contact tells its type: 3-4 open, 1-2 closed.</div>`,
      gallery: [
        { t: 'A modern contactor', d: 'The size is marked on the front (e.g. 9 A or 4 kW at AC-3). Power terminals at the top and bottom, and A1-A2 for the coil.' },
        { t: 'Contactor parts from the inside', d: 'Coil, fixed and moving iron core, springs, main and auxiliary contacts. Knowing the parts explains the faults: hum = dirty core, sticking = welded contact.' },
        { t: 'An old contactor', d: 'The same design for decades. You will find it in older plants; same wiring logic, but the numbers may differ, so check the part\'s diagram.' },
        { t: 'Contactor with an overload fitted below', d: 'The overload plugs straight into contactor outputs 2-4-6, so the two become one "starter". Their sizes must match.' },
      ],
      faults: [
        { s: 'Loud hum from the contactor', c: 'Dust between the core faces, a broken shading ring, or low coil voltage.', k: 'Measure the coil voltage, and inspect the core faces after switching off.', f: 'Clean the core faces; if it continues, replace the contactor.' },
        { s: 'The motor will not stop with the stop button', c: 'Welded main contacts.', k: 'Cut the control: if voltage stays on 2-4-6 while the coil has dropped, the contacts are welded.', f: 'Switch the breaker off at once, replace the contactor, and choose a larger size if it inches often.' },
        { s: 'The contactor coil burns right after installation', c: 'A 24 V or 110 V coil on 230 V.', k: 'Read the coil voltage on the coil itself (not just the contactor).', f: 'Replace the coil or the contactor with the right voltage.' },
      ],
      example: 'Click K1 to see its properties and the AC-3 note, then click M1 and raise the power to 15 kW. What does the note say about the contactor now?',
      quiz: [
        ['To choose a contactor for a motor we use category:', ['AC-1', 'AC-3', 'DC-1'], 'AC-3 = starting and stopping a squirrel-cage motor, the value compared with the motor current.'],
        ['Auxiliary contact 21-22 is:', ['NO', 'NC', 'A coil'], 'Last digit 1-2 means NC, 3-4 means NO.'],
        ['Frequent inching (jog) needs:', ['Exactly the same size', 'A larger contactor (AC-4 category)', 'A relay'], 'Opening and closing during start many times wears it faster; we upsize.'],
        ['Contactor terminals 1-3-5 are connected:', ['To the motor', 'To the supply', 'To the coil'], 'Odd numbers come in from the supply, even 2-4-6 go to the load.'],
      ] },
    k10: { section: SEC_A, title: 'How to test a contactor',
      explain: `<p>A contactor is tested like a relay, with extra tests because it carries the motor current:</p>
<ol><li><b>Coil (off):</b> ohmmeter between A1 and A2: a 230 V AC coil usually reads tens to hundreds of ohms (180 Ω in the simulator). OL = open.</li>
<li><b>Main contacts:</b> without power 1-2, 3-4 and 5-6 are open (OL). Press the mechanical plunger by hand (with the supply off) and all three must show continuity together.</li>
<li><b>Auxiliary:</b> 13-14 open and closes when pressed, 21-22 closed and opens when pressed.</li>
<li><b>Insulation:</b> megger between poles and from poles to earth (above 1 MΩ).</li>
<li><b>Under load:</b> clamp on all three phases, which should be equal, and the voltmeter between 1 and 2 of the same phase while running should read near zero (a few millivolts). A large reading means a worn contact that heats up.</li></ol>
<div class="warn">⚠ Never press the contactor plunger by hand with the breaker on: you would start the motor bypassing all protection and stop circuits.</div>
<div class="tip">💡 In the example: switch Q1 and Q2 off, choose the ohmmeter, and measure K1.A1 to K1.A2, then K1.13 to K1.14. Then try the "burnt coil" fault exercise.</div>`,
      gallery: [
        { t: 'The mechanical plunger in the middle', d: 'The moving part visible in the middle of the front. Pressed for testing only, with the circuit off.' },
        { t: 'Insulation tester (megger)', d: 'Injects 500 or 1000 V DC to reveal weak insulation the multimeter cannot see. For cables, motors and contactors.' },
        { t: 'Classic analogue megger', d: 'The same principle with a hand generator. The reading is in megohms: the higher, the better the insulation.' },
        { t: 'Clamp meter', d: 'Measures each phase current while running without removing any wire. A big difference between phases = a bad contact or a motor problem.' },
      ],
      faults: [
        { s: 'After a while the motor runs on two phases only', c: 'A burnt main contact in the contactor.', k: 'Clamp: zero current in one phase. Voltmeter: voltage between 1 and 2 of that phase while running.', f: 'Replace the contactor (do not replace the contact alone unless the model allows it).' },
        { s: 'The contactor drops out when another motor starts', c: 'The control voltage dips at that moment.', k: 'Measure A1-A2 at the moment the large motor starts.', f: 'Feed the control from a control transformer or a stable supply, or upsize the feeder cable.' },
        { s: 'The seal-in does not work although the coil is fine', c: 'Auxiliary contact 13-14 damaged or its terminal loose.', k: 'Operate by hand and measure continuity between 13 and 14 with the supply off.', f: 'Replace the auxiliary block or tighten the terminal.' },
      ],
      example: 'Switch Q1 and Q2 off. Choose "Ω Ohmmeter" and measure K1.A1 to K1.A2, then K1.13 to K1.14, then K1.1 to K1.2. Then try "🛡 Megger" on K1.2.',
      quiz: [
        ['De-energised contactor: between 1 and 2 you read:', ['Continuity', 'OL', '180 Ω'], 'The main contacts are NO, open without coil power.'],
        ['While the motor runs, a large voltage between 1 and 2 of the same phase means:', ['A healthy contact', 'A worn contact that heats up', 'A weak coil'], 'A healthy contact drops almost nothing (millivolts). A large voltage = high contact resistance.'],
        ['A loud contactor hum is usually caused by:', ['A dirty core or low coil voltage', 'A large motor', 'A long cable'], 'Dust between the core faces or low voltage stops a firm close, so it vibrates.'],
        ['When may you press the contactor plunger by hand?', ['While running, to test the motor', 'With the circuit off, for testing only', 'Always'], 'Pressing it with the breaker on starts the motor bypassing every stop and protection.'],
      ] },
    k11: { section: SEC_A, title: 'How to read the markings on each part and what they mean',
      explain: `<p>Every part in a panel carries an "ID card" printed on it. A technician who reads it chooses, sets and wires the right part without guessing. The rule: <b>never install a part before reading what is on it</b>.</p>
<h3>1. Terminal numbers: one language for all parts</h3>
<table><tr><th>Number</th><th>Meaning</th><th>Where</th></tr>
<tr><td>1-3-5 → 2-4-6<br>(L1 L2 L3 → T1 T2 T3)</td><td>Power poles: odd from the supply, even to the load</td><td>Breaker, contactor, overload</td></tr>
<tr><td>A1 / A2</td><td>Coil ends: A1 to phase or +, A2 to neutral or −</td><td>Contactor, relay, timer</td></tr>
<tr><td>x1-x2</td><td>NC contact (the first digit is its position: 11-12, 21-22)</td><td>Auxiliary contacts, stop button</td></tr>
<tr><td>x3-x4</td><td>NO contact (13-14, 43-44)</td><td>Seal-in, start button</td></tr>
<tr><td>95-96 / 97-98</td><td>Overload contacts: 95-96 NC cuts the control, 97-98 NO for the alarm</td><td>Overload, motor breaker</td></tr>
<tr><td>15-16-18 / 11-12-14</td><td>Changeover: common 15 (or 11), NC 16 (or 12), NO 18 (or 14)</td><td>Timer, relay</td></tr></table>
<h3>2. Breaker (MCB)</h3>
<ul><li><b>C16:</b> the letter is the magnetic trip curve (B: 3-5 × In for lighting, C: 5-10 × In general use, D: 10-20 × In for motors and transformers), the number the rated current In in amps.</li>
<li><b>6000 in a box:</b> the breaking capacity Icn, the largest short circuit it clears safely (6 kA). Near a large transformer you need 10 kA or more.</li>
<li><b>230/400V~</b> the working voltage, and <b>IEC 60898</b> the standard for domestic and commercial breakers (IEC 60947-2 for industrial ones).</li></ul>
<h3>3. Residual current device (RCD)</h3>
<ul><li><b>In 40A:</b> the most current it may carry. It does not protect against overload, so it needs a breaker before it, or use an RCBO.</li>
<li><b>IΔn 30mA:</b> the leakage current that trips it. 30 mA protects people, 100-300 mA protects the building from fire.</li>
<li><b>Type symbol:</b> AC for AC only, A also detects pulsating leakage (electronics), B for drives. Press <b>T</b> monthly to be sure it works.</li></ul>
<h3>4. Contactor</h3>
<ul><li><b>AC-3 9A / 4kW 400V:</b> the key line. It switches a 4 kW motor at 400 V. Compare this figure with the motor current, not the large one.</li>
<li><b>AC-1 (or Ith) 25A:</b> for resistive loads such as heaters. Larger because there is no starting current.</li>
<li><b>The coil voltage is printed on the coil itself:</b> e.g. "230V 50/60Hz" or "24V DC". A 24 V coil on 230 V burns at once; a 230 V coil on 24 V will not pull in.</li>
<li><b>Ui 690V:</b> insulation voltage, and <b>1NO+1NC</b> the built-in auxiliary contacts.</li></ul>
<h3>5. Thermal overload</h3>
<ul><li><b>Range 5.5-8A:</b> set the dial to the motor's nameplate current (In), not above or below. Choose an overload whose range has the motor current in the middle.</li>
<li><b>Class 10A:</b> trip time: about 10 s at 7.2 × Ir. Long starts (large fans) need Class 20 or 30.</li>
<li><b>R / H-A / Test:</b> R is reset, H manual and A automatic (with push-button control keep it manual so the motor does not restart by itself), Test checks the contacts.</li></ul>
<h3>6. Relay and timer</h3>
<ul><li><b>On a relay:</b> the coil voltage (230VAC or 24VDC), the contact rating such as "10A 250VAC", and a small terminal diagram on its side. A 10 A contact does not start a motor directly; it drives a contactor coil.</li>
<li><b>On a timer:</b> the function letter (A or On-Delay, B or Off-Delay), the range switch (1s, 10s, 1min...) multiplied by the dial, and the supply range such as "24-240V AC/DC".</li></ul>
<h3>7. Buttons and lamps (IEC 60204-1 colours)</h3>
<ul><li><b>Red:</b> stop or emergency (the emergency stop is a red mushroom on a yellow background), <b>green:</b> start, <b>yellow:</b> abnormal condition, <b>blue:</b> required action such as Reset, <b>white or grey:</b> general.</li>
<li><b>The contact block</b> is marked NO or NC, or 3-4 / 1-2. A stop button always gets an NC block.</li>
<li><b>Lamp:</b> its voltage is printed on its base (24 V or 230 V). A 24 V lamp on 230 V burns out.</li></ul>
<h3>8. The motor nameplate (the most important plate in a plant)</h3>
<table><tr><th>Marking</th><th>Meaning</th></tr>
<tr><td>4 kW</td><td>Mechanical power at the shaft, not the electrical power drawn</td></tr>
<tr><td>Δ/Y 230/400V — 13.9/8.0A</td><td>On a 400 V network connect star; it draws 8 A. The current under the voltage you use is the overload setting</td></tr>
<tr><td>Δ 400V / Y 690V</td><td>On 400 V connect delta; suitable for star-delta starting</td></tr>
<tr><td>1440 rpm — 50Hz</td><td>Full-load speed: a little under 1500 (synchronous), so 4 poles</td></tr>
<tr><td>cos φ 0.82</td><td>Power factor, used to calculate the current</td></tr>
<tr><td>IP55</td><td>First digit dust, second water. 55 = dust and water jets</td></tr>
<tr><td>Ins.Cl. F</td><td>Insulation class: the winding withstands up to 155 °C</td></tr>
<tr><td>S1 — IE3</td><td>S1 continuous duty, IE3 premium efficiency class</td></tr></table>
<h3>9. Cable, sensor and PLC</h3>
<ul><li><b>Cable H07V-K 1×2.5 450/750V:</b> H harmonised standard, 07 = 450/750 V, V PVC insulation, K fine flexible copper, 2.5 the cross-section in mm². Underground feeders are marked like "0.6/1kV CU/XLPE/PVC".</li>
<li><b>Sensor:</b> "PNP NO 10-30V DC Sn 4mm" means it outputs + on detection, normally open, 10-30 V DC supply, 4 mm sensing distance. Wires: BN brown (+), BU blue (−), BK black (signal).</li>
<li><b>PLC:</b> e.g. "CPU 1214C DC/DC/RLY": DC supply / DC inputs / relay outputs. "RLY 2A" means each output carries only 2 A, so it drives a relay or contactor coil, not a motor.</li></ul>
<div class="tip">💡 <b>Professional habit:</b> before installing, photograph every nameplate and write on the drawing: In, coil voltage, setting range. When a fault comes, you start from these numbers.</div>
<div class="warn">⚠ If the plate is missing or unreadable, do not guess the voltage or current. Look up the type number (Type / Ref.) in the manufacturer's catalogue.</div>`,
      gallery: [
        { t: 'Read the breaker front', d: 'Curve letter and current (C16), the breaking capacity in a box (6000), voltage and standard.' },
        { t: 'Residual current device', d: 'Two different numbers: In the most current it carries, IΔn the leakage that trips it (30 mA). And T for the monthly test.' },
        { t: 'Contactor data', d: 'Look for the AC-3 line in amps and kW, and terminals 1-3-5, 2-4-6, A1 A2 and 13-14.' },
        { t: 'Overload setting dial', d: 'The range is printed round the dial, set to the motor In. Next to it R, Test and the H/A switch.' },
        { t: 'Terminal diagram on the relay', d: 'Coil voltage, contact rating and a drawing showing common, NC and NO.' },
        { t: 'Timer front', d: 'Function letter, range switch and time dial. Real time = dial value × selected range.' },
        { t: 'Motor nameplate', d: 'Power, delta and star voltage and current, speed, cos φ, IP and insulation class. Every part of the circuit is chosen from it.' },
        { t: 'Printing on the wire insulation', d: 'Standard, cross-section and voltage are printed about every metre. Read them before buying and installing.' },
        { t: 'Proximity sensor', d: 'Output PNP or NPN, NO or NC, supply voltage, sensing distance Sn and wire colours.' },
      ],
      faults: [
        { s: 'A new contactor coil burnt as soon as it was powered', c: 'The main contact voltage (400 V) was read instead of the coil voltage printed on the coil (24 V).', k: 'Read what is on the coil itself, and measure A1-A2 in the panel.', f: 'Fit a coil for the control circuit voltage, and write the coil voltage in the parts list.' },
        { s: 'The motor overheats and burns but the overload does not trip', c: 'The dial was set to the top of its range, or to the delta current instead of the star current used.', k: 'Compare Ir with the nameplate current under the actual network voltage.', f: 'Set Ir to the right In; if it is outside the range, change the overload.' },
        { s: 'A new motor hums and heats up quickly', c: 'A Δ/Y 230/400V motor was connected delta on a 400 V network.', k: 'Read the nameplate and check the links in the terminal box.', f: 'Switch off and reconnect in star Y.' },
        { s: 'The RCD does not trip when T is pressed', c: 'Damaged trip mechanism, wrong type, or no supply.', k: 'Make sure voltage is present, press T, and read the type (AC/A) and IΔn.', f: 'Replace it at once; an RCD that does not trip protects nobody.' },
      ],
      example: 'Click each part and read its properties: Q1 (C16), K1 (AC-3 9A 4kW), F1 (range 5.5–8A), then M1 (4kW). Is F1 set close to the M1 current? Change Ir to 12A and open the assistant 🤖 to see what it says.',
      quiz: [
        ['A breaker reads "C16" with "6000" in a box below. What is 6000?', ['The largest working current, 6000 A', 'Breaking capacity: it clears a short circuit up to 6 kA safely', 'The number of trips allowed'], '16 is the rated current and C the trip curve. The boxed number is the largest short-circuit current it clears without damage.'],
        ['A motor plate reads "Δ/Y 230/400V". The network is 400 V between phases. How do you connect it?', ['Delta Δ', 'Star Y', 'It does not suit the network'], 'The lower voltage is for delta, the higher for star. On 400 V connect star. In delta each winding would get 400 V instead of 230 V and burn.'],
        ['In terminal numbers, a second digit of 3-4 means:', ['An NC contact', 'An NO contact', 'A coil'], 'The first digit is the position, the second the function: 1-2 NC, 3-4 NO, 5-6 and 7-8 special contacts such as the overload (95-96 and 97-98).'],
        ['An RCD reads "IΔn 0.03A". What does it mean?', ['It trips at a 30 A load', 'It trips at 30 mA leakage to earth', 'Maximum current 0.03 A'], 'IΔn is the leakage current that trips it, and 30 mA protects people. The In next to it is the most current it carries; it does not protect against overload.'],
        ['A cable reads "H07V-K 1×2.5". The letter K means:', ['Flexible stranded copper', 'Armoured cable', 'High-voltage cable'], 'H harmonised standard, 07 = 450/750 V, V PVC insulation, K fine flexible conductor suited to panel wiring. The cross-section is 2.5 mm².'],
      ] },
  };
  window.LESSON_EN = Object.assign(window.LESSON_EN || {}, L);
  window.LESSON_EN_SEC = { a: SEC_A, b: SEC_B, c: SEC_C, assembly: ASSEMBLY };
})();
