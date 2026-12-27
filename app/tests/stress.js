// node tests/stress.js <picture folder>   The APK pushed to its limits on the virtual phone "wbtest" (port 5590), never on a real phone.
// It starts where phone.js leaves off: the app installed. MINUTES sets the length of the powered soak (default 10).
const src = require('fs').readFileSync(__dirname + '/phone.js', 'utf8'), head = src.slice(0, src.indexOf('(async () => {'));
const body = `
const LIMIT = { render: 1000, save: 300, draw: 100, power: 1500, check: 3000, growMB: 60 };
const num = (v, max, what) => { assert(v <= max, what + ' took ' + Math.round(v) + ' (limit ' + max + ')'); return Math.round(v); };
const timed = e => js('(()=>{const a=performance.now();' + e + ';document.body.offsetHeight;return performance.now()-a})()');
const launch = async () => { sh('am start -W -n ' + PKG + '/.MainActivity'); await connect(); };
const restart = async () => { ws.close(); sh('am force-stop ' + PKG); await launch(); };
const mem = () => +(sh('dumpsys meminfo ' + PKG).match(/TOTAL PSS:\\s+(\\d+)|TOTAL\\s+(\\d+)/) || []).slice(1).find(Boolean) / 1024;
const fill = (n, f) => 'DB.folders=Array.from({length:' + f + '},(_, i)=>({id:"f"+i,name:"Folder "+i,made:Date.now()}));DB.saved=Array.from({length:' + n + '},(_, i)=>{const c=starterState(STARTERS[i%5]);c.name="Project "+i;c.origin=c.name;c.savedAt=Date.now()-i*60000;if(i%3&&' + f + ')c.folder="f"+(i%' + f + ');return c});store();';
// a board with resistors and LEDs everywhere, 200 wires, two ESP32 boards
const packed = n => 'DB.cur=newBoard();for(let i=0;i<' + n + ';i++){const r=2+i%36,c="abcde"[i%5];DB.cur.parts.push({id:DB.cur.seq++,part:i%2?"Red LED 5mm":"Carbon film resistor ¼W",pins:[c+r,"fghij"[i%5]+(1+(r+i)%40)],state:{value:i%2?undefined:1000}})}for(let i=0;i<200;i++)DB.cur.wires.push(["abcdefghij"[i%10]+(1+i%40),"abcdefghij"[(i*7)%10]+(1+(i*13)%40)]);for(let k=0;k<2;k++)DB.cur.parts.push({id:DB.cur.seq++,part:"ESP32 DevKit 38-pin",x:360,y:20+k*460,state:{}});changed();page="bench";mode=sel=guide=null;render();fit()';
(async () => {
  assert(adb('emu', 'avd', 'name').toString().startsWith('wbtest'), 'port 5590 is not my virtual phone');
  fs.mkdirSync(out, { recursive: true }); adb('logcat', '-c'); await launch(); await js('DB.saved=[];DB.folders=[];DB.cur=newBoard();store();0');
  await ok('300 projects in 100 folders: screens stay quick, survive a forced stop', async () => {
    await js(fill(300, 100) + '0'); const p = num(await timed('page="projects";folderOpen=null;render();movePill(2)'), LIMIT.render, 'projects page'), s = num(await timed('store()'), LIMIT.save, 'one save'), f = num(await timed('folderOpen="f1";render()'), LIMIT.render, 'a folder'); shot('s1-many');
    await restart(); assert.deepStrictEqual(await js('[DB.saved.length, DB.folders.length, validDB(DB)]'), [300, 100, true]); return 'page ' + p + ' ms, save ' + s + ' ms, folder ' + f + ' ms';
  });
  await ok('the largest backup can still be restored', async () => {
    const size = await js('JSON.stringify(DB).length'); assert(size < 5e6, size + ' bytes'); return (size / 1024 | 0) + ' KB for 300 projects, restore accepts 4880 KB';
  });
  await ok('where Projects gets slow', async () => {
    const out = []; for (const n of [600, 1200, 2400]) { await js(fill(n, 100) + '0'); out.push(n + ': page ' + Math.round(await timed('page="projects";folderOpen=null;render()')) + ' ms, save ' + Math.round(await timed('store()')) + ' ms, ' + (await js('JSON.stringify(DB).length/1048576')).toFixed(1) + ' MB'); }
    await js('DB.saved=[];DB.folders=[];store();render();0'); return out.join(' | ');
  });
  await ok('packed board: 120 parts, 200 wires, two ESP32 boards', async () => {
    await js(packed(120) + ';0'); await wait(800); const d = num(await js('(()=>{const a=performance.now();for(let i=0;i<10;i++){wireCache=null;drawLive()}document.body.offsetHeight;return (performance.now()-a)/10})()'), LIMIT.draw, 'one redraw'), m = num(await js('(()=>{const a=performance.now();for(let i=0;i<10;i++)drawLive();document.body.offsetHeight;return (performance.now()-a)/10})()'), LIMIT.draw, 'redraw while dragging'), s = num(await timed('store()'), LIMIT.save, 'save');
    const c = num(await timed('check()'), LIMIT.check, 'Check'), p = num(await timed('powered=false;DB.warn=false;setPower(true)'), LIMIT.power, 'power on'); await wait(3000); shot('s2-packed');
    assert(await js('!sim || [...sim.v].every(Number.isFinite)')); await js('closeSheet();powered=false;sim=null;render();0'); return 'redraw ' + d + ' ms, cached ' + m + ' ms, save ' + s + ' ms, check ' + c + ' ms, power ' + p + ' ms';
  });
  await ok('100 fast page switches and 80 undos', async () => {
    await js('DB.cur=newBoard();undo=[];render();0'); await js('(async()=>{})()'); for (let i = 0; i < 100; i++) await js('go(["parts","projects","tools","bench"][' + (i % 4) + ']);0'); await wait(1500);
    assert.deepStrictEqual(await js('[document.querySelectorAll(".ghost").length, page]'), [0, 'bench']);
    await js('for(let i=0;i<80;i++){snap();DB.cur.wires.push(["a"+(1+i%40),"b"+(1+(i+3)%40)]);changed()}render();0'); for (let i = 0; i < 80; i++) await js('document.querySelector("[data-undo]").click();0');
    assert.deepStrictEqual(await js('[DB.cur.wires.length, undo.length]'), [22, 0]); return '60 steps of undo kept';
  });
  await ok('5000 random taps and swipes', async () => {
    const r = sh('monkey -p ' + PKG + ' --pct-syskeys 0 --pct-appswitch 0 --pct-anyevent 0 --throttle 30 -s 7 -v 5000'); assert(/Events injected: 5000/.test(r), r.split('\\n').slice(-6).join(' ')); sh('am force-stop ' + PKG); await launch(); assert(await js('validDB(DB)'), 'data damaged'); shot('s3-after-monkey');
  });
  await ok('powered for a long time without growing', async () => {
    const minutes = +(process.env.MINUTES || 10); sh('cmd statusbar collapse'); await js('DB.cur=starterState(STARTERS[4]);page="bench";mode=sel=guide=null;closeSheet();render();movePill(0);fit();start();probe="a8";mode="meter";render();0'); await wait(20000);
    assert(await js('sim.t > 5'), 'the circuit is not running');
    const first = mem(); await wait(minutes * 60000); const last = mem(); assert(await js('powered && sim && [...sim.v].every(Number.isFinite)'), 'stopped'); assert(last - first < LIMIT.growMB, 'grew ' + (last - first) + ' MB'); shot('s4-soak');
    return minutes + ' minutes: ' + first.toFixed(0) + ' MB to ' + last.toFixed(0) + ' MB, simulated ' + (await js('sim.t')).toFixed(0) + ' s';
  });
  await ok('no crashes or errors in the log', async () => { const log = sh('logcat -d -s chromium:E AndroidRuntime:E Workbench:* "*:S"'); const lines = log.split('\\n').filter(l => /Uncaught|FATAL|Workbench|ANR/.test(l)); assert(!lines.length, lines.slice(0, 5).join(' // ')); });
  console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
})();`;
new Function('require', 'process', '__dirname', head + body)(require, process, __dirname);
