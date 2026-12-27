/* ---------- block programs for the ESP32 boards. No screen code. ----------
   A program is a list of blocks: {t:'set',pin,v:0|1}  {t:'wait',ms}  {t:'repeat',n,do:[]}
   {t:'if',pin,is:'high'|'low'|'above'|'below',v:0-4095,up:true,yes:[],no:[]}. It starts again when it reaches the end.
   Since 2.9, for a part on the bench (id): {t:'if',id,read,is:'above'|'below',v,yes,no}  {t:'motor',id,side:'A'|'B',way,pct}  {t:'servo',id,deg}. See sense.js. */
const PROG_OUT = '23 22 21 19 18 5 17 16 4 0 2 15 13 12 14 27 26 25 33 32'.split(' '), PROG_IN = [...PROG_OUT, '34', '35', 'VP', 'VN'];
const PROG_ANALOG = '32 33 34 35 VP VN 25 26 27 14 12 13 4 0 2 15'.split(' ');
const PROG_DEPTH = 4, PROG_MAX = 100;
const canProgram = d => /^ESP32 DevKit (38|30)-pin$/.test(d.name);
const progPins = (d, list) => list.filter(x => d.pins.includes(x));
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function validProg(prog, d) {
  let n = 0;
  const outs = progPins(d, PROG_OUT), ins = progPins(d, PROG_IN);
  const list = (l, depth) => Array.isArray(l) && depth <= PROG_DEPTH && l.every(b => {
    if (!b || typeof b !== 'object' || ++n > PROG_MAX) return false;
    if (b.t === 'set') return outs.includes(b.pin) && (b.v === 0 || b.v === 1);
    if (b.t === 'wait') return whole(b.ms, 1, 60000);
    if (b.t === 'repeat') return whole(b.n, 1, 999) && list(b.do, depth + 1);
    if (b.t === 'motor') return whole(b.id, 0, 1e9) && (b.side === 'A' || b.side === 'B') && ['forward', 'back', 'stop'].includes(b.way) && whole(b.pct, 0, 100);
    if (b.t === 'servo') return whole(b.id, 0, 1e9) && whole(b.deg, 0, 180);
    // only the block itself is judged: a part or wire that is gone must never make a saved project invalid
    if (b.t === 'if' && b.read !== undefined) return whole(b.id, 0, 1e9) && READ_KEYS.has(b.read) && (b.is === 'above' || b.is === 'below') && Number.isFinite(b.v) && Math.abs(b.v) <= 1e4 && list(b.yes, depth + 1) && list(b.no, depth + 1);
    if (b.t !== 'if' || !ins.includes(b.pin) || (b.up !== undefined && (b.up !== true || !outs.includes(b.pin)))) return false;
    const level = b.is === 'above' || b.is === 'below';
    return (level ? PROG_ANALOG.includes(b.pin) && whole(b.v, 0, 4095) : b.is === 'high' || b.is === 'low') && list(b.yes, depth + 1) && list(b.no, depth + 1);
  });
  return canProgram(d) && list(prog, 1);
}
const progEach = (list, f) => list.forEach(b => { f(b); for (const k of ['do', 'yes', 'no']) if (b[k]) progEach(b[k], f); });
const progCount = prog => { let n = 0; progEach(prog, () => n++); return n; };
// flat steps with jumps, so the board only has to remember where it is
function compileProg(prog) {
  const ops = [], out = {}, ups = new Set(); let loops = 0;
  const add = list => { for (const b of list) {
    if (b.t === 'repeat') { const k = loops++; ops.push({ t: 'begin', k, n: b.n }); const to = ops.length; add(b.do); ops.push({ t: 'again', k, to }); }
    else if (b.t === 'if') { const test = { ...b, to: 0 }; ops.push(test); add(b.yes); const end = { t: 'jump', to: 0 }; ops.push(end); test.to = ops.length; add(b.no); end.to = ops.length; }
    else ops.push(b);
  } };
  add(prog); progEach(prog, b => { if (b.t === 'set') out[b.pin] = 0; else if (b.up) ups.add(b.pin); });
  return { ops, out, ups: [...ups].filter(x => !(x in out)), pc: 0, left: 0, count: {} };
}
/* One millisecond. volts(pin) = what the pin reads now. ask(block) = the reading for a sensor block, the pins to set for a motor or servo, null if there is none.
   At most one block that does something runs in a millisecond.
   shortcut: a real board runs blocks far faster than that, change it if programs ever need finer timing. */
