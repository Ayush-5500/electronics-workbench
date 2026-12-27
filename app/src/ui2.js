/* ---------- version 2: ordering, transitions, clearing ---------- */
const catList = () => [...CATS].sort((a, b) => { const o = DB.catOrder || []; const i = o.indexOf(a[0]), j = o.indexOf(b[0]); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
function partsIn(id) {
  const mine = DB.partOrder?.[id] || [], rank = d => { const i = mine.indexOf(d.name); if (i >= 0) return i; if (ownedCount(d.name)) return 1e4; const f = FAVOURITES.indexOf(d.name); return f >= 0 ? 2e4 + f : 3e4; };
  return PARTS.filter(d => d.cat === id).map((d, k) => [rank(d), k, d]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
const EASE = 'cubic-bezier(.22,1,.36,1)';
let viewKey = 'bench', scrollAt = {};
// where a screen sits, so the slide goes the right way
const TABS = { bench: 0, parts: 1, projects: 2, tools: 3 };
const keyOf = () => page === 'projects' && folderOpen !== null ? 'projects:' + folderOpen : page === 'parts' ? `parts:${tab}:${cat || ''}` : page === 'tools' && arranging !== null ? 'tools:arrange:' + arranging : page;
const depth = k => k.split(':').filter((x, i) => i !== 1 || !k.startsWith('parts')).filter(Boolean).length;
function direction(from, to) {
  const a = from.split(':'), b = to.split(':');
  if (a[0] !== b[0]) return TABS[b[0]] > TABS[a[0]] ? 1 : -1;
  return depth(to) > depth(from) ? 1 : -1;
}
// the old screen itself becomes the ghost that slides away, and an empty page takes its place: copying it made every switch slow
function freshPage(old) {
  const el = document.createElement('main'); document.querySelectorAll('.ghost').forEach(n => n.remove());
  if (old.classList.contains('bench')) old.classList.add('benchghost');
  old.removeAttribute('id'); old.classList.add('ghost'); el.id = 'page'; old.before(el); return el;
}
function slide(el, ghost, dir) {
  if (DB.nomotion) return ghost.remove();
  // switched again before the last slide ended: leave from where it is now, without a jump
  const now = getComputedStyle(ghost), from = { transform: now.transform, opacity: now.opacity }; ghost.getAnimations().forEach(a => a.cancel());
  const o = { duration: 460, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'both' };
  // hold on the first frame until the new screen is painted, so none of the movement is lost to building it
  const run = (n, k) => { const a = n.animate(k, o); a.pause(); requestAnimationFrame(() => requestAnimationFrame(() => a.playState === 'paused' && a.play())); return a; };
  run(el, [{ transform: `translateX(${dir * 100}%)`, opacity: .4 }, { transform: 'none', opacity: 1 }]).onfinish = e => e.target.cancel();
  run(ghost, [from, { transform: `translateX(${-dir * 32}%) scale(.94)`, opacity: 0 }]).onfinish = () => ghost.remove();
}

/* drag the handle to reorder; rows carry data-key */
function sortable(box, done) {
  let row = null, raf = 0, y = 0;
  const scroller = $('#page');
  const move = () => {
    if (!row) return; const r = scroller.getBoundingClientRect();
    if (y < r.top + 90) scroller.scrollTop -= 10; else if (y > r.bottom - 60) scroller.scrollTop += 10;
    const over = [...box.children].find(c => c !== row && y > c.getBoundingClientRect().top && y < c.getBoundingClientRect().bottom);
    if (over) box.insertBefore(row, over.compareDocumentPosition(row) & 4 ? over : over.nextSibling);
    raf = requestAnimationFrame(move);
  };
  const keys = () => [...box.children].map(c => c.dataset.key);
  box.onpointerdown = e => { const h = e.target.closest('.grip'); if (!h) return; row = h.closest('[data-key]'); y = e.clientY; h.setPointerCapture(e.pointerId); row.classList.add('lift'); move(); };
  box.onpointermove = e => { if (row) y = e.clientY; };
  box.onpointerup = box.onpointercancel = () => { if (!row) return; row.classList.remove('lift'); row = null; cancelAnimationFrame(raf); done(keys()); };
  box.onclick = e => { const t = e.target.closest('[data-totop]'); if (!t) return; e.stopPropagation(); const r = t.closest('[data-key]'); box.prepend(r); r.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 350, easing: EASE }); done(keys()); };
}
let arranging = null;                        // null = not arranging, '' = the groups, or a group id
const arrangeRow = (key, label) => `<div class="row" data-key="${esc(key)}"><span class="grip">≡</span><b>${esc(label)}</b><em><button data-totop>Top</button>${arranging === '' ? ` <button data-arrange="${key}">Parts ›</button>` : ''}</em></div>`;
function arrangeHTML() {
  const list = arranging === '' ? catList().map(c => arrangeRow(c[0], c[1])) : partsIn(arranging).map(d => arrangeRow(d.name, d.name));
  return `<div><div class="bar"><button data-arrange="${arranging === '' ? 'close' : ''}">‹ Back</button><b class="grow">${arranging === '' ? 'Arrange groups' : esc(CATS.find(c => c[0] === arranging)[1])}</b><button data-resetorder>Reset</button></div><div class="sub">Drag ≡ to move, or press Top.</div></div><div id="sort">${list.join('')}</div>`;
}
function wireArrange() {
  sortable($('#sort'), keys => { if (arranging === '') DB.catOrder = keys; else (DB.partOrder ||= {})[arranging] = keys; store(); });
}

/* ---------- version 2.4: project folders and dates ---------- */
let folderOpen = null;          // null = the Projects page, otherwise the id of the folder being looked at
const folders = () => DB.folders ||= [];
const folderOf = c => folders().find(f => f.id === c.folder);        // an unknown id counts as no folder
const inFolder = id => DB.saved.filter(c => folderOf(c)?.id === id);
// projects from before 2.4 have no date: among those, the one added last counts as newest
const newest = list => [...list].reverse().sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function when(t) {
  if (!t) return 'No date yet';
  const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
}
const folderDate = f => inFolder(f.id).reduce((m, c) => Math.max(m, c.savedAt || 0), 0) || f.made;
const folderChoices = picked => `<option value="">No folder</option>` + folders().map(f => `<option value="${f.id}"${f.id === picked ? ' selected' : ''}>${esc(f.name)}</option>`).join('');
// also renames the folder it is given
function newFolder(old) {
  sheet(`<h3>${old ? 'Rename folder' : 'New folder'}</h3><input id="fn" placeholder="Folder name" maxlength="40" value="${esc(old?.name || '')}"><div class="bar"><button class="primary" id="ok">${old ? 'Rename' : 'Make folder'}</button><button data-close>Cancel</button></div>`, { ok: () => {
    const name = $('#fn').value.trim(); if (!name) return toast('Type a name for the folder.'); if (folders().some(f => f !== old && f.name === name)) return toast('You already have a folder with that name.');
    if (old) old.name = name; else folders().push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, made: Date.now() }); store(); closeSheet(); render();
  } });
  $('#fn').focus();
}
function refile(i) {
  const c = DB.saved[i];
  sheet(`<h3>Move "${esc(c.name)}"</h3><div class="bar"><select id="fo">${folderChoices(folderOf(c)?.id)}</select></div>${folders().length ? '' : '<p class="dim">You have no folders yet. Make one with "+ New folder".</p>'}<div class="bar"><button class="primary" id="ok">Move</button><button data-close>Cancel</button></div>`, { ok: () => {
    const to = $('#fo').value; to ? c.folder = to : delete c.folder; store(); closeSheet(); render();
  } });
}
function dropFolder(id) {
  const f = folders().find(x => x.id === id);
  confirmDelete(f.name, () => { inFolder(id).forEach(c => delete c.folder); DB.folders = folders().filter(x => x !== f); folderOpen = null; store(); render(); }, 'The projects inside are kept.');
}

