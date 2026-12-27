// Circuit engine: nodal analysis with Newton iteration and 1 ms time steps. No screen code.
const VT = 0.02585;
// rows 1 to 40 are the first breadboard, 41 to 80 the second, and so on. Each board has its own four rails.
const netName = t => { const m = /^([a-j])(\d+)$/.exec(t); return m ? (m[1] < 'f' ? 'A' : 'B') + m[2] : t[0] === 'L' || t[0] === 'R' ? t.slice(0, 2) + (+t.slice(2) > 40 ? Math.ceil(+t.slice(2) / 40) : '') : t; };

function solve(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c, top = Math.abs(A[c][c]); for (let r = c + 1; r < n; r++) { const a = Math.abs(A[r][c]); if (a > top) { top = a; p = r; } }
    const pivot = A[p], bp = b[p]; if (p !== c) { A[p] = A[c]; A[c] = pivot; b[p] = b[c]; b[c] = bp; }
    for (let r = c + 1; r < n; r++) { const row = A[r]; if (!row[c]) continue; const f = row[c] / pivot[c]; for (let k = c; k < n; k++) row[k] -= f * pivot[k]; b[r] -= f * bp; }
  }
  for (let r = n - 1; r >= 0; r--) { const row = A[r]; let v = b[r]; for (let k = r + 1; k < n; k++) v -= row[k] * b[k]; b[r] = v / row[r]; }
  return b;
}
// keeps Newton from overshooting on an exponential junction
function limit(v, old, nvt, vc) {
  if (v > vc && Math.abs(v - old) > 2 * nvt) return old > 0 ? (1 + (v - old) / nvt > 0 ? old + nvt * Math.log(1 + (v - old) / nvt) : vc) : nvt * Math.log(v / nvt);
  return v;
}

class Sim {
  // circuit: {parts:[{id, pins:[terminal], model, state}], wires:[[t1,t2]]}
  constructor(circuit, models) {
    this.circuit = circuit; this.links = new Map(); this.duty = new Map(); this.steps = 0;   // for block programs: found wiring per block, and how much of the time a net is high
    this.models = models; this.parts = circuit.parts; this.t = 0; this.dt = 1e-3;
    const up = {}; const find = x => { while (up[x] !== undefined) x = up[x]; return x; };
    for (const [a, b] of circuit.wires) { const x = find(netName(a)), y = find(netName(b)); if (x !== y) up[x] = y; }
    this.index = new Map();
    this.node = t => { const r = find(netName(t)); if (!this.index.has(r)) this.index.set(r, this.index.size); return this.index.get(r); };
    for (const p of this.parts) p.n = p.pins.map(t => this.node(t));
    for (const w of circuit.wires) this.node(w[0]);
    this.v = new Float64Array(this.index.size); this.mem = this.parts.map(() => ({})); this.info = this.parts.map(() => ({}));
    // the first supply's minus (or first board's GND) is 0 V, so unconnected inputs really read low
    let src = this.parts.find(p => p.model === 'battery'), ref = src && src.n[1];
    if (!src) { src = this.parts.find(p => p.model === 'mcu'); ref = src && src.n[src.def.pins.findIndex(x => /^GND/.test(x))]; }
    this.ref = ref ?? null; this.unstable = false; this.rough = 0;
  }
  step() {
    const N = this.v.length, prev = this.v; let x = Float64Array.from(prev), ok = false, b;
    const A = this.rows ||= Array.from({ length: N }, () => new Float64Array(N));   // reused; the answers never live in it
    for (let it = 0; it < 100 && !ok; it++) {
      for (let i = 0; i < N; i++) { A[i].fill(0); A[i][i] = 1e-9; } b = new Float64Array(N);
      if (this.ref !== null) A[this.ref][this.ref] += 1;
      let limited = false;
      const s = {
        sim: this, dt: this.dt, t: this.t, fresh: it === 0,
        g: (a, c, G) => { A[a][a] += G; A[c][c] += G; A[a][c] -= G; A[c][a] -= G; },
        i: (a, c, I) => { b[a] -= I; b[c] += I; },                 // current I flows a -> c inside the element
        src: (p, m, V, R) => { s.g(p, m, 1 / R); s.i(m, p, V / R); },   // voltage source with series resistance
        v: (a, c) => x[a] - (c === undefined ? 0 : x[c]),
        old: (a, c) => prev[a] - (c === undefined ? 0 : prev[c]),
        add: (r, c, val) => { A[r][c] += val; }, rhs: (r, val) => { b[r] += val; },
        junction: (mem, key, v, nvt, Is) => {
          const vc = nvt * Math.log(nvt / (Math.SQRT2 * Is)), l = limit(v, mem[key] || 0, nvt, vc);
          if (Math.abs(l - v) > 1e-6) limited = true; mem[key] = l; return l;
        },
      };
      this.parts.forEach((p, k) => this.models[p.model].stamp(s, p.n, p, this.mem[k], this.info[k]));
      const nx = solve(A, b);
      let worst = 0; for (let i = 0; i < N; i++) { const d = nx[i] - x[i]; worst = Math.max(worst, Math.abs(d)); }
      x = nx; ok = worst < 1e-5 && !limited && it > 0;
    }
    this.unstable = !ok; this.rough = ok ? Math.max(0, this.rough - .05) : Math.min(20, this.rough + 1);
    for (let i = 0; i < N; i++) if (!Number.isFinite(x[i])) x[i] = 0;
    this.v = x; this.t += this.dt; this.steps++;
    const burns = [];
    this.parts.forEach((p, k) => {
      const m = this.models[p.model]; if (!m.after) return;
      const why = m.after({ v: (a, c) => x[a] - (c === undefined ? 0 : x[c]), sim: this, dt: this.dt, t: this.t }, p.n, p, this.mem[k], this.info[k]);
      if (why) burns.push({ part: p, why });
    });
    return burns.sort((a, b) => (a.part.model === 'battery') - (b.part.model === 'battery'));   // blame the part before the supply
  }
  // one unsettled step while something switches is normal; several mean the readings cannot be trusted
  get shaky() { return this.rough >= 3; }
  run(ms) { for (let i = 0; i < ms; i++) { const b = this.step(); if (b.length) return b; } return []; }
}
// read a voltage without creating a new net
Sim.prototype.volts = function (term) {
  const before = this.index.size, i = this.node(term);
  if (i >= before) { [...this.index].filter(e => e[1] === i).forEach(e => this.index.delete(e[0])); return null; }
  return this.v[i] - (this.ref === null ? 0 : this.v[this.ref]);
};
if (typeof module !== 'undefined') module.exports = { Sim, netName };
