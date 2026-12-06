/* Drawers public site: shared helpers. Plain JS, zero dependencies, relative URLs for GitHub Pages. */
(function () {
  'use strict';
  var CACHE = {};
  var CJK = /[㐀-鿿豈-﫿぀-ヿ가-힯]/;

  function store(op, k, v) {
    try { return op === 'get' ? window.localStorage.getItem(k) : window.localStorage.setItem(k, v); } catch (e) { return null; }
  }

  function h(tag, attrs) {
    var el = document.createElement(tag), i, k;
    if (attrs) for (k in attrs) {
      if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) continue;
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }

  function load(relPath) {
    if (CACHE[relPath]) return CACHE[relPath];
    var url = 'data/' + relPath + '.json';
    CACHE[relPath] = fetch(url).then(function (r) {
      if (!r.ok) throw new Error('Could not load ' + url + ' (HTTP ' + r.status + ')');
      return r.json();
    });
    return CACHE[relPath];
  }

  function param(name) { return new URLSearchParams(window.location.search).get(name) || ''; }
  function plain(s) { return String(s == null ? '' : s).replace(/\s*\n\s*/g, ' ').trim(); }
  function hasCJK(s) { return CJK.test(s || ''); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  function splitTitle(t) {
    t = plain(t);
    var m = /^(.*[㐀-鿿].*?)\s*\(([^()]*[A-Za-z][^()]*)\)\s*$/.exec(t);
    return m ? { orig: m[1], gloss: m[2] } : { orig: t, gloss: null };
  }
  function titleNode(title, titleEn) {
    var t = splitTitle(title), gloss = t.gloss || (titleEn ? plain(titleEn) : null);
    if (!hasCJK(t.orig)) return h('span', { text: t.orig });
    return h('span', null, h('span', { lang: 'zh', text: t.orig }),
      gloss ? h('span', { class: 'muted', text: ' (English: ' + gloss + ')' }) : h('span', { class: 'badge b-cjk', text: 'Chinese title, no English gloss in export' }));
  }
  function authorsLine(p) {
    var a = p && p.authors || [];
    if (!a.length) return '';
    return a.length > 3 ? a[0] + ' et al.' : a.join(', ');
  }

  var TRUST = {
    verified: ['verified', 'Verified: the judge checked that the quote supports the value.'],
    verified_repaired: ['verified, repaired', 'Verified after the judge repaired the value; the judge note shows what changed.'],
    verified_ruling: ['verified, ruling', 'Verified by a recorded ruling (a rule or the owner settled it).'],
    rejected: ['rejected', 'The judge found the quote does not support this value. Kept so you can see what was tried.'],
    unresolved: ['unresolved', 'Not settled: the judge was unsure, or the record has not been judged yet.']
  };
  var STATUS_LABEL = {
    proteomics_sampled_diagnostic: ['proteomics diagnostic', 'b-ok'],
    proteomics_sampled: ['proteomics sampled', 'b-ok'],
    genome_reference_site: ['genome benchmark', 'b-ok'],
    proteomics_sampled_unresolved: ['proteomics unresolved', 'b-tent'],
    unsampled_adna_failed: ['aDNA failed (unsampled)', 'b-unr'],
    unsampled_confirmed_no_public_dataset: ['confirmed no public data', 'b-unr'],
    aDNA_failed_or_negative: ['aDNA failed / negative', 'b-unr'],
    unsampled_in_corpus: ['unsampled in corpus', 'b-neutral'],
    unsampled: ['unsampled', 'b-neutral']
  };
  function statusBadge(st) {
    if (!st) return null;
    var info = STATUS_LABEL[st] || [st.replace(/_/g, ' '), 'b-neutral'];
    return h('span', { class: 'badge ' + info[1], text: info[0] });
  }
  function isOk(t) { return t === 'verified' || t === 'verified_repaired' || t === 'verified_ruling'; }
  function showAll() { return store('get', 'drawers.showAll') === '1'; }

  var theme = store('get', 'drawers.theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);

  function metaLoaded() { return load('meta'); }

  function hasPaper(meta, sid) {
    return !!(meta && meta.paper_ids && meta.paper_ids.indexOf(sid) >= 0);
  }
  function hasSpec(meta, sslug) {
    return !!(meta && meta.specimen_slugs && meta.specimen_slugs.indexOf(sslug) >= 0);
  }
  function hasTaxon(meta, tslug) {
    return !!(meta && meta.taxon_slugs && meta.taxon_slugs.indexOf(tslug) >= 0);
  }

  function paperLink(sid, p, meta) {
    var title = p ? plain(p.title) : sid;
    var label = (p && p.year ? p.year + ': ' : '') + (title.length > 90 ? title.slice(0, 88) + '...' : title);
    if (!meta || hasPaper(meta, sid)) return h('a', { href: 'paper.html?id=' + encodeURIComponent(sid), text: label });
    return h('span', { text: label });
  }

  function recCard(r, papers, meta, terms) {
    var p = papers && papers[r.src], tl = TRUST[r.trust] || [r.trust, ''];
    var trustText = tl[0];
    if (r.trust === 'unresolved' && !r.verdict) trustText = 'unresolved: not yet judged';
    var card = h('div', { class: 'rec t-' + r.trust, id: r.id ? 'rec-' + r.id : null });
    card.appendChild(h('div', { class: 'attr', text: plain(r.attr || '') }));
    var val = h('div', { class: 'val' }, hl(plain(r.val || '(no value)'), terms));
    if (r.unit) val.appendChild(h('span', { class: 'unit', text: ' ' + r.unit }));
    card.appendChild(val);
    if (r.quote) {
      card.appendChild(h('blockquote', { class: 'q' }, hl('“' + plain(r.quote) + '”', terms),
        ' ', h('span', { class: 'pg', text: r.page != null ? '(p. ' + r.page + ')' : '(page not recorded)' })));
    }
    var meta2 = h('div', { class: 'meta' });
    meta2.appendChild(h('span', { class: 'badge b-' + r.trust, title: tl[1], text: trustText }));
    if (r.hedge === 'tentative') meta2.appendChild(h('span', { class: 'badge b-tentative', title: 'The paper hedges this assignment ("probably", "may be").', text: 'tentative' }));
    if (hasCJK(r.quote) || hasCJK(r.val)) meta2.appendChild(h('span', { class: 'badge b-cjk', text: 'Chinese text' }));
    if (r.code && hasSpec(meta, slug(r.code))) {
      meta2.appendChild(h('span', null, 'specimen: ', h('a', { href: 'specimen.html?s=' + encodeURIComponent(slug(r.code)), text: r.spec || r.code })));
    } else if (r.spec || r.code) {
      meta2.appendChild(h('span', { text: 'specimen: ' + (r.spec || r.code) }));
    }
    if (r.ta) {
      var ts = slug(r.ta);
      meta2.appendChild(hasTaxon(meta, ts)
        ? h('span', null, 'assigned to: ', h('a', { href: 'taxon.html?t=' + encodeURIComponent(ts), text: r.ta }))
        : h('span', { text: 'assigned to: ' + r.ta }));
    }
    meta2.appendChild(paperLink(r.src, p, meta));
    if (p && p.doi) meta2.appendChild(h('a', { href: 'https://doi.org/' + p.doi, rel: 'noopener', text: 'DOI' }));
    meta2.appendChild(h('span', { text: [r.run, r.ext].filter(Boolean).join(', ') }));
    card.appendChild(meta2);
    if (r.reason || r.fix) {
      var n = h('div', { class: 'note' });
      if (r.reason) n.appendChild(h('div', { text: 'Judge note: ' + plain(r.reason) }));
      if (r.fix) n.appendChild(h('div', { text: 'Judge fix: ' + plain(r.fix) }));
      card.appendChild(n);
    }
    if (r.jawnote) card.appendChild(h('div', { class: 'note', text: r.jawnote }));
    if (r.basis) card.appendChild(h('div', { class: 'note', text: 'Row basis: ' + r.basis }));
    return card;
  }

  function hl(text, terms) {
    if (!terms || !terms.length) return text;
    var re = new RegExp('(' + terms.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'ig');
    var out = [], last = 0, m;
    while ((m = re.exec(text))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      if (m.index > last) out.push(text.slice(last, m.index));
      out.push(h('mark', { text: m[0] }));
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }

  function trustBar(onChange, extra) {
    var cb = h('input', { type: 'checkbox', id: 'showall' });
    cb.checked = showAll();
    cb.addEventListener('change', function () { store('set', 'drawers.showAll', cb.checked ? '1' : '0'); onChange(); });
    return h('div', { class: 'bar' }, h('label', null, cb, 'Show rejected and unresolved records too'),
      h('span', { class: 'muted small', text: 'Default: verified records only. Rejected records are never deleted.' }), extra || null);
  }

  function chrome(active, title) {
    if (!document.querySelector('link[rel="icon"]')) {
      var ico = document.createElement('link');
      ico.rel = 'icon';
      ico.type = 'image/svg+xml';
      ico.href = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#8a3b12"/><text x="16" y="23" text-anchor="middle" font-family="Georgia,serif" font-size="21" font-weight="700" fill="#faf8f4">D</text></svg>');
      document.head.appendChild(ico);
    }
    var nav = [
      ['index.html', 'Home', 'home'],
      ['synthesis.html', 'Synthesis', 'synthesis'],
      ['proteomics.html', 'Proteomics', 'proteomics'],
      ['targets.html', 'Targets', 'targets'],
      ['papers.html', 'Papers', 'papers'],
      ['sites.html', 'Sites', 'sites'],
      ['search.html', 'Search', 'search'],
      ['method.html', 'Method & Data', 'method']
    ];
    var themeBtn = h('button', { type: 'button', 'aria-label': 'Switch between light and dark', text: 'Light/dark' });
    themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var dark = cur ? cur === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      var next = dark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next); store('set', 'drawers.theme', next);
    });
    var top = h('header', { class: 'top' }, h('div', { class: 'wrap' },
      h('a', { class: 'brand', href: 'index.html', text: 'Drawers' }),
      h('nav', { 'aria-label': 'Main' }, nav.map(function (n) { return h('a', { href: n[0], 'aria-current': n[2] === active ? 'page' : null, text: n[1] }); })),
      h('span', { class: 'spacer' }), themeBtn));
    document.body.insertBefore(top, document.body.firstChild);
    var foot = h('footer', { class: 'foot' }, h('div', { class: 'wrap', id: 'foot' }, 'Loading export details...'));
    document.body.appendChild(foot);
    metaLoaded().then(function (m) {
      var f = document.getElementById('foot');
      f.innerHTML = '';
      f.appendChild(document.createTextNode('Data: ' + m.data_license + '. Code: ' + m.code_license + '. Export of ' + m.export_date.slice(0, 10) + ', drawers commit ' + m.commit.slice(0, 12) + '. Papers are never redistributed, only short quotes with page numbers. '));
      if (m.release_url) f.appendChild(h('a', { href: m.release_url, rel: 'noopener', text: 'Download SQLite database' }));
    }, function () { document.getElementById('foot').textContent = 'Export details unavailable.'; });
    if (title) document.title = title + ' - Drawers';
  }

  function fail(err) {
    var m = document.getElementById('main') || document.body;
    m.appendChild(h('div', { class: 'wrap' }, h('h1', { text: 'This page could not load' }), h('p', { text: String(err && err.message || err) })));
  }

  function more(list, render, box, step) {
    var shown = 0, btn = h('button', { type: 'button' });
    function next() {
      list.slice(shown, shown + step).forEach(function (x) { box.insertBefore(render(x), btn); });
      shown = Math.min(list.length, shown + step);
      btn.textContent = 'Show more (' + (list.length - shown) + ' left)';
      btn.style.display = shown >= list.length ? 'none' : '';
    }
    btn.addEventListener('click', next);
    box.innerHTML = ''; box.appendChild(btn); next();
  }

  function syncQuery(obj) {
    try {
      var u = new URL(window.location.href);
      Object.keys(obj).forEach(function (k) {
        var v = obj[k];
        if (v === null || v === undefined || v === '' || v === false) u.searchParams.delete(k);
        else u.searchParams.set(k, String(v));
      });
      window.history.replaceState(null, '', u);
    } catch (e) {}
  }

  function downloadCsv(filename, headers, rows) {
    function esc(v) {
      var s = v == null ? '' : String(v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    var lines = [headers.map(esc).join(',')];
    rows.forEach(function (r) { lines.push(r.map(esc).join(',')); });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
  }

  function browseTabs(active) {
    var tabs = [
      ['papers.html', 'Papers', 'papers'],
      ['sites.html', 'Sites', 'sites'],
      ['specimens.html', 'Specimens', 'specimens'],
      ['taxa.html', 'Taxa', 'taxa'],
      ['measure.html?c=m38', 'Measurements', 'measure']
    ];
    return h('div', { class: 'subtabs', role: 'navigation', 'aria-label': 'Browse registry' },
      tabs.map(function (t) { return h('a', { href: t[0], 'aria-current': t[2] === active ? 'page' : null, text: t[1] }); }));
  }

  window.Drawers = {
    h: h, load: load, param: param, plain: plain, hasCJK: hasCJK, slug: slug,
    titleNode: titleNode, authorsLine: authorsLine, recCard: recCard, trustBar: trustBar,
    showAll: showAll, isOk: isOk, chrome: chrome, fail: fail, more: more, meta: metaLoaded,
    paperLink: paperLink, hasPaper: hasPaper, hasSpec: hasSpec, hasTaxon: hasTaxon,
    statusBadge: statusBadge, hl: hl, TRUST: TRUST, store: store,
    syncQuery: syncQuery, downloadCsv: downloadCsv, browseTabs: browseTabs
  };
})();
