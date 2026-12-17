/* ux.js — 2026-12-17 대표님 승인 UX 개선 레이어.
   계산 로직(assets/saju.js 등)은 건드리지 않고, 이미 계산돼 화면에 나온 결과를
   읽기 쉽게 재배치·요약한다. 입력값은 어디에도 전송하지 않는다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var clean = function (s) { return String(s || '').replace(/\s+/g, ' ').trim(); };

  /* ---------- 스타일 ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.ux-tarot-big{display:block;width:100%;margin:14px 0;padding:20px 16px;font-size:1.25rem;font-weight:800;border-radius:18px;border:2px solid #d9a441;background:linear-gradient(135deg,#3b2a63,#6d3b8a);color:#ffe9b8;cursor:pointer}' +
    '.ux-tarot-big small{display:block;font-size:.85rem;font-weight:500;color:#e8dcff;margin-top:4px}' +
    '.ux-box{border:2px solid #d9a441;border-radius:18px;padding:18px 16px;margin:16px 0;background:rgba(255,233,184,.08)}' +
    '.ux-oneline{font-size:1.2rem;font-weight:800;line-height:1.55;margin:0 0 10px}' +
    '.ux-sub{font-size:.95rem;line-height:1.65;margin:6px 0}' +
    '.ux-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}' +
    '.ux-chip{border:1px solid #d9a441;border-radius:999px;padding:3px 10px;font-size:.85rem}' +
    '.ux-share{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}' +
    '.ux-share button{flex:1 1 42%;padding:13px 8px;font-size:1rem;font-weight:700;border-radius:12px;border:1px solid #d9a441;background:#2b2145;color:#ffe9b8;cursor:pointer}' +
    '.ux-fields h3{margin:4px 0 12px}' +
    '.ux-card{border:1px solid rgba(217,164,65,.55);border-radius:14px;padding:14px;margin:10px 0}' +
    '.ux-card h4{margin:0 0 8px;font-size:1.08rem}' +
    '.ux-card p{line-height:1.75;margin:6px 0}' +
    '.ux-easy{font-size:.9rem;opacity:.92}' +
    '@media print{.ux-share,.ux-tarot-big{display:none!important}}';
  document.head.appendChild(css);

  /* ---------- 1) 첫 화면 재배치: 입력 먼저, 타로 큰 버튼, 사전은 결과 아래 ---------- */
  function layout() {
    var main = $('main'), view = $('#view-saju');
    if (!main || !view || view.dataset.uxMoved) return;
    view.dataset.uxMoved = '1';
    main.insertBefore(view, main.firstChild);
    var big = document.createElement('button');
    big.type = 'button'; big.className = 'ux-tarot-big';
    big.innerHTML = '🔮 타로 뽑기<small>사주 말고 오늘의 카드 한 장이 궁금하면 여기를 눌러요</small>';
    big.addEventListener('click', function () {
      var tab = $('[data-view="tarot"]'); if (tab) tab.click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    view.parentNode.insertBefore(big, view.nextSibling);
    var dict = $('.pf-words');
    var result = $('#sajuResult');
    if (dict && result) result.parentNode.insertBefore(dict, result.nextSibling);
    $$('[data-view]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        setTimeout(function () { big.style.display = view.hidden ? 'none' : ''; }, 30);
      });
    });
  }

  /* ---------- 2) 결과 요약 ---------- */
  var SIPSIN = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
  var SIPSIN_EASY = {
    '비견': '내 편·동료의 힘', '겁재': '경쟁심과 추진력', '식신': '먹고 즐기고 표현하는 복',
    '상관': '재능과 말솜씨, 틀 깨기', '편재': '큰돈·기회를 잡는 감각', '정재': '차곡차곡 모으는 알뜰함',
    '편관': '압박을 이기는 승부욕', '정관': '책임감과 체면, 안정된 자리',
    '편인': '남다른 직감과 공부 머리', '정인': '배움과 어른의 도움'
  };
  var OHAENG = [['목', '목(나무)'], ['화', '화(불)'], ['토', '토(흙)'], ['금', '금(쇠)'], ['수', '수(물)']];

  function articleBy(result, word) {
    var found = null;
    $$('article', result).forEach(function (a) {
      var h = a.querySelector('h3,h4');
      if (!found && h && clean(a.textContent).slice(0, 30).indexOf(word) > -1) {
        found = { title: clean(h.textContent), body: $$('p', a).map(function (p) { return clean(p.textContent); }).filter(Boolean) };
      }
    });
    return found;
  }
  function firstSentences(paras, n) {
    var text = (paras || []).join(' ');
    var parts = text.split(/(?<=다\.|요\.|죠\.|니다\.)\s+/);
    return parts.slice(0, n || 3).join(' ');
  }
  function toast(btn, msg) {
    var old = btn.textContent; btn.textContent = msg;
    setTimeout(function () { btn.textContent = old; }, 1800);
  }
  function copyText(text, btn) {
    function done() { toast(btn, '✅ 복사됐어요'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast(btn, '복사가 안 돼요'); }
      ta.remove();
    }
  }

  function enhance() {
    var result = $('#sajuResult');
    if (!result || result.hidden || $('.ux-box', result)) return;
    var titleEl = result.querySelector('h2');
    if (!titleEl || !/생/.test(titleEl.textContent)) return;
    var text = result.innerText || '';
    var trait = articleBy(result, '기질');
    var rel = articleBy(result, '관계');
    var work = articleBy(result, '일');
    var money = articleBy(result, '재물');
    var life = articleBy(result, '생활');
    var daeun = articleBy(result, '대운');
    if (!trait) return;

    var traitName = trait.title.split('—').slice(1).join('—').trim() || trait.title;
    var oneLine = '✨ 한 줄 총평 — ' + traitName + '. ' + firstSentences(trait.body, 1);

    /* 십신 분포: 사주팔자 표 부분만 센다 */
    var paljaText = text.split('오행 세력')[0];
    var counts = SIPSIN.map(function (name) {
      return { name: name, n: paljaText.split(name).length - 1 };
    }).filter(function (c) { return c.n > 0; }).sort(function (a, b) { return b.n - a.n; });
    var top = counts[0];

    /* 오행 개수 */
    var ohaeng = OHAENG.map(function (o) {
      var m = text.match(new RegExp(o[0] + '\\s*(\\d+)'));
      return { label: o[1], n: m ? parseInt(m[1], 10) : 0 };
    });
    var oMax = ohaeng.slice().sort(function (a, b) { return b.n - a.n; })[0];
    var oMin = ohaeng.slice().sort(function (a, b) { return a.n - b.n; })[0];

    /* 인생 흐름 초년·중년·말년: 대운 목록에서 나이 구간을 읽는다 */
    var periods = [];
    text.split('
').forEach(function (li) {
      var t = clean(li);
      var m = t.match(/(\d+)\s*~\s*(\d+)세/);
      if (!m) return;
      var sip = SIPSIN.filter(function (s) { return t.indexOf(s) > -1; })[0] || '';
      periods.push({ from: parseInt(m[1], 10), to: parseInt(m[2], 10), sip: sip });
    });
    function flow(label, lo, hi, easy) {
      var items = periods.filter(function (p) { return p.from >= lo && p.from < hi; });
      if (!items.length) return '';
      var desc = items.map(function (p) {
        return p.from + '~' + p.to + '세' + (p.sip ? ' ' + p.sip + '(' + SIPSIN_EASY[p.sip] + ')' : '');
      }).join(' → ');
      return '<p class="ux-sub"><strong>' + label + '</strong> ' + esc(desc) + '<br><span class="ux-easy">' + easy + '</span></p>';
    }
    var flowHtml =
      flow('🌱 초년 (어릴 때~20대)', 0, 30, '배우고 부딪히며 내 색깔을 찾는 시기예요.') +
      flow('🌳 중년 (30~50대)', 30, 60, '일과 돈, 가정의 중심을 잡아가는 시기예요.') +
      flow('🌙 말년 (60대 이후)', 60, 999, '쌓아온 것을 누리고 나누는 시기예요.');

    var summary = document.createElement('section');
    summary.className = 'ux-box';
    summary.innerHTML =
      '<p class="ux-oneline">' + esc(oneLine) + '</p>' +
      (top ? '<p class="ux-sub">가장 두드러지는 기운은 <strong>' + esc(top.name) + '</strong>(' + esc(SIPSIN_EASY[top.name]) + ')이에요. ' +
        '십신(사주 속 역할 이름) 분포는 아래와 같아요.</p>' : '') +
      '<div class="ux-chips">' + counts.map(function (c) {
        return '<span class="ux-chip">' + esc(c.name) + ' ' + c.n + '개</span>';
      }).join('') + '</div>' +
      '<p class="ux-sub">오행(목·화·토·금·수 다섯 기운)은 ' +
        ohaeng.map(function (o) { return esc(o.label) + ' ' + o.n + '개'; }).join(' · ') + '예요.</p>' +
      (flowHtml ? '<h3>인생 흐름 — 초년 · 중년 · 말년</h3>' + flowHtml +
        '<p class="ux-easy">대운(10년마다 바뀌는 큰 흐름)이 바뀌는 해에는 일·이사·관계에 변화가 오기 쉬워요.</p>' : '') +
      '<div class="ux-share">' +
      '<button type="button" data-ux="link">🔗 링크 복사</button>' +
      '<button type="button" data-ux="copy">📋 결과 요약 복사</button>' +
      '<button type="button" data-ux="img">🖼 이미지 저장</button>' +
      '<button type="button" data-ux="print">🖨 인쇄 · PDF</button></div>' +
      '<p class="ux-easy">링크에는 생년월일이 들어가지 않아요. 결과는 요약 복사나 이미지로만 나눠요.</p>';

    var anchor = titleEl;
    while (anchor.parentNode && anchor.parentNode !== result) anchor = anchor.parentNode;
    result.insertBefore(summary, anchor.nextSibling);

    /* 분야별 풀이 카드 */
    function card(icon, name, art, easy, sentences) {
      if (!art) return '';
      return '<div class="ux-card"><h4>' + icon + ' ' + name + '</h4>' +
        '<p>' + esc(firstSentences(art.body, sentences || 4)) + '</p>' +
        (easy ? '<p class="ux-easy">💡 쉽게 말하면 — ' + esc(easy) + '</p>' : '') + '</div>';
    }
    var strength = top ? '내 무기인 ' + top.name + '(' + SIPSIN_EASY[top.name] + ') 기운을 잘 쓰는 자리에서 빛나요. ' +
      '특히 ' + oMax.label + ' 기운이 넉넉하니 그쪽 활동을 늘리면 힘이 붙어요.' : '';
    var caution = oMin.n === 0
      ? oMin.label + ' 기운이 비어 있어요. 그쪽 일은 서두르지 말고, 부족한 만큼 생활 습관으로 채워 주세요. 큰 결정은 하루 재워 보고 정하면 실수가 줄어요.'
      : oMax.label + ' 기운이 가장 세요. 그쪽으로 과하게 치우칠 때만 조심하면 돼요. 큰 결정은 하루 재워 보고 정하면 실수가 줄어요.';
    var fields = document.createElement('section');
    fields.className = 'ux-box ux-fields';
    fields.innerHTML = '<h3>분야별 풀이 — 자세히, 쉽게</h3>' +
      card('🧭', '성격', trait, '일간(태어난 날의 기운, 나를 뜻해요)이 만드는 기본 성격이에요.', 4) +
      '<div class="ux-card"><h4>💪 강점</h4><p>' + esc(strength) + '</p></div>' +
      '<div class="ux-card"><h4>⚠️ 조심할 점</h4><p>' + esc(caution) + '</p></div>' +
      card('💗', '연애 · 관계', rel, '배우자궁(태어난 날 아래 자리)은 가까이 지내는 사람과의 인연을 봐요.', 4) +
      card('💰', '재물', money, '재성(돈을 뜻하는 기운)이 재물운의 중심이에요.', 4) +
      card('💼', '직업 · 일', work, '관성(자리와 책임을 뜻하는 기운)과 식상(표현·재능)이 일의 방향을 정해요.', 4) +
      card('🌿', '건강 · 생활', life, '오행의 많고 적음으로 몸의 균형을 가볍게 살펴봐요. 아픈 곳이 있으면 병원 진료가 먼저예요.', 4) +
      card('🌊', '대운 흐름', daeun, '대운은 10년 단위 큰 날씨예요. 좋은 대운엔 밀어붙이고, 조심할 대운엔 지키는 쪽이 유리해요.', 4);
    var puli = $$('h2,h3,h4', result).filter(function (h) { return clean(h.textContent).indexOf('카드') > -1; })[0];
    if (puli) {
      var a2 = puli;
      while (a2.parentNode && a2.parentNode !== result) a2 = a2.parentNode;
      result.insertBefore(fields, a2);
    } else result.appendChild(fields);

    /* 공유 버튼 동작 */
    var shareText = oneLine + '\n' +
      (top ? '두드러지는 기운: ' + top.name + '(' + SIPSIN_EASY[top.name] + ')\n' : '') +
      '오행: ' + ohaeng.map(function (o) { return o.label + ' ' + o.n + '개'; }).join(' · ') + '\n' +
      '— 팔자나침반에서 내 사주 보기: ' + location.origin + location.pathname;
    $$('[data-ux]', summary).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.dataset.ux;
        if (kind === 'link') copyText(location.origin + location.pathname, btn);
        else if (kind === 'copy') copyText(shareText, btn);
        else if (kind === 'print') window.print();
        else if (kind === 'img') saveImage(shareText, btn);
      });
    });
  }

  function saveImage(text, btn) {
    var lines = [];
    var canvas = document.createElement('canvas');
    canvas.width = 900; canvas.height = 1200;
    var ctx = canvas.getContext('2d');
    ctx.font = '34px sans-serif';
    text.split('\n').forEach(function (para) {
      var line = '';
      para.split('').forEach(function (ch) {
        if (ctx.measureText(line + ch).width > 780) { lines.push(line); line = ch; }
        else line += ch;
      });
      lines.push(line); lines.push('');
    });
    ctx.fillStyle = '#241a3f'; ctx.fillRect(0, 0, 900, 1200);
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 6; ctx.strokeRect(24, 24, 852, 1152);
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 44px sans-serif';
    ctx.fillText('🧭 팔자나침반 사주 총평', 60, 110);
    ctx.font = '34px sans-serif'; ctx.fillStyle = '#ffffff';
    lines.slice(0, 22).forEach(function (line, i) { ctx.fillText(line, 60, 190 + i * 46); });
    var a = document.createElement('a');
    a.download = 'palja-saju.png';
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a); a.click(); a.remove();
    toast(btn, '✅ 저장했어요');
  }

  function init() {
    layout(); enhance();
    var result = $('#sajuResult');
    if (result && window.MutationObserver) {
      var timer = null;
      new MutationObserver(function () {
        clearTimeout(timer); timer = setTimeout(enhance, 60);
      }).observe(result, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