function progStep(r, volts, ask) {
  if (r.left > 0) { r.left--; return; }
  for (let guard = 0; guard < 50 && r.ops.length; guard++) {
    if (r.pc >= r.ops.length) r.pc = 0;
    const o = r.ops[r.pc++];
    if (o.t === 'begin') r.count[o.k] = o.n;
    else if (o.t === 'again') { if (--r.count[o.k] > 0) r.pc = o.to; }
    else if (o.t === 'jump') r.pc = o.to;
    else {
      if (o.t === 'set') r.out[o.pin] = o.v;
      else if (o.t === 'wait') r.left = o.ms - 1;
      else if (o.t !== 'if') Object.assign(r.out, ask(o));
      else if (o.read !== undefined) { const v = ask(o); if (v === null || !(o.is === 'above' ? v > o.v : v < o.v)) r.pc = o.to; }
      else {
        // shortcut: one switching point and a straight-line reading; a real ESP32 has a band around the middle and bends near 0 and 3.3 V
        const v = volts(o.pin), raw = Math.max(0, Math.min(4095, Math.round(v / 3.3 * 4095)));
        if (!(o.is === 'high' ? v > 1.65 : o.is === 'low' ? v <= 1.65 : o.is === 'above' ? raw > o.v : raw < o.v)) r.pc = o.to;
      }
      return;
    }
  }
}
// which quantity it is follows from the block alone, so this also works when the sensor is gone
function askText(b, tag) {
  const r = Object.values(SENSORS).find(s => s.reads[b.read]).reads[b.read];
  return `the ${r.name.toLowerCase()} reading of ${tag(b.id)} is ${r.yes ? (b.is === 'above' ? 'yes' : 'no') : `${b.is} ${b.v}${r.unit ? ' ' + r.unit : ''}`}`;
}
// the program as plain lines, for sharing
function progLines(prog, gap = '', tag = id => 'part ' + id) {
  return prog.flatMap(b => b.t === 'set' ? [`${gap}Set pin ${b.pin} ${b.v ? 'high' : 'low'}`] : b.t === 'wait' ? [`${gap}Wait ${b.ms} ms`]
    : b.t === 'repeat' ? [`${gap}Repeat ${b.n} times:`, ...progLines(b.do, gap + '› ', tag)]
    : b.t === 'motor' ? [`${gap}Motor ${b.side} of ${tag(b.id)}: ${b.way}${b.way === 'stop' ? '' : ` at ${b.pct}% speed`}`] : b.t === 'servo' ? [`${gap}Turn ${tag(b.id)} to ${b.deg}°`]
    : [`${gap}If ${b.read !== undefined ? askText(b, tag) : `pin ${b.pin} is ${b.is}${b.is === 'above' || b.is === 'below' ? ' ' + b.v : ''}${b.up ? ' (pull-up on)' : ''}`}:`, ...progLines(b.yes, gap + '› ', tag), ...(b.no.length ? [gap + 'Otherwise:', ...progLines(b.no, gap + '› ', tag)] : [])]);
}
if (typeof module !== 'undefined') module.exports = { canProgram, progPins, validProg, progEach, progCount, compileProg, progStep, progLines, PROG_OUT, PROG_IN, PROG_ANALOG, PROG_DEPTH, PROG_MAX };
