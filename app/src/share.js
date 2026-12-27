/* ---------- version 2.6: share a circuit as one picture (drawing on top, lists below) or as text ---------- */
function shareLists() {
  const steps = buildSteps(), placed = s => s.wire !== undefined || BYID[partById(s.part).part].shape !== 'mod' || holesOf(partById(s.part));
  return [
    ['Parts', Object.entries(needs(DB.cur)).map(([k, n]) => `${n} × ${needLabel(k)}`)],
    ['Where the parts go', steps.filter(s => s.part !== undefined && placed(s)).map(s => s.text)],
    ['Connections', steps.filter(s => s.wire !== undefined).map(s => s.text)],
    ...DB.cur.parts.filter(p => p.state.prog).map(p => ['Program', progLines(p.state.prog, '', id => tagOf(partById(id)))]),
  ].filter(x => x[1].length);
}
const shareText = () => [DB.cur.name, ...shareLists().map(([h, list]) => h + '\n' + list.map(x => '• ' + x).join('\n'))].join('\n\n');
function wrap(text, max) {
  const out = ['']; for (const w of text.split(' ')) { const t = (out.at(-1) + ' ' + w).trim(); if (t.length > max && out.at(-1)) out.push(w); else out[out.length - 1] = t; } return out;
}
function shareSVG() {
  const { x0, y0, x1, y1 } = bounds(ROWS + 1), x = x0 - 20, w = x1 - x0 + 40, big = w / 600, line = 20 * big;    // letters grow with the drawing
  let y = y1 + 20, s = '';
  for (const [head, list] of shareLists()) {
    y += line * 1.8; s += T(x + 24, y, head, 17 * big, '#fff', 'start', 700); y += line * .3;
    for (const item of list) wrap(item, 62).forEach((t, i) => { y += line; s += (i ? '' : C(x + 28, y - 5 * big, 2.5 * big, '#8fe3b0')) + T(x + 24 + 16 * big, y, t, 14 * big, '#dfe6ee', 'start', 400); });
  }
  const top = y0 - 30 - 34 * big, h = y + line * 1.5 - top;
  return { w, h, svg: `<g font-family="system-ui,sans-serif">${R(x, top, w, h, 0, '#14171b')}${T(x + 24, top + 32 * big, DB.cur.name, 22 * big, '#fff', 'start', 700)}${boardsSVG()}${drawItems().flat().join('')}${s}</g>`, box: `${x} ${top} ${w} ${h}` };
}
async function sharePicture() {
  const { w, h, svg, box } = shareSVG(), k = Math.min(2.5, Math.sqrt(14e6 / (w * h)), 12000 / h), W = Math.round(w * k), H = Math.round(h * k);   // phones refuse much larger pictures
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${box}">${svg}</svg>`);
  await img.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H);
  return c.toDataURL('image/png');
}
async function sendPicture() {
  closeSheet(); toast('Making the picture…');
  try {
    const url = await sharePicture();
    if (window.Phone) Phone.sharePicture(url.slice(url.indexOf(',') + 1)); else { const a = document.createElement('a'); a.href = url; a.download = 'workbench-circuit.png'; a.click(); }
  } catch (e) { console.log('share', e.message); toast('The picture could not be made.'); }
}
function shareSheet() {
  if (!DB.cur.parts.length) return toast('Put something on the bench first.');
  sheet(`<h3>Share "${esc(DB.cur.name)}"</h3><p class="dim">The picture shows the bench, with the parts and connections listed below it.</p><div class="bar"><button class="primary" id="shpic">Picture</button><button id="shtext">List as text</button><button data-close>Cancel</button></div>`, {
    shpic: sendPicture,
    shtext: () => { closeSheet(); window.Phone ? Phone.shareText(shareText()) : navigator.clipboard.writeText(shareText()); },
  });
}
/* ---------- version 2.9: the whole circuit as exact text for an AI chat, with the picture as support ---------- */
function aiText() {
  const c = circuit(), cur = DB.cur, out = [], add = (head, list) => out.push(head, ...list, ''), part = id => partById(id), boardsHere = c.parts.filter(p => canProgram(p.def));
  // all GND pins of one board are the same metal, so they count as one connection here
  const net = joined({ parts: c.parts, wires: [...c.wires, ...c.parts.filter(p => p.def.kind === 'mcu').flatMap(p => { const g = p.pins.filter((_, i) => /^GND/.test(p.def.pins[i])); return g.slice(1).map(x => [g[0], x]); })] });
  const nets = new Map(); c.parts.forEach(p => p.pins.forEach((t, i) => { const n = net(t); nets.has(n) || nets.set(n, []); nets.get(n).push([p, i]); }));
  const LEG = { a: 'leg 1', b: 'leg 2', A: 'A (+, long leg)', K: 'K (−, short leg)' }, pin = ([p, i]) => `${tagOf(part(p.id))} ${LEG[p.def.pins[i]] || 'pin ' + p.def.pins[i]}`;
  const real = [...nets].filter(([, l]) => new Set(l.map(pin)).size > 1), idOf = new Map(real.map(([n], k) => [n, 'Line ' + (k + 1)])), whereIs = (p, i) => idOf.get(net(p.pins[i])) || 'nothing';
  const value = p => { const k = p.def.edit, v = k && (p.state.value ?? p.def.p[{ volt: 'v', ohm: 'ohm', farad: 'f', henry: 'h' }[k]]); return v ? si(v, UNIT[k]) : ''; };
  add('CIRCUIT FROM THE WORKBENCH APP', [`Project: ${cur.name}`, 'This text is exact and complete. A picture may come with it, but the picture is only support. If they differ, trust this text.']);
  add('MY GOAL', [String(cur.goal || '').trim() || '(Not written. Ask me what I want to do before anything else.)']);
  add('PARTS', c.parts.map((p, k) => `${k + 1}. ${tagOf(part(p.id))}${value(p) ? ': ' + value(p) : ''}${p.def.kind === 'switch' ? ` (now ${p.state.on ? 'on' : 'off'})` : ''}${p.def.slide ? ` (${p.def.slide}: ${p.state.x ?? (p.def.kind === 'solar' ? 80 : 50)}%)` : ''}`));
  add('CONNECTIONS, PIN TO PIN', ['Everything on one line is joined together. Line 1, Line 2 … are only names for them, not pins.', ...real.map(([n, l]) => `${idOf.get(n)}: ${[...new Set(l.map(pin))].join(' = ')}`), ...(real.length ? [] : ['Nothing is connected yet.'])]);
  const open = c.parts.map(p => [p, [...new Set(p.pins.map((_, i) => i).filter(i => !idOf.has(net(p.pins[i]))).map(i => p.def.pins[i]))]]).filter(x => x[1].length);
  if (open.length) add('PINS CONNECTED TO NOTHING', open.map(([p, l]) => `${tagOf(part(p.id))}: ${l.map(x => LEG[x] || x).join(', ')}`));
  const res = c.parts.filter(p => p.model === 'res'); add('RESISTORS', res.length ? res.map(p => `${tagOf(part(p.id))}: ${value(p) || si(p.def.p.ohm, 'Ω')}, between ${whereIs(p, 0)} and ${whereIs(p, 1)}`) : ['None.']);
  const power = c.parts.flatMap(p => {
    const q = p.def.p, name = tagOf(part(p.id)), v = q.pwr && p.def.pins.indexOf(q.pwr);
    if (p.model === 'battery' || p.model === 'solar') return [`${name}: gives ${value(p) || si(q.v, 'V')}. + is on ${whereIs(p, 0)}, − is on ${whereIs(p, 1)}.`];
    if (p.def.kind === 'mcu') return [`${name}: the app treats it as always powered, as if by USB. ${p.def.pins.map((x, i) => /^(3V3|5V|VIN|VBUS)$/.test(x) ? `${x} is on ${whereIs(p, i)}` : '').filter(Boolean).join(', ')}. Its pins take ${q.io} V.`];
    if (p.def.kind === 'module') return [`${name}: needs ${q.vcc[0]} to ${q.vcc[1]} V on ${q.pwr}, about ${q.ma} mA. ${q.pwr} is on ${whereIs(p, v)}${p.def.pins.includes('GND') ? `, GND is on ${whereIs(p, p.def.pins.indexOf('GND'))}` : ''}.`];
    if (p.def.kind === 'hbridge') { const vm = q.five ? '12V' : 'VM'; return [`${name}: motor supply ${q.vcc[0]} to ${q.vcc[1]} V on ${vm}. ${vm} is on ${whereIs(p, p.def.pins.indexOf(vm))}, GND is on ${whereIs(p, p.def.pins.indexOf('GND'))}. It loses about ${q.drop} V.`]; }
    if (p.def.kind === 'motor') return [`${name}: made for ${q.v} V.`];
    return q.vmax ? [`${name}: takes ${q.vmax} V at most.`] : [];
  });
  add('POWER', power.length ? power : ['There is no power source.']);
  for (const p of boardsHere) {
    const name = tagOf(part(p.id)), hand = Object.entries(p.state.pins || {}), used = new Set();
    if (!p.state.prog) { add(`PROGRAM ON ${name}`, ['No program yet.', ...hand.map(([x, st]) => `Pin ${x} is set to ${st} by hand.`)]); continue; }
    progEach(p.state.prog, b => { if (!isDevice(b)) return; const l = hookup(c, p, b), pins = Object.entries(l.pins).map(([x, q]) => `${x} = ESP32 pin ${q}`).join(', '); used.add(`${tagOf(part(b.id))}${b.t === 'motor' ? ' motor ' + b.side : ''}: ${l.problem ? 'PROBLEM: ' + l.problem : pins + (l.note ? '. ' + l.note : '')}`); });
    add(`PROGRAM ON ${name}`, ['Made of blocks. It runs from top to bottom, then starts again. › marks what is inside a block. A sensor without a reading counts as "no".', ...progLines(p.state.prog, '', id => tagOf(part(id)))]);
    if (used.size) add('PINS THE PROGRAM USES FOR PARTS', [...used]);
  }
  add('WHERE IT IS ON THE BREADBOARD', ['Holes a to e of one row are joined, and f to j of one row. L+ and L− are the left rails, R+ and R− the right ones.', ...buildSteps().map(s => s.part === undefined ? s.text : s.text.replace(partById(s.part).part + ':', () => tagOf(partById(s.part)) + ':'))]);
  const found = check(); add('WHAT THE APP FOUND WHEN IT CHECKED THIS', found.length ? found.map(x => x.text) : ['No mistakes, as far as it can calculate.']);
  add('INSTRUCTIONS FOR THE AI', [
    '1. Use only the parts, pins and connections written above. Do not guess or invent any. If something is missing or unclear, ask me first.',
    '2. Check safety before anything else: more than 3.3 V on an ESP32 pin, a missing shared GND, missing resistors, wrong supply voltage, motors or servos powered from a pin.',
    '3. If a wire or part should change, tell me exactly which pin or hole to which pin or hole, and why. I decide, so do not assume it is done.',
    '4. The app is a simplified simulator and its sensor readings are pretend. Real parts can have another pin order, so tell me when I should read the letters on the part.',
    '5. Any code must use exactly the pins above.',
    '6. Then help me reach my goal, step by step, in simple words.']);
  return out.join('\n').trim() + '\n';
}
function aiSheet() {
  if (!DB.cur.parts.length) return toast('Put something on the bench first.');
  sheet(`<h3>Copy for AI</h3><p class="dim">What do you want help with?</p><textarea id="goal" maxlength="2000" placeholder="For example: make my rover stop before a wall">${esc(DB.cur.goal || '')}</textarea>
    <div class="bar"><button class="primary" id="aicopy">1. Copy the text</button><button id="aipic">2. Send the picture</button><button data-close>Close</button></div>
    <small>Paste the text into your AI chat, then add the picture. The text is exact and is what the AI must trust. The picture only helps it see the bench.</small>`, {
    aicopy: () => { try { const t = aiText(); window.Phone ? Phone.copy(t) : navigator.clipboard.writeText(t).then(() => copied(true), () => copied(false)); } catch (e) { console.log('ai text', e.message); copied(false); } },
    aipic: sendPicture,
  });
  $('#goal').oninput = e => { e.target.value.trim() ? DB.cur.goal = e.target.value : delete DB.cur.goal; store(); };
}
const copied = done => toast(done ? 'Copied. Now paste it into your AI chat.' : 'The text could not be copied.');
