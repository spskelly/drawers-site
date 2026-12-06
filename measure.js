/* One measurement, many specimens, side by side: plain SVG, no libraries. */
(function () {
  'use strict';
  var D = window.Drawers, h = D.h, NS = 'http://www.w3.org/2000/svg';
  var W = 820, X0 = 300, X1 = 798, ROW = 22, PAD_V = 8, MIN_H = 46, PAD_PX = 12, AXIS_H = 50;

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
  function num(x) { return String(Math.round(x * 1000) / 1000); }
  function mid(g) { return g.kind === 'point' ? g.v : (g.low + g.high) / 2; }
  function ext(g) { return g.kind === 'point' ? [g.v - (g.err || 0), g.v + (g.err || 0)] : [g.low, g.high]; }
  function median(xs) {
    xs = xs.slice().sort(function (a, b) { return a - b; });
    if (!xs.length) return null;
    var m = Math.floor(xs.length / 2);
    return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
  }
  function reading(g, unit) {
    var t = g.kind === 'point' ? num(g.v) + (g.err ? ' ± ' + num(g.err) : '') : num(g.low) + ' to ' + num(g.high);
    t += ' ' + unit;
    if (g.mean) t += ' (mean' + (g.sample_n ? ' of ' + g.sample_n : '') + ')';
    return t;
  }
  function calls(r, hlTaxa, max) {
    var names = Object.keys(r.calls || {});
    names.sort(function (a, b) {
      var ha = hlTaxa.indexOf(a) >= 0, hb = hlTaxa.indexOf(b) >= 0;
      if (ha !== hb) return ha ? -1 : 1;
      return r.calls[b].papers - r.calls[a].papers || (a < b ? -1 : 1);
    });
    var parts = names.map(function (n) {
      var c = r.calls[n];
      return n + ' ' + c.papers + (c.tentative ? ' (' + c.tentative + ' tentative)' : '');
    });
    if (!parts.length) return { short: 'no paper assigns it a taxon', full: 'No paper in the export assigns this specimen to a taxon.' };
    var shown = parts.slice(0, max).join(', ');
    if (parts.length > max) shown += ', +' + (parts.length - max) + ' more';
    return { short: shown, full: 'Papers assigning it to: ' + parts.join(', ') };
  }
  function whoSaid(src, p) {
    var a = p && p.authors && p.authors[0], base;
    if (a && /[A-Za-z]/.test(a)) base = a.trim().split(/\s+/).pop();
    else if (p && (p.title_en || (p.title && !D.hasCJK(p.title)))) {
      base = D.plain(p.title_en || p.title);
      if (base.length > 40) base = base.slice(0, 40) + '...';
    } else if (p && p.venue) base = p.venue + ' (not in English)';
    else base = src;
    if (p && p.year) base += ' ' + p.year;
    if (/_s\d+$/.test(src)) base += ' (suppl.)';
    return base;
  }
  function ticks(lo, hi) {
    var span = (hi - lo) || Math.abs(hi) || 1, pad = span * 0.04;
    lo -= pad; hi += pad;
    var raw = (hi - lo) / 8, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), step = mag, c = [1, 2, 5, 10], i;
    for (i = 0; i < c.length; i++) { step = c[i] * mag; if (step >= raw) break; }
    var a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, out = [], v;
    for (v = a; v <= b + step / 1000; v += step) out.push(Math.round(v / step) * step);
    return { min: a, max: b, step: step, list: out, digits: step < 1 ? Math.min(3, Math.ceil(-Math.log(step) / Math.LN10 - 1e-9)) : 0 };
  }
  function cardFor(f, meta, r, g) {
    var box = h('div'), unit = f.column.unit;
    var head = h('p', { class: 'small' }, h('strong', { text: r.label }), ': ' + reading(g, unit) +
      (g.n > 1 ? ', ' + g.n + ' identical readings in this paper' : '') + (g.trusted === 1 ? '' : ', not trusted') + '. ',
      h('span', { class: 'muted', text: calls(r, f.highlight_taxa, 99).full }));
    box.appendChild(head);
    g.ids.forEach(function (id) {
      var rec = f.records[id];
      if (rec) box.appendChild(D.recCard(rec, f.papers, meta));
    });
    return box;
  }
  function draw(f, meta, box, cardBox, vis) {
    box.innerHTML = ''; cardBox.innerHTML = '';
    var unit = f.column.unit;
    var rows = f.rows.map(function (r) {
      var m = r.marks.filter(function (g) { return vis(g.trusted); });
      return { r: r, marks: m, med: median(m.map(mid)) };
    }).filter(function (x) { return x.marks.length; });
    if (!f.rows.length) { box.appendChild(h('p', { text: 'No specimen has a plottable reading of this measurement.' })); return; }
    if (!rows.length) { box.appendChild(h('p', { text: 'No trusted readings to plot. Rejected and unresolved ones can be shown with the switch above.' })); return; }
    rows.sort(function (a, b) { return a.med - b.med || (a.r.label < b.r.label ? -1 : a.r.label > b.r.label ? 1 : 0); });

    var lo = Infinity, hi = -Infinity;
    rows.forEach(function (x) { x.marks.forEach(function (g) { var e = ext(g); lo = Math.min(lo, e[0]); hi = Math.max(hi, e[1]); }); });
    var ax = ticks(lo, hi);
    function X(v) { return X0 + ((v - ax.min) / (ax.max - ax.min)) * (X1 - X0); }

    var y = 4;
    rows.forEach(function (x) {
      var subs = [];
      x.marks.forEach(function (g) {
        var e = ext(g), a = X(e[0]) - PAD_PX, b = X(e[1]) + PAD_PX + (g.n > 1 ? 22 : 0), k;
        for (k = 0; k < subs.length && subs[k] > a; k++);
        subs[k] = b; g._row = k;
      });
      x.rows = Math.max(1, subs.length);
      x.y = y; x.h = Math.max(MIN_H, x.rows * ROW + PAD_V * 2);
      y += x.h;
    });
    var H = y + AXIS_H;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'group', class: 'tl-svg',
      'aria-label': 'Chart of ' + f.column.name + ' in ' + unit + ', one row per specimen' });

    ax.list.forEach(function (v) {
      svg.appendChild(s('line', { x1: X(v), x2: X(v), y1: 0, y2: y, class: 'tl-grid' }));
      svg.appendChild(txt(X(v), y + 16, v.toFixed(ax.digits), 'tl-t tl-tick', 'middle'));
    });
    svg.appendChild(s('line', { x1: X0, x2: X1, y1: y, y2: y, class: 'tl-axis' }));
    svg.appendChild(txt(X0, y + 38, 'axis does not start at 0', 'tl-t tl-sub'));
    svg.appendChild(txt(X1, y + 38, f.column.name + ' (' + unit + '), larger to the right →', 'tl-t tl-sub', 'end'));

    rows.forEach(function (x) {
      var r = x.r, cl = calls(r, f.highlight_taxa, 2), cy0 = x.y + x.h / 2;
      svg.appendChild(s('rect', { x: 0, y: x.y, width: W, height: x.h, class: 'tl-lane' + (r.hl ? ' ms-hl' : '') }));
      var name = txt(6, cy0 - 3, r.label, 'tl-t tl-lane-label');
      if (r.page || D.hasSpec(meta, D.slug(r.code))) svg.appendChild(s('a', { href: 'specimen.html?s=' + encodeURIComponent(D.slug(r.code)) }, name));
      else svg.appendChild(name);
      var sub = txt(6, cy0 + 11, cl.short, 'tl-t tl-bandlabel');
      sub.appendChild(s('title', null, document.createTextNode(cl.full)));
      svg.appendChild(sub);

      x.marks.forEach(function (g) {
        var cy = x.y + (x.h - x.rows * ROW) / 2 + g._row * ROW + ROW / 2, e = ext(g), shape;
        var grp = s('g', { class: 'tl-mark' + (g.trusted === 1 ? '' : ' tl-untrusted'), tabindex: 0, role: 'button' });
        var desc = whoSaid(g.src, f.papers[g.src]) + ': ' + r.label + ', ' + reading(g, unit) + (g.n > 1 ? ', ' + g.n + ' identical readings' : '') + ', ' +
          (g.trusted === 1 ? 'trusted' : 'not trusted') + '. Press Enter to show the quote.';
        grp.setAttribute('aria-label', desc);
        grp.appendChild(s('title', null, document.createTextNode(desc.replace(/ Press Enter.*$/, ''))));
        grp.appendChild(s('rect', { x: X(e[0]) - 8, y: cy - 11, width: Math.max(3, X(e[1]) - X(e[0])) + 16, height: 22, class: 'tl-hit' }));
        if (g.kind === 'range') {
          shape = s('rect', { x: X(g.low), y: cy - 4, width: Math.max(3, X(g.high) - X(g.low)), height: 8, rx: 2, class: 'tl-shape tl-bar' + (g.mean ? ' ms-hollow' : '') });
          grp.appendChild(shape);
        } else {
          if (g.err) {
            grp.appendChild(s('line', { x1: X(g.v - g.err), x2: X(g.v + g.err), y1: cy, y2: cy, class: 'tl-err' }));
            grp.appendChild(s('line', { x1: X(g.v - g.err), x2: X(g.v - g.err), y1: cy - 4, y2: cy + 4, class: 'tl-err' }));
            grp.appendChild(s('line', { x1: X(g.v + g.err), x2: X(g.v + g.err), y1: cy - 4, y2: cy + 4, class: 'tl-err' }));
          }
          shape = s('circle', { cx: X(g.v), cy: cy, r: 5.5, class: 'tl-shape' + (g.mean ? ' ms-hollow' : '') });
          grp.appendChild(shape);
        }
        if (g.n > 1) grp.appendChild(txt(X(e[1]) + 10, cy + 4, '×' + g.n, 'tl-t tl-count'));
        function show() {
          cardBox.innerHTML = '';
          cardBox.appendChild(cardFor(f, meta, r, g));
          Array.prototype.forEach.call(svg.querySelectorAll('.tl-sel'), function (n) { n.setAttribute('class', n.getAttribute('class').replace(' tl-sel', '')); });
          grp.setAttribute('class', grp.getAttribute('class') + ' tl-sel');
        }
        grp.addEventListener('click', show);
        grp.addEventListener('focus', show);
        grp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); show(); } });
        svg.appendChild(grp);
      });
    });

    box.appendChild(h('p', { class: 'small muted ms-swipe', text: 'The marks sit to the right of the names: swipe sideways inside the chart to see them.' }));
    box.appendChild(h('div', { class: 'tl-scroll', tabindex: 0, role: 'region', 'aria-label': 'Measurement chart (scrolls sideways on narrow screens)' }, svg));

    function icon(kind) {
      var sv = s('svg', { width: 30, height: 16, viewBox: '0 0 30 16', 'aria-hidden': 'true', class: 'ms-icon' });
      if (kind === 'point') sv.appendChild(s('circle', { cx: 15, cy: 8, r: 5.5, class: 'tl-shape' }));
      else if (kind === 'mean') sv.appendChild(s('circle', { cx: 15, cy: 8, r: 5.5, class: 'tl-shape ms-hollow' }));
      else if (kind === 'err') {
        sv.appendChild(s('line', { x1: 3, x2: 27, y1: 8, y2: 8, class: 'tl-err' }));
        sv.appendChild(s('circle', { cx: 15, cy: 8, r: 4.5, class: 'tl-shape' }));
      } else if (kind === 'range') sv.appendChild(s('rect', { x: 3, y: 4, width: 24, height: 8, rx: 2, class: 'tl-shape' }));
      else if (kind === 'hl') sv.appendChild(s('rect', { x: 1, y: 1, width: 28, height: 14, class: 'tl-lane ms-hl' }));
      return sv;
    }
    box.appendChild(h('ul', { class: 'tl-legend small' },
      h('li', null, icon('point'), ' one paper’s reading'),
      h('li', null, icon('err'), ' with plus-or-minus'),
      h('li', null, icon('range'), ' a range (low to high)'),
      h('li', null, icon('mean'), ' hollow: a mean'),
      h('li', null, h('span', { class: 'tl-count', text: '×3' }), ' the same paper states it 3 times'),
      h('li', null, icon('hl'), ' a paper assigns this specimen to Denisovan or Homo longi')));
    cardBox.appendChild(h('p', { class: 'small muted', text: 'Select or tab to a mark to see the quote it came from.' }));
  }

  function nameOf(f, sub, fallback) {
    var hit = f.rows.filter(function (r) { return r.code === sub; })[0];
    return hit ? hit.label : (fallback || sub);
  }
  function skipped(f, meta, box, vis) {
    box.innerHTML = '';
    var list = (f.not_plotted || []).filter(function (n) { return vis(n.trusted); });
    if (!list.length) return;
    var det = h('details', null, h('summary', { text: 'Not plotted: unit differs or is missing (' + list.length + ')' }),
      h('p', { class: 'small muted', text: 'These readings are not drawn because the export does not confirm they are in ' + f.column.unit + '. Listed here with their quotes so nothing is hidden.' }));
    list.forEach(function (n) {
      var rec = f.records[n.id];
      det.appendChild(h('h3', { text: nameOf(f, n.sub, n.name) + ': ' + n.reason + (n.unit ? ' (' + n.unit + ')' : '') }));
      if (rec) det.appendChild(D.recCard(rec, f.papers, meta));
      else det.appendChild(h('p', { text: n.raw || '(no quote)' }));
    });
    box.appendChild(det);
  }
  function table(f, meta, box, vis) {
    box.innerHTML = '';
    var tb = h('tbody'), n = 0, unit = f.column.unit, items = [];
    f.rows.forEach(function (r) {
      r.marks.forEach(function (g) {
        if (!vis(g.trusted)) return;
        g.ids.forEach(function (id) { items.push({ r: r, g: g, id: id }); });
      });
    });
    items.sort(function (a, b) { return a.r.label < b.r.label ? -1 : a.r.label > b.r.label ? 1 : a.g.src < b.g.src ? -1 : a.g.src > b.g.src ? 1 : a.id < b.id ? -1 : 1; });
    items.forEach(function (it) {
      var rec = f.records[it.id] || {};
      n++;
      tb.appendChild(h('tr', null,
        h('td', null, D.hasSpec(meta, D.slug(it.r.code)) ? h('a', { href: 'specimen.html?s=' + encodeURIComponent(D.slug(it.r.code)), text: it.r.label }) : it.r.label),
        h('td', { class: 'num', text: rec.val != null ? D.plain(rec.val) : '' }),
        h('td', { class: 'num', text: reading(it.g, unit) }),
        h('td', null, D.paperLink(it.g.src, f.papers[it.g.src], meta)),
        h('td', { class: 'num', text: rec.page != null ? 'p. ' + rec.page : '' }),
        h('td', null, h('span', { class: 'badge b-' + (rec.trust || 'unresolved'), text: (D.TRUST[rec.trust] || [rec.trust || 'unresolved'])[0] }))));
    });
    if (!n) { box.appendChild(h('p', { text: 'No readings to list.' })); return; }
    box.appendChild(h('div', { class: 'tablewrap' }, h('table', null,
      h('thead', null, h('tr', null, ['Specimen', 'As printed', 'Plotted as', 'Paper', 'Page', 'Trust'].map(function (t) { return h('th', { text: t }); }))), tb)));
  }

  window.Measure = { draw: draw, skipped: skipped, table: table };
})();
