/* Taj City Operations Dashboard — app shell, routing, views, charts, filters, CSV export.
 * Desktop layout never scrolls: every page fills the screen, long lists are paged to fit. */
(function () {
  'use strict';
  var D = window.TAJ_DATA;
  var M = D.meta;
  var pad = D.util.pad, addDays = D.util.addDays;
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n, dp) { if (n == null || isNaN(n)) return null; return Number(n).toLocaleString('en-US', { maximumFractionDigits: dp || 0, minimumFractionDigits: dp || 0 }); }
  var ND = '<span class="nodata">No data</span>';
  function val(n, unit, dp) { var f = fmt(n, dp); return f == null ? ND : f + (unit ? ' ' + unit : ''); }
  function hhmm(m) { return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60); }
  function toMin(s) { var a = String(s || '0:0').split(':'); return (+a[0]) * 60 + (+a[1] || 0); }
  function dateLabel(iso) { var a = iso.split('-').map(Number); return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(Date.UTC(a[0], a[1] - 1, a[2]))); }
  function hourLabel(h) { var hh = h % 24; return (hh % 12 === 0 ? 12 : hh % 12) + (hh < 12 ? ' AM' : ' PM'); }
  function sum(arr, f) { return arr.reduce(function (s, x) { return s + (f ? f(x) : x); }, 0); }
  function cname(id) { return id ? D.communityById[id].name : 'City-wide'; }
  var SNAP = M.snapshotMinutes;
  var seq = 0; function A() { return ' anim" style="--i:' + (seq++); } // stagger helper, closes the class attribute

  var ICONS = {
    home: '<path d="M3 11 12 4l9 7"/><path d="M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5"/>',
    bolt: '<path d="M13 2 4.5 14H11l-1 8 8.5-12H12z"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.8 3.2 8 7.5 9.5 4.3-1.5 7.5-4.7 7.5-9.5V6z"/><path d="m12 8.2 1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.3-2.3 1.3.5-2.5-1.8-1.7 2.5-.3z"/>',
    wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0 5.6 5.6l-8.9 8.9a2.4 2.4 0 0 1-3.4-3.4l8.9-8.9z" transform="translate(-2 0)"/><path d="M18.5 3.5 16 6l.5 2 2 .5 2.5-2.5"/>',
    bars: '<rect x="3.5" y="12" width="4" height="8"/><rect x="10" y="8" width="4" height="12"/><rect x="16.5" y="4" width="4" height="16"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    sprout: '<path d="M12 21v-8"/><path d="M12 13C12 8.5 8.5 5.5 3.5 5.5c0 4.6 3.5 7.5 8.5 7.5z"/><path d="M12 13c0-4.5 3.5-7.5 8.5-7.5 0 4.6-3.5 7.5-8.5 7.5z"/>',
    gate: '<rect x="2.5" y="6.5" width="19" height="12" rx="1"/><path d="M6.5 6.5v12M10.5 6.5v12M14.5 6.5v12M18 6.5v12M2.5 10h19"/>',
    idcard: '<rect x="3" y="6.5" width="18" height="13.5" rx="2"/><path d="M9.5 6.5V4h5v2.5"/><circle cx="9" cy="12" r="2"/><path d="M5.8 17c.6-1.4 1.8-2.1 3.2-2.1s2.6.7 3.2 2.1M14.5 11.5h4M14.5 14.5h4"/>',
    cctv: '<path d="M3 8.5 16.5 4l2.2 5.6L5.3 14.2z"/><path d="m18.7 8 2.3-.8.8 2.2-2.3.8"/><path d="M8.5 13.2 10 17H14"/><path d="M3 21v-6.5"/>',
    lamp: '<path d="M7 21V7.5A4.5 4.5 0 0 1 11.5 3H15"/><path d="M12.5 6h8l-2-3h-4z"/><path d="M15.5 9v1.5M4.5 21h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.4"/>',
    pump: '<rect x="5" y="8.5" width="10" height="8.5" rx="2"/><path d="M1.5 12.5H5M15 12.5h3v-3h3.5v6H18v-3"/><path d="M8 8.5v-3h4v3M5 19.5h10"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><path d="M12 15v2"/>',
    clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    tank: '<ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13"/><path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.3 14.2a4.6 4.6 0 0 0 7.4 0"/><path d="M9.2 9.6v.6M14.8 9.6v.6"/>',
    leaf: '<path d="M5 20c-.5-8.5 4.5-15 15-15 .3 9.8-5.6 15.3-14 15"/><path d="M5 20c2.5-4.5 5.5-7.5 9.5-10"/>',
    facts: '<path d="M6 3h9l4 4v14H6z"/><path d="M14.5 3v4.5H19M9 12h7M9 15.5h7M9 9h3"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }

  /* ---------- state ---------- */
  var S = {
    community: (function () { var c = sessionStorage.getItem('taj.community'); return c && D.communityById[c] ? c : null; })(),
    sec: { gate: 'all', from: '00:00', to: hhmm(SNAP), result: 'all', cam: 'all' },
    mx: { priority: 'all', status: 'all', team: 'all' },
    rep: { from: addDays(M.snapshotDate, -6), to: M.snapshotDate, group: 'day' },
    route: null, layout: [], layoutById: {}, pages: {}, segPrev: {}
  };
  function inScope(x) { return !S.community || x.community === S.community; }
  function comms() { return S.community ? [D.communityById[S.community]] : D.communities; }
  function storeCommunity(id) {
    S.community = id && D.communityById[id] ? id : null;
    if (S.community) sessionStorage.setItem('taj.community', S.community); else sessionStorage.removeItem('taj.community');
    if (S.sec.gate !== 'all') { var g = D.gates.filter(function (x) { return x.id === S.sec.gate; })[0]; if (S.community && g.community !== S.community) S.sec.gate = 'all'; }
  }
  function setCommunity(id) { storeCommunity(id); if (S.route && S.route.page === 'overview' && document.getElementById('ovm')) patchOverview(); else render({ animate: true }); }

  /* ---------- KPIs (one source for cards, panels and drill-downs) ---------- */
  function K() {
    var cs = comms();
    var zones = D.zones.filter(inScope), gates = D.gates.filter(inScope), cams = D.cameras.filter(inScope);
    var ev = D.events.filter(inScope), cyc = D.cycles.filter(inScope);
    var lights = sum(cs, function (c) { return c.lights; }), lightsOn = sum(cs, function (c) { return c.lights - c.lightsOff; });
    return {
      alarms: D.alarms.filter(inScope).length,
      powerKw: sum(cs, function (c) { return c.powerKw; }),
      waterM3: sum(cs, function (c) { return c.waterM3; }),
      zonesOn: zones.filter(function (z) { return z.online; }).length, zonesTotal: zones.length,
      gatesOn: gates.filter(function (g) { return g.online; }).length, gatesTotal: gates.length,
      access: ev.length, denied: ev.filter(function (e) { return e.result === 'Denied'; }).length,
      camsOn: cams.filter(function (c) { return c.online; }).length, camsTotal: cams.length,
      lights: lights, lightsOn: lightsOn, lightsPct: lights ? lightsOn / lights * 100 : null,
      pumpsOn: S.community ? null : D.pumps.filter(function (p) { return p.online; }).length, pumpsTotal: D.pumps.length,
      cycDone: cyc.filter(function (c) { return c.status === 'Complete'; }).length, cycTotal: cyc.length,
      wo: D.workOrders.filter(inScope).length,
      pShare: S.community ? D.communityById[S.community].powerShare : 1,
      wShare: S.community ? D.communityById[S.community].waterShare : 1
    };
  }
  function scopedPower() { var s = K().pShare; return D.powerTrend.map(function (v) { return v * s; }); }
  function scopedWater() { var s = K().wShare; return D.waterHourly.map(function (v) { return v * s; }); }
  function animating() { return !REDUCED && $('#view').classList.contains('animate'); }

  /* ---------- charts (SVG, sized to their container) ---------- */
  function niceStep(max, ticks) {
    var raw = max / ticks, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  }
  function smoothPath(pts) {
    var d = 'M' + pts[0][0] + ',' + pts[0][1];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, t = 0.18;
      d += ' C' + (p1[0] + (p2[0] - p0[0]) * t) + ',' + (p1[1] + (p2[1] - p0[1]) * t) + ' ' + (p2[0] - (p3[0] - p1[0]) * t) + ',' + (p2[1] - (p3[1] - p1[1]) * t) + ' ' + p2[0] + ',' + p2[1];
    }
    return d;
  }
  var gid = 0;
  function lineChart(el, o) {
    if (!el) return;
    var W = el.clientWidth, H = el.clientHeight; if (W < 50 || H < 50) return;
    var L = 60, Rr = 16, T = 10, B = 26, iw = W - L - Rr, ih = H - T - B;
    var vals = o.values, n = o.slots || vals.length;
    var maxV = Math.max.apply(null, vals);
    var tickCount = Math.max(3, Math.min(8, Math.floor(ih / 26)));
    var step = (o.step && ih / (o.yMax / o.step) >= 20) ? o.step : niceStep(Math.max(maxV * 1.12, o.yMax || 0), tickCount);
    var yMax = o.yMax && o.yMax >= maxV ? Math.ceil(o.yMax / step) * step : Math.ceil(maxV * 1.12 / step) * step;
    var x = function (i) { return L + i / (n - 1) * iw; }, y = function (v) { return T + ih - v / yMax * ih; };
    var id = 'g' + (++gid), s = '';
    s += '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0c24f" stop-opacity=".42"/><stop offset="1" stop-color="#f0c24f" stop-opacity="0"/></linearGradient></defs>';
    for (var v = 0; v <= yMax + 1e-6; v += step) {
      s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="rgba(180,200,230,.16)"/>';
      s += '<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" fill="#e3e8f1" font-size="13" font-family="Palatino Linotype,Georgia,serif">' + fmt(v) + '</text>';
    }
    s += '<text transform="translate(14 ' + (T + ih / 2) + ') rotate(-90)" text-anchor="middle" fill="#e3e8f1" font-size="13" font-family="Palatino Linotype,Georgia,serif">' + esc(o.unit) + '</text>';
    s += '<line x1="' + L + '" x2="' + L + '" y1="' + T + '" y2="' + (T + ih) + '" stroke="rgba(220,230,245,.55)"/><line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + (T + ih) + '" y2="' + (T + ih) + '" stroke="rgba(220,230,245,.55)"/>';
    [0, 4, 8, 12, 16, 20].forEach(function (h) {
      s += '<line x1="' + x(h) + '" x2="' + x(h) + '" y1="' + (T + ih) + '" y2="' + (T + ih + 5) + '" stroke="rgba(220,230,245,.55)"/>';
      s += '<text x="' + x(h) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#e3e8f1" font-size="13" font-family="Palatino Linotype,Georgia,serif">' + hourLabel(h) + '</text>';
    });
    var pts = vals.map(function (v, i) { return [x(i), y(v)]; });
    var path = smoothPath(pts);
    s += '<path class="chart-area" d="' + path + ' L' + x(vals.length - 1) + ',' + (T + ih) + ' L' + L + ',' + (T + ih) + 'Z" fill="url(#' + id + ')"/>';
    s += '<path class="chart-line" d="' + path + '" fill="none" stroke="#f6cf4f" stroke-width="3" stroke-linecap="round" style="filter:drop-shadow(0 0 6px rgba(246,207,79,.55))"/>';
    var last = pts[pts.length - 1];
    s += '<circle class="chart-dot" cx="' + last[0] + '" cy="' + last[1] + '" r="5.5" fill="#fff3c4" stroke="#f0c24f" stroke-width="2.5"/>';
    s += '<g class="hover" visibility="hidden"><line class="hl" y1="' + T + '" y2="' + (T + ih) + '" stroke="rgba(240,194,79,.6)" stroke-dasharray="3 3"/><circle class="hc" r="5" fill="#f0c24f"/></g>';
    s += '<rect x="' + L + '" y="' + T + '" width="' + iw + '" height="' + ih + '" fill="transparent" class="hit"/>';
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(o.label) + '">' + s + '</svg><div class="tip" hidden></div>';
    var svg = el.querySelector('svg'), tip = el.querySelector('.tip'), g = svg.querySelector('.hover');
    if (animating()) { var ln = svg.querySelector('.chart-line'), len = ln.getTotalLength(); ln.style.strokeDasharray = len; ln.style.strokeDashoffset = len; ln.addEventListener('animationend', function () { ln.style.strokeDasharray = ''; ln.style.strokeDashoffset = ''; }); }
    svg.querySelector('.hit').addEventListener('mousemove', function (e) {
      var r = svg.getBoundingClientRect(), i = Math.round((e.clientX - r.left - L) / iw * (n - 1));
      i = Math.max(0, Math.min(vals.length - 1, i));
      g.setAttribute('visibility', 'visible');
      g.querySelector('.hl').setAttribute('x1', x(i)); g.querySelector('.hl').setAttribute('x2', x(i));
      g.querySelector('.hc').setAttribute('cx', x(i)); g.querySelector('.hc').setAttribute('cy', y(vals[i]));
      tip.hidden = false; tip.style.left = x(i) + 'px'; tip.style.top = y(vals[i]) + 'px';
      tip.textContent = hhmm(i * 60) + ' · ' + fmt(vals[i]) + ' ' + o.unit;
    });
    svg.querySelector('.hit').addEventListener('mouseleave', function () { g.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  }
  function colChart(el, o) {
    if (!el) return;
    var W = el.clientWidth, H = el.clientHeight; if (W < 50 || H < 50) return;
    var L = 52, Rr = 12, T = 10, B = 26, iw = W - L - Rr, ih = H - T - B;
    var n = o.labels.length;
    var totals = o.labels.map(function (_, i) { return sum(o.series, function (s) { return s.values[i] || 0; }); });
    var maxV = Math.max(o.dp ? 1 : 4, Math.max.apply(null, totals));
    var step = niceStep(maxV * 1.1, Math.max(3, Math.min(5, Math.floor(ih / 28)))); if (!o.dp) step = Math.max(1, Math.round(step));
    var yMax = Math.ceil(maxV * 1.1 / step) * step;
    var bw = iw / n, y = function (v) { return T + ih - v / yMax * ih; };
    var s = '';
    for (var v = 0; v <= yMax + 1e-6; v += step) {
      s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="rgba(180,200,230,.14)"/>';
      s += '<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" fill="#cfd7e4" font-size="12" font-family="Segoe UI,sans-serif">' + fmt(v) + '</text>';
    }
    for (var i = 0; i < n; i++) {
      var base = 0;
      o.series.forEach(function (sr) {
        var vv = sr.values[i] || 0; if (!vv) return;
        s += '<rect class="col" style="--i:' + i + '" x="' + (L + i * bw + bw * 0.16) + '" y="' + y(base + vv) + '" width="' + (bw * 0.68) + '" height="' + Math.max(1, y(base) - y(base + vv)) + '" fill="' + sr.color + '" rx="2"><title>' + esc(o.labels[i] + ' · ' + sr.name + ': ' + fmt(vv, o.dp || 0) + ' ' + (o.unit || '')) + '</title></rect>';
        base += vv;
      });
      if (o.tickEvery && i % o.tickEvery === 0) s += '<text x="' + (L + i * bw + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#cfd7e4" font-size="12" font-family="Segoe UI,sans-serif">' + esc(o.labels[i]) + '</text>';
    }
    s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + (T + ih) + '" y2="' + (T + ih) + '" stroke="rgba(220,230,245,.45)"/>';
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(o.label) + '">' + s + '</svg>';
  }

  /* ---------- fitted (paged) tables and tile grids ---------- */
  function fitBox(id) { return '<div class="fit" id="' + id + '"><div class="fit-body"></div><div class="pager"></div></div>'; }
  function pagerHtml(id, page, pages, from, to, total, noun) {
    if (!total) return '<span>0 ' + noun + '</span>';
    return '<span>' + fmt(from + 1) + '–' + fmt(to) + ' of ' + fmt(total) + ' ' + noun + '</span>' +
      (pages > 1 ? '<button class="btn ghost" type="button" data-pg="' + id + '" data-dir="-1"' + (page <= 0 ? ' disabled' : '') + ' aria-label="Previous page">‹</button><span>' + (page + 1) + ' / ' + pages + '</span><button class="btn ghost" type="button" data-pg="' + id + '" data-dir="1"' + (page >= pages - 1 ? ' disabled' : '') + ' aria-label="Next page">›</button>' : '');
  }
  function fitTable(id, head, rows, empty, noun) {
    var fn = function () {
      var el = document.getElementById(id); if (!el) return;
      var body = el.querySelector('.fit-body');
      body.innerHTML = '<table><thead>' + head + '</thead><tbody>' + (rows[0] || '<tr><td>&nbsp;</td></tr>') + '</tbody></table>';
      var th = body.querySelector('thead').offsetHeight, rh = body.querySelector('tbody tr').offsetHeight || 33;
      var per = Math.max(1, Math.floor((body.clientHeight - th) / rh));
      var pages = Math.max(1, Math.ceil(rows.length / per));
      var page;
      var draw = function () {
        pages = Math.max(1, Math.ceil(rows.length / per)); page = Math.min(pages - 1, Math.max(0, S.pages[id] || 0)); S.pages[id] = page;
        var slice = rows.slice(page * per, page * per + per).map(function (r, k) { return r.replace('<tr', '<tr style="--i:' + k + '"'); });
        body.innerHTML = '<table><thead>' + head + '</thead><tbody>' + (slice.length ? slice.join('') : '<tr><td colspan="20" class="nodata">' + empty + '</td></tr>') + '</tbody></table>';
        el.querySelector('.pager').innerHTML = pagerHtml(id, page, pages, page * per, Math.min(rows.length, page * per + per), rows.length, noun || 'rows');
      };
      draw();
      while (per > 1 && body.scrollHeight > body.clientHeight + 1) { per--; draw(); } // never let a page overflow
    };
    S.layout.push(fn); S.layoutById[id] = fn;
  }
  function fitTiles(id, tiles, minW, tileH, empty, noun) {
    var fn = function () {
      var el = document.getElementById(id); if (!el) return;
      var body = el.querySelector('.fit-body'), gap = 6, padX = 32, padY = 14;
      var cols = Math.max(1, Math.floor((body.clientWidth - padX + gap) / (minW + gap)));
      var rowsN = Math.max(1, Math.floor((body.clientHeight - padY + gap) / (tileH + gap)));
      var draw = function () {
        var per = cols * rowsN, pages = Math.max(1, Math.ceil(tiles.length / per));
        var page = Math.min(pages - 1, Math.max(0, S.pages[id] || 0)); S.pages[id] = page;
        var slice = tiles.slice(page * per, page * per + per);
        body.innerHTML = slice.length ? '<div class="tile-grid" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr));grid-auto-rows:' + tileH + 'px">' + slice.join('') + '</div>' : '<div class="city-note nodata">' + empty + '</div>';
        el.querySelector('.pager').innerHTML = pagerHtml(id, page, pages, page * per, Math.min(tiles.length, page * per + per), tiles.length, noun);
      };
      draw();
      while (rowsN > 1 && body.scrollHeight > body.clientHeight + 1) { rowsN--; draw(); }
    };
    S.layout.push(fn); S.layoutById[id] = fn;
  }

  /* ---------- shared fragments ---------- */
  var SUBS = {
    utilities: [['electricity', 'Electricity'], ['water', 'Water'], ['assets', 'Tanks & Pumps'], ['irrigation', 'Irrigation'], ['streetlights', 'Streetlights']],
    security: [['gates', 'Gates'], ['events', 'Access events'], ['cctv', 'CCTV']],
    satisfaction: [['scores', 'Scores & heatmap'], ['complaints', 'Complaints']],
    sustainability: [['performance', 'Performance'], ['resources', 'Energy & Water'], ['carbon', 'Carbon & Waste'], ['savings', 'Savings']]
  };
  var ALIAS = { pumps: 'assets', tanks: 'assets' };
  function seg(page, cur) {
    return '<nav class="seg" data-seg="' + page + '" aria-label="' + page + ' sections"><span class="seg-ind"></span>' + SUBS[page].map(function (s) {
      return '<a href="#/' + page + '/' + s[0] + '" class="' + (s[0] === cur ? 'on' : '') + '"' + (s[0] === cur ? ' aria-current="page"' : '') + '>' + s[1] + '</a>';
    }).join('') + '</nav>';
  }
  function communitySelect() {
    return '<label>Community <select data-bind="community" aria-label="Community filter"><option value="">All communities</option>' +
      D.communities.map(function (c) { return '<option value="' + c.id + '"' + (S.community === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>';
  }
  function pageHead(title, sub, middle, tools) {
    return '<div class="page-h"><div class="ttl"><h1>' + title + '</h1><p>' + sub + '</p></div><div class="right">' + (middle || '') + '<div class="toolbar">' + (tools || '') + communitySelect() + '</div></div></div>';
  }
  function stat(lbl, v, sub, nav) {
    return '<div class="card stat' + (nav ? ' clickable' : '') + A() + '"' + (nav ? ' data-nav="' + nav + '" role="button" tabindex="0"' : '') + '><div class="s-lbl">' + lbl + '</div><div class="s-val">' + v + '</div><div class="s-sub">' + (sub || '&nbsp;') + '</div></div>';
  }
  function stats(list, cls) { return '<div class="stats ' + (cls || '') + '">' + list.join('') + '</div>'; }
  function panel(title, inner, extra, attrs) {
    return '<div class="card panel' + A() + '"' + (attrs || '') + '><div class="card-h"><h3>' + title + '</h3>' + (extra || '') + '</div>' + inner + '</div>';
  }
  function bars(rows, unit, dp) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.v || 0; })) || 1;
    return '<div class="bars">' + rows.map(function (r, i) {
      return '<div class="bar-row' + (r.sel ? ' sel' : '') + '" style="' + (S.community && !r.sel ? 'opacity:.45' : '') + '"><span>' + esc(r.name) + '</span><div class="track"><div class="fill" style="--i:' + i + ';width:' + ((r.v || 0) / max * 100).toFixed(1) + '%"></div></div><span class="v">' + (r.v == null ? ND : fmt(r.v, dp) + ' ' + unit) + '</span></div>';
    }).join('') + '</div>';
  }
  function scopeName() { return S.community ? D.communityById[S.community].name : 'All communities'; }

  /* ---------- Overview ---------- */
  function kpiCard(key, ic, label, value, nav, feature) {
    return '<button class="kpi' + (feature ? ' feature' : '') + A() + '" data-nav="' + nav + '" data-kpi="' + key + '" type="button"><span class="k-top"><span class="k-ico">' + icon(ic) + '</span><span class="k-lbl">' + label + '</span></span><span class="k-val">' + value + '</span></button>';
  }
  function statusRow(ic, label, value, nav) {
    return '<li><button type="button" data-nav="' + nav + '"><span class="st-ico">' + icon(ic) + '</span><span>' + label + '</span><span class="st-v">' + value + '</span></button></li>';
  }
  /* Overview = the masterplan itself: KPI tabs float on top, community tabs along the bottom.
   * Selecting a community (tab, pin or outline) highlights its area and re-scopes the KPI tabs in place. */
  var MP_W = 1953, MP_H = 805;
  var MPV = { z: 1, x: 0, y: 0 }, mpMoved = false;
  function ptsStr(a) { return a.map(function (p) { return p.join(','); }).join(' '); }
  function spark(vals) {
    var w = 100, h = 26, mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals);
    var pts = vals.map(function (v, i) { return [i / (vals.length - 1) * w, h - 2 - (v - mn) / (mx - mn || 1) * (h - 4)]; });
    var d = smoothPath(pts);
    return '<svg class="kx-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path class="sa" d="' + d + ' L' + w + ',' + h + ' L0,' + h + 'Z"/><path class="sl" d="' + d + '" pathLength="1"/></svg>';
  }
  function kseg(ic, label, value, sub, nav, extra) {
    return '<button type="button" class="kx" data-nav="' + nav + '"><span class="kx-h">' + icon(ic) + '<span>' + label + '</span></span><span class="kx-v k-val">' + value + '</span><span class="kx-s">' + (sub || '&nbsp;') + '</span>' + (extra || '') + '</button>';
  }
  function ovTopHtml(swap) {
    var k = K(), c = S.community && D.communityById[S.community];
    var tab = function (h, l, on) { return '<a href="#/' + h + '" class="ovh-tab' + (on ? ' on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + l + '</a>'; };
    var seg = function (ic, label, value, nav) { return '<button type="button" class="kx" data-nav="' + nav + '">' + icon(ic) + '<span class="kx-t"><span class="kx-l">' + label + '</span><span class="kx-v k-val">' + value + '</span></span></button>'; };
    var frac = function (a, b) { return b ? a + '<small>/' + b + '</small>' : ND; };
    return '<header class="ovh"><a class="ovh-brand" href="#/overview" title="Replay intro video" aria-label="Taj City — replay the intro video"><img src="assets/logo-emblem.png" alt=""></a><span class="ovh-sep" aria-hidden="true"></span><span class="ovh-title">Taj City Operations</span>' +
      '<nav class="ovh-nav" aria-label="Main">' + tab('overview', 'Overview', true) + tab('utilities', 'Utilities') + tab('security', 'Security<span class="t-lg">&nbsp;&amp; Access</span>') + tab('maintenance', 'Maintenance') + tab('satisfaction', '<span class="t-lg">Resident&nbsp;</span>Satisfaction') + tab('sustainability', 'Sustainability') + tab('reports', 'Reports') + '</nav>' +
      '<span class="ovh-gold" aria-hidden="true"></span><span class="ovh-logos"><img src="assets/logos/schneider-electric-deep.png" alt="Schneider Electric" class="lg-se"><span class="ovh-ld" aria-hidden="true"></span><img src="assets/logos/aveva.png" alt="AVEVA" class="lg-av"></span>' +
      '<button class="alarm-pill' + (k.alarms ? ' hot' : '') + '" type="button" data-action="alarms" data-scope="1" aria-label="' + k.alarms + ' active alarms"><b class="k-val">' + k.alarms + '</b>Active alarm' + (k.alarms === 1 ? '' : 's') + '</button>' +
      '<button type="button" class="ovh-theme" role="switch" aria-checked="' + (currentTheme() === 'dark') + '" aria-label="Dark mode" title="Switch light / dark mode"><span class="ovh-th-knob"></span>' +
      '<svg class="th-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>' +
      '<svg class="th-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg></button></header>' +
      '<section class="kbar kpis' + (swap ? ' swap' : '') + '" aria-label="Key indicators · ' + esc(scopeName()) + '">' +
      seg('bolt', 'Power', val(k.powerKw, 'kW'), '#/utilities/electricity') +
      seg('drop', 'Water', val(k.waterM3, 'm³'), '#/utilities/water') +
      seg('sprout', 'Irrigation', frac(k.zonesOn, k.zonesTotal), '#/utilities/irrigation') +
      seg('gate', 'Gates', frac(k.gatesOn, k.gatesTotal), '#/security/gates') +
      seg('idcard', 'Access', val(k.access), '#/security/events') +
      seg('cctv', 'CCTV', frac(k.camsOn, k.camsTotal), '#/security/cctv') +
      seg('lamp', 'Lighting', k.lightsPct == null ? ND : Math.round(k.lightsPct) + '%', '#/utilities/streetlights') +
      seg('clipboard', 'Work orders', val(k.wo), '#/maintenance') +
      '<span class="kx-gap" aria-hidden="true"></span>' +
      seg('smile', 'Resident Satisfaction', satScope().index + '%', '#/satisfaction') +
      seg('leaf', 'Sustainability Index', susScope().index + '%', '#/sustainability') +
      '<span class="kx-note">Simulated readings' + (c ? '<b>' + esc(c.name) + '</b>' : '') + '</span></section>';
  }
  function ovCommHtml() {
    return '<nav class="dock" aria-label="Communities">' +
      '<button type="button" class="ctab all' + (S.community ? '' : ' sel') + '" data-community="" aria-pressed="' + !S.community + '">Whole city</button>' +
      D.communities.map(function (c) {
        var sel = S.community === c.id;
        return '<button type="button" class="ctab' + (sel ? ' sel' : '') + '" data-community="' + c.id + '" data-toggle="1" data-zone="' + c.id + '" aria-pressed="' + sel + '" title="' + fmt(c.powerKw) + ' kW · ' + fmt(c.waterM3) + ' m³">' + esc(c.name) + '</button>';
      }).join('') + '</nav>';
  }
  function viewOverview() {
    var sel = S.community;
    var html = '<div class="ovm' + (sel ? ' has-sel' : '') + '" id="ovm"><div class="mpx" id="mpx"><div class="mpx-bg" aria-hidden="true"></div><div class="mpx-stage" id="mpxStage"><div class="mpx-ext" id="mpxExt" aria-hidden="true"><img class="on-dark" src="assets/masterplan.png" alt="" draggable="false"><img class="on-light" src="assets/masterplan-day.jpg" alt="" draggable="false"></div><div class="mpx-inner" id="mpxInner">' +
      '<img class="on-dark" src="assets/masterplan.png" alt="Taj City masterplan, panoramic night view" draggable="false" width="' + MP_W + '" height="' + MP_H + '">' +
      '<img class="on-light" src="assets/masterplan-day.jpg" alt="Taj City masterplan, morning view" draggable="false" width="' + MP_W + '" height="' + MP_H + '">' +
      '<svg class="mpx-svg" viewBox="0 0 ' + MP_W + ' ' + MP_H + '" preserveAspectRatio="none" aria-hidden="true"><defs><mask id="mpHole" maskUnits="userSpaceOnUse" x="0" y="0" width="' + MP_W + '" height="' + MP_H + '"><rect width="' + MP_W + '" height="' + MP_H + '" fill="#fff"/><polygon id="mpHolePoly" points="' + (sel ? ptsStr(D.communityById[sel].area) : '') + '" fill="#000"/></mask></defs>' +
      '<rect class="mp-dim' + (sel ? ' on' : '') + '" width="' + MP_W + '" height="' + MP_H + '" mask="url(#mpHole)"/>' +
      D.communities.map(function (c) { return '<g class="zg' + (sel === c.id ? ' sel' : '') + '" data-community="' + c.id + '" data-toggle="1" data-zone="' + c.id + '"><polygon class="zp" points="' + ptsStr(c.area) + '"/></g>'; }).join('') + '</svg>' +
      D.communities.map(function (c) {
        return '<button type="button" class="mpin' + (sel === c.id ? ' sel' : '') + '" data-community="' + c.id + '" data-toggle="1" data-zone="' + c.id + '" style="left:' + (c.lbl[0] / MP_W * 100).toFixed(2) + '%;top:' + (c.lbl[1] / MP_H * 100).toFixed(2) + '%"><span class="mpin-dot"></span><span class="mpin-t"><span class="mpin-n">' + esc(c.name) + '</span><span class="mpin-m">' + fmt(c.powerKw) + ' kW · ' + fmt(c.waterM3) + ' m³ · CCTV ' + (c.cams - c.camsOff.length) + '/' + c.cams + '</span><span class="mpin-m">Satisfaction ' + D.insights.sat.byCommunity[c.id].index + '% · Sustainability ' + D.insights.sus.byCommunity[c.id].index + '%</span></span></button>';
      }).join('') +
      '</div></div><div class="mp-legend" id="mpLegend"><i></i>Community outlines (indicative)<span>Scroll to zoom · drag to pan</span></div><div class="mp-z" id="mpZ"><button type="button" data-mz="1.25" aria-label="Zoom in">+</button><button type="button" data-mz="0.8" aria-label="Zoom out">−</button></div></div>' +
      '<div class="ovt' + A() + '" id="ovTop">' + ovTopHtml() + '</div>' +
      '<div class="ovc' + A() + '" id="ovComm">' + ovCommHtml() + '</div></div>';
    S.layout.push(fitOverviewMap);
    return html;
  }
  /* Full-screen map: #mpx covers the whole window; #mpxInner is the image box (base scale MPB.s),
   * panned/zoomed by MPV (x, y = top-left of the image in window px, z = zoom). */
  var MPB = { s: 0, W: 0, H: 0, top: 0, bot: 0, left: 0 };
  function mpClamp() {
    var iw = MP_W * MPB.s * MPV.z, ih = MP_H * MPB.s * MPV.z, W = MPB.W, H = MPB.H;
    var L = MPB.left; // the glass side rail may cover the map's left edge
    MPV.x = iw <= W - L ? L + (W - L - iw) / 2 : Math.min(L, Math.max(W - iw, MPV.x));
    MPV.y = ih <= H ? Math.min(Math.max(MPV.y, 0), H - ih) : Math.min(0, Math.max(H - ih, MPV.y));
  }
  function mpApply() {
    var inner = $('#mpxInner'); if (!inner) return;
    MPV.z = Math.max(1, Math.min(5, MPV.z));
    mpClamp();
    inner.style.transform = 'translate(' + MPV.x + 'px,' + MPV.y + 'px) scale(' + MPV.z + ')';
    inner.style.setProperty('--z', MPV.z);
    var ext = $('#mpxExt'); if (ext) { ext.style.width = inner.style.width; ext.style.height = inner.style.height; ext.style.transform = 'translate(' + MPV.x + 'px,' + (MPV.y + MP_H * MPB.s * MPV.z - 2) + 'px) scale(' + MPV.z + ')'; }
  }
  function mpGlide() { var inner = $('#mpxInner'); if (inner && !REDUCED) { inner.classList.add('glide'); clearTimeout(mpGlide.t); mpGlide.t = setTimeout(function () { inner.classList.remove('glide'); }, 650); } }
  function mpZoom(f, cx, cy, smooth) {
    var nz = Math.max(1, Math.min(5, MPV.z * f));
    MPV.x = cx - (cx - MPV.x) * nz / MPV.z; MPV.y = cy - (cy - MPV.y) * nz / MPV.z; MPV.z = nz;
    if (smooth) mpGlide();
    mpApply();
  }
  // centre the city (or one community) in the free area between the side rail, KPI bar and community dock
  function mpHome(id, smooth) {
    var s0 = MPB.s * MPV.z, c = id && D.communityById[id];
    var midX = MPB.left + (MPB.W - MPB.left) / 2, midY = (MPB.top + MPB.bot) / 2;
    MPV.x = midX - (c ? c.lbl[0] : 927) * s0;
    MPV.y = midY - (c && MPV.z > 1 ? c.lbl[1] : MP_H * 0.57) * s0;
    if (smooth) mpGlide();
    mpApply();
  }
  function fitOverviewMap() {
    var mpx = $('#mpx'), inner = $('#mpxInner'), top = $('#ovTop'), bot = $('#ovComm'); if (!inner) return;
    var W = mpx.clientWidth, H = mpx.clientHeight, s;
    var stacked = getComputedStyle(top).position === 'static';
    if (stacked) { s = W / MP_W; MPB.top = 0; MPB.bot = H; MPB.left = 0; }
    else {
      var r = mpx.getBoundingClientRect(), kb = top.getBoundingClientRect(), dk = bot.getBoundingClientRect();
      MPB.left = kb.left - r.left - 24; MPB.top = kb.bottom - r.top; MPB.bot = dk.top - r.top;
      // the whole original image, edge to edge across the page (beside the icon rail): no crop, no zoom
      MPB.left = 0; s = W / MP_W;
    }
    var changed = Math.abs(MPB.s - s) > 1e-6 || MPB.W !== W || MPB.H !== H;
    MPB.s = s; MPB.W = W; MPB.H = H;
    inner.style.width = MP_W * s + 'px'; inner.style.height = MP_H * s + 'px';
    if (changed) { if (stacked) { MPV.x = 0; MPV.y = 0; mpApply(); } else mpHome(MPV.z > 1 ? S.community : null, false); } else mpApply();
    // fill any space above / below the picture with its own edge colours so the page reads as one image
    var iy = MPV.y, ih = MP_H * s * MPV.z;
    var day = currentTheme() === 'light', cTop = day ? '#dbbba1' : '#212e45', cBot = day ? '#c4a585' : '#0c111a';
    mpx.style.backgroundImage = stacked ? '' : 'linear-gradient(180deg, ' + cTop + ' 0, ' + cTop + ' ' + Math.max(0, iy + 2) + 'px, ' + cBot + ' ' + Math.max(0, iy + ih - 2) + 'px, ' + cBot + ' 100%)';
    mpx.style.setProperty('--scrim-top', MPB.top + 'px');
    mpx.style.setProperty('--scrim-bot', (H - MPB.bot) + 'px');
    if (!stacked) {
      $('#mpZ').style.top = (MPB.top + (MPB.bot - MPB.top) / 2 - 57) + 'px';
      var lg = $('#mpLegend'); lg.style.top = (MPB.top + 14) + 'px'; lg.style.left = (MPB.left + 24) + 'px';
    } else { $('#mpZ').style.top = '10px'; var lg2 = $('#mpLegend'); lg2.style.top = '10px'; lg2.style.left = '10px'; }
  }
  function initOverviewMap() {
    var mpx = $('#mpx'); if (!mpx) return;
    mpx.addEventListener('wheel', function (e) { e.preventDefault(); var r = mpx.getBoundingClientRect(); mpZoom(e.deltaY < 0 ? 1.15 : 0.87, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    var drag = null;
    mpx.addEventListener('pointerdown', function (e) { if (e.target.closest('button') || e.button) return; mpMoved = false; drag = { x: e.clientX, y: e.clientY, ox: MPV.x, oy: MPV.y, id: e.pointerId, on: false }; });
    mpx.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) { if (Math.abs(dx) + Math.abs(dy) < 5 || (MPV.z <= 1 && MP_W * MPB.s <= MPB.W + 1)) return; drag.on = true; mpMoved = true; mpx.setPointerCapture(drag.id); mpx.classList.add('drag'); }
      MPV.x = drag.ox + dx; MPV.y = drag.oy + dy; mpApply();
    });
    var end = function () { if (drag && drag.on) setTimeout(function () { mpMoved = false; }, 0); drag = null; mpx.classList.remove('drag'); };
    mpx.addEventListener('pointerup', end); mpx.addEventListener('pointercancel', end);
    $$('[data-mz]', mpx).forEach(function (b) { b.addEventListener('click', function () { var f = +b.dataset.mz; if (!f) { MPV.z = 1; mpHome(null, true); } else mpZoom(f, MPB.left + (MPB.W - MPB.left) / 2, (MPB.top + MPB.bot) / 2, true); }); });
  }
  function patchOverview() {
    var sel = S.community;
    $('#ovTop').innerHTML = ovTopHtml(true);
    $('#ovComm').innerHTML = ovCommHtml();
    $('#ovm').classList.toggle('has-sel', !!sel);
    $$('#mpx [data-zone]').forEach(function (el) { el.classList.toggle('sel', el.dataset.zone === sel); });
    $('#mpHolePoly').setAttribute('points', sel ? ptsStr(D.communityById[sel].area) : '');
    $('#mpx .mp-dim').classList.toggle('on', !!sel);
    renderFoot();
    countUp($('#ovTop .kpis'));
    fitOverviewMap();
    // bring the chosen community into view if it is off screen or the map is zoomed in
    if (getComputedStyle($('#ovTop')).position !== 'static') {
      var c = sel && D.communityById[sel], px = c ? MPV.x + c.lbl[0] * MPB.s * MPV.z : 0;
      if (MPV.z > 1) mpHome(sel, true); else if (c && (px < MPB.left + 100 || px > MPB.W - 100)) mpHome(null, true);
    }
  }

  /* ---------- Utilities ---------- */
  function viewUtilities(sub) {
    var k = K();
    var h = '<div class="page">' + pageHead('Utilities', esc(scopeName()), seg('utilities', sub)) + '<div class="body rows-sx">';
    if (sub === 'electricity') {
      var pw = scopedPower(), energy = D.energyTodayKwh * k.pShare, peak = Math.max.apply(null, pw), peakAt = pw.indexOf(peak);
      h += stats([stat('Current demand', val(k.powerKw, 'kW'), 'at ' + hhmm(SNAP) + ' Cairo'), stat('Peak demand today', val(peak, 'kW'), 'at ' + hhmm(peakAt * 60)),
        stat('Consumption today', val(energy, 'kWh'), '00:00–' + hhmm(SNAP) + ' Cairo'), stat('Average demand', val(energy / (SNAP / 60), 'kW'), 'since midnight')]) +
        '<div class="split s-2-1">' + panel('Demand today (kW)', '<div class="chart-box" id="uPower"></div>') +
        panel('Demand by community', bars(D.communities.map(function (c) { return { name: c.name, v: c.powerKw, sel: S.community === c.id }; }), 'kW')) + '</div>';
      S.layout.push(function () { lineChart($('#uPower'), { values: pw, slots: 24, unit: 'kW', label: 'Power demand today' }); });
    } else if (sub === 'water') {
      var wt = scopedWater(), wp = Math.max.apply(null, wt), wpAt = wt.indexOf(wp);
      h += stats([stat('Water used today', val(k.waterM3, 'm³'), '00:00–' + hhmm(SNAP) + ' Cairo'), stat('Current flow', val(wt[wt.length - 1], 'm³/h', 1), 'last hour to ' + hhmm(SNAP)),
        stat('Peak hour', val(wp, 'm³', 1), hhmm(wpAt * 60) + '–' + hhmm(wpAt * 60 + 60)), stat('Average flow', val(k.waterM3 / (SNAP / 60), 'm³/h', 1), 'since midnight')]) +
        '<div class="split s-2-1">' + panel('Hourly consumption (m³)', '<div class="chart-box" id="uWater"></div>') +
        panel('Consumption by community', bars(D.communities.map(function (c) { return { name: c.name, v: c.waterM3, sel: S.community === c.id }; }), 'm³')) + '</div>';
      S.layout.push(function () { colChart($('#uWater'), { labels: wt.map(function (_, i) { return hhmm(i * 60); }), series: [{ name: 'Water', color: '#5fb2ff', values: wt }], unit: 'm³', dp: 1, tickEvery: 3, label: 'Hourly water consumption' }); });
    } else if (sub === 'assets') {
      var flow = sum(D.pumps, function (p) { return p.flow || 0; });
      var lv = D.tanks.filter(function (t) { return t.level != null; });
      var cw = !!S.community;
      h += stats([stat('Pumps online', cw ? ND : D.pumps.filter(function (p) { return p.online; }).length + '/' + D.pumps.length, cw ? 'metered city-wide' : 'at ' + hhmm(SNAP)),
        stat('Pumped flow', cw ? ND : val(flow, 'm³/h', 1), cw ? 'metered city-wide' : 'running pumps'),
        stat('Average tank level', cw ? ND : fmt(sum(lv, function (t) { return t.level; }) / lv.length) + '%', cw ? 'metered city-wide' : lv.length + ' of ' + D.tanks.length + ' tanks reporting'),
        stat('Stored water', cw ? ND : val(sum(lv, function (t) { return t.capacity * t.level / 100; }), 'm³'), cw ? 'metered city-wide' : 'reporting tanks')]);
      if (cw) {
        h += '<div class="card panel city-note' + A() + '"><div><b>No data</b> for ' + esc(scopeName()) + '.<br>Tanks and pumps serve the whole city and are metered city-wide.<br><br><button class="btn" type="button" data-community="">Show all communities</button></div></div>';
      } else {
        var tanks = '<div class="tanks">' + D.tanks.map(function (t) {
          return '<div class="tank"><div class="vessel">' + (t.level == null ? '' : '<i style="height:' + t.level + '%"></i>') + '</div><div><div class="note">' + t.id + ' · ' + esc(t.name) + '</div><div class="t-v">' + (t.level == null ? ND : t.level + '%') + '</div><div class="note">' + (t.level == null ? esc(t.note) : fmt(t.capacity * t.level / 100) + ' of ' + fmt(t.capacity) + ' m³') + '</div></div></div>';
        }).join('') + '</div>';
        h += '<div class="split s-1-1">' + panel(icon('tank') + 'Tank levels', tanks, '', ' id="tanks"') + panel(icon('pump') + 'Pump status', fitBox('tPumps'), '', ' id="pumps"') + '</div>';
        fitTable('tPumps', '<tr><th>Pump</th><th>Name</th><th>Status</th><th class="num">Flow (m³/h)</th><th class="num">kW</th><th class="num">Run h</th></tr>',
          D.pumps.map(function (p) { return '<tr><td>' + p.id + '</td><td>' + esc(p.name) + '</td><td><span class="dot ' + (p.online ? 'on' : 'off') + '"></span>' + p.status + (p.since ? ' since ' + hhmm(p.since) : '') + '</td><td class="num">' + val(p.flow, '', 1) + '</td><td class="num">' + val(p.kw) + '</td><td class="num">' + fmt(p.hours, 1) + '</td></tr>'; }), 'No pumps', 'pumps');
      }
    } else if (sub === 'irrigation') {
      var cyc = D.cycles.filter(inScope).slice().sort(function (a, b) { return a.start - b.start; }), zones = D.zones.filter(inScope);
      var next = cyc.filter(function (c) { return c.status === 'Scheduled'; })[0];
      h += stats([stat('Cycle completion', k.cycTotal ? k.cycDone + '/' + k.cycTotal : ND, k.cycTotal ? Math.round(k.cycDone / k.cycTotal * 100) + '% of today\'s schedule' : ''),
        stat('Zones online', k.zonesTotal ? k.zonesOn + '/' + k.zonesTotal : ND, ''),
        stat('Skipped cycles', val(cyc.filter(function (c) { return c.status === 'Skipped'; }).length), 'controller offline'),
        stat('Next scheduled', next ? hhmm(next.start) : ND, next ? next.zone + ' · ' + cname(next.community) : 'none remaining today')]) +
        '<div class="split s-3-2">' + panel('Today\'s schedule', fitBox('tCycles')) + panel('Zones', fitBox('tZones')) + '</div>';
      fitTable('tCycles', '<tr><th>Cycle</th><th>Community</th><th>Zone</th><th>Start</th><th class="num">Duration</th><th>Status</th></tr>', cyc.map(function (c) {
        var cls = c.status === 'Complete' ? 'on' : c.status === 'Skipped' ? 'off' : 'na';
        return '<tr><td>' + c.id + '</td><td>' + cname(c.community) + '</td><td>' + c.zone + '</td><td>' + hhmm(c.start) + '</td><td class="num">' + c.durationMin + ' min</td><td title="' + esc(c.note) + '"><span class="dot ' + cls + '"></span>' + c.status + (c.note ? ' <span class="note">· ' + esc(c.note) + '</span>' : '') + '</td></tr>';
      }), 'No cycles', 'cycles');
      fitTiles('tZones', zones.map(function (z) {
        return '<div class="zone' + (z.online ? '' : ' off') + '" title="' + esc(z.name) + '"><b>' + z.id + '</b> <span class="dot ' + (z.online ? 'on' : 'off') + '" style="margin-left:4px"></span>' + (z.online ? 'Online' : 'Offline') + '<span class="note">' + esc(z.name) + '</span></div>';
      }), 150, 50, 'No zones', 'zones');
    } else {
      var circuits = D.lightCircuits.filter(inScope), cOff = circuits.filter(function (c) { return c.off > 0; });
      h += stats([stat('Availability', k.lightsPct == null ? ND : fmt(k.lightsPct, 1) + '%', 'at ' + hhmm(SNAP) + ' Cairo'), stat('Luminaires online', fmt(k.lightsOn) + '/' + fmt(k.lights), ''),
        stat('Luminaires out', val(k.lights - k.lightsOn), ''), stat('Circuits with faults', cOff.length + '/' + circuits.length, '')]) +
        '<div class="split s-1-1">' + panel('Availability by community', bars(D.communities.map(function (c) { return { name: c.name, v: (c.lights - c.lightsOff) / c.lights * 100, sel: S.community === c.id }; }), '%', 1)) +
        panel('Circuits', fitBox('tCircuits')) + '</div>';
      fitTable('tCircuits', '<tr><th>Circuit</th><th>Community</th><th class="num">Luminaires</th><th class="num">Out</th><th class="num">Availability</th></tr>',
        circuits.slice().sort(function (a, b) { return b.off - a.off; }).map(function (c) { return '<tr><td>' + c.id + '</td><td>' + cname(c.community) + '</td><td class="num">' + c.total + '</td><td class="num' + (c.off ? ' warn' : '') + '">' + c.off + '</td><td class="num">' + fmt((c.total - c.off) / c.total * 100, 1) + '%</td></tr>'; }), 'No circuits', 'circuits');
    }
    return h + '</div></div>';
  }

  /* ---------- Security ---------- */
  function winEvents(withResult) {
    var f = toMin(S.sec.from), t = toMin(S.sec.to);
    return D.events.filter(function (e) {
      return inScope(e) && (S.sec.gate === 'all' || e.gate === S.sec.gate) && e.t >= f && e.t <= t + 0.999 && (!withResult || S.sec.result === 'all' || e.result === S.sec.result);
    });
  }
  function viewSecurity(sub) {
    var gates = D.gates.filter(inScope);
    var filters = '<div class="card filterbar' + A() + '"><div class="toolbar"><label>Gate <select data-bind="sec.gate"><option value="all">All gates</option>' + gates.map(function (g) { return '<option value="' + g.id + '"' + (S.sec.gate === g.id ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>From <input type="time" data-bind="sec.from" value="' + S.sec.from + '" min="00:00" max="' + hhmm(SNAP) + '"></label>' +
      '<label>To <input type="time" data-bind="sec.to" value="' + S.sec.to + '" min="00:00" max="' + hhmm(SNAP) + '"></label>' +
      '<label>Result <select data-bind="sec.result"><option value="all">All</option><option' + (S.sec.result === 'Granted' ? ' selected' : '') + '>Granted</option><option' + (S.sec.result === 'Denied' ? ' selected' : '') + '>Denied</option></select></label>' +
      '<button class="btn ghost" type="button" data-preset="60">Last hour</button><button class="btn ghost" type="button" data-preset="180">Last 3 h</button><button class="btn ghost" type="button" data-preset="day">Full day</button></div>' +
      '<span class="note">Window ' + S.sec.from + '–' + S.sec.to + ' Cairo (' + M.offset + '), ' + dateLabel(M.snapshotDate) + ' · status as at ' + hhmm(SNAP) + '</span></div>';
    var h = '<div class="page">' + pageHead('Security', esc(scopeName()), seg('security', sub)) + filters + '<div class="body rows-sx">';
    var allWin = winEvents(false), ev = winEvents(true);
    var winDen = allWin.filter(function (e) { return e.result === 'Denied'; }).length;
    if (sub === 'gates') {
      var shown = gates.filter(function (g) { return S.sec.gate === 'all' || g.id === S.sec.gate; });
      h += stats([stat('Gates online', shown.filter(function (g) { return g.online; }).length + '/' + shown.length, 'connectivity at ' + hhmm(SNAP)),
        stat('Barriers open', shown.filter(function (g) { return g.barrier === 'Open'; }).length + '/' + shown.length, ''),
        stat('Events in window', fmt(allWin.length), '', '#/security/events'),
        stat('Denied in window', '<span class="' + (winDen ? 'bad' : '') + '">' + fmt(winDen) + '</span>', '', '#/security/events?result=Denied')]);
      h += '<div class="gates">' + shown.map(function (g) {
        var ge = allWin.filter(function (e) { return e.gate === g.id; }), gd = ge.filter(function (e) { return e.result === 'Denied'; }).length, lastE = ge[ge.length - 1], open = g.barrier === 'Open';
        return '<div class="card gate-card clickable' + A() + '" data-gate="' + g.id + '" role="button" tabindex="0" title="Show this gate\'s access events"><h4>' + esc(g.name) + '</h4>' +
          '<div class="row"><span>Connectivity</span><span><span class="dot ' + (g.online ? 'on' : 'off') + '"></span>' + (g.online ? 'Online' : 'Offline') + '</span></div>' +
          '<div class="row"><span>Barrier position</span><span class="barrier"><svg viewBox="0 0 34 14"><rect x="0" y="6" width="5" height="8" fill="#9eadc4"/><line class="arm" x1="3" y1="7" x2="33" y2="7" stroke="#f0c24f" stroke-width="2.4" style="transform:rotate(' + (open ? -38 : 0) + 'deg)"/></svg>' + g.barrier + '</span></div>' +
          '<div class="row"><span>Last heartbeat</span><span>' + hhmm(g.heartbeat) + '</span></div>' +
          '<div class="row"><span>Events in window</span><span>' + fmt(ge.length) + ' · <span class="ok">' + fmt(ge.length - gd) + '</span> / <span class="' + (gd ? 'bad' : '') + '">' + gd + ' denied</span></span></div>' +
          '<div class="row"><span>Last event</span><span>' + (lastE ? hhmm(lastE.t) + ' · ' + lastE.result : ND) + '</span></div></div>';
      }).join('') + '</div>';
    } else if (sub === 'events') {
      var f = toMin(S.sec.from), t = toMin(S.sec.to), h0 = Math.floor(f / 60), h1 = Math.min(Math.floor(t / 60), Math.floor((SNAP - 1) / 60));
      var hrs = []; for (var i = h0; i <= h1; i++) hrs.push(i);
      var gS = hrs.map(function (x) { return ev.filter(function (e) { return Math.floor(e.t / 60) === x && e.result === 'Granted'; }).length; });
      var dS = hrs.map(function (x) { return ev.filter(function (e) { return Math.floor(e.t / 60) === x && e.result === 'Denied'; }).length; });
      h += stats([stat('Events in window', fmt(allWin.length), S.sec.result === 'all' ? '' : fmt(ev.length) + ' ' + S.sec.result.toLowerCase() + ' shown'), stat('Granted', fmt(allWin.length - winDen), ''),
        stat('Denied', '<span class="' + (winDen ? 'bad' : '') + '">' + fmt(winDen) + '</span>', ''), stat('Denial rate', allWin.length ? fmt(winDen / allWin.length * 100, 2) + '%' : ND, '')]) +
        '<div class="split s-2-1">' + panel('Event log', fitBox('tEvents'), '<span class="note">newest first</span>', ' id="events"') +
        panel('Events per hour', '<div class="chart-box" id="sEvents"></div>', '<span class="legend"><span><i style="background:#f0c24f"></i>Granted</span><span><i style="background:#ff6b6b"></i>Denied</span></span>') + '</div>';
      fitTable('tEvents', '<tr><th>Time</th><th>Event</th><th>Gate</th><th>Community</th><th>Credential</th><th>Dir.</th><th>Result</th><th>Reason</th></tr>', ev.slice().reverse().map(function (e) {
        return '<tr><td>' + hhmm(e.t) + '</td><td>' + e.id + '</td><td>' + e.gate + '</td><td>' + cname(e.community) + '</td><td>' + esc(e.type) + ' <span class="note">' + esc(e.credential) + '</span></td><td>' + e.dir + '</td><td class="' + (e.result === 'Denied' ? 'bad' : 'ok') + '">' + e.result + '</td><td>' + esc(e.reason) + '</td></tr>';
      }), 'No events match these filters', 'events');
      S.layout.push(function () { colChart($('#sEvents'), { labels: hrs.map(function (x) { return hhmm(x * 60); }), series: [{ name: 'Granted', color: '#f0c24f', values: gS }, { name: 'Denied', color: '#ff6b6b', values: dS }], unit: 'events', tickEvery: hrs.length > 12 ? 4 : hrs.length > 6 ? 2 : 1, label: 'Access events per hour' }); });
    } else {
      var gObj = S.sec.gate === 'all' ? null : D.gates.filter(function (g) { return g.id === S.sec.gate; })[0];
      var cams = D.cameras.filter(function (c) { return inScope(c) && (!gObj || c.community === gObj.community); });
      var on = cams.filter(function (c) { return c.online; }).length, gc = cams.filter(function (c) { return c.gate; });
      var shownC = cams.filter(function (c) { return S.sec.cam === 'all' || !c.online; }).sort(function (a, b) { return a.online - b.online; });
      h += stats([stat('Cameras online', on + '/' + cams.length, gObj ? 'cameras in ' + cname(gObj.community) : ''), stat('Availability', cams.length ? fmt(on / cams.length * 100, 1) + '%' : ND, 'at ' + hhmm(SNAP)),
        stat('Offline', '<span class="' + (cams.length - on ? 'bad' : '') + '">' + (cams.length - on) + '</span>', ''), stat('Gate cameras online', gc.filter(function (c) { return c.online; }).length + '/' + gc.length, '')]) +
        panel('Cameras', fitBox('tCams'), '<div class="toolbar"><label>Show <select data-bind="sec.cam"><option value="all">All cameras</option><option value="offline"' + (S.sec.cam === 'offline' ? ' selected' : '') + '>Offline only</option></select></label></div>', ' id="cctv"');
      fitTiles('tCams', shownC.map(function (c) {
        return '<div class="cam' + (c.online ? '' : ' off') + '" title="' + esc(c.id + ' · ' + cname(c.community) + ' · ' + c.area) + '"><b><span class="dot ' + (c.online ? 'on' : 'off') + '"></span>' + c.id + '</b><small>' + c.area + (c.gate ? ' · ' + c.gate : '') + ' · ' + (c.online ? 'Online' : 'Off since ' + hhmm(c.lastSeen)) + '</small></div>';
      }), 132, 42, 'No cameras match these filters', 'cameras');
    }
    return h + '</div></div>';
  }

  /* ---------- Maintenance ---------- */
  var PRI = ['Critical', 'High', 'Medium', 'Low'];
  function assetLink(a) {
    if (/^P-|^T-/.test(a)) return '#/utilities/assets';
    if (/^IZ-/.test(a)) return '#/utilities/irrigation';
    if (/^SL-/.test(a)) return '#/utilities/streetlights';
    if (/^CAM-/.test(a)) return '#/security/cctv';
    if (/^G\d/.test(a)) return '#/security/gates';
    return '#/maintenance';
  }
  function ageH(o) { var days = (Date.parse(M.snapshotDate) - Date.parse(o[0])) / 864e5; return Math.max(0, Math.round((days * 1440 + SNAP - o[1]) / 60)); }
  function viewMaintenance() {
    var teams = D.workOrders.map(function (w) { return w.team; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
    var statuses = ['Open', 'Assigned', 'In progress', 'On hold'];
    function opt(list, cur) { return '<option value="all">All</option>' + list.map(function (x) { return '<option' + (cur === x ? ' selected' : '') + '>' + x + '</option>'; }).join(''); }
    var tools = '<label>Priority <select data-bind="mx.priority">' + opt(PRI, S.mx.priority) + '</select></label><label>Status <select data-bind="mx.status">' + opt(statuses, S.mx.status) + '</select></label><label>Team <select data-bind="mx.team">' + opt(teams, S.mx.team) + '</select></label>';
    var scoped = D.workOrders.filter(inScope);
    var wos = scoped.filter(function (w) { return (S.mx.priority === 'all' || w.priority === S.mx.priority) && (S.mx.status === 'all' || w.status === S.mx.status) && (S.mx.team === 'all' || w.team === S.mx.team); })
      .sort(function (a, b) { return PRI.indexOf(a.priority) - PRI.indexOf(b.priority) || ageH(a.opened) - ageH(b.opened); });
    var h = '<div class="page">' + pageHead('Maintenance', 'Open work orders · ' + esc(scopeName()), '', tools) + '<div class="body rows-sx">' +
      stats([stat('Open work orders', fmt(scoped.length), S.community ? 'city-wide orders excluded' : 'all teams'),
        stat('Critical / High', fmt(scoped.filter(function (w) { return w.priority === 'Critical' || w.priority === 'High'; }).length), ''),
        stat('In progress', fmt(scoped.filter(function (w) { return w.status === 'In progress'; }).length), ''),
        stat('On hold', fmt(scoped.filter(function (w) { return w.status === 'On hold'; }).length), '')]) +
      panel('Work orders', fitBox('tWO'), '<span class="note">sorted by priority, newest first</span>') + '</div></div>';
    fitTable('tWO', '<tr><th>Work order</th><th>Description</th><th>Affected asset</th><th>Community</th><th>Priority</th><th>Assigned team</th><th>Status</th><th>Opened (Cairo)</th><th class="num">Age</th></tr>', wos.map(function (w) {
      return '<tr><td>' + w.id + '</td><td>' + esc(w.title) + '</td><td><a href="' + assetLink(w.asset) + '" style="color:var(--gold)">' + w.asset + '</a></td><td>' + cname(w.community) + '</td><td><span class="tag-s ' + w.priority + '">' + w.priority + '</span></td><td>' + esc(w.team) + '</td><td>' + w.status + '</td><td>' + dateLabel(w.opened[0]) + ' ' + hhmm(w.opened[1]) + '</td><td class="num">' + ageH(w.opened) + ' h</td></tr>';
    }), 'No work orders match these filters', 'work orders');
    return h;
  }

  /* ---------- Reports ---------- */
  function repRows() {
    var f = S.rep.from <= S.rep.to ? S.rep.from : S.rep.to, t = S.rep.from <= S.rep.to ? S.rep.to : S.rep.from;
    var rows = D.daily.filter(function (r) { return r.date >= f && r.date <= t && inScope(r); });
    if (S.rep.group === 'community') return rows.map(function (r) { return Object.assign({ scope: cname(r.community) }, r); });
    var byDate = {};
    rows.forEach(function (r) {
      var c = D.communityById[r.community];
      var a = byDate[r.date] || (byDate[r.date] = { date: r.date, scope: scopeName(), partial: r.partial, energyKwh: 0, peakKw: 0, waterM3: 0, cyclesPlanned: 0, cyclesDone: 0, accessGranted: 0, accessDenied: 0, woOpened: 0, woClosed: 0, _l: 0, _lw: 0, _c: 0, _cw: 0 });
      ['energyKwh', 'peakKw', 'waterM3', 'cyclesPlanned', 'cyclesDone', 'accessGranted', 'accessDenied', 'woOpened', 'woClosed'].forEach(function (k) { a[k] += r[k]; });
      a._l += r.lightsPct * c.lights; a._lw += c.lights; a._c += r.cctvPct * c.cams; a._cw += c.cams;
    });
    return Object.keys(byDate).sort().map(function (d) {
      var a = byDate[d];
      if (!S.community && d === M.snapshotDate) { a.woOpened += D.workOrders.filter(function (w) { return !w.community && w.opened[0] === d; }).length; a.woClosed += D.closedToday._city; }
      a.lightsPct = a._l / a._lw; a.cctvPct = a._c / a._cw;
      return a;
    });
  }
  var CSV_COLS = [['date', 'date'], ['scope', 'scope'], ['energy_kwh', 'energyKwh'], ['peak_demand_kw', 'peakKw'], ['water_m3', 'waterM3'], ['irrigation_cycles_planned', 'cyclesPlanned'], ['irrigation_cycles_completed', 'cyclesDone'], ['access_granted', 'accessGranted'], ['access_denied', 'accessDenied'], ['work_orders_opened', 'woOpened'], ['work_orders_closed', 'woClosed'], ['streetlight_availability_pct', 'lightsPct'], ['cctv_availability_pct', 'cctvPct']];
  function buildCsv() {
    var lines = [CSV_COLS.map(function (c) { return c[0]; }).concat(['day_coverage_cairo', 'timezone', 'reading_type']).join(',')];
    repRows().forEach(function (r) {
      lines.push(CSV_COLS.map(function (c) { var v = r[c[1]]; if (typeof v === 'number') v = /Pct$/.test(c[1]) ? Math.round(v * 10) / 10 : Math.round(v); v = v == null ? 'No data' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; })
        .concat([r.partial ? '00:00-' + hhmm(SNAP) : '00:00-24:00', M.timezone, M.source]).join(','));
    });
    return lines.join('\r\n') + '\r\n';
  }
  function exportCsv() {
    var blob = new Blob(['﻿' + buildCsv()], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'taj-city-report_' + S.rep.from + '_to_' + S.rep.to + '_' + (S.community || 'all-communities') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function viewReports() {
    var min = addDays(M.snapshotDate, -29), max = M.snapshotDate;
    var lo = S.rep.from <= S.rep.to ? S.rep.from : S.rep.to, hi = S.rep.from <= S.rep.to ? S.rep.to : S.rep.from;
    var tools = '<label>From <input type="date" data-bind="rep.from" value="' + S.rep.from + '" min="' + min + '" max="' + max + '"></label>' +
      '<label>To <input type="date" data-bind="rep.to" value="' + S.rep.to + '" min="' + min + '" max="' + max + '"></label>' +
      '<label>Rows <select data-bind="rep.group"><option value="day">Daily totals</option><option value="community"' + (S.rep.group === 'community' ? ' selected' : '') + '>By day &amp; community</option></select></label>';
    var exp = '<button class="btn solid" type="button" data-action="csv"><span style="display:inline-flex;gap:6px;align-items:center"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">' + ICONS.download + '</svg>Export CSV</span></button>';
    var rows = repRows();
    var tot = function (k) { return sum(rows, function (r) { return r[k]; }); };
    var avg = function (k) { return rows.length ? tot(k) / rows.length : null; };
    var planned = tot('cyclesPlanned');
    var byC = S.rep.group === 'community';
    var h = '<div class="page">' + pageHead('Reports', dateLabel(lo) + ' – ' + dateLabel(hi) + ' · ' + esc(scopeName()), '', tools + exp) + '<div class="body rows-sx">' +
      stats([stat('Energy', rows.length ? fmt(tot('energyKwh') / 1000, 1) + ' MWh' : ND, ''),
        stat('Water', rows.length ? fmt(tot('waterM3')) + ' m³' : ND, ''),
        stat('Irrigation completion', planned ? fmt(tot('cyclesDone') / planned * 100, 1) + '%' : ND, planned ? fmt(tot('cyclesDone')) + ' of ' + fmt(planned) + ' cycles' : ''),
        stat('Access granted', rows.length ? fmt(tot('accessGranted')) : ND, ''),
        stat('Access denied', rows.length ? fmt(tot('accessDenied')) : ND, ''),
        stat('Work orders opened / closed', rows.length ? fmt(tot('woOpened')) + ' / ' + fmt(tot('woClosed')) : ND, ''),
        stat('Streetlight availability', rows.length ? fmt(avg('lightsPct'), 1) + '%' : ND, 'average'),
        stat('CCTV availability', rows.length ? fmt(avg('cctvPct'), 1) + '%' : ND, 'average')], 's8') +
      '<div class="split s-2-1 rep">' + panel('Daily summary', fitBox('tRep'), '<span class="note">Cairo calendar days' + (hi >= M.snapshotDate ? ' · ' + dateLabel(M.snapshotDate) + ' to ' + hhmm(SNAP) : '') + '</span>') +
      panel(icon('facts') + 'Project Facts', '<div class="facts">' + D.facts.map(function (f) { return '<div class="fact"><div class="f-l">' + esc(f.label) + '</div><div class="f-v">' + esc(f.value) + '</div>' + (f.source ? '<div class="f-s">' + esc(f.source) + '</div>' : '') + '</div>'; }).join('') + '</div>', '<span class="note">not simulated</span>', ' id="facts"') +
      '</div></div></div>';
    fitTable('tRep', '<tr><th>Date</th>' + (byC ? '<th>Community</th>' : '') + '<th class="num">Energy kWh</th><th class="num">Peak kW</th><th class="num">Water m³</th><th class="num">Cycles</th><th class="num">Granted</th><th class="num">Denied</th><th class="num">WO +/−</th><th class="num">Lights</th><th class="num">CCTV</th></tr>', rows.slice().reverse().map(function (r) {
      return '<tr><td>' + dateLabel(r.date) + (r.partial ? ' <span class="note">to ' + hhmm(SNAP) + '</span>' : '') + '</td>' + (byC ? '<td>' + esc(r.scope) + '</td>' : '') + '<td class="num">' + fmt(r.energyKwh) + '</td><td class="num">' + fmt(r.peakKw) + '</td><td class="num">' + fmt(r.waterM3) + '</td><td class="num">' + r.cyclesDone + '/' + r.cyclesPlanned + '</td><td class="num">' + fmt(r.accessGranted) + '</td><td class="num">' + r.accessDenied + '</td><td class="num">' + r.woOpened + ' / ' + r.woClosed + '</td><td class="num">' + fmt(r.lightsPct, 1) + '%</td><td class="num">' + fmt(r.cctvPct, 1) + '%</td></tr>';
    }), 'No data for this range', 'rows');
    return h;
  }

  /* ---------- Resident Satisfaction & Sustainability (simulated, see js/insights.js) ---------- */
  var INS = { svc: '', cat: '' };
  var IN = D.insights;
  function infraOn(key) { var f = IN.config.infrastructure.filter(function (x) { return x.key === key; })[0]; return !f || f.enabled !== false; }
  function satScope() { return S.community ? IN.sat.byCommunity[S.community] : IN.sat.city; }
  function susScope() {
    var v = S.community ? IN.sus.byCommunity[S.community] : IN.sus.city, o = {};
    Object.keys(v).forEach(function (k) { o[k] = v[k]; });
    if (!infraOn('pv')) o.renewable = null; if (!infraOn('tse')) o.reuse = null; if (!infraOn('waste')) o.recycling = null;
    return o;
  }
  function pct(v, dp) { return v == null ? ND : fmt(v, dp == null ? (v % 1 ? 1 : 0) : dp) + '%'; }
  function simNote() { return '<span class="note sim">Simulated</span>'; }
  function legend(series) { return '<span class="lgd">' + series.map(function (s) { return '<span><i style="background:' + s.color + (s.dash ? ';opacity:.7' : '') + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</span>'; }
  // monthly multi-series line chart with hover read-out of every series
  function mChart(el, o) {
    if (!el) return;
    var W = el.clientWidth, H = el.clientHeight; if (W < 50 || H < 50) return;
    var L = 52, Rr = 14, T = 12, B = 24, iw = W - L - Rr, ih = H - T - B, n = o.labels.length;
    var all = []; o.series.forEach(function (s) { s.values.forEach(function (v) { if (v != null) all.push(v); }); }); if (o.target != null) all.push(o.target);
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), tc = Math.max(3, Math.min(6, Math.floor(ih / 30)));
    var floor0 = o.zero ? 0 : Math.max(0, lo - (hi - lo) * 0.35);
    var step = niceStep(Math.max(hi - floor0, hi * 0.02) * 1.1, tc);
    var yMin = o.zero ? 0 : Math.max(0, Math.floor(floor0 / step) * step), yMax = Math.ceil((hi + (hi - yMin) * 0.05) / step) * step; if (yMax <= yMin) yMax = yMin + step;
    var x = function (i) { return L + (i + 0.5) * iw / n; }, y = function (v) { return T + ih - (v - yMin) / (yMax - yMin) * ih; };
    var u = function (v) { return fmt(v, o.dp || 0) + (o.unit === '%' ? '%' : ' ' + o.unit); };
    var id = 'g' + (++gid), s = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0c24f" stop-opacity=".32"/><stop offset="1" stop-color="#f0c24f" stop-opacity="0"/></linearGradient></defs>';
    for (var v = yMin; v <= yMax + 1e-6; v += step) {
      s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="rgba(180,200,230,.14)"/>';
      s += '<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" fill="#cfd7e4" font-size="12" font-family="Segoe UI,sans-serif">' + fmt(v, step < 1 ? 1 : 0) + (o.unit === '%' ? '%' : '') + '</text>';
    }
    var every = iw / n < 34 ? 2 : 1;
    o.labels.forEach(function (l, i) { if (i % every === (n - 1) % every) s += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#cfd7e4" font-size="12" font-family="Segoe UI,sans-serif">' + esc(l) + '</text>'; });
    s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + (T + ih) + '" y2="' + (T + ih) + '" stroke="rgba(220,230,245,.45)"/>';
    if (o.target != null) s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(o.target) + '" y2="' + y(o.target) + '" stroke="#e0806b" stroke-width="1.5" stroke-dasharray="6 4"/><text x="' + (W - Rr - 4) + '" y="' + (y(o.target) - 5) + '" text-anchor="end" fill="#e0806b" font-size="11.5" font-family="Segoe UI,sans-serif" class="tgt">Target ' + u(o.target) + '</text>';
    o.series.forEach(function (sr, si) {
      var pts = sr.values.map(function (v, i) { return [x(i), y(v)]; }), path = smoothPath(pts);
      if (si === 0 && !o.noArea) s += '<path class="chart-area" d="' + path + ' L' + x(n - 1) + ',' + (T + ih) + ' L' + x(0) + ',' + (T + ih) + 'Z" fill="url(#' + id + ')"/>';
      s += '<path class="' + (si === 0 ? 'chart-line' : 'm-line') + '" d="' + path + '" fill="none" stroke="' + sr.color + '" stroke-width="' + (si === 0 ? 3 : 2.2) + '" stroke-linecap="round"' + (sr.dash ? ' stroke-dasharray="6 5"' : '') + '/>';
      if (!sr.dash) s += '<circle class="' + (si === 0 ? 'chart-dot' : '') + '" cx="' + pts[n - 1][0] + '" cy="' + pts[n - 1][1] + '" r="4.5" fill="' + (si === 0 ? '#fff3c4' : sr.color) + '" stroke="' + sr.color + '" stroke-width="2"/>';
    });
    s += '<g class="hover" visibility="hidden"><line class="hl" y1="' + T + '" y2="' + (T + ih) + '" stroke="rgba(240,194,79,.6)" stroke-dasharray="3 3"/></g><rect x="' + L + '" y="' + T + '" width="' + iw + '" height="' + ih + '" fill="transparent" class="hit"/>';
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(o.label) + '">' + s + '</svg><div class="tip" hidden></div>';
    var svg = el.querySelector('svg'), tip = el.querySelector('.tip'), g = svg.querySelector('.hover');
    if (animating()) { var ln = svg.querySelector('.chart-line'), len = ln.getTotalLength(); ln.style.strokeDasharray = len; ln.style.strokeDashoffset = len; ln.addEventListener('animationend', function () { ln.style.strokeDasharray = ''; ln.style.strokeDashoffset = ''; }); }
    svg.querySelector('.hit').addEventListener('mousemove', function (e) {
      var r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - L) / iw * n)));
      g.setAttribute('visibility', 'visible'); g.querySelector('.hl').setAttribute('x1', x(i)); g.querySelector('.hl').setAttribute('x2', x(i));
      tip.hidden = false; tip.style.left = Math.max(80, Math.min(W - 80, x(i))) + 'px'; tip.style.top = (T + 40) + 'px';
      tip.innerHTML = '<b>' + esc(o.labels[i]) + '</b>' + o.series.map(function (sr) { return '<br><i class="dot" style="background:' + sr.color + '"></i>' + esc(sr.name) + ': ' + u(sr.values[i]); }).join('');
    });
    svg.querySelector('.hit').addEventListener('mouseleave', function () { g.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  }
  // horizontal bars with a floor (so 84–91 % differences stay visible) and per-row attributes
  function ibars(rows, o) {
    o = o || {};
    var vals = rows.map(function (r) { return r.v || 0; }), max = o.max || Math.max.apply(null, vals) || 1, min = o.min || 0;
    var any = rows.some(function (r) { return r.sel; });
    return '<div class="bars ibars">' + rows.map(function (r, i) {
      var w = r.v == null ? 0 : Math.max(2, (r.v - min) / (max - min) * 100);
      return '<div class="bar-row' + (r.sel ? ' sel' : '') + (r.attrs ? ' click' : '') + (any && !r.sel ? ' dim' : '') + '"' + (r.attrs || '') + '><span>' + esc(r.name) + '</span><div class="track">' + (r.t != null ? '<i class="tick" style="left:' + ((r.t - min) / (max - min) * 100).toFixed(1) + '%"></i>' : '') + '<div class="fill" style="--i:' + i + ';width:' + w.toFixed(1) + '%' + (r.color ? ';background:' + r.color : '') + '"></div></div><span class="v">' + (r.label != null ? r.label : r.v == null ? ND : fmt(r.v, o.dp) + (o.unit === '%' ? '%' : o.unit ? ' ' + o.unit : '')) + '</span></div>';
    }).join('') + '</div>';
  }
  // heat colour: <80 red, ~86 amber, >=92 green (same in both themes)
  function heat(v) {
    var t = Math.max(0, Math.min(1, (v - 78) / 16)), stops = [[196, 84, 62], [217, 164, 58], [63, 165, 138]];
    var a = t < 0.5 ? stops[0] : stops[1], b = t < 0.5 ? stops[1] : stops[2], k = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    return 'rgb(' + a.map(function (c, i) { return Math.round(c + (b[i] - c) * k); }).join(',') + ')';
  }
  function heatmap() {
    var sv = IN.sat.services, rows = D.communities.map(function (c) { return { id: c.id, name: c.name, d: IN.sat.byCommunity[c.id] }; });
    var th = '<tr><th>Community</th>' + sv.map(function (s) { return '<th class="hm-s' + (INS.svc === s.key ? ' on' : '') + '"><button type="button" data-svc="' + s.key + '" title="Compare communities on ' + esc(s.name) + '">' + esc(s.name) + '</button></th>'; }).join('') + '<th class="hm-i">Index</th></tr>';
    var td = function (cid, key, v, cls) { return '<td class="' + (cls || '') + (INS.svc === key ? ' col' : '') + '"><button type="button" data-hm="' + cid + '" data-svc-cell="' + key + '" style="background:' + heat(v) + '" title="' + esc(cname(cid || null) + ' · ' + (key === 'index' ? 'Satisfaction index' : sv.filter(function (s) { return s.key === key; })[0].name) + ': ' + v + '%') + '">' + v + '</button></td>'; };
    var body = rows.map(function (r) {
      return '<tr class="' + (S.community === r.id ? 'sel' : S.community ? 'dim' : '') + '"><th><button type="button" data-hm="' + r.id + '">' + esc(r.name) + '</button></th>' + sv.map(function (s) { return td(r.id, s.key, r.d.services[s.key]); }).join('') + td(r.id, 'index', r.d.index, 'hm-i') + '</tr>';
    }).join('');
    body += '<tr class="hm-city' + (S.community ? ' dim' : '') + '"><th><button type="button" data-hm="">City average</button></th>' + sv.map(function (s) { return td('', s.key, Math.round(IN.sat.cityServices[s.key])); }).join('') + td('', 'index', IN.sat.city.index, 'hm-i') + '</tr>';
    return '<div class="hm-wrap"><table class="hm">' + th + body + '</table></div>';
  }
  function viewSatisfaction(sub) {
    var k = satScope(), t = IN.sat.targets, m = IN.sat.monthly[S.community || 'city'], months = IN.months;
    var h = '<div class="page ins">' + pageHead('Resident Satisfaction', 'Simulated readings · ' + esc(scopeName()), seg('satisfaction', sub)) + '<div class="body rows-sx">';
    h += stats([
      stat('Resident Satisfaction Index', pct(k.index), 'target ' + t.index + '% · ' + (k.index - m.index[0] >= 0 ? '▲ ' : '▼ ') + fmt(Math.abs(k.index - m.index[0]), 1) + ' pts in 12 mo', '#/satisfaction/scores'),
      stat('Complaint Resolution Rate', pct(k.resolution), 'last 30 days · target ' + t.resolution + '%', '#/satisfaction/complaints'),
      stat('Average Response Time', k.responseMin + ' min', 'target ≤ ' + t.responseMin + ' min', '#/satisfaction/complaints'),
      stat('Service SLA Compliance', pct(k.sla), 'target ' + t.sla + '%', '#/satisfaction/complaints'),
      stat('Open Complaints', fmt(k.open), (S.community ? 'in ' + esc(scopeName()) : 'across 6 communities'), '#/satisfaction/complaints'),
      stat('Net Promoter Score', (k.nps >= 0 ? '+' : '') + k.nps, 'target +' + t.nps + ' · survey based', '#/satisfaction/scores')], 's6');
    if (sub === 'complaints') {
      var cats = Object.keys(IN.sat.categories), cn = function (key) { return IN.sat.services.filter(function (s) { return s.key === key; })[0].name; };
      var cnt = function (key) { return S.community ? IN.sat.catByCommunity[S.community][key] : IN.sat.categories[key]; };
      var adj = S.community ? k.resolution - IN.sat.city.resolution : 0, adjT = S.community ? k.responseMin - IN.sat.city.responseMin : 0;
      var catRows = cats.map(function (key) { return { name: cn(key), v: cnt(key), sel: INS.cat === key, attrs: ' data-cat="' + key + '" role="button" tabindex="0" title="Filter open complaints"', label: cnt(key) + ' · ' + fmt(Math.min(100, IN.sat.catResolution[key] + adj)) + '% · ' + Math.max(5, IN.sat.catResponse[key] + adjT) + ' min' }; });
      var list = IN.sat.open.filter(inScope).filter(function (c) { return !INS.cat || c.category === INS.cat; });
      h += '<div class="ins-g">' +
        panel('Complaint categories', '<div class="sub-h"><span>last 30 days</span><span>count · resolved · response</span></div>' + ibars(catRows, {}), (INS.cat ? '<button type="button" class="chip-x" data-cat="">' + esc(cn(INS.cat)) + ' ×</button>' : '') + simNote()) +
        panel('Open complaints' + (INS.cat ? ' · ' + esc(cn(INS.cat)) : ''), fitBox('tCmp'), simNote(), ' data-span="2"') +
        panel('Complaints received &amp; response time', '<div class="chart-box" id="sCmp"></div>', legend([{ name: 'Received', color: '#d9a43a' }, { name: 'Avg response (min)', color: '#7fb5e8' }])) +
        '</div>';
      fitTable('tCmp', '<tr><th>Ref</th><th>Community</th><th>Category</th><th>Issue</th><th class="num">Age</th><th>Status</th><th>SLA</th></tr>', list.map(function (c) {
        return '<tr><td>' + c.id + '</td><td>' + esc(cname(c.community)) + '</td><td>' + esc(cn(c.category)) + '</td><td>' + esc(c.title) + '</td><td class="num">' + (c.ageH >= 24 ? Math.floor(c.ageH / 24) + 'd ' + (c.ageH % 24) + 'h' : c.ageH + 'h') + '</td><td>' + c.status + '</td><td><span class="tag-s ' + (c.sla === 'Breached' ? 'high' : c.sla === 'At risk' ? 'medium' : 'ok') + '">' + c.sla + '</span></td></tr>';
      }), 'No open complaints in this filter', 'complaints');
      S.layout.push(function () {
        var el = $('#sCmp'); if (!el) return;
        el.innerHTML = '<div class="cmb"><div class="cmb-c" id="sCmpA"></div><div class="cmb-l" id="sCmpB"></div></div>';
        colChart($('#sCmpA'), { labels: months, series: [{ name: 'Received', color: '#d9a43a', values: m.received }], unit: 'complaints', tickEvery: $('#sCmpA').clientWidth / 12 < 34 ? 2 : 1, label: 'Complaints received per month' });
        mChart($('#sCmpB'), { labels: months, series: [{ name: 'Avg response', color: '#7fb5e8', values: m.responseMin }], unit: 'min', target: t.responseMin, noArea: true, label: 'Average response time per month' });
      });
    } else {
      var svc = INS.svc, svName = svc ? IN.sat.services.filter(function (s) { return s.key === svc; })[0].name : 'Satisfaction index';
      var svcRows = IN.sat.services.map(function (s) { var v = S.community ? k.services[s.key] : IN.sat.cityServices[s.key]; return { name: s.name, v: v, sel: svc === s.key, attrs: ' data-svc="' + s.key + '" role="button" tabindex="0"', label: fmt(v, v % 1 ? 1 : 0) + '%', t: t.index, color: heat(v) }; });
      var cmpRows = D.communities.map(function (c) { var d = IN.sat.byCommunity[c.id], v = svc ? d.services[svc] : d.index; return { name: c.name, v: v, sel: S.community === c.id, attrs: ' data-community="' + c.id + '" data-toggle="1" role="button" tabindex="0" title="Filter dashboard to ' + esc(c.name) + '"', label: v + '%' + (svc ? '' : ' · NPS +' + d.nps), t: svc ? null : t.index, color: heat(v) }; });
      h += '<div class="ins-g">' +
        panel('Satisfaction heatmap', heatmap(), '<span class="note">click a community to filter · a service to compare</span>' + simNote()) +
        panel('Satisfaction by service' + (S.community ? ' · ' + esc(scopeName()) : ''), ibars(svcRows, { min: 70, max: 100 }), (svc ? '<button type="button" class="chip-x" data-svc="">' + esc(svName) + ' ×</button>' : '') + simNote()) +
        panel('Monthly trend', '<div class="chart-box" id="sTrend"></div>', legend([{ name: 'Satisfaction index', color: '#f0c24f' }, { name: 'Resolution rate', color: '#4fc3b0' }, { name: 'Target', color: '#e0806b', dash: 1 }])) +
        panel('Community comparison · ' + esc(svName), ibars(cmpRows, { min: 70, max: 100 }), simNote()) +
        '</div>';
      S.layout.push(function () { mChart($('#sTrend'), { labels: months, series: [{ name: 'Satisfaction index', color: '#f0c24f', values: m.index }, { name: 'Resolution rate', color: '#4fc3b0', values: m.resolution }], unit: '%', dp: 1, target: t.index, label: 'Monthly satisfaction trend' }); });
    }
    return h + '</div></div>';
  }

  var SUS_META = [
    ['index', 'Sustainability Index', '#/sustainability/performance'], ['energy', 'Energy Savings', '#/sustainability/resources'],
    ['water', 'Water Savings', '#/sustainability/resources'], ['carbon', 'Carbon Emissions Reduction', '#/sustainability/carbon'],
    ['recycling', 'Waste Recycling Rate', '#/sustainability/carbon'], ['irrigation', 'Irrigation Efficiency', '#/utilities/irrigation'],
    ['renewable', 'Renewable Energy Contribution', '#/sustainability/resources'], ['reuse', 'Water Reuse Rate', '#/sustainability/resources'],
    ['lighting', 'Street Lighting Energy Savings', '#/utilities/streetlights']
  ];
  function susShares() {
    if (!S.community) return { e: 1, w: 1, l: 1, h: 1 };
    var c = D.communityById[S.community], lt = sum(D.communities, function (x) { return x.lights; });
    return { e: c.powerShare, w: c.waterShare, l: c.lights / lt, h: IN.households[c.id] / IN.householdsTotal };
  }
  function susMonthly() {
    var mm = IN.sus.monthly, sh = susShares(), cfg = IN.config.sus, d = {};
    var cv = S.community ? IN.sus.byCommunity[S.community] : IN.sus.city;
    IN.sus.keys.forEach(function (k) { d[k] = cv[k] - IN.sus.city[k]; });
    var off = function (arr, k) { return arr.map(function (v) { return Math.round((v + d[k]) * 10) / 10; }); };
    var sc = function (arr, f) { return arr.map(function (v) { return Math.round(v * f * 10) / 10; }); };
    var o = {
      energySave: off(mm.energySave, 'energy'), waterSave: off(mm.waterSave, 'water'), carbonRed: off(mm.carbonRed, 'carbon'), recycling: off(mm.recycling, 'recycling'),
      renewable: off(mm.renewable, 'renewable'), reuse: off(mm.reuse, 'reuse'), irrigation: off(mm.irrigation, 'irrigation'), lighting: off(mm.lighting, 'lighting'),
      energyAct: sc(mm.energyAct, sh.e), energyBase: sc(mm.energyBase, sh.e), waterAct: sc(mm.waterAct, sh.w).map(Math.round), waterBase: sc(mm.waterBase, sh.w).map(Math.round),
      carbonAct: sc(mm.carbonAct, sh.e), carbonBase: sc(mm.carbonBase, sh.e), pvMwh: sc(mm.pvMwh, infraOn('pv') ? sh.e : 0),
      waste: mm.waste.map(function (w) { return { recycled: Math.round(w.recycled * sh.h), composted: Math.round(w.composted * sh.h), landfill: Math.round(w.landfill * sh.h) }; }),
      lightAct: sc(mm.lightAct, sh.l), lightBase: mm.lightBase * sh.l
    };
    var kwh = cfg.tariffKwh * 1000;
    o.money = {
      energy: o.energyAct.map(function (a, i) { return (o.energyBase[i] - a) * kwh / 1000; }),
      lighting: o.lightAct.map(function (a) { return infraOn('led') ? (o.lightBase - a) * kwh / 1000 : 0; }),
      water: o.waterAct.map(function (a, i) { return (o.waterBase[i] - a) * cfg.tariffM3 / 1000; }),
      pv: o.pvMwh.map(function (p) { return p * kwh / 1000; }),
      waste: o.waste.map(function (w) { return infraOn('waste') ? (w.recycled + w.composted) * cfg.landfillFeeT / 1000 : 0; })
    }; // thousand EGP
    return o;
  }
  function viewSustainability(sub) {
    var k = susScope(), t = IN.sus.targets, months = IN.months, mo = susMonthly(), kk = K();
    var h = '<div class="page ins">' + pageHead('Sustainability', 'Simulated readings · ' + esc(scopeName()), seg('sustainability', sub)) + '<div class="body rows-sx">';
    h += stats(SUS_META.map(function (m) {
      var v = k[m[0]], ok = v != null && v >= t[m[0]];
      return stat(m[1], pct(v), v == null ? 'not configured' : '<span class="' + (ok ? 'up' : 'dn') + '">' + (ok ? '● on target' : '● below') + '</span> · target ' + t[m[0]] + '%', m[2]);
    }), 's9');
    var sumA = function (a) { return a.reduce(function (s, v) { return s + v; }, 0); };
    if (sub === 'resources') {
      h += '<div class="ins-g">' +
        panel('Energy consumption · MWh / month', '<div class="chart-box" id="zEn"></div>', legend([{ name: 'Actual', color: '#f0c24f' }, { name: 'Baseline (no measures)', color: '#9aa8bd', dash: 1 }]) + '<a class="lnk-s" href="#/utilities/electricity">Electricity ›</a>') +
        panel('Water consumption · m³ / month', '<div class="chart-box" id="zWa"></div>', legend([{ name: 'Actual', color: '#f0c24f' }, { name: 'Baseline', color: '#9aa8bd', dash: 1 }]) + '<a class="lnk-s" href="#/utilities/water">Water ›</a>') +
        panel('Street lighting energy · MWh / month', '<div class="chart-box" id="zLt"></div>', legend([{ name: 'Consumed', color: '#d9a43a' }, { name: 'Saved', color: '#4fc3b0' }]) + '<a class="lnk-s" href="#/utilities/streetlights">Streetlights ›</a>') +
        panel('Resource efficiency', ibars([
          { name: 'Irrigation efficiency', v: k.irrigation, t: t.irrigation, attrs: ' data-nav="#/utilities/irrigation" role="button" tabindex="0"', label: pct(k.irrigation) + ' · ' + kk.zonesOn + '/' + kk.zonesTotal + ' zones' },
          { name: 'Water reuse (TSE)', v: k.reuse, t: t.reuse, attrs: ' data-nav="#/utilities/water" role="button" tabindex="0"', label: k.reuse == null ? 'not configured' : pct(k.reuse) + ' · ' + fmt(sumA(mo.waterAct) * k.reuse / 100 / 1000, 1) + 'k m³' },
          { name: 'Renewable (solar PV)', v: k.renewable, t: t.renewable, attrs: ' data-nav="#/sustainability/savings" role="button" tabindex="0"', label: k.renewable == null ? 'not configured' : pct(k.renewable) + ' · ' + fmt(sumA(mo.pvMwh)) + ' MWh' },
          { name: 'Street lighting savings', v: k.lighting, t: t.lighting, attrs: ' data-nav="#/utilities/streetlights" role="button" tabindex="0"', label: pct(k.lighting) + ' · ' + fmt(kk.lightsPct, 0) + '% lit' },
          { name: 'Energy savings', v: k.energy, t: t.energy, attrs: ' data-nav="#/utilities/electricity" role="button" tabindex="0"', label: pct(k.energy) + ' · ' + fmt(sumA(mo.energyBase) - sumA(mo.energyAct)) + ' MWh' },
          { name: 'Water savings', v: k.water, t: t.water, attrs: ' data-nav="#/utilities/water" role="button" tabindex="0"', label: pct(k.water) + ' · ' + fmt((sumA(mo.waterBase) - sumA(mo.waterAct)) / 1000, 1) + 'k m³' }
        ], { min: 0, max: 100 }), '<span class="note">12 months · tick = target</span>' + simNote()) +
        '</div>';
      S.layout.push(function () {
        mChart($('#zEn'), { labels: months, series: [{ name: 'Actual', color: '#f0c24f', values: mo.energyAct }, { name: 'Baseline', color: '#9aa8bd', dash: 1, values: mo.energyBase }], unit: 'MWh', label: 'Monthly energy, actual vs baseline' });
        mChart($('#zWa'), { labels: months, series: [{ name: 'Actual', color: '#f0c24f', values: mo.waterAct }, { name: 'Baseline', color: '#9aa8bd', dash: 1, values: mo.waterBase }], unit: 'm³', label: 'Monthly water, actual vs baseline' });
        colChart($('#zLt'), { labels: months, series: [{ name: 'Consumed', color: '#d9a43a', values: mo.lightAct }, { name: 'Saved', color: '#4fc3b0', values: mo.lightAct.map(function (a) { return Math.round((mo.lightBase - a) * 10) / 10; }) }], unit: 'MWh', dp: S.community ? 1 : 0, tickEvery: $('#zLt').clientWidth / 12 < 34 ? 2 : 1, label: 'Street lighting energy consumed and saved' });
      });
    } else if (sub === 'carbon') {
      var cs = IN.sus.carbonSplit, cTot = sumA(mo.carbonAct), wt = mo.waste.reduce(function (a, w) { return { r: a.r + w.recycled, c: a.c + w.composted, l: a.l + w.landfill }; }, { r: 0, c: 0, l: 0 });
      h += '<div class="ins-g">' +
        panel('Carbon footprint · t CO₂e / month', '<div class="chart-box" id="zCo"></div>', legend([{ name: 'Actual', color: '#f0c24f' }, { name: 'Baseline', color: '#9aa8bd', dash: 1 }])) +
        panel('Emission sources · 12 months', ibars([
          { name: 'Grid electricity', v: Math.round(cTot * cs.electricity), color: '#d9a43a', label: fmt(cTot * cs.electricity) + ' t · ' + Math.round(cs.electricity * 100) + '%', attrs: ' data-nav="#/utilities/electricity" role="button" tabindex="0"' },
          { name: 'Fleet & generators', v: Math.round(cTot * cs.fleet), color: '#7fb5e8', label: fmt(cTot * cs.fleet) + ' t · ' + Math.round(cs.fleet * 100) + '%' },
          { name: 'Waste to landfill', v: Math.round(cTot * cs.waste), color: '#c4543e', label: fmt(cTot * cs.waste) + ' t · ' + Math.round(cs.waste * 100) + '%' },
          { name: 'Avoided vs baseline', v: Math.round(sumA(mo.carbonBase) - cTot), color: '#4fc3b0', label: '−' + fmt(sumA(mo.carbonBase) - cTot) + ' t' },
          { name: 'Avoided by solar PV', v: Math.round(sumA(mo.pvMwh) * IN.config.sus.gridFactor), color: '#4fc3b0', label: k.renewable == null ? 'not configured' : '−' + fmt(sumA(mo.pvMwh) * IN.config.sus.gridFactor) + ' t' }
        ], {}), '<span class="note">grid factor ' + IN.config.sus.gridFactor + ' kg/kWh (assumed)</span>' + simNote()) +
        panel('Waste management · tonnes / month', '<div class="chart-box" id="zWs"></div>', legend([{ name: 'Recycled', color: '#4fc3b0' }, { name: 'Composted', color: '#8bbf5a' }, { name: 'Landfill', color: '#8a94a6' }])) +
        panel('Recycling rate by community', ibars(D.communities.map(function (c) { var v = IN.sus.byCommunity[c.id].recycling; return { name: c.name, v: v, t: t.recycling, sel: S.community === c.id, attrs: ' data-community="' + c.id + '" data-toggle="1" role="button" tabindex="0"', label: v + '%' }; }), { min: 0, max: 60, unit: '%' }), '<span class="note">' + fmt(wt.r + wt.c) + ' t diverted · ' + fmt(wt.l) + ' t landfill</span>' + simNote()) +
        '</div>';
      S.layout.push(function () {
        mChart($('#zCo'), { labels: months, series: [{ name: 'Actual', color: '#f0c24f', values: mo.carbonAct }, { name: 'Baseline', color: '#9aa8bd', dash: 1, values: mo.carbonBase }], unit: 't', label: 'Monthly carbon footprint' });
        colChart($('#zWs'), { labels: months, series: [{ name: 'Recycled', color: '#4fc3b0', values: mo.waste.map(function (w) { return w.recycled; }) }, { name: 'Composted', color: '#8bbf5a', values: mo.waste.map(function (w) { return w.composted; }) }, { name: 'Landfill', color: '#8a94a6', values: mo.waste.map(function (w) { return w.landfill; }) }], unit: 't', tickEvery: $('#zWs').clientWidth / 12 < 34 ? 2 : 1, label: 'Monthly waste by route' });
      });
    } else if (sub === 'savings') {
      var mn = mo.money, src = [['energy', 'Energy (buildings & public areas)', '#d9a43a'], ['lighting', 'Street lighting (LED & dimming)', '#f0c24f'], ['water', 'Water & irrigation', '#7fb5e8'], ['pv', 'Solar self-generation', '#4fc3b0'], ['waste', 'Landfill fees avoided', '#8bbf5a']];
      var tot = sum(src, function (s) { return sumA(mn[s[0]]); });
      var cfg = IN.config.sus;
      h += '<div class="ins-g">' +
        panel('Financial savings · 12 months', '<div class="big-n">EGP ' + fmt(tot / 1000, 2) + ' M<small>estimated, vs baseline</small></div>' + ibars(src.map(function (s) { var v = sumA(mn[s[0]]); return { name: s[1], v: v, color: s[2], label: 'EGP ' + fmt(v / 1000, 2) + ' M' }; }), {}), simNote()) +
        panel('Configurable infrastructure', '<div class="cfg"><table><tr><th>Measure</th><th>Spec</th><th>Feeds</th><th>Status</th></tr>' + IN.config.infrastructure.map(function (x) { return '<tr class="' + (x.enabled === false ? 'off' : '') + '"><td>' + esc(x.label) + '</td><td>' + esc(x.spec) + '</td><td>' + esc(x.feeds) + '</td><td><span class="tag-s ' + (x.status === 'Assumed' ? 'medium' : 'low') + '">' + (x.enabled === false ? 'Disabled' : x.status) + '</span></td></tr>'; }).join('') + '</table><p class="note">Unconfirmed items are placeholders — edit or disable them in <b>js/insights.js → CONFIG.infrastructure</b>.</p><p class="note">Assumed factors: EGP ' + cfg.tariffKwh + '/kWh · EGP ' + cfg.tariffM3 + '/m³ · landfill EGP ' + cfg.landfillFeeT + '/t · grid ' + cfg.gridFactor + ' kg CO₂e/kWh</p></div>', '', ' data-span="2"') +
        panel('Monthly savings · thousand EGP', '<div class="chart-box" id="zSv"></div>', legend(src.map(function (s) { return { name: s[1].split(' (')[0], color: s[2] }; }))) +
        '</div>';
      S.layout.push(function () {
        colChart($('#zSv'), { labels: months, series: src.map(function (s) { return { name: s[1], color: s[2], values: mn[s[0]].map(Math.round) }; }), unit: 'k EGP', tickEvery: $('#zSv').clientWidth / 12 < 34 ? 2 : 1, label: 'Monthly financial savings by source' });
      });
    } else {
      var linked = [
        ['bolt', 'Power now', val(kk.powerKw, 'kW'), 'Energy savings ' + pct(k.energy), '#/utilities/electricity'],
        ['drop', 'Water today', val(kk.waterM3, 'm³'), 'Water savings ' + pct(k.water) + ' · reuse ' + pct(k.reuse), '#/utilities/water'],
        ['sprout', 'Irrigation zones', kk.zonesOn + '/' + kk.zonesTotal, 'Efficiency ' + pct(k.irrigation), '#/utilities/irrigation'],
        ['lamp', 'Streetlights lit', fmt(kk.lightsPct, 0) + '%', 'Energy savings ' + pct(k.lighting), '#/utilities/streetlights']
      ];
      h += '<div class="ins-g">' +
        panel('Actual vs target', '<div class="avt">' + SUS_META.map(function (m) {
          var v = k[m[0]], tg = t[m[0]], mx = m[0] === 'index' || m[0] === 'irrigation' ? 100 : Math.max(60, tg * 1.6), ok = v != null && v >= tg;
          return '<div class="avt-r" data-nav="' + m[2] + '" role="button" tabindex="0"><span class="avt-n">' + m[1] + '</span><span class="avt-t"><i class="avt-f' + (ok ? ' ok' : '') + '" style="width:' + (v == null ? 0 : Math.min(100, v / mx * 100)).toFixed(1) + '%"></i><i class="avt-g" style="left:' + (tg / mx * 100).toFixed(1) + '%"></i></span><span class="avt-v">' + pct(v) + ' <small>/ ' + tg + '%</small></span><span class="tag-s ' + (v == null ? 'low' : ok ? 'ok' : 'medium') + '">' + (v == null ? 'n/a' : ok ? 'On target' : '−' + fmt(tg - v, 1) + ' pts') + '</span></div>';
        }).join('') + '</div>', '<span class="note">bar = actual · line = target</span>' + simNote(), ' data-span="2"') +
        panel('Savings trend · %', '<div class="chart-box" id="zTr"></div>', legend([{ name: 'Energy', color: '#f0c24f' }, { name: 'Water', color: '#7fb5e8' }, { name: 'Carbon', color: '#4fc3b0' }])) +
        '<div class="ins-sub">' +
        panel('Index by community', ibars(D.communities.map(function (c) { var v = IN.sus.byCommunity[c.id].index; return { name: c.name, v: v, t: t.index, sel: S.community === c.id, color: heat(v), attrs: ' data-community="' + c.id + '" data-toggle="1" role="button" tabindex="0" title="Filter dashboard to ' + esc(c.name) + '"', label: v + '%' }; }), { min: 70, max: 100 }), simNote()) +
        panel('Linked operations', '<div class="lnk">' + linked.map(function (l) { return '<div class="lnk-t" data-nav="' + l[4] + '" role="button" tabindex="0">' + icon(l[0]) + '<span><span class="lnk-l">' + l[1] + '</span><b class="k-val">' + l[2] + '</b><span class="lnk-s2">' + l[3] + '</span></span></div>'; }).join('') + '</div>', '<span class="note">live view ›</span>') +
        '</div></div>';
      S.layout.push(function () { mChart($('#zTr'), { labels: months, series: [{ name: 'Energy savings', color: '#f0c24f', values: mo.energySave }, { name: 'Water savings', color: '#7fb5e8', values: mo.waterSave }, { name: 'Carbon reduction', color: '#4fc3b0', values: mo.carbonRed }], unit: '%', dp: 1, label: 'Monthly savings trend' }); });
    }
    return h + '</div></div>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target, hm = t.closest('[data-hm]');
    if (hm) { var cid = hm.dataset.hm, sk = hm.dataset.svcCell; if (sk && sk !== 'index') INS.svc = sk; else if (sk === 'index') INS.svc = ''; if (cid && cid === S.community && !sk) cid = ''; storeCommunity(cid); render(); return; }
    var sv = t.closest('[data-svc]'); if (sv) { INS.svc = INS.svc === sv.dataset.svc ? '' : sv.dataset.svc; render(); return; }
    var ct = t.closest('[data-cat]'); if (ct) { INS.cat = INS.cat === ct.dataset.cat ? '' : ct.dataset.cat; render(); return; }
  });

  /* ---------- animation helpers ---------- */
  function countUp(root) {
    if (REDUCED) return;
    var nodes = [];
    $$('.k-val, .s-val, .alarm-btn .num, .pill, .st-v, .t-v', root).forEach(function (el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) if (/\d/.test(n.nodeValue)) nodes.push({ n: n, t: n.nodeValue });
    });
    if (!nodes.length) return;
    var re = /\d[\d,]*(\.\d+)?/g, t0 = performance.now(), dur = 900;
    function frame(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      nodes.forEach(function (o) {
        o.n.nodeValue = p >= 1 ? o.t : o.t.replace(re, function (m) { var dp = (m.split('.')[1] || '').length, v = parseFloat(m.replace(/,/g, '')) * e; return m.indexOf(',') > -1 || v >= 1000 ? fmt(v, dp) : v.toFixed(dp); });
      });
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function moveIndicator(ind, x, y, w, h, instant) {
    if (instant) ind.style.transition = 'none';
    ind.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    if (w != null) ind.style.width = w + 'px';
    if (h != null) ind.style.height = h + 'px';
    if (instant) { void ind.offsetWidth; ind.style.transition = ''; }
  }
  var navReady = false;
  function updateNav(page) {
    $$('#nav a').forEach(function (a) { var on = a.dataset.page === page; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var a = $('#nav a.active'), ind = $('#navInd');
    if (a) moveIndicator(ind, a.offsetLeft, a.offsetTop, a.offsetWidth, a.offsetHeight, !navReady || REDUCED);
    navReady = true;
  }
  function updateSeg(page) {
    var segEl = $('.seg'); if (!segEl) return;
    var on = $('a.on', segEl), ind = $('.seg-ind', segEl); if (!on) return;
    var prev = S.segPrev[page];
    if (prev && !REDUCED) { moveIndicator(ind, prev.x, 0, prev.w, null, true); requestAnimationFrame(function () { moveIndicator(ind, on.offsetLeft, 0, on.offsetWidth); }); }
    else moveIndicator(ind, on.offsetLeft, 0, on.offsetWidth, null, true);
    S.segPrev[page] = { x: on.offsetLeft, w: on.offsetWidth };
  }

  /* ---------- routing & render ---------- */
  var PAGES = { overview: viewOverview, utilities: viewUtilities, security: viewSecurity, maintenance: viewMaintenance, satisfaction: viewSatisfaction, sustainability: viewSustainability, reports: viewReports };
  var NAV = [['overview', 'home', 'Overview'], ['utilities', 'bolt', 'Utilities'], ['security', 'shield', 'Security'], ['maintenance', 'wrench', 'Maintenance'], ['satisfaction', 'smile', 'Satisfaction'], ['sustainability', 'leaf', 'Sustainability'], ['reports', 'bars', 'Reports']];
  $('#nav').insertAdjacentHTML('beforeend', NAV.map(function (n) { return '<a href="#/' + n[0] + '" data-page="' + n[0] + '" title="' + n[2] + '">' + icon(n[1]) + '<span>' + n[2] + '</span></a>'; }).join(''));
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ''), q = {};
    var qi = h.indexOf('?'); if (qi > -1) { h.slice(qi + 1).split('&').forEach(function (p) { var kv = p.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); }); h = h.slice(0, qi); }
    var parts = h.split('/'); if (parts[0] === 'masterplan') parts = ['overview'];
    var page = PAGES[parts[0]] ? parts[0] : 'overview', sub = parts[1] || null;
    if (SUBS[page]) { sub = ALIAS[sub] || sub; if (!SUBS[page].some(function (s) { return s[0] === sub; })) sub = SUBS[page][0][0]; }
    return { page: page, sub: sub, anchor: parts[1] || null, q: q };
  }
  function renderFoot() {
    $('#datafoot').innerHTML = '<span class="tag">' + M.source + '</span><span>Seeded from the approved overview</span><span>Snapshot ' + dateLabel(M.snapshotDate) + ', ' + hhmm(SNAP) + ' Cairo time (' + M.offset + ')</span><span>Daily totals 00:00–' + hhmm(SNAP) + ' Cairo</span><span>Scope: ' + esc(scopeName()) + '</span>';
    $('#bellBadge').textContent = D.alarms.length || '';
  }
  var animTimer, railT;
  function render(opts) {
    opts = opts || {};
    var r = parseHash(), view = $('#view');
    if (opts.fromRoute && r.page === 'security') { if (r.q.result) S.sec.result = r.q.result; if (r.q.gate) S.sec.gate = r.q.gate; }
    if (!opts.keepPages) S.pages = {};
    S.route = r; S.layout = []; S.layoutById = {}; seq = 0;
    var anim = !!opts.animate && !REDUCED;
    clearTimeout(animTimer);
    view.classList.toggle('animate', anim);
    $('#main').classList.toggle('is-overview', r.page === 'overview');
    if (document.body.classList.contains('ov-mode') !== (r.page === 'overview')) { document.body.classList.toggle('ov-mode', r.page === 'overview'); clearTimeout(railT); railT = setTimeout(relayout, REDUCED ? 0 : 700); }
    updateNav(r.page === 'masterplan' ? 'overview' : r.page);
    view.innerHTML = PAGES[r.page](r.sub);
    renderFoot();
    document.title = ({ overview: 'Overview', satisfaction: 'Resident Satisfaction' }[r.page] || r.page[0].toUpperCase() + r.page.slice(1)) + ' · Taj City Operations';
    if (r.page === 'overview') initOverviewMap();
    updateSeg(r.page);
    S.layout.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    if (anim) { countUp(view); animTimer = setTimeout(function () { view.classList.remove('animate'); $$('.chart-line', view).forEach(function (l) { l.style.strokeDasharray = ''; l.style.strokeDashoffset = ''; }); }, 1900); }
    var target = r.anchor && document.getElementById(r.anchor);
    if (target && opts.fromRoute && target.classList.contains('card')) { target.classList.remove('flash'); void target.offsetWidth; target.classList.add('flash'); }
  }
  function relayout() { S.layout.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); var r = S.route; if (r) { updateNav(r.page === 'masterplan' ? 'overview' : r.page); updateSeg(r.page); } }
  window.addEventListener('hashchange', function () { closePopover(); render({ animate: true, fromRoute: true }); });
  $('#app').addEventListener('transitionend', function (e) { if (e.target === e.currentTarget && e.propertyName === 'grid-template-columns') relayout(); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(relayout, 120); });

  /* ---------- interactions ---------- */
  function go(hash) { if (location.hash === hash) render({ animate: true, fromRoute: true }); else location.hash = hash; }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var pg = t.closest('[data-pg]');
    if (pg) { var id = pg.dataset.pg; S.pages[id] = (S.pages[id] || 0) + (+pg.dataset.dir); if (S.layoutById[id]) S.layoutById[id](); return; }
    var com = t.closest('[data-community]');
    if (com && mpMoved && com.closest('#mpx')) return; // a pan, not a click
    if (com) {
      var cid = com.dataset.community;
      if (com.dataset.toggle && cid === S.community) cid = '';
      if (com.dataset.go) { storeCommunity(cid); go('#/' + com.dataset.go); return; }
      setCommunity(cid); return;
    }
    var gate = t.closest('[data-gate]');
    if (gate) { S.sec.gate = gate.dataset.gate; go('#/security/events'); return; }
    var nav = t.closest('[data-nav]');
    if (nav) { e.preventDefault(); go(nav.dataset.nav); return; }
    var pre = t.closest('[data-preset]');
    if (pre) { var p = pre.dataset.preset; S.sec.to = hhmm(SNAP); S.sec.from = p === 'day' ? '00:00' : hhmm(SNAP - +p); render(); return; }
    var act = t.closest('[data-action]');
    if (act) {
      var a = act.dataset.action;
      if (a === 'alarms') { e.stopPropagation(); togglePopover('alarms', !!act.dataset.scope); }
      else if (a === 'csv') exportCsv();
    }
  });
  var hovZone = null;
  document.addEventListener('mouseover', function (e) {
    var z = e.target.closest && e.target.closest('[data-zone]'), id = z ? z.dataset.zone : null;
    if (id === hovZone) return; hovZone = id;
    $$('[data-zone]').forEach(function (el) { el.classList.toggle('hov', !!id && el.dataset.zone === id); });
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-nav], [role="button"][data-gate]')) { e.preventDefault(); e.target.click(); }
    if (e.key === 'Escape') { closePopover(); $('#searchResults').hidden = true; }
  });
  document.addEventListener('change', function (e) {
    var b = e.target.dataset && e.target.dataset.bind; if (!b) return;
    if (b === 'community') { setCommunity(e.target.value); return; }
    var p = b.split('.'); S[p[0]][p[1]] = e.target.value;
    if (b === 'sec.from' && toMin(S.sec.from) > toMin(S.sec.to)) S.sec.to = S.sec.from;
    if (b === 'sec.to' && toMin(S.sec.to) > SNAP) S.sec.to = hhmm(SNAP);
    render();
  });

  /* ---------- popovers (alarms / user) ---------- */
  var popKind = null;
  function closePopover() { $('#popover').hidden = true; popKind = null; }
  function togglePopover(kind, scoped) {
    var p = $('#popover');
    if (popKind === kind && !p.hidden) { closePopover(); return; }
    popKind = kind;
    if (kind === 'alarms') {
      var list = scoped ? D.alarms.filter(inScope) : D.alarms;
      p.innerHTML = '<h4>Active alarms (' + list.length + ')' + (scoped && S.community ? ' · ' + esc(scopeName()) : '') + '</h4>' +
        (list.length ? list.map(function (a) { return '<button type="button" class="al" data-nav="' + a.link.replace('#/utilities/pumps', '#/utilities/assets') + '"><span class="tag-s ' + a.severity + '">' + a.severity + '</span><b>' + esc(a.title) + '</b><span></span><span class="muted">' + esc(a.detail) + ' · ' + cname(a.community) + '</span></button>'; }).join('') : '<p class="muted">No active alarms for this community.</p>') +
        '<p class="muted" style="margin:6px 0 0">' + M.source + ' · as at ' + hhmm(SNAP) + ' Cairo</p>';
    } else {
      p.innerHTML = '<h4>Operator</h4><p class="muted" style="margin:0 0 8px">Prototype session · ' + M.source.toLowerCase() + '</p>' +
        '<button type="button" class="menu-btn" data-menu="replay">Replay intro video</button>' +
        (S.community ? '<button type="button" class="menu-btn" data-menu="clear">Clear community filter</button>' : '');
    }
    p.hidden = false;
  }
  $('#bellBtn').addEventListener('click', function (e) { e.stopPropagation(); togglePopover('alarms', false); });
  $('#userBtn').addEventListener('click', function (e) { e.stopPropagation(); togglePopover('user'); });
  $('#popover').addEventListener('click', function (e) {
    e.stopPropagation();
    var m = e.target.closest('[data-menu]');
    if (m && m.dataset.menu === 'replay') { sessionStorage.removeItem('taj.introPlayed'); closePopover(); startIntro(true); }
    if (m && m.dataset.menu === 'clear') { closePopover(); setCommunity(''); }
    var n = e.target.closest('[data-nav]'); if (n) { closePopover(); go(n.dataset.nav); }
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('#popover, [data-action="alarms"]')) closePopover(); if (!e.target.closest('.search')) $('#searchResults').hidden = true; });

  /* ---------- search ---------- */
  var INDEX = [];
  (function buildIndex() {
    function add(label, sub, fn) { INDEX.push({ label: label, sub: sub, fn: fn, key: (label + ' ' + sub).toLowerCase() }); }
    [['Overview', '#/overview'], ['Electricity demand', '#/utilities/electricity'], ['Water consumption', '#/utilities/water'], ['Tank levels', '#/utilities/assets'], ['Pump status', '#/utilities/assets'], ['Irrigation schedule', '#/utilities/irrigation'], ['Streetlights', '#/utilities/streetlights'], ['Gates', '#/security/gates'], ['Access events', '#/security/events'], ['CCTV availability', '#/security/cctv'], ['Work orders', '#/maintenance'], ['Reports & CSV export', '#/reports'], ['Project facts', '#/reports/facts'], ['Masterplan', '#/overview']]
      .forEach(function (x) { add(x[0], 'View', function () { go(x[1]); }); });
    [['Resident satisfaction', '#/satisfaction'], ['Satisfaction heatmap', '#/satisfaction/scores'], ['Complaints', '#/satisfaction/complaints'], ['Net Promoter Score NPS', '#/satisfaction'], ['Sustainability', '#/sustainability'], ['Energy savings', '#/sustainability/resources'], ['Water savings reuse', '#/sustainability/resources'], ['Carbon footprint emissions', '#/sustainability/carbon'], ['Waste recycling', '#/sustainability/carbon'], ['Financial savings', '#/sustainability/savings'], ['Renewable solar', '#/sustainability/resources']]
      .forEach(function (x) { add(x[0], 'View', function () { go(x[1]); }); });
    D.communities.forEach(function (c) { add(c.name, 'Community · filter dashboard', function () { storeCommunity(c.id); go('#/overview'); }); });
    D.gates.forEach(function (g) { add(g.name, 'Gate · ' + g.id, function () { S.sec.gate = g.id; go('#/security/gates'); }); });
    D.pumps.forEach(function (p) { add(p.id + ' ' + p.name, 'Pump · ' + p.status, function () { go('#/utilities/assets'); }); });
    D.tanks.forEach(function (t) { add(t.id + ' ' + t.name, 'Tank', function () { go('#/utilities/assets'); }); });
    D.zones.forEach(function (z) { add(z.id + ' ' + z.name, 'Irrigation zone · ' + (z.online ? 'Online' : 'Offline'), function () { go('#/utilities/irrigation'); }); });
    D.workOrders.forEach(function (w) { add(w.id + ' ' + w.title, 'Work order · ' + w.asset, function () { go('#/maintenance'); }); });
    D.cameras.forEach(function (c) { add(c.id, 'Camera · ' + cname(c.community) + ' · ' + (c.online ? 'Online' : 'Offline'), function () { go('#/security/cctv'); }); });
    D.lightCircuits.forEach(function (c) { add(c.id, 'Streetlight circuit · ' + cname(c.community), function () { go('#/utilities/streetlights'); }); });
  })();
  var sIn = $('#searchInput'), sRes = $('#searchResults'), sHits = [], sSel = 0;
  function runSearch() {
    var q = sIn.value.trim().toLowerCase();
    if (!q) { sRes.hidden = true; return; }
    var terms = q.split(/\s+/);
    sHits = INDEX.filter(function (it) { return terms.every(function (t) { return it.key.indexOf(t) > -1; }); }).slice(0, 12);
    sSel = 0;
    sRes.innerHTML = sHits.length ? sHits.map(function (h, i) { return '<button type="button" role="option" data-hit="' + i + '" class="' + (i === 0 ? 'sel' : '') + '"><span>' + esc(h.label) + '</span><small>' + esc(h.sub) + '</small></button>'; }).join('') : '<div class="empty">No matching facility, zone or operation</div>';
    sRes.hidden = false;
  }
  function pickHit(i) { var h = sHits[i]; if (!h) return; sRes.hidden = true; sIn.value = ''; h.fn(); }
  sIn.addEventListener('input', runSearch);
  sIn.addEventListener('focus', runSearch);
  sIn.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sSel = Math.max(0, Math.min(sHits.length - 1, sSel + (e.key === 'ArrowDown' ? 1 : -1))); $$('[data-hit]', sRes).forEach(function (b, i) { b.classList.toggle('sel', i === sSel); }); }
    if (e.key === 'Enter') { e.preventDefault(); pickHit(sSel); }
  });
  sRes.addEventListener('click', function (e) { var b = e.target.closest('[data-hit]'); if (b) pickHit(+b.dataset.hit); });
  $('#searchGo').addEventListener('click', function () { if (sIn.value.trim()) { runSearch(); pickHit(0); } else sIn.focus(); });

  /* ---------- intro video ---------- */
  var introDone = false, introRun = 0;
  function finishIntro(reason) {
    if (introDone) return; introDone = true;
    var intro = $('#intro'), v = $('#introVideo');
    sessionStorage.setItem('taj.introPlayed', '1');
    window.TAJ.introResult = reason;
    try { v.pause(); } catch (e) { /* ignore */ }
    if (location.hash !== '#/overview') history.replaceState(null, '', '#/overview');
    render({ animate: true });
    intro.classList.add('fade');
    setTimeout(function () { intro.hidden = true; intro.classList.remove('fade'); }, 450);
  }
  function startIntro(force) {
    if (!force && (sessionStorage.getItem('taj.introPlayed') || REDUCED)) {
      window.TAJ.introResult = REDUCED ? 'reduced-motion' : 'already-played';
      if (REDUCED && !sessionStorage.getItem('taj.introPlayed')) { sessionStorage.setItem('taj.introPlayed', '1'); history.replaceState(null, '', '#/overview'); }
      render({ animate: true, fromRoute: true }); return;
    }
    introDone = false;
    var intro = $('#intro'), v = $('#introVideo');
    intro.hidden = false;
    $('#skipIntro').focus({ preventScroll: true });
    var started = false;
    v.onended = function () { finishIntro('ended'); };
    v.onerror = function () { finishIntro('error'); };
    $('source', v).onerror = function () { finishIntro('error'); };
    v.onplaying = function () { started = true; window.TAJ.introPlaying = true; };
    $('#skipIntro').onclick = function () { finishIntro('skipped'); };
    if (!S.route) render();
    // the <source> may already have failed before this script ran
    if (v.error || v.networkState === 3 /* NETWORK_NO_SOURCE */) { finishIntro('error'); return; }
    try { v.currentTime = 0; } catch (e) { /* ignore */ }
    var p = v.play();
    if (p && p.catch) p.catch(function () { finishIntro('play-blocked'); });
    var run = ++introRun;
    setTimeout(function () { if (run === introRun && !started) finishIntro('load-timeout'); }, 6000);
    setTimeout(function () { if (run === introRun) finishIntro('max-duration'); }, 15000);
  }

  /* ---------- light / dark theme with a circular reveal from the switch ---------- */
  function currentTheme() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
  function syncThemeSwitch() { var b = $('#themeToggle'), d = currentTheme() === 'dark'; b.setAttribute('aria-checked', String(d)); b.title = d ? 'Switch to light mode' : 'Switch to dark mode'; }
  function setTheme(t, origin) {
    if (t === currentTheme()) return;
    var apply = function () { document.documentElement.dataset.theme = t; localStorage.setItem('taj.theme', t); syncThemeSwitch(); $$('.ovh-theme').forEach(function (b) { b.setAttribute('aria-checked', t === 'dark'); }); if ($('#mpx')) fitOverviewMap(); };
    if (REDUCED || !document.startViewTransition) { apply(); return; }
    var r = origin ? origin.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var vt = document.startViewTransition(apply);
    vt.ready.then(function () {
      document.documentElement.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 950, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' });
    });
    window.TAJ.themeTransition = vt;
  }
  // Taj City logo replays the intro video, then lands on the Overview
  $('.brand').addEventListener('click', function (e) { e.preventDefault(); closePopover(); startIntro(true); });
  document.addEventListener('click', function (e) {
    if (e.target.closest('.ovh-brand')) { e.preventDefault(); closePopover(); startIntro(true); }
    var th = e.target.closest('.ovh-theme'); if (th) { setTheme(currentTheme() === 'dark' ? 'light' : 'dark', th.querySelector('.ovh-th-knob')); }
  });
  $('#themeToggle').addEventListener('click', function () { setTheme(currentTheme() === 'dark' ? 'light' : 'dark', $('#themeToggle .tt-knob')); });
  syncThemeSwitch();

  window.TAJ = { S: S, D: D, K: K, buildCsv: buildCsv, repRows: repRows, render: render, setCommunity: setCommunity, setTheme: setTheme };
  startIntro(false);
})();
