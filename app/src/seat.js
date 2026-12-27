/* ---------- plugging boards and modules into the breadboard. No screen code. ---------- */
const G = 20, ROWS = 40, COLX = { 'L+': 0, 'L-': 1, a: 3, b: 4, c: 5, d: 6, e: 7, f: 10, g: 11, h: 12, i: 13, j: 14, 'R+': 16, 'R-': 17 };
const STRIP = 'abcdefghij';
/* Up to six breadboards. Rows are counted straight on: 1 to 40 is board 1, 41 to 80 is board 2. People only ever see 1 to 40. */
const MAX_BOARDS = 6, boardOf = r => Math.ceil(r / ROWS), rowOn = r => (r - 1) % ROWS + 1;
// where each board lies: two side by side, then downwards. The gap between them leaves room for loose parts.
const boardXY = b => { const [x, y] = [[0, 0], [0, 1], [1, 0], [1, 1], [0, 2], [1, 2]][b - 1]; return [x * 620, y * 880]; };
const holeXY = t => { const m = /^(\D+)(\d+)$/.exec(t), r = +m[2], [x, y] = boardXY(boardOf(r)); return [x + COLX[m[1]] * G, y + rowOn(r) * G]; };
// boards with two pin rows that really fit a breadboard, and how far apart the rows are (in 0.1 inch)
const BOARD_SPAN = [[/^(ESP32 DevKit|NodeMCU|Wemos D1 mini)/, 9], [/^(ESP32-S3 DevKitC|ESP32-C6 DevKit|ESP32-H2 DevKit|ESP32-C3 DevKit|STM32 (Blue|Black) Pill)/, 9], [/^Raspberry Pi Pico/, 7],
  [/^(Arduino (Nano|Micro)|Pro (Mini|Micro)|LGT8F328P Nano|Teensy (4\.0|LC))/, 6]];
/* How a part plugs in: which printed position (and side) each bench pin has. null = it does not plug in. */
function seatSpec(d, layout) {
  if (d.shape !== 'mod') return null;
  let span = 0, rows;
  if (d.kind === 'mcu') {
    const hit = BOARD_SPAN.find(b => b[0].test(d.name)); if (!hit) return null;
    span = hit[1]; rows = [layout.bottom, layout.top];          // antenna end up: the bottom row is on the left
  } else {
    if (d.kind !== 'module' || !['sensors', 'displays', 'radio', 'gps'].includes(d.cat) || /relay|nRF24|camera|OV7670|CAM\b|strip|matrix|ring/i.test(d.name)) return null;
    rows = [layout.top.length ? layout.top : layout.bottom];
  }
  const aka = layout.aka || {}, used = new Set(), plain = s => String(s).replace(/^GND\d$/, 'GND');
  const find = name => { for (const want of [name, aka[name], plain(name)]) for (let s = 0; s < rows.length; s++) { const i = rows[s].findIndex((x, i) => plain(x) === want && !used.has(s + ':' + i)); if (i >= 0) { used.add(s + ':' + i); return [s, i]; } } return null; };
  let at = d.pins.map(find);
  if (at.some(x => !x)) {   // the printed names differ from the bench names: keep the bench order
    const half = span ? Math.ceil(d.pins.length / 2) : d.pins.length;
    rows = span ? [d.pins.slice(0, half), d.pins.slice(half)] : [[...d.pins]]; at = d.pins.map((_, k) => k < half ? [0, k] : [1, k - half]);
  }
  const n = Math.max(...rows.map(r => r.length));
  return n > 24 ? null : { span, rows, at, n };
}
/* the same part turned half way round: the first pin goes where the last one was */
function turnedSpec(sp) {
  const rows = sp.rows.map(() => []), at = ([s, i]) => [sp.span ? 1 - s : 0, sp.n - 1 - i];
  sp.rows.forEach((row, s) => row.forEach((x, i) => { const [t, j] = at([s, i]); rows[t][j] = x; }));
  return { ...sp, rows, at: sp.at.map(at) };
}
const turnPins = (d, pins) => d.shape === 'dip' ? [...pins.slice(pins.length / 2), ...pins.slice(0, pins.length / 2)] : [...pins].reverse();
const colAt = x => STRIP.split('').find(c => COLX[c] === x);
/* seat = {c: left column, r: first row}. The holes, in bench pin order, or null if it cannot be there. */
function seatHoles(spec, seat) {
  if (!spec || !seat || !(seat.c in COLX) || !STRIP.includes(seat.c) || !Number.isInteger(seat.r) || seat.r < 1 || seat.r > ROWS * MAX_BOARDS || rowOn(seat.r) + spec.n - 1 > ROWS) return null;
  let right = null;
  if (spec.span) { right = colAt(COLX[seat.c] + spec.span); if (!right || COLX[seat.c] > 7 || COLX[right] < 10) return null; }
  return spec.at.map(([side, i]) => (side ? right : seat.c) + (seat.r + i));
}
// the columns and rows the body hides, so two parts are never put on top of each other
function seatArea(spec, seat) {
  const x = COLX[seat.c], [x0, x1] = spec.span ? [x, x + spec.span] : x <= 7 ? [0, x] : [x, 17];
  return { x0, x1, y0: seat.r, y1: seat.r + spec.n - 1 };
}
const overlaps = (a, b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
/* Nearest free place on board b to the point (x, y) the middle of the pins was dropped on (measured from that board), or null.
   taken: holes already in use. areas: seatArea() of the parts already plugged in. */
function findSeat(spec, x, y, taken, areas, b = 1) {
  if (x < COLX.a * G - 20 || x > COLX.j * G + 20 || y < 0 || y > ROWS * G + 20) return null;
  const left = x / G - spec.span / 2, row = Math.round(y / G - (spec.n - 1) / 2);
  const first = Math.min(ROWS - spec.n + 1, Math.max(1, row)), tries = [];
  for (const c of STRIP) for (let dr = -12; dr <= 12; dr++) if (first + dr >= 1 && first + dr <= ROWS) tries.push([Math.abs(dr) * 2 + Math.abs(COLX[c] - left), { c, r: (b - 1) * ROWS + first + dr }]);
  tries.sort((a, b) => a[0] - b[0]);
  for (const [, seat] of tries) { const h = seatHoles(spec, seat); if (h && !h.some(t => taken.has(t)) && !areas.some(a => overlaps(a, seatArea(spec, seat)))) return seat; }
  return null;
}
if (typeof module !== 'undefined') module.exports = { G, ROWS, COLX, MAX_BOARDS, boardOf, rowOn, boardXY, holeXY, seatSpec, turnedSpec, turnPins, seatHoles, seatArea, findSeat };
