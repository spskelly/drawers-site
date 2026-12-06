/* Interactive SVG map of East & Southeast Asian fossil sites.
   Zero external tile servers, light/dark themed, synced with targets.html filters. */
(function () {
  'use strict';
  var D = window.Drawers, h = D.h, NS = 'http://www.w3.org/2000/svg';

  // Simplified East & Southeast Asia landmass polygons [lon, lat] for clean cartographic context.
  var LAND = [
    // Mainland East/South/SE Asia + Siberia + Korea + Indochina + Malay Peninsula
    [[74,56],[144,56],[141,51],[136,44],[131,42],[129,35],[126,35],[126,38],[124,40],[121,39],[122,41],[118,39],
     [122,37],[119,35],[122,31],[121,28],[118,24],[114,22],[110,20],[108,21],[106,20],[109,13],[105,9],[102,13],
     [100,13],[100,8],[103,1.3],[101,3],[98,8],[98,16],[94,16],[92,22],[88,22],[85,19],[80,13],[77,8],[74,15],[74,56]],
    // Japan (Honshu + Kyushu + Shikoku simplified)
    [[130,31],[131,34],[136,34],[140,35],[141,38],[141,41],[139,40],[137,37],[132,35],[130,33],[130,31]],
    // Hokkaido
    [[140,42],[145,43],[144,45],[141,45],[140,42]],
    // Taiwan
    [[120.2,22.0],[121.0,22.2],[121.9,25.1],[121.4,25.2],[120.1,23.2],[120.2,22.0]],
    // Hainan
    [[108.7,18.4],[110.9,19.8],[110.3,20.1],[109.1,19.5],[108.7,18.4]],
    // Luzon (Philippines)
    [[120.0,14.5],[121.0,14.0],[122.6,14.0],[122.4,16.5],[122.1,18.4],[120.6,18.5],[119.9,16.2],[120.0,14.5]],
    // Mindanao (Philippines)
    [[122.0,6.9],[125.5,5.6],[126.5,7.3],[125.5,9.5],[123.5,8.5],[122.0,6.9]],
    // Borneo
    [[109.0,1.5],[110.5,1.5],[113.5,3.5],[117.0,6.8],[119.0,5.0],[117.8,1.0],[116.0,-3.5],[111.5,-3.3],[109.0,-1.2],[109.0,1.5]],
    // Sumatra
    [[95.3,5.5],[99.5,3.5],[103.5,0.5],[105.8,-5.8],[104.2,-5.8],[100.5,-1.5],[97.5,1.8],[95.3,5.5]],
    // Java
    [[105.4,-6.4],[108.5,-6.3],[111.5,-6.7],[114.4,-7.8],[114.3,-8.7],[110.5,-8.1],[106.5,-7.2],[105.4,-6.4]],
    // Sulawesi
    [[119.0,-5.4],[120.5,-3.0],[122.5,-4.8],[122.8,-2.5],[125.0,1.5],[121.0,1.0],[119.2,-1.0],[119.0,-5.4]],
    // Flores & Lesser Sunda
    [[119.9,-8.5],[122.9,-8.2],[122.8,-8.8],[119.9,-8.9],[119.9,-8.5]],
    // Okinawa / Ryukyu dot
    [[127.6,26.1],[128.2,26.8],[128.0,26.9],[127.6,26.1]]
  ];

  // Key landmark labels shown cleanly on full-Asia or zoomed-South-China view
  var KEY_LABELS_ALL = {
    'Denisova': [8, -4], 'Harbin': [8, -4], 'Zhoukoudian': [8, -4], 'Baishiya Karst Cave': [-8, -6, 'end'],
    'Dali': [-8, 3, 'end'], 'Hexian': [8, 2], 'Hualongdong': [8, 11], 'Bianfu Cave': [-8, 4, 'end'],
    'Chuanshandong': [-8, 4, 'end'], 'Longchuandong': [8, -4], 'Zhirendong': [8, 12],
    'Penghu': [8, 3], 'Tam Pa Ling': [-8, 10, 'end'], 'Sangiran': [-8, -6, 'end'], 'Liang Bua': [8, 3]
  };
  var KEY_LABELS_SOUTH = {
    'Bianfu Cave': [-8, -4, 'end'], 'Yuanmou': [-8, 11, 'end'], 'Maludong': [-8, 4, 'end'],
    'Tongzi': [8, -3], 'Panxian Dadong': [-8, -4, 'end'], 'Ziyang': [8, 3],
    'Longlin': [-8, -4, 'end'], 'Chuanshandong': [-8, 4, 'end'], 'Longchuandong': [8, -5],
    'Liujiang': [8, 5], 'Zhirendong': [8, 10], 'Dushan Cave': [-8, -5, 'end'],
    'Fuyan Cave (Daoxian)': [8, 3], 'Maba': [8, 3], 'Penghu': [8, 3],
    'Tam Pa Ling': [-8, 12, 'end'], 'Tam Ngu Hao 2 (Cobra Cave)': [-8, -6, 'end'], "Duoi U'Oi": [8, 4],
    'Hualongdong': [8, 3], 'Changyang': [8, -4], 'Huanglong Cave': [8, -4]
  };

  var VIEWS = {
    all: { name: 'All East & SE Asia', lon0: 78, lon1: 134, lat0: -11, lat1: 54, w: 860, h: 520, grid: 10 },
    south: { name: 'South & SW China + Mainland SE Asia', lon0: 98, lon1: 123, lat0: 17, lat1: 33, w: 860, h: 480, grid: 5 }
  };

  function s(tag, attrs) {
    var el = document.createElementNS(NS, tag), k, i;
    if (attrs) for (k in attrs) { if (attrs[k] !== null && attrs[k] !== undefined) el.setAttribute(k, attrs[k]); }
    for (i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }

  function statusClass(st) {
    if (st === 'proteomics_sampled_diagnostic' || st === 'genome_reference_site') return 'mp-ok';
    if (st === 'proteomics_sampled_unresolved') return 'mp-tent';
    if (st === 'unsampled_adna_failed' || st === 'unsampled_confirmed_no_public_dataset') return 'mp-unr';
    return 'mp-unsamp';
  }

  function fmtAge(c) {
    if (c.min_ka == null && c.max_ka == null) return 'date unstated';
    if (c.min_ka === c.max_ka) return c.min_ka + ' ka';
    return (c.min_ka != null ? c.min_ka : '?') + '–' + (c.max_ka != null ? c.max_ka : '?') + ' ka';
  }

  function draw(candidates, box, cardBox, viewKey, onSelectView) {
    var v = VIEWS[viewKey] || VIEWS.all;
    box.innerHTML = '';
    var W = v.w, H = v.h, PAD = 18;
    // Correct longitude scaling by cos(midLat) for clean aspect ratio
    var midLatRad = ((v.lat0 + v.lat1) / 2) * Math.PI / 180;
    var lonSpan = (v.lon1 - v.lon0) * Math.cos(midLatRad);
    var latSpan = v.lat1 - v.lat0;
    var scale = Math.min((W - PAD * 2) / lonSpan, (H - PAD * 2) / latSpan);
    var xOff = (W - lonSpan * scale) / 2;
    var yOff = (H - latSpan * scale) / 2;
    function X(lon) { return xOff + (lon - v.lon0) * Math.cos(midLatRad) * scale; }
    function Y(lat) { return yOff + (v.lat1 - lat) * scale; }

    // View switch controls
    var bar = h('div', { class: 'map-bar' },
      h('span', { class: 'small muted', text: 'Map extent:' }),
      Object.keys(VIEWS).map(function (vk) {
        var btn = h('button', { type: 'button', class: vk === viewKey ? 'primary' : null, text: VIEWS[vk].name });
        btn.addEventListener('click', function () { onSelectView(vk); });
        return btn;
      }));
    box.appendChild(bar);

    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'map-svg', role: 'img',
      'aria-label': 'Map of East and Southeast Asian fossil sites colored by molecular sampling status' });
    svg.appendChild(s('rect', { x: 0, y: 0, width: W, height: H, class: 'map-sea' }));

    // Graticule
    var lon, lat;
    for (lon = Math.ceil(v.lon0 / v.grid) * v.grid; lon <= v.lon1; lon += v.grid) {
      svg.appendChild(s('line', { x1: X(lon), x2: X(lon), y1: 0, y2: H, class: 'map-grid' }));
      var lt = s('text', { x: X(lon) + 3, y: H - 5, class: 'map-coord' }); lt.textContent = lon + '°E'; svg.appendChild(lt);
    }
    for (lat = Math.ceil(v.lat0 / v.grid) * v.grid; lat <= v.lat1; lat += v.grid) {
      svg.appendChild(s('line', { x1: 0, x2: W, y1: Y(lat), y2: Y(lat), class: 'map-grid' }));
      var la = s('text', { x: 4, y: Y(lat) - 3, class: 'map-coord' }); la.textContent = lat === 0 ? '0°' : (lat > 0 ? lat + '°N' : Math.abs(lat) + '°S'); svg.appendChild(la);
    }

    // Landmasses
    LAND.forEach(function (poly) {
      var pts = poly.map(function (pt) { return X(pt[0]).toFixed(1) + ',' + Y(pt[1]).toFixed(1); }).join(' ');
      svg.appendChild(s('polygon', { points: pts, class: 'map-land' }));
    });

    // Draw unsampled first, then aDNA-failed, then unresolved, then diagnostic/genome on top
    var order = { 'mp-unsamp': 0, 'mp-unr': 1, 'mp-tent': 2, 'mp-ok': 3 };
    var plotted = candidates.filter(function (c) {
      return c.lat != null && c.lon != null && c.lon >= v.lon0 - 2 && c.lon <= v.lon1 + 2 && c.lat >= v.lat0 - 2 && c.lat <= v.lat1 + 2;
    }).slice().sort(function (a, b) {
      return (order[statusClass(a.molecular_status)] || 0) - (order[statusClass(b.molecular_status)] || 0) || (a.score || 0) - (b.score || 0);
    });

    var labels = viewKey === 'south' ? KEY_LABELS_SOUTH : KEY_LABELS_ALL;
    var labelLayer = s('g', { class: 'map-labels' });
    // Slight deterministic jitter when two sites share identical coords (e.g., Tam Pa Ling & Tam Ngu Hao 2)
    var seenPos = {};

    plotted.forEach(function (c) {
      var k = c.lat.toFixed(2) + ',' + c.lon.toFixed(2);
      var nSeen = seenPos[k] || 0;
      seenPos[k] = nSeen + 1;
      var cx = X(c.lon) + (nSeen ? (nSeen % 2 ? 7 : -7) : 0);
      var cy = Y(c.lat) + (nSeen ? -5 : 0);
      var cls = statusClass(c.molecular_status);
      var r = cls === 'mp-ok' ? 6.5 : (c.score >= 11 ? 6 : 4.8);
      var g = s('g', { class: 'map-pin ' + cls, tabindex: 0, role: 'button',
        'aria-label': c.site + ' (' + c.region + '), score ' + c.score + ', ' + (c.molecular_status || '').replace(/_/g, ' ') });
      g.appendChild(s('title', null, document.createTextNode(c.site + ' · ' + c.region + ' · score ' + c.score + ' · ' + fmtAge(c))));
      g.appendChild(s('circle', { cx: cx, cy: cy, r: r + 5, class: 'tl-hit' }));
      if (c.molecular_status === 'genome_reference_site') {
        g.appendChild(s('path', { d: 'M' + cx + ' ' + (cy - 8) + 'L' + (cx + 8) + ' ' + cy + 'L' + cx + ' ' + (cy + 8) + 'L' + (cx - 8) + ' ' + cy + 'Z', class: 'map-dot' }));
      } else {
        g.appendChild(s('circle', { cx: cx, cy: cy, r: r, class: 'map-dot' }));
      }

      if (labels[c.site]) {
        var cfg = labels[c.site];
        var t = s('text', { x: cx + cfg[0], y: cy + cfg[1], class: 'map-lbl', 'text-anchor': cfg[2] || 'start' });
        t.textContent = c.site.replace(' (Cobra Cave)', '').replace(' (Daoxian)', '').replace(' Karst Cave', '');
        labelLayer.appendChild(t);
      }

      function showCard() {
        Array.prototype.forEach.call(svg.querySelectorAll('.map-sel'), function (n) { n.setAttribute('class', n.getAttribute('class').replace(' map-sel', '')); });
        g.setAttribute('class', g.getAttribute('class') + ' map-sel');
        cardBox.innerHTML = '';
        var saps = (c.own_sap_loci || []).length ? ' · SAPs: ' + c.own_sap_loci.join(', ') : '';
        var taxa = (c.own_taxa || []).length ? c.own_taxa.join(', ') : 'no primary taxon call';
        cardBox.appendChild(h('div', { class: 'callout small', style: 'margin:8px 0 0' },
          h('div', null,
            c.site_slug ? h('a', { href: 'site.html?s=' + encodeURIComponent(c.site_slug) }, h('strong', { text: c.site })) : h('strong', { text: c.site }),
            ' · ', h('span', { class: 'muted', text: (c.loc || c.region) + ' (' + c.lat.toFixed(2) + '°, ' + c.lon.toFixed(2) + '°)' }),
            ' ', D.statusBadge(c.molecular_status),
            ' · Priority score: ', h('strong', { text: String(c.score) })),
          h('div', { class: 'muted', style: 'margin-top:4px', text: 'Dates: ' + fmtAge(c) + ' · Taxa: ' + taxa + saps + (c.reasons && c.reasons.length ? ' · Why: ' + c.reasons.join('; ') : '') })));
      }
      g.addEventListener('click', showCard);
      g.addEventListener('focus', showCard);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showCard(); } });
      svg.appendChild(g);
    });
    svg.appendChild(labelLayer);

    box.appendChild(h('div', { class: 'tl-scroll', tabindex: 0, role: 'region', 'aria-label': 'Interactive fossil site map' }, svg));
    box.appendChild(h('ul', { class: 'tl-legend small' },
      h('li', null, h('span', { class: 'map-swatch mp-ok' }), ' diagnostic proteomics / genome (diamond = genome)'),
      h('li', null, h('span', { class: 'map-swatch mp-tent' }), ' proteomics sampled, unresolved'),
      h('li', null, h('span', { class: 'map-swatch mp-unr' }), ' aDNA failed / confirmed no public dataset'),
      h('li', null, h('span', { class: 'map-swatch mp-unsamp' }), ' unsampled in corpus (larger dot = score ≥ 11)'),
      h('li', { class: 'muted', text: 'Showing ' + plotted.length + ' of ' + candidates.length + ' filtered sites in view. Click any site pin for details.' })));
  }

  window.DrawersMap = { draw: draw };
})();
