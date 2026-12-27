const assert = require('assert');
global.VT = .02585;
Object.assign(global, require('./engine.js'), require('./models.js'));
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
