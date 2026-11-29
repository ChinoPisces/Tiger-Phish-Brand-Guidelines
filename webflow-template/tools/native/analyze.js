(data) => {
  const STATIC = new Set(data.static);
  const UNSAFE = /(^\s*--|!important|color-mix|\bcontainer|^\s*inset\s*:|var\(--arrival|env\(|mask|clip-path|anchor|text-wrap|view-transition|scroll-timeline|animation-timeline)/i;
  const ALLOW = /^(display|position|top|right|bottom|left|z-index|width|height|min-width|min-height|max-width|max-height|aspect-ratio|margin-(top|right|bottom|left)|padding-(top|right|bottom|left)|border-(top|right|bottom|left)-(width|style|color)|border-(top|bottom)-(left|right)-radius|overflow-[xy]|opacity|visibility|pointer-events|cursor|transform|color|background-color|background-image|background-size|background-repeat|background-position-[xy]|font-(family|size|weight|style)|line-height|letter-spacing|text-align|text-transform|text-decoration-(line|color|style)|white-space|overflow-wrap|word-break|flex-(direction|wrap|grow|shrink|basis)|align-(items|self|content)|justify-(content|items|self)|order|row-gap|column-gap|grid-template-(columns|rows)|grid-(column|row)-(start|end)|grid-auto-flow|object-fit|object-position|box-shadow|list-style-type)$/;
  // --- specificity
  function spec(sel) {
    let s = sel.replace(/:where\([^()]*(\([^()]*\))*[^()]*\)/g, '');
    let a = 0, b = 0, c = 0;
    s = s.replace(/:(?:not|is|has|matches)\(([^()]*(?:\([^()]*\))*[^()]*)\)/g, (m, inner) => {
      const best = inner.split(',').map(x => spec(x.trim())).sort((p, q) => q[0]-p[0] || q[1]-p[1] || q[2]-p[2])[0] || [0,0,0];
      a += best[0]; b += best[1]; c += best[2]; return ' ';
    });
    a += (s.match(/#[\w-]+/g) || []).length;
    b += (s.match(/\.[\w-]+/g) || []).length + (s.match(/\[[^\]]*\]/g) || []).length + (s.match(/(^|[^:]):(?!:)[\w-]+(\([^)]*\))?/g) || []).length;
    c += (s.match(/::[\w-]+/g) || []).length + (s.replace(/\[[^\]]*\]/g,'').replace(/[#.:][\w-]+(\([^)]*\))?/g,' ').match(/(^|[\s>+~(])([a-z][\w-]*)/gi) || []).length;
    return [a, b, c];
  }
  const cmpSpec = (p, q) => p[0]-q[0] || p[1]-q[1] || p[2]-q[2];
  // --- broaden a selector for "could ever match" (states, attributes, pseudo-classes removed)
  function broaden(sel) {
    let s = sel.replace(/::?(before|after|placeholder|marker|selection|-webkit-[\w-]+|first-line|first-letter|backdrop)\b(\([^)]*\))?/g, '');
    s = s.replace(/:(?:not|is|where|has|nth-[\w-]+|hover|focus|focus-visible|focus-within|active|visited|checked|disabled|first-child|last-child|only-child|first-of-type|last-of-type|empty|root|target|link|any-link)(\((?:[^()]|\([^()]*\))*\))?/g, '');
    s = s.replace(/\[[^\]]*\]/g, '');
    s = s.replace(/\.([\w-]+)/g, (m, c) => STATIC.has(c) ? m : '');
    s = s.replace(/(^|[\s>+~])(?=[\s>+~]|$)/g, '$1*');
    return s.trim() || '*';
  }
  const hasPseudoEl = sel => /::?(before|after|placeholder|marker|selection|-webkit-|first-line|first-letter|backdrop)/.test(sel);
  const isStateful = sel => /\[|:(?!:)/.test(sel.replace(/::?(before|after)/g,'')) || [...sel.matchAll(/\.([\w-]+)/g)].some(m => !STATIC.has(m[1]));
  // --- longhand expansion
  const probe = document.createElement('div');
  const longhands = d => { const [p, ...v] = d.split(':'); probe.style.cssText = ''; try { probe.style.setProperty(p.trim(), v.join(':').trim()); } catch (e) {} const out = []; for (let i = 0; i < probe.style.length; i++) out.push(probe.style[i]); return out.length ? out : [p.trim().toLowerCase()]; };
  const els = [...document.querySelectorAll('body *')].filter(e => !e.closest('[class*=brand-data],script,style'));
  const firstClass = e => (e.getAttribute('class') || '').trim().split(/\s+/)[0] || null;
  const byFirst = {}; els.forEach(e => { const f = firstClass(e); if (f) (byFirst[f] = byFirst[f] || []).push(e); });
  const safeMatches = (e, s) => { try { return e.matches(s); } catch (x) { return false; } };
  // --- all hosted declarations with their priority
  const H = data.hosted.filter(r => !r.raw);
  const recs = [];
  H.forEach((r, order) => r.sel.split(/,(?![^()]*\))/).forEach(sel => {
    sel = sel.trim(); const sp = spec(sel);
    r.decls.forEach((d, di) => recs.push({ rid: r.id, di, sel, sp, order, media: r.media, d, imp: /!important/.test(d), lh: longhands(d.replace(/!important/, '')), pe: hasPseudoEl(sel), b: broaden(sel) }));
  }));
  // --- candidates: top-level, no pseudo-element, non-stateful selector whose subject is a static first class that every one of its elements matches
  const cand = new Map();  // key rid:di -> {cls, rec}
  const ruleSelCount = {}; recs.forEach(x => { ruleSelCount[x.rid+':'+x.di] = (ruleSelCount[x.rid+':'+x.di] || 0) + 1; });
  const group = {}; recs.forEach(x => (group[x.rid+':'+x.di] = group[x.rid+':'+x.di] || []).push(x));
  for (const [key, xs] of Object.entries(group)) {
    if (xs.some(x => x.media || x.pe || x.imp || UNSAFE.test(x.d) || isStateful(x.sel))) continue;
    if (xs[0].lh.some(l => !ALLOW.test(l))) continue;   // only properties the Webflow Style panel stores as-is
    const subj = xs.map(x => { const m = x.sel.match(/\.([\w-]+)$/); return m && STATIC.has(m[1]) ? m[1] : null; });
    if (subj.some(s => !s)) continue;
    let ok = true;
    for (let i = 0; i < xs.length && ok; i++) {
      const cls = subj[i], E = byFirst[cls] || [];
      if (!E.length) { ok = false; break; }
      const matched = els.filter(e => safeMatches(e, xs[i].sel));
      if (matched.length !== E.length || matched.some(e => firstClass(e) !== cls)) ok = false;
    }
    if (ok) cand.set(key, { classes: subj, xs });
  }
  // --- conflict fixpoint
  let changed = true, rounds = 0;
  while (changed && rounds++ < 20) {
    changed = false;
    for (const [key, c] of [...cand]) {
      let conflict = false;
      for (let i = 0; i < c.xs.length && !conflict; i++) {
        const x = c.xs[i], E = byFirst[c.classes[i]];
        for (const y of recs) {
          if (y.rid === x.rid && y.di === x.di) continue;
          if (cand.has(y.rid+':'+y.di) && !y.media) continue;          // moves with us into native (merged by priority)
          if (y.imp || y.pe) continue;                                   // !important / pseudo boxes unaffected
          if (!y.lh.some(l => x.lh.includes(l))) continue;
          if (cmpSpec(y.sp, [0,1,0]) < 0) continue;                      // weaker than any class: still loses
          const yBeatsX = cmpSpec(y.sp, x.sp) > 0 || (cmpSpec(y.sp, x.sp) === 0 && y.order > x.order);
          if (yBeatsX) continue;                                         // still wins after the move: fine
          if (E.some(e => safeMatches(e, y.b))) { conflict = true; break; }
        }
      }
      if (conflict) { cand.delete(key); changed = true; }
    }
  }
  const moves = [...cand.entries()].map(([k, c]) => ({ rid: c.xs[0].rid, di: c.xs[0].di, decl: c.xs[0].d, classes: c.classes, spec: c.xs.map(x => x.sp), order: c.xs[0].order }));
  const totalDecls = recs.length;
  return { moves, totalHostedDecls: H.reduce((n, r) => n + r.decls.length, 0), movable: moves.length, rounds };
}
