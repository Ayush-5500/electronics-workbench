/* ---------- lessons on the screen: the bar on the bench and the rows in Projects ---------- */
let lesson = null;        // {i, step, done, seen}. step = number of steps when finished
const lessonNow = () => lesson && guide === null ? LESSONS[lesson.i].steps[lesson.step] : null;
const lessonText = () => lesson && lesson.step >= LESSONS[lesson.i].steps.length ? 'This part is done. Press Done.' : lessonNow()?.text || '';
function startLesson(i) { guard(() => { loadCircuit(starterState(LESSONS[i].start)); lesson = { i, step: 0, done: {}, seen: {} }; render(); fit(); }); }
function endLesson() { lesson = null; render(); toast('Lesson closed. The circuit stays on the bench.'); }
function lessonTick() {
  if (!lesson || guide !== null) return;
  const n = LESSONS[lesson.i].steps.length;
  if (lesson.step < n) lesson.step = lessonStep(lesson, lessonView(circuit(), { powered, live, probe: probe && mode === 'meter' && meterKind === 'V' ? real(probe) : null, volts: t => volts(t) ?? NaN, seen: lesson.seen }));
  const el = $('#lesson'), h = lessonHTML(); if (el && el.was !== h) { el.innerHTML = el.was = h; caps(el); }
}
function lessonHTML() {
  if (!lesson || guide !== null) return '';
  const l = LESSONS[lesson.i], n = l.steps.length, st = l.steps[lesson.step], board = st?.prog && DB.cur.parts.find(p => canProgram(BYID[p.part]));
  return st ? `<div class="say"><b>${lesson.step + 1}/${n}</b> ${esc(st.text)}</div><div class="bar">${st.get ? `<button class="primary" data-place="${esc(st.get)}">Get it</button>` : ''}${board ? `<button class="primary" data-prog="${board.id}">Open program</button>` : ''}<button data-lessonend>Close lesson</button></div>`
    : `<div class="say"><b class="good">Done!</b> ${esc(l.end)}</div><div class="bar">${LESSONS[lesson.i + 1] ? `<button class="primary" data-lesson="${lesson.i + 1}">Next lesson</button>` : ''}<button data-lessonend>Close lesson</button></div>`;
}
const lessonRow = (l, i) => `<div class="row" data-lesson="${i}"><span>${svgIcon('info')}</span><span class="grow"><b>${esc(l.name)}</b><small>${esc(l.about)}</small></span><em>›</em></div>`;
document.addEventListener('click', e => {
  const t = e.target.closest('[data-lesson],[data-lessonend]'); if (!t) return;
  'lesson' in t.dataset ? startLesson(+t.dataset.lesson) : endLesson();
});
