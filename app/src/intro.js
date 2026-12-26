// Opening: a resistor card flips to a circuit board and back (copied from the Electronics app). A tap skips it.
const FACES = [`<svg viewBox="0 0 200 200"><defs><linearGradient id="ig" x2="1" y2="1"><stop stop-color="#6b7683"/><stop offset=".5" stop-color="#333a43"/><stop offset="1" stop-color="#15181d"/></linearGradient><linearGradient id="ib" x2="0" y2="1"><stop stop-color="#b99a68"/><stop offset=".28" stop-color="#fbeccb"/><stop offset=".6" stop-color="#dfc394"/><stop offset="1" stop-color="#8b6d40"/></linearGradient><linearGradient id="iw" x2="0" y2="1"><stop stop-color="#8d9793"/><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#5d6864"/></linearGradient><linearGradient id="is" x2="0" y2="1"><stop stop-color="#000" stop-opacity=".3"/><stop offset=".28" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient><radialGradient id="id"><stop stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><clipPath id="ic"><path d="M58 72h20q8 0 13 5h18q5-5 13-5h20q14 0 14 14v28q0 14-14 14h-20q-8 0-13-5h-18q-5 5-13 5h-20q-14 0-14-14v-28q0-14 14-14z"/></clipPath></defs><rect width="200" height="200" fill="url(#ig)"/><ellipse cx="100" cy="142" rx="74" ry="15" fill="url(#id)"/><rect x="12" y="96" width="176" height="8" rx="4" fill="url(#iw)"/><g clip-path="url(#ic)"><rect x="40" y="70" width="120" height="60" fill="url(#ib)"/><path fill="#f2c81d" d="M58 70h13v60h-13z"/><path fill="#8a4bb0" d="M83 70h11v60h-11z"/><path fill="#d02a1f" d="M102 70h11v60h-11z"/><path fill="#b98a22" d="M132 70h13v60h-13z"/><rect x="40" y="70" width="120" height="60" fill="url(#is)"/></g></svg>`,
  `<svg viewBox="0 0 200 200"><defs><linearGradient id="jg" x2="1" y2="1"><stop stop-color="#3d454f"/><stop offset="1" stop-color="#121418"/></linearGradient><linearGradient id="jc" x2="1" y2="1"><stop stop-color="#3a4642"/><stop offset="1" stop-color="#0c1210"/></linearGradient></defs><rect width="200" height="200" fill="url(#jg)"/><g fill="none" stroke="#e2b84a" stroke-width="3" stroke-linejoin="round"><path class="tr" d="M84 66V44L64 24M100 66V18M116 66V44L136 24M84 134v22l-20 20M100 134v48M116 134v22l20 20M66 84H44L24 64M66 100H18M66 116H44L24 136M134 84h22l20-20M134 100h48M134 116h22l20 20"/></g><g fill="#0b0d10" stroke="#e2b84a" stroke-width="4">${[[64, 24], [100, 18], [136, 24], [64, 176], [100, 182], [136, 176], [24, 64], [18, 100], [24, 136], [176, 64], [182, 100], [176, 136]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g><rect x="64" y="64" width="72" height="72" rx="9" fill="url(#jc)" stroke="#55625d"/><circle cx="76" cy="76" r="4" fill="#dfe6ee"/><path d="M78 108h10l5-16 9 28 8-24 4 12h10" fill="none" stroke="#dfe6ee" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`]
let endIntro = () => { };
function intro(hold) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  let el = document.querySelector('#intro');
  if (!el) {
    el = document.createElement('div'); el.id = 'intro'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<i class="halo"></i><div class="cw"><div class="cd">${[-6, -4, -2, 0, 2, 4, 6].map(z => `<i style="transform:translateZ(${z}px)"></i>`).join('')}<div class="fc" style="transform:translateZ(7px)">${FACES[0]}<u></u></div><div class="fc" style="transform:rotateY(180deg) translateZ(7px)">${FACES[1]}<u></u></div></div></div><b>Workbench</b>`;
    document.body.append(el);
  }
  if (hold) return;
  const play = (q, k, o) => el.querySelectorAll(q).forEach(e => e.animate(k, { fill: 'both', ...o }));
  play('.cd', [
    { transform: 'translateY(26px) scale(.55) rotateX(22deg) rotateY(-75deg)', easing: 'cubic-bezier(.2,.7,.3,1)' },
    { transform: 'scale(1) rotateX(7deg) rotateY(-10deg)', offset: .27, easing: 'cubic-bezier(.5,0,.5,1)' },
    { transform: 'scale(1.06) rotateX(-6deg) rotateY(180deg)', offset: .6, easing: 'cubic-bezier(.45,0,.2,1)' },
    { transform: 'scale(1) rotateX(0deg) rotateY(360deg)' }], { duration: 1600 });
  play('.cw', [{ opacity: 0 }, { opacity: 1 }], { duration: 350 });
  play('.halo', [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .4 }, { transform: 'scale(1.15)', opacity: .8 }], { duration: 1700, easing: 'ease-out' });
  play('.fc u', [{ transform: 'translateX(-130%) skewX(-18deg)' }, { transform: 'translateX(230%) skewX(-18deg)' }], { duration: 750, delay: 950, easing: 'ease-in-out' });
  play('b', [{ transform: 'translateY(14px)', opacity: 0, letterSpacing: '.16em' }, { transform: 'none', opacity: 1, letterSpacing: '.01em' }], { duration: 650, delay: 850, easing: EASE });
  const t = setTimeout(() => endIntro(), 1680);
  endIntro = () => {
    clearTimeout(t); endIntro = () => { }; el.style.pointerEvents = 'none';
    document.querySelector('#page').animate([{ transform: 'scale(.93)' }, { transform: 'none' }], { duration: 420, easing: EASE });
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.18)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove();
  };
  el.onpointerdown = () => endIntro();
}
intro();
