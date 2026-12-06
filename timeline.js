/* Age timeline for specimen and site pages: plain SVG, no libraries. */
(function () {
  'use strict';
  var D = window.Drawers, h = D.h, NS = 'http://www.w3.org/2000/svg';
  var W = 780, X0 = 160, X1 = 755, LANE_PAD = 10, ROW = 24, AXIS_H = 46, PAD_PX = 12, EVENT_LABEL = 'Not the fossil’s age (modelled event or sub-sample reading)';

  function s(tag, attrs) {
    var el = document.createElementNS(NS, tag), k, i;
    if (attrs) for (k in attrs) { if (attrs[k] !== null && attrs[k] !== undefined) el.setAttribute(k, attrs[k]); }
    for (i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }
  function txt(x, y, str, cls, anchor) {
    var t = s('text', { x: x, y: y, class: cls || 'tl-t', 'text-anchor': anchor || 'start' });
    t.textContent = str;
    return t;
  }

  function reading(g) {
    var e = g.error_ka != null ? ' ± ' + g.error_ka : '';
    if (g.kind === 'point') return g.age_ka + e + ' ka';
    if (g.kind === 'atleast') return 'at least ' + g.low_ka + ' ka';
    if (g.kind === 'atmost') return 'at most ' + g.high_ka + ' ka';
    return g.low_ka + ' to ' + g.high_ka + ' ka' + (g.kind === 'band' ? ' (era-wide range)' : '');
  }
  function methodName(m) { return m ? String(m).replace(/_/g, ' ') : 'method not recorded'; }
  var USED_AS = { tip_date: 'used by the paper as a tip date in a Bayesian tree', calibration_prior: 'used by the paper as a calibration prior in a Bayesian tree', subsample_apparent_age: 'the youngest or oldest of several readings on small pieces of the fossil, not the fossil’s age' };
  function usedAs(g) { return g.used_as ? ', ' + (USED_AS[g.used_as] || g.used_as) : ''; }
  function inWork(g) { return g.srcs && g.srcs.length > 1 ? ' in this paper and its supplement' : ' in this paper'; }

  function paperLabel(sid, p, used) {
    var a = p && p.authors && p.authors[0], base;
    if (a && /[A-Za-z]/.test(a)) base = a.trim().split(/\s+/).pop();
    else if (p && (p.title_en || (p.title && !D.hasCJK(p.title)))) base = D.plain(p.title_en || p.title).slice(0, 18);
    else if (p && p.venue) base = p.venue + ' (not in English)';
    else base = sid;
    base += p && p.year ? ' ' + p.year : '';
    if (/_s\d+$/.test(sid)) base += ' (suppl.)';
    var label = base, n = 1;
    while (used[label] && used[label] !== sid) { n++; label = base + ' #' + n; }
    used[label] = sid;
    return label;
  }

  function axis(max) {
    var step = 1, i, m = [1, 2, 5];
    if (!(max > 0)) max = 100;
    for (i = 0; ; i++) {
      step = m[i % 3] * Math.pow(10, Math.floor(i / 3));
      if (max / step <= 10) break;
    }
    return { step: step, max: Math.ceil(max / step) * step };
  }

  function extent(g) {
    if (g.kind === 'point') { var e = g.error_ka || 0; return [g.age_ka - e, g.age_ka + e]; }
    if (g.kind === 'atleast') return [g.low_ka, g.low_ka];
    if (g.kind === 'atmost') return [g.high_ka, g.high_ka];
    return [g.low_ka, g.high_ka];
  }

  function cardFor(g, entity, meta, dby, recs) {
    var box = h('div');
    box.appendChild(h('p', { class: 'small', text: reading(g) + ', ' + methodName(g.method) + usedAs(g) + (g.n > 1 ? ', ' + g.n + ' identical readings' + inWork(g) : '') }));
    g.ids.forEach(function (id) {
      var r = recs[id], d = dby[id];
      if (r) { box.appendChild(D.recCard(r, entity.papers, meta)); return; }
      var tl = D.TRUST[d && d.trust_label] || [d && d.trust_label, ''];
      box.appendChild(h('div', { class: 'rec' },
        h('div', { class: 'val', text: d && d.raw_value ? D.plain(d.raw_value) : reading(g) }),
        h('div', { class: 'meta' }, h('span', { class: 'badge b-' + (d && d.trust_label || 'unresolved'), text: tl[0] || 'unresolved' }),
          D.paperLink(d && d.source_id || g.src, entity.papers[d && d.source_id || g.src], meta), h('span', { text: d && d.page != null ? 'p. ' + d.page : '' }))));
    });
    return box;
  }

  function draw(entity, meta, box, cardBox) {
    var all = D.showAll(), marks = (entity.timeline || []).filter(function (g) { return all || g.trusted === 1; });
    box.innerHTML = ''; cardBox.innerHTML = '';
    if (!(entity.dating || []).length) { box.appendChild(h('p', { text: 'No dates recorded here.' })); return; }
    if (!marks.length) { box.appendChild(h('p', { text: 'No trusted age readings to plot. Rejected and unresolved readings can be shown with the switch above.' })); return; }

    var recs = {}, dby = {}, i;
    (entity.records || []).forEach(function (r) { if (!recs[r.id]) recs[r.id] = r; });
    (entity.dating || []).forEach(function (d) { dby[d.record_id] = d; });

    var max = 0, methods = {};
    marks.forEach(function (g) { max = Math.max(max, extent(g)[1]); methods[g.method || 'unspecified'] = 1; });
    var ax = axis(max * 1.04);
    function X(v) { return X0 + (v / ax.max) * (X1 - X0); }

    var mlist = Object.keys(methods).sort(function (a, b) { return a === 'unspecified' ? 1 : b === 'unspecified' ? -1 : a < b ? -1 : 1; });
    var SHAPES = ['circle', 'diamond', 'triangle', 'square'];
    function mclass(m) { m = m || 'unspecified'; return m === 'unspecified' ? 'tl-m-unspec' : 'tl-m' + (mlist.indexOf(m) % 4); }
    function mshape(m) { m = m || 'unspecified'; return m === 'unspecified' ? 'square' : SHAPES[mlist.indexOf(m) % 3]; }

    var lanes = [], byLane = {}, used = {};
    marks.forEach(function (g) {
      var w = g.work || g.src, k = g.lane === 'event' ? '\u0000event' : w;
      if (!byLane[k]) { byLane[k] = { key: k, event: g.lane === 'event', src: w, supp: false, marks: [] }; lanes.push(byLane[k]); }
      byLane[k].marks.push(g);
      if ((g.srcs || [g.src]).some(function (x) { return x !== w; })) byLane[k].supp = true;
    });
    function yr(l) { var p = entity.papers[l.src]; return p && p.year ? p.year : 9999; }
    lanes.sort(function (a, b) { return a.event !== b.event ? (a.event ? 1 : -1) : yr(a) - yr(b) || (a.src < b.src ? -1 : 1); });

    var y = 6;
    lanes.forEach(function (l) {
      var subs = [];
      l.marks.forEach(function (g) {
        if (g.kind === 'band') { g._row = -1; return; }
        var ex = extent(g), a = X(ex[0]) - PAD_PX, b = X(ex[1]) + PAD_PX + (g.n > 1 ? 22 : 0) + (g.kind === 'atleast' || g.kind === 'atmost' ? 56 : 0), r;
        if (g.kind === 'atleast') b = X1;
        for (r = 0; r < subs.length && subs[r] > a; r++);
        subs[r] = b; g._row = r;
      });
      l.rows = Math.max(1, subs.length);
      l.y = y; l.h = l.rows * ROW + LANE_PAD * 2;
      y += l.h;
    });
    var H = y + AXIS_H;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'group', class: 'tl-svg',
      'aria-label': 'Timeline of age readings, thousands of years ago, older to the right' });

    for (i = 0; i <= ax.max; i += ax.step) {
      svg.appendChild(s('line', { x1: X(i), x2: X(i), y1: 0, y2: y, class: 'tl-grid' }));
      svg.appendChild(txt(X(i), y + 16, String(i), 'tl-t tl-tick', 'middle'));
    }
    svg.appendChild(s('line', { x1: X0, x2: X1, y1: y, y2: y, class: 'tl-axis' }));
    svg.appendChild(txt(X0, y + 36, '0 = today', 'tl-t tl-sub'));
    svg.appendChild(txt(X1, y + 36, 'thousands of years ago (ka), older →', 'tl-t tl-sub', 'end'));

    lanes.forEach(function (l) {
      var label, link;
      if (l.event) label = EVENT_LABEL; else label = paperLabel(l.src, entity.papers[l.src], used) + (l.supp ? ' + suppl.' : '');
      svg.appendChild(s('rect', { x: 0, y: l.y, width: W, height: l.h, class: 'tl-lane' + (l.event ? ' tl-event' : '') }));
      var lt = txt(6, l.y + l.h / 2 + 4, label, 'tl-t tl-lane-label');
      if (l.event) {
        var words = ['Not the fossil’s age', '(modelled event or', 'sub-sample reading)'];
        lt = s('text', { x: 6, y: l.y + l.h / 2 - 9, class: 'tl-t tl-lane-label' });
        words.forEach(function (w, n) { var sp = s('tspan', { x: 6, dy: n ? 12 : 0 }); sp.textContent = w; lt.appendChild(sp); });
        svg.appendChild(lt);
      } else if (D.hasPaper(meta, l.src)) {
        link = s('a', { href: 'paper.html?id=' + encodeURIComponent(l.src) }, lt);
        svg.appendChild(link);
      } else svg.appendChild(lt);

      l.marks.forEach(function (g) {
        var cy = g._row < 0 ? l.y + l.h / 2 : l.y + LANE_PAD + g._row * ROW + ROW / 2, mc = mclass(g.method), ex = extent(g);
        var grp = s('g', { class: 'tl-mark ' + mc + (g.trusted === 1 ? '' : ' tl-untrusted'), tabindex: 0, role: 'button' });
        var who = l.event ? (paperLabel(g.src, entity.papers[g.src], used) + ', ') : '', kindWord = { point: 'age', range: 'age range', band: 'era-wide range', atleast: 'minimum age', atmost: 'maximum age' }[g.kind];
        var desc = who + kindWord + ' ' + reading(g) + ', ' + methodName(g.method) + usedAs(g) + (g.n > 1 ? ', ' + g.n + ' identical readings' + inWork(g) : '') + ', ' +
          (g.trusted === 1 ? 'trusted' : 'not trusted') + '. Press Enter to show the quote.';
        grp.setAttribute('aria-label', desc);
        grp.appendChild(s('title', null, document.createTextNode(desc.replace(/ Press Enter.*$/, ''))));
        var hit;
        if (g.kind === 'band') {
          hit = s('rect', { x: X(g.low_ka), y: l.y + 3, width: Math.max(2, X(g.high_ka) - X(g.low_ka)), height: l.h - 6, class: 'tl-band tl-hit' });
          grp.appendChild(hit);
          grp.appendChild(txt(X(g.low_ka) + 4, l.y + 11, 'era ' + g.low_ka + '–' + g.high_ka, 'tl-t tl-bandlabel'));
        } else if (g.kind === 'point') {
          if (g.error_ka) {
            grp.appendChild(s('line', { x1: X(g.age_ka - g.error_ka), x2: X(g.age_ka + g.error_ka), y1: cy, y2: cy, class: 'tl-err' }));
            grp.appendChild(s('line', { x1: X(g.age_ka - g.error_ka), x2: X(g.age_ka - g.error_ka), y1: cy - 4, y2: cy + 4, class: 'tl-err' }));
            grp.appendChild(s('line', { x1: X(g.age_ka + g.error_ka), x2: X(g.age_ka + g.error_ka), y1: cy - 4, y2: cy + 4, class: 'tl-err' }));
          }
          var cx = X(g.age_ka), sh = mshape(g.method), r = 5.5, shape;
          if (sh === 'circle') shape = s('circle', { cx: cx, cy: cy, r: r });
          else if (sh === 'diamond') shape = s('path', { d: 'M' + cx + ' ' + (cy - 7) + 'L' + (cx + 7) + ' ' + cy + 'L' + cx + ' ' + (cy + 7) + 'L' + (cx - 7) + ' ' + cy + 'Z' });
          else if (sh === 'triangle') shape = s('path', { d: 'M' + cx + ' ' + (cy - 7) + 'L' + (cx + 7) + ' ' + (cy + 5) + 'L' + (cx - 7) + ' ' + (cy + 5) + 'Z' });
          else shape = s('rect', { x: cx - 5, y: cy - 5, width: 10, height: 10 });
          shape.setAttribute('class', 'tl-shape');
          hit = s('rect', { x: X(ex[0]) - 8, y: cy - 11, width: X(ex[1]) - X(ex[0]) + 16, height: 22, class: 'tl-hit' });
          grp.appendChild(hit); grp.appendChild(shape);
          if (g.n > 1) grp.appendChild(txt(X(ex[1]) + 9, cy + 4, '×' + g.n, 'tl-t tl-count'));
        } else if (g.kind === 'range') {
          hit = s('rect', { x: X(g.low_ka), y: cy - 4, width: Math.max(3, X(g.high_ka) - X(g.low_ka)), height: 8, rx: 2, class: 'tl-shape tl-bar' });
          grp.appendChild(s('rect', { x: X(g.low_ka) - 4, y: cy - 11, width: Math.max(3, X(g.high_ka) - X(g.low_ka)) + 8, height: 22, class: 'tl-hit' }));
          grp.appendChild(hit);
          if (g.n > 1) grp.appendChild(txt(X(g.high_ka) + 9, cy + 4, '×' + g.n, 'tl-t tl-count'));
        } else {
          var older = g.kind === 'atleast', x = X(older ? g.low_ka : g.high_ka), xe = older ? X1 - 2 : X0 + 2, dir = older ? 1 : -1;
          if (older) xe = Math.min(xe, x + 48); else xe = Math.max(xe, x - 48);
          grp.appendChild(s('rect', { x: Math.min(x, xe) - 6, y: cy - 11, width: Math.abs(xe - x) + 12, height: 22, class: 'tl-hit' }));
          grp.appendChild(s('line', { x1: x, x2: xe, y1: cy, y2: cy, class: 'tl-shape tl-arrow' }));
          grp.appendChild(s('line', { x1: x, x2: x, y1: cy - 5, y2: cy + 5, class: 'tl-shape tl-arrow' }));
          grp.appendChild(s('path', { d: 'M' + xe + ' ' + cy + 'L' + (xe - 7 * dir) + ' ' + (cy - 5) + 'L' + (xe - 7 * dir) + ' ' + (cy + 5) + 'Z', class: 'tl-shape' }));
          grp.appendChild(txt(older ? Math.min(xe, X1 - 2) - 10 : xe + 10, cy - 7, older ? 'at least' : 'at most', 'tl-t tl-bandlabel', older ? 'end' : 'start'));
          if (g.n > 1) grp.appendChild(txt(older ? xe + 6 : xe - 6, cy + 4, '×' + g.n, 'tl-t tl-count', older ? 'start' : 'end'));
        }
        function show() {
          cardBox.innerHTML = '';
          cardBox.appendChild(cardFor(g, entity, meta, dby, recs));
          Array.prototype.forEach.call(svg.querySelectorAll('.tl-sel'), function (n) { n.setAttribute('class', n.getAttribute('class').replace(' tl-sel', '')); });
          grp.setAttribute('class', grp.getAttribute('class') + ' tl-sel');
        }
        grp.addEventListener('click', show);
        grp.addEventListener('focus', show);
        grp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
        svg.appendChild(grp);
      });
    });

    box.appendChild(h('div', { class: 'tl-scroll', tabindex: 0, role: 'region', 'aria-label': 'Age timeline (scrolls sideways on narrow screens)' }, svg));
    var leg = h('ul', { class: 'tl-legend small' });
    mlist.forEach(function (m) {
      var sv = s('svg', { width: 18, height: 16, viewBox: '0 0 18 16', 'aria-hidden': 'true', class: mclass(m) }), sh = mshape(m), c = 9, cy2 = 8, shp;
      if (sh === 'circle') shp = s('circle', { cx: c, cy: cy2, r: 5.5 });
      else if (sh === 'diamond') shp = s('path', { d: 'M9 1L16 8L9 15L2 8Z' });
      else if (sh === 'triangle') shp = s('path', { d: 'M9 1L16 13L2 13Z' });
      else shp = s('rect', { x: 4, y: 3, width: 10, height: 10 });
      shp.setAttribute('class', 'tl-shape'); sv.appendChild(shp);
      leg.appendChild(h('li', null, sv, ' ' + (m === 'unspecified' ? 'method not stated' : methodName(m))));
    });
    box.appendChild(leg);
    cardBox.appendChild(h('p', { class: 'small muted', text: 'Select or tab to a marker to see the quote it came from.' }));
  }

  D.timeline = draw;
})();
