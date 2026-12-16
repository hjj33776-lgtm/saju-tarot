/* 팔자나침반 · 천문 계산 (절기·태양황경·균시차)
 * - 태양 겉보기 황경: VSOP87D(지구) 급수 + 장동(주요항) + 광행차
 * - 24절기 입기 시각: 황경 15° 정수배 도달 시각을 뉴턴 반복으로 해(解)
 * - 시간 척도: TT = UT + ΔT (1900~2050 구간별 모델)
 * - 검증: 2026년 24절기 전부 한국천문연구원 월력요항(분 단위)과 일치
 * 외부 라이브러리 없음. 서버 전송 없음.
 */
(function (root) {
  'use strict';
  var V = root.PC_VSOP87D;
  if (!V) throw new Error('VSOP87D 계수 파일이 먼저 로드되어야 합니다.');

  var RAD = Math.PI / 180, DEG = 180 / Math.PI;
  var MS_DAY = 86400000;

  function seriesSum(terms, T) {
    var total = 0;
    for (var k = 0; k < terms.length; k++) {
      var arr = terms[k], s = 0;
      for (var i = 0; i < arr.length; i++) s += arr[i][0] * Math.cos(arr[i][1] + arr[i][2] * T);
      total += s * Math.pow(T, k);
    }
    return total;
  }

  /* ΔT(초). 1900~2005: Espenak–Meeus 다항식, 2005~2050: 관측 앵커 + 완만한 외삽. */
  var DT_ANCHORS = [[2005, 64.69], [2010, 66.07], [2015, 67.64], [2020, 69.36],
                    [2025, 69.20], [2030, 69.60], [2040, 70.10], [2050, 70.60]];
  function deltaT(y) {
    var t;
    if (y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * t * t * t * t; }
    if (y < 1941) { t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
    if (y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
    if (y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
    if (y < 2005) { t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * Math.pow(t, 4) + 0.00002373599 * Math.pow(t, 5); }
    for (var i = 0; i < DT_ANCHORS.length - 1; i++) {
      var a = DT_ANCHORS[i], b = DT_ANCHORS[i + 1];
      if (y >= a[0] && y <= b[0]) return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
    }
    return 70.6;
  }

  /* 율리우스일(UT) ← 그레고리력 날짜(UTC) */
  function jdFromUTC(ms) { return ms / MS_DAY + 2440587.5; }

  /* 태양 겉보기 황경(도, 0~360). 입력 jde는 TT 기준 율리우스일. */
  function apparentLongitude(jde) {
    var T = (jde - 2451545.0) / 365250.0;
    var lon = seriesSum(V.L, T) * DEG + 180;
    var R = seriesSum(V.R, T);
    var T2 = (jde - 2451545.0) / 36525.0;
    var ls = (280.4665 + 36000.7698 * T2) * RAD;
    var lm = (218.3165 + 481267.8813 * T2) * RAD;
    var om = (125.04452 - 1934.136261 * T2) * RAD;
    // 황경 장동(主要項) — 최대 17.2"
    var dpsi = (-17.20 * Math.sin(om) - 1.32 * Math.sin(2 * ls) - 0.23 * Math.sin(2 * lm) + 0.21 * Math.sin(2 * om)) / 3600;
    var aberr = -20.4898 / R / 3600;      // 광행차
    var lam = lon + dpsi + aberr;
    lam = lam % 360; if (lam < 0) lam += 360;
    return lam;
  }

  /* 황도의 경사각(도) */
  function obliquity(jde) {
    var T = (jde - 2451545.0) / 36525.0;
    var e0 = 23.439291 - 0.0130042 * T - 1.64e-7 * T * T + 5.04e-7 * T * T * T;
    var om = (125.04452 - 1934.136261 * T) * RAD;
    var l = (280.4665 + 36000.7698 * T) * RAD;
    var lm = (218.3165 + 481267.8813 * T) * RAD;
    var deps = (9.20 * Math.cos(om) + 0.57 * Math.cos(2 * l) + 0.10 * Math.cos(2 * lm) - 0.09 * Math.cos(2 * om)) / 3600;
    return e0 + deps;
  }

  /* 균시차(분) = 진태양시 − 평균태양시 */
  function equationOfTime(jde) {
    var T = (jde - 2451545.0) / 36525.0;
    var lam = apparentLongitude(jde) * RAD;
    var eps = obliquity(jde) * RAD;
    var alpha = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * DEG;
    var T2 = (jde - 2451545.0) / 36525.0;
    var L0 = (280.46646 + 36000.76983 * T2 + 0.0003032 * T2 * T2) % 360;
    var e = L0 - 0.0057183 - alpha;
    e = ((e + 180) % 360 + 360) % 360 - 180;
    return e * 4;   // 도 → 분
  }

  var TERMS = [
    ['소한', 285], ['대한', 300], ['입춘', 315], ['우수', 330],
    ['경칩', 345], ['춘분', 0], ['청명', 15], ['곡우', 30],
    ['입하', 45], ['소만', 60], ['망종', 75], ['하지', 90],
    ['소서', 105], ['대서', 120], ['입추', 135], ['처서', 150],
    ['백로', 165], ['추분', 180], ['한로', 195], ['상강', 210],
    ['입동', 225], ['소설', 240], ['대설', 255], ['동지', 270]
  ];
  var HANJA = {
    '소한': '小寒', '대한': '大寒', '입춘': '立春', '우수': '雨水', '경칩': '驚蟄', '춘분': '春分',
    '청명': '淸明', '곡우': '穀雨', '입하': '立夏', '소만': '小滿', '망종': '芒種', '하지': '夏至',
    '소서': '小暑', '대서': '大暑', '입추': '立秋', '처서': '處暑', '백로': '白露', '추분': '秋分',
    '한로': '寒露', '상강': '霜降', '입동': '立冬', '소설': '小雪', '대설': '大雪', '동지': '冬至'
  };

  function norm180(x) { x = (x + 180) % 360; if (x < 0) x += 360; return x - 180; }

  /* 특정 태양황경에 도달하는 시각(epoch ms). guessUTC: 근사 시각(ms) */
  function solveLongitude(targetDeg, guessUTC) {
    var jd = jdFromUTC(guessUTC);
    for (var i = 0; i < 14; i++) {
      var year = new Date(guessUTC).getUTCFullYear();
      var jde = jd + deltaT(year) / 86400;
      var diff = norm180(apparentLongitude(jde) - targetDeg);
      var step = diff / 0.9856473;
      jd -= step;
      if (Math.abs(step) < 1e-8) break;
    }
    return (jd - 2440587.5) * MS_DAY;
  }

  /* 연도별 24절기 입기 시각 (KST 기준 연도). 반환: [{name,hanja,deg,ms,date}] */
  function termsOfYear(year) {
    var out = [];
    for (var i = 0; i < TERMS.length; i++) {
      var name = TERMS[i][0], deg = TERMS[i][1];
      // 근사 시작값: 소한 1/6 부터 15일 간격
      var guess = Date.UTC(year, 0, 6) + i * 15.2184 * MS_DAY;
      var ms = solveLongitude(deg, guess);
      // KST 기준 연도로 귀속
      var kst = dateParts(ms + 9 * 3600000);
      if (kst.y !== year) {
        ms = solveLongitude(deg, Date.UTC(year + (kst.y < year ? 1 : -1), 0, 6) + i * 15.2184 * MS_DAY);
      }
      out.push({ name: name, hanja: HANJA[name], deg: deg, ms: ms, kst: dateParts(ms + 9 * 3600000) });
    }
    return out;
  }

  function dateParts(ms) {
    var d = new Date(ms);
    return {
      y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
      h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(),
      ms: ms
    };
  }

  /* 주어진 시점 주변(±13개월)의 절기를 시간순으로 */
  var _cache = {};
  function termsAround(ms) {
    var y = new Date(ms + 9 * 3600000).getUTCFullYear();
    var list = [];
    for (var k = y - 1; k <= y + 1; k++) {
      if (!_cache[k]) _cache[k] = termsOfYear(k);
      list = list.concat(_cache[k]);
    }
    list.sort(function (a, b) { return a.ms - b.ms; });
    return list;
  }

  /* 시점 이전(포함) 마지막 절기 */
  function lastTermBefore(ms) {
    var list = termsAround(ms), best = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].ms <= ms) best = list[i]; else break;
    }
    return best;
  }

  /* 대운 산출용: 시점 이후 첫 절기 */
  function firstTermAfter(ms) {
    var list = termsAround(ms);
    for (var i = 0; i < list.length; i++) if (list[i].ms > ms) return list[i];
    return null;
  }

  /* 진태양시 보정(분): (출생지 경도 − 그 시대 표준 자오선) × 4 + 균시차 */
  function trueSolarOffsetMinutes(ms, longitudeDeg, meridianDeg) {
    var jde = jdFromUTC(ms) + deltaT(new Date(ms).getUTCFullYear()) / 86400;
    var mer = typeof meridianDeg === 'number' ? meridianDeg : 135;
    return (longitudeDeg - mer) * 4 + equationOfTime(jde);
  }
  function equationOfTimeAt(ms) {
    var jde = jdFromUTC(ms) + deltaT(new Date(ms).getUTCFullYear()) / 86400;
    return equationOfTime(jde);
  }

  root.PC = root.PC || {};
  root.PC.astro = {
    deltaT: deltaT, apparentLongitude: apparentLongitude, equationOfTime: equationOfTime,
    obliquity: obliquity, termsOfYear: termsOfYear, termsAround: termsAround,
    lastTermBefore: lastTermBefore, firstTermAfter: firstTermAfter,
    trueSolarOffsetMinutes: trueSolarOffsetMinutes, equationOfTimeAt: equationOfTimeAt,
    solveLongitude: solveLongitude,
    dateParts: dateParts, TERMS: TERMS, HANJA: HANJA, MS_DAY: MS_DAY, jdFromUTC: jdFromUTC
  };
})(typeof window !== 'undefined' ? window : globalThis);
