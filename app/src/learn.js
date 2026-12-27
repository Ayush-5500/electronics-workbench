/* ---------- version 2.3: joined points, wire colours, resistance, part cards. No screen code. ---------- */
// what rows, rails and wires join together, without going through any part. Takes circuit() output.
function joined(circ) {
  const up = new Map(), find = x => { while (up.has(x)) x = up.get(x); return x; };
  for (const [a, b] of circ.wires) { const x = find(netName(a)), y = find(netName(b)); if (x !== y) up.set(x, y); }
  return t => find(netName(t));
}

// a fixed set: the same kind of connection always gets the same colour
const WIRES = {
  gnd: ['#1b1e23', 'Black', 'GND, the minus side'],
  v5: ['#e0453b', 'Red', '5 V and higher supply'],
  v3: ['#e8791e', 'Orange', '3.3 V supply'],
  i2c: ['#e0a81c', 'Yellow', 'I²C: SDA, SCL'],
  spi: ['#2f62c9', 'Blue', 'SPI: MOSI, MISO, SCK, CS'],
  uart: ['#2f9e44', 'Green', 'Serial: TX, RX'],
  analog: ['#8e5bd9', 'Purple', 'Analog readings'],
  sig: ['#0e93a8', 'Cyan', 'Other signals'],
};
const RANK = ['gnd', 'v5', 'v3', 'i2c', 'spi', 'uart', 'analog', 'sig'];
const volt = v => v > 3.6 ? 'v5' : 'v3';

// what one pin says about the wire on it: [kind, true if this pin really supplies the voltage]
function pinKind(part, k) {
  const d = part.def, name = d.pins[k], q = d.p || {};
  if (d.kind === 'battery' || d.kind === 'solar') return k === 1 ? ['gnd'] : [volt(part.state.value ?? q.v), true];
  if (/^GND/.test(name)) return ['gnd'];
  if (d.kind === 'mcu') { if (name === '3V3') return ['v3', true]; if (name === '5V' || name === 'VBUS') return ['v5', true]; if (name === 'VIN') return ['v5']; }
  if (d.kind === 'reg' && name === 'OUT' && !q.neg && !q.adj) return [volt(part.state.value ?? q.v), true];
  if (d.kind === 'module') { if (q.out?.[name] === 'reg') return ['v3', true]; if (name === q.pwr) return [volt(q.vcc[1])]; }
  if (name === '3V3') return ['v3'];
  if (/^(VCC|VDD|VIN|5V|12V)$/.test(name)) return ['v5'];
  if (/^(SDA|SCL)$/.test(name)) return ['i2c'];
  if (/^(MOSI|MISO|SCK|SCLK|SDI|SDO|CS)$/.test(name)) return ['spi'];
  if (/^(TXD?|RXD?)$/.test(name)) return ['uart'];
  if (name === 'AOUT' || name === 'AO' || name === 'wiper' || (d.kind === 'mcu' && /^(A\d+|VP|VN)$/.test(name))) return ['analog'];
  return ['sig'];
}

// colour key of every wire, in order. A supply that really feeds the net wins over a pin that only asks for power.
function wireKinds(circ) {
  const net = joined(circ), ground = new Set(), supply = new Map(), says = new Map();
  const better = (map, n, k) => { if (!map.has(n) || RANK.indexOf(k) < RANK.indexOf(map.get(n))) map.set(n, k); };
  for (const p of circ.parts) p.pins.forEach((t, i) => { const n = net(t), [k, source] = pinKind(p, i); if (k === 'gnd') ground.add(n); else if (source) better(supply, n, k); else better(says, n, k); });
  const rail = new Map();    // only used when nothing on the net says anything
  for (const t of circ.wires.flat()) { const r = netName(t); if (r[0] === 'L' || r[0] === 'R') better(rail, net(t), r[1] === '-' ? 'gnd' : 'v5'); }
  return circ.wires.map(w => { const n = net(w[0]); return ground.has(n) ? 'gnd' : supply.get(n) || (says.get(n) !== 'sig' && says.get(n)) || rail.get(n) || 'sig'; });
}

