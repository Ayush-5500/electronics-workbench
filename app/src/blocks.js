/* ---------- the block editor: a sheet for the selected ESP32 ---------- */
let progPart = null, progSnapped = false, adding = null;
const NEW_BLOCK = { set: () => ({ t: 'set', pin: '23', v: 1 }), wait: () => ({ t: 'wait', ms: 500 }), repeat: () => ({ t: 'repeat', n: 3, do: [] }), if: () => ({ t: 'if', pin: '4', is: 'high', yes: [], no: [] }) };
// "2.yes.0" = first block inside the yes list of the third block
const progList = (prog, path) => path ? path.split('.').reduce((o, k) => o[k], prog) : prog;
const splitPath = path => { const k = path.lastIndexOf('.'); return k < 0 ? ['', +path] : [path.slice(0, k), +path.slice(k + 1)]; };
const ofV = v => `of 4095, ${(v / 4095 * 3.3).toFixed(2)} V`;
const pick = (field, now, list) => `<select data-bf="${field}">${list.map(([v, name]) => `<option value="${v}"${v === String(now) ? ' selected' : ''}>${name}</option>`).join('')}</select>`;
function blockHTML(b, path, k, last, d, depth) {
  const pins = list => progPins(d, list).map(x => [x, x]), box = (field, v, max) => `<input data-bf="${field}" type="number" inputmode="numeric" min="1" max="${max}" value="${v}">`;
  const level = b.is === 'above' || b.is === 'below';
  const say = b.t === 'set' ? `<span>Set pin</span>${pick('pin', b.pin, pins(PROG_OUT))}<span>to</span>${pick('v', b.v, [['1', 'High'], ['0', 'Low']])}`
    : b.t === 'wait' ? `<span>Wait</span>${box('ms', b.ms, 60000)}<span>ms</span>`
    : b.t === 'repeat' ? `<span>Repeat</span>${box('n', b.n, 999)}<span>times</span>`
    : `<span>If pin</span>${pick('pin', b.pin, pins(PROG_IN))}<span>is</span>${pick('is', b.is, [['high', 'High'], ['low', 'Low'], ...(PROG_ANALOG.includes(b.pin) ? [['above', 'Above'], ['below', 'Below']] : [])])}${level ? `${box('v', b.v, 4095)}<span class="volts">${ofV(b.v)}</span>` : ''}${PROG_OUT.includes(b.pin) && !level ? `<button data-bdo="up" class="${b.up ? 'on' : ''}">Pull-up: ${b.up ? 'on' : 'off'}</button>` : ''}`;
  const inner = b.t === 'repeat' ? listBlocks(b.do, path + '.do', d, depth + 1) : b.t === 'if' ? listBlocks(b.yes, path + '.yes', d, depth + 1) + '<span class="else">Otherwise</span>' + listBlocks(b.no, path + '.no', d, depth + 1) : '';
  return `<div class="blk ${b.t}" data-bp="${path}"><div class="say">${say}</div><div class="ops"><button data-bdo="upward" aria-label="Move up"${k ? '' : ' disabled'}>↑</button><button data-bdo="down" aria-label="Move down"${last ? ' disabled' : ''}>↓</button><button data-bdo="gone" aria-label="Delete block">✕</button></div>${inner}</div>`;
}
function listBlocks(list, path, d, depth) {
  const more = adding === path ? `<div class="bar"><button data-bnew="set">Set pin</button><button data-bnew="wait">Wait</button>${depth < PROG_DEPTH ? '<button data-bnew="repeat">Repeat</button><button data-bnew="if">If</button>' : ''}</div>` : `<button data-badd="${path}">+ Add block</button>`;
  return `<div class="blks">${list.map((b, k) => blockHTML(b, path ? path + '.' + k : String(k), k, k === list.length - 1, d, depth)).join('')}${more}</div>`;
}
function drawBlocks() {
  const p = partById(progPart), box = $('#blocks'); if (!p || !box) return;
  box.innerHTML = listBlocks(p.state.prog || [], '', BYID[p.part], 1); caps(box); drawTip();
}
function drawTip() { const tip = lessonText(); $('#blesson').hidden = !tip; $('#blesson').textContent = tip; }
function progSheet(id) {
  progPart = id; progSnapped = false; adding = null; const p = partById(id);
  sheet(`<h3>Program</h3><p class="dim">Runs from top to bottom, then starts again.</p><p id="blesson" class="good" hidden></p><div id="blocks"></div>
    <div class="bar"><button class="primary" data-close>Done</button><button class="danger" data-bclear>Delete all blocks</button></div>
    <small>A button to GND needs Pull-up on. Without it the pin reads low here, but on a real board it can jump about. Pins 0, 2, 12 and 15 also decide how a real ESP32 starts, so use others first.</small>`);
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
  if ('bnew' in d) { const path = adding; adding = null; return editProg(prog => { const b = NEW_BLOCK[d.bnew](), into = progList(prog, path); if (b.t === 'set' && into.length) b.v = into.findLast(x => x.t === 'set')?.v === 1 ? 0 : 1; into.push(b); }); }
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
  const f = e.target.dataset.bf; if (!f) return; const [path, k] = splitPath(e.target.closest('[data-bp]').dataset.bp), v = e.target.value;
  editProg(prog => {
    const b = progList(prog, path)[k]; b[f] = f === 'pin' || f === 'is' ? v : Math.round(+v);
    if (b.t !== 'if') return;
    if (!PROG_ANALOG.includes(b.pin) && b.is !== 'low') b.is = 'high';
    if (b.is === 'above' || b.is === 'below') { b.v ??= 2048; delete b.up; } else delete b.v;
    if (!PROG_OUT.includes(b.pin)) delete b.up;
  }, e.target.tagName === 'INPUT' ? () => {   // the tap that closed the keyboard is still on its way to a button: leave the buttons where they are
    e.target.value = Math.round(+v); const say = e.target.parentNode.querySelector('.volts'); if (say) say.textContent = ofV(Math.round(+v)); drawTip();
  } : drawBlocks);
});
// ▲ high, ▼ low, ∿ changes. The program wins over a pin set by hand.
function pinMark(p, name, info) {
  if (name === undefined) return '';
  const now = info?.out?.[name]; if (now !== undefined) return now ? ' ▲' : ' ▼';
  if (p.state.prog && name in compileProg(p.state.prog).out) return ' ∿';
  const st = p.state.pins?.[name]; return st ? (st === 'high' ? ' ▲' : st === 'low' ? ' ▼' : ' ∿') : '';
}
