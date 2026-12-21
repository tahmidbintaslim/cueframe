'use strict';
{
  // Make direct links to the collapsed examples work on first load and in-page.
  const openSection = () => {
    const el = document.getElementById(location.hash.slice(1));
    if (el?.matches('.questions details')) el.open = true;
  };
  openSection();
  window.addEventListener('hashchange', openSection);

  // tabs with arrow keys
  const tabs = [...document.querySelectorAll('.questions [role=tab]')];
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

  document.querySelectorAll('.questions .copy').forEach(b => b.addEventListener('click', async () => {
    const was = b.textContent;
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = 'Copied'; }
    catch { b.textContent = 'Select and copy'; }
    setTimeout(() => b.textContent = was, 1600);
  }));

}