/* Parts I want: the shopping list, edited by hand. Keys are "name" or "name@value", like owned parts. */
const wanted = () => DB.want ||= {};
function wantHTML() {
  const keys = Object.keys(wanted()).filter(k => ownKey(k)[0].toLowerCase().includes(query.toLowerCase()));
  const need = {}; [DB.cur, ...DB.saved].forEach(c => missing(c).forEach(([k, n]) => need[k] = Math.max(need[k] || 0, n)));
  const ideas = Object.keys(need).filter(k => !wanted()[k]);
  const label = k => { const [n, v] = ownKey(k); return `<span><b>${esc(n)}</b>${v ? `<small>${si(v, UNIT[BYID[n]?.edit] || '')}</small>` : ''}</span>`; };
  return (keys.length ? keys.map(k => `<div class="row wantrow">${label(k)}<em><button data-want="${esc(k)}" data-by="-1">−</button> ${wanted()[k]} <button data-want="${esc(k)}" data-by="1">+</button> <button data-got="${esc(k)}" class="primary">Got it</button></em></div>`).join('')
    : `<div class="card"><h3>${query ? 'Nothing matches' : 'Your list is empty'}</h3><p class="dim">Press + to add a part you want to buy. − removes it. "Got it" moves it to Parts I own.</p></div>`)
    + (ideas.length ? '<p class="sub" style="margin:14px 6px 6px">Missing for your projects</p>' + ideas.map(k => `<div class="row">${label(k)}<em>× ${need[k]} <button data-idea="${esc(k)}" data-by="${need[k]}">Add</button></em></div>`).join('') : '') + '<div style="height:70px"></div>';
}

