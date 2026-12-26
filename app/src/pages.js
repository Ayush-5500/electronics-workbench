/* ---------- parts, projects, tools ---------- */
let page = 'bench', tab = 'all', cat = null, query = '';
const catName = id => CATS.find(c => c[0] === id)[1];
const ICON = { logic: '▦', sensors: '◎', transistors: 'Ψ', power: '▮', switches: '◐', diodes: '▷', analog: '△', passive: '≈', motors: '✱', radio: '∿', displays: '▣', boards: '▤', gps: '⌖' };
const HUE = { boards: '#8fb8d6', sensors: '#8fd6b4', transistors: '#c9b8e8', displays: '#9fd3e0', power: '#f0c889', switches: '#d6c3a3', diodes: '#f0a39b', passive: '#d9b48c', motors: '#b9c6d6', radio: '#a9c2f0', gps: '#b4d99a', analog: '#cfd3da', logic: '#aeb6c0' };
let listLimit = 25;
// owned keys are "name" or "name@value"
const ownKey = k => { const i = k.lastIndexOf('@'); return i < 0 ? [k, null] : [k.slice(0, i), +k.slice(i + 1)]; };
const catOf = name => BYID[name]?.cat || DB.custom.find(c => c.name === name)?.cat || 'radio';
const ownedCount = name => Object.entries(DB.owned).reduce((a, [k, n]) => a + (ownKey(k)[0] === name ? n : 0), 0);
const VALUED = { ohm: 1, farad: 1, henry: 1 };
// "Carbon film resistor ¼W@330": a part with a value is only owned if that value is owned (any resistor of that value counts)
const needKey = p => { const d = BYID[p.part]; return VALUED[d.edit] ? d.name + '@' + (p.state.value ?? d.p.ohm ?? d.p.f ?? d.p.h) : d.name; };
const haveCount = key => { const [name, v] = ownKey(key); if (v === null) return ownedCount(name); return Object.entries(DB.owned).reduce((a, [k, n]) => { const [o, w] = ownKey(k); return a + (w !== null && BYID[o]?.kind === BYID[name].kind && Math.abs(w - v) <= v * 1e-6 ? n : 0); }, 0); };
const needLabel = key => { const [name, v] = ownKey(key); return v === null ? name : `${si(v, UNIT[BYID[name].edit])} ${name}`; };
function search(q) { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return [...PARTS, ...DB.custom.map(c => ({ ...c, custom: true }))].filter(d => w.every(x => d.name.toLowerCase().includes(x))); }
const partRow = d => `<div class="row" data-part="${esc(d.name)}"><span>${ICON[d.cat]}</span><span><b>${esc(d.name)}</b><small>${d.custom ? 'Your own part' : d.full ? 'Full circuit maths' : 'Simplified'}</small></span><em>${ownedCount(d.name) ? 'own ' + ownedCount(d.name) : '›'}</em></div>`;
function listHTML() {
  if (tab === 'want') return wantHTML();
  if (tab === 'own') {
    const keys = Object.keys(DB.owned).filter(k => ownKey(k)[0].toLowerCase().includes(query.toLowerCase()));
    if (!keys.length) return `<div class="card"><h3>${query ? 'Nothing matches' : 'No parts yet'}</h3><p class="dim">Press + and add what you have. The app puts each one into its group.</p></div>`;
    return catList().map(([id, label]) => { const mine = keys.filter(k => catOf(ownKey(k)[0]) === id); return mine.length ? `<p class="sub" style="margin:10px 6px 6px">${label}</p>` + mine.map(k => { const [n, v] = ownKey(k); const e = BYID[n]?.edit; return `<div class="row"><span>${ICON[id]}</span><span data-part="${esc(n)}"><b>${esc(n)}</b>${v ? `<small>${si(v, UNIT[e] || '')}</small>` : ''}</span><em><button data-own="${esc(k)}" data-by="-1">−</button> ${DB.owned[k]} <button data-own="${esc(k)}" data-by="1">+</button></em></div>`; }).join('') : ''; }).join('') + '<div style="height:70px"></div>';
  }
  if (query) { const f = search(query); return f.slice(0, 60).map(partRow).join('') + (f.length > 60 ? `<p class="sub">${f.length - 60} more. Type more letters.</p>` : f.length ? '' : '<p class="sub">No part has that name.</p>'); }
  if (cat) { const all = partsIn(cat); return `<div class="bar"><button data-cat="">‹ Groups</button><b class="grow">${catName(cat)}</b><button data-arrange="${cat}">⇅</button></div>` + all.slice(0, listLimit).map(partRow).join(''); }
  return catList().map(([id, label]) => { const own = Object.keys(DB.owned).filter(k => catOf(ownKey(k)[0]) === id).length; return `<div class="row group" data-cat="${id}"><span class="badge" style="--c:${HUE[id]}">${ICON[id]}</span><span><b>${label}</b><small>${PARTS.filter(d => d.cat === id).length} parts${own ? ' · you own ' + own : ''}</small></span><em>›</em></div>`; }).join('');
}
const partsHTML = () => `<div><h1>Parts</h1><div class="sub">${PARTS.length} parts · sorted into groups for you</div></div><div class="seg card"><button data-tab="all" class="${tab === 'all' ? 'on' : ''}">All parts</button><button data-tab="own" class="${tab === 'own' ? 'on' : ''}">Parts I own</button><button data-tab="want" class="${tab === 'want' ? 'on' : ''}">Parts I want</button></div><input id="q" placeholder="Search: servo, 74HC00, BMP280 …" value="${esc(query)}" style="margin-bottom:10px"><div id="list">${listHTML()}</div>${tab !== 'all' ? '<button class="primary" data-newown style="position:fixed;right:20px;bottom:98px;width:58px;height:58px;border-radius:29px;font-size:30px">+</button>' : ''}`;
function partSheet(name) {
  const d = BYID[name];
  if (!d) return sheet(`<h3>${esc(name)}</h3><p class="dim">Your own part. It is kept in your list but cannot be simulated.</p><div class="bar"><button class="primary" data-owns="${esc(name)}">Add one more</button><button data-close>Close</button></div>`);
  const l = ART.layout(d), row = (list, label, no) => list.length ? `<small>${label}</small><div class="pins${list.length > 10 ? ' tall' : ''}" style="--n:${list.length}">${list.map((p, i) => `<span>${l.chip ? `<i>${no(i)}</i>` : ''}${esc(p)}</span>`).join('')}</div>` : '';
  const n = d.pins.length;
  sheet(`<h3>${esc(d.name)}</h3><p class="dim">${catName(d.cat)} · ${d.full ? 'full circuit maths' : 'simplified behaviour'}</p><div class="photo">${ART.draw(d)}</div><small>${l.checked ? 'Drawing of the common version of this part.' : 'General drawing: shape, size or pin order of your part may differ.'}</small>${d.note ? `<p style="margin-top:6px">${esc(d.note)}</p>` : ''}
    <div class="card pincard"><h3>Pins</h3>${row(l.top, 'Top row, left to right', i => n - i)}${row(l.bottom, l.top.length ? 'Bottom row, left to right' : 'Left to right', i => i + 1)}${l.aka ? `<small>On the bench: ${Object.entries(l.aka).map(([a, b]) => esc(a + ' is ' + b)).join(', ')}.</small><br>` : ''}${d.check || d.shape !== 'two' ? '<small class="warn">Check these against your real part before wiring it.</small>' : ''}</div>
    <div class="bar"><button class="primary" data-place="${esc(d.name)}">Put on bench</button><button data-owns="${esc(d.name)}">I own this</button><button data-wants="${esc(d.name)}">I want this</button><button data-close>Close</button></div>`);
}
function ownSheet(name, q = '') {
  const d = name && BYID[name], wish = tab === 'want', list = () => wish ? wanted() : DB.owned;
  if (d) return sheet(`<h3>${esc(d.name)}</h3><p>${wish ? 'To buy · group' : 'Goes to'}: <b class="good">${catName(d.cat)}</b></p>${['ohm', 'farad', 'henry'].includes(d.edit) ? `<div class="bar"><input id="oval" placeholder="Value, like 1k or 100n (${UNIT[d.edit]})"></div>` : ''}<div class="bar"><span>How many?</span><input id="onum" type="number" min="1" max="999" value="1" style="width:90px"></div><div class="bar"><button class="primary" id="oadd">Add to ${wish ? 'Parts I want' : catName(d.cat)}</button><button data-close>Cancel</button></div>`, {
    oadd: () => { const n = Math.min(999, Math.max(1, Math.round(+$('#onum').value || 1))); let key = d.name; const box = $('#oval'); if (box) { const v = parseVal(box.value); if (!v) return toast('Type the value, like 330 or 4.7k.'); key += '@' + v; } list()[key] = (list()[key] || 0) + n; store(); closeSheet(); render(); toast(`Added to ${wish ? 'Parts I want' : catName(d.cat)}`); }
  });
  sheet(`<h3>${wish ? 'Add a part I want' : 'Add a part I own'}</h3><input id="oq" placeholder="Type its name" value="${esc(q)}"><div id="ores" style="margin-top:10px;min-height:180px"></div><div class="bar"><button data-close>Cancel</button></div>`);
  const box = $('#oq'), show = () => {
    const t = box.value.trim(), f = t ? search(t).slice(0, 8) : [];
    $('#ores').innerHTML = f.map(x => `<div class="row" data-pickown="${esc(x.name)}"><span>${ICON[x.cat]}</span><span><b>${esc(x.name)}</b><small>Goes to: ${catName(x.cat)}</small></span></div>`).join('') + (t && !f.some(x => x.name.toLowerCase() === t.toLowerCase()) ? `<p class="sub">Not in the list? Add "${esc(t)}" and pick its group once:</p><select id="ocat">${CATS.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select><div class="bar"><button data-custom>Add my own part</button></div>` : '');
  };
  box.oninput = show; show(); box.focus();
}
const needs = circ => { const m = {}; circ.parts.forEach(p => m[needKey(p)] = (m[needKey(p)] || 0) + 1); return m; };
const missing = circ => Object.entries(needs(circ)).filter(([n, c]) => BYID[ownKey(n)[0]].kind !== 'battery' && haveCount(n) < c).map(([n, c]) => [n, c - haveCount(n)]);
function projectRow(c, attr) { const m = missing(c); return `<div class="row" ${attr}><span>◆</span><span><b>${esc(c.name)}</b><small>${m.length ? 'Need: ' + esc(m.map(x => needLabel(x[0]) + (x[1] > 1 ? ' × ' + x[1] : '')).join(', ')) : 'You own every part'}</small></span><em class="${m.length ? 'warn' : 'good'}">${m.length ? m.length + ' missing' : 'Ready'}</em></div>`; }
function projectsHTML() {
  return `<div class="head"><div><h1>Projects</h1><div class="sub">Your circuits and ready-made starters</div></div><button class="primary plus" data-blank aria-label="New project">+</button></div>
  <div class="card"><h3>On the bench: ${esc(DB.cur.name)}</h3><div class="bar"><button class="primary" data-save>Save</button><button data-build>Build it for real</button></div></div>
  ${DB.saved.length ? '<p class="sub">Saved</p>' + DB.saved.map((c, i) => `<div style="position:relative">${projectRow(c, `data-load="${i}"`)}<button data-drop="${i}" class="danger trash">Delete</button></div>`).join('') : ''}
  <p class="sub">Starters</p>${STARTERS.map((s, i) => DB.hidden?.includes(s.name) ? '' : `<div style="position:relative">${projectRow(starterState(s), `data-starter="${i}"`)}<button data-hide="${i}" class="danger trash">Remove</button></div>`).join('')}
  ${DB.hidden?.length ? '<div class="bar"><button data-unhide>Bring back starters</button></div>' : ''}`;
}
const toolRow = (id, icon, name, sub) => `<div class="row" data-tool="${id}"><span>${icon}</span><span><b>${name}</b><small>${sub}</small></span><em>›</em></div>`;
const toolSet = (title, rows) => `<p class="sub">${title}</p><div class="card set">${rows}</div>`;
const toolsHTML = () => arranging !== null ? arrangeHTML() : `<div><h1>Tools</h1><div class="sub">Helpers for any circuit</div></div><div class="card"><h3>Signal graph <small id="sname"></small></h3><svg id="scope" viewBox="0 0 320 120" style="width:100%"></svg></div>
  ${toolSet('Calculators', toolRow('ohm', 'Ω', "Ohm's law", 'Voltage, current, resistance') + toolRow('battery', '▮', 'Battery life', 'How long will it run?') + toolRow('helper', '⇄', 'Missing part helper', 'Make a value from resistors you own'))}
  ${toolSet('Parts', toolRow('pins', '⌖', 'Pin maps', 'Look up the pins of any part') + toolRow('arrange', '⇅', 'Arrange parts menu', 'Put the groups and parts in your order'))}
  ${toolSet('Backup', toolRow('backup', '⇧', 'Back up to a file', 'Your circuits and parts') + toolRow('restore', '⇩', 'Restore from a file', 'Bring a backup back'))}
  ${toolSet('Settings', `<div class="row" data-warn><span>♨</span><span><b>Burn warnings</b><small>Warn before power on</small></span><em>${DB.warn ? 'On' : 'Off'}</em></div><div class="row" data-glass><span>◇</span><span><b>Glass blur</b><small>Turn off if the phone feels slow</small></span><em>${DB.noglass ? 'Off' : 'On'}</em></div>`)}`;
