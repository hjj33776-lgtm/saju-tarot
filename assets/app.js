/* 팔자나침반 · 화면 조립
 * 서버 호출 없음. 상태는 메모리에만 두고, 테마 설정만 localStorage에 저장한다.
 */
(function () {
  'use strict';
  var S = window.PC.saju, A = window.PC.astro, TAROT = window.PC.tarot, TXT = window.PC_TEXT, ART = window.PC_ART;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  var nf = function (n, d) { return Number(n).toFixed(d === undefined ? 1 : d); };

  var state = {
    theme: 'gold', view: 'saju', calendar: 'solar', gender: 'm',
    chart: null, ghA: null, ghB: null, ghGender: { a: 'm', b: 'f' },
    session: null, reading: null, stage: 'idle'
  };

  /* ── 테마 ─────────────────────────────── */
  function applyTheme(t, persist) {
    state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    $$('.th').forEach(function (b) {
      var on = b.dataset.themeBtn === t;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'gold' ? '#0B0814' : t === 'editorial' ? '#FBF8F1' : '#F6F2FF');
    if (persist) { try { localStorage.setItem('pc-theme', t); } catch (e) {} }
    refreshArt();
  }
  function paintDeck() {
    /* 덱 5장에 카드 뒷면 아트를 입힌다 — 셔플 모션이 '빈 사각형'이 아니라 실제 카드로 보이도록 */
    $$('#shuffleBtn .deck-card').forEach(function (el, i) {
      el.innerHTML = ART.cardBack({ theme: state.theme, suffix: 'deck' + i });
    });
  }
  function refreshArt() {
    paintDeck();
    renderDaily();
    renderHeroCards();
    if (state.stage !== 'idle') renderFan(true);
    renderSlots();
    if (state.reading) renderReading(state.reading);
    if (state.chart) renderSaju(state.chart, true);
  }

  /* ── 탭 ───────────────────────────────── */
  function goView(v, opts) {
    state.view = v;
    $$('.tab').forEach(function (b) {
      var on = b.dataset.view === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.view').forEach(function (s) { s.hidden = s.id !== 'view-' + v; });
    var notes = {
      saju: '생년월일시만 넣으면 만세력 4주가 바로 나옵니다.',
      gunghap: '두 사람의 원국을 같은 기준으로 비교합니다.',
      tarot: '카드를 섞고, 직접 골라 뒤집어 보세요.',
      guide: '절기·시간 보정·용신의 한계까지 전부 공개합니다.'
    };
    $('#tabNote').textContent = notes[v] || '';
    if (opts && opts.hash !== false) {
      try { history.replaceState(null, '', '#' + v); } catch (e) {}
    }
    if (opts && opts.scroll) {
      var y = $('#tabbar').getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
    if (v === 'guide') buildTermTable();
  }

  /* ── 토스트 ───────────────────────────── */
  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2400);
  }

  /* ── 히어로 아트 ──────────────────────── */
  function compassTicks() {
    var g = $('.compass-ticks'); if (!g) return;
    var s = '';
    for (var i = 0; i < 72; i++) {
      var a = i * 5 * Math.PI / 180, long = i % 6 === 0;
      var r1 = long ? 96 : 100, r2 = 104;
      s += '<line x1="' + (160 + Math.cos(a) * r1).toFixed(1) + '" y1="' + (160 + Math.sin(a) * r1).toFixed(1) +
        '" x2="' + (160 + Math.cos(a) * r2).toFixed(1) + '" y2="' + (160 + Math.sin(a) * r2).toFixed(1) +
        '" stroke-width="' + (long ? 1.4 : .6) + '" stroke-opacity="' + (long ? .8 : .45) + '"/>';
    }
    g.innerHTML = s;
  }
  function renderHeroCards() {
    var wrap = $('#heroCard'); if (!wrap) return;
    var deck = TAROT.buildDeck();
    var picks = [deck[0], deck[19], deck[6]];
    wrap.innerHTML = picks.map(function (c, i) {
      return '<span>' + ART.cardFace(c, { theme: state.theme, suffix: 'hero' + i }) + '</span>';
    }).join('');
  }
  function renderDaily() {
    var box = $('#dailyCard'), label = $('#dailyLabel');
    if (!box) return;
    var d = new Date();
    var key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    var p = TAROT.dailyCard(key, state.theme);
    if (!p) return;
    box.innerHTML = ART.cardFace(p.card, { theme: state.theme, reversed: p.reversed, suffix: 'daily' });
    label.textContent = p.card.ko + (p.reversed ? ' 역방향' : ' 정방향');
    $('#dailyBtn').onclick = function () {
      goView('tarot', { scroll: true });
      startSession('today', null, true);
      toast('오늘의 카드로 리딩을 열었습니다');
    };
  }

  /* ── 셀렉트 채우기 ────────────────────── */
  function fillSelects() {
    var years = [], i;
    for (i = 2050; i >= 1900; i--) years.push(i);
    var yearOpts = years.map(function (y) { return '<option value="' + y + '"' + (y === 1992 ? ' selected' : '') + '>' + y + '</option>'; }).join('');
    var monthOpts = [];
    for (i = 1; i <= 12; i++) monthOpts.push('<option value="' + i + '"' + (i === 2 ? ' selected' : '') + '>' + i + '월</option>');
    var hourOpts = ['<option value="">선택</option>'];
    for (i = 0; i < 24; i++) hourOpts.push('<option value="' + i + '"' + (i === 12 ? ' selected' : '') + '>' + (i < 10 ? '0' : '') + i + '시</option>');
    var minOpts = ['<option value="">00</option>'];
    for (i = 0; i < 60; i++) minOpts.push('<option value="' + i + '"' + (i === 0 ? ' selected' : '') + '>' + (i < 10 ? '0' : '') + i + '분</option>');

    ['by', 'ay', 'by2'].forEach(function (id) { var el = document.getElementById(id); if (el) el.innerHTML = yearOpts; });
    ['bm', 'am', 'bm2'].forEach(function (id) { var el = document.getElementById(id); if (el) el.innerHTML = monthOpts; });
    ['bh', 'ah', 'bh2'].forEach(function (id) { var el = document.getElementById(id); if (el) el.innerHTML = hourOpts.join(''); });
    ['bmin', 'amin', 'bmin2'].forEach(function (id) { var el = document.getElementById(id); if (el) el.innerHTML = minOpts.join(''); });
    ['bd', 'ad', 'bd2'].forEach(function (id) { fillDays(id); });
  }
  var DAY_IDS = { bd: ['by', 'bm'], ad: ['ay', 'am'], bd2: ['by2', 'bm2'] };
  function fillDays(id, lunar) {
    var el = document.getElementById(id); if (!el) return;
    var cur = el.value || 17;
    var pair = DAY_IDS[id] || ['by', 'bm'];
    var y = parseInt((document.getElementById(pair[0]) || {}).value || 2000, 10);
    var m = parseInt((document.getElementById(pair[1]) || {}).value || 2, 10);
    var lunarMode = typeof lunar === 'boolean' ? lunar : (id === 'bd' ? state.calendar === 'lunar' : false);
    var max = lunarMode ? 30 : new Date(Date.UTC(y, m, 0)).getUTCDate();
    var opts = '';
    for (var i = 1; i <= max; i++) {
      var sel = String(i) === String(cur) || (!cur && i === 17) || (parseInt(cur, 10) > max && i === max);
      opts += '<option value="' + i + '"' + (sel ? ' selected' : '') + '>' + i + '일</option>';
    }
    el.innerHTML = opts;
  }

  function readDate(prefix) {
    var g = function (suffix) { return document.getElementById(prefix + suffix); };
    return {
      y: parseInt(g('y').value, 10), m: parseInt(g('m').value, 10), d: parseInt(g('d').value, 10)
    };
  }
  function readForm() {
    var dt = readDate('b');
    var noHour = $('#noHour').checked;
    var h = $('#bh').value === '' ? 12 : parseInt($('#bh').value, 10);
    var mi = $('#bmin').value === '' ? 0 : parseInt($('#bmin').value, 10);
    var lonSel = $('#lon').value, lonCustom = $('#lonCustom');
    var lon = parseFloat(lonSel);
    if (lonSel === 'custom' && lonCustom && lonCustom.value !== '') lon = parseFloat(lonCustom.value);
    return {
      calendar: state.calendar, leap: $('#leap').checked,
      y: dt.y, m: dt.m, d: dt.d,
      hourKnown: !noHour, hour: h, minute: mi,
      gender: state.gender,
      longitude: lon,
      trueSolar: $('#trueSolar').checked,
      jasi: $('#jasi').value
    };
  }
  function dateHint() {
    var dt = readDate('b');
    var hint = $('#dateHint');
    if (!dt.y || !dt.m || !dt.d) { hint.textContent = '—'; return; }
    try {
      var cal = new window.KoreanLunarCalendar();
      if (state.calendar === 'solar') {
        if (!cal.setSolarDate(dt.y, dt.m, dt.d)) throw new Error('x');
        var l = cal.getLunarCalendar();
        hint.innerHTML = '양력 <b>' + dt.y + '.' + pad(dt.m) + '.' + pad(dt.d) + '</b> · 음력 ' + l.year + '년 ' + (l.intercalation ? '윤' : '') + l.month + '월 ' + l.day + '일';
      } else {
        if (!cal.setLunarDate(dt.y, dt.m, dt.d, $('#leap').checked)) throw new Error('x');
        var s = cal.getSolarCalendar();
        hint.innerHTML = '음력 <b>' + dt.y + '년 ' + ($('#leap').checked ? '윤' : '') + dt.m + '월 ' + dt.d + '일</b> · 양력 ' + s.year + '.' + pad(s.month) + '.' + pad(s.day);
      }
    } catch (e) {
      hint.innerHTML = '<span style="color:var(--bad)">그 날짜는 음력·양력 범위(1900~2050)를 벗어납니다. 확인해 주세요.</span>';
    }
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function timeHint() {
    var el = $('#timeHint');
    if ($('#noHour').checked) { el.textContent = '시간을 모르면 시주(두 글자) 없이 여섯 글자로 봅니다. 시주에 기대는 해석은 낮춰서 표시합니다.'; return; }
    var dt = readDate('b');
    var h = $('#bh').value === '' ? 12 : parseInt($('#bh').value, 10);
    var mi = $('#bmin').value === '' ? 0 : parseInt($('#bmin').value, 10);
    try {
      var opts = readForm();
      var chart = S.compute(opts);
      var near = chart.meta.termNear;
      var html = '당시 표준시 <b>' + esc(chart.meta.stdLabel) + '</b> 기준입니다. ';
      if (opts.trueSolar) {
        html += '진태양시 보정 <b>' + (chart.meta.offsetMin >= 0 ? '+' : '') + nf(chart.meta.offsetMin, 0) + '분</b> → 태양시 ' +
          esc(chart.meta.trueSolarText.split(' ')[1]) + ' 기준으로 시주를 정합니다.';
      } else {
        html += '표준시를 그대로 써서 시주를 정합니다(태양시는 참고로 ' + esc(chart.meta.trueSolarText.split(' ')[1]) + ').';
      }
      html += ' 절기(년주·월주)는 절입 시각을 그대로 비교하고, 진태양시는 일주·시주에만 적용합니다.';
      if (near && Math.abs(near.gap) <= 40) {
        html += ' <b style="color:var(--warn)">절입 경계 주의</b> — ' + near.name + ' ' + near.text.slice(11) +
          (near.gap >= 0 ? ' 이후 ' : ' 이전 ') + Math.abs(Math.round(near.gap)) + '분입니다.';
      }
      el.innerHTML = html;
    } catch (e) { el.textContent = '—'; }
  }

  /* ── 사주 렌더 ────────────────────────── */
  function shortDate(d) { return d.y >= 2100 ? d.y + '.' + d.m : "'" + String(d.y).slice(2) + '.' + d.m; }
  function chartAt(ms, input) {
    var p = S.partsKST(ms);
    var inp = Object.assign({}, input, {
      calendar: 'solar', leap: false, y: p.y, m: p.m, d: p.d,
      hourKnown: true, hour: p.h, minute: p.mi, trueSolar: false
    });
    return S.compute(inp);
  }
  function termSplitBox(chart) {
    var t = chart.meta.termSameDayNoHour;
    if (!t) return '';
    try {
      var before = chartAt(t.ms - 60000, chart.input);
      var after = chartAt(t.ms + 60000, chart.input);
      var fmt = function (c) {
        return S.ganji(c.pillars.year.stem, c.pillars.year.branch) + '년 ' +
          S.ganji(c.pillars.month.stem, c.pillars.month.branch) + '월';
      };
      return '<div class="warnbox"><b>시간 미상 + 절입일</b> — ' + t.name + ' ' +
        pad(t.kst.m) + '.' + pad(t.kst.d) + ' ' + pad(t.kst.h) + ':' + pad(t.kst.mi) +
        '에 절기가 바뀌는 날입니다. 출생 시간을 모르면 년주·월주를 하나로 확정할 수 없습니다. ' +
        '절입 전이면 <b>' + fmt(before) + '</b>, 절입 후면 <b>' + fmt(after) + '</b>입니다. ' +
        '절입 전후 두 명식을 각각 확인하고, 가능하면 출생 시간을 확인해 다시 계산하세요.</div>';
    } catch (e) { return ''; }
  }
  var cache = {};
  function renderSaju(chart, isRefresh) {
    var box = $('#sajuResult');
    var el = function (i) { return 'el' + i; };
    var stemEl = function (s) { return S.STEM_EL[s]; };
    var branchEl = function (b) { return S.BRANCH_EL[b]; };
    var pill = [];
    var labels = ['년', '월', '일', '시'];
    var order = ['year', 'month', 'day', 'hour'];
    order.forEach(function (k, i) {
      var p = chart.pillars[k];
      if (!p) {
        pill.push('<div class="pil empty"><div class="plabel">' + labels[i] + '주</div><div class="pgod">—</div>' +
          '<div class="phz">미상</div><div class="pko">시간 모름</div><div class="pji">시주 없이 6글자로 해석</div></div>');
        return;
      }
      var jj = S.JIJANGAN[p.branch].map(function (x) { return S.STEMS[x]; }).join(' ');
      pill.push('<div class="pil">' +
        '<div class="plabel">' + labels[i] + '주</div>' +
        '<div class="pgod" title="십신 — 여덟 글자와 ‘나(일간)’의 관계를 열 가지 이름(비견·식신·정재 등)으로 부른 것입니다.">' + (chart.stemGods[i] === '일간' ? '일간 · 나' : chart.stemGods[i]) + '</div>' +
        '<div class="phz ' + el(stemEl(p.stem)) + '">' + S.STEMS[p.stem] + '</div>' +
        '<div class="pko">' + S.STEM_KO[p.stem] + S.EL[stemEl(p.stem)] + '</div>' +
        '<div class="phz ' + el(branchEl(p.branch)) + '">' + S.BRANCHES[p.branch] + '</div>' +
        '<div class="pko">' + S.BRANCH_KO[p.branch] + S.EL[branchEl(p.branch)] + '</div>' +
        '<div class="pji" title="지장간 — 지지 안에 숨어 있는 천간. 겉으로 드러나지 않은 기운을 봅니다.">지장간(정기부터) ' + jj + '<br>지지 ' + (chart.branchGods[i] || '') + '</div>' +
        '<div class="pus" title="12운성 — 그 글자의 기운이 얼마나 왕성한지 12단계(장생~양)로 본 것입니다.">' + (chart.unseong[i] || '') + '</div>' +
        '</div>');
    });

    var tags = [
      '<span class="tag on">' + (chart.gender === 'm' ? '남' : '여') + '</span>',
      '<span class="tag on">' + chart.meta.jasiText.split('(')[0].trim() + '</span>',
      '<span class="tag' + (chart.trueSolar ? ' on' : '') + '">' + (chart.trueSolar ? '진태양시' : '표준시') + '</span>',
      !chart.meta.hourKnown ? '<span class="tag">시주 미상</span>' : '',
      chart.meta.termSameDayNoHour ? '<span class="tag" style="color:var(--warn);border-color:var(--warn)">년주·월주 미확정</span>' : ''
    ].join('');

    var dtText = chart.input.calendar === 'lunar' ? '음력 ' + chart.input.y + '.' + pad(chart.input.m) + '.' + pad(chart.input.d) + (chart.input.leap ? ' (윤달)' : '') : '양력 ' + chart.solar.y + '.' + pad(chart.solar.m) + '.' + pad(chart.solar.d);
    var sub = (chart.input.calendar === 'lunar' ? dtText + ' → 양력 ' + chart.meta.solarText : '양력 ' + chart.meta.solarText + ' · 음력 ' + chart.meta.lunarText) +
      (chart.meta.hourKnown ? ' · ' + chart.meta.clockText.slice(11) : ' · 시간 모름');

    // 오행
    var maxC = Math.max.apply(null, chart.counts), totalC = chart.counts.reduce(function (a, b) { return a + b; }, 0) || 1;
    var maxW = Math.max.apply(null, chart.weighted), totalW = chart.totalW || 1;
    var bars = S.EL.map(function (name, i) {
      return '<div class="bar-row"><span class="bn ' + el(i) + '">' + name + '</span>' +
        '<span class="bt"><span class="bf" style="width:' + (100 * chart.weighted[i] / maxW).toFixed(1) + '%;background:var(--e' + i + ')"></span></span>' +
        '<span class="bv">' + chart.counts[i] + '개 · ' + nf(chart.weighted[i]) + '</span></div>';
    }).join('');
    var miss = S.EL.filter(function (n, i) { return chart.counts[i] === 0; });
    var strong = S.EL.filter(function (n, i) { return chart.counts[i] >= 3; });

    // 강약·용신
    var y = chart.yongsin;

    // 카드
    var cards = chart.cards.map(function (c) {
      return '<article class="read-card">' +
        '<div class="rc-top"><span class="rc-tag">' + esc(c.label) + '</span></div>' +
        '<h4>' + esc(c.title) + '</h4>' +
        '<p>' + esc(c.body) + '</p>' +
        '<div class="ev"><span class="ev-lbl">근거</span>' +
        c.evidence.map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('') + '</div></article>';
    }).join('');

    // 대운
    var dw = chart.daewun;
    var dwCells = dw.list.map(function (d) {
      var now = dw.current && dw.current.n === d.n;
      return '<div class="dw-cell' + (now ? ' now' : '') + '"><div class="age">' + d.fromAge + '~' + d.toAge + '세</div>' +
        '<div class="hz">' + S.ganji(d.stem, d.branch) + '</div><div class="god">' + d.god + '</div>' +
        '<div class="yr">' + shortDate(d.fromDate) + '~' + shortDate({ y: d.fromDate.y + 10, m: d.fromDate.m }) + '</div></div>';
    }).join('');

    // 세운
    var sw = chart.sewoon.map(function (s) {
      return '<div class="sw"><div class="sw-y">' + s.year + ' · ' + S.ganji(s.stem, s.branch) + '</div>' +
        '<h4>' + s.god + '의 해</h4><p>' + esc(s.flow) + '</p>' +
        '<div class="sw-rel"><span>천간 ' + s.god + ' · 지지 ' + s.godBranch + '</span>' +
        (s.relations.length ? s.relations.map(function (r) { return '<span>' + esc(r) + '</span>'; }).join('') : '<span>일지·월지와 직접 충·합 없음</span>') +
        '</div></div>';
    }).join('');

    // 신살
    var ss = chart.sinsal.length ? chart.sinsal.map(function (s) {
      return '<div class="ss"><div class="ss-h"><b>' + s.name + '</b><i>' + s.hanja + '</i><span class="lb">' + s.tag + '</span></div>' +
        '<p>' + esc(s.desc) + '</p><div class="ev">' + s.evidence.map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('') + '</div></div>';
    }).join('') : '<p class="hint">이 원국에서 잡히는 대표 신살은 없습니다. 신살이 없다고 나쁜 것은 아니며, 십신·오행 배치로 보는 편이 정확합니다.</p>';

    // 오늘
    var today = S.today(chart);

    box.innerHTML =
      '<div class="result-head"><div><h2>' + chart.solar.y + '년 ' + chart.solar.m + '월 ' + chart.solar.d + '일생 · ' + (chart.gender === 'm' ? '남' : '여') + '</h2>' +
      '<p class="sub">' + sub + '</p></div><div class="tags">' + tags + '</div></div>' +

      '<div class="panel pillars-panel"><div class="pillars">' + pill.join('') + '</div>' +
      termSplitBox(chart) +
      (chart.meta.termNear && Math.abs(chart.meta.termNear.gap) <= 40
        ? '<div class="warnbox"><b>절입 경계</b> — 이 출생은 ' + chart.meta.termNear.name + ' ' + chart.meta.termNear.text +
          ' 기준 ' + (chart.meta.termNear.gap >= 0 ? '이후 ' : '이전 ') + Math.abs(Math.round(chart.meta.termNear.gap)) +
          '분입니다. 절기와 같은 분에 태어났다면 초 단위로 다시 확인해 보세요. 년주·월주가 달라질 수 있습니다.</div>' : '') +
      '<div class="meta-line">' +
      '<span>사주년 <b>' + chart.sajuYear + ' ' + S.ganji(chart.pillars.year.stem, chart.pillars.year.branch) + '</b> (입춘 기준)</span>' +
      '<span>월 경계 <b>' + chart.meta.monthTermName + ' ' + chart.meta.monthTermText + '</b></span>' +
      '<span>진태양시 <b>' + chart.meta.trueSolarText + '</b> (' + (chart.meta.offsetMin >= 0 ? '+' : '') + nf(chart.meta.offsetMin, 0) + '분)</span>' +
      '<span>일간 <b>' + S.STEMS[chart.dayStem] + ' ' + S.STEM_KO[chart.dayStem] + S.EL[S.STEM_EL[chart.dayStem]] + '</b></span>' +
      '<span>당시 표준시 <b>' + esc(chart.meta.stdLabel) + '</b></span>' +
      '</div></div>' +

      '<div class="grid2">' +
      '<div class="panel block"><h3><span class="k">오행</span>세력 분포</h3><div class="bars">' + bars + '</div>' +
      '<p class="ynote">' + (strong.length ? '<b>' + strong.join('·') + '</b> 기운이 강합니다. ' : '') +
      (miss.length ? '<b>' + miss.join('·') + '</b> 기운은 여덟 글자에 없습니다. ' : '') +
      '괄호 안은 글자 수와 지장간까지 가중한 세력값입니다. 부족한 오행은 대운·세운에서 채워지기도 합니다.</p></div>' +

      '<div class="panel block"><h3><span class="k">강약</span>일간 세력과 용신 후보</h3>' +
      '<div class="pick"><span class="pbig">' + chart.strength.level + '<small>' + chart.strength.score + '점</small></span>' +
      '<span class="badge ' + (chart.strength.level === '신강' ? 'ok' : chart.strength.level === '신약' ? 'warn' : '') + '">' + chart.strength.monthNote + '</span></div>' +
      '<p class="hint">용신 후보 <b>' + y.primaryName + '</b> · 희신 <b>' + y.secondaryName + '</b> — ' + esc(y.reason) + '</p>' +
      '<p class="ynote">' + esc(y.note) + '</p></div></div>' +

      (chart.resolved && chart.resolved.warnings && chart.resolved.warnings.length
        ? '<div class="warnbox"><b>시계 보정</b> — ' + chart.resolved.warnings.map(esc).join(' ') +
          ' 서머타임 보정 후 기록 시각 ' + chart.meta.clockText.slice(11) + '을 기준으로 계산했습니다.</div>' : '') +
      (chart.meta.hourKnown ? '' : '<div class="warnbox"><b>시주 미상</b> — 아래 해석과 대운은 정오(12:00)를 임시 기준으로 계산한 결과입니다. 시간을 알면 결과가 달라질 수 있습니다.</div>') +
      '<div class="panel block"><h3><span class="k">해석</span>근거를 붙인 카드</h3><div class="read-grid">' + cards + '</div></div>' +

      '<div class="panel block"><h3><span class="k">대운</span>10년 흐름</h3>' +
      '<div class="dw-meta"><span>방향 <b>' + dw.dirText + '</b> (' + esc(dw.dirReason) + ')</span>' +
      '<span>대운수 <b>' + dw.startAge + '년' + (dw.startMonths ? ' ' + dw.startMonths + '개월' : '') + '</b></span>' +
      '<span>기준 절기 <b>' + dw.term.name + ' ' + dw.term.kst.y + '.' + pad(dw.term.kst.m) + '.' + pad(dw.term.kst.d) + '</b> (출생과 ' + dw.diffDays + '일 차 ÷ 3)</span>' +
      '<span>대운 시작 <b>' + dw.startDate.y + '년 ' + dw.startDate.m + '월</b>' + (dw.entered ? '' : ' (아직 미진입)') + '</span></div>' +
      '<div class="dw-wrap"><div class="dw">' + dwCells + '</div></div>' +
      '<p class="hint">대운은 월주에서 순행·역행으로 10년마다 옮겨 갑니다. 지금 나이 구간이 강조되어 있습니다. 표는 좌우로 밀어서 볼 수 있습니다.</p></div>' +

      '<div class="panel block"><h3><span class="k">세운</span>신년운세</h3><div class="sw-grid">' + sw + '</div></div>' +

      '<div class="panel block"><h3><span class="k">신살</span>원국에 붙은 별</h3><div class="sinsal-list">' + ss + '</div></div>' +

      '<div class="panel block"><h3><span class="k">오늘</span>일진과 내 원국</h3>' +
      '<div class="today-card"><div><div class="today-hz">' + today.text + '</div><div class="hint">' + today.date.y + '.' + pad(today.date.m) + '.' + pad(today.date.d) + ' 일진</div></div>' +
      '<div class="today-body"><p><b>' + today.god + '</b> 자리입니다. ' + esc(today.flow) + '</p>' +
      '<p class="hint">' + (today.relations.length ? today.relations.join(', ') + ' — 원국과 직접 맞물리는 날입니다.' : '일지와 직접 충·합은 없습니다.') + '</p></div></div></div>' +

      '<div class="notice"><b>계산 근거 안내.</b> 이 결과는 ' + chart.meta.clockText + ' 입력을 당시 표준시(' + esc(chart.meta.stdLabel) + ')로 절대 시각으로 옮긴 뒤, ' +
      (chart.trueSolar ? '진태양시 ' + chart.meta.trueSolarText + '로 보정하고, ' : '표준시 그대로 두고, ') +
      chart.meta.jasiText + ' 규칙으로 세운 것입니다. 월 경계는 ' + chart.meta.monthTermName + ' ' + chart.meta.monthTermText + '입니다. ' +
      (chart.meta.dst ? '서머타임 적용 기간(' + chart.meta.dst[0] + '~' + chart.meta.dst[1] + ')이라 1시간을 뺐습니다. ' : '') +
      (chart.meta.hourKnown ? '' : '시간을 모르면 시주를 비우고 정오(12:00)를 임시 기준으로 계산합니다. 시주에 기대는 해석(자녀·말년·직업 세부)은 신뢰도를 낮춰 읽으세요. ') +
      '사주·타로는 참고용 해석이며 의료·법률·투자 판단의 근거가 아닙니다.</div>' +

      '<div class="actions"><button class="btn ghost" id="printSaju" type="button">A4 요약 인쇄 / PDF 저장</button>' +
      '<button class="btn ghost" id="editSaju" type="button">입력 수정</button></div>';

    $('#printSaju').onclick = function () { printSaju(chart); };
    $('#editSaju').onclick = function () { window.scrollTo({ top: $('#sajuForm').getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' }); };
    state.chart = chart;
    if (!isRefresh) {
      var top = $('#sajuResult').getBoundingClientRect().top + window.scrollY - 150;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }

  /* ── A4 인쇄 ──────────────────────────── */
  function printSaju(chart) {
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var pills = ['year', 'month', 'day', 'hour'].map(function (k, i) {
      var p = chart.pillars[k], lbl = ['년주', '월주', '일주', '시주'][i];
      if (!p) return '<div class="ps-pil"><span>' + lbl + '</span><b>—</b><span>미상</span></div>';
      return '<div class="ps-pil"><span>' + lbl + ' · ' + (chart.stemGods[i] === '일간' ? '나' : chart.stemGods[i]) + '</span>' +
        '<b>' + S.STEMS[p.stem] + S.BRANCHES[p.branch] + '</b><span>' + S.STEM_KO[p.stem] + S.EL[S.STEM_EL[p.stem]] + ' · ' + S.BRANCH_KO[p.branch] + S.EL[S.BRANCH_EL[p.branch]] + '</span></div>';
    }).join('');
    var boxes = chart.cards.map(function (c) {
      return '<div class="ps-card"><h3>' + esc(c.label) + ' — ' + esc(c.title) + '</h3><p>' + esc(c.body) + '</p>' +
        '<div class="evp">근거: ' + c.evidence.map(esc).join(' / ') + '</div></div>';
    }).join('');
    var dwRows = chart.daewun.list.map(function (d) {
      return d.fromAge + '~' + d.toAge + '세 ' + S.ganji(d.stem, d.branch) + '(' + d.god + ')';
    }).join(' · ');
    var html =
      '<div class="ps-head"><h1>팔자나침반 — 사주 요약</h1>' +
      '<div class="ps-sub">' + chart.meta.solarText + ' · ' + (chart.gender === 'm' ? '남' : '여') +
      ' · ' + (chart.meta.hourKnown ? chart.meta.clockText.slice(11) + ' (태양시 ' + chart.meta.trueSolarText.slice(11) + ')' : '시간 모름') + '<br>' +
      '음력 ' + chart.meta.lunarText + ' · ' + chart.meta.jasiText + '</div></div>' +
      '<div class="ps-pillars">' + pills + '</div>' +
      '<div class="ps-sec"><h2>오행 · 강약</h2><div class="ps-rows">' +
      '<div class="ps-box"><h3>오행(글자 수 / 가중)</h3><p>' + S.EL.map(function (n, i) { return n + ' ' + chart.counts[i] + '/' + nf(chart.weighted[i]); }).join(' · ') + '</p>' +
      '<div class="evp">' + esc(chart.strength.monthNote) + '</div></div>' +
      '<div class="ps-box"><h3>일간 ' + chart.strength.level + ' ' + chart.strength.score + '점 · 용신 ' + chart.yongsin.primaryName + ' / 희신 ' + chart.yongsin.secondaryName + '</h3>' +
      '<p>' + esc(chart.yongsin.reason) + '</p><div class="evp">간이 억부법 — 조후 미반영</div></div></div></div>' +
      '<div class="ps-sec"><h2>해석 (근거 포함)</h2><div class="ps-cards">' + boxes + '</div></div>' +
      '<div class="ps-sec"><h2>대운 · 세운</h2><div class="ps-box"><h3>' + chart.daewun.dirText + ' · 대운수 ' + chart.daewun.startAge + '년</h3>' +
      '<p>' + dwRows + '</p><div class="evp">2026 ' + S.ganji(chart.sewoon[0].stem, chart.sewoon[0].branch) + ' ' + chart.sewoon[0].god + ' / 2027 ' + S.ganji(chart.sewoon[1].stem, chart.sewoon[1].branch) + ' ' + chart.sewoon[1].god + '</div></div></div>' +
      '<div class="ps-foot">팔자나침반 · 참고용 해석입니다. 의료·법률·투자 판단의 근거가 아닙니다. 절기는 태양 겉보기 황경으로 계산했고 월 경계는 ' + chart.meta.monthTermName + ' ' + chart.meta.monthTermText + '입니다. 입력값은 서버로 전송되지 않았습니다.</div>';
    var sheet = $('#printSheet');
    sheet.innerHTML = html;
    window.print();
  }
  function stripTags(t) { return String(t || '').replace(/<[^>]*>/g, ''); }
  function printTarot(rd) {
    var cards = rd.items.map(function (it) {
      return '<div class="ps-tc">' + ART.cardFace(it.card, { theme: 'editorial', reversed: it.reversed, suffix: 'pr' }) +
        '<b>' + esc(it.position) + '</b><span>' + esc(it.card.ko) + (it.reversed ? ' 역' : ' 정') + '</span></div>';
    }).join('');
    var html = '<div class="ps-head"><h1>팔자나침반 — 타로 리딩</h1>' +
      '<div class="ps-sub">' + rd.spread.name + ' · ' + new Date().toLocaleDateString('ko-KR') + '<br>' + esc(rd.spread.desc) + '</div></div>' +
      '<div class="ps-tarot-cards">' + cards + '</div>' +
      '<div class="ps-sec"><h2>카드별 해석</h2><div class="ps-cards">' + rd.items.map(function (it) {
        return '<div class="ps-card"><h3>' + esc(it.position) + ' — ' + esc(it.card.ko) + ' (' + (it.reversed ? '역방향' : '정방향') + ')</h3>' +
          '<p><b>① 핵심 상징</b> ' + esc(it.symbol) + '</p>' +
          '<p><b>② 이 자리에서</b> ' + esc(stripTags(it.fit)) + '</p>' +
          '<p><b>③ 오늘 할 일</b> ' + esc(it.advice || '') + '</p>' +
          (it.caution ? '<p class="ps-cav">' + esc(it.caution) + '</p>' : '') +
          '<div class="evp">' + esc(it.keywords.join('·')) + '</div></div>';
      }).join('') + '</div></div>' +
      '<div class="ps-sec"><h2>종합' + (rd.verdict ? ' — ' + esc(rd.verdict.label) : '') + '</h2><div class="ps-box"><p>' + esc(rd.summary) + (rd.verdict ? ' ' + esc(rd.verdict.text) : '') + '</p>' +
        '<ul class="ps-points">' +
        '<li><b>흐름</b> ' + esc(rd.flow || '') + '</li>' +
        '<li><b>균형</b> ' + esc(rd.balance || '') + '</li>' +
        '<li><b>결론</b> ' + esc(rd.conclusion || '') + '</li>' +
        '<li><b>주의</b> ' + esc(rd.mistake || '') + '</li>' +
        '</ul>' +
        ((rd.actions && rd.actions.length) ? '<p class="ps-do"><b>오늘 바로 할 일</b> ' + rd.actions.map(esc).join(' / ') + '</p>' : '') +
        '</div></div>' +
      '<div class="ps-foot">팔자나침반 · 참고용 해석입니다. 카드 아트는 자체 제작 SVG이며, 뽑은 카드는 서버로 전송되지 않습니다.</div>';
    $('#printSheet').innerHTML = html;
    window.print();
  }

  /* ── 궁합 ─────────────────────────────── */
  function ghInput(prefix, gender) {
    var yEl = document.getElementById(prefix === 'a' ? 'ay' : 'by2');
    var mEl = document.getElementById(prefix === 'a' ? 'am' : 'bm2');
    var dEl = document.getElementById(prefix === 'a' ? 'ad' : 'bd2');
    var hEl = document.getElementById(prefix === 'a' ? 'ah' : 'bh2');
    var miEl = document.getElementById(prefix === 'a' ? 'amin' : 'bmin2');
    var noHour = document.getElementById(prefix === 'a' ? 'anoHour' : 'bnoHour').checked;
    return {
      calendar: 'solar', leap: false,
      y: parseInt(yEl.value, 10), m: parseInt(mEl.value, 10), d: parseInt(dEl.value, 10),
      hourKnown: !noHour, hour: hEl.value === '' ? 12 : parseInt(hEl.value, 10),
      minute: miEl.value === '' ? 0 : parseInt(miEl.value, 10),
      gender: gender, longitude: 126.978, trueSolar: true, jasi: 'tong'
    };
  }
  function computeGunghap() {
    var box = $('#ghResult');
    try {
      var A1 = S.compute(ghInput('a', state.ghGender.a));
      var B1 = S.compute(ghInput('b', state.ghGender.b));
      var c = S.compat(A1, B1);
      state.ghA = A1; state.ghB = B1;
      var dash = 2 * Math.PI * 54 * (c.score / 100);
      var ring = '<svg viewBox="0 0 132 132" width="132" height="132" aria-hidden="true">' +
        '<circle cx="66" cy="66" r="54" fill="none" stroke="var(--line)" stroke-width="9"/>' +
        '<circle cx="66" cy="66" r="54" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" ' +
        'stroke-dasharray="' + dash.toFixed(1) + ' ' + (2 * Math.PI * 54).toFixed(1) + '"/></svg>';
      var setPil = function (ch, name) {
        return '<div class="pair-set"><h4>' + name + ' · ' + ch.meta.solarText + ' · ' + (ch.gender === 'm' ? '남' : '여') + '</h4>' +
          '<div class="pp">' + ['year', 'month', 'day', 'hour'].map(function (k, i) {
            var p = ch.pillars[k];
            return '<div>' + (p ? S.STEMS[p.stem] + S.BRANCHES[p.branch] : '—') + '<span>' + ['년', '월', '일', '시'][i] + '</span></div>';
          }).join('') + '</div></div>';
      };
      box.innerHTML =
        '<div class="panel"><div class="score-wrap"><div class="score-ring">' + ring +
        '<div class="sc"><b>' + c.score + '</b><i>참고 지표</i></div></div>' +
        '<div class="score-body"><h3>' + (c.score >= 75 ? '맞물리는 지점이 많은 조합' : c.score >= 55 ? '노력으로 맞출 수 있는 조합' : '부딪히는 지점을 먼저 정해야 하는 조합') + '</h3>' +
        '<p>' + esc(c.text) + '</p></div></div>' +
        '<div class="gh-cards">' +
        '<div class="gh-card"><h4>일간의 관계 — ' + c.relation + '</h4><p>' + esc(c.notes[0]) + '</p></div>' +
        '<div class="gh-card"><h4>일지(배우자 자리) — ' + c.ilji + '</h4><p>' + esc(c.notes[1] || '') + '</p></div>' +
        '<div class="gh-card"><h4>오행 보완</h4><p>' + (c.fills.length ? esc(c.fills.join(' / ')) : '서로 비어 있는 오행을 채워 주지는 않습니다. 같은 기운에 기대는 방식이 낫습니다.') + '</p></div>' +
        '</div>' +
        '<div class="pair-pillars">' + setPil(A1, 'A') + setPil(B1, 'B') + '</div>' +
        '<div class="ev" style="margin-top:16px"><span class="ev-lbl">근거</span>' + c.evidence.map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('') + '</div>' +
        '<p class="ynote">' + esc(c.note) + ' A·B 모두 서울 경도(126.978°E)·진태양시·통자시 기준으로 계산했습니다. 출생지가 다르면 결과가 달라질 수 있습니다.</p></div>';
      window.scrollTo({ top: Math.max(0, box.getBoundingClientRect().top + window.scrollY - 150), behavior: 'smooth' });
    } catch (e) {
      toast('날짜를 확인해 주세요 (' + e.message + ')');
    }
  }

  /* ── 타로 ─────────────────────────────── */
  function renderSpreads() {
    var grid = $('#spreadGrid');
    grid.innerHTML = window.PC_TAROT.SPREADS.map(function (s) {
      return '<button class="spread" data-spread="' + s.id + '" type="button">' +
        '<span class="sp-tag">' + s.tag + '</span><b>' + s.name + '</b><span>' + s.desc + '</span>' +
        '<span class="sp-n">' + s.cards + '장</span></button>';
    }).join('');
    $$('.spread', grid).forEach(function (b) {
      b.onclick = function () { startSession(b.dataset.spread); };
    });
  }
  function startSession(spreadId, shareCode, autoToday) {
    state.session = TAROT.newSession(spreadId);
    state.stage = 'shuffle';
    state.reading = null;
    $('#tarotReading').innerHTML = '';
    $$('.spread').forEach(function (b) { b.classList.toggle('is-on', b.dataset.spread === spreadId); });
    $('#tarotStage').hidden = false;
    $('#deckArea').hidden = false;
    $('#fanWrap').hidden = true;
    $('#flipBtn').hidden = true;
    $('#restartBtn').hidden = false;
    $('#slots').innerHTML = '';
    $('#stageTitle').textContent = state.session.spread.name + ' — 카드를 섞어 주세요';
    $('#stageHint').textContent = '78장을 섞은 뒤 22장이 펼쳐집니다. 그중 ' + state.session.spread.cards + '장을 고르세요.';
    $('#shuffleBtn').classList.remove('shuffling');
    renderSlots();
    var top = $('#tarotStage').getBoundingClientRect().top + window.scrollY - 150;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function shuffleNow() {
    var btn = $('#shuffleBtn');
    btn.classList.add('shuffling');
    setTimeout(function () {
      btn.classList.remove('shuffling');
      state.stage = 'pick';
      $('#deckArea').hidden = true;
      $('#fanWrap').hidden = false;
      $('#stageTitle').textContent = '카드를 골라 주세요';
      $('#stageHint').textContent = '부채꼴에서 ' + state.session.spread.cards + '장을 고르면 아래 자리에 놓입니다.';
      renderFan();
      renderSlots();
      $('#fanWrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
      // 덱이 흩어졌다 모인 뒤 부채꼴이 등장하는 흐름
    }, 900);
  }
  function renderFan(keepPicks) {
    var fan = $('#fan'); if (!fan || !state.session) return;
    fan.innerHTML = state.session.fan.map(function (item, i) {
      var picked = state.session.picks.some(function (p) { return p.fanIndex === i; });
      var ang = (i - (state.session.fan.length - 1) / 2) * 2.1;
      return '<button class="fan-card' + (picked ? ' picked' : '') + '" type="button" role="option" aria-selected="' + (picked ? 'true' : 'false') +
        '" data-i="' + i + '" style="--rot:' + ang.toFixed(2) + 'deg;--ty:' + (Math.abs(ang) * 1.1).toFixed(1) + 'px;--i:' + i + '" aria-label="' + (i + 1) + '번째 카드">' +
        '<span>' + ART.cardBack({ theme: state.theme, suffix: 'fan' + i }) + '</span></button>';
    }).join('');
    $$('.fan-card', fan).forEach(function (b) {
      b.onclick = function () { onPick(parseInt(b.dataset.i, 10)); };
    });
    fan.onkeydown = function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var list = $$('.fan-card:not(.picked)', fan);
      if (!list.length) return;
      var idx = list.indexOf(document.activeElement);
      e.preventDefault();
      var next = e.key === 'ArrowRight' ? Math.min(list.length - 1, idx + 1) : Math.max(0, idx - 1);
      list[next < 0 ? 0 : next].focus();
    };
    updateFanNote();
    if (keepPicks) renderSlots();
  }
  function onPick(i) {
    if (!state.session || state.session.picks.length >= state.session.spread.cards) return;
    var rec = TAROT.pick(state.session, i);
    if (!rec) return;
    var srcEl = $('.fan-card[data-i="' + i + '"]');
    var srcRect = srcEl ? srcEl.getBoundingClientRect() : null;
    renderFan();
    renderSlots();
    // 집은 카드가 자기 자리로 날아가는 모션 (모션 최소화 설정이면 생략)
    var slot = $$('#slots .slot')[state.session.picks.length - 1];
    if (srcRect && slot && !REDUCED) {
      var dst = slot.querySelector('.sc').getBoundingClientRect();
      flyCard(srcEl, srcRect, dst);
      slot.classList.add('land');
    }
    var nextCard = $('.fan-card:not(.picked)');
    if (nextCard) nextCard.focus();
    if (state.session.picks.length === state.session.spread.cards) {
      $('#flipBtn').hidden = false;
      $('#stageTitle').textContent = '준비되었습니다';
      $('#stageHint').textContent = '카드를 뒤집어 결과를 확인하세요.';
      $('#flipBtn').focus();
    }
  }
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* 부채꼴에서 집은 카드가 슬롯으로 날아가는 복제본 — 0.5초 뒤 스스로 사라진다 */
  function flyCard(srcEl, from, to) {
    try {
      var inner = srcEl.querySelector('span');
      if (!inner) return;
      var fly = document.createElement('div');
      fly.className = 'pf-fly';
      fly.innerHTML = inner.innerHTML;
      fly.style.left = from.left + 'px';
      fly.style.top = from.top + 'px';
      fly.style.width = from.width + 'px';
      fly.style.height = from.height + 'px';
      fly.style.transformOrigin = 'center';
      document.body.appendChild(fly);
      var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      var dy = (to.top + to.height / 2) - (from.top + from.height / 2);
      var sc = Math.min(1.15, to.height / from.height);
      var anim = fly.animate([
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + (dx * 0.55) + 'px,' + (dy * 0.55 - 40) + 'px) scale(' + (sc * 1.08) + ') rotate(-6deg)', opacity: 1, offset: 0.55 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sc + ') rotate(0deg)', opacity: 0.95 }
      ], { duration: 520, easing: 'cubic-bezier(.34,.72,.3,1)' });
      anim.onfinish = function () { fly.remove(); };
      setTimeout(function () { if (fly.parentNode) fly.remove(); }, 900);
    } catch (e) { /* 모션은 장식 — 실패해도 뽑기는 그대로 진행 */ }
  }

  function renderSlots() {
    var wrap = $('#slots'); if (!wrap) return;
    var s = state.session;
    if (!s) { wrap.innerHTML = ''; return; }
    var html = s.spread.positions.map(function (pos, i) {
      var p = s.picks[i];
      if (!p) {
        return '<div class="slot"><div class="sc"><span class="pos-n">' + (i + 1) + '</span></div><div class="cap">' + pos + '</div></div>';
      }
      var flipped = state.stage === 'reveal';
      return '<div class="slot filled' + (flipped ? ' flip' : '') + '">' +
        '<div class="sc"><span class="back">' + ART.cardBack({ theme: state.theme, suffix: 'slotback' + i }) + '</span>' +
        '<span class="front">' + ART.cardFace(p.card, { theme: state.theme, reversed: p.reversed, suffix: 'slot' + i }) + '</span></div>' +
        '<div class="cap">' + pos + '</div></div>';
    }).join('');
    wrap.innerHTML = html;
  }
  function flipAll() {
    if (!state.session || state.session.picks.length < state.session.spread.cards) return;
    state.stage = 'reveal';
    renderSlots();
    // 한 장씩 순서대로 뒤집힌다 (0.14초 간격)
    $$('#slots .slot').forEach(function (sl, k) {
      sl.style.setProperty('--flipd', REDUCED ? '0s' : (k * 0.14) + 's');
    });
    $('#fanWrap').hidden = true;
    $('#deckArea').hidden = true;
    $('#flipBtn').hidden = true;
    $('#stageTitle').textContent = state.session.spread.name + ' — 리딩 결과';
    $('#stageHint').textContent = '아래에서 카드별 해석과 종합을 확인하세요.';
    state.reading = TAROT.reading(state.session);
    var n = state.session.picks.length;
    var wait = REDUCED ? 120 : 620 + (n - 1) * 140;
    setTimeout(function () {
      renderReading(state.reading);
      var top = $('#tarotReading').getBoundingClientRect().top + window.scrollY - 150;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, wait);
  }
  function renderReading(rd) {
    var box = $('#tarotReading');
    var cards = rd.items.map(function (it, i) {
      return '<article class="rd-card" style="--i:' + i + '"><div class="art">' + ART.cardFace(it.card, { theme: state.theme, reversed: it.reversed, suffix: 'rd' + i }) + '</div>' +
        '<div class="body"><span class="pos">' + esc(it.position) + '</span><h4>' + esc(it.card.ko) + (it.reversed ? ' <span class="badge warn">역방향</span>' : '') + '</h4>' +
        '<div class="kw">' + it.keywords.map(function (k) { return '<span>' + esc(k) + '</span>'; }).join('') + '</div>' +
        '<div class="rd-sec"><h5><b>①</b> 카드의 핵심 상징</h5><p>' + esc(it.symbol) + '</p></div>' +
        '<div class="rd-sec"><h5><b>②</b> 이 자리에서</h5><p>' + it.fit + '</p></div>' +
        '<div class="rd-sec act"><h5><b>③</b> 오늘 할 일</h5><p>' + esc(it.advice) + '</p></div>' +
        (it.caution ? '<p class="rd-caution">' + esc(it.caution) + '</p>' : '') +
        '</div></article>';
    }).join('');
    var actions = (rd.actions || []).map(function (a, i) {
      return '<li><b>' + (i + 1) + '</b><span>' + esc(a) + '</span></li>';
    }).join('');
    box.innerHTML =
      '<div class="rd-head"><div><h2>' + esc(rd.spread.name) + ' 리딩</h2>' +
      '<p class="sub">' + esc(rd.spread.desc) + ' · ' + rd.items.length + '장 · ' + new Date().toLocaleDateString('ko-KR') + '</p></div>' +
      '<div class="tags"><span class="tag on">메이저 ' + rd.majors + '</span><span class="tag">역방향 ' + rd.reversals + '</span>' +
      (rd.domSuit && !rd.domSuit.tie ? '<span class="tag">' + window.PC_TAROT.SUITS.filter(function (s) { return s.key === rd.domSuit.key; })[0].ko + ' 우세</span>' : '') + '</div></div>' +
      (rd.verdict ? '<div class="verdict ' + rd.verdict.tone + '"><span class="v-label">' + esc(rd.verdict.label) + '</span><p>' + esc(rd.verdict.text) + '</p></div>' : '') +
      '<div class="rd-cards">' + cards + '</div>' +
      '<div class="panel rd-sum" style="--n:' + rd.items.length + '">' +
        '<div class="rd-sum-head"><h3>종합 리딩</h3><p>세 장을 겹쳐 읽은 결론입니다.</p></div>' +
        '<p class="rd-summary">' + esc(rd.summary) + '</p>' +
        '<ul class="rd-points">' +
          '<li><b>흐름</b><span>' + esc(rd.flow) + '</span></li>' +
          '<li><b>균형</b><span>' + esc(rd.balance) + '</span></li>' +
          '<li><b>결론</b><span>' + esc(rd.conclusion) + '</span></li>' +
          '<li><b>주의</b><span>' + esc(rd.mistake) + '</span></li>' +
        '</ul>' +
        (actions ? '<div class="rd-do"><h4>오늘 바로 할 일</h4><ol>' + actions + '</ol></div>' : '') +
        '<div class="ev" style="margin-top:14px"><span class="ev-lbl">근거</span>' + rd.evidence.map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('') + '</div>' +
      '</div>' +
      '<div class="actions"><button class="btn primary" id="saveImg" type="button">결과 이미지 저장</button>' +
      '<button class="btn ghost" id="printTarot" type="button">A4 인쇄 / PDF</button>' +
      '<button class="btn ghost" id="copyLink" type="button">결과 링크 복사</button>' +
      '<button class="btn ghost" id="newDraw" type="button">다시 뽑기</button></div>' +
      '<p class="hint">링크에는 카드 시드만 담깁니다. 생년월일·이름 등 개인정보는 링크에 들어가지 않습니다. 사이트 접속 시 호스팅(GitHub Pages)과 폰트 CDN에 일반적인 접속 정보가 전달될 수 있으며, 입력값 자체는 전송되지 않습니다.</p>';

    $('#printTarot').onclick = function () { printTarot(rd); };
    $('#newDraw').onclick = function () { startSession(rd.spread.id); };
    $('#copyLink').onclick = function () {
      var code = TAROT.shareCode(state.session);
      var url = location.origin + location.pathname + '#tarot=' + code;
      copyText(url).then(function () { toast('링크를 복사했습니다'); }).catch(function () { toast('복사에 실패했습니다 — 주소창을 확인하세요'); });
    };
    $('#saveImg').onclick = function () {
      var btn = this; btn.disabled = true; btn.textContent = '이미지 만드는 중…';
      TAROT.exportImage(rd, state.theme).then(function (url) {
        var a = document.createElement('a');
        a.href = url; a.download = 'palja-tarot-' + rd.spread.id + '.png';
        document.body.appendChild(a); a.click(); a.remove();
        toast('이미지를 저장했습니다');
      }).catch(function () { toast('이미지 저장에 실패했습니다'); })
        .then(function () { btn.disabled = false; btn.textContent = '결과 이미지 저장'; });
    };
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); }
      ta.remove();
    });
  }
  function updateFanNote() {
    var s = state.session; if (!s) return;
    var left = s.spread.cards - s.picks.length;
    $('#fanNote').textContent = left > 0 ? '카드를 ' + left + '장 더 골라 주세요.' : '다 골랐습니다. 아래 “카드 뒤집기”를 누르세요.';
  }

  /* ── 원리: 절기 표 ────────────────────── */
  function buildTermTable() {
    var tbl = $('#termTable'); if (!tbl || tbl.dataset.built) return;
    var terms = A.termsOfYear(2026);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var now = new Date();
    var rows = terms.map(function (t) {
      var p = t.kst;
      var on = now.getFullYear() === 2026 && now.getMonth() + 1 === p.m && Math.abs(now.getDate() - p.d) <= 7;
      return '<tr' + (on ? ' class="on"' : '') + '><td>' + t.name + ' <span style="color:var(--muted2)">' + t.hanja + '</span></td>' +
        '<td>' + p.m + '월 ' + p.d + '일</td><td>' + pad(p.h) + ':' + pad(p.mi) + ':' + pad(p.s) + '</td><td>' + t.deg + '°</td>' +
        '<td>' + (['입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설', '소한'].indexOf(t.name) >= 0 ? '절 · 월주 변경' : '중기') + '</td></tr>';
    }).join('');
    tbl.innerHTML = '<caption>2026년 24절기 (한국 표준시, 초 단위)</caption><thead><tr><th>절기</th><th>날짜</th><th>시각</th><th>태양황경</th><th>구분</th></tr></thead><tbody>' + rows + '</tbody>';
    tbl.dataset.built = '1';
  }

  /* ── 이벤트 연결 ──────────────────────── */
  function bind() {
    $$('.th').forEach(function (b) { b.onclick = function () { applyTheme(b.dataset.themeBtn, true); }; });
    $$('.tab').forEach(function (b) { b.onclick = function () { goView(b.dataset.view, { scroll: true }) }; });
    $$('[data-goto]').forEach(function (b) { b.onclick = function () { goView(b.dataset.goto, { scroll: true }); }; });

    $$('#calSeg .seg-btn').forEach(function (b) {
      b.onclick = function () {
        state.calendar = b.dataset.cal;
        $$('#calSeg .seg-btn').forEach(function (x) {
          var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        $('#leapWrap').hidden = state.calendar !== 'lunar';
        fillDays('bd'); dateHint();
      };
    });
    $$('#genderSeg .seg-btn').forEach(function (b) {
      b.onclick = function () {
        state.gender = b.dataset.gender;
        $$('#genderSeg .seg-btn').forEach(function (x) {
          var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      };
    });
    bindGender('#agSeg', 'a');
    bindGender('#bgSeg', 'b');

    var datePairs = [['by', 'bm', 'bd', true], ['ay', 'am', 'ad', false], ['by2', 'bm2', 'bd2', false]];
    datePairs.forEach(function (pair) {
      pair.slice(0, 2).forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.onchange = function () { fillDays(pair[2], pair[3] ? state.calendar === 'lunar' : false); dateHint(); timeHint(); };
      });
      var dEl = document.getElementById(pair[2]);
      if (dEl) dEl.onchange = function () { dateHint(); timeHint(); };
    });
    var lonSel = $('#lon');
    if (lonSel) lonSel.onchange = function () {
      var custom = $('#lonCustom');
      if (custom) custom.hidden = lonSel.value !== 'custom';
      timeHint();
    };
    ['bh', 'bmin', 'jasi', 'trueSolar'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.onchange = timeHint;
    });
    $('#noHour').onchange = function () {
      $('#bh').disabled = this.checked; $('#bmin').disabled = this.checked; timeHint();
    };
    $('#leap').onchange = dateHint;

    $('#sajuForm').onsubmit = function (e) {
      e.preventDefault();
      try {
        var chart = S.compute(readForm());
        renderSaju(chart);
      } catch (err) {
        toast(err.message || '날짜를 확인해 주세요');
      }
    };

    $('#ghRun').onclick = computeGunghap;

    $('#shuffleBtn').onclick = shuffleNow;
    $('#flipBtn').onclick = flipAll;
    $('#restartBtn').onclick = function () { startSession(state.session ? state.session.spread.id : 'today'); };
  }
  function bindGender(sel, key) {
    $$(sel + ' .seg-btn').forEach(function (b) {
      b.onclick = function () {
        state.ghGender[key] = b.dataset.gender;
        $$(sel + ' .seg-btn').forEach(function (x) {
          var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      };
    });
  }

  /* ── 시작 ─────────────────────────────── */
  function boot() {
    var saved = null;
    try { saved = localStorage.getItem('pc-theme'); } catch (e) {}
    applyTheme(saved && ART.PALETTE[saved] ? saved : 'gold', false);
    compassTicks();
    fillSelects();
    dateHint(); timeHint();
    renderSpreads();
    renderDaily();
    renderHeroCards();
    bind();

    var hash = (location.hash || '').replace('#', '');
    if (hash.indexOf('tarot=') === 0) {
      var s = TAROT.parseShare(hash.slice(6));
      goView('tarot');
      if (s) {
        state.session = s;
        state.stage = 'reveal';
        $('#tarotStage').hidden = false;
        $('#deckArea').hidden = true;
        $('#fanWrap').hidden = true;
        $('#slots').innerHTML = '';
        $('#restartBtn').hidden = false;
        $('#stageTitle').textContent = s.spread.name + ' — 공유된 리딩';
        $('#stageHint').textContent = '링크에 담긴 시드로 같은 카드를 복원했습니다.';
        state.reading = TAROT.reading(s);
        renderReading(state.reading);
      }
    } else if (['saju', 'gunghap', 'tarot', 'guide'].indexOf(hash) >= 0) {
      goView(hash, { hash: false });
    } else {
      goView('saju', { hash: false });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
