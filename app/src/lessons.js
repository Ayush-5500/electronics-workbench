/* ---------- guided lessons: you build, the app checks each step ---------- */
const LED330 = r => [['Carbon film resistor ¼W', [`b${r}`, `b${r + 4}`], { value: 330 }], ['Red LED 5mm', [`d${r + 4}`, `d${r + 5}`]]];
const RAILS = [['0.0', 'L+1'], ['0.1', 'L-1']], SUPPLY = ['5V bench supply', [330, 40]], ESP_ON_BOARD = ['ESP32 DevKit 38-pin', [340, 20, { c: 'b', r: 1 }]];
const RES = 'Carbon film resistor ¼W', LEDR = 'Red LED 5mm', BUTTON = 'Push button 6mm';
/* at: the holes to light up. get: the part to put in. prog: the step is done in the block editor.
   ok(c): is it done? once: a thing to see happen; it stays done after it was seen. */
const blinkStart = n => ({ name: n, parts: [ESP_ON_BOARD, ...LED330(22)], wires: [] });
const setTo = (b, pin, v) => b?.t === 'set' && b.pin === pin && b.v === v;
const isButton = b => b.t === 'if' && b.pin === '4' && b.up && (b.is === 'low' || b.is === 'high');
const LESSONS = [
  { name: 'Light an LED', about: 'A resistor, an LED and two wires', start: { name: 'Lesson: light an LED', parts: [SUPPLY], wires: RAILS },
    steps: [
      { text: 'Put a resistor in the board. Press Get it, then tap holes b3 and b7. Either way round is fine.', get: RES, at: ['b3', 'b7'], ok: c => c.between(RES, 'b3', 'b7') },
      { text: 'Tap the resistor and change its value to 330.', at: ['b3', 'b7'], ok: c => { const p = c.between(RES, 'b3', 'b7'), v = p && (p.state.value ?? p.def.p.ohm); return v >= 300 && v <= 360; } },
      { text: 'Add a red LED. Its long leg (+) goes in d7, the short leg in d8. It only works this way round.', get: LEDR, at: ['d7', 'd8'], ok: c => c.between(LEDR, 'd7', 'd8', true) },
      { text: 'Press Wire. Join the red + rail (L+3) to a3.', at: ['L+3', 'a3'], ok: c => c.same('L+3', 'a3') },
      { text: 'Join a8 to the blue − rail (L-8). Now the current has a way back.', at: ['a8', 'L-8'], ok: c => c.same('a8', 'L-8') },
      { text: 'Press Power.', once: true, at: [], ok: c => c.current(LEDR) > .002 },
    ], end: 'The current goes from +, through the resistor and the LED, back to −. The resistor keeps it near 9 mA. Without it the LED would burn.' },
  { name: 'LED with a push button', about: 'Open and close the path yourself', start: { name: 'Lesson: push button', parts: [SUPPLY, ...LED330(10)], wires: [...RAILS, ['a15', 'L-15']] },
    steps: [
      { text: 'Add a push button. Its two legs go in c5 and c10.', get: BUTTON, at: ['c5', 'c10'], ok: c => c.between(BUTTON, 'c5', 'c10') },
      { text: 'Press Wire. Join the red + rail (L+5) to a5.', at: ['L+5', 'a5'], ok: c => c.same('L+5', 'a5') },
      { text: 'Press Power. The LED stays dark, because the button is open.', once: true, at: [], ok: c => c.powered && c.dark(LEDR) },
      { text: 'Tap the button on the board to press it. To let go, tap Press on its card.', once: true, at: ['c5', 'c10'], ok: c => c.current(LEDR) > .002 },
    ], end: 'A circuit needs one closed path. The button opens and closes that path.' },
  { name: 'Measure and divide a voltage', about: 'Two resistors, and the meter', start: { name: 'Lesson: voltage divider', parts: [SUPPLY], wires: RAILS },
    steps: [
      { text: 'Add a resistor in b5 and b10. Its value stays 1 kΩ.', get: RES, at: ['b5', 'b10'], ok: c => c.between(RES, 'b5', 'b10') },
      { text: 'Add a second 1 kΩ resistor in d10 and d15. The two meet in row 10.', get: RES, at: ['d10', 'd15'], ok: c => c.between(RES, 'd10', 'd15') },
      { text: 'Press Wire. Join the red + rail (L+5) to a5.', at: ['L+5', 'a5'], ok: c => c.same('L+5', 'a5') },
      { text: 'Join a15 to the blue − rail (L-15).', at: ['a15', 'L-15'], ok: c => c.same('a15', 'L-15') },
      { text: 'Press Power, then Meter. Tap a10, the row where the two meet.', once: true, at: ['a10'], ok: c => c.powered && c.probeAt('a10') && Math.abs(c.volts('a10') - 2.5) < .2 },
    ], end: 'Two equal resistors cut 5 V in half, to 2.5 V. This is how a 5 V sensor signal, like Echo on the HC-SR04, is made safe for an ESP32 pin, which takes 3.3 V at most.' },
  { name: 'Blink an LED with an ESP32', about: 'Your first block program', start: blinkStart('Lesson: ESP32 blink'),
    steps: [
      { text: 'Press Wire. Join pin 23 of the ESP32 to the resistor: j2 to a22.', at: ['j2', 'a22'], ok: c => c.same(c.pin('23'), 'a22') },
      { text: 'Join GND of the ESP32 to the short leg of the LED: a14 to a27.', at: ['a14', 'a27'], ok: c => c.same(c.pin('GND'), 'a27') },
      { text: 'Open the program. Press Add block, Set pin. Choose pin 23 and High.', prog: true, at: [], ok: c => c.prog.some(b => setTo(b, '23', 1)) },
      { text: 'Below it add: Wait 500 ms, Set pin 23 to Low, Wait 500 ms.', prog: true, at: [], ok: c => { const l = c.prog, k = l.findIndex(b => setTo(b, '23', 1)); return l[k + 1]?.t === 'wait' && l[k + 1].ms >= 100 && setTo(l[k + 2], '23', 0) && l[k + 3]?.t === 'wait' && l[k + 3].ms >= 100; } },
      { text: 'Close the program. Press Power and watch the LED.', once: true, at: [], ok: c => { const i = c.current(LEDR); if (i > .002) c.seen.lit = true; else if (c.powered && c.seen.lit) c.seen.dark = true; return !!c.seen.dark; } },
    ], end: 'High puts 3.3 V on the pin, Low puts 0 V. At the end the program starts again from the top, so the LED keeps blinking.' },
  { name: 'Read a button with an ESP32', about: 'If, Otherwise and Pull-up', start: { ...blinkStart('Lesson: ESP32 button'), wires: [['j2', 'a22'], ['a14', 'a27']] },
    steps: [
      { text: 'Add a push button. Its two legs go in b30 and b33.', get: BUTTON, at: ['b30', 'b33'], ok: c => c.between(BUTTON, 'b30', 'b33') },
      { text: 'Press Wire. Join pin 4 of the ESP32 to the button: j13 to a30.', at: ['j13', 'a30'], ok: c => c.same(c.pin('4'), 'a30') },
      { text: 'Join the other leg to GND: a33 to b27.', at: ['a33', 'b27'], ok: c => c.same(c.pin('GND'), 'a33') },
      { text: 'Open the program. Add If: pin 4 is Low, with Pull-up on.', prog: true, at: [], ok: c => c.prog.some(isButton) },
      { text: 'Inside the If, set pin 23 to High. Under Otherwise, set pin 23 to Low.', prog: true, at: [], ok: c => c.prog.some(b => { if (!isButton(b)) return false; const [press, rest] = b.is === 'low' ? [b.yes, b.no] : [b.no, b.yes]; return press.some(x => setTo(x, '23', 1)) && rest.some(x => setTo(x, '23', 0)); }) },
      { text: 'Close the program and press Power. The LED stays dark.', once: true, at: [], ok: c => c.powered && c.dark(LEDR) },
      { text: 'Tap the button on the board to press it. To let go, tap Press on its card.', once: true, at: ['b30', 'b33'], ok: c => c.current(LEDR) > .002 },
    ], end: 'Pull-up holds the pin high while the button is open. Pressing it joins the pin to GND, so the pin reads low. That is why the program asks for Low.' },
];
/* what a step may look at. circ: circuit(). live(id): the simulator's answers for a part. */
function lessonView(circ, { powered = false, live = () => null, probe = null, volts = () => null, seen = {} } = {}) {
  const net = joined(circ), same = (a, b) => !!a && !!b && net(a) === net(b), all = name => circ.parts.filter(p => p.def.name === name), esp = circ.parts.find(p => canProgram(p.def));
  const strip = (a, b) => netName(a) === netName(b);
  return {
    powered, seen, same, volts, prog: esp?.state.prog || [], pin: name => esp?.pins[esp.def.pins.indexOf(name)],
    between: (name, a, b, oneWay) => all(name).find(p => strip(p.pins[0], a) && strip(p.pins[1], b) || !oneWay && strip(p.pins[0], b) && strip(p.pins[1], a)),
    current: name => powered ? Math.max(0, ...all(name).map(p => live(p.id)?.i || 0)) : 0,
    dark: name => all(name).length > 0 && all(name).every(p => live(p.id)?.i !== undefined && live(p.id).i < 1e-4),
    probeAt: t => !!probe && same(probe, t),
  };
}
/* the first step that is not done. Taking a wire out again brings its step back; things you have seen happen stay done. */
function lessonStep(l, view) { const steps = LESSONS[l.i].steps; for (let k = 0; k < steps.length; k++) { if (steps[k].once && l.done[k]) continue; if (!steps[k].ok(view)) return k; if (steps[k].once) l.done[k] = true; } return steps.length; }
if (typeof module !== 'undefined') module.exports = { LESSONS, lessonView, lessonStep };
