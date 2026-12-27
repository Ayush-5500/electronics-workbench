/* ---------- version 2.8: old projects whose parts had their pin order corrected ----------
   Wires stay in their holes, so a plugged-in part from an older version may now have another pin under a wire.
   WAS: the order these parts were plugged in with before. Loose parts are not affected: their wires follow the pin. */
const WAS = Object.fromEntries(Object.entries({
  'LDR light module': 'VCC GND OUT', 'Sound sensor KY-038': 'VCC GND OUT', 'TMP36 temperature module': 'VCC GND OUT', 'LM35 temperature module': 'VCC GND OUT', 'DS18B20 temperature': 'VCC GND DATA',
  'MQ-2 gas sensor': 'VCC GND AOUT DOUT', 'BN-220 GPS': 'VCC GND TX RX', 'BN-880 GPS': 'VCC GND TX RX',
}).map(([n, l]) => [n, l.split(' ')]));
const unchecked = c => c.parts.filter(p => WAS[p.part] && p.seat && !p.pinsOk);
// what changed for one part: [{hole, was, now}], or null when it no longer fits where it was
function movedPins(p) {
  const holes = holesOf(p), old = WAS[p.part]; if (!holes) return null;
  return old.map((was, i) => { const hole = p.seat.c + (p.seat.r + (p.turn ? old.length - 1 - i : i)), k = holes.indexOf(hole); return { hole, was, now: k < 0 ? 'nothing' : BYID[p.part].pins[k] }; }).filter(x => x.was !== x.now);
}
const recheckText = p => { const m = movedPins(p); return m ? m.map(x => `${holeName(x.hole)} was ${x.was}, now ${x.now}`).join(' · ') : 'It has more pins now and does not fit there any more, so it lies beside the board. Plug it in again and check its wires.'; };
function recheckSheet() {
  DB.cur.parts.forEach(p => { if (WAS[p.part] && !p.seat) p.pinsOk = true; });
  const list = unchecked(DB.cur); if (!list.length) return;
  sheet(`<h3>Check these wires</h3><p class="dim">The pin order of ${list.length > 1 ? 'these parts' : 'this part'} was corrected in an update. Your wires were not moved, so some may now be on the wrong pin.</p>${list.map(p => `<div class="row"><span class="warn">${svgIcon('warn')}</span><span><b>${esc(p.part)}</b><small>${esc(recheckText(p))}</small></span></div>`).join('')}<div class="bar"><button class="primary" id="rshow">Show me</button><button id="rok">I checked them</button><button data-close>Later</button></div>`, {
    rshow: () => { closeSheet(); sel = mode = guide = null; pending = []; highlight = list.flatMap(p => movedPins(p)?.map(x => x.hole) || []); render(); },
    rok: () => {
      const saved = DB.saved.find(c => c.name === DB.cur.origin);
      for (const p of list) { p.pinsOk = true; const q = saved?.parts.find(x => x.id === p.id && x.part === p.part); if (q) q.pinsOk = true; }
      store(); closeSheet(); render(); toast('Marked as checked.');
    },
  });
}
