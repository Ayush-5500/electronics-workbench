// Opening: the Workbench icon card turns once. A tap skips it.
// the app icon (android/res/drawable/ic_fg.xml)
const FACE = `<svg viewBox="21 21 66 66"><path fill="#1A1D21" d="M21 21h66v66H21z"/><path fill="#E9E6DC" d="M30,34h48v40h-48z"/><path fill="#3D3A33" d="M36,40h4v4h-4zM46,40h4v4h-4zM58,40h4v4h-4zM68,40h4v4h-4zM36,64h4v4h-4zM46,64h4v4h-4zM58,64h4v4h-4zM68,64h4v4h-4z"/><path fill="none" d="M38,42Q42,62 54,54" stroke="#E0453B" stroke-width="4" stroke-linecap="round"/><path fill="#FF4A3D" d="M54,54m-9,0a9,9 0,1 0,18 0a9,9 0,1 0,-18 0"/><path fill="none" d="M54,54Q68,48 70,66" stroke="#2F9E44" stroke-width="4" stroke-linecap="round"/></svg>`;
let endIntro = () => { };
function intro(hold) {
  if (DB.nomotion || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  let el = document.querySelector('#intro');
  if (!el) {
    el = document.createElement('div'); el.id = 'intro'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<i class="halo"></i><div class="cw"><div class="cd">${[-6, -4, -2, 0, 2, 4, 6].map(z => `<i style="transform:translateZ(${z}px)"></i>`).join('')}<div class="fc" style="transform:translateZ(7px)">${FACE}<u></u></div><div class="fc" style="transform:rotateY(180deg) translateZ(7px)">${FACE}<u></u></div></div></div><b>Workbench</b>`;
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
