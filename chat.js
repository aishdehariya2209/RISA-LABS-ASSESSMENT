/* CampusFest Growth Center - AI Growth Analyst UI (page + drawer), provider detection, proposals → tasks. */
(function () {
  'use strict';
  var CF = window.CF, E = window.CFEngine, A = window.CFAI, C = window.CFCharts, esc = C.esc, icon = C.icon, U = E.util;
  var avail = { claude: null, proxy: false, proxyModel: null }; var active = 'offline'; var busy = false;

  var ctx = {
    getModel: function () { return CF.M(); }, getAsOf: function () { return CF.state.ui.asOf; }, getFilter: function () { return CF.filterIds(); },
    getSettings: function () { return CF.state.settings; }, getTasks: function () { return CF.state.tasks; },
    proposeTask: function (p) { var id = CF.newId('P'); CF.state.proposals[id] = Object.assign({ status: 'pending', created: new Date().toISOString() }, p); CF.save(); ctx._lastProposals.push(id); return id; },
    _lastProposals: [], sample: null,
    geminiCall: async function (body) {
      var useProxy = active === 'gemini-proxy';
      async function call(model) {
        var url = useProxy ? 'api/chat' : 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(CF.state.ai.geminiKey);
        var left = (ctx._deadline || (Date.now() + 75000)) - Date.now(); if (left < 3000) throw new Error('the model took too long to respond');
        var ac = typeof AbortController !== 'undefined' ? new AbortController() : null; var tmr = ac ? setTimeout(function () { ac.abort(); }, Math.min(45000, left)) : null;
        var r; try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(useProxy ? Object.assign({ model: CF.state.ai.model }, body) : body), signal: ac ? ac.signal : undefined }); }
        catch (e) { throw new Error(e && e.name === 'AbortError' ? 'the model took too long to respond' : 'network error: ' + (e.message || e)); }
        finally { if (tmr) clearTimeout(tmr); }
        var j = await r.json().catch(function () { return {}; });
        if (!r.ok) { var err = new Error((j.error && (j.error.message || j.error)) || ('HTTP ' + r.status)); err.status = r.status; throw err; }
        return j;
      }
      try { return await call(CF.state.ai.model || 'gemini-2.5-flash'); }
      catch (e) { if (!useProxy && (e.status === 404 || /not found|not supported/i.test(e.message))) return call('gemini-flash-latest'); throw e; }
    }
  };
  var analyst = A.createAnalyst(ctx);
  // rebuild history from saved chat so follow-ups keep context after reload
  CF.state.chat.forEach(function (m) { if (m.role === 'user' || m.role === 'assistant') analyst.history.push({ role: m.role, text: m.text }); });

  CF.detectAI = async function () {
    if (avail.claude === null) {
      avail.claude = false;
      try { if (window.claude && typeof window.claude.use === 'function') { var s = await Promise.race([window.claude.use('sample'), new Promise(function (r) { setTimeout(function () { r(null); }, 4000); })]); if (s) { ctx.sample = s; avail.claude = true; } } } catch (e) { avail.claude = false; }
      try { if (location.protocol.indexOf('http') === 0) { var r = await fetch('api/chat', { method: 'GET' }); if (r.ok) { var j = await r.json(); avail.proxy = !!(j && j.ok); avail.proxyModel = j && j.model; } } } catch (e) { avail.proxy = false; }
    }
    var p = CF.state.ai.provider;
    if (p === 'auto') active = avail.claude ? 'claude' : avail.proxy ? 'gemini-proxy' : CF.state.ai.geminiKey ? 'gemini-key' : 'offline';
    else if (p === 'claude') active = avail.claude ? 'claude' : 'offline';
    else if (p === 'gemini-proxy') active = avail.proxy ? 'gemini-proxy' : 'offline';
    else if (p === 'gemini-key') active = CF.state.ai.geminiKey ? 'gemini-key' : 'offline';
    else active = 'offline';
    refreshBadges(); return active;
  };
  function provName(p) { return { claude: 'Claude (in Claude.ai)', 'gemini-proxy': 'Gemini via server proxy' + (avail.proxyModel ? ' · ' + avail.proxyModel : ''), 'gemini-key': 'Gemini · ' + CF.state.ai.model, offline: 'Offline analyst (no model)' }[p] || p; }
  CF.aiStatusText = function () { return 'Active provider: ' + provName(active) + ' · Claude ' + (avail.claude ? 'available' : 'not available') + ' · proxy ' + (avail.proxy ? 'available' : 'not available'); };
  function refreshBadges() { document.querySelectorAll('[data-prov]').forEach(function (b) { b.textContent = provName(active); b.className = 'badge ' + (active === 'offline' ? 'b-gray' : 'b-green'); }); }

  // ---------- markdown (escaped) ----------
  function md(text) {
    var lines = String(text || '').split(/\r?\n/); var out = ''; var inList = false, inOl = false;
    function inline(s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/_\(([^)]+)\)_/g, '<i class="muted">($1)</i>').replace(/`([^`]+)`/g, '<code>$1</code>'); }
    lines.forEach(function (l) {
      var m1 = l.match(/^\s*[-*•]\s+(.*)/), m2 = l.match(/^\s*\d+[.)]\s+(.*)/);
      if (m1) { if (inOl) { out += '</ol>'; inOl = false; } if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + inline(m1[1]) + '</li>'; return; }
      if (m2) { if (inList) { out += '</ul>'; inList = false; } if (!inOl) { out += '<ol style="padding-left:18px;margin:4px 0">'; inOl = true; } out += '<li>' + inline(m2[1]) + '</li>'; return; }
      if (inList) { out += '</ul>'; inList = false; } if (inOl) { out += '</ol>'; inOl = false; }
      if (/^#{1,4}\s/.test(l)) { out += '<p><b>' + inline(l.replace(/^#+\s/, '')) + '</b></p>'; return; }
      if (l.trim() === '') return; out += '<p>' + inline(l) + '</p>';
    });
    if (inList) out += '</ul>'; if (inOl) out += '</ol>'; return out;
  }

  var SUGG = ['How are we doing vs target?', 'Where are we losing the most people?', 'Which campaign is the worst and why?', 'What should we do next?', 'What if we move ₹30,000 from Paid Social to Student Referrals?', 'What is the gender split of attendees?', 'Show weekly registrations for College Partnerships', 'List overdue tasks'];

  // evidence panel: re-derives the figures behind an answer from the engine at the answer's as-of date (no model output is charted)
  var pend = [];
  function findCamp(q) { if (!q) return null; q = String(q).toLowerCase(); var c = CF.M().campaigns.find(function (x) { return x.campaign_id.toLowerCase() === q || x.campaign_name.toLowerCase().indexOf(q) >= 0 || q.indexOf(x.campaign_name.toLowerCase()) >= 0; }); return c ? c.campaign_id : null; }
  function evidence(m, i) {
    var tl = m.tools || []; var names = tl.map(function (t) { return t.tool; }); if (!names.length) return '';
    var asOf = m.asOf || CF.state.ui.asOf; var s = CF.snap({ asOf: asOf }); var t = s.total; var id = 'evc' + i + '_' + (m.asOf || '').replace(/-/g, ''); var body = '', title = '';
    var has = function (re) { return names.some(function (n) { return re.test(n); }); };
    if (has(/rank_campaigns|get_campaign_metrics|diagnose|get_recommendations|simulate_reallocation/)) {
      var key = s.eventStarted ? 'cpa' : 'cpr'; var list = s.campaigns.filter(function (c) { return c.id !== E.WALKIN && c[key] != null; }).sort(function (a, b) { return a[key] - b[key]; });
      title = (s.eventStarted ? 'Cost per verified attendee' : 'Cost per registration') + ' by campaign';
      body = '<div class="chart" id="' + id + '"></div>';
      pend.push(function () { var el = document.getElementById(id); if (el) C.hbars(el, { cats: list.map(function (c) { return c.name; }), series: [{ name: title, color: '#7A5AF8', values: list.map(function (c) { return Math.round(c[key]); }) }], fmt: CF.inr, title: title }); });
    } else if (has(/get_funnel/)) {
      title = 'Funnel at ' + CF.d(asOf);
      var st = [['Identified', t.identified], ['Registered', t.registered], ['Confirmed', t.confirmed]].concat(s.eventStarted ? [['Attended', t.attended]] : []);
      body = CF.table([{ h: 'Stage' }, { h: 'People', n: 1 }, { h: 'Conv.', n: 1 }], st.map(function (x, k) { return '<tr><td>' + x[0] + '</td><td class="n strong">' + CF.fmt(x[1]) + '</td><td class="n">' + (k ? CF.pct(x[1] / st[k - 1][1]) : '–') + '</td></tr>'; }));
    } else if (has(/get_overview|get_targets|get_projection|get_budget/)) {
      var g = s.target; title = 'Actual vs target at ' + CF.d(asOf);
      var rows = [['Identified people', t.identified, g && g.identified_external_people_goal, CF.fmt], ['Registrations', t.registered, g && g.registration_goal, CF.fmt], ['Verified attendees', t.attended, g && g.unique_external_visitors_goal, CF.fmt], ['Net spend', t.spend, g && g.marketing_budget_inr, CF.inr]];
      body = CF.table([{ h: 'Metric' }, { h: 'Actual', n: 1 }, { h: 'Target', n: 1 }, { h: '%', n: 1 }], rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="n strong">' + r[3](r[1]) + '</td><td class="n">' + r[3](r[2]) + '</td><td class="n">' + (r[2] ? CF.pct(r[1] / r[2], 0) : '–') + '</td></tr>'; }));
      if (s.projection && s.projection.method !== 'actual' && s.projection.expected != null) body += '<p class="note" style="margin:8px 0 0">Projected attendees: <b>' + CF.fmt(s.projection.expected) + '</b> (' + esc(s.projection.method) + ')</p>';
    } else if (has(/get_trend/)) {
      var a = (tl.find(function (x) { return x.tool === 'get_trend'; }) || {}).args || {}; var cid = findCamp(a.campaign); var f = { registrations: 'registered', identified: 'identified', spend: 'spend', attendees: 'attended', clicks: 'clicks' }[a.metric] || 'registered';
      var wk = E.weekly(E.series(CF.M(), { asOf: asOf, campaigns: cid ? [cid] : null })); title = 'Weekly ' + (a.metric || 'registrations') + (cid ? ' · ' + CF.M().campaignById[cid].campaign_name : '');
      body = '<div class="chart" id="' + id + '"></div>';
      pend.push(function () { var el = document.getElementById(id); if (el) C.line(el, { labels: wk.map(function (w) { return w.week; }), series: [{ name: title, color: '#5B45E0', values: wk.map(function (w) { return w[f] != null ? w[f] : null; }), area: true }], yFmt: f === 'spend' ? function (v, ax) { return ax ? CF.inrK(v) : CF.inr(v); } : CF.fmt, xFmt: function (d) { return CF.d(d, false); }, tipLabel: function (d) { return 'Week of ' + CF.d(d); }, height: 170, title: title }); });
    } else return '';
    return '<div class="evi"><div class="eh">' + icon('chart', 13) + ' Evidence · ' + esc(title) + '<span style="margin-left:auto;font-weight:500">recomputed from data at ' + CF.d(asOf) + '</span></div><div class="ec">' + body + '</div></div>';
  }
  function BOT(inner) { return '<div class="msg bot"><span class="av">' + icon('bot', 15) + '</span><div class="bd">' + inner + '</div></div>'; }
  function chatHTML(compact) {
    return '<div class="chat"><div class="chead"><div class="flex" style="flex-wrap:nowrap"><span class="av" style="width:30px;height:30px;border-radius:8px;background:var(--brand-50);border:1px solid var(--brand-100);color:var(--brand);display:grid;place-items:center">' + icon('bot', 16) + '</span><div><b style="font-size:14px;color:var(--ink)">AI Growth Analyst</b><div style="margin-top:2px"><span class="badge b-gray" data-prov>…</span></div></div></div><div class="flex"><button class="btn xs sec" data-clear>' + icon('refresh', 13) + ' Clear</button>' + (compact ? '<button class="iconbtn" data-close aria-label="Close">' + icon('x', 18) + '</button>' : '') + '</div></div><div class="msgs" data-msgs></div><div class="sugg" data-sugg>' + SUGG.slice(0, compact ? 4 : 8).map(function (s) { return '<button class="chip" data-q="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div><div class="composer"><textarea data-in placeholder="Ask about funnel, campaigns, budget, tasks…" rows="1" maxlength="1500"></textarea><button class="btn" data-send aria-label="Send">' + icon('send', 16) + '</button></div></div>';
  }
  function renderMsgs(box) {
    var el = box.querySelector('[data-msgs]'); if (!el) return;
    if (!CF.state.chat.length) el.innerHTML = BOT('<p><b>Hi! I\'m your AI Growth Analyst.</b></p><p>I answer only from the live campaign data at the dashboard date (<b>' + CF.d(CF.state.ui.asOf) + '</b>), do maths in code, tell you when the data can\'t answer, and draft tasks that you confirm.</p>');
    else el.innerHTML = CF.state.chat.map(function (m, i) {
      if (m.role === 'user') return '<div class="msg user">' + esc(m.text) + '</div>';
      var props = (m.proposals || []).map(function (pid) { var p = CF.state.proposals[pid]; if (!p) return ''; var camp = p.campaign_id && CF.M().campaignById[p.campaign_id];
        return '<div class="proposal ' + (p.status === 'confirmed' ? 'confirmed' : p.status === 'dismissed' ? 'dismissed' : '') + '"><div class="pt">' + icon('check', 15) + ' ' + esc(p.title) + '</div><div class="pm">Owner: ' + esc(p.owner) + ' · due ' + CF.d(p.due) + ' · ' + esc(p.priority) + (camp ? ' · ' + esc(camp.campaign_name) : '') + (p.rationale ? '<br><span class="muted">Why: ' + esc(p.rationale) + '</span>' : '') + '</div>' +
          (p.status === 'pending' ? '<div class="flex"><button class="btn xs" data-confirm="' + pid + '">Confirm &amp; create task</button><button class="btn xs sec" data-editp="' + pid + '">Edit first</button><button class="btn xs sec" data-dismiss="' + pid + '">Dismiss</button></div>' : '<span class="badge ' + (p.status === 'confirmed' ? 'b-green' : 'b-gray') + '">' + (p.status === 'confirmed' ? 'Task created' : 'Dismissed') + '</span>') + '</div>'; }).join('');
      return BOT(md(m.text) + evidence(m, i) + props + (m.tools && m.tools.length ? '<div class="tools">' + m.tools.map(function (t) { return '<span title="' + esc(JSON.stringify(t.args)) + '">' + esc(t.tool) + (t.ok ? '' : ' ⚠') + '</span>'; }).join('') + '</div>' : '') + '<div class="prov">' + esc(provName(m.provider || 'offline')) + ' · data as of ' + esc(CF.d(m.asOf || CF.state.ui.asOf)) + '</div>');
    }).join('') + (busy ? BOT('<span class="typing"><i></i><i></i><i></i></span> analysing live data…') : '');
    el.scrollTop = el.scrollHeight;
    var q = pend; pend = []; q.forEach(function (f) { try { f(); } catch (e) { } }); el.scrollTop = el.scrollHeight;
    el.querySelectorAll('[data-confirm]').forEach(function (b) { b.onclick = function () { confirmProposal(b.getAttribute('data-confirm')); }; });
    el.querySelectorAll('[data-dismiss]').forEach(function (b) { b.onclick = function () { CF.state.proposals[b.getAttribute('data-dismiss')].status = 'dismissed'; CF.save(); renderAll(); }; });
    el.querySelectorAll('[data-editp]').forEach(function (b) { b.onclick = function () { var pid = b.getAttribute('data-editp'), p = CF.state.proposals[pid]; CF.openTaskModal({ title: p.title, owner: p.owner, due: p.due, priority: p.priority, campaign_id: p.campaign_id, notes: p.rationale, source: 'ai' }, function () { p.status = 'confirmed'; CF.save(); renderAll(); }); }; });
  }
  function confirmProposal(pid) { var p = CF.state.proposals[pid]; if (!p || p.status !== 'pending') return; var t = CF.addTask({ title: p.title, owner: p.owner, due: p.due, priority: p.priority, campaign_id: p.campaign_id, notes: p.rationale, source: 'ai' }); p.status = 'confirmed'; p.task_id = t.id; CF.save(); CF.toast('Task created for ' + t.owner + ' — dashboard updated'); CF.render(); renderAll(); }
  function renderAll() { document.querySelectorAll('[data-chatbox]').forEach(renderMsgs); refreshBadges(); }
  async function send(box, q) {
    q = (q || '').trim(); if (!q || busy) return; if (q.length > 1500) q = q.slice(0, 1500);
    CF.state.chat.push({ role: 'user', text: q }); busy = true; CF.save(); renderAll();
    ctx._lastProposals = [];
    var provider = { claude: 'claude', 'gemini-proxy': 'gemini', 'gemini-key': 'gemini', offline: 'offline' }[active] || 'offline';
    var res;
    ctx._deadline = Date.now() + 75000;
    try { res = await analyst.ask(q, provider); } catch (e) { res = { text: 'Sorry, I hit an error: ' + (e.message || e) + '. Try rephrasing.', tools: [], provider: 'offline' }; }
    busy = false;
    var usedProv = res.provider === 'offline' ? 'offline' : active;
    CF.state.chat.push({ role: 'assistant', text: res.text, tools: res.tools, provider: usedProv, asOf: CF.state.ui.asOf, proposals: ctx._lastProposals.slice() });
    CF.save(); renderAll();
  }
  function bindChat(box) {
    box.setAttribute('data-chatbox', '1');
    var inp = box.querySelector('[data-in]');
    box.querySelector('[data-send]').onclick = function () { var v = inp.value; inp.value = ''; send(box, v); };
    inp.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); var v = inp.value; inp.value = ''; send(box, v); } };
    box.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { send(box, b.getAttribute('data-q')); }; });
    box.querySelector('[data-clear]').onclick = function () { CF.state.chat = []; analyst.reset(); CF.save(); renderAll(); };
    var cl = box.querySelector('[data-close]'); if (cl) cl.onclick = function () { document.getElementById('chatDrawer').classList.remove('open'); };
    renderMsgs(box);
  }
  function ctxCard() {
    var s = CF.snap(), t = s.total, g = s.target; var r = g && s.vsTarget && s.vsTarget.comparable ? t.attended / g.unique_external_visitors_goal : null;
    return CF.cardHead('Context', 'What the analyst sees right now') + '<div class="card-b" style="padding-top:8px"><div class="ctxrows"><div><span>Data as of</span><b>' + CF.d(s.asOf) + '</b></div><div><span>Filters</span><b>' + (CF.filterIds() ? CF.filterIds().length + ' campaign(s)' : 'None') + '</b></div><div><span>Target in force</span><b>' + esc(g ? g.target_version : '–') + '</b></div><div><span>Verified attendees</span><b>' + CF.fmt(t.attended) + (r != null ? ' <span class="badge ' + CF.badge(r) + '">' + CF.pct(r, 0) + '</span>' : '') + '</b></div><div><span>Data edits applied</span><b>' + CF.state.patches.length + '</b></div></div></div>';
  }
  CF.pages.analyst = function (el) {
    el.innerHTML = '<div class="chatpage"><div class="card" style="display:flex;flex-direction:column;min-height:0">' + chatHTML(false) + '</div><div class="sidecol"><div class="card">' + ctxCard() + '</div><div class="card" style="overflow:auto;min-height:0"><div class="card-h"><h3>How it works</h3></div><div class="card-b" style="padding-top:8px"><ul class="small" style="line-height:1.6;padding-left:18px;color:var(--ink2);margin:0"><li>The model never sees raw tables. It calls <b>16 tools</b> that run the same engine as the dashboard, at the current date and filters.</li><li>Arithmetic goes through the <b>calculate</b> tool.</li><li>Tasks are only <b>drafted</b>; you confirm them.</li><li>If a question needs data that doesn\'t exist (demographics, reasons, revenue, capacity) it says so.</li><li>Change data in Data &amp; Settings → answers change.</li></ul><h4>Tools</h4><div class="flex" style="gap:5px">' + analyst.tools.tools.map(function (t) { return '<span class="badge b-purple" title="' + esc(t.description) + '" style="font-size:11px">' + esc(t.name) + '</span>'; }).join('') + '</div><h4 class="mt">Provider</h4><p class="small muted" data-provnote></p><button class="btn xs sec" data-go="data" onclick="CF.state.ui.dataTab=\'settings\'">AI settings ' + icon('arrowr', 13) + '</button></div></div></div></div>';
    bindChat(el.querySelector('.chat').parentNode);
    el.querySelector('[data-provnote]').textContent = CF.aiStatusText();
    CF.detectAI().then(function () { var n = el.querySelector('[data-provnote]'); if (n) n.textContent = CF.aiStatusText(); });
  };
  CF.openChatDrawer = function () {
    if (CF.state.ui.page === 'analyst') return; var dr = document.getElementById('chatDrawer'); dr.innerHTML = chatHTML(true); bindChat(dr); dr.classList.add('open'); refreshBadges(); var i = dr.querySelector('[data-in]'); if (i) i.focus();
  };
  CF._analyst = analyst; CF._ctx = ctx;
  CF.boot();
  CF.detectAI();
})();
