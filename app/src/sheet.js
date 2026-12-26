// node src/sheet.js <out.html> detail | <from> <count> : a contact sheet of pictures to look over
const fs = require('fs'); global.VT = .02585;
const { PARTS, BYID, CATS } = require('./parts.js');
const add = (cat, name, kind, pins, p, shape) => { if (BYID[name]) return; const d = { id: name, name, cat, kind, pins, p, shape: shape || (pins.length === 2 ? 'two' : pins.length === 3 ? 'row' : 'mod') }; PARTS.push(d); BYID[name] = d; };
new Function('add', 'words', fs.readFileSync(__dirname + '/chips.js', 'utf8'))(add, s => s.trim().split(/\s+/));
new Function('CATS', 'BYID', 'PARTS', 'add', fs.readFileSync(__dirname + '/v2parts.js', 'utf8'))(CATS, BYID, PARTS, (c, n, k, p, q, s) => add(c, n, k, p.split(' '), q, s));
const { ART } = require('./art.js');
let list;
if (process.argv[3] === 'detail') list = PARTS.filter(d => ART.layout(d).checked && d.shape === 'mod');
else { const seen = {}; list = PARTS.filter(d => { const k = d.cat + d.kind + d.shape + (d.look || ''); seen[k] = (seen[k] || 0) + 1; return seen[k] === 1; }).slice(+process.argv[3], +process.argv[3] + +process.argv[4]); }
fs.writeFileSync(process.argv[2], '<meta charset="utf-8"><body style="margin:0;background:#1b1f25;display:flex;flex-wrap:wrap;width:1440px;font:11px sans-serif;color:#fff">' + list.map(d => `<div style="width:360px;text-align:center">${ART.draw(d)}${d.name}</div>`).join(''));
console.log(list.length);
