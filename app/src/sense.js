/* ---------- version 2.9: sensors, motor driver and servo for the block programs. No screen code. ----------
   Blocks name a part on the bench; which ESP32 pins it uses is read from the wires. Nothing here ever changes a wire. */
const quantity = (name, unit, min, max, def, step = 1) => ({ name, unit, min, max, def, step });
const TEMP = (min, max) => quantity('Temperature', '°C', min, max, 25, .1);
// need: sensor pin -> what its ESP32 pin has to do. from: worked out from another reading, so it has no slider.
const SENSORS = {
  'HC-SR04 distance': { need: { Trig: 'out', Echo: 'in' }, reads: { distance: quantity('Distance', 'cm', 2, 400, 50) } },
  'DHT22 temperature and humidity': { need: { DATA: 'both' }, reads: { temp: TEMP(-40, 80), hum: quantity('Humidity', '%', 0, 100, 50) } },
  'BMP280 pressure': { need: { SDA: 'both', SCL: 'both' }, reads: { pres: quantity('Pressure', 'hPa', 300, 1100, 1013), temp: TEMP(-40, 85), alt: { ...quantity('Altitude', 'm', -700, 9200, 100), from: st => Math.round(44330 * (1 - (st('pres') / 1013.25) ** .1903)) } } },
  'MPU-6050 motion': { need: { SDA: 'both', SCL: 'both' }, reads: { tilt: quantity('Tilt', '°', 0, 180, 0), acc: quantity('Acceleration', 'g', 0, 16, 1, .1), spin: quantity('Spin', '°/s', 0, 2000, 0) } },
  'DS18B20 temperature': { need: { DATA: 'both' }, reads: { temp: TEMP(-55, 125) } },
  'NEO-6M GPS': { need: { TX: 'in' }, reads: { fix: { ...quantity('Position found', '', 0, 1, 1), yes: true }, sats: quantity('Satellites', '', 0, 12, 8), alt: quantity('Altitude', 'm', -100, 9000, 100), speed: quantity('Speed', 'km/h', 0, 500, 0), lat: quantity('Latitude', '°', -90, 90, 0, .0001), lon: quantity('Longitude', '°', -180, 180, 0, .0001) } },
};
SENSORS['DS18B20 waterproof probe'] = SENSORS['DS18B20 temperature'];
const DRIVER = 'L298N motor driver', SERVO_PART = 'SG90 servo';
const READ_KEYS = new Set(Object.values(SENSORS).flatMap(s => Object.keys(s.reads)));
// the pretend reading of one sensor. A missing or damaged value counts as the normal one.
function reading(name, state, k) {
  const r = SENSORS[name].reads[k]; if (r.from) return r.from(x => reading(name, state, x));
  const v = state.read?.[k]; return Number.isFinite(v) ? Math.max(r.min, Math.min(r.max, v)) : r.def;
}
const isDevice = b => b.t === 'motor' || b.t === 'servo' || b.t === 'if' && b.read !== undefined;
const fitsBlock = (name, b) => b.t === 'motor' ? name === DRIVER : b.t === 'servo' ? name === SERVO_PART : !!SENSORS[name]?.reads[b.read];
/* Which ESP32 pins a block's part is wired to: {pins: {Trig: '19', …}, problem?, note?}. circ is circuit() output. */
function hookup(circ, board, b) {
  const dev = circ.parts.find(p => p.id === b.id); if (!dev || !fitsBlock(dev.def.name, b)) return { pins: {}, problem: 'This part is not on the bench any more. Choose another one, or delete the block.' };
  const net = circ.net ||= joined(circ), at = x => net(dev.pins[dev.def.pins.indexOf(x)]), pins = {}, names = board.def.pins;
  const find = (n, kind) => progPins(board.def, kind === 'in' ? PROG_IN : PROG_OUT).find(x => net(board.pins[names.indexOf(x)]) === n);
  if (!names.some((x, i) => /^GND/.test(x) && net(board.pins[i]) === at('GND'))) return { pins, problem: 'Its GND is not joined to the ESP32 GND.' };
  const [need, en] = b.t === 'motor' ? [b.side === 'A' ? { IN1: 'out', IN2: 'out' } : { IN3: 'out', IN4: 'out' }, 'EN' + b.side] : b.t === 'servo' ? [{ SIG: 'out' }] : [SENSORS[dev.def.name].need];
  for (const [x, kind] of Object.entries(need)) {
    // Echo normally arrives through a voltage divider, so look past resistors
    const pin = x === 'Echo' ? pastResistors(circ, net, at(x), n => find(n, kind)) : find(at(x), kind);
    if (!pin) return { pins, problem: `${x} is not wired to an ESP32 pin ${kind === 'in' ? 'this program can read' : 'that can send'}.${kind === 'in' ? '' : ' Pins 34, 35, VP and VN can only listen.'}` };
    pins[x] = pin;
  }
  if (new Set(Object.values(pins)).size < Object.keys(pins).length) return { pins, problem: 'Two of its pins are joined together.' };
  if (/^DS18B20/.test(dev.def.name) && !(ohmsBetween(circ, dev.pins[dev.def.pins.indexOf('DATA')], dev.pins[dev.def.pins.indexOf('VCC')]) <= 10500)) return { pins, problem: 'It needs a 4.7 kΩ resistor between DATA and VCC.' };
  if (!en) return { pins };
  const speed = find(at(en), 'out'); if (speed) pins[en] = speed;
  return speed ? { pins } : { pins, note: `${en} is not wired to an ESP32 pin, so the speed cannot be changed.` };
}
// follows resistors from net to net, but never through a supply or GND
function pastResistors(circ, net, from, hit) {
  const stop = new Set(circ.parts.flatMap(p => p.pins.filter((_, i) => p.model === 'battery' || p.model === 'solar' || /^(GND|VCC|VIN|3V3|5V|12V|VBUS)/.test(p.def.pins[i])).map(net)));
  const seen = new Set([from]);
  for (const n of seen) {
    const pin = hit(n); if (pin) return pin; if (stop.has(n)) continue;
    for (const p of circ.parts) if (p.model === 'res') { const [a, b] = p.pins.map(net); if (a === n) seen.add(b); else if (b === n) seen.add(a); }
  }
}
// what a sensor block gets while the power is on: {v} or {why}. Without a reading every question is answered with no.
function sense(sim, board, b, link) {
  if (link.problem) return { why: link.problem };
  const k = sim.parts.findIndex(p => p.id === b.id), dev = sim.parts[k], name = dev.def.name;
  if (!sim.info[k].on) return { why: 'It has no power.' };
  // 2.47 V is the lowest level a real ESP32 is sure to read as high
  if (link.pins.Echo && sim.v[board.n[board.def.pins.indexOf(link.pins.Echo)]] - sim.v[board.n[board.def.pins.findIndex(x => /^GND/.test(x))]] < 2.47) return { why: `The Echo signal is too weak at pin ${link.pins.Echo}. Check the two divider resistors.` };
  if (name === 'NEO-6M GPS' && !['fix', 'sats'].includes(b.read) && !reading(name, dev.state, 'fix')) return { why: 'The GPS has not found its position.' };
  return { v: reading(name, dev.state, b.read) };
}
// a motor or servo block, as the share of time each ESP32 pin is high (0 to 1)
function drivePins(b, pins) {
  if (b.t === 'servo') return { [pins.SIG]: (500 + b.deg * 1900 / 180) / 20000 };     // 0.5 to 2.4 ms every 20 ms, as in rover.ino
  const [a, c, en] = b.side === 'A' ? ['IN1', 'IN2', 'ENA'] : ['IN3', 'IN4', 'ENB'], go = b.way !== 'stop';
  return { [pins[a]]: +(b.way === 'forward'), [pins[c]]: +(b.way === 'back'), ...(pins[en] ? { [pins[en]]: go ? b.pct / 100 : 0 } : {}) };
}
const servoAngle = duty => duty > .02 && duty < .13 ? Math.max(0, Math.min(180, (duty * 20000 - 500) / 1900 * 180)) : null;
if (typeof module !== 'undefined') module.exports = { SENSORS, DRIVER, SERVO_PART, READ_KEYS, reading, isDevice, fitsBlock, hookup, sense, drivePins, servoAngle };