// resistance between two points with the power off: resistors, pots, switches, coils and windings only
function ohmsBetween(circ, from, to) {
  const net = joined(circ), a = net(from), b = net(to); if (a === b) return 0;
  const edges = [], g = (x, y, G) => edges.push([net(x), net(y), G]);
  for (const p of circ.parts) {
    const q = p.def.p, s = p.state, n = p.pins, m = p.def.kind, x = (s.x ?? 50) / 100;
    if (m === 'res' || m === 'load') g(n[0], n[1], 1 / Math.max(s.value ?? q.ohm, .01));
    else if (m === 'ldr') g(n[0], n[1], 1 / (q.dark * Math.pow(q.light / q.dark, x)));
    else if (m === 'motor') g(n[0], n[1], 1 / q.ohm);
    else if (m === 'ind' || m === 'fuse') g(n[0], n[1], 20);
    else if (m === 'pot') { const R = s.value ?? q.ohm; g(n[0], n[1], 1 / (R * x + 1)); g(n[1], n[2], 1 / (R * (1 - x) + 1)); }
    else if (m === 'switch') for (const [i, j] of (s.on ? q.on : q.off || [])) g(n[i], n[j], 20);
    else if (m === 'relay') { g(n[0], n[1], 1 / q.coil); g(n[2], n[4], 20); }
  }
  const seen = new Set([a]);
  for (let grew = true; grew;) { grew = false; for (const [x, y] of edges) if (seen.has(x) !== seen.has(y)) { seen.add(x).add(y); grew = true; } }
  if (!seen.has(b)) return Infinity;
  const at = new Map([...seen].filter(n => n !== b).map((n, i) => [n, i])), N = at.size;   // b is 0 V
  const A = Array.from({ length: N }, () => new Float64Array(N)), I = new Float64Array(N);
  for (const [x, y, G] of edges) { if (!seen.has(x) || x === y) continue; const i = at.get(x), j = at.get(y); if (i !== undefined) A[i][i] += G; if (j !== undefined) A[j][j] += G; if (i !== undefined && j !== undefined) { A[i][j] -= G; A[j][i] -= G; } }
  I[at.get(a)] = 1;
  return solve(A, I)[at.get(a)];
}

