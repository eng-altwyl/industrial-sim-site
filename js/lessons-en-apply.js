/* English mode only: photo markers in English, then the English lesson texts (js/lessons-en*.js) replace the
   Arabic fields of the same lessons, so the page renders in English from the start (no word-by-word translation). */
(function () {
  const P = {
    contactor: [['1 L1', 'Power input from the supply (first phase). Odd numbers come in.'], ['3 L2', 'Power input, second phase.'], ['5 L3', 'Power input, third phase.'],
      ['13', 'Auxiliary NO contact (terminal 13). With 14 it is used for the seal-in.'], ['2 T1', 'Power output to the overload and then the motor. Even numbers go out.'], ['4 T2', 'Power output, second phase.'],
      ['6 T3', 'Power output, third phase.'], ['14', 'The second terminal of auxiliary NO contact 13-14.'],
      ['A2', 'Coil terminal A2 (goes to neutral). Terminal A1 is on the upper rear side, and the contactor coil sits between them.'],
      ['Plunger', 'The moving part and travel indicator: it drops when the coil is fed. Press it by hand for testing only, with the supply off.'],
      ['Data', 'The rating plate: AC-3 current and power, coil voltage and terminal diagram.'], ['DIN', 'The clip for mounting on a DIN rail.']],
    contactor_parts: [['Coil', 'The coil A1-A2: when fed it becomes a magnet that pulls the moving core.'], ['Fixed core', 'The fixed iron core the magnetic field passes through.'],
      ['Moving core', 'The moving core (armature): pulled to the fixed core, it carries the moving contacts with it.'], ['Spring', 'Return spring: puts the contacts back to normal when the coil is de-energised.'],
      ['Main', 'The fixed main contacts of the power circuit (1-2, 3-4, 5-6).'], ['Moving', 'The moving contacts: close onto the fixed ones when the coil works.'],
      ['Auxiliary', 'Small auxiliary contacts for the control circuit (13-14 and 21-22).'], ['Screws', 'The terminal screws the wires are tightened on.']],
    overload: [['Ir', 'Current setting dial: set it to the motor current In from its nameplate.'], ['Test', 'Trip test button: simulates an overload to prove 95-96 cuts the control.'],
      ['95', 'Overload NC contact (95-96): in series at the start of the control circuit, opens on overload.'], ['96', 'The second terminal of NC contact 95-96.'],
      ['97', 'Alarm NO contact (97-98): closes on a trip and lights the fault lamp.'], ['98', 'The second terminal of alarm contact 97-98.'],
      ['2 T1', 'Output to the motor (first phase).'], ['4 T2', 'Output to the motor (second phase).'], ['6 T3', 'Output to the motor (third phase).'],
      ['Reset', 'Reset button after a trip, and its switch between manual (Man) and automatic (Auto).'], ['Pins', 'Copper pins that plug straight into contactor outputs 2-4-6 (these are the overload inputs 1-3-5).']],
    overload_combo: [['2 T1', 'Contactor output (red) feeding the overload.'], ['14', 'Contactor auxiliary NO contact (yellow).'], ['Link', 'The overload pins plug into the contactor terminals: no wires between them.'],
      ['Ir', 'Current setting dial.'], ['Test', 'Trip test button.'], ['Reset', 'Reset button.'], ['95', 'NC contact 95 for the control.'], ['96', 'NC contact 96.'],
      ['97', 'Alarm NO contact 97.'], ['98', 'Alarm NO contact 98.'], ['T1-T3', 'Overload output to the motor (blue): 2/T1, 4/T2 and 6/T3.']],
    mcb: [['1', 'Input of the first pole from the supply (top).'], ['3', 'Input of the second pole.'], ['2', 'Output of the first pole to the load.'], ['4', 'Output of the second pole.'],
      ['Lever', 'Operating lever: up ON, down OFF. The two poles are tied so they trip together.'], ['C16', 'Curve C and rated current 16 A.'], ['Icu', 'The box 4500 = breaking capacity 4.5 kA.'], ['DIN', 'The DIN rail the breaker is mounted on.']],
    mcb4: [['1', 'L1 input.'], ['3', 'L2 input.'], ['5', 'L3 input.'], ['N', 'Neutral input.'], ['2', 'L1 output to the load.'], ['N', 'Neutral output.'], ['Levers', 'Four tied levers: tripping any pole trips all four.']],
    mccb: [['In', 'Input terminals from the supply (three poles at the top).'], ['Out', 'Output terminals to the load at the bottom.'], ['Handle', 'The handle: ON / OFF, with a middle position after a fault trip.'],
      ['100A', 'Frame rated current.'], ['Trip', 'Mechanical trip test button (push to trip).'], ['Icu', 'Breaking capacity table by voltage (e.g. 25 kA at 240 V).']],
    rcd: [['1', 'Phase input from the supply.'], ['N', 'Neutral input (the neutral must pass through the RCD).'], ['2', 'Phase output to the load.'], ['N', 'Neutral output to the load. Do not mix it with another circuit\'s neutral.'],
      ['Lever', 'Operating lever.'], ['IΔn', 'Leakage sensitivity (0.1 A here) and rated current 100 A.'], ['Diagram', 'The internal diagram and the test button T circuit.']],
    rcd4: [['1', 'L1 input.'], ['3', 'L2 input.'], ['5', 'L3 input.'], ['N', 'Neutral input.'], ['2', 'L1 output.'], ['N', 'Neutral output.'],
      ['TEST', 'Test button: press it monthly, it must trip at once.'], ['Lever', 'Operating lever.'], ['IΔn', 'IΔn = 0.03 A (30 mA for protecting people) and current 40 A.']],
    mpcb: [['1 L1', 'L1 input.'], ['3 L2', 'L2 input.'], ['5 L3', 'L3 input.'], ['2 T1', 'Output to the motor.'], ['6 T3', 'Output to the motor.'], ['Ir', 'Current dial set to the motor In.'],
      ['Handle', 'On/off handle.'], ['Test', 'Trip test button.'], ['Thermal', 'Thermal protection symbol (overload).'], ['I>', 'Magnetic protection symbol (short circuit).']],
    mpcb2: [['23', 'Auxiliary NO contact (23-24) in the top block.'], ['13', 'Auxiliary NO contact (13-14): shows the breaker state to the control or PLC.'], ['Ir', 'Setting dial (0.55-0.8 A on this model).'],
      ['Handle', 'Handle: ON / OFF / TRIPPED.'], ['Test', 'Trip test button.'], ['2 T1', 'Output to the motor.'], ['6 T3', 'Output to the motor.']],
    fuse_nh: [['Blade', 'Contact blades: they plug into the fuse base.'], ['gG', 'Size NH1 and type gG/gL (general protection).'], ['250A', 'Rated current.'], ['120kA', 'Breaking capacity up to 120 kA at 500 V.'], ['Indicator', 'Blown indicator: changes when the fuse melts.']],
    relay_socket: [['Relay', 'The clear relay body: pulls out of the socket and is replaced without removing wires.'], ['Test', 'Manual test button / flag.'], ['Clip', 'Clip that holds the relay in the socket against vibration.'],
      ['Terminals', 'Socket terminal screws: A1-A2 for the coil and 11-12-14 for the contact (per the diagram).'], ['Diagram', 'The terminal diagram printed on the socket: this tells you where A1, A2 and the contacts are.']],
    relay_plug: [['Relay', 'Ice-cube relay with four changeover contacts.'], ['Test', 'The coloured test button: often blue for a DC coil and red for an AC coil.'], ['Socket', 'The socket with numbered terminals: A1-A2 for the coil and 11-14, 21-24... for the contacts.'], ['Clip', 'Retaining clip.']],
    relay_slim: [['A1', 'Coil terminal A1 (+24 V DC here).'], ['A2', 'Coil terminal A2 (0 V).'], ['24V', 'Coil voltage 24 V DC: suits a PLC output.'], ['14', 'NO contact 14.'], ['11', 'Common COM 11.'], ['Eject', 'Lever to eject the relay from its socket.']],
    timer: [['Dial', 'Time setting dial: time = end of range × dial value.'], ['Range', 'Range switch (A/B) sets the end of the scale: seconds or minutes.'], ['ON', 'Supply lamp: coil A1-A2 is fed.'],
      ['UP', 'Time-elapsed lamp: the contact has changed (15-18 closed).'], ['Voltage', 'The printed supply voltage: match it to the control circuit. The terminals (A1-A2, 15-16-18) are in the socket behind.']],
    pushbutton: [['Head', 'The button head the operator presses; its colour sets its function.'], ['Block', 'The contact body behind the head.'], ['Terminal', 'Contact terminals: NO (13-14) for start or NC (11-12) for stop.'], ['Terminal', 'The other contact terminal.']],
    estop: [['Mushroom', 'The red mushroom head: latches when pressed, released by turning.'], ['Yellow', 'The yellow base sets the e-stop apart from any other button.']],
    selector: [['Knob', 'Selector knob: stays in the position you put it.'], ['Data', 'Rating plate: current and voltage.'], ['Decks', 'Contact decks (cams): each deck has two numbered contacts (1-2, 3-4...).']],
    cam: [['Knob', 'The rotary handle.'], ['0 / 1', 'The positions printed on the face.'], ['Decks', 'Contact decks behind the face; their number sets how many circuits it switches.'], ['Size', 'A coin for scale: one of the smallest cam switches.']],
    limit: [['Roller', 'The roller the machine touches.'], ['Lever', 'The lever passes the movement to the switch.'], ['Body', 'Switch body: inside are NO (13-14) and NC (21-22) contacts.'], ['Cable', 'Cable entry.']],
    microswitch: [['Lever', 'The lever presses the small switch button.'], ['Terminal', 'The three terminals: COM common, NO and NC.'], ['Terminal', 'Second terminal.'], ['Terminal', 'Third terminal.'],
      ['5A', 'Allowed contact current (5 A 250 V AC): small, so it drives a relay, not a motor.']],
    terminals: [['Terminal', 'Terminal blocks: each cell joins a panel wire to an outside cable wire.'], ['Numbers', 'Marker strip: every terminal with its drawing number.'], ['Blue', 'Blue terminals for neutral.']],
    motor: [['Plate', 'Nameplate: kW, voltage, current In, cosφ, speed.'], ['Terminals', 'Terminal box: U V W (or U1 V1 W1 / U2 V2 W2) and the earth point PE inside.'], ['Shaft', 'The shaft coupled to the load.'],
      ['Fan', 'Fan cover: cools the motor. Do not block it.'], ['Feet', 'Mounting feet.']],
    multimeter: [['Screen', 'The display.'], ['Dial', 'Mode selector: V~, V⎓, Ω and continuity.'], ['10A', '10 A socket: for measuring current in series only. Never measure voltage with the lead in it.'],
      ['COM', 'Common socket: always the black lead.'], ['VΩ', 'Voltage and resistance socket: the red lead.'], ['Probes', 'The test leads (probes): hold them by the insulation only.']],
    clamp: [['Jaw', 'The jaw: around one wire only.'], ['Trigger', 'Trigger that opens the jaw.'], ['Dial', 'Mode dial: A~ for current, V, Ω.'], ['Screen', 'The display.'], ['Inrush', 'Button for measuring starting current (inrush).'], ['Sockets', 'Lead sockets for voltage and resistance.']],
    megger: [['MΩ', 'Megohm scale: the higher the reading, the better the insulation.'], ['250V', 'Test voltage and range.'], ['Button', 'Test button: injects the high voltage while pressed. Do not touch the leads.'], ['EARTH', 'Earth lead socket.'], ['LINE', 'Line lead socket (the conductor under test).']],
    testpen: [['Tip', 'The screwdriver tip that touches the terminal.'], ['Neon', 'The neon lamp: lights when a phase is present.'], ['Cap', 'The metal cap: touch it with your finger to complete the path through your body (with a tiny current).']],
    acb: [['OFF', 'Off button.'], ['ON', 'On button.'], ['Spring', 'Closing spring charged indicator.'], ['Charge', 'Lever for charging the spring by hand.'], ['ETU', 'Electronic trip unit: Ir, Isd and Ii settings.'],
      ['Control', 'Auxiliary control terminals (shunt and closing coils, contacts).'], ['Rack', 'Opening for the racking handle, to withdraw and insert for maintenance.']],
    gland2: [['Seal', 'The rubber seal: presses on the cable, keeping out water and dust and taking the pull.'], ['Thread', 'The thread: goes through the enclosure hole and is fixed with a nut inside.'], ['Nut', 'Sealing nut: the tighter, the harder the seal presses on the cable.']],
    ferrule: [['Tube', 'The tinned copper tube: crimped onto the strands and enters the terminal.'], ['Collar', 'The plastic collar: its colour shows the cross-section.'], ['Wire', 'The flexible wire.']],
    lug: [['Small', 'A small lug for thin wires.'], ['Hole', 'Screw hole: matches the terminal screw diameter.'], ['Barrel', 'The barrel: crimped onto the cable at the right size.']],
    dinrail_clip: [['Screw', 'Screw fixing the rail to the plate.'], ['35mm', 'The standard 35 mm rail profile.']],
  };
  const pins = window.PART_PINS || {};
  for (const k in P) if (pins[k]) pins[k] = pins[k].map((p, i) => (P[k][i] ? { ...p, n: P[k][i][0], t: P[k][i][1] } : p));

  const E = window.LESSON_EN || {}, S = window.LESSON_EN_SEC || {};
  (window.COURSES || []).forEach(c => c.lessons.forEach(l => {
    const e = E[l.id];
    if (!e) { if (l.section && /^ج/.test(l.section)) l.section = S.c; return; }
    l.title = e.title; l.section = e.section; if (e.explain) l.explain = e.explain;
    if (e.gallery && l.gallery) l.gallery = l.gallery.map((g, i) => ({ ...g, ...(e.gallery[i] || {}) }));
    if (e.faults) l.faults = e.faults;
    if (e.quiz) l.quiz = l.quiz.map((q, i) => (e.quiz[i] ? { ...q, q: e.quiz[i][0], a: e.quiz[i][1], why: e.quiz[i][2] } : q));
    if (e.example && l.example) l.example = { ...l.example, task: e.example };
    if (e.design && l.design) l.design = { ...l.design, task: e.design };
  }));
})();
