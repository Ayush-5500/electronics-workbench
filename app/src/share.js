/* ---------- version 2.6: share a circuit as one picture (drawing on top, lists below) or as text ---------- */
function shareLists() {
  const steps = buildSteps(), placed = s => s.wire !== undefined || BYID[partById(s.part).part].shape !== 'mod' || holesOf(partById(s.part));
  return [
    ['Parts', Object.entries(needs(DB.cur)).map(([k, n]) => `${n} × ${needLabel(k)}`)],
    ['Where the parts go', steps.filter(s => s.part !== undefined && placed(s)).map(s => s.text)],
    ['Connections', steps.filter(s => s.wire !== undefined).map(s => s.text)],
    ...DB.cur.parts.filter(p => p.state.prog).map(p => ['Program', progLines(p.state.prog)]),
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
function shareSheet() {
  if (!DB.cur.parts.length) return toast('Put something on the bench first.');
  sheet(`<h3>Share "${esc(DB.cur.name)}"</h3><p class="dim">The picture shows the bench, with the parts and connections listed below it.</p><div class="bar"><button class="primary" id="shpic">Picture</button><button id="shtext">List as text</button><button data-close>Cancel</button></div>`, {
    shpic: async () => {
      closeSheet(); toast('Making the picture…');
      try {
        const url = await sharePicture();
        if (window.Phone) Phone.sharePicture(url.slice(url.indexOf(',') + 1)); else { const a = document.createElement('a'); a.href = url; a.download = 'workbench-circuit.png'; a.click(); }
      } catch (e) { console.log('share', e.message); toast('The picture could not be made.'); }
    },
    shtext: () => { closeSheet(); window.Phone ? Phone.shareText(shareText()) : navigator.clipboard.writeText(shareText()); },
  });
}
