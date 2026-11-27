/* CampusFest Growth Center - analytics engine.
 * Pure functions, no DOM. Runs in the browser (window.CFEngine) and in Node (module.exports) for tests.
 * Every number on the dashboard and every AI answer comes from these functions.
 */
(function (root) {
  'use strict';
  var E = {};
  var TABLES = ['targets', 'campaigns', 'daily', 'people', 'interactions', 'registrations', 'history', 'checkins'];
  var ID_KEY = { campaigns: 'campaign_id', daily: 'activity_id', people: 'person_id', interactions: 'interaction_id',
    registrations: 'registration_id', history: 'history_id', checkins: 'event_id', targets: 'effective_at' };
  E.TABLES = TABLES; E.ID_KEY = ID_KEY;
  var WALKIN = 'WALKIN';
  E.WALKIN = WALKIN;

  E.DEFAULT_SETTINGS = {
    confirmedShowRate: 0.76,   // ASSUMPTION: large free events ~24% median no-show (PheedLoop, 1,070+ events)
    walkinShare: 0.05,         // ASSUMPTION: walk-ins as share of registered attendees, pre-event forecast only
    day2RemainingShow: 0.35,   // ASSUMPTION: share of confirmed-but-not-yet-admitted who come on Day 2
    runRateDays: 14,           // registrations run-rate window for the projection
    scaleCostRatio: 0.8,       // scale if cost/attendee <= 0.8 x blended
    changeCostRatio: 1.2,      // change if cost/attendee > 1.2 x blended
    stopCostRatio: 2.0,        // stop if cost/attendee >= 2 x blended
    stopOptoutRate: 0.10,      // stop if opt-outs / identified >= 10%
    showGapPts: 0.05,          // change if show rate is 5+ pts below blended
    elasticityFallback: 0.48
  };

  // ---------- small helpers ----------
  function tbl(t) {
    if (!t) return [];
    if (Array.isArray(t)) return t.map(function (o) { return Object.assign({}, o); });
    return t.rows.map(function (r) { var o = {}; t.cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
  }
  function div(a, b) { return (b === 0 || b == null || a == null || !isFinite(a) || !isFinite(b)) ? null : a / b; }
  function round(x, d) { if (x == null || !isFinite(x)) return null; var p = Math.pow(10, d || 0); return Math.round(x * p) / p; }
  function cutoff(dateStr) { return dateStr + 'T23:59:59'; }
  function dateOf(ts) { return ts ? String(ts).slice(0, 10) : null; }
  function addDays(dateStr, n) {
    var d = new Date(dateStr + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
  }
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
  function weekStart(dateStr) { var d = new Date(dateStr + 'T00:00:00Z'); var wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd); return d.toISOString().slice(0, 10); }
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')); }
  E.util = { div: div, round: round, addDays: addDays, daysBetween: daysBetween, weekStart: weekStart, isDate: isDate, cutoff: cutoff, dateOf: dateOf };

  // ---------- patches (user edits) ----------
  // patch = {op:'update'|'insert'|'delete', table, id, values}
  E.applyPatches = function (raw, patches) {
    var out = { event: Object.assign({}, raw.event), owners: Object.assign({}, raw.owners || {}), readme: raw.readme, field_guide: raw.field_guide };
    TABLES.forEach(function (t) { out[t] = tbl(raw[t]); });
    var applied = 0, failed = [];
    (patches || []).forEach(function (p, i) {
      var rows = out[p.table]; var key = ID_KEY[p.table];
      if (!rows) { failed.push({ index: i, reason: 'unknown table ' + p.table }); return; }
      if (p.op === 'insert') { rows.push(Object.assign({}, p.values)); applied++; return; }
      var hit = 0;
      for (var j = rows.length - 1; j >= 0; j--) {
        if (rows[j][key] === p.id) {
          if (p.op === 'delete') rows.splice(j, 1); else Object.assign(rows[j], p.values);
          hit++;
        }
      }
      if (hit) applied++; else failed.push({ index: i, reason: 'id not found ' + p.id });
    });
    if (raw.owners_extra) Object.assign(out.owners, raw.owners_extra);
    out._patchReport = { applied: applied, failed: failed };
    return out;
  };

  // ---------- prepare: clean + index ----------
  E.prepare = function (data) {
    var m = { event: data.event, owners: Object.assign({}, data.owners || {}), readme: data.readme || [], fieldGuide: data.field_guide || [] };
    var q = { duplicates: {}, conflicts: {}, rowsIn: {}, rowsOut: {} };
    TABLES.forEach(function (t) {
      var rows = tbl(data[t]); var key = ID_KEY[t]; var seen = {}; var outRows = []; var dup = 0, conf = 0;
      q.rowsIn[t] = rows.length;
      rows.forEach(function (r) {
        var k = r[key];
        if (k == null || k === '') { outRows.push(r); return; }
        if (seen[k] !== undefined) {
          var prev = outRows[seen[k]];
          if (JSON.stringify(prev) === JSON.stringify(r)) { dup++; return; }
          conf++; outRows[seen[k]] = r; return; // conflicting copy: latest wins, reported
        }
        seen[k] = outRows.length; outRows.push(r);
      });
      q.duplicates[t] = dup; q.conflicts[t] = conf; q.rowsOut[t] = outRows.length; m[t] = outRows;
    });
    m.targets.sort(function (a, b) { return a.effective_at < b.effective_at ? -1 : 1; });
    m.campaignById = {}; m.campaigns.forEach(function (c) { m.campaignById[c.campaign_id] = c; if (c.owner_id && c.owner_name) m.owners[c.owner_id] = c.owner_name; });
    m.personById = {}; m.people.forEach(function (p) { m.personById[p.person_id] = p; });
    m.regById = {}; m.registrations.forEach(function (r) { m.regById[r.registration_id] = r; });
    m.histByReg = {};
    m.history.slice().sort(function (a, b) { return a.effective_at < b.effective_at ? -1 : a.effective_at > b.effective_at ? 1 : (a.history_id < b.history_id ? -1 : 1); })
      .forEach(function (h) { (m.histByReg[h.registration_id] = m.histByReg[h.registration_id] || []).push(h); });
    m.isExternal = function (pid) { var p = m.personById[pid]; return !!p && p.person_type === 'external'; };
    // quality report
    var types = {}; m.people.forEach(function (p) { types[p.person_type] = (types[p.person_type] || 0) + 1; });
    q.personTypes = types;
    var names = {}; m.people.forEach(function (p) { names[p.person_name] = (names[p.person_name] || 0) + 1; });
    q.sharedNames = Object.keys(names).filter(function (n) { return names[n] > 1; }).length;
    var ck = {}; m.checkins.forEach(function (c) { var k = c.result + '/' + c.verification; ck[k] = (ck[k] || 0) + 1; });
    q.checkinResults = ck;
    q.unattributedCheckins = m.checkins.filter(function (c) { return !c.campaign_id; }).length;
    q.manualCheckins = m.checkins.filter(function (c) { return c.source === 'manual'; }).length;
    var neg = m.daily.filter(function (d) { return d.marketing_spend_inr < 0; });
    q.negativeSpendRows = neg.length; q.negativeSpendSum = neg.reduce(function (s, d) { return s + d.marketing_spend_inr; }, 0);
    q.nonExternalRegistrations = m.registrations.filter(function (r) { return !m.isExternal(r.person_id); }).length;
    q.orphanCheckins = m.checkins.filter(function (c) { return !m.personById[c.person_id]; }).length;
    q.orphanRegistrations = m.registrations.filter(function (r) { return !m.personById[r.person_id]; }).length;
    var invalidNums = 0; m.daily.forEach(function (d) { ['impressions', 'clicks', 'landing_page_sessions', 'registration_starts', 'marketing_spend_inr'].forEach(function (f) { if (typeof d[f] !== 'number' || !isFinite(d[f])) invalidNums++; }); });
    q.invalidNumbers = invalidNums;
    m.quality = q;
    m.historyStart = data.event.history_start; m.historyEnd = data.event.history_end;
    m.eventStart = data.event.event_starts_at; m.eventEnd = data.event.event_ends_at;
    m.eventStartDate = dateOf(m.eventStart); m.eventEndDate = dateOf(m.eventEnd);
    return m;
  };

  E.campaignList = function (m) {
    var list = m.campaigns.map(function (c) { return { id: c.campaign_id, name: c.campaign_name, channel: c.channel, owner_id: c.owner_id, owner: c.owner_name || m.owners[c.owner_id] || null, audience: c.target_audience, objective: c.objective, planned_start: dateOf(c.planned_start_at), planned_end: dateOf(c.planned_end_at) }; });
    list.push({ id: WALKIN, name: 'Walk-in (unattributed)', channel: 'walk_in', owner: null, audience: 'People admitted without a registration or campaign', virtual: true });
    return list;
  };

  E.AUDIENCES = {
    peer: { label: 'Peer & college networks', channels: ['ambassadors', 'college_partners', 'referrals', 'community'] },
    paid: { label: 'Paid & creator reach', channels: ['paid_social', 'creators'] },
    intent: { label: 'High-intent search', channels: ['organic'] },
    onsite: { label: 'Walk-ins (on-site)', channels: ['walk_in'] }
  };
  E.audienceOf = function (channel) { for (var k in E.AUDIENCES) if (E.AUDIENCES[k].channels.indexOf(channel) >= 0) return k; return 'other'; };

  E.targetAt = function (m, cut) {
    var t = null; m.targets.forEach(function (x) { if (x.effective_at <= cut) t = x; });
    return t ? Object.assign({ inForce: true }, t) : (m.targets[0] ? Object.assign({ inForce: false }, m.targets[0]) : null);
  };

  // ---------- core snapshot ----------
  // opts: {asOf:'YYYY-MM-DD', start:'YYYY-MM-DD'|null, campaigns:[ids]|null, settings}
  E.snapshot = function (m, opts) {
    opts = opts || {};
    var S = Object.assign({}, E.DEFAULT_SETTINGS, opts.settings || {});
    var asOf = opts.asOf || m.historyEnd; if (!isDate(asOf)) throw new Error('Invalid asOf date: ' + asOf);
    var start = opts.start && isDate(opts.start) ? opts.start : null;
    if (start && start > asOf) start = asOf;
    var cut = cutoff(asOf), startCut = start ? start + 'T00:00:00' : null;
    var filt = opts.campaigns && opts.campaigns.length ? new Set(opts.campaigns) : null;
    var inF = function (cid) { return !filt || filt.has(cid || WALKIN); };
    var camps = {}; var order = [];
    E.campaignList(m).forEach(function (c) {
      if (!inF(c.id)) return;
      order.push(c.id);
      camps[c.id] = Object.assign({}, c, { impressions: 0, clicks: 0, reach: 0, lps: 0, regStarts: 0, spend: 0, spendPeriod: 0,
        identified: 0, identifiedPeriod: 0, registered: 0, registeredPeriod: 0, confirmed: 0, cancelled: 0, waitlisted: 0, interested: 0,
        attended: 0, attendedRegistered: 0, attendedPeriod: 0, day: {}, optouts: 0, brochure: 0, questions: 0, emailSent: 0, emailOpened: 0, emailClicked: 0,
        gateLost: 0, activeDays: 0, lastActivity: null });
    });
    var C = function (cid) { return camps[cid || WALKIN]; };
    // daily marketing (anonymous counts + spend)
    m.daily.forEach(function (d) {
      if (d.activity_date > asOf) return; var c = C(d.campaign_id); if (!c) return;
      c.impressions += d.impressions || 0; c.clicks += d.clicks || 0; c.reach += d.reported_reach || 0; c.lps += d.landing_page_sessions || 0;
      c.regStarts += d.registration_starts || 0; c.spend += d.marketing_spend_inr || 0;
      if ((d.impressions || 0) > 0 || (d.marketing_spend_inr || 0) > 0) { c.activeDays++; if (!c.lastActivity || d.activity_date > c.lastActivity) c.lastActivity = d.activity_date; }
      if (start && d.activity_date >= start) c.spendPeriod += d.marketing_spend_inr || 0;
    });
    // identified external people (first-touch campaign)
    m.people.forEach(function (p) {
      if (p.person_type !== 'external' || !p.first_seen_at || p.first_seen_at > cut) return;
      var c = C(p.first_campaign_id); if (!c) return; c.identified++; if (startCut && p.first_seen_at >= startCut) c.identifiedPeriod++;
    });
    // registrations + status as of cutoff
    var regPersonSeen = {}; var regStatus = {}; var regCampaign = {};
    m.registrations.forEach(function (r) {
      if (!r.registered_at || r.registered_at > cut || !m.isExternal(r.person_id)) return;
      var c = C(r.campaign_id); if (!c) return;
      var st = 'interested'; var hs = m.histByReg[r.registration_id] || [];
      for (var i = 0; i < hs.length; i++) { if (hs[i].effective_at <= cut) st = hs[i].status; else break; }
      regStatus[r.registration_id] = st; regCampaign[r.registration_id] = r.campaign_id || WALKIN;
      if (regPersonSeen[r.person_id]) return; regPersonSeen[r.person_id] = r.registration_id;
      c.registered++; if (startCut && r.registered_at >= startCut) c.registeredPeriod++;
      if (st === 'confirmed') c.confirmed++; else if (st === 'cancelled') c.cancelled++; else if (st === 'waitlisted') c.waitlisted++; else c.interested++;
    });
    // attendance: external + admitted + verified, distinct person
    var att = {}; var attFirst = {}; var problem = {};
    m.checkins.forEach(function (k) {
      if (!k.occurred_at || k.occurred_at > cut || !m.isExternal(k.person_id)) return;
      if (k.result === 'admitted' && k.verification === 'verified') {
        var day = dateOf(k.occurred_at);
        if (!att[k.person_id]) { att[k.person_id] = {}; attFirst[k.person_id] = k; }
        else if (k.occurred_at < attFirst[k.person_id].occurred_at) attFirst[k.person_id] = k;
        att[k.person_id][day] = true;
      } else { problem[k.person_id] = k; }
    });
    function attribution(k) {
      var reg = k.registration_id && m.regById[k.registration_id];
      if (reg) return reg.campaign_id || WALKIN;
      var pr = regPersonSeen[k.person_id] && m.regById[regPersonSeen[k.person_id]];
      if (pr) return pr.campaign_id || WALKIN;
      return k.campaign_id || WALKIN;
    }
    var dayTotals = {}; var both = 0;
    Object.keys(att).forEach(function (pid) {
      var k = attFirst[pid]; var c = C(attribution(k)); if (!c) return;
      c.attended++; if (k.registration_id || regPersonSeen[pid]) c.attendedRegistered++;
      if (startCut && k.occurred_at >= startCut) c.attendedPeriod++;
      var days = Object.keys(att[pid]); if (days.length > 1) both++;
      days.forEach(function (d) { c.day[d] = (c.day[d] || 0) + 1; dayTotals[d] = (dayTotals[d] || 0) + 1; });
    });
    var gateLostTotal = 0;
    Object.keys(problem).forEach(function (pid) { if (att[pid]) return; var c = C(attribution(problem[pid])); if (!c) return; c.gateLost++; gateLostTotal++; });
    // identified interactions (distinct people per event type per campaign context)
    var seenI = {};
    m.interactions.forEach(function (it) {
      if (!it.occurred_at || it.occurred_at > cut) return; var c = C(it.campaign_id); if (!c) return;
      var key = it.event_type + '|' + it.person_id + '|' + (it.campaign_id || ''); if (seenI[key]) return; seenI[key] = 1;
      if (it.event_type === 'opted_out') c.optouts++; else if (it.event_type === 'brochure_download') c.brochure++;
      else if (it.event_type === 'event_question_submitted') c.questions++; else if (it.event_type === 'nurture_email_sent') c.emailSent++;
      else if (it.event_type === 'nurture_email_opened') c.emailOpened++; else if (it.event_type === 'nurture_email_clicked') c.emailClicked++;
    });
    // derived metrics
    var eventStarted = cut >= m.eventStart; var eventOver = cut >= m.eventEnd;
    var list = order.map(function (id) { return derive(camps[id], eventStarted); });
    var tot = derive(list.reduce(function (a, c) {
      ['impressions', 'clicks', 'reach', 'lps', 'regStarts', 'spend', 'spendPeriod', 'identified', 'identifiedPeriod', 'registered', 'registeredPeriod', 'confirmed', 'cancelled', 'waitlisted', 'interested', 'attended', 'attendedRegistered', 'attendedPeriod', 'optouts', 'brochure', 'questions', 'emailSent', 'emailOpened', 'emailClicked', 'gateLost'].forEach(function (f) { a[f] += c[f]; });
      return a;
    }, { id: 'ALL', name: 'All channels', impressions: 0, clicks: 0, reach: 0, lps: 0, regStarts: 0, spend: 0, spendPeriod: 0, identified: 0, identifiedPeriod: 0, registered: 0, registeredPeriod: 0, confirmed: 0, cancelled: 0, waitlisted: 0, interested: 0, attended: 0, attendedRegistered: 0, attendedPeriod: 0, optouts: 0, brochure: 0, questions: 0, emailSent: 0, emailOpened: 0, emailClicked: 0, gateLost: 0, day: dayTotals }), eventStarted);
    tot.walkins = tot.attended - tot.attendedRegistered;
    tot.bothDays = both;
    var target = E.targetAt(m, cut);
    var snap = { asOf: asOf, start: start, cut: cut, filtered: !!filt, campaignsFilter: filt ? Array.from(filt) : null, eventStarted: eventStarted, eventOver: eventOver,
      daysToEvent: daysBetween(asOf, m.eventStartDate), campaigns: list, total: tot, target: target, settings: S,
      beforeData: asOf < m.historyStart };
    snap.vsTarget = target ? {
      identified: div(tot.identified, target.identified_external_people_goal), registered: div(tot.registered, target.registration_goal),
      attended: div(tot.attended, target.unique_external_visitors_goal), spend: div(tot.spend, target.marketing_budget_inr),
      comparable: !filt
    } : null;
    snap.projection = E.project(m, snap, S);
    snap.funnel = E.funnel(snap);
    return snap;
  };

  function derive(c, eventStarted) {
    c.ctr = div(c.clicks, c.impressions); c.cpc = div(c.spend, c.clicks); c.cpm = div(c.spend * 1000, c.impressions);
    c.clickToLead = div(c.identified, c.clicks); c.leadToReg = div(c.registered, c.identified);
    c.cpl = div(c.spend, c.identified); c.cpr = div(c.spend, c.registered);
    c.confirmedRate = div(c.confirmed, c.registered);
    c.showRate = eventStarted ? div(c.attendedRegistered, c.registered) : null;
    c.confToAttend = eventStarted ? div(c.attendedRegistered, c.confirmed) : null;
    c.cpa = eventStarted ? div(c.spend, c.attended) : null;
    c.optoutRate = div(c.optouts, c.identified);
    return c;
  }

  // ---------- projection (uses only data at or before the cutoff) ----------
  E.project = function (m, snap, S) {
    var t = snap.total; var asOf = snap.asOf;
    if (snap.eventOver) return { method: 'actual', expected: t.attended, low: t.attended, high: t.attended, note: 'Event is over: projection equals the verified actual.', assumptions: [] };
    if (snap.eventStarted) {
      var remaining = 0; snap.campaigns.forEach(function (c) { remaining += Math.max(0, c.confirmed - c.attendedRegistered); });
      var add = remaining * S.day2RemainingShow; var e = t.attended + add;
      return { method: 'mid-event', expected: Math.round(e), low: Math.round(t.attended + add * 0.7), high: Math.round(t.attended + add * 1.3),
        note: 'Admitted so far + confirmed registrants not yet admitted x ' + S.day2RemainingShow + ' (assumption).',
        assumptions: ['day2RemainingShow = ' + S.day2RemainingShow] };
    }
    if (snap.beforeData) return { method: 'none', expected: null, note: 'Selected date is before the first record (' + m.historyStart + ').', assumptions: [] };
    var daysLeft = Math.max(0, daysBetween(asOf, m.eventStartDate) - 0);
    var winStart = addDays(asOf, -(S.runRateDays - 1)); var winStartTs = winStart + 'T00:00:00', cut = snap.cut;
    var rate = {}; var filt = snap.campaignsFilter ? new Set(snap.campaignsFilter) : null;
    m.registrations.forEach(function (r) {
      if (!m.isExternal(r.person_id) || r.registered_at > cut || r.registered_at < winStartTs) return;
      var cid = r.campaign_id || WALKIN; if (filt && !filt.has(cid)) return; rate[cid] = (rate[cid] || 0) + 1;
    });
    var regs = 0, expAtt = 0, rows = [];
    snap.campaigns.forEach(function (c) {
      if (c.id === WALKIN) return;
      var perDay = (rate[c.id] || 0) / S.runRateDays; var addRegs = perDay * daysLeft; var projRegs = c.registered + addRegs;
      var conf = c.confirmedRate == null ? 0.89 : c.confirmedRate;
      var a = projRegs * conf * S.confirmedShowRate; regs += projRegs; expAtt += a;
      rows.push({ id: c.id, name: c.name, currentRegs: c.registered, perDay: round(perDay, 2), projectedRegs: Math.round(projRegs), confirmedRate: round(conf, 3), expectedAttendees: Math.round(a) });
    });
    var walk = expAtt * S.walkinShare; var total = expAtt + walk;
    return { method: 'run-rate', expected: Math.round(total), low: Math.round(total * 0.85), high: Math.round(total * 1.15), projectedRegistrations: Math.round(regs),
      daysLeft: daysLeft, byCampaign: rows, walkins: Math.round(walk),
      note: 'Registrations extrapolated at the last ' + S.runRateDays + '-day run-rate to event start, x current confirmed share x ' + S.confirmedShowRate + ' show rate, + ' + Math.round(S.walkinShare * 100) + '% walk-ins.',
      assumptions: ['confirmedShowRate = ' + S.confirmedShowRate + ' (benchmark: ~24% no-show at large free events)', 'walkinShare = ' + S.walkinShare, 'run-rate window = ' + S.runRateDays + ' days'] };
  };

  // ---------- funnel ----------
  E.funnel = function (snap) {
    var t = snap.total;
    var st = [
      { key: 'impressions', label: 'Impressions', value: t.impressions, kind: 'anonymous' },
      { key: 'clicks', label: 'Clicks', value: t.clicks, kind: 'anonymous' },
      { key: 'identified', label: 'Identified (interest)', value: t.identified - (snap.filtered ? 0 : 0), kind: 'person' },
      { key: 'registered', label: 'Registered', value: t.registered, kind: 'person' },
      { key: 'confirmed', label: 'Confirmed', value: t.confirmed, kind: 'person' },
      { key: 'attended', label: 'Attended (verified)', value: t.attended, kind: 'person' }
    ];
    for (var i = 1; i < st.length; i++) st[i].conv = div(st[i].value, st[i - 1].value);
    // attended includes walk-ins who never registered; registered-only show rate kept separately
    return { stages: st, registeredShowRate: t.showRate, walkins: t.walkins };
  };

  // ---------- time series ----------
  E.series = function (m, opts) {
    var asOf = opts.asOf || m.historyEnd; var cut = cutoff(asOf);
    var from = opts.start && isDate(opts.start) ? opts.start : m.historyStart;
    var filt = opts.campaigns && opts.campaigns.length ? new Set(opts.campaigns) : null; var inF = function (c) { return !filt || filt.has(c || WALKIN); };
    var b = {}; var dates = []; for (var d = m.historyStart; d <= asOf && d <= m.historyEnd; d = addDays(d, 1)) { dates.push(d); b[d] = { date: d, identified: 0, registered: 0, spend: 0, attended: 0, attendedReg: 0, clicks: 0, impressions: 0 }; }
    m.daily.forEach(function (x) { if (b[x.activity_date] && inF(x.campaign_id)) { b[x.activity_date].spend += x.marketing_spend_inr || 0; b[x.activity_date].clicks += x.clicks || 0; b[x.activity_date].impressions += x.impressions || 0; } });
    m.people.forEach(function (p) { if (p.person_type === 'external' && p.first_seen_at <= cut && inF(p.first_campaign_id)) { var k = dateOf(p.first_seen_at); if (b[k]) b[k].identified++; } });
    var seen = {}; m.registrations.forEach(function (r) { if (m.isExternal(r.person_id) && r.registered_at <= cut && inF(r.campaign_id) && !seen[r.person_id]) { seen[r.person_id] = 1; var k = dateOf(r.registered_at); if (b[k]) b[k].registered++; } });
    var att = {}; m.checkins.forEach(function (k) {
      if (k.result !== 'admitted' || k.verification !== 'verified' || !m.isExternal(k.person_id) || k.occurred_at > cut) return;
      var reg = k.registration_id && m.regById[k.registration_id]; var cid = reg ? reg.campaign_id : k.campaign_id; if (!inF(cid)) return;
      if (!att[k.person_id] || k.occurred_at < att[k.person_id]) att[k.person_id] = k.occurred_at;
    });
    Object.keys(att).forEach(function (pid) { var k = dateOf(att[pid]); if (b[k]) { b[k].attended++; if (seen[pid]) b[k].attendedReg++; } });
    var cum = { identified: 0, registered: 0, spend: 0, attended: 0, clicks: 0, attendedReg: 0 };
    var rows = dates.map(function (d) { var r = b[d]; ['identified', 'registered', 'spend', 'attended', 'clicks', 'attendedReg'].forEach(function (f) { cum[f] += r[f]; r['cum_' + f] = cum[f]; }); r.cumLeadToReg = div(r.cum_registered, r.cum_identified); r.cumClickToLead = div(r.cum_identified, r.cum_clicks); r.cumShow = r.cum_attendedReg ? div(r.cum_attendedReg, r.cum_registered) : null; return r; });
    return rows.filter(function (r) { return r.date >= from; });
  };

  E.weekly = function (rows) {
    var w = {}; var order = [];
    rows.forEach(function (r) { var k = weekStart(r.date); if (!w[k]) { w[k] = { week: k, identified: 0, registered: 0, spend: 0, attended: 0, clicks: 0 }; order.push(k); } ['identified', 'registered', 'spend', 'attended', 'clicks'].forEach(function (f) { w[k][f] += r[f]; }); });
    return order.map(function (k) { var x = w[k]; x.leadToReg = div(x.registered, x.identified); x.clickToLead = div(x.identified, x.clicks); return x; });
  };

  // ---------- elasticity: weekly within-campaign log-log of registrations on spend ----------
  E.elasticity = function (m, asOf) {
    var cut = cutoff(asOf || m.historyEnd); var s = {}, r = {};
    m.daily.forEach(function (d) { if (d.activity_date > (asOf || m.historyEnd)) return; var k = d.campaign_id + '|' + weekStart(d.activity_date); s[k] = (s[k] || 0) + (d.marketing_spend_inr || 0); });
    var seen = {};
    m.registrations.forEach(function (x) { if (!m.isExternal(x.person_id) || x.registered_at > cut || seen[x.person_id]) return; seen[x.person_id] = 1; var k = x.campaign_id + '|' + weekStart(dateOf(x.registered_at)); r[k] = (r[k] || 0) + 1; });
    var by = {};
    Object.keys(s).forEach(function (k) { if (s[k] > 0 && r[k] > 0) { var c = k.split('|')[0]; (by[c] = by[c] || []).push([Math.log(s[k]), Math.log(r[k])]); } });
    var num = 0, den = 0, n = 0;
    Object.keys(by).forEach(function (c) { var pts = by[c]; var mx = pts.reduce(function (a, p) { return a + p[0]; }, 0) / pts.length, my = pts.reduce(function (a, p) { return a + p[1]; }, 0) / pts.length; pts.forEach(function (p) { num += (p[0] - mx) * (p[1] - my); den += (p[0] - mx) * (p[0] - mx); n++; }); });
    var b = div(num, den);
    return { value: b == null ? null : round(b, 3), n: n, method: 'Weekly within-campaign log-log regression of registrations on net spend (weeks with spend>0 and registrations>0).' };
  };

  // ---------- engagement vs attendance (post-event only) ----------
  E.engagementEffects = function (m, snap) {
    if (!snap.eventStarted) return null;
    var cut = snap.cut; var types = ['brochure_download', 'event_question_submitted', 'nurture_email_sent', 'nurture_email_opened', 'nurture_email_clicked', 'opted_out'];
    var has = {}; types.forEach(function (t) { has[t] = {}; });
    m.interactions.forEach(function (it) { if (it.occurred_at <= cut && has[it.event_type]) has[it.event_type][it.person_id] = 1; });
    var att = {}; m.checkins.forEach(function (k) { if (k.result === 'admitted' && k.verification === 'verified' && k.occurred_at <= cut) att[k.person_id] = 1; });
    var filt = snap.campaignsFilter ? new Set(snap.campaignsFilter) : null; var regs = []; var seen = {};
    m.registrations.forEach(function (r) { if (!m.isExternal(r.person_id) || r.registered_at > cut || seen[r.person_id]) return; if (filt && !filt.has(r.campaign_id || WALKIN)) return; seen[r.person_id] = 1; regs.push(r); });
    return types.map(function (t) {
      var w = regs.filter(function (r) { return has[t][r.person_id]; }); var wo = regs.filter(function (r) { return !has[t][r.person_id]; });
      var a = div(w.filter(function (r) { return att[r.person_id]; }).length, w.length), b = div(wo.filter(function (r) { return att[r.person_id]; }).length, wo.length);
      return { type: t, withN: w.length, withoutN: wo.length, attendWith: round(a, 4), attendWithout: round(b, 4), diffPts: (a == null || b == null) ? null : round((a - b) * 100, 1) };
    });
  };

  // ---------- registration timing vs attendance ----------
  E.timingEffect = function (m, snap) {
    if (!snap.eventStarted) return null;
    var att = {}; m.checkins.forEach(function (k) { if (k.result === 'admitted' && k.verification === 'verified' && k.occurred_at <= snap.cut) att[k.person_id] = 1; });
    var b = {}; var seen = {};
    m.registrations.forEach(function (r) { if (!m.isExternal(r.person_id) || r.registered_at > snap.cut || seen[r.person_id]) return; seen[r.person_id] = 1; var w = Math.floor(daysBetween(dateOf(r.registered_at), m.eventStartDate) / 7); var k = w >= 6 ? '6+ weeks out' : w >= 4 ? '4-5 weeks out' : w >= 2 ? '2-3 weeks out' : '0-1 weeks out'; b[k] = b[k] || { bucket: k, n: 0, att: 0 }; b[k].n++; if (att[r.person_id]) b[k].att++; });
    return ['6+ weeks out', '4-5 weeks out', '2-3 weeks out', '0-1 weeks out'].filter(function (k) { return b[k]; }).map(function (k) { return { bucket: k, registrations: b[k].n, showRate: round(b[k].att / b[k].n, 4) }; });
  };

  // ---------- diagnose ----------
  E.diagnose = function (m, snap, opts) {
    var real = snap.campaigns.filter(function (c) { return c.id !== WALKIN; });
    var post = snap.eventStarted; var t = snap.total;
    var effKey = post ? 'cpa' : 'cpr';
    var withData = real.filter(function (c) { return c[effKey] != null && c.spend > 0; });
    var ranked = withData.slice().sort(function (a, b) { return a[effKey] - b[effKey]; });
    var stages = post ? [['ctr', 'CTR (click / impression)'], ['clickToLead', 'Click → identified'], ['leadToReg', 'Identified → registered'], ['confirmedRate', 'Registered → confirmed'], ['confToAttend', 'Confirmed → attended']]
      : [['ctr', 'CTR (click / impression)'], ['clickToLead', 'Click → identified'], ['leadToReg', 'Identified → registered'], ['confirmedRate', 'Registered → confirmed']];
    var bottlenecks = real.filter(function (c) { return c.registered > 0 || c.clicks > 0; }).map(function (c) {
      var worst = null; stages.forEach(function (s) { var v = c[s[0]], b = t[s[0]]; if (v == null || b == null || b === 0) return; var gap = v / b - 1; if (!worst || gap < worst.gap) worst = { stage: s[1], key: s[0], value: v, blended: b, gap: gap }; });
      if (worst && worst.gap > -0.02) worst = null; // no stage meaningfully below blended
      return { id: c.id, name: c.name, owner: c.owner, bottleneck: worst };
    });
    // overall biggest leak among person-level stages
    var leaks = [['Identified → registered', t.identified - t.registered - (t.walkins || 0), div(t.registered, t.identified - (t.walkins || 0))]];
    if (post) leaks.push(['Registered → attended', t.registered - t.attendedRegistered, t.showRate, 'of which ' + (t.confirmed - t.attendedRegistered) + ' were confirmed no-shows']);
    else leaks.push(['Registered → confirmed', t.registered - t.confirmed, t.confirmedRate]);
    leaks.sort(function (a, b) { return b[1] - a[1]; });
    // drivers: period vs previous period of equal length (new registrations by campaign)
    var drivers = null;
    if (snap.start) {
      var len = daysBetween(snap.start, snap.asOf) + 1; var prevEnd = addDays(snap.start, -1), prevStart = addDays(snap.start, -len);
      var cur = {}, prev = {}; var seen = {};
      m.registrations.slice().sort(function (a, b) { return a.registered_at < b.registered_at ? -1 : 1; }).forEach(function (r) {
        if (!m.isExternal(r.person_id) || seen[r.person_id]) return; seen[r.person_id] = 1; var d = dateOf(r.registered_at); var cid = r.campaign_id || WALKIN;
        if (snap.campaignsFilter && snap.campaignsFilter.indexOf(cid) < 0) return;
        if (d >= snap.start && d <= snap.asOf) cur[cid] = (cur[cid] || 0) + 1; else if (d >= prevStart && d <= prevEnd) prev[cid] = (prev[cid] || 0) + 1;
      });
      var ids = Array.from(new Set(Object.keys(cur).concat(Object.keys(prev))));
      var rows = ids.map(function (id) { var c = m.campaignById[id]; return { id: id, name: c ? c.campaign_name : 'Walk-in', current: cur[id] || 0, previous: prev[id] || 0, change: (cur[id] || 0) - (prev[id] || 0) }; }).sort(function (a, b) { return Math.abs(b.change) - Math.abs(a.change); });
      var tc = rows.reduce(function (s, r) { return s + r.current; }, 0), tp = rows.reduce(function (s, r) { return s + r.previous; }, 0);
      drivers = { period: [snap.start, snap.asOf], previous: [prevStart, prevEnd], totalCurrent: tc, totalPrevious: tp, change: tc - tp, rows: rows };
    }
    var gate = real.filter(function (c) { return c.gateLost > 0; }).map(function (c) { return { id: c.id, name: c.name, people: c.gateLost }; });
    return { efficiencyMetric: effKey, efficiencyLabel: post ? 'cost per verified attendee' : 'cost per registration', best: ranked.slice(0, 2), worst: ranked.slice(-2).reverse(), ranked: ranked, bottlenecks: bottlenecks, biggestLeak: { stage: leaks[0][0], people: leaks[0][1], rate: leaks[0][2], note: leaks[0][3] || null }, leaks: leaks.map(function (l) { return { stage: l[0], people: l[1], rate: l[2], note: l[3] || null }; }), drivers: drivers, gateLost: gate,
      engagement: E.engagementEffects(m, snap), timing: E.timingEffect(m, snap) };
  };

  // ---------- decide: scale / change / stop ----------
  E.recommend = function (m, snap) {
    var S = snap.settings; var t = snap.total; var post = snap.eventStarted;
    var expAtt = function (c) { return post ? c.attended : c.registered * (c.confirmedRate == null ? 0 : c.confirmedRate) * S.confirmedShowRate; };
    var showOf = function (c) { return post ? c.showRate : c.confirmedRate; };
    var real = snap.campaigns.filter(function (c) { return c.id !== WALKIN; });
    var tSpend = real.reduce(function (s, c) { return s + c.spend; }, 0), tAtt = real.reduce(function (s, c) { return s + expAtt(c); }, 0);
    var blended = div(tSpend, tAtt); var bShow = post ? div(real.reduce(function (s, c) { return s + c.attendedRegistered; }, 0), real.reduce(function (s, c) { return s + c.registered; }, 0)) : t.confirmedRate;
    var metricName = post ? 'cost per verified attendee' : 'cost per projected attendee';
    var out = real.map(function (c) {
      var a = expAtt(c); var cost = div(c.spend, a); var show = showOf(c); var reasons = []; var action = 'Maintain'; var verb = '';
      if (!c.registered && !c.identified) return { id: c.id, name: c.name, owner: c.owner, owner_id: c.owner_id, action: 'Insufficient data', reasons: ['No identified people or registrations yet at ' + snap.asOf + '.'], metrics: {} };
      if (c.spend <= 0 && a > 0) { action = 'Scale'; reasons.push('Delivers ' + Math.round(a) + ' ' + (post ? 'attendees' : 'projected attendees') + ' with no net spend.'); }
      else if (cost != null && blended != null) {
        var ratio = cost / blended;
        if (ratio >= S.stopCostRatio || (c.optoutRate != null && c.optoutRate >= S.stopOptoutRate)) { action = 'Stop'; }
        else if (ratio <= S.scaleCostRatio && show != null && bShow != null && show >= bShow) { action = 'Scale'; }
        else if (ratio > S.changeCostRatio || (show != null && bShow != null && show < bShow - S.showGapPts)) { action = 'Change'; }
        reasons.push(metricName + ' ₹' + Math.round(cost) + ' vs campaign-blended ₹' + Math.round(blended) + ' (' + round(ratio, 2) + 'x).');
      }
      if (show != null && bShow != null) reasons.push((post ? 'Show rate ' : 'Confirmed share ') + pct(show) + ' vs blended ' + pct(bShow) + '.');
      if (c.optoutRate != null) reasons.push('Opt-out rate ' + pct(c.optoutRate) + ' (' + c.optouts + ' of ' + c.identified + ' identified).');
      if (c.gateLost) reasons.push(c.gateLost + ' confirmed registrants had a denied/pending check-in and were never admitted.');
      var suggestion = action === 'Scale' ? 'Increase budget / effort on ' + c.name + ' and track ' + metricName + ' weekly.'
        : action === 'Stop' ? 'Pause broad spend on ' + c.name + '; keep only retargeting of engaged leads or pay per verified attendee.'
          : action === 'Change' ? 'Change targeting/creative or follow-up for ' + c.name + ' to lift show rate before adding budget.'
            : 'Keep ' + c.name + ' at current level.';
      if (c.gateLost && action !== 'Stop') suggestion += ' Fix gate verification for its registrants.';
      return { id: c.id, name: c.name, owner: c.owner, owner_id: c.owner_id, action: action, reasons: reasons, suggestion: suggestion,
        metrics: { spend: c.spend, expectedAttendees: Math.round(a), costPerAttendee: cost == null ? null : Math.round(cost), showRate: show == null ? null : round(show, 4), optoutRate: c.optoutRate == null ? null : round(c.optoutRate, 4) } };
    });
    var rank = { Scale: 0, Change: 1, Stop: 2, Maintain: 3, 'Insufficient data': 4 };
    out.sort(function (a, b) { return rank[a.action] - rank[b.action] || ((a.metrics.costPerAttendee || 1e9) - (b.metrics.costPerAttendee || 1e9)); });
    return { blendedCost: blended == null ? null : Math.round(blended), blendedShow: bShow == null ? null : round(bShow, 4), metric: metricName, rules: {
      scale: 'cost ≤ ' + S.scaleCostRatio + 'x blended AND show ≥ blended', change: 'cost > ' + S.changeCostRatio + 'x blended OR show more than ' + Math.round(S.showGapPts * 100) + ' pts below blended',
      stop: 'cost ≥ ' + S.stopCostRatio + 'x blended OR opt-out ≥ ' + Math.round(S.stopOptoutRate * 100) + '%' }, items: out };
  };
  function pct(x) { return x == null ? '–' : (Math.round(x * 1000) / 10) + '%'; }
  E.pct = pct;

  // ---------- scenario planner (2027 plan) ----------
  // inputs: {spend:{cid:inr}, elasticity, showLift, cap, retargetLift:bool, walkins, day2, gate, growth, crmRate}
  E.scenario = function (m, snap, inputs) {
    var post = snap.eventStarted; var el = inputs.elasticity == null ? E.DEFAULT_SETTINGS.elasticityFallback : inputs.elasticity;
    var eng = E.paidRetargetLift(m, snap);
    var rows = [], totReg = 0, totAtt = 0, totIdent = 0, totSpend = 0;
    snap.campaigns.forEach(function (c) {
      if (c.id === WALKIN || c.registered <= 0 || c.spend <= 0) return;
      var sp = inputs.spend && inputs.spend[c.id] != null ? Number(inputs.spend[c.id]) : c.spend; if (!(sp >= 0)) sp = 0;
      var v = Math.pow(sp / c.spend, el) * (1 + (inputs.growth || 0));
      var base = post ? c.showRate : (c.confirmedRate || 0) * snap.settings.confirmedShowRate;
      var lift = (inputs.retargetLift && sp < c.spend && eng[c.id] > 0) ? eng[c.id] : 0;
      var sr = Math.min((base || 0) + lift + (inputs.showLift || 0), inputs.cap || 0.92);
      var reg = c.registered * v, ident = c.identified * v, att = reg * sr;
      rows.push({ id: c.id, name: c.name, spend2025: c.spend, spend: sp, identified: Math.round(ident), registered: Math.round(reg), showRate: round(sr, 4), attendees: Math.round(att), costPerAttendee: att > 0 ? Math.round(sp / att) : null, liftApplied: round(lift, 4) });
      totReg += reg; totAtt += att; totIdent += ident; totSpend += sp;
    });
    var crmPool = Math.max(0, (totIdent - totReg) * (1 - (snap.total.identified ? Math.min(1, snap.total.optouts / Math.max(1, snap.total.identified - snap.total.registered)) : 0)));
    var crmRegs = crmPool * (inputs.crmRate || 0); var crmAtt = crmRegs * div(totAtt, totReg || 1);
    var walk = inputs.walkins == null ? snap.total.walkins : inputs.walkins;
    var total = totAtt + crmAtt + walk + (inputs.day2 || 0) + (inputs.gate || 0);
    var other = inputs.otherSpend || 0;
    return { rows: rows, registered: Math.round(totReg + crmRegs), registeredAttendees: Math.round(totAtt + crmAtt + (inputs.gate || 0)), crm: { pool: Math.round(crmPool), registrations: Math.round(crmRegs), attendees: Math.round(crmAtt) },
      walkins: walk, day2: inputs.day2 || 0, gate: inputs.gate || 0, total: Math.round(total), spend: totSpend + other, costPerAttendee: total > 0 ? Math.round((totSpend + other) / total) : null, elasticity: el, retargetLifts: eng };
  };

  // within-campaign attendance lift of brochure downloaders (used for retargeting engaged leads)
  E.paidRetargetLift = function (m, snap) {
    var out = {}; if (!snap.eventStarted) return out;
    var bro = {}; m.interactions.forEach(function (i) { if (i.event_type === 'brochure_download' && i.occurred_at <= snap.cut) bro[i.person_id] = 1; });
    var att = {}; m.checkins.forEach(function (k) { if (k.result === 'admitted' && k.verification === 'verified' && k.occurred_at <= snap.cut) att[k.person_id] = 1; });
    var g = {}; var seen = {};
    m.registrations.forEach(function (r) { if (!m.isExternal(r.person_id) || r.registered_at > snap.cut || seen[r.person_id]) return; seen[r.person_id] = 1; var c = r.campaign_id; var ch = m.campaignById[c] ? m.campaignById[c].channel : ''; if (ch !== 'paid_social' && ch !== 'creators') return; g[c] = g[c] || { y: 0, ya: 0, n: 0, na: 0 }; if (bro[r.person_id]) { g[c].y++; if (att[r.person_id]) g[c].ya++; } else { g[c].n++; if (att[r.person_id]) g[c].na++; } });
    Object.keys(g).forEach(function (c) { var a = div(g[c].ya, g[c].y), b = div(g[c].na, g[c].n); out[c] = (a == null || b == null) ? 0 : Math.max(0, round(a - b, 4)); });
    return out;
  };

  // ---------- tasks analytics ----------
  E.taskStats = function (tasks, today) {
    var s = { total: 0, open: 0, done: 0, overdue: 0, byCampaign: {}, byOwner: {}, aiCreated: 0 };
    (tasks || []).forEach(function (t) {
      s.total++; var done = t.status === 'Done'; if (done) s.done++; else s.open++;
      var od = !done && t.due && today && t.due < today; if (od) s.overdue++;
      if (t.source === 'ai') s.aiCreated++;
      var k = t.campaign_id || 'none'; s.byCampaign[k] = s.byCampaign[k] || { open: 0, overdue: 0, done: 0 }; s.byCampaign[k][done ? 'done' : 'open']++; if (od) s.byCampaign[k].overdue++;
      var o = t.owner || 'Unassigned'; s.byOwner[o] = s.byOwner[o] || { open: 0, overdue: 0 }; if (!done) s.byOwner[o].open++; if (od) s.byOwner[o].overdue++;
    });
    return s;
  };

  // ---------- safe calculator ----------
  E.calculate = function (expr) {
    if (typeof expr !== 'string' || !/^[0-9+\-*/().,%\s]+$/.test(expr)) throw new Error('Only numbers and + - * / ( ) % are allowed.');
    var s = expr.replace(/,/g, '').replace(/(\d+(\.\d+)?)%/g, '($1/100)');
    var pos = 0;
    function peek() { while (s[pos] === ' ') pos++; return s[pos]; }
    function num() { peek(); var m2 = /^\d+(\.\d+)?/.exec(s.slice(pos)); if (!m2) throw new Error('Bad number at ' + pos); pos += m2[0].length; return parseFloat(m2[0]); }
    function factor() { var c = peek(); if (c === '(') { pos++; var v = expr2(); if (peek() !== ')') throw new Error('Missing )'); pos++; return v; } if (c === '-') { pos++; return -factor(); } if (c === '+') { pos++; return factor(); } return num(); }
    function term() { var v = factor(); for (;;) { var c = peek(); if (c === '*') { pos++; v *= factor(); } else if (c === '/') { pos++; var d = factor(); if (d === 0) throw new Error('Division by zero'); v /= d; } else return v; } }
    function expr2() { var v = term(); for (;;) { var c = peek(); if (c === '+') { pos++; v += term(); } else if (c === '-') { pos++; v -= term(); } else return v; } }
    var v = expr2(); if (peek() !== undefined) throw new Error('Unexpected input at ' + pos); return v;
  };

  // ---------- data availability (for honest "can't answer") ----------
  E.DATA_AVAILABLE = ['campaign daily impressions, clicks, platform reach, landing sessions, form starts, net spend', 'identified people (first-touch campaign, first seen date, person type)', 'identified engagement events (page visit, brochure download, registration start, event question, nurture email sent/opened/clicked, opt-out)', 'registrations and status history (interested, confirmed, cancelled, waitlisted)', 'event check-ins (admitted/denied/pending, verified/unverified, scanner/manual)', 'dated targets and approved marketing budget', 'tasks, campaign status and planned budgets created in this app'];
  E.DATA_NOT_AVAILABLE = ['demographics (age, gender, year of study, college name, city/area)', 'reasons why people did or did not attend', 'ticket revenue, prices, sponsorship', 'venue capacity, layout, queue times', 'creative/ad-level performance, sentiment, competitor events', 'unique people across days in platform reach (reach cannot be summed into people)', 'any 2026/2027 actuals (only the 2025 edition is recorded)'];

  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.CFEngine = E;
})(typeof window !== 'undefined' ? window : globalThis);
