/* ---------- the block editor: a sheet for the selected ESP32 ---------- */
let progPart = null, progSnapped = false, adding = null;
const NEW_BLOCK = { set: () => ({ t: 'set', pin: '23', v: 1 }), wait: () => ({ t: 'wait', ms: 500 }), repeat: () => ({ t: 'repeat', n: 3, do: [] }), if: () => ({ t: 'if', pin: '4', is: 'high', yes: [], no: [] }),
  sense: () => { const p = onBench(d => SENSORS[d.name])[0]; if (!p) return 'Put a sensor on the bench first: HC-SR04, DHT22, BMP280, MPU-6050, DS18B20 or NEO-6M GPS.'; const read = Object.keys(SENSORS[p.part].reads)[0]; return { t: 'if', id: p.id, read, ...firstAsk(p.part, read), yes: [], no: [] }; },
  motor: () => { const p = onBench(d => d.name === DRIVER)[0]; return p ? { t: 'motor', id: p.id, side: 'A', way: 'forward', pct: 60 } : 'Put an L298N motor driver on the bench first.'; },
  servo: () => { const p = onBench(d => d.name === SERVO_PART)[0]; return p ? { t: 'servo', id: p.id, deg: 90 } : 'Put an SG90 servo on the bench first.'; } };
const onBench = test => DB.cur.parts.filter(p => test(BYID[p.part]));
const firstAsk = (name, read) => read === 'distance' ? { is: 'below', v: 20 } : SENSORS[name].reads[read].yes ? { is: 'above', v: 0 } : { is: 'above', v: SENSORS[name].reads[read].def };
let progCirc = null;          // the wiring, looked up once for every drawing of the blocks
// the parts a block can use. One that was deleted stays visible, so the block never changes by itself.
const partPick = (b, test) => { const list = onBench(test).map(p => [String(p.id), esc(shortTag(p))]); return pick('id', b.id, list.some(x => x[0] === String(b.id)) ? list : [[String(b.id), 'Deleted part'], ...list]); };
function sensorSay(b) {
  const name = partById(b.id)?.part, reads = SENSORS[name]?.reads, r = reads?.[b.read], part = partPick(b, d => SENSORS[d.name]); if (!r) return `<span>If</span>${part}`;
  return `<span>If</span>${part}${pick('read', b.read, Object.entries(reads).map(([k, x]) => [k, x.name]))}<span>is</span>${pick('is', b.is, r.yes ? [['above', 'Yes'], ['below', 'No']] : [['above', 'Above'], ['below', 'Below']])}${r.yes ? '' : `<input data-bf="v" type="number" min="${r.min}" max="${r.max}" step="${r.step}" value="${b.v}"><span>${r.unit}</span>`}`;
}
const num0 = (field, v, max) => `<input data-bf="${field}" type="number" inputmode="numeric" min="0" max="${max}" value="${v}">`;
const motorSay = b => `${partPick(b, d => d.name === DRIVER)}<span>motor</span>${pick('side', b.side, [['A', 'A'], ['B', 'B']])}${pick('way', b.way, [['forward', 'Forward'], ['back', 'Back'], ['stop', 'Stop']])}${b.way === 'stop' ? '' : `<span>speed</span>${num0('pct', b.pct, 100)}<span>%</span>`}`;
const servoSay = b => `<span>Turn</span>${partPick(b, d => d.name === SERVO_PART)}<span>to</span>${num0('deg', b.deg, 180)}<span>°</span>`;
// which pins the wires give this block, or what is missing
function hookLine(b) {
  const l = hookup(progCirc, progCirc.parts.find(p => p.id === progPart), b), pins = Object.entries(l.pins).map(([x, pin]) => `${x} on pin ${pin}`).join(', ');
  return `<small class="hook ${l.problem || b.t === 'motor' && l.note ? 'warn' : ''}">${esc(l.problem || pins + (l.note ? '. ' + l.note : ''))}</small>`;
}
// "2.yes.0" = first block inside the yes list of the third block
const progList = (prog, path) => path ? path.split('.').reduce((o, k) => o[k], prog) : prog;
const splitPath = path => { const k = path.lastIndexOf('.'); return k < 0 ? ['', +path] : [path.slice(0, k), +path.slice(k + 1)]; };
const ofV = v => `of 4095, ${(v / 4095 * 3.3).toFixed(2)} V`;
const pick = (field, now, list) => `<select data-bf="${field}">${list.map(([v, name]) => `<option value="${v}"${v === String(now) ? ' selected' : ''}>${name}</option>`).join('')}</select>`;
function blockHTML(b, path, k, last, d, depth) {
  const pins = list => progPins(d, list).map(x => [x, x]), box = (field, v, max) => `<input data-bf="${field}" type="number" inputmode="numeric" min="1" max="${max}" value="${v}">`;
  const level = b.is === 'above' || b.is === 'below';
  const say = b.t === 'motor' ? motorSay(b) : b.t === 'servo' ? servoSay(b) : b.t === 'if' && b.read !== undefined ? sensorSay(b) : b.t === 'set' ? `<span>Set pin</span>${pick('pin', b.pin, pins(PROG_OUT))}<span>to</span>${pick('v', b.v, [['1', 'High'], ['0', 'Low']])}`
    : b.t === 'wait' ? `<span>Wait</span>${box('ms', b.ms, 60000)}<span>ms</span>`
    : b.t === 'repeat' ? `<span>Repeat</span>${box('n', b.n, 999)}<span>times</span>`
    : `<span>If pin</span>${pick('pin', b.pin, pins(PROG_IN))}<span>is</span>${pick('is', b.is, [['high', 'High'], ['low', 'Low'], ...(PROG_ANALOG.includes(b.pin) ? [['above', 'Above'], ['below', 'Below']] : [])])}${level ? `${box('v', b.v, 4095)}<span class="volts">${ofV(b.v)}</span>` : ''}${PROG_OUT.includes(b.pin) && !level ? `<button data-bdo="up" class="${b.up ? 'on' : ''}">Pull-up: ${b.up ? 'on' : 'off'}</button>` : ''}`;
  const inner = b.t === 'repeat' ? listBlocks(b.do, path + '.do', d, depth + 1) : b.t === 'if' ? listBlocks(b.yes, path + '.yes', d, depth + 1) + '<span class="else">Otherwise</span>' + listBlocks(b.no, path + '.no', d, depth + 1) : '';
  return `<div class="blk ${b.t}" data-bp="${path}"><div class="say">${say}</div><div class="ops"><button data-bdo="upward" aria-label="Move up"${k ? '' : ' disabled'}>↑</button><button data-bdo="down" aria-label="Move down"${last ? ' disabled' : ''}>↓</button><button data-bdo="gone" aria-label="Delete block">✕</button></div>${isDevice(b) ? hookLine(b) : ''}${inner}</div>`;
}
function listBlocks(list, path, d, depth) {
  const more = adding === path ? `<div class="bar"><button data-bnew="set">Set pin</button><button data-bnew="wait">Wait</button>${depth < PROG_DEPTH ? '<button data-bnew="repeat">Repeat</button><button data-bnew="if">If pin</button><button data-bnew="sense">If sensor</button>' : ''}<button data-bnew="motor">Motor</button><button data-bnew="servo">Servo</button></div>` : `<button data-badd="${path}">+ Add block</button>`;
  return `<div class="blks">${list.map((b, k) => blockHTML(b, path ? path + '.' + k : String(k), k, k === list.length - 1, d, depth)).join('')}${more}</div>`;
}
function drawBlocks() {
  const p = partById(progPart), box = $('#blocks'); if (!p || !box) return; progCirc = circuit();
  box.innerHTML = listBlocks(p.state.prog || [], '', BYID[p.part], 1); caps(box); drawTip();
}
function drawTip() { const tip = lessonText(); $('#blesson').hidden = !tip; $('#blesson').textContent = tip; }
function progSheet(id) {
  progPart = id; progSnapped = false; adding = null; const p = partById(id);
  sheet(`<h3>Program</h3><p class="dim">Runs from top to bottom, then starts again.</p><p id="blesson" class="good" hidden></p><div id="blocks"></div>
    <div class="bar"><button class="primary" data-close>Done</button><button class="danger" data-bclear>Delete all blocks</button></div>
    <small>"If sensor" uses the pretend reading you set on the sensor: tap it on the bench. Without a reading the answer is no, so Otherwise runs.<br><br>A button to GND needs Pull-up on. Without it the pin reads low here, but on a real board it can jump about. Pins 0, 2, 12 and 15 also decide how a real ESP32 starts, so use others first.</small>`);
  drawBlocks();
}
// every change is made on a copy, so Undo and the running board see one whole new program
function editProg(change, redraw = drawBlocks) {
  const p = partById(progPart); if (!p) return; const next = clone(p.state.prog || []); change(next);
  if (!validProg(next, BYID[p.part])) { drawBlocks(); return toast(progCount(next) > PROG_MAX ? `${PROG_MAX} blocks is the most.` : 'That number does not fit here.'); }
  if (!progSnapped) { snap(); progSnapped = true; }
  next.length ? p.state.prog = next : delete p.state.prog; burnt = null; changed(); render(); redraw();
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if ('prog' in d) return progSheet(+d.prog);
  if ('badd' in d) { adding = d.badd; return drawBlocks(); }
  if ('bnew' in d) { const path = adding, b = NEW_BLOCK[d.bnew](); adding = null; if (typeof b === 'string') { drawBlocks(); return toast(b); } return editProg(prog => { const into = progList(prog, path); if (b.t === 'set' && into.length) b.v = into.findLast(x => x.t === 'set')?.v === 1 ? 0 : 1; into.push(b); }); }
  if ('bclear' in d) { adding = null; return editProg(prog => { prog.length = 0; }); }
  if (!('bdo' in d)) return;
  const [path, k] = splitPath(t.closest('[data-bp]').dataset.bp); adding = null;
  editProg(prog => {
    const list = progList(prog, path), b = list[k];
    if (d.bdo === 'gone') list.splice(k, 1); else if (d.bdo === 'up') b.up ? delete b.up : b.up = true;
    else { const to = k + (d.bdo === 'down' ? 1 : -1); if (list[to]) [list[k], list[to]] = [list[to], b]; }
  });
});
document.addEventListener('change', e => {
  const f = e.target.dataset.bf; if (!f) return; const [path, k] = splitPath(e.target.closest('[data-bp]').dataset.bp), v = e.target.value, num = v.trim() === '' ? NaN : +v;
  editProg(prog => {
    const b = progList(prog, path)[k], was = b.read; b[f] = ['pin', 'is', 'read', 'side', 'way'].includes(f) ? v : f === 'v' && b.read !== undefined ? num : Math.round(num);
    if (b.t !== 'if') return;
    if (b.read !== undefined) {   // another sensor or another reading starts with a number that fits it
      const name = partById(b.id)?.part, reads = SENSORS[name]?.reads; if (!reads) return;
      if (f === 'id' && !reads[b.read]) b.read = Object.keys(reads)[0];
      if (f === 'id' && b.read !== was || f === 'read') Object.assign(b, firstAsk(name, b.read));
      const r = reads[b.read]; if (r.yes) b.v = b.is === 'above' ? 0 : 1; else if (b.v < r.min || b.v > r.max) b.v = NaN;
      return;
    }
    if (!PROG_ANALOG.includes(b.pin) && b.is !== 'low') b.is = 'high';
    if (b.is === 'above' || b.is === 'below') { b.v ??= 2048; delete b.up; } else delete b.v;
    if (!PROG_OUT.includes(b.pin)) delete b.up;
  }, e.target.tagName === 'INPUT' ? () => {   // the tap that closed the keyboard is still on its way to a button: leave the buttons where they are
    e.target.value = progList(partById(progPart).state.prog, path)[k][f]; const say = e.target.parentNode.querySelector('.volts'); if (say) say.textContent = ofV(Math.round(+v)); drawTip();
  } : drawBlocks);
});
// ▲ high, ▼ low, ∿ changes. The program wins over a pin set by hand.
function pinMark(p, name, info) {
  if (name === undefined) return '';
  const now = info?.out?.[name]; if (now !== undefined) return now === 1 ? ' ▲' : now ? ' ∿' : ' ▼';
  if (p.state.prog && name in compileProg(p.state.prog).out) return ' ∿';
  const st = p.state.pins?.[name]; return st ? (st === 'high' ? ' ▲' : st === 'low' ? ' ▼' : ' ∿') : '';
}