/* Titles, names and buttons start each word with a capital. Words that already carry capitals or digits (LED, mA, ESP32) stay as they are. */
const capWords = s => s.replace(/(^|[\s(\/])([a-z][a-z'’-]*)(?=$|[\s)\/.,:?!…])/g, (m, gap, word) => gap + word[0].toUpperCase() + word.slice(1));
function caps(root) {
  root.querySelectorAll('h1,h2,h3,b,button,em,small,p.dim,.sub,svg text').forEach(el => el.childNodes.forEach(n => { if (n.nodeType === 3) { const t = capWords(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; } }));
}

/* Nothing goes into Projects unless Save is pressed. */
const content = c => JSON.stringify([c.parts, c.wires, ...(Object.keys(c.colours || {}).length ? [c.colours] : []), ...(c.boards > 1 ? [c.boards] : []), ...(c.goal ? ['goal', c.goal] : [])], (k, v) => k === 'pinsOk' ? undefined : v);
// is there work on the bench that would be lost?
const dirty = () => { const c = DB.cur, s = DB.saved.find(x => x.name === c.origin); return (c.parts.length || c.wires.length) > 0 && (s ? c.name !== s.name || content(c) !== content(s) : content(c) !== (c.base ?? content(newBoard()))); };
// tells one bench from another, so Undo knows whether it is stepping back within the same circuit
const newId = () => Date.now() + Math.random();
const saveState = () => dirty() ? 'Not Saved' : DB.cur.origin ? 'Saved' : 'New';
const freeName = (name, skip = -1) => { const used = n => DB.saved.some((c, i) => i !== skip && c.name === n); if (!used(name)) return name; let k = 2; while (used(`${name} (${k})`)) k++; return `${name} (${k})`; };
function putSaved(i, then) {
  DB.cur.origin = DB.cur.name; DB.cur.base = content(DB.cur);
  const copy = clone(DB.cur); delete copy.base; delete copy.uid; delete copy.kept; copy.savedAt = Date.now();
  // where an existing project lives is decided by its saved record, which may have been moved since it was opened
  const folder = i < 0 ? DB.cur.folder : DB.saved[i].folder; folder ? copy.folder = DB.cur.folder = folder : (delete copy.folder, delete DB.cur.folder);
  i < 0 ? DB.saved.push(copy) : DB.saved[i] = copy;
  store(); closeSheet(); render(); toast(`Saved in Projects as "${capWords(copy.name)}".`); then?.();
}
// the project this bench came from is updated in place; a new one asks for a name and never replaces another
function save(then) {
  const i = DB.cur.origin === undefined ? -1 : DB.saved.findIndex(c => c.name === DB.cur.origin);
  if (i >= 0) { DB.cur.name = freeName(DB.cur.name, i); return putSaved(i, then); }
  sheet(`<h3>Save circuit</h3><input id="nm" value="${esc(freeName(DB.cur.name))}" maxlength="40">${folders().length ? `<div class="bar"><span>Folder</span><select id="fo" style="flex:1;width:auto">${folderChoices(DB.cur.folder)}</select></div>` : ''}<div class="bar"><button class="primary" id="ok">Save</button><button data-close>Cancel</button></div>`, { ok: () => {
    const name = $('#nm').value.trim() || 'My circuit', same = DB.saved.find(c => c.name === name);
    if (same) return toast(`That name is already used${folderOf(same) ? ' in the folder ' + folderOf(same).name : ''}.`);
    DB.cur.name = name; if ($('#fo')) DB.cur.folder = $('#fo').value || undefined; putSaved(-1, then);
  } });
}
function guard(go) {
  if (!dirty()) return go();
  sheet(`<h3>Save your changes first?</h3><p class="dim">"${esc(DB.cur.name)}" is not saved. If you don't save it, it is not kept.</p><div class="bar"><button class="primary" id="gsave">Save</button><button class="danger" id="gskip">Don't save</button><button data-close>Cancel</button></div>`, { gsave: () => { closeSheet(); save(go); }, gskip: () => { closeSheet(); go(); } });
}
function keepCopy() {
  const c = DB.cur; if (!c.parts.length && !c.wires.length) return null;
  let i = DB.saved.findIndex(s => s.name === c.name);
  if (i >= 0 && c.origin !== c.name && content(DB.saved[i]) !== content(c)) {
    let n = 2; while (DB.saved.some(s => s.name === `${c.name} (${n})` && content(s) !== content(c))) n++;
    c.name = `${c.name} (${n})`; i = DB.saved.findIndex(s => s.name === c.name);
  }
  const copy = clone(c); copy.origin = copy.name; i < 0 ? DB.saved.push(copy) : DB.saved[i] = copy; return copy.name;
}
function keepIfNew() {
  const c = DB.cur, same = s => content(s) === content(c);
  if (![newBoard(), ...STARTERS.map(starterState), ...DB.saved].some(same) && c.kept !== content(c)) keepCopy();
}
const STARTS = [['new', 'A new bench'], ['last', 'Your last project'], ['left', 'The bench as you left it'], ['projects', 'The Projects page']];
const startsWith = () => (STARTS.find(s => s[0] === DB.start) || STARTS[0]);
function startSheet() {
  sheet(`<h3>What opens at start</h3><div class="paints" style="grid-template-columns:1fr">${STARTS.map(([id, name]) => `<button id="st${id}" class="${startsWith()[0] === id ? 'on' : ''}">${name}</button>`).join('')}</div><p class="dim" style="margin-top:10px">"As you left it" also brings back work you did not save. The others do not.</p><div class="bar"><button data-close>Close</button></div>`,
    Object.fromEntries(STARTS.map(([id]) => ['st' + id, () => { DB.start = id; store(); closeSheet(); render(); }])));
}
function freshBench() {
  // once, when coming from 2.2 or older: those promised to keep the last bench, so keep it
  if (!DB.manual) { keepIfNew(); DB.manual = true; }
  ampPart = null; ohmPair = []; meterKind = 'V';
  const how = startsWith()[0], last = how === 'last' && (DB.saved.find(c => c.name === DB.cur.origin) || newest(DB.saved)[0]);
  if (last) { DB.cur = clone(last); DB.cur.origin = last.name; DB.cur.base = content(DB.cur); } else if (how !== 'left') DB.cur = newBoard();
  DB.cur.uid = newId(); wireCache = null; undo = []; powered = false; sim = null; burnt = probe = null; trace = []; sel = mode = guide = lesson = null; pending = highlight = [];
  arranging = null; folderOpen = null; cat = null; query = ''; page = how === 'projects' ? 'projects' : 'bench'; closeSheet(); movePill(TABS[page]); store(); render(); fit(); recheckSheet();
}
function newProject() { guard(() => loadCircuit(newBoard())); }
/* no answer in 3 seconds keeps it */
function confirmDelete(name, yes, note = '') {
  if (DB.noask) return yes();
  sheet(`<h3>Delete "${esc(name)}"?</h3><p>Are you sure you want to delete this? ${note}</p><div class="bar"><button class="danger" id="yes">Yes, delete</button><button data-close>Keep</button></div>${DB.notimer ? '' : '<div class="timer"><i></i></div><small>No answer in 3 seconds keeps it.</small>'}`, { yes: () => { closeSheet(); yes(); } });
  const mine = $('#sheet'); if (!DB.notimer) setTimeout(() => { if (mine.id === 'sheet') closeSheet(); }, 3000); // a closed sheet loses its id
}
function emptyBench() { DB.cur = blank(); DB.cur.uid = newId(); ampPart = null; ohmPair = []; powered = false; sim = null; burnt = probe = null; trace = []; sel = mode = guide = lesson = null; pending = highlight = []; store(); render(); fit(); }
function clearBench() {
  if (!DB.cur.parts.length && !DB.cur.wires.length) return toast('The board is already empty.');
  guard(() => { snap(); emptyBench(); toast('Cleared. Undo brings it back.'); });
}
function deleteBench() {
  if (!DB.cur.parts.length && !DB.cur.wires.length) return toast('The board is already empty.');
  const yes = () => { closeSheet(); snap(); emptyBench(); toast('Deleted. Undo brings it back.'); };
  if (DB.noask) return yes();
  sheet('<h3>Delete everything on the bench?</h3><p class="dim">It is not saved first. Copies already in Projects stay.</p><div class="bar"><button class="danger" id="yes">Delete</button><button data-close>Keep</button></div>', { yes });
}
