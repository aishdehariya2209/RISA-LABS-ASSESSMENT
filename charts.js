/* Icons (Lucide-style outline, 1.75 stroke) + dependency-free SVG charts drawn at the container's real pixel size (1:1, crisp text). */
(function (root) {
  'use strict';
  var I = {
    chart: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-8"/>', home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    mega: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>', funnel: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>', usercheck: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 11l2 2 4-4"/>',
    flask: '<path d="M10 2v7.5L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9.5V2M8.5 2h7M7 16h10"/>', check: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 12 2 2 4-4"/>',
    checkc: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>', spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', down: '<path d="m6 9 6 6 6-6"/>', bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.1 10.4A6 6 0 1 1 10.3 18M7 6h1v4M16.7 13.9l.7.7-2.8 2.8"/>', wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>', tent: '<path d="M3.5 21 14 3M20.5 21 10 3M15.5 21 12 15l-3.5 6M2 21h20"/>',
    arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>', arrowr: '<path d="m9 18 6-6-6-6"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    up: '<path d="m18 15-6-6-6 6"/>', dn: '<path d="m6 9 6 6 6-6"/>', trendup: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>', trenddn: '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4M12 17h.01"/>', alertc: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
    bot: '<path d="M12 8V4H8"/><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', ul: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>', refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', gauge: '<path d="m12 14 4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
    bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>', scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>', ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22M18 2l4 4-4 4M2 6h1.9c1.5 0 2.9.9 3.6 2.2M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8M18 14l4 4-4 4"/>',
    bell2: '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0M3.3 15.3c-.4.5-.3 1.2.3 1.5.3.1.6.2.9.2h15c.3 0 .6-.1.9-.2.6-.3.7-1 .3-1.5C19.5 14 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.5 6-2.7 7.3"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>', ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>', mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>', compass: '<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
    flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 8 2a6 6 0 0 0 3.6-1.2.6.6 0 0 1 1 .5V14a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.5"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>', hist: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>'
  };
  function icon(n, s, sw) { return '<svg width="' + (s || 16) + '" height="' + (s || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.75) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[n] || I.info) + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function niceMax(v) { if (!(v > 0)) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))); var n = v / p; var st = [1, 2, 2.5, 3, 4, 5, 6, 8, 10]; for (var i = 0; i < st.length; i++) if (n <= st[i]) return st[i] * p; return 10 * p; }
  function nTicks(max, cap) { for (var n = cap; n >= 2; n--) { var st = max / n; var p = Math.pow(10, Math.floor(Math.log10(st))); var r = Math.round(st / p * 1000) / 1000; if ([1, 2, 2.5, 5, 10].indexOf(r) >= 0) return n; } return cap; }
  function widthOf(el, fallback) { var w = Math.floor(el.clientWidth || (el.parentNode && el.parentNode.clientWidth) || fallback || 600); return Math.max(260, w); }
  var AX = '#667085', GRID = '#EAECF0', INK = '#101828', INK2 = '#344054';
  function tipEl(el) { var t = el.querySelector('.tip'); if (!t) { t = document.createElement('div'); t.className = 'tip'; el.appendChild(t); } return t; }
  function placeTip(el, t, x, y) { var w = el.clientWidth; t.style.display = 'block'; var tw = t.offsetWidth; var left = x + 14; if (left + tw > w) left = x - tw - 14; t.style.left = Math.max(0, left) + 'px'; t.style.top = Math.max(0, y - 16) + 'px'; }
  function textW(s, px) { return String(s).length * (px || 12) * 0.56; }

  // ---------- line chart ----------
  function line(el, o) {
    var W = widthOf(el), H = o.height || 260, L = 52, R = 16, T = 14, B = 30; var n = o.labels.length;
    if (!n) { el.innerHTML = '<div class="empty">No data in this date range.</div>'; return; }
    var max = o.yMax || niceMax(Math.max.apply(null, o.series.map(function (s) { return Math.max.apply(null, s.values.map(function (v) { return v == null ? 0 : v; })); })) * 1.05);
    var x = function (i) { return L + (n === 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)); }, y = function (v) { return T + (H - T - B) * (1 - v / max); };
    var g = '', NT = nTicks(max, 4); for (var k = 0; k <= NT; k++) { var v = max * k / NT, yy = Math.round(y(v)) + 0.5; g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + GRID + '"/><text x="' + (L - 10) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="12" fill="' + AX + '">' + esc(o.yFmt ? o.yFmt(v, true) : Math.round(v)) + '</text>'; }
    var maxTicks = Math.max(2, Math.floor((W - L - R) / 86)); var step = Math.max(1, Math.ceil(n / maxTicks)); var xl = '';
    for (var i = 0; i < n; i += step) xl += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" fill="' + AX + '">' + esc(o.xFmt ? o.xFmt(o.labels[i]) : o.labels[i]) + '</text>';
    var paths = '';
    o.series.forEach(function (s) {
      var d = '', started = false; s.values.forEach(function (v, i) { if (v == null) { started = false; return; } d += (started ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); started = true; });
      if (s.area) { var first = s.values.findIndex(function (v) { return v != null; }); var last = s.values.length - 1; while (last > 0 && s.values[last] == null) last--; if (first >= 0) paths += '<path d="' + d + 'L' + x(last) + ' ' + y(0) + 'L' + x(first) + ' ' + y(0) + 'Z" fill="' + s.color + '" opacity=".07"/>'; }
      paths += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.width || 2) + '" ' + (s.dash ? 'stroke-dasharray="5 4"' : '') + ' stroke-linejoin="round" stroke-linecap="round"/>';
    });
    var marks = (o.marks || []).map(function (mk) { var i = o.labels.indexOf(mk.at); if (i < 0) return ''; var xx = Math.round(x(i)) + 0.5; return '<line x1="' + xx + '" x2="' + xx + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#D0D5DD" stroke-dasharray="3 3"/><text x="' + (xx + 5) + '" y="' + (T + 11) + '" font-size="11.5" font-weight="500" fill="' + AX + '">' + esc(mk.label) + '</text>'; }).join('');
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || 'line chart') + '">' + g + xl + marks + paths + '<line class="hl" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="#98A2B3" opacity="0"/><g class="hd"></g><rect class="ov" x="' + L + '" y="' + T + '" width="' + (W - L - R) + '" height="' + (H - T - B) + '" fill="transparent"/></svg>' + (o.legend === false ? '' : '<div class="legend">' + o.series.map(function (s) { return '<span><i style="background:' + s.color + (s.dash ? ';height:2px' : '') + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>');
    var svg = el.querySelector('svg'), ov = svg.querySelector('.ov'), hl = svg.querySelector('.hl'), hd = svg.querySelector('.hd'), tip = tipEl(el);
    function move(ev) {
      var r = svg.getBoundingClientRect(); var px = (ev.clientX - r.left); var i = Math.round((px - L) / ((W - L - R) / Math.max(1, n - 1))); i = Math.max(0, Math.min(n - 1, i));
      hl.setAttribute('x1', x(i)); hl.setAttribute('x2', x(i)); hl.setAttribute('opacity', 1);
      hd.innerHTML = o.series.map(function (s) { var v = s.values[i]; return v == null ? '' : '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="#fff" stroke="' + s.color + '" stroke-width="2"/>'; }).join('');
      tip.innerHTML = '<b>' + esc(o.tipLabel ? o.tipLabel(o.labels[i]) : o.labels[i]) + '</b>' + o.series.map(function (s) { var v = s.values[i]; return '<div class="r"><span><i class="dotc" style="background:' + s.color + '"></i>' + esc(s.name) + '</span><strong>' + esc(v == null ? '–' : (o.yFmt ? o.yFmt(v) : v)) + '</strong></div>'; }).join('');
      placeTip(el, tip, x(i), ev.clientY - r.top);
    }
    ov.addEventListener('mousemove', move); ov.addEventListener('mouseleave', function () { hl.setAttribute('opacity', 0); hd.innerHTML = ''; tip.style.display = 'none'; });
  }

  // ---------- grouped horizontal bars ----------
  function hbars(el, o) {
    var cats = o.cats; if (!cats.length) { el.innerHTML = '<div class="empty">No campaigns match the filters.</div>'; return; }
    var W = widthOf(el); var maxLbl = Math.max.apply(null, cats.map(function (c) { return textW(c, 13); }));
    var L = Math.min(Math.round(W * 0.32), Math.max(120, Math.round(maxLbl) + 20)), R = 64, T = 4, B = 28;
    var multi = o.series.length > 1; var bh = multi ? 12 : 18, gap = 4; var rowH = multi ? (bh * o.series.length + gap * (o.series.length - 1) + 18) : 34; var H = T + B + cats.length * rowH;
    var max = niceMax(Math.max.apply(null, o.series.map(function (s) { return Math.max.apply(null, s.values.map(function (v) { return v || 0; })); })) * 1.02);
    var x = function (v) { return L + (W - L - R) * (v / max); };
    var s = ''; var ticks = nTicks(max, Math.max(2, Math.min(5, Math.floor((W - L - R) / 90))));
    for (var k = 0; k <= ticks; k++) { var vv = max * k / ticks, xx = Math.round(x(vv)) + 0.5; s += '<line x1="' + xx + '" x2="' + xx + '" y1="' + T + '" y2="' + (H - B) + '" stroke="' + GRID + '"/><text x="' + xx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" fill="' + AX + '">' + esc(o.fmt ? o.fmt(vv, true) : Math.round(vv)) + '</text>'; }
    cats.forEach(function (c, i) {
      var y0 = T + i * rowH; s += '<text x="' + (L - 12) + '" y="' + (y0 + rowH / 2 + 4.5) + '" text-anchor="end" font-size="13" font-weight="500" fill="' + INK2 + '">' + esc(c) + '</text>';
      o.series.forEach(function (se, j) { var v = se.values[i]; var yy = y0 + (rowH - (bh * o.series.length + gap * (o.series.length - 1))) / 2 + j * (bh + gap);
        s += '<rect data-i="' + i + '" x="' + L + '" y="' + yy + '" width="' + Math.max(0, x(v || 0) - L) + '" height="' + bh + '" rx="2" fill="' + se.color + '"><title>' + esc(c + ' · ' + se.name + ': ' + (v == null ? '–' : (o.fmt ? o.fmt(v) : v))) + '</title></rect>';
        s += '<text x="' + (x(v || 0) + 8) + '" y="' + (yy + bh / 2 + 4) + '" font-size="12" font-weight="600" fill="' + INK2 + '">' + esc(v == null ? '–' : (o.fmt ? o.fmt(v) : v)) + '</text>'; });
    });
    el.innerHTML = (multi ? '<div class="legend" style="margin:0 0 10px">' + o.series.map(function (se) { return '<span><i style="background:' + se.color + '"></i>' + esc(se.name) + '</span>'; }).join('') + '</div>' : '') + '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || 'bar chart') + '">' + s + '</svg>';
    if (o.onClick) el.querySelectorAll('rect[data-i]').forEach(function (r) { r.style.cursor = 'pointer'; r.addEventListener('click', function () { o.onClick(+r.getAttribute('data-i')); }); });
  }

  // ---------- donut ----------
  function donut(el, o) {
    var segs = o.segments.filter(function (s) { return s.value > 0; }); var tot = segs.reduce(function (a, s) { return a + s.value; }, 0);
    var S = o.size || 168, cx = S / 2, cy = S / 2, r1 = S / 2 - 2, r0 = r1 - Math.round(S * 0.16); var a = -Math.PI / 2; var p = '';
    if (!tot) { el.innerHTML = '<div class="empty">No data</div>'; return; }
    segs.forEach(function (s) {
      var ang = s.value / tot * Math.PI * 2; var a2 = a + ang; var large = ang > Math.PI ? 1 : 0;
      var pt = function (r, t) { return (cx + r * Math.cos(t)).toFixed(2) + ' ' + (cy + r * Math.sin(t)).toFixed(2); };
      var d = segs.length === 1 ? 'M' + pt(r1, 0) + 'A' + r1 + ' ' + r1 + ' 0 1 1 ' + pt(r1, Math.PI * 1.999) + 'L' + pt(r0, Math.PI * 1.999) + 'A' + r0 + ' ' + r0 + ' 0 1 0 ' + pt(r0, 0) + 'Z'
        : 'M' + pt(r1, a) + 'A' + r1 + ' ' + r1 + ' 0 ' + large + ' 1 ' + pt(r1, a2) + 'L' + pt(r0, a2) + 'A' + r0 + ' ' + r0 + ' 0 ' + large + ' 0 ' + pt(r0, a) + 'Z';
      p += '<path d="' + d + '" fill="' + s.color + '" stroke="#fff" stroke-width="1.5"><title>' + esc(s.label + ': ' + s.value.toLocaleString('en-IN') + ' (' + (s.value / tot * 100).toFixed(1) + '%)') + '</title></path>';
      a = a2;
    });
    el.innerHTML = '<svg width="' + S + '" height="' + S + '" viewBox="0 0 ' + S + ' ' + S + '" role="img" aria-label="' + esc(o.title || 'donut') + '" style="margin:0 auto">' + p + '<text x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" font-size="20" font-weight="700" fill="' + INK + '" style="font-variant-numeric:tabular-nums">' + esc(o.centerValue) + '</text><text x="' + cx + '" y="' + (cy + 20) + '" text-anchor="middle" font-size="12" fill="' + AX + '">' + esc(o.centerLabel) + '</text></svg>';
  }

  // ---------- vertical bars ----------
  function vbars(el, o) {
    var n = o.labels.length; if (!n) { el.innerHTML = '<div class="empty">No data</div>'; return; }
    var W = widthOf(el), H = o.height || 220, L = 44, R = 12, T = 22, B = 30; var max = o.yMax || niceMax(Math.max.apply(null, o.values.map(function (v) { return v || 0; })) * 1.1);
    var bw = (W - L - R) / n; var barW = Math.min(64, bw * 0.56); var s = '';
    var NT = nTicks(max, 4); for (var k = 0; k <= NT; k++) { var v = max * k / NT, yy = Math.round(T + (H - T - B) * (1 - k / NT)) + 0.5; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + GRID + '"/><text x="' + (L - 8) + '" y="' + (yy + 4) + '" font-size="12" text-anchor="end" fill="' + AX + '">' + esc(o.fmt ? o.fmt(v, true) : Math.round(v)) + '</text>'; }
    o.values.forEach(function (v, i) { var h = (H - T - B) * ((v || 0) / max); var xx = L + i * bw + (bw - barW) / 2; var c = (o.colors && o.colors[i]) || o.color || '#5B45E0';
      s += '<rect x="' + xx + '" y="' + (H - B - h) + '" width="' + barW + '" height="' + h + '" rx="3" fill="' + c + '"><title>' + esc(o.labels[i] + ': ' + (o.fmt ? o.fmt(v) : v)) + '</title></rect><text x="' + (xx + barW / 2) + '" y="' + (H - B - h - 7) + '" text-anchor="middle" font-size="12.5" font-weight="600" fill="' + INK + '">' + esc(v == null ? '–' : (o.fmt ? o.fmt(v) : v)) + '</text><text x="' + (xx + barW / 2) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="12" fill="' + AX + '">' + esc(o.labels[i]) + '</text>'; });
    if (o.ref != null) { var ry = T + (H - T - B) * (1 - o.ref / max); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ry + '" y2="' + ry + '" stroke="#B42318" stroke-dasharray="4 4"/><text x="' + (W - R) + '" y="' + (ry - 6) + '" text-anchor="end" font-size="12" fill="#B42318">' + esc(o.refLabel || '') + '</text>'; }
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || 'bar chart') + '">' + s + '</svg>';
  }


  // ---------- waterfall (totals + signed deltas, connectors, optional reference line) ----------
  function wrap2(t, n) { var w = String(t).split(' '), a = '', b = ''; w.forEach(function (x) { if (!b && (a + ' ' + x).trim().length <= n) a = (a + ' ' + x).trim(); else b = (b + ' ' + x).trim(); }); if (b.length > n + 2) b = b.slice(0, n) + '…'; return [a, b]; }
  function waterfall(el, o) {
    var st = o.steps; var n = st.length; if (!n) { el.innerHTML = '<div class="empty">No data</div>'; return; }
    var W = widthOf(el), H = o.height || 260, L = 52, R = 12, T = 26, B = 40;
    var run = 0, bars = []; st.forEach(function (x) { if (x.type === 'total') { bars.push({ a: 0, b: x.value, x: x }); run = x.value; } else { bars.push({ a: run, b: run + x.value, x: x }); run += x.value; } });
    var hi = Math.max.apply(null, bars.map(function (b) { return Math.max(b.a, b.b); }).concat([o.ref || 0]));
    var lo = o.zero === false ? Math.min.apply(null, bars.map(function (b) { return b.x.type === 'total' ? b.b : Math.min(b.a, b.b); }).concat(o.ref != null ? [o.ref] : [])) : 0;
    if (o.zero === false) { var span0 = hi - lo; lo = Math.max(0, lo - span0 * 0.25); var p = Math.pow(10, Math.floor(Math.log10(Math.max(1, lo)))); lo = Math.floor(lo / p) * p; }
    var max = lo + niceMax((hi - lo) * 1.08);
    var y = function (v) { return T + (H - T - B) * (1 - (v - lo) / (max - lo)); };
    var NT = nTicks(max - lo, 4), s = '';
    for (var k = 0; k <= NT; k++) { var v = lo + (max - lo) * k / NT, yy = Math.round(y(v)) + 0.5; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + GRID + '"/><text x="' + (L - 8) + '" y="' + (yy + 4) + '" font-size="12" text-anchor="end" fill="' + AX + '">' + esc(o.fmt ? o.fmt(v, true) : Math.round(v)) + '</text>'; }
    var bw = (W - L - R) / n, barW = Math.min(56, bw * 0.62);
    bars.forEach(function (b, i) {
      var x0 = L + i * bw + (bw - barW) / 2, top = y(Math.max(b.a, b.b)), bot = y(Math.max(lo, Math.min(b.a, b.b))), h = Math.max(1.5, bot - top);
      var tot = b.x.type === 'total'; var c = b.x.color || (tot ? '#5B45E0' : b.b >= b.a ? '#12B76A' : '#F04438');
      s += '<rect x="' + x0.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + c + '"><title>' + esc(b.x.label + ': ' + (tot ? '' : (b.x.value >= 0 ? '+' : '')) + (o.fmt ? o.fmt(b.x.value) : b.x.value)) + '</title></rect>';
      var lab = tot ? (o.fmt ? o.fmt(b.x.value) : b.x.value) : (b.x.value >= 0 ? '+' : '−') + (o.fmt ? o.fmt(Math.abs(b.x.value)) : Math.abs(b.x.value));
      s += '<text x="' + (x0 + barW / 2).toFixed(1) + '" y="' + (top - 7).toFixed(1) + '" text-anchor="middle" font-size="12.5" font-weight="' + (tot ? 700 : 600) + '" fill="' + (tot ? INK : b.b >= b.a ? '#067647' : '#B42318') + '">' + esc(lab) + '</text>';
      if (i < n - 1) { var nx = L + (i + 1) * bw + (bw - barW) / 2, yy2 = y(b.b); s += '<line x1="' + (x0 + barW).toFixed(1) + '" x2="' + nx.toFixed(1) + '" y1="' + yy2.toFixed(1) + '" y2="' + yy2.toFixed(1) + '" stroke="#98A2B3" stroke-dasharray="2 2"/>'; }
      var ls = wrap2(b.x.label, Math.max(8, Math.floor(bw / 6.6))); s += '<text x="' + (L + i * bw + bw / 2).toFixed(1) + '" y="' + (H - B + 16) + '" text-anchor="middle" font-size="11.5" fill="' + (tot ? INK2 : AX) + '" font-weight="' + (tot ? 600 : 400) + '">' + esc(ls[0]) + (ls[1] ? '<tspan x="' + (L + i * bw + bw / 2).toFixed(1) + '" dy="14">' + esc(ls[1]) + '</tspan>' : '') + '</text>';
    });
    if (o.ref != null) { var ry = y(o.ref); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ry.toFixed(1) + '" y2="' + ry.toFixed(1) + '" stroke="#B54708" stroke-width="1.25" stroke-dasharray="5 4"/>'; }
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || 'waterfall chart') + '">' + s + '</svg><div class="legend"><span><i style="background:' + (st[0].color || '#98A2B3') + '"></i>' + esc(st[0].label) + '</span><span><i style="background:#12B76A"></i>Increase</span><span><i style="background:#F04438"></i>Decrease</span><span><i style="background:' + (st[n - 1].color || '#5B45E0') + '"></i>' + esc(st[n - 1].label) + '</span>' + (o.ref != null ? '<span><i style="background:none;border-top:2px dashed #B54708;height:0;width:16px;border-radius:0"></i>' + esc(o.refLabel) + '</span>' : '') + (o.zero === false ? '<span class="muted">Axis starts at ' + esc(o.fmt ? o.fmt(lo, true) : lo) + '</span>' : '') + '</div>';
  }
  // ---------- 100% stacked share bar ----------
  function sharebar(el, o) {
    var W = Math.max(80, Math.floor(el.clientWidth || 300)), H = o.height || 28, tot = o.segments.reduce(function (a, x) { return a + (x.value || 0); }, 0) || 1, x = 0, s = '';
    o.segments.forEach(function (g) { var w = (g.value || 0) / tot * W; if (w <= 0) return; s += '<rect x="' + x.toFixed(1) + '" y="0" width="' + Math.max(0, w - 1.5).toFixed(1) + '" height="' + H + '" fill="' + g.color + '"><title>' + esc(g.label + ': ' + (g.value / tot * 100).toFixed(1) + '%') + '</title></rect>'; if (w > 34) s += '<text x="' + (x + 6).toFixed(1) + '" y="' + (H / 2 + 4) + '" font-size="11" font-weight="600" fill="#fff">' + Math.round(g.value / tot * 100) + '%</text>'; x += w; });
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || 'share bar') + '" style="border-radius:4px">' + s + '</svg>';
  }

  root.CFCharts = { icon: icon, esc: esc, line: line, hbars: hbars, donut: donut, vbars: vbars, waterfall: waterfall, sharebar: sharebar, niceMax: niceMax };
})(window);
