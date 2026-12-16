/* 팔자나침반 · 타로 진행 엔진
 * 셔플(시드) → 팬에서 선택 → 뒤집기 → 해석. 같은 시드·선택이면 같은 결과(공유 링크 재현).
 */
(function (root) {
  'use strict';
  var T = root.PC_TAROT;

  function buildDeck() {
    var deck = [];
    T.MAJORS.forEach(function (m) {
      deck.push({
        id: 'm' + m.n, type: 'major', n: m.n, ko: m.ko, en: m.en, glyph: m.glyph, el: m.el,
        suit: null, up: m.up, rev: m.rev, upText: m.upText, revText: m.revText
      });
    });
    T.SUITS.forEach(function (s) {
      s.cards.forEach(function (row) {
        deck.push({
          id: s.key.charAt(0) + row[0], type: 'minor', suit: s.key, suitKo: s.ko, n: row[0],
          ko: row[1], en: row[2], el: s.el, up: row[3], rev: row[4], upText: row[5], revText: row[6]
        });
      });
    });
    return deck;
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function shuffle(deck, seed) {
    var rnd = mulberry32(seed >>> 0);
    var arr = deck.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  var FAN_SIZE = 22;

  function newSession(spreadId, seed) {
    var spread = T.SPREADS.filter(function (s) { return s.id === spreadId; })[0] || T.SPREADS[0];
    if (!seed) seed = (Math.floor(Math.random() * 0x7fffffff) ^ (Date.now() & 0xffff)) >>> 0;
    var deck = buildDeck();
    var order = shuffle(deck, seed);
    var fan = order.slice(0, FAN_SIZE).map(function (card, i) {
      var rnd = mulberry32((seed >>> 0) + 7919 * (i + 1));
      return { card: card, reversed: rnd() < 0.42 };
    });
    return { spread: spread, seed: seed >>> 0, order: order, fan: fan, picks: [] };
  }

  function pick(session, fanIndex) {
    if (session.picks.length >= session.spread.cards) return null;
    if (session.picks.some(function (p) { return p.fanIndex === fanIndex; })) return null;
    var item = session.fan[fanIndex];
    if (!item) return null;
    var rec = { fanIndex: fanIndex, card: item.card, reversed: item.reversed };
    session.picks.push(rec);
    return rec;
  }

  function hasBatchim(w) {
    var c = w.charCodeAt(w.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return false;
    return (c - 0xAC00) % 28 !== 0;
  }
  function josa(w, a, b) { return w + (hasBatchim(w) ? a : b); }

  /* 예스/노 판정 — 정·역방향 + 카드 난이도 + 메이저 가중치를 함께 본다.
   * 단정하지 않기 위해 '판단 유보' 구간을 둔다. */
  var NO_LEAN = { m13: 1, m15: 1, m16: 1, m18: 1, s3: 1, s5: 1, s8: 1, s9: 1, s10: 1, c5: 1, c8: 1, p5: 1, w5: 1, w10: 1, w7: 1 };

  function dominant(list) {
    var m = {};
    list.forEach(function (x) { m[x] = (m[x] || 0) + 1; });
    var best = null;
    Object.keys(m).forEach(function (k) { if (!best || m[k] > m[best]) best = k; });
    return { key: best, n: best ? m[best] : 0, all: m };
  }

  function reading(session) {
    var picks = session.picks;
    var majors = picks.filter(function (p) { return p.card.type === 'major'; }).length;
    var revs = picks.filter(function (p) { return p.reversed; }).length;
    var suits = picks.filter(function (p) { return p.card.suit; }).map(function (p) { return p.card.suit; });
    var domSuit = suits.length ? dominant(suits) : null;
    if (domSuit && domSuit.n === 1 && suits.length > 1) domSuit.tie = true;
    var elList = picks.map(function (p) { return p.card.el; });
    var domEl = dominant(elList);

    var SUIT_MEAN = {
      wands: '완드(불) — 일·추진·열정의 축이 이번 질문의 중심입니다. 머리로 정한 것보다 몸이 먼저 움직이는 쪽이 답에 가깝습니다.',
      cups: '컵(물) — 감정과 관계의 축이 중심입니다. 조건보다 마음의 온도가 결과를 가릅니다.',
      swords: '소드(공기) — 생각과 말의 축이 중심입니다. 감정보다 사실 확인과 정리가 먼저 필요한 국면입니다.',
      pentacles: '펜타클(흙) — 돈과 현실의 축이 중심입니다. 기대보다 실제 숫자와 시간이 답을 만듭니다.'
    };
    var EL_MEAN = {
      '불': '불의 기운이 많아 결론을 빨리 내리고 싶은 상태입니다. 속도는 좋지만 확인을 건너뛰면 같은 자리를 다시 돕니다.',
      '물': '물의 기운이 많아 감정의 파장이 큽니다. 지금의 판단은 컨디션에 따라 흔들릴 수 있습니다.',
      '공기': '공기의 기운이 많아 생각이 많습니다. 결론을 내리기 전에 정보를 한 번 더 대조하세요.',
      '흙': '흙의 기운이 많아 현실적인 문제로 좁혀집니다. 추상적인 기대보다 지금 손에 잡히는 것부터 정리하세요.',
      '메이저': '큰 흐름(메이저)이 중심입니다. 내 의지보다 판 자체가 움직이는 국면이라, 저항보다 방향 파악이 이롭습니다.'
    };

    var POS_HINT = {
      '오늘의 결': '오늘 하루는 ', '지금의 나': '지금의 내 자리에서는 ', '상대 쪽 기류': '상대 쪽 분위기로는 ',
      '다가올 지점': '앞으로 다가올 지점은 ', '지금의 흐름': '지금 흐름은 ', '새는 곳': '새는 지점은 ',
      '나아질 길': '나아질 길은 ', '현재 자리': '현재 자리는 ', '걸림돌': '걸림돌은 ', '다음 선택': '다음 선택은 ',
      '이 질문의 답': '이 질문에는 ', 'A를 택하면': 'A를 택하면 ', 'B를 택하면': 'B를 택하면 ',
      '시작': '시작은 ', '과정': '과정은 ', '방해': '방해는 ', '도움': '도움은 ', '결과': '결과는 '
    };
    /* ── 카드별 상세 해석 (2026-12-16 보강) ────────────────────────────
     * ① 핵심 상징: 이 카드가 원래 무슨 뜻인지(정/역방향)
     * ② 이 자리에서: 스프레드 주제 × 자리 × 원소로 읽은 맞춤 해석
     * ③ 오늘 할 일: 바로 쓸 수 있는 한 줄 행동
     * + 주의 포인트(역방향·판단 유보 카드)
     * 문장 데이터는 assets/tarot-text.js (78장 전부). */
    var TXT = root.PC_TAROT_TEXT || { ADVICE: {}, TOPIC: {}, STAGE: {}, FRAME: {} };
    var items = picks.map(function (p, i) {
      var c = p.card;
      var sid = session.spread.id;
      var pos = session.spread.positions[i] || (i + 1) + '번째';
      var kw = p.reversed ? c.rev : c.up;
      var suitKey = c.type === 'major' ? 'major' : c.suit;
      var stage = (TXT.STAGE[sid] || [])[i] || (pos + ' 자리입니다.');
      var topic = (TXT.TOPIC[sid] || {})[suitKey] || '';
      var adv = TXT.ADVICE[c.id] || {};
      var caution = '';
      if (p.reversed) {
        caution = '역방향입니다 — ‘' + kw[0] + '’이(가) 과해지거나 안쪽으로 돌아 있는 상태예요. 반대 방향으로 밀어붙이기보다 한 걸음 물러나 확인하는 편이 낫습니다.';
      } else if (NO_LEAN[c.id] && (sid === 'yesno' || sid === 'fork')) {
        caution = '단정하기 어려운 카드입니다. 예/아니오를 급히 정하기보다 조건이 갖춰졌는지부터 확인하세요.';
      }
      return {
        index: i, position: pos,
        card: c, reversed: p.reversed,
        keywords: kw,
        symbol: p.reversed ? c.revText : c.upText,
        fit: stage + ' 이 카드는 <b>' + kw[0] + (kw[1] ? '·' + kw[1] : '') + '</b> 쪽으로 읽힙니다. ' + topic,
        advice: p.reversed ? (adv.rev || '') : (adv.up || ''),
        caution: caution,
        text: (POS_HINT[pos] || '') + (p.reversed ? c.revText : c.upText),
        label: c.ko + (p.reversed ? ' (역방향)' : ' (정방향)')
      };
    });
    var flow = '';
    var balance = '';
    var conclusion = '';
    var mistake = '';
    if (items.length > 1) {
      var f = items[0], l = items[items.length - 1];
      flow = f.card.ko + '(' + f.keywords[0] + ')에서 ' + l.card.ko + '(' + l.keywords[0] + ')로 흐릅니다. ' +
        (f.reversed ? '출발점이 안쪽으로 돌아 있어, 첫 단계에서 확인할 것이 남아 있습니다. '
                    : '출발은 열려 있습니다. ') +
        (l.reversed ? '끝은 아직 닫혀 있으니 마무리를 재촉하지 마세요.'
                    : '끝은 열린 쪽으로 향합니다. 마무리 행동을 미루지 않으면 결과가 남습니다.');
    } else {
      flow = '한 장으로 보는 자리입니다. 카드가 말하는 한 가지에 오늘 하루를 맞춰 보세요.';
    }
    var elCount = {};
    picks.forEach(function (p) { elCount[p.card.el] = (elCount[p.card.el] || 0) + 1; });
    var elOrder = ['불', '물', '공기', '흙', '메이저'];
    var elParts = elOrder.filter(function (k) { return elCount[k]; })
      .map(function (k) { return k + ' ' + elCount[k]; }).join(' · ');
    var topEl = elOrder.filter(function (k) { return elCount[k]; })
      .sort(function (a, b) { return elCount[b] - elCount[a]; })[0];
    balance = '이번 구성은 ' + elParts + '입니다. ' + (EL_MEAN[topEl] || '');
    if (revs >= Math.ceil(picks.length / 2)) {
      conclusion = '지금은 새로 벌이기보다 정리하고 확인하는 국면입니다. 오늘의 목표는 “하나를 끝내는 것”으로 잡으세요.';
    } else if (majors >= Math.ceil(picks.length / 2)) {
      conclusion = '큰 흐름이 움직이는 국면입니다. 내 의지로 밀어붙이기보다 판의 방향을 읽고 올라타는 쪽이 빠릅니다.';
    } else {
      conclusion = '일상의 작은 선택이 결과를 만드는 국면입니다. 거창한 계획보다 오늘 한 걸음이 답입니다.';
    }
    var revItems = items.filter(function (it) { return it.reversed; });
    mistake = revItems.length
      ? '피해야 할 실수 — ' + revItems.map(function (it) { return it.card.ko + '의 ‘' + it.card.rev[0] + '’'; }).join(', ') +
        ' 쪽으로 기울는 것입니다. 그 감정이 올라오면 결정을 하루 미루세요.'
      : '피해야 할 실수 — 카드가 좋게 나왔다고 확인 없이 밀어붙이는 것입니다. 한 번 더 확인하고 움직이면 흐름이 유지됩니다.';

    // 종합
    var lines = [];
    if (majors >= Math.ceil(picks.length / 2)) {
      lines.push('메이저 아르카나가 ' + majors + '장 — 이번 질문은 하루 이틀의 문제가 아니라 판이 바뀌는 국면입니다. 개별 선택보다 큰 방향을 먼저 확인하세요.');
    } else if (majors === 0) {
      lines.push('메이저 없이 마이너만 나왔습니다. 큰 운명보다 지금의 습관과 일상이 결과를 만드는 국면입니다. 작은 결정 하나가 답이 됩니다.');
    }
    if (domSuit) lines.push(SUIT_MEAN[domSuit.key]);
    else lines.push(EL_MEAN[domEl.key] || '');
    if (revs > 0) {
      var revList = items.filter(function (it) { return it.reversed; })
        .map(function (it) { return it.card.ko + '=' + it.card.rev[0]; });
      lines.push('역방향 ' + revs + '장(' + revList.join(', ') + ')은 각 카드의 역방향 의미로 읽습니다. 무조건 나쁜 뜻이 아니라, 그 자리의 힘이 안쪽으로 돌아 있다는 표시입니다.');
    }

    var verdict = null;
    if (session.spread.id === 'yesno' && picks.length === 1) {
      var p0 = picks[0], c0 = p0.card;
      var score = (p0.reversed ? -1 : 1) + (NO_LEAN[c0.id] ? -1 : 0) + (c0.type === 'major' ? 0.5 : 0);
      var kw = p0.reversed ? c0.rev[0] : c0.up[0];
      if (score >= 1) {
        verdict = { label: '예 쪽', tone: 'yes',
          text: josa(c0.ko, '이', '가') + ' ' + (p0.reversed ? '역방향' : '정방향') + '입니다. 핵심은 ' + kw +
            ' — 이걸 실제 행동으로 옮길 때 그 신호가 살아납니다. 확정 답이 아니라 한 가지 관점으로 읽어 주세요.' };
      } else if (score <= -1) {
        verdict = { label: '지금은 아닌 쪽', tone: 'no',
          text: josa(c0.ko, '이', '가') + ' ' + (p0.reversed ? '역방향' : '정방향') + ' — "' + kw +
            '"이 먼저라는 신호입니다. 조건을 바꾸지 않으면 같은 흐름이 반복되기 쉬우니, 판단을 미루거나 조건을 다시 세워 보세요.' };
      } else {
        verdict = { label: '판단 유보', tone: '',
          text: josa(c0.ko, '이', '가') + ' ' + (p0.reversed ? '역방향' : '정방향') + '으로 예/아니오가 갈리는 카드입니다. "' + kw +
            '"가 지금의 핵심이니, 이 조건이 해결되는지 먼저 확인하세요.' };
      }
    }

    var summary = lines.filter(Boolean).join(' ');
    var actions = items.map(function (it) { return it.advice; }).filter(Boolean);
    return {
      session: session, spread: session.spread, items: items, majors: majors, reversals: revs,
      domSuit: domSuit, domEl: domEl, verdict: verdict, summary: summary,
      flow: flow, balance: balance, conclusion: conclusion, mistake: mistake, actions: actions,
      evidence: items.map(function (it) {
        return it.position + ' · ' + it.label + ' · ' + it.keywords.join('·');
      })
    };
  }

  /* 공유 코드: v1.시드36.선택목록.스프레드 */
  function shareCode(session) {
    var picks = session.picks.map(function (p) { return p.fanIndex; }).join('-');
    return ['v1', session.seed.toString(36), picks, session.spread.id].join('.');
  }
  function parseShare(code) {
    if (!code) return null;
    var parts = code.split('.');
    if (parts.length !== 4 || parts[0] !== 'v1') return null;
    var seed = parseInt(parts[1], 36);
    if (!isFinite(seed)) return null;
    var idxs = parts[2] ? parts[2].split('-').map(function (x) { return parseInt(x, 10); }) : [];
    var s = newSession(parts[3], seed);
    idxs.forEach(function (i) { pick(s, i); });
    return s;
  }

  /* 오늘의 카드 — 날짜로 고정 */
  function dailyCard(dateStr, theme) {
    var seed = 0;
    for (var i = 0; i < dateStr.length; i++) seed = (seed * 31 + dateStr.charCodeAt(i)) >>> 0;
    var s = newSession('today', seed);
    return pick(s, 0);
  }

  /* 결과 이미지 저장 — 1080x1350 PNG */
  function exportImage(rd, theme) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var P = root.PC_ART.PALETTE[theme || 'gold'];
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, P.bg1); g.addColorStop(1, P.bg2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 글로우
    var rg = ctx.createRadialGradient(W * 0.5, H * 0.28, 0, W * 0.5, H * 0.28, W * 0.7);
    rg.addColorStop(0, P.accent + '33'); rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = P.line; ctx.globalAlpha = .5; ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56); ctx.globalAlpha = 1;
    ctx.fillStyle = P.line;
    ctx.font = '600 26px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText('팔자나침반 · 타로', 64, 92);
    ctx.font = '700 62px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(rd.spread.name, 64, 176);
    ctx.fillStyle = P.dim;
    ctx.font = '400 28px "Pretendard Variable", Pretendard, sans-serif';
    var today = new Date();
    ctx.fillText(today.getFullYear() + '. ' + (today.getMonth() + 1) + '. ' + today.getDate() + ' · ' + rd.spread.desc, 64, 224);

    var n = rd.items.length;
    var gap = 28;
    var cw = Math.min(230, (W - 128 - gap * (n - 1)) / n);
    var ch = cw * 400 / 240;
    var startX = (W - (cw * n + gap * (n - 1))) / 2;

    /* ── 세로 배치: 카드 블록·키워드·종합을 헤더와 푸터 사이에 균형 있게 ──
     * 카드만 위에 붙고 아래가 비어 보이지 않도록 남는 높이를 위 여백·카드↔키워드·
     * 키워드↔종합 세 곳에 나눠 넣는다(위 45% / 사이 22% / 아래 33%). */
    var KF = '500 21px "Pretendard Variable", Pretendard, sans-serif';
    var SF = '400 24px "Pretendard Variable", Pretendard, sans-serif';
    ctx.font = KF;
    var kwLines = 1;
    rd.items.forEach(function (it) {
      kwLines = Math.max(kwLines, countLines(ctx, it.keywords.join(' · '), cw));
    });
    var labelH = 16 + 34 + 30 * kwLines + 10;        // 포지션 상단 ~ 방향 하단
    ctx.font = SF;
    var sumLines = countLines(ctx, rd.summary, W - 128);
    var sumH = 22 + 46 + 38 * (sumLines - 1) + 10 + (rd.verdict ? 26 + 34 : 0);
    /* 네 구간 여백(헤더↔카드 / 카드↔키워드 / 키워드↔종합 / 종합↔푸터)을 같게 */
    var HDR_BOTTOM = 240, FOOT_TOP = H - 72;
    var G = (FOOT_TOP - HDR_BOTTOM - (ch + labelH + sumH)) / 4;
    G = Math.max(46, Math.min(140, G));
    var cardY = HDR_BOTTOM + G;
    var GAP_CARDS_LABEL = G + 16, GAP_LABEL_SUM = G;

    var pending = rd.items.map(function (it, i) {
      return new Promise(function (resolve) {
        var svg = root.PC_ART.cardFace(it.card, { theme: theme, reversed: it.reversed, suffix: 'exp' + i });
        var img = new Image();
        img.onload = function () {
          ctx.drawImage(img, startX + i * (cw + gap), cardY, cw, ch);
          resolve(true);
        };
        img.onerror = function () { resolve(false); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
    });

    return Promise.all(pending).then(function () {
      var y = cardY + ch + GAP_CARDS_LABEL;
      ctx.textAlign = 'left';
      rd.items.forEach(function (it, i) {
        var x = startX + i * (cw + gap);
        ctx.fillStyle = P.accent;
        ctx.font = '600 22px "Pretendard Variable", Pretendard, sans-serif';
        ctx.fillText(it.position, x, y);
        ctx.fillStyle = P.text;
        ctx.font = '500 21px "Pretendard Variable", Pretendard, sans-serif';
        wrap(ctx, it.keywords.join(' · '), x, y + 34, cw, 26);
        ctx.fillStyle = P.dim;
        ctx.font = '400 18px "Pretendard Variable", Pretendard, sans-serif';
        wrap(ctx, it.reversed ? '역방향' : '정방향', x, y + 34 + 30 * kwLines, cw, 24);      });

      var sy = y + labelH + GAP_LABEL_SUM + 6;    // 포지션 글자 상단 보정(16) - 종합 글자 상단 보정(22)
      ctx.fillStyle = P.text;
      ctx.font = '600 30px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText('종합', 64, sy);
      ctx.fillStyle = P.dim;
      ctx.font = SF;
      wrap(ctx, rd.summary, 64, sy + 46, W - 128, 38);
      if (rd.verdict) {
        var vy = sy + 46 + 38 * (sumLines - 1) + 26 + 34;
        ctx.fillStyle = P.accent;
        ctx.font = '700 34px "Pretendard Variable", Pretendard, sans-serif';
        ctx.fillText(rd.verdict.label, 64, vy);
      }
      ctx.fillStyle = P.dim;
      ctx.font = '400 20px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText('palja-compass · 참고용 해석입니다 (서버 전송 0)', 64, H - 56);
      return cv.toDataURL('image/png');
    });
  }

  /* wrap()과 같은 줄바꿈 규칙으로 줄 수만 센다 (높이 계산용) */
  function countLines(ctx, text, maxW) {
    var words = String(text).split(' '), line = '', lines = 1;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { line = words[i]; lines++; }
      else line = test;
      while (ctx.measureText(line).width > maxW && line.length > 1) {
        var cut = line.length - 1;
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxW) cut--;
        line = line.slice(cut); lines++;
      }
    }
    return lines;
  }

  function wrap(ctx, text, x, y, maxW, lh) {
    var words = String(text).split(' '), line = '', yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = words[i]; yy += lh; }
      else line = test;
      while (ctx.measureText(line).width > maxW) {  // 공백 없는 긴 토막은 글자 단위로
        var cut = line.length - 1;
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxW) cut--;
        ctx.fillText(line.slice(0, cut), x, yy); yy += lh; line = line.slice(cut);
      }
    }
    if (line) ctx.fillText(line, x, yy);
  }

  root.PC.tarot = {
    buildDeck: buildDeck, newSession: newSession, pick: pick, reading: reading,
    shareCode: shareCode, parseShare: parseShare, dailyCard: dailyCard, exportImage: exportImage,
    FAN_SIZE: FAN_SIZE
  };
})(typeof window !== 'undefined' ? window : globalThis);