function drawScope() {
  const s = $('#scope'); if (!s) return; const d = trace, hi = Math.max(5, ...d), lo = Math.min(0, ...d), y = v => 108 - (v - lo) / (hi - lo) * 96;
  s.innerHTML = [0, .5, 1].map(k => L(0, 12 + k * 96, 320, 12 + k * 96, '#ffffff1f', 1) + T(2, 9 + k * 96, (hi - (hi - lo) * k).toFixed(1) + ' V', 9, '#9aa3ad', 'start')).join('') + (d.length > 1 ? `<path d="M${d.map((v, i) => (i * 320 / 399).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" fill="none" stroke="#8fe3b0" stroke-width="2"/>` : T(160, 62, powered ? 'Use Meter on the bench to choose a point' : 'Power the bench and use Meter', 11, '#9aa3ad'));
  $('#sname').textContent = probe ? (probe[0] === 'm' ? 'at a module pin' : 'at ' + probe) : '';
}
// all series and parallel pairs and triples of what you have
function combos(vals, target, have) {
  const out = [], par = (a, b) => a * b / (a + b), f = v => si(v, 'Ω');
  vals.forEach((a, i) => { out.push([a, f(a), 1, [a]]); vals.slice(i).forEach((b, j) => { out.push([a + b, `${f(a)} + ${f(b)} in series`, 2, [a, b]], [par(a, b), `${f(a)} ∥ ${f(b)} side by side`, 2, [a, b]]); vals.slice(i + j).forEach(c => out.push([a + b + c, `${f(a)} + ${f(b)} + ${f(c)} in series`, 3, [a, b, c]], [par(a, par(b, c)), `${f(a)} ∥ ${f(b)} ∥ ${f(c)}`, 3, [a, b, c]], [a + par(b, c), `${f(a)} + (${f(b)} ∥ ${f(c)})`, 3, [a, b, c]])); }); });
  const enough = o => { if (!have) return true; const used = {}; (o[3]).forEach(v => used[v] = (used[v] || 0) + 1); return Object.entries(used).every(([v, n]) => have[v] >= n); };
  return out.filter(enough).sort((x, y) => Math.abs(x[0] - target) - Math.abs(y[0] - target) || x[2] - y[2]).slice(0, 5);
}
function tool(id) {
  if (id === 'arrange') { arranging = ''; return render(); }
  if (id === 'helper') {
    const own = [...new Set(Object.keys(DB.owned).map(ownKey).filter(([n, v]) => v && BYID[n]?.edit === 'ohm').map(x => x[1]))];
    sheet(`<h3>Missing part helper</h3><p class="dim">${own.length ? 'Using the resistor values in Parts I own.' : 'You have no resistor values saved yet, so common values are used.'}</p><div class="bar"><input id="want" placeholder="Value you need, like 1.5k"></div><div id="hout"></div><button data-close>Close</button>`);
    const vals = own.length ? own : [100, 220, 330, 470, 1000, 2200, 4700, 10000];
    const have = own.length ? Object.fromEntries(own.map(v => [v, Object.entries(DB.owned).reduce((a, [k, n]) => a + (ownKey(k)[1] === v && BYID[ownKey(k)[0]]?.edit === 'ohm' ? n : 0), 0)])) : null;
    $('#want').oninput = () => { const t = parseVal($('#want').value); $('#hout').innerHTML = t ? combos(vals, t, have).map(([v, s]) => `<div class="row"><span><b>${s}</b><small>${((v - t) / t * 100).toFixed(1)}% from what you asked</small></span><em>${si(v, 'Ω')}</em></div>`).join('') : ''; };
  } else if (id === 'pins') {
    sheet('<h3>Pin maps</h3><input id="pq" placeholder="ESP32, NE555, 74HC595 …"><div id="pres" style="margin-top:10px;min-height:200px"></div><button data-close>Close</button>');
    $('#pq').oninput = () => $('#pres').innerHTML = $('#pq').value.trim() ? search($('#pq').value).filter(d => !d.custom).slice(0, 8).map(partRow).join('') : '';
  } else if (id === 'battery') {
    sheet('<h3>Battery life</h3><div class="bar"><input id="mah" type="number" placeholder="Battery capacity in mAh"></div><div class="bar"><input id="ma" type="number" placeholder="Current used in mA"></div><h3 id="bout" class="good"></h3><p class="dim">Uses 80% of the printed capacity.</p><button data-close>Close</button>');
    $('#mah').oninput = $('#ma').oninput = () => { const h = +$('#mah').value * .8 / +$('#ma').value; $('#bout').textContent = h > 0 && isFinite(h) ? (h < 1 ? Math.round(h * 60) + ' minutes' : h.toFixed(1) + ' hours') : ''; };
  } else if (id === 'ohm') {
    sheet(`<h3>Ohm's law</h3><p class="dim">Fill any two.</p><div class="bar"><input id="ov" placeholder="Volts"></div><div class="bar"><input id="oi" placeholder="Amps, like 20m"></div><div class="bar"><input id="or" placeholder="Ohms, like 4.7k"></div><h3 id="oout" class="good"></h3><button data-close>Close</button>`);
    ['ov', 'oi', 'or'].forEach(k => $('#' + k).oninput = () => { const v = parseVal($('#ov').value), i = parseVal($('#oi').value), r = parseVal($('#or').value); $('#oout').textContent = v && i && !r ? si(v / i, 'Ω') + ' · ' + si(v * i, 'W') : v && r && !i ? si(v / r, 'A') + ' · ' + si(v * v / r, 'W') : i && r && !v ? si(i * r, 'V') + ' · ' + si(i * i * r, 'W') : ''; });
  } else if (id === 'backup') {
    const text = JSON.stringify(DB);
    if (window.Phone) Phone.backup(text); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text])); a.download = 'workbench-backup.json'; a.click(); }
  } else if (id === 'restore') {
    if (window.Phone) Phone.restore(); else { const i = document.createElement('input'); i.type = 'file'; i.onchange = async () => restored(await i.files[0].text()); i.click(); }
  }
}
// the whole file is checked before anything is replaced
function restored(text) {
  let d = null; try { d = JSON.parse(text); } catch (e) { /* reported below */ }
  if (!validDB(d)) return toast('That file is not a Workbench backup. Nothing was changed.');
  sheet(`<h3>Restore this backup?</h3><p>It has ${d.saved.length} saved circuit(s) and ${Object.keys(d.owned).length} owned part(s). It replaces what is in the app now.</p><div class="bar"><button class="primary" id="yes">Replace</button><button data-close>Cancel</button></div>`, { yes: () => { DB = d; store(); undo = []; powered = false; sim = null; closeSheet(); render(); toast('Backup restored.'); } });
}

