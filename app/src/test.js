const assert = require('assert');
global.VT = .02585;
Object.assign(global, require('./engine.js'), require('./program.js'), require('./sense.js'), require('./models.js'));
const P = require('./parts.js');
const fs = require('fs');
new Function('add', 'words', fs.readFileSync(__dirname + '/chips.js', 'utf8'))(
  (...a) => { const [cat, name, kind, pins, p, shape, extra = {}] = a; if (P.BYID[name]) return; const d = { id: name, name, cat, kind, pins, p, shape, full: true, ...extra }; P.PARTS.push(d); P.BYID[name] = d; },
  s => s.trim().split(/\s+/));
const { PARTS, BYID, CATS } = P;
const make = (list, wires = []) => {
  const parts = list.map(([name, pins, state = {}], id) => { const def = BYID[name]; assert(def, name); assert.strictEqual(pins.length, def.pins.length, name); return { id, def, model: def.kind, pins, state, used: pins.map(() => true) }; });
  const sim = new Sim({ parts, wires }, MODELS); return sim;
};
const sup = ['5V bench supply', ['P', 'N']], near = (a, b, t, what) => assert(Math.abs(a - b) <= t, `${what}: ${a} not ${b}`);
// LED with resistor
let s = make([sup, ['Carbon film resistor ¼W', ['b2', 'b6'], { value: 330 }], ['Red LED 5mm', ['d6', 'd7']]], [['P', 'a2'], ['a7', 'N']]);
assert.deepStrictEqual(s.run(20), []); s.ref = s.node('N'); near(s.info[1].i * 1000, 9.1, .5, 'LED mA');
// divider
s = make([sup, ['Carbon film resistor ¼W', ['a1', 'a2'], { value: 1000 }], ['Metal film resistor ¼W', ['b2', 'b3'], { value: 2000 }]], [['P', 'c1'], ['c3', 'N']]);
s.run(5); s.ref = s.node('N'); near(s.volts('e2'), 3.33, .02, 'divider');
assert.strictEqual(s.volts('j30'), null);
// LED with no resistor burns, reversed LED stays dark
s = make([sup, ['Red LED 5mm', ['d6', 'd7']]], [['P', 'a6'], ['a7', 'N']]); assert(/LED|flowing/.test(s.run(20)[0].why), 'LED should be blamed first');
s = make([sup, ['Red LED 5mm', ['d7', 'd6']]], [['P', 'a6'], ['a7', 'N']]); assert.deepStrictEqual(s.run(20), []); assert(s.info[1].i < 1e-6);
// short circuit
s = make([sup], [['P', 'N']]); assert(/Short/.test(s.run(3)[0].why));
// RC: 63 % after one time constant
s = make([sup, ['Carbon film resistor ¼W', ['a1', 'a2'], { value: 1000 }], ['Electrolytic capacitor 16V', ['b2', 'b3'], { value: 1e-4 }]], [['P', 'c1'], ['c3', 'N']]);
s.run(100); s.ref = s.node('N'); near(s.volts('a2'), 3.16, .05, 'RC');
// transistor switch and MOSFET switch
for (const [t, pins] of [['BC547', ['k', 'q', 'g']], ['2N7000', ['g', 'q', 'k']]]) {
  s = make([sup, ['Carbon film resistor ¼W', ['P', 'k'], { value: 1000 }], [t, pins], ['Carbon film resistor ¼W', ['P', 'q'], { value: 10000 }]], [['g', 'N']]);
  assert.deepStrictEqual(s.run(10), [], t); s.ref = s.node('N'); assert(s.volts('k') < .5, t + ' on ' + s.volts('k'));
}
// PNP
s = make([sup, ['BC557', ['c', 'b', 'P']], ['Carbon film resistor ¼W', ['c', 'N'], { value: 1000 }], ['Carbon film resistor ¼W', ['b', 'N'], { value: 10000 }]]); s.run(5); s.ref = s.node('N'); assert(s.volts('c') > 4.5, 'pnp ' + s.volts('c'));
// NAND chip: both inputs high -> low
const nand = BYID['74HC00'], np = nand.pins.map((x, k) => x === 'VCC' || x === '1A' || x === '1B' ? 'P' : x === 'GND' ? 'N' : 'x' + k);
s = make([sup, ['74HC00', np]]); s.run(5); s.ref = s.node('N'); assert(s.volts(np[2]) < .3); assert(s.volts(np[5]) > 4.5);
// 555 astable blinks
const pin = { GND: 'N', TRIG: 'th', OUT: 'o', RESET: 'P', CTRL: 'ct', THR: 'th', DIS: 'd', VCC: 'P' };
s = make([sup, ['NE555', BYID.NE555.pins.map(x => pin[x])], ['Carbon film resistor ¼W', ['P', 'd'], { value: 1000 }], ['Carbon film resistor ¼W', ['d', 'th'], { value: 10000 }], ['Electrolytic capacitor 16V', ['th', 'N'], { value: 1e-5 }]]);
let flips = 0, last = null; for (let i = 0; i < 1000; i++) { s.step(); const h = s.volts('o') - s.volts('N') > 2.5; if (last !== null && h !== last) flips++; last = h; } assert(flips >= 8 && flips <= 20, '555 flips ' + flips);
// op-amp follower
s = make([sup, ['LM358', BYID.LM358.pins.map(x => ({ 'V+': 'P', 'V-': 'N', 'IN1+': 'mid', 'IN1-': 'o', OUT1: 'o' })[x] || 'u' + x)], ['Carbon film resistor ¼W', ['P', 'mid'], { value: 1000 }], ['Carbon film resistor ¼W', ['mid', 'N'], { value: 1000 }]]);
s.run(10); s.ref = s.node('N'); near(s.volts('o'), 2.5, .05, 'follower');
// regulator
s = make([['12V adapter', ['P', 'N']], ['7805 regulator', ['P', 'N', 'o']], ['Carbon film resistor ¼W', ['o', 'N'], { value: 1000 }]]); s.run(10); s.ref = s.node('N'); near(s.volts('o'), 5, .1, '7805');
// ESP32 pin protected by divider, not protected without
const esp = BYID['ESP32 DevKit 38-pin'], e = esp.pins.map(x => x === '34' ? 'in' : x === 'GND' ? 'N' : 'e' + x);
s = make([sup, ['ESP32 DevKit 38-pin', e]], [['P', 'in']]); assert(/pin 34/.test(s.run(3)[0].why));
// supply limits that matter on real hardware
for (const [part, supply] of [['SG90 servo', '2S 18650 pack 7.4V'], ['PAM8403 amplifier', '12V adapter'], ['BMP280 pressure', '5V bench supply']]) {
  const d = BYID[part], pins = d.pins.map(x => x === 'VCC' ? 'P' : x === 'GND' ? 'N' : 'q' + x);
  s = make([[supply, ['P', 'N']], [part, pins]]); assert(/too much/.test(s.run(5)[0]?.why), part + ' on ' + supply + ' not flagged');
}
assert.deepStrictEqual(BYID.MPSA13.pins, ['E', 'B', 'C']);
// catalogue: 1000+ parts, every one placeable and simulates on its own
assert(PARTS.length >= 1000, 'only ' + PARTS.length);
for (const d of PARTS) {
  assert(CATS.some(c => c[0] === d.cat), d.name); assert(MODELS[d.kind], d.name + ' model ' + d.kind); assert.strictEqual(new Set(d.pins.filter(x => x !== '-' && x !== 'GNDO')).size, d.pins.filter(x => x !== '-' && x !== 'GNDO').length, d.name + ' repeated pin');
  if (d.shape === 'two') assert.strictEqual(d.pins.length, 2, d.name);
  if (d.shape === 'dip') assert(d.pins.length % 2 === 0, d.name + ' dip ' + d.pins.length);
  if (d.kind === 'logic') assert(d.pins.includes('VCC') && d.pins.includes('GND'), d.name);
  if (d.kind === 'opamp') for (const a of d.p.amps) for (const x of [...a, 'V+', 'V-']) assert(d.pins.includes(x), d.name + ' ' + x);
  if (d.kind === 'module') assert(d.pins.includes(d.p.pwr) && (d.pins.includes('GND')), d.name);
  const sim = make([[d.name, d.pins.map((x, k) => 'z' + k)]]); try { sim.step(); } catch (e) { console.log('BAD', d.name, d.pins); throw e; } assert(!sim.unstable && [...sim.v].every(Number.isFinite), d.name);
  if (d.kind === 'logic') d.p.f(() => 1, {});
}
const by = {}; PARTS.forEach(d => by[d.cat] = (by[d.cat] || 0) + 1);
console.log('OK', PARTS.length, by);
const { STARTERS } = require('./starters.js');
for (const st of STARTERS) {
  const term = t => /^\d+\./.test(t) ? 'm' + t : t;
  const parts = st.parts.map(([name, at, state = {}], id) => { const def = BYID[name]; assert(def, name); const pins = def.shape === 'mod' ? def.pins.map((_, k) => `m${id}.${k}`) : at; assert.strictEqual(pins.length, def.pins.length, name); return { id, def, model: def.kind, pins, state: { ...state }, used: pins.map(() => true) }; });
  const sim = new Sim({ parts, wires: st.wires.map(w => w.map(term)) }, MODELS);
  if (st.name.includes('button') || st.name.includes('transistor')) parts.filter(p => p.def.kind === 'switch').forEach(p => p.state.on = true);
  const led = parts.findIndex(p => p.def.p.led), mot = parts.findIndex(p => p.def.kind === 'motor');
  let lit = 0, dark = 0; for (let i = 0; i < 2000; i++) { const b = sim.step(); assert(!b.length, st.name + ': ' + b[0]?.why); if (led >= 0) sim.info[led].i > .002 ? lit++ : dark++; }
  if (led >= 0) assert(lit > 100, st.name + ' LED never lit');
  if (st.name.includes('555')) assert(dark > 100, '555 never dark ' + lit + ' ' + dark);
  if (mot >= 0) assert(Math.abs(sim.info[mot].spin) > .5, 'motor ' + sim.info[mot].spin);
  if (st.name.includes('Rover')) assert(Math.abs(sim.volts('e13') - 3.33) < .05, 'rover divider ' + sim.volts('e13'));
  console.log('starter ok:', st.name);
}
/* version 2: every part has a picture, every pin shows up, group order, saved work still loads */
new Function('CATS', 'BYID', 'PARTS', 'add', fs.readFileSync(__dirname + '/v2parts.js', 'utf8') + ';return 0')(CATS, BYID, PARTS, (cat, name, kind, pins, p, shape) => { if (BYID[name]) return; const d = { id: name, name, cat, kind, pins: pins.split(' '), p, shape, full: false }; PARTS.push(d); BYID[name] = d; });
const { ART } = require('./art.js');
const same = x => x.replace(/^GND\d$/, 'GND');
for (const d of PARTS) {
  const l = ART.layout(d), svg = ART.draw(d), shown = [...l.top, ...l.bottom];
  assert(!/NaN|undefined|null|\[object/.test(svg), d.name + ' bad drawing: ' + svg.match(/.{40}(NaN|undefined|null|\[object).{20}/)?.[0]);
  const miss = d.pins.map(same).map(p => l.aka?.[p] || p).filter(p => !shown.map(same).includes(p)); assert(!miss.length || /^ESP32 DevKit/.test(d.name), d.name + ' pins not shown: ' + miss);
}
assert.deepStrictEqual(CATS.map(c => c[0]).slice(0, 4), ['boards', 'sensors', 'transistors', 'displays']);
assert(PARTS.filter(d => d.cat === 'gps').length >= 18);
console.log('pictures ok', PARTS.length);

// plugging boards and modules into the breadboard
const S = require('./seat.js'), { netName: net } = require('./engine.js');
let seatable = 0;
for (const d of PARTS.filter(d => d.shape === 'mod')) {
  const spec = S.seatSpec(d, ART.layout(d)); if (!spec) continue; seatable++;
  let places = 0;
  for (const c of 'abcdefghij') for (let r = 1; r <= S.ROWS; r++) {
    const h = S.seatHoles(spec, { c, r }); if (!h) continue; places++;
    assert(h.every(t => /^[a-j]([1-9]|[1-3]\d|40)$/.test(t)), d.name + ' off the board ' + h);
    assert.strictEqual(new Set(h.map(net)).size, d.pins.length, d.name + ' joins its own pins ' + h);
  }
  assert(places, d.name + ' fits nowhere');
}
assert(seatable > 150, 'seatable ' + seatable);
const big = BYID['ESP32 DevKit 38-pin'], es = S.seatSpec(big, ART.layout(big)), eh = S.seatHoles(es, { c: 'b', r: 3 });
assert.deepStrictEqual(['3V3', 'EN', '5V', 'GND2', '23', 'CLK'].map(n => eh[big.pins.indexOf(n)]), ['b3', 'b4', 'b21', 'i3', 'i4', 'i21']);
const us = BYID['HC-SR04 distance'], us1 = S.seatSpec(us, ART.layout(us));
assert.deepStrictEqual(S.seatHoles(us1, S.findSeat(us1, 100, 210, new Set(), [])), ['c9', 'c10', 'c11', 'c12']);
assert.notStrictEqual(S.seatHoles(us1, S.findSeat(us1, 100, 210, new Set(['c10']), []))[1], 'c10');
assert.strictEqual(S.findSeat(us1, 420, 210, new Set(), []), null, 'beside the board it stays free');
for (const n of ['5V bench supply', 'SG90 servo', 'Arduino Uno R3', 'L298N motor driver']) assert.strictEqual(S.seatSpec(BYID[n], ART.layout(BYID[n])), null, n + ' must not plug in');
console.log('plug-in ok', seatable);

/* version 2.3: joined points, wire colours, resistance, part cards */
const fresh = require('./engine.js'); global.netName = fresh.netName;
const src = ['engine', 'learn'].map(n => fs.readFileSync(__dirname + '/' + n + '.js', 'utf8').replace(/^if \(typeof module.*$/m, '')).join('\n');
const si = (v, u) => +v.toPrecision(3) + ' ' + u;
const V = new Function('si', src + ';return { joined, wireKinds, ohmsBetween, partInfo }')(si);
const circ = (list, wires) => ({ parts: list.map(([name, pins, state = {}], id) => ({ id, def: BYID[name], pins, state })), wires });
const res = (a, b, value) => ['Carbon film resistor ¼W', [a, b], { value }];
let c = circ([res('a1', 'a5', 1000), res('b5', 'b9', 2000), res('c1', 'c9', 3000)], [['j20', 'd9']]);
assert.strictEqual(V.joined(c)('a9'), V.joined(c)('j20')); assert.notStrictEqual(V.joined(c)('a9'), V.joined(c)('a1'));
near(V.ohmsBetween(c, 'a1', 'a9'), 1500, .1, 'series beside parallel'); near(V.ohmsBetween(c, 'a1', 'j20'), 1500, .1, 'through a wire');
assert.strictEqual(V.ohmsBetween(c, 'a1', 'e1'), 0); assert.strictEqual(V.ohmsBetween(c, 'a1', 'a30'), Infinity);
c = circ([['Push button 6mm', ['a1', 'a3']]], []); assert.strictEqual(V.ohmsBetween(c, 'a1', 'a3'), Infinity); c.parts[0].state.on = true; assert(V.ohmsBetween(c, 'a1', 'a3') < 1);
c = circ([['Electrolytic capacitor 16V', ['a1', 'a3']]], []); assert.strictEqual(V.ohmsBetween(c, 'a1', 'a3'), Infinity);
const sonar = BYID['HC-SR04 distance'], board = BYID['ESP32 DevKit 38-pin'], at = (d, i, n) => d.pins.map((x, k) => n[x] || 'm' + i + '.' + k);
c = circ([sup.map((x, k) => k ? ['L+1', 'L-1'] : x), [board.name, at(board, 1, {})], [sonar.name, at(sonar, 2, {})], ['SSD1306 OLED 128x64'].filter(n => BYID[n]).concat([[]]).length > 1 ? [sonar.name, at(sonar, 3, {})] : [sonar.name, at(sonar, 3, {})]], []);
const pinOf = (i, d, n) => 'm' + i + '.' + d.pins.indexOf(n);
c.wires = [['L+3', 'a3'], ['a8', 'L-8'], [pinOf(1, board, '3V3'), pinOf(2, sonar, 'VCC')], [pinOf(1, board, '18'), pinOf(2, sonar, 'Trig')], [pinOf(1, board, 'GND'), 'j30'], ['a20', 'a25'], [pinOf(3, sonar, 'VCC'), 'h12']];
assert.deepStrictEqual(V.wireKinds(c), ['v5', 'gnd', 'v3', 'sig', 'gnd', 'sig', 'v5']);
for (const d of PARTS) { const i = V.partInfo(d), t = [i.does, i.mistake, i.needs].join(' '); assert(i.does && i.mistake && !/undefined|NaN|null/.test(t), d.name + ': ' + t); }
c = circ([['Red LED 5mm', ['d7', 'd8']], res('b3', 'b7', 330)], [['R-5', 'a8'], ['R+5', 'a3']]);
assert.deepStrictEqual(V.wireKinds(c), ['gnd', 'v5'], 'rail wires with no supply on that rail');
console.log('2.3 ok');

/* version 2.5: turning parts, the settle warning */
const tb = S.turnedSpec(es), th = S.seatHoles(tb, { c: 'b', r: 3 }), h0 = S.seatHoles(es, { c: 'b', r: 3 });
assert.deepStrictEqual([...th].sort(), [...h0].sort(), 'a turned ESP32 uses the same holes'); assert.strictEqual(th[big.pins.indexOf('3V3')], 'i21'); assert.deepStrictEqual(S.turnedSpec(tb).at, es.at);
assert.deepStrictEqual(S.turnPins({ shape: 'dip' }, ['e1', 'e2', 'f2', 'f1']), ['f2', 'f1', 'e1', 'e2']);
assert.deepStrictEqual(S.turnPins({ shape: 'two' }, ['a1', 'a5']), ['a5', 'a1']);
{ const s = new fresh.Sim({ parts: [], wires: [] }, {}); s.rough = 2.9; assert(!s.shaky); s.rough = 3; assert(s.shaky); }
console.log('2.5 ok');

/* version 2.6: more than one breadboard */
const N = fresh.netName;
assert.deepStrictEqual(['a1', 'j40', 'a41', 'L+1', 'L+40', 'L+41', 'R-240'].map(N), ['A1', 'B40', 'A41', 'L+', 'L+', 'L+2', 'R-6']);
assert.deepStrictEqual([S.holeXY('a1'), S.holeXY('a41')[0], S.rowOn(41), S.rowOn(80), S.boardOf(40), S.boardOf(41)], [[60, 20], 60, 1, 40, 1, 2]);
assert.strictEqual(new Set(['a1', 'a41', 'a81', 'a121', 'a161', 'a201'].map(t => S.holeXY(t).join())).size, 6);
assert.strictEqual(S.seatHoles(es, { c: 'b', r: 30 }), null, 'across the edge of board 1'); assert.strictEqual(S.seatHoles(es, { c: 'b', r: 235 }), null, 'off the last board');
for (let b = 1; b <= S.MAX_BOARDS; b++) for (const y of [0, 100, 400, 800]) for (const sp of [es, us1]) { const seat = S.findSeat(sp, 170, y, new Set(), [], b), h = S.seatHoles(sp, seat); assert(h && h.every(t => S.boardOf(+t.slice(1)) === b), `board ${b} ${h}`); }
s = make([['5V bench supply', ['L+1', 'L-1']], res('L+50', 'L-50', 1000)]); assert.deepStrictEqual(s.run(5), []); assert(Math.abs(s.volts('L+50') - s.volts('L-50')) < .01, 'rails of two boards must not be joined');
s = make([['5V bench supply', ['L+1', 'L-1']], res('L+50', 'L-50', 1000)], [['L+40', 'L+41'], ['L-40', 'L-41']]); s.run(5); near(s.volts('L+50') - s.volts('L-50'), 5, .1, 'rails joined with wires');
assert.deepStrictEqual(V.wireKinds(circ([], [['L-45', 'a50'], ['R+90', 'a90']])), ['gnd', 'v5']);
console.log('2.6 ok');

/* ---- 2.7: pin orders that were checked against a datasheet or a photo ---- */
const ORDER = {
  'HC-SR04 distance': 'VCC Trig Echo GND', 'MPU-6050 motion': 'VCC GND SCL SDA XDA XCL AD0 INT', 'BMP280 pressure': 'VCC GND SCL SDA CSB SDO', 'DHT22 temperature and humidity': 'VCC DATA NC GND',
  'DS18B20 temperature': 'GND DATA VCC', 'TMP36 temperature module': 'VCC OUT GND', 'LM35 temperature module': 'VCC OUT GND', 'Sound sensor KY-038': 'AO G + DO', 'NEO-6M GPS': 'VCC RX TX GND', '1.3" OLED SH1106': 'GND VCC SCL SDA', 'SG90 servo': 'GND VCC SIG',
  'ESP32 DevKit 38-pin': 'GND 23 22 TX RX 21 GND 19 18 5 17 16 4 0 2 15 D1 D0 CLK 3V3 EN VP VN 34 35 32 33 25 26 27 14 12 GND 13 D2 D3 CMD 5V', 'L298N motor driver': 'OUT1 OUT2 OUT3 OUT4 12V GND 5V ENA IN1 IN2 IN3 IN4 ENB', '2N2222': 'E B C',
  // 2.8
  'LDR light module': 'VCC GND DO AO', 'MT3608 boost module': 'VOUT+ VIN+ VOUT- VIN-', 'LM2596 buck module': 'IN+ OUT+ IN- OUT-', 'MQ-2 gas sensor': 'VCC GND DOUT AOUT', 'IR obstacle sensor': 'VCC GND OUT', 'BN-220 GPS': 'GND TX RX VCC', 'BN-880 GPS': 'SDA GND TX RX VCC SCL',
  'BC547': 'C B E', 'BC557': 'C B E', '2N3904': 'E B C', '2N7000': 'S G D', 'IRFZ44N': 'G D S', 'IRLZ44N': 'G D S', 'TIP120': 'B C E', '7805 regulator': 'IN GND OUT', 'AMS1117-3.3 regulator': 'GND OUT IN',
};
for (const n in ORDER) { const l = ART.layout(BYID[n]); assert.strictEqual([...l.top, ...l.bottom].join(' '), ORDER[n], n); assert(l.src, n + ' has no source'); }
const holesFor = n => { const d = BYID[n], h = S.seatHoles(S.seatSpec(d, ART.layout(d)), { c: 'a', r: 1 }); return Object.fromEntries(d.pins.map((x, k) => [x, h[k]])); };
assert.deepStrictEqual(holesFor('Sound sensor KY-038'), { VCC: 'a3', GND: 'a2', AO: 'a1', DO: 'a4' }); assert.deepStrictEqual(holesFor('DS18B20 temperature'), { VCC: 'a3', GND: 'a1', DATA: 'a2' });
for (const [x, hi] of [[20, false], [80, true]]) { s = make([sup, ['LDR light module', ['P', 'N', 'ao', 'do'], { x }]]); assert.deepStrictEqual(s.run(5), []); s.ref = s.node('N'); near(s.volts('ao'), 5 * x / 100, .1, 'AO'); near(s.volts('do'), hi ? 5 : 0, .1, 'DO'); }

/* ---- 2.7: block programs ---- */
const Q = require('./program.js'), blk = (prog, at = {}, more = [], wires = []) => make([['ESP32 DevKit 38-pin', esp.pins.map(x => x === 'GND' ? 'N' : at[x] || 'e' + x), { prog }], ...more], wires);
const set = (pin, v) => ({ t: 'set', pin, v }), pause = ms => ({ t: 'wait', ms }), when = (pin, is, yes, no = [], x = {}) => ({ t: 'if', pin, is, yes, no, ...x });
const wave = (sim, pin, ms) => { let t = ''; for (let i = 0; i < ms; i++) { const b = sim.step(); assert.deepStrictEqual(b, []); t += sim.volts(pin) > 1.65 ? 1 : 0; } return t; };
s = blk([set('23', 1), pause(5), set('23', 0), pause(3)]); let seen = wave(s, 'e23', 40); assert(/^0(1{6}0{4})+/.test(seen), 'blink ' + seen);   // each set takes 1 ms, then the wait
s = blk([{ t: 'repeat', n: 3, do: [set('23', 1), set('23', 0)] }, pause(20)]); assert.strictEqual(wave(s, 'e23', 25).split('01').length - 1, 3, 'repeat 3');
s = blk([{ t: 'repeat', n: 2, do: [{ t: 'repeat', n: 2, do: [set('23', 1), set('23', 0)] }, pause(3)] }, pause(30)]); assert.strictEqual(wave(s, 'e23', 40).split('01').length - 1, 4, 'repeat in repeat');
for (const [other, lit] of [['e3V3', true], ['N', false]]) { s = blk([when('4', 'high', [set('23', 1)], [set('23', 0)])], {}, [], [['e4', other]]); s.run(20); assert.strictEqual(s.volts('e23') > 3, lit, 'if ' + other); }
s = blk([when('34', 'above', [set('23', 1)], [set('23', 0)], { v: 2000 })], { 34: 'mid' }, [['Carbon film resistor ¼W', ['e3V3', 'mid'], { value: 1000 }], ['Carbon film resistor ¼W', ['mid', 'N'], { value: 2200 }]]); s.run(20); assert(s.volts('e23') > 3, 'above');
// a button to GND reads right only with the pull-up
for (const up of [true, undefined]) for (const on of [false, true]) { s = blk([when('4', 'low', [set('23', 1)], [set('23', 0)], up ? { up } : {})], {}, [['Push button 6mm', ['e4', 'N'], { on }]]); s.run(20); assert.strictEqual(s.volts('e23') > 3, on || !up, `pull-up ${up} pressed ${on}`); }
// nothing to do, or loops with nothing in them, must not hang the app
for (const p of [[{ t: 'repeat', n: 999, do: [{ t: 'repeat', n: 999, do: [] }] }], [set('23', 1)], [when('4', 'low', [], [])]]) { s = blk(p); const t0 = Date.now(); s.run(300); assert(Date.now() - t0 < 2000, 'slow'); }
s = blk([set('23', 1)], {}, [], [['e23', 'N']]); assert(/Pin 23 is giving/.test(s.run(20)[0].why), 'a program can overload a pin too');
s = blk([set('23', 1), pause(1000)]); s.run(5); s.parts[0].state.prog = [set('22', 1)]; s.run(5); assert(s.volts('e22') > 3 && s.volts('e23') < 1.65, 'a changed program starts again');
delete s.parts[0].state.prog; s.run(3); assert(s.volts('e22') < .1, 'no program, no output');
const deep = n => n ? [{ t: 'repeat', n: 2, do: deep(n - 1) }] : [], e30 = BYID['ESP32 DevKit 30-pin'];
assert(Q.validProg([set('23', 1), pause(500), when('VP', 'above', [], [], { v: 5 }), ...deep(3)], esp)); assert(Q.validProg([set('23', 1)], e30));
for (const [why, p, d = esp] of [['not a list', {}], ['input only pin', [set('34', 1)]], ['flash pin', [set('CMD', 1)]], ['not on this board', [set('0', 1)], e30], ['other board', [], BYID['Arduino Uno R3']], ['no pull-up there', [when('34', 'low', [], [], { up: true })]], ['wait 0', [pause(0)]], ['wait text', [pause('5')]], ['wait NaN', [pause(NaN)]], ['no branch', [{ t: 'if', pin: '4', is: 'low', yes: [] }]], ['not analog', [when('23', 'above', [], [], { v: 5 })]], ['unknown', [{ t: 'x' }]], ['empty', [null]], ['too deep', deep(4)], ['too many', Array.from({ length: 101 }, () => pause(5))]]) assert(!Q.validProg(p, d), 'accepted: ' + why);
assert.deepStrictEqual(Q.progLines([{ t: 'repeat', n: 2, do: [set('23', 1)] }, when('4', 'low', [pause(5)], [set('23', 0)], { up: true })]), ['Repeat 2 times:', '› Set pin 23 high', 'If pin 4 is low (pull-up on):', '› Wait 5 ms', 'Otherwise:', '› Set pin 23 low']);

/* ---- 2.7: every lesson can be finished as written, one step at a time ---- */
Object.assign(global, V, Q, { BYID });
const { LESSONS, lessonView, lessonStep } = require('./lessons.js'), R1 = 'Carbon film resistor ¼W';
const put = (name, a, b, state = {}) => c => c.parts.push({ id: c.parts.length, def: BYID[name], pins: [a, b], state }), wire = (a, b) => c => c.wires.push([a, b]), prog = p => c => { c.parts.find(x => x.def === esp).state.prog = p; };
const on = c => { c.on = true; }, press = c => { c.parts.find(p => p.def.name === 'Push button 6mm').state.on = true; };
const readIt = when('4', 'low', [set('23', 1)], [set('23', 0)], { up: true });
const WALK = [
  [put(R1, 'b7', 'b3'), c => { c.parts.at(-1).state.value = 330; }, put('Red LED 5mm', 'd7', 'd8'), wire('L+3', 'a3'), wire('L-8', 'a8'), on],
  [put('Push button 6mm', 'c5', 'c10'), wire('L+5', 'a5'), on, press],
  [put(R1, 'b5', 'b10'), put(R1, 'd10', 'd15'), wire('L+5', 'a5'), wire('a15', 'L-15'), c => { on(c); c.probe = 'a10'; }],
  [wire('j2', 'a22'), wire('a14', 'a27'), prog([set('23', 1)]), prog([set('23', 1), pause(500), set('23', 0), pause(500)]), on],
  [put('Push button 6mm', 'b30', 'b33'), wire('j13', 'a30'), wire('a33', 'b27'), prog([{ ...readIt, yes: [], no: [] }]), prog([readIt]), on, press],
];
LESSONS.forEach((l, i) => {
  // the same reading of a starter as the app: loose supplies become pins of their own, seated boards their holes
  const pinsFor = ([name, at], id) => { const d = BYID[name]; return d.shape !== 'mod' ? [...at] : at[2] ? S.seatHoles(S.seatSpec(d, ART.layout(d)), at[2]) : d.pins.map((_, k) => `m${id}.${k}`); };
  const c = { parts: l.start.parts.map((p, id) => ({ id, def: BYID[p[0]], pins: pinsFor(p, id), state: { ...p[2] } })), wires: l.start.wires.map(w => w.map(t => /^\d+\./.test(t) ? 'm' + t : t)) };
  const me = { i, done: {}, seen: {} }; assert.strictEqual(WALK[i].length, l.steps.length, l.name);
  const look = () => {
    if (!c.on) return lessonStep(me, lessonView(c, { seen: me.seen }));
    const sim = new Sim({ parts: c.parts.map(p => ({ ...p, model: p.def.kind, used: p.pins.map(() => true) })), wires: c.wires }, MODELS); let step;
    for (let n = 0; n < 1200; n++) { assert.deepStrictEqual(sim.step(), [], l.name); if (n % 90 === 89) step = lessonStep(me, lessonView(c, { powered: true, live: id => sim.info[sim.parts.findIndex(p => p.id === id)], probe: c.probe, volts: t => sim.volts(t), seen: me.seen })); }
    return step;
  };
  l.steps.forEach((st, k) => {
    assert.strictEqual(look(), k, `${l.name}: step ${k + 1} should be waiting`); WALK[i][k](c); assert.strictEqual(look(), k + 1, `${l.name}: step ${k + 1} was done but not seen`);
    for (const t of st.at) assert(/^([a-j]|[LR][+-])([1-9]|[1-3]\d|40)$/.test(t), t); if (st.get) assert(BYID[st.get]);
  });
  const w = c.wires.pop(); if (i === 0) assert.strictEqual(look(), 4, 'taking the last wire out brings its step back'); c.wires.push(w);
});
console.log('2.7 ok');

/* ---- 2.8: old projects whose parts had their pin order corrected ---- */
{
  const src = fs.readFileSync(__dirname + '/recheck.js', 'utf8'), spec = n => S.seatSpec(BYID[n], ART.layout(BYID[n]));
  const RC = new Function('holesOf', 'holeName', 'BYID', src + ';return { WAS, unchecked, movedPins, recheckText };')(p => S.seatHoles(p.turn ? S.turnedSpec(spec(p.part)) : spec(p.part), p.seat), t => t, BYID);
  const ds = { part: 'DS18B20 temperature', seat: { c: 'c', r: 10 } };
  assert.deepStrictEqual(RC.movedPins(ds), [{ hole: 'c10', was: 'VCC', now: 'GND' }, { hole: 'c11', was: 'GND', now: 'DATA' }, { hole: 'c12', was: 'DATA', now: 'VCC' }]);
  assert.deepStrictEqual(RC.movedPins({ ...ds, turn: true }), [{ hole: 'c12', was: 'VCC', now: 'GND' }, { hole: 'c11', was: 'GND', now: 'DATA' }, { hole: 'c10', was: 'DATA', now: 'VCC' }]);
  assert.strictEqual(RC.movedPins({ part: 'Sound sensor KY-038', seat: { c: 'b', r: 38 } }), null, 'four pins do not fit at row 38');
  assert.strictEqual(RC.unchecked({ parts: [ds, { ...ds, pinsOk: true }, { part: 'DS18B20 temperature' }, { part: 'HC-SR04 distance', seat: { c: 'a', r: 1 } }] }).length, 1);
  for (const n in RC.WAS) assert(RC.movedPins({ part: n, seat: { c: 'a', r: 1 } }).length, n + ' did not move, take it off the list');
}
console.log('2.8 ok');

/* ---- 2.9: sensors, motor speed and servo in the block programs ---- */
{
  Object.assign(global, { joined: V.joined, ohmsBetween: V.ohmsBetween });
  const X = require('./sense.js'), RES = 'Carbon film resistor ¼W', pinsAt = (n, m) => BYID[n].pins.map(x => m[x] || 'z' + n + x), LED = [set('23', 1)], DARK = [set('23', 0)];
  const askIf = (id, read, is, v, yes = LED, no = DARK) => ({ t: 'if', id, read, is, v, yes, no });
  const lit = sim => { assert.deepStrictEqual(sim.run(60), []); return sim.volts('e23') > 3; };
  // the board gives 3.3 V on 'e3V3', 5 V on 'e5V' and GND on 'N'
  const WIRED = {
    'HC-SR04 distance': [{ VCC: 'e5V', Trig: 'e19', Echo: 'echo', GND: 'N' }, [[RES, ['echo', 'e34'], { value: 1000 }], [RES, ['e34', 'mid'], { value: 1000 }], [RES, ['mid', 'N'], { value: 1000 }]], { Trig: '19', Echo: '34' }],
    'DHT22 temperature and humidity': [{ VCC: 'e3V3', DATA: 'e17', GND: 'N' }, [], { DATA: '17' }],
    'BMP280 pressure': [{ VCC: 'e3V3', SDA: 'e21', SCL: 'e22', GND: 'N' }, [], { SDA: '21', SCL: '22' }],
    'MPU-6050 motion': [{ VCC: 'e3V3', SDA: 'e21', SCL: 'e22', GND: 'N' }, [], { SDA: '21', SCL: '22' }],
    'DS18B20 temperature': [{ VCC: 'e3V3', DATA: 'e4', GND: 'N' }, [[RES, ['e4', 'e3V3'], { value: 4700 }]], { DATA: '4' }],
    'NEO-6M GPS': [{ VCC: 'e3V3', TX: 'e16', RX: 'e17', GND: 'N' }, [], { TX: '16' }],
  };
  for (const [name, [at, more, pins]] of Object.entries(WIRED)) {
    const bench = (b, state = {}, over = {}) => blk([b], {}, [[name, pinsAt(name, { ...at, ...over }), state], ...more]);
    for (const [k, r] of Object.entries(X.SENSORS[name].reads)) {
      const v = X.reading(name, {}, k); assert(v >= r.min && v <= r.max, name + k);
      assert(lit(bench(askIf(1, k, 'above', v - .5))), name + ' ' + k + ' above'); assert(!lit(bench(askIf(1, k, 'below', v - .5))), name + ' ' + k + ' below');
      // no power, no shared GND, no signal wire: neither above nor below, and never a crash
      const signal = Object.keys(X.SENSORS[name].need).at(-1);
      for (const over of [{ VCC: 'q1' }, { GND: 'q2' }, { [signal]: 'q3' }]) for (const is of ['above', 'below']) assert(!lit(bench(askIf(1, k, is, is === 'above' ? -9999 : 9999), {}, over)), name + ' ' + k + ' read without ' + Object.keys(over));
      if (!r.from && !r.yes) { assert.strictEqual(X.reading(name, { read: { [k]: r.max } }, k), r.max); assert.strictEqual(X.reading(name, { read: { [k]: 1e9 } }, k), r.max); assert.strictEqual(X.reading(name, { read: { [k]: '<b>' } }, k), r.def); }
    }
    s = bench(askIf(1, Object.keys(X.SENSORS[name].reads)[0], 'above', 0)); assert.deepStrictEqual(X.hookup(s.circuit, s.parts[0], s.parts[0].state.prog[0]), { pins });
  }
  // a changed pretend reading counts at once, without starting the program again
  { const [at, more] = WIRED['HC-SR04 distance'], state = {}; s = blk([askIf(1, 'distance', 'below', 20)], {}, [['HC-SR04 distance', pinsAt('HC-SR04 distance', at), state], ...more]); assert(!lit(s)); state.read = { distance: 12 }; assert(lit(s)); state.read.distance = 20; assert(!lit(s)); }
  // the first milliseconds, before a sensor has its power, must not run Otherwise
  { const [at, more] = WIRED['HC-SR04 distance']; s = blk([askIf(1, 'distance', 'below', 20, [pause(5)], [set('23', 1), pause(500)])], {}, [['HC-SR04 distance', pinsAt('HC-SR04 distance', at), { read: { distance: 5 } }], ...more]); assert(!/1/.test(wave(s, 'e23', 60)), 'Otherwise ran at power on'); }
  // three of the same sensor stay apart
  { const all = []; [['19', '34', 5], ['18', '35', 300], ['5', 'VP', 300]].forEach(([t, e, d], i) => all.push(['HC-SR04 distance', pinsAt('HC-SR04 distance', { VCC: 'e5V', Trig: 'e' + t, Echo: 'q' + i, GND: 'N' }), { read: { distance: d } }]));
    [['34'], ['35'], ['VP']].forEach(([e], i) => all.push([RES, ['q' + i, 'e' + e], { value: 1000 }], [RES, ['e' + e, 'N'], { value: 2000 }]));
    for (const [id, near] of [[1, true], [2, false], [3, false]]) assert.strictEqual(lit(blk([askIf(id, 'distance', 'below', 20)], {}, all)), near, 'sensor ' + id); }
  // too small an Echo signal, a GPS without a position, a DS18B20 without its resistor
  { const at = WIRED['HC-SR04 distance'][0]; assert(!lit(blk([askIf(1, 'distance', 'below', 400)], {}, [['HC-SR04 distance', pinsAt('HC-SR04 distance', at), {}], [RES, ['echo', 'e34'], { value: 10000 }], [RES, ['e34', 'N'], { value: 1000 }]]))); }
  { const at = pinsAt('NEO-6M GPS', WIRED['NEO-6M GPS'][0]), no = { read: { fix: 0 } }; assert(!lit(blk([askIf(1, 'speed', 'below', 500)], {}, [['NEO-6M GPS', at, no]]))); assert(lit(blk([askIf(1, 'fix', 'below', 1)], {}, [['NEO-6M GPS', at, no]]))); }
  s = blk([askIf(1, 'temp', 'above', 0)], {}, [['DS18B20 temperature', pinsAt('DS18B20 temperature', WIRED['DS18B20 temperature'][0])]]); assert(/4\.7 kΩ/.test(X.hookup(s.circuit, s.parts[0], s.parts[0].state.prog[0]).problem));
  near(X.reading('BMP280 pressure', { read: { pres: 1013.25 } }, 'alt'), 0, 1, 'sea level'); near(X.reading('BMP280 pressure', { read: { pres: 900 } }, 'alt'), 989, 1, '900 hPa');
  // motor: direction, speed, stop, and the ENA jumper
  const L = { '12V': 'bat', GND: 'N', IN1: 'e26', IN2: 'e27', ENA: 'e25', IN3: 'e14', IN4: 'e13', ENB: 'e4', OUT1: 'm1', OUT2: 'm2', OUT3: 'm3', OUT4: 'm4' };
  const drive = (prog, over = {}, n = 100) => { const sim = blk(prog, {}, [['L298N motor driver', pinsAt('L298N motor driver', { ...L, ...over })], ['2S 18650 pack 7.4V', ['bat', 'N']], ['BO gear motor', ['m1', 'm2']], ['BO gear motor', ['m3', 'm4']]]); if (over.ENA === 'jumper') sim.parts[1].used[BYID['L298N motor driver'].pins.indexOf('ENA')] = false; assert.deepStrictEqual(sim.run(n), []); return [sim.volts('m1') - sim.volts('m2'), sim.volts('m3') - sim.volts('m4')]; };
  const M = (way, pct, side = 'A') => ({ t: 'motor', id: 1, side, way, pct }), full = drive([M('forward', 100)])[0]; assert(full > 4.5 && full < 5.6, 'full ' + full);
  near(drive([M('forward', 50)])[0], full / 2, .03, 'half'); near(drive([M('back', 100)])[0], -full, .02, 'back'); near(drive([M('back', 30)])[0], -full * .3, .05, 'back slow');
  for (const m of [M('stop', 60), M('forward', 0)]) assert(Math.abs(drive([m])[0]) < .05, 'stopped'); assert(Math.abs(drive([M('forward', 100)])[1]) < .05, 'only motor A'); near(drive([M('back', 100, 'B')])[1], -full, .02, 'B back');
  near(drive([M('forward', 40)], { ENA: 'jumper' })[0], full, .02, 'jumper fitted: full speed'); assert(Math.abs(drive([M('forward', 100)], { IN1: 'q9' })[0]) < .05, 'IN1 loose');
  near(drive([set('26', 1), set('25', 1)])[0], full, .02, 'by single pins, as in 2.8');
  // stop the motor below 20 cm: the example this version was made for
  { const [at, more] = WIRED['HC-SR04 distance'], state = {}, list = [['HC-SR04 distance', pinsAt('HC-SR04 distance', at), state], ...more], id = list.length + 1;
    s = blk([askIf(1, 'distance', 'below', 20, [{ ...M('stop', 0), id }], [{ ...M('forward', 80), id }])], {}, [...list, ['L298N motor driver', pinsAt('L298N motor driver', L)], ['2S 18650 pack 7.4V', ['bat', 'N']], ['BO gear motor', ['m1', 'm2']]]);
    const spin = () => { assert.deepStrictEqual(s.run(50), []); return s.info.at(-1).spin; }; assert(spin() > .5); state.read = { distance: 10 }; assert.strictEqual(spin(), 0); state.read.distance = 90; assert(spin() > .5); }
  // servo
  const turn = (deg, over = {}) => { const sim = blk([{ t: 'servo', id: 1, deg }], {}, [['SG90 servo', pinsAt('SG90 servo', { VCC: 'e5V', GND: 'N', SIG: 'e18', ...over })]]); assert.deepStrictEqual(sim.run(400), []); return sim.info[1].deg; };
  for (const d of [0, 1, 90, 180]) near(turn(d) + 1, d + 1, .001, 'servo ' + d); assert.strictEqual(turn(90, { SIG: 'q1' }), undefined); assert.strictEqual(turn(90, { GND: 'q1' }), undefined); assert.strictEqual(turn(90, { VCC: 'q1' }), undefined);
  // saved blocks: judged without looking at the bench, so a deleted part never spoils a project
  const good = [M('forward', 60), { t: 'servo', id: 99, deg: 0 }, askIf(99, 'temp', 'below', -5.5, [], [])]; assert(Q.validProg(good, esp)); assert(Q.validProg(good, e30));
  for (const [why, b] of [['speed 101', M('forward', 101)], ['speed text', M('forward', '5')], ['way', M('up', 5)], ['side', M('stop', 5, 'C')], ['angle', { t: 'servo', id: 1, deg: 181 }], ['no id', { t: 'servo', deg: 5 }], ['id text', { t: 'servo', id: '1', deg: 5 }], ['reading', askIf(1, 'constructor', 'above', 1)], ['compare', askIf(1, 'temp', 'high', 1)], ['number', askIf(1, 'temp', 'above', NaN)], ['no branch', { t: 'if', id: 1, read: 'temp', is: 'above', v: 1, yes: [] }]]) assert(!Q.validProg([b], esp), 'accepted: ' + why);
  for (const b of good) { s = blk([b]); assert.deepStrictEqual(s.run(30), [], 'a part that is gone must not stop the board'); assert(X.hookup(s.circuit, s.parts[0], b).problem); }
  assert.deepStrictEqual(Q.progLines([...good, askIf(5, 'fix', 'above', 0, [M('stop', 5)], [])], '', id => 'P' + id), ['Motor A of P1: forward at 60% speed', 'Turn P99 to 0°', 'If the temperature reading of P99 is below -5.5 °C:', 'If the position found reading of P5 is yes:', '› Motor A of P1: stop']);
}
console.log('2.9 ok');
