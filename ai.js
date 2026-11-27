/* CampusFest Growth Center - AI Growth Analyst.
 * The model never sees raw tables: it calls tools that run the analytics engine on the CURRENT data,
 * filters and as-of date. Exact maths happens in code (engine / calculate tool), not in the model.
 * Providers: Claude (artifact `sample`), Gemini via /api/chat proxy, Gemini with a user key, offline rule engine.
 */
(function (root) {
  'use strict';
  var A = {};
  var E = root.CFEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  var U = E.util;

  var SYN = [
    [/paid|ads?\b|instagram|meta|facebook|social/i, 'C02'], [/creator|influencer|youtuber/i, 'C03'], [/referr|friend/i, 'C05'],
    [/ambassador|\bca\b|campus amb/i, 'C01'], [/college|partnership|club/i, 'C04'], [/community|groups?/i, 'C07'],
    [/organic|search|seo|google/i, 'C06'], [/walk[- ]?in|unattributed|on-?site/i, 'WALKIN']
  ];

  // ---------- tools ----------
  function makeTools(ctx) {
    function model() { return ctx.getModel(); }
    function asOf(a) { var d = a && a.as_of; var m = model(); if (d && !U.isDate(d)) throw new Error('as_of must be YYYY-MM-DD'); d = d || ctx.getAsOf(); return d; }
    function snap(a, extra) { return E.snapshot(model(), Object.assign({ asOf: asOf(a), start: a && a.start, campaigns: ctx.getFilter(), settings: ctx.getSettings() }, extra || {})); }
    function resolveCampaign(q) {
      if (!q) return null; var list = E.campaignList(model()); var s = String(q).trim();
      var exact = list.find(function (c) { return c.id.toLowerCase() === s.toLowerCase() || c.name.toLowerCase() === s.toLowerCase(); }); if (exact) return exact;
      var sub = list.find(function (c) { return c.name.toLowerCase().indexOf(s.toLowerCase()) >= 0; }); if (sub) return sub;
      for (var i = 0; i < SYN.length; i++) if (SYN[i][0].test(s)) { var id = SYN[i][1]; var c = list.find(function (x) { return x.id === id; }); if (c) return c; }
      throw new Error('Unknown campaign "' + q + '". Valid: ' + list.map(function (c) { return c.name; }).join(', '));
    }
    function slim(c) {
      return { campaign: c.name, id: c.id, owner: c.owner, channel: c.channel, spend_inr: c.spend, impressions: c.impressions, clicks: c.clicks, identified_people: c.identified, registered: c.registered, confirmed: c.confirmed, cancelled: c.cancelled, waitlisted: c.waitlisted,
        attended_verified: c.attended, ctr: r4(c.ctr), click_to_identified: r4(c.clickToLead), identified_to_registered: r4(c.leadToReg), confirmed_share: r4(c.confirmedRate), show_rate_registered_to_attended: r4(c.showRate),
        cost_per_click: r2(c.cpc), cost_per_identified: r2(c.cpl), cost_per_registration: r2(c.cpr), cost_per_attendee: r2(c.cpa), optouts: c.optouts, optout_rate: r4(c.optoutRate), gate_failures_never_admitted: c.gateLost };
    }
    function r2(x) { return U.round(x, 2); } function r4(x) { return U.round(x, 4); }
    var METRICS = { cost_per_attendee: 'cpa', cost_per_registration: 'cpr', cost_per_identified: 'cpl', show_rate: 'showRate', confirmed_share: 'confirmedRate', registrations: 'registered', attendees: 'attended', identified: 'identified', spend: 'spend', ctr: 'ctr', optout_rate: 'optoutRate', cost_per_click: 'cpc' };
    var ctxNote = function (s) { return { as_of: s.asOf, as_of_meaning: 'end of ' + s.asOf + ' IST; nothing later is included', filter: s.campaignsFilter ? s.campaignsFilter.join(',') : 'all channels', event_status: s.eventOver ? 'event finished' : s.eventStarted ? 'event in progress' : (s.daysToEvent + ' days before event start') }; };

    var tools = [
      { name: 'get_overview', description: 'Headline KPIs at the selected as-of date: identified people, registrations, confirmed, verified unique attendees, spend vs budget, cost per attendee, the target version in force and % of target, and the projected outcome.',
        params: { as_of: { type: 'string', description: 'YYYY-MM-DD, defaults to dashboard date' } },
        run: function (a) { var s = snap(a); var t = s.total; return { context: ctxNote(s), identified_people: t.identified, registrations: t.registered, confirmed: t.confirmed, verified_unique_attendees: t.attended, of_which_walkins: t.walkins, attended_both_days: t.bothDays, spend_inr: t.spend,
          cost_per_registration: r2(t.cpr), cost_per_attendee: r2(t.cpa), show_rate: r4(t.showRate), target_version: s.target && s.target.target_version, target_in_force: !!(s.target && s.target.inForce),
          goals: s.target && { identified: s.target.identified_external_people_goal, registrations: s.target.registration_goal, unique_visitors: s.target.unique_external_visitors_goal, budget_inr: s.target.marketing_budget_inr },
          pct_of_goal: s.vsTarget && s.vsTarget.comparable ? { identified: r4(s.vsTarget.identified), registrations: r4(s.vsTarget.registered), attendees: r4(s.vsTarget.attended), budget_used: r4(s.vsTarget.spend) } : 'not comparable: a channel filter is active (targets are event-wide)',
          projection: { expected_attendees: s.projection.expected, range: [s.projection.low, s.projection.high], method: s.projection.method, note: s.projection.note, assumptions: s.projection.assumptions } }; } },
      { name: 'get_funnel', description: 'Funnel impressions → clicks → identified → registered → confirmed → attended with stage conversion, for all channels or one campaign.',
        params: { campaign: { type: 'string', description: 'campaign name or id (optional)' }, as_of: { type: 'string' } },
        run: function (a) { var c = a && a.campaign ? resolveCampaign(a.campaign) : null; var s = snap(a, c ? { campaigns: [c.id] } : {}); return { context: ctxNote(s), campaign: c ? c.name : 'all', stages: s.funnel.stages.map(function (x) { return { stage: x.label, value: x.value, conversion_from_previous: r4(x.conv), counted_as: x.kind === 'anonymous' ? 'anonymous platform events' : 'distinct identified people' }; }), registered_show_rate: r4(s.funnel.registeredShowRate), walkins_included_in_attended: s.funnel.walkins }; } },
      { name: 'get_campaign_metrics', description: 'Full KPI set for one campaign or every campaign (spend, CTR, cost per click/identified/registration/attendee, show rate, confirmed share, opt-outs, gate failures).',
        params: { campaign: { type: 'string', description: 'optional; omit for all' }, as_of: { type: 'string' } },
        run: function (a) { var s = snap(a); var list = s.campaigns; if (a && a.campaign) { var c = resolveCampaign(a.campaign); list = list.filter(function (x) { return x.id === c.id; }); if (!list.length) return { error: c.name + ' is excluded by the current channel filter.' }; } return { context: ctxNote(s), campaigns: list.map(slim) }; } },
      { name: 'rank_campaigns', description: 'Rank campaigns by a metric. Use for best/worst/top/underperformer questions.',
        params: { metric: { type: 'string', enum: Object.keys(METRICS) }, order: { type: 'string', enum: ['asc', 'desc'] }, as_of: { type: 'string' } }, required: ['metric'],
        run: function (a) { var s = snap(a); var k = METRICS[a.metric]; if (!k) throw new Error('metric must be one of ' + Object.keys(METRICS).join(', ')); var rows = s.campaigns.filter(function (c) { return c.id !== E.WALKIN && c[k] != null; });
          var lowerBetter = /cost|optout/.test(a.metric); var ord = a.order || (lowerBetter ? 'asc' : 'desc'); rows.sort(function (x, y) { return ord === 'asc' ? x[k] - y[k] : y[k] - x[k]; });
          return { context: ctxNote(s), metric: a.metric, order: ord, lower_is_better: lowerBetter, ranking: rows.map(function (c, i) { return { rank: i + 1, campaign: c.name, value: /rate|ctr|share/.test(a.metric) ? r4(c[k]) : r2(c[k]), spend_inr: c.spend, registered: c.registered, attended: c.attended }; }), note: rows.length ? null : 'No campaign has this metric yet at this date (e.g. attendee metrics exist only after the event starts).' }; } },
      { name: 'get_trend', description: 'Daily or weekly time series of registrations, identified people, spend, verified attendees or clicks, with cumulative totals.',
        params: { metric: { type: 'string', enum: ['registrations', 'identified', 'spend', 'attendees', 'clicks'] }, start: { type: 'string' }, end: { type: 'string' }, campaign: { type: 'string' }, granularity: { type: 'string', enum: ['day', 'week'] } }, required: ['metric'],
        run: function (a) { var c = a.campaign ? resolveCampaign(a.campaign) : null; var end = a.end && U.isDate(a.end) ? a.end : ctx.getAsOf(); if (end > ctx.getAsOf()) end = ctx.getAsOf();
          var rows = E.series(model(), { asOf: end, start: a.start, campaigns: c ? [c.id] : ctx.getFilter() }); var f = { registrations: 'registered', identified: 'identified', spend: 'spend', attendees: 'attended', clicks: 'clicks' }[a.metric];
          var g = a.granularity || (rows.length > 35 ? 'week' : 'day'); var out = g === 'week' ? E.weekly(rows).map(function (w) { return { week_starting: w.week, value: w[f] }; }) : rows.map(function (r) { return { date: r.date, value: r[f] }; });
          var total = out.reduce(function (s, x) { return s + x.value; }, 0); return { metric: a.metric, campaign: c ? c.name : 'current filter', from: rows.length ? rows[0].date : null, to: end, granularity: g, total_in_window: total, points: out, note: end !== a.end && a.end ? 'End date capped at the dashboard as-of date ' + ctx.getAsOf() + ' (no future data).' : null }; } },
      { name: 'get_period_metrics', description: 'Flows inside a date window (new identified, new registrations, spend, attendees) by campaign, e.g. "last 7 days" or "March".',
        params: { start: { type: 'string' }, end: { type: 'string' } }, required: ['start'],
        run: function (a) { var end = a.end || ctx.getAsOf(); var s = snap({ as_of: end, start: a.start }); return { window: [s.start, s.asOf], total: { new_identified: s.total.identifiedPeriod, new_registrations: s.total.registeredPeriod, spend_inr: s.total.spendPeriod, new_attendees: s.total.attendedPeriod }, by_campaign: s.campaigns.map(function (c) { return { campaign: c.name, new_identified: c.identifiedPeriod, new_registrations: c.registeredPeriod, spend_inr: c.spendPeriod }; }) }; } },
      { name: 'get_targets', description: 'Target version in force at the date and all dated target versions (identified, registration, unique visitor goals, approved budget).',
        params: { as_of: { type: 'string' } },
        run: function (a) { var s = snap(a); return { in_force: s.target, all_versions: model().targets }; } },
      { name: 'get_budget', description: 'Spend to date vs approved budget, remaining budget, average daily burn over last 14 days and days to event.',
        params: { as_of: { type: 'string' } },
        run: function (a) { var s = snap(a); var rows = E.series(model(), { asOf: s.asOf, campaigns: ctx.getFilter() }); var last = rows.slice(-14); var burn = last.length ? last.reduce(function (x, r) { return x + r.spend; }, 0) / last.length : 0; var b = s.target ? s.target.marketing_budget_inr : null;
          return { context: ctxNote(s), spend_inr: s.total.spend, budget_inr: b, remaining_inr: b == null ? null : b - s.total.spend, pct_used: r4(U.div(s.total.spend, b)), avg_daily_burn_last_14d: Math.round(burn), days_to_event: s.daysToEvent, spend_by_campaign: s.campaigns.map(function (c) { return { campaign: c.name, spend_inr: c.spend }; }) }; } },
      { name: 'get_projection', description: 'Projected verified attendees at the date using only data up to that date, with method, range, per-campaign breakdown and assumptions.',
        params: { as_of: { type: 'string' } },
        run: function (a) { var s = snap(a); return { context: ctxNote(s), projection: s.projection, target_unique_visitors: s.target && s.target.unique_external_visitors_goal, gap_to_target: s.target && s.projection.expected != null ? s.projection.expected - s.target.unique_external_visitors_goal : null }; } },
      { name: 'diagnose', description: 'Diagnosis: best and worst campaigns by efficiency, each campaign\'s bottleneck stage vs blended, biggest overall leak, drivers of change vs previous period (needs start), gate failures, engagement-vs-attendance evidence and registration-timing effect.',
        params: { as_of: { type: 'string' }, start: { type: 'string', description: 'optional period start to explain changes vs the previous equal-length period' } },
        run: function (a) { var s = snap(a); var d = E.diagnose(model(), s); return { context: ctxNote(s), efficiency_metric: d.efficiencyLabel,
          best: d.best.map(function (c) { return { campaign: c.name, value: r2(c[d.efficiencyMetric]) }; }), worst: d.worst.map(function (c) { return { campaign: c.name, value: r2(c[d.efficiencyMetric]) }; }),
          biggest_leak: d.biggestLeak, leaks: d.leaks, bottlenecks: d.bottlenecks.map(function (b) { return b.bottleneck ? { campaign: b.name, stage: b.bottleneck.stage, value: r4(b.bottleneck.value), blended: r4(b.bottleneck.blended), relative_gap: r4(b.bottleneck.gap) } : { campaign: b.name, stage: null }; }),
          drivers: d.drivers, gate_failures: d.gateLost, engagement_vs_attendance: d.engagement, registration_timing_vs_show_rate: d.timing,
          caveat: 'Engagement and timing comparisons are correlations from observational data, not proven causes.' }; } },
      { name: 'get_recommendations', description: 'Scale / Change / Stop / Maintain recommendation per campaign with the rule, thresholds and numeric reasons.',
        params: { as_of: { type: 'string' } },
        run: function (a) { var s = snap(a); var r = E.recommend(model(), s); return { context: ctxNote(s), rules: r.rules, blended_cost: r.blendedCost, blended_show: r.blendedShow, metric: r.metric, items: r.items }; } },
      { name: 'simulate_reallocation', description: 'What-if: change campaign spend (2027-style plan) and/or show-rate lift; returns projected attendees vs the unchanged baseline using the data-measured elasticity.',
        params: { changes: { type: 'array', items: { type: 'object', properties: { campaign: { type: 'string' }, spend_inr: { type: 'number' } }, required: ['campaign', 'spend_inr'] } }, show_lift_pts: { type: 'number', description: 'e.g. 5 for +5 points' } }, required: ['changes'],
        run: function (a) { var s = snap({}); var el = E.elasticity(model(), s.asOf).value || E.DEFAULT_SETTINGS.elasticityFallback; var spend = {}; (a.changes || []).forEach(function (ch) { var c = resolveCampaign(ch.campaign); if (!(ch.spend_inr >= 0)) throw new Error('spend_inr must be ≥ 0'); spend[c.id] = ch.spend_inr; });
          var base = E.scenario(model(), s, { elasticity: el, cap: 0.92 }); var sc = E.scenario(model(), s, { spend: spend, elasticity: el, cap: 0.92, showLift: (a.show_lift_pts || 0) / 100, retargetLift: true });
          return { elasticity_used: el, baseline_attendees: base.total, scenario_attendees: sc.total, change: sc.total - base.total, baseline_spend: base.spend, scenario_spend: sc.spend, by_campaign: sc.rows, assumptions: ['volume scales with (new/old spend)^' + el + ' (measured from weekly data)', 'show rate capped at 92%', 'cutting paid spend keeps only engaged leads (brochure-download lift)', 'walk-ins held at actual'] }; } },
      { name: 'list_tasks', description: 'Tasks / action items in the management tool with owner, due date, status, priority, campaign and overdue flag.',
        params: { status: { type: 'string' }, owner: { type: 'string' }, campaign: { type: 'string' } },
        run: function (a) { var today = ctx.getAsOf(); var ts = ctx.getTasks().filter(function (t) { return (!a.status || t.status.toLowerCase() === a.status.toLowerCase()) && (!a.owner || (t.owner || '').toLowerCase().indexOf(a.owner.toLowerCase()) >= 0) && (!a.campaign || t.campaign_id === resolveCampaign(a.campaign).id); });
          return { today_simulated: today, count: ts.length, stats: E.taskStats(ctx.getTasks(), today), tasks: ts.map(function (t) { return { id: t.id, title: t.title, owner: t.owner, due: t.due, status: t.status, priority: t.priority, campaign: t.campaign_id ? (model().campaignById[t.campaign_id] || {}).campaign_name : null, overdue: t.status !== 'Done' && t.due && t.due < today, source: t.source }; }) }; } },
      { name: 'propose_task', description: 'Propose a new task/action item. It is NOT saved until the user clicks Confirm in the chat. Always use this to turn a recommendation into an action.',
        params: { title: { type: 'string' }, owner: { type: 'string' }, due: { type: 'string', description: 'YYYY-MM-DD' }, campaign: { type: 'string' }, priority: { type: 'string', enum: ['High', 'Medium', 'Low'] }, rationale: { type: 'string', description: 'data-backed reason' } }, required: ['title', 'rationale'],
        run: function (a) { var c = a.campaign ? resolveCampaign(a.campaign) : null; var due = a.due && U.isDate(a.due) ? a.due : U.addDays(ctx.getAsOf(), 7);
          var p = { title: String(a.title).slice(0, 140), owner: a.owner || (c && c.owner) || 'Unassigned', due: due, campaign_id: c && c.id !== E.WALKIN ? c.id : null, priority: a.priority || 'Medium', rationale: String(a.rationale || '').slice(0, 500) };
          var id = ctx.proposeTask(p); return { status: 'pending_user_confirmation', proposal_id: id, proposal: p, instruction: 'Tell the user the task is drafted and waiting for their confirmation. Do NOT say it was created.' }; } },
      { name: 'calculate', description: 'Exact arithmetic. Use for any calculation instead of mental maths. Supports + - * / ( ) and %.',
        params: { expression: { type: 'string' } }, required: ['expression'],
        run: function (a) { return { expression: a.expression, result: E.calculate(a.expression) }; } },
      { name: 'data_dictionary', description: 'What data exists and what does NOT (demographics, reasons, revenue, capacity...), metric definitions, cleaning rules and data-quality counts. Call this when unsure whether the data can answer.',
        params: {},
        run: function () { var m = model(); return { available: E.DATA_AVAILABLE, not_available: E.DATA_NOT_AVAILABLE, definitions: { attendee: 'distinct external person_id with a check-in where result=admitted AND verification=verified', registration: 'distinct external person with a registration', status: 'latest status history version at or before the as-of cutoff', spend: 'net posted marketing ledger amount (credits negative)', target: 'latest target version effective at or before the cutoff' }, cleaning: { duplicates_removed: m.quality.duplicates, person_types: m.quality.personTypes, checkin_results: m.quality.checkinResults, shared_names: m.quality.sharedNames, negative_spend_rows: m.quality.negativeSpendRows }, data_window: [m.historyStart, m.historyEnd], event: [m.eventStart, m.eventEnd] }; } }
    ];
    tools.forEach(function (t) { t.required = t.required || []; });
    return { tools: tools, resolveCampaign: resolveCampaign };
  }
  A.makeTools = makeTools;

  A.systemPrompt = function (ctx) {
    return [
      'You are the AI Growth Analyst inside the CampusFest Growth Center (Challenge A: attendee growth).',
      'Dashboard date (as-of, end of day IST): ' + ctx.getAsOf() + '. Channel filter: ' + (ctx.getFilter() ? ctx.getFilter().join(', ') : 'all') + '. Treat the as-of date as "today"; never use data after it.',
      'RULES:',
      '1. Every number must come from a tool result in this conversation. Never invent or recall numbers. If no tool gives it, say so.',
      '2. Tool results already contain rates, percentages and costs: quote them directly. Use the calculate tool only for new arithmetic the tools do not return (e.g. a difference between two campaigns), and put all calculations in one step.',
      '2b. Speed matters: request every tool you need in a single step (parallel function calls) instead of one at a time, and answer as soon as you have the numbers.',
      '3. Separate **Evidence** (tool numbers) from **Assumptions/interpretation**. Correlations are not causes.',
      '4. If the data cannot answer (e.g. demographics, reasons for no-show, revenue, venue capacity, future actuals), say "The data can\'t answer that" briefly, say what it does contain (data_dictionary), and offer the closest answerable question.',
      '5. To act, call propose_task. A task is only saved after the user clicks Confirm; never claim it was created.',
      '6. Be concise: a 1-line answer first, then up to 5 bullets with numbers, then one suggested next step. Use ₹ and Indian digit grouping. Percentages to 1 decimal.',
      '7. For follow-up questions, reuse context from earlier turns (the campaign or metric being discussed).',
      '8. Number format (Indian English): comma thousands separators and a dot for decimals, e.g. 2,050 attendees, 93.2%, ₹2,74,000, ₹133.66. Never write 2.050, 93,2% or ₹2.74.000.',
      '9. When comparing rates, name the exact rate and compare like with like: show rate (registered → attended) is different from confirmed → attended.',
      'Definitions: attendee = distinct external person admitted AND verified; show rate = registered attendees / registrations; cost per attendee = net spend / verified attendees.'
    ].join('\n');
  };

  // ---------- providers ----------
  function toGeminiSchema(p, req) {
    function conv(x) { var o = {}; if (x.type) o.type = x.type.toUpperCase(); if (x.description) o.description = x.description; if (x.enum) o.enum = x.enum; if (x.items) o.items = conv(x.items); if (x.properties) { o.properties = {}; Object.keys(x.properties).forEach(function (k) { o.properties[k] = conv(x.properties[k]); }); } if (x.required) o.required = x.required; return o; }
    var o = { type: 'OBJECT', properties: {} }; Object.keys(p).forEach(function (k) { o.properties[k] = conv(p[k]); }); if (req && req.length) o.required = req; return o;
  }
  function jsonSchema(p, req) { return { type: 'object', properties: p, required: req || [] }; }

  function runTool(T, name, args, log) {
    var tool = T.tools.find(function (t) { return t.name === name; });
    var res; try { if (!tool) throw new Error('Unknown tool ' + name); res = tool.run(args || {}); } catch (e) { res = { error: e.message }; }
    log.push({ tool: name, args: args || {}, ok: !res.error }); return res;
  }

  A.providers = {
    claude: async function (ctx, T, history, question, log) {
      var sample = ctx.sample; if (!sample) throw new Error('Claude not available');
      var msgs = history.slice(-10).map(function (h) { return { role: h.role === 'user' ? 'user' : 'assistant', content: h.text }; });
      msgs.push({ role: 'user', content: A.systemPrompt(ctx) + '\n\nUSER QUESTION: ' + question });
      if (msgs[0].role !== 'user') msgs.shift();
      var tools = T.tools.map(function (t) { return { name: t.name, description: t.description, inputSchema: jsonSchema(t.params, t.required), execute: function (inp) { return runTool(T, t.name, inp, log); } }; });
      var r = await sample(msgs, { tools: tools, cache: false, modelTier: 'default' });
      return r.text;
    },
    gemini: async function (ctx, T, history, question, log) {
      var decl = T.tools.map(function (t) { var d = { name: t.name, description: t.description }; if (Object.keys(t.params).length) d.parameters = toGeminiSchema(t.params, t.required); return d; });
      var contents = history.slice(-10).map(function (h) { return { role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] }; });
      while (contents.length && contents[0].role !== 'user') contents.shift();
      contents.push({ role: 'user', parts: [{ text: question }] });
      for (var step = 0; step < 6; step++) {
        var body = { systemInstruction: { parts: [{ text: A.systemPrompt(ctx) }] }, contents: contents, tools: [{ functionDeclarations: decl }], generationConfig: { temperature: 0.2 } };
        var resp = await ctx.geminiCall(body);
        var cand = resp && resp.candidates && resp.candidates[0]; if (!cand || !cand.content) throw new Error((resp && resp.error && resp.error.message) || 'Empty model response');
        var parts = cand.content.parts || []; var calls = parts.filter(function (p) { return p.functionCall; });
        contents.push({ role: 'model', parts: parts });
        if (!calls.length) return parts.map(function (p) { return p.text || ''; }).join('').trim();
        contents.push({ role: 'user', parts: calls.map(function (c) { return { functionResponse: { name: c.functionCall.name, response: { result: runTool(T, c.functionCall.name, c.functionCall.args, log) } } }; }) });
      }
      return 'I stopped after 6 tool steps without a final answer. Please narrow the question.';
    },
    offline: async function (ctx, T, history, question, log, state) { return A.offlineAnswer(ctx, T, question, log, state); }
  };

  // ---------- offline analyst (rule-based, still computed from live data) ----------
  function fmt(n) { return n == null ? '–' : Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  function inr(n) { return n == null ? '–' : (n < 0 ? '-₹' : '₹') + fmt(Math.abs(n)); }
  function pc(x) { return x == null ? '–' : (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  var CANT = /\b(gender|male|female|age|year of study|demograph|revenue|profit|ticket price|price|sponsor|weather|satisf|nps|sentiment|competitor|capacity|queue time|why (did|do|didn'?t)|reason|caste|religion|income|which colleges?|college names?|2026|2027 actual|next year actual)\b/i;
  A.offlineAnswer = function (ctx, T, q, log, state) {
    state = state || {}; var s = q.trim(); var low = s.toLowerCase();
    var call = function (n, a) { return runTool(T, n, a, log); };
    var campaign = null; try { var mm = null; E.campaignList(ctx.getModel()).forEach(function (c) { if (low.indexOf(c.name.toLowerCase()) >= 0) mm = c; }); if (!mm) for (var i = 0; i < SYN.length; i++) if (SYN[i][0].test(low) && !/social media|all channel/.test(low)) { mm = E.campaignList(ctx.getModel()).find(function (c) { return c.id === SYN[i][1]; }); break; } campaign = mm; } catch (e) { }
    if (!campaign && /\b(it|that|this|them|its|same)\b/.test(low) && state.lastCampaign) campaign = state.lastCampaign;
    // confirm-style follow up
    if (/^(yes|yep|ok|okay|sure|do it|create (it|that|the task|a task)|go ahead)\b/i.test(s) && state.lastSuggestion) {
      var sg = state.lastSuggestion; var p = call('propose_task', sg); state.lastSuggestion = null;
      return 'Drafted the task **' + sg.title + '** for ' + p.proposal.owner + ', due ' + p.proposal.due + '. It is **not saved yet** — click **Confirm** on the card below to add it to Tasks.';
    }
    if (CANT.test(low)) { var dd = call('data_dictionary', {}); return 'The data can\'t answer that. It has no field for it.\n\n**What the dataset does contain:**\n' + dd.available.slice(0, 5).map(function (x) { return '- ' + x; }).join('\n') + '\n\n**Not available:** ' + dd.not_available.slice(0, 3).join('; ') + '.\n\nClosest answerable question: try *"Which campaign has the lowest show rate?"* or *"Where do we lose the most people?"*'; }
    var calcM = s.match(/(?:calculate|compute|what is|what's)?\s*([0-9][0-9,.\s]*[+\-*/%][0-9+\-*/().,%\s]*)\??$/i);
    if (calcM && /\d\s*[+\-*/]\s*\d/.test(calcM[1])) { try { var r = call('calculate', { expression: calcM[1].trim() }); return '**' + calcM[1].trim() + ' = ' + r.result.toLocaleString('en-IN', { maximumFractionDigits: 4 }) + '**'; } catch (e) { } }
    if (/(create|add|make|assign|log).*(task|action|todo|to-do)/.test(low)) {
      var title = s.replace(/^(please\s+)?(create|add|make|log)\s+(a\s+)?(task|action item|todo)\s*(to|for|:)?\s*/i, '').trim() || (state.lastSuggestion && state.lastSuggestion.title) || 'Follow up on campaign performance';
      var args = { title: title.charAt(0).toUpperCase() + title.slice(1), campaign: campaign ? campaign.name : undefined, priority: /urgent|high/.test(low) ? 'High' : 'Medium', rationale: state.lastSuggestion ? state.lastSuggestion.rationale : 'Requested by user in the AI analyst.' };
      var ownerM = s.match(/\bfor\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/); if (ownerM) args.owner = ownerM[1];
      var dueM = s.match(/(\d{4}-\d{2}-\d{2})/); if (dueM) args.due = dueM[1];
      var pr = call('propose_task', args);
      return 'Drafted: **' + pr.proposal.title + '** · owner ' + pr.proposal.owner + ' · due ' + pr.proposal.due + ' · ' + pr.proposal.priority + ' priority. Click **Confirm** to save it.';
    }
    if (/(simulat|what if|move|shift|realloc)/.test(low) && /(₹|rs|inr|\d{2,})/.test(low)) {
      var amt = s.match(/(?:₹|rs\.?|inr)?\s?(\d[\d,]*)\s*(k|l|lakh)?/i); var val = amt ? parseFloat(amt[1].replace(/,/g, '')) * (/k/i.test(amt[2] || '') ? 1000 : /l/i.test(amt[2] || '') ? 100000 : 1) : 0;
      var names = []; E.campaignList(ctx.getModel()).forEach(function (c) { var idx = low.indexOf(c.name.toLowerCase()); if (idx >= 0) names.push([idx, c]); });
      if (!names.length) SYN.forEach(function (sy) { var mt = low.match(sy[0]); if (mt) { var c = E.campaignList(ctx.getModel()).find(function (x) { return x.id === sy[1]; }); if (c && !names.some(function (n) { return n[1].id === c.id; })) names.push([mt.index, c]); } });
      names.sort(function (a, b) { return a[0] - b[0]; });
      if (names.length >= 2 && val > 0) { var snapT = call('get_campaign_metrics', {}); var from = names[0][1], to = names[1][1]; var cur = function (id) { var x = snapT.campaigns.find(function (c) { return c.id === id; }); return x ? x.spend_inr : 0; };
        var sim = call('simulate_reallocation', { changes: [{ campaign: from.name, spend_inr: Math.max(0, cur(from.id) - val) }, { campaign: to.name, spend_inr: cur(to.id) + val }] });
        if (sim.error) return 'I couldn\'t run that: ' + sim.error;
        state.lastSuggestion = { title: 'Move ' + inr(val) + ' from ' + from.name + ' to ' + to.name, campaign: to.name, priority: 'High', rationale: 'Simulation: ' + (sim.change >= 0 ? '+' : '') + sim.change + ' attendees (' + sim.baseline_attendees + ' → ' + sim.scenario_attendees + ') at elasticity ' + sim.elasticity_used + '.' };
        return '**Moving ' + inr(val) + ' from ' + from.name + ' to ' + to.name + ' changes projected attendees by ' + (sim.change >= 0 ? '+' : '') + sim.change + '** (' + fmt(sim.baseline_attendees) + ' → ' + fmt(sim.scenario_attendees) + ').\n\n**Evidence:** elasticity ' + sim.elasticity_used + ' measured from weekly spend vs registrations.\n**Assumptions:** ' + sim.assumptions.join('; ') + '.\n\nSay **"create the task"** to draft it for confirmation.'; }
      return 'Tell me the amount and two campaigns, e.g. *"What if we move ₹30,000 from Paid Social to Student Referrals?"*';
    }
    if (/(task|to-?do|action item|overdue)/.test(low)) { var lt = call('list_tasks', /overdue/.test(low) ? {} : {}); var items = lt.tasks.filter(function (t) { return /overdue/.test(low) ? t.overdue : t.status !== 'Done'; }); return '**' + items.length + (/overdue/.test(low) ? ' overdue' : ' open') + ' tasks** (simulated today ' + lt.today_simulated + '; ' + lt.stats.done + ' done).\n' + items.slice(0, 8).map(function (t) { return '- ' + t.title + ' — ' + (t.owner || 'Unassigned') + ', due ' + (t.due || '–') + (t.overdue ? ' ⚠ overdue' : ''); }).join('\n'); }
    if (/(recommend|should we|what should|prioriti|scale|stop|cut|double down|where.*(invest|money|budget go))/.test(low)) {
      var rc = call('get_recommendations', {}); var it = rc.items.filter(function (i) { return i.action !== 'Insufficient data'; });
      var first = it.find(function (i) { return i.action === 'Stop'; }) || it.find(function (i) { return i.action === 'Change'; }) || it[0];
      if (first) state.lastSuggestion = { title: first.action + ': ' + first.suggestion, campaign: first.name, owner: first.owner, priority: first.action === 'Stop' ? 'High' : 'Medium', rationale: first.reasons.join(' ') };
      state.lastCampaign = first ? E.campaignList(ctx.getModel()).find(function (c) { return c.id === first.id; }) : state.lastCampaign;
      return '**Recommendations (' + rc.metric + ', blended ' + inr(rc.blended_cost) + '):**\n' + it.map(function (i) { return '- **' + i.action + ' — ' + i.name + '**: ' + i.reasons[0]; }).join('\n') + '\n\n**Rules:** scale if ' + rc.rules.scale + '; stop if ' + rc.rules.stop + '.\n\nSay **"create the task"** to draft: *' + (state.lastSuggestion ? state.lastSuggestion.title : '') + '*';
    }
    if (/(bottleneck|leak|drop|lose|losing|funnel|conversion|where.*(people|attendees))/.test(low) && !campaign) {
      var dg = call('diagnose', {}); var f = call('get_funnel', {}); var lk = dg.biggest_leak;
      return '**Biggest leak: ' + lk.stage + ' — ' + fmt(lk.people) + ' people lost (' + pc(lk.rate) + ' conversion)' + (lk.note ? ', ' + lk.note : '') + '.**\n\n' + f.stages.map(function (x) { return '- ' + x.stage + ': ' + fmt(x.value) + (x.conversion_from_previous != null ? ' (' + pc(x.conversion_from_previous) + ')' : ''); }).join('\n') + (dg.gate_failures.length ? '\n\n**Gate issue:** ' + dg.gate_failures.map(function (g) { return g.people + ' confirmed ' + g.name + ' registrants never admitted'; }).join('; ') + '.' : '');
    }
    if (campaign) {
      var cm = call('get_campaign_metrics', { campaign: campaign.name }); if (cm.error) return cm.error; var c = cm.campaigns[0]; state.lastCampaign = campaign;
      var why = /why|explain|diagnos|problem|wrong/.test(low); var dg2 = why ? call('diagnose', {}) : null; var bn = dg2 ? dg2.bottlenecks.find(function (b) { return b.campaign === c.campaign; }) : null;
      return '**' + c.campaign + '** (owner ' + (c.owner || '–') + ', as of ' + cm.context.as_of + ')\n- Spend ' + inr(c.spend_inr) + ' · identified ' + fmt(c.identified_people) + ' · registered ' + fmt(c.registered) + ' · attended ' + fmt(c.attended_verified) + '\n- Show rate ' + pc(c.show_rate_registered_to_attended) + ' · confirmed share ' + pc(c.confirmed_share) + '\n- Cost per registration ' + inr(c.cost_per_registration) + ' · cost per attendee ' + inr(c.cost_per_attendee) + '\n- CTR ' + pc(c.ctr) + ' · opt-outs ' + fmt(c.optouts) + ' (' + pc(c.optout_rate) + ')' + (c.gate_failures_never_admitted ? '\n- ⚠ ' + c.gate_failures_never_admitted + ' registrants failed at the gate and were never admitted' : '') + (bn && bn.stage ? '\n\n**Bottleneck:** ' + bn.stage + ' at ' + pc(bn.value) + ' vs blended ' + pc(bn.blended) + ' (' + Math.round(bn.relative_gap * 100) + '% relative).' : (why ? '\n\n**Bottleneck:** no stage is meaningfully below the blended rate (within 2%).' : ''));
    }
    if (/(best|top|worst|under ?perform|lowest|highest|cheapest|most expensive|rank|compare)/.test(low) && !(/compare/.test(low) && campaign)) {
      var metric = /show/.test(low) ? 'show_rate' : /registr/.test(low) && !/cost/.test(low) ? 'registrations' : /attendee/.test(low) && !/cost/.test(low) ? 'attendees' : /ctr|click/.test(low) ? 'ctr' : /opt/.test(low) ? 'optout_rate' : /spend/.test(low) && !/per/.test(low) ? 'spend' : 'cost_per_attendee';
      var rk = call('rank_campaigns', { metric: metric }); if (!rk.ranking.length) { rk = call('rank_campaigns', { metric: 'cost_per_registration' }); metric = 'cost_per_registration'; }
      var worst = /worst|under|lowest|most expensive/.test(low); var list = rk.ranking; var pick = worst ? list[list.length - 1] : list[0];
      state.lastCampaign = E.campaignList(ctx.getModel()).find(function (c) { return c.name === pick.campaign; });
      var show = function (v) { return /rate|ctr/.test(metric) ? pc(v) : /cost|spend/.test(metric) ? inr(v) : fmt(v); };
      return '**' + (worst ? 'Weakest' : 'Best') + ' by ' + metric.replace(/_/g, ' ') + ': ' + pick.campaign + ' (' + show(pick.value) + ').**\n\n' + list.map(function (r) { return '- ' + r.rank + '. ' + r.campaign + ': ' + show(r.value); }).join('\n') + '\n\n' + (rk.lower_is_better ? 'Lower is better.' : 'Higher is better.');
    }
    if (/(budget|spend|burn|money left|remaining)/.test(low)) { var b = call('get_budget', {}); return '**Spent ' + inr(b.spend_inr) + ' of ' + inr(b.budget_inr) + ' (' + pc(b.pct_used) + ').** Remaining ' + inr(b.remaining_inr) + '; average burn ' + inr(b.avg_daily_burn_last_14d) + '/day over the last 14 days; ' + b.days_to_event + ' days to event.'; }
    if (/(target|goal)/.test(low) && !/on track|behind|how are we|doing|progress|status|vs\.? target|versus/.test(low)) { var tg = call('get_targets', {}); var x = tg.in_force; return '**Target in force: ' + x.target_version + '** (effective ' + x.effective_at.replace('T', ' ') + ')\n- Identified ' + fmt(x.identified_external_people_goal) + ' · registrations ' + fmt(x.registration_goal) + ' · unique visitors ' + fmt(x.unique_external_visitors_goal) + ' · budget ' + inr(x.marketing_budget_inr) + '\n\nVersions: ' + tg.all_versions.map(function (v) { return v.target_version + ' (' + v.effective_at.slice(0, 10) + ')'; }).join(', '); }
    if (/(project|forecast|expect|predict|end up|will we)/.test(low)) { var pj = call('get_projection', {}); var P = pj.projection; return P.expected == null ? P.note : '**Projected verified attendees: ' + fmt(P.expected) + '** (range ' + fmt(P.low) + '–' + fmt(P.high) + ', method: ' + P.method + ').' + (pj.gap_to_target != null ? ' Gap to target: ' + (pj.gap_to_target >= 0 ? '+' : '') + fmt(pj.gap_to_target) + '.' : '') + '\n\n**Assumptions:** ' + (P.assumptions.join('; ') || 'none — actuals') + '.'; }
    if (/(overview|summary|how are we|how('s| is) it going|status|on track|behind|kpi|dashboard|doing)/.test(low) || low.length < 4) {
      var o = call('get_overview', {}); var d3 = call('diagnose', {}); var g = o.pct_of_goal;
      return '**As of ' + o.context.as_of + ': ' + fmt(o.verified_unique_attendees) + ' verified attendees, ' + fmt(o.registrations) + ' registrations, ' + inr(o.spend_inr) + ' spent.**\n- vs target (' + o.target_version + '): ' + (typeof g === 'string' ? g : 'identified ' + pc(g.identified) + ', registrations ' + pc(g.registrations) + ', attendees ' + pc(g.attendees) + ', budget used ' + pc(g.budget_used)) + '\n- Projection: ' + fmt(o.projection.expected_attendees) + ' (' + o.projection.method + ')\n- Biggest leak: ' + d3.biggest_leak.stage + ' (' + fmt(d3.biggest_leak.people) + ' people)\n- Most efficient: ' + (d3.best[0] ? d3.best[0].campaign : '–') + '; least: ' + (d3.worst[0] ? d3.worst[0].campaign : '–') + '\n\nAsk *"what should we do?"* for scale/change/stop calls.';
    }
    return 'I\'m in **offline mode** (no AI model connected), so I only understand questions about: overview/status, funnel & leaks, best/worst campaigns, a named campaign, budget, targets, projection, recommendations, tasks, "what if we move ₹X from A to B", calculations, and creating tasks. Try *"Why is Paid Social underperforming?"*';
  };

  // ---------- public analyst ----------
  A.createAnalyst = function (ctx) {
    var T = makeTools(ctx); var history = []; var state = {};
    return {
      tools: T,
      history: history,
      reset: function () { history.length = 0; state = {}; },
      ask: async function (question, provider) {
        var log = []; var text; var used = provider;
        try { text = await A.providers[provider](ctx, T, history, question, log, state); }
        catch (e) {
          if (provider !== 'offline') { used = 'offline'; text = await A.providers.offline(ctx, T, history, question, log, state); text = '_(' + provider + ' unavailable: ' + String(e.message || e).slice(0, 120) + ' — answered in offline mode)_\n\n' + text; }
          else throw e;
        }
        if (!text) text = 'No answer was produced.';
        history.push({ role: 'user', text: question }); history.push({ role: 'assistant', text: text });
        return { text: text, tools: log, provider: used };
      }
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = A; else root.CFAI = A;
})(typeof window !== 'undefined' ? window : globalThis);
