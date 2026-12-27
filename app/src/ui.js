'use strict';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const si = (v, u) => { const a = Math.abs(v); const [d, p] = a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'k'] : a >= 1 || !a ? [1, ''] : a >= 1e-3 ? [1e-3, 'm'] : a >= 1e-6 ? [1e-6, 'µ'] : a >= 1e-9 ? [1e-9, 'n'] : [1e-12, 'p']; return +(v / d).toFixed(a ? 2 : 0) + ' ' + p + u; };
function parseVal(t) { const m = /^\s*([\d.]+)\s*(p|n|u|µ|m|k|K|M)?/.exec(t); if (!m) return null; const v = +m[1] * ({ p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6 }[m[2]] || 1); return v > 0 && isFinite(v) ? v : null; }
const UNIT = { ohm: 'Ω', farad: 'F', henry: 'H', volt: 'V' };

/* ---------- saved state ---------- */
const blank = () => ({ name: 'My circuit', parts: [], wires: [], seq: 1 });
function starterState(st) {
  const S = blank(); S.name = st.name;
  st.parts.forEach(([name, at, state = {}], id) => S.parts.push(BYID[name].shape === 'mod' ? { id, part: name, x: at[0], y: at[1], ...(at[2] ? { seat: { ...at[2] } } : {}), state: { ...state } } : { id, part: name, pins: [...at], state: { ...state } }));
  const term = t => /^\d+\./.test(t) ? 'm' + t : t;
  S.wires = st.wires.map(w => w.map(term)); S.seq = S.parts.length; return S;
}
const newBoard = () => { const S = starterState({ name: 'My circuit', parts: [['5V bench supply', [330, 40]]], wires: [['0.0', 'L+1'], ['0.1', 'L-1']] }); return S; };
let DB = { app: 'workbench', v: 1, cur: newBoard(), owned: {}, custom: [], saved: [], warn: true, noglass: false };
// a hole on one of the circuit's n boards, or a pin of a loose part
const validTerm = (t, n) => { const m = /^(?:[a-j]|[LR][+-])([1-9]\d{0,2})$/.exec(t); return m ? +m[1] <= n * ROWS : /^m\d+\.\d+$/.test(t); };
function validCircuit(c) {
  if (!c || typeof c.name !== 'string' || !Array.isArray(c.parts) || !Array.isArray(c.wires) || !Number.isInteger(c.seq)) return false;
  const n = c.boards ?? 1, ok = t => validTerm(t, n); if (!Number.isInteger(n) || n < 1 || n > MAX_BOARDS) return false;
  return c.parts.every(p => { const d = p && BYID[p.part]; if (!d || !Number.isInteger(p.id) || !p.state || typeof p.state !== 'object' || (p.state.prog !== undefined && !validProg(p.state.prog, d))) return false; return d.shape === 'mod' ? Number.isFinite(p.x) && Number.isFinite(p.y) && !(p.seat?.r > n * ROWS) : Array.isArray(p.pins) && p.pins.length === d.pins.length && p.pins.every(ok); })
    && (c.colours === undefined || (!!c.colours && typeof c.colours === 'object' && Object.values(c.colours).every(x => /^#[0-9a-f]{6}$/.test(x))))
    && (c.goal === undefined || typeof c.goal === 'string') && c.wires.every(w => Array.isArray(w) && w.length === 2 && w.every(ok));
}
function validDB(d) {
  return !!d && d.app === 'workbench' && d.v === 1 && validCircuit(d.cur) && Array.isArray(d.saved) && d.saved.every(validCircuit) && Array.isArray(d.custom) && d.custom.every(c => c && typeof c.name === 'string' && CATS.some(k => k[0] === c.cat))
    && (d.catOrder === undefined || Array.isArray(d.catOrder)) && (d.hidden === undefined || Array.isArray(d.hidden)) && (d.partOrder === undefined || Object.values(d.partOrder).every(Array.isArray))
    && (d.folders === undefined || (Array.isArray(d.folders) && d.folders.every(f => f && typeof f.id === 'string' && /^\w+$/.test(f.id) && typeof f.name === 'string'))) && (d.want === undefined || Object.values(d.want).every(n => Number.isInteger(n) && n > 0)) && d.owned && typeof d.owned === 'object' && Object.values(d.owned).every(n => Number.isInteger(n) && n > 0);
}
const store = () => { const t = JSON.stringify(DB); window.Phone ? Phone.keep('wb', t) : localStorage.setItem('wb', t); autoBackup(); };
// a copy of everything saved, written to the Downloads folder. Never of an empty app, so a good copy is not wiped.
let lastAuto = null;
function autoBackup() {
  if (DB.noauto || !window.Phone?.auto || !(DB.saved.length || DB.folders?.length || DB.custom.length || Object.keys(DB.owned).length || Object.keys(DB.want || {}).length)) return;
  const t = JSON.stringify({ ...DB, cur: newBoard(), manual: true }); if (t !== lastAuto) Phone.auto(lastAuto = t);
}
try { const d = JSON.parse((window.Phone ? Phone.get('wb') : localStorage.getItem('wb')) || 'null'); if (validDB(d)) DB = d; else if (d) window.Phone ? Phone.keep('wb-bad', JSON.stringify(d)) : localStorage.setItem('wb-bad', JSON.stringify(d)); } catch (e) { console.log('saved data unreadable', e.message); }
let undo = [], wireCache = null;      // wire colours, worked out again only when the circuit changes
const snap = () => { undo.push(JSON.stringify(DB.cur)); if (undo.length > 60) undo.shift(); };
const changed = () => { wireCache = null; store(); rebuild(); };

/* ---------- bench geometry ---------- */
const boards = () => DB.cur.boards || 1;
// the board under a point, or the closest one
function boardNear(x, y) {
  const off = (v, max) => Math.max(0, -v, v - max); let best = 1, far = Infinity;
  for (let b = 1; b <= boards(); b++) { const [ox, oy] = boardXY(b), d = Math.hypot(off(x - ox, 17 * G), off(y - oy, ROWS * G)); if (d < far) { far = d; best = b; } }
  return best;
}
// the name printed on the board; which board is only said when there is more than one
const holeName = t => { const m = /^(\D+)(\d+)$/.exec(t); return boards() < 2 ? t : `${m[1]}${rowOn(+m[2])} (board ${boardOf(+m[2])})`; };
function setBoards(by) {
  const n = boards(), to = n + by; if (to < 1) return toast('The bench needs one breadboard.'); if (to > MAX_BOARDS) return toast(`${MAX_BOARDS} breadboards is the most.`);
  const onLast = t => t[0] !== 'm' && boardOf(+/\d+$/.exec(t)[0]) === n;
  if (by < 0 && [...DB.cur.wires.flat(), ...DB.cur.parts.flatMap(pinsOf)].map(real).some(onLast)) return toast(`Board ${n} has parts or wires on it. Take them off first.`);
  snap(); to > 1 ? DB.cur.boards = to : delete DB.cur.boards; changed(); fit(); render();
}
const partById = id => DB.cur.parts.find(p => p.id === id);
// "SG90 servo", or "SG90 servo #2" when there are several of them
const twinNo = p => { const all = DB.cur.parts.filter(q => q.part === p.part); return all.length > 1 ? ' #' + (all.indexOf(p) + 1) : ''; };
const tagOf = p => p ? p.part + twinNo(p) : 'a deleted part', shortTag = p => p.part.split(' ')[0] + twinNo(p);
const SPECS = {};
const specOf = d => d.name in SPECS ? SPECS[d.name] : (SPECS[d.name] = d.shape === 'mod' ? seatSpec(d, ART.layout(d)) : null);
const TURNED = {}, specFor = p => { const sp = specOf(BYID[p.part]); return p.turn && sp ? TURNED[p.part] ||= turnedSpec(sp) : sp; };
const holesOf = p => p && p.seat ? seatHoles(specFor(p), p.seat) : null;      // null = lying beside the board
function modBox(p) {
  const d = BYID[p.part], n = d.pins.length, holes = holesOf(p);
  if (holes) {
    const sp = specFor(p), [x, y] = holeXY(p.seat.c + p.seat.r), pin = k => holeXY(holes[k]);
    if (sp.span) return { x: x - 12, y: y - 30, w: sp.span * G + 24, h: sp.n * G + 24, seated: true, two: true, pin };
    const out = COLX[p.seat.c] <= 7; return { x: out ? x - 108 : x - 12, y: y - 30, w: 120, h: sp.n * G + 24, seated: true, two: false, out, pin };
  }
  if (n <= 6) { const w = Math.max(130, n * 40 + 20); return { x: p.x, y: p.y, w, h: 92, pin: k => [p.x + w / 2 + (k - (n - 1) / 2) * 40, p.y + 14], two: false }; }
  const half = Math.ceil(n / 2); return { x: p.x, y: p.y, w: 190, h: half * 20 + 46, two: true, half, pin: k => k < half ? [p.x + 12, p.y + 42 + k * 20] : [p.x + 178, p.y + 42 + (k - half) * 20] };
}
function termXY(t) { if (t[0] !== 'm') return holeXY(t); const [id, k] = t.slice(1).split('.').map(Number); const p = partById(id); return p ? modBox(p).pin(k) : [0, 0]; }
// a plugged-in pin IS its hole, as far as the circuit goes
function real(t) { if (t[0] !== 'm') return t; const [id, k] = t.slice(1).split('.').map(Number); return holesOf(partById(id))?.[k] ?? t; }
const pinsOf = p => BYID[p.part].shape === 'mod' ? BYID[p.part].pins.map((_, k) => `m${p.id}.${k}`) : p.pins;
/* drop the middle of a part's pins on (x, y): it goes into the nearest free holes, or stays beside the board */
function plugIn(p, x, y) {
  const sp = specFor(p); delete p.seat; if (!sp || DB.nosnap) return;
  const others = DB.cur.parts.filter(q => q !== p), taken = new Set(others.flatMap(q => pinsOf(q).map(real)));
  const b = boardNear(x, y), [ox, oy] = boardXY(b); x -= ox; y -= oy;
  const seat = findSeat(sp, x, y, taken, others.filter(holesOf).map(q => seatArea(specOf(BYID[q.part]), q.seat)), b);
  if (seat) p.seat = seat; else if (x > 40 && x < 300 && y > 0 && y < ROWS * G) toast('No free holes for it there.');
}
// where the middle of the pins sits when the part is lying free, measured from its corner
function pinMiddle(p) { const n = BYID[p.part].pins.length; return n <= 6 ? [Math.max(130, n * 40 + 20) / 2, 14] : [95, 42 + (Math.ceil(n / 2) - 1) * 10]; }
function turnPart(p) {
  const d = BYID[p.part], was = clone(DB.cur);
  if (d.shape === 'mod') {
    p.turn = !p.turn; const others = new Set(DB.cur.parts.filter(q => q !== p).flatMap(q => pinsOf(q).map(real)));
    if (holesOf(p).some(t => others.has(t))) { p.turn = !p.turn; if (!p.turn) delete p.turn; return toast('No free holes for it that way round.'); }
  } else { p.pins = turnPins(d, p.pins); if (d.shape !== 'two') p.turn = !p.turn; }
  if (!p.turn) delete p.turn;
  undo.push(JSON.stringify(was)); if (undo.length > 60) undo.shift();
  burnt = null; changed(); render();
}
function unplug(p) {
  const holes = holesOf(p); if (!holes) return;
  const pts = holes.map(holeXY), mid = k => (Math.min(...pts.map(q => q[k])) + Math.max(...pts.map(q => q[k]))) / 2, [dx, dy] = pinMiddle(p);
  p.x = Math.round(mid(0) - dx); p.y = Math.round(mid(1) - dy); delete p.seat;
}
function circuit() {
  const touched = new Map(), mark = t => touched.set(netName(real(t)), (touched.get(netName(real(t))) || 0) + 1);
  DB.cur.wires.forEach(w => w.forEach(mark)); DB.cur.parts.forEach(p => pinsOf(p).forEach(mark));
  const parts = DB.cur.parts.map(p => { const def = BYID[p.part], pins = pinsOf(p).map(real); return { id: p.id, def, model: def.kind, pins, state: p.state, used: pins.map(t => touched.get(netName(t)) > 1) }; });
  return { parts, wires: DB.cur.wires.map(w => w.map(real)) };
}

/* ---------- simulation ---------- */
let sim = null, powered = false, burnt = null, probe = null, trace = [];
function rebuild() {
  if (!powered) { sim = null; return; }
  const old = sim; sim = new Sim(circuit(), MODELS);
  if (old) sim.parts.forEach((p, k) => { const j = old.parts.findIndex(q => q.id === p.id); if (j >= 0) sim.mem[k] = old.mem[j]; });
  sim.t = old ? old.t : 0;
}
let lastDraw = 0, lastT = 0, warnedShaky = false, owed = 0;
const SPEEDS = [1, .5, .25, .1], simSpeed = () => SPEEDS.includes(DB.speed) ? DB.speed : 1;
const powerText = () => !powered ? 'Power off' : sim?.shaky && !DB.noshaky ? 'Readings may be wrong' : simSpeed() < 1 ? `Power on, ${simSpeed()}× speed` : 'Power on';
function tick(now) {
  requestAnimationFrame(tick);
  if (!powered || !sim || document.hidden) { lastT = now; return; }
  // a slow screen must not slow the circuit down: time not simulated yet is caught up in the next frames
  owed = Math.min(250, owed + Math.max(0, now - lastT) * simSpeed()); lastT = now;
  for (const start = performance.now(); owed >= 1 && performance.now() - start < 12; owed--) {
    const burns = sim.step();
    if (probe && Math.round(sim.t * 1000) % 5 === 0) { trace.push(volts(probe) ?? 0); if (trace.length > 400) trace.shift(); }
    if (burns.length) { fail(burns[0]); break; }
  }
  if (sim?.shaky && !DB.noshaky && !warnedShaky) { warnedShaky = true; toast('This circuit does not settle here. Its readings may be wrong.'); }
  if (now - lastDraw > 90) { lastDraw = now; if (page === 'bench') drawLive(); else if (page === 'tools') drawScope(); }
}
function volts(t) { if (!sim) return null; const n = netName(real(t)); if (!sim.parts.some(p => p.pins.some(x => netName(x) === n)) && !DB.cur.wires.some(w => w.some(x => netName(real(x)) === n))) return null; return sim.volts(real(t)); }
function setPower(on) {
  if (on && DB.warn) { const bad = check().filter(x => x.burn); if (bad.length) return sheet(`<h3 class="warn">This would burn something</h3><p>${esc(bad[0].text)}</p><div class="bar">${fixButton(bad[0].id)}<button id="anyway">Power on anyway</button><button data-close>Go back</button></div>`, { anyway: () => { closeSheet(); start(); } }); }
  on ? start() : (powered = false, sim = null, render());
}
function start() { warnedShaky = false; owed = 0; powered = true; burnt = null; sim = null; trace = []; rebuild(); render(); }
const ledFixable = id => { const p = partById(id); return p && BYID[p.part].p.led && p.pins; };
const fixButton = id => ledFixable(id) ? `<button class="primary" data-fix="${id}">Add ${si(ledOhms(id), 'Ω')} for me</button>` : '';
function fail({ part, why }) {
  powered = false; sim = null; burnt = part.id; render();
  sheet(`<h3 class="danger">${esc(part.def.name)}: stopped</h3><p>${esc(why)}</p><div class="bar">${fixButton(part.id)}<button data-close>I will fix it</button></div>`);
}
// an empty row, on the same board as hole t when there is one
function freeRow(t) {
  const used = new Set(); DB.cur.parts.forEach(p => BYID[p.part].shape !== 'mod' && p.pins.forEach(t => used.add(netName(t)))); DB.cur.wires.forEach(w => w.forEach(t => used.add(netName(real(t)))));
  DB.cur.parts.filter(holesOf).forEach(p => { for (let k = -1; k < specOf(BYID[p.part]).n; k++) used.add('A' + (p.seat.r + k)); });
  const free = Array.from({ length: boards() * ROWS }, (_, i) => i + 1).filter(r => !used.has('A' + r)), home = boardOf(+/\d+$/.exec(t)[0]);
  return free.find(r => boardOf(r) === home) ?? free[0] ?? null;
}
// about 10 mA from the highest supply on the bench
function ledOhms(id) {
  const volts = Math.max(3.3, ...DB.cur.parts.map(p => { const d = BYID[p.part]; return d.kind === 'battery' || d.kind === 'solar' ? p.state.value ?? d.p.v : d.kind === 'mcu' ? 5 : 0; }));
  const want = (volts - BYID[partById(id).part].p.vf) / .01;
  for (let dec = 10; ; dec *= 10) for (const e of [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82]) if (e * dec / 10 >= want * .95) return e * dec / 10;
}
function addResistor(id) {     // moves the LED's + leg to an empty row and bridges it with a resistor
  const p = partById(id), old = p && p.pins[0], r = p ? freeRow(old) : null;
  if (r === null) return toast('No empty row left on the board.');
  const ohms = ledOhms(id); snap(); p.pins[0] = 'a' + r;
  DB.cur.parts.push({ id: DB.cur.seq++, part: 'Carbon film resistor ¼W', pins: [old, 'b' + r], state: { value: ohms } });
  burnt = null; closeSheet(); changed(); render(); toast(si(ohms, 'Ω') + ' added in series.');
}
function check() {
  const out = [], c = circuit();
  if (!c.parts.some(p => p.model === 'battery' || p.model === 'mcu' || p.model === 'solar')) out.push({ text: 'There is no power source. Add a supply or a battery.' });

  const test = new Sim({ parts: c.parts.map(p => ({ ...p, state: clone(p.state) })), wires: c.wires }, MODELS);
  // shortcut: a program is tried for its first 1.5 seconds only; what goes wrong later is caught while the power is on
  const steps = c.parts.some(p => p.state.prog) ? 1500 : 300, t0 = Date.now();
  for (let i = 0; i < steps && (i < 300 || Date.now() - t0 < 400); i++) { const b = test.step(); if (b.length) { out.push({ burn: true, id: b[0].part.id, text: `${b[0].part.def.name}: ${b[0].why}` }); break; } }
  if (test.shaky) out.push({ text: 'This circuit does not settle in the simulation, so its readings may be wrong.' });
  unchecked(DB.cur).forEach(p => out.push({ text: `${p.part}: its pin order was corrected, check its wires. ${recheckText(p)}` }));
  const said = new Set();
  test.parts.filter(p => p.state.prog).forEach(p => progEach(p.state.prog, b => {
    if (!isDevice(b)) return; const l = hookup(c, p, b), why = l.problem || (b.t === 'if' ? sense(test, p, b, l).why : b.t === 'motor' && b.way !== 'stop' && b.pct < 100 ? l.note : ''), dev = partById(b.id), t = `Program: ${dev ? tagOf(dev) + '. ' : ''}${why}`;
    if (why && !said.has(t)) { said.add(t); out.push({ text: t }); }
  }));
  test.parts.forEach((p, k) => {
    const d = p.def, pins = p.pins;
    if ((d.shape === 'two' || d.shape === 'row') && new Set(pins.map(netName)).size < pins.length) out.push({ text: `${d.name}: two of its legs are in the same row, so they are joined together.` });
    if (d.shape === 'two' && p.used.some(u => !u)) out.push({ text: `${d.name}: one leg is not connected to anything.` });
    if (d.p.led && test.volts(pins[1]) - test.volts(pins[0]) > 1) out.push({ text: `${d.name} is the wrong way round. The long leg (+) goes towards the supply.` });
    if ((d.kind === 'logic') && test.volts(pins[d.pins.indexOf('VCC')]) - test.volts(pins[d.pins.indexOf('GND')]) < 1.8) out.push({ text: `${d.name} has no power. Connect VCC and GND.` });
    if (d.kind === 'module' && !test.info[k].on) out.push({ text: `${d.name} is not powered. Connect ${d.p.pwr} and GND.` });
    if (d.check) out.push({ note: true, text: `${d.name}: leg order differs between makers. Check your part's datasheet.` });
  });
  return out;
}
function showCheck() {
  const list = check(), bad = list.filter(x => !x.note);
  sheet(`<h3>${bad.length ? bad.length + ' thing(s) to look at' : 'No mistakes found'}</h3>${list.map(x => `<div class="row"><span class="${x.burn ? 'danger' : x.note ? 'dim' : 'warn'}">${svgIcon(x.note ? 'info' : 'warn')}</span><span>${esc(x.text)}</span></div>`).join('')}<p class="dim">The check covers what the app can calculate. It is not a promise that a real circuit is safe.</p><div class="bar">${bad[0]?.burn ? fixButton(bad[0].id) : ''}<button data-close>Close</button></div>`);
}

/* ---------- drawing ---------- */
const T = (x, y, s, z = 10, f = '#fff', a = 'middle', w = 600) => `<text x="${x}" y="${y}" font-size="${z}" fill="${f}" text-anchor="${a}" font-weight="${w}">${esc(s)}</text>`;
const R = (x, y, w, h, r, f, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const C = (x, y, r, f, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const L = (x1, y1, x2, y2, c = '#9aa0a6', w = 2.5) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
const BOARD = (() => {
  let s = R(-20, -14, 17 * G + 40, ROWS * G + 34, 12, '#e9e6dc') + R(8.5 * G - 11, 6, 22, ROWS * G + 4, 5, '#cfcbbd');
  for (const c in COLX) {
    const x = COLX[c] * G; if (c.length > 1) s += L(x + (c[1] === '+' ? -9 : 9), 10, x + (c[1] === '+' ? -9 : 9), ROWS * G + 8, c[1] === '+' ? '#d23b33' : '#2f62c9', 1.5);
    s += T(x, 3, c.length > 1 ? c[1] : c, 11, '#77715f');
  }
  // all holes are one shape: 560 separate ones made every redraw and page switch slower
  s += `<path fill="#3d3a33" d="${Object.values(COLX).flatMap(c => Array.from({ length: ROWS }, (_, i) => `M${c * G - 2} ${(i + 1) * G - 3.5}h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z`)).join('')}"/>`;
  for (let r = 1; r <= ROWS; r++) if (r === 1 || r % 5 === 0) s += T(8.5 * G, r * G + 3.5, r, 9, '#5f5a4c');
  return s;
})();
const boardsSVG = () => Array.from({ length: boards() }, (_, i) => `<g transform="translate(${boardXY(i + 1).join(' ')})">${BOARD}${boards() > 1 ? T(8.5 * G, -20, 'Board ' + (i + 1), 12, '#c3ccd6') : ''}</g>`).join('');
const DIGIT = ['#111', '#7a4a21', '#d23b33', '#e8791e', '#e8c81e', '#2f9e44', '#2f62c9', '#8e5bd9', '#888', '#eee'];
function bands(ohm) { let e = Math.floor(Math.log10(ohm)) - 1, two = Math.round(ohm / 10 ** e); if (two === 100) { two = 10; e++; } return [DIGIT[two / 10 | 0], DIGIT[two % 10], e >= 0 ? DIGIT[Math.min(e, 9)] : e === -1 ? '#c9a227' : '#bbb', '#c9a227']; }
const LEDC = { Red: '#ff3b30', Green: '#2fd45a', Yellow: '#ffd60a', Orange: '#ff9f0a', Blue: '#2f7bff', White: '#f5f7ff', Pink: '#ff5fa2', UV: '#a060ff', IR: '#7a3b52' };
function drawTwo(p, d, info) {
  const [x1, y1] = holeXY(p.pins[0]), [x2, y2] = holeXY(p.pins[1]), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  let body = '';
  const look = d.look || (d.kind === 'res' ? 'resistor' : d.kind === 'cap' ? 'cap' : '');
  if (look === 'resistor') body = R(-19, -7, 38, 14, 7, '#d8b98a', 'stroke="#8c7350"') + bands(p.state.value ?? d.p.ohm).map((c, i) => R(-13 + i * 7 + (i === 3 ? 4 : 0), -7, 3.5, 14, 0, c)).join('');
  else if (look === 'cap') body = d.p.polar ? C(0, 0, 13, '#22457a', 'stroke="#9ab"') + T(-6, 4, '+', 12) + R(5, -9, 4, 18, 1, '#cfd6e0') : C(0, 0, 11, '#c9862f', 'stroke="#7a4f18"');
  else if (look === 'diode') body = R(-15, -7, 30, 14, 3, d.kind === 'zener' ? '#8a3b22' : '#202226') + R(7, -7, 4, 14, 0, '#cfd3d8');
  else if (look === 'led') { const col = LEDC[d.p.led] || '#ff3b30', lit = info && info.i > .0005, a = Math.min(1, (info?.i || 0) / .012); body = (lit ? C(0, 0, 30, col, `opacity="${.25 * a}"`) + C(0, 0, 18, col, `opacity="${.45 * a}"`) : '') + C(0, 0, 11, col, `opacity="${lit ? 1 : .5}" stroke="#0006"`) + C(-3, -3, 3, '#fff', 'opacity=".7"') + T(-15, 4, '+', 11, '#c0392b'); }
  else if (look === 'coil') body = R(-17, -7, 34, 14, 5, '#3f6b4f') + [-10, -3, 4, 11].map(x => L(x, -7, x - 4, 7, '#d9984a', 2)).join('');
  else if (look === 'fuse') body = R(-18, -7, 36, 14, 7, '#dfe8ee', 'stroke="#889"') + L(-12, 0, 12, 0, '#666', 1) + R(-18, -7, 8, 14, 3, '#aab2bb') + R(10, -7, 8, 14, 3, '#aab2bb');
  else if (look === 'buzzer') body = C(0, 0, 14, '#17181a', 'stroke="#555"') + C(0, 0, 3, '#000') + (info?.spin ? C(0, 0, 21, 'none', 'stroke="#ffd60a" stroke-width="2"') : '');
  else if (look === 'ldr') body = C(0, 0, 12, '#d9874a') + `<path d="M-7 -5h12v4h-10v4h12v4h-9" stroke="#7a2e12" stroke-width="1.6" fill="none"/>`;
  else body = R(-16, -8, 32, 16, 4, '#2b2f36', 'stroke="#888"');
  return L(x1, y1, x2, y2) + `<g transform="translate(${mx} ${my}) rotate(${ang})">${body}</g>` + C(x1, y1, 3, '#666') + C(x2, y2, 3, '#666');
}
function drawRow(p, d) {
  const pts = p.pins.map(holeXY), [x, y] = pts[1], big = d.look === 'to220', w = big ? 34 : 26, lab = d.name.split(' ')[0];
  return pts.map(([a, b], k) => L(a, b, x + 14, y + (b - y) / G * 9) + C(a, b, 3, '#666')).join('') + R(x + 12, y - 25, w, 50, big ? 3 : 12, '#1c1e22', 'stroke="#777"') + (big ? R(x + 12 + w - 7, y - 25, 7, 50, 1, '#aab2bb') : '')
    + `<g transform="translate(${x + 24} ${y}) rotate(90)">${T(0, 3, lab.slice(0, 9), 9)}</g>` + pts.map(([a, b], k) => T(a - 9, b - 4, d.pins[k].slice(0, 3), 7.5, '#b3261e')).join('');
}
function drawDip(p, d) {
  const n = d.pins.length / 2, y = Math.min(...p.pins.map(t => holeXY(t)[1])), x = Math.min(...p.pins.map(t => holeXY(t)[0])), mid = x + 1.5 * G;
  let s = p.pins.map((t, k) => { const [a, b] = holeXY(t); return R(a - 3, b - 3, 6, 6, 1, '#b8bec6'); }).join('') + R(x + 5, y - 10, 3 * G - 10, n * G, 4, '#17191d', 'stroke="#666"') + `<path d="M${mid - 6} ${p.turn ? y - 10 + n * G : y - 10}a6 6 0 0 ${p.turn ? 1 : 0} 12 0" fill="#333"/>`;
  s += `<g transform="translate(${mid} ${y + (n - 1) * G / 2}) rotate(90)">${T(0, 3, d.name.replace(' comparator', ''), 9)}</g>`;
  return s + p.pins.map((t, k) => { const [a, b] = holeXY(t); return T(a + (a < x + 1.5 * G ? -15 : 15), b + 2.5, d.pins[k], 7, '#1d4f9e', 'middle', 700); }).join('');
}
const SHORT = s => s.length > 28 ? s.slice(0, 27) + '…' : s;
function drawMod(p, d, info, k) {
  const b = modBox(p), cx = b.x + b.w / 2;
  const col = d.look === 'sonar' ? '#1763a6' : d.kind === 'mcu' ? '#14323f' : d.kind === 'battery' ? '#3a3f46' : d.cat === 'sensors' ? '#1d4f7a' : d.cat === 'displays' ? '#163c2e' : '#24282f';
  let s = R(b.x, b.y, b.w, b.h, 12, col, `stroke="${burnt === p.id ? '#ff5a48' : '#ffffff40'}" data-mod="${p.id}"${b.seated ? ' opacity=".94"' : ''}`);
  if (b.seated) return s + drawSeated(p, d, b, info);
  s += T(cx, b.two ? b.y + 20 : b.y + b.h - 10, SHORT(capWords(d.name)), 11);
  d.pins.forEach((n, i) => {
    const [x, y] = b.pin(i); s += C(x, y, 5, '#e3c56a') + C(x, y, 2, '#3a3020');
    const st = pinMark(p, n, info), label = n + st;
    s += b.two ? T(i < b.half ? x + 11 : x - 11, y + 3.5, label, 9, st ? '#8fe3b0' : '#dfe6ee', i < b.half ? 'start' : 'end') : T(x, y + 17, label, 9);
  });
  if (!b.two) {
    const y = b.y + 54;
    if (d.look === 'sonar') s += [cx - 36, cx + 36].map(x => C(x, y, 19, '#c9ced4') + C(x, y, 13, '#3a3f45')).join('');
    else if (d.kind === 'motor' && d.look === 'lamp') { const a = Math.min(1, Math.abs(info?.spin || 0)); s += (a ? C(cx, y, 26, '#ffe27a', `opacity="${a * .45}"`) : '') + C(cx, y, 15, a ? '#ffe27a' : '#777'); }
    else if (d.kind === 'motor') { const sp = info?.spin || 0; s += C(cx, y, 19, '#aab2bb') + `<g class="${sp ? 'spin' : ''}" style="animation-duration:${sp ? Math.max(.25, .8 / Math.abs(sp)) : 0}s;animation-direction:${sp < 0 ? 'reverse' : 'normal'}">${L(cx - 14, y, cx + 14, y, '#333', 4)}${L(cx, y - 14, cx, y + 14, '#333', 4)}</g>` + C(cx, y, 4, '#111'); }
    else if (d.look === 'servo') { const a = info?.on ? (info.deg ?? (p.state.x ?? 50) * 1.8) - 90 : 0; s += R(cx - 30, y - 12, 60, 24, 4, '#1f6fd1') + `<g transform="rotate(${a} ${cx} ${y})">${R(cx - 3, y - 24, 6, 28, 3, '#f2f2f2')}</g>` + C(cx, y, 6, '#ddd'); }
    else if (d.look === 'screen') s += R(cx - 46, y - 14, 92, 30, 3, info?.on ? '#8ec9ff' : '#0b1420') + (info?.on ? T(cx, y + 5, 'powered', 10, '#06121f') : '');
    else if (d.kind === 'battery') s += T(cx, y + 6, si(p.state.value ?? d.p.v, 'V'), 19, '#8fe3b0');
    else if (d.kind === 'seg7') { const on = info?.lit || []; if (d.look === 'rgb') { const c = [0, 1, 2].map(i => on[i] ? 255 : 40); s += C(cx, y, 16, `rgb(${c})`); } else if (d.look === 'seg') { const H = [[-8, -16, 16, 4], [8, -13, 4, 13], [8, 3, 4, 13], [-8, 14, 16, 4], [-12, 3, 4, 13], [-12, -13, 4, 13], [-8, -1, 16, 4], [15, 14, 4, 4]]; s += H.map(([a, c, w, h], i) => R(cx + a, y + c, w, h, 1.5, on[i] ? '#ff453a' : '#4a2a28')).join(''); } }
    else if (d.kind === 'switch') s += R(cx - 22, y - 8, 44, 16, 8, p.state.on ? '#57d99b' : '#555') + C(cx + (p.state.on ? 14 : -14), y, 10, '#eee');
    else if (d.kind === 'relay') s += T(cx, y + 4, info?.on ? 'ON' : 'off', 14, info?.on ? '#8fe3b0' : '#aaa');
    else if (info?.on !== undefined) s += C(cx, y, 6, info.on ? '#57d99b' : '#555');
  }
  return s;
}
// plugged in: every printed pad, including the ones the simulator has no use for, in the holes it really takes
function drawSeated(p, d, b, info) {
  const sp = specFor(p), [x, y0] = holeXY(p.seat.c + p.seat.r), mine = new Map(sp.at.map(([s, i], k) => [s + ':' + i, d.pins[k]]));
  let s = T(b.x + b.w / 2, b.y + 13, SHORT(capWords(d.name)).slice(0, b.two ? 30 : 20), b.two ? 10 : 8.5);
  sp.rows.forEach((row, side) => row.forEach((printed, i) => {
    const px = x + side * sp.span * G, py = y0 + i * G, n = mine.get(side + ':' + i), st = pinMark(p, n, info), left = sp.span ? !side : !b.out;
    s += C(px, py, 5, n ? '#e3c56a' : '#8a7c4a') + C(px, py, 2, '#3a3020') + T(left ? px + 9 : px - 9, py + 3, printed + st, 8, st ? '#8fe3b0' : '#dfe6ee', left ? 'start' : 'end');
  }));
  if (!sp.span) {
    const cx = b.out ? b.x + 34 : b.x + b.w - 34, cy = b.y + 18 + sp.n * G / 2, r = Math.min(19, sp.n * G / 4 - 1);
    if (d.look === 'sonar') s += [cy - r - 1, cy + r + 1].map(y => C(cx, y, r, '#c9ced4') + C(cx, y, r * .68, '#3a3f45')).join('');
    else if (info?.on !== undefined) s += C(cx, cy, 6, info.on ? '#57d99b' : '#555');
  }
  return s;
}
/* a colour you chose for a wire is kept with the circuit, under the wire's two ends */
const PAINT = [...Object.values(WIRES).map(w => [w[0], w[1]]), ['#f1f3f5', 'White'], ['#8a9099', 'Grey'], ['#7a4a21', 'Brown'], ['#ff5fa2', 'Pink']];
const wireKey = w => w.join('|');
const wireColour = (w, kind) => DB.cur.colours?.[wireKey(w)] || (DB.plainwires ? '#8a9099' : WIRES[kind][0]);
const colourName = c => PAINT.find(x => x[0] === c)?.[1] || 'Coloured';
function paintWire(w, c) {
  snap(); c ? (DB.cur.colours ||= {})[wireKey(w)] = c : delete DB.cur.colours?.[wireKey(w)];
  if (DB.cur.colours && !Object.keys(DB.cur.colours).length) delete DB.cur.colours;
  closeSheet(); changed(); render();
}
function paintSheet() {
  const w = DB.cur.wires[sel.wire], now = DB.cur.colours?.[wireKey(w)], row = (id, c, name) => `<button id="${id}" class="paint${now === c ? ' on' : ''}"><span class="swatch" style="background:${c || '#8a9099'}"></span>${name}</button>`;
  sheet(`<h3>Wire colour</h3><div class="paints">${PAINT.map(([c, n], i) => row('paint' + i, c, n)).join('')}</div><div class="bar"><button id="paintauto">${DB.plainwires ? 'No colour' : 'Automatic'}</button><button data-close>Close</button></div>`,
    { paintauto: () => paintWire(w, null), ...Object.fromEntries(PAINT.map(([c], i) => ['paint' + i, () => paintWire(w, c)])) });
}
function wirePath(w) { const [x1, y1] = termXY(w[0]), [x2, y2] = termXY(w[1]), d = Math.hypot(x2 - x1, y2 - y1), bend = Math.min(34, 8 + d * .12); return `M${x1} ${y1}Q${(x1 + x2) / 2 + (Math.abs(y2 - y1) > Math.abs(x2 - x1) ? bend : 0)} ${(y1 + y2) / 2 - (Math.abs(x2 - x1) >= Math.abs(y2 - y1) ? bend : 0)} ${x2} ${y2}`; }

/* ---------- bench screen ---------- */
let view = { x: -40, y: -90, w: 440 }, mode = null, sel = null, pending = [], highlight = [], guide = null;
let meterKind = 'V', ampPart = null, ohmPair = [];
const METER = { V: 'VOLTS', A: 'CURRENT', Ω: 'RESISTANCE' };
// every hole and pin that is joined to the chosen point
function litNet(term) {
  const net = joined(circuit()), key = net(real(term)), holes = [], pins = [];
  for (const c in COLX) for (let r = 1; r <= boards() * ROWS; r++) if (net(c + r) === key) holes.push(c + r);
  DB.cur.parts.forEach(p => pinsOf(p).forEach((t, k) => { if (net(real(t)) === key) pins.push({ t, name: `${BYID[p.part].name.split(' ')[0]} ${BYID[p.part].pins[k]}` }); }));
  return { holes, pins };
}
function meterText() {
  if (meterKind === 'Ω') {
    if (powered) return 'power off first';
    if (ohmPair.length < 2) return 'tap 2nd point';
    const r = ohmsBetween(circuit(), real(ohmPair[0]), real(ohmPair[1]));
    return r === Infinity ? 'not joined' : si(r, 'Ω');
  }
  if (!powered) return 'power off';
  if (meterKind === 'A') { const i = live(ampPart)?.i; return i === undefined ? 'not for this part' : si(Math.abs(i), 'A'); }
  const v = volts(probe); return v === null ? 'not connected' : v.toFixed(2) + ' V';
}
const meterOn = () => mode === 'meter' && (meterKind === 'V' ? !!probe : meterKind === 'A' ? !!partById(ampPart) : ohmPair.length > 0);
const live = id => { if (!sim) return null; const k = sim.parts.findIndex(p => p.id === id); return k < 0 ? null : sim.info[k]; };
// one picture per part and per wire, in the order they are stacked. steps: only what these building steps have placed.
function drawItems(steps = null, chosen = null) {
  const shown = p => !steps || steps.some(s => s.part === p.id), wshown = i => !steps || steps.some(s => s.wire === i);
  const parts = [], mods = [], wires = [];
  DB.cur.parts.forEach((p, k) => {
    if (!shown(p)) return; const d = BYID[p.part], info = live(p.id);
    const s = d.shape === 'mod' ? drawMod(p, d, info, k) : d.shape === 'two' ? drawTwo(p, d, info) : d.shape === 'row' ? drawRow(p, d) : drawDip(p, d);
    (d.shape === 'mod' ? mods : parts).push(s);
  });
  const kinds = wireCache ||= wireKinds(circuit());
  DB.cur.wires.forEach((w, i) => { if (!wshown(i)) return; const d = wirePath(w), on = chosen === i, col = wireColour(w, kinds[i]); wires.push(`<path d="${d}" fill="none" stroke="${on ? '#19c46b' : col === WIRES.gnd[0] ? '#c9d0d8' : '#0006'}" stroke-width="${on ? 9 : 6}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="4.5" stroke-linecap="round"/>` + w.map(t => { const [x, y] = termXY(t); return C(x, y, 3.5, '#222'); }).join('')); });
  return [mods, parts, wires];
}
// only what looks different from last time is put on the screen again
function drawLayer(box, list) {
  const was = box.was ||= [];
  list.forEach((s, i) => { if (was[i] !== s) (box.children[i] || box.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'))).innerHTML = was[i] = s; });
  while (box.children.length > list.length) box.lastChild.remove(); was.length = list.length;
}
function drawLive() {
  const g = $('#dyn'); if (!g) return; lessonTick();
  const layers = drawItems(guide === null ? null : buildSteps().slice(0, guide + 1), sel?.wire);
  let top = sel?.part === undefined || !partById(sel.part) ? '' : pinsOf(partById(sel.part)).map(t => { const [x, y] = termXY(t); return C(x, y, 9, 'none', 'stroke="#19c46b" stroke-width="2.5"'); }).join('');
  top += [...pending, ...highlight].map(t => { const [x, y] = termXY(t); return C(x, y, 10, '#19c46b55', 'stroke="#19c46b" stroke-width="2.5"'); }).join('');
  if (!pending.length) top += (lessonNow()?.at || []).map(t => { const [x, y] = holeXY(t); return C(x, y, 11, 'none', 'stroke="#ffd60a" stroke-width="3"'); }).join('');
  if (burnt !== null) { const p = partById(burnt); if (p) { const [x, y] = termXY(pinsOf(p)[0]); top += `<g class="smoke">${[0, .5, 1].map((dl, i) => `<circle cx="${x + i * 7}" cy="${y}" r="${9 + i * 2}" fill="#777" style="animation-delay:${dl}s"/>`).join('')}</g>`; } }
  const lit = sel?.term ?? (sel?.wire !== undefined ? DB.cur.wires[sel.wire]?.[0] : null);
  if (lit) { const n = litNet(lit); top = n.holes.map(h => { const [x, y] = holeXY(h); return R(x - 4.5, y - 4.5, 9, 9, 2.5, '#19c46b', 'opacity=".75"'); }).join('') + n.pins.map(q => { const [x, y] = termXY(q.t); return C(x, y, 8, 'none', 'stroke="#19c46b" stroke-width="2.5"'); }).join('') + top; }
  if (meterOn()) {
    const at = meterKind === 'V' ? [probe] : meterKind === 'Ω' ? ohmPair : pinsOf(partById(ampPart));
    top += at.map(t => { const [x, y] = termXY(t); return C(x, y, 7, '#19c46b', 'stroke="#fff" stroke-width="2"'); }).join('');
  }
  [...layers, [top]].forEach((list, i) => drawLayer(g.children[i], list));
  const m = $('#meter'); if (m) { m.hidden = !meterOn(); if (!m.hidden) { m.querySelector('small').textContent = METER[meterKind]; m.querySelector('strong').textContent = meterText(); } }
  const state = $('#saved'); if (state) state.textContent = saveState();
  const pw = $('#pw'); if (pw) { const t = capWords(powerText()); if (pw.textContent !== t) { pw.textContent = t; pw.className = powered && sim?.shaky && !DB.noshaky ? 'warn' : ''; } }
  const card = $('#cur'); if (card && sel?.part !== undefined) { const i = live(sel.part); card.textContent = i?.i !== undefined ? si(Math.abs(i.i), 'A') : ''; }
}
function setView() {
  const s = $('#stage'); if (!s) return; const h = view.w * s.clientHeight / s.clientWidth;
  s.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${h}`);
}
// what a wire end is called, so you can see which pin your tap picked
function pinName(t) { if (t[0] !== 'm') return holeName(t); const [id, k] = t.slice(1).split('.').map(Number), d = BYID[partById(id).part]; return `${d.name.split(' ')[0]} ${d.pins[k]}`; }
function hint() {
  if (guide !== null) { const st = buildSteps(); return `<button data-guide="-1">‹</button><span style="white-space:normal">${guide + 1}/${st.length} · ${esc(st[guide].text)}</span><button data-guide="1">›</button><button data-cancel>✕</button>`; }
  if (mode?.place) { const d = BYID[mode.place], turned = mode.id !== undefined && partById(mode.id)?.turn; const t = turned && d.shape === 'row' ? `Tap the hole for the top leg (${[...d.pins].reverse().join(' ')})` : turned && d.shape === 'dip' ? 'Tap the top row (turned: pin 1 is bottom right)' : d.shape === 'two' ? (pending.length ? `Tap the hole for leg ${d.pins[1]}` : `Tap the hole for leg ${d.pins[0]}`) : d.shape === 'row' ? `Tap the hole for the first leg (${d.pins.join(' ')})` : d.shape === 'dip' ? 'Tap the row where pin 1 goes' : 'Tap where to put it'; return `<span>${esc(t)}</span><button data-cancel>✕</button>`; }
  if (mode === 'wire') return `<span>${pending.length ? 'From ' + esc(pinName(pending[0])) + ' · tap the other end' : 'Tap where the wire starts'}</span><button data-cancel>Done</button>`;
  if (mode === 'meter') return `<div class="bar">${Object.keys(METER).map(k => `<button data-meter="${k}" class="${meterKind === k ? 'on' : ''}">${k}</button>`).join('')}<button data-cancel>Done</button></div><span>${meterKind === 'V' ? 'Tap any hole or pin to measure it' : meterKind === 'A' ? 'Tap a part to read its current' : ohmPair.length === 1 ? 'Now tap the second point' : 'Power off, then tap two points'}</span>`;
  return '';
}
const ico = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
function benchHTML() {
  return `<svg id="stage" xmlns="http://www.w3.org/2000/svg"><g>${boardsSVG()}</g><g id="dyn"><g></g><g></g><g></g><g></g></g></svg>
  <div id="top" class="blur"><span class="grow" data-rename><b>${esc(DB.cur.name)}</b><small class="${powered ? 'good' : ''}"><span id="pw">${powerText()}</span> · <span id="saved">${saveState()}</span></small></span><button data-save>Save</button><button data-check>Check</button><button class="primary" data-add>+ Part</button></div>
  ${lesson && guide === null ? '<div id="lesson" class="blur"></div>' : ''}
  <div id="meter" class="blur" hidden><small>METER</small><strong></strong><small class="dim" data-unprobe>tap to remove</small></div>
  ${sel ? selCard() : hint() ? `<div id="hint" class="blur${mode === 'meter' ? ' meter' : ''}">${hint()}</div>` : ''}
  <div id="dock" class="blur"><button data-mode="wire" class="${mode === 'wire' ? 'on' : ''}">${ico('M5 19C5 9 19 15 19 5M3 19h4M17 5h4')}Wire</button><button data-mode="meter" class="${mode === 'meter' ? 'on' : ''}">${ico('M4 16a8 8 0 0 1 16 0M12 16l4-5M4 19h16')}Meter</button><button data-power class="${powered ? 'live' : ''}">${ico('M12 3v9M7 6.5a8 8 0 1 0 10 0')}Power</button><button data-clear>${ico('M4 20h16M6 16l8-11 5 4-6 7H9z')}Clear</button><button data-wipe>${ico('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13')}Delete</button><button data-undo>${ico('M9 6L4 11l5 5M4 11h10a6 6 0 0 1 0 12')}Undo</button><button data-fit>${ico('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5')}Fit</button></div>`;
}
// the pretend readings of a sensor, for the block programs
const altNow = p => { const r = SENSORS[p.part].reads.alt; return r?.from ? `Altitude from this pressure, in metres: ${reading(p.part, p.state, 'alt')}` : ''; };
function readRows(p) {
  const at = (k, r, type) => `type="${type}" data-read="${k}" min="${r.min}" max="${r.max}" step="${r.step}" value="${reading(p.part, p.state, k)}" aria-label="${r.name}"`;
  return '<small style="display:block">Pretend readings for your ESP32 program:</small>' + Object.entries(SENSORS[p.part].reads).map(([k, r]) => r.from ? '' : r.yes ? `<div class="bar read"><span>${r.name}</span><button data-readyes="${k}" class="${reading(p.part, p.state, k) ? 'on' : ''}">${reading(p.part, p.state, k) ? 'Yes' : 'No'}</button></div>`
    : `<div class="bar read"><span>${r.name}</span><input ${at(k, r, 'range')}><input ${at(k, r, 'number')}><i>${r.unit}</i></div>`).join('') + `<small id="alt">${altNow(p)}</small>`;
}
function selCard() {
  if (sel.term) if (sel.part === undefined) {
    const n = litNet(sel.term), t = sel.term, row = /^([a-j])(\d+)$/.exec(t);
    const board = t[0] !== 'm' && boards() > 1 ? `, board ${boardOf(+/\d+$/.exec(t)[0])}` : '';
    const name = row ? `Row ${rowOn(+row[2])}, ${row[1] < 'f' ? 'left' : 'right'} side${board}` : /^[LR]/.test(t) ? `${t[0] === 'L' ? 'Left' : 'Right'} ${t[1]} rail${board}` : pinName(t);
    return `<div id="hint" class="blur" style="white-space:normal;width:96%"><span class="grow" style="flex:1"><b>${esc(name)}</b><br><small>${n.pins.length ? 'Joined to: ' + esc(n.pins.map(q => q.name).join(', ')) : 'Nothing else on it yet. Green shows what is joined.'}</small></span><button data-cancel>✕</button></div>`;
  }
  if (sel.wire !== undefined) return `<div id="hint" class="blur"><span>Wire</span><button data-paint>Colour</button><button class="danger" data-del>Delete</button><button data-cancel>✕</button></div>`;
  const p = partById(sel.part); if (!p) { sel = null; return ''; } const d = BYID[p.part];
  let body = '';
  if (d.edit) body += `<div class="bar"><input data-value value="${esc(si(p.state.value ?? d.p[d.edit === 'volt' ? 'v' : d.edit === 'ohm' ? 'ohm' : d.edit === 'farad' ? 'f' : 'h'], '').replace(' ', ''))}" style="width:130px"><span>${UNIT[d.edit]}</span><small>type 4.7k, 100n …</small></div>`;
  if (d.slide) body += live(p.id)?.deg !== undefined ? '<small>The program turns this servo now.</small>' : `<div class="bar"><span>${d.slide}</span><input type="range" class="grow" min="0" max="100" value="${p.state.x ?? 50}" data-x style="flex:1"></div>`;
  if (SENSORS[d.name]) body += readRows(p);
  if (d.toggle) body += `<div class="bar"><button data-toggle class="${p.state.on ? 'on' : ''}">${d.toggle}: ${p.state.on ? 'on' : 'off'}</button></div>`;
  if (canProgram(d)) body += `<div class="bar"><button class="primary" data-prog="${p.id}">${p.state.prog ? `Program: ${progCount(p.state.prog)} blocks` : 'Make a program'}</button></div><small>Or set one pin by hand:</small>`;
  if (d.kind === 'mcu') body += `<div class="bar"><select data-pin class="grow" style="flex:1">${d.pins.filter(x => !/^(GND|3V3|5V|VIN|VBUS)/.test(x)).map(x => `<option ${x === mode?.pin ? 'selected' : ''}>${x}</option>`).join('')}</select>${['high', 'low', 'blink', ''].map(v => `<button data-state="${v}">${v || 'free'}</button>`).join('')}</div><small>${canProgram(d) ? 'Simplified: it runs the blocks you put together here, not Arduino code. The program wins over pins set by hand.' : 'Simplified: the board does not run code. You set what each pin does.'}</small>`;
  return `<div id="hint" class="blur" style="display:block;white-space:normal;width:96%;max-height:45%;overflow:auto"><div class="bar" style="margin:0"><b class="grow">${esc(tagOf(p))}</b><span id="cur" class="good"></span><button data-cancel>✕</button></div><small>${d.full ? 'Full circuit maths' : 'Simplified behaviour'}${d.check ? ' · check leg order on your part' : ''}${d.note ? ' · ' + esc(d.note) : ''}</small>${body}<div class="bar" style="margin-bottom:0"><button data-move>Move</button>${d.shape !== 'mod' || p.seat ? '<button data-turn>Turn</button>' : ''}<button data-info="${esc(d.name)}">Pins</button><button class="danger" data-del>Delete</button></div></div>`;
}
function place(term, x, y) {
  const d = BYID[mode.place], moving = mode.id !== undefined && partById(mode.id); let pins = null;
  if (d.shape === 'mod') { snap(); const p = { id: DB.cur.seq++, part: d.name, x: 0, y: 0, state: {} }, [dx, dy] = pinMiddle(p); p.x = Math.round(specOf(d) ? x - dx : x - 60); p.y = Math.round(specOf(d) ? y - dy : y - 14); if (WAS[p.part]) p.pinsOk = true; DB.cur.parts.push(p); plugIn(p, x, y); }
  else {
    if (!term || term[0] === 'm') return toast('Tap a hole on the board.');
    const m = /^(\D+)(\d+)$/.exec(term), col = m[1], r = +m[2];
    if (d.shape === 'two') { if (!pending.length) { pending = [term]; return render(); } if (pending[0] === term) return; pins = [pending[0], term]; }
    else if (d.shape === 'row') { if (rowOn(r) + 2 > ROWS) return toast('Not enough rows below. Tap higher.'); pins = [0, 1, 2].map(k => col + (r + k)); }
    else { const n = d.pins.length / 2; if (rowOn(r) + n - 1 > ROWS) return toast('Not enough rows below. Tap higher.'); pins = d.pins.map((_, k) => k < n ? 'e' + (r + k) : 'f' + (r + 2 * n - 1 - k)); }
    snap(); moving ? moving.pins = moving.turn ? turnPins(d, pins) : pins : DB.cur.parts.push({ id: DB.cur.seq++, part: d.name, pins, state: {} });
  }
  mode = null; pending = []; burnt = null; changed(); render();
}
function nearest(x, y, scale) {
  const reach = Math.max(11, 22 / scale), far = t => { const [a, b] = termXY(t); return Math.hypot(a - x, b - y); };
  const best = list => list.reduce((m, t) => far(t) < m[1] ? [t, far(t)] : m, [null, Infinity]);
  // on top of a part, the holes under it are hidden: only its own pins count
  const over = inMod(x, y); if (over) { const [t, d] = best(pinsOf(over)); return d < reach * 1.4 ? t : null; }
  const b = boardNear(x, y), [ox, oy] = boardXY(b), c = Object.entries(COLX).reduce((m, e) => Math.abs(e[1] * G + ox - x) < Math.abs(m[1] * G + ox - x) ? e : m), r = (b - 1) * ROWS + Math.min(ROWS, Math.max(1, Math.round((y - oy) / G)));
  const [hole, dh] = best([c[0] + r]), [pin, dp] = best(DB.cur.parts.filter(p => BYID[p.part].shape === 'mod').flatMap(pinsOf));
  // a pin is what you aim at when both are close
  return dp < reach && dp * .6 <= dh ? pin : dh < reach ? hole : null;
}
const inMod = (x, y) => [...DB.cur.parts].reverse().find(p => { if (BYID[p.part].shape !== 'mod') return false; const b = modBox(p); return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; });
function segDist(x, y, [x1, y1], [x2, y2]) { const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - x1 - t * dx, y - y1 - t * dy); }
function partAt(x, y) {
  let best = null, bd = 13;
  for (const p of DB.cur.parts) {
    const d = BYID[p.part]; if (d.shape === 'mod') continue; const pts = p.pins.map(holeXY), top = Math.min(...pts.map(q => q[1])), left = Math.min(...pts.map(q => q[0]));
    let dist = d.shape === 'two' ? segDist(x, y, pts[0], pts[1]) : d.shape === 'row' ? Math.hypot(x - pts[1][0] - 25, y - pts[1][1]) - 14 : (x > left && x < left + 3 * G && y > top - 10 && y < top + (d.pins.length / 2 - 1) * G + 10) ? 0 : 99;
    if (dist < bd) { bd = dist; best = p; }
  }
  return best;
}
function wireAt(x, y) {
  const probePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (let i = DB.cur.wires.length - 1; i >= 0; i--) { probePath.setAttribute('d', wirePath(DB.cur.wires[i])); const len = probePath.getTotalLength(); for (let s = 0; s <= len; s += 5) { const q = probePath.getPointAtLength(s); if (Math.hypot(q.x - x, q.y - y) < 8) return i; } }
  return -1;
}
function tap(x, y, scale) {
  const term = nearest(x, y, scale);
  if (guide !== null) return;
  if (mode?.place) return place(term, x, y);
  if (mode === 'wire') { if (!term) return; if (!pending.length) pending = [term]; else { if (netName(real(pending[0])) !== netName(real(term))) { snap(); DB.cur.wires.push([pending[0], term]); burnt = null; } else toast('Those two points are already joined.'); pending = []; changed(); } return render(); }
  if (mode === 'meter') {
    if (meterKind === 'A') { const q = partAt(x, y) || inMod(x, y); if (q) ampPart = q.id; return drawLive(); }
    if (!term) return;
    if (meterKind === 'Ω') { ohmPair = ohmPair.length === 1 ? [ohmPair[0], term] : [term]; return render(); }
    probe = term; trace = []; return drawLive();
  }
  const m = inMod(x, y), p = partAt(x, y) || m, w = p ? -1 : wireAt(x, y);
  if (p) { sel = { part: p.id }; const d = BYID[p.part]; if (d.kind === 'mcu' && term && term[0] === 'm') mode = { pin: d.pins[+term.split('.')[1]] }; if (d.kind === 'switch' && d.p.mom !== undefined && powered) { p.state.on = !p.state.on; changed(); } }
  else sel = w >= 0 ? { wire: w } : term && !(sel?.term && litNet(sel.term).holes.includes(term)) ? { term } : null;
  // a tap on one of the part's own legs also lights up what that leg is joined to
  if (p && term && pinsOf(p).map(real).includes(real(term))) sel.term = term;
  render();
}
function gestures(svg) {
  const pts = new Map(); let start = null, moved = false, drag = null, last = null;
  const drop = () => { if (drag && moved) { const [dx, dy] = pinMiddle(drag.p); plugIn(drag.p, drag.p.x + dx, drag.p.y + dy); changed(); render(); } drag = null; };
  const toBoard = (cx, cy) => { const r = svg.getBoundingClientRect(), k = view.w / r.width; return [view.x + (cx - r.left) * k, view.y + (cy - r.top) * k, 1 / k]; };
  svg.onpointerdown = e => {
    svg.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) { start = [e.clientX, e.clientY]; moved = false; const [x, y] = toBoard(...start); const m = !mode && !partAt(x, y) && inMod(x, y); drag = m ? { p: m, dx: x - m.x, dy: y - m.y } : null; last = start; }
    else { drop(); moved = true; }
  };
  svg.onpointermove = e => {
    if (!pts.has(e.pointerId)) return; const before = [...pts.values()]; pts.set(e.pointerId, [e.clientX, e.clientY]); const after = [...pts.values()];
    if (pts.size >= 2) {                                   // pinch: keep the point between the fingers still
      const mid = a => [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], far = a => Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
      const [ax, ay] = toBoard(...mid(before)); view.w = Math.min(boards() > 1 ? 3200 : 1600, Math.max(150, view.w * far(before) / (far(after) || 1)));
      const [bx, by] = toBoard(...mid(after)); view.x += ax - bx; view.y += ay - by; return setView();
    }
    if (!moved && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 9) return;
    if (!moved && drag) { snap(); unplug(drag.p); const [sx, sy] = toBoard(...start); drag.dx = sx - drag.p.x; drag.dy = sy - drag.p.y; } moved = true;
    const [ax, ay] = toBoard(...last), [bx, by] = toBoard(e.clientX, e.clientY); last = [e.clientX, e.clientY];
    if (drag) { drag.p.x = Math.round(bx - drag.dx); drag.p.y = Math.round(by - drag.dy); drawLive(); }
    else { view.x += ax - bx; view.y += ay - by; setView(); }
  };
  svg.onpointerup = svg.onpointercancel = e => {
    const single = pts.size === 1; pts.delete(e.pointerId);
    if (pts.size === 1) last = [...pts.values()][0];
    if (!single) return;
    if (drag && moved) drop(); else if (!moved && e.type === 'pointerup') tap(...toBoard(e.clientX, e.clientY));
    drag = null;
  };
}
function buildSteps() {
  const where = t => t[0] === 'm' ? (() => { const [id, k] = t.slice(1).split('.').map(Number), p = partById(id); return `${tagOf(p)} ${BYID[p.part].pins[k]}`; })() : holeName(t);
  const kinds = wireKinds(circuit());
  return [...DB.cur.parts.map(p => { const d = BYID[p.part]; const v = p.state.value ? si(p.state.value, UNIT[d.edit] || '') + ' ' : ''; return { part: p.id, pins: pinsOf(p), text: d.shape === 'mod' ? (holesOf(p) ? `Push the ${tagOf(p)} into the board: ${d.pins[0]} in ${holeName(holesOf(p)[0])}, ${d.pins.at(-1)} in ${holeName(holesOf(p).at(-1))}` : `Take the ${tagOf(p)}`) : `${v}${d.name}: ${d.shape === 'dip' ? 'pin 1 at ' + holeName(p.pins[0]) : d.pins[0] === 'a' ? p.pins.map(holeName).join(' and ') : p.pins.map((h, k) => ({ A: '+ leg', K: '− leg' }[d.pins[k]] || d.pins[k]) + ' ' + holeName(h)).join(', ')}` }; }),
    ...DB.cur.wires.map((w, i) => ({ wire: i, pins: w, text: `${colourName(wireColour(w, kinds[i]))} wire: ${where(w[0])} → ${where(w[1])}` }))];
}
// the area everything takes up. rows: how much of a single board to show at least
function bounds(rows) {
  let x0 = -20, y0 = -20, x1 = 17 * G + 20, y1 = rows * G;
  for (let b = 2; b <= boards(); b++) { const [x, y] = boardXY(b); x1 = Math.max(x1, x + 17 * G + 20); y1 = Math.max(y1, y + (ROWS + 1) * G); y0 = -40; }
  DB.cur.parts.forEach(p => { if (BYID[p.part].shape === 'mod') { const b = modBox(p); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); } else p.pins.forEach(t => y1 = Math.max(y1, holeXY(t)[1] + G)); });
  DB.cur.wires.forEach(w => w.forEach(t => y1 = Math.max(y1, termXY(t)[1] + G)));
  return { x0, y0, x1, y1 };
}
function fit() {
  const { x0, y0, x1, y1: low } = bounds(20), bar = $('#lesson'), head = bar ? bar.offsetTop + bar.offsetHeight + 8 : 74;
  const y1 = Math.max(low, ...(lesson ? LESSONS[lesson.i].steps.flatMap(s => s.at).map(t => holeXY(t)[1] + G) : []));
  const el = $('#stage'), W = el?.clientWidth || innerWidth, H = el?.clientHeight || innerHeight - 84, free = H - head - (lesson ? 130 : 76);   // in a lesson no hole may hide behind the message above the buttons
  const k = Math.min(W / (x1 - x0 + 20), free / (y1 - y0));          // screen pixels per board unit
  view = { x: (x0 + x1) / 2 - W / k / 2, y: y0 - head / k, w: W / k };
  setView();
}
