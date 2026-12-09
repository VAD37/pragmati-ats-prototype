// probe.js: measures how much work one task costs a real user in the browser.
// Used by the `checker` agent for GATES U3 to U7. walk.mjs loads it into every
// page of a headless Chromium run. It can also be pasted into a real Chrome by hand,
// after every page load. State lives in sessionStorage, so counts survive page
// changes inside the same tab.
//
//   ux.start('step 2 bank recruiter')  begin a task (clears old counts)
//   ux.report()                        the numbers for the task so far
//   ux.layout()                        where every visible control sits now
//   ux.stop()                          end the task, return the report, clear state
//
// It changes one thing in the product: window.alert/confirm/prompt are counted and
// answered (confirm returns true) so a native dialog cannot freeze the browser tools.
// Any count above 0 is a finding.
(() => {
  if (window.ux && window.ux.__on) return 'ux probe already on';
  const KEY = '__uxProbe';
  const LONG_JUMP = 600; // px between two clicks in a row
  const DEAD_MS = 1000;  // no visible change within this time = dead click
  const now = () => Date.now();
  const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
  const save = (s) => sessionStorage.setItem(KEY, JSON.stringify(s));
  const fresh = (task) => ({
    task, start: now(), clicks: [], keys: 0, scrollPx: 0, scrollGestures: 0,
    pages: [], backForward: 0, shifts: {}, shiftUnderPointer: 0, pointerMoves: [],
    dialogs: [], newTabs: 0, viewport: `${innerWidth}x${innerHeight}`,
  });
  let s = load();
  const here = () => location.pathname + location.search;
  if (s) {
    s.pages.push({ url: here(), t: now() - s.start });
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'back_forward') s.backForward++;
    save(s);
  }
  const live = () => s && s.task;
  const label = (el) => {
    if (!el || !el.closest) return '';
    const c = el.closest('button,a,input,select,textarea,label,[role],[onclick],[tabindex]') || el;
    // Fields are named by their label, never by what was typed in them.
    const field = /^(INPUT|TEXTAREA|SELECT)$/.test(c.tagName);
    const name = c.getAttribute('aria-label')
      || (field ? (c.labels?.[0]?.innerText || c.placeholder || c.name) : (c.innerText || c.value))
      || c.title || c.name || '';
    return `${c.tagName.toLowerCase()}:${String(name).trim().replace(/\s+/g, ' ').slice(0, 40)}`;
  };

  // Layout shifts, per page. Shifts right after the user's own input do not count.
  // Shifts before ux.start() on the first page are kept and added at start.
  let recentShiftAt = 0; let pageShift = 0;
  // Which element moved: kept in memory for the last shifts; a click that lands within 500 ms
  // of one copies them into s.pointerMoves (what moved, where from and to, which screen, how long
  // after the last click or navigation).
  let lastActionAt = performance.timeOrigin;
  /** @type {any[]} */
  const recentMoves = [];
  const rect = (/** @type {any} */ r) => r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null;
  const describe = (/** @type {any} */ n) => {
    const el = n && n.nodeType === 1 ? n : n && n.parentElement;
    if (!el) return { tag: '(removed)', id: '', classes: '', testid: '', text: '' };
    return { tag: el.tagName.toLowerCase(), id: el.id || '', classes: String(el.getAttribute('class') || '').trim().slice(0, 80),
      testid: el.getAttribute('data-testid') || '', text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) };
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = /** @type {any} */ (entry);
        if (e.hadRecentInput) continue;
        pageShift += e.value; recentShiftAt = now();
        const when = performance.timeOrigin + e.startTime;
        const srcs = (e.sources && e.sources.length ? [...e.sources] : [null]);
        for (const src of srcs) {
          recentMoves.push({ at: now(), value: +e.value.toFixed(4), screen: location.pathname,
            ...(src ? describe(src.node) : { tag: '(unknown)', id: '', classes: '', testid: '', text: '' }),
            before: src ? rect(src.previousRect) : null, after: src ? rect(src.currentRect) : null,
            msSinceAction: Math.max(0, Math.round(when - lastActionAt)) });
        }
        if (recentMoves.length > 30) recentMoves.splice(0, recentMoves.length - 30);
        if (live()) s.shifts[here()] = (s.shifts[here()] || 0) + e.value;
      }
      if (live()) save(s);
    }).observe({ type: 'layout-shift', buffered: true });
  } catch { /* browser without layout-shift support: shifts stay empty */ }

  // Dead clicks: nothing in the page changed, no page change followed, and focus did not
  // land in a field. A button taking focus is not a visible change.
  let mutatedAt = 0;
  addEventListener('hashchange', () => { mutatedAt = now(); });
  const editable = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  new MutationObserver(() => { mutatedAt = now(); })
    .observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  let pending = null;
  addEventListener('pagehide', () => { if (pending) { pending.c.dead = false; pending = null; save(s); } });

  // Decide whether the last click changed anything: after DEAD_MS, or as soon as the
  // next click comes, whichever is first.
  const settle = () => {
    if (!pending) return;
    pending.c.dead = !(mutatedAt >= pending.at || editable(document.activeElement));
    pending = null; save(s);
  };
  addEventListener('click', (ev) => {
    if (!live()) return;
    settle();
    const prev = s.clicks[s.clicks.length - 1];
    const jump = prev ? Math.round(Math.hypot(ev.clientX - prev.x, ev.clientY - prev.y)) : 0;
    const c = { t: now() - s.start, x: ev.clientX, y: ev.clientY, jump, on: label(ev.target), page: here(),
      movedJustBefore: now() - recentShiftAt < 500, dead: null };
    if (c.movedJustBefore) {
      s.shiftUnderPointer++;
      const hit = recentMoves.filter((m) => now() - m.at < 500);
      s.pointerMoves = s.pointerMoves || [];
      for (const m of hit.length ? hit : [{ tag: '(not recorded)', screen: here() }]) s.pointerMoves.push({ ...m, click: c.on, clickAtMs: c.t, screen: m.screen });
    }
    lastActionAt = now();
    if (ev.target.closest && ev.target.closest('a[target=_blank]')) s.newTabs++;
    s.clicks.push(c); save(s);
    if (editable(ev.target) || editable(document.activeElement)) { c.dead = false; save(s); return; }
    pending = { c, at: now() };
    const mine = pending;
    setTimeout(() => { if (pending === mine) settle(); }, DEAD_MS);
  }, true);

  addEventListener('keydown', (ev) => {
    if (!live() || ['Shift', 'Control', 'Alt', 'Meta'].includes(ev.key)) return;
    s.keys++; save(s);
  }, true);

  const lastTop = new WeakMap(); let lastScrollAt = 0;
  addEventListener('scroll', (ev) => {
    if (!live()) return;
    const el = ev.target === document ? document.scrollingElement : ev.target;
    const top = el.scrollTop; const before = lastTop.has(el) ? lastTop.get(el) : top;
    s.scrollPx += Math.abs(top - before); lastTop.set(el, top);
    if (now() - lastScrollAt > 300) s.scrollGestures++;
    lastScrollAt = now(); save(s);
  }, true);

  // Screen changes inside a single-page app count as page loads too.
  const routed = () => { lastActionAt = now(); if (live() && s.pages[s.pages.length - 1].url !== here()) { s.pages.push({ url: here(), t: now() - s.start }); save(s); } };
  for (const fn of ['pushState', 'replaceState']) {
    const orig = history[fn];
    history[fn] = function (...a) { const r = orig.apply(this, a); routed(); return r; };
  }
  addEventListener('popstate', () => { if (live()) { s.backForward++; save(s); } routed(); });

  const origOpen = window.open;
  window.open = function (...a) { if (live()) { s.newTabs++; save(s); } return origOpen.apply(this, a); };
  for (const kind of ['alert', 'confirm', 'prompt']) {
    window[kind] = (msg) => {
      if (live()) { s.dialogs.push({ kind, msg: String(msg).slice(0, 80), page: here() }); save(s); }
      return kind === 'confirm' ? true : kind === 'prompt' ? '' : undefined;
    };
  }

  const report = () => {
    if (!s) return 'no task: call ux.start(name) first';
    const shiftVals = Object.values(s.shifts);
    const urls = s.pages.map((p) => p.url);
    return {
      task: s.task, seconds: Math.round((now() - s.start) / 1000), viewport: s.viewport,
      clicks: s.clicks.length, keys: s.keys,
      deadClicks: s.clicks.filter((c) => c.dead).length,
      pointerTravelPx: s.clicks.reduce((a, c) => a + c.jump, 0),
      longJumps: s.clicks.filter((c) => c.jump > LONG_JUMP).length,
      scrollGestures: s.scrollGestures, scrollPx: Math.round(s.scrollPx),
      pageLoads: urls.length, screens: new Set(urls).size, backForward: s.backForward,
      worstLayoutShift: shiftVals.length ? +Math.max(...shiftVals).toFixed(3) : 0,
      shiftUnderPointer: s.shiftUnderPointer, pointerMoves: s.pointerMoves || [], nativeDialogs: s.dialogs.length, newTabs: s.newTabs,
      clickLog: s.clicks.map((c) => `${c.t}ms ${c.on} (${c.x},${c.y}) jump ${c.jump}${c.dead ? ' DEAD' : ''}${c.movedJustBefore ? ' MOVED' : ''}`),
      dialogs: s.dialogs,
    };
  };

  window.ux = {
    __on: true,
    start(task) { s = fresh(task); s.pages.push({ url: here(), t: 0 }); if (pageShift) s.shifts[here()] = pageShift; save(s); return `started: ${task}`; },
    report,
    stop() { const r = report(); sessionStorage.removeItem(KEY); s = null; return r; },
    layout() {
      const out = [];
      for (const el of document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=tab],[role=link]')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        out.push({ on: label(el), x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height),
          belowFold: r.top + scrollY + r.height > innerHeight });
      }
      return { page: here(), viewport: `${innerWidth}x${innerHeight}`, controls: out };
    },
  };
  return s ? `ux probe on, task: ${s.task}` : 'ux probe on, no task yet';
})();
