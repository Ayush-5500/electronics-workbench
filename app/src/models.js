// Behaviour models. Every catalogue part maps to one of these. `p.def.p` holds its ratings, `p.state` the user's settings.
const amps = a => a >= 1 ? a.toFixed(2) + ' A' : (a * 1000).toFixed(a < .01 ? 1 : 0) + ' mA';
const P = p => p.def.p;
const res = (ohm, watt, name) => ({
  stamp: (s, [a, b], p) => s.g(a, b, 1 / Math.max(ohm(p), .01)),
  after: (s, [a, b], p, m, inf) => { const v = s.v(a, b), i = v / Math.max(ohm(p), .01); inf.i = i; if (Math.abs(v * i) > watt(p) * 2) return `${name} is taking ${(v * i).toFixed(2)} W but is rated ${watt(p)} W, so it overheats.`; }
});
function junctionStamp(s, a, k, mem, key, Is, n) {
  const nvt = n * VT, v = s.junction(mem, key, s.v(a, k), nvt, Is), e = Math.exp(Math.min(v / nvt, 80)), g = Is * e / nvt + 1e-9, i = Is * (e - 1);
  s.g(a, k, g); s.i(a, k, i - g * v);
}
const isat = (vf, i, n) => i / (Math.exp(vf / (n * VT)) - 1);
const MODELS = {
  res: res(p => p.state.value ?? P(p).ohm, p => P(p).watt || .25, 'The resistor'),
  load: res(p => P(p).ohm, p => P(p).watt || 5, 'This part'),
  ldr: res(p => P(p).dark * Math.pow(P(p).light / P(p).dark, (p.state.x ?? 50) / 100), p => .2, 'The sensor'),
  cap: {
    stamp: (s, [a, b], p, m) => { const G = (p.state.value ?? P(p).f) / s.dt; s.g(a, b, G); s.i(a, b, -G * s.old(a, b)); },
    after: (s, [a, b], p, m, inf) => { const v = s.v(a, b); inf.v = v; if (Math.abs(v) > P(p).vmax * 1.1) return `The capacitor has ${v.toFixed(1)} V across it, above its ${P(p).vmax} V rating.`; if (P(p).polar && v < -1.5) return 'This capacitor is the wrong way round. The striped leg goes to minus.'; }
  },
  ind: {
    stamp: (s, [a, b], p, m) => { const G = s.dt / (p.state.value ?? P(p).h); s.g(a, b, G / (1 + G * .5)); s.i(a, b, (m.i || 0) / (1 + G * .5)); },
    after: (s, [a, b], p, m) => { const G = s.dt / (p.state.value ?? P(p).h); m.i = (s.v(a, b) * G + (m.i || 0)) / (1 + G * .5); }
  },
  fuse: {
    stamp: (s, [a, b], p, m) => s.g(a, b, m.blown ? 1e-9 : 20),
    after: (s, [a, b], p, m) => { if (!m.blown && Math.abs(s.v(a, b) * 20) > P(p).amax) { m.blown = true; return `The ${amps(P(p).amax)} fuse blew. It did its job: find what draws so much current.`; } }
  },
  diode: {
    stamp: (s, [a, k], p, m) => {
      const q = P(p); junctionStamp(s, a, k, m, 'v', isat(q.vf, q.at || .01, q.n || 2), q.n || 2);
      if (q.vz) junctionStamp(s, k, -1 === 0 ? a : a, {}, 'z', 1e-30, 1), s.g(a, k, 0);
    },
    after: (s, [a, k], p, m, inf) => {
      const q = P(p), v = s.v(a, k), n = q.n || 2; inf.i = v > 0 ? isat(q.vf, q.at || .01, n) * (Math.exp(Math.min(v / (n * VT), 80)) - 1) : 0;
      if (inf.i > q.imax) return `${amps(inf.i)} is flowing but this ${q.led ? 'LED' : 'diode'} can only take ${amps(q.imax)}. Add a resistor in series.`;
      if (q.vr && -v > q.vr) return `It has ${(-v).toFixed(1)} V backwards across it, above its ${q.vr} V limit.`;
    }
  },
  // zener: normal diode forward, clamps at vz backwards
  zener: {
    stamp: (s, [a, k], p, m) => {
      junctionStamp(s, a, k, m, 'f', isat(.7, .01, 1.5), 1.5);
      const r = s.v(k, a) - P(p).vz; if (r > 0) { s.g(k, a, .2); s.i(a, k, P(p).vz * .2); }
    },
    after: (s, [a, k], p, m, inf) => { const r = s.v(k, a), iz = Math.max(0, (r - P(p).vz) * .2); inf.i = r < 0 ? isat(.7, .01, 1.5) * (Math.exp(Math.min(-r / (1.5 * VT), 80)) - 1) : iz; if (iz * r > P(p).watt) return `The zener takes ${(iz * r).toFixed(2)} W, above its ${P(p).watt} W rating. Add a series resistor.`; }
  },
  bjt: {   // pins named by def.pins; Ebers-Moll
    stamp: (s, n, p, m) => {
      const q = P(p), C = n[p.def.pins.indexOf('C')], B = n[p.def.pins.indexOf('B')], E = n[p.def.pins.indexOf('E')], d = q.pnp ? -1 : 1, Is = q.darl ? 1e-24 : 1e-14, nvt = VT * (q.darl ? 2 : 1);
      const vbe = s.junction(m, 'be', d * s.v(B, E), nvt, Is), vbc = s.junction(m, 'bc', d * s.v(B, C), nvt, Is);
      const ebe = Math.exp(Math.min(vbe / nvt, 80)), ebc = Math.exp(Math.min(vbc / nvt, 80)), bf = q.hfe, br = 2;
      const ic = Is * (ebe - ebc) - Is / br * (ebc - 1), ib = Is / bf * (ebe - 1) + Is / br * (ebc - 1);
      const gbe = Is * ebe / nvt, gbc = Is * ebc / nvt;
      // partial derivatives against vbe and vbc
      const rows = [[C, ic, gbe, -gbc * (1 + 1 / br)], [B, ib, gbe / bf, gbc / br], [E, -ic - ib, -gbe * (1 + 1 / bf), gbc]];
      for (const [node, cur, a, c] of rows) {
        s.add(node, B, a + c); s.add(node, E, -a); s.add(node, C, -c);
        s.rhs(node, -d * (cur - a * vbe - c * vbc));
      }
      m.ic = ic;
    },
    after: (s, n, p, m, inf) => { const q = P(p); inf.i = Math.abs(m.ic || 0); if (inf.i > q.imax) return `${amps(inf.i)} goes through the transistor but it is rated ${amps(q.imax)}.`; }
  },
  mos: {
    stamp: (s, n, p, m) => {
      const q = P(p), at = x => n[p.def.pins.indexOf(x)], G = at('G'), sgn = q.pch ? -1 : 1; let D = at('D'), S = at('S');
      if (sgn * s.v(D, S) < 0) [D, S] = [S, D];
      const vgs = sgn * s.v(G, S), vds = sgn * s.v(D, S), k = q.k, ov = vgs - q.vth; let id = 0, gm = 0, gds = 1e-9;
      if (ov > 0) { if (vds < ov) { id = k * (ov - vds / 2) * vds; gm = k * vds; gds += k * (ov - vds); } else { id = k / 2 * ov * ov; gm = k * ov; gds += k * ov * .001; } }
      s.g(D, S, gds); s.add(D, G, gm); s.add(D, S, -gm); s.add(S, G, -gm); s.add(S, S, gm);
      const eq = sgn * (id - gm * vgs - gds * vds); s.i(D, S, eq);
      junctionStamp(s, q.pch ? at('D') : at('S'), q.pch ? at('S') : at('D'), m, 'body', 1e-12, 1.5);
      m.id = id;
    },
    after: (s, n, p, m, inf) => { const q = P(p); inf.i = Math.abs(m.id || 0); if (inf.i > q.imax) return `${amps(inf.i)} goes through the MOSFET but it is rated ${amps(q.imax)}.`; if (Math.abs(s.v(n[p.def.pins.indexOf('G')], n[p.def.pins.indexOf('S')])) > 21) return 'More than 20 V on the gate destroys a MOSFET.'; }
  },
  pot: {
    stamp: (s, [a, w, b], p) => { const R = p.state.value ?? P(p).ohm, x = (p.state.x ?? 50) / 100; s.g(a, w, 1 / (R * x + 1)); s.g(w, b, 1 / (R * (1 - x) + 1)); }
  },
  battery: {
    stamp: (s, [p_, m_], p) => s.src(p_, m_, p.state.value ?? P(p).v, P(p).r),
    after: (s, [a, b], p, m, inf) => { const i = ((p.state.value ?? P(p).v) - s.v(a, b)) / P(p).r; inf.i = i; if (i > P(p).imax) return `Short circuit: the supply is pushing ${amps(i)}. Its two sides are connected with almost nothing in between.`; }
  },
  solar: { stamp: (s, [a, b], p) => s.src(a, b, P(p).v * (p.state.x ?? 80) / 100, P(p).v / P(p).imax) },
  // regulator: pins IN, GND, OUT by name
  reg: {
    stamp: (s, n, p) => {
      const at = x => n[p.def.pins.indexOf(x)], q = P(p), I = at('IN'), G = at(q.adj ? 'ADJ' : 'GND'), O = at('OUT'), head = s.old(I, q.adj ? undefined : G);
      const set = q.adj ? s.old(G) + 1.25 : p.state.value ?? q.v, vin = s.old(I, G);
      if (q.neg) { if (vin < -2) s.src(O, G, -Math.min(q.v, -vin - (q.drop ?? 2)), .2); }
      else if (q.adj) { const v = Math.min(1.25, Math.max(0, s.old(I, G) - (q.drop ?? 2))); if (v > 0) s.src(O, G, v, .5); }
      else if (vin > (q.drop ?? 2) * .5) s.src(O, G, q.boost ? set : Math.min(set, Math.max(0, vin - (q.drop ?? 2))), .2);
      s.g(I, G, 1 / 2000);
    },
    after: (s, n, p, m, inf) => {
      const at = x => n[p.def.pins.indexOf(x)], q = P(p), G = at(q.adj ? 'ADJ' : 'GND'), vin = s.v(at('IN'), G), out = s.v(at('OUT'), G); inf.v = s.v(at('OUT'), G);
      if (!q.neg && !q.adj && vin < -1) return 'The input is connected backwards.';
      if (Math.abs(vin) > q.vmax) return `${Math.abs(vin).toFixed(1)} V on the input, but the limit is ${q.vmax} V.`;
    }
  },
  // logic chip: pins 'VCC','GND' plus signal names; def.p.f(inputs, memory) -> {outputName: 0|1|null}
  logic: {
    stamp: (s, n, p, m) => {
      const q = P(p), at = {}; p.def.pins.forEach((x, k) => at[x] = n[k]);
      const G = at.GND, vcc = s.old(at.VCC, G); s.g(at.VCC, G, 1e-4);
      if (vcc < 1.8) return;
      const th = q.ttl ? 1.4 : vcc / 2, inp = x => at[x] === undefined ? 0 : s.old(at[x], G) > th ? 1 : 0;
      if (m.time !== s.t) { m.time = s.t; m.out = q.f(inp, m); }
      for (const k in m.out) { const o = m.out[k]; if (o === null || at[k] === undefined) continue; o ? s.g(at[k], at.VCC, 1 / 60) : s.g(at[k], G, 1 / 60); }
    },
    after: (s, n, p) => { const v = s.v(n[p.def.pins.indexOf('VCC')], n[p.def.pins.indexOf('GND')]), max = P(p).vmax; if (v > max + .3) return `The chip has ${v.toFixed(1)} V on VCC but can only take ${max} V.`; if (v < -.7) return 'Power is connected backwards to the chip.'; }
  },
  // op-amps and comparators: def.p.amps = [[+,-,out], ...] by pin name
  opamp: {
    stamp: (s, n, p, m) => {
      const q = P(p), at = x => n[p.def.pins.indexOf(x)], hiN = at('V+'), loN = at('V-'); s.g(hiN, loN, 1e-4);
      if (s.old(hiN, loN) < 1.5) return;
      q.amps.forEach(([ip, im, o], k) => {
        const P_ = at(ip), M = at(im), O = at(o), vd = s.v(P_, M);
        if (q.od) { if (vd < 0) s.g(O, loN, 1 / 50); return; }          // open-collector comparator
        const lo = s.v(loN) + (q.rail ? .02 : 1), hi = s.v(hiN) - (q.rail ? .02 : 1.4), A = 2000, t = A * vd + (lo + hi) / 2, G = 1 / 80;
        // linear until the output would leave the rails; stays clamped while the inputs still ask for it
        let r = m['r' + k] || 0; const out = s.v(O);
        if (s.fresh) r = 0; else if (r === 0) r = out > hi + 1e-3 ? 1 : out < lo - 1e-3 ? -1 : 0; else if (r === 1 ? t < hi : t > lo) r = 0;
        m['r' + k] = r;
        if (r === 1) { s.g(O, hiN, G); s.rhs(O, -G * (s.v(hiN) - hi)); s.rhs(hiN, G * (s.v(hiN) - hi)); }
        else if (r === -1) { s.g(O, loN, G); s.rhs(O, G * (lo - s.v(loN))); s.rhs(loN, -G * (lo - s.v(loN))); }
        else { s.add(O, O, G); s.add(O, P_, -G * A); s.add(O, M, G * A); s.rhs(O, G * (lo + hi) / 2); }
      });
    },
    after: (s, n, p) => { const v = s.v(n[p.def.pins.indexOf('V+')], n[p.def.pins.indexOf('V-')]); if (v > P(p).vmax) return `The chip has ${v.toFixed(1)} V supply, above ${P(p).vmax} V.`; if (v < -.7) return 'Power is connected backwards to the chip.'; }
  },
  timer: {   // 555 family
    stamp: (s, n, p, m) => {
      const at = x => n[p.def.pins.indexOf(x)];
      for (const u of P(p).units) {
        const [G, V, TRG, THR, CTL, RST, OUT, DIS] = u.map(at), vcc = s.old(V, G), mm = m[u[6]] ||= {};
        s.g(V, CTL, 1 / 5000); s.g(CTL, G, 1 / 10000);
        if (vcc < 1.8) continue;
        const ref = s.old(CTL, G);
        if (s.old(RST, G) < .7 && s.old(RST, G) > -.1 && mm.rstSeen) mm.q = 0;
        else if (s.old(TRG, G) < ref / 2) mm.q = 1; else if (s.old(THR, G) > ref) mm.q = 0;
        if (s.old(RST, G) > 1) mm.rstSeen = true;
        mm.q ? s.g(OUT, V, 1 / 40) : (s.g(OUT, G, 1 / 40), s.g(DIS, G, 1 / 20));
      }
    },
    after: (s, n, p) => { const u = P(p).units[0], v = s.v(n[p.def.pins.indexOf(u[1])], n[p.def.pins.indexOf(u[0])]); if (v > P(p).vmax) return `${v.toFixed(1)} V is above the timer's ${P(p).vmax} V limit.`; if (v < -.7) return 'Power is connected backwards to the timer.'; }
  },
  // momentary/toggle switches and relay contacts: def.p.on / def.p.off = pairs of pin numbers joined
  switch: { stamp: (s, n, p) => { for (const [a, b] of (p.state.on ? P(p).on : P(p).off || [])) s.g(n[a], n[b], 20); } },
  relay: {   // coil pins 0,1; COM 2, NO 3, NC 4
    stamp: (s, n, p, m) => { s.g(n[0], n[1], 1 / P(p).coil); const on = Math.abs(s.old(n[0], n[1])) > P(p).v * .7; m.on = on; s.g(n[2], n[on ? 3 : 4], 20); },
    after: (s, n, p, m, inf) => { inf.on = m.on; const v = Math.abs(s.v(n[0], n[1])); if (v > P(p).v * 1.5) return `${v.toFixed(1)} V on a ${P(p).v} V relay coil overheats it.`; }
  },
  motor: {
    stamp: (s, [a, b], p) => s.g(a, b, 1 / P(p).ohm),
    after: (s, [a, b], p, m, inf) => { const v = s.v(a, b); inf.spin = Math.abs(v) > P(p).v * .3 ? v / P(p).v : 0; inf.i = v / P(p).ohm; if (Math.abs(v) > P(p).v * 1.5) return `${Math.abs(v).toFixed(1)} V on a ${P(p).v} V ${P(p).what || 'motor'} burns it out.`; }
  },
  // powered modules: def.p = {vcc:[min,max], ma, out:{pin:kind}, pinMax}
  module: {
    stamp: (s, n, p, m) => {
      const q = P(p), at = x => p.def.pins.indexOf(x), G = n[at('GND')], vi = at(q.pwr), V = n[vi];
      s.g(V, G, (q.ma / 1000) / q.vcc[1]);
      const vcc = s.old(V, G); m.on = vcc >= q.vcc[0] * .9;
      if (!m.on) return;
      const hi = Math.min(vcc, q.logic || vcc);
      for (const k in q.out) {
        const O = n[at(k)], kind = q.out[k], x = (p.state.x ?? 50) / 100;
        if (kind === 'a') s.src(O, G, hi * x, 1000);
        else if (kind === 'd') s.src(O, G, (p.state.on ? hi : 0), 200);
        else if (kind === 'over') s.src(O, G, x > .5 ? hi : 0, 200);
        else if (kind === 'echo') s.src(O, G, hi, 20);
        else if (kind === 'reg') s.src(O, G, Math.min(3.3, vcc), 2);
        else if (kind === 'bus') s.g(O, V, 1 / 10000);
      }
    },
    after: (s, n, p, m, inf) => {
      const q = P(p), at = x => p.def.pins.indexOf(x), G = n[at('GND')], v = s.v(n[at(q.pwr)], G); inf.on = m.on; inf.v = v;
      if (p.def.look === 'servo') { const to = servoAngle(s.sim.duty.get(n[at('SIG')])); if (to !== null && m.on) { m.deg ??= (p.state.x ?? 50) * 1.8; m.deg += Math.max(-.6, Math.min(.6, to - m.deg)); } else if (!s.sim.duty.has(n[at('SIG')])) delete m.deg; inf.deg = m.deg; }   // about 0.1 s for 60°
      if (v > q.vcc[1] * 1.08) return `${v.toFixed(1)} V on ${q.pwr} is too much. This module takes up to ${q.vcc[1]} V.`;
      if (v < -.7) return 'Power is connected backwards: swap the power and GND wires.';
      if (q.pinMax) for (let k = 0; k < n.length; k++) { const name = p.def.pins[k]; if (name === q.pwr || name === 'GND' || q.out[name]) continue; const u = s.v(n[k], G); if (u > q.pinMax) return `${u.toFixed(1)} V reached the ${name} pin, which can only take ${q.pinMax} V. Use a voltage divider.`; }
    }
  },
  // microcontroller boards: p.state.pins = {name:'high'|'low'|'blink'}, p.state.prog = blocks (see program.js), which win over pins
  mcu: {
    stamp: (s, n, p, m) => {
      const q = P(p), pins = p.def.pins, prog = p.state.prog; 
      // a changed program starts again, and so does one whose sensors or motors were wired to other pins
      if (m.prog !== prog || m.sim !== s.sim) { const wired = prog ? wiredPins(s.sim, p, prog) : ''; if (m.prog !== prog || m.wired !== wired) m.run = prog && compileProg(prog); m.prog = prog; m.sim = s.sim; m.wired = wired; }
      const gnds = pins.map((x, k) => /^GND/.test(x) ? k : -1).filter(k => k >= 0), G = n[gnds[0]];
      gnds.slice(1).forEach(k => s.g(G, n[k], 100));
      pins.forEach((x, k) => {
        if (x === '3V3' && !p.state.off) s.src(n[k], G, 3.3, .8);
        else if ((x === '5V' || x === 'VBUS') && !p.state.off) s.src(n[k], G, 5, .5);
        else if (p.state.off) return;
        else if (m.run && x in m.run.out) { s.src(n[k], G, m.run.out[x] * q.io, 40); s.sim.duty.set(n[k], m.run.out[x]); }   // a fast on-off signal counts as its average voltage
        else if (m.run?.ups.includes(x)) s.src(n[k], G, q.io, 45000);
        else { const st = p.state.pins?.[x]; if (st) s.src(n[k], G, st === 'high' || st === 'blink' && s.t % 1 < .5 ? q.io : 0, 40); }
      });
    },
    after: (s, n, p, m, inf) => {
      const q = P(p), pins = p.def.pins, G = n[pins.findIndex(x => /^GND/.test(x))], run = m.run; inf.on = !p.state.off; inf.out = run ? { ...run.out } : undefined;
      for (let k = 0; k < n.length; k++) {
        const x = pins[k], u = s.v(n[k], G);
        if (/^(GND|VIN|RAW)/.test(x)) continue;
        if (x === '3V3' || x === '5V' || x === 'VBUS') { const nom = x === '3V3' ? 3.3 : 5; if (u > nom + .6) return `${u.toFixed(1)} V was fed into the ${x} pin.`; if (!p.state.off && u < nom - 1.5) return `The ${x} pin is shorted to ground or badly overloaded.`; continue; }
        if (u > q.pinMax || u < -.6) return `${u.toFixed(1)} V reached pin ${x}. This board's pins only take 0 to ${q.pinMax} V.`;
        const st = run?.ups.includes(x) ? '' : p.state.pins?.[x], mine = run && x in run.out; if (mine || st) { const want = mine ? run.out[x] * q.io : st === 'high' || st === 'blink' && (s.t - s.dt) % 1 < .5 ? q.io : 0; const i = Math.abs(want - u) / 40; if (i > .045) return `Pin ${x} is giving ${amps(i)}. A pin can only give about 20 to 40 mA.`; }
      }
      if (run && !p.state.off) { if (s.sim.steps > 5 || !p.state.prog.some(usesDevice)) progStep(run, x => s.v(n[pins.indexOf(x)], G), b => ask(s.sim, p, b)); inf.out = { ...run.out }; }
    }
  },
};
MODELS.diode.stamp = (s, [a, k], p, m) => { const q = P(p); junctionStamp(s, a, k, m, 'v', isat(q.vf, q.at || .01, q.n || 2), q.n || 2); };
if (typeof module !== 'undefined') module.exports = { MODELS };
MODELS.seg7 = {   // LEDs sharing one pin (7-segment, RGB, bar)
  stamp: (s, n, p, m) => { const com = n[n.length - 1], q = p.def.p; for (let k = 0; k < n.length - 1; k++) { const vf = q.rgb ? [2, 3, 3.1][k] : q.vf, [a, c] = q.ca ? [com, n[k]] : [n[k], com]; junctionStamp(s, a, c, m, 'v' + k, isat(vf, .01, 2), 2); } },
  after: (s, n, p, m, inf) => { const com = n[n.length - 1], q = p.def.p; inf.lit = []; for (let k = 0; k < n.length - 1; k++) { const vf = q.rgb ? [2, 3, 3.1][k] : q.vf, v = s.v(n[k], com) * (q.ca ? -1 : 1), i = v > 0 ? isat(vf, .01, 2) * (Math.exp(Math.min(v / (2 * VT), 80)) - 1) : 0; inf.lit[k] = i > .0005; if (i > .03) return `Segment ${p.def.pins[k]} is taking ${amps(i)}. Each one needs its own resistor.`; } }
};
// the wiring of a program block, looked up once and kept until something on the bench changes
function linkOf(sim, board, b) { let l = sim.links.get(b); if (!l) sim.links.set(b, l = hookup(sim.circuit, board, b)); return l; }
function usesDevice(b) { return isDevice(b) || ['do', 'yes', 'no'].some(k => b[k]?.some(usesDevice)); }
function wiredPins(sim, board, prog) { const out = []; progEach(prog, b => { if (isDevice(b)) out.push(linkOf(sim, board, b).pins); }); return JSON.stringify(out); }
function ask(sim, board, b) { const link = linkOf(sim, board, b); if (b.t === 'if') return sense(sim, board, b, link).v ?? null; return link.problem ? null : drivePins(b, link.pins); }
MODELS.hbridge = {
  stamp: (s, n, p, m) => {
    const q = p.def.p, at = x => n[p.def.pins.indexOf(x)], G = at('GND'), V = at(q.five ? '12V' : 'VM'), vm = s.old(V, G);
    s.g(V, G, 1 / 2000); if (q.five && vm > 7) s.src(at('5V'), G, 5, 1);
    for (const [en, i, o] of q.pairs) {
      s.g(at(i), G, 1e-5); if (en) s.g(at(en), G, 1e-7);
      if (vm < q.vcc[0] * .9) continue;
      // enable jumper: on unless something is wired to it and holds it low
      const enOn = !en || !p.used?.[p.def.pins.indexOf(en)] || s.old(at(en), G) > 2;
      // a speed signal switches the motor on and off quickly: here it gets the average
      const duty = en ? s.sim.duty.get(at(en)) : undefined, speed = duty > 0 && duty < 1 ? duty : 0;
      if (!enOn && !speed) continue;
      s.old(at(i), G) > 2 ? s.src(at(o), G, Math.max(0, vm - q.drop) * (speed || 1), 1) : s.g(at(o), G, 1);
    }
  },
  after: (s, n, p) => { const q = p.def.p, at = x => n[p.def.pins.indexOf(x)], v = s.v(at(q.five ? '12V' : 'VM'), at('GND')); if (v > q.vcc[1]) return `${v.toFixed(1)} V is more than this driver's ${q.vcc[1]} V limit.`; if (v < -.7) return 'Motor power is connected backwards.'; }
};
