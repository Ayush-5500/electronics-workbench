// node tests/fuzz.js [count]   random, mostly nonsensical circuits through the engine, meter, wire colours and part cards
const fs = require('fs'), path = require('path');
const src = ['engine', 'program', 'models', 'parts', 'chips', 'v2parts', 'learn'].map(n => fs.readFileSync(path.join(__dirname, '../src', n + '.js'), 'utf8').replace(/^if \(typeof module.*$/m, '')).join('\n');
const { validProg, canProgram, progPins, PROG_OUT, PROG_IN, PROG_ANALOG, Sim, MODELS, PARTS, wireKinds, ohmsBetween, WIRES } = new Function('si', src + ';return { validProg, canProgram, progPins, PROG_OUT, PROG_IN, PROG_ANALOG, Sim, MODELS, PARTS, wireKinds, ohmsBetween, WIRES }')((v, u) => v + u);
let seed = 1; const rnd = n => { seed = seed * 48271 % 2147483647; return seed % n; }, pick = a => a[rnd(a.length)];
const hole = () => rnd(5) ? 'abcdefghij'[rnd(10)] + (1 + rnd(rnd(2) ? 8 : 40)) : pick(['L+', 'L-', 'R+', 'R-']) + (1 + rnd(40));
const supplies = PARTS.filter(d => d.kind === 'battery' || d.kind === 'mcu'), common = PARTS.filter(d => ['res', 'cap', 'diode', 'bjt', 'mos', 'logic', 'opamp', 'timer', 'switch', 'reg'].includes(d.kind));
// a random program that the app itself would accept
const program = (d, depth = 1) => Array.from({ length: rnd(5) }, () => { const k = rnd(depth < 4 ? 4 : 2); if (!k) return { t: 'wait', ms: 1 + rnd(9) }; if (k === 1) return { t: 'set', pin: pick(progPins(d, PROG_OUT)), v: rnd(2) }; if (k === 2) return { t: 'repeat', n: 1 + rnd(999), do: program(d, depth + 1) };
  const pin = pick(progPins(d, PROG_IN)), level = PROG_ANALOG.includes(pin) && rnd(2); return { t: 'if', pin, is: pick(level ? ['above', 'below'] : ['high', 'low']), ...(level ? { v: rnd(4096) } : PROG_OUT.includes(pin) && rnd(2) ? { up: true } : {}), yes: program(d, depth + 1), no: program(d, depth + 1) }; });
const count = +process.argv[2] || 3000, bad = {}, note = (k, v) => (bad[k] ||= []).push(v);
let programs = 0, unstable = 0, warned = 0, slowest = 0; const t0 = Date.now();
for (let c = 0; c < count; c++) {
  seed = c * 7919 + 1; const parts = [], wires = [];
  for (let i = 0, n = 2 + rnd(14); i < n; i++) { const def = i ? (rnd(3) ? pick(common) : pick(PARTS)) : rnd(3) ? pick(supplies) : PARTS.find(d => d.name === 'ESP32 DevKit 38-pin'); parts.push({ id: i, def, model: def.kind, state: { on: !rnd(2), x: rnd(101) }, pins: def.pins.map(() => hole()), used: def.pins.map(() => true) }); }
  for (let i = 0, n = rnd(30); i < n; i++) wires.push([hole(), hole()]);
  for (const p of parts) if (canProgram(p.def)) { const g = program(p.def); if (validProg(g, p.def)) { p.state.prog = g; programs++; } else if (JSON.stringify(g).split('"t"').length <= 101) note('good program refused', c); }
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
console.log(`${count} random circuits in ${((Date.now() - t0) / 1000).toFixed(0)} s, slowest ${slowest} ms for 40 steps, ${unstable} did not settle at some step (${(unstable / count * 100).toFixed(1)}%), ${warned} still warned about at the end, ${programs} had a program`);
for (const [k, v] of Object.entries(bad)) console.log('PROBLEM', k, v.length, v.slice(0, 3));
process.exit(Object.keys(bad).length ? 1 : 0);
