// Logic chips, op-amps and timers on the breadboard. `pins` lists pin 1 to the last pin, as in the datasheet. '-' = not connected.
(() => {
const chip = (cat, names, kind, pinout, p, extra) => { for (const n of names.split(',')) add(cat, n.trim(), kind, words(pinout), p, 'dip', extra); };
// a logic chip in several families: each is its own part number
const fam = (nums, pinout, f, families = 'HC LS HCT', extra) => {
  for (const n of nums.split(' ')) for (const F of families.split(' ')) chip('logic', `74${F}${n}`, 'logic', pinout, { f, vmax: /^(LS|S|ALS|F)$/.test(F) ? 5.5 : F === 'LVC' ? 3.6 : 6, ttl: !/^(HC|AC|LVC)$/.test(F) }, extra);
};
const FAMS = 'HC LS HCT AC ACT ALS F';
const gates = (list, fn) => i => { const o = {}; for (const [y, ...ins] of list) o[y] = +fn(ins.map(i)); return o; };
const and = v => v.every(x => x), nand = v => !and(v), or = v => v.some(x => x), nor = v => !or(v), xor = v => v.reduce((a, b) => a ^ b, 0), xnor = v => !xor(v), not = v => !v[0], buf = v => !!v[0];
const QUAD = [['1Y', '1A', '1B'], ['2Y', '2A', '2B'], ['3Y', '3A', '3B'], ['4Y', '4A', '4B']];
const Q = '1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC';
fam('00', Q, gates(QUAD, nand), FAMS); fam('08', Q, gates(QUAD, and), FAMS); fam('32', Q, gates(QUAD, or), FAMS); fam('86', Q, gates(QUAD, xor), FAMS);
fam('132', Q, gates(QUAD, nand)); fam('03', Q, gates(QUAD, nand), 'HC LS'); fam('09', Q, gates(QUAD, and), 'HC LS');
fam('02', '1Y 1A 1B 2Y 2A 2B GND 3A 3B 3Y 4A 4B 4Y VCC', gates(QUAD, nor), FAMS);
const HEX = [1, 2, 3, 4, 5, 6].map(k => [k + 'Y', k + 'A']), H = '1A 1Y 2A 2Y 3A 3Y GND 4Y 4A 5Y 5A 6Y 6A VCC';
fam('04', H, gates(HEX, not), FAMS); fam('14', H, gates(HEX, not), FAMS); fam('05', H, gates(HEX, not), 'HC LS'); fam('07', H, gates(HEX, buf), 'HC LS'); fam('06', H, gates(HEX, not), 'LS');
const T3 = [['1Y', '1A', '1B', '1C'], ['2Y', '2A', '2B', '2C'], ['3Y', '3A', '3B', '3C']], P3 = '1A 1B 2A 2B 2C 2Y GND 3Y 3A 3B 3C 1Y 1C VCC';
fam('10', P3, gates(T3, nand)); fam('11', P3, gates(T3, and)); fam('27', P3, gates(T3, nor));
const D4 = [['1Y', '1A', '1B', '1C', '1D'], ['2Y', '2A', '2B', '2C', '2D']], P4 = '1A 1B - 1C 1D 1Y GND 2Y 2A 2B - 2C 2D VCC';
fam('20', P4, gates(D4, nand)); fam('21', P4, gates(D4, and));
fam('30', 'A B C D E F GND Y - - G H - VCC', gates([['Y', ...'ABCDEFGH']], nand));
// flip-flops with active-low set and clear
const rise = (m, k, v) => { const r = v && !m[k]; m[k] = v; return r; };
fam('74', '1CLR 1D 1CLK 1PRE 1Q 1NQ GND 2NQ 2Q 2PRE 2CLK 2D 2CLR VCC', (i, m) => { const o = {}; for (const k of ['1', '2']) { const c = rise(m, 'c' + k, i(k + 'CLK')); if (!i(k + 'CLR')) m['q' + k] = 0; else if (!i(k + 'PRE')) m['q' + k] = 1; else if (c) m['q' + k] = i(k + 'D'); o[k + 'Q'] = m['q' + k] || 0; o[k + 'NQ'] = +!m['q' + k]; } return o; }, FAMS);
// shift registers
fam('595', 'QB QC QD QE QF QG QH GND QH2 MR SHCP STCP OE DS QA VCC', (i, m) => { const c = rise(m, 'c', i('SHCP')), l = rise(m, 'l', i('STCP')); if (!i('MR')) m.s = 0; else if (c) m.s = (((m.s || 0) << 1) | i('DS')) & 255; if (l) m.r = m.s || 0; const o = {}; 'ABCDEFGH'.split('').forEach((x, k) => o['Q' + x] = i('OE') ? null : ((m.r || 0) >> k) & 1); o.QH2 = ((m.s || 0) >> 7) & 1; return o; }, 'HC HCT');
fam('164', 'A B QA QB QC QD GND CLK CLR QE QF QG QH VCC', (i, m) => { const c = rise(m, 'c', i('CLK')); if (!i('CLR')) m.s = 0; else if (c) m.s = (((m.s || 0) << 1) | (i('A') & i('B'))) & 255; const o = {}; 'ABCDEFGH'.split('').forEach((x, k) => o['Q' + x] = ((m.s || 0) >> k) & 1); return o; });
fam('165', 'PL CP D4 D5 D6 D7 NQ7 GND Q7 DS D0 D1 D2 D3 CE VCC', (i, m) => { const c = rise(m, 'c', i('CP') | i('CE')); if (!i('PL')) m.s = [0, 1, 2, 3, 4, 5, 6, 7].reduce((a, k) => a | i('D' + k) << k, 0); else if (c) m.s = (((m.s || 0) << 1) | i('DS')) & 255; const q = ((m.s || 0) >> 7) & 1; return { Q7: q, NQ7: q ^ 1 }; });
// decoders
fam('138', 'A B C G2A G2B G1 Y7 GND Y6 Y5 Y4 Y3 Y2 Y1 Y0 VCC', i => { const on = i('G1') && !i('G2A') && !i('G2B'), v = i('A') + 2 * i('B') + 4 * i('C'), o = {}; for (let k = 0; k < 8; k++) o['Y' + k] = +!(on && v === k); return o; }, FAMS);
fam('139', '1G 1A 1B 1Y0 1Y1 1Y2 1Y3 GND 2Y3 2Y2 2Y1 2Y0 2B 2A 2G VCC', i => { const o = {}; for (const u of ['1', '2']) for (let k = 0; k < 4; k++) o[u + 'Y' + k] = +!(!i(u + 'G') && i(u + 'A') + 2 * i(u + 'B') === k); return o; });
const SEVEN = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0, 0, 0, 0, 0, 0];
const bcd = i => i('A') + 2 * i('B') + 4 * i('C') + 8 * i('D'), segs = (v, inv) => Object.fromEntries('abcdefg'.split('').map((s, k) => [s, ((v >> k) & 1) ^ inv]));
fam('47', 'B C LT BI RBI D A GND e d c b a g f VCC', i => { const v = !i('BI') ? 0 : !i('LT') ? 127 : !i('RBI') && bcd(i) === 0 ? 0 : SEVEN[bcd(i)]; return segs(v, 1); }, 'LS', { note: 'Drives a common-anode display. Tie LT, BI and RBI high.' });
fam('48', 'B C LT BI RBI D A GND e d c b a g f VCC', i => segs(!i('BI') ? 0 : !i('LT') ? 127 : SEVEN[bcd(i)], 0), 'LS');
chip('logic', 'CD4511BE,HEF4511,MC14511', 'logic', 'B C LT BL LE D A GND e d c b a g f VCC', { vmax: 18, f: (i, m) => { if (!i('LE')) m.v = bcd(i); return segs(!i('LT') ? 127 : !i('BL') ? 0 : SEVEN[m.v || 0], 0); } });
// multiplexers
fam('157', 'S 1A 1B 1Y 2A 2B 2Y GND 3Y 3B 3A 4Y 4B 4A E VCC', i => Object.fromEntries([1, 2, 3, 4].map(k => [k + 'Y', i('E') ? 0 : i(k + (i('S') ? 'B' : 'A'))])), FAMS);
fam('151', 'D3 D2 D1 D0 Y W G GND C B A D7 D6 D5 D4 VCC', i => { const y = i('G') ? 0 : i('D' + (i('A') + 2 * i('B') + 4 * i('C'))); return { Y: y, W: y ^ 1 }; });
fam('153', '1G B 1C3 1C2 1C1 1C0 1Y GND 2Y 2C0 2C1 2C2 2C3 A 2G VCC', i => { const s = i('A') + 2 * i('B'); return { '1Y': i('1G') ? 0 : i('1C' + s), '2Y': i('2G') ? 0 : i('2C' + s) }; });
// counters and adder
const bits = (v, names) => Object.fromEntries(names.map((n, k) => [n, (v >> k) & 1]));
const sync = binary => (i, m) => { const c = rise(m, 'c', i('CLK')), top = binary ? 16 : 10; if (!i('CLR')) m.v = 0; else if (c) m.v = !i('LOAD') ? bcd(i) : i('ENP') && i('ENT') ? ((m.v || 0) + 1) % top : m.v || 0; return { ...bits(m.v || 0, ['QA', 'QB', 'QC', 'QD']), RCO: +(i('ENT') && (m.v || 0) === top - 1) }; };
const CNT = 'CLR CLK A B C D ENP GND LOAD ENT QD QC QB QA RCO VCC';
fam('161', CNT, sync(true)); fam('160', CNT, sync(false), 'HC LS');
const ripple = five => (i, m) => { const a = i('CKA'), b = i('CKB'); if (m.a && !a) m.q = (m.q || 0) ^ 1; if (m.b && !b) m.h = ((m.h || 0) + 1) % five; m.a = a; m.b = b; if (i('R01') && i('R02')) m.q = m.h = 0; if (five === 5 && i('R91') && i('R92')) { m.q = 1; m.h = 4; } return { QA: m.q || 0, ...bits(m.h || 0, ['QB', 'QC', 'QD']) }; };
fam('90', 'CKB R01 R02 - VCC R91 R92 QC QB GND QD QA - CKA', ripple(5), 'LS HC'); fam('93', 'CKB R01 R02 - VCC - - QC QB GND QD QA - CKA', ripple(8), 'LS HC');
fam('283', 'S2 B2 A2 S1 A1 B1 C0 GND C4 S4 B4 A4 S3 A3 B3 VCC', i => { const n = p => [1, 2, 3, 4].reduce((a, k) => a + (i(p + k) << (k - 1)), 0), s = n('A') + n('B') + i('C0'); return { ...bits(s, ['S1', 'S2', 'S3', 'S4']), C4: s >> 4 }; }, 'HC LS HCT');
fam('85', 'B3 IAB IEQ IAG AG EQ AB GND B0 A0 B1 A1 A2 B2 A3 VCC', i => { const n = p => [0, 1, 2, 3].reduce((a, k) => a + (i(p + k) << k), 0), a = n('A'), b = n('B'); return { AG: +(a > b || a === b && i('IAG') && !i('IEQ')), EQ: +(a === b && i('IEQ')), AB: +(a < b || a === b && i('IAB') && !i('IEQ')) }; }, 'HC LS', { note: 'AB means A<B, AG means A>B.' });
// buffers
fam('125', '1OE 1A 1Y 2OE 2A 2Y GND 3Y 3A 3OE 4Y 4A 4OE VCC', i => Object.fromEntries([1, 2, 3, 4].map(k => [k + 'Y', i(k + 'OE') ? null : i(k + 'A')])));
fam('126', '1OE 1A 1Y 2OE 2A 2Y GND 3Y 3A 3OE 4Y 4A 4OE VCC', i => Object.fromEntries([1, 2, 3, 4].map(k => [k + 'Y', i(k + 'OE') ? i(k + 'A') : null])));
const oct = (inv) => i => { const o = {}; for (const u of ['1', '2']) for (let k = 1; k <= 4; k++) o[u + 'Y' + k] = i(u + 'G') ? null : i(u + 'A' + k) ^ inv; return o; };
const P240 = '1G 1A1 2Y4 1A2 2Y3 1A3 2Y2 1A4 2Y1 GND 2A1 1Y4 2A2 1Y3 2A3 1Y2 2A4 1Y1 2G VCC';
fam('240', P240, oct(1), 'HC LS HCT'); fam('244', P240, oct(0), FAMS);
const D8 = 'OE D0 D1 D2 D3 D4 D5 D6 D7 GND LE Q7 Q6 Q5 Q4 Q3 Q2 Q1 Q0 VCC';
const reg8 = edge => (i, m) => { const le = i('LE'), r = rise(m, 'c', le); if (edge ? r : le) m.v = [0, 1, 2, 3, 4, 5, 6, 7].reduce((a, k) => a | i('D' + k) << k, 0); const o = {}; for (let k = 0; k < 8; k++) o['Q' + k] = i('OE') ? null : ((m.v || 0) >> k) & 1; return o; };
fam('573', D8, reg8(false), 'HC HCT LS AC'); fam('574', D8, reg8(true), 'HC HCT LS AC');
// 4000 series: each maker's part is its own part
const cmos = (stems, pinout, f, extra) => { for (const s of stems.split(' ')) chip('logic', `CD${s}BE,HEF${s},MC1${s}`, 'logic', pinout, { f, vmax: 18 }, extra); };
const C4 = [['J', 'A', 'B'], ['K', 'C', 'D'], ['L', 'E', 'F'], ['M', 'G', 'H']], PC = 'A B J K C D GND E F L M G H VCC';
cmos('4001', PC, gates(C4, nor)); cmos('4011', PC, gates(C4, nand)); cmos('4071', PC, gates(C4, or)); cmos('4081', PC, gates(C4, and)); cmos('4070', PC, gates(C4, xor)); cmos('4077', PC, gates(C4, xnor)); cmos('4093', PC, gates(C4, nand));
cmos('4069', H, gates(HEX, not)); cmos('40106', H, gates(HEX, not));
const HB = 'VCC 1Y 1A 2Y 2A 3Y 3A GND 4A 4Y 5A 5Y - 6A 6Y -';
cmos('4049', HB, gates(HEX, not)); cmos('4050', HB, gates(HEX, buf));
cmos('4017', 'Q5 Q1 Q0 Q2 Q6 Q7 Q3 GND Q8 Q4 Q9 CO CE CLK RST VCC', (i, m) => { const c = rise(m, 'c', i('CLK') && !i('CE')); if (i('RST')) m.v = 0; else if (c) m.v = ((m.v || 0) + 1) % 10; const o = {}; for (let k = 0; k < 10; k++) o['Q' + k] = +(k === (m.v || 0)); o.CO = +((m.v || 0) < 5); return o; });
cmos('4013', '1Q 1NQ 1CLK 1R 1D 1S GND 2S 2D 2R 2CLK 2NQ 2Q VCC', (i, m) => { const o = {}; for (const k of ['1', '2']) { const c = rise(m, 'c' + k, i(k + 'CLK')); if (i(k + 'R')) m['q' + k] = 0; else if (i(k + 'S')) m['q' + k] = 1; else if (c) m['q' + k] = i(k + 'D'); o[k + 'Q'] = m['q' + k] || 0; o[k + 'NQ'] = +!m['q' + k]; } return o; });
const counter = n => (i, m) => { const c = i('CLK'); if (m.c && !c) m.v = ((m.v || 0) + 1) % (1 << n); m.c = c; if (i('RST')) m.v = 0; const o = {}; for (let k = 1; k <= n; k++) o['Q' + k] = ((m.v || 0) >> (k - 1)) & 1; return o; };
cmos('4040', 'Q12 Q6 Q5 Q7 Q4 Q3 Q2 GND Q1 CLK RST Q9 Q8 Q10 Q11 VCC', counter(12));
cmos('4020', 'Q12 Q13 Q14 Q6 Q5 Q7 Q4 GND Q1 CLK RST Q9 Q8 Q10 Q11 VCC', counter(14));
cmos('4024', 'CLK RST Q7 Q6 Q5 Q4 GND - Q3 - Q2 Q1 - VCC', counter(7));
// op-amps
const one = 'N1 IN- IN+ V- N2 OUT V+ NC', two = 'OUT1 IN1- IN1+ V- IN2+ IN2- OUT2 V+', four = 'OUT1 IN1- IN1+ V+ IN2+ IN2- OUT2 OUT3 IN3- IN3+ V- IN4+ IN4- OUT4';
const A1 = [['IN+', 'IN-', 'OUT']], A2 = [['IN1+', 'IN1-', 'OUT1'], ['IN2+', 'IN2-', 'OUT2']], A4 = [...A2, ['IN3+', 'IN3-', 'OUT3'], ['IN4+', 'IN4-', 'OUT4']];
const op = (list, pinout, amps, vmax, rail) => chip('analog', list, 'opamp', pinout, { amps, vmax, rail });
op('LM741,UA741,LF351,LF356,LF357,OP07,OP27,OP37,TL071,TL081,NE5534,CA3130,CA3140,AD741,MC1741,OPA134,LT1001,AD711,LM308,LF411,MCP601', one, A1, 36);
op('LM358,LM258,LM158,LM2904,TL062,TL072,TL082,NE5532,RC4558,JRC4558,JRC4580,LF353,LF412,OPA2134,OPA2604,LM833,MC33078,AD712,OP275,LT1013,LM1458,MC1458', two, A2, 32);
op('MCP6002,LMV358,TLV2372,MCP602,TS912,TLC272,LMC6482,OPA2340,AD8542', two, A2, 6.5, true);
op('LM324,LM224,LM124,LM2902,TL064,TL074,TL084,LM348,MC3403,TLC274,LF347,OPA4134,OP497', four, A4, 32);
op('MCP6004,LMV324,TLC2274,LMC6484', four, A4, 6.5, true);
for (const [list, pinout, amps] of [['LM311,LM211,LM111', 'GNDO IN+ IN- V- BAL STRB OUT V+', [['IN+', 'IN-', 'OUT']]], ['LM393,LM293,LM193,LM2903', two, A2], ['LM339,LM239,LM139,LM2901', 'OUT2 OUT1 V+ IN1- IN1+ IN2- IN2+ IN3- IN3+ IN4- IN4+ V- OUT4 OUT3', A4]])
  chip('analog', list.split(',').map(x => x + ' comparator').join(','), 'opamp', pinout, { amps, vmax: 36, od: true }, { note: 'Open-collector output: it needs a pull-up resistor.' });
// timers
const t1 = ['GND', 'VCC', 'TRIG', 'THR', 'CTRL', 'RESET', 'OUT', 'DIS'];
chip('analog', 'NE555,LM555,SA555,SE555,NA555,MC1455', 'timer', 'GND TRIG OUT RESET CTRL THR DIS VCC', { units: [t1], vmax: 16 });
chip('analog', 'TLC555,ICM7555,LMC555,TS555', 'timer', 'GND TRIG OUT RESET CTRL THR DIS VCC', { units: [t1], vmax: 15 });
chip('analog', 'NE556,LM556,NA556,SA556,TLC556,ICM7556', 'timer', 'DIS1 THR1 CTRL1 RESET1 OUT1 TRIG1 GND TRIG2 OUT2 RESET2 CTRL2 THR2 DIS2 VCC', { units: [1, 2].map(k => ['GND', 'VCC', 'TRIG' + k, 'THR' + k, 'CTRL' + k, 'RESET' + k, 'OUT' + k, 'DIS' + k]), vmax: 16 });
})();