/* ---------- shell ---------- */
function render() {
  const el = $('#page'), key = keyOf(), moved = key !== viewKey;
  let ghost = null, y = el.scrollTop;
  if (moved) { scrollAt[viewKey] = y; ghost = ghostOf(el); listLimit = 25; }
  el.className = page === 'bench' ? 'bench' : '';
  el.innerHTML = page === 'bench' ? benchHTML() : page === 'parts' ? partsHTML() : page === 'projects' ? projectsHTML() : toolsHTML();
  // coming back to a list restores its place
  const back = moved && direction(viewKey, key) < 0;
  if (moved && back && scrollAt[key] > 0) { listLimit = 9999; if (page === 'parts') $('#list').innerHTML = listHTML(); }
  el.scrollTop = moved ? (back ? scrollAt[key] || 0 : 0) : y;
  document.body.classList.toggle('noglass', DB.noglass);
  if (page === 'bench') { setView(); drawLive(); gestures($('#stage')); }
  if (page === 'tools') arranging !== null ? wireArrange() : drawScope();
  caps(el);
  if (page === 'parts') $('#q').oninput = e => { query = e.target.value; listLimit = 25; $('#list').innerHTML = listHTML(); caps($('#list')); };
  if (moved) {
    slide(el, ghost, direction(viewKey, key)); viewKey = key;
    if (page === 'parts' && cat && listLimit < 9999) setTimeout(() => { if (keyOf() === key) restOfList(); }, 650);
  } else if (page === 'parts' && cat) { listLimit = 9999; $('#list').innerHTML = listHTML(); el.scrollTop = y; }
}
function restOfList() {
  const list = $('#list'), t = document.createElement('div'); listLimit = 9999; t.innerHTML = listHTML();
  const rest = [...t.children].slice(list.children.length); rest.forEach(n => { list.append(n); caps(n); });
}
let handlers = {};
function sheet(html, ids = {}) { closeSheet(); handlers = ids; document.body.insertAdjacentHTML('beforeend', `<div id="shade"></div><div id="sheet" class="blur">${html}</div>`); $('#shade').onclick = closeSheet; caps($('#sheet')); }
function closeSheet() {
  handlers = {};
  for (const id of ['#shade', '#sheet']) { const n = $(id); if (!n) continue; n.removeAttribute('id'); n.classList.add(id.slice(1) + '-out'); n.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); setTimeout(() => n.remove(), 240); }
}
let toastTimer;
function toast(t) { $('#toast')?.remove(); document.body.insertAdjacentHTML('beforeend', `<div id="toast" class="blur">${esc(t)}</div>`); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast')?.remove(), 2600); }
function go(p) { arranging = null; if (p === page) { if (p === 'parts') { cat = null; query = ''; render(); } return; } page = p; sel = mode = guide = null; pending = highlight = []; closeSheet(); render(); }
function loadCircuit(c) { snap(); DB.cur = clone(c); powered = false; sim = null; burnt = probe = null; sel = mode = guide = null; pending = highlight = []; page = 'bench'; movePill(0); store(); render(); fit(); }
function useGuide(step) { const all = buildSteps(); if (!all.length) return toast('Put something on the bench first.'); guide = Math.min(all.length - 1, Math.max(0, step)); highlight = all[guide].pins; powered = false; sim = null; sel = mode = null; page = 'bench'; movePill(0); render(); }

document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-arrange],[data-part],[data-cat],[data-load],[data-starter],[data-tool],[data-warn],[data-glass],[data-pickown],[data-rename],[data-unprobe]'); if (!t) return;
  const d = t.dataset;
  if (handlers[t.id]) return handlers[t.id]();
  if ('close' in d) return closeSheet();
  if ('clear' in d) return clearBench();
  if ('wipe' in d) return deleteBench();
  if ('arrange' in d) { const to = d.arrange === 'close' ? null : d.arrange; if (page !== 'tools') { page = 'tools'; movePill(3); } arranging = to; return render(); }
  if ('resetorder' in d) { arranging === '' ? delete DB.catOrder : delete DB.partOrder?.[arranging]; store(); return render(); }
  if ('hide' in d) { const n = STARTERS[+d.hide].name; return confirmDelete(n, () => { (DB.hidden ||= []).push(n); store(); render(); }); }
  if ('unhide' in d) { delete DB.hidden; store(); return render(); }
  if ('fix' in d) return addResistor(+d.fix);
  if ('own' in d) { const n = (DB.owned[d.own] || 0) + +d.by; n > 0 ? DB.owned[d.own] = Math.min(999, n) : delete DB.owned[d.own]; store(); return render(); }
  if ('drop' in d) return confirmDelete(DB.saved[+d.drop].name, () => { const [gone] = DB.saved.splice(+d.drop, 1); if (content(gone) === content(DB.cur)) DB.cur.kept = content(gone); store(); render(); }); // or the bench would put it back next time
  if ('tab' in d) { tab = d.tab; cat = null; query = ''; viewKey = keyOf(); return render(); }
  if ('cat' in d) { cat = d.cat || null; return render(); }
  if ('newown' in d) return ownSheet();
  if ('want' in d) { const n = (wanted()[d.want] || 0) + +d.by; n > 0 ? wanted()[d.want] = Math.min(999, n) : delete wanted()[d.want]; store(); return render(); }
  if ('got' in d) { DB.owned[d.got] = Math.min(999, (DB.owned[d.got] || 0) + wanted()[d.got]); delete wanted()[d.got]; store(); render(); return toast('Moved to Parts I own.'); }
  if ('idea' in d) { wanted()[d.idea] = +d.by; store(); render(); return toast('Added to Parts I want.'); }
  if ('wants' in d) { const v = BYID[d.wants], k = v.edit === 'ohm' || v.edit === 'farad' || v.edit === 'henry' ? d.wants + '@' + (v.p.ohm ?? v.p.f ?? v.p.h) : d.wants; wanted()[k] = (wanted()[k] || 0) + 1; store(); closeSheet(); render(); return toast('Added to Parts I want.'); }
  if ('pickown' in d) return BYID[d.pickown] ? ownSheet(d.pickown) : ((tab === 'want' ? wanted() : DB.owned)[d.pickown] = ((tab === 'want' ? wanted() : DB.owned)[d.pickown] || 0) + 1, store(), closeSheet(), render(), toast('Added to ' + catName(catOf(d.pickown))));
  if ('custom' in d) { const name = $('#oq').value.trim().replace(/@/g, ' ').slice(0, 60), c = $('#ocat').value; if (!name) return; if (!DB.custom.some(x => x.name === name)) DB.custom.push({ name, cat: c }); const into = tab === 'want' ? wanted() : DB.owned; into[name] = (into[name] || 0) + 1; store(); closeSheet(); render(); return toast('Added to ' + catName(c)); }
  if ('owns' in d) { if (BYID[d.owns]) return ownSheet(d.owns); DB.owned[d.owns] = (DB.owned[d.owns] || 0) + 1; store(); closeSheet(); return render(); }
  if ('place' in d) { closeSheet(); page = 'bench'; movePill(0); mode = { place: d.place }; sel = null; pending = []; guide = null; highlight = []; return render(); }
  if ('part' in d) return partSheet(d.part);
  if ('info' in d) return partSheet(d.info);
  if ('add' in d) { tab = 'all'; cat = null; query = ''; page = 'parts'; movePill(1); return render(); }
  if ('check' in d) return showCheck();
  if ('rename' in d || 'save' in d) return sheet(`<h3>${'save' in d ? 'Save circuit' : 'Name this circuit'}</h3><input id="nm" value="${esc(DB.cur.name)}" maxlength="40"><div class="bar"><button class="primary" id="ok">Save</button><button data-close>Cancel</button></div>`, { ok: () => { DB.cur.name = $('#nm').value.trim() || 'My circuit'; if ('save' in d) { const i = DB.saved.findIndex(c => c.name === DB.cur.name); i < 0 ? DB.saved.push(clone(DB.cur)) : DB.saved[i] = clone(DB.cur); toast('Saved.'); } store(); closeSheet(); render(); } });
  if ('mode' in d) { mode = mode === d.mode ? null : d.mode; sel = guide = null; pending = highlight = []; return render(); }
  if ('cancel' in d) { mode = sel = guide = null; pending = highlight = []; return render(); }
  if ('power' in d) { sel = null; return setPower(!powered); }
  if ('undo' in d) { if (!undo.length) return toast('Nothing to undo.'); DB.cur = JSON.parse(undo.pop()); sel = mode = null; pending = []; burnt = null; changed(); return render(); }
  if ('fit' in d) return fit();
  if ('unprobe' in d) { probe = null; return drawLive(); }
  if ('del' in d) { snap(); if (sel.wire !== undefined) DB.cur.wires.splice(sel.wire, 1); else { const p = partById(sel.part), mine = new Set(BYID[p.part].shape === 'mod' ? pinsOf(p) : []); DB.cur.wires = DB.cur.wires.filter(w => !w.some(x => mine.has(x))); DB.cur.parts = DB.cur.parts.filter(q => q !== p); } sel = null; burnt = null; probe = null; changed(); return render(); }
  if ('move' in d) { const p = partById(sel.part), dd = BYID[p.part]; if (dd.shape === 'mod') { sel = null; render(); return toast('Drag it with one finger.'); } mode = { place: p.part, id: p.id }; sel = null; pending = []; return render(); }
  if ('toggle' in d) { const p = partById(sel.part); p.state.on = !p.state.on; changed(); return render(); }
  if ('state' in d) { const p = partById(sel.part), pin = $('[data-pin]').value; p.state.pins ||= {}; d.state ? p.state.pins[pin] = d.state : delete p.state.pins[pin]; mode = { pin }; changed(); return render(); }
  if ('guide' in d) { useGuide(guide + +d.guide); return; }
  if ('build' in d) return useGuide(0);
  if ('blank' in d) return newProject();
  if ('load' in d) return loadCircuit({ ...DB.saved[+d.load], origin: DB.saved[+d.load].name });
  if ('starter' in d) return loadCircuit(starterState(STARTERS[+d.starter]));
  if ('tool' in d) return tool(d.tool);
  if ('warn' in d) { DB.warn = !DB.warn; store(); return render(); }
  if ('glass' in d) { DB.noglass = !DB.noglass; store(); return render(); }
});
document.addEventListener('input', e => { if ('x' in e.target.dataset && sel) { partById(sel.part).state.x = +e.target.value; store(); drawLive(); } });
document.addEventListener('change', e => {
  if (!('value' in e.target.dataset) || !sel) return;
  const v = parseVal(e.target.value); if (!v) return toast('Type a value like 330, 4.7k or 100n.');
  snap(); partById(sel.part).state.value = v; changed(); render();
});
/* Back button: close what is open first */
function back() {
  if ($('#sheet')) { closeSheet(); return true; }
  if (mode || sel || guide !== null) { mode = sel = guide = null; pending = highlight = []; render(); return true; }
  if (arranging !== null && page === 'tools') { arranging = arranging === '' ? null : ''; render(); return true; }
  if (cat && page === 'parts') { cat = null; render(); return true; }
  if (page !== 'bench') { movePill(0); go('bench'); return true; }
  return false;
}
/* bottom bar: tap, or slide the glass pill and let go. Pages themselves never swipe. */
const NAV = [['bench', 'Bench', 'M4 5h16v14H4z M8 9h.01 M12 9h.01 M16 9h.01 M8 14h.01 M12 14h.01 M16 14h.01'], ['parts', 'Parts', 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9'], ['projects', 'Projects', 'M4 6h6l2 2h8v11H4z'], ['tools', 'Tools', 'M14 6a4 4 0 0 0 5 5l-8 8a2 2 0 0 1-3-3l8-8']];
const nav = $('#nav'), pill = $('#pill'); let at = 0;
nav.insertAdjacentHTML('beforeend', NAV.map(n => `<b><svg viewBox="0 0 24 24"><path d="${n[2]}"/></svg>${n[1]}</b>`).join(''));
const slot = () => (nav.clientWidth - 10) / 4;
function movePill(i) { at = i; pill.style.width = slot() + 'px'; pill.style.transform = `translateX(${i * slot()}px)`; nav.querySelectorAll('b').forEach((b, k) => b.classList.toggle('sel', k === i)); }
const idx = e => Math.max(0, Math.min(3, Math.floor((e.clientX - nav.getBoundingClientRect().left - 5) / slot())));
let sliding = false;
nav.onpointerdown = e => { sliding = true; nav.setPointerCapture(e.pointerId); pill.style.scale = '1.12 1.06'; movePill(idx(e)); };
nav.onpointermove = e => { if (sliding) movePill(idx(e)); };
nav.onpointerup = e => { if (!sliding) return; sliding = false; pill.style.scale = '1'; movePill(idx(e)); go(NAV[at][0]); };
nav.onpointercancel = () => { sliding = false; pill.style.scale = '1'; movePill(NAV.findIndex(n => n[0] === page)); };
addEventListener('resize', () => { movePill(at); setView(); });
// the page is reloaded mid-work only when Android killed it (#keep): then the bench stays
location.hash === '#keep' ? (render(), movePill(0), fit()) : freshBench();
requestAnimationFrame(tick);
