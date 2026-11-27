/* CampusFest Growth Center - app core: state, persistence, filters, header, Growth Intelligence dashboard, shared UI helpers. */
(function () {
  'use strict';
  var E = window.CFEngine, C = window.CFCharts, esc = C.esc, icon = C.icon, U = E.util, RAW = window.CF_RAW;
  var KEY = 'cf-growth-center-v1';
  var PALETTE = { C01: '#444CE7', C02: '#7A5AF8', C03: '#DD2590', C04: '#0E9384', C05: '#2E90FA', C06: '#DC6803', C07: '#4CA30D', WALKIN: '#98A2B3' };
  var EXTRA = ['#0BA5EC', '#9E77ED', '#669F2A', '#E62E05', '#475467', '#C11574', '#15B79E'];
  var STATUSES = ['Open', 'In progress', 'Blocked', 'Done'];
  var CF = window.CF = { pages: {}, STATUSES: STATUSES };

  function seedTasks() {
    return [
      { id: 'T-seed-1', title: 'Shift Paid Social to retargeting engaged leads only', owner: 'Arjun Verma', due: '2025-03-20', status: 'In progress', priority: 'High', campaign_id: 'C02', notes: 'Paid Social ₹274 per attendee vs blended ₹134.', source: 'seed', created: '2025-03-10' },
      { id: 'T-seed-2', title: 'Sign squad-perk MoUs with 10 partner colleges', owner: 'Meera Iyer', due: '2025-03-25', status: 'Open', priority: 'Medium', campaign_id: 'C04', notes: '', source: 'seed', created: '2025-03-10' },
      { id: 'T-seed-3', title: 'Send WhatsApp reconfirmation to registrants from 6+ weeks out', owner: 'Dev Malhotra', due: '2025-04-05', status: 'Done', priority: 'High', campaign_id: null, notes: 'Early registrants show at 62–64% vs 72–74% for late ones.', source: 'seed', created: '2025-03-20' },
      { id: 'T-seed-4', title: 'Set up gate resolution desk for denied / pending check-ins', owner: 'Meera Iyer', due: '2025-04-11', status: 'Blocked', priority: 'High', campaign_id: 'C01', notes: 'Waiting on scanner vendor.', source: 'seed', created: '2025-03-28' },
      { id: 'T-seed-5', title: 'Move creators to promo-code payouts per verified attendee', owner: 'Nisha Rao', due: '2025-04-30', status: 'Open', priority: 'Medium', campaign_id: 'C03', notes: '', source: 'seed', created: '2025-04-01' }
    ];
  }
  function defaults() {
    return { v: 1, patches: [], tasks: seedTasks(), campaignMeta: {}, owners: [], settings: Object.assign({}, E.DEFAULT_SETTINGS),
      ui: { page: 'growth', asOf: RAW.event.history_end, start: RAW.event.history_start, channels: [], audience: 'all', trend: 'conv', comp: 'regs', seg: 'source' },
      ai: { provider: 'auto', geminiKey: '', model: 'gemini-2.5-flash' }, chat: [], proposals: {} };
  }
  var persistOK = true;
  function load() {
    var d = defaults(); var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { persistOK = false; }
    if (!s || s.v !== 1) return d;
    return { v: 1, patches: Array.isArray(s.patches) ? s.patches : [], tasks: Array.isArray(s.tasks) ? s.tasks : d.tasks, campaignMeta: s.campaignMeta || {}, owners: s.owners || [],
      settings: Object.assign({}, d.settings, s.settings || {}), ui: Object.assign({}, d.ui, s.ui || {}), ai: Object.assign({}, d.ai, s.ai || {}), chat: Array.isArray(s.chat) ? s.chat.slice(-60) : [], proposals: s.proposals || {} };
  }
  CF.state = load();
  CF.save = function () {
    try { CF.state.chat = CF.state.chat.slice(-60); localStorage.setItem(KEY, JSON.stringify(CF.state)); persistOK = true; } catch (e) { persistOK = false; }
    var pn = document.getElementById('persistNote'); if (pn) pn.innerHTML = persistOK ? '<i></i><span>Changes saved in this browser</span>' : '<i style="background:#f59e0b"></i><span>Storage blocked: changes last until reload</span>';
  };
  CF.resetAll = function () { CF.state = defaults(); CF.save(); CF.rebuild(); CF.render(); };

  // ---------- model ----------
  var M = null, cache = {};
  CF.rebuild = function () {
    var data = E.applyPatches(RAW, CF.state.patches); M = E.prepare(data); cache = {}; CF.patchReport = data._patchReport;
    var ui = CF.state.ui; if (!U.isDate(ui.asOf) || ui.asOf < M.historyStart || ui.asOf > M.historyEnd) ui.asOf = M.historyEnd;
    if (!U.isDate(ui.start) || ui.start > ui.asOf || ui.start < M.historyStart) ui.start = M.historyStart;
  };
  CF.M = function () { return M; };
  CF.addPatch = function (p) { CF.state.patches.push(Object.assign({ at: new Date().toISOString() }, p)); CF.save(); CF.rebuild(); CF.render(); };
  CF.filterIds = function () {
    var ui = CF.state.ui; var ids = null;
    if (ui.channels && ui.channels.length) ids = ui.channels.slice();
    if (ui.audience && ui.audience !== 'all') { var grp = E.AUDIENCES[ui.audience]; var a = E.campaignList(M).filter(function (c) { return grp && grp.channels.indexOf(c.channel) >= 0; }).map(function (c) { return c.id; }); ids = ids ? ids.filter(function (i) { return a.indexOf(i) >= 0; }) : a; if (!ids.length) ids = ['__none__']; }
    return ids;
  };
  CF.snap = function (extra) {
    var ui = CF.state.ui; var o = Object.assign({ asOf: ui.asOf, start: ui.start, campaigns: CF.filterIds(), settings: CF.state.settings }, extra || {});
    var k = JSON.stringify(o); if (!cache[k]) cache[k] = E.snapshot(M, o); return cache[k];
  };
  CF.campaigns = function () { return E.campaignList(M).map(function (c) { return Object.assign(c, { meta: CF.state.campaignMeta[c.id] || {} }); }); };
  CF.color = function (id) { if (PALETTE[id]) return PALETTE[id]; var ids = M.campaigns.map(function (c) { return c.campaign_id; }).filter(function (i) { return !PALETTE[i]; }); var i = ids.indexOf(id); return EXTRA[(i < 0 ? 0 : i) % EXTRA.length]; };
  CF.owners = function () { var o = {}; Object.keys(M.owners).forEach(function (k) { o[M.owners[k]] = 1; }); CF.state.owners.forEach(function (n) { o[n] = 1; }); CF.state.tasks.forEach(function (t) { if (t.owner) o[t.owner] = 1; }); o['Growth APM'] = 1; return Object.keys(o).sort(); };
  CF.today = function () { return CF.state.ui.asOf; };

  // ---------- formatting ----------
  CF.fmt = function (n) { return n == null || !isFinite(n) ? '–' : Math.round(n).toLocaleString('en-IN'); };
  CF.inr = function (n) { return n == null || !isFinite(n) ? '–' : (n < 0 ? '-₹' : '₹') + Math.abs(Math.round(n)).toLocaleString('en-IN'); };
  CF.inrK = function (n) { if (n == null || !isFinite(n)) return '–'; var a = Math.abs(n); return (n < 0 ? '-' : '') + '₹' + (a >= 1e5 ? (a / 1e5).toFixed(2).replace(/\.?0+$/, '') + 'L' : a >= 1e3 ? (a / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : Math.round(a)); };
  CF.pct = function (x, d) { return x == null || !isFinite(x) ? '–' : (x * 100).toFixed(d == null ? 1 : d) + '%'; };
  CF.badge = function (r) { return r == null ? 'b-gray' : r >= 0.95 ? 'b-green' : r >= 0.8 ? 'b-orange' : 'b-red'; };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  CF.d = function (s, yr) { if (!s) return '–'; var p = s.slice(0, 10).split('-'); return MON[+p[1] - 1] + ' ' + (+p[2]) + (yr === false ? '' : ', ' + p[0]); };
  CF.actionBadge = function (a) { return a === 'Scale' ? 'b-green' : a === 'Stop' ? 'b-red' : a === 'Change' ? 'b-orange' : 'b-gray'; };

  // ---------- UI helpers ----------
  CF.toast = function (msg) { var t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(CF._tt); CF._tt = setTimeout(function () { t.classList.remove('show'); }, 2600); };
  CF.openModal = function (html, bind) { var m = document.getElementById('modal'); m.innerHTML = html; document.getElementById('modalBg').classList.add('open'); if (bind) bind(m); var f = m.querySelector('input,select,textarea'); if (f) f.focus(); };
  CF.closeModal = function () { document.getElementById('modalBg').classList.remove('open'); };
  CF.confirm = function (msg, yes, label) {
    CF.openModal('<h3>Please confirm</h3><p>' + esc(msg) + '</p><div class="foot"><button class="btn sec" data-x>Cancel</button><button class="btn danger" data-y>' + esc(label || 'Confirm') + '</button></div>', function (m) {
      m.querySelector('[data-x]').onclick = CF.closeModal; m.querySelector('[data-y]').onclick = function () { CF.closeModal(); yes(); };
    });
  };
  document.getElementById('modalBg').addEventListener('mousedown', function (e) { if (e.target.id === 'modalBg') CF.closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { CF.closeModal(); closePops(); document.querySelectorAll('.drawer.open').forEach(function (d) { d.classList.remove('open'); }); } });

  // ---------- tasks (shared) ----------
  CF.newId = function (p) { return (p || 'T') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  CF.addTask = function (t) {
    var task = Object.assign({ id: CF.newId('T'), status: 'Open', priority: 'Medium', owner: 'Unassigned', due: U.addDays(CF.today(), 7), campaign_id: null, notes: '', source: 'manual', created: CF.today() }, t);
    CF.state.tasks.push(task); CF.save(); return task;
  };
  CF.updateTask = function (id, vals) { var t = CF.state.tasks.find(function (x) { return x.id === id; }); if (t) Object.assign(t, vals); CF.save(); };
  CF.deleteTask = function (id) { CF.state.tasks = CF.state.tasks.filter(function (x) { return x.id !== id; }); CF.save(); };
  CF.openTaskModal = function (task, onSaved) {
    var t = Object.assign({ title: '', owner: 'Unassigned', due: U.addDays(CF.today(), 7), status: 'Open', priority: 'Medium', campaign_id: '', notes: '' }, task || {});
    var owners = CF.owners(); if (t.owner && owners.indexOf(t.owner) < 0) owners.push(t.owner);
    var camps = CF.campaigns().filter(function (c) { return !c.virtual; });
    CF.openModal('<h3>' + (t.id ? 'Edit task' : 'New task') + '</h3>' +
      '<div class="field" id="f-title"><label>Title *</label><input id="t-title" maxlength="140" value="' + esc(t.title) + '"><span class="err">Title needs at least 3 characters.</span></div>' +
      '<div class="two"><div class="field"><label>Owner</label><input id="t-owner" list="ownerList" value="' + esc(t.owner) + '"><datalist id="ownerList">' + owners.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') + '</datalist></div>' +
      '<div class="field" id="f-due"><label>Deadline *</label><input id="t-due" type="date" value="' + esc(t.due || '') + '"><span class="err">Pick a valid date.</span></div></div>' +
      '<div class="two"><div class="field"><label>Status</label><select id="t-status">' + STATUSES.map(function (s) { return '<option' + (s === t.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Priority</label><select id="t-pri">' + ['High', 'Medium', 'Low'].map(function (s) { return '<option' + (s === t.priority ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="field"><label>Linked campaign</label><select id="t-camp"><option value="">— none —</option>' + camps.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === t.campaign_id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Notes / rationale</label><textarea id="t-notes" rows="3" maxlength="800">' + esc(t.notes || t.rationale || '') + '</textarea></div>' +
      '<div class="foot">' + (t.id ? '<button class="btn danger" data-del style="margin-right:auto">' + icon('trash', 15) + ' Delete</button>' : '') + '<button class="btn sec" data-x>Cancel</button><button class="btn" data-s>Save task</button></div>',
      function (m) {
        m.querySelector('[data-x]').onclick = CF.closeModal;
        if (t.id) m.querySelector('[data-del]').onclick = function () { CF.confirm('Delete task "' + t.title + '"?', function () { CF.deleteTask(t.id); CF.toast('Task deleted'); CF.render(); }, 'Delete'); };
        m.querySelector('[data-s]').onclick = function () {
          var title = m.querySelector('#t-title').value.trim(), due = m.querySelector('#t-due').value, ok = true;
          m.querySelector('#f-title').classList.toggle('bad', title.length < 3); if (title.length < 3) ok = false;
          m.querySelector('#f-due').classList.toggle('bad', !U.isDate(due)); if (!U.isDate(due)) ok = false;
          if (!ok) return;
          var vals = { title: title, owner: m.querySelector('#t-owner').value.trim() || 'Unassigned', due: due, status: m.querySelector('#t-status').value, priority: m.querySelector('#t-pri').value, campaign_id: m.querySelector('#t-camp').value || null, notes: m.querySelector('#t-notes').value.trim() };
          if (CF.owners().indexOf(vals.owner) < 0 && vals.owner !== 'Unassigned') CF.state.owners.push(vals.owner);
          var saved; if (t.id) { CF.updateTask(t.id, vals); saved = t; } else saved = CF.addTask(Object.assign({ source: t.source || 'manual', recKey: t.recKey }, vals));
          CF.closeModal(); CF.toast(t.id ? 'Task updated' : 'Task created'); if (onSaved) onSaved(saved); CF.render();
        };
      });
  };

  // ---------- navigation & header ----------
  var NAV = [['lbl', 'Analyze'], ['growth', 'chart', 'Growth Intelligence'], ['overview', 'home', 'Overview'], ['funnel', 'funnel', 'Funnel & Conversion'], ['audience', 'users', 'Audience'], ['campaigns', 'mega', 'Campaigns'],
    ['lbl', 'Plan & act'], ['experiments', 'flask', 'Experiments'], ['scenario', 'sliders', 'Scenario Planner'], ['tasks', 'check', 'Tasks & Execution'], ['analyst', 'spark', 'AI Growth Analyst', 'AI'], ['lbl', 'Workspace'], ['data', 'db', 'Data & Settings']];
  var TITLES = { growth: 'CampusFest 2025 Growth Intelligence', overview: 'Overview', campaigns: 'Campaigns', funnel: 'Funnel & Conversion', audience: 'Audience', experiments: 'Experiments', scenario: 'Scenario Planner', tasks: 'Tasks & Execution', analyst: 'AI Growth Analyst', data: 'Data & Settings' };
  CF.go = function (p) { CF.state.ui.page = p; CF.save(); CF.render(); window.scrollTo(0, 0); document.getElementById('side').classList.remove('open'); };
  function renderNav() {
    document.getElementById('nav').innerHTML = NAV.map(function (n) {
      if (n[0] === 'lbl') return '<div class="navlabel">' + n[1] + '</div>';
      return '<button data-p="' + n[0] + '" class="' + (CF.state.ui.page === n[0] ? 'active' : '') + '"' + (CF.state.ui.page === n[0] ? ' aria-current="page"' : '') + '>' + icon(n[1], 17) + '<span>' + n[2] + '</span>' + (n[3] ? '<span class="tag">' + n[3] + '</span>' : '') + '</button>';
    }).join('');
    document.querySelectorAll('#nav button').forEach(function (b) { b.title = b.textContent; b.onclick = function () { CF.go(b.getAttribute('data-p')); }; });
    document.querySelector('.app').classList.toggle('collapsed', !!CF.state.ui.sideCollapsed);
  }
  function closePops() { document.querySelectorAll('.pop.open').forEach(function (p) { p.classList.remove('open'); }); }
  CF.closePops = closePops;
  document.addEventListener('mousedown', function (e) { if (!e.target.closest('.ctl')) closePops(); });
  function togglePop(id) { var p = document.getElementById(id); var open = p.classList.contains('open'); closePops(); if (!open) p.classList.add('open'); }
  function renderHeader() {
    var ui = CF.state.ui;
    document.getElementById('pageTitle').textContent = TITLES[ui.page] || TITLES.growth;
    document.title = (TITLES[ui.page] || 'Growth Intelligence') + ' · RISA Growth Center';
    document.getElementById('pageSub').innerHTML = icon('pin', 14) + '<span>Bengaluru</span>';
    document.getElementById('sideEvent').textContent = M.event.event_name;
    var db = document.getElementById('dateBtn'); db.innerHTML = icon('cal', 15) + '<span>' + (ui.start.slice(0, 4) === ui.asOf.slice(0, 4) ? CF.d(ui.start, false) : CF.d(ui.start)) + ' – ' + CF.d(ui.asOf) + '</span>' + icon('down', 14);
    db.onclick = function () { togglePop('datePop'); };
    var pres = [['Full campaign', M.historyStart, M.historyEnd], ['Mid-campaign (15 Mar)', M.historyStart, '2025-03-15'], ['Event eve (11 Apr)', M.historyStart, '2025-04-11'], ['March only', '2025-03-01', '2025-03-31'], ['Event days', M.eventStartDate, M.eventEndDate], ['Last 14 days', U.addDays(ui.asOf, -13) < M.historyStart ? M.historyStart : U.addDays(ui.asOf, -13), ui.asOf]];
    document.getElementById('datePop').innerHTML = '<h4>Date range</h4><div class="drow"><label for="dpFrom">From</label><input type="date" id="dpFrom" min="' + M.historyStart + '" max="' + M.historyEnd + '" value="' + ui.start + '"></div><div class="drow"><label for="dpTo">As of</label><input type="date" id="dpTo" min="' + M.historyStart + '" max="' + M.historyEnd + '" value="' + ui.asOf + '"></div><p class="note" style="margin:8px 0 0">Totals are cumulative to the end of <b>As of</b> (IST). "In range" flows use From → As of. Nothing after As of is used.</p><div class="presets">' + pres.map(function (p, i) { return '<button class="chip" data-pr="' + i + '">' + p[0] + '</button>'; }).join('') + '</div><div class="small" id="dpErr" style="color:var(--neg);margin-top:8px"></div><div class="applyrow"><button class="btn sm sec" id="dpCancel">Cancel</button><button class="btn sm" id="dpApply">Apply</button></div>';
    document.querySelectorAll('[data-pr]').forEach(function (b) { b.onclick = function () { var p = pres[+b.getAttribute('data-pr')]; document.getElementById('dpFrom').value = p[1]; document.getElementById('dpTo').value = p[2]; document.querySelectorAll('[data-pr]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    document.getElementById('dpCancel').onclick = closePops;
    document.getElementById('dpApply').onclick = function () {
      var f = document.getElementById('dpFrom').value, t = document.getElementById('dpTo').value, err = '';
      if (!U.isDate(f) || !U.isDate(t)) err = 'Pick both dates.'; else if (f > t) err = '"From" must be on or before "As of".'; else if (f < M.historyStart || t > M.historyEnd) err = 'Data covers ' + CF.d(M.historyStart) + ' – ' + CF.d(M.historyEnd) + '.';
      if (err) { document.getElementById('dpErr').textContent = err; return; }
      ui.start = f; ui.asOf = t; CF.save(); closePops(); CF.render();
    };
    var camps = CF.campaigns(); var cb = document.getElementById('chanBtn');
    cb.classList.toggle('on', ui.channels.length > 0);
    cb.innerHTML = icon('filter', 14) + '<span>' + (ui.channels.length ? ui.channels.length + ' channel' + (ui.channels.length > 1 ? 's' : '') : 'All channels') + '</span>' + icon('down', 14); cb.onclick = function () { togglePop('chanPop'); };
    document.getElementById('chanPop').innerHTML = '<h4>Channels</h4>' + camps.map(function (c) { return '<label><input type="checkbox" value="' + esc(c.id) + '"' + (ui.channels.indexOf(c.id) >= 0 ? ' checked' : '') + '><i class="dotc" style="background:' + CF.color(c.id) + '"></i>' + esc(c.name) + '</label>'; }).join('') + '<div class="applyrow" style="justify-content:space-between"><button class="chip" id="chAll">All channels</button><button class="btn sm" id="chApply">Apply</button></div>';
    document.getElementById('chAll').onclick = function () { ui.channels = []; CF.save(); closePops(); CF.render(); };
    document.getElementById('chApply').onclick = function () { ui.channels = Array.from(document.querySelectorAll('#chanPop input:checked')).map(function (i) { return i.value; }); CF.save(); closePops(); CF.render(); };
    var ab = document.getElementById('audBtn'); ab.classList.toggle('on', ui.audience !== 'all');
    ab.innerHTML = icon('users', 14) + '<span>' + (ui.audience === 'all' ? 'All audiences' : E.AUDIENCES[ui.audience].label) + '</span>' + icon('down', 14); ab.onclick = function () { togglePop('audPop'); };
    document.getElementById('audPop').innerHTML = '<h4>Audience group</h4>' + [['all', 'All audiences']].concat(Object.keys(E.AUDIENCES).map(function (k) { return [k, E.AUDIENCES[k].label]; })).map(function (a) { return '<label><input type="radio" name="aud" value="' + a[0] + '"' + (ui.audience === a[0] ? ' checked' : '') + '>' + esc(a[1]) + '</label>'; }).join('') + '<p class="note" style="margin-top:8px">Groups campaigns by how people were reached.</p>';
    document.querySelectorAll('#audPop input').forEach(function (r) { r.onchange = function () { ui.audience = r.value; CF.save(); closePops(); CF.render(); }; });
    var al = alerts(); var bb = document.getElementById('bellBtn'); bb.innerHTML = icon('bell', 18) + (al.length ? '<span class="dot"></span>' : ''); bb.onclick = function () { togglePop('bellPop'); };
    bb.setAttribute('aria-label', 'Alerts (' + al.length + ')');
    document.getElementById('bellPop').innerHTML = '<h4>Alerts · ' + al.length + '</h4>' + (al.length ? al.map(function (a) { return '<div class="n">' + a + '</div>'; }).join('') : '<div class="empty">No alerts</div>');
    var s = CF.snap(); var tb = document.getElementById('timeBanner');
    var parts = [icon('clock', 14) + '<span>Data as of <b>' + CF.d(ui.asOf) + '</b>, end of day IST</span>', '<span>Range ' + CF.d(ui.start, false) + ' – ' + CF.d(ui.asOf, false) + '</span>', '<span>' + (s.eventOver ? 'Event finished · ' + CF.d(M.eventStartDate, false) + '–' + CF.d(M.eventEndDate, false).replace(/^\w+ /, '') : s.eventStarted ? 'Event in progress' : '<b>' + s.daysToEvent + '</b> days to event') + '</span>'];
    if (CF.filterIds()) parts.push('<span class="badge b-purple">Filtered</span><span>targets are event-wide, so % of target is hidden</span>');
    if (CF.state.patches.length) parts.push('<span class="badge b-orange">' + CF.state.patches.length + ' data edit' + (CF.state.patches.length > 1 ? 's' : '') + '</span>');
    tb.innerHTML = parts.join('<span class="sep"></span>');
  }
  function alerts() {
    var s = CF.snap(); var out = []; var ts = E.taskStats(CF.state.tasks, CF.today());
    if (ts.overdue) out.push('<b>' + ts.overdue + ' overdue task' + (ts.overdue > 1 ? 's' : '') + '</b> at ' + CF.d(CF.today()) + '. <a href="#" data-go="tasks">Open tasks</a>');
    var r = E.recommend(M, s); r.items.filter(function (i) { return i.action === 'Stop'; }).forEach(function (i) { out.push('<b>Stop signal · ' + esc(i.name) + '</b><br>' + esc(i.reasons[0])); });
    if (s.total.gateLost) out.push('<b>' + s.total.gateLost + ' registrants</b> had denied or pending check-ins and were never admitted.');
    if (s.vsTarget && s.vsTarget.comparable && s.vsTarget.spend > 0.9) out.push('<b>Budget ' + CF.pct(s.vsTarget.spend, 0) + ' used</b> (' + CF.inr(s.total.spend) + ' of ' + CF.inr(s.target.marketing_budget_inr) + ').');
    if (s.target && s.projection.expected != null && s.projection.expected < s.target.unique_external_visitors_goal && !s.filtered) out.push('<b>Projection below target</b> · ' + CF.fmt(s.projection.expected) + ' vs ' + CF.fmt(s.target.unique_external_visitors_goal) + '.');
    if (CF.patchReport && CF.patchReport.failed.length) out.push('<b>' + CF.patchReport.failed.length + ' data edit(s) could not be applied</b> (record missing).');
    return out;
  }
  document.addEventListener('click', function (e) { var a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); closePops(); CF.go(a.getAttribute('data-go')); } });

  // ---------- shared building blocks ----------
  CF.info = function (tip) { return '<span class="info" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + icon('info', 14) + '</span>'; };
  CF.sec = function (eyebrow, title, desc, right) { return '<div class="sechead"><div>' + (eyebrow ? '<div class="eyebrow">' + eyebrow + '</div>' : '') + '<h2>' + title + '</h2>' + (desc ? '<p>' + desc + '</p>' : '') + '</div>' + (right || '') + '</div>'; };
  CF.cardHead = function (title, desc, right, tip) { return '<div class="card-h"><div style="min-width:0"><h3>' + title + (tip ? ' ' + CF.info(tip) : '') + '</h3>' + (desc ? '<div class="desc">' + desc + '</div>' : '') + '</div>' + (right ? '<div class="flex">' + right + '</div>' : '') + '</div>'; };
  CF.seg = function (id, opts, cur) { return '<div class="seg" id="' + id + '" role="tablist">' + opts.map(function (o) { return '<button role="tab" data-v="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '" aria-selected="' + (cur === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
  CF.semColor = function (r) { return r == null ? '#98A2B3' : r >= 0.95 ? '#12B76A' : r >= 0.8 ? '#F79009' : '#F04438'; };
  CF.ach = function (r, mode) { if (r == null) return '<span class="muted">–</span>'; var c = mode === 'budget' ? (r <= 1 ? '#5B45E0' : '#F04438') : CF.semColor(r); var cls = mode === 'budget' ? (r <= 1 ? '' : 'color:var(--neg)') : ''; return '<span class="ach"><span class="bar"><i style="width:' + Math.min(100, r * 100).toFixed(1) + '%;background:' + c + '"></i></span><b style="' + cls + '">' + CF.pct(r, 0) + '</b></span>'; };
  CF.deltaPts = function (pts) { if (pts == null) return '<span class="delta flat">–</span>'; var cls = pts > 2 ? 'up' : pts < -2 ? 'down' : 'flat'; return '<span class="delta ' + cls + '">' + (cls === 'up' ? icon('up', 12, 2.2) : cls === 'down' ? icon('dn', 12, 2.2) : '') + (pts > 0 ? '+' : '') + pts.toFixed(1) + ' pts</span>'; };
  CF.campCell = function (id, name, sub) { return '<span class="cname"><i class="dotc" style="background:' + CF.color(id) + '"></i>' + esc(name) + '</span>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : ''); };
  CF.initials = function (n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join(''); };
  CF.avatar = function (n) { var h = 0; String(n || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 5; }); var pal = ['#EEF0FF|#444CE7', '#F4F3FF|#5925DC', '#ECFDF3|#067647', '#FEF6EE|#B93815', '#F0F9FF|#026AA2']; var c = pal[h].split('|'); return '<span class="who"><i class="av" style="background:' + c[0] + ';color:' + c[1] + '">' + esc(CF.initials(n)) + '</i><span>' + esc(n || 'Unassigned') + '</span></span>'; };
  CF.statusBadge = function (st) { var m = { 'Open': 'b-gray', 'In progress': 'b-blue', 'Blocked': 'b-orange', 'Done': 'b-green' }; return '<span class="badge ' + (m[st] || 'b-gray') + '">' + esc(st) + '</span>'; };
  CF.prioBadge = function (p) { return '<span class="prio p-' + esc(String(p || 'Medium').toLowerCase()) + '"><i></i><i></i><i></i>' + esc(p || 'Medium') + '</span>'; };
  CF.ibar = function (v, max, text, color) { var w = v == null || !max ? 0 : Math.max(0, Math.min(1, v / max)); return '<span class="ibar"><span class="tr"><i style="width:' + (w * 100).toFixed(1) + '%;background:' + (color || '#9B8AFB') + '"></i></span><b>' + text + '</b></span>'; };
  CF.table = function (cols, rows, opts) {
    opts = opts || {}; var sort = opts.sort;
    var head = '<thead><tr>' + cols.map(function (c) { var cls = (c.n ? 'n ' : '') + (sort && c.k ? 'sortable' : ''); return '<th' + (cls ? ' class="' + cls + '"' : '') + (c.w ? ' style="width:' + c.w + '"' : '') + (sort && c.k ? ' data-k="' + c.k + '"' : '') + '>' + (sort && c.k && c.n ? '<span class="ar' + (sort.k === c.k ? ' on' : '') + '">' + (sort.k === c.k ? (sort.d > 0 ? '↑' : '↓') : '↕') + '</span>' : '') + c.h + (sort && c.k && !c.n ? '<span class="ar' + (sort.k === c.k ? ' on' : '') + '">' + (sort.k === c.k ? (sort.d > 0 ? '↑' : '↓') : '↕') + '</span>' : '') + '</th>'; }).join('') + '</tr></thead>';
    return '<div class="twrap' + (opts.boxed ? ' boxed' : '') + (opts.scroll ? ' scroll' : '') + '"' + (opts.id ? ' id="' + opts.id + '"' : '') + '><table class="t">' + head + '<tbody>' + rows.join('') + '</tbody></table></div>';
  };

  // ---------- render ----------
  var lastW = window.innerWidth;
  CF.render = function () {
    renderNav(); renderHeader();
    var page = document.getElementById('page'); var fn = CF.pages[CF.state.ui.page] || CF.pages.growth;
    try { fn(page); } catch (e) { console.error(e); page.innerHTML = '<div class="card"><div class="card-b"><h3>Something went wrong rendering this page</h3><p class="muted mt">' + esc(e.message) + '</p><button class="btn mt" onclick="CF.go(\'growth\')">Back to dashboard</button></div></div>'; }
    lastW = window.innerWidth;
  };
  window.addEventListener('resize', function () { clearTimeout(CF._rz); CF._rz = setTimeout(function () { if (Math.abs(window.innerWidth - lastW) > 30 && CF.state.ui.page !== 'analyst' && !document.querySelector('.modalbg.open')) CF.render(); }, 180); });

  // ---------- insights (computed) ----------
  CF.insights = function (s) {
    var d = E.diagnose(M, s), t = s.total, tg = s.target, out = []; var comp = s.vsTarget && s.vsTarget.comparable;
    if (s.eventStarted) {
      var r = comp ? s.vsTarget.attended : null;
      out.push({ ic: r == null || r >= 1 ? 'trendup' : 'trenddn', tone: r == null || r >= 0.95 ? 'pos' : 'neg', title: r == null ? 'Attendance so far' : r >= 1 ? 'Attendance target met' : r >= 0.95 ? 'Attendance is close to target' : 'Attendance is ' + CF.pct(1 - r, 0) + ' behind target',
        text: CF.fmt(t.attended) + ' verified attendees' + (comp ? ' against a goal of ' + CF.fmt(tg.unique_external_visitors_goal) : '') + '; ' + CF.pct(t.showRate) + ' of registrants attended.', ev: t.walkins + ' walk-ins · ' + t.bothDays + ' attended both days' });
    } else if (!s.beforeData) {
      var rr = comp ? s.vsTarget.registered : null;
      out.push({ ic: 'gauge', tone: 'brand', title: 'Pacing before the event', text: CF.fmt(t.registered) + ' registrations' + (comp ? ' (' + CF.pct(rr, 0) + ' of ' + CF.fmt(tg.registration_goal) + ')' : '') + '; projected ' + CF.fmt(s.projection.expected) + ' attendees' + (comp ? ' vs target ' + CF.fmt(tg.unique_external_visitors_goal) : '') + '.', ev: s.projection.note });
    }
    if (d.biggestLeak && d.biggestLeak.people > 0) out.push({ ic: 'funnel', tone: 'neg', title: 'Biggest drop-off: ' + d.biggestLeak.stage, text: CF.fmt(d.biggestLeak.people) + ' people lost at this step (' + CF.pct(d.biggestLeak.rate) + ' conversion)' + (d.biggestLeak.note ? '; ' + d.biggestLeak.note : '') + '.', ev: d.gateLost.length ? d.gateLost.map(function (g) { return g.people + ' ' + g.name + ' registrants failed at the gate'; }).join('; ') : null });
    if (d.best[0]) out.push({ ic: 'trendup', tone: 'pos', title: 'Most efficient: ' + d.best[0].name, text: CF.inr(d.best[0][d.efficiencyMetric]) + ' ' + d.efficiencyLabel + (s.eventStarted ? ', ' + CF.pct(d.best[0].showRate) + ' show rate.' : ', ' + CF.pct(d.best[0].confirmedRate) + ' confirmed.'), ev: CF.fmt(d.best[0].registered) + ' registrations on ' + CF.inr(d.best[0].spend) });
    if (d.worst[0] && d.worst[0] !== d.best[0]) out.push({ ic: 'trenddn', tone: 'neg', title: 'Least efficient: ' + d.worst[0].name, text: CF.inr(d.worst[0][d.efficiencyMetric]) + ' ' + d.efficiencyLabel + (s.eventStarted ? ', ' + CF.pct(d.worst[0].showRate) + ' show rate' : '') + (d.worst[0].optoutRate > 0.08 ? ', ' + CF.pct(d.worst[0].optoutRate) + ' opt-outs' : '') + '.', ev: CF.inr(d.worst[0].spend) + ' spent' });
    var goal = tg && comp ? tg.unique_external_visitors_goal : null; var cur = s.eventOver ? t.attended : s.projection.expected;
    if (goal && cur != null) {
      var gap = goal - cur;
      if (gap > 0) out.push({ ic: 'target', tone: 'brand', title: 'Opportunity: close a ' + CF.fmt(gap) + '-attendee gap', text: (t.gateLost ? 'Recover ' + t.gateLost + ' gate failures, ' : '') + 'scale ' + (d.best[0] ? d.best[0].name : 'the best channel') + ' and cut ' + (d.worst[0] ? d.worst[0].name : 'the weakest') + '.', ev: 'Model it in Experiments → Scenario planner' });
      else out.push({ ic: 'target', tone: 'pos', title: 'Ahead of target', text: (s.eventOver ? 'Actual ' : 'Projected ') + CF.fmt(cur) + ' vs target ' + CF.fmt(goal) + ' (+' + CF.fmt(-gap) + ').', ev: null });
    }
    return out.slice(0, 5);
  };
  CF.recKey = function (i) { return i.action + '|' + i.id; };

  // ---------- shared growth-bet model (used by Growth, Experiments and Scenario Planner) ----------
  CF.PRESETS = {
    actual: { label: '2025 actual', spend: {}, showLift: 0, walkins: null, day2: 0, gate: 0, crmRate: 0, growth: 0, retargetLift: false },
    base: { label: '2027 base', spend: { C05: 45000, C06: 15000, C04: 60000, C07: 20000, C01: 50000, C02: 35000, C03: 15000 }, showLift: 5, walkins: 175, day2: 60, gate: 30, crmRate: 15, growth: 0, retargetLift: true },
    stretch: { label: '2027 stretch', spend: { C05: 45000, C06: 15000, C04: 60000, C07: 20000, C01: 50000, C02: 35000, C03: 15000 }, showLift: 10, walkins: 300, day2: 150, gate: 45, crmRate: 25, growth: 10, retargetLift: true }
  };
  CF.BETS = [
    { k: 'show', ic: 'bell2', name: 'Show-rate engine', what: 'WhatsApp reconfirmation, waitlist backfill, re-engaging unregistered leads', lv: ['showLift', 'crmRate'], budget: 25000, conf: 'Medium' },
    { k: 'squad', ic: 'users', name: 'Squads + college partnerships', what: 'Seat quotas, squad perks, inter-college trophy', spend: ['C04', 'C01', 'C07'], conf: 'High' },
    { k: 'day', ic: 'ticket', name: 'Event-day capture', what: 'Walk-in booths, Day-2 friend pass, gate resolution desk', lv: ['walkins', 'day2', 'gate'], budget: 15000, conf: 'Medium' },
    { k: 'ref', ic: 'gift', name: 'Referrals paid on check-in', what: 'Reward only when the referred friend is verified at the gate', spend: ['C05'], conf: 'Medium' },
    { k: 'paid', ic: 'shuffle', name: 'Paid reallocation', what: 'Cut broad paid and creators; retarget engaged leads only', spend: ['C02', 'C03', 'C06'], retarget: true, conf: 'High' }
  ];
  CF.scenInputs = function (s, sc, el) { var t = s.total; return { spend: sc.spend || {}, elasticity: el, showLift: (sc.showLift || 0) / 100, cap: 0.92, retargetLift: !!sc.retargetLift, walkins: sc.walkins == null ? t.walkins : sc.walkins, day2: sc.day2 || 0, gate: sc.gate || 0, crmRate: (sc.crmRate || 0) / 100, growth: (sc.growth || 0) / 100, otherSpend: 0 }; };
  CF.betBudget = function (s, sc) { return (sc.showLift || sc.crmRate ? 25000 : 0) + ((sc.walkins != null && sc.walkins > s.total.walkins) || sc.day2 || sc.gate ? 15000 : 0); };
  CF.betModel = function (s, sc) {
    var elv = E.elasticity(M, s.asOf).value || E.DEFAULT_SETTINGS.elasticityFallback; var t = s.total; var by = {}; s.campaigns.forEach(function (c) { by[c.id] = c; });
    var run = function (x) { return E.scenario(M, s, CF.scenInputs(s, x, elv)); };
    var none = { spend: {}, showLift: 0, walkins: null, day2: 0, gate: 0, crmRate: 0, growth: 0, retargetLift: false };
    var actual = E.scenario(M, s, { elasticity: elv, cap: 1 }); var b0 = run(none);
    function slice(b) { var x = JSON.parse(JSON.stringify(none)); (b.lv || []).forEach(function (k) { x[k] = sc[k]; }); (b.spend || []).forEach(function (id) { if (sc.spend && sc.spend[id] != null && by[id]) x.spend[id] = sc.spend[id]; }); if (b.retarget) x.retargetLift = !!sc.retargetLift; return x; }
    function costOf(b) { var c = 0; (b.spend || []).forEach(function (id) { if (sc.spend && sc.spend[id] != null && by[id]) c += sc.spend[id] - by[id].spend; }); if (b.budget && (b.lv || []).some(function (k) { return k === 'walkins' ? sc.walkins != null && sc.walkins > t.walkins : sc[k]; })) c += b.budget; return c; }
    var acc = JSON.parse(JSON.stringify(none)), prev = b0.total;
    var bets = CF.BETS.map(function (b) { var x = slice(b); var iso = run(x).total - b0.total;
      (b.lv || []).forEach(function (k) { acc[k] = x[k]; }); Object.assign(acc.spend, x.spend); if (b.retarget) acc.retargetLift = x.retargetLift; var now = run(acc).total; var seq = now - prev; prev = now;
      var cost = costOf(b); return Object.assign({}, b, { impact: iso, seq: seq, cost: cost, cpi: iso > 0 && cost > 0 ? cost / iso : null, active: iso !== 0 || cost !== 0 }); });
    var full = run(sc); var growth = full.total - prev;
    var eng = E.paidRetargetLift(M, s); var col = by.C04, ref = by.C05;
    var ev = { show: 'Show-rate lift is a benchmark assumption (' + (sc.showLift || 0) + ' pts); re-engagement rate untested', squad: col ? 'College Partnerships: ' + CF.pct(col.showRate) + ' show rate, ' + CF.inr(col.cpa) + ' per attendee (measured); spend response from fitted elasticity ' + elv : 'Measured elasticity', day: 'Measured base: ' + CF.fmt(t.walkins) + ' walk-ins, ' + CF.fmt(t.gateLost) + ' gate failures; uplift assumed', ref: ref ? 'Lowest cost per attendee (' + CF.inr(ref.cpa) + ', measured); scaling beyond 2025 volume untested' : 'Measured', paid: 'Measured attendance lift of engaged leads: Paid Social +' + ((eng.C02 || 0) * 100).toFixed(1) + ' pts, Creators +' + ((eng.C03 || 0) * 100).toFixed(1) + ' pts' };
    bets.forEach(function (b) { b.evidence = ev[b.k]; });
    return { el: elv, actual: actual, base: b0, full: full, bets: bets, growth: growth, budget: CF.betBudget(s, sc) };
  };

  // ---------- Growth Intelligence page ----------
  CF.pages.growth = function (el) {
    var s = CF.snap(), t = s.total, tg = s.target, comp = s.vsTarget && s.vsTarget.comparable, ui = CF.state.ui;
    var goal = tg ? tg.unique_external_visitors_goal : null; var budgetCost = tg ? tg.marketing_budget_inr / goal : null; var P = s.projection;
    function kpi(ic, label, tip, val, target, ratio, foot, mode) {
      var cmp, prog = '';
      if (ratio === 'f') cmp = '<span>Targets are event-wide</span><span class="badge b-gray">filtered</span>';
      else if (ratio == null) cmp = '<span>' + (target || '&nbsp;') + '</span>';
      else { cmp = '<span>' + target + '</span><span class="badge ' + (mode === 'budget' ? (ratio <= 1 ? 'b-gray' : 'b-red') : CF.badge(ratio)) + '">' + CF.pct(ratio, 0) + '</span>'; prog = '<div class="prog"><i style="width:' + Math.min(100, ratio * 100).toFixed(1) + '%;background:' + (mode === 'budget' ? '#5B45E0' : CF.semColor(ratio)) + '"></i></div>'; }
      return '<div class="card kpi sm"><div class="k-top"><span class="lbl">' + label + CF.info(tip) + '</span><span class="k-ic">' + icon(ic, 16) + '</span></div><div class="val"><b>' + val + '</b></div><div class="cmp">' + cmp + '</div>' + prog + (foot ? '<div class="foot">' + foot + '</div>' : '') + '</div>';
    }
    // hero: verified attendance + gap
    var outcome = s.eventOver ? t.attended : P.expected; var gap = goal != null && outcome != null ? outcome - goal : null; var ratio = comp && goal ? (s.eventStarted ? t.attended : (P.expected || 0)) / goal : null;
    var heroBadge = !comp ? '<span class="badge b-gray">filtered</span>' : '<span class="badge ' + CF.badge(ratio) + '">' + CF.pct(ratio, 0) + (s.eventStarted ? ' of goal' : ' projected') + '</span>';
    var hero = '<div class="card kpi hero c5"><div class="k-top"><span class="lbl">Verified attendees' + CF.info('External people with an admitted AND verified check-in. Visitors on both days count once. Walk-ins included.') + '</span>' + heroBadge + '</div>' +
      '<div class="val"><b>' + CF.fmt(t.attended) + '</b>' + (goal ? '<span class="of">of ' + CF.fmt(goal) + ' goal</span>' : '') + '</div>' +
      (comp && goal ? '<div class="gaugebar"><i style="width:' + Math.min(100, (s.eventStarted ? t.attended : P.expected || 0) / goal * 100).toFixed(1) + '%;background:' + CF.semColor(ratio) + '"></i><span class="mk" style="left:100%"></span></div><div class="gaprow"><span>' + (s.eventStarted ? 'Gap to goal' : 'Projected gap at event') + '</span><b class="' + (gap >= 0 ? 'pos' : 'neg') + '">' + (gap >= 0 ? '+' : '−') + CF.fmt(Math.abs(gap)) + ' attendees</b></div>' : '<div class="gaprow"><span>Targets are event-wide, so the gap is hidden while a filter is active.</span></div>') +
      '<div class="projbar"><div><small>' + (P.method === 'actual' ? 'Final outcome' : 'Projected attendees') + '</small><b>' + CF.fmt(P.expected) + '</b><span>' + esc(P.method === 'actual' ? 'Verified actual' : P.method === 'none' ? 'No forecast yet' : 'Method: ' + P.method) + '</span></div>' +
      '<div><small>' + (s.eventStarted ? 'Show rate' : 'Expected range') + '</small><b>' + (s.eventStarted ? CF.pct(t.showRate) : P.low != null ? CF.fmt(P.low) + '–' + CF.fmt(P.high) : '–') + '</b><span>' + (s.eventStarted ? CF.fmt(t.attendedRegistered) + ' of ' + CF.fmt(t.registered) : '±15% band') + '</span></div>' +
      '<div><small>Walk-ins · 2-day</small><b>' + (s.eventStarted ? CF.fmt(t.walkins) + ' · ' + CF.fmt(t.bothDays) : '–') + '</b><span>' + (s.eventStarted ? 'unregistered · both days' : 'after event start') + '</span></div></div>' +
      '<div class="heroacts"><button class="btn sm sec" id="projBtn">' + icon('eye', 14) + ' Projection details</button><button class="btn sm" data-go="scenario">' + icon('sliders', 14) + ' Plan 2027 scenario</button></div></div>';
    var cpa = s.eventStarted ? t.cpa : null; var cpaCmp = null, cpaR = null;
    if (cpa != null && budgetCost && comp) { cpaR = cpa / budgetCost; }
    var support = '<div class="c7 kgrid">' +
      kpi('users', 'Identified people', 'Distinct external people first seen up to the as-of date: campaign leads + walk-ins.', CF.fmt(t.identified), comp ? 'of <b>' + CF.fmt(tg.identified_external_people_goal) + '</b> goal' : '', comp ? s.vsTarget.identified : 'f', '+' + CF.fmt(t.identifiedPeriod) + ' in selected range') +
      kpi('clip', 'Registrations', 'Distinct external people with a registration. Internal registrations are excluded.', CF.fmt(t.registered), comp ? 'of <b>' + CF.fmt(tg.registration_goal) + '</b> goal' : '', comp ? s.vsTarget.registered : 'f', CF.fmt(t.confirmed) + ' confirmed at as-of date') +
      kpi('wallet', 'Marketing spend', 'Net posted ledger spend; vendor credits reduce spend.', CF.inrK(t.spend), comp ? 'of <b>' + CF.inrK(tg.marketing_budget_inr) + '</b> budget' : '', comp ? s.vsTarget.spend : 'f', 'Net of ' + CF.inr(Math.abs(M.quality.negativeSpendSum)) + ' vendor credits', 'budget') +
      '<div class="card kpi sm"><div class="k-top"><span class="lbl">' + (s.eventStarted ? 'Cost per attendee' : 'Cost per registration') + CF.info('Net spend ÷ verified attendees, compared with the budget-implied cost (approved budget ÷ attendance goal).') + '</span><span class="k-ic">' + icon('target', 16) + '</span></div><div class="val"><b>' + CF.inr(s.eventStarted ? cpa : t.cpr) + '</b></div><div class="cmp">' + (cpaR != null ? '<span>vs <b>' + CF.inr(budgetCost) + '</b> budget-implied</span><span class="badge ' + (cpaR <= 1 ? 'b-green' : 'b-red') + '">' + CF.pct(Math.abs(cpaR - 1), 0) + (cpaR <= 1 ? ' under' : ' over') + '</span>' : '<span>' + (s.eventStarted ? 'Targets are event-wide' : 'Attendee cost after event start') + '</span>') + '</div>' + (cpaR != null ? '<div class="prog"><i style="width:' + Math.min(100, cpaR * 100).toFixed(1) + '%;background:' + (cpaR <= 1 ? '#12B76A' : '#F04438') + '"></i></div>' : '') + '<div class="foot">Implied = approved budget ÷ attendance goal</div></div></div>';
    var html = '<div class="section">' + CF.sec('Performance', 'How is CampusFest 2025 tracking?', 'Verified attendance against the goal in force' + (tg ? ' (' + esc(tg.target_version) + ')' : '') + ', with the supporting acquisition metrics, to ' + CF.d(ui.asOf) + '.', '<span class="edition hist">' + icon('hist', 13) + ' 2025 edition · historical data</span>') +
      '<div class="g12 hrow">' + hero + support + '</div></div>';
    // diagnosis
    html += '<div class="section">' + CF.sec('Diagnosis', 'Where and why are we losing people?', 'Stage conversion, channel efficiency and segment mix — all from the same cleaned dataset.') +
      '<div class="g12"><div class="card c7">' + CF.cardHead('Growth funnel', 'Distinct people at each stage · conversion and drop-off from the previous stage', '<button class="btn xs sec" data-go="funnel">Full funnel ' + icon('arrowr', 13) + '</button>') + '<div class="card-b" id="gFunnel"></div></div>' +
      '<div class="card c5">' + CF.cardHead('Critical findings', 'Computed live from the engine', '<span class="badge b-purple">' + icon('spark', 12) + ' Live</span>') + '<div class="card-b" id="gIns"></div></div>' +
      '<div class="card c6">' + CF.cardHead('Campaign comparison', ui.comp === 'cpa' ? (s.eventStarted ? 'Net spend ÷ verified attendees · lower is better · ranked' : 'Net spend ÷ registrations · lower is better · ranked') : ui.comp === 'att' ? 'Ranked by verified attendees' : 'Ranked by registrations', CF.seg('compSeg', [['regs', 'Registrations'], ['att', 'Attendees'], ['cpa', 'Cost / attendee']], ui.comp)) + '<div class="card-b"><div class="chart" id="gComp"></div></div></div>' +
      '<div class="card c6">' + CF.cardHead('Segment mix', 'Share of registrations vs share of attendees', CF.seg('segSeg', [['source', 'Source'], ['aud', 'Audience'], ['owner', 'Owner']], ui.seg)) + '<div class="card-b" id="gSeg"></div></div>' +
      '<div class="card c12">' + CF.cardHead('Conversion trends', ui.trend === 'conv' ? 'Cumulative conversion up to each point in time' : 'New people per period', CF.seg('trendSeg', [['conv', 'Conversion %'], ['vol', 'Volume']], ui.trend), 'Weekly points when the range is longer than 45 days.') + '<div class="card-b"><div class="chart" id="gTrend"></div></div></div></div></div>';
    // opportunities
    var bm = CF.betModel(s, CF.PRESETS.base);
    html += '<div class="section">' + CF.sec('Opportunities', 'How do we close the gap next edition?', 'Attendee bridge from the 2025 actual to the 2027 base plan. Each bar is a growth bet added in rank order, simulated with the measured spend elasticity (' + bm.el + ').', '<span class="edition plan">' + icon('compass', 13) + ' 2027 plan · simulated</span>') +
      '<div class="g12"><div class="card c7">' + CF.cardHead('Attendee bridge: 2025 actual → 2027 base plan', 'Incremental verified attendees per bet · dashed line = 2025 attendance goal') + '<div class="card-b"><div class="chart" id="gBridge"></div></div></div>' +
      '<div class="card c5">' + CF.cardHead('Ranked growth bets', 'Isolated impact and cost of each bet', '<button class="btn xs sec" data-go="experiments">Details ' + icon('arrowr', 13) + '</button>') + '<div class="card-b flush">' + CF.table([{ h: '#', w: '40px' }, { h: 'Bet' }, { h: 'Attendees', n: 1 }, { h: '₹ / att.', n: 1 }], bm.bets.map(function (b, i) { return '<tr><td><span class="rank' + (i < 2 ? ' top' : '') + '">' + (i + 1) + '</span></td><td class="strong" style="font-weight:500">' + esc(b.name) + '</td><td class="n strong ' + (b.impact >= 0 ? 'pos' : 'neg') + '">' + (b.impact >= 0 ? '+' : '−') + CF.fmt(Math.abs(b.impact)) + '</td><td class="n">' + (b.cpi != null ? CF.inr(b.cpi) : b.cost < 0 ? '<span class="muted">frees ' + CF.inrK(-b.cost) + '</span>' : '–') + '</td></tr>'; })) + '</div><div class="card-f">' + icon('info', 14) + '<span>Plan total ' + CF.fmt(bm.full.total) + ' attendees on ' + CF.inrK(bm.full.spend + bm.budget) + ' (channels + bet budgets).</span></div></div></div></div>';
    // decisions + execution
    html += '<div class="section">' + CF.sec('Decisions', 'What should we change now?', 'Scale / change / stop signals from the decision rules (editable in Data & Settings). Tick a signal to turn it into a task.', '<button class="btn sm sec" data-go="campaigns">All signals ' + icon('arrowr', 13) + '</button>') + '<div class="card"><div class="card-b" id="gAct" style="padding-top:8px;padding-bottom:8px"></div></div></div>';
    var ts = E.taskStats(CF.state.tasks, CF.today());
    var upcoming = CF.state.tasks.filter(function (x) { return x.status !== 'Done'; }).sort(function (a, b) { return (a.due || '') < (b.due || '') ? -1 : 1; }).slice(0, 4);
    html += '<div class="section">' + CF.sec('Execution', 'Is the plan being executed?', 'Open work against the decisions above. "Today" is the dashboard as-of date (' + CF.d(CF.today()) + ').', '<button class="btn sm sec" data-go="tasks">Task board ' + icon('arrowr', 13) + '</button>') +
      '<div class="card">' + CF.mstrip([['list', 'Open', ts.open], ['alertc', 'Overdue', ts.overdue, ts.overdue ? 'neg' : ''], ['checkc', 'Completed', ts.done], ['spark', 'Created by AI', ts.aiCreated]]) +
      (upcoming.length ? CF.table([{ h: 'Next tasks' }, { h: 'Owner', w: '180px' }, { h: 'Status', w: '140px' }, { h: 'Priority', w: '110px' }, { h: 'Due', n: 1, w: '120px' }], upcoming.map(function (x) { var od = x.due && x.due < CF.today(); return '<tr class="clickable" data-task="' + esc(x.id) + '"><td class="strong" style="font-weight:500">' + esc(x.title) + '</td><td>' + CF.avatar(x.owner) + '</td><td>' + CF.statusBadge(x.status) + '</td><td>' + CF.prioBadge(x.priority) + '</td><td class="n" style="' + (od ? 'color:var(--neg);font-weight:600' : '') + '">' + CF.d(x.due, false) + (od ? ' · overdue' : '') + '</td></tr>'; })) : '<div class="card-b empty">No open tasks</div>') + '</div></div>';
    el.innerHTML = html;
    drawFunnel(s); drawTrend(s);
    document.querySelectorAll('#trendSeg button').forEach(function (b) { b.onclick = function () { ui.trend = b.getAttribute('data-v'); CF.save(); CF.render(); }; });
    var ins = CF.insights(s).filter(function (i) { return !/target|Pacing|Attendance so far/.test(i.title) || /Opportunity|Ahead/.test(i.title); });
    document.getElementById('gIns').innerHTML = ins.map(function (i) { return '<div class="ins"><span class="ii ' + i.tone + '">' + icon(i.ic, 16) + '</span><div><b>' + esc(i.title) + '</b><p>' + esc(i.text) + '</p>' + (i.ev ? '<div class="ev">' + esc(i.ev) + '</div>' : '') + '</div></div>'; }).join('') || '<div class="empty">No data at this date yet.</div>';
    var pri = { Stop: 0, Change: 1, Scale: 2 }; var recs = E.recommend(M, s).items.filter(function (i) { return pri[i.action] != null; }).sort(function (a, b) { return pri[a.action] - pri[b.action]; }).slice(0, 5);
    document.getElementById('gAct').innerHTML = recs.map(function (r, i) { var task = CF.state.tasks.find(function (x) { return x.recKey === CF.recKey(r); }); return '<label class="act"><input type="checkbox" data-r="' + i + '"' + (task ? ' checked' : '') + ' aria-label="Create task"><span class="badge ' + CF.actionBadge(r.action) + '" style="min-width:64px;justify-content:center">' + r.action + '</span><div><div class="t">' + esc(r.suggestion) + '</div><small>' + esc(r.reasons[0]) + '</small></div><span class="actown">' + (task ? '<span class="badge b-green">' + icon('checkc', 12) + ' Task · ' + esc(task.owner) + '</span>' : CF.avatar(r.owner || 'Unassigned')) + '</span></label>'; }).join('') || '<div class="empty">No scale, change or stop signals at this date.</div>';
    document.querySelectorAll('#gAct input').forEach(function (cbx) { cbx.onchange = function () { var r = recs[+cbx.getAttribute('data-r')]; var key = CF.recKey(r); var task = CF.state.tasks.find(function (x) { return x.recKey === key; });
      if (cbx.checked && !task) { CF.addTask({ title: r.action + ': ' + r.suggestion, owner: r.owner || 'Unassigned', campaign_id: r.id, priority: r.action === 'Stop' ? 'High' : 'Medium', notes: r.reasons.join(' '), source: 'recommendation', recKey: key }); CF.toast('Task created for ' + (r.owner || 'Unassigned')); CF.render(); }
      else if (!cbx.checked && task) { CF.confirm('Remove the task "' + task.title + '"?', function () { CF.deleteTask(task.id); CF.render(); }, 'Remove'); cbx.checked = true; } }; });
    el.querySelectorAll('[data-task]').forEach(function (r) { r.onclick = function () { CF.openTaskModal(CF.state.tasks.find(function (x) { return x.id === r.getAttribute('data-task'); })); }; });
    drawComp(s);
    document.querySelectorAll('#compSeg button').forEach(function (b) { b.onclick = function () { ui.comp = b.getAttribute('data-v'); CF.save(); CF.render(); }; });
    drawSeg(s);
    document.querySelectorAll('#segSeg button').forEach(function (b) { b.onclick = function () { ui.seg = b.getAttribute('data-v'); CF.save(); CF.render(); }; });
    document.getElementById('projBtn').onclick = function () { CF.projectionModal(s); };
    CF.drawBridge(document.getElementById('gBridge'), bm, goal, '2027 base plan', 290);
  };
  CF.drawBridge = function (el, bm, goal, endLabel, h) {
    var steps = [{ label: '2025 actual', value: bm.actual.total, type: 'total', color: '#98A2B3' }].concat(bm.bets.filter(function (b) { return b.seq !== 0; }).map(function (b) { return { label: b.name, value: b.seq }; }));
    if (bm.base.total !== bm.actual.total) steps.splice(1, 0, { label: 'Show-rate cap (92%)', value: bm.base.total - bm.actual.total });
    if (bm.growth) steps.push({ label: 'Brand growth', value: bm.growth });
    steps.push({ label: endLabel, value: bm.full.total, type: 'total' });
    C.waterfall(el, { steps: steps, fmt: CF.fmt, ref: goal || null, refLabel: goal ? '2025 goal · ' + CF.fmt(goal) : '', zero: false, height: h || 280, title: 'Attendee bridge' });
  };

  function drawFunnel(s) {
    var t = s.total; var leads = t.identified - (t.walkins || 0);
    var st = [{ k: 'leads', l: 'Campaign leads', kind: 'Identified people', tip: 'Distinct external people identified through campaigns (excludes ' + CF.fmt(t.walkins) + ' walk-ins).', v: leads }, { k: 'reg', l: 'Registered', kind: 'Distinct people', tip: 'Distinct external people with a registration.', v: t.registered }];
    if (s.eventStarted) st.push({ k: 'att', l: 'Attended', kind: 'Admitted + verified', tip: 'Registrants with an admitted and verified check-in (walk-ins shown below).', v: t.attendedRegistered, note: CF.fmt(t.confirmed - t.attendedRegistered) + ' confirmed no-shows' });
    else st.push({ k: 'conf', l: 'Confirmed', kind: 'Status at as-of date', tip: 'Registrants whose latest status at the as-of date is confirmed.', v: t.confirmed });
    var worst = -1, wv = 0; st.forEach(function (x, i) { if (i) { x.conv = U.div(x.v, st[i - 1].v); x.drop = st[i - 1].v - x.v; if (x.drop > wv) { wv = x.drop; worst = i; } } });
    var top = st[0].v || 1;
    var rows = st.map(function (x, i) { var w = Math.max(0.5, x.v / top * 100); return '<tr class="' + (i === worst ? 'worst' : '') + '"><td style="width:28%"><span class="stg">' + x.l + CF.info(x.tip) + '</span><span class="kind">' + x.kind + '</span></td><td><div class="track"><div class="fill" style="width:' + w.toFixed(1) + '%"></div></div></td><td class="n" style="width:84px"><span class="cnt">' + CF.fmt(x.v) + '</span></td><td class="n" style="width:76px">' + (i ? CF.pct(x.conv) : '<span class="muted">–</span>') + '</td><td class="n" style="width:128px">' + (i ? '<span class="drop">−' + CF.fmt(x.drop) + '</span>' + (i === worst ? '<span class="tagw">Biggest</span>' : '') : '<span class="muted">–</span>') + '</td></tr>'; }).join('');
    document.getElementById('gFunnel').innerHTML = '<div class="reachline"><span>Reach</span><span>' + icon('eye', 14) + ' <b>' + CF.fmt(t.impressions) + '</b> impressions</span><span class="arrow">' + icon('arrowr', 14) + '</span><span><b>' + CF.fmt(t.clicks) + '</b> clicks</span><span class="muted">CTR <b>' + CF.pct(t.ctr) + '</b></span><span class="arrow">' + icon('arrowr', 14) + '</span><span><b>' + CF.pct(U.div(leads, t.clicks)) + '</b> became leads</span>' + CF.info('Anonymous platform events, not people. Reach cannot be summed into people.') + '</div>' +
      '<table class="fn"><thead><tr><th>Stage</th><th>Volume</th><th class="n">People</th><th class="n">Conv.</th><th class="n">Drop-off</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      (s.eventStarted ? '<div class="callout mt" style="justify-content:space-between;align-items:center"><span>+ <b>' + CF.fmt(t.walkins) + '</b> walk-ins without a registration</span><span>= <b class="tnum" style="font-size:15px">' + CF.fmt(t.attended) + '</b> unique verified attendees</span></div>' : '<div class="callout mt">' + icon('clock', 15) + '<span>Attendance appears after the event starts on ' + CF.d(M.eventStartDate) + '.</span></div>');
  }
  function drawTrend(s) {
    var ui = CF.state.ui; var rows = E.series(M, { asOf: ui.asOf, start: ui.start, campaigns: CF.filterIds() }); var weekly = rows.length > 45;
    var pts = weekly ? (function () { var w = E.weekly(rows); var byWeek = {}; rows.forEach(function (r) { byWeek[U.weekStart(r.date)] = r; }); return w.map(function (x) { var last = byWeek[x.week]; return Object.assign({}, last, { label: x.week, registered: x.registered, identified: x.identified, attended: x.attended }); }); })() : rows.map(function (r) { return Object.assign({ label: r.date }, r); });
    var el = document.getElementById('gTrend');
    var marks = [{ at: weekly ? U.weekStart('2025-03-15') : '2025-03-15', label: 'Target revised' }, { at: weekly ? U.weekStart(M.eventStartDate) : M.eventStartDate, label: 'Event' }];
    var common = { labels: pts.map(function (p) { return p.label; }), xFmt: function (d) { return CF.d(d, false); }, tipLabel: function (d) { return (weekly ? 'Week of ' : '') + CF.d(d); }, marks: marks, height: 260 };
    if (ui.trend === 'conv') C.line(el, Object.assign(common, { series: [
      { name: 'Interest → registration', color: '#5B45E0', values: pts.map(function (p) { return p.cumLeadToReg; }) },
      { name: 'Registration → attendance', color: '#0E9384', values: pts.map(function (p) { return p.cumShow; }) },
      { name: 'Click → interest', color: '#98A2B3', values: pts.map(function (p) { return p.cumClickToLead; }) }],
      yMax: 1, yFmt: function (v) { return (Math.round(v * 1000) / 10) + '%'; }, title: 'Cumulative conversion over time' }));
    else C.line(el, Object.assign(common, { series: [
      { name: 'New identified', color: '#BDB4FE', values: pts.map(function (p) { return p.identified; }) }, { name: 'New registrations', color: '#5B45E0', values: pts.map(function (p) { return p.registered; }) }, { name: 'New attendees', color: '#0E9384', values: pts.map(function (p) { return p.attended; }), area: true }],
      yFmt: function (v) { return CF.fmt(v); }, title: 'People per ' + (weekly ? 'week' : 'day') }));
  }
  function drawComp(s) {
    var mode = CF.state.ui.comp; var list = s.campaigns.filter(function (c) { return c.registered > 0 || c.spend > 0 || (c.id === E.WALKIN && c.attended > 0); });
    if (mode === 'cpa') list = list.filter(function (c) { return c.id !== E.WALKIN; });
    var el = document.getElementById('gComp');
    if (mode === 'cpa') { var key = s.eventStarted ? 'cpa' : 'cpr'; list = list.filter(function (c) { return c[key] != null; }).sort(function (a, b) { return a[key] - b[key]; }); C.hbars(el, { cats: list.map(function (c) { return c.name; }), series: [{ name: s.eventStarted ? 'Cost per attendee' : 'Cost per registration', color: '#5B45E0', values: list.map(function (c) { return U.round(c[key], 0); }) }], fmt: function (v) { return CF.inr(v); }, onClick: function (i) { CF.openCampaign(list[i].id); }, title: 'Cost per attendee by campaign' }); }
    else { list.sort(function (a, b) { return mode === 'att' ? b.attended - a.attended : b.registered - a.registered; }); C.hbars(el, { cats: list.map(function (c) { return c.name; }), series: [{ name: 'Registrations', color: '#BDB4FE', values: list.map(function (c) { return c.registered; }) }, { name: 'Verified attendees', color: '#5B45E0', values: list.map(function (c) { return c.attended; }) }], fmt: CF.fmt, onClick: function (i) { CF.openCampaign(list[i].id); }, title: 'Registrations and attendees by campaign' }); }
  }
  function drawSeg(s) {
    var mode = CF.state.ui.seg; var groups = {};
    var AUDC = { peer: '#5B45E0', paid: '#2E90FA', intent: '#DC6803', onsite: '#98A2B3', other: '#D0D5DD' };
    var OWNC = { 'Meera Iyer': '#5B45E0', 'Arjun Verma': '#2E90FA', 'Nisha Rao': '#0E9384', 'Dev Malhotra': '#DC6803' };
    s.campaigns.forEach(function (c) { var k, label, color; if (mode === 'aud') { k = E.audienceOf(c.channel); label = E.AUDIENCES[k] ? E.AUDIENCES[k].label : 'Other'; color = AUDC[k]; } else if (mode === 'owner') { k = c.owner || 'On-site (no owner)'; label = k; color = OWNC[k] || '#98A2B3'; } else { k = c.id; label = c.name; color = CF.color(c.id); }
      groups[k] = groups[k] || { label: label, color: color, reg: 0, att: 0 }; groups[k].reg += c.registered; groups[k].att += c.attended; });
    var g = Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.att - a.att || b.reg - a.reg; });
    var tr = g.reduce(function (a, x) { return a + x.reg; }, 0), ta = g.reduce(function (a, x) { return a + x.att; }, 0);
    var el = document.getElementById('gSeg');
    el.innerHTML = '<div class="sharerow"><span>Registrations <b>' + CF.fmt(tr) + '</b></span><div id="sb1"></div></div><div class="sharerow"><span>Verified attendees <b>' + CF.fmt(ta) + '</b></span><div id="sb2"></div></div>' +
      '<div class="mt">' + CF.table([{ h: 'Segment' }, { h: 'Reg.', n: 1 }, { h: 'Att.', n: 1 }, { h: 'Shift', n: 1 }], g.map(function (x) { var a = U.div(x.reg, tr), b = U.div(x.att, ta); var d = a == null || b == null ? null : (b - a) * 100; return '<tr><td><span class="cname"><i class="dotc" style="background:' + x.color + '"></i>' + esc(x.label) + '</span></td><td class="n">' + CF.pct(a) + '</td><td class="n strong">' + CF.pct(b) + '</td><td class="n"><span class="shift ' + (d == null || Math.abs(d) < 0.5 ? 'flat' : d > 0 ? 'up' : 'down') + '">' + (d == null ? '–' : (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d).toFixed(1) + ' pts') + '</span></td></tr>'; }), { boxed: true }) + '</div><p class="note" style="margin-top:10px">Reg. / Att. = share of registrations / attendees. Shift = Att. − Reg. Positive segments convert registrants better than average.</p>';
    var segs = function (key) { return g.map(function (x) { return { label: x.label, value: x[key], color: x.color }; }); };
    C.sharebar(document.getElementById('sb1'), { segments: segs('reg'), title: 'Registration share by segment', height: 26 });
    C.sharebar(document.getElementById('sb2'), { segments: segs('att'), title: 'Attendee share by segment', height: 26 });
  }
  CF.projectionModal = function (s) {
    var P = s.projection;
    var body = P.method === 'run-rate' ? CF.table([{ h: 'Campaign' }, { h: 'Regs now', n: 1 }, { h: 'Regs / day', n: 1 }, { h: 'Projected regs', n: 1 }, { h: 'Confirmed', n: 1 }, { h: 'Expected', n: 1 }], P.byCampaign.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td class="n">' + CF.fmt(r.currentRegs) + '</td><td class="n">' + r.perDay + '</td><td class="n">' + CF.fmt(r.projectedRegs) + '</td><td class="n">' + CF.pct(r.confirmedRate) + '</td><td class="n strong">' + CF.fmt(r.expectedAttendees) + '</td></tr>'; }).concat(['<tr class="total"><td>+ walk-ins (' + Math.round(s.settings.walkinShare * 100) + '%)</td><td></td><td></td><td></td><td></td><td class="n">' + CF.fmt(P.walkins) + '</td></tr>']), { boxed: true }) : '<p>' + esc(P.note) + '</p>';
    CF.openModal('<h3>Projection details · as of ' + CF.d(s.asOf) + '</h3><div class="mstrip" style="border:1px solid var(--line2);border-radius:8px;margin-bottom:14px"><div><div class="ml">Expected</div><div class="mv">' + CF.fmt(P.expected) + '</div></div><div><div class="ml">Range</div><div class="mv" style="font-size:18px">' + CF.fmt(P.low) + '–' + CF.fmt(P.high) + '</div></div><div><div class="ml">Method</div><div class="mv" style="font-size:16px">' + esc(P.method) + '</div></div></div><div class="callout mb">' + icon('info', 15) + '<span>' + esc(P.note) + '</span></div>' + body + (P.assumptions && P.assumptions.length ? '<p class="note mt"><b>Assumptions</b> (editable in Data &amp; Settings): ' + P.assumptions.map(esc).join(' · ') + '</p>' : '') + '<p class="note">No data after the as-of date is used. Try the date preset "Mid-campaign (15 Mar)" to see a live forecast.</p><div class="foot"><button class="btn sec" data-go="data" onclick="CF.state.ui.dataTab=\'settings\';CF.closeModal()">Edit assumptions</button><button class="btn" onclick="CF.closeModal()">Close</button></div>');
    var mm = document.getElementById('modal'); mm.style.width = 'min(760px,100%)';
  };
  var _close = CF.closeModal; CF.closeModal = function () { _close(); document.getElementById('modal').style.width = ''; };

  // ---------- sidebar wiring ----------
  document.getElementById('brandMark').innerHTML = icon('chart', 15, 2.2);
  document.getElementById('tentIcon').innerHTML = icon('tent', 18);
  document.getElementById('botIcon').innerHTML = icon('spark', 18);
  document.getElementById('menuBtn').innerHTML = icon('menu', 20);
  var stg = document.getElementById('sideToggle'); stg.innerHTML = icon('panel', 17); stg.onclick = function () { CF.state.ui.sideCollapsed = !CF.state.ui.sideCollapsed; CF.save(); document.querySelector('.app').classList.toggle('collapsed', CF.state.ui.sideCollapsed); stg.setAttribute('aria-label', CF.state.ui.sideCollapsed ? 'Expand sidebar' : 'Collapse sidebar'); setTimeout(function () { if (CF.state.ui.page !== 'analyst') CF.render(); }, 220); };
  document.getElementById('menuBtn').onclick = function () { document.getElementById('side').classList.toggle('open'); };
  var ask = document.getElementById('askCard'); ask.onclick = function () { if (CF.openChatDrawer) CF.openChatDrawer(); }; ask.onkeydown = function (e) { if (e.key === 'Enter') ask.onclick(); };

  CF.boot = function () { CF.rebuild(); CF.save(); CF.render(); };
})();
