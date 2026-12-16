/* 팔자나침반 · 사주 엔진
 * 입력 → 만세력 4주(년·월·일·시), 십신, 오행, 신살, 12운성, 대운, 세운, 궁합
 * 모든 판단에는 근거(글자·오행·신살)를 함께 돌려준다.
 */
(function (root) {
  'use strict';
  var A = root.PC.astro, TX = root.PC_TEXT;

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEM_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCH_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ANIMAL = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var EL = ['목', '화', '토', '금', '수'];
  var STEM_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var JIJANGAN = [[9], [5, 9, 7], [0, 2, 4], [1], [4, 1, 9], [2, 4, 6], [3, 5], [5, 3, 1], [6, 8, 4], [7], [4, 7, 3], [8, 0]];
  var SIP = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
  var UNSEONG = ['장생', '목욕', '관대', '임관', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  var UNSEONG_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3]; // 일간별 장생 지지 index

  var HYEONG = { '0,3': 1, '3,0': 1, '2,5': 1, '5,2': 1, '2,8': 1, '8,2': 1, '5,8': 1, '8,5': 1, '1,10': 1, '10,1': 1, '1,7': 1, '7,1': 1, '10,7': 1, '7,10': 1 };
  var PA = { '0,9': 1, '9,0': 1, '3,6': 1, '6,3': 1, '1,4': 1, '4,1': 1, '7,10': 1, '10,7': 1, '2,11': 1, '11,2': 1, '5,8': 1, '8,5': 1 };
  var HAE = { '0,7': 1, '7,0': 1, '1,6': 1, '6,1': 1, '2,5': 1, '5,2': 1, '3,4': 1, '4,3': 1, '8,11': 1, '11,8': 1, '9,10': 1, '10,9': 1 };
  var YUKHAP = { '0,1': 1, '1,0': 1, '2,11': 1, '11,2': 1, '3,10': 1, '10,3': 1, '4,9': 1, '9,4': 1, '5,8': 1, '8,5': 1, '6,7': 1, '7,6': 1 };
  var CHUNG = { '0,6': 1, '6,0': 1, '1,7': 1, '7,1': 1, '2,8': 1, '8,2': 1, '3,9': 1, '9,3': 1, '4,10': 1, '10,4': 1, '5,11': 1, '11,5': 1 };
  var WONJIN = { '0,7': 1, '7,0': 1, '1,6': 1, '6,1': 1, '2,9': 1, '9,2': 1, '3,8': 1, '8,3': 1, '4,11': 1, '11,4': 1, '5,10': 1, '10,5': 1 };

  var JIE = [['입춘', 0], ['경칩', 1], ['청명', 2], ['입하', 3], ['망종', 4], ['소서', 5],
             ['입추', 6], ['백로', 7], ['한로', 8], ['입동', 9], ['대설', 10], ['소한', 11]];

  /* 한국 표준시 이력 — 시계 시각을 절대 시각으로 옮길 때 당시 기준을 쓴다.
   *  1908-04-01 이전: 지방평균시(서울 126.978°E)
   *  1908-04-01~1911-12-31: UTC+8:30 (동경 127.5°)
   *  1912-01-01~1954-03-20: UTC+9   (동경 135°)
   *  1954-03-21~1961-08-10: UTC+8:30 (동경 127.5°)  ← 대통령령으로 환원
   *  1961-08-10~: UTC+9
   */
  var STD_HISTORY = [
    { from: [0, 1, 1], mins: 507.87, label: '지방평균시 · 서울' },
    { from: [1908, 4, 1], mins: 510, label: 'UTC+8:30 · 동경 127.5°' },
    { from: [1912, 1, 1], mins: 540, label: 'UTC+9 · 동경 135°' },
    { from: [1954, 3, 21], mins: 510, label: 'UTC+8:30 · 동경 127.5°' },
    { from: [1961, 8, 10], mins: 540, label: 'UTC+9 · 동경 135°' }
  ];
  function standardOffset(y, m, d) {
    var key = y * 10000 + m * 100 + d, best = STD_HISTORY[0];
    for (var i = 0; i < STD_HISTORY.length; i++) {
      var f = STD_HISTORY[i].from, k = f[0] * 10000 + f[1] * 100 + f[2];
      if (key >= k) best = STD_HISTORY[i];
    }
    return best;
  }

  /* 한국 서머타임 — tzdata(Asia/Seoul) ROK 규칙 기반.
   *  1948-05-10~09-13, 1949-04-03~09-11, 1950-04-02~09-10, 1951-05-06~09-09,
   *  1955-05-05~09-09, 1956-05-20~09-30, 1957~1960 매년 5월 첫 일요일~9월 18일 이후 첫 일요일,
   *  1987~1988 매년 5월 둘째 일요일~10월 둘째 일요일
   */
  function nthSunday(y, m, n) {
    var first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    var day = 1 + ((7 - first) % 7) + (n - 1) * 7;
    return day;
  }
  function sundayOnOrAfter(y, m, day) {
    var wd = new Date(Date.UTC(y, m - 1, day)).getUTCDay();
    return day + ((7 - wd) % 7);
  }
  /* 각 항목: [시작 연월일, 시작 시, 종료 연월일, 종료 시] — 종료 시각부터는 표준시 */
  function dstRanges(y) {
    var out = [];
    if (y === 1948) out.push([[y, 5, 10], 0, [y, 9, 13], 0]);
    if (y === 1949) out.push([[y, 4, 3], 0, [y, 9, 11], 0]);
    if (y === 1950) out.push([[y, 4, 2], 0, [y, 9, 10], 0]);
    if (y === 1951) out.push([[y, 5, 6], 0, [y, 9, 9], 0]);
    if (y === 1955) out.push([[y, 5, 5], 0, [y, 9, 9], 0]);
    if (y === 1956) out.push([[y, 5, 20], 0, [y, 9, 30], 0]);
    if (y >= 1957 && y <= 1960) out.push([[y, 5, nthSunday(y, 5, 1)], 0, [y, 9, sundayOnOrAfter(y, 9, 18)], 0]);
    if (y >= 1987 && y <= 1988) out.push([[y, 5, nthSunday(y, 5, 2)], 2, [y, 10, nthSunday(y, 10, 2)], 3]);
    return out;
  }
  function inDST(y, m, d, h) {
    var t = (y * 10000 + m * 100 + d) * 24 + (typeof h === 'number' ? h : 12);
    var rs = dstRanges(y);
    for (var i = 0; i < rs.length; i++) {
      var s0 = rs[i][0], e0 = rs[i][2];
      var a = (s0[0] * 10000 + s0[1] * 100 + s0[2]) * 24 + rs[i][1];
      var b = (e0[0] * 10000 + e0[1] * 100 + e0[2]) * 24 + rs[i][3];
      if (t >= a && t < b) return [s0.join('-'), e0.join('-')];
    }
    return null;
  }

  function elOfStem(s) { return STEM_EL[s]; }
  function elOfBranch(b) { return BRANCH_EL[b]; }
  function isYangStem(s) { return s % 2 === 0; }
  function ganji(stem, branch) { return STEMS[stem] + BRANCHES[branch]; }
  function ganjiKo(stem, branch) { return null; }

  /* 십신: 일간(dayStem) 기준 다른 천간(other) */
  function tenGod(dayStem, other) {
    var de = STEM_EL[dayStem], oe = STEM_EL[other];
    var same = (dayStem % 2) === (other % 2);
    if (de === oe) return same ? '비견' : '겁재';
    if ((de + 1) % 5 === oe) return same ? '식신' : '상관';   // 내가 생
    if ((de + 2) % 5 === oe) return same ? '편재' : '정재';   // 내가 극
    if ((oe + 1) % 5 === de) return same ? '편인' : '정인';   // 나를 생
    return same ? '편관' : '정관';                             // 나를 극
  }
  function elemRelation(me, other) {
    if (me === other) return '비화';
    if ((me + 1) % 5 === other) return '상생';  // 내가 생
    if ((other + 1) % 5 === me) return '생조';  // 나를 생
    if ((me + 2) % 5 === other) return '상극';  // 내가 극
    return '극제';                              // 나를 극
  }

  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  function dayGanjiFromJdn(n) { var idx = ((n + 49) % 60 + 60) % 60; return { index: idx, stem: idx % 10, branch: idx % 12 }; }

  function utcParts(ms) {
    var d = new Date(ms);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
  }
  function partsKST(ms) {
    var d = new Date(ms + 9 * 3600000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hasBatchim(w) {
    var c = w.charCodeAt(w.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return false;
    return (c - 0xAC00) % 28 !== 0;
  }
  function josa(w, withB, withoutB) { return w + (hasBatchim(w) ? withB : withoutB); }
  function fmtDateTime(p) { return p.y + '.' + pad(p.m) + '.' + pad(p.d) + ' ' + pad(p.h) + ':' + pad(p.mi); }
  function fmtDate(p) { return p.y + '.' + pad(p.m) + '.' + pad(p.d); }

  /* ───────────── 입력 해석 ───────────── */
  function isValidYmd(y, m, d) {
    if (!(y >= 1900 && y <= 2050) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return false;
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }
  function resolveInput(inp) {
    var out = { warnings: [] };
    var sy = inp.y, sm = inp.m, sd = inp.d, lunarInfo = null;
    if (inp.calendar !== 'lunar' && !isValidYmd(inp.y, inp.m, inp.d)) {
      throw new Error('존재하지 않는 날짜입니다. 연·월·일을 다시 확인해 주세요. (예: 2월 29일은 윤년에만 있습니다)');
    }
    if (inp.calendar === 'lunar') {
      var cal = new root.KoreanLunarCalendar();
      var ok = cal.setLunarDate(inp.y, inp.m, inp.d, !!inp.leap);
      if (!ok) throw new Error('음력 날짜를 확인해 주세요. (1900~2050년 지원)');
      var s = cal.getSolarCalendar();
      sy = s.year; sm = s.month; sd = s.day;
      lunarInfo = { y: inp.y, m: inp.m, d: inp.d, leap: !!inp.leap };
    }
    var cal2 = new root.KoreanLunarCalendar();
    if (cal2.setSolarDate(sy, sm, sd)) {
      var l = cal2.getLunarCalendar();
      out.lunar = { y: l.year, m: l.month, d: l.day, leap: !!l.intercalation };
    }
    out.solar = { y: sy, m: sm, d: sd };
    out.lunarInput = lunarInfo;

    var hh = inp.hourKnown ? inp.hour : 12, mm = inp.hourKnown ? inp.minute : 0;
    var wallMs = Date.UTC(sy, sm - 1, sd, hh, mm);                 // 기록된 시계 시각
    var std = standardOffset(sy, sm, sd);
    var dst = inDST(sy, sm, sd, hh);
    var instant = wallMs - std.mins * 60000;                       // 당시 표준시 → UTC
    if (dst) { instant -= 3600000; out.warnings.push('서머타임(' + dst[0] + '~' + dst[1] + ') 적용 기간이라 기록 시각에서 1시간을 뺐습니다.'); }
    out.dst = dst;
    out.stdOffsetMin = std.mins; out.stdLabel = std.label;
    var lon = typeof inp.longitude === 'number' ? inp.longitude : 126.978;
    var meridian = std.mins / 4;                                    // 그 시대 표준 자오선(도)
    var offsetMin = A.trueSolarOffsetMinutes(instant, lon, meridian);
    out.trueSolarOffsetMin = offsetMin;
    out.instant = instant;
    out.dstShiftMs = dst ? 3600000 : 0;
    out.wall = utcParts(wallMs - out.dstShiftMs);                   // 기록 시계(서머타임 보정 후)
    out.wallRecorded = utcParts(wallMs);                            // 기록된 시계 그대로
    out.trueSolar = utcParts(wallMs - out.dstShiftMs + Math.round(offsetMin) * 60000);  // 진태양시 벽시계(분 단위 반올림 일치)
    out.longitude = lon;
    out.hourKnown = !!inp.hourKnown;
    return out;
  }

  /* ───────────── 사주 계산 ───────────── */
  function compute(inp) {
    var r = resolveInput(inp);
    var inst = r.instant;
    var gender = inp.gender === 'f' ? 'f' : 'm';
    var trueSolar = inp.trueSolar !== false;
    var jasi = inp.jasi || 'tong';

    // 판정용 벽시계: 진태양시 옵션
    var judge = trueSolar ? r.trueSolar : r.wall;
    // 절기(년주·월주) 판정 기준: 표준시(기본) 또는 진태양시
    var termBasis = inp.termBasis === 'trueSolar' ? 'trueSolar' : 'std';
    var termInstant = termBasis === 'trueSolar' ? inst + Math.round(r.trueSolarOffsetMin) * 60000 : inst;

    // 년주: 입춘 기준
    var kstYear = r.wall.y;
    var terms = A.termsAround(inst);
    var ipchunT = null;
    var ipchun = null, juls = [];
    for (var i = 0; i < terms.length; i++) {
      if (terms[i].name === '입춘' && terms[i].kst.y === kstYear) ipchun = terms[i];
      for (var j = 0; j < JIE.length; j++) if (JIE[j][0] === terms[i].name) {
        juls.push({ name: terms[i].name, monthIdx: JIE[j][1], ms: terms[i].ms, kst: terms[i].kst });
      }
    }
    var sajuYear = ipchun && termInstant >= ipchun.ms ? kstYear : kstYear - 1;
    var yearStem = ((sajuYear - 4) % 10 + 10) % 10;
    var yearBranch = ((sajuYear - 4) % 12 + 12) % 12;

    // 월주: 마지막 절(節)
    var lastJul = null;
    for (var q = 0; q < juls.length; q++) if (juls[q].ms <= termInstant) lastJul = juls[q];
    if (!lastJul) throw new Error('절기 계산 범위를 벗어났습니다.');
    var monthIdx = lastJul.monthIdx;
    var monthStem = (yearStem * 2 + 2 + monthIdx) % 10;
    var monthBranch = (2 + monthIdx) % 12;

    // 일주
    var dayDate = { y: judge.y, m: judge.m, d: judge.d };
    var dayShift = 0;
    if (jasi === 'tong' && r.hourKnown && judge.h >= 23) dayShift = 1;
    var dJdn = jdn(dayDate.y, dayDate.m, dayDate.d) + dayShift;
    var day = dayGanjiFromJdn(dJdn);

    // 시주
    var hour = null;
    if (r.hourKnown) {
      var hb = Math.floor((judge.h + 1) / 2) % 12;
      var baseStem = day.stem;
      if (jasi === 'ya' && judge.h >= 23) baseStem = dayGanjiFromJdn(dJdn + 1).stem;
      var hs = (baseStem * 2 + hb) % 10;
      hour = { stem: hs, branch: hb };
    }

    var pillars = {
      year: { stem: yearStem, branch: yearBranch },
      month: { stem: monthStem, branch: monthBranch },
      day: { stem: day.stem, branch: day.branch },
      hour: hour
    };
    var dayStem = day.stem;

    // 십신
    var stems = [pillars.year, pillars.month, pillars.day, pillars.hour];
    var labels = ['년', '월', '일', '시'];
    var stemGods = [], branchGods = [], unseong = [];
    for (var k = 0; k < 4; k++) {
      var p = stems[k];
      if (!p) { stemGods.push(null); branchGods.push(null); unseong.push(null); continue; }
      stemGods.push(k === 2 ? '일간' : tenGod(dayStem, p.stem));
      branchGods.push(tenGod(dayStem, JIJANGAN[p.branch][0]));
      var st = UNSEONG_START[dayStem];
      var step = isYangStem(dayStem) ? ((p.branch - st + 12) % 12) : ((st - p.branch + 12) % 12);
      unseong.push(UNSEONG[step]);
    }

    // 오행 세기
    var counts = [0, 0, 0, 0, 0], weighted = [0, 0, 0, 0, 0];
    for (var k2 = 0; k2 < 4; k2++) {
      var pp = stems[k2]; if (!pp) continue;
      counts[elOfStem(pp.stem)] += 1; weighted[elOfStem(pp.stem)] += 1.2;
      counts[elOfBranch(pp.branch)] += 1; weighted[elOfBranch(pp.branch)] += 1.0;
      var jj = JIJANGAN[pp.branch];
      if (jj.length > 1) weighted[elOfStem(jj[1])] += 0.3;
      if (jj.length > 2) weighted[elOfStem(jj[2])] += 0.15;
      if (jj.length > 1 && jj.length === 2) weighted[elOfStem(jj[1])] += 0.1;
    }
    var totalW = weighted.reduce(function (a, b) { return a + b; }, 0);

    // 강약 (간이 억부)
    var myEl = elOfStem(dayStem);
    var inEl = [0, 1, 2, 3, 4].filter(function (e) { return (e + 1) % 5 === myEl; })[0];
    var supportW = weighted[myEl] + weighted[inEl];
    var monthEl = elOfBranch(monthBranch);
    var monthBonus = 0, monthNote = '';
    var mb = josa(BRANCHES[monthBranch], '이', '가');
    if (monthEl === myEl) { monthBonus = 10; monthNote = '월지 ' + mb + ' 같은 ' + EL[myEl] + ' 기운(득령)'; }
    else if ((monthEl + 1) % 5 === myEl) { monthBonus = 7; monthNote = '월지 ' + mb + ' 일간을 생하는 ' + EL[monthEl] + ' 기운'; }
    else if ((myEl + 1) % 5 === monthEl) { monthBonus = -5; monthNote = '월지 ' + mb + ' 일간의 힘을 빼는 ' + EL[monthEl] + ' 기운(설기)'; }
    else if ((myEl + 2) % 5 === monthEl) { monthBonus = -7; monthNote = '월지 ' + mb + ' 일간을 누르는 ' + EL[monthEl] + ' 기운'; }
    else { monthBonus = -5; monthNote = '월지 ' + mb + ' 일간을 극하는 ' + EL[monthEl] + ' 기운'; }
    var strengthScore = Math.round(100 * supportW / totalW) + monthBonus;
    strengthScore = Math.max(5, Math.min(95, strengthScore));
    var level = strengthScore >= 62 ? '신강' : (strengthScore <= 42 ? '신약' : '중화');

    var yongsin = pickYongsin(myEl, weighted, level, strengthScore, monthNote);

    // 신살
    var sinsal = findSinsal(pillars, dayStem, day.index);

    // 대운
    var daewun = buildDaewun({
      inst: inst, yearStem: yearStem, monthStem: monthStem, monthBranch: monthBranch,
      gender: gender, birthYear: r.wall.y, birthMonth: r.wall.m, dayStem: dayStem
    });

    // 세운
    var thisYear = new Date(Date.now() + 9 * 3600000).getUTCFullYear();
    var sewoon = [thisYear, thisYear + 1, thisYear + 2].map(function (y) {
      var ys = ((y - 4) % 10 + 10) % 10, yb = ((y - 4) % 12 + 12) % 12;
      var g = tenGod(dayStem, ys);
      var gb = tenGod(dayStem, JIJANGAN[yb][0]);
      var rel = [];
      if (CHUNG[day.branch + ',' + yb]) rel.push('일지 ' + BRANCHES[day.branch] + '·' + BRANCHES[yb] + ' 충');
      if (YUKHAP[day.branch + ',' + yb]) rel.push('일지 ' + BRANCHES[day.branch] + '·' + BRANCHES[yb] + ' 육합');
      if (CHUNG[monthBranch + ',' + yb]) rel.push('월지 ' + BRANCHES[monthBranch] + '·' + BRANCHES[yb] + ' 충');
      return { year: y, stem: ys, branch: yb, god: g, godBranch: gb, relations: rel, flow: TX.FLOW[g] };
    });

    var chart = {
      input: inp, resolved: r, gender: gender, trueSolar: trueSolar, jasi: jasi,
      sajuYear: sajuYear, solar: r.solar, lunar: r.lunar,
      pillars: pillars, labels: labels, stemGods: stemGods, branchGods: branchGods,
      unseong: unseong, dayStem: dayStem, dayBranch: day.branch, dayIndex: day.index,
      counts: counts, weighted: weighted, totalW: totalW,
      strength: { score: strengthScore, level: level, supportW: supportW, monthNote: monthNote, monthBonus: monthBonus },
      yongsin: yongsin, sinsal: sinsal, daewun: daewun, sewoon: sewoon,
      monthTerm: lastJul, ipchun: ipchun,
      meta: {
        solarText: fmtDate(r.solar), lunarText: r.lunar ? (r.lunar.y + '년 ' + (r.lunar.leap ? '윤' : '') + r.lunar.m + '월 ' + r.lunar.d + '일') : '',
        clockText: fmtDateTime(r.wall), trueSolarText: fmtDateTime(r.trueSolar),
        offsetMin: r.trueSolarOffsetMin, dst: r.dst, hourKnown: r.hourKnown,
        monthTermName: lastJul.name, monthTermText: fmtDateTime(lastJul.kst),
        jasiText: jasi === 'tong' ? '통자시(23시에 일진 변경)' : jasi === 'ya' ? '야자시 구분(자정 기준, 시주는 다음날 간)' : '자정 기준',
        stdLabel: r.stdLabel, stdOffsetMin: r.stdOffsetMin,
        termSameDayNoHour: !r.hourKnown && (function () {
          var near = null;
          terms.forEach(function (t) {
            var g = (termInstant - t.ms) / 60000;
            if (!near || Math.abs(g) < Math.abs(near.gap)) near = { name: t.name, gap: g, kst: t.kst, ms: t.ms };
          });
          if (!near) return null;
          var sameDay = near.kst.y === r.wall.y && near.kst.m === r.wall.m && near.kst.d === r.wall.d;
          return sameDay ? near : null;
        })(),
        termGapMin: Math.round((termInstant - lastJul.ms) / 60000),
        termBasis: termBasis,
        termNear: (function () {
          var best = null;
          terms.forEach(function (t) {
            var g = (termInstant - t.ms) / 60000;
            if (!best || Math.abs(g) < Math.abs(best.gap)) best = { name: t.name, hanja: t.hanja, gap: g, text: fmtDateTime(t.kst) };
          });
          return best;
        })()
      }
    };
    chart.pillarText = [ganji(pillars.year.stem, pillars.year.branch), ganji(pillars.month.stem, pillars.month.branch),
                        ganji(pillars.day.stem, pillars.day.branch), hour ? ganji(hour.stem, hour.branch) : '—'];
    chart.cards = buildCards(chart);
    return chart;
  }

  function pickYongsin(myEl, weighted, level, score, monthNote) {
    var jaeEl = (myEl + 2) % 5;    // 내가 극 — 재성
    var gwanEl = (myEl + 3) % 5;   // 나를 극 — 관성
    var sikEl = (myEl + 1) % 5;    // 내가 생 — 식상
    var inEl = (myEl + 4) % 5;     // 나를 생 — 인성
    var best = 0, worst = 0;
    for (var i = 1; i < 5; i++) { if (weighted[i] > weighted[best]) best = i; if (weighted[i] < weighted[worst]) worst = i; }
    var primary, secondary, reason, method = '간이 억부법';
    var nextBest = function (exclude) {
      var order = [1, 2, 3, 4, 0].map(function (k) { return (myEl + k) % 5; })
        .filter(function (e) { return e !== exclude; });
      order.sort(function (x, yy) { return weighted[yy] - weighted[x]; });
      return order[0];
    };
    if (level === '신강') {
      primary = jaeEl; secondary = weighted[gwanEl] >= weighted[sikEl] ? gwanEl : sikEl;
      reason = '일간 ' + EL[myEl] + ' 기운이 강한 편(' + score + '점, ' + monthNote + ')이라 기운을 빼거나 눌러 주는 쪽이 균형에 가깝습니다. 재성 ' + josa(EL[primary], '을', '를') + ' 먼저 보고, 다음으로 ' + josa(EL[secondary], '을', '를') + ' 봅니다.';
    } else if (level === '신약') {
      primary = inEl; secondary = myEl;
      reason = '일간 ' + EL[myEl] + ' 기운이 약한 편(' + score + '점, ' + monthNote + ')이라 생해 주고 함께 서 주는 쪽이 균형에 가깝습니다. 인성 ' + josa(EL[primary], '을', '를') + ' 먼저 보고, 다음으로 비겁 ' + josa(EL[secondary], '을', '를') + ' 봅니다.';
    } else {
      primary = worst; secondary = weighted[jaeEl] > weighted[gwanEl] ? gwanEl : jaeEl;
      reason = '일간 세력이 중화에 가깝습니다(' + score + '점). 대신 ' + EL[worst] + ' 기운이 가장 적어(가중 ' + weighted[worst].toFixed(1) + ') 그 자리를 채우는 쪽이 자연스럽습니다.';
    }
    if (secondary === primary) secondary = nextBest(primary);
    if (secondary === primary) secondary = null;
    return {
      primary: primary, secondary: secondary, primaryName: EL[primary], secondaryName: secondary === null ? '미판정' : EL[secondary],
      reason: reason, method: method,
      note: '용신은 학파·해석에 따라 달라질 수 있습니다. 이 앱은 월령·통근·세력만 보는 간이 억부법으로 판정하며, 조후(한난조습)는 반영하지 않습니다.'
    };
  }

  function findSinsal(pillars, dayStem, dayIndex) {
    var out = [];
    var branches = [pillars.year.branch, pillars.month.branch, pillars.day.branch, pillars.hour ? pillars.hour.branch : null];
    var names = ['년지', '월지', '일지', '시지'];
    var TRIAD = { 2: [2, 6, 10], 6: [2, 6, 10], 10: [2, 6, 10], 8: [8, 0, 4], 0: [8, 0, 4], 4: [8, 0, 4], 5: [5, 9, 1], 9: [5, 9, 1], 1: [5, 9, 1], 11: [11, 3, 7], 3: [11, 3, 7], 7: [11, 3, 7] };
    var DOHWA = { 2: 3, 6: 3, 10: 3, 8: 9, 0: 9, 4: 9, 5: 6, 9: 6, 1: 6, 11: 0, 3: 0, 7: 0 };
    var YEOKMA = { 2: 8, 6: 8, 10: 8, 8: 2, 0: 2, 4: 2, 5: 11, 9: 11, 1: 11, 11: 5, 3: 5, 7: 5 };
    var HWAGAE = { 2: 10, 6: 10, 10: 10, 8: 4, 0: 4, 4: 4, 5: 1, 9: 1, 1: 1, 11: 7, 3: 7, 7: 7 };
    var bases = [{ idx: pillars.year.branch, name: '년지' }, { idx: pillars.day.branch, name: '일지' }];
    [['도화', DOHWA], ['역마', YEOKMA], ['화개', HWAGAE]].forEach(function (pair) {
      bases.forEach(function (b) {
        var target = pair[1][b.idx];
        branches.forEach(function (br, i) {
          if (br === null || i === (b.name === '년지' ? 0 : 2)) return;
          if (br === target) {
            var key = pair[0], exists = out.filter(function (s) { return s.key === key; })[0];
            var ev = names[i] + ' ' + BRANCHES[br] + ' (기준 ' + b.name + ' ' + BRANCHES[b.idx] + ')';
            if (exists) { if (exists.evidence.indexOf(ev) < 0) exists.evidence.push(ev); }
            else out.push({ key: key, evidence: [ev] });
          }
        });
      });
    });
    var CHEONEUL = { 0: [1, 7], 4: [1, 7], 6: [1, 7], 1: [0, 8], 5: [0, 8], 2: [11, 9], 3: [11, 9], 8: [3, 5], 9: [3, 5], 7: [6, 2] };
    var MUNCHANG = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];
    var YANGIN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
    (CHEONEUL[dayStem] || []).forEach(function (t) {
      branches.forEach(function (br, i) { if (br === t) out.push({ key: '천을귀인', evidence: [names[i] + ' ' + BRANCHES[br] + ' (일간 ' + STEMS[dayStem] + ')'] }); });
    });
    if (branches.indexOf(MUNCHANG[dayStem]) >= 0) {
      var mi = branches.indexOf(MUNCHANG[dayStem]);
      out.push({ key: '문창귀인', evidence: [names[mi] + ' ' + BRANCHES[MUNCHANG[dayStem]] + ' (일간 ' + STEMS[dayStem] + ')'] });
    }
    if (YANGIN[dayStem] !== undefined && branches.indexOf(YANGIN[dayStem]) >= 0) {
      var yi = branches.indexOf(YANGIN[dayStem]);
      out.push({ key: '양인', evidence: [names[yi] + ' ' + BRANCHES[YANGIN[dayStem]] + ' (일간 ' + STEMS[dayStem] + ')'] });
    }
    // 순중공망: 같은 旬(10일)의 첫 간지 지지에서 10·11번째 지지가 공망
    var xunStartBranch = (dayIndex - dayIndex % 10) % 12;
    var gong1 = (xunStartBranch + 10) % 12, gong2 = (xunStartBranch + 11) % 12;
    [gong1, gong2].forEach(function (g) {
      branches.forEach(function (br, i) {
        if (br === g) out.push({ key: '공망', evidence: [names[i] + ' ' + BRANCHES[br] + ' (일주 ' + STEMS[dayIndex % 10] + BRANCHES[dayIndex % 12] + ' · 甲' + BRANCHES[xunStartBranch] + '旬 공망)'] });
      });
    });
    for (var a = 0; a < 4; a++) for (var b = a + 1; b < 4; b++) {
      if (branches[a] === null || branches[b] === null) continue;
      if (WONJIN[branches[a] + ',' + branches[b]] || WONJIN[branches[b] + ',' + branches[a]]) {
        out.push({ key: '원진', evidence: [names[a] + ' ' + BRANCHES[branches[a]] + ' · ' + names[b] + ' ' + BRANCHES[branches[b]]] });
      }
    }
    // 중복 정리 — 같은 신살이 여러 자리에 있으면 근거를 모두 모은다
    var seen = {}, res = [];
    out.forEach(function (s) {
      if (!seen[s.key]) { seen[s.key] = s; res.push(s); }
      else {
        s.evidence.forEach(function (e) { if (seen[s.key].evidence.indexOf(e) < 0) seen[s.key].evidence.push(e); });
      }
    });
    res.forEach(function (s) { var t = TX.SINSAL[s.key]; s.name = s.key; s.hanja = t.hanja; s.tag = t.tag; s.desc = t.desc; });
    return res;
  }

  /* 대운은 중기가 아닌 '절(節)'만 기준으로 삼는다 */
  function jieList(ms) {
    var names = JIE.map(function (x) { return x[0]; });
    return A.termsAround(ms).filter(function (t) { return names.indexOf(t.name) >= 0; });
  }
  function firstJieAfter(ms) {
    var list = jieList(ms);
    for (var i = 0; i < list.length; i++) if (list[i].ms > ms) return list[i];
    return null;
  }
  function lastJieBefore(ms) {
    var list = jieList(ms), best = null;
    for (var i = 0; i < list.length; i++) { if (list[i].ms <= ms) best = list[i]; else break; }
    return best;
  }

  function buildDaewun(o) {
    var forward = (isYangStem(o.yearStem) && o.gender === 'm') || (!isYangStem(o.yearStem) && o.gender === 'f');
    var nextTerm = firstJieAfter(o.inst), prevTerm = lastJieBefore(o.inst);
    var days = forward ? (nextTerm.ms - o.inst) / 86400000 : (o.inst - prevTerm.ms) / 86400000;
    var years = days / 3;
    var startAge = Math.floor(years);
    var startMonths = Math.round((years - startAge) * 12);
    if (startMonths >= 12) { startAge += 1; startMonths -= 12; }
    var startMonthIdx = (o.birthMonth || 1) + startMonths;
    var startYear = o.birthYear + startAge + Math.floor((startMonthIdx - 1) / 12);
    startMonthIdx = ((startMonthIdx - 1) % 12) + 1;
    var startDate = { y: startYear, m: startMonthIdx };
    var list = [];
    for (var n = 1; n <= 10; n++) {
      var delta = forward ? n : -n;
      var ms = (o.monthStem + delta % 10 + 10) % 10;
      var mb = (o.monthBranch + delta % 12 + 12) % 12;
      var fromAge = startAge + (n - 1) * 10;
      list.push({
        n: n, stem: ms, branch: mb, god: tenGod(o.dayStem, ms), godBranch: tenGod(o.dayStem, JIJANGAN[mb][0]),
        fromAge: fromAge, toAge: fromAge + 9, fromYear: o.birthYear + fromAge, toYear: o.birthYear + fromAge + 9,
        fromDate: { y: startYear + (n - 1) * 10, m: startMonthIdx },
        term: { name: forward ? nextTerm.name : prevTerm.name, text: fmtDateTime((forward ? nextTerm : prevTerm).kst) }
      });
    }
    var ageNow = null;
    var nowD = new Date(Date.now() + 9 * 3600000);
    var nowKey = nowD.getUTCFullYear() * 100 + (nowD.getUTCMonth() + 1);
    for (var i = 0; i < list.length; i++) {
      var fk = list[i].fromDate.y * 100 + list[i].fromDate.m;
      var tk = (list[i].fromDate.y + 10) * 100 + list[i].fromDate.m;
      if (nowKey >= fk && nowKey < tk) { ageNow = list[i]; break; }
    }
    return {
      forward: forward, startAge: startAge, startMonths: startMonths, startDate: startDate,
      entered: new Date(Date.now() + 9 * 3600000).getTime() >= Date.UTC(startDate.y, startDate.m - 1, 1),
      diffDays: Math.round(days * 100) / 100, term: forward ? nextTerm : prevTerm,
      dirText: forward ? '순행' : '역행',
      dirReason: (isYangStem(o.yearStem) ? '양' : '음') + '년 ' + (o.gender === 'm' ? '남' : '여') + ' → ' + (forward ? '순행' : '역행'),
      list: list, current: ageNow
    };
  }

  /* ───────────── 해석 카드 ───────────── */
  function buildCards(c) {
    var cards = [];
    var ds = TX.DAY_STEM[STEMS[c.dayStem]];
    var myEl = EL[c.counts.indexOf(Math.max.apply(null, c.counts))];
    var strongGods = SIP.map(function (g, i) { return { g: g, n: 0 }; });
    c.stemGods.concat(c.branchGods).forEach(function (g) {
      if (!g || g === '일간') return;
      var hit = strongGods.filter(function (s) { return s.g === g; })[0];
      if (hit) hit.n += 1;
    });
    strongGods.sort(function (a, b) { return b.n - a.n; });
    var top1 = strongGods[0], top2 = strongGods[1];

    var ev = function (arr) { return arr.filter(Boolean); };

    cards.push({
      id: 'self', label: '기질', title: ds.title,
      body: ds.line + ' ' + ds.strength + '이 강점으로 읽히고, ' + ds.shadow,
      evidence: ev([
        '일간 ' + STEMS[c.dayStem] + '(' + STEM_KO[c.dayStem] + EL[STEM_EL[c.dayStem]] + ') — ' + ds.title,
        '월지 ' + BRANCHES[c.pillars.month.branch] + '(' + EL[BRANCH_EL[c.pillars.month.branch]] + ') · ' + c.strength.monthNote,
        top1 && top1.n > 0 ? '가장 많은 십신 ' + top1.g + ' ' + top1.n + '개' : null
      ])
    });

    var relGods = c.stemGods.concat(c.branchGods).filter(function (g) { return g === '정관' || g === '편관' || g === '정재' || g === '편재'; });
    cards.push({
      id: 'relation', label: '관계', title: relGods.length >= 3 ? '관계의 기준이 분명한 사람' : relGods.length === 0 ? '관계에서 자유로운 사람' : '관계의 거리를 재는 사람',
      body: relGods.length >= 3
        ? '관성·재성이 ' + relGods.length + '개로 많습니다. 사람을 볼 때 기준과 역할을 먼저 확인하고, 그 기준에 맞지 않으면 오래 두지 않습니다. ' + ds.love
        : relGods.length === 0
          ? '관성·재성이 원국에 드러나지 않습니다. 관계에서 규칙보다 감정이 먼저 움직이고, 남이 정한 틀에 맞추는 일이 답답하게 느껴집니다. ' + ds.love
          : '관성·재성이 ' + relGods.length + '개로 과하지 않습니다. 가까워지는 속도는 느리지만 한번 정하면 오래 갑니다. ' + ds.love,
      evidence: ev([
        relGods.length ? '관성·재성 ' + relGods.join('·') : '관성·재성 없음(무관·무재)',
        '일지 ' + BRANCHES[c.dayBranch] + '(' + (c.branchGods[2] || '') + ') — 배우자 자리',
        c.counts[2] >= 3 ? '토 기운 ' + c.counts[2] + '개 — 안정 지향' : null
      ])
    });

    var workGods = c.stemGods.concat(c.branchGods).filter(function (g) { return g === '식신' || g === '상관'; });
    cards.push({
      id: 'work', label: '일', title: workGods.length >= 2 ? '만들어서 먹고사는 구조' : '구조 안에서 인정받는 구조',
      body: (workGods.length >= 2
        ? '식상이 ' + workGods.length + '개로, 직접 만들고 내놓는 일에서 성과가 납니다. ' + ds.work
        : '식상이 적어 직접 만들어 파는 일보다 조직·자격·절차 안에서 힘을 냅니다. ' + ds.work)
        + ' 월주 ' + STEMS[c.pillars.month.stem] + BRANCHES[c.pillars.month.branch] + '가 직장·사회에서의 출발점입니다.',
      evidence: ev([
        '식상 ' + (workGods.length || '없음') + ' · 월주 ' + ganji(c.pillars.month.stem, c.pillars.month.branch),
        '월령 ' + c.monthTerm.name + '(' + fmtDateTime(c.monthTerm.kst) + ' 이후 출생)',
        c.yongsin.primaryName ? '용신 후보 ' + c.yongsin.primaryName + ' — 이 기운이 쓰이는 분야가 편합니다' : null
      ])
    });

    var jaeGods = c.stemGods.concat(c.branchGods).filter(function (g) { return g === '정재' || g === '편재'; });
    cards.push({
      id: 'money', label: '재물', title: jaeGods.length >= 2 ? '돈이 여러 곳에서 들어오는 구조' : jaeGods.length === 1 ? '한 곳에서 차곡차곡 쌓는 구조' : '돈이 실력에서 나오는 구조',
      body: (jaeGods.length >= 2
        ? '재성이 ' + jaeGods.length + '개로 통로가 여럿입니다. 다만 관리 없이 흐르면 들어온 만큼 새기 쉬워, 목적을 정한 통장 분리가 효과적입니다.'
        : jaeGods.length === 1
          ? '재성이 하나로 집중되어 있습니다. 한 우물에서 쌓는 방식이 맞고, 급하게 늘리려는 시도는 손실로 돌아오기 쉽습니다.'
          : '재성이 드러나지 않아, 돈은 실력과 평판을 따라옵니다. 단기 수익보다 대체 불가능한 기술을 쌓는 쪽이 남습니다.') + ' ' + TX.SIP_SIN[jaeGods[0] || '식신'].money,
      evidence: ev([
        '재성 ' + (jaeGods.length || '없음') + (jaeGods.length ? ' (' + jaeGods.join('·') + ')' : ''),
        '식상 ' + (workGods.length || 0) + '개 — 재성을 생하는 통로',
        c.counts[3] >= 3 ? '금 기운 ' + c.counts[3] + '개 — 결단·정리' : null
      ])
    });

    var maxEl = 0, minEl = 0;
    for (var e = 1; e < 5; e++) { if (c.counts[e] > c.counts[maxEl]) maxEl = e; if (c.counts[e] < c.counts[minEl]) minEl = e; }
    cards.push({
      id: 'health', label: '생활', title: josa(EL[maxEl], '이', '가') + ' 많은 편, ' + josa(EL[minEl], '이', '가') + ' 적은 편',
      body: TX.ELEMENT[EL[maxEl]].over + ' ' + TX.ELEMENT[EL[minEl]].under + ' 전통 상징으로는 ' + josa(EL[maxEl], '은', '는') + ' ' + TX.ELEMENT[EL[maxEl]].symbol + ', ' + josa(EL[minEl], '은', '는') + ' ' + TX.ELEMENT[EL[minEl]].symbol + '으로 읽습니다. 생활에서는 ' + josa(TX.ELEMENT[EL[minEl]].act, '을', '를') + ' 먼저 챙겨 보세요.',
      evidence: [
        EL[maxEl] + ' ' + c.counts[maxEl] + '개 · ' + EL[minEl] + ' ' + c.counts[minEl] + '개 (' + (c.meta.hourKnown ? '여덟 글자' : '여섯 글자') + ' 기준)',
        '전통 상징: ' + EL[maxEl] + '=' + TX.ELEMENT[EL[maxEl]].symbol + ' / ' + EL[minEl] + '=' + TX.ELEMENT[EL[minEl]].symbol,
        '건강 상태를 진단·예측하는 값이 아닙니다. 생활 습관을 돌아보는 참고로만 쓰세요'
      ]
    });

    var sw = c.sewoon[0], sw2 = c.sewoon[1];
    cards.push({
      id: 'ythis', label: String(sw.year), title: ganji(sw.stem, sw.branch) + '년 — ' + sw.god + '의 해',
      body: sw.flow + (sw.relations.length ? ' ' + sw.relations.join(', ') + ' — 이 해에 움직임이 생기기 쉬운 지점입니다.' : ''),
      evidence: ev([
        sw.year + ' 세운 ' + ganji(sw.stem, sw.branch) + ' (천간 ' + sw.god + ' · 지지 ' + sw.godBranch + ')',
        sw.relations.join(' · ') || '일지·월지와 직접 충·합 없음',
        '일간 ' + STEMS[c.dayStem] + ' 기준 십신 판정'
      ])
    });
    cards.push({
      id: 'ynext', label: String(sw2.year), title: ganji(sw2.stem, sw2.branch) + '년 — ' + sw2.god + '의 해',
      body: sw2.flow + (sw2.relations.length ? ' ' + sw2.relations.join(', ') + '.' : ''),
      evidence: ev([
        sw2.year + ' 세운 ' + ganji(sw2.stem, sw2.branch) + ' (천간 ' + sw2.god + ' · 지지 ' + sw2.godBranch + ')',
        sw2.relations.join(' · ') || '일지·월지와 직접 충·합 없음'
      ])
    });

    var cur = c.daewun.current;
    cards.push({
      id: 'daewun', label: '대운', title: cur ? cur.fromAge + '~' + cur.toAge + '세 — ' + cur.god + '의 10년' : '대운 흐름',
      body: cur
        ? ganji(cur.stem, cur.branch) + ' 대운입니다. ' + TX.FLOW[cur.god] + ' 이 대운은 ' + cur.fromYear + '년부터 ' + (cur.toYear + 1) + '년까지 이어집니다.'
        : '대운 표에서 지금 나이에 해당하는 구간을 확인하세요.',
      evidence: ev([
        c.daewun.dirReason + ' · 대운수 ' + c.daewun.startAge + (c.daewun.startMonths ? '년 ' + c.daewun.startMonths + '개월' : '년'),
        '기준 절기 ' + c.daewun.term.name + ' ' + fmtDateTime(c.daewun.term.kst) + ' (출생과 ' + c.daewun.diffDays + '일 차)',
        cur ? '대운 간지 ' + ganji(cur.stem, cur.branch) : null
      ])
    });
    return cards;
  }

  /* ───────────── 궁합 ───────────── */
  function compat(a, b) {
    var aEl = elOfStem(a.dayStem), bEl = elOfStem(b.dayStem);
    var rel = elemRelation(aEl, bEl);
    if (rel === '생조') rel = '상생';
    if (rel === '극제') rel = '상극';
    var score = 50, notes = [];

    if (rel === '상생') { score += 18; notes.push('일간 ' + STEMS[a.dayStem] + '(' + EL[aEl] + ') → ' + STEMS[b.dayStem] + '(' + EL[bEl] + ') 상생 관계'); }
    else if (rel === '비화') { score += 10; notes.push('일간이 같은 ' + EL[aEl] + ' 기운 — 결이 비슷'); }
    else { score -= 6; notes.push('일간 ' + EL[aEl] + ' ↔ ' + EL[bEl] + ' 상극 — 부딪히는 지점'); }

    var key = a.dayBranch + ',' + b.dayBranch;
    var ilji = '무관', iljiNote = null;
    if (YUKHAP[key]) { score += 15; ilji = '육합'; iljiNote = '일지 ' + BRANCHES[a.dayBranch] + '·' + BRANCHES[b.dayBranch] + ' 육합 — 생활 리듬이 맞물립니다'; }
    else if (CHUNG[key]) { score -= 12; ilji = '충'; iljiNote = '일지 ' + BRANCHES[a.dayBranch] + '·' + BRANCHES[b.dayBranch] + ' 충 — 부딪히면 크게 흔들립니다'; }
    else if (HYEONG[key]) { score -= 6; ilji = '형'; iljiNote = '일지 ' + BRANCHES[a.dayBranch] + '·' + BRANCHES[b.dayBranch] + ' 형 — 서운함이 쌓이기 쉽습니다'; }
    else if (PA[key]) { score -= 4; ilji = '파'; iljiNote = '일지 ' + BRANCHES[a.dayBranch] + '·' + BRANCHES[b.dayBranch] + ' 파 — 중간에 끊기는 지점'; }
    else if (HAE[key]) { score -= 3; ilji = '해'; iljiNote = '일지 ' + BRANCHES[a.dayBranch] + '·' + BRANCHES[b.dayBranch] + ' 해 — 오해가 생기기 쉽습니다'; }
    else if (a.dayBranch === b.dayBranch && [4, 6, 9, 11].indexOf(a.dayBranch) >= 0) {
      score -= 2; ilji = '자형'; iljiNote = '일지가 같은 ' + BRANCHES[a.dayBranch] + ' — 같은 약점이 함께 드러나기 쉽습니다(자형)';
    }
    else { iljiNote = '일지 ' + BRANCHES[a.dayBranch] + '·' + BRANCHES[b.dayBranch] + ' — 직접 관계 없음'; }
    if (iljiNote) notes.push(iljiNote);

    // 오행 보완
    var fills = [];
    var minA = 0, minB = 0;
    for (var i = 1; i < 5; i++) { if (a.weighted[i] < a.weighted[minA]) minA = i; if (b.weighted[i] < b.weighted[minB]) minB = i; }
    if (b.weighted[minA] >= 1.2) { score += 6; fills.push('상대가 내 부족한 ' + josa(EL[minA], '을', '를') + ' 채워 줍니다(b ' + EL[minA] + ' ' + b.weighted[minA].toFixed(1) + ')'); }
    if (a.weighted[minB] >= 1.2) { score += 6; fills.push('내가 상대의 부족한 ' + josa(EL[minB], '을', '를') + ' 채워 줍니다(a ' + EL[minB] + ' ' + a.weighted[minB].toFixed(1) + ')'); }
    if (a.counts[0] + b.counts[0] >= 3) { score += 3; fills.push('두 사람 모두 목 기운이 있어 시작하는 힘이 겹칩니다'); }

    // 같은 오행 과다
    var over = [];
    for (var e = 0; e < 5; e++) if (a.counts[e] + b.counts[e] >= 6) { over.push(EL[e]); score -= 5; }

    score = Math.max(20, Math.min(96, score));
    var text = TX.COMPAT[rel] || '';
    if (ilji === '육합') text += ' 일지가 육합이라 생활 습관이 자연스럽게 맞습니다.';
    else if (ilji === '충') text += ' 일지가 충이라 같은 문제로 크게 부딪히는 지점이 있습니다. 규칙을 미리 정해 두면 훨씬 안정됩니다.';
    else if (ilji === '형') text += ' 일지가 형이라 서운함이 쌓이기 쉽습니다. 짧게라도 자주 확인하는 대화가 필요합니다.';
    if (over.length) text += ' ' + over.join('·') + ' 기운이 두 사람 모두에게 과해, 같은 약점에서 같이 흔들릴 수 있습니다.';

    return {
      score: score, relation: rel, ilji: ilji, notes: notes, fills: fills,
      text: text,
      evidence: [
        'A 일간 ' + STEMS[a.dayStem] + '(' + EL[aEl] + ') · B 일간 ' + STEMS[b.dayStem] + '(' + EL[bEl] + ') — ' + rel,
        iljiNote,
        fills.length ? fills.join(' / ') : '오행 보완 없음',
        over.length ? '과다 오행: ' + over.join('·') : null
      ].filter(Boolean),
      note: '재미·참고용 지표입니다. 점수는 규칙(일간 상생 +18, 일지 육합 +15, 충 −12, 형 −6, 보완 +6 등)으로 계산한 값이며 관계를 단정하지 않습니다.'
    };
  }

  /* 오늘의 일진 — 내 원국과의 관계 */
  function today(chart, nowMs) {
    var now = nowMs || Date.now();
    var p = partsKST(now);
    var shift = chart && chart.jasi === 'tong' && p.h >= 23 ? 1 : 0;
    var d = dayGanjiFromJdn(jdn(p.y, p.m, p.d) + shift);
    var god = tenGod(chart.dayStem, d.stem);
    var godB = tenGod(chart.dayStem, JIJANGAN[d.branch][0]);
    var rel = [];
    if (CHUNG[d.branch + ',' + chart.dayBranch] || CHUNG[chart.dayBranch + ',' + d.branch]) rel.push('일지와 충');
    if (YUKHAP[d.branch + ',' + chart.dayBranch] || YUKHAP[chart.dayBranch + ',' + d.branch]) rel.push('일지와 육합');
    if (HAP3(d.branch, chart.dayBranch)) rel.push('삼합의 한 축');
    return {
      date: p, stem: d.stem, branch: d.branch, text: ganji(d.stem, d.branch),
      god: god, godBranch: godB, relations: rel,
      flow: TX.FLOW[god] || ''
    };
  }
  function HAP3(a, b) {
    var groups = [[2, 6, 10], [8, 0, 4], [5, 9, 1], [11, 3, 7]];
    for (var i = 0; i < groups.length; i++) if (groups[i].indexOf(a) >= 0 && groups[i].indexOf(b) >= 0 && a !== b) return true;
    return false;
  }

  root.PC.saju = {
    compute: compute, compat: compat, today: today,
    STEMS: STEMS, STEM_KO: STEM_KO, BRANCHES: BRANCHES, BRANCH_KO: BRANCH_KO, ANIMAL: ANIMAL,
    EL: EL, SIP: SIP, STEM_EL: STEM_EL, BRANCH_EL: BRANCH_EL, JIJANGAN: JIJANGAN,
    tenGod: tenGod, jdn: jdn, dayGanjiFromJdn: dayGanjiFromJdn, ganji: ganji,
    fmtDateTime: fmtDateTime, fmtDate: fmtDate, partsKST: partsKST, inDST: inDST
  };
})(typeof window !== 'undefined' ? window : globalThis);
