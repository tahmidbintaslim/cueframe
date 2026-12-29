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

  const story = document.getElementById('story');
  // Every bar of the sample recording, drawn twice so the played part can be uncovered.
  const bars = sampleWave.map((h, x) => `M${x + .5} ${(30 - h) / 2}v${h}`).join('');
  document.querySelectorAll('.story-wave').forEach(el => {
    const svg = `<svg viewBox="0 0 ${sampleWave.length} 30" preserveAspectRatio="none"><path d="${bars}"/></svg>`;
    el.innerHTML = svg + `<div>${svg}</div>`;
  });
  document.getElementById('recordEnd').addEventListener('click', () => document.getElementById('record').click());

  const clamp = n => Math.min(1, Math.max(0, n));
  const start = document.getElementById('start');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm) {
    const lines = [
      [.2, 'I’m buying these headphones for a birthday.'],
      [3.2, 'Show me when they’ll arrive.'],
      [5.45, 'Dates make it easier to decide if Express is worth it.'],
      [10.2, 'When I pick Express, add the $12 to my total right here.'],
      [14.9, 'I want to see what I’ll pay before I enter my card details.'],
      [19.2, 'Change this button to “Continue to payment”.'],
      [22.45, 'That way, I know I’m not placing the order yet.']
    ].map(([at, text], i, all) => ({at, end: all[i + 1]?.[0] ?? 25.9, words: text.split(' ')}));
    // Each note lands as its request is finished.
    const lands = [5.2, 14, 21.6];
    const video = story.querySelector('video');
    const words = story.querySelector('.story-words');
    const notes = [...story.querySelectorAll('.story-file li')];
    const steps = [...story.querySelectorAll('.story-head li')];
    const pinned = innerHeight >= 600;
    const bar = document.querySelector('.site-header').offsetHeight;
    let shown = 0, frame = 0, line, time = 0;

    const seek = () => {
      if (video.readyState && !video.seeking && Math.abs(video.currentTime - time) > .04) video.currentTime = time;
    };
    // The page can scroll faster than a frame can be decoded, so catch up after each seek.
    video.addEventListener('seeked', seek);
    video.addEventListener('loadedmetadata', seek);

    const draw = () => {
      frame = 0;
      const end = start.getBoundingClientRect();
      start.style.setProperty('--play', clamp((innerHeight - end.top) / (end.height + innerHeight * .25)));
      const box = story.getBoundingClientRect();
      if (!pinned || !box.height) return;
      const target = clamp((bar - box.top) / (box.height - innerHeight + bar));
      shown += (target - shown) * .2;
      if (Math.abs(target - shown) < .0005) shown = target;
      else frame = requestAnimationFrame(draw);
      time = clamp(shown / .77) * 25.8;
      seek();
      story.style.setProperty('--play', time / 26);
      story.style.setProperty('--wrap', clamp((shown - .79) / .08));
      const now = lines.findLast(l => time >= l.at) || lines[0];
      if (now !== line) {
        line = now;
        words.replaceChildren(...now.words.flatMap(w => {
          const s = document.createElement('span'); s.textContent = w; return [s, ' '];
        }));
      }
      const heard = (time - now.at) / (now.end - now.at) * now.words.length * 1.25;
      [...words.children].forEach((s, i) => s.classList.toggle('heard', i < heard));
      notes.forEach((n, i) => n.classList.toggle('in', time >= lands[i]));
      const step = shown > .79 ? 2 : time >= lands[0] ? 1 : 0;
      steps.forEach((s, i) => s.classList.toggle('now', i === step));
    };
    const queue = () => { frame ||= requestAnimationFrame(draw); };
    if (pinned) {
      story.classList.add('pinned');
      new IntersectionObserver(([e], io) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        video.preload = 'auto';
        video.src = '/story.mp4';
      }, {rootMargin: '600px'}).observe(story);
    }
    addEventListener('scroll', queue, {passive: true});
    addEventListener('resize', queue);
    queue();
  }
}
