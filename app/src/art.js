// Pictures of parts. One description per part gives both the drawing and the pin rows, so they always agree.
// Drawings are made by hand from how the common version of each part looks. checked:false = general drawing.
const ART = (() => {
const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const R = (x, y, w, h, r, f, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const C = (x, y, r, f, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const T = (x, y, s, z = 10, f = '#fff', a = 'middle', w = 600, e = '') => `<text x="${x}" y="${y}" font-size="${z}" fill="${f}" text-anchor="${a}" font-weight="${w}" ${e}>${E(s)}</text>`;
const P = (d, s = '#b9bec5', w = 3, f = 'none') => `<path d="${d}" stroke="${s}" stroke-width="${w}" fill="${f}" stroke-linecap="round" stroke-linejoin="round"/>`;
const DEFS = `<defs><linearGradient id="a-m" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f4f6f8"/><stop offset=".5" stop-color="#b4bbc3"/><stop offset="1" stop-color="#7d858e"/></linearGradient><linearGradient id="a-sh" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient><pattern id="a-mesh" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#5a6068"/><circle cx="2.5" cy="2.5" r="1.6" fill="#1c1f22"/></pattern></defs>`;
const shine = (x, y, w, h, r) => R(x, y, w, h, r, 'url(#a-sh)');
const body = (x, y, w, h, r, f, e = '') => R(x, y, w, h, r, f, e) + shine(x, y, w, h, r);

/* ---- features placed on boards ---- */
const F = {
  usb: (x, y, w = 34, h = 30) => body(x, y, w, h, 3, 'url(#a-m)', 'stroke="#6b737c"') + R(x + w - 9, y + 5, 5, h - 10, 1, '#555c64'),
  usbb: (x, y) => body(x, y, 46, 40, 2, 'url(#a-m)', 'stroke="#6b737c"') + R(x + 5, y + 9, 20, 22, 2, '#e9e9e9'),
  jack: (x, y) => body(x, y, 46, 30, 3, '#16181b') + C(x + 10, y + 15, 6, '#333'),
  chip: (x, y, w, h, t = '') => { let s = ''; for (let i = 4; i < w - 2; i += 6) s += R(x + i, y - 3, 2.5, h + 6, 0, '#c4c9cf'); return s + body(x, y, w, h, 2, '#1b1d20') + C(x + 5, y + h - 5, 1.6, '#666') + (t ? T(x + w / 2, y + h / 2 + 3, t, Math.min(10, w / t.length * 1.5), '#c9ced4') : ''); },
  can: (x, y, w, h, t = '') => body(x, y, w, h, 3, 'url(#a-m)', 'stroke="#7a828b"') + T(x + w / 2, y + h / 2 + 4, t, Math.min(12, w / (t.length || 1) * 1.5), '#2a2f35'),
  wroom: (x, y, t) => body(x, y, 104, 70, 2, '#15171a') + P(`M${x + 6} ${y + 8}h16v7h-16v7h16v7h-16v7h16v7h-16v7h16`, '#c9a449', 2.5) + F.can(x + 28, y + 5, 72, 60, t) + T(x + 64, y + 52, 'FCC ID · CE', 6.5, '#555'),
  btn: (x, y, t) => body(x, y, 17, 17, 2, 'url(#a-m)') + C(x + 8.5, y + 8.5, 4.5, '#222') + (t ? T(x + 8.5, y + 27, t, 7) : ''),
  cap: (x, y, r = 11, t = '') => C(x, y, r, 'url(#a-m)', 'stroke="#6b737c"') + P(`M${x - r * .6} ${y}h${r * 1.2}M${x} ${y - r * .6}v${r * 1.2}`, '#8a929b', 1) + T(x, y + r + 9, t, 7),
  smd: (x, y, t = '') => R(x, y, 11, 6, 1, '#8c7a5a') + R(x, y, 3, 6, 0, '#cfd3d8') + R(x + 8, y, 3, 6, 0, '#cfd3d8') + T(x + 5.5, y + 15, t, 7),
  xtal: (x, y, t = '16.000') => body(x, y, 30, 14, 7, 'url(#a-m)') + T(x + 15, y + 10, t, 7, '#333'),
  led: (x, y, c = '#ff453a', t = '') => R(x, y, 10, 6, 1, '#eee') + R(x + 3, y + 1, 4, 4, 1, c) + T(x + 5, y + 15, t, 7),
  pot: (x, y) => body(x, y, 22, 22, 2, '#1f63c9') + C(x + 11, y + 11, 6.5, '#d9b85a') + P(`M${x + 7} ${y + 11}h8M${x + 11} ${y + 7}v8`, '#6b5a26', 1.5),
  screw: (x, y, n, v) => { let s = body(x, y, v ? 26 : n * 22 + 4, v ? n * 22 + 4 : 26, 2, '#2063c4'); for (let i = 0; i < n; i++) { const cx = x + (v ? 13 : 13 + i * 22), cy = y + (v ? 13 + i * 22 : 13); s += C(cx, cy, 7, 'url(#a-m)') + P(`M${cx - 4} ${cy + 3}l8 -6`, '#555', 2); } return s; },
  relay: (x, y, t = 'SRD-05VDC-SL-C') => body(x, y, 62, 50, 2, '#1e6fd0') + T(x + 31, y + 18, 'SONGLE', 9) + T(x + 31, y + 31, t, 6.5) + T(x + 31, y + 43, '10A 250VAC', 6),
  sink: (x, y, w, h) => { let s = body(x, y, w, h, 2, '#14161a'); for (let i = 5; i < w - 3; i += 8) s += R(x + i, y + 3, 3, h - 6, 1, '#3a4047'); return s; },
  eye: (x, y, r) => C(x, y, r, 'url(#a-m)', 'stroke="#6b737c"') + C(x, y, r * .78, '#2a2e33') + C(x, y, r * .7, 'url(#a-mesh)'),
  dome: (x, y, r) => C(x, y, r, '#eceae4', 'stroke="#c8c5bc"') + [-.5, 0, .5].map(k => P(`M${x - r * .85} ${y + k * r}h${r * 1.7}M${x + k * r} ${y - r * .85}v${r * 1.7}`, '#d5d2c9', 1)).join('') + shine(x - r, y - r, 2 * r, 2 * r, r),
  mq: (x, y, r) => C(x, y, r + 5, '#b5651d') + C(x, y, r, 'url(#a-m)') + C(x, y, r * .74, 'url(#a-mesh)'),
  coil: (x, y, t) => body(x, y, 30, 30, 4, '#3a3f45') + C(x + 15, y + 15, 10, '#2a2d31') + T(x + 15, y + 19, t, 8),
  ant: (x, y, w = 40) => { let p = `M${x} ${y}`; for (let i = 0; i < 5; i++) p += `v16h${w / 10}v-16h${w / 10}`; return P(p, '#c9a449', 2.5); },
  sma: (x, y) => body(x, y, 30, 18, 1, '#d4af37') + P(`M${x + 8} ${y}v18M${x + 15} ${y}v18M${x + 22} ${y}v18`, '#9a7d1f', 2),
  patch: (x, y, s) => body(x, y, s, s, 3, '#d8cfae', 'stroke="#8d8566"') + R(x + s * .18, y + s * .18, s * .64, s * .64, 2, '#c2c7cc') + C(x + s * .56, y + s * .46, 3, '#8a9098'),
  screen: (x, y, w, h, lines, bg = '#050a12', fg = '#6fd3ff') => body(x - 6, y - 6, w + 12, h + 12, 3, '#111316') + R(x, y, w, h, 1, bg) + lines.map((l, i) => T(x + 6, y + 14 + i * 14, l, 11, fg, 'start', 600, 'font-family="monospace"')).join(''),
  usd: (x, y) => body(x, y, 40, 44, 2, 'url(#a-m)') + R(x + 6, y + 8, 28, 30, 2, '#24272b'),
  cam: (x, y) => body(x, y, 34, 34, 3, '#17181b') + C(x + 17, y + 17, 11, '#2b2f36') + C(x + 17, y + 17, 6, '#0a1830') + C(x + 14, y + 14, 2, '#8fd0ff'),
  txt: (x, y, t, z = 10, c = '#fff') => T(x, y, t, z, c),
};

/* ---- header pins along the top and bottom of a board ---- */
function header(labels, x0, x1, y, down, ink) {
  if (!labels.length) return '';
  const step = Math.min(24, (x1 - x0) / labels.length), sx = (x0 + x1) / 2 - step * (labels.length - 1) / 2, z = step < 11 ? 5.5 : step < 15 ? 6.5 : 8;
  return labels.map((l, i) => { const x = sx + i * step, turn = l.length * z * .62 > step - 4;
    return C(x, y, Math.min(5, step * .36), '#e3c56a') + C(x, y, Math.min(2, step * .15), '#4a3d18') + (turn ? T(x, y + (down ? -8 : 8), l, z, ink, down ? 'start' : 'end', 700, `transform="rotate(-90 ${x} ${y + (down ? -8 : 8)})" dy="2.5"`) : T(x, y + (down ? -9 : 15), l, z, ink, 'middle', 700)); }).join('');
}
function board(o) {
  const { x = 14, y = 20, w = 332, h = 180, color = '#14323f', ink = '#fff', top = [], bottom = [], parts = '', holes = true } = o;
  return R(x + 3, y + 5, w, h, 9, '#0007') + body(x, y, w, h, 9, color, 'stroke="#0008"') + (holes ? [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]].map(p => C(...p, 5, '#cbb26a') + C(...p, 2.6, '#0b0d10')).join('') : '')
    + parts + header(top, x + 18, x + w - 18, y + 9, false, ink) + header(bottom, x + 18, x + w - 18, y + h - 9, true, ink);
}

// solder pads in the corners: IN at the left end, OUT at the right end
const ends = (t, b, y0, y1) => [t, b].map((row, k) => row.map((l, i) => { const x = i ? 326 : 34, y = k ? y1 : y0; return C(x, y, 8, '#e3c56a') + C(x, y, 3, '#4a3d18') + T(x, k ? y - 12 : y + 19, l, 9); }).join('')).join('');

/* ---- boards and modules drawn in detail ---- */
const w = s => s ? s.split(' ') : [];
const ESP38 = ['3V3 EN VP VN 34 35 32 33 25 26 27 14 12 GND 13 D2 D3 CMD 5V', 'GND 23 22 TX RX 21 GND 19 18 5 17 16 4 0 2 15 D1 D0 CLK'];
const ESP30 = ['EN VP VN 34 35 32 33 25 26 27 14 12 13 GND VIN', '23 22 TX RX 21 19 18 5 17 16 4 2 15 GND 3V3'];
const espBoard = (rows, name) => (t, b) => board({ color: '#1b1d22', top: t, bottom: b, parts: F.wroom(34, 75, name) + F.usb(310, 95, 34, 30) + F.btn(286, 58, 'EN') + F.btn(286, 130, 'BOOT') + F.chip(206, 92, 36, 34, 'CP2102') + F.chip(258, 96, 20, 16, '1117') + F.smd(176, 70) + F.smd(176, 144) + F.led(252, 130, '#ff453a', 'PWR') });
// name: [top row left to right, bottom row, drawing]
const D = {
  'ESP32 DevKit 38-pin': [ESP38[1], ESP38[0], espBoard(ESP38, 'ESP32-WROOM-32')],
  'ESP32 DevKit 30-pin': [ESP30[1], ESP30[0], espBoard(ESP30, 'ESP32-WROOM-32')],
  'Arduino Uno R3': ['SCL SDA AREF GND D13 D12 D11 D10 D9 D8 D7 D6 D5 D4 D3 D2 D1 D0', 'IOREF RESET 3V3 5V GND GND VIN A0 A1 A2 A3 A4 A5', (t, b) => board({ color: '#00757c', top: t, bottom: b, parts: F.usbb(2, 54) + F.jack(4, 132) + F.chip(170, 126, 140, 28, 'ATMEGA328P-PU') + F.xtal(130, 116) + F.chip(94, 82, 30, 30, '16U2') + F.btn(58, 74, 'RESET') + F.cap(78, 148, 11) + F.cap(106, 148, 11) + F.txt(214, 92, 'ARDUINO', 20) + F.txt(214, 110, 'UNO', 15) + F.led(150, 62, '#ffb020', 'L') })],
  'Arduino Nano': ['D12 D11 D10 D9 D8 D7 D6 D5 D4 D3 D2 GND RST D0 D1', 'D13 3V3 AREF A0 A1 A2 A3 A4 A5 A6 A7 5V RST GND VIN', (t, b) => board({ y: 45, h: 130, color: '#0f5aa6', top: t, bottom: b, parts: F.usb(2, 95, 40, 30) + F.chip(150, 86, 46, 46, '328P') + F.xtal(214, 102) + F.btn(262, 101, 'RST') + F.txt(92, 100, 'ARDUINO', 11) + F.txt(92, 115, 'NANO', 10) + F.led(300, 96, '#2fd45a', 'PWR') })],
  'NodeMCU ESP8266': ['D0 D1 D2 D3 D4 3V3 GND D5 D6 D7 D8 RX TX GND 3V3', 'A0 RSV RSV SD3 SD2 SD1 CMD SD0 CLK GND 3V3 EN RST GND 5V', (t, b) => board({ color: '#17191d', top: t, bottom: b, parts: F.wroom(32, 75, 'ESP-12E') + F.usb(314, 95, 30, 30) + F.btn(290, 58, 'RST') + F.btn(290, 130, 'FLASH') + F.chip(212, 92, 36, 34, 'CH340') + F.txt(170, 150, 'NodeMCU', 13) })],
  'Wemos D1 mini': ['TX RX D1 D2 D3 D4 GND 5V', 'RST A0 D0 D5 D6 D7 D8 3V3', (t, b) => board({ x: 60, w: 240, y: 35, h: 150, color: '#12407c', top: t, bottom: b, parts: F.wroom(72, 75, 'ESP-12F') + F.usb(272, 95, 30, 30) + F.chip(205, 92, 36, 34, 'CH340') + F.txt(222, 154, 'D1 mini', 12) })],
  'Raspberry Pi Pico': ['VBUS VSYS GND EN 3V3 VREF GP28 GND GP27 GP26 RUN GP22 GND GP21 GP20 GP19 GP18 GND GP17 GP16', 'GP0 GP1 GND GP2 GP3 GP4 GP5 GND GP6 GP7 GP8 GP9 GND GP10 GP11 GP12 GP13 GND GP14 GP15', (t, b) => board({ y: 45, h: 135, color: '#0f7a3d', holes: false, top: t, bottom: b, parts: F.usb(2, 97, 36, 30) + F.btn(70, 92, 'BOOTSEL') + F.chip(152, 88, 48, 48, 'RP2040') + F.chip(214, 98, 24, 20, 'FLASH') + F.txt(284, 106, 'Raspberry Pi', 10) + F.txt(284, 120, 'Pico', 12) })],
  'HC-SR04 distance': ['', 'VCC Trig Echo GND', (t, b) => board({ y: 30, h: 160, color: '#1763a6', bottom: b, parts: F.eye(80, 95, 52) + F.eye(280, 95, 52) + F.xtal(165, 50, '4.000') + F.txt(180, 100, 'HC-SR04', 14) + F.txt(80, 162, 'T', 11) + F.txt(280, 162, 'R', 11) })],
  'MPU-6050 motion': ['', 'VCC GND SCL SDA XDA XCL AD0 INT', (t, b) => board({ x: 75, w: 210, color: '#1b4fb0', bottom: b, parts: F.chip(158, 78, 42, 42, 'MPU6050') + F.chip(105, 84, 24, 20, '662K') + F.smd(230, 80) + F.smd(230, 100) + F.led(108, 130, '#2fd45a') + F.txt(180, 55, 'GY-521', 14) + F.txt(245, 140, '↑X  Y→', 9) })],
  'BMP280 pressure': ['', 'VCC GND SCL SDA CSB SDO', (t, b) => board({ x: 95, w: 170, color: '#6a1f8f', bottom: b, holes: false, parts: C(120, 45, 9, '#cbb26a') + C(120, 45, 5, '#0b0d10') + C(240, 45, 9, '#cbb26a') + C(240, 45, 5, '#0b0d10') + F.can(162, 82, 36, 30) + C(188, 90, 2.5, '#222') + F.smd(130, 95) + F.smd(220, 95) + F.txt(180, 68, 'GY-BMP280', 12) })],
  'DHT11 temperature and humidity': ['', 'VCC DATA NC GND', (t, b) => [120, 160, 200, 240].map(x => P(`M${x} 150v50`)).join('') + body(100, 20, 160, 135, 5, '#2b9fd8') + Array.from({ length: 30 }, (_, i) => R(116 + i % 5 * 27, 35 + (i / 5 | 0) * 15, 19, 8, 2, '#14587d')).join('') + T(180, 140, 'DHT11', 14) + ['VCC', 'DATA', 'NC', 'GND'].map((l, i) => T(120 + i * 40, 214, l, 9)).join('')],
  'DHT22 temperature and humidity': ['', 'VCC DATA NC GND', (t, b) => [120, 160, 200, 240].map(x => P(`M${x} 165v35`)).join('') + body(100, 10, 160, 160, 5, '#f1f0ea') + C(180, 24, 5, '#777') + Array.from({ length: 35 }, (_, i) => R(116 + i % 5 * 27, 40 + (i / 5 | 0) * 15, 19, 8, 2, '#8c8b85')).join('') + T(180, 160, 'DHT22 / AM2302', 12, '#333') + ['VCC', 'DATA', 'NC', 'GND'].map((l, i) => T(120 + i * 40, 214, l, 9)).join('')],
  'PIR motion sensor HC-SR501': ['', 'VCC OUT GND', (t, b) => board({ x: 60, w: 240, y: 10, h: 195, color: '#1d6b3c', bottom: b, parts: F.dome(180, 95, 72) + F.pot(72, 160) + F.pot(266, 160) })],
  'SG90 servo': ['', 'GND VCC SIG', () => P('M70 140C30 140 30 185 90 190', '#6b3f20', 4) + P('M70 146C40 148 40 180 90 182', '#d23b33', 4) + P('M70 152C52 154 52 172 90 174', '#e8791e', 4) + body(66, 70, 190, 95, 4, '#1f6fd1', 'opacity=".96"') + body(40, 88, 26, 18, 3, '#1f6fd1') + body(256, 88, 26, 18, 3, '#1f6fd1') + C(50, 97, 4, '#0b2547') + C(272, 97, 4, '#0b2547') + body(92, 46, 72, 28, 8, '#1f6fd1') + C(120, 46, 15, '#e9e9e9') + body(112, 24, 140, 16, 8, '#f4f4f4') + C(120, 32, 5, '#aaa') + [160, 185, 210, 235].map(x => C(x, 32, 2.5, '#999')).join('') + T(165, 112, 'Tower Pro', 14) + T(165, 134, 'Micro Servo 9g  SG90', 12) + T(120, 188, 'brown GND · red VCC · orange signal', 9, '#cfd6e0', 'start')],
  'L298N motor driver': ['', '12V GND 5V ENA IN1 IN2 IN3 IN4 ENB', (t, b) => board({ x: 40, w: 280, y: 6, h: 204, color: '#b3231c', parts: header(b.slice(3), 140, 300, 201, true, '#fff') + ['12V', 'GND', '5V'].map((l, i) => T(65 + i * 22, 188, l, 9)).join('') + F.sink(132, 20, 96, 58) + F.chip(140, 84, 80, 18, 'L298N') + F.screw(46, 62, 2, true) + F.screw(288, 62, 2, true) + F.txt(88, 80, 'OUT1', 9) + F.txt(88, 104, 'OUT2', 9) + F.txt(270, 80, 'OUT4', 9) + F.txt(270, 104, 'OUT3', 9) + F.screw(52, 148, 3, false) + F.cap(150, 130, 17) + F.cap(206, 130, 17) + F.chip(245, 122, 28, 20, '78M05') })],
  'NEO-6M GPS': ['', 'VCC RX TX GND', (t, b) => board({ x: 30, w: 190, color: '#1a4f9e', bottom: b, parts: F.can(64, 55, 92, 88, 'u-blox NEO-6M') + F.xtal(165, 65, 'RTC') + C(182, 120, 14, 'url(#a-m)') + F.led(70, 160, '#2fd45a', 'PPS') }) + P('M188 80C240 60 225 110 250 100', '#222', 3) + F.patch(245, 55, 96)],
  '1-channel relay module 5V': ['', 'GND IN1 VCC', (t, b) => board({ x: 40, w: 280, color: '#1554a8', bottom: b, parts: F.relay(150, 62) + F.screw(286, 62, 3, true) + F.txt(262, 78, 'NC', 9) + F.txt(262, 100, 'COM', 9) + F.txt(262, 122, 'NO', 9) + F.chip(80, 80, 26, 18, 'J3Y') + F.led(90, 130, '#ff453a', 'PWR') })],
  'TP4056 charger module': ['', 'IN+ IN-', (t, b) => board({ y: 45, h: 130, color: '#1b4fb0', parts: F.usb(2, 95, 40, 30) + F.chip(120, 92, 50, 34, 'TP4056') + F.led(70, 58, '#ff453a', 'CHRG') + F.led(70, 140, '#2f7bff', 'FULL') + F.smd(200, 96) + F.smd(200, 118) + C(320, 62, 8, '#e3c56a') + F.txt(292, 66, 'OUT+', 8) + C(320, 92, 8, '#e3c56a') + F.txt(292, 96, 'B+', 8) + C(320, 126, 8, '#e3c56a') + F.txt(292, 130, 'B−', 8) + C(320, 156, 8, '#e3c56a') + F.txt(292, 160, 'OUT−', 8) + C(52, 62, 8, '#e3c56a') + F.txt(52, 82, 'IN+', 8) + C(52, 158, 8, '#e3c56a') + F.txt(52, 146, 'IN−', 8) })],
  'MT3608 boost module': ['VOUT+ VIN+', 'VOUT- VIN-', (t, b) => board({ y: 40, h: 140, color: '#1b4fb0', holes: false, parts: ends(t, b, 54, 166) + F.coil(205, 66, '220') + F.pot(105, 98) + F.chip(222, 142, 22, 16, 'B628') + F.smd(112, 62, 'SS34') + F.txt(150, 165, 'MT3608', 12) })],
  'LM2596 buck module': ['IN+ OUT+', 'IN- OUT-', (t, b) => board({ y: 30, h: 160, color: '#1b4fb0', holes: false, parts: ends(t, b, 44, 176) + F.chip(100, 82, 46, 54, 'LM2596') + F.coil(170, 90, '470') + F.cap(62, 110, 22, '100µF') + F.cap(298, 110, 22, '220µF') + F.pot(222, 64) })],
  '1.3" OLED SH1106': ['GND VCC SCL SDA', '', (t, b) => board({ x: 50, w: 260, y: 8, h: 200, color: '#10408a', top: t, parts: F.screen(78, 48, 204, 116, ['SH1106 128×64', 'I2C  0x3C']) })],
  '0.96" OLED 128×64': ['GND VCC SCL SDA', '', (t, b) => board({ x: 70, w: 220, y: 18, h: 184, color: '#10408a', top: t, parts: F.screen(92, 58, 176, 100, ['SSD1306 128×64', 'I2C  0x3C'], '#050a12', '#9fe0ff') })],
  'LCD 16×2 with I2C': ['', 'GND VCC SDA SCL', (t, b) => board({ x: 6, w: 348, y: 28, h: 165, color: '#1d6b3c', bottom: b, parts: F.screen(36, 62, 288, 72, ['HELLO WORLD     ', '16x2  I2C  0x27 '], '#2451d1', '#eef4ff') })],
  'LCD 16×2 (parallel)': ['VSS VDD V0 RS RW E D0 D1 D2 D3 D4 D5 D6 D7 A K', '', (t, b) => board({ x: 6, w: 348, y: 20, h: 180, color: '#1d6b3c', top: t, parts: F.screen(36, 76, 288, 76, ['HELLO WORLD     ', '1602A           '], '#b7d63a', '#1c2a08') })],
  'HC-05 Bluetooth': ['', 'EN VCC GND TXD RXD STATE', (t, b) => board({ x: 60, w: 240, color: '#1b4fb0', bottom: b, holes: false, parts: F.can(90, 62, 100, 90, 'HC-05') + F.ant(210, 62, 60) + F.btn(225, 120, 'KEY') + F.led(265, 125, '#ff453a') })],
  'nRF24L01+': ['VCC CSN MOSI IRQ', 'GND CE SCK MISO', (t, b) => board({ x: 50, w: 260, color: '#101216', parts: [t, b].map((row, k) => row.map((l, i) => { const x = 110 + i * 46, y = 146 + k * 28; return C(x, y, 7, '#e3c56a') + C(x, y, 2.8, '#4a3d18') + T(x, k ? y + 18 : y - 11, l, 8); }).join('')).join('') + F.chip(120, 66, 44, 44, 'nRF24L01+') + F.xtal(182, 90) + F.ant(232, 60, 66) }), false],
};
// where the board prints a different name from the bench pin: bench name -> printed name
const AKA = { 'MT3608 boost module': { IN: 'VIN+', OUT: 'VOUT+', GND: 'VIN-' }, 'LM2596 buck module': { IN: 'IN+', OUT: 'OUT+', GND: 'IN-' }, 'TP4056 charger module': { 'BAT+': 'B+', GND: 'IN-' }, 'LCD 16×2 (parallel)': { GND: 'VSS' }, 'nRF24L01+': { CS: 'CSN' } };
D['L298N motor driver'][0] = 'OUT1 OUT2 OUT3 OUT4'; D['TP4056 charger module'][0] = 'OUT+ B+ B- OUT-';
// small sensors in a transistor case, flat side towards you
for (const [n, pins] of [['DS18B20 temperature', 'GND DATA VCC'], ['TMP36 temperature module', 'VCC OUT GND'], ['LM35 temperature module', 'VCC OUT GND']]) D[n] = ['', pins, () => threeLeg({ name: n, pins: w(pins), kind: 'ic', look: 'to92' })];
D['Sound sensor KY-038'] = ['', 'AO G + DO', (t, b) => board({ x: 80, w: 200, color: '#b3231c', bottom: b, parts: F.can(150, 34, 60, 44, 'MIC') + F.pot(105, 95) + F.chip(165, 100, 44, 26, 'LM393') + F.led(245, 100, '#ff453a', 'PWR') + F.led(245, 130, '#2fd45a', 'DO') })];
D['LDR light module'] = ['', 'VCC GND DO AO', (t, b) => board({ x: 80, w: 200, color: '#1d4f9e', bottom: b, parts: C(180, 54, 20, '#e9c9a0') + P('M168 46h24M168 54h24M168 62h24', '#b3421c', 3) + F.pot(105, 95) + F.chip(165, 100, 44, 26, 'LM393') + F.led(245, 100, '#ff453a', 'PWR') + F.led(245, 130, '#2fd45a', 'DO') }), false];
AKA['Sound sensor KY-038'] = { GND: 'G', VCC: '+' };
// where each pin order was checked, and what can still differ on a real part
const SRC = {
  'ESP32 DevKit 38-pin': ['Espressif ESP32-DevKitC V4 guide'],
  'HC-SR04 distance': ['Elecfreaks HC-SR04 datasheet'],
  'MPU-6050 motion': ['Components101, MPU-6050 module page'],
  'BMP280 pressure': ['Starting Electronics, GY-BMP280 pinout'],
  'DHT22 temperature and humidity': ['Components101, DHT22 page', 'This is the bare sensor with four legs. A DHT22 on a small board has three pins, usually VCC, DATA, GND: read the letters on it.'],
  'DS18B20 temperature': ['Components101, DS18B20 page', 'This is the bare sensor, flat side towards you. On a small three-pin board the order can be different: read the letters on it.'],
  'TMP36 temperature module': ['Adafruit TMP36 page', 'This is the bare sensor, flat side towards you.'],
  'LM35 temperature module': ['Components101, LM35 page', 'This is the bare sensor, flat side towards you.'],
  'Sound sensor KY-038': ['Joy-IT KY-038 page', 'Some sellers use another order: read the letters on your board.'],
  '1.3" OLED SH1106': ['DM-OLED13-637 datasheet', 'Some of these screens have GND and VCC the other way round. Read the letters before you connect power.'],
  'SG90 servo': ['Kjell SG90 datasheet'],
  'L298N motor driver': ['SunFounder L298N page', 'With the black heatsink at the top, OUT1 is above OUT2 on the left and OUT4 is above OUT3 on the right. Another guide shows the right two the other way round. If they are swapped, that motor only turns the other way.'],
  'NEO-6M GPS': ['Components101, NEO-6MV2 page', 'Some boards use another order: read the letters on your board.'],
  'TP4056 charger module': ['Components101, TP4056A page'],
  '1N5819': ['onsemi 1N5819 datasheet'],
  'LDR light module': ['LM393 light module guides', 'A board with only three pins has no AO. Read the letters on yours.'],
  'LM2596 buck module': ['ShillehTek LM2596 manual photo', 'IN and OUT are at opposite ends. Read the letters before you connect power: swapping them can destroy the board.'],
  'MT3608 boost module': ['Components101, MT3608 page', 'Held like this, OUT is on the left and IN on the right. Read the letters before you connect power: swapping them can destroy the board.'],
  'MQ-2 gas sensor': ['Wokwi MQ-2 page', 'Some boards use another order: read the letters on your board.'],
  'IR obstacle sensor': ['FC-51 module guides', 'Some boards use another order: read the letters on your board.'],
  'PIR motion sensor HC-SR501': [null, 'Some of these have VCC and GND the other way round. Lift the white dome and read the letters before you connect power.'],
  'BN-220 GPS': ['Makers Electronics BN-220 page', 'Wire colours differ between batches, so go by the pin and not by the colour.'],
  'BN-880 GPS': ['Beitian BN-880 datasheet', 'SDA and SCL belong to its compass. The GPS works without them.'],
  'nRF24L01+': ['nRF24L01 module guides', 'VCC is 3.3 V only. 5 V destroys it.'],
  'BC547': ['DigiKey, BC547 family article'], 'BC557': ['onsemi BC556/557/558 datasheet', 'Some makers use E B C instead. Look up the exact letters printed on yours.'],
  '2N3904': ['SparkFun semiconductor guide'], '2N7000': ['SparkFun semiconductor guide'],
  'IRFZ44N': ['IRFZ44N pinout guides'], 'IRLZ44N': ['IRLZ44N pinout guides'], 'TIP120': ['STMicroelectronics TIP120 datasheet'],
  '7805 regulator': ['TI LM7800 datasheet'], 'AMS1117-3.3 regulator': ['AMS1117 datasheet', 'The metal tab is joined to OUT, not to GND.'],
  '2N2222': ['MCC PN2222A datasheet', 'The leg order is not the same on every 2N2222. PN2222A is E B C, but P2N2222A from onsemi is C B E. Look up the exact letters printed on yours.'],
};
for (const [n, like] of [['BMP180 pressure', 0], ['HC-SR04P 3.3V distance', 'HC-SR04 distance'], ]) if (like) D[n] = D[like];
for (const [n, mark] of [['NEO-7M GPS', 'u-blox NEO-7M'], ['NEO-8M GPS', 'u-blox NEO-8M']]) D[n] = [D['NEO-6M GPS'][0], D['NEO-6M GPS'][1], (t, b) => D['NEO-6M GPS'][2](t, b).replace('u-blox NEO-6M', mark)];
D['MG90S servo'] = [D['SG90 servo'][0], D['SG90 servo'][1], () => D['SG90 servo'][2]().replace('Micro Servo 9g  SG90', 'MG90S metal gear').replace(/#1f6fd1/g, '#24508f')];

// boards with a general drawing whose printed pin order is known
const PRINTED = { 'BN-220 GPS': 'GND TX RX VCC', 'BN-880 GPS': 'SDA GND TX RX VCC SCL', 'MQ-2 gas sensor': 'VCC GND DOUT AOUT' };
const SERVO = ['', 'GND VCC SIG'];
const MODULE_ORDER = { 'servo': SERVO };
const PCB = { sensors: '#1d4f9e', radio: '#17406e', gps: '#1a4f9e', displays: '#10408a', motors: '#7a1f1a', power: '#1b4fb0', switches: '#1d5a8a', boards: '#14323f' };
const short = n => n.replace(/ (module|sensor|board|breakout)$/i, '');

/* two-legged and three-legged parts, chips */
const VAL = (v, u) => { const [k, p] = v >= 1e6 ? [1e6, 'M'] : v >= 1e3 ? [1e3, 'k'] : v >= 1 ? [1, ''] : v >= 1e-3 ? [1e-3, 'm'] : v >= 1e-6 ? [1e-6, 'µ'] : v >= 1e-9 ? [1e-9, 'n'] : [1e-12, 'p']; return +(v / k).toFixed(2) + p + u; };
const DIGIT = ['#111', '#7a4a21', '#d23b33', '#e8791e', '#e8c81e', '#2f9e44', '#2f62c9', '#8e5bd9', '#888', '#eee'];
const bands = ohm => { let e = Math.floor(Math.log10(ohm)) - 1, two = Math.round(ohm / 10 ** e); if (two === 100) { two = 10; e++; } return [DIGIT[two / 10 | 0], DIGIT[two % 10], e >= 0 ? DIGIT[Math.min(e, 9)] : e === -1 ? '#c9a227' : '#bbb', '#c9a227']; };
const leads = () => P('M10 108H350', '#b9bec5', 5);
const HUE = { Red: '#ff3b30', Green: '#2fd45a', Yellow: '#ffd60a', Orange: '#ff9f0a', Blue: '#2f7bff', White: '#eef2ff', Pink: '#ff5fa2', UV: '#8a5cff', IR: '#c9b7d6', Warm: '#ffd9a0' };
function two(d, v) {
  const n = d.name, q = d.p;
  if (d.kind === 'res' || /Shunt|Jumper resistor/.test(n)) {
    const ohm = v ?? q.ohm;
    if (/Cement/.test(n)) return leads() + body(80, 72, 200, 72, 6, '#e9e7df') + T(180, 106, `${q.watt}W ${VAL(ohm, 'Ω')}J`, 18, '#333') + T(180, 128, 'CEMENT', 11, '#666');
    if (/Wirewound/.test(n)) return leads() + body(78, 68, 204, 80, 8, '#c9a227') + Array.from({ length: 9 }, (_, i) => R(92 + i * 20, 68, 8, 80, 0, '#a8861c')).join('') + body(100, 90, 160, 36, 3, '#b8961f') + T(180, 113, `${q.watt}W ${VAL(ohm, 'Ω')}J`, 15, '#222');
    if (/Chip/.test(n)) return body(110, 75, 140, 68, 3, '#17181b') + R(110, 75, 26, 68, 2, 'url(#a-m)') + R(224, 75, 26, 68, 2, 'url(#a-m)') + T(180, 118, String(ohm >= 1e3 ? Math.round(ohm / 100) + '1' : Math.round(ohm)), 24, '#eee');
    if (/Shunt/.test(n)) return leads() + body(100, 86, 160, 44, 6, '#e9e7df') + T(180, 114, n.split(' ')[2] + ' ' + n.split(' ')[3], 15, '#333');
    if (/Jumper/.test(n)) return leads() + body(110, 86, 140, 44, 20, '#d8b98a') + R(172, 86, 16, 44, 0, '#111');
    const col = /Metal film|Precision/.test(n) ? '#3f8fc4' : /oxide|Fusible/.test(n) ? '#9aa0a6' : '#d8b98a', big = q.watt >= 2 ? 1.25 : q.watt >= .5 ? 1.12 : q.watt < .2 ? .8 : 1, H = 46 * big, y = 108 - H / 2;
    return leads() + body(100, y - 7, 34, H + 14, 15, col) + body(226, y - 7, 34, H + 14, 15, col) + body(122, y, 116, H, 3, col) + bands(ohm).map((c, i) => R(130 + i * 24 + (i === 3 ? 12 : 0), y - (i === 0 ? 7 : 0), 11, H + (i === 0 ? 14 : 0), 0, c)).join('') + T(180, 190, `${VAL(ohm, 'Ω')} · ${q.watt} W`, 13, '#cfd6e0');
  }
  if (d.kind === 'cap') {
    const f = v ?? q.f;
    if (q.polar && !/Tantalum|Super/.test(n)) return P('M160 150v60M200 150v45') + body(125, 30, 110, 125, 12, /Polymer/.test(n) ? 'url(#a-m)' : '#22457a') + R(200, 36, 22, 112, 0, '#cfd6e0') + [55, 85, 115].map(y => T(211, y, '−', 20, '#22457a')).join('') + R(125, 28, 110, 12, 6, 'url(#a-m)') + T(162, 90, VAL(f, 'F'), 16) + T(162, 112, q.vmax + 'V', 13) + T(150, 205, '+', 16) + T(210, 205, '−', 16);
    if (/Tantalum/.test(n)) return P('M160 140v60M200 140v45') + body(132, 60, 96, 86, 40, '#e8a417') + T(180, 100, VAL(f, 'F'), 15, '#222') + T(180, 122, q.vmax + 'V  +', 13, '#222');
    if (/Super/.test(n)) return P('M160 150v55M200 150v55') + body(115, 45, 130, 112, 16, '#2a2d33') + T(180, 100, VAL(f, 'F'), 20) + T(180, 126, q.vmax + 'V', 14);
    if (/Ceramic|Mica/.test(n)) return P('M160 130v75M200 130v75') + C(180, 95, 48, /Mica/.test(n) ? '#8a3b22' : '#c9862f') + shine(132, 47, 96, 96, 48) + T(180, 101, capCode(f), 20, '#2a1500');
    if (/Chip/.test(n)) return body(115, 75, 130, 68, 3, '#b08a5c') + R(115, 75, 28, 68, 2, 'url(#a-m)') + R(217, 75, 28, 68, 2, 'url(#a-m)');
    const col = /X2/.test(n) ? '#d8b020' : /Polypro|Motor run/.test(n) ? '#c9ccd2' : /Polystyrene/.test(n) ? '#cfe3ea' : /Bipolar/.test(n) ? '#2a2d33' : '#7a2f86';
    return P('M150 145v60M210 145v60') + body(105, 55, 150, 95, 8, col) + T(180, 100, VAL(f, 'F'), 18, /Poly|X2/.test(n) ? '#222' : '#fff') + T(180, 124, q.vmax + 'V', 13, /Poly|X2/.test(n) ? '#222' : '#fff');
  }
  if (d.kind === 'diode' && q.led) {
    const c = HUE[q.led] || '#ff3b30';
    if (/SMD/.test(n)) return body(110, 72, 140, 80, 4, '#f1f1ee') + R(110, 72, 22, 80, 2, 'url(#a-m)') + R(228, 72, 22, 80, 2, 'url(#a-m)') + C(180, 112, 27, c) + T(140, 62, '−', 18);
    if (/power/.test(n)) return P('M40 112h70M250 112h70', '#c9ced4', 14) + C(180, 112, 78, '#e8e8e4') + C(180, 112, 52, 'url(#a-m)') + C(180, 112, 34, c) + C(168, 98, 9, '#fff', 'opacity=".7"') + T(66, 96, '+', 18) + T(294, 96, '−', 18);
    const r = /10mm/.test(n) ? 52 : /8mm/.test(n) ? 44 : /3mm/.test(n) ? 24 : 34;
    return P('M160 140v75M200 140v55') + body(180 - r, 140 - r * 2.3, 2 * r, r * 2.3, r, c, 'opacity=".92"') + R(180 - r - 5, 132, 2 * r + 10, 13, 3, c) + P(`M160 140v-28l10 -10M200 140v-42l-22 8`, '#c9ced4', 3) + C(180 - r * .45, 140 - r * 1.7, r * .2, '#fff', 'opacity=".75"') + T(140, 214, '+ long leg', 11, '#cfd6e0') + T(228, 196, '−', 18);
  }
  if (d.kind === 'diode' || (d.kind === 'zener' && !/MOV/.test(n))) {
    const glass = /1N41|1N914|1N44|BAT|BZX|OA|1N34|BAV/.test(n), power = /MBR|MUR|BY229/.test(n), mark = n.split(' ')[0];
    if (power) return [140, 180, 220].map(x => R(x - 6, 150, 12, 62, 2, 'url(#a-m)')).join('') + body(118, 14, 124, 46, 5, 'url(#a-m)') + C(180, 36, 12, '#0b0d10') + body(112, 56, 136, 98, 4, '#1b1d20') + T(180, 100, mark, 17, '#c9ced4');
    if (/SS\d|M7|SMBJ/.test(n)) return body(95, 80, 170, 66, 6, '#1b1d20') + R(78, 90, 20, 46, 2, 'url(#a-m)') + R(262, 90, 20, 46, 2, 'url(#a-m)') + R(232, 80, 14, 66, 0, '#cfd3d8') + T(170, 120, mark, 18, '#c9ced4');
    return leads() + (glass ? body(120, 90, 120, 36, 17, '#e0662a', 'opacity=".92"') + R(212, 90, 12, 36, 0, '#111') + T(166, 112, mark, 12, '#1a0d05') : body(110, 78, 140, 60, /1N54|6A|10A|P6KE|MUR/.test(n) ? 16 : 10, d.kind === 'zener' && !/TVS/.test(n) ? '#2b2d31' : '#1b1d20') + R(222, 78, 15, 60, 0, '#cfd3d8') + T(166, 113, mark, 13, '#e4e8ec')) + T(100, 180, '+ anode', 12, '#cfd6e0') + T(262, 180, 'band = cathode', 12, '#cfd6e0');
  }
  if (/MOV/.test(n)) return P('M160 140v70M200 140v70') + C(180, 92, 60, '#2f62c9') + shine(120, 32, 120, 120, 60) + T(180, 90, 'MOV', 18) + T(180, 114, n.split(' ')[2], 14);
  if (d.kind === 'ind') {
    if (/Toroid/.test(n)) return P('M130 165v45M230 165v45') + C(180, 105, 75, '#4a7a3f') + C(180, 105, 34, '#0e1114') + Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283; return P(`M${180 + 33 * Math.cos(a)} ${105 + 33 * Math.sin(a)}L${180 + 78 * Math.cos(a + .2)} ${105 + 78 * Math.sin(a + .2)}`, '#c8702a', 6); }).join('');
    if (/Power|Chip/.test(n)) return body(105, 40, 150, 140, 18, '#3a3f45') + C(180, 110, 52, '#26292e') + T(180, 118, '220', 26, '#ccd');
    if (/Ferrite/.test(n)) return leads() + body(130, 80, 100, 56, 10, '#3a3d42');
    if (/Air/.test(n)) return leads() + Array.from({ length: 9 }, (_, i) => `<ellipse cx="${112 + i * 17}" cy="108" rx="11" ry="40" fill="none" stroke="#c8702a" stroke-width="7"/>`).join('');
    if (/Axial/.test(n)) return leads() + body(115, 75, 130, 66, 30, '#6fae8c') + [DIGIT[1], DIGIT[0], DIGIT[1]].map((c, i) => R(140 + i * 28, 75, 12, 66, 0, c)).join('');
    return P('M160 150v55M200 150v55') + body(120, 45, 120, 110, 14, '#22252a') + Array.from({ length: 8 }, (_, i) => P(`M128 ${62 + i * 11}h104`, '#c8702a', 5)).join('') + body(116, 36, 128, 18, 6, '#30343a');
  }
  if (d.kind === 'fuse') {
    if (/Resettable/.test(n)) return P('M158 140v70M202 140v70') + C(180, 100, 50, '#e8b21d') + shine(130, 50, 100, 100, 50) + T(180, 106, 'X' + q.amax / 2 * 100, 18, '#222');
    return P('M20 108h40M300 108h40', '#b9bec5', 5) + body(90, 76, 180, 64, 8, '#dbe9f2', 'opacity=".55"') + P('M100 108c40 -14 60 14 100 0s40 0 60 0', '#8a7a55', 3) + body(55, 72, 48, 72, 6, 'url(#a-m)') + body(257, 72, 48, 72, 6, 'url(#a-m)') + T(79, 115, q.amax + 'A', 12, '#222') + T(281, 115, '250V', 11, '#222');
  }
  if (d.kind === 'ldr') {
    if (/NTC/.test(n)) return P('M162 130v80M198 130v80') + C(180, 98, 38, '#2d3a2d') + shine(142, 60, 76, 76, 38) + T(180, 104, n.split(' ')[2], 13);
    return P('M160 150v60M200 150v60') + C(180, 100, 68, '#e7d9c4') + C(180, 100, 57, '#d9874a') + P('M140 72h80v11h-80v11h80v11h-80v11h80v11h-70', '#7a2e12', 4);
  }
  if (/Crystal/.test(n)) return P('M160 140v70M200 140v70') + body(118, 55, 124, 90, 40, 'url(#a-m)', 'stroke="#6b737c"') + T(180, 106, n.split(' ')[1].replace('MHz', '.000').replace('kHz', ''), 17, '#222');
  if (/Thermistor/.test(n)) return P('M162 130v80M198 130v80') + C(180, 92, 48, '#1b2420') + T(180, 98, n.split(' ')[1], 14);
  return null;
}
const capCode = f => { let pf = f * 1e12, e = 0; while (pf >= 100) { pf /= 10; e++; } return `${Math.round(pf)}${e}`; };
function threeLeg(d) {
  const n = d.name.split(' ')[0], legs = d.pins, L = (x, y, l, p) => R(x - 5, y, 10, l, 2, 'url(#a-m)') + T(x, y + l + 14, `${p}`, 12, '#8fe3b0');
  if (d.kind === 'pot') {
    const xs = [135, 180, 225];
    if (/3296|Multi/.test(d.name)) return xs.map((x, i) => L(x, 140, 50, legs[i])).join('') + body(100, 62, 160, 82, 4, '#2468c9') + C(232, 78, 10, '#d9b85a') + P('M226 78h12', '#6b5a26', 2) + T(170, 112, /Multi/.test(d.name) ? '3590S' : '3296 103', 15);
    if (/Slide/.test(d.name)) return xs.map((x, i) => L(x, 140, 40, legs[i])).join('') + body(40, 92, 280, 52, 4, 'url(#a-m)') + R(62, 112, 236, 8, 3, '#222') + body(150, 45, 22, 70, 3, '#1b1d20');
    return xs.map((x, i) => L(x, 145, 45, legs[i])).join('') + C(180, 95, 62, 'url(#a-m)') + C(180, 95, 46, '#3a62a8') + body(165, 8, 30, 72, 5, 'url(#a-m)') + C(180, 95, 18, '#cfd3d8') + T(180, 138, /log/.test(d.name) ? 'A10K' : 'B10K', 13);
  }
  if (d.look === 'to220') return legs.map((p, i) => L(132 + i * 48, 140, 46, p)).join('') + body(108, 8, 144, 50, 5, 'url(#a-m)') + C(180, 33, 13, '#0b0d10') + body(100, 54, 160, 90, 4, '#1b1d20') + T(180, 96, n, Math.min(20, 190 / n.length), '#c9ced4') + T(180, 120, d.kind === 'mos' ? 'MOSFET' : d.kind === 'reg' ? 'REGULATOR' : 'TRANSISTOR', 9, '#777');
  return legs.map((p, i) => L(148 + i * 32, 135, 52, p)).join('') + P('M118 136V72a62 58 0 0 1 124 0v64z', '#000', 1, '#1b1d20') + shine(118, 20, 124, 116, 40) + T(180, 80, n.replace(/^2N|^PN/, m => m), Math.min(19, 170 / n.length), '#c9ced4') + T(180, 104, 'flat side front', 9, '#777');
}
function dip(d) {
  const n = d.pins.length / 2, step = Math.min(34, 290 / n), W = step * n + 24, x0 = 180 - W / 2, px = i => x0 + 12 + step / 2 + i * step;
  let s = '';
  for (let i = 0; i < n; i++) { s += R(px(i) - 5, 48, 10, 22, 2, 'url(#a-m)') + R(px(i) - 5, 150, 10, 22, 2, 'url(#a-m)'); const b = d.pins[i], t = d.pins[2 * n - 1 - i]; s += T(px(i), 188, String(i + 1), 10, '#8fe3b0') + T(px(i), 40, String(2 * n - i), 10, '#8fe3b0') + T(px(i), 201, b, Math.min(9, step / b.length * 1.5), '#cfd6e0') + T(px(i), 24, t, Math.min(9, step / t.length * 1.5), '#cfd6e0'); }
  const name = d.name.replace(' comparator', '');
  return s + body(x0, 66, W, 88, 5, '#1b1d20') + P(`M${x0} 98a12 12 0 0 1 0 24`, '#000', 2, '#34383e') + C(x0 + 20, 140, 4, '#777') + T(180, 108, name, Math.min(22, W / name.length * 1.4), '#d5dade') + T(180, 132, /^74/.test(name) ? 'logic' : /^CD|^HEF|^MC1[4]/.test(name) ? 'CMOS' : 'IC', 10, '#777');
}

/* 7-segment digits, RGB LEDs and LED bars */
function lamps(d) {
  const n = d.name, legs = d.pins, k = legs.length;
  if (/RGB/.test(n)) return legs.map((l, i) => P(`M${141 + i * 26} 135v${i === 3 ? 62 : 48}`, '#c9ced4', 5) + T(141 + i * 26, 214, l, 11, '#8fe3b0')).join('') + body(120, 20, 120, 112, 58, '#e8edf5', 'opacity=".75"') + R(112, 122, 136, 16, 3, '#d5dbe6') + C(158, 85, 13, '#ff453a') + C(182, 68, 13, '#2fd45a') + C(204, 88, 13, '#4da3ff');
  const pinRow = legs.map((l, i) => { const x = 180 + (i - (k - 1) / 2) * Math.min(28, 300 / k); return R(x - 3, 168, 6, 22, 1, 'url(#a-m)') + T(x, 204, l, Math.min(10, 150 / k), '#8fe3b0'); }).join('');
  const col = /Red/.test(n) ? '#ff453a' : /Green/.test(n) ? '#2fd45a' : /Blue/.test(n) ? '#4da3ff' : /Yellow/.test(n) ? '#ffd60a' : '#eef2ff';
  if (/7-segment/.test(n)) return pinRow + body(115, 6, 130, 164, 6, '#e9e9e4') + R(123, 12, 114, 152, 3, '#17181b') + [[152, 24, 58, 12], [206, 36, 12, 46], [200, 94, 12, 46], [142, 140, 58, 12], [136, 94, 12, 46], [142, 36, 12, 46], [148, 82, 58, 12]].map(([x, y, a, b]) => R(x, y, a, b, 5, col)).join('') + C(224, 146, 7, col);
  const seg = k - 1, cw = Math.min(28, 260 / seg);
  return pinRow + body(180 - seg * cw / 2 - 10, 40, seg * cw + 20, 130, 5, '#17181b') + Array.from({ length: seg }, (_, i) => R(180 - seg * cw / 2 + i * cw + 3, 58, cw - 6, 94, 2, col, `opacity="${i < seg * .6 ? 1 : .28}"`)).join('');
}

/* things that are not circuit boards */
function object(d) {
  const n = d.name, q = d.p;
  if (d.kind === 'battery') {
    const cell = (x, y, w_, h, col, a, b) => body(x, y, w_, h, 12, col) + R(x + w_, y + h / 2 - 9, 9, 18, 2, 'url(#a-m)') + T(x + w_ / 2, y + h / 2 - 2, a, 15) + T(x + w_ / 2, y + h / 2 + 17, b, 11) + T(x + w_ - 14, y + 20, '+', 16) + T(x + 14, y + 20, '−', 16);
    if (/18650|21700|14500/.test(n)) return cell(65, 70, 220, 82, /14500/.test(n) ? '#2a7de1' : '#2f9e6a', n.split(' ')[0] + ' Li-ion', q.v + 'V');
    if (/^(AA|AAA|C|D) cell|NiMH/.test(n)) return cell(70, /AAA/.test(n) ? 80 : 66, 205, /AAA/.test(n) ? 58 : /^D/.test(n) ? 100 : 82, '#b8860b', n, q.v + 'V');
    if (/holder/.test(n)) { const k = parseInt(n) || 2; return body(60, 20, 240, k * 44 + 14, 8, '#17191c') + Array.from({ length: k }, (_, i) => body(80, 28 + i * 44, 195, 36, 10, '#b8860b') + R(i % 2 ? 70 : 275, 38 + i * 44, 10, 16, 2, 'url(#a-m)') + T(177, 51 + i * 44, 'AA 1.5V', 11)).join('') + P('M300 40h40', '#d23b33', 5) + P('M300 60h40', '#111', 5); }
    if (/^CR2|LR44/.test(n)) return C(180, 108, 78, 'url(#a-m)', 'stroke="#6b737c"') + C(180, 108, 66, 'none', 'stroke="#8a929b" stroke-width="2"') + T(180, 100, n.split(' ')[0], 22, '#2a2f35') + T(180, 128, q.v + 'V  +', 15, '#2a2f35');
    if (/CR123/.test(n)) return cell(95, 55, 165, 108, '#7a1f1a', 'CR123A', '3V');
    if (n === '9V battery') return body(120, 45, 120, 165, 8, '#1b1d20') + R(120, 80, 120, 60, 0, '#b8860b') + T(180, 118, '9V', 30) + C(150, 36, 13, 'url(#a-m)') + body(196, 22, 28, 26, 4, 'url(#a-m)') + T(150, 66, '+', 16) + T(210, 66, '−', 16);
    if (/LiPo/.test(n)) return body(55, 55, 225, 110, 12, '#c9ced6') + body(85, 55, 165, 110, 2, '#1c3f8f') + T(167, 105, n.replace(' LiPo', ''), 17) + T(167, 130, 'Li-Po battery', 11) + P('M280 90c30 0 30 -30 60 -30', '#d23b33', 6) + P('M280 130c30 0 30 30 60 30', '#111', 6);
    if (/pack/.test(n)) return body(45, 55, 250, 110, 10, '#1f5f8a') + [0, 1].map(i => body(60, 66 + i * 48, 220, 40, 16, '#2f9e6a') + T(170, 91 + i * 48, '18650', 13)).join('') + P('M295 85h45', '#d23b33', 6) + P('M295 135h45', '#111', 6);
    if (/lead|LiFePO/.test(n)) return body(70, 60, 220, 140, 6, '#2a2d33') + body(96, 40, 30, 22, 3, '#d23b33') + body(234, 40, 30, 22, 3, '#222') + T(180, 125, q.v + 'V', 34) + T(180, 160, /LiFe/.test(n) ? 'LiFePO4' : 'Sealed lead acid', 12) + T(111, 55, '+', 14) + T(249, 55, '−', 14);
    if (/power bank/.test(n)) return body(70, 40, 220, 140, 20, '#3a3f46') + F.usb(266, 90, 30, 34) + [0, 1, 2, 3].map(i => C(100 + i * 18, 160, 4, '#4da3ff')).join('') + T(170, 112, 'USB 5V', 22);
    return body(50, 40, 260, 140, 10, '#3a3f46') + R(68, 58, 130, 50, 4, '#06140c') + T(133, 94, q.v.toFixed(2), 30, '#5dffa0') + C(245, 80, 22, '#22262b') + P('M245 80v-18', '#eee', 4) + C(110, 148, 12, '#d23b33') + C(170, 148, 12, '#111') + T(110, 172, '+', 12) + T(170, 172, '−', 12) + T(250, 150, 'DC SUPPLY', 11);
  }
  if (d.kind === 'solar') return body(40, 30, 280, 160, 6, 'url(#a-m)') + R(52, 42, 256, 136, 2, '#13245c') + Array.from({ length: 6 }, (_, i) => R(52 + (i + 1) * 36, 42, 2, 136, 0, '#8fa3d9')).join('') + [88, 133].map(y => R(52, y, 256, 1.5, 0, '#5f74b0')).join('');
  if (/ servo$/i.test(n)) return null;
  if (d.kind === 'motor') {
    if (/Lamp/.test(n)) return body(150, 135, 60, 55, 4, 'url(#a-m)') + P('M150 148h60M150 162h60M150 176h60', '#777', 2) + C(180, 85, 55, '#fff3c4', 'opacity=".9"') + P('M165 135l8 -45l7 20l7 -20l8 45', '#c9862f', 3);
    if (/buzzer/i.test(n) && !/disc/.test(n)) return P('M162 150v60M198 150v45') + body(115, 55, 130, 100, 14, '#17181b') + C(180, 72, 10, '#000') + T(180, 118, q.v + 'V', 16) + T(162, 205, '+', 14);
    if (/disc/.test(n)) return C(180, 108, 85, '#d4af37') + C(180, 108, 60, '#e9e9e4') + P('M200 90l120 -40', '#d23b33', 3) + P('M250 130l80 20', '#111', 3);
    if (/Speaker/.test(n)) return C(180, 108, 96, 'url(#a-m)') + C(180, 108, 80, '#1c1e22') + C(180, 108, 56, '#2a2d33') + C(180, 108, 24, '#3a3f46') + T(180, 112, q.ohm + 'Ω', 14);
    if (/Siren/.test(n)) return P('M90 60l110 30v40l-110 30z', '#8e2620', 3, '#d23b33') + body(200, 80, 70, 60, 8, '#d23b33') + T(235, 115, '12V', 14);
    if (/Fan/.test(n)) return body(80, 10, 200, 200, 14, '#17191c') + C(180, 110, 88, '#0b0d10') + Array.from({ length: 7 }, (_, i) => `<path d="M180 110q45 -20 40 -75q-45 0 -52 70z" fill="#3a3f46" transform="rotate(${i * 51} 180 110)"/>`).join('') + C(180, 110, 30, '#24272c') + T(180, 114, q.v + 'V', 13);
    if (/BO gear/.test(n)) return body(50, 70, 170, 90, 12, '#f2c200') + body(215, 80, 90, 70, 14, 'url(#a-m)') + body(90, 40, 22, 34, 4, '#eee') + body(90, 156, 22, 34, 4, '#eee') + T(135, 122, 'TT gear motor', 13, '#222') + P('M305 95h30', '#d23b33', 5) + P('M305 135h30', '#111', 5);
    if (/N20|JG/.test(n)) return body(40, 80, 80, 64, 5, '#c9a227') + R(14, 104, 30, 16, 3, 'url(#a-m)') + body(120, 80, 150, 64, 14, 'url(#a-m)') + body(266, 90, 20, 44, 3, '#1b1d20') + T(195, 118, q.v + 'V', 15, '#222') + P('M286 100h50', '#d23b33', 4) + P('M286 126h50', '#111', 4);
    if (/Water|Peristaltic|Air pump|valve|Solenoid/.test(n)) return body(80, 60, 170, 120, 24, /Solenoid [0-9]|lock/.test(n) ? 'url(#a-m)' : /valve/.test(n) ? '#e9e9e4' : '#2b2f36') + body(250, 100, 70, 36, 6, '#cfd3d8') + body(150, 26, 34, 40, 5, '#cfd3d8') + T(165, 125, q.v + 'V', 18, /valve|lock|Solenoid [0-9]/.test(n) ? '#222' : '#fff');
    if (/Peltier/.test(n)) return body(80, 45, 180, 140, 3, '#f1f0ea') + T(170, 115, 'TEC1-12706', 17, '#333') + P('M260 90h80', '#d23b33', 4) + P('M260 140h80', '#111', 4);
    if (/Heating|Nichrome|Electromagnet|vibration|Coin/.test(n)) return /Coin/.test(n) ? C(170, 108, 62, 'url(#a-m)') + C(170, 108, 40, '#aab1ba') + P('M225 130h110', '#d23b33', 4) + P('M220 145h115', '#2f62c9', 4) : /Nichrome/.test(n) ? P('M30 108' + 'q8 -30 16 0q8 30 16 0'.repeat(9) + 'h20', '#c9ced4', 5) : /Electro/.test(n) ? body(120, 50, 120, 130, 10, 'url(#a-m)') + C(180, 115, 30, '#777') + T(180, 80, q.v + 'V', 15, '#222') : body(60, 50, 240, 120, 10, '#8a1f1a') + P('M80 70h200v18h-200v18h200v18h-200v18h200', '#e8b21d', 4);
    return body(70, 64, 190, 92, 34, 'url(#a-m)', 'stroke="#6b737c"') + R(36, 103, 36, 14, 3, 'url(#a-m)') + body(250, 72, 30, 76, 8, /130/.test(n) ? '#e9e9e4' : '#1b1d20') + P('M280 90h55', '#d23b33', 5) + P('M280 130h55', '#111', 5) + T(165, 116, n.replace(' motor', ''), 16, '#222');
  }
  if (d.kind === 'switch') {
    if (/Screw terminal/.test(n)) { const k = d.pins.length, W = Math.min(28, 320 / k); return Array.from({ length: k }, (_, i) => body(180 - k * W / 2 + i * W, 60, W - 1, 100, 3, '#2063c4') + C(180 - k * W / 2 + i * W + W / 2, 92, W * .32, 'url(#a-m)') + P(`M${180 - k * W / 2 + i * W + W * .3} ${92 + W * .2}l${W * .4} -${W * .4}`, '#555', 2) + R(180 - k * W / 2 + i * W + W * .2, 130, W * .6, 20, 2, '#0b1a33') + R(180 - k * W / 2 + i * W + W / 2 - 2, 160, 4, 40, 1, 'url(#a-m)')).join(''); }
    if (/DIP/.test(n)) { const k = d.pins.length / 2, W = 44; return body(180 - k * W / 2 - 8, 60, k * W + 16, 100, 4, '#c0392b') + Array.from({ length: k }, (_, i) => R(180 - k * W / 2 + i * W + 10, 74, 24, 72, 2, '#7a1f1a') + body(180 - k * W / 2 + i * W + 12, 76, 20, 32, 2, '#f2f2f2') + T(180 - k * W / 2 + i * W + 22, 175, String(i + 1), 11) + R(180 - k * W / 2 + i * W + 18, 40, 8, 20, 1, 'url(#a-m)') + R(180 - k * W / 2 + i * W + 18, 160, 8, 8, 1, 'url(#a-m)')).join(''); }
    if (/Push button|Membrane|Latching/.test(n)) return [120, 240].map(x => R(x - 6, 150, 12, 50, 2, 'url(#a-m)')).join('') + body(100, 45, 160, 115, 8, 'url(#a-m)') + body(108, 52, 144, 100, 6, '#22252a') + C(180, 102, 38, /Latch/.test(n) ? '#2f62c9' : '#d23b33') + shine(142, 64, 76, 76, 38) + [[122, 66], [238, 66], [122, 138], [238, 138]].map(p => C(...p, 5, '#777')).join('');
    if (/Toggle|Changeover/.test(n)) return [145, 180, 215].slice(0, d.pins.length === 3 ? 3 : 2).map(x => R(x - 5, 160, 10, 45, 2, 'url(#a-m)')).join('') + body(120, 100, 120, 66, 5, '#1f63c9') + body(152, 78, 56, 24, 3, 'url(#a-m)') + P('M180 80l30 -62', 'url(#a-m)', 16) + P('M180 80l30 -62', '#c9ced4', 12);
    if (/Rocker/.test(n)) return body(105, 50, 150, 120, 8, '#17181b') + body(125, 65, 110, 90, 6, '#2a2d33') + T(180, 100, '—', 26) + T(180, 140, '○', 20) + [150, 210].map(x => R(x - 7, 170, 14, 36, 2, 'url(#a-m)')).join('');
    if (/Slide/.test(n)) return [140, 180, 220].slice(0, d.pins.length).map(x => R(x - 5, 140, 10, 55, 2, 'url(#a-m)')).join('') + body(95, 85, 170, 60, 4, 'url(#a-m)') + body(135, 45, 36, 44, 3, '#1b1d20');
    if (/Limit|Micro/.test(n)) return body(90, 75, 180, 95, 6, '#17181b') + P('M110 62L280 34', '#c9ced4', 7) + C(284, 34, 12, '#d23b33') + body(130, 62, 18, 16, 3, '#d23b33') + [115, 180, 245].slice(0, d.pins.length === 3 ? 3 : 2).map(x => R(x - 7, 170, 14, 34, 2, 'url(#a-m)')).join('') + T(180, 128, /KW11/.test(n) ? 'KW11' : '5A 250V', 14);
    if (/Reed|reed/.test(n)) return leads() + body(100, 88, 160, 40, 20, '#cfe8ee', 'opacity=".55"') + P('M110 104h85M165 112h85', '#8a929b', 5);
    return P('M160 150v55M200 150v55') + body(115, 55, 130, 100, 14, '#3a3f46') + C(180, 100, 28, 'url(#a-m)') + T(180, 190, n, 11);
  }
  if (d.kind === 'relay') return [110, 150, 190, 230, 265].map(x => R(x - 5, 165, 10, 38, 1, 'url(#a-m)')).join('') + (/SRD/.test(n) ? body(85, 30, 200, 140, 4, '#1e6fd0') + T(185, 75, 'SONGLE', 24) + T(185, 105, `SRD-${String(q.v).padStart(2, '0')}VDC-SL-C`, 15) + T(185, 135, '10A 250VAC · 10A 30VDC', 11) : body(90, 50, 190, 118, 5, /Reed/.test(n) ? '#1b1d20' : '#2a2d33') + T(185, 100, n, 14) + T(185, 128, q.v + 'V coil', 12));
  if (/LM393 sensor/.test(n)) return board({ x: 80, w: 200, color: '#1d4f9e', bottom: d.pins, parts: F.chip(155, 90, 50, 34, 'LM393') + F.pot(105, 80) + F.led(235, 95) });
  if (/Load cell/.test(n)) return body(40, 80, 280, 60, 4, 'url(#a-m)') + C(70, 110, 9, '#333') + C(290, 110, 9, '#333') + C(150, 110, 20, '#555') + C(210, 110, 20, '#555') + R(150, 100, 60, 20, 0, '#555') + ['#d23b33', '#111', '#fff', '#2f9e44'].map((c, i) => P(`M180 140c0 40 ${-40 + i * 30} 30 ${-60 + i * 42} 65`, c, 4)).join('') + T(180, 70, n.split(' ')[2], 13);
  if (/Thermocouple|PT100|SCT-013|probe|waterproof/i.test(n) && !/US|JSN|MAX/.test(n)) return P('M60 108c60 -60 130 70 210 0', '#24272b', 10) + body(20, 94, 70, 28, 12, 'url(#a-m)') + (/SCT/.test(n) ? body(240, 60, 90, 96, 14, '#1f63c9') + C(285, 108, 20, '#0b0d10') : ['#d23b33', '#e8c81e', '#111'].map((c, i) => P(`M270 108l60 ${-24 + i * 24}`, c, 4)).join(''));
  if (/Piezo sensor|Vibration piezo/i.test(n)) return C(180, 108, 85, '#d4af37') + C(180, 108, 60, '#e9e9e4');
  if (/Brushless motor/.test(n)) return body(100, 45, 150, 130, 16, '#c0392b') + body(100, 70, 150, 80, 0, '#1b1d20') + Array.from({ length: 7 }, (_, i) => R(110 + i * 20, 72, 10, 76, 0, '#c8702a')).join('') + R(250, 100, 70, 16, 3, 'url(#a-m)') + ['#d23b33', '#e8c81e', '#111'].map((c, i) => P(`M100 ${80 + i * 30}H40`, c, 6)).join('');
  if (/stepper/i.test(n) && d.kind === 'load') return /28BYJ|35BYJ|mini/.test(n) ? C(165, 118, 82, 'url(#a-m)') + C(165, 70, 20, '#d4af37') + R(158, 46, 14, 34, 2, '#d4af37') + body(225, 92, 40, 62, 4, '#2f62c9') + ['#2f62c9', '#e05fa2', '#e8c81e', '#e8791e', '#d23b33'].map((c, i) => P(`M265 ${100 + i * 11}h70`, c, 4)).join('') + T(150, 150, '28BYJ-48 5V', 13, '#222') : body(95, 25, 170, 170, 10, '#1b1d20') + R(95, 25, 170, 28, 6, 'url(#a-m)') + R(95, 167, 170, 28, 6, 'url(#a-m)') + C(180, 110, 46, 'url(#a-m)') + C(180, 110, 11, '#555') + [[115, 39], [245, 39], [115, 181], [245, 181]].map(p => C(...p, 6, '#333')).join('');
  return null;
}

/* everything else is a circuit board: colour by group, main part by kind */
function generic(d, t, b) {
  const n = d.name, c = d.cat, gas = /^MQ-/.test(n);
  let parts;
  if (gas) parts = F.mq(180, 92, 52) + F.pot(70, 70) + F.chip(72, 112, 26, 18, 'LM393') + F.led(272, 80, '#ff453a', 'PWR') + F.led(272, 120, '#2fd45a', 'DO');
  else if (c === 'gps') parts = F.can(60, 62, 90, 84, n.split(' ')[0]) + F.patch(225, 55, 98) + P('M150 104h75', '#222', 3);
  else if (/camera|CAM|OpenMV|Husky|Pixy|AI board|ArduCAM/.test(n)) parts = F.cam(163, 70) + F.usd(70, 75) + F.chip(250, 85, 44, 40, 'MCU');
  else if (c === 'displays' && /7219|matrix|panel|RGB matrix|8×8/.test(n)) parts = body(110, 36, 140, 140, 4, '#1b1d20') + Array.from({ length: 64 }, (_, i) => C(122 + i % 8 * 16.5, 48 + (i / 8 | 0) * 16.5, 6, [9, 14, 18, 21, 28, 35, 42, 45, 49, 54].includes(i) ? '#ff453a' : '#4a2a28')).join('');
  else if (c === 'displays' && /WS28|SK68|APA/.test(n)) parts = Array.from({ length: 6 }, (_, i) => body(50 + i * 46, 90, 30, 30, 3, '#f1f1ee') + C(65 + i * 46, 105, 10, ['#ff453a', '#ffd60a', '#2fd45a', '#4da3ff', '#8e5bd9', '#fff'][i])).join('');
  else if (c === 'displays' && /1637|1638|16K33|8-digit|segment|bar/i.test(n)) parts = body(70, 65, 220, 80, 4, '#17181b') + T(180, 122, '12:34', 50, '#ff453a', 'middle', 700, 'font-family="monospace"');
  else if (c === 'displays') parts = F.screen(70, 52, 220, 108, [short(n)], /paper/.test(n) ? '#e9e9e4' : /LCD/.test(n) ? '#2451d1' : '#07101f', /paper/.test(n) ? '#222' : '#cfe4ff');
  else if (/relay module/.test(n)) { const k = Math.min(8, parseInt(n) || 1); parts = Array.from({ length: k }, (_, i) => { const cw = Math.min(62, 280 / Math.ceil(k / (k > 4 ? 2 : 1))); const per = k > 4 ? Math.ceil(k / 2) : k, x = 180 - per * cw / 2 + i % per * cw, y = k > 4 ? 52 + (i / per | 0) * 54 : 74; return body(x + 3, y, cw - 6, 46, 2, '#1e6fd0') + T(x + cw / 2, y + 28, 'SRD', 9); }).join(''); }
  else if (/keypad/i.test(n)) { const cols = /4×4/.test(n) ? 4 : /4×3/.test(n) ? 3 : 4, rows = /1×4|5-key/.test(n) ? 1 : 4; parts = Array.from({ length: cols * rows }, (_, i) => body(180 - cols * 22 + i % cols * 44 + 4, 105 - rows * 17 + (i / cols | 0) * 34, 36, 28, 4, '#c9ced4') + T(180 - cols * 22 + i % cols * 44 + 22, 124 - rows * 17 + (i / cols | 0) * 34, rows === 1 ? String(i + 1) : cols === 3 ? '123456789*0#'[i] : '123A456B789C*0#D'[i] || '', 14, '#222')).join(''); }
  else if (/joystick/i.test(n)) parts = body(130, 55, 100, 100, 10, '#1b1d20') + C(180, 105, 34, '#2a2d33') + C(180, 105, 22, '#3a3f46');
  else if (/encoder/i.test(n)) parts = body(140, 68, 80, 74, 4, 'url(#a-m)') + C(180, 105, 24, '#8a929b') + C(180, 105, 16, 'url(#a-m)');
  else if (/RFID|NFC|RC522|RDM/.test(n)) parts = P('M60 55h150v100h-150zM72 67h126v76h-126z', '#c9a449', 3) + F.chip(245, 82, 44, 40, n.split(' ')[0]);
  else if (/Hall effect switch|SS49E/.test(n)) return threeLeg({ name: n, pins: d.pins.slice(0, 3), kind: 'ic', look: 'to92' });
  else if (/radio|LoRa|Bluetooth|BLE|WiFi|XBee|ZigBee|GSM|4G|NB-IoT|433|315|receiver|transmitter|ESP-/.test(n)) parts = F.can(80, 62, 110, 86, short(n).split(' ')[0]) + (/GSM|4G|NB-IoT/.test(n) ? F.usd(215, 70) + F.sma(300, 160) : /LoRa|XBee|433|315|radio|nRF/.test(n) ? F.sma(298, 92) + F.chip(220, 85, 40, 36, 'MCU') : F.ant(222, 60, 70)) + F.led(220, 140, '#4da3ff');
  else if (c === 'motors') parts = F.sink(130, 45, 100, 45) + F.chip(150, 105, 60, 34, n.split(' ')[0]) + F.screw(50, 68, 3, true) + F.cap(270, 110, 22);
  else if (c === 'power') parts = F.coil(160, 85, '470') + F.chip(92, 90, 36, 34, n.split(' ')[0]) + F.cap(245, 100, 20) + F.pot(62, 62) + F.screw(296, 75, 2, true);
  else if (c === 'boards') parts = F.chip(150, 80, 56, 56, short(n).split(' ')[0]) + F.usb(312, 95, 32, 30) + F.xtal(100, 98) + F.btn(250, 100, 'RST') + F.led(70, 100, '#2fd45a', 'PWR');
  else parts = F.chip(155, 78, 50, 46, n.split(' ')[0]) + F.smd(115, 85) + F.smd(115, 110) + F.smd(235, 85) + F.smd(235, 110) + F.led(280, 98, '#ff453a', 'PWR');
  return board({ color: gas ? '#1d4f9e' : PCB[c] || '#14323f', top: t, bottom: b, parts: parts });
}

/* which pins are along the top and bottom */
function layout(d) { return { ...rowsOf(d), src: SRC[d.name] }; }
function rowsOf(d) {
  const det = D[d.name];
  if (det) return { top: w(det[0]), bottom: w(det[1]), checked: det[3] !== false, aka: AKA[d.name] };
  if (PRINTED[d.name]) return { top: [], bottom: w(PRINTED[d.name]), checked: false };
  if (d.shape === 'dip') { const n = d.pins.length / 2; return { top: d.pins.slice(n).reverse(), bottom: d.pins.slice(0, n), checked: true, chip: true }; }
  if (d.shape === 'two' || d.shape === 'row') return { top: [], bottom: [...d.pins], checked: d.shape === 'two' };
  if (/ servo$/i.test(d.name) && d.kind === 'module') return { top: [], bottom: w('GND VCC SIG'), checked: false };
  if (d.kind === 'mcu') { const h = Math.ceil(d.pins.length / 2); return { top: d.pins.slice(h).map(x => x.replace(/^GND\d/, 'GND')), bottom: d.pins.slice(0, h).map(x => x.replace(/^GND\d/, 'GND')), checked: false }; }
  return { top: [], bottom: [...d.pins], checked: false };
}
function draw(d, value) {
  const l = layout(d), det = D[d.name];
  let s = det ? det[2](l.top, l.bottom) : null;
  if (s === null && d.shape === 'dip') s = dip(d);
  if (s === null && d.shape === 'two') s = two(d, value) ?? object(d);
  if (s === null && d.shape === 'row' && ['bjt', 'mos', 'reg', 'pot'].includes(d.kind)) s = threeLeg(d);
  if (s === null && d.kind === 'seg7') s = lamps(d);
  if (s === null) s = object(d);
  if (s === null && / servo$/i.test(d.name)) s = D['SG90 servo'][2]().replace(/Tower Pro/, short(d.name).replace(' servo', '')).replace(/Micro Servo 9g {2}SG90/, 'servo');
  if (s === null && d.shape === 'two') s = leads() + body(110, 80, 140, 56, 10, '#3a3f46') + T(180, 114, d.name, 11);
  if (s === null) s = generic(d, l.top, l.bottom);
  return `<svg viewBox="0 0 360 220" role="img" aria-label="${E(d.name)}">${DEFS}${s}</svg>`;
}
return { draw, layout };
})();
if (typeof module !== 'undefined') module.exports = { ART };
