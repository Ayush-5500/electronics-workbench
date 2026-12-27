// Opening: current runs in along the tracks of a circuit board, reaches the chip and switches it on. A tap skips it.
// Only transform and opacity move, which the phone's graphics chip does by itself.
let endIntro = () => { };
const LEG_Y = [-39, -13, 13, 39], EDGE_Y = [-128, -46, 46, 128], LEG_X = 60, EDGE_X = 240;
// one track per leg: straight in from the edge, a 45 degree bend, then straight into the leg
const TRACKS = [-1, 1].flatMap(side => LEG_Y.map((y, i) => {
  const drop = Math.abs(EDGE_Y[i] - y), bend = LEG_X + 14 + (i % 3 ? 26 : 0);
  return [[side * EDGE_X, EDGE_Y[i]], [side * (bend + drop), EDGE_Y[i]], [side * bend, y], [side * LEG_X, y]];
}));
function intro(hold) {
  if (DB.nomotion || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  let el = document.querySelector('#intro');
  if (!el) {
    el = document.createElement('div'); el.id = 'intro'; el.setAttribute('aria-hidden', 'true');
    const seg = ([x, y], [u, v]) => `<i class="trk" style="left:${x}px;top:${y - 1}px;width:${Math.hypot(u - x, v - y) + .5}px;rotate:${Math.atan2(v - y, u - x)}rad"></i>`;
    el.innerHTML = `<div class="holes"></div><div class="mark"><i class="glow"></i><div class="tracks">${TRACKS.map(t => seg(t[0], t[1]) + seg(t[1], t[2]) + seg(t[2], t[3]) + '<i class="spark"></i>').join('')}</div>
      ${[-1, 1].flatMap(s => LEG_Y.map(y => `<i class="leg" style="left:${s < 0 ? -58 : 42}px;top:${y - 4}px"></i>`)).join('')}
      <div class="chip"><i class="notch"></i><i class="die"></i></div><div class="chip lit"><i class="notch"></i><i class="die"></i></div><i class="wave"></i></div>
      <b>${[...'WORKBENCH'].map(c => `<span>${c}</span>`).join('')}</b>`;
    document.body.append(el);
  }
  if (hold) return;
  const play = (n, k, o) => n.animate(k, { fill: 'both', ...o }), each = (q, f) => el.querySelectorAll(q).forEach(f), one = q => el.querySelector(q);
  const LAND = 'cubic-bezier(.16,1,.3,1)', ON = 1180;       // ON: the moment the current arrives
  const run = () => {
    if (!el.isConnected || el.dataset.gone) return;
    play(one('.holes'), [{ opacity: 0, transform: 'scale(1)' }, { opacity: 1, offset: .35 }, { opacity: 1, transform: 'scale(1.16)' }], { duration: 2800, easing: 'cubic-bezier(.3,0,.2,1)' });
    play(one('.chip'), [{ opacity: 0, transform: 'scale(.72)' }, { opacity: 1, offset: .5 }, { opacity: 1, transform: 'none' }], { duration: 1000, easing: LAND });
    each('.leg', (n, i) => play(n, [{ opacity: 0, transform: `translateX(${i < 4 ? 18 : -18}px)` }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 260 + i % 4 * 45, easing: LAND }));
    const segs = [...el.querySelectorAll('.trk')];
    TRACKS.forEach((t, i) => {
      const len = [0, 1, 2].map(k => Math.hypot(t[k + 1][0] - t[k][0], t[k + 1][1] - t[k][1])), all = len[0] + len[1] + len[2], ms = 640, from = ON - ms - [0, 90, 60, 30][i % 4];
      let gone = 0;
      const at = t.map((_, k) => { const f = gone / all; gone += len[k] || 0; return Math.min(1, f); });
      len.forEach((l, k) => play(segs[i * 3 + k], [{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: ms * l / all, delay: from + ms * at[k], fill: 'forwards' }));
      const s = el.querySelectorAll('.spark')[i], go = ([x, y]) => `translate(${x}px,${y}px)`;
      play(s, t.map((p, k) => ({ transform: go(p), offset: at[k] })), { duration: ms, delay: from });
      play(s, [{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .9 }, { opacity: 0 }], { duration: ms, delay: from });
    });
    play(one('.lit'), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: ON - 40, easing: 'ease-out' });
    play(one('.glow'), [{ opacity: 0, transform: 'scale(.35)' }, { opacity: 1, offset: .4 }, { opacity: .62, transform: 'scale(1.1)' }], { duration: 1300, delay: ON - 40, easing: LAND });
    play(one('.wave'), [{ opacity: .7, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(3.4)' }], { duration: 1000, delay: ON, easing: LAND, fill: 'forwards' });
    each('b span', (n, i) => play(n, [{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: ON + 60 + i * 38, easing: LAND }));
    timer = setTimeout(() => endIntro(false), 2350);
  };
  let timer; delete el.dataset.gone;
  endIntro = (quick = true) => {
    clearTimeout(timer); endIntro = () => { }; el.dataset.gone = 1; el.style.pointerEvents = 'none'; const ms = quick ? 240 : 620;
    if (!quick) { play(one('.mark'), [{ transform: 'none', opacity: 1 }, { opacity: 0, offset: .7 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.5,0,.75,.2)' }); play(one('b'), [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }); }
    document.querySelector('#page').animate([{ transform: 'scale(.95)' }, { transform: 'none' }], { duration: ms + 160, easing: EASE });
    play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.4,0,.2,1)' });
    setTimeout(() => el.remove(), ms + 30);
  };
  el.onpointerdown = () => endIntro();
  requestAnimationFrame(() => requestAnimationFrame(run));   // the dark first frame is on screen before anything moves
}
intro();
