// node tests/fuzz.js [count]   random, mostly nonsensical circuits through the engine, meter, wire colours and part cards
const fs = require('fs'), path = require('path');
const src = ['engine', 'models', 'parts', 'chips', 'v2parts', 'learn'].map(n => fs.readFileSync(path.join(__dirname, '../src', n + '.js'), 'utf8').replace(/^if \(typeof module.*$/m, '')).join('\n');
const { Sim, MODELS, PARTS, wireKinds, ohmsBetween, WIRES } = new Function('si', src + ';return { Sim, MODELS, PARTS, wireKinds, ohmsBetween, WIRES }')((v, u) => v + u);
let seed = 1; const rnd = n => { seed = seed * 48271 % 2147483647; return seed % n; }, pick = a => a[rnd(a.length)];
const hole = () => rnd(5) ? 'abcdefghij'[rnd(10)] + (1 + rnd(rnd(2) ? 8 : 40)) : pick(['L+', 'L-', 'R+', 'R-']) + (1 + rnd(40));
const supplies = PARTS.filter(d => d.kind === 'battery' || d.kind === 'mcu'), common = PARTS.filter(d => ['res', 'cap', 'diode', 'bjt', 'mos', 'logic', 'opamp', 'timer', 'switch', 'reg'].includes(d.kind));
const count = +process.argv[2] || 3000, bad = {}, note = (k, v) => (bad[k] ||= []).push(v);
let unstable = 0, warned = 0, slowest = 0; const t0 = Date.now();
for (let c = 0; c < count; c++) {
  seed = c * 7919 + 1; const parts = [], wires = [];
  for (let i = 0, n = 2 + rnd(14); i < n; i++) { const def = i ? (rnd(3) ? pick(common) : pick(PARTS)) : pick(supplies); parts.push({ id: i, def, model: def.kind, state: { on: !rnd(2), x: rnd(101) }, pins: def.pins.map(() => hole()), used: def.pins.map(() => true) }); }
  for (let i = 0, n = rnd(30); i < n; i++) wires.push([hole(), hole()]);
  const circ = { parts, wires }, names = parts.map(p => p.def.name).join(', ');
  try {
    const t = Date.now(), sim = new Sim(circ, MODELS); let off = false;
    for (let k = 0; k < 40; k++) { sim.step(); off ||= sim.unstable; }
    slowest = Math.max(slowest, Date.now() - t); if (off) unstable++; if (sim.shaky) warned++;
    if (![...sim.v].every(Number.isFinite)) note('not a number', c + ': ' + names);
    if (wireKinds(circ).some(k => !WIRES[k])) note('no colour', c);
    const r = ohmsBetween(circ, hole(), hole()); if (Number.isNaN(r) || r < -1e-6) note('bad ohms ' + r, c);
  } catch (e) { note(e.message, c + ': ' + names); }
}
console.log(`${count} random circuits in ${((Date.now() - t0) / 1000).toFixed(0)} s, slowest ${slowest} ms for 40 steps, ${unstable} did not settle at some step (${(unstable / count * 100).toFixed(1)}%), ${warned} still warned about at the end`);
for (const [k, v] of Object.entries(bad)) console.log('PROBLEM', k, v.length, v.slice(0, 3));
process.exit(Object.keys(bad).length ? 1 : 0);
