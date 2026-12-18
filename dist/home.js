// Homepage (v4): hero demo loop, output tabs, role and privacy switchers. Workspace logic lives in app.js.
{
  const demo = document.getElementById('hdemo'), bars = document.getElementById('hbars');
  const time = document.getElementById('htime'), play = document.getElementById('hplay'), ico = document.getElementById('hico');
  const chips = [...demo.querySelectorAll('.chips button')], words = [...document.querySelectorAll('#swap span')];
  const N = 60, LEN = 26, LOOP = 13000; // 26 s sample shown in a 13 s loop
  const cues = [3, 10, 19];
  bars.innerHTML = Array.from({length: N}, (_, i) => `<i style="height:${18 + Math.round(70 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .45)))}%"></i>`).join('')
    + cues.map(c => `<span class="mk" style="left:${c / LEN * 100}%"></span>`).join('');
  const bi = [...bars.querySelectorAll('i')], mk = [...bars.querySelectorAll('.mk')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let cur = 0, t0 = performance.now(), off = 0, running = !reduce.matches, raf = 0, stage = -1;

  const fmt = s => `0:${String(Math.floor(s)).padStart(2, '0')}`;
  // stage from the sample second: 0 pointing, 1 speaking, 2 listed, 3 patched
  const stageAt = s => s < 15 ? 0 : s < 19.5 ? 1 : s < 22 ? 2 : 3;
  function draw(s) {
    cur = s;
    const st = stageAt(s);
    bi.forEach((b, i) => b.classList.toggle('p', i / N <= s / LEN));
    mk.forEach((m, i) => m.classList.toggle('on', s >= cues[i]));
    time.textContent = `${fmt(s)} / 0:${LEN}`;
    if (st === stage) return;
    stage = st;
    demo.className = `demo s${st}` + (running ? ' playing' : '');
    chips.forEach(c => c.setAttribute('aria-pressed', String(+c.dataset.s === st)));
    const w = st === 3 ? 2 : st === 2 ? 1 : 0;
    words.forEach((x, i) => x.classList.toggle('on', i === w));
  }
  function tick(now) {
    const s = ((now - t0 + off) % LOOP) / LOOP * LEN;
    draw(s);
    if (running) raf = requestAnimationFrame(tick);
  }
  function setRun(on) {
    running = on;
    cancelAnimationFrame(raf);
    play.setAttribute('aria-label', on ? 'Pause demo' : 'Play demo');
    ico.innerHTML = on ? '<path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor"/>' : '<path d="M4 2l10 6-10 6z" fill="currentColor"/>';
    demo.classList.toggle('playing', on);
    if (on) { t0 = performance.now(); raf = requestAnimationFrame(tick); }
  }
  play.addEventListener('click', () => {
    if (!running) { off = cur * LOOP / LEN; }
    setRun(!running);
  });
  const jump = s => { stage = -1; draw(s); off = s * LOOP / LEN; if (running) t0 = performance.now(); };
  chips.forEach(c => c.addEventListener('click', () => { setRun(false); jump([0, 17, 20.5, 26][c.dataset.s] - .001); }));
  reduce.addEventListener('change', e => setRun(!e.matches));
  if (running) setRun(true); else { setRun(false); jump(LEN - .001); }

  // tabs with arrow keys
  const tabs = [...document.querySelectorAll('.v4 [role=tab]')];
  const show = t => tabs.forEach(x => {
    const on = x === t;
    x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
    document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', e => {
      const d = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[e.key];
      if (!d) return;
      e.preventDefault();
      const n = tabs[(i + d + tabs.length) % tabs.length]; show(n); n.focus();
    });
  });

  // checklist ticks rewrite the Markdown
  const md = document.getElementById('hmd');
  const syncMd = () => { md.textContent = [...document.querySelectorAll('.chk')].map(r =>
    `- [${r.querySelector('input').checked ? 'x' : ' '}] ${r.querySelector('.ts').textContent} ${r.querySelector('label').textContent.replace(/[“”]/g, '"')}`).join('\n'); };
  document.querySelectorAll('.chk input').forEach(i => i.addEventListener('change', syncMd));

  document.querySelectorAll('.v4 .copy').forEach(b => b.addEventListener('click', async () => {
    const was = b.textContent;
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = 'Copied'; }
    catch { b.textContent = 'Select and copy'; }
    setTimeout(() => b.textContent = was, 1600);
  }));

  // roles
  const R = [
    {h: 'Check the build against the design, out loud', l: ['Point at the spacing, the label, the state that is off', 'Every note keeps the frame you pointed at', 'No redlines to draw'],
     q: '“This heading should be the same size as on the pricing page.”', o: '- [ ] 0:07 Match heading size to the pricing page'},
    {h: 'Turn a walkthrough into a list the team can ship', l: ['Review a staging build in the time it takes to use it', 'Hand off Markdown or a GitHub issue draft', 'Every request links back to its second'],
     q: '“After I pick Express, the total should change right away.”', o: '- [ ] 0:10 Make the total update when shipping changes'},
    {h: 'Get requests you can act on without rewatching', l: ['One line per request, with the frame', 'A patch for wording changes that match once', 'A local script opens the pull request, never merges'],
     q: '“This button should say Continue to payment.”', o: '- <button>Place order</button>\n+ <button>Continue to payment</button>'}
  ];
  const rb = [...document.querySelectorAll('#roles button')];
  const tick2 = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const setRole = i => {
    rb.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    document.getElementById('rh').textContent = R[i].h;
    document.getElementById('rl').innerHTML = R[i].l.map(x => `<li>${tick2}<span></span></li>`).join('');
    document.querySelectorAll('#rl span').forEach((s, j) => s.textContent = R[i].l[j]);
    document.getElementById('rq').textContent = R[i].q;
    const o = document.getElementById('ro'); o.textContent = R[i].o; o.style.whiteSpace = 'pre';
  };
  rb.forEach((b, i) => b.addEventListener('click', () => setRole(i)));
  setRole(0);

  // privacy modes
  const M = ['The clip stays in this tab. Add notes and export a checklist without uploading anything.',
    'The clip goes through Cueframe’s server to OpenAI for analysis. Cueframe asks for it to be deleted right after and does not keep a copy.'];
  const mb = [...document.querySelectorAll('#modes button')];
  const setMode = i => {
    mb.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    document.getElementById('md-t').textContent = M[i];
    ['n2', 'n3'].forEach(id => document.getElementById(id).classList.toggle('off', !i));
    ['l1', 'l2'].forEach(id => document.getElementById(id).classList.toggle('lit', !!i));
  };
  mb.forEach((b, i) => b.addEventListener('click', () => setMode(i)));
  setMode(0);
}

// Scroll reveal: each band's heading and cards rise in once, with a short stagger.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const groups = document.querySelectorAll('.v4 .band .head, .v4 .band .steps, .v4 .band .tabs, .v4 .band .roles-wrap, .v4 .band table, .v4 .band .flow, .v4 .band details');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
  }), { rootMargin: '0px 0px -10% 0px' });
  groups.forEach(g => {
    // Stagger direct children of grids; everything else reveals as one block.
    const kids = g.matches('.steps') ? [...g.children] : [g];
    kids.forEach((k, i) => { k.classList.add('rv'); k.style.setProperty('--d', Math.min(i, 4) * 60 + 'ms'); io.observe(k); });
  });
  document.documentElement.classList.add('v4-reveal');
})();
