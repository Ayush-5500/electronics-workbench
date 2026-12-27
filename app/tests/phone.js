// node tests/phone.js <picture folder>   The real APK on the virtual phone "wbtest" (port 5590), never on a real phone.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), assert = require('assert');
const ADB = process.env.USERPROFILE + '/Android/Sdk/platform-tools/adb.exe', PKG = 'app.workbench', APK = path.join(__dirname, '../dist/Workbench_v2.9.apk'), OLDV = process.env.OLDV || '2.8', OLD = path.join(__dirname, `../../Workbench_v${OLDV}.apk`), out = process.argv[2];
const wait = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync(ADB, ['-s', 'emulator-' + (process.env.PORT || 5590), ...a], { maxBuffer: 1e8 }), sh = c => { try { return adb('shell', c).toString().trim(); } catch (e) { return String(e.stdout || '').trim(); } };
const shot = n => fs.writeFileSync(path.join(out, n + '.png'), adb('exec-out', 'screencap', '-p'));
let ws, seq = 0; const waiting = {};
const send = (method, params) => new Promise((ok, no) => { waiting[++seq] = m => m.error ? no(Error(m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: seq, method, params })); });
const js = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception.description); return r.result.value; };
async function connect() {
  for (let i = 0; i < 40; i++) try {
    adb('forward', 'tcp:' + (9335 + +(process.env.PORT || 5590) - 5590), 'localabstract:webview_devtools_remote_' + sh('pidof ' + PKG).split(' ')[0]);
    const t = (await (await fetch(`http://127.0.0.1:${9335 + +(process.env.PORT || 5590) - 5590}/json`)).json()).find(x => x.type === 'page');
    ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    ws.onclose = () => Object.values(waiting).forEach(w => w({ error: { message: 'the page connection closed' } }));
    ws.onmessage = m => { m = JSON.parse(m.data); waiting[m.id]?.(m); };
    await js('DB.v'); await js('typeof endIntro === "function" && endIntro(); 0'); await wait(500); return;
  } catch { await wait(500); }
  throw Error('the page did not open');
}
const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const tapAt = async (x, y) => { await touch('touchStart', [[x, y]]); await wait(40); await touch("touchEnd", []); await wait(700); };
const tapOn = async sel => { for (let i = 0; i < 30 && !(await js(`!!document.querySelector(${JSON.stringify(sel)})`)); i++) await wait(300); await wait(500); for (let i = 0, was = ''; i < 20; i++) { const now = await js(`JSON.stringify(document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect())`); if (now === was) break; was = now; await wait(120); } const r = await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)throw Error("missing "+${JSON.stringify(sel)}+" on "+page);const q=e.getBoundingClientRect();if(e.closest("#page")&&!e.closest("#dock,#hint,#top,#meter,#lesson")&&(q.bottom>innerHeight-100||q.top<0))e.scrollIntoView({block:"center"});if(e.closest("#sheet"))e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); await tapAt(...r); };
const settle = () => wait(900);
const hole = h => js(`(()=>{const [x,y]=holeXY('${h}'),s=$('#stage').getBoundingClientRect(),k=s.width/view.w;return [s.x+(x-view.x)*k,s.y+(y-view.y)*k]})()`);
const tapHole = async h => tapAt(...await hole(h));
const swipe = async (a, b) => { await touch('touchStart', [a]); for (let i = 1; i <= 8; i++) await touch('touchMove', [[a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]]); await touch('touchEnd', []); await wait(400); };
const pinch = async (c, from, to) => { const p = d => [[c[0] - d, c[1]], [c[0] + d, c[1]]]; await touch('touchStart', p(from)); for (let i = 1; i <= 8; i++) await touch('touchMove', p(from + (to - from) * i / 8)); await touch('touchEnd', []); await wait(400); };
let bad = 0;
const ok = async (n, f) => { if (process.env.ONLY && !new RegExp(process.env.ONLY).test(n)) return; try { const r = await f(); console.log('ok   ' + n + (r ? ` (${r})` : '')); } catch (e) { bad++; console.log("FAIL " + n + ": " + e.message.split("\n").slice(0, process.env.ONLY ? 40 : 1).join("\n")); } };
(async () => {
  assert(adb('emu', 'avd', 'name').toString().startsWith('wbtest'), 'port 5590 is not my virtual phone');
  fs.mkdirSync(out, { recursive: true }); sh('settings put global hide_error_dialogs 1'); sh('settings put global heads_up_notifications_enabled 0');   // a busy computer makes the virtual phone's own screens complain
  if (!process.env.ONLY || /installs over/.test(process.env.ONLY)) { sh('pm uninstall ' + PKG); adb('install', OLD); } sh('rm -rf /sdcard/Download/workbench* /sdcard/Download/Workbench'); adb('logcat', '-c'); let old; if (process.env.ONLY && !/installs over/.test(process.env.ONLY)) { sh(`am start -W -n ${PKG}/.MainActivity`); await connect(); }
  await ok('version 2.9 installs over the old version and keeps the work', async () => {
    sh(`am start -W -n ${PKG}/.MainActivity`); await connect(); await wait(800);
    old = await js(`DB.cur = starterState(STARTERS[0]); DB.cur.wires.push(['a20', 'a25']); DB.saved = [{ ...starterState(STARTERS[2]), name: 'My rover' }, { ...newBoard(), name: 'Old sensors', seq: 3, parts: [...newBoard().parts,
      { id: 1, part: 'Sound sensor KY-038', x: 420, y: 700, seat: { c: 'b', r: 38 }, state: {} }, { id: 2, part: 'DS18B20 temperature', x: 420, y: 300, seat: { c: 'c', r: 10 }, state: {} }], wires: [...newBoard().wires, ['a10', 'L+10'], ['a12', 'L-12'], ['m1.2', 'a20']] }, { ...starterState(LESSONS[4].start), name: 'Old blocks', parts: starterState(LESSONS[4].start).parts.map((p, i) => i ? p : { ...p, state: { prog: [{ t: 'repeat', n: 2, do: [{ t: 'set', pin: '23', v: 1 }, { t: 'wait', ms: 200 }, { t: 'set', pin: '23', v: 0 }, { t: 'wait', ms: 200 }] }, { t: 'if', pin: '4', is: 'low', up: true, yes: [{ t: 'set', pin: '22', v: 1 }], no: [] }, { t: 'if', pin: '34', is: 'below', v: 2000, yes: [{ t: 'set', pin: '21', v: 1 }], no: [{ t: 'set', pin: '21', v: 0 }] }] } }) }];
    if (!DB.saved.every(validCircuit)) throw Error('the old version refuses its own project');
    if (sim) sim = null; render(); if ('${OLDV}' === '2.6' && !holesOf(DB.saved[1].parts[1])) throw Error('the old version did not have it plugged in'); DB.owned = { 'HC-SR04 distance': 3, 'Carbon film resistor ¼W@1000': 8 }; store(); JSON.stringify([DB.cur, DB.saved, DB.owned])`);
    ws.close(); sh('am force-stop ' + PKG); adb('install', '-r', APK); sh(`am start -W -n ${PKG}/.MainActivity`); await connect();
    const [cur, saved, owned] = JSON.parse(old), now = await js('DB'); assert.deepStrictEqual([now.cur.parts.length, now.owned], [1, owned]); assert.deepStrictEqual(now.saved.map(c => c.name), OLDV === '2.1' ? [...saved.map(c => c.name), cur.name] : saved.map(c => c.name)); assert(now.saved.every(c => c.folder === undefined)); if (OLDV === '2.1') assert.deepStrictEqual(now.saved.at(-1).wires, cur.wires); 
    // KY-038 grew from 3 pins to 4, so at row 38 it no longer fits: it must lie beside the board, with its wire, and nothing may break
    assert.deepStrictEqual(now.saved.find(c => c.name === 'Old sensors'), saved[1]); await js("loadCircuit({ ...DB.saved.find(c => c.name === 'Old sensors'), origin: 'Old sensors' }); 0"); await wait(700); shot('00-old-sensors'); assert(await js("$('#sheet')?.textContent.toLowerCase().includes('was vcc, now gnd')"), 'no wire check'); await tapOn('#rshow'); assert.deepStrictEqual(await js('highlight'), ['c10', 'c11', 'c12']); shot('00-show-me'); assert((await js('check()')).some(x => /pin order was corrected/.test(x.text))); await js('highlight=[]; recheckSheet(); 0'); await settle(); await tapOn('#rok'); await settle(); assert(await js("!unchecked(DB.cur).length && !unchecked(DB.saved.find(c => c.name === 'Old sensors')).length && !dirty()"), 'not marked'); await js("loadCircuit({ ...DB.saved.find(c => c.name === 'Old sensors'), origin: 'Old sensors' }); 0"); await settle(); assert(!await js("!!$('#sheet')"), 'asked again');
    assert.deepStrictEqual(await js("[!!holesOf(partById(1)), holesOf(partById(2)), $('#stage').innerHTML.includes('NaN')]"), [false, ['c12', 'c10', 'c11'], false]); await js('start(); 0'); await wait(1500); assert.strictEqual(await js('burnt'), 2, 'the DS18B20 legs moved, so its old wires are backwards and the app must stop it'); await js('powered=false; sim=null; render(); 0');
    // a 2.7 or 2.8 block program is untouched, opens as saved, and still blinks
    assert.strictEqual(await js("Phone.get('wb-bad') ?? null"), null, 'the old data was refused'); await js("loadCircuit({ ...DB.saved.find(c => c.name === 'Old blocks'), origin: 'Old blocks' }); 0"); await settle(); assert.deepStrictEqual(await js('[dirty(), DB.cur.parts[0].state.prog]'), [false, saved[2].parts[0].state.prog]); await js('start(); 0');
    const seen = await js("new Promise(done=>{const s=new Set();const t=setInterval(()=>{const o=live(0)?.out;if(o)s.add(o['23']+'/'+o['22']+'/'+o['21'])},20);setTimeout(()=>{clearInterval(t);done([...s].sort())},2500)})"); assert(seen.some(x => x[0] === '1') && seen.some(x => x[0] === '0') && seen.includes('0/0/1'), 'old program: ' + seen); await js('powered=false; sim=null; render(); 0');
    await js(`DB = { ...DB, cur: newBoard(), saved: [], owned: {} }; store(); render(); fit(); 0`); ws.close(); sh('am force-stop ' + PKG);
  });
  await ok('app opens with the animation', async () => { const r = sh(`am start -W -n ${PKG}/.MainActivity`); await wait(500); shot('00-opening'); await connect(); await wait(800); shot('01-bench'); return (r.match(/TotalTime: (\d+)/) || [])[1] + ' ms'; });
  await ok('build an LED circuit by touch', async () => {
    for (const [part, holes] of [['Carbon film resistor ¼W', ['b3', 'b7']], ['Red LED 5mm', ['d7', 'd8']]]) {
      await tapOn('[data-add]'); await tapOn('#q'); await send('Input.insertText', { text: part }); await wait(300); await tapOn(`#list [data-part="${part}"]`); await settle(); await tapOn('[data-place]'); await settle();
      for (const h of holes) await tapHole(h);
    }
    await tapOn('[data-mode="wire"]'); for (const h of ['L+3', 'a3', 'a8', 'L-8']) await tapHole(h); await tapOn('[data-cancel]');
    assert.strictEqual(await js('DB.cur.parts.length'), 3); assert.strictEqual(await js('DB.cur.wires.length'), 4);
  });
  await ok('set 330 ohm, power on, LED lights at about 9 mA', async () => {
    await tapHole('b5'); assert(await js('!!$("[data-value]")'), 'no value box'); await js(`const i=$('[data-value]'); i.value='330'; i.dispatchEvent(new Event('change',{bubbles:true}))`); await wait(200); await tapOn('#hint [data-cancel]');
    await tapOn('[data-power]'); await wait(900); const ma = await js('live(DB.cur.parts[2].id).i*1000'); assert(ma > 8 && ma < 10, 'LED ' + ma + ' mA'); shot('02-led-on'); return ma.toFixed(1) + ' mA';
  });
  await ok('meter reads the LED voltage', async () => { await tapOn('[data-mode="meter"]'); await tapHole('e7'); await wait(500); const t = await js(`$('#meter strong').textContent`); assert(/^(1\.9|2\.0)\d V$/.test(t), t); shot('03-meter'); await tapOn('[data-cancel]'); return t; });
  await ok('pinch zooms, and a wire still lands on the right holes', async () => {
    const w = await js('view.w'), c = await hole('c10'); await pinch(c, 40, 110); const w2 = await js('view.w'); assert(w2 < w * .6, `${w} -> ${w2}`);
    await tapOn('[data-mode="wire"]'); await tapHole('b12'); await tapHole('e14'); await tapOn('[data-cancel]'); assert.deepStrictEqual(await js('DB.cur.wires.at(-1)'), ['b12', 'e14']); shot('04-zoomed');
    await tapOn('[data-undo]'); assert.strictEqual(await js('DB.cur.wires.length'), 4); await tapOn('[data-fit]');
  });
  await ok('LED with no resistor is stopped with a fix', async () => {
    await tapOn('[data-power]'); await tapOn('[data-mode="wire"]'); await tapHole('c3'); await tapHole('c7'); await tapOn('[data-cancel]'); await tapOn('[data-power]'); await wait(700);
    assert(await js('!!$("#sheet")'), 'no warning ' + await js('JSON.stringify([page,mode,powered,DB.cur.wires,DB.cur.parts.map(p=>p.pins),$("#hint")?.textContent])')); shot('05-warning'); const t = await js('$("#sheet").textContent'); assert(/LED/.test(t), t); await settle(); await tapOn('#sheet [data-close]'); await tapOn('[data-undo]');
  });
  await ok('the offered resistor saves the LED', async () => {
    const before = await js('JSON.stringify(DB.cur)'); await js(`powered = false; sim = null; DB.cur.wires.push(['c3', 'c7']); render(); 0`); await settle();
    await tapOn('[data-power]'); await settle(); await tapOn('#sheet [data-fix]'); await settle(); await tapOn('[data-power]'); await wait(1500);
    const r = await js(`JSON.stringify([powered, !!document.querySelector('#sheet'), live(DB.cur.parts[2].id)?.i * 1000, DB.cur.parts.at(-1).state.value])`), [on, warned, ma, ohm] = JSON.parse(r);
    assert(on && !warned && ma > 5 && ma < 20, r); await js(`powered = false; sim = null; DB.cur = ${before}; store(); render(); 0`); await settle(); return ohm + ' ohm, ' + ma.toFixed(1) + ' mA';
  });
  await ok('Move then leaving the page keeps the part', async () => {
    const before = await js('JSON.stringify(DB.cur.parts)'); await tapHole('b5'); await tapOn('[data-move]'); await tapOn('#nav b:nth-of-type(2)'); await tapOn('#nav b:nth-of-type(1)'); assert.strictEqual(await js('JSON.stringify(DB.cur.parts)'), before);
  });
  await ok('build-it-for-real names each leg', async () => {
    await tapOn('#nav b:nth-of-type(3)'); await tapOn('[data-build]'); await settle(); await tapOn('[data-guide="1"]'); await tapOn('[data-guide="1"]'); const t = await js(`$('#hint').textContent`); shot('13-steps'); assert(/\+ leg d7/.test(t), t); await tapOn('[data-cancel]'); return t.slice(1, 60);
  });
  await ok('parts page, groups, and a sideways swipe does not change page', async () => {
    await tapOn('#nav b:nth-of-type(2)'); await js(`query='';cat=null;render()`); await wait(500); shot('06-parts');
    await swipe([340, 400], [40, 400]); await swipe([40, 400], [340, 400]); assert.strictEqual(await js('page'), 'parts'); return await js('PARTS.length') + ' parts';
  });
  await ok('add an owned sensor with + and see it in both lists', async () => {
    await tapOn('[data-tab="own"]'); await tapOn('[data-newown]'); await send('Input.insertText', { text: 'dht11' }); await wait(300); await settle(); await tapOn('[data-pickown]'); shot('07-add'); await settle(); await tapOn('#oadd'); await wait(500);
    assert(await js('$("#list").textContent.includes("Sensors") && $("#list").textContent.includes("DHT11")')); shot('08-own');
    await tapOn('[data-tab="all"]'); assert(await js('$("#list").textContent.includes("You Own 1")'));
  });
  await ok('projects and tools pages open; starter loads and runs', async () => {
    await js("DB.cur.wires.push(['a20', 'a25']); changed(); 0"); // unsaved work, so the app has to ask
    await tapOn('#nav b:nth-of-type(3)'); shot('09-projects'); await tapOn('[data-starter="2"]'); await settle(); await tapOn('#gskip'); await settle(); await tapOn('[data-power]'); await wait(900); assert(await js('powered'), 'stopped'); shot('10-rover');
    await tapOn('[data-mode="meter"]'); await tapHole('e13'); await wait(600); const v = await js(`$('#meter strong').textContent`); assert(/^3\.[23]\d V$/.test(v), v); await tapOn('#nav b:nth-of-type(4)'); await wait(2000); shot('11-tools'); assert(await js(`document.querySelectorAll('#page [data-tool]').length === 8`)); return 'ESP32 pin sees ' + v;
  });
  await ok('slide the bottom bar', async () => { const n = await js(`[...document.querySelectorAll('#nav b')].map(b=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})`); await swipe(n[3], n[0]); assert.strictEqual(await js('page'), 'bench'); });
  await ok('Back button goes to the bench first', async () => { await tapOn('#nav b:nth-of-type(4)'); sh('input keyevent 4'); await wait(700); assert.strictEqual(await js('page'), 'bench'); });
  const relaunch = async () => { ws.close(); sh('am force-stop ' + PKG); sh(`am start -W -n ${PKG}/.MainActivity`); await connect(); };
  const sheetText = () => js('$("#sheet")?.textContent || ""');
  await ok('unsaved work is not kept; the Save button keeps it', async () => {
    await js(`DB.saved = []; DB.cur = newBoard(); DB.cur.wires.push(['a20', 'a25']); store(); render(); 0`); await settle(); await relaunch(); assert.deepStrictEqual(await js('[DB.cur.wires.length, DB.saved.length]'), [2, 0], 'unsaved work stayed');
    await js(`DB.cur.wires.push(['a20', 'a25']); render(); 0`); await settle(); assert.strictEqual(await js('$("#saved").textContent'), 'Not Saved'); await tapOn('#top [data-save]'); await settle(); shot('26-save'); await tapOn('#ok'); await settle();
    assert.deepStrictEqual(await js('[$("#saved").textContent, DB.saved.map(c => c.name)]'), ['Saved', ['My circuit']]);
    await js(`DB.cur.wires.push(['a30', 'a35']); render(); 0`); await settle(); assert.strictEqual(await js('DB.saved[0].wires.length'), 3, 'saved copy changed without Save'); await tapOn('#top [data-save]'); await settle(); assert.deepStrictEqual(await js('[DB.saved.length, DB.saved[0].wires.length, !!$("#sheet")]'), [1, 4, false], 'Save should update in place');
    await relaunch(); await js(`DB.cur.wires.push(['a20', 'a25']); render(); 0`); await settle(); await tapOn('#top [data-save]'); await settle(); await tapOn('#ok'); await settle(); assert.deepStrictEqual(await js('DB.saved.map(c => c.name)'), ['My circuit', 'My circuit (2)'], 'a new bench must not replace an old project');
  });
  await ok('Undo after Save keeps the status honest', async () => {
    const save = async () => { await tapOn('#top [data-save]'); await settle(); if (await js('!!$("#ok")')) { await tapOn('#ok'); await settle(); } };
    const before = await js('JSON.stringify([DB.cur, DB.saved])');
    await js(`DB.saved = []; loadCircuit(newBoard()); 0`); await settle(); await js(`snap(); DB.cur.wires.push(['a20', 'a25']); changed(); render(); 0`); await save();
    await tapOn('[data-undo]'); await settle(); assert.deepStrictEqual(await js('[DB.cur.wires.length, saveState(), DB.cur.origin]'), [2, 'Not Saved', 'My circuit']); await save(); assert.deepStrictEqual(await js('[DB.saved.length, DB.saved[0].wires.length, saveState()]'), [1, 2, 'Saved'], 'saved again in place');
    await js(`[DB.cur, DB.saved] = ${before}; store(); render(); 0`); await settle();
  });
  await ok('folders: make one, save into it, dates on everything', async () => {
    const before = await js('JSON.stringify([DB.cur, DB.saved])'); const type = async (sel, t) => { await tapOn(sel); await send('Input.insertText', { text: t }); await wait(300); };
    await js(`DB.saved = []; DB.folders = []; loadCircuit(starterState(STARTERS[0])); 0`); await settle(); await tapOn('#nav b:nth-of-type(3)'); await settle(); await tapOn('[data-newfolder]'); await settle(); await type('#fn', 'Rover "<💡>"'); await tapOn('#ok'); await settle();
    assert.deepStrictEqual(await js('DB.folders.map(f => f.name)'), ['Rover "<💡>"']); assert(/20\d\d, \d+:\d\d [AP]M/.test(await js('$("[data-folder] .date").textContent')), 'folder has no date'); shot('33-folders');
    await tapOn('[data-save]'); await settle(); shot('34-save'); await js(`$('#fo').value = DB.folders[0].id; 0`); await tapOn('#ok'); await settle(); assert.strictEqual(await js('DB.saved[0].folder === DB.folders[0].id && DB.saved[0].savedAt > 0 && !("base" in DB.saved[0])'), true);
    await tapOn('[data-folder]'); await settle(); shot('35-inside'); assert.strictEqual(await js('document.querySelectorAll("#page [data-load]").length'), 1);
    await tapOn('[data-newin]'); await settle(); await js(`snap(); DB.cur.wires.push(['a20', 'a25']); DB.cur.name = 'Second'; changed(); render(); 0`); await tapOn('#top [data-save]'); await settle(); assert.strictEqual(await js('$("#fo").value === DB.folders[0].id'), true, 'folder not preselected'); await tapOn('#ok'); await settle(); assert.strictEqual(await js('inFolder(DB.folders[0].id).length'), 2);
    // moved while it is open on the bench, then saved: it stays where it was moved to
    await tapOn('#nav b:nth-of-type(3)'); await settle(); await tapOn('[data-refile="1"]'); await settle(); await js(`$('#fo').value = ''; 0`); await tapOn('#ok'); await settle(); await js(`DB.cur.wires.push(['a30', 'a35']); save(); 0`); await settle(); assert.deepStrictEqual(await js('[DB.saved[1].folder ?? null, DB.saved[1].wires.length]'), [null, 4]);
    await relaunch(); assert.deepStrictEqual(await js('[DB.folders.length, DB.saved.length]'), [1, 2], 'lost after a forced stop');
    await tapOn('#nav b:nth-of-type(3)'); await settle(); shot('36-projects'); await tapOn('[data-folder]'); await settle(); sh('input keyevent 4'); await settle(); assert(await js('folderOpen === null && page === "projects"'), 'Back should close the folder');
    await tapOn('[data-folder]'); await settle(); await tapOn('[data-dropfolder]'); await tapOn('#yes'); await settle(); assert.deepStrictEqual(await js('[DB.folders.length, DB.saved.length, DB.saved.some(c => c.folder)]'), [0, 2, false]);
    await js(`[DB.cur, DB.saved] = ${before}; DB.folders = [{ id: 'keep1', name: 'Kept', made: Date.now() }]; DB.saved[0].folder = 'keep1'; store(); page = 'bench'; render(); movePill(0); 0`); await settle();
  });
  await ok('Projects page: undated old projects, newest first', async () => {
    const before = await js('JSON.stringify([DB.cur, DB.saved, DB.folders])');
    await js(`DB.saved = ['One','Two','Three','Four','Five'].map(n => ({ ...starterState(STARTERS[0]), name: n, origin: n })); DB.folders = [{ id: 'a1', name: 'Rover', made: Date.now() }, { id: 'b2', name: 'Lights', made: Date.now() }]; DB.saved[1].folder = 'a1'; DB.cur = newBoard(); store(); page = 'projects'; folderOpen = null; render(); movePill(2); 0`); await settle();
    const names = () => js('[...document.querySelectorAll("#page [data-load] b")].map(b => b.textContent)'); assert.deepStrictEqual(await names(), ['Five', 'Four', 'Three', 'One']); 
    await js(`loadCircuit(DB.saved[0]); DB.cur.origin = 'One'; DB.cur.wires.push(['a20', 'a25']); save(); page = 'projects'; render(); movePill(2); 0`); await settle(); assert.strictEqual((await names())[0], 'One'); shot('37-full'); await js('$("#page").scrollTop = 500; 0'); await wait(400); shot('38-full-more');
    await js(`[DB.cur, DB.saved, DB.folders] = ${before}; store(); page = 'bench'; render(); movePill(0); 0`); await settle();
  });
  await ok('automatic backup file is written to Download/Workbench', async () => {
    await wait(1500); const ls = sh('ls /sdcard/Download/Workbench/'); assert(/workbench-auto-backup/.test(ls), 'none: ' + ls); const d = JSON.parse(sh('cat /sdcard/Download/Workbench/workbench-auto-backup.json')); assert.deepStrictEqual(d.saved.map(c => c.name), ['My circuit', 'My circuit (2)']); assert(await js(`validDB(${JSON.stringify(d)})`));
    await js(`DB.saved.pop(); store(); 0`); await wait(1500); assert.strictEqual(JSON.parse(sh('cat /sdcard/Download/Workbench/workbench-auto-backup.json')).saved.length, 1); assert.strictEqual(sh('ls /sdcard/Download/Workbench/').split('\n').length, 1, 'second copy made');
  });
  await ok('tapping a hole lights everything joined to it', async () => {
    await js(`closeSheet(); DB.cur = starterState(STARTERS[0]); powered=false; sim=null; page='bench'; mode=sel=guide=null; render(); movePill(0); fit(); 0`); await settle(); await tapHole('c8');
    assert.strictEqual(await js('sel.term && litNet(sel.term).holes.length'), 45, 'row 8 plus the minus rail'); const t = await js('$("#hint").textContent'); assert(/Red/.test(t) && /5V/.test(t), t); shot('27-lit'); await tapHole('b8'); assert.strictEqual(await js('sel'), null);
    assert.deepStrictEqual(await js('wireKinds(circuit())'), ['v5', 'gnd', 'v5', 'gnd']); return t.slice(0, 60);
  });
  await ok('meter reads current and resistance', async () => {
    await tapOn('[data-mode="meter"]'); await tapOn('[data-meter="Ω"]'); await tapHole('a3'); await tapHole('a7'); await wait(400); const r = await js('$("#meter strong").textContent'); assert.strictEqual(r, '330 Ω'); shot('28-ohms');
    await tapOn('[data-meter="A"]'); await tapOn('[data-power]'); await tapHole('b5'); await wait(700); const a = await js('$("#meter strong").textContent'); assert(/^\d(\.\d+)? mA$/.test(a), a); shot('29-amps'); await tapOn('#hint [data-cancel]'); await js('meterKind = "V"; powered = false; sim = null; render(); 0'); return r + ', ' + a;
  });
  await ok('part card says what it does and the usual mistake', async () => {
    await js(`partSheet('HC-SR04 distance'); 0`); await settle(); const t = await sheetText(); assert(/About This Part|About this part/.test(t) && /ultrasound/.test(t) && /divider/.test(t) && /4\.5–5\.5 V/.test(t), t.slice(0, 300)); shot('30-info'); await js(`$('#sheet').scrollTop = 300; 0`); await wait(300); shot('31-info-more'); await js('closeSheet(); 0'); await settle();
    await tapOn('#nav b:nth-of-type(4)'); await settle(); await tapOn('[data-tool="colours"]'); await settle(); shot('32-colours'); await js('closeSheet(); 0'); await settle(); await tapOn('#nav b:nth-of-type(1)');
  });
  await ok('backup opens the file saver', async () => { await tapOn('#nav b:nth-of-type(4)'); await wait(500); await js(`$('#page').scrollTop=999`); await wait(300); await js(`DB.cur.wires.push(['a1', 'a5']); 0`); await tapOn('[data-tool="backup"]'); await wait(2500); shot('12-backup'); assert(/documentsui/i.test(sh("dumpsys activity activities | grep -m3 topResumedActivity")), 'no file screen'); });
  const ui = async re => { for (let i = 0; i < 12; i++) { sh('uiautomator dump /sdcard/ui.xml'); const m = [...sh('cat /sdcard/ui.xml').matchAll(/<node[^>]*?text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)].find(m => re.test(m[1])); if (m) { sh(`input tap ${(+m[2] + +m[4]) / 2} ${(+m[3] + +m[5]) / 2}`); await wait(2500); return; } await wait(1000); } throw Error('not on screen: ' + re); };
  await ok('backup saved to a real file and restored from it', async () => {
    assert(await js(`DB.cur.wires.some(w => w[0] === 'a1')`), 'the file screen reset the bench'); const saved = await js('JSON.stringify(DB)'); await ui(/^save$/i); const file = sh('ls /sdcard/Download/'); assert(/workbench-backup/.test(file), 'no file: ' + file);
    await js(`DB.owned = {}; store(); 0`); await tapOn('[data-tool="restore"]'); await wait(2500); await ui(/workbench-backup/); await settle(); await tapOn('#yes'); await settle(); assert.strictEqual(await js('JSON.stringify(DB)'), saved);
  });
  await ok('a bad backup file changes nothing', async () => { const before = await js('JSON.stringify(DB)'); await js(`restored('{"app":"workbench","v":1}'); restored('junk'); 0`); assert.strictEqual(await js('JSON.stringify(DB)'), before); assert(await js('!document.querySelector("#sheet")')); });
  await ok('open a group, see a part picture and pin rows, Back returns', async () => {
    await js(`page='bench'; arranging=null; cat=null; query=''; tab='all'; closeSheet(); render(); movePill(0); 0`); await settle(); await tapOn('#nav b:nth-of-type(2)'); await settle(); await tapOn('[data-cat="boards"]'); await settle(); shot('14-group');
    await tapOn('#list [data-part="ESP32 DevKit 38-pin"]'); await settle(); shot('15-part'); assert.strictEqual(await js(`document.querySelectorAll('#sheet .pins').length`), 2); assert(await js(`!!$('#sheet .photo svg')`)); assert(await js(`[...document.querySelectorAll('#sheet .pins, #sheet .pins span')].every(e => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1)`), 'pin names cut off');
    sh('input keyevent 4'); await settle(); sh('input keyevent 4'); await settle(); assert(await js(`cat === null && page === 'parts' && !!$('[data-cat="boards"]')`));
    assert.deepStrictEqual(await js(`[...document.querySelectorAll('#page [data-cat]')].slice(0,4).map(e=>e.dataset.cat)`), ['boards', 'sensors', 'transistors', 'displays']);
  });
  const drag = async (from, to) => { const at = async i => js(`(()=>{const r=document.querySelectorAll('#sort .grip')[${i}].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); const a = await at(from), b = await at(to); await touch('touchStart', [a]); await wait(100); for (let i = 1; i <= 10; i++) { await touch('touchMove', [[a[0], a[1] + (b[1] - a[1] - 20) * i / 10]]); await wait(60); } await wait(300); await touch('touchEnd', []); await wait(500); };
  await ok('reorder groups and parts, and it survives a restart', async () => {
    await tapOn('#nav b:nth-of-type(4)'); await settle(); await tapOn('[data-tool="arrange"]'); await settle(); await drag(2, 0); shot('16-arrange');
    const g = await js('DB.catOrder.slice(0,3)'); assert.strictEqual(g[0], 'transistors', g.join());
    await tapOn('[data-arrange="sensors"]'); await settle(); await tapOn('#sort .row:nth-child(5) [data-totop]'); const first = await js('DB.partOrder.sensors[0]');
    ws.close(); sh('am force-stop ' + PKG); sh(`am start -W -n ${PKG}/.MainActivity`); await connect();
    assert.strictEqual(await js('partsIn("sensors")[0].name'), first); assert.strictEqual(await js('catList()[0][0]'), 'transistors'); await js('delete DB.catOrder; delete DB.partOrder; store(); 0'); return first;
  });
  await ok('Parts I want: add, change, move to owned', async () => {
    await tapOn('#nav b:nth-of-type(2)'); await settle(); await tapOn('[data-tab="want"]'); await settle(); await tapOn('[data-newown]'); await settle(); await send('Input.insertText', { text: 'sg90' }); await wait(400); await tapOn('#sheet [data-pickown]'); await settle(); await tapOn('#oadd'); await settle();
    assert(await js('!!$(".wantrow")'), await js('JSON.stringify([tab, query, DB.want, $("#sheet")?.textContent.slice(0, 200)])'));
    await tapOn('#page .wantrow [data-by="1"]'); shot('17-want'); assert.strictEqual(await js('DB.want["SG90 servo"]'), 2); const had = await js('DB.owned["SG90 servo"]||0'); await tapOn('[data-got]'); await settle(); assert.strictEqual(await js('DB.owned["SG90 servo"]'), had + 2); assert(await js('!DB.want["SG90 servo"]'));
  });
  await ok('Clear asks about unsaved work, Delete does not save, Undo brings it back', async () => {
    const dirtyStarter = async () => { await js(`DB.saved = []; loadCircuit(starterState(STARTERS[0])); DB.cur.wires.push(['a20', 'a25']); render(); 0`); await settle(); };
    await dirtyStarter(); await tapOn('[data-clear]'); await settle(); shot('18-clear'); await tapOn('#gskip'); await settle(); assert.deepStrictEqual(await js('[DB.cur.parts.length, DB.saved.length]'), [0, 0]);
    await tapOn('[data-undo]'); await settle(); assert.strictEqual(await js('DB.cur.parts.length'), 3);
    await tapOn('[data-clear]'); await settle(); await tapOn('#gsave'); await settle(); await tapOn('#ok'); await settle(); assert.deepStrictEqual(await js('[DB.cur.parts.length, DB.saved.map(c=>c.name)]'), [0, ['Light your first LED']]);
    await tapOn('[data-undo]'); await settle(); await tapOn('[data-wipe]'); await settle(); await tapOn('#yes'); await settle(); assert.deepStrictEqual(await js('[DB.cur.parts.length, DB.saved.length]'), [0, 1]); await tapOn('[data-undo]'); await settle(); assert.strictEqual(await js('DB.cur.parts.length'), 3);
  });
  await ok('Meter off removes the box and the graph still has its point', async () => {
    await tapOn('[data-power]'); await settle(); await tapOn('[data-mode="meter"]'); await tapHole('e7'); await wait(600); assert(await js(`!$('#meter').hidden`)); await tapOn('[data-mode="meter"]'); await settle(); assert(await js(`$('#meter').hidden && probe === 'e7'`)); await tapOn('[data-power]');
  });
  await ok('delete a saved project, remove a starter and bring it back', async () => {
    await tapOn('#nav b:nth-of-type(3)'); await settle(); shot('19-projects'); await tapOn('[data-drop="0"]'); await tapOn('#yes'); await settle(); assert.strictEqual(await js('DB.saved.length'), 0);
    await tapOn('[data-hide="1"]'); await wait(4000); assert(await js(`!document.querySelector('#sheet') && !!document.querySelector('#page [data-starter="1"]')`), 'no answer must keep it'); await tapOn('[data-hide="1"]'); await tapOn('#yes'); await settle(); assert(await js(`!document.querySelector('#page [data-starter="1"]')`)); await tapOn('[data-unhide]'); await settle(); assert(await js(`!!document.querySelector('#page [data-starter="1"]')`));
    return await js(`$('#page [data-starter="0"] b').textContent`);
  });
  await ok('Back leaves the app, reopening plays the animation and the app still works', async () => {
    await js(`closeSheet(); page='bench'; mode=sel=guide=null; render(); movePill(0); 0`); await settle(); sh('input keyevent 4'); await wait(1500); sh(`am start -W -n ${PKG}/.MainActivity`); await wait(5000);
    assert(await js(`!document.querySelector('#intro')`), 'the opening screen stayed'); assert.deepStrictEqual(await js('[page, DB.cur.parts.length]'), ['bench', 1]); await tapOn('#nav b:nth-of-type(2)'); await settle(); assert.strictEqual(await js('page'), 'parts');
  });
  await ok('Back and a quick reopen gives a fresh bench, and switching apps afterwards keeps the work', async () => {
    await js("loadCircuit(starterState(STARTERS[0])); 0"); await settle(); sh(`input keyevent 4; am start -n ${PKG}/.MainActivity`); await wait(5000); assert.strictEqual(await js('DB.cur.parts.length'), 1, 'the old bench stayed');
    await js("loadCircuit(starterState(STARTERS[0])); 0"); sh('input keyevent 3'); await wait(1500); sh(`am start -n ${PKG}/.MainActivity`); await wait(3000); assert.strictEqual(await js('DB.cur.parts.length'), 3, 'switching apps lost the work'); await js('loadCircuit(newBoard()); undo=[]; 0');
  });
  await ok('+ asks before leaving unsaved work', async () => {
    await js(`DB.saved = []; loadCircuit(starterState(STARTERS[0])); DB.cur.name = 'Mine'; DB.cur.wires.push(['a20', 'a25']); store(); 0`); await settle(); await tapOn('#nav b:nth-of-type(3)'); await settle(); shot('20-projects'); await tapOn('[data-blank]'); await settle(); await tapOn('#gsave'); await settle(); await tapOn('#ok'); await settle();
    assert.deepStrictEqual(await js('[page, DB.cur.parts.length, DB.saved.map(c => c.name)]'), ['bench', 1, ['Mine']]);
    await tapOn('#nav b:nth-of-type(3)'); await settle(); await tapOn('[data-drop="0"]'); await settle(); shot('21-confirm'); await wait(3000); assert.strictEqual(await js('DB.saved.length'), 1); await tapOn('#nav b:nth-of-type(4)'); await settle(); shot('22-tools');
  });
  await ok('+ on an untouched or just-deleted board adds nothing', async () => {
    const plus = async () => { await js(`page='projects'; render(); movePill(2); 0`); await settle(); await tapOn('[data-blank]'); await settle(); };
    await js(`DB.saved = []; DB.cur = newBoard(); store(); 0`); await plus(); assert.strictEqual(await js('DB.saved.length'), 0, 'empty board saved');
    await js(`loadCircuit(starterState(STARTERS[0])); 0`); await plus(); assert.strictEqual(await js('DB.saved.length'), 0, 'untouched starter saved');
    await js(`DB.saved = [{ ...starterState(STARTERS[0]), name: 'Gone' }]; DB.saved[0].wires.push(['a20', 'a25']); loadCircuit(DB.saved[0]); page='projects'; render(); movePill(2); 0`); await settle(); await tapOn('[data-drop="0"]'); await tapOn('#yes'); await settle(); await plus(); assert.strictEqual(await js('DB.saved.length'), 0, 'deleted project came back');
  });
  await ok('All / Own / Want change on the same page', async () => {
    await js(`closeSheet(); page='parts'; tab='all'; cat=null; query=''; render(); movePill(1); 0`); await settle();
    for (const t of ['own', 'want', 'all']) { assert.deepStrictEqual(await js(`document.querySelector('[data-tab="${t}"]').click(); [tab, !!document.querySelector('.ghost'), document.querySelector('#page').getAnimations().length]`), [t, false, 0]); }
    await js(`cat='boards'; render(); 0`); await settle(); assert.strictEqual(await js(`document.querySelector('[data-tab="own"]').click(); !!document.querySelector('.ghost')`), false, 'from inside a group');
  });
  await ok('ESP32 and ultrasonic sensor plug into the holes when dragged on', async () => {
    await js(`closeSheet(); DB.cur = newBoard(); page='bench'; mode=sel=guide=null; render(); movePill(0); view={x:-40,y:-60,w:700}; setView(); 0`); await settle();
    const scr = (x, y) => js(`(()=>{const s=$('#stage').getBoundingClientRect(),k=s.width/view.w;return [s.x+(${x}-view.x)*k,s.y+(${y}-view.y)*k]})()`);
    const dragMod = async (id, x, y) => { const b = await js(`(()=>{const p=partById(${id}),b=modBox(p),m=holesOf(p)?null:pinMiddle(p);return {grab:[b.x+b.w-18,b.y+b.h-14],mid:m?[p.x+m[0],p.y+m[1]]:(()=>{const q=holesOf(p).map(holeXY);return [(Math.min(...q.map(a=>a[0]))+Math.max(...q.map(a=>a[0])))/2,(Math.min(...q.map(a=>a[1]))+Math.max(...q.map(a=>a[1])))/2]})()}})()`);
      const from = await scr(...b.grab), to = await scr(b.grab[0] + x - b.mid[0], b.grab[1] + y - b.mid[1]); await touch('touchStart', [from]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[from[0] + (to[0] - from[0]) * i / 10, from[1] + (to[1] - from[1]) * i / 10]]); await touch('touchEnd', []); await wait(700); };
    await js(`DB.cur.parts.push({id:DB.cur.seq++,part:'HC-SR04 distance',x:370,y:200,state:{}}); changed(); render(); 0`);
    const id = await js('DB.cur.parts.at(-1).id'); await dragMod(id, 100, 210); shot('23-sensor'); const h = await js(`holesOf(partById(${id}))`); assert(h && /^c/.test(h[0]), 'not plugged in ' + h);
    await js(`DB.cur.wires.push(['L+5', 'a' + ${JSON.stringify(h)}[0].slice(1)], ['L-5', 'a' + ${JSON.stringify(h)}[3].slice(1)]); changed(); powered=false; start(); 0`); await wait(900);
    assert(await js(`live(${id}).on`), 'sensor not powered through its rows'); await js(`probe = 'e' + ${JSON.stringify(h)}[0].slice(1); mode='meter'; drawLive(); 0`); await wait(400); assert.match(await js(`$('#meter strong').textContent`), /^[45]\.\d\d V$/);
    await js(`mode=null; powered=false; sim=null; render(); 0`); await dragMod(id, 440, 500); assert.strictEqual(await js(`holesOf(partById(${id}))`), null, 'did not unplug'); await tapOn('[data-undo]'); await settle(); assert.deepStrictEqual(await js(`holesOf(partById(${id}))`), h);
    await js(`DB.cur.parts.push({id:DB.cur.seq++,part:'ESP32 DevKit 38-pin',x:370,y:20,state:{}}); changed(); render(); 0`); const e = await js('DB.cur.parts.at(-1).id'); await dragMod(e, 170, 520); shot('24-esp32');
    const eh = await js(`holesOf(partById(${e}))`); assert(eh && /^b/.test(eh[0]) && /^i/.test(eh[19]), 'ESP32 ' + eh);
    // zoomed far out, a tap a little off an ESP32 pin must still pick that pin, never a hidden hole under the board
    await js(`view={x:-300,y:-100,w:1100}; setView(); mode='wire'; pending=[]; render(); 0`); await settle();
    for (const [k, dx, dy] of [[5, 6, 5], [24, -6, 4], [2, -7, -5], [30, 8, -3]]) { const [x, y] = await js(`termXY('m${e}.${k}')`); await js(`pending=[]; 0`); await tapAt(...await scr(x + dx, y + dy)); assert.strictEqual(await js('pending[0]'), `m${e}.${k}`, 'zoomed out, pin ' + k); }
    shot('25-zoomed-out'); await js(`mode=null; pending=[]; render(); 0`);
    await js(`DB.saved = []; save(); 0`); await settle(); await tapOn('#ok'); await relaunch(); assert(await js(`DB.saved.some(c => c.parts.some(p => p.part === 'ESP32 DevKit 38-pin' && p.seat))`), 'seat not saved');
    return 'sensor ' + h[0] + '-' + h[3] + ', ESP32 ' + eh[0] + ' and ' + eh[19];
  });
  await ok('2.5 turn: LED, chip and ESP32', async () => {
    await js(`page='bench'; DB.cur = starterState(STARTERS[4]); mode=sel=null; changed(); render(); fit(); 0`); await settle();
    const pins = n => js(`DB.cur.parts.find(p => p.part === '${n}').pins`), led = await pins('Red LED 5mm');
    await js(`sel={part:DB.cur.parts.find(p=>p.part==='Red LED 5mm').id}; render(); 0`); await tapOn('[data-turn]'); assert.deepStrictEqual(await pins('Red LED 5mm'), [...led].reverse());
    await tapOn('[data-undo]'); assert.deepStrictEqual(await pins('Red LED 5mm'), led);
    await js(`sel={part:DB.cur.parts.find(p=>p.part==='NE555').id}; render(); 0`); await tapOn('[data-turn]'); assert.deepStrictEqual(await pins('NE555'), ['f8', 'f7', 'f6', 'f5', 'e5', 'e6', 'e7', 'e8']); shot('50-turned-chip');
    await js(`DB.cur = blank(); DB.cur.parts.push({id:1,part:'TIP120',pins:['c12','c13','c14'],state:{}}); DB.cur.seq=2; changed(); sel={part:1}; render(); fit(); 0`); await tapOn('[data-turn]'); assert.deepStrictEqual(await pins('TIP120'), ['c14', 'c13', 'c12']); await tapOn('[data-move]');
    assert((await js("$('#hint').textContent")).includes(await js("[...BYID.TIP120.pins].reverse().join(' ')")), 'turned hint'); await tapHole('b5'); assert.deepStrictEqual(await pins('TIP120'), ['b7', 'b6', 'b5']); shot('49-turned-transistor');
    await js(`DB.cur = blank(); DB.cur.parts.push({id:DB.cur.seq++,part:'ESP32 DevKit 38-pin',x:0,y:0,seat:{c:'b',r:3},state:{}}); changed(); sel={part:1}; render(); fit(); 0`); await settle();
    const before = await js('holesOf(DB.cur.parts[0])'); await tapOn('[data-turn]'); const after = await js('holesOf(DB.cur.parts[0])'); shot('51-turned-esp32');
    assert.notDeepStrictEqual(after, before); assert.deepStrictEqual([...after].sort(), [...before].sort()); assert(await js('validDB(DB)'));
  });
  await ok('2.5 wire colour: choose, keep in the project, back to automatic', async () => {
    await js(`page='bench'; DB.saved=[]; DB.cur = starterState(STARTERS[0]); mode=null; sel={wire:2}; changed(); render(); fit(); 0`); await tapOn('[data-paint]'); shot('52-colours'); await tapOn('#paint11');
    assert.deepStrictEqual(await js('DB.cur.colours'), { 'L+3|a3': '#ff5fa2' }); assert(await js(`$('#dyn').innerHTML.includes('stroke="#ff5fa2"')`)); shot('53-pink-wire');
    await js('save(); 0'); await tapOn('#ok'); assert.strictEqual(await js('DB.saved[0].colours["L+3|a3"]'), '#ff5fa2'); assert(await js('validDB(DB) && !dirty()'));
    await js('sel={wire:2}; render(); 0'); await tapOn('[data-paint]'); await tapOn('#paintauto'); assert.strictEqual(await js('DB.cur.colours === undefined && dirty()'), true);
  });
  await ok('2.8 Parts page: no owned switch, breadboards last', async () => {
    await js(`DB.owned={'HC-SR04 distance':1}; DB.ownonly=true; tab='all'; cat=null; query=''; page='bench'; render(); go('parts'); movePill(1); 0`); await settle(); shot('54-parts-top');
    assert.deepStrictEqual(await js("[document.querySelectorAll('[data-set=ownonly]').length, document.querySelectorAll('#list [data-cat]').length, $('#list').lastElementChild.id]"), [0, 13, 'boardrow']);
    await js("$('#page').scrollTop=9999; 0"); await wait(300); shot('54-parts-bottom'); await tapOn('[data-board="1"]'); assert.strictEqual(await js('DB.cur.boards'), 2); await tapOn('[data-board="-1"]'); assert.strictEqual(await js('DB.cur.boards'), undefined);
    await js("$('#page').scrollTop=0; 0"); await tapOn('#q'); await send('Input.insertText', { text: 'servo' }); await wait(300); assert(!await js("!!$('#boardrow')"), 'breadboards shown in a search'); await js('delete DB.ownonly; query=""; render(); 0');
  });
  await ok('2.8 fast tab switching ends on the right page', async () => {
    for (const end of ['tools', 'bench', 'parts']) { await js(`(async()=>{for (const p of ['parts','projects','bench','tools','bench','projects','${end}']) { movePill(TABS[p]); go(p); await new Promise(r=>setTimeout(r,90)); }})()`); await settle(); assert.deepStrictEqual(await js("[page, document.querySelectorAll('.ghost').length, document.querySelectorAll('#page').length, getComputedStyle($('#page')).transform]"), [end, 0, 1, 'none']); }
    await js("go('bench'); movePill(0); 0"); await settle(); await tapOn('[data-add]'); assert.strictEqual(await js('page'), 'parts');
  });
  await ok('2.5 search projects, rename a folder', async () => {
    await js(`DB.folders=[{id:'fa',name:'Rover',made:1}]; DB.saved=[{...starterState(STARTERS[0]),name:'Alpha',folder:'fa'},{...starterState(STARTERS[1]),name:'Beta'}]; page='bench'; render(); go('projects'); movePill(2); 0`); await settle();
    await tapOn('#prq'); await send('Input.insertText', { text: 'rover' }); await wait(300); assert.deepStrictEqual(await js("[document.querySelectorAll('#plist [data-folder]').length, document.querySelectorAll('#plist [data-load]').length]"), [1, 1]); shot('55-search');
    await tapOn('#plist [data-folder]'); await tapOn('[data-renamefolder]'); await js("$('#fn').value='My robots'; 0"); await tapOn('#ok'); assert.deepStrictEqual(await js("[DB.folders[0].name, DB.saved[0].folder]"), ['My robots', 'fa']); shot('56-renamed');
  });
  await ok('2.5 settings and the settle warning', async () => {
    await js("page='bench'; render(); go('tools'); movePill(3); 0"); await settle();
    for (const k of ['noauto', 'noshaky', 'plainwires', 'nosnap', 'nomotion', 'notimer']) { await js(`document.querySelector('[data-set="${k}"]').scrollIntoView({block:'center'}); 0`); await tapOn(`[data-set="${k}"]`); assert.strictEqual(await js('DB.' + k), true, k); }
    shot('57-settings'); await js("document.querySelector('[data-speed]').scrollIntoView({block:'center'}); 0"); await tapOn('[data-speed]'); assert.strictEqual(await js('DB.speed'), .5);
    await js("confirmDelete('x', () => {}); 0"); await wait(3600); assert(await js("!!$('#sheet')"), 'question stays open'); await js('closeSheet(); 0');
    await relaunch(); assert.deepStrictEqual(await js('[DB.noauto, DB.nomotion, DB.speed]'), [true, true, .5]);
    await js(`for (const k of ['noauto','noshaky','plainwires','nosnap','nomotion','notimer','speed']) delete DB[k]; DB.cur = starterState(STARTERS[0]); changed(); start(); 0`); await wait(1500); assert.strictEqual(await js("$('#pw').textContent"), 'Power On');
    await js("sim.step = function () { this.rough = 9; return []; }; 0"); await wait(700); assert.strictEqual(await js("$('#pw').textContent"), 'Readings May Be Wrong'); shot('58-unsettled'); await js('powered=false; sim=null; render(); 0');
  });
  await ok('2.6 opening: plays smoothly and leaves, a tap skips it, the switch turns it off', async () => {
    const r = await js(`page='bench'; render(); intro(); new Promise(done => { const t0 = performance.now(); let last = t0, worst = 0, n = 0; const f = t => { n++; worst = Math.max(worst, t - last); last = t; document.querySelector('#intro') && t - t0 < 6000 ? requestAnimationFrame(f) : done([Math.round(t - t0), n, Math.round(worst)]); }; requestAnimationFrame(f); })`);
    assert(r[0] > 2500 && r[0] < 4500, 'took ' + r[0]);
    await js('intro(); 0'); await wait(500); await tapAt(200, 400); assert(await js("!document.querySelector('#intro')"), 'tap did not skip');
    await js('intro(true); 0'); assert(await js("!!document.querySelector('#intro')")); await js('intro(); 0'); await wait(4200); assert(await js("!document.querySelector('#intro')"), 'held opening stayed');
    await js('DB.nomotion = true; intro(); 0'); assert(await js("!document.querySelector('#intro')")); await js('delete DB.nomotion; 0');
    return `${r[0]} ms, ${r[1]} frames, longest gap ${r[2]} ms`;
  });
  await ok('2.6 breadboards: add by touch, wire across, plug in, only an empty one goes', async () => {
    await js("closeSheet(); DB.cur = newBoard(); undo = []; page='bench'; mode=sel=guide=null; changed(); render(); go('parts'); movePill(1); 0"); await settle();
    await js("$('#page').scrollTop=9999; 0"); await tapOn('[data-board="1"]'); await tapOn('[data-board="1"]'); assert.strictEqual(await js('DB.cur.boards'), 3); shot('60-boards-row');
    await tapOn('#nav b:nth-of-type(1)'); await settle(); await tapOn('[data-fit]'); await tapOn('[data-mode="wire"]'); for (const h of ['L+38', 'L+42', 'L-38', 'L-42']) await tapHole(h); await tapOn('[data-cancel]');
    assert.deepStrictEqual(await js('DB.cur.wires.slice(-2)'), [['L+38', 'L+42'], ['L-38', 'L-42']]);
    await js("DB.cur.parts.push({id:DB.cur.seq++,part:'HC-SR04 distance',x:0,y:0,state:{}}); const q=DB.cur.parts.at(-1), [bx,by]=boardXY(2); plugIn(q, bx+100, by+210); changed(); render(); 0");
    const h = await js('holesOf(DB.cur.parts.at(-1))'); assert(h.every(t => +t.slice(1) > 40 && +t.slice(1) <= 80), 'not on board 2 ' + h);
    await js("DB.cur.wires.push(['L+45', 'a' + holesOf(DB.cur.parts.at(-1))[0].slice(1)], ['L-45', 'a' + holesOf(DB.cur.parts.at(-1))[3].slice(1)]); changed(); start(); 0"); await wait(900); assert(await js('live(DB.cur.parts.at(-1).id).on'), 'no power on board 2'); shot('61-boards'); await js('powered=false; sim=null; render(); 0');
    await js('setBoards(-1); setBoards(-1); 0'); assert.strictEqual(await js('DB.cur.boards'), 2, 'a board in use must stay');
    assert(await js('validDB(DB)')); await js("DB.saved=[]; save(); 0"); await settle(); await tapOn('#ok'); await settle(); await relaunch(); assert.deepStrictEqual(await js('[DB.cur.boards ?? 1, DB.saved[0].boards]'), [1, 2]);
    await js('loadCircuit(DB.saved[0]); 0'); await settle(); assert.deepStrictEqual(await js('[boards(), dirty()]'), [2, false]); return h.join(' ');
  });
  const chooser = async open => { for (let i = 0; i < 20; i++) { if (/chooser|resolver/i.test(sh('dumpsys activity activities | grep -m3 topResumedActivity')) === open) return wait(1000); if (!open) sh('input keyevent 4'); await wait(1500); } throw Error('share screen ' + (open ? 'did not open' : 'did not close')); };
  await ok('2.6 share opens the share screen with a real picture', async () => {
    await tapOn('#nav b:nth-of-type(3)'); await settle(); await tapOn('[data-share]'); await settle(); await tapOn('#shpic'); await chooser(true); shot('62-share'); await chooser(false);
    await tapOn('[data-share]'); await settle(); await tapOn('#shtext'); await chooser(true); await chooser(false);
    // the largest circuit must still give a picture
    return await js("(async()=>{const keep=DB.cur;DB.cur=blank();wireCache=null;DB.cur.boards=6;for(let i=0;i<120;i++)DB.cur.parts.push({id:i,part:'Carbon film resistor ¼W',pins:['a'+(1+i*2),'b'+(1+(i*2+7)%240)],state:{value:1000}});for(let i=0;i<200;i++)DB.cur.wires.push(['c'+(1+i),'h'+(1+(i*13)%240)]);const u=await sharePicture(),im=new Image();im.src=u;await im.decode();DB.cur=keep;wireCache=null;if(im.width<800)throw Error('picture '+im.width);return im.width+'x'+im.height+', '+Math.round(u.length/1365)+' KB'})()");
  });
  await ok('2.6 settings: ask before deleting, what opens at start', async () => {
    await js("DB.saved=[{...starterState(STARTERS[0]),name:'One',savedAt:1},{...starterState(STARTERS[1]),name:'Two',savedAt:2}]; store(); page='bench'; render(); go('tools'); movePill(3); 0"); await settle();
    await js("$('[data-set=\"noask\"]').scrollIntoView({block:'center'}); 0"); await tapOn('[data-set="noask"]'); shot('63-settings'); assert.strictEqual(await js("let gone=0; confirmDelete('x', () => gone++); [gone, !!$('#sheet')].join()"), '1,false'); await js('delete DB.noask; store(); 0');
    const pick = async id => { await js("page==='tools'||(go('tools'),movePill(3)); 0"); await settle(); await js("$('[data-start]').scrollIntoView({block:'center'}); 0"); await tapOn('[data-start]'); await tapOn('#st' + id); await settle(); };
    await pick('last'); await relaunch(); assert.deepStrictEqual(await js('[page, DB.cur.name, dirty()]'), ['bench', 'Two', false]);
    await pick('projects'); await relaunch(); assert.deepStrictEqual(await js('[page, DB.cur.parts.length]'), ['projects', 1]); shot('64-starts-projects');
    await pick('left'); await js("DB.cur.wires.push(['a20','a25']); changed(); 0"); await relaunch(); assert.deepStrictEqual(await js('[page, DB.cur.wires.length, dirty()]'), ['bench', 3, true]);
    await pick('new'); await relaunch(); assert.deepStrictEqual(await js('[page, DB.cur.wires.length]'), ['bench', 2]);
  });
  await ok('2.6 the 555 blinks at real speed', async () => {
    await js('loadCircuit(starterState(STARTERS[4])); start(); 0'); await wait(1500); const r = await js('new Promise(d=>{const a=performance.now(),b=sim.t;setTimeout(()=>d((sim.t-b)*1000/(performance.now()-a)),8000)})'); await js('powered=false; sim=null; render(); 0'); assert(r > .93 && r < 1.07, 'ran at ' + r); return (r * 100).toFixed(0) + '% of real speed';
  });
  const step = () => js('lesson && lesson.step'), wireUp = async (a, b) => { await tapOn('[data-mode="wire"]'); await tapHole(a); await tapHole(b); await tapOn('#hint [data-cancel]'); };
  const lessonByTouch = async i => { await js("undo=[]; loadCircuit(newBoard()); go('projects'); movePill(2); 0"); await settle(); await tapOn(`[data-lesson="${i}"]`); await settle(); assert.strictEqual(await step(), 0); };
  await ok('2.7 lesson 1 finished by touch', async () => {
    await lessonByTouch(0); shot('70-lesson');
    await tapOn('[data-mode="wire"]'); await tapHole('a20'); await tapHole('a25'); await tapOn('#hint [data-cancel]'); assert.strictEqual(await step(), 0, 'a wrong wire must not count'); await tapOn('[data-undo]'); assert.strictEqual(await step(), 0);
    await tapOn('#lesson [data-place]'); await tapHole('b3'); await tapHole('b7'); assert.strictEqual(await step(), 1);
    await tapHole('b5'); await js("const i=$('[data-value]'); i.value='330'; i.dispatchEvent(new Event('change',{bubbles:true})); 0"); await tapOn('#hint [data-cancel]'); assert.strictEqual(await step(), 2);
    await tapOn('#lesson [data-place]'); shot('71-lesson-led'); await tapHole('d7'); await tapHole('d8'); assert.strictEqual(await step(), 3);
    await wireUp('L+3', 'a3'); assert.strictEqual(await step(), 4); await tapOn('[data-undo]'); assert.strictEqual(await step(), 3, 'undo brings the step back'); await wireUp('L+3', 'a3');
    await tapOn('#nav b:nth-of-type(2)'); await tapOn('#nav b:nth-of-type(1)'); assert.strictEqual(await step(), 4, 'the lesson survives another page');
    await wireUp('a8', 'L-8'); await tapOn('[data-power]'); await wait(1200); assert.strictEqual(await step(), 6); assert(/Done!/.test(await js("$('#lesson').textContent"))); shot('72-lesson-done');
    sh('input keyevent 4'); await wait(800); assert.deepStrictEqual(await js("[lesson, page, DB.cur.parts.length, !!$('#lesson')]"), [null, 'bench', 3, false]); await js('powered=false; sim=null; render(); 0');
  });
  await ok('2.7 lesson 3 finished with the meter by touch', async () => {
    await lessonByTouch(2);
    for (const h of [['b5', 'b10'], ['d10', 'd15']]) { await tapOn('#lesson [data-place]'); for (const x of h) await tapHole(x); if (await js("!!$('#hint [data-cancel]')")) await tapOn('#hint [data-cancel]'); }
    await wireUp('L+5', 'a5'); await wireUp('a15', 'L-15'); assert.strictEqual(await step(), 4); await tapOn('[data-power]'); await wait(800); await tapOn('[data-mode="meter"]'); await tapHole('a10'); await wait(900); assert.strictEqual(await step(), 5); shot('89-lesson-meter');
    await js('powered=false; sim=null; lesson=mode=probe=null; render(); 0');
  });
  await ok('2.7 ESP32 lesson and its block program by touch', async () => {
    await lessonByTouch(3); shot('73-esp-lesson'); await wireUp('j2', 'a22'); assert.strictEqual(await step(), 1); await wireUp('a14', 'a27'); assert.strictEqual(await step(), 2);
    await tapOn('#lesson [data-prog]'); await settle(); shot('74-empty-program');
    for (const k of ['set', 'wait', 'set', 'wait']) { await tapOn('#blocks [data-badd=""]'); if (k === 'wait') shot('75-choose'); await tapOn(`[data-bnew="${k}"]`); }
    assert.deepStrictEqual(await js('DB.cur.parts[0].state.prog'), [{ t: 'set', pin: '23', v: 1 }, { t: 'wait', ms: 500 }, { t: 'set', pin: '23', v: 0 }, { t: 'wait', ms: 500 }]); assert.strictEqual(await step(), 4); shot('76-program');
    await tapOn('#sheet [data-close]'); await settle(); await tapOn('[data-power]'); await wait(2500); assert.strictEqual(await step(), 5); shot('77-blinks');
    const flips = await js("new Promise(done=>{let n=0,last=null;const t=setInterval(()=>{const h=live(0).out['23'];if(last!==null&&h!==last)n++;last=h},20);setTimeout(()=>{clearInterval(t);done(n)},4000)})"); assert(flips >= 7 && flips <= 9, 'flips ' + flips);
    await tapOn('#lesson [data-lessonend]'); await js('powered=false; sim=null; render(); 0'); return flips + ' changes in 4 s';
  });
  await ok('2.7 blocks: move, change, nest, bad number, delete, undo, save', async () => {
    await js("undo=[]; loadCircuit(starterState(LESSONS[4].start)); progSheet(0); 0"); await settle();
    const prog = () => js('DB.cur.parts[0].state.prog ?? null'), change = (q, v) => js(`(()=>{const e=$(${JSON.stringify(q)});e.value='${v}';e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await tapOn('[data-badd=""]'); await tapOn('[data-bnew="wait"]'); await tapOn('[data-badd=""]'); await tapOn('[data-bnew="if"]'); await tapOn('[data-badd="1.yes"]'); await tapOn('[data-bnew="set"]'); await tapOn('[data-badd="1.no"]'); await tapOn('[data-bnew="repeat"]'); await tapOn('[data-bp="1"] [data-bdo="up"]'); shot('78-nested');
    assert.deepStrictEqual(await prog(), [{ t: 'wait', ms: 500 }, { t: 'if', pin: '4', is: 'high', yes: [{ t: 'set', pin: '23', v: 1 }], no: [{ t: 'repeat', n: 3, do: [] }], up: true }]);
    // typing a number and tapping the next button straight away: that one tap must work
    await tapOn('[data-bp="0"] input'); await wait(1500); await js("document.activeElement.select(); 0"); await send('Input.insertText', { text: '750' }); await tapOn('[data-badd=""]'); assert.strictEqual((await prog())[0].ms, 750); assert(await js(`!!$('[data-bnew="wait"]')`), 'the tap after typing was lost');
    await change('[data-bp="0"] input', 'abc'); assert.strictEqual((await prog())[0].ms, 750, 'a bad number was kept'); await change('[data-bp="0"] input', '250'); await change('[data-bp="1"] [data-bf="is"]', 'above'); await change('[data-bp="1"] [data-bf="v"]', '3000'); await wait(500); shot('79-above');
    await change('[data-bp="1"] [data-bf="pin"]', '23'); const b = (await prog())[1]; assert.deepStrictEqual([b.pin, b.is, b.v, b.up], ['23', 'high', undefined, undefined]);
    await tapOn('[data-bp="0"] [data-bdo="down"]'); assert.strictEqual((await prog())[1].ms, 250); await tapOn('[data-bp="1"] [data-bdo="gone"]'); assert.strictEqual((await prog()).length, 1);
    assert.strictEqual(await js('dirty()'), true); sh('input keyevent 4'); await wait(700); assert.strictEqual(await js("!!$('#sheet')"), false); assert(await js("shareText().includes('If pin 23 is high')"));
    await js("DB.saved=[]; DB.cur.name='Prog'; delete DB.cur.origin; putSaved(-1); 0"); await relaunch(); await js('loadCircuit({...DB.saved[0], origin:DB.saved[0].name}); 0'); assert.strictEqual((await prog())[0].t, 'if', 'program lost');
    await js('progSheet(0); 0'); await settle(); await tapOn('[data-bclear]'); assert.strictEqual(await prog(), null); await tapOn('#sheet [data-close]'); await settle(); await tapOn('[data-undo]'); assert.strictEqual((await prog())[0].t, 'if', 'undo');
    await js("DB.saved=[]; loadCircuit(newBoard()); 0");
  });
  await ok('2.7 button lesson runs on the board, and the source of a pin order shows', async () => {
    await js("undo=[]; loadCircuit(starterState(LESSONS[4].start)); DB.cur.parts.push({id:DB.cur.seq++,part:'Push button 6mm',pins:['b30','b33'],state:{}}); DB.cur.wires.push(['j13','a30'],['a33','b27']); DB.cur.parts[0].state.prog=[{t:'if',pin:'4',is:'low',up:true,yes:[{t:'set',pin:'23',v:1}],no:[{t:'set',pin:'23',v:0}]}]; lesson={i:4,step:0,done:{},seen:{}}; changed(); render(); fit(); 0"); await settle(); shot('80-button-lesson');
    await tapOn('[data-power]'); await wait(1200); assert.strictEqual(await step(), 6); await tapAt(...(await hole('b31'))); await wait(900); assert.strictEqual(await step(), 7); shot('81-pressed'); await js('powered=false; sim=null; lesson=null; DB.cur.parts[3].state.on=false; sel=null; render(); 0');
    await tapHole('d10'); await wait(500); shot('82-esp-card'); assert(await js("!!$('#hint [data-prog]')")); await tapOn('#hint [data-cancel]');
    for (const [n, k] of [['Sound sensor KY-038', 83], ['LDR light module', 84], ['DS18B20 temperature', 85], ['L298N motor driver', 86], ['2N2222', 88]]) { await js(`partSheet(${JSON.stringify(n)}); 0`); await wait(1500); shot(k + '-part'); if (k !== 84 && k !== 88) assert(/Pin order checked/i.test(await js("$('#sheet').textContent")), n); }
    await js("closeSheet(); go('projects'); movePill(2); 0"); await settle(); await js("$('[data-lesson]').scrollIntoView({block:'start'}); 0"); await wait(300); shot('87-lesson-rows'); await js("go('bench'); movePill(0); loadCircuit(newBoard()); 0");
  });
  // the rover: ESP32, HC-SR04 behind its divider, L298N with a motor, SG90 and a battery
  const rover = () => js(`undo=[]; DB.saved=[]; loadCircuit(starterState(STARTERS[2])); [['L298N motor driver',560,20],['2S 18650 pack 7.4V',560,420],['BO gear motor',560,520],['SG90 servo',560,640]].forEach(([part,x,y])=>DB.cur.parts.push({id:DB.cur.seq++,part,x,y,state:{}}));
    { const id = n => DB.cur.parts.find(p => p.part === n).id, m = (n, pin) => 'm' + id(n) + '.' + BYID[n].pins.indexOf(pin), E = 'ESP32 DevKit 38-pin', L = 'L298N motor driver', B = '2S 18650 pack 7.4V', M = 'BO gear motor', S = 'SG90 servo';
    DB.cur.wires.push([m(E,'25'),m(L,'ENA')],[m(E,'26'),m(L,'IN1')],[m(E,'27'),m(L,'IN2')],[m(E,'GND'),m(L,'GND')],['m'+id(B)+'.0',m(L,'12V')],['m'+id(B)+'.1',m(L,'GND')],['m'+id(M)+'.0',m(L,'OUT1')],['m'+id(M)+'.1',m(L,'OUT2')],[m(E,'18'),m(S,'SIG')],[m(E,'5V'),m(S,'VCC')],[m(E,'GND'),m(S,'GND')]); }
    changed(); render(); fit(); 0`);
  const info = n => js(`live(DB.cur.parts.find(p => p.part === '${n}').id)`), change = (q, v) => js(`(()=>{const e=$(${JSON.stringify(q)});if(!e)throw Error('missing ${q.replace(/'/g, '')}');e.value='${v}';e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  const addBlock = async (at, kind) => { await tapOn(`[data-badd="${at}"]`); await tapOn(`[data-bnew="${kind}"]`); };
  await ok('2.9 stop the motor below 20 cm, built by touch', async () => {
    await rover(); await settle(); await js('progSheet(0); 0'); await settle(); await addBlock('', 'sense'); shot('90-sense'); await addBlock('0.yes', 'motor'); await change('[data-bp="0.yes.0"] [data-bf="way"]', 'stop'); await addBlock('0.no', 'motor'); await addBlock('', 'servo'); await change('[data-bp="1"] [data-bf="deg"]', '150'); await wait(400); shot('91-program');
    const id = n => js(`DB.cur.parts.find(p => p.part === '${n}').id`), [us, dr, sv] = [await id('HC-SR04 distance'), await id('L298N motor driver'), await id('SG90 servo')];
    assert.deepStrictEqual(await js('DB.cur.parts[0].state.prog'), [{ t: 'if', id: us, read: 'distance', is: 'below', v: 20, yes: [{ t: 'motor', id: dr, side: 'A', way: 'stop', pct: 60 }], no: [{ t: 'motor', id: dr, side: 'A', way: 'forward', pct: 60 }] }, { t: 'servo', id: sv, deg: 150 }]);
    const hooks = await js("[...document.querySelectorAll('#blocks .hook')].map(e => e.textContent)"); assert(/Trig on pin 19, Echo on pin 34/i.test(hooks[0]) && /IN1 on pin 26, IN2 on pin 27, ENA on pin 25/i.test(hooks[1]) && /SIG on pin 18/i.test(hooks.at(-1)), hooks.join(' | '));
    assert(await js("[...document.querySelectorAll('#blocks *')].every(e => e.getBoundingClientRect().right <= innerWidth)"), 'wider than the screen');
    await tapOn('#sheet [data-close]'); await settle(); assert.deepStrictEqual((await js('check()')).filter(x => !x.note).map(x => x.text), []); await tapOn('[data-power]'); await wait(1500); let m = await info('BO gear motor'), a = await info('SG90 servo'); assert(m.spin > .4 && m.spin < .7, 'spin ' + m.spin); assert(Math.abs(a.deg - 150) < 1, 'servo ' + a.deg);
    // the pretend reading, by touch, while it runs
    await js("sel={part:" + us + "}; render(); 0"); await settle(); shot('92-reading'); const box = await js("(()=>{const r=$('#hint [type=range]').getBoundingClientRect();return [r.x,r.y+r.height/2,r.width]})()"); await swipe([box[0] + box[2] * .15, box[1]], [box[0] + 3, box[1]]); await wait(900);
    const cm = await js('reading("HC-SR04 distance", partById(' + us + ').state, "distance")'); assert(cm < 20, 'slider at ' + cm); assert.strictEqual(+await js("$('#hint [type=number]').value"), cm); m = await info('BO gear motor'); assert.strictEqual(m.spin, 0, 'did not stop'); shot('93-stopped');
    await js("$('#hint [type=number]').focus(); $('#hint [type=number]').select(); 0"); await wait(900); await send('Input.insertText', { text: '85' }); await wait(700); assert((await info('BO gear motor')).spin > .4, 'did not start again'); shot('94-typing');
    await change('#hint [type=number]', '9999'); assert.strictEqual(await js("$('#hint [type=number]').value"), '85', 'an impossible reading stayed'); await js('powered=false; sim=null; sel=null; render(); 0'); return cm + ' cm by slider';
  });
  await ok('2.9 wiring mistakes are said and never changed', async () => {
    await js("DB.cur.wires = DB.cur.wires.filter(w => !w.some(t => t === 'm0.4')); changed(); render(); 0"); const wires = await js('JSON.stringify(DB.cur.wires)'); let c = (await js('check()')).map(x => x.text).join(' | '); assert(/HC-SR04 distance\. Echo is not wired/.test(c), c);
    await js('progSheet(0); 0'); await settle(); assert(/Echo is not wired/i.test(await js("$('#blocks .hook.warn').textContent"))); shot('95-not-wired'); await js('closeSheet(); 0'); await settle();
    await js("sel={part:DB.cur.parts.find(p=>p.part==='L298N motor driver').id}; render(); 0"); await settle(); await tapOn('#hint [data-del]'); await settle(); await js('progSheet(0); 0'); await settle(); assert(/Deleted Part/i.test(await js("$('[data-bp=\"0.no.0\"]').textContent"))); assert(await js('validCircuit(DB.cur)')); await js('start(); 0'); await wait(600); assert(await js('powered')); await js('powered=false; sim=null; closeSheet(); render(); 0'); await settle();
    await tapOn('[data-undo]'); await settle(); assert.strictEqual(await js('JSON.stringify(DB.cur.wires)'), wires); await tapOn('[data-undo]'); await js('undo=[]; loadCircuit(newBoard()); 0');
    await js("DB.cur.parts.push({id:DB.cur.seq++,part:'ESP32 DevKit 38-pin',x:360,y:200,state:{}}); changed(); progSheet(DB.cur.parts.at(-1).id); 0"); await settle(); for (const k of ['sense', 'motor', 'servo']) { await addBlock('', k); assert(/bench first/i.test(await js("$('#toast').textContent"))); } assert.strictEqual(await js('DB.cur.parts.at(-1).state.prog ?? null'), null); await js('closeSheet(); 0');
  });
  await ok('2.9 every sensor: card, readings, blocks, minus numbers, kept after a restart', async () => {
    await js("undo=[]; loadCircuit(newBoard()); DB.cur.parts.push({id:DB.cur.seq++,part:'ESP32 DevKit 38-pin',x:360,y:20,state:{}}); Object.keys(SENSORS).forEach((part,i)=>DB.cur.parts.push({id:DB.cur.seq++,part,x:600,y:20+i*120,state:{}})); DB.cur.parts.push({id:DB.cur.seq++,part:'HC-SR04 distance',x:600,y:900,state:{}}); changed(); render(); fit(); 0"); await settle(); let n = 0;
    for (const p of await js('DB.cur.parts.filter(p => SENSORS[p.part]).map(p => [p.id, p.part])')) { await js(`sel={part:${p[0]}}; render(); 0`); await settle(); shot('96-card-' + ++n); assert(await js("[...document.querySelectorAll('#hint *')].every(e => e.getBoundingClientRect().right <= innerWidth) && !/undefined|NaN/.test($('#hint').innerHTML)"), p[1]); if (p[1] === 'HC-SR04 distance') assert(/#[12]/.test(await js("$('#hint b').textContent")), 'not numbered'); }
    assert.strictEqual(await js('dirty()'), true); await js('DB.cur.base = content(DB.cur); 0'); assert.strictEqual(await js('dirty()'), false, 'only looking must not change the project');
    await js('sel=null; progSheet(DB.cur.parts[1].id); 0'); await settle(); await addBlock('', 'sense'); const ds = await js("DB.cur.parts.find(p => p.part === 'DS18B20 temperature').id"); await change('[data-bp="0"] [data-bf="id"]', ds); await wait(300); const b = () => js('DB.cur.parts[1].state.prog[0]'); assert.deepStrictEqual([(await b()).read, (await b()).v], ['temp', 25]);
    await tapOn('[data-bp="0"] [data-bf="v"]'); await wait(1200); shot('97-keyboard'); await js('document.activeElement.select(); 0'); sh('input keyevent 69 12 56 12'); await wait(600); await tapOn('[data-badd=""]'); assert.strictEqual((await b()).v, -5.5); await change('[data-bp="0"] [data-bf="v"]', '900'); assert.strictEqual((await b()).v, -5.5, 'out of range kept'); await change('[data-bp="0"] [data-bf="v"]', ''); assert.strictEqual((await b()).v, -5.5, 'empty kept');
    const gps = await js("DB.cur.parts.find(p => p.part === 'NEO-6M GPS').id"); await change('[data-bp="0"] [data-bf="id"]', gps); await change('[data-bp="0"] [data-bf="is"]', 'below'); assert.deepStrictEqual([(await b()).read, (await b()).v], ['fix', 1]); await change('[data-bp="0"] [data-bf="read"]', 'lat'); assert.strictEqual((await b()).v, 0); await wait(300); shot('98-gps'); await tapOn('#sheet [data-close]'); await settle();
    await js(`sel={part:${gps}}; render(); 0`); await settle(); await tapOn('#hint [data-readyes]'); await settle(); { const [x, y] = await js("(()=>{const r=$('#hint').getBoundingClientRect();return [r.x+30,r.bottom-30]})()"); await swipe([x, y], [x, y - 250]); await wait(500); assert(await js("(()=>{const h=$('#hint').getBoundingClientRect(),d=$('#hint [data-del]').getBoundingClientRect();return d.bottom<=h.bottom&&d.top>=h.top})()"), 'cannot scroll to Delete on the GPS card'); } assert.strictEqual(await js(`partById(${gps}).state.read.fix`), 0); await js('sel=null; 0');
    const was = await js('JSON.stringify(DB.cur.parts)'); await js("DB.saved=[]; DB.cur.name='Sensors'; delete DB.cur.origin; putSaved(-1); 0"); await relaunch(); assert.strictEqual(await js('JSON.stringify(DB.saved[0].parts)'), was); assert.strictEqual(await js("Phone.get('wb-bad') ?? null"), null); await js('DB.saved=[]; loadCircuit(newBoard()); 0');
  });
  await ok('2.9 Copy for AI: exact text on the clipboard, then the picture', async () => {
    await rover(); await js("progSheet(0); 0"); await settle(); await addBlock('', 'sense'); await addBlock('0.yes', 'motor'); await tapOn('#sheet [data-close]'); await settle(); await tapOn('#nav b:nth-of-type(3)'); await settle(); shot('99-projects'); await tapOn('[data-ai]'); await settle(); await tapOn('#goal'); await send('Input.insertText', { text: 'Stop my rover <before> "a wall"' }); await wait(900); shot('100-ai');
    await tapOn('#aicopy'); await wait(600); assert(/Copied/.test(await js("$('#toast').textContent"))); shot('101-copied'); const text = await js('aiText()');
    await js("$('#goal').removeAttribute('maxlength'); $('#goal').value=''; $('#goal').focus(); 0"); sh('input keyevent 279'); await wait(1200); assert.strictEqual(await js("$('#goal').value"), text, 'clipboard differs'); await js("DB.cur.goal='Stop my rover'; store(); 0"); fs.writeFileSync(path.join(out, 'ai.txt'), text);
    for (const x of ['Stop my rover <before> "a wall"', 'ESP32 DevKit 38-pin pin 19 = HC-SR04 distance pin Trig', 'If the distance reading of HC-SR04 distance is below 20 cm:', 'Trig = ESP32 pin 19, Echo = ESP32 pin 34', '1 kΩ Carbon film resistor ¼W #1: a10 and a13', '1 kΩ, between Line ', 'gives 7.4 V']) assert(text.includes(x), 'missing: ' + x); assert(!/undefined|NaN|null|\[object/.test(text), 'broken words');
    await tapOn('#aipic'); await chooser(true); await chooser(false); assert.strictEqual(await js("DB.cur.goal"), 'Stop my rover'); await js("DB.saved=[]; loadCircuit(newBoard()); 0"); return text.length + ' letters';
  });
  await ok('2.9 Copy for AI is complete on every starter, lesson and an awkward board', async () => {
    const boards = await js(`undo=[]; [...STARTERS, ...LESSONS.map(l => l.start)].length`), texts = [];
    const odd = `loadCircuit(newBoard()); { const add = (part, more) => { const id = DB.cur.seq++; DB.cur.parts.push({ id, part, state: {}, ...more }); return id; };
      add('Red LED 5mm', { pins: ['d7', 'd8'] }); add('Red LED 5mm', { pins: ['d20', 'd21'] }); add('Carbon film resistor ¼W', { pins: ['b3', 'b7'] }); add(PARTS.find(d => d.kind === 'cap' && d.p.polar).name, { pins: ['a8', 'a10'] }); const three = PARTS.find(d => /^Trimmer pot/.test(d.name)); add(three.name, { pins: three.pins.map((_, i) => 'c' + (12 + i)) });
      const dip = PARTS.find(d => d.shape === 'dip' && d.pins.length === 8); add(dip.name, { pins: dip.pins.map((_, i) => i < 4 ? 'e' + (24 + i) : 'f' + (31 - i)) }); add('DS18B20 temperature', { x: 420, y: 300, seat: { c: 'c', r: 34 } }); add('TP4056 charger module', { x: 700, y: 700 }); add('5V bench supply', { x: 900, y: 700 });
      const a = add('ESP32 DevKit 38-pin', { x: 700, y: 20 }), b = add('ESP32 DevKit 38-pin', { x: 1000, y: 20 }); partById(a).state.prog = [{ t: 'servo', id: 999, deg: 5 }, { t: 'if', id: 998, read: 'temp', is: 'below', v: -5, yes: [], no: [] }]; DB.cur.wires.push(['m' + a + '.0', 'a3'], ['m' + b + '.3', 'a7']); } changed(); render(); 0`;
    for (let i = 0; i <= boards; i++) {
      await js(i === boards ? odd : `undo=[]; loadCircuit(starterState([...STARTERS, ...LESSONS.map(l => l.start)][${i}])); 0`); const t = await js('aiText()'), c = await js("[validCircuit(DB.cur), DB.cur.parts.map(p => [tagOf(p), BYID[p.part].pins])]"); texts.push(t); assert(c[0], 'board ' + i + ' is not valid');
      assert(!/undefined|NaN|null|\[object/.test(t), i + ': ' + t.match(/.*(undefined|NaN|null|\[object).*/)?.[0]);
      const sec = h => (t.split(h + '\n')[1] || '').split('\n\n')[0].split('\n'), LEG = { a: 'leg 1', b: 'leg 2', A: 'A (+, long leg)', K: 'K (−, short leg)' }, joined = sec('CONNECTIONS, PIN TO PIN').filter(l => /^Line \d+: /.test(l)).flatMap(l => l.replace(/^Line \d+: /, '').split(' = ')), open = Object.fromEntries(sec('PINS CONNECTED TO NOTHING').filter(Boolean).map(l => [l.slice(0, l.indexOf(': ')), l.slice(l.indexOf(': ') + 2).split(/, (?!long|short)/)]));
      for (const [tag, pins] of c[1]) for (const p of new Set(pins)) { const n = joined.filter(x => x === tag + ' ' + (LEG[p] || 'pin ' + p)).length + (open[tag] || []).filter(x => x === (LEG[p] || p)).length; assert.strictEqual(n, 1, 'board ' + i + ': ' + tag + ' ' + p + ' is there ' + n + ' times'); }
    }
    fs.writeFileSync(path.join(out, 'ai-odd.txt'), texts.at(-1)); assert(/MY GOAL\n\(Not written/.test(texts.at(-1))); await js("undo=[]; loadCircuit(newBoard()); 0"); return texts.length + ' boards, every pin exactly once';
  });
  await ok('no errors in the log', async () => { const log = sh(`logcat -d -s chromium:E AndroidRuntime:E Workbench:* "*:S"`); const lines = log.split('\n').filter(l => /Uncaught|FATAL|Workbench/.test(l)); assert(!lines.length, lines[0]); });
  console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
})();