/* ---------- what a part is, what it needs, and the usual mistake ---------- */
// the common ones get their own words, everything else is described by the kind of part it is
const KNOWN = [
  [/HC-SR04 /, 'Measures distance with ultrasound: a pulse on Trig, and the length of the Echo pulse is the distance.', 'Wiring Echo straight to an ESP32 pin. Use two resistors as a divider.'],
  [/DHT(11|22)/, 'Reads temperature and humidity and sends both over one data wire.', 'Reading it more often than once every second or two, which gives errors.'],
  [/PIR/, 'Notices a warm body moving in front of it.', 'Testing it at once. It needs up to a minute after power on to settle.'],
  [/^MQ-/, 'Senses a gas with a small heated element.', 'Trusting the first reading. The heater needs time, and it draws a lot of current.'],
  [/MPU-?6050/, 'Measures acceleration and rotation, over I²C.', 'Moving it during calibration, so every later reading is off.'],
  [/BMP280|BME280/, 'Measures air pressure and temperature (BME280 also humidity).', 'Using the wrong I²C address. It is usually 0x76 or 0x77.'],
  [/DS18B20/, 'A digital thermometer on one data wire.', 'Leaving out the 4.7 kΩ resistor between data and supply.'],
  [/SSD1306|OLED/, 'A small screen for text and simple pictures.', 'Using the wrong address or screen size in the code, so it stays blank.'],
  [/servo$/i, 'Turns its arm to the angle you ask for.', 'Powering it from a 3.3 V pin. Give it its own 5 V and join the GNDs.'],
  [/nRF24/, 'Sends and receives data by radio over short distances.', 'Feeding it 5 V, or forgetting a capacitor across its supply pins.'],
  [/HC-0[56]/, 'Bluetooth serial link to a phone or another board.', 'Joining TX to TX. Its TX goes to your RX, and its RX to your TX.'],
  [/NEO-?\d|GPS/i, 'Receives satellite signals and reports position and time.', 'Testing indoors. It needs a view of the sky to get a fix.'],
  [/ESP32|ESP8266|NodeMCU|Wemos/, 'A small computer with Wi-Fi that runs your program and drives its pins.', 'Putting 5 V on a pin, or drawing motor current from a pin.'],
  [/Arduino Uno|Arduino Nano/, 'A small computer that runs your program and drives its pins.', 'Drawing motor or relay current straight from a pin.'],
  [/Raspberry Pi/, 'A small computer whose pins work at 3.3 V.', 'Putting 5 V on a pin. That can destroy it.'],
];
function kindText(d) {
  const q = d.p || {};
  switch (d.kind) {
    case 'res': return ['Limits current and drops voltage.', 'Reading the colour bands from the wrong end. Measure it if unsure.'];
    case 'load': return ['Turns electricity into heat, light or sound, and draws current like a resistor.', 'Running it from a supply that cannot give enough current.'];
    case 'ldr': return ['A resistor whose value drops as more light falls on it.', 'Reading it without a second resistor. Make a divider to get a voltage.'];
    case 'cap': return q.polar ? ['Stores charge. This kind has a plus and a minus side.', 'Fitting it backwards. The stripe marks the minus leg.'] : ['Stores charge and smooths quick changes. Either way round.', 'Placing it far from the chip it is meant to steady.'];
    case 'ind': return ['Stores energy in a magnetic field and resists changes in current.', 'Using one rated for less current than the circuit draws.'];
    case 'fuse': return ['Breaks the circuit when too much current flows.', 'Replacing it with a bigger one so it stops blowing.'];
    case 'diode': return q.led ? ['Gives light when current flows from the long leg to the short leg.', 'No resistor in series, or fitted backwards.'] : ['Lets current flow one way only.', 'Fitting it backwards. The stripe marks the cathode.'];
    case 'zener': return ['Holds a steady voltage when fed backwards through a resistor.', 'Using it with no series resistor.'];
    case 'bjt': return [`A ${q.pnp ? 'PNP' : 'NPN'} transistor: a small current at B switches a bigger one between C and E.`, 'No resistor on the base, or guessing the leg order.'];
    case 'mos': return [`A ${q.pch ? 'P' : 'N'}-channel MOSFET: the voltage on the gate switches the current.`, 'Leaving the gate unconnected, so it switches by itself.'];
    case 'pot': return ['A resistor you adjust by turning. The middle leg is the wiper.', 'Using the two outer legs only, where turning does nothing.'];
    case 'battery': return ['Supplies the power for the circuit.', 'Letting plus touch minus, which is a short circuit.'];
    case 'solar': return ['Makes electricity from light. Its voltage depends on how bright it is.', 'Expecting full voltage indoors.'];
    case 'reg': return ['Gives a steady voltage from a different input voltage.', q.boost ? 'Asking for more current than the input can feed.' : 'Too little headroom: the input must be higher than the output.'];
    case 'logic': return ['A logic chip: its outputs follow its inputs by a fixed rule.', 'Leaving inputs unconnected, so they pick up noise.'];
    case 'opamp': return q.od ? ['A comparator: says which of two voltages is higher.', 'No pull-up resistor on the output, so it never goes high.'] : ['An amplifier that compares its two inputs and drives its output.', 'Expecting the output to reach the full supply voltage.'];
    case 'timer': return ['A timer: with resistors and a capacitor it makes pulses or delays.', 'Leaving RESET unconnected instead of tying it to VCC.'];
    case 'switch': return ['Opens or closes a connection when you operate it.', 'Using two legs that are already joined inside, so it is always on.'];
    case 'relay': return ['A small coil current closes contacts that can switch a separate circuit.', 'Driving the coil from a pin with no transistor and no diode.'];
    case 'motor': return [`Turns electricity into ${q.what === 'lamp' ? 'light' : 'movement'}.`, 'Powering it from a board pin. Use a driver or a transistor.'];
    case 'seg7': return ['Several LEDs in one package, sharing one leg.', 'One resistor for all of them. Give each its own.'];
    case 'hbridge': return ['A motor driver: small signals switch motor power in either direction.', 'Not joining the driver GND to the board GND.'];
    case 'mcu': return ['A small computer that runs your program and drives its pins.', 'Putting more than its pin voltage on a pin.'];
    default: return d.cat === 'displays' ? ['A display your board writes to.', 'Wrong supply voltage or wiring order on the data pins.']
      : d.cat === 'radio' || d.cat === 'gps' ? ['A wireless module your board talks to.', 'Feeding it more than its voltage, or swapping TX and RX.']
      : d.cat === 'sensors' ? ['A sensor module that tells your board what it measures.', 'Forgetting GND, or reading the wrong output pin.']
      : ['A ready-made module.', 'Forgetting to join its GND to the rest of the circuit.'];
  }
}
// only numbers the catalogue actually holds; nothing is guessed
function ratings(d) {
  const q = d.p || {}, out = [];
  if (q.vcc) out.push(`${q.vcc[0]}–${q.vcc[1]} V supply`);
  if (d.kind === 'mcu') out.push(`pins work at ${q.io} V, never above ${q.pinMax} V`);
  else if (q.pinMax) out.push(`signal pins up to ${q.pinMax} V`);
  if (q.ma) out.push(`about ${q.ma} mA`);
  if (d.kind === 'res') out.push(si(q.ohm, 'Ω'), (q.watt || .25) + ' W');
  if (d.kind === 'load') out.push(si(q.ohm, 'Ω'), (q.watt || 5) + ' W');
  if (d.kind === 'cap') out.push(si(q.f, 'F'), 'up to ' + q.vmax + ' V');
  if (d.kind === 'ind') out.push(si(q.h, 'H'));
  if (d.kind === 'pot') out.push(si(q.ohm, 'Ω'));
  if (d.kind === 'fuse') out.push('blows above ' + si(q.amax, 'A'));
  if (d.kind === 'diode') out.push(`drops about ${q.vf} V`, `up to ${si(q.imax, 'A')}`);
  if (d.kind === 'zener') out.push(`holds ${q.vz} V`, `${q.watt} W`);
  if (d.kind === 'bjt' || d.kind === 'mos') out.push('up to ' + si(q.imax, 'A'));
  if (d.kind === 'mos') out.push(`starts to conduct around ${q.vth} V on the gate, needs more to switch fully on`);
  if (d.kind === 'battery' || d.kind === 'solar') out.push(q.v + ' V');
  if (d.kind === 'reg' && q.v) out.push(`${q.neg ? '−' : ''}${q.v} V out`);
  if (d.kind === 'reg' && q.vmax) out.push(`input up to ${q.vmax} V`);
  if (['logic', 'opamp', 'timer'].includes(d.kind) && q.vmax) out.push(`supply up to ${q.vmax} V`);
  if (d.kind === 'motor' || d.kind === 'relay') out.push(q.v + (d.kind === 'relay' ? ' V coil' : ' V'));
  return out;
}
function partInfo(d) {
  const known = KNOWN.find(k => k[0].test(d.name)), [does, mistake] = known && !['res', 'cap', 'diode'].includes(d.kind) ? known.slice(1) : kindText(d);
  return { does, mistake, needs: ratings(d).join(' · ') };
}
if (typeof module !== 'undefined') module.exports = { joined, wireKinds, ohmsBetween, partInfo, ratings, WIRES };
