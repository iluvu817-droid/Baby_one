/* =========================================================
   띠아네 육아기록 — app.js
   아이별 원터치 기록 · 그래프 · 노션 연동
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- constants ---------------- */
  var STORE = 'baby_one.v1';

  var CHILD = {
    atti:    { id: 'atti',    name: '아띠',   emoji: '👶', color: '#F4A6B8' },
    ddiyong: { id: 'ddiyong', name: '띠용이', emoji: '👧', color: '#F5C842' }
  };

  /* 아이별 화면 구성 — 육아전환(유아 모드)에 따라 바뀝니다 */
  var MODE = {
    baby: {
      main: ['nap', 'night', 'wake', 'feed', 'meal'],
      smalls: ['temp', 'fever', 'probiotic', 'diaper'],
      summary: ['sleep', 'feed', 'meal'],
      charts: ['sleep', 'feed', 'meal', 'temp']
    },
    toddler: {
      main: ['nap', 'night', 'wake', 'mood', 'supp'],
      smalls: ['toilet', 'word', 'meal', 'temp', 'fever'],
      summary: ['sleep', 'mood', 'supp', 'toilet'],
      charts: ['sleep', 'mood', 'supp', 'toilet', 'temp']
    }
  };
  var ORDER = ['atti', 'ddiyong'];

  var TYPE = {
    nap:    { label: '낮잠',        icon: '☀️' },
    night:  { label: '밤잠',        icon: '🌙' },
    wake:   { label: '깸',          icon: '👀' },
    feed:   { label: '수유',        icon: '🍼' },
    meal:   { label: '이유식',      icon: '🥣' },
    diaper: { label: '기저귀',      icon: '💩' },
    toilet: { label: '쉬·응가',     icon: '🚽' },
    temp:   { label: '체온',        icon: '🌡️' },
    fever:  { label: '해열제',      icon: '💊' },
    probiotic: { label: '유산균',   icon: '🦠' },
    mood:   { label: '기분·컨디션', icon: '😊' },
    supp:   { label: '영양제',      icon: '💊' },
    word:   { label: '새 말',       icon: '💬' },
    note:   { label: '메모',        icon: '📝' }
  };

  var STATUS = { good: '잘 먹음', ok: '보통', little: '조금' };
  var MED = {
    acet: { label: '아세트아미노펜', note: '타이레놀 등' },
    ibu:  { label: '이부프로펜',    note: '맥시부펜 등' },
    rx:   { label: '처방약',        note: '병원 처방' }
  };
  var MOODS = {
    best:  { label: '최고',       emoji: '😄', score: 4, color: '#F5C842' },
    good:  { label: '좋음',       emoji: '🙂', score: 3, color: '#B9DEC9' },
    ok:    { label: '보통',       emoji: '😐', score: 2, color: '#E3DBCB' },
    tired: { label: '피곤/징징',  emoji: '😫', score: 1, color: '#F0AFA0' }
  };
  var SUPP = {
    probiotic: { label: '유산균',    emoji: '🦠' },
    vitd:      { label: '비타민D',   emoji: '☀️' },
    iron:      { label: '철분/아연', emoji: '🩸' },
    multi:     { label: '멀티비타민', emoji: '🍇' }
  };
  var TOILET = {
    pee:      { label: '쉬(변기)',   short: '쉬',   emoji: '💧', color: '#8FB8E8' },
    poo:      { label: '응가(변기)', short: '응가', emoji: '💩', color: '#C99A6E' },
    accident: { label: '실수',       short: '실수', emoji: '🩲', color: '#F0B6AC' },
    diaper:   { label: '기저귀',     short: '기저귀', emoji: '🧷', color: '#DCD3C4' }
  };
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------------- helpers ---------------- */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function dayStart(key) {
    var p = key.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2], 0, 0, 0, 0);
  }
  function hm(d) { return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtDur(min) {
    min = Math.max(0, Math.round(min));
    var h = Math.floor(min / 60), m = min % 60;
    if (h && m) return h + '시간 ' + m + '분';
    if (h) return h + '시간';
    return m + '분';
  }
  function clockHM(ms) {
    var t = Math.max(0, Math.floor(ms / 1000));
    return pad2(Math.floor(t / 3600)) + ':' + pad2(Math.floor((t % 3600) / 60));
  }
  function shiftDay(key, n) { var d = dayStart(key); d.setDate(d.getDate() + n); return dayKey(d); }
  function dayTitle(key) {
    var t = dayKey();
    if (key === t) return '오늘';
    if (key === shiftDay(t, -1)) return '어제';
    if (key === shiftDay(t, 1)) return '내일';
    var d = dayStart(key);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function daySub(key) {
    var d = dayStart(key);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DOW[d.getDay()] + '요일';
  }
  function shortDate(key) { var d = dayStart(key); return (d.getMonth() + 1) + '/' + d.getDate(); }

  /* 나이: D+일수(태어난 날=1일) + 만 개월/일수 */
  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function addMonthsClamped(birth, n) {
    var y = birth.getFullYear(), m = birth.getMonth() + n, d = birth.getDate();
    var ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12;
    var dd = Math.min(d, daysInMonth(ty, tm));
    return new Date(ty, tm, dd);
  }
  function ageOf(birthKey, todayKey) {
    if (!birthKey) return null;
    var b = dayStart(birthKey), t = dayStart(todayKey || dayKey());
    if (isNaN(+b) || +b > +t) return null;
    var dplus = Math.round((+t - +b) / 86400000) + 1;
    var months = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
    var anchor = addMonthsClamped(b, months);
    if (+anchor > +t) { months--; anchor = addMonthsClamped(b, months); }
    var days = Math.round((+t - +anchor) / 86400000);
    if (months < 0) { months = 0; days = dplus - 1; }
    return { dplus: dplus, months: months, days: days, text: 'D+' + dplus + '일 · ' + months + '개월 ' + days + '일' };
  }

  /* ---------------- state ---------------- */
  var DEFAULT_STATE = {
    v: 1,
    child: 'atti',
    birth: { ddiyong: '', atti: '' },
    modes: { atti: false, ddiyong: true },
    data: { atti: { records: [] }, ddiyong: { records: [] } },
    settings: { webhook: '', autoSync: false, lastSync: null, dark: false }
  };
  var state = load();
  var ui = { tab: 'today', day: dayKey(), range: 7, calY: null, calM: null };

  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') throw new Error('bad');
      s.data = s.data || {};
      ORDER.forEach(function (id) {
        if (!s.data[id] || !Array.isArray(s.data[id].records)) s.data[id] = { records: [] };
      });
      s.child = CHILD[s.child] ? s.child : 'atti';
      s.birth = Object.assign({ ddiyong: '', atti: '' }, s.birth || {});
      s.modes = Object.assign({ atti: false, ddiyong: true }, s.modes || {});
      s.settings = Object.assign({ webhook: '', autoSync: false, lastSync: null, dark: false }, s.settings || {});
      return s;
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }
  function recs(childId) { return state.data[childId || state.child].records; }
  function openSleep(list) {
    list = list || recs();
    for (var i = 0; i < list.length; i++) {
      if ((list[i].type === 'nap' || list[i].type === 'night') && !list[i].end) return list[i];
    }
    return null;
  }
  function isToddler(childId) {
    childId = childId || state.child;
    return !!(state.modes && state.modes[childId]);
  }
  function modeOf(childId) { return isToddler(childId) ? MODE.toddler : MODE.baby; }
  function typeMeta(type, childId) {
    childId = childId || state.child;
    if (isToddler(childId) && type === 'meal') return { label: '밥/간식', icon: '🍚' };
    return TYPE[type] || { label: type, icon: '•' };
  }
  function inDay(r, key) { return dayKey(new Date(r.start)) === key; }
  function latestInDay(type, key, childId) {
    var list = state.data[childId || state.child].records, best = null;
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.type !== type || !inDay(r, key)) continue;
      if (!best || +new Date(r.start) > +new Date(best.start)) best = r;
    }
    return best;
  }
  function countInDay(type, key, childId) {
    return state.data[childId || state.child].records.filter(function (r) {
      return r.type === type && inDay(r, key);
    }).length;
  }
  function latest(type, childId) {
    var list = state.data[childId || state.child].records, best = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].type !== type) continue;
      if (!best || +new Date(list[i].start) > +new Date(best.start)) best = list[i];
    }
    return best;
  }

  /* ---------------- dom ---------------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var el = {
    childSeg: $('#childSeg'),
    sleepBar: $('#sleepBar'), sbIco: $('#sbIco'), sbTitle: $('#sbTitle'), sbTimer: $('#sbTimer'), sbWake: $('#sbWake'),
    dTitle: $('#dTitle'), dSub: $('#dSub'),
    summary: $('#summary'), countText: $('#countText'), healthBar: $('#healthBar'),
    bigrid: $('#bigrid'), smalls: $('#smalls'),
    qpanel: $('#qpanel'), qpIco: $('#qpIco'), qpTitle: $('#qpTitle'), qpSub: $('#qpSub'),
    qpChips: $('#qpChips'), qpUndo: $('#qpUndo'), qpClose: $('#qpClose'), qpBar: $('#qpBar'),
    timeline: $('#timeline'),
    gsum: $('#gsum'), charts: $('#charts'),
    sheet: $('#sheet'), sheetTitle: $('#sheetTitle'), sheetSub: $('#sheetSub'), sheetClose: $('#sheetClose'),
    sheetBody: $('#sheetBody'), sheetFoot: $('#sheetFoot'),
    backdrop: $('#backdrop'), toast: $('#toast'),
    webhookUrl: $('#webhookUrl'), syncStatus: $('#syncStatus'), autoSync: $('#autoSync'),
    btnTheme: $('#btnTheme'),
    memoInput: $('#memoInput'), memoMic: $('#memoMic'), memoSave: $('#memoSave'), memoHint: $('#memoHint'),
    birthAtti: $('#birthAtti'), birthDdiyong: $('#birthDdiyong'),
    modeAtti: $('#modeAtti'), modeDdiyong: $('#modeDdiyong'),
    modeHintAtti: $('#modeHintAtti'), modeHintDdiyong: $('#modeHintDdiyong'),
    ageHintAtti: $('#ageHintAtti'), ageHintDdiyong: $('#ageHintDdiyong'),
    copyPreview: $('#copyPreview'), dataCount: $('#dataCount')
  };

  /* ---------------- render: header / tab ---------------- */
  function renderChild() {
    $$('#childSeg button').forEach(function (b) {
      var on = b.dataset.child === state.child;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ORDER.forEach(function (id) {
      var sp = $('#age' + id.charAt(0).toUpperCase() + id.slice(1));
      if (!sp) return;
      var a = ageOf(state.birth && state.birth[id], ui.day);
      sp.textContent = a ? a.text : '생일을 넣어주세요';
      sp.classList.toggle('muted', !a);
    });
  }
  function setTab(tab) {
    ui.tab = tab;
    $$('.tab').forEach(function (s) { s.classList.toggle('on', s.id === 'tab-' + tab); });
    $$('.tb').forEach(function (b) {
      var on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (tab === 'graph') renderCharts();
    if (tab === 'settings') renderSettings();
    window.scrollTo(0, 0);
  }

  /* ---------------- stats ---------------- */
  function dayStats(key, list) {
    var s0 = +dayStart(key), s1 = s0 + 86400000, now = Date.now();
    var out = { sleepMin: 0, sleepCount: 0, nap: 0, night: 0, feeds: 0, ml: 0, direct: 0, meals: 0 };
    list.forEach(function (r) {
      var a = +new Date(r.start);
      if (r.type === 'nap' || r.type === 'night') {
        var b = r.end ? +new Date(r.end) : Math.min(now, s1);
        var ov = Math.min(b, s1) - Math.max(a, s0);
        if (ov > 0 || (a >= s0 && a < s1)) {
          ov = Math.max(0, ov);
          out.sleepCount++;
          out.sleepMin += Math.round(ov / 60000);
          out[r.type] += Math.round(ov / 60000);
        }
      } else if (a >= s0 && a < s1) {
        if (r.type === 'feed') {
          out.feeds++;
          if (r.direct) out.direct++;
          else if (r.amount) out.ml += Number(r.amount) || 0;
        } else if (r.type === 'meal') {
          out.meals++;
        }
      }
    });
    return out;
  }
  function dayList(key, childId) {
    var list = state.data[childId || state.child].records;
    var s0 = +dayStart(key), s1 = s0 + 86400000;
    return list.filter(function (r) {
      var a = +new Date(r.start);
      var b = r.end ? +new Date(r.end) : a;
      return (a >= s0 && a < s1) || (b >= s0 && b < s1 && b > a);
    }).sort(function (x, y) { return +new Date(y.start) - +new Date(x.start); });
  }

  /* ---------------- render: buttons ---------------- */
  function bigButtonHTML(type) {
    var m = typeMeta(type);
    var cls = { nap: 'b-nap', night: 'b-night', wake: 'b-wake', feed: 'b-feed', meal: 'b-meal', mood: 'b-mood', supp: 'b-supp' }[type] || '';
    return '<button class="big ' + cls + '" data-act="' + type + '" aria-label="' + esc(m.label) + '">' +
      '<span class="bi">' + m.icon + '</span><span class="bl">' + esc(m.label) + '</span>' +
      '</button>';
  }
  function smallButtonHTML(type) {
    if (type === 'probiotic') {
      return '<button class="small" data-act="probiotic" id="btnProbiotic">🦠 유산균</button>';
    }
    var m = typeMeta(type);
    return '<button class="small" data-act="' + type + '">' + m.icon + ' ' + esc(m.label) + '</button>';
  }
  function renderMainButtons() {
    var cfg = modeOf();
    el.bigrid.innerHTML = cfg.main.map(bigButtonHTML).join('');
    el.smalls.innerHTML = cfg.smalls.map(smallButtonHTML).join('');
    el.smalls.classList.toggle('five', cfg.smalls.length >= 5);
    var o = openSleep();
    if (o) $$('#bigrid .big').forEach(function (b) { b.classList.toggle('active', b.dataset.act === o.type); });
    renderProbioticBtn();
  }

  /* ---------------- render: today ---------------- */
  function renderDate() {
    el.dTitle.textContent = dayTitle(ui.day);
    el.dSub.textContent = daySub(ui.day);
  }
  function renderSleepBar() {
    $$('.small').forEach(function (b) { b.classList.toggle('hide', false); });
    var o = openSleep();
    if (!o) { el.sleepBar.hidden = true; el.sleepBar.classList.remove('night'); return; }
    el.sleepBar.hidden = false;
    el.sleepBar.classList.toggle('night', o.type === 'night');
    el.sbTitle.textContent = typeMeta(o.type).label + ' 자는 중';
    el.sbIco.textContent = o.type === 'night' ? '🌙' : '😴';
    el.sbTimer.textContent = clockHM(Date.now() - +new Date(o.start));
  }
  function tick() {
    var o = openSleep();
    if (o) el.sbTimer.textContent = clockHM(Date.now() - +new Date(o.start));
    var map = { agoFeed: 'feed', agoToilet: 'toilet', agoFever: 'fever' };
    Object.keys(map).forEach(function (id) {
      var node = document.getElementById(id);
      if (!node) return;
      var r = latest(map[id]);
      if (r) node.textContent = fmtAgo(Date.now() - +new Date(r.start));
    });
  }

  function scard(label, value, sub) {
    return '<div class="scard"><span class="sl">' + esc(label) + '</span>' +
      '<b class="sv">' + esc(value) + '</b><span class="ss">' + esc(sub) + '</span></div>';
  }
  function renderSummary() {
    var childId = state.child, cfg = modeOf(childId);
    var st = dayStats(ui.day, recs());
    var html = cfg.summary.map(function (k) {
      if (k === 'sleep') {
        return scard('수면', st.sleepCount ? fmtDur(st.sleepMin) : '—', st.sleepCount ? st.sleepCount + '회' : '기록 없음');
      }
      if (k === 'feed') {
        var v = st.feeds ? (st.ml ? st.ml + 'ml' : '직수') : '—';
        var s = st.feeds ? st.feeds + '회' + (st.ml && st.direct ? ' · 직수' + st.direct : '') : '기록 없음';
        return scard('수유', v, s);
      }
      if (k === 'meal') {
        var last = latestInDay('meal', ui.day);
        var label = isToddler(childId) ? '밥/간식' : '이유식';
        return scard(label, st.meals ? st.meals + '회' : '—', st.meals && last ? hm(new Date(last.start)) + ' 마지막' : '기록 없음');
      }
      if (k === 'mood') {
        var m = latestInDay('mood', ui.day);
        if (!m) return scard('오늘 기분', '—', '기록 없음');
        var mo = MOODS[m.value] || null;
        return scard('오늘 기분', mo ? mo.emoji + ' ' + mo.label : '—', hm(new Date(m.start)));
      }
      if (k === 'supp') {
        var n = countInDay('supp', ui.day);
        var ls = latestInDay('supp', ui.day);
        var names = {};
        recs().forEach(function (r) {
          if (r.type === 'supp' && inDay(r, ui.day) && SUPP[r.kind]) names[SUPP[r.kind].label] = 1;
        });
        var nameList = Object.keys(names).join('·');
        return scard('영양제', n ? n + '회' : '—', n ? (nameList || (ls ? hm(new Date(ls.start)) : '챙겼어요')) : '기록 없음');
      }
      if (k === 'toilet') {
        var tp = 0, to = 0, ta = 0, td = 0;
        recs().forEach(function (r) {
          if (r.type !== 'toilet' || !inDay(r, ui.day)) return;
          if (r.kind === 'pee') tp++;
          else if (r.kind === 'poo') to++;
          else if (r.kind === 'accident') ta++;
          else td++;
        });
        var big = (tp + to) ? '쉬 ' + tp + ' · 응가 ' + to : (ta ? '실수 ' + ta : '—');
        var small = (tp + to || ta) ? (ta ? '실수 ' + ta + '회' : (td ? '기저귀 ' + td + '회' : '변기에서 했어요')) : '기록 없음';
        return scard('쉬·응가', big, small);
      }
      return '';
    }).join('');
    el.summary.innerHTML = html;
    el.summary.classList.toggle('four', cfg.summary.length >= 4);

    var listN = dayList(ui.day).length;
    el.countText.textContent = (ui.day === dayKey() ? '오늘' : shortDate(ui.day)) + ' ' + listN + '개';
  }

  /* ---------------- health bar ---------------- */
  function fmtAgo(ms) {
    var min = Math.max(0, Math.floor(ms / 60000));
    if (min < 1) return '방금';
    if (min < 60) return min + '분 전';
    var h = Math.floor(min / 60), m = min % 60;
    if (h < 24) return h + '시간' + (m ? ' ' + m + '분' : '') + ' 전';
    return Math.floor(h / 24) + '일 ' + (h % 24) + '시간 전';
  }
  function renderHealthBar() {
    var chips = '';
    if (!isToddler(state.child)) {
      var lf = lastWithin('feed', 24 * 3600000);
      if (lf) chips += '<div class="hchip feed">🍼 <b>마지막 수유</b><em id="agoFeed">' + lf.ago + '</em></div>';
    } else {
      var lt = lastWithin('toilet', 24 * 3600000);
      if (lt) chips += '<div class="hchip toilet">🚽 <b>마지막 쉬·응가</b><em id="agoToilet">' + lt.ago + '</em></div>';
    }
    var fe = lastWithin('fever', 6 * 3600000);
    if (fe) chips += '<div class="hchip med">💊 <b>마지막 해열제</b><em id="agoFever">' + fe.ago + '</em></div>';
    var t = latest('temp');
    if (t && inDay(t, ui.day)) {
      var hot = Number(t.value) >= 38;
      chips += '<div class="hchip temp' + (hot ? ' hot' : '') + '">🌡️ <b>' + Number(t.value).toFixed(1) + '°C</b><em>' + hm(new Date(t.start)) + '</em></div>';
    }
    el.healthBar.innerHTML = chips;
    el.healthBar.hidden = !chips;
  }
  function lastWithin(type, ms) {
    var r = latest(type);
    if (!r) return null;
    var age = Date.now() - +new Date(r.start);
    if (!(age >= 0) || age > ms) return null;
    return { r: r, ago: fmtAgo(age) };
  }

  /* ---------------- probiotic ---------------- */
  function probioticDone(childId, key) {
    childId = childId || state.child;
    key = key || ui.day;
    return state.data[childId].records.some(function (r) {
      if (!inDay(r, key)) return false;
      if (r.type === 'probiotic') return true;
      if (r.type === 'feed' && r.probiotic) return true;
      if (r.type === 'supp' && r.kind === 'probiotic') return true;
      return false;
    });
  }
  function renderProbioticBtn() {
    var b = $('#btnProbiotic');
    if (!b) return;
    var done = probioticDone(state.child, ui.day);
    b.textContent = done ? '🦠 유산균 ✅' : '🦠 유산균';
    b.classList.toggle('done', done);
  }

  /* ---------------- timeline ---------------- */
  function recRow(r) {
    var m = typeMeta(r.type), s = new Date(r.start);
    var right = '', badge = '', memo = '', hot = false, tag = '';
    if (r.type === 'nap' || r.type === 'night') {
      var e = r.end ? new Date(r.end) : null;
      var startTxt = dayKey(s) === ui.day ? hm(s) : shortDate(dayKey(s)) + ' ' + hm(s);
      var endTxt = e ? (dayKey(e) === ui.day ? hm(e) : shortDate(dayKey(e)) + ' ' + hm(e)) : '자는 중';
      right = startTxt + ' – ' + endTxt;
      badge = e ? fmtDur((+e - s) / 60000) : '자는 중 · ' + clockHM(Date.now() - s);
    } else {
      right = hm(s);
      if (r.type === 'feed') badge = (r.direct ? '직수' : (r.amount ? r.amount + 'ml' : '')) + (r.probiotic ? (r.direct || r.amount ? ' · 🦠 유산균' : '🦠 유산균') : '');
      else if (r.type === 'meal') badge = r.status ? STATUS[r.status] : '';
      else if (r.type === 'wake') badge = (r.minutes != null) ? (typeMeta(r.from || 'nap').label + ' ' + fmtDur(r.minutes) + ' 자고 깸') : '';
      else if (r.type === 'temp') { badge = Number(r.value).toFixed(1) + '°C'; hot = Number(r.value) >= 38; }
      else if (r.type === 'fever') badge = MED[r.med] ? MED[r.med].label : '해열제';
      else if (r.type === 'mood') { var mo = MOODS[r.value]; badge = mo ? mo.emoji + ' ' + mo.label : ''; }
      else if (r.type === 'supp') { var sp = SUPP[r.kind]; badge = sp ? sp.emoji + ' ' + sp.label : '영양제'; }
      else if (r.type === 'toilet') { var tl = TOILET[r.kind]; badge = tl ? tl.emoji + ' ' + tl.label : '쉬·응가'; }
      else if (r.type === 'word') { badge = '\u201C' + (r.memo || '') + '\u201D'; memo = ''; }
      else if (r.type === 'probiotic') badge = '';
      if (r.type === 'diaper') { badge = r.memo || ''; memo = ''; }
      else if (r.type === 'word') { memo = ''; }
      else memo = r.memo || '';
    }
    return '<button class="rec rec-' + r.type + (hot ? ' hot' : '') + '" data-id="' + r.id + '">' +
      '<span class="rec-ico">' + m.icon + '</span>' +
      '<span class="rec-main">' +
        '<span class="rec-top"><b>' + esc(m.label) + '</b><span class="rec-time">' + esc(right) + '</span></span>' +
        ((badge || memo) ?
          '<span class="rec-bot">' + (badge ? '<em class="' + (hot ? 'hot' : '') + '">' + esc(badge) + '</em>' : '') +
          (memo ? '<span class="rec-memo">' + esc(memo) + '</span>' : '') + '</span>' : '') +
      '</span>' +
    '</button>';
  }
  function renderTimeline() {
    var list = dayList(ui.day);
    if (!list.length) {
      el.timeline.innerHTML =
        '<div class="empty">' +
          '<svg viewBox="0 0 120 84" fill="none">' +
            '<path d="M79 18a19 19 0 1 0 7 30A23 23 0 0 1 79 18z" fill="#FDF2CE" stroke="#E9D48A" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<path d="M34 28l1.7 4.6L40 34.3l-4.3 1.7L34 40.6l-1.7-4.6L28 34.3l4.3-1.7z" fill="#F4A6B8" opacity=".65"/>' +
            '<path d="M23 52l1.2 3.2L27.4 56.4l-3.2 1.2L23 60.8l-1.2-3.2L18.6 56.4l3.2-1.2z" fill="#B9DEC9"/>' +
            '<text x="50" y="54" fill="#C9BFAF" font-size="18" font-family="Jua, sans-serif">z</text>' +
            '<text x="61" y="43" fill="#D8CFC0" font-size="12" font-family="Jua, sans-serif">z</text>' +
          '</svg>' +
          '<b>' + (ui.day === dayKey() ? '오늘은 아직 조용해요' : '이 날은 기록이 없어요') + '</b>' +
          '<span>위의 큰 버튼을 한 번만 톡 눌러보세요<br>누르는 순간 시각이 기록돼요</span>' +
        '</div>';
      return;
    }
    el.timeline.innerHTML = list.map(recRow).join('');
  }

  function renderAll() {
    renderChild();
    renderDate();
    renderSleepBar();
    renderMainButtons();
    renderSummary();
    renderHealthBar();
    renderTimeline();
    if (ui.tab === 'graph') renderCharts();
    if (ui.tab === 'settings') renderSettings();
    updateCopyPreview();
  }

  /* ---------------- quick panel ---------------- */
  var qpTimer = null, qpUndo = null;

  function snapshot(childId) {
    var c = childId || state.child;
    return { child: c, json: JSON.stringify(state.data[c].records) };
  }
  function restore(snap) { state.data[snap.child].records = JSON.parse(snap.json); save(); }

  function showPanel(opt) {
    el.qpIco.textContent = opt.icon || '✓';
    el.qpTitle.textContent = opt.title || '';
    el.qpSub.textContent = opt.sub || '';
    el.qpSub.hidden = !opt.sub;
    el.qpChips.innerHTML = '';
    (opt.chips || []).forEach(function (c) {
      var b = document.createElement('button');
      var on = c.toggle ? c.isOn() : (opt.valueOf && opt.valueOf() === c.v);
      b.className = 'qchip' + (on ? ' on' : '');
      b.textContent = (c.toggle && on) ? (c.labelOn || c.label) : c.label;
      b.addEventListener('click', function () {
        if (c.toggle) {
          c.onTap();
          var now = c.isOn();
          b.classList.toggle('on', now);
          b.textContent = now ? (c.labelOn || c.label) : c.label;
          restartBar(2600);
          return;
        }
        c.onTap();
        Array.prototype.forEach.call(el.qpChips.children, function (x) {
          if (!x.dataset.toggle) x.classList.remove('on');
        });
        b.classList.add('on');
        restartBar(2400);
      });
      if (c.toggle) b.dataset.toggle = '1';
      el.qpChips.appendChild(b);
    });
    el.qpUndo.hidden = !opt.undo;
    qpUndo = opt.undo || null;
    el.qpanel.hidden = false;
    restartBar((opt.chips && opt.chips.length) ? 5000 : 3800);
  }
  function restartBar(ms) {
    clearTimeout(qpTimer);
    el.qpBar.classList.remove('run');
    void el.qpBar.offsetWidth;
    el.qpBar.style.animationDuration = (ms / 1000) + 's';
    el.qpBar.classList.add('run');
    qpTimer = setTimeout(hidePanel, ms);
  }
  function hidePanel() {
    clearTimeout(qpTimer);
    el.qpanel.hidden = true;
    qpUndo = null;
  }

  /* ---------------- actions ---------------- */
  function actSleep(type) {
    var list = recs(), open = openSleep(list), now = new Date();
    if (open && open.type === type) { toast(typeMeta(type).label + '은 이미 자는 중이에요'); return; }
    var snap = snapshot(), sub = '';
    if (open) {
      var mins = Math.max(0, Math.round((now - new Date(open.start)) / 60000));
      open.end = now.toISOString();
      list.push({ id: uid(), type: 'wake', start: now.toISOString(), memo: '', from: open.type, minutes: mins });
      sub = typeMeta(open.type).label + ' ' + fmtDur(mins) + '으로 마무리했어요';
    }
    list.push({ id: uid(), type: type, start: now.toISOString(), end: null, memo: '' });
    save(); renderAll();
    showPanel({
      icon: TYPE[type].icon,
      title: typeMeta(type).label + ' 시작 · ' + hm(now),
      sub: sub || (type === 'night' ? '자는 동안 배너에서 시간이 흘러가요' : '다 일어나면 깸을 눌러주세요'),
      undo: snap
    });
    autoSyncSoon();
  }

  function actWake() {
    var list = recs(), now = new Date(), snap = snapshot();
    var open = openSleep(list), sub = '';
    if (open) {
      var mins = Math.max(0, Math.round((now - new Date(open.start)) / 60000));
      open.end = now.toISOString();
      list.push({ id: uid(), type: 'wake', start: now.toISOString(), memo: '', from: open.type, minutes: mins });
      sub = typeMeta(open.type).label + ' ' + fmtDur(mins) + ' 자고 일어났어요';
    } else {
      list.push({ id: uid(), type: 'wake', start: now.toISOString(), memo: '' });
      sub = '자고 있지 않아서 깸만 기록했어요';
    }
    save(); renderAll();
    showPanel({ icon: '👀', title: '깸 · ' + hm(now), sub: sub, undo: snap });
    autoSyncSoon();
  }

  function actFeed() {
    var snap = snapshot(), now = new Date();
    var r = { id: uid(), type: 'feed', start: now.toISOString(), amount: null, direct: false, probiotic: false, memo: '' };
    recs().push(r);
    save(); renderAll();
    showPanel({
      icon: '🍼',
      title: '수유 기록 · ' + hm(now),
      sub: '양을 알면 아래에서 톡 · 유산균도 같이 담을 수 있어요',
      chips: [
        { label: '120ml', v: 120, onTap: function () { r.amount = 120; r.direct = false; save(); renderAll(); } },
        { label: '160ml', v: 160, onTap: function () { r.amount = 160; r.direct = false; save(); renderAll(); } },
        { label: '200ml', v: 200, onTap: function () { r.amount = 200; r.direct = false; save(); renderAll(); } },
        { label: '직수', v: 'direct', onTap: function () { r.direct = true; r.amount = null; save(); renderAll(); } },
        {
          label: '+ 유산균', labelOn: '🦠 유산균 ✓', toggle: true,
          isOn: function () { return !!r.probiotic; },
          onTap: function () { r.probiotic = !r.probiotic; save(); renderAll(); }
        }
      ],
      valueOf: function () { return r.direct ? 'direct' : r.amount; },
      undo: snap
    });
    autoSyncSoon();
  }

  function actMeal() {
    var snap = snapshot(), now = new Date();
    var r = { id: uid(), type: 'meal', start: now.toISOString(), status: '', memo: '' };
    recs().push(r);
    save(); renderAll();
    var label = typeMeta('meal').label;
    showPanel({
      icon: typeMeta('meal').icon,
      title: label + ' 기록 · ' + hm(now),
      sub: '먹은 정도를 골라도 좋아요',
      chips: [
        { label: STATUS.good, v: 'good', onTap: function () { r.status = 'good'; save(); renderAll(); } },
        { label: STATUS.ok, v: 'ok', onTap: function () { r.status = 'ok'; save(); renderAll(); } },
        { label: STATUS.little, v: 'little', onTap: function () { r.status = 'little'; save(); renderAll(); } }
      ],
      valueOf: function () { return r.status; },
      undo: snap
    });
    autoSyncSoon();
  }

  function actDiaper() {
    var snap = snapshot(), now = new Date();
    var r = { id: uid(), type: 'diaper', start: now.toISOString(), memo: '' };
    recs().push(r);
    save(); renderAll();
    showPanel({
      icon: '💩',
      title: '기저귀 · ' + hm(now),
      sub: '종류를 골라도 좋아요',
      chips: [
        { label: '소변', v: '소변', onTap: function () { r.memo = '소변'; save(); renderAll(); } },
        { label: '대변', v: '대변', onTap: function () { r.memo = '대변'; save(); renderAll(); } }
      ],
      valueOf: function () { return r.memo; },
      undo: snap
    });
    autoSyncSoon();
  }

  function actProbiotic() {
    var snap = snapshot(), now = new Date();
    recs().push({ id: uid(), type: 'probiotic', start: now.toISOString(), memo: '' });
    save(); renderAll();
    var n = 0, k = dayKey(now);
    recs().forEach(function (x) {
      if (inDay(x, k) && (x.type === 'probiotic' || (x.type === 'feed' && x.probiotic) || (x.type === 'supp' && x.kind === 'probiotic'))) n++;
    });
    showPanel({
      icon: '🦠',
      title: '유산균 기록 · ' + hm(now),
      sub: n > 1 ? '오늘 ' + n + '번째 챙겼어요' : '아침 분유와 함께 챙겼어요',
      undo: snap
    });
    autoSyncSoon();
  }

  function actToilet() {
    var snap = snapshot(), now = new Date();
    var r = { id: uid(), type: 'toilet', start: now.toISOString(), kind: '', memo: '' };
    recs().push(r);
    save(); renderAll();
    showPanel({
      icon: '🚽',
      title: '쉬·응가 · ' + hm(now),
      sub: '변기에서 했는지 톡 골라주세요',
      chips: [
        { label: '💧 쉬(변기)', v: 'pee', onTap: function () { r.kind = 'pee'; save(); renderAll(); } },
        { label: '💩 응가(변기)', v: 'poo', onTap: function () { r.kind = 'poo'; save(); renderAll(); } },
        { label: '🩲 실수', v: 'accident', onTap: function () { r.kind = 'accident'; save(); renderAll(); } },
        { label: '기저귀', v: 'diaper', onTap: function () { r.kind = 'diaper'; save(); renderAll(); } }
      ],
      valueOf: function () { return r.kind; },
      undo: snap
    });
    autoSyncSoon();
  }

  var wordRecog = null, wordListening = false;
  function openWordSheet() {
    var c = CHILD[state.child];
    var body =
      '<div class="wordlabel">' + c.emoji + ' ' + c.name + '가 새로 한 말</div>' +
      '<textarea class="memo wordinput" id="wText" maxlength="80" placeholder="예: 나비 예쁘다"></textarea>' +
      '<div class="wordrow">' +
        '<button class="micbtn" id="wMic" aria-label="말로 적기">🎤</button>' +
        '<span class="wordhint" id="wHint">🎤를 누르고 말하면 그대로 적혀요</span>' +
      '</div>';
    openSheet({
      title: '💬 새 말',
      sub: '오늘 처음 한 말을 남겨두세요',
      body: body,
      foot: '<button class="btn ghost" id="wClose">닫기</button><button class="btn primary" id="wSave">저장</button>',
      mount: function (b, f) {
        var mic = $('#wMic', b), hint = $('#wHint', b), ta = $('#wText', b);
        var setState = function (on, msg) {
          wordListening = on;
          mic.classList.toggle('on', on);
          hint.textContent = msg || (on ? '듣는 중… 말해 보세요' : '🎤를 누르고 말하면 그대로 적혀요');
        };
        mic.addEventListener('click', function () {
          var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
          if (!SR) {
            setState(false, '마이크 미지원 시 키보드 🎤 받아쓰기를 이용해 주세요');
            ta.focus();
            return;
          }
          if (wordListening && wordRecog) { try { wordRecog.stop(); } catch (e) {} return; }
          try {
            wordRecog = new SR();
            wordRecog.lang = 'ko-KR';
            wordRecog.interimResults = true;
            wordRecog.continuous = false;
            wordRecog.maxAlternatives = 1;
            wordRecog.onstart = function () { setState(true); };
            wordRecog.onresult = function (ev) {
              var t2 = '';
              for (var i = 0; i < ev.results.length; i++) t2 += ev.results[i][0].transcript;
              ta.value = t2.trim();
              if (ev.results[ev.results.length - 1].isFinal) setState(false);
            };
            wordRecog.onerror = function () { setState(false, '마이크 미지원 시 키보드 🎤 받아쓰기를 이용해 주세요'); ta.focus(); };
            wordRecog.onend = function () { setState(false); };
            wordRecog.start();
            setState(true);
          } catch (e) {
            setState(false, '마이크 미지원 시 키보드 🎤 받아쓰기를 이용해 주세요');
            ta.focus();
          }
        });
        $('#wSave', f).addEventListener('click', function () {
          var text = (ta.value || '').trim();
          if (!text) { toast('한 말을 적어주세요'); ta.focus(); return; }
          if (wordListening && wordRecog) { try { wordRecog.stop(); } catch (e) {} }
          var snap = snapshot(), now = new Date();
          recs().push({ id: uid(), type: 'word', start: now.toISOString(), memo: text });
          save(); closeSheet(); renderAll();
          showPanel({ icon: '💬', title: '새 말 · ' + hm(now), sub: '“' + text + '”', undo: snap });
          autoSyncSoon();
        });
        $('#wClose', f).addEventListener('click', closeSheet);
      }
    });
  }

  function actMood() {
    var snap = snapshot(), now = new Date();
    var r = { id: uid(), type: 'mood', start: now.toISOString(), value: '', memo: '' };
    recs().push(r);
    save(); renderAll();
    showPanel({
      icon: '😊',
      title: '기분·컨디션 · ' + hm(now),
      sub: '지금 표정이 어떤가요?',
      chips: ['best', 'good', 'ok', 'tired'].map(function (k) {
        return {
          label: MOODS[k].emoji + ' ' + MOODS[k].label, v: k,
          onTap: function () { r.value = k; save(); renderAll(); }
        };
      }),
      valueOf: function () { return r.value; },
      undo: snap
    });
    autoSyncSoon();
  }

  function actSupp() {
    var snap = snapshot(), now = new Date();
    var r = { id: uid(), type: 'supp', start: now.toISOString(), kind: '', memo: '' };
    recs().push(r);
    save(); renderAll();
    showPanel({
      icon: '💊',
      title: '영양제 기록 · ' + hm(now),
      sub: '어떤 영양제인지 톡 골라주세요',
      chips: ['probiotic', 'vitd', 'iron', 'multi'].map(function (k) {
        return {
          label: SUPP[k].emoji + ' ' + SUPP[k].label, v: k,
          onTap: function () { r.kind = k; save(); renderAll(); }
        };
      }),
      valueOf: function () { return r.kind; },
      undo: snap
    });
    autoSyncSoon();
  }

  function actFever() {
    var snap = snapshot(), now = new Date();
    var r = { id: uid(), type: 'fever', start: now.toISOString(), med: '', memo: '' };
    recs().push(r);
    save(); renderAll();
    showPanel({
      icon: '💊',
      title: '해열제 기록 · ' + hm(now),
      sub: '어떤 약인지 톡 골라주세요 (안 골라도 저장돼요)',
      chips: [
        { label: '아세트아미노펜', v: 'acet', onTap: function () { r.med = 'acet'; save(); renderAll(); } },
        { label: '이부프로펜', v: 'ibu', onTap: function () { r.med = 'ibu'; save(); renderAll(); } },
        { label: '처방약', v: 'rx', onTap: function () { r.med = 'rx'; save(); renderAll(); } }
      ],
      valueOf: function () { return r.med; },
      undo: snap
    });
    autoSyncSoon();
  }

  /* ---------- 🌡️ 체온 시트 ---------- */
  var tempVal = 38.0;
  var TEMP_MIN = 35.5, TEMP_MAX = 41.0;
  function clampTemp(v) {
    v = Math.round(v * 10) / 10;
    return Math.min(TEMP_MAX, Math.max(TEMP_MIN, v));
  }
  function openTempSheet(prefill) {
    tempVal = clampTemp(prefill == null ? 38.0 : prefill);
    var body =
      '<div class="tempbox">' +
        '<div class="tempbig"><b id="tVal">' + tempVal.toFixed(1) + '</b><span>°C</span></div>' +
        '<div class="tempstate" id="tState"></div>' +
      '</div>' +
      '<div class="chips tchips" id="tChips">' +
        [37.5, 38.0, 38.5, 39.0].map(function (v) {
          return '<button class="chip" data-t="' + v.toFixed(1) + '">' + v.toFixed(1) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="tstep">' +
        '<button class="tstepbtn" id="tMinus">−0.1</button>' +
        '<button class="tstepbtn" id="tPlus">+0.1</button>' +
      '</div>' +
      '<input type="range" class="trange" id="tRange" min="' + TEMP_MIN + '" max="' + TEMP_MAX + '" step="0.1" value="' + tempVal + '" aria-label="체온">' +
      '<div class="tscale"><span>' + TEMP_MIN + '°</span><span>38.0° 이상은 빨갛게 표시</span><span>' + TEMP_MAX + '°</span></div>';

    openSheet({
      title: '🌡️ 체온',
      sub: '지금 ' + hm(new Date()) + ' 기록 · 키보드 없이 톡',
      body: body,
      foot: '<button class="btn ghost" id="tCancel">닫기</button><button class="btn primary" id="tSave">기록하기</button>',
      mount: function (b, f) {
        var range = $('#tRange', b), valEl = $('#tVal', b), stateEl = $('#tState', b);
        var sync = function () {
          valEl.textContent = tempVal.toFixed(1);
          range.value = tempVal;
          var hot = tempVal >= 38;
          valEl.classList.toggle('hot', hot);
          stateEl.textContent = hot ? '🔴 열이 있어요' : '🟢 정상 범위예요';
          stateEl.classList.toggle('hot', hot);
          $$('#tChips .chip', b).forEach(function (c) { c.classList.toggle('on', Number(c.dataset.t) === tempVal); });
        };
        sync();
        $('#tChips', b).addEventListener('click', function (e) {
          var c = e.target.closest('[data-t]'); if (!c) return;
          tempVal = clampTemp(Number(c.dataset.t)); sync();
        });
        $('#tMinus', b).addEventListener('click', function () { tempVal = clampTemp(tempVal - 0.1); sync(); });
        $('#tPlus', b).addEventListener('click', function () { tempVal = clampTemp(tempVal + 0.1); sync(); });
        range.addEventListener('input', function () { tempVal = clampTemp(Number(range.value)); sync(); });
        $('#tCancel', f).addEventListener('click', closeSheet);
        $('#tSave', f).addEventListener('click', function () {
          var snap = snapshot(), now = new Date();
          recs().push({ id: uid(), type: 'temp', start: now.toISOString(), value: tempVal, memo: '' });
          save(); closeSheet(); renderAll();
          showPanel({
            icon: '🌡️',
            title: '체온 ' + tempVal.toFixed(1) + '°C · ' + hm(now),
            sub: tempVal >= 38 ? '기록에 빨갛게 표시했어요' : '정상 범위로 기록했어요',
            undo: snap
          });
          autoSyncSoon();
        });
      }
    });
  }

  /* ---------------- sheet ---------------- */
  function openSheet(opt) {
    el.sheetTitle.textContent = opt.title || '';
    el.sheetSub.textContent = opt.sub || '';
    el.sheetSub.hidden = !opt.sub;
    el.sheetBody.innerHTML = opt.body || '';
    el.sheetFoot.innerHTML = opt.foot || '';
    el.sheet.classList.add('open');
    el.sheet.setAttribute('aria-hidden', 'false');
    el.backdrop.classList.add('show');
    document.body.style.overflow = 'hidden';
    if (opt.mount) opt.mount(el.sheetBody, el.sheetFoot);
  }
  function closeSheet() {
    if (vListening && vRecog) { try { vRecog.stop(); } catch (e) {} }
    vSetListening(false);
    el.sheet.classList.remove('open');
    el.sheet.setAttribute('aria-hidden', 'true');
    el.backdrop.classList.remove('show');
    document.body.style.overflow = '';
  }
  function toMinutes(v) { var p = v.split(':').map(Number); return p[0] * 60 + (p[1] || 0); }

  function openEdit(id) {
    var list = recs(), r = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) r = list[i];
    if (!r) return;
    var m = typeMeta(r.type), s = new Date(r.start), baseKey = dayKey(s);
    var isSleep = (r.type === 'nap' || r.type === 'night');

    var body = '<div class="frow"><label>시각</label><input type="time" id="fStart" value="' + hm(s) + '">' +
      '<span class="fhint">' + (baseKey === ui.day ? '' : shortDate(baseKey)) + '</span></div>';

    if (isSleep) {
      body += '<div class="frow"><label>일어난 때</label><input type="time" id="fEnd" value="' + (r.end ? hm(new Date(r.end)) : '') + '">' +
        '<span class="fhint" id="fDur">' + (r.end ? fmtDur((+new Date(r.end) - s) / 60000) : '자는 중') + '</span></div>';
    }
    if (r.type === 'feed') {
      body += '<div class="frow"><label>양</label><input type="number" id="fAmount" inputmode="numeric" min="0" max="600" step="10" value="' + (r.amount || '') + '" placeholder="ml"><span class="unit">ml</span></div>' +
        '<div class="chips" id="fDirectChips"><button class="chip' + (r.direct ? ' on' : '') + '" data-direct="1">직수였어요</button>' +
        '<button class="chip' + (r.probiotic ? ' on' : '') + '" data-pro="1">🦠 유산균 같이</button></div>';
    }
    if (r.type === 'meal') {
      body += '<div class="field"><label>먹은 정도</label><div class="chips" id="fStatusChips">' +
        ['good', 'ok', 'little'].map(function (k) {
          return '<button class="chip' + (r.status === k ? ' on' : '') + '" data-status="' + k + '">' + STATUS[k] + '</button>';
        }).join('') + '</div></div>';
    }
    if (r.type === 'diaper') {
      body += '<div class="field"><label>종류</label><div class="chips" id="fMemoChips">' +
        ['소변', '대변'].map(function (k) {
          return '<button class="chip' + (r.memo === k ? ' on' : '') + '" data-memo="' + k + '">' + k + '</button>';
        }).join('') + '</div></div>';
    }
    if (r.type === 'temp') {
      body += '<div class="frow"><label>체온</label><input type="number" id="fTemp" inputmode="decimal" min="35" max="41" step="0.1" value="' + Number(r.value).toFixed(1) + '"><span class="unit">°C</span></div>';
    }
    if (r.type === 'fever') {
      body += '<div class="field"><label>약 종류</label><div class="chips" id="fMedChips">' +
        Object.keys(MED).map(function (k) {
          return '<button class="chip' + (r.med === k ? ' on' : '') + '" data-med="' + k + '">' + MED[k].label + '</button>';
        }).join('') + '</div></div>';
    }
    if (r.type === 'mood') {
      body += '<div class="field"><label>기분·컨디션</label><div class="chips" id="fMoodChips">' +
        Object.keys(MOODS).map(function (k) {
          return '<button class="chip' + (r.value === k ? ' on' : '') + '" data-mood="' + k + '">' + MOODS[k].emoji + ' ' + MOODS[k].label + '</button>';
        }).join('') + '</div></div>';
    }
    if (r.type === 'supp') {
      body += '<div class="field"><label>영양제</label><div class="chips" id="fSuppChips">' +
        Object.keys(SUPP).map(function (k) {
          return '<button class="chip' + (r.kind === k ? ' on' : '') + '" data-supp="' + k + '">' + SUPP[k].emoji + ' ' + SUPP[k].label + '</button>';
        }).join('') + '</div></div>';
    }
    if (r.type === 'toilet') {
      body += '<div class="field"><label>어떻게 했나요</label><div class="chips" id="fToiletChips">' +
        Object.keys(TOILET).map(function (k) {
          return '<button class="chip' + (r.kind === k ? ' on' : '') + '" data-toilet="' + k + '">' + TOILET[k].emoji + ' ' + TOILET[k].label + '</button>';
        }).join('') + '</div></div>';
    }
    body += '<div class="field"><label>메모</label><textarea class="memo" id="fMemo" placeholder="' +
      (r.type === 'temp' ? '예: 열이 올라서 해열제 먹임' : (r.type === 'fever' ? '예: 21시 8ml' : '짧게 남겨두세요')) + '">' + esc(r.memo || '') + '</textarea></div>';

    openSheet({
      title: m.icon + ' ' + m.label,
      sub: daySub(baseKey),
      body: body,
      foot: '<button class="btn link" id="fDel">삭제</button><button class="btn primary" id="fSave">저장</button>',
      mount: function (b, f) {
        var stChips = $('#fStatusChips', b);
        if (stChips) {
          stChips.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-status]'); if (!btn) return;
            $$('[data-status]', stChips).forEach(function (x) { x.classList.toggle('on', x === btn); });
          });
        }
        var dChips = $('#fDirectChips', b);
        if (dChips) {
          dChips.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-direct]');
            if (btn) {
              var on = !btn.classList.contains('on');
              btn.classList.toggle('on', on);
              var amt = $('#fAmount', b);
              if (amt) { amt.disabled = on; if (on) amt.value = ''; }
              return;
            }
            var pro = e.target.closest('[data-pro]');
            if (pro) pro.classList.toggle('on');
          });
        }
        var mChips = $('#fMemoChips', b);
        if (mChips) {
          mChips.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-memo]'); if (!btn) return;
            $('#fMemo', b).value = btn.dataset.memo;
            $$('[data-memo]', mChips).forEach(function (x) { x.classList.toggle('on', x === btn); });
          });
        }
        ['fMedChips', 'fMoodChips', 'fSuppChips', 'fToiletChips'].forEach(function (cid) {
          var box = $('#' + cid, b);
          if (!box) return;
          box.addEventListener('click', function (e) {
            var btn = e.target.closest('.chip'); if (!btn) return;
            $$('.chip', box).forEach(function (x) { x.classList.toggle('on', x === btn); });
          });
        });
        if (isSleep) {
          var upd = function () {
            var a = $('#fStart', b).value, z = $('#fEnd', b).value, hint = $('#fDur', b);
            if (!a || !z) { hint.textContent = '자는 중'; return; }
            var mm = toMinutes(z) - toMinutes(a);
            if (mm < 0) mm += 1440;
            hint.textContent = fmtDur(mm);
          };
          $('#fStart', b).addEventListener('change', upd);
          $('#fEnd', b).addEventListener('change', upd);
        }
        $('#fSave', f).addEventListener('click', function () { saveEdit(r, baseKey, b); });
        $('#fDel', f).addEventListener('click', function () {
          var snap = snapshot(), list2 = recs(), idx = list2.indexOf(r);
          if (idx > -1) list2.splice(idx, 1);
          save(); closeSheet(); renderAll();
          showPanel({ icon: '🗑', title: '기록을 지웠어요', sub: '방금 지운 기록이에요', undo: snap });
        });
      }
    });
  }

  function saveEdit(r, baseKey, body) {
    var base = dayStart(baseKey), sv = $('#fStart', body).value;
    if (sv) {
      var m = toMinutes(sv);
      r.start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), Math.floor(m / 60), m % 60).toISOString();
    }
    if (r.type === 'nap' || r.type === 'night') {
      var ev = $('#fEnd', body).value;
      if (ev) {
        var em = toMinutes(ev);
        var end = new Date(base.getFullYear(), base.getMonth(), base.getDate(), Math.floor(em / 60), em % 60);
        if (+end <= +new Date(r.start)) end = new Date(+end + 86400000);
        r.end = end.toISOString();
      } else r.end = null;
    }
    if (r.type === 'feed') {
      r.direct = !!$('#fDirectChips [data-direct].on', body);
      r.probiotic = !!$('#fDirectChips [data-pro].on', body);
      var amt = $('#fAmount', body).value;
      r.amount = r.direct ? null : (amt ? Number(amt) : null);
    }
    if (r.type === 'meal') { var on = $('#fStatusChips .chip.on', body); r.status = on ? on.dataset.status : ''; }
    if (r.type === 'temp') { var tv = $('#fTemp', body).value; if (tv) r.value = clampTemp(Number(tv)); }
    if (r.type === 'fever') { var mo = $('#fMedChips .chip.on', body); r.med = mo ? mo.dataset.med : ''; }
    if (r.type === 'mood') { var mc = $('#fMoodChips .chip.on', body); r.value = mc ? mc.dataset.mood : ''; }
    if (r.type === 'supp') { var sc = $('#fSuppChips .chip.on', body); r.kind = sc ? sc.dataset.supp : ''; }
    if (r.type === 'toilet') { var tc = $('#fToiletChips .chip.on', body); r.kind = tc ? tc.dataset.toilet : ''; }
    r.memo = $('#fMemo', body).value.trim();
    save(); closeSheet(); renderAll();
    toast('저장했어요');
    autoSyncSoon();
  }

  /* ---------------- calendar ---------------- */
  function openCal() {
    var d = dayStart(ui.day);
    ui.calY = d.getFullYear(); ui.calM = d.getMonth();
    drawCal();
  }
  function drawCal() {
    var y = ui.calY, m = ui.calM;
    var dow = new Date(y, m, 1).getDay();
    var days = new Date(y, m + 1, 0).getDate();
    var cells = '';
    for (var i = 0; i < dow; i++) cells += '<span class="cal-cell empty"></span>';
    var counts = {};
    recs().forEach(function (r) { var k = dayKey(new Date(r.start)); counts[k] = (counts[k] || 0) + 1; });
    for (var dd = 1; dd <= days; dd++) {
      var key = y + '-' + pad2(m + 1) + '-' + pad2(dd);
      var cls = 'cal-cell';
      if (key === ui.day) cls += ' sel';
      if (key === dayKey()) cls += ' today';
      cells += '<button class="' + cls + '" data-key="' + key + '">' + dd + (counts[key] ? '<i></i>' : '') + '</button>';
    }
    openSheet({
      title: '날짜 고르기',
      sub: '기록 있는 날은 점이 찍혀요',
      body: '<div class="cal-head"><button id="calPrev" aria-label="이전 달">‹</button><b>' + y + '년 ' + (m + 1) + '월</b><button id="calNext" aria-label="다음 달">›</button></div>' +
        '<div class="cal-dow">' + DOW.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>' +
        '<div class="cal-grid">' + cells + '</div><div style="height:6px"></div>',
      foot: '<button class="btn ghost" id="calToday">오늘로</button>',
      mount: function (b, f) {
        $('#calPrev', b).addEventListener('click', function () { ui.calM--; if (ui.calM < 0) { ui.calM = 11; ui.calY--; } drawCal(); });
        $('#calNext', b).addEventListener('click', function () { ui.calM++; if (ui.calM > 11) { ui.calM = 0; ui.calY++; } drawCal(); });
        b.addEventListener('click', function (e) {
          var c = e.target.closest('[data-key]');
          if (!c) return;
          ui.day = c.dataset.key; closeSheet(); renderAll();
        });
        $('#calToday', f).addEventListener('click', function () { ui.day = dayKey(); closeSheet(); renderAll(); });
      }
    });
  }

  /* ---------------- charts ---------------- */
  function chartDays(n) {
    var out = [];
    for (var i = n - 1; i >= 0; i--) {
      var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      var key = dayKey(d);
      out.push({ key: key, date: d, st: dayStats(key, recs()) });
    }
    return out;
  }
  function niceMax(v, step) { return Math.max(step, Math.ceil(v / step) * step); }

  function chartSVG(cfg) {
    var W = 360, H = cfg.H || 170, padL = 36, padR = 10, padT = 16, padB = 22;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var n = cfg.days.length, slot = plotW / n;
    var bw = Math.min(20, Math.max(5, slot * 0.52));
    var max = cfg.max, step = cfg.step;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="' + esc(cfg.label) + '">';
    for (var v = 0; v <= max + 0.001; v += step) {
      var y = padT + plotH - (v / max) * plotH;
      s += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="' + (v === 0 ? 'axis' : 'grid') + '"/>';
      s += '<text x="' + (padL - 6) + '" y="' + (y + 3.4).toFixed(1) + '" class="ylab" text-anchor="end">' + cfg.yFmt(v) + '</text>';
    }
    cfg.days.forEach(function (d, i) {
      var cx = padL + slot * i + slot / 2, x = cx - bw / 2;
      var parts = cfg.parts(d);
      var total = parts.reduce(function (a, p) { return a + p.v; }, 0);
      if (total <= 0) {
        s += '<rect class="zero" x="' + x.toFixed(1) + '" y="' + (padT + plotH - 2) + '" width="' + bw.toFixed(1) + '" height="2" rx="1"/>';
      } else {
        var acc = 0;
        for (var k = parts.length - 1; k >= 0; k--) {
          var p = parts[k];
          if (p.v <= 0) continue;
          var top = padT + plotH - ((acc + p.v) / max) * plotH;
          var hh = Math.max(2.5, (p.v / max) * plotH - (acc > 0 ? 1.5 : 0));
          s += '<rect class="bar" x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="4" fill="' + p.c + '"/>';
          acc += p.v;
        }
        if (cfg.valueLabel) {
          var vl = cfg.valueLabel(d);
          if (vl != null && total < max) {
            s += '<text x="' + cx.toFixed(1) + '" y="' + (padT + plotH - (total / max) * plotH - 5).toFixed(1) + '" class="vlab" text-anchor="middle">' + vl + '</text>';
          }
        }
      }
      var cls = 'xlab';
      if (n <= 7) { if (d.date.getDay() === 0) cls += ' sun'; if (d.key === dayKey()) cls += ' today'; }
      s += '<text x="' + cx.toFixed(1) + '" y="' + (H - 6) + '" class="' + cls + '" text-anchor="middle">' + (n <= 7 ? DOW[d.date.getDay()] : String(d.date.getDate())) + '</text>';
    });
    if (cfg.avg != null && cfg.avg > 0) {
      var ay = padT + plotH - (Math.min(cfg.avg, max) / max) * plotH;
      s += '<line class="avg" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + ay.toFixed(1) + '" y2="' + ay.toFixed(1) + '"/>';
    }
    s += '</svg>';
    return s;
  }

  function tempChartSVG(days) {
    var W = 360, H = 152, padL = 34, padR = 10, padT = 16, padB = 22;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var lo = 35.5, hi = 40.0, n = days.length, slot = plotW / n;
    var yOf = function (v) { return padT + plotH - ((v - lo) / (hi - lo)) * plotH; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="체온 그래프">';
    [36, 37, 38, 39, 40].forEach(function (v) {
      var y = yOf(v).toFixed(1);
      s += '<line class="' + (v === 38 ? 'feverline' : 'grid') + '" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y + '" y2="' + y + '"/>';
      s += '<text x="' + (padL - 6) + '" y="' + (Number(y) + 3.4).toFixed(1) + '" class="ylab" text-anchor="end">' + v + '</text>';
    });
    var pts = [];
    days.forEach(function (d, i) {
      if (d.tmax != null) pts.push({ x: padL + slot * i + slot / 2, y: yOf(d.tmax), v: d.tmax, i: i });
    });
    for (var k = 1; k < pts.length; k++) {
      if (pts[k].i - pts[k - 1].i === 1) {
        s += '<line x1="' + pts[k - 1].x.toFixed(1) + '" y1="' + pts[k - 1].y.toFixed(1) + '" x2="' + pts[k].x.toFixed(1) + '" y2="' + pts[k].y.toFixed(1) + '" stroke="#E891A6" stroke-width="2" stroke-linecap="round"/>';
      }
    }
    pts.forEach(function (p) {
      var hot = p.v >= 38;
      s += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.2" fill="' + (hot ? '#E05C50' : '#fff') + '" stroke="' + (hot ? '#E05C50' : '#E891A6') + '" stroke-width="2"/>';
      if (n <= 7) s += '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 8).toFixed(1) + '" class="vlab' + (hot ? ' hot' : '') + '" text-anchor="middle">' + p.v.toFixed(1) + '</text>';
    });
    days.forEach(function (d, i) {
      var cx = padL + slot * i + slot / 2, cls = 'xlab';
      if (n <= 7) { if (d.date.getDay() === 0) cls += ' sun'; if (d.key === dayKey()) cls += ' today'; }
      s += '<text x="' + cx.toFixed(1) + '" y="' + (H - 6) + '" class="' + cls + '" text-anchor="middle">' + (n <= 7 ? DOW[d.date.getDay()] : String(d.date.getDate())) + '</text>';
    });
    s += '</svg>';
    return s;
  }

  function card(title, note, body, legend) {
    return '<div class="gcard">' +
      '<div class="ghead"><b>' + esc(title) + '</b><span>' + esc(note) + '</span></div>' +
      '<div class="gbody">' + body + '</div>' +
      (legend ? '<div class="glegend">' + legend + '</div>' : '') +
      '</div>';
  }

  function sleepCard(days) {
    var n = days.length, maxMin = 0;
    days.forEach(function (d) { maxMin = Math.max(maxMin, d.st.sleepMin); });
    var step = maxMin <= 180 ? 60 : (maxMin <= 360 ? 120 : (maxMin <= 720 ? 180 : 240));
    var top = niceMax(maxMin, step);
    var daysWith = days.filter(function (d) { return d.st.sleepMin > 0; });
    var avg = daysWith.length ? daysWith.reduce(function (a, d) { return a + d.st.sleepMin; }, 0) / daysWith.length : 0;
    var note = daysWith.length ? '평균 ' + fmtDur(avg) + ' · ' + daysWith.length + '일' : '낮잠 · 밤잠';
    var body = chartSVG({
      H: 176, days: days, max: top, step: step, label: '수면 그래프',
      yFmt: function (v) { return (v / 60) + '시간'; },
      parts: function (d) { return [{ v: d.st.nap, c: '#F5C842' }, { v: d.st.night, c: '#6B7FD7' }]; },
      avg: avg
    });
    if (!daysWith.length) body += '<div class="gempty">아직 잠 기록이 없어요</div>';
    return card('수면', note, body, '<i style="--c:#F5C842"></i>낮잠<i style="--c:#6B7FD7"></i>밤잠<i class="dash"></i>평균');
  }

  function feedCard(days) {
    var max = 0, feedDays = 0, sum = 0;
    days.forEach(function (d) { max = Math.max(max, d.st.ml); if (d.st.feeds) { feedDays++; sum += d.st.ml; } });
    var step = max <= 200 ? 50 : (max <= 600 ? 100 : (max <= 1200 ? 200 : 400));
    var top = niceMax(max, step);
    var avg = feedDays ? sum / feedDays : 0;
    var body = chartSVG({
      H: 148, days: days, max: top, step: step, label: '수유량 그래프',
      yFmt: function (v) { return String(v); },
      parts: function (d) { return [{ v: d.st.ml, c: '#F4A6B8' }]; },
      valueLabel: function (d) { return d.st.ml ? String(d.st.ml) : null; },
      avg: avg
    });
    if (!feedDays) body += '<div class="gempty">아직 수유량 기록이 없어요</div>';
    return card('수유량', feedDays ? '하루 평균 ' + Math.round(avg) + 'ml' : 'ml', body, '<i style="--c:#F4A6B8"></i>ml<i class="dash"></i>평균');
  }

  function mealCard(days, childId) {
    var max = 0, mDays = 0, sum = 0;
    days.forEach(function (d) { max = Math.max(max, d.st.meals); if (d.st.meals) { mDays++; sum += d.st.meals; } });
    var top = Math.max(2, max); if (top > 4) top = Math.ceil(top / 2) * 2;
    var step = top <= 4 ? 1 : 2;
    var avg = mDays ? sum / mDays : 0;
    var body = chartSVG({
      H: 132, days: days, max: top, step: step, label: '식사 그래프',
      yFmt: function (v) { return String(v); },
      parts: function (d) { return [{ v: d.st.meals, c: '#F8C79E' }]; },
      valueLabel: function (d) { return d.st.meals ? String(d.st.meals) : null; },
      avg: avg
    });
    if (!mDays) body += '<div class="gempty">아직 기록이 없어요</div>';
    return card(isToddler(childId) ? '밥/간식' : '이유식', mDays ? '하루 평균 ' + (Math.round(avg * 10) / 10) + '회' : '횟수', body, '<i style="--c:#F8C79E"></i>횟수<i class="dash"></i>평균');
  }

  function moodCard(days) {
    var vals = [];
    days.forEach(function (d) {
      var m = latestInDay('mood', d.key);
      d.mood = m ? m.value : null;
      if (m) vals.push(m.value);
    });
    var counts = { best: 0, good: 0, ok: 0, tired: 0 };
    vals.forEach(function (v) { if (counts[v] != null) counts[v]++; });
    var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    var note = vals.length ? MOODS[top].emoji + ' ' + MOODS[top].label + ' ' + counts[top] + '일' : '기분 기록';
    var body = chartSVG({
      H: 158, days: days, max: 5, step: 1, label: '기분 그래프',
      yFmt: function (v) {
        if (v === 1) return '피곤';
        if (v === 2) return '보통';
        if (v === 3) return '좋음';
        if (v === 4) return '최고';
        return '';
      },
      parts: function (d) {
        var mo = d.mood ? MOODS[d.mood] : null;
        return [{ v: mo ? mo.score : 0, c: mo ? mo.color : '#E3DBCB' }];
      },
      valueLabel: function (d) { return d.mood ? MOODS[d.mood].emoji : null; }
    });
    if (!vals.length) body += '<div class="gempty">아직 기분 기록이 없어요</div>';
    return card('기분·컨디션', note, body, '<i style="--c:#F5C842"></i>최고<i style="--c:#B9DEC9"></i>좋음<i style="--c:#E3DBCB"></i>보통<i style="--c:#F0AFA0"></i>피곤');
  }

  function suppCard(days, childId) {
    var max = 0, sDays = 0, total = 0, names = {};
    days.forEach(function (d) {
      var list = state.data[childId].records.filter(function (r) { return r.type === 'supp' && inDay(r, d.key); });
      d.supp = list.length;
      if (list.length) sDays++;
      total += list.length;
      max = Math.max(max, list.length);
      list.forEach(function (r) { if (SUPP[r.kind]) names[SUPP[r.kind].label] = 1; });
    });
    var top = Math.max(2, max); if (top > 4) top = Math.ceil(top / 2) * 2;
    var body = chartSVG({
      H: 132, days: days, max: top, step: 1, label: '영양제 그래프',
      yFmt: function (v) { return String(v); },
      parts: function (d) { return [{ v: d.supp, c: '#8FC7A6' }]; },
      valueLabel: function (d) { return d.supp ? String(d.supp) : null; }
    });
    var note = sDays ? days.length + '일 중 ' + sDays + '일 챙겼어요' : '기록 없음';
    if (!sDays) body += '<div class="gempty">아직 영양제 기록이 없어요</div>';
    return card('영양제', note, body, '<i style="--c:#8FC7A6"></i>챙긴 횟수');
  }

  function toiletCard(days, childId) {
    var max = 0, pee = 0, poo = 0, acc = 0, anyDay = 0;
    days.forEach(function (d) {
      var list = state.data[childId].records.filter(function (r) { return r.type === 'toilet' && inDay(r, d.key); });
      var p = 0, q = 0, a = 0;
      list.forEach(function (r) {
        if (r.kind === 'pee') p++;
        else if (r.kind === 'poo') q++;
        else if (r.kind === 'accident') a++;
      });
      d.pee = p; d.poo = q; d.acc = a;
      pee += p; poo += q; acc += a;
      max = Math.max(max, p + q);
      if (list.length) anyDay++;
    });
    var top = Math.max(2, max); if (top > 4) top = Math.ceil(top / 2) * 2;
    var body = chartSVG({
      H: 132, days: days, max: top, step: 1, label: '쉬·응가 그래프',
      yFmt: function (v) { return String(v); },
      parts: function (d) { return [{ v: d.poo, c: TOILET.poo.color }, { v: d.pee, c: TOILET.pee.color }]; },
      valueLabel: function (d) { return (d.pee + d.poo) ? String(d.pee + d.poo) : null; }
    });
    if (!anyDay) body += '<div class="gempty">아직 쉬·응가 기록이 없어요</div>';
    var note = (pee + poo + acc) ? ('쉬 ' + pee + ' · 응가 ' + poo + (acc ? ' · 실수 ' + acc : '')) : '기록 없음';
    return card('쉬·응가', note, body, '<i style="--c:#8FB8E8"></i>쉬<i style="--c:#C99A6E"></i>응가');
  }

  function tempCard(days, childId) {
    var list = state.data[childId].records;
    days.forEach(function (d) {
      var mx = null;
      list.forEach(function (r) {
        if (r.type !== 'temp' || !inDay(r, d.key)) return;
        var v = Number(r.value);
        if (mx === null || v > mx) mx = v;
      });
      d.tmax = mx;
    });
    var lt = latest('temp', childId);
    var tDays = days.filter(function (d) { return d.tmax != null; });
    var note = lt ? '최근 ' + Number(lt.value).toFixed(1) + '°C · ' + (inDay(lt, dayKey()) ? hm(new Date(lt.start)) : shortDate(dayKey(new Date(lt.start)))) : '°C';
    var body = tempChartSVG(days);
    if (!tDays.length) body += '<div class="gempty">아직 체온 기록이 없어요</div>';
    return card('체온', note, body, '<i style="--c:#F4A6B8"></i>그날 최고 체온<i class="dash hot"></i>38.0°C');
  }

  function renderCharts() {
    var days = chartDays(ui.range);
    var childId = state.child, cfg = modeOf(childId);
    var cards = cfg.charts.map(function (kind) {
      if (kind === 'sleep') return sleepCard(days);
      if (kind === 'feed') return feedCard(days);
      if (kind === 'meal') return mealCard(days, childId);
      if (kind === 'mood') return moodCard(days);
      if (kind === 'supp') return suppCard(days, childId);
      if (kind === 'toilet') return toiletCard(days, childId);
      if (kind === 'temp') return tempCard(days, childId);
      return '';
    }).join('');
    el.charts.innerHTML = cards;

    /* 요약 3칸 */
    var sleepDays = days.filter(function (d) { return d.st.sleepMin > 0; });
    var avgSleep = sleepDays.length ? sleepDays.reduce(function (a, d) { return a + d.st.sleepMin; }, 0) / sleepDays.length : 0;
    var g = [scard('평균 수면', avgSleep ? fmtDur(avgSleep) : '—', sleepDays.length ? sleepDays.length + '일 기록' : '기록 없음')];

    if (cfg.summary.indexOf('feed') > -1) {
      var fd = days.filter(function (d) { return d.st.feeds; });
      var avgF = fd.length ? fd.reduce(function (a, d) { return a + d.st.ml; }, 0) / fd.length : 0;
      g.push(scard('평균 수유', avgF ? Math.round(avgF) + 'ml' : '—', fd.length ? fd.length + '일 기록' : '기록 없음'));
    } else {
      var mDays = days.filter(function (d) { var m = latestInDay('mood', d.key); return !!m; });
      var cnt = { best: 0, good: 0, ok: 0, tired: 0 };
      mDays.forEach(function (d) { var m = latestInDay('mood', d.key); cnt[m.value] = (cnt[m.value] || 0) + 1; });
      var topK = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
      g.push(scard('요즘 기분', cnt[topK] ? MOODS[topK].emoji + ' ' + MOODS[topK].label : '—', mDays.length ? mDays.length + '일 기록' : '기록 없음'));
    }

    if (cfg.summary.indexOf('meal') > -1) {
      var md = days.filter(function (d) { return d.st.meals; });
      var avgM = md.length ? md.reduce(function (a, d) { return a + d.st.meals; }, 0) / md.length : 0;
      g.push(scard('평균 이유식', avgM ? (Math.round(avgM * 10) / 10) + '회' : '—', md.length ? md.length + '일 기록' : '기록 없음'));
    } else {
      var sd = days.filter(function (d) {
        return state.data[childId].records.some(function (r) { return r.type === 'supp' && inDay(r, d.key); });
      });
      g.push(scard('영양제 챙김', sd.length ? sd.length + '/' + days.length + '일' : '—', sd.length ? '하루 ' + (Math.round((sd.length ? days.reduce(function (a, d) {
        return a + state.data[childId].records.filter(function (r) { return r.type === 'supp' && inDay(r, d.key); }).length;
      }, 0) / sd.length : 0) * 10) / 10) + '회' : '기록 없음'));
    }
    el.gsum.innerHTML = g.join('');
  }

  /* ---------------- texts ---------------- */
  function lineText(childId, key) {
    childId = childId || state.child; key = key || ui.day;
    var c = CHILD[childId], list = state.data[childId].records;
    var st = dayStats(key, list);
    var parts = [];
    parts.push('수면 ' + st.sleepCount + '회(' + (st.sleepCount ? fmtDur(st.sleepMin) : '0분') + ')');
    if (!isToddler(childId)) {
      parts.push('수유 ' + st.feeds + '회(' + (st.feeds ? (st.ml ? st.ml + 'ml' : '직수') + (st.ml && st.direct ? '·직수' + st.direct : '') : '0ml') + ')');
      parts.push('이유식 ' + st.meals + '회');
    } else {
      var m = latestInDay('mood', key, childId);
      parts.push('기분 ' + (m && MOODS[m.value] ? MOODS[m.value].emoji + ' ' + MOODS[m.value].label : '기록 없음'));
      var sups = list.filter(function (r) { return r.type === 'supp' && inDay(r, key); });
      var names = sups.map(function (r) { return SUPP[r.kind] ? SUPP[r.kind].label : '영양제'; });
      parts.push('영양제 ' + sups.length + '회' + (names.length ? '(' + names.join('·') + ')' : ''));
      var tp = 0, to = 0, ta = 0;
      list.forEach(function (r) {
        if (r.type !== 'toilet' || !inDay(r, key)) return;
        if (r.kind === 'pee') tp++;
        else if (r.kind === 'poo') to++;
        else if (r.kind === 'accident') ta++;
      });
      if (tp + to + ta) parts.push('쉬 ' + tp + ' · 응가 ' + to + (ta ? ' · 실수 ' + ta : ''));
    }
    var t = latestInDay('temp', key, childId);
    var f = latestInDay('fever', key, childId);
    if (t) parts.push('체온 ' + Number(t.value).toFixed(1) + '°C');
    if (f) parts.push('해열제 ' + hm(new Date(f.start)));
    if (probioticDone(childId, key) && !isToddler(childId)) parts.push('유산균 ✓');
    return c.emoji + ' ' + c.name + ' ' + (key === dayKey() ? '오늘' : shortDate(key)) + ' 기록 (' + shortDate(key) + ') · ' + parts.join(' · ');
  }

  function notionMarkdown(childId, key) {
    childId = childId || state.child;
    var c = CHILD[childId];
    var s0 = +dayStart(key), s1 = s0 + 86400000;
    var list = state.data[childId].records.filter(function (r) {
      var a = +new Date(r.start), b = r.end ? +new Date(r.end) : a;
      return (a >= s0 && a < s1) || (b >= s0 && b < s1 && b > a);
    }).sort(function (a, b) { return +new Date(a.start) - +new Date(b.start); });
    var st = dayStats(key, state.data[childId].records);
    var lines = ['## ' + c.emoji + ' ' + c.name + ' · ' + daySub(key), ''];
    if (!list.length) {
      lines.push('_기록이 없어요._');
    } else {
      lines.push('| 시각 | 기록 | 내용 |', '| --- | --- | --- |');
      list.forEach(function (r) {
        var m = typeMeta(r.type, childId), s = new Date(r.start);
        var when = hm(s), body = '';
        if (r.type === 'nap' || r.type === 'night') {
          var e = r.end ? new Date(r.end) : null;
          when = hm(s) + (e ? '–' + hm(e) : '–');
          body = e ? fmtDur((e - s) / 60000) : '자는 중';
        } else if (r.type === 'feed') {
          body = r.direct ? '직수' : (r.amount ? r.amount + 'ml' : '');
          if (r.probiotic) body = (body ? body + ' · ' : '') + '유산균';
        } else if (r.type === 'temp') body = Number(r.value).toFixed(1) + '°C';
        else if (r.type === 'fever') body = r.med && MED[r.med] ? MED[r.med].label : '해열제';
        else if (r.type === 'meal') body = r.status ? STATUS[r.status] : '';
        else if (r.type === 'mood') body = (r.value && MOODS[r.value]) ? MOODS[r.value].emoji + ' ' + MOODS[r.value].label : '';
        else if (r.type === 'supp') body = (r.kind && SUPP[r.kind]) ? SUPP[r.kind].emoji + ' ' + SUPP[r.kind].label : '영양제';
        else if (r.type === 'toilet') body = (r.kind && TOILET[r.kind]) ? TOILET[r.kind].emoji + ' ' + TOILET[r.kind].label : '쉬·응가';
        else if (r.type === 'wake') body = r.minutes != null ? typeMeta(r.from || 'nap', childId).label + ' ' + fmtDur(r.minutes) + ' 자고 깸' : '';
        if (r.memo) body = (body ? body + ' · ' : '') + r.memo;
        lines.push('| ' + when + ' | ' + m.label + ' | ' + (body || ' ') + ' |');
      });
    }
    lines.push('');
    var sum = ['수면 ' + st.sleepCount + '회(' + (st.sleepCount ? fmtDur(st.sleepMin) : '0분') + ')'];
    if (!isToddler(childId)) {
      sum.push('수유 ' + st.feeds + '회(' + (st.ml ? st.ml + 'ml' : (st.direct ? '직수' : '0ml')) + ')');
      sum.push('이유식 ' + st.meals + '회');
    } else {
      var mm = latestInDay('mood', key, childId);
      sum.push('기분 ' + (mm && MOODS[mm.value] ? MOODS[mm.value].label : '—'));
      sum.push('영양제 ' + countInDay('supp', key, childId) + '회');
      var tp2 = 0, to2 = 0;
      state.data[childId].records.forEach(function (r) {
        if (r.type !== 'toilet' || !inDay(r, key)) return;
        if (r.kind === 'pee') tp2++;
        else if (r.kind === 'poo') to2++;
      });
      sum.push('쉬 ' + tp2 + ' · 응가 ' + to2);
      var words = state.data[childId].records.filter(function (r) { return r.type === 'word' && inDay(r, key); });
      if (words.length) sum.push('새 말 ' + words.length + '개');
    }
    lines.push('**요약** — ' + sum.join(' · '));
    return lines.join('\n');
  }

  function updateCopyPreview() {
    if (!el.copyPreview) return;
    el.copyPreview.textContent = notionMarkdown(state.child, ui.day);
  }

  /* ---------------- copy ---------------- */
  window.__lastCopied = '';
  function copyText(text, okMsg) {
    window.__lastCopied = text;
    var done = function () { toast(okMsg || '복사했어요 · 붙여넣기 하세요'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text, done); });
    } else legacyCopy(text, done);
  }
  function legacyCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, ta.value.length);
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (e) { toast('복사가 안 됐어요 · 길게 눌러 복사해 주세요'); }
  }

  /* ---------------- settings / notion ---------------- */
  var syncTimer = null;
  function renderSettings() {
    if (document.activeElement !== el.webhookUrl) el.webhookUrl.value = state.settings.webhook || '';
    if (document.activeElement !== el.birthAtti) el.birthAtti.value = state.birth.atti || '';
    if (document.activeElement !== el.birthDdiyong) el.birthDdiyong.value = state.birth.ddiyong || '';
    el.modeAtti.setAttribute('aria-checked', isToddler('atti') ? 'true' : 'false');
    el.modeDdiyong.setAttribute('aria-checked', isToddler('ddiyong') ? 'true' : 'false');
    el.modeHintAtti.textContent = isToddler('atti') ? '유아 모드 · 기분 · 영양제 · 배변훈련' : '영아 모드 · 수유 · 이유식';
    el.modeHintDdiyong.textContent = isToddler('ddiyong') ? '유아 모드 · 기분 · 영양제 · 배변훈련' : '영아 모드 · 수유 · 이유식';
    var aA = ageOf(state.birth.atti, ui.day), aD = ageOf(state.birth.ddiyong, ui.day);
    el.ageHintAtti.textContent = aA ? aA.text : '';
    el.ageHintDdiyong.textContent = aD ? aD.text : '';
    el.autoSync.setAttribute('aria-checked', state.settings.autoSync ? 'true' : 'false');
    var st = el.syncStatus;
    st.classList.remove('ok'); st.classList.remove('err');
    if (state.settings.lastSync) {
      var d = new Date(state.settings.lastSync);
      st.textContent = '마지막 전송 ' + shortDate(dayKey(d)) + ' ' + hm(d) + ' · 노션에서 확인해 주세요';
      st.classList.add('ok');
    } else {
      st.textContent = state.settings.webhook ? '아직 보낸 적 없어요 · [노션으로 지금 동기화]를 눌러보세요' : '아직 보낸 적 없어요';
    }
    var total = 0;
    ORDER.forEach(function (id) { total += state.data[id].records.length; });
    el.dataCount.textContent = '저장된 기록 ' + total + '개 (아띠 ' + state.data.atti.records.length + ' · 띠용이 ' + state.data.ddiyong.records.length + ')';
    updateCopyPreview();
  }

  function payloadFor(childId, key) {
    var s0 = +dayStart(key), s1 = s0 + 86400000;
    var list = state.data[childId].records.filter(function (r) {
      var a = +new Date(r.start), b = r.end ? +new Date(r.end) : a;
      return (a >= s0 && a < s1) || (b >= s0 && b < s1 && b > a);
    }).sort(function (x, y) { return +new Date(x.start) - +new Date(y.start); });
    var st = dayStats(key, state.data[childId].records);
    return {
      source: 'baby_one',
      child: CHILD[childId].name,
      childId: childId,
      date: key,
      dateLabel: daySub(key),
      summary: {
        sleepCount: st.sleepCount, sleepMin: st.sleepMin, sleepText: fmtDur(st.sleepMin),
        feedCount: st.feeds, ml: st.ml, direct: st.direct,
        mealCount: st.meals,
        mood: (latestInDay('mood', key, childId) || {}).value || null,
        suppCount: countInDay('supp', key, childId)
      },
      records: list.map(function (r) {
        return {
          type: r.type, label: typeMeta(r.type, childId).label,
          time: hm(new Date(r.start)),
          start: r.start, end: r.end || null,
          minutes: (r.type === 'nap' || r.type === 'night') ? Math.round(((r.end ? +new Date(r.end) : Date.now()) - +new Date(r.start)) / 60000) : null,
          amount: r.amount || null, direct: !!r.direct,
          status: r.status ? STATUS[r.status] : null,
          value: r.type === 'temp' ? Number(r.value) : null,
          med: r.med || null,
          probiotic: !!r.probiotic,
          detail: r.type === 'mood' ? (MOODS[r.value] ? MOODS[r.value].label : '') : (r.type === 'supp' ? (SUPP[r.kind] ? SUPP[r.kind].label : '') : (r.type === 'toilet' ? (TOILET[r.kind] ? TOILET[r.kind].label : '') : '')),
          memo: r.memo || ''
        };
      })
    };
  }

  function syncNow(manual) {
    var url = (state.settings.webhook || '').trim();
    if (!url) {
      if (manual) { toast('설정에서 Apps Script 주소를 먼저 넣어주세요'); setTab('settings'); el.webhookUrl.focus(); }
      return;
    }
    var payload = payloadFor(state.child, ui.day);
    payload.records_all = ORDER.map(function (id) { return payloadFor(id, ui.day); });
    el.syncStatus.textContent = '보내는 중…';
    el.syncStatus.classList.remove('err'); el.syncStatus.classList.remove('ok');

    fetch(url, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function () {
      state.settings.lastSync = new Date().toISOString();
      save();
      el.syncStatus.textContent = '보냈어요 · 노션 DB에서 확인해 주세요';
      el.syncStatus.classList.add('ok');
      if (manual) toast('노션으로 보냈어요');
    }).catch(function () {
      el.syncStatus.textContent = '전송 실패 · 주소와 배포 상태를 확인해 주세요';
      el.syncStatus.classList.add('err');
      if (manual) toast('전송이 안 됐어요 · 주소를 확인해 주세요');
    });
  }
  function autoSyncSoon() {
    if (!state.settings.autoSync || !state.settings.webhook) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { syncNow(false); }, 1800);
  }

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 2100);
  }

  /* ---------------- 🎤 말육아 (자연어) ---------------- */
  function parseVoice(raw) {
    var text = String(raw || '').trim();
    if (!text) return null;
    var t = text.replace(/\s+/g, ' ');
    var childId = state.child;
    if (/아띠|아똥이/.test(t)) childId = 'atti';
    else if (/띠용이|띠용/.test(t)) childId = 'ddiyong';

    /* 새 말 (\"띠용이 새 말 나비 예쁘다\", \"방금 나비 예쁘다 말했어\") */
    if (/새 ?말|새말/.test(t) || /(말했|말함|말한)/.test(t)) {
      var content = t
        .replace(/^.*?(새 ?말|새말)\s*[:：]?\s*/, '')
        .replace(/^(방금|지금|오늘)\s*/, '')
        .replace(/\s*(라고|다고)?\s*말했(어|다|음|지|네)?\.?$/, '')
        .trim();
      if (content && content !== t.trim()) return { childId: childId, type: 'word', memo: content, text: text };
    }

    var hour = new Date().getHours();
    var amounts = (t.match(/\d{2,3}/g) || []).map(Number).filter(function (n) { return n >= 30 && n <= 400; });
    var tempM = t.match(/(\d{2}\s*[.,]\s*\d)\s*(?:도|℃)?/);

    /* 깸이 먼저 ("자다 일어났어" 대비) */
    if (/깸|깼|일어났|일어남|기상|깨어/.test(t)) return { childId: childId, type: 'wake', text: text };

    /* 체온 */
    if (tempM && /(체온|열|온도|도|℃)/.test(t)) {
      var v = Number(tempM[1].replace(/\s/g, '').replace(',', '.'));
      if (v >= 34 && v <= 42) return { childId: childId, type: 'temp', value: v, text: text };
    }

    /* 해열제 */
    if (/해열제|타이레놀|맥시부펜|부루펜|아세트아미노펜|이부프로펜|처방약|약 ?먹|약먹/.test(t)) {
      var med = /타이레놀|아세트아미노펜/.test(t) ? 'acet'
        : (/맥시부펜|부루펜|이부프로펜/.test(t) ? 'ibu'
        : (/처방/.test(t) ? 'rx' : ''));
      return { childId: childId, type: 'fever', med: med, text: text };
    }

    /* 잠 시작 */
    if (/낮잠|밤잠|잠들|잠들었|잤|자러|재웠|자는 ?중/.test(t)) {
      var night = /밤잠/.test(t) ? true
        : (/낮잠/.test(t) ? false
        : (/자는 ?중/.test(t) ? true : (hour >= 18 || hour < 6)));
      return { childId: childId, type: 'sleep', sleepType: night ? 'night' : 'nap', text: text };
    }

    /* 수유 (분유·수유처럼 확실한 말) */
    if (/수유|분유|모유|맘마|직수/.test(t)) {
      var direct = /직수|모유/.test(t);
      return {
        childId: childId, type: 'feed',
        amount: direct ? null : (amounts.length ? amounts[0] : null),
        direct: direct,
        probiotic: /유산균/.test(t),
        text: text
      };
    }

    /* 이유식 */
    if (/이유식|죽|밥|간식/.test(t)) {
      var st = /잘 ?먹|다 ?먹|잘먹/.test(t) ? 'good'
        : (/조금|반만|별로|안 ?먹/.test(t) ? 'little'
        : (/보통/.test(t) ? 'ok' : ''));
      return { childId: childId, type: 'meal', status: st, text: text };
    }

    /* 영양제 */
    if (/유산균|비타민|철분|아연|영양제|멀티/.test(t)) {
      var sk = /유산균/.test(t) ? 'probiotic'
        : (/비타민/.test(t) ? 'vitd'
        : (/철분|아연/.test(t) ? 'iron' : 'multi'));
      return { childId: childId, type: 'supp', kind: sk, text: text };
    }

    /* 배변 */
    if (/쉬|소변|오줌|응가|대변|똥|변기|실수|기저귀/.test(t)) {
      var kind = /실수/.test(t) ? 'accident'
        : (/기저귀/.test(t) ? 'diaper'
        : (/응가|대변|똥/.test(t) ? 'poo' : 'pee'));
      return { childId: childId, type: 'toilet', kind: kind, text: text };
    }


    /* 그냥 "먹었어" → 수유 */
    if (/먹었|먹였|먹음/.test(t)) {
      return {
        childId: childId, type: 'feed',
        amount: amounts.length ? amounts[0] : null,
        direct: false,
        probiotic: /유산균/.test(t),
        text: text
      };
    }

    /* 기분 */
    if (/기분|컨디션|최고|좋아|좋음|보통|피곤|징징|울었|울어|신나/.test(t)) {
      var mv = /최고|신나/.test(t) ? 'best'
        : (/피곤|징징|울었|울어/.test(t) ? 'tired'
        : (/좋아|좋음/.test(t) ? 'good'
        : (/보통/.test(t) ? 'ok' : 'good')));
      return { childId: childId, type: 'mood', value: mv, text: text };
    }

    return { childId: childId, type: 'note', text: text };
  }

  function voiceApply(p) {
    if (!p) return;
    var target = p.childId || state.child;
    var list = state.data[target].records;
    var snap = { child: target, json: JSON.stringify(list) };
    var now = new Date(), iso = now.toISOString();
    var msg = '';

    if (p.type === 'sleep') {
      var open = openSleep(list);
      if (open && open.type === p.sleepType) {
        msg = typeMeta(p.sleepType, target).label + '은 이미 자는 중';
      } else {
        if (open) {
          var dm = Math.max(0, Math.round((now - new Date(open.start)) / 60000));
          open.end = iso;
          list.push({ id: uid(), type: 'wake', start: iso, memo: '', from: open.type, minutes: dm });
        }
        list.push({ id: uid(), type: p.sleepType, start: iso, end: null, memo: '' });
        msg = typeMeta(p.sleepType, target).label + ' 시작';
      }
    } else if (p.type === 'wake') {
      var op = openSleep(list);
      if (op) {
        var wm = Math.max(0, Math.round((now - new Date(op.start)) / 60000));
        op.end = iso;
        list.push({ id: uid(), type: 'wake', start: iso, memo: '', from: op.type, minutes: wm });
        msg = typeMeta(op.type, target).label + ' ' + fmtDur(wm) + ' 자고 깸';
      } else {
        list.push({ id: uid(), type: 'wake', start: iso, memo: '' });
        msg = '깸';
      }
    } else if (p.type === 'feed') {
      list.push({ id: uid(), type: 'feed', start: iso, amount: p.amount, direct: !!p.direct, probiotic: !!p.probiotic, memo: '' });
      msg = '수유' + (p.direct ? ' 직수' : (p.amount ? ' ' + p.amount + 'ml' : '')) + (p.probiotic ? ' + 유산균' : '');
    } else if (p.type === 'meal') {
      list.push({ id: uid(), type: 'meal', start: iso, status: p.status || '', memo: '' });
      msg = typeMeta('meal', target).label + (p.status ? ' ' + STATUS[p.status] : '');
    } else if (p.type === 'temp') {
      list.push({ id: uid(), type: 'temp', start: iso, value: p.value, memo: '' });
      msg = '체온 ' + Number(p.value).toFixed(1) + '°C';
    } else if (p.type === 'fever') {
      list.push({ id: uid(), type: 'fever', start: iso, med: p.med || '', memo: '' });
      msg = '해열제' + (p.med && MED[p.med] ? ' ' + MED[p.med].label : '');
    } else if (p.type === 'toilet') {
      if (!isToddler(target)) {
        var dmemo = p.kind === 'poo' ? '대변' : (p.kind === 'pee' ? '소변' : (p.kind === 'diaper' ? '기저귀' : ''));
        list.push({ id: uid(), type: 'diaper', start: iso, memo: dmemo });
        msg = '기저귀' + (dmemo ? ' ' + dmemo : '');
      } else {
        list.push({ id: uid(), type: 'toilet', start: iso, kind: p.kind || '', memo: '' });
        msg = '쉬·응가' + (p.kind && TOILET[p.kind] ? ' ' + TOILET[p.kind].label : '');
      }
    } else if (p.type === 'supp') {
      if (!isToddler(target) && p.kind === 'probiotic') {
        list.push({ id: uid(), type: 'probiotic', start: iso, memo: '' });
        msg = '유산균';
      } else {
        list.push({ id: uid(), type: 'supp', start: iso, kind: p.kind || '', memo: '' });
        msg = '영양제' + (p.kind && SUPP[p.kind] ? ' ' + SUPP[p.kind].label : '');
      }
    } else if (p.type === 'word') {
      list.push({ id: uid(), type: 'word', start: iso, memo: p.memo || p.text || '' });
      msg = '새 말 “' + (p.memo || p.text) + '”';
    } else if (p.type === 'mood') {
      list.push({ id: uid(), type: 'mood', start: iso, value: p.value || '', memo: '' });
      msg = '기분 ' + (p.value && MOODS[p.value] ? MOODS[p.value].label : '');
    } else {
      list.push({ id: uid(), type: 'note', start: iso, memo: p.text || '' });
      msg = '메모 저장';
    }

    state.child = target;
    save(); renderAll();
    var full = '🎤 인식 완료: ' + CHILD[target].emoji + ' ' + CHILD[target].name + ' ' + msg;
    toast(full);
    showPanel({ icon: '🎤', title: CHILD[target].emoji + ' ' + CHILD[target].name + ' · ' + msg, sub: '"' + p.text + '"', undo: snap });
    autoSyncSoon();
  }

  var vRecog = null, vListening = false;
  function vSetListening(on, msg) {
    vListening = on;
    var card = $('#voiceCard'); if (card) card.classList.toggle('listening', on);
    var mic = $('#vMic'); if (mic) mic.classList.toggle('on', on);
    var st = $('#vState'); if (st) st.textContent = msg || (on ? '듣는 중… 말해 보세요' : '말해 보세요');
  }
  function vFallback() {
    vSetListening(false, '마이크 미지원 시 키보드 🎤 받아쓰기를 이용해 주세요');
    var inp = $('#vText'); if (inp) inp.focus();
  }
  function vStart() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { vFallback(); return; }
    if (vListening && vRecog) { try { vRecog.stop(); } catch (e) {} return; }
    try {
      vRecog = new SR();
      vRecog.lang = 'ko-KR';
      vRecog.interimResults = true;
      vRecog.continuous = false;
      vRecog.maxAlternatives = 1;
      vRecog.onstart = function () { vSetListening(true); };
      vRecog.onresult = function (ev) {
        var text = '';
        for (var i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript;
        var st = $('#vState'); if (st) st.textContent = text;
        var inp = $('#vText'); if (inp) inp.value = text;
        if (ev.results[ev.results.length - 1].isFinal) { vSetListening(false); vSubmit(text, true); }
      };
      vRecog.onerror = function () { vSetListening(false); vFallback(); };
      vRecog.onend = function () { vSetListening(false); };
      vRecog.start();
      vSetListening(true);
    } catch (e) { vFallback(); }
  }
  function vSubmit(text) {
    var p = parseVoice(text);
    if (!p) { toast('다시 한 번 말해 주세요'); return; }
    closeSheet();
    voiceApply(p);
  }
  function openVoiceSheet() {
    var examples = ['아띠 분유 160 유산균 먹었어', '띠용이 38.4도', '띠용이 쉬했어', '아띠 낮잠'];  
    var body =
      '<div class="voicebox">' +
        '<button class="bigmic" id="vMic" aria-label="말하기">🎤</button>' +
        '<div class="vstate" id="vState">말해 보세요</div>' +
        '<div class="vex">예: "아띠 분유 160 먹었어"</div>' +
      '</div>' +
      '<div class="frow"><label>직접</label><input type="text" id="vText" placeholder="말한 것처럼 적어도 돼요">' +
        '<button class="vsend" id="vSend">전송</button></div>' +
      '<div class="chips" id="vEx">' + examples.map(function (e) {
        return '<button class="chip" data-ex="' + esc(e) + '">' + esc(e) + '</button>';
      }).join('') + '</div>' +
      '<p class="vhint"><b>말로 하면 알아서 골라 기록해요.</b><br>아이 · 수유 · 잠 · 깸 · 이유식 · 체온 · 해열제 · 쉬·응가 · 영양제 · 기분<br>어디에도 안 걸리는 말은 오늘의 한 줄 메모로 남겨요.</p>';

    openSheet({
      title: '🎤 말육아',
      sub: '말하면 알아서 기록해요',
      body: body,
      foot: '<button class="btn ghost" id="vClose">닫기</button>',
      mount: function (b, f) {
        $('#vMic', b).addEventListener('click', vStart);
        $('#vSend', b).addEventListener('click', function () { vSubmit($('#vText', b).value); });
        $('#vText', b).addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); vSubmit($('#vText', b).value); }
        });
        $('#vEx', b).addEventListener('click', function (e) {
          var btn = e.target.closest('[data-ex]');
          if (!btn) return;
          $('#vText', b).value = btn.dataset.ex;
          vSubmit(btn.dataset.ex);
        });
        $('#vClose', f).addEventListener('click', closeSheet);
        setTimeout(vStart, 120);
      }
    });
  }
  function applyTheme() {
    var dark = !!state.settings.dark;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (el.btnTheme) {
      el.btnTheme.textContent = dark ? '☀️' : '🌙';
      el.btnTheme.setAttribute('aria-label', dark ? '낮 모드로' : '야간 모드로');
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#1A1917' : '#FAF7F2');
  }
  function toggleTheme() {
    state.settings.dark = !state.settings.dark;
    save(); applyTheme();
    toast(state.settings.dark ? '🌙 야간 모드를 켰어요' : '☀️ 낮 모드로 돌아왔어요');
  }

  /* ---------------- 한 줄 메모 (+ 음성) ---------------- */
  var recog = null, listening = false;
  function setListening(on, msg) {
    listening = on;
    if (el.memoMic) el.memoMic.classList.toggle('on', on);
    if (el.memoHint) el.memoHint.textContent = msg || (on ? '듣는 중… 말해 보세요' : '🎤를 누르고 말하면 그대로 적혀요');
  }
  function speechFallback() {
    setListening(false, '마이크 미지원 시 키보드 🎤 받아쓰기를 이용해 주세요');
    toast('마이크를 쓸 수 없어요 · 키보드 받아쓰기를 이용해 주세요');
    if (el.memoInput) el.memoInput.focus();
  }
  function toggleMic() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { speechFallback(); return; }
    if (listening && recog) { try { recog.stop(); } catch (e) {} setListening(false); return; }
    try {
      recog = new SR();
      recog.lang = 'ko-KR';
      recog.interimResults = true;
      recog.continuous = false;
      recog.maxAlternatives = 1;
      recog.onstart = function () { setListening(true); };
      recog.onresult = function (ev) {
        var text = '';
        for (var i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript;
        el.memoInput.value = text.trim();
        if (ev.results[ev.results.length - 1].isFinal) {
          setListening(false);
          saveMemo(el.memoInput.value);
        }
      };
      recog.onerror = function (e) {
        setListening(false);
        if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) { speechFallback(); return; }
        el.memoHint.textContent = '마이크 미지원 시 키보드 🎤 받아쓰기를 이용해 주세요';
        toast('음성 인식이 안 됐어요 · 키보드 받아쓰기를 이용해 주세요');
      };
      recog.onend = function () { setListening(false); };
      recog.start();
      setListening(true, '듣는 중… 말해 보세요');
    } catch (e) { speechFallback(); }
  }
  function saveMemo(text) {
    text = (text || '').trim();
    if (!text) {
      toast('메모를 먼저 적어주세요');
      if (el.memoInput) el.memoInput.focus();
      return;
    }
    var snap = snapshot(), now = new Date();
    recs().push({ id: uid(), type: 'note', start: now.toISOString(), memo: text });
    save();
    el.memoInput.value = '';
    renderAll();
    showPanel({ icon: '📝', title: '메모 저장 · ' + hm(now), sub: text, undo: snap });
    autoSyncSoon();
  }

  /* ---------------- events ---------------- */
  el.childSeg.addEventListener('click', function (e) {
    var b = e.target.closest('[data-child]');
    if (!b) return;
    state.child = b.dataset.child;
    save(); hidePanel(); renderAll();
  });

  function doAct(act) {
    if (act === 'nap' || act === 'night') actSleep(act);
    else if (act === 'wake') actWake();
    else if (act === 'feed') actFeed();
    else if (act === 'meal') actMeal();
    else if (act === 'diaper') actDiaper();
    else if (act === 'probiotic') actProbiotic();
    else if (act === 'mood') actMood();
    else if (act === 'toilet') actToilet();
    else if (act === 'word') openWordSheet();
    else if (act === 'supp') actSupp();
    else if (act === 'fever') actFever();
    else if (act === 'temp') openTempSheet();
  }
  el.bigrid.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (b) doAct(b.dataset.act);
  });
  el.smalls.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (b) doAct(b.dataset.act);
  });
  el.timeline.addEventListener('click', function (e) {
    var c = e.target.closest('[data-id]');
    if (c) openEdit(c.dataset.id);
  });

  el.qpClose.addEventListener('click', hidePanel);
  el.qpUndo.addEventListener('click', function () {
    if (!qpUndo) return;
    restore(qpUndo);
    hidePanel(); renderAll(); toast('되돌렸어요');
  });

  el.sbWake.addEventListener('click', actWake);
  el.btnTheme.addEventListener('click', toggleTheme);
  $('#voiceCard').addEventListener('click', openVoiceSheet);
  el.memoMic.addEventListener('click', toggleMic);
  el.memoSave.addEventListener('click', function () { saveMemo(el.memoInput.value); });
  el.memoInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); saveMemo(el.memoInput.value); }
  });
  $('#prevDay').addEventListener('click', function () { ui.day = shiftDay(ui.day, -1); hidePanel(); renderAll(); });
  $('#nextDay').addEventListener('click', function () { ui.day = shiftDay(ui.day, 1); hidePanel(); renderAll(); });
  $('#openCal').addEventListener('click', openCal);

  el.sheetClose.addEventListener('click', closeSheet);
  el.backdrop.addEventListener('click', closeSheet);

  $$('.tb').forEach(function (b) { b.addEventListener('click', function () { setTab(b.dataset.tab); }); });
  $('#goSettings').addEventListener('click', function () { setTab('settings'); });

  $$('.rangebar button').forEach(function (b) {
    b.addEventListener('click', function () {
      ui.range = Number(b.dataset.range);
      $$('.rangebar button').forEach(function (x) { x.classList.toggle('on', x === b); });
      renderCharts();
    });
  });

  $('#copyLine').addEventListener('click', function () { copyText(lineText(state.child, ui.day), '카톡용 요약을 복사했어요'); });
  $('#copyLine2').addEventListener('click', function () { copyText(lineText(state.child, ui.day), '카톡용 요약을 복사했어요'); });
  $('#copyNotion').addEventListener('click', function () { copyText(notionMarkdown(state.child, ui.day), '노션에 붙여넣어 보세요'); });

  function toggleMode(childId) {
    state.modes[childId] = !isToddler(childId);
    save();
    renderAll();
    toast(CHILD[childId].emoji + ' ' + CHILD[childId].name + (state.modes[childId] ? ' · 유아 모드로 바꿨어요' : ' · 영아 모드로 돌아왔어요'));
  }
  el.modeAtti.addEventListener('click', function () { toggleMode('atti'); });
  el.modeDdiyong.addEventListener('click', function () { toggleMode('ddiyong'); });

  $('#saveBirth').addEventListener('click', function () {
    var a = el.birthAtti.value.trim(), d = el.birthDdiyong.value.trim();
    if (!a && !d) { toast('생일을 넣어주세요'); return; }
    if (a) state.birth.atti = a;
    if (d) state.birth.ddiyong = d;
    save(); renderAll();
    toast('생일을 저장했어요');
  });

  $('#saveWebhook').addEventListener('click', function () {
    state.settings.webhook = el.webhookUrl.value.trim();
    save(); renderSettings();
    toast(state.settings.webhook ? '주소를 저장했어요' : '주소를 비웠어요');
  });
  $('#syncNow').addEventListener('click', function () {
    state.settings.webhook = el.webhookUrl.value.trim();
    save(); syncNow(true);
  });
  el.autoSync.addEventListener('click', function () {
    state.settings.autoSync = !state.settings.autoSync;
    save();
    el.autoSync.setAttribute('aria-checked', state.settings.autoSync ? 'true' : 'false');
    toast(state.settings.autoSync ? '새 기록을 자동으로 보낼게요' : '자동 전송을 껐어요');
  });

  $('#exportBtn').addEventListener('click', function () {
    var data = JSON.stringify({ app: 'baby_one', exportedAt: new Date().toISOString(), state: state }, null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '띠아네기록_' + dayKey() + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('백업 파일을 내려받았어요');
  });
  $('#importFile').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var parsed = JSON.parse(String(fr.result));
        var s = parsed.state || parsed;
        if (!s.data) throw new Error('bad');
        state = s;
        state.settings = Object.assign({ webhook: '', autoSync: false, lastSync: null }, state.settings || {});
        ORDER.forEach(function (id) {
          if (!state.data[id] || !Array.isArray(state.data[id].records)) state.data[id] = { records: [] };
        });
        state.modes = Object.assign({ atti: false, ddiyong: true }, state.modes || {});
        if (!CHILD[state.child]) state.child = 'atti';
        save(); renderAll(); toast('복원했어요');
      } catch (err) { toast('파일을 읽을 수 없어요'); }
    };
    fr.readAsText(f);
    e.target.value = '';
  });

  var clearArmed = false, clearTimer = null;
  $('#clearBtn').addEventListener('click', function () {
    var btn = this;
    if (!clearArmed) {
      clearArmed = true;
      btn.textContent = '정말 다 지울까요? 한 번 더';
      clearTimeout(clearTimer);
      clearTimer = setTimeout(function () { clearArmed = false; btn.textContent = '모두 지우기'; }, 4000);
      return;
    }
    clearArmed = false;
    btn.textContent = '모두 지우기';
    state.data = { atti: { records: [] }, ddiyong: { records: [] } };
    save(); renderAll(); toast('모든 기록을 지웠어요');
  });

  /* ---------------- boot ---------------- */
  applyTheme();
  renderAll();
  setInterval(tick, 1000);

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  /* 테스트 훅 */
  window.__babyone = {
    state: state, ui: ui,
    lineText: lineText, notionMarkdown: notionMarkdown,
    setChild: function (id) { state.child = id; save(); renderAll(); },
    addDemo: function (seed) { seed(state, ui); save(); renderAll(); }
  };
})();
