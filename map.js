/* Interactive Leaflet map of East & Southeast Asian hominin fossil sites.
   Uses vendored Leaflet 1.9.4 + free public Esri & CARTO basemaps (zero API keys). */
(function () {
  'use strict';
  var D = window.Drawers, h = D.h;

  var VIEWS = {
    all:   { name: 'All East & SE Asia', bounds: [[-10, 81], [52.5, 130]] },
    south: { name: 'South & SW China',   bounds: [[18.5, 99], [31.5, 121]] },
    north: { name: 'North & East China', bounds: [[29.5, 101], [47, 128]] },
    isea:  { name: 'Island SE Asia',     bounds: [[-10, 96], [19, 126]] }
  };

  var PIN_COLORS = {
    ok:     '#27c96f',
    tent:   '#f5b82e',
    unr:    '#5ea8ff',
    unsamp: '#e86f3a'
  };

  var KEY_LABELS = {
    'Denisova': 1, 'Harbin': 1, 'Zhoukoudian': 1, 'Baishiya Karst Cave': 1,
    'Hexian': 1, 'Hualongdong': 1, 'Bianfu Cave': 1, 'Tongzi': 1,
    'Chuanshandong': 1, 'Longchuandong': 1, 'Zhirendong': 1,
    'Penghu': 1, 'Tam Pa Ling': 1, 'Sangiran': 1, 'Liang Bua': 1
  };

  var state = {
    map: null,
    markerLayer: null,
    basemapLayers: null,
    activeBasemap: 'satellite',
    activeView: 'all',
    showLabels: false,
    initialized: false,
    lastCandidates: []
  };

  function statusKind(st) {
    if (st === 'proteomics_sampled_diagnostic' || st === 'genome_reference_site') return 'ok';
    if (st === 'proteomics_sampled_unresolved') return 'tent';
    if (st === 'unsampled_adna_failed' || st === 'unsampled_confirmed_no_public_dataset') return 'unr';
    return 'unsamp';
  }

  function isDark() {
    var cur = document.documentElement.getAttribute('data-theme');
    return cur ? cur === 'dark' : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function fmtAge(c) {
    if (c.min_ka == null && c.max_ka == null) return 'date unstated';
    if (c.min_ka === c.max_ka) return c.min_ka + ' ka';
    return (c.min_ka != null ? c.min_ka : '?') + '–' + (c.max_ka != null ? c.max_ka : '?') + ' ka';
  }

  function shortName(name) {
    return name.replace(' (Cobra Cave)', '').replace(' (Daoxian)', '').replace(' Karst Cave', '');
  }

  function buildBasemaps() {
    var satImg = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 14, attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics' }
    );
    var satLbl = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 14, opacity: 0.9 }
    );
    var topo = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 14, attribution: 'Tiles &copy; Esri — World Topographic Map' }
    );
    var cleanLight = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      { maxZoom: 15, subdomains: 'abcd', attribution: '&copy; OpenStreetMap &copy; CARTO' }
    );
    var cleanDark = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      { maxZoom: 15, subdomains: 'abcd', attribution: '&copy; OpenStreetMap &copy; CARTO' }
    );
    return {
      satellite: L.layerGroup([satImg, satLbl]),
      topo: topo,
      clean: isDark() ? cleanDark : cleanLight,
      _cleanLight: cleanLight,
      _cleanDark: cleanDark
    };
  }

  function setBasemap(key) {
    if (!state.map || !state.basemapLayers) return;
    ['satellite', 'topo', 'clean', '_cleanLight', '_cleanDark'].forEach(function (k) {
      var lyr = state.basemapLayers[k];
      if (lyr && state.map.hasLayer(lyr)) state.map.removeLayer(lyr);
    });
    state.activeBasemap = key;
    if (key === 'clean') {
      state.basemapLayers.clean = isDark() ? state.basemapLayers._cleanDark : state.basemapLayers._cleanLight;
    }
    state.basemapLayers[key].addTo(state.map);
    if (state.basemapBtns) {
      Object.keys(state.basemapBtns).forEach(function (k) {
        state.basemapBtns[k].className = k === key ? 'primary' : '';
      });
    }
  }

  function setView(vk) {
    state.activeView = vk;
    var v = VIEWS[vk] || VIEWS.all;
    if (state.map) state.map.fitBounds(v.bounds, { padding: [24, 24], maxZoom: 8 });
    if (state.viewBtns) {
      Object.keys(state.viewBtns).forEach(function (k) {
        state.viewBtns[k].className = k === vk ? 'primary' : '';
      });
    }
  }

  function makeIcon(c) {
    var kind = statusKind(c.molecular_status);
    var color = PIN_COLORS[kind];
    var isGenome = c.molecular_status === 'genome_reference_site';
    var sz = kind === 'ok' ? 15 : (c.score >= 11 ? 14 : 11);
    var svg = isGenome
      ? '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9 1.5L16.5 9L9 16.5L1.5 9Z" fill="' + color + '" stroke="#111" stroke-width="1.8"/></svg>'
      : '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="' + color + '" stroke="#ffffff" stroke-width="2"/></svg>';
    var box = isGenome ? 18 : sz;
    return L.divIcon({
      className: 'lf-pin lf-' + kind,
      html: svg,
      iconSize: [box, box],
      iconAnchor: [box / 2, box / 2]
    });
  }

  function popupHtml(c) {
    var wrap = h('div', { class: 'lf-pop' });
    var head = h('div', { class: 'lf-pop-head' },
      c.site_slug
        ? h('a', { href: 'site.html?s=' + encodeURIComponent(c.site_slug) }, h('strong', { text: c.site }))
        : h('strong', { text: c.site }),
      ' ', D.statusBadge(c.molecular_status));
    wrap.appendChild(head);
    wrap.appendChild(h('div', { class: 'small muted', text: (c.loc || c.region) + ' (' + c.lat.toFixed(2) + '°N, ' + c.lon.toFixed(2) + '°E)' }));
    wrap.appendChild(h('div', { class: 'small', style: 'margin-top:4px', text: 'Priority score: ' + c.score + ' · Dates: ' + fmtAge(c) }));
    var taxa = (c.own_taxa || []).length ? c.own_taxa.join(', ') : 'none recorded';
    wrap.appendChild(h('div', { class: 'small', text: 'Taxa: ' + taxa }));
    if (c.own_sap_loci && c.own_sap_loci.length) {
      wrap.appendChild(h('div', { class: 'small' }, 'SAPs: ', h('code', { text: c.own_sap_loci.join(', ') })));
    }
    if (c.site_slug) {
      wrap.appendChild(h('div', { style: 'margin-top:6px' },
        h('a', { href: 'site.html?s=' + encodeURIComponent(c.site_slug), text: 'Open full site provenance →' })));
    }
    return wrap;
  }

  function initContainer(box) {
    box.innerHTML = '';
    state.viewBtns = {};
    state.basemapBtns = {};

    var viewGroup = h('div', { class: 'map-group' },
      h('span', { class: 'small muted', text: 'Extent:' }),
      Object.keys(VIEWS).map(function (vk) {
        var btn = h('button', { type: 'button', class: vk === state.activeView ? 'primary' : null, text: VIEWS[vk].name });
        btn.addEventListener('click', function () { setView(vk); });
        state.viewBtns[vk] = btn;
        return btn;
      }));

    var baseLabels = [['satellite', 'Satellite'], ['topo', 'Terrain'], ['clean', 'Clean']];
    var baseGroup = h('div', { class: 'map-group' },
      h('span', { class: 'small muted', text: 'Basemap:' }),
      baseLabels.map(function (pair) {
        var btn = h('button', { type: 'button', class: pair[0] === state.activeBasemap ? 'primary' : null, text: pair[1] });
        btn.addEventListener('click', function () { setBasemap(pair[0]); });
        state.basemapBtns[pair[0]] = btn;
        return btn;
      }));

    var lblCb = h('input', { type: 'checkbox' });
    lblCb.checked = state.showLabels;
    lblCb.addEventListener('change', function () {
      state.showLabels = lblCb.checked;
      renderMarkers(state.lastCandidates);
    });
    var lblWrap = h('label', { class: 'small', style: 'display:inline-flex;align-items:center;gap:5px;margin-left:auto' }, lblCb, 'Key site labels');

    box.appendChild(h('div', { class: 'map-bar' }, viewGroup, baseGroup, lblWrap));

    var canvas = h('div', { id: 'leaflet-map', class: 'lf-map', role: 'region', 'aria-label': 'Interactive East and Southeast Asia fossil site map' });
    box.appendChild(canvas);

    var countSpan = h('li', { class: 'muted', id: 'map-count', text: '' });
    box.appendChild(h('ul', { class: 'tl-legend small' },
      h('li', null, h('span', { class: 'map-swatch', style: 'background:' + PIN_COLORS.ok }), ' diagnostic proteomics / genome (diamond = genome)'),
      h('li', null, h('span', { class: 'map-swatch', style: 'background:' + PIN_COLORS.tent }), ' proteomics sampled, unresolved'),
      h('li', null, h('span', { class: 'map-swatch', style: 'background:' + PIN_COLORS.unr }), ' aDNA failed / confirmed no public dataset'),
      h('li', null, h('span', { class: 'map-swatch', style: 'background:' + PIN_COLORS.unsamp }), ' unsampled in corpus (larger dot = score ≥ 11)'),
      countSpan));

    state.map = L.map(canvas, {
      zoomControl: true,
      scrollWheelZoom: false,
      minZoom: 3,
      maxZoom: 13
    });
    // Enable scroll wheel zoom only after clicking/focusing the map so page scroll stays smooth
    canvas.addEventListener('click', function () { state.map.scrollWheelZoom.enable(); });
    canvas.addEventListener('mouseleave', function () { state.map.scrollWheelZoom.disable(); });

    state.basemapLayers = buildBasemaps();
    setBasemap(state.activeBasemap);
    state.markerLayer = L.layerGroup().addTo(state.map);
    setView(state.activeView);
    state.initialized = true;
  }

  function renderMarkers(candidates) {
    if (!state.markerLayer) return;
    state.markerLayer.clearLayers();
    var plotted = candidates.filter(function (c) { return c.lat != null && c.lon != null; });
    // Slight deterministic offset when two sites share exact coordinates (Tam Pa Ling & Tam Ngu Hao 2)
    var seen = {};
    var order = { unsamp: 0, unr: 1, tent: 2, ok: 3 };
    plotted.slice().sort(function (a, b) {
      return (order[statusKind(a.molecular_status)] || 0) - (order[statusKind(b.molecular_status)] || 0) || (a.score || 0) - (b.score || 0);
    }).forEach(function (c) {
      var k = c.lat.toFixed(2) + ',' + c.lon.toFixed(2);
      var n = seen[k] || 0;
      seen[k] = n + 1;
      var lat = c.lat + (n ? 0.08 * n : 0);
      var lon = c.lon + (n ? 0.10 * (n % 2 ? 1 : -1) : 0);

      var m = L.marker([lat, lon], { icon: makeIcon(c), title: c.site, zIndexOffset: (order[statusKind(c.molecular_status)] || 0) * 100 });
      m.bindPopup(popupHtml(c), { maxWidth: 320 });
      if (state.showLabels && KEY_LABELS[c.site]) {
        m.bindTooltip(shortName(c.site), { permanent: true, direction: 'right', offset: [7, 0], className: 'lf-lbl' });
      } else {
        m.bindTooltip(c.site + ' (score ' + c.score + ')', { direction: 'top', offset: [0, -6], className: 'lf-tip' });
      }
      m.addTo(state.markerLayer);
    });
    var cnt = document.getElementById('map-count');
    if (cnt) cnt.textContent = 'Showing ' + plotted.length + ' sites. Scroll-zoom activates after clicking the map; click any pin for details.';
  }

  function draw(candidates, box) {
    state.lastCandidates = candidates || [];
    if (typeof window.L === 'undefined') {
      box.innerHTML = '<p class="small muted">Map library unavailable.</p>';
      return;
    }
    if (!state.initialized || !document.getElementById('leaflet-map')) {
      initContainer(box);
    }
    renderMarkers(state.lastCandidates);
  }

  window.DrawersMap = { draw: draw, setView: setView, setBasemap: setBasemap };
})();
