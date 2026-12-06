/* English version of section B lessons (b1–b18). Same shape as js/lessons-en.js; loaded after it, English mode only. */
(function () {
  const { b: SEC_B, assembly: ASSEMBLY } = window.LESSON_EN_SEC;
  const L = {
    b1: { section: SEC_B, title: 'Using a clamp meter in practice',
      explain: `<p>A clamp meter measures current <b>without opening the circuit</b>: its jaws surround one wire, and the magnetic field around that wire is turned into amps.</p>
<ul><li><b>Only one wire inside the jaws.</b> Put phase and neutral in together and they cancel out, so you read almost zero. (This same idea is the principle of the RCD.)</li>
<li><b>The right mode:</b> A~ for alternating current. Most cheap clamps cannot measure DC; for DC you need a Hall-effect clamp.</li>
<li><b>Inrush:</b> some meters capture a motor's starting current. Useful for choosing the breaker.</li>
<li><b>True RMS:</b> with inverters and electronic loads the waveform is not sinusoidal; a non-True-RMS meter reads it wrongly.</li></ul>
<p><b>How an expert reads current:</b></p>
<ol><li>Measure all three phases of the motor: they should be close (less than 10% apart).</li><li>Compare with the nameplate current In: higher = overload or low voltage.</li><li>Set the overload to the In on the motor plate, not to the measured current.</li></ol>
<div class="tip">💡 In the example: start the motor, choose "🧲 Clamp" and click each motor wire. Then change the motor "Load %" in its properties and watch the current change.</div>`,
      gallery: [
        { t: 'Digital clamp meter', d: 'The jaw opens with the side trigger. Choose a True RMS meter with at least CAT III. Most also measure voltage and resistance with extra leads.' },
        { t: 'Measuring around one wire', d: 'Put one wire in the middle of the jaw. Clamping the whole cable (all cores) reads zero.' },
        { t: 'Analogue clamp meter', d: 'An older generation with a needle. Still in use but less accurate; if you find one in the workshop, read the range before the reading.' },
      ],
      faults: [
        { s: 'The clamp reads zero while the motor runs', c: 'The whole cable is in the jaw, or the meter is on the wrong mode.', k: 'Separate one core from the cable if possible, or measure at the contactor terminals.', f: 'Measure each phase on its own at terminals 2-4-6.' },
        { s: 'The three phase currents clearly differ', c: 'Unbalanced voltage, a bad contact, or shorted turns in a motor winding.', k: 'Measure the phase-to-phase voltages, then swap two phases: if the difference moves with the phase the problem is in the supply, if it stays it is in the motor.', f: 'Repair the supply or send the motor for testing.' },
        { s: 'The current is above In and rising with time', c: 'Mechanical overload or a damaged bearing.', k: 'Uncouple the mechanical load and run the motor alone.', f: 'Fix the load; do not raise the overload setting.' },
      ],
      example: 'Raise the breakers and start with S2. Choose "🧲 Clamp" and click the three motor wires one by one. Change the motor "Load %" to 120 and measure again.',
      quiz: [
        ['You put the whole cable (phase and neutral) in the clamp. The reading:', ['Double the current', 'Almost zero', 'The correct current'], 'Outgoing and returning currents are equal and opposite, so their fields cancel.'],
        ['A large difference between the three phase currents points to:', ['Normal running', 'A supply, contact or motor problem', 'A large cable'], 'A healthy motor on a balanced supply draws close currents (difference < 10%).'],
        ['With inverters we need a clamp that is:', ['True RMS', 'Analogue', 'Any type'], 'The waveform is not sinusoidal; a non-True-RMS meter calculates the value in a way that does not fit it.'],
        ['We set the overload to:', ['The current measured with the clamp', 'The motor nameplate current In', 'Twice In'], 'The measured value may be at part load; protection is set to the motor\'s rating.'],
      ] },
    b2: { section: SEC_B, title: 'What types of electrical switches are there?',
      explain: `<p>Switches are the operator's "language" with the machine. The wrong type makes a machine dangerous or annoying.</p>
<ul><li><b>NO push button (green/black):</b> momentary, closed only while pressed. For start. Terminals 13-14.</li>
<li><b>NC push button (red):</b> momentary, opens while pressed. For stop. Terminals 11-12. <b>Why NC for stop?</b> Because a broken wire stops the machine (fail-safe design).</li>
<li><b>Emergency stop (red mushroom on a yellow base):</b> latches when pressed and is released only by turning or a key. It must cut the supply to motion directly.</li>
<li><b>Selector switch:</b> two or three positions and stays where you put it: manual/0/auto, on/off.</li>
<li><b>Cam switch:</b> a rotary switch for larger currents: selecting a voltmeter between phases, manual reversing, or a main isolator.</li>
<li><b>Toggle switch:</b> small, for devices and light loads.</li>
<li><b>Limit switch:</b> operated by the machine itself when it reaches a position, with NO and NC contacts.</li>
<li><b>Pilot lights:</b> green = running, red = fault or danger, amber = warning/waiting, white = supply present.</li></ul>
<div class="tip">💡 <b>Designer mindset:</b> every button is a "head" on the door and a "contact block" behind it. You can fit more than one block on the same head (NO + NC) when a button must do two jobs.</div>`,
      gallery: [
        { t: 'Push button with its contact block', d: 'The head mounts in a 22 mm hole in the panel door and the contacts clip on behind. The colour sets the function, the block type sets NO or NC.' },
        { t: 'Blue push button', d: 'Blue is usually for reset. Green for start and red for stop, per IEC 60204-1.' },
        { t: 'Emergency stop button', d: 'A red mushroom on a yellow base that latches when pressed. Place it within the operator\'s reach, and never use it to start anything.' },
        { t: 'E-stop on a machine panel', d: 'Clear lettering and a large size so it can be hit with the palm in a moment of danger.' },
        { t: 'Selector switch', d: 'Stays in position. Suited to manual/auto selection or a machine that runs a whole shift.' },
        { t: 'Cam switch', d: 'Several positions and decks, two contacts per deck. Used to select a voltmeter reading between phases or as an isolator.' },
        { t: 'Cam switch in an enclosure', d: 'As a maintenance isolator near the motor, which can be padlocked while working on the machine.' },
        { t: 'Toggle switch', d: 'For small loads and devices. Not suited to an industrial panel door in a dirty environment.' },
        { t: 'Roller-lever limit switch', d: 'Pressed by the machine when it arrives. Has NO and NC, used to stop a movement or start the next step.' },
        { t: 'Micro switch', d: 'Small and sensitive, inside devices and doors. Its current is small, so it drives a relay, not a motor.' },
        { t: 'Panel of buttons and pilot lights', d: 'A logical layout and standard colours let the operator read the state at a glance.' },
      ],
      faults: [
        { s: 'The start button works only sometimes', c: 'The contact block is not seated properly on the head, or the contact is dirty.', k: 'Press the button and measure continuity between 13 and 14 several times.', f: 'Re-seat the block or replace it.' },
        { s: 'After maintenance the machine will not start though everything looks fine', c: 'An emergency stop is still latched.', k: 'Follow the control line with the voltmeter from the start until the 230 V disappears.', f: 'Release the e-stop by turning it, after finding why it was pressed.' },
        { s: 'The machine does not stop at the end of travel', c: 'The lever does not reach the switch, or it is wired to NO instead of NC.', k: 'Move the lever by hand and measure the change of state.', f: 'Adjust the switch position or correct the wiring.' },
      ],
      example: 'Try two types on this panel: the selector S1 stays where you put it, and the float switch B1 is operated by the process itself. Then open "Direct-on-line DOL" from the list and compare with the momentary buttons S1 and S2.',
      quiz: [
        ['The stop button is NC because:', ['A broken wire stops the machine (fail-safe)', 'It is cheaper', 'It is faster'], 'If it were NO and its wire broke, you could never stop the machine.'],
        ['The emergency stop button:', ['Returns by itself after pressing', 'Latches and needs turning to release', 'Is for starting the machine'], 'It stays pressed until someone deliberately releases it after the danger is gone.'],
        ['For manual/auto selection we use:', ['A momentary button', 'A selector switch', 'A micro switch'], 'The selection is a state that stays, and a selector stays in its position.'],
        ['A red light on the panel door usually means:', ['Running', 'Fault or danger', 'Supply present'], 'Standard colours: red danger/fault, green running, amber warning, white supply.'],
      ] },
    b3: { section: SEC_B, title: 'Essential tools for the job',
      explain: `<p>The right tools mean faster assembly, wires that stay tight, and a safe technician. This is the professional's bag:</p>
<ul><li><b>Insulated VDE screwdrivers (1000 V):</b> flat, Phillips and PZ. The tip size matches the screw exactly so it is not damaged.</li>
<li><b>Voltage tester pen:</b> for a quick indication only, not for proving a circuit dead.</li>
<li><b>Multimeter and clamp meter:</b> for real measurement (at least CAT III 600 V).</li>
<li><b>Wire stripper:</b> the automatic type strips a fixed length without nicking the copper. A nick = a weak point that breaks and heats.</li>
<li><b>Ferrule crimper:</b> crimps the ferrule square or hexagonal so it enters the terminal and holds.</li>
<li><b>Lug crimper:</b> for the ends of large cables.</li>
<li><b>Pliers, side cutters, long-nose pliers:</b> for cutting and gripping. Choose insulated ones.</li>
<li><b>Torque screwdriver:</b> to tighten terminals to the torque printed on the part. Over-tightening breaks the terminal, under-tightening heats it.</li>
<li><b>Assembly tools:</b> a saw for DIN rail, a duct cutter, drill and tap, and a printer for wire numbers.</li></ul>
<div class="warn">⚠ The safety rule before touching any terminal: <b>switch off ← lock out and tag ← prove dead with the voltmeter ← then work</b>.</div>`,
      gallery: [
        { t: 'Insulated VDE screwdrivers', d: 'The 1000 V mark and the double triangle mean they are tested for work near voltage. Never use an ordinary screwdriver in the panel.' },
        { t: 'Voltage tester screwdriver', d: 'Lights when a phase is present. Quick but unreliable as the only proof; always confirm with the voltmeter.' },
        { t: 'Using the tester pen', d: 'Touch the terminal while touching the metal cap with your finger. If it does not light the lamp may be broken; try it first on a known source.' },
        { t: 'Automatic wire stripper', d: 'Grips and strips in one movement at an adjustable length. Saves time and protects the copper from nicks.' },
        { t: 'Manual stripper with gauges', d: 'One hole per size. Use the right hole or you nick the copper or fail to cut the insulation.' },
        { t: 'Ferrule crimper', d: 'Crimps the ferrule evenly so it enters the terminal and holds. Pliers do not give the same result.' },
        { t: 'Pliers', d: 'For gripping and bending. Insulated handles are essential for electrical work.' },
        { t: 'Set of pliers and cutters', d: 'Side cutters for wire, long-nose for tight spots. Pick the tool for the task; do not make one tool do everything.' },
      ],
      faults: [
        { s: 'A wire came out of its terminal after a few weeks', c: 'Strands without a ferrule or a terminal not torqued.', k: 'Give every wire a light tug after fitting.', f: 'A ferrule on every flexible wire and a torque screwdriver.' },
        { s: 'A screw head is stripped and will not undo', c: 'Wrong screwdriver size or type (flat in a PZ screw).', k: 'Look at the screw head before you start.', f: 'Always use the right size, and replace the terminal if damaged.' },
        { s: 'A wire is broken inside its insulation', c: 'The copper was nicked while stripping.', k: 'Bend the wire near the terminal and measure continuity.', f: 'Strip again with an adjusted tool.' },
      ],
      quiz: [
        ['Before touching any terminal in the panel:', ['The tester pen is enough', 'Switch off, lock out and prove dead with the voltmeter', 'Just wear gloves'], 'The tester pen can be wrong; the safe procedure is isolate, lock, tag and prove with a voltmeter.'],
        ['A ferrule crimper is better than pliers because it:', ['Is only faster', 'Crimps evenly so it holds in the terminal', 'Is cheaper'], 'The even square/hex crimp fills the terminal and does not work loose.'],
        ['Nicking the copper while stripping leads to:', ['Nothing', 'A weak point that breaks and heats', 'Better contact'], 'The section shrinks at the nick so it heats, and vibration breaks it.'],
        ['The 1000 V mark on a screwdriver means:', ['It takes 1000 of torque', 'It is insulated and tested for work near voltage', 'Its length'], 'VDE screwdrivers are insulation-tested up to 1000 V AC.'],
      ] },
    b4: { section: SEC_B, title: 'Non-electrical parts of an industrial panel',
      explain: `<p>Half the quality of a panel lies in its "non-electrical" parts. They make it safe, tidy and easy to maintain.</p>
<ul><li><b>Enclosure:</b> metal or plastic. Choose the IP rating for the location: IP54 for ordinary plants, IP65 for dusty or wet areas. Size = parts + 30% spare + ventilation.</li>
<li><b>Mounting plate:</b> the parts are fixed on it and it comes out of the enclosure for assembly on the bench.</li>
<li><b>35 mm DIN rail:</b> the standard for snapping on breakers and contactors.</li>
<li><b>Wiring duct:</b> slotted so wires exit to each part, with a cover. Fill only to 70%.</li>
<li><b>Terminal blocks:</b> where the panel wires meet the outside cables. Colours by type: grey for phase, blue for neutral, green/yellow for earth (bonded to the rail itself).</li>
<li><b>Cable gland:</b> the cable enters the enclosure through it, keeping the IP rating and holding the cable against pulling.</li>
<li><b>Ferrule:</b> a tinned copper tube crimped onto flexible wire. The colour shows the cross-section.</li>
<li><b>Cable lug:</b> for large cables on screws and busbars.</li>
<li><b>Wire numbers and labels:</b> every wire carries its node number from the drawing; that is how a technician traces the circuit in minutes.</li></ul>
<div class="tip">💡 <b>Designer mindset:</b> never land an outside cable directly on a part terminal. Everything that leaves the panel goes through terminals, so the machine can be disconnected and tested without touching anything inside.</div>`,
      gallery: [
        { t: 'Empty enclosure', d: 'Note the hinged door and the internal plate. Choose the size before buying the parts, and leave space for ventilation and expansion.' },
        { t: 'An assembled panel inside', d: 'Parts on rails and wires in ducts. This tidy layout makes maintenance fast.' },
        { t: 'Parts mounted on a DIN rail', d: 'Breakers and relays side by side on the same rail. The labels above each part carry its name from the drawing.' },
        { t: '35 mm DIN rail', d: 'Cut to size and fixed every 20-30 cm. The long slots allow position adjustment.' },
        { t: 'Fixing to the rail', d: 'The part hooks on at the top and snaps on at the bottom; the clip is released with a screwdriver to remove it.' },
        { t: 'Slotted wiring duct', d: 'The fingers are broken off where a wire exits. Choose the width by the number of wires and leave 30% empty.' },
        { t: 'Terminal blocks on a rail', d: 'Different colours for different jobs, with end covers, separators and numbers. The only meeting point with the outside world.' },
        { t: 'Neutral terminal and fixing', d: 'Neutral terminals are blue, collected on a bar or bridge so the neutral is distributed to the circuits.' },
        { t: 'Cable glands of different sizes', d: 'Sized to the cable\'s outer diameter. Metal glands for armoured cable or high-temperature areas.' },
        { t: 'Plastic gland taken apart', d: 'The nut presses the rubber seal onto the cable, keeping out water and dust and taking the pull.' },
        { t: 'Ferrule on a flexible wire', d: 'Choose the length so it covers all the copper with no bare copper showing outside the terminal.' },
        { t: 'Box of coloured ferrules', d: 'Each colour for a section: e.g. red 1 mm², black 1.5 mm², blue 2.5 mm² (varies slightly between standards).' },
        { t: 'Cable lugs of different sizes', d: 'For large cables. The hole matches the screw diameter and the barrel matches the cable section.' },
        { t: 'Copper cable lug', d: 'Crimped with a hydraulic tool for large sections, then covered with heat-shrink in the phase colour.' },
      ],
      faults: [
        { s: 'Water and dust inside the panel', c: 'A loose gland, a hole without a plug, or an unsuitable IP rating.', k: 'Inspect every cable entry and the door seal.', f: 'Tighten the glands, plug unused holes, and raise the IP rating if needed.' },
        { s: 'High temperature inside the panel', c: 'No ventilation, full ducts, parts packed together.', k: 'Measure the air temperature inside the panel (ideally below 40 °C).', f: 'Add a filtered fan with a thermostat, and leave space around heat-producing parts.' },
        { s: 'The technician cannot trace the circuit', c: 'No wire numbers and no terminals.', k: 'Compare the panel with the drawing.', f: 'Number every wire with its node, and update the drawing after every change.' },
      ],
      quiz: [
        ['Why do outside cables go through terminal blocks?', ['Looks', 'To disconnect and test the machine without touching the panel wiring', 'They are cheaper'], 'The terminal is a disconnect and test point, and protects part terminals from heavy cables.'],
        ['Wiring ducts are filled up to:', ['100%', 'About 70%', '10%'], 'The spare room is for ventilation and later changes.'],
        ['The job of a cable gland:', ['Bring the cable in, keeping the IP rating and stopping pull', 'Connect the neutral', 'Cool the panel'], 'It presses on the cable, keeping out water and dust and holding it against pulling.'],
        ['Protection rating for a dusty and wet location:', ['IP20', 'IP65', 'IP00'], 'The first digit is dust (6 = dust-tight), the second water (5 = jets).'],
      ] },
    b5: { section: SEC_B, title: 'Industrial control schematic symbols',
      explain: `<p>The drawing is the designer's language. Any technician in the world can read your drawing if you stick to the standard symbols (IEC 60617) and designations (IEC 81346).</p>
<table><tr><th>Part</th><th>Letter in the drawing</th><th>Symbol in short</th></tr>
<tr><td>Breaker</td><td>Q</td><td>A switch with an × and thermal/magnetic protection</td></tr>
<tr><td>Contactor</td><td>K (K1, K2)</td><td>A rectangle for the coil A1-A2, contacts with the same name elsewhere</td></tr>
<tr><td>Relay</td><td>KA</td><td>Like the contactor, contacts 11-12-14</td></tr>
<tr><td>Timer</td><td>KT / KF</td><td>A coil with a special mark, a contact with a half-circle showing the delay</td></tr>
<tr><td>Overload</td><td>F</td><td>A thermal element (zig-zag) and contact 95-96</td></tr>
<tr><td>Button / switch</td><td>S</td><td>A contact with its operator symbol: push, turn, e-stop mushroom</td></tr>
<tr><td>Lamp</td><td>H</td><td>A circle with an ×</td></tr>
<tr><td>Motor</td><td>M</td><td>A circle with M and 3~</td></tr></table>
<ul><li><b>Contacts are always drawn in the normal state</b> (unpowered, not pressed). NO is open on paper and NC closed.</li>
<li><b>The power diagram</b> is drawn for the motor, and <b>the control diagram</b> between two lines: phase at the top, neutral at the bottom.</li>
<li><b>Cross references:</b> under every coil, the page and column numbers of its contacts are written.</li></ul>
<div class="tip">💡 Open the schematic page from the tools and draw a direct-on-line circuit with symbols. The simulator runs those same symbols.</div>`,
      gallery: [
        { t: 'Overload symbol in the drawing', d: 'The thermal element on power lines 1-3-5 / 2-4-6, and its contacts 95-96 (NC) and 97-98 (NO) in the control circuit, joined by a dashed line as one part.' },
        { t: 'Motor protection breaker symbol with its setting', d: 'The setting range (0.25-0.40 A) and the set value are written under the symbol, so the technician knows the right setting without calculating.' },
        { t: 'The symbol printed on the part itself', d: 'Most modern parts print their symbol on the side. Match the numbers between symbol and terminals before wiring.' },
      ],
      faults: [
        { s: 'After assembly the circuit does not work as drawn', c: 'An NC contact read as NO, because of a wrong drawing or a misreading.', k: 'Check every contact with the ohmmeter in the normal state and compare with the drawing.', f: 'Correct the drawing first, then the wiring.' },
        { s: 'The maintenance technician cannot find K2\'s contacts', c: 'No cross references under the coil.', k: 'Search the drawing for every K2.', f: 'Add cross references under every coil.' },
        { s: 'Different symbols in the same drawing', c: 'IEC and ANSI symbols mixed.', k: 'Check the symbol key on the first page.', f: 'Stick to one standard and add a symbol key page.' },
      ],
      example: 'Get to know the symbols in the side list: breaker Q, contactor K, overload F, buttons S, lamps H. Draw a small circuit and run it.',
      quiz: [
        ['In the drawing, contacts are drawn:', ['In the running state', 'In the normal, unpowered state', 'As the drafter likes'], 'The standard rule is the normal state, so NO and NC are read straight from the drawing.'],
        ['The letter used for a contactor:', ['Q', 'K', 'H'], 'K for contactors and relays (KA auxiliary, KT timer), Q for breakers.'],
        ['Cross references under a coil help you:', ['Find where its contacts are in the drawing', 'Know the price', 'Nothing'], 'They give the page and column of every contact of the same part.'],
        ['A circle with M and 3~ stands for:', ['A meter', 'A three-phase motor', 'A generator'], 'M = Motor and 3~ = three-phase alternating.'],
      ] },
    b6: { section: SEC_B, title: 'Design and simulate a jog (inching) panel with a contactor',
      explain: `<p><b>Jog (inching):</b> the motor turns only while the button is held. Used to set a position: aligning a belt, moving a hoist a few centimetres, fitting a mould.</p>
<p><b>Circuit logic:</b> breaker Q2 → overload contact F1 95-96 → stop button S1 (NC) → start button S2 (NO) → coil K1. <b>No seal-in</b>: contact 13-14 is not wired in parallel with the button.</p>
<ul><li>The stop button looks unnecessary here (releasing the button is enough), but the designer fits it in case the start button sticks or K1's contact welds.</li>
<li>The overload is at the start of the line: if it trips nothing works, and the red lamp H2 on its contact 97-98 shows why.</li>
<li>A contactor in frequent inching works in category <b>AC-4</b>: choose it larger than the motor current.</li></ul>
<div class="tip">💡 <b>Design it yourself:</b> in the exercise the power circuit is ready. Wire the control: from Q2.2 to F1.95, then F1.96 to S1.11... and finish it. "Check" tells you which wire is missing and what it does.</div>`,
      gallery: [
        { t: 'The jog push button', d: 'Jog uses the same button with no seal-in. On some machines the jog button is black to tell it apart from the green continuous start.' },
        { t: 'Contactor K1', d: 'In jog it opens and closes a lot. Choose a larger size (AC-4) so it lasts longer.' },
      ],
      faults: [
        { s: 'The motor keeps running after the jog button is released', c: 'A seal-in wire from K1.13-14 fitted by mistake, or a stuck button.', k: 'Switch off and measure between S2.13 and S2.14 without pressing, and trace the wires of K1.13 and 14.', f: 'Remove the seal-in wire or replace the button.' },
        { s: 'Nothing happens when pressing, the red lamp is on', c: 'The overload has tripped.', k: 'Lamp H2 on 97-98 is the evidence.', f: 'Wait for it to cool, press Reset, and find the cause of the overload.' },
        { s: 'The contactor clicks with every press and does not hold', c: 'Weak coil voltage or a loose neutral at A2.', k: 'Measure the voltage between A1 and A2 while pressing.', f: 'Tighten the neutral terminal and repair the supply.' },
      ],
      design: 'The power circuit is ready. Design a control circuit that runs K1 only while S2 is held, with stop S1 and the overload at the start of the line, a green lamp with the coil and a red lamp for an overload trip.',
      quiz: [
        ['In jog (inching):', ['There is a seal-in', 'There is no seal-in', 'There is a timer'], 'The motor must stop the moment the button is released, so 13-14 is not wired across the button.'],
        ['The overload contact 95-96 goes:', ['At the end of the line after the coil', 'At the start of the control circuit', 'In the power circuit'], 'At the start, so it cuts the whole control circuit on overload.'],
        ['Where is jog used?', ['Setting a machine\'s position', 'Running a pump all day', 'Lighting'], 'For precise movement: aligning a belt, fitting a mould, a hoist.'],
        ['The red lamp H2 is wired to:', ['95-96', '97-98', '13-14'], '97-98 is an NO contact that closes on an overload trip and lights the fault lamp.'],
      ] },
    b7: { section: SEC_B, title: 'Hands-on assembly of a jog panel with a contactor',
      explain: `<p>Once the design works in the simulator, we move it onto a real plate. Professional assembly steps:</p>${ASSEMBLY}
<h3>Wiring schedule for the jog circuit</h3><p>Each row is one wire. The technician fits it and ticks the row after tightening.</p><div class="wiring" data-ex="تشغيل لحظي (Jog)"></div>
<h3>Dead test before powering (ohmmeter)</h3><ul><li>Between Q2.2 and X1.N: must read OL (no short).</li><li>Press S2: between Q2.2 and X1.N you read the K1 coil resistance (about 180 Ω in the simulator).</li><li>Press S1 together with S2: back to OL (stop cuts it).</li></ul>`,
      example: 'This panel is assembled. Before raising the breakers choose the ohmmeter and measure between Q2.2 and X1.N, then raise Q1 and Q2 and hold S2, then release it.',
      gallery: [
        { t: 'A panel after assembly', d: 'Parts on rails and wires in ducts. Aim for your panel to look like this: everything in place and numbered.' },
        { t: 'Crimping the ferrule', d: 'Every flexible control wire end gets a crimped ferrule before going into the terminal.' },
        { t: 'Ducts before the wires', d: 'Fit the ducts first, then route the wires, and close the cover at the end after testing.' },
        { t: 'Motor and button terminals', d: 'The motor and outside button wires leave through numbered terminals, not straight from the contactor.' },
      ],
      faults: [
        { s: 'Breaker Q2 trips on the first press', c: 'A misplaced control wire joining phase to neutral.', k: 'Ohmmeter between Q2.2 and X1.N while pressing S2: near zero = short.', f: 'Go through the wiring schedule row by row.' },
        { s: 'The motor turns the wrong way', c: 'Two phases swapped in the motor wires.', k: 'Phase-rotation tester at the overload output.', f: 'Swap two phases at the terminal on the motor side.' },
        { s: 'A wire is hot after an hour of running', c: 'A loose terminal or no ferrule.', k: 'Feel and measure the temperature, and tighten the terminals.', f: 'Redo the end with a new ferrule and tighten to torque.' },
      ],
      quiz: [
        ['The right wiring order:', ['Control then power', 'Power then control', 'It does not matter'], 'The heavy power wires take their route first, then the thin control wires.'],
        ['Before first power we measure with the ohmmeter between Q2.2 and neutral to be sure:', ['There is no short', 'Of the voltage', 'Of the current'], 'A reading near zero means a short that will trip the breaker or damage something.'],
        ['Every flexible control wire needs:', ['A ferrule and a number', 'Just a sticker', 'Nothing'], 'The ferrule for a good termination, the number for tracing the circuit in maintenance.'],
        ['The first power-up is done:', ['With the motor directly', 'With the control alone, then the motor', 'Without breakers'], 'Trying the control alone reveals logic mistakes with no risk to the motor and machine.'],
      ] },
    b8: { section: SEC_B, title: 'Design and simulate a continuous start/stop panel',
      explain: `<p><b>Continuous start/stop (DOL with seal-in):</b> one press on S2 starts the motor, and it keeps running after the button is released until S1 is pressed or the overload trips.</p>
<p><b>The secret:</b> auxiliary contact <b>K1 13-14 in parallel with S2</b>. When K1 picks up it closes 13-14 and feeds its own coil (seal-in).</p>
<ol><li>Q2 → F1 95-96 → S1 (11-12) → S2 (13-14) → K1 A1.</li><li>A wire from S2.13 to K1.13, and a wire from S2.14 (or K1.A1) to K1.14.</li><li>A2 to neutral, and the green lamp H1 in parallel with the coil.</li></ol>
<ul><li><b>Why is this circuit safe?</b> If the power fails, K1 drops and opens 13-14, so the motor does not restart by itself when power returns (protection against unexpected restart).</li>
<li><b>Why is S1 before S2?</b> So stop cuts both the button and the seal-in.</li></ul>
<div class="tip">💡 After the design, try the fault exercise: the motor stops when the button is released. You will find that is exactly what happens if you forget the seal-in wire.</div>`,
      gallery: [
        { t: 'Auxiliary contact 13-14', d: 'Usually on the side of the contactor or in an auxiliary block on its front. It is the heart of the seal-in.' },
        { t: 'Start button S2', d: 'Momentary NO. The seal-in turns it into a continuous start.' },
        { t: 'Overload F1', d: 'The current setting dial (set to the motor In), the Reset button, and contacts 95-96 and 97-98.' },
      ],
      faults: [
        { s: 'The motor stops when the start button is released', c: 'The seal-in wire to K1.13 or K1.14 is disconnected.', k: 'Press S2 and measure between K1.13 and X1.N: should be 230 V.', f: 'Refit the seal-in wire.' },
        { s: 'The motor starts as soon as the breaker is raised, without pressing', c: 'The seal-in wired straight to the phase (bypassing S1/S2), or a stuck button.', k: 'Switch off and measure between the points of the line to find the bypass.', f: 'Correct the wire so it is in parallel with S2 only.' },
        { s: 'The stop button does not stop', c: 'The seal-in wired before S1, not after it.', k: 'Trace the wire coming to K1.13: it must come from S1.12.', f: 'Move the wire to after the stop button.' },
      ],
      design: 'Design a continuous start circuit: S2 starts K1 and it keeps running after the button is released through the seal-in K1 13-14, S1 stops, the overload cuts out, with the run and fault lamps.',
      quiz: [
        ['The seal-in is made by wiring K1 13-14:', ['In series with S2', 'In parallel with S2', 'With the overload'], 'In parallel, so there is still a current path after S2 opens.'],
        ['After a power cut and return, the motor:', ['Restarts by itself', 'Does not restart until S2 is pressed', 'Burns'], 'K1 dropped and opened the seal-in, so no unexpected start; that is a safety feature.'],
        ['The stop button S1 goes:', ['After the seal-in', 'Before both S2 and the seal-in', 'On A2'], 'To cut both the button and the seal-in; placed after the seal-in it will not stop.'],
        ['The motor stops when the button is released. The cause:', ['The seal-in wire is missing', 'The overload', 'Q1'], 'Without 13-14 in parallel, starting becomes momentary.'],
      ] },
    b9: { section: SEC_B, title: 'Hands-on assembly of the continuous start/stop panel',
      explain: `<p>Assembling the continuous start panel is the base of every motor panel after it. Follow the steps:</p>${ASSEMBLY}
<h3>Wiring schedule</h3><div class="wiring" data-ex="تشغيل مباشر DOL"></div>
<h3>First run test</h3><ol><li>Disconnect the motor wires at the terminal and try the control alone: S2 starts K1, the seal-in holds, and S1 stops.</li><li>Test the overload: press its Test button (or turn the dial to the lowest value) and K1 must drop and H2 light.</li><li>Reconnect the motor, start, measure the current in all three phases and set Ir to the motor In.</li></ol>`,
      example: 'Raise Q1 and Q2 and start with S2. Then turn the F1 setting below the motor current in its properties and see how the overload trips after a while.',
      gallery: [
        { t: 'An assembled starter panel', d: 'Note the order of parts from top to bottom as in the drawing: breakers, contactors, then terminals.' },
        { t: 'Contactor + overload set', d: 'Fitting them together shortens the power wiring and reduces loose points.' },
        { t: 'Distributing the neutral', d: 'All coil and lamp neutrals gather on neutral terminals, not wire to wire.' },
      ],
      faults: [
        { s: 'The red H2 is always lit', c: 'The wire is on 95-96 instead of 97-98, or the reverse.', k: 'Ohmmeter on the overload contacts in the normal state: 95-96 closed, 97-98 open.', f: 'Correct the wires per the schedule.' },
        { s: 'The overload trips after minutes with the motor unloaded', c: 'Ir set below the motor In.', k: 'Compare the dial with the motor nameplate.', f: 'Set Ir to the motor In.' },
        { s: 'The motor runs but H1 does not light', c: 'A burnt lamp or X2 not connected to neutral.', k: 'Measure the voltage on the lamp X1-X2 while running.', f: 'Replace the lamp or connect the neutral.' },
      ],
      quiz: [
        ['Testing the overload before handover is done:', ['With its Test button', 'By loading the motor until it heats', 'It is not needed'], 'The Test button simulates a trip without harming the motor, and proves 95-96 cuts the control.'],
        ['H2 always lit after assembly:', ['Overload tripped or H2 on 95-96 by mistake', 'Motor fine', 'Unrelated'], 'H2 must be on 97-98 so it lights only on a trip.'],
        ['The final overload setting:', ['The In from the motor nameplate', 'The highest value', 'Half of In'], 'Above In does not protect, below trips for nothing.'],
        ['Coil and lamp neutrals:', ['Joined wire to wire at random', 'Gathered on the neutral terminals', 'Need no connection'], 'Distribution from neutral terminals is clearer to trace and has fewer loose points.'],
      ] },
    b10: { section: SEC_B, title: 'The timer and how to choose it',
      explain: `<p>A timer is a relay with a sense of time. Its coil A1-A2 is fed, then its contact changes after a time you set.</p>
<ul><li><b>On-delay (TON):</b> counting starts when powered; after the time, 15-18 closes and 15-16 opens. When the supply is removed it returns at once.</li>
<li><b>Off-delay (TOF):</b> the contact changes at once when powered, and when the supply is removed it stays changed for the set time, then returns. (Real timers often need a permanent supply on A1-A2 and a control signal on a third terminal such as B1 or S.)</li>
<li><b>Multi-function:</b> one timer with several functions (on-delay, off-delay, pulse, flasher...) chosen with a switch.</li>
<li><b>Star-delta timer:</b> made for starting in star then delta with a small gap between the two contactors.</li></ul>
<p><b>Terminal numbers:</b> 15 common, 16 normally closed NC, 18 normally open NO. The second contact is 25-26-28.</p>
<p><b>How to choose:</b> (1) supply voltage (24 V AC/DC or 230 V AC; many accept a wide range). (2) Function. (3) Time range (fractions of a second up to hours). (4) Number of contacts and their current. (5) Mounting: DIN, 8/11-pin socket, or door mounted.</p>
<div class="tip">💡 <b>Designer mindset:</b> the timer does not run the motor directly; its contact drives the contactor coil. And always check what state the contact is in when the power fails.</div>`,
      example: 'Turn the selector S1 and watch: H1 (on 15-16) goes off and H2 (on 15-18) lights after 3 seconds. Then turn it off and watch the immediate return.',
      gallery: [
        { t: 'Timer on a socket (11-pin)', d: 'Pulls out of its socket for replacement. On its face, the time dial and the range switch. Very common in panels.' },
        { t: 'A timer taken apart', d: 'The electronic board counts the time, and the small relay on it is the contact you see as terminals 15-16-18.' },
        { t: 'Timers and relays on DIN', d: 'Modern 17.5 mm timers sit beside the relays on the rail, with lamps for supply and time elapsed.' },
      ],
      faults: [
        { s: 'The timer does not start counting', c: 'No supply on A1-A2 or the wrong function selected.', k: 'Measure the voltage on A1-A2, and check the function switch.', f: 'Correct the supply or the function.' },
        { s: 'The action happens at once with no delay', c: 'The load is on 16 instead of 18, or an off-delay timer instead of on-delay.', k: 'Ohmmeter on 15-16 and 15-18 before and after the time.', f: 'Correct the terminal and the timer type.' },
        { s: 'The real time is double the required time', c: 'The range switch is on 10× by mistake.', k: 'Run it with a stopwatch.', f: 'Set the range, then the dial.' },
      ],
      quiz: [
        ['On-delay timer: contact 15-18:', ['Closes as soon as powered', 'Closes after the time elapses', 'Never changes'], '18 is the delayed NO: it closes after the time while the supply stays on.'],
        ['An off-delay timer, when its supply is removed:', ['Returns at once', 'Stays changed for the set time then returns', 'Burns'], 'That is what off-delay means: a timed memory after the signal goes.'],
        ['Terminal 15 on a timer is:', ['The common', 'NC', 'NO'], '15 common, 16 NC, 18 NO for the first contact.'],
        ['The first thing to check when choosing a timer:', ['Its colour', 'Supply voltage, function and time range', 'Its weight'], 'A wrong voltage burns it, and a wrong function or range makes the machine misbehave.'],
      ] },
    b11: { section: SEC_B, title: 'How to set the time on a timer dial',
      explain: `<p>Setting a timer is two steps: <b>the range</b>, then <b>the dial</b>. Actual time = end of range × dial value.</p>
<p><b>Example:</b> you want 12 seconds. The 1 s range is not enough, nor is 10 s; choose 60 s (or 30 s) and put the dial at 12/60 = 0.2 of the scale.</p>
<ul><li><b>Expert rule:</b> choose the range that puts the dial near <b>the middle of the scale</b>; accuracy is worse at the ends. For 12 s, a 30 s range (dial at 0.4) is better than 60 s.</li>
<li><b>Always check with a stopwatch</b> after setting: the scale on the front is approximate (about ±5-10% setting accuracy).</li>
<li><b>Digital timers</b> are set with buttons and show the time, much more accurate but more expensive.</li>
<li><b>Write the set time</b> on the drawing and on a label near the timer; the next technician needs the right value if someone turns the dial.</li></ul>
<p><b>Typical times:</b> star-delta 5-10 s depending on the load, warning before a conveyor starts 5-10 s, restart delay for an AC compressor 3 minutes, cooling fan after an oven stops 2-5 minutes.</p>
<div class="tip">💡 In the example: click timer KT1 and set "Time" to 8 s in its properties, then time it with your phone\'s stopwatch.</div>`,
      example: 'Click timer KT1 and change the time to 8 s in its properties, then turn S1 on and time how long until H2 lights.',
      gallery: [
        { t: 'Time dial and range switch', d: 'The dial gives a fraction of the range. Read the range first, then the dial.' },
        { t: 'Inside the timer', d: 'A variable resistor (the dial) sets the charging time in the electronic circuit, which is why the accuracy is approximate.' },
      ],
      faults: [
        { s: 'The time changes from day to day', c: 'The timer is near a heat source or the supply voltage is unstable.', k: 'Measure the voltage, and time it several times.', f: 'Move it away from the heat, or use a digital timer.' },
        { s: 'Star-delta: the motor trips at the changeover', c: 'Star time too short, so the motor had not reached speed.', k: 'Measure the current with the clamp until it settles before the changeover.', f: 'Increase the star time until the current settles.' },
        { s: 'The technician replaced the timer and the machine changed', c: 'The new timer has a different range and was set by the look, not the number.', k: 'Compare the old and new ranges.', f: 'Set it to the time written on the drawing and check with a stopwatch.' },
      ],
      quiz: [
        ['Range 10 s and dial at 0.6. The time:', ['0.6 s', '6 s', '60 s'], 'Time = end of range × dial value = 10 × 0.6.'],
        ['For 12 seconds the better range is:', ['60 s with the dial at 0.2', '30 s with the dial at 0.4', 'Both equally accurate'], 'Accuracy is better near the middle of the scale; 0.4 is closer to the middle than 0.2.'],
        ['After setting a timer:', ['Trust the scale', 'Check with a stopwatch', 'Double the time to be safe'], 'The front scale is approximate; the stopwatch gives the real time.'],
        ['Why write the time on a label near the timer?', ['Decoration', 'So a technician can restore it if it changes or the timer is replaced', 'No need'], 'The dial gets moved by mistake or the timer is replaced; the written number is the reference.'],
      ] },
    b12: { section: SEC_B, title: 'Design and simulate a delayed-start panel with a timer',
      explain: `<p><b>Delayed start:</b> you press start and counting begins; the motor turns after the time. Where do we need it?</p>
<ul><li><b>Warning before movement:</b> a long conveyor whose operator cannot see all of it; a horn or lamp for a few seconds before it runs.</li>
<li><b>Sequential starting:</b> several motors start one after another to limit the total starting current.</li>
<li><b>Compressor protection:</b> waiting for pressures to equalise before restarting.</li></ul>
<p><b>Circuit design:</b></p>
<ol><li>S2 feeds <b>relay KA1</b>, and KA1 seals itself in with its contact 11-14 in parallel with S2. (The seal-in here is for the relay, and S1 cuts it.)</li>
<li>From KA1.14 we feed the timer coil KT1 and the common 15 of its contact.</li>
<li>KT1 15-18 (closes after the time) feeds the coil of K1, so the motor turns.</li>
<li>KT1 15-16 (closed while counting) feeds an amber "waiting" lamp H3.</li></ol>
<p><b>Why a relay rather than the timer itself for the seal-in?</b> Because the timer contact only closes after the time; we need something that holds from the very first press.</p>
<div class="tip">💡 <b>Design it yourself</b> in the exercise, then run it and watch the amber H3 while waiting and the green H1 once running.</div>`,
      gallery: [
        { t: 'On-delay timer KT1', d: 'Its contact 15-18 closes after the time and drives the coil of K1. Set the time to suit the warning.' },
        { t: 'Seal-in relay KA1', d: 'Holds itself from the first press and feeds the timer. A two-contact relay is enough and leaves a spare.' },
        { t: 'The waiting lamp', d: 'Amber for a warning: "careful, the machine is about to move".' },
      ],
      faults: [
        { s: 'The motor never starts, H3 always lit', c: 'K1 not wired to 18, or the timer on an hours range.', k: 'Measure the voltage on KT1.18 after the expected time.', f: 'Correct the terminal or the range.' },
        { s: 'Everything stops when S2 is released', c: 'KA1 seal-in (11-14) not wired.', k: 'Press S2 and measure the voltage on KA1.14 after releasing it.', f: 'Wire S2.13 to KA1.11 and S2.14 to KA1.14.' },
        { s: 'The motor starts at once with no delay', c: 'K1 on 16 instead of 18, or wired straight to KA1.14.', k: 'Ohmmeter on the timer contacts before and after the time.', f: 'Move the wire to 18.' },
      ],
      design: 'Design: S2 latches relay KA1 (through its 11-14 contact), KA1 feeds the timer coil KT1 and its common 15, KT1 15-18 runs K1 after the time, and 15-16 lights H3 while waiting.',
      quiz: [
        ['Why do we need relay KA1 for the seal-in?', ['Because the timer contact only closes after the time', 'It is cheaper', 'We do not need it'], 'We need something that holds from the first press; the timer only changes its contact after the time.'],
        ['The coil of K1 is fed from:', ['KT1.16', 'KT1.18', 'S2.14'], '18 closes after the time, so the motor starts late.'],
        ['The waiting lamp H3 is on:', ['KT1.16', 'KT1.18', 'K1.14'], '16 is closed while counting and opens when it ends, so H3 goes off as the motor starts.'],
        ['A practical example of delayed start:', ['A warning before a long conveyor moves', 'Stair lighting', 'An e-stop'], 'The delay gives people time to move away after hearing the warning.'],
      ] },
    b13: { section: SEC_B, title: 'Hands-on assembly of a delayed-start panel with a timer',
      explain: `<p>Assembling the delayed-start circuit. It has three control parts (KA1, KT1 and K1), so numbering and order matter more than before.</p>${ASSEMBLY}
<h3>Wiring schedule</h3><div class="wiring" data-ex="تأخير التشغيل بمؤقت"></div>
<h3>Run test</h3><ol><li>Set KT1 to a short time for testing (e.g. 3 s) and run without the motor.</li><li>Check: H3 lights while counting, K1 picks up after the time, S1 stops everything.</li><li>Set the real time and write it on the label, then connect the motor.</li></ol>`,
      example: 'Raise Q1 and Q2, press S2 and release it, and count the seconds until the motor turns. Then press S1.',
      gallery: [
        { t: 'Relay and timer side by side', d: 'Put them next to each other on the rail in the drawing\'s order, so the wires of 11-14 and 15-18 are easy to trace.' },
        { t: 'Button and lamp terminals', d: 'Door buttons are wired through numbered terminals, and the door wires pass in a flexible bundle at the hinge.' },
        { t: 'Ferrules for 1 mm² wires', d: 'Many control wires need many ferrules; keep the box beside you.' },
      ],
      faults: [
        { s: 'The timer works but K1 does not', c: 'The wire from KT1.18 to K1.A1 is missing or A2 is not connected.', k: 'Measure 230 V between KT1.18 and neutral after the time, then between A1 and A2.', f: 'Complete the missing wire per the schedule.' },
        { s: 'Q2 trips when S2 is pressed', c: 'A wire from 14 to neutral by mistake.', k: 'Ohmmeter between Q2.2 and X1.N while pressing S2.', f: 'Trace and correct.' },
        { s: 'H3 does not light while waiting', c: 'H3 on 18 instead of 16, or a dead lamp.', k: 'Measure on KT1.16 while counting.', f: 'Correct it or replace the lamp.' },
      ],
      quiz: [
        ['During the first test we set the timer to:', ['The long real time', 'A short time, then the real one once confirmed', 'Zero'], 'A short time makes testing quick; then the real one is set and written down.'],
        ['The timer works but K1 does not. First we measure:', ['The voltage on KT1.18 after the time', 'The motor resistance', 'Q1'], 'Follow the signal: if the voltage reaches 18 the problem is after it (the wire or the coil).'],
        ['Everything stops when S2 is released:', ['KA1 seal-in not wired', 'Faulty timer', 'The motor'], 'Without 11-14 in parallel with S2, KA1 drops at once.'],
        ['S1 must stop:', ['K1 only', 'The whole circuit: KA1, the timer and K1', 'Nothing'], 'Stop at the start of the line cuts everything after it.'],
      ] },
    b14: { section: SEC_B, title: 'Design and simulate a delayed start and stop panel with timers',
      explain: `<p><b>Delayed start and stop together:</b> you turn the selector and the motor starts after a time; when you turn it back the motor keeps running for another time, then stops. Example: a ventilation fan that starts after an oven is switched on and keeps running after it is off to cool it.</p>
<p><b>Design with two timers:</b></p>
<ol><li>Selector S1 (stays in position) feeds the <b>on-delay timer KT1</b>.</li>
<li>KT1 15-18 feeds the <b>coil of off-delay timer KT2</b> after the first time.</li>
<li>KT2 15-18 feeds K1. KT2's common (15) comes straight from the control line (after the overload), not from the switch; it must stay fed after the switch is turned off to finish the off time.</li></ol>
<p><b>Following the timing:</b> S1 ON → KT1 counts t1 → KT2 picks up at once → K1 runs. S1 OFF → KT1 returns at once → KT2 coil de-energised → its contact holds for t2 → K1 stops.</p>
<div class="tip">💡 <b>Designer mindset:</b> why a selector and not buttons? Because the command is a "state" (the oven is on), not an "event". A state = a switch that stays in position; an event = a momentary button with a seal-in.</div>`,
      gallery: [
        { t: 'Two timers: on and off', d: 'Write the function and time on each timer, since they usually look alike.' },
        { t: 'Selector S1', d: 'Stays in position, so it represents a continuous "state". Suited to controlling ventilation or a machine that runs a whole shift.' },
      ],
      faults: [
        { s: 'The motor stops at once when S1 is turned off', c: 'KT2.15 fed from S1.14 instead of the permanent control line, or KT2 is an on-delay timer by mistake.', k: 'Turn S1 off and measure on KT2.15.', f: 'Feed KT2.15 straight from F1.96 and check the timer type.' },
        { s: 'The motor starts at once with no delay', c: 'KT2.A1 wired straight to S1.14 instead of KT1.18.', k: 'Trace the wire into KT2.A1.', f: 'Move it to KT1.18.' },
        { s: 'The motor never stops', c: 'A stuck KT2 contact or KT2.A1 fed from a permanent source.', k: 'Turn S1 off and measure the voltage on KT2.A1.', f: 'Correct the supply or replace the timer.' },
      ],
      design: 'Design with two timers: S1 feeds KT1 (on-delay), KT1 15-18 feeds the coil of KT2 (off-delay), and KT2 15-18 runs K1. Careful: the KT2 common comes from the permanent control line after the overload.',
      quiz: [
        ['KT2\'s common (15) is fed from:', ['S1.14', 'The permanent control line after the overload', 'KT1.18'], 'It must stay fed after S1 is turned off to finish the off time, and come after the overload to stay protected.'],
        ['When S1 is turned off:', ['The motor stops at once', 'KT2\'s time runs, then it stops', 'The motor starts'], 'KT2\'s coil is de-energised, so its contact stays closed for the off-delay time.'],
        ['Why a selector and not buttons?', ['Because the command is a continuous state', 'It looks nicer', 'No difference'], 'Ventilation follows the oven\'s state, and a state is represented by a switch that stays in position.'],
        ['A practical example:', ['A cooling fan that starts after the oven and runs on after it', 'An e-stop', 'Momentary lighting'], 'The first delay avoids a simultaneous start, the second cools after switching off.'],
      ] },
    b15: { section: SEC_B, title: 'Hands-on assembly of a delayed start and stop panel',
      explain: `<p>Assembling the delayed start and stop circuit. Watch one subtle point: <b>KT2's common (15) comes from the permanent control line</b>.</p>${ASSEMBLY}
<h3>Wiring schedule</h3><div class="wiring" data-ex="تأخير التشغيل والإيقاف"></div>
<h3>Run test</h3><ol><li>Set both times short (3 and 5 s) for testing.</li><li>S1 ON: count until K1 runs. S1 OFF: count until it stops.</li><li>Trip the overload by hand with its Test button while running: K1 must stop at once (protection comes before the timers).</li></ol>`,
      example: 'Raise the breakers, turn S1, and count the seconds until the motor runs. Then turn S1 back and count until it stops.',
      gallery: [
        { t: 'Timers on the rail', d: 'Put a clear label on each: KT1 on 5 s, KT2 off 8 s.' },
        { t: 'An assembled ventilation panel', d: 'In real projects a fan lamp and an e-stop that cuts the whole control are added.' },
      ],
      faults: [
        { s: 'The overload tripped but the motor finished the off time', c: 'KT2.15 fed from before the overload (from Q2.2).', k: 'Trace the source of KT2.15.', f: 'It must come from F1.96, after the overload contact.' },
        { s: 'Q2 trips when S1 is turned on', c: 'A short in the timer wiring (A2 with 15, for example).', k: 'Ohmmeter between each terminal and neutral.', f: 'Go through the schedule.' },
        { s: 'The off time is much longer', c: 'KT2\'s range is on minutes.', k: 'Read the range switch.', f: 'Set it and check with a stopwatch.' },
      ],
      quiz: [
        ['An overload trip during the off time must:', ['Stop the motor at once', 'Wait for the time', 'Have no effect'], 'Protection comes before the timers, which is why KT2.15 comes after 95-96.'],
        ['The motor starts at once with no delay:', ['KT2.A1 wired straight to S1.14', 'KT1 fine', 'Q2 off'], 'KT2\'s coil must be fed from KT1.18 after the first time.'],
        ['On both timers we write:', ['Each one\'s function and time', 'Nothing', 'The price'], 'They look alike, and the label prevents mix-ups in maintenance.'],
        ['Q2 trips when S1 is turned:', ['A short in the timer wiring', 'A large motor', 'A long time'], 'An instant breaker trip = a direct path between phase and neutral.'],
      ] },
    b16: { section: SEC_B, title: 'Design and simulate a delayed-off panel with a timer',
      explain: `<p><b>Delayed off:</b> one press on S2 starts the motor at once, and after the button is released the motor keeps running for a set time, then stops by itself. Examples: stair lighting, a drying fan, a lubrication pump that runs for a minute after each cycle.</p>
<p><b>Design:</b></p>
<ol><li>S2 (NO) feeds the coil of off-delay timer KT1.</li>
<li>KT1 15-18 closes at once when powered and stays closed for the set time after the button is released, feeding the coil of K1.</li>
<li>KT1.15's common comes from after the stop button S1, so S1 stops the motor at once, even during the off time.</li></ol>
<p><b>Note:</b> there is no seal-in. The timer itself "remembers" for the set time.</p>
<div class="tip">💡 <b>Designer mindset:</b> every circuit that runs on by itself after the button is released must have a clear stop. Never design a machine the operator cannot stop at once.</div>`,
      gallery: [
        { t: 'Off-delay timer', d: 'Check the function when buying: many multi-function timers need "Off-delay" selected with a switch.' },
        { t: 'Push button S2', d: 'One press is enough; the time starts when the button is released.' },
      ],
      faults: [
        { s: 'The motor stops as soon as the button is released', c: 'The timer is on-delay not off-delay, or K1 fed straight from S2.', k: 'Read the timer function and trace the wire of K1.A1.', f: 'Use an off-delay timer and feed K1 from 18.' },
        { s: 'S1 does not stop the motor during the off time', c: 'KT1.15 fed from before S1.', k: 'Trace the source of KT1.15.', f: 'Move it to S1.12.' },
        { s: 'The motor runs all the time', c: 'S2 stuck or KT1.A1 fed from a permanent line.', k: 'Measure the voltage on KT1.A1 without pressing.', f: 'Repair the button or the wire.' },
      ],
      design: 'Design: S2 feeds the coil of off-delay timer KT1, KT1 15-18 runs K1, and the common KT1.15 comes from after stop button S1 so it stops the motor at once at any moment.',
      quiz: [
        ['In a delayed-off circuit we use:', ['An on-delay timer', 'An off-delay timer', 'A relay only'], 'We need a contact that closes at once and stays closed for a time after the signal is gone.'],
        ['Do we need a seal-in here?', ['Yes', 'No, the timer remembers for the set time', 'Yes, with a relay'], 'The off-delay itself keeps the contact closed after the button is released.'],
        ['S1 does not stop the motor during the time. The cause:', ['KT1.15 fed from before S1', 'Faulty timer', 'Large motor'], 'The common must pass through S1 for S1 to cut it.'],
        ['A practical example:', ['Stair lighting or a drying fan', 'Star-delta', 'Reversing'], 'One press and it runs for a while, then stops by itself.'],
      ] },
    b17: { section: SEC_B, title: 'Hands-on assembly of a delayed-off panel with a timer',
      explain: `<p>Assembling the delayed-off circuit. A small circuit, but used a lot in buildings and plants.</p>${ASSEMBLY}
<h3>Wiring schedule</h3><div class="wiring" data-ex="تأخير الإطفاء"></div>
<h3>Run test</h3><ol><li>Press S2 and release it: K1 runs at once and stays on for the set time.</li><li>Start again and press S1 during the time: it must stop at once.</li><li>Write the time on the label.</li></ol>`,
      example: 'Raise the breakers, give S2 a short press, and count the seconds until the motor stops. Then try S1 during the count.',
      gallery: [
        { t: 'A small panel', d: 'Small circuits like this are built in small boxes near the load, with the same rules: ferrules, numbers, terminals.' },
        { t: 'Gland for the motor cable', d: 'The motor cable enters through a gland sized to its diameter; do not drill a random hole in the box.' },
      ],
      faults: [
        { s: 'The time does not start', c: 'KT1 coil without neutral.', k: 'Measure A1-A2 while pressing S2.', f: 'Connect A2 to neutral.' },
        { s: 'Q2 trips', c: 'A wiring mistake joining phase and neutral.', k: 'Ohmmeter between Q2.2 and X1.N while pressing the buttons.', f: 'Go through the schedule.' },
        { s: 'H1 lights but the motor does not turn', c: 'Q1 off or a lost phase.', k: 'Measure the power voltage at the output of K1.', f: 'Raise Q1 once you know why it tripped.' },
      ],
      quiz: [
        ['The most important test after assembly:', ['S1 stops at once during the off time', 'The lamp colour', 'The wire length'], 'Any circuit that runs on by itself must have an immediate stop.'],
        ['The time does not start when pressed:', ['KT1 coil without neutral on A2', 'The motor', 'Q1'], 'The coil needs both ends: A1 from the button and A2 from neutral.'],
        ['The motor cable enters the box through:', ['A random hole', 'A gland sized to the cable', 'The door'], 'The gland keeps the protection rating and stops the cable being pulled.'],
        ['H1 lights but the motor does not turn:', ['Q1 off or a lost phase', 'The timer', 'S2'], 'The control works (H1 with the coil), so the problem is in the power circuit.'],
      ] },
    b18: { section: SEC_B, title: 'Practical relay application',
      explain: `<p><b>Practical relay application: a tank-filling pump.</b> A float (or level switch) knows when the tank is full, but its contacts are weak and we do not want it to carry the contactor coil directly. The relay solves that.</p>
<ol><li>An "auto" switch S1 feeds the float switch B1.</li>
<li>The float switch contact <b>NC 21-22</b> (closed while the tank is not full) feeds the relay coil KA1.</li>
<li>KA1 <b>11-14 (NO)</b> feeds the contactor coil K1, so the pump runs.</li>
<li>KA1 <b>11-12 (NC)</b> lights the blue lamp H3 "tank full" when the relay drops.</li></ol>
<p><b>Why is this a good design?</b></p>
<ul><li>The float carries only a small relay coil current, so it lasts longer.</li><li>One relay contact for the pump and another for the indication, and a third can be added to send a signal to a PLC.</li><li>If the float wire breaks the relay drops and the pump stops (the tank cannot overflow).</li></ul>
<div class="tip">💡 In reality a dry-run protection is added for the pump (a float in the suction tank), wired in series in the same line. Think about where you would put it.</div>`,
      gallery: [
        { t: 'Relay KA1', d: 'A relay with two changeover contacts is enough here: one for the pump and one for the indication.' },
        { t: 'Mechanical switch', d: 'Like the float, limit switches have small contacts; same idea: the relay carries the load for them.' },
        { t: 'The pump motor', d: 'The contactor and overload protect it, and the relay decides when it runs.' },
      ],
      faults: [
        { s: 'The pump does not stop with the tank full', c: 'The float is wired to NO instead of NC, or it is stuck.', k: 'Move the float by hand and measure continuity between 21 and 22.', f: 'Correct the wiring or clean the float.' },
        { s: 'The pump switches on and off very quickly', c: 'Too small a level difference between start and stop.', k: 'Watch the level and the switching.', f: 'Adjust the float distance or use two floats (high and low) with a seal-in.' },
        { s: 'H3 lights while the pump runs', c: 'H3 wired to 14 instead of 12.', k: 'Ohmmeter on the KA1 contacts.', f: 'Move it to 12.' },
      ],
      design: 'Design: S1 (auto) feeds the closed float contact B1 21-22, which feeds the coil of KA1. KA1 11-14 runs K1 (the pump), and KA1 11-12 lights H3 "tank full".',
      quiz: [
        ['Why not run K1 from the float directly?', ['The float contacts are weak; the relay carries the load and multiplies contacts', 'It is forbidden', 'No reason'], 'The float carries only a small relay coil current so it lasts longer, and the relay gives extra contacts.'],
        ['The float contact used:', ['NO 13-14', 'NC 21-22', 'No difference'], 'NC is closed while the tank is not full, and opens when full so pumping stops.'],
        ['If the float wire breaks:', ['The pump runs for ever', 'The relay drops and the pump stops', 'Nothing happens'], 'Fail-safe design: losing the signal stops the pump so the tank cannot overflow.'],
        ['H3 "full" is on:', ['KA1.14', 'KA1.12', 'K1.A1'], '12 is closed when the relay has dropped, i.e. when the tank is full.'],
      ] },
  };
  Object.assign(window.LESSON_EN, L);
})();
