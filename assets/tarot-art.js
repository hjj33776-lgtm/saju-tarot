/* 팔자나침반 · 타로 카드 아트 생성기
 * 78장 전부 자체 SVG로 그린다(외부 이미지 0). 테마(골드/에디토리얼/오로라)마다
 * 카드 앞면 프레임·뒷면 문양·색이 바뀐다.
 */
(function (root) {
  'use strict';

  var PALETTE = {
    gold: { bg1: '#171129', bg2: '#0A0718', line: '#E8C07A', line2: '#8A6A3C', text: '#F6EBD6',
            accent: '#F0B95B', face: '#0E0A20', dim: '#9C8FBC', back1: '#1B1436', back2: '#0B0819' },
    editorial: { bg1: '#FCF9F2', bg2: '#F0E8DA', line: '#8C5A43', line2: '#C9A88E', text: '#2A201A',
            accent: '#9C3D2E', face: '#FFFDF7', dim: '#8A7C6E', back1: '#F6EFE2', back2: '#E8DCC8' },
    aurora: { bg1: '#F3EEFF', bg2: '#E1F4F1', line: '#7A69A8', line2: '#A9CFC7', text: '#2C2745',
            accent: '#8E7BD6', dim: '#7F7898', back1: '#F7F3FF', back2: '#E4F1F3' }
  };
  var EL_COLOR = { '불': '#E0894B', '물': '#5B8FD6', '공기': '#93A3B8', '흙': '#C29A52' };

  var SUIT_SYMBOL = {
    wands: function (x, y, s, color) {
      return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')" stroke="' + color + '" stroke-width="3.4" fill="none" stroke-linecap="round">' +
        '<path d="M0 -22V24"/><circle cy="-25" r="4" fill="' + color + '" stroke="none"/>' +
        '<path d="M0 -6c7-3 11-9 12-15-7 1-11 6-12 15z" fill="' + color + '" fill-opacity=".55" stroke="none"/>' +
        '<path d="M0 8c-7-3-11-9-12-15 7 1 11 6 12 15z" fill="' + color + '" fill-opacity=".35" stroke="none"/></g>';
    },
    cups: function (x, y, s, color) {
      return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')" stroke="' + color + '" stroke-width="3.2" fill="none" stroke-linecap="round">' +
        '<path d="M-14-16h28c0 12-6 19-14 19S-14-4-14-16z" fill="' + color + '" fill-opacity=".16"/>' +
        '<path d="M0 3v11M-8 20h16"/><path d="M-19-9c-4 6 2 11 6 11M19-9c4 6-2 11-6 11"/></g>';
    },
    swords: function (x, y, s, color) {
      return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')" stroke="' + color + '" stroke-width="3.2" fill="none" stroke-linecap="round">' +
        '<path d="M0-24V12"/><path d="M0-24l5 9h-10z" fill="' + color + '" stroke="none"/>' +
        '<path d="M-11 12h22M0 12v8"/><circle cy="23" r="3.4" fill="' + color + '" stroke="none"/></g>';
    },
    pentacles: function (x, y, s, color) {
      var pts = [];
      for (var i = 0; i < 5; i++) {
        var a = -Math.PI / 2 + i * 4 * Math.PI / 5;
        pts.push((Math.cos(a) * 15).toFixed(1) + ',' + (Math.sin(a) * 15).toFixed(1));
      }
      return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')" stroke="' + color + '" fill="none" stroke-width="3">' +
        '<circle r="21"/><polygon points="' + pts.join(' ') + '" fill="' + color + '" fill-opacity=".12"/></g>';
    }
  };
  var PIPS = {
    1: [[0, 0, 1.5]],
    2: [[-26, -34, 1.15], [26, 34, 1.15]],
    3: [[0, -48, 1.15], [-28, 30, 1.15], [28, 30, 1.15]],
    4: [[-26, -42, 1], [26, -42, 1], [-26, 36, 1], [26, 36, 1]],
    5: [[0, -58, 1], [-30, -6, 1], [30, -6, 1], [-30, 52, 1], [30, 52, 1]],
    6: [[-26, -58, .95], [26, -58, .95], [-26, -2, .95], [26, -2, .95], [-26, 54, .95], [26, 54, .95]],
    7: [[-26, -64, .9], [26, -64, .9], [-26, -12, .9], [26, -12, .9], [-26, 40, .9], [26, 40, .9], [0, 84, .9]],
    8: [[-26, -62, .88], [26, -62, .88], [-26, -16, .88], [26, -16, .88], [-26, 30, .88], [26, 30, .88], [-26, 76, .88], [26, 76, .88]],
    9: [[-28, -66, .85], [-28, -18, .85], [-28, 30, .85], [-28, 78, .85], [28, -66, .85], [28, -18, .85], [28, 30, .85], [28, 78, .85], [0, 6, .85]],
    10: [[-28, -70, .8], [-28, -24, .8], [-28, 22, .8], [-28, 68, .8], [28, -70, .8], [28, -24, .8], [28, 22, .8], [28, 68, .8], [0, -47, .8], [0, 47, .8]]
  };

  function stars(seed, color, n) {
    var s = seed * 9301 + 49297, out = '';
    for (var i = 0; i < n; i++) {
      s = (s * 9301 + 49297) % 233280;
      var x = 20 + (s / 233280) * 200;
      s = (s * 9301 + 49297) % 233280;
      var y = 40 + (s / 233280) * 320;
      s = (s * 9301 + 49297) % 233280;
      var r = 0.7 + (s / 233280) * 1.1;
      out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(2) + '" fill="' + color + '" fill-opacity="' + (0.12 + (s % 40) / 200).toFixed(2) + '"/>';
    }
    return out;
  }

  /* ── 메이저 22장 상징 ── */
  var MAJOR_ART = {
    fool: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<circle cx="120" cy="150" r="34" fill="' + c + '" fill-opacity=".1"/>' +
        '<circle cx="120" cy="150" r="20" fill="' + c + '" fill-opacity=".22" stroke="none"/>' +
        '<path d="M64 268l34-40 30 30 26-34 22 44"/>' +
        '<path d="M150 236l8 8-8 8"/><path d="M74 232c14-6 22-2 30 6"/>' +
        '<circle cx="186" cy="112" r="3" fill="' + c + '" stroke="none"/>' +
        '<path d="M120 84v-12M120 74l-4 6h8z"/></g>';
    },
    magician: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M96 152c0-14 10-24 24-24s24 10 24 24-10 24-24 24-24-10-24-24z"/>' +
        '<path d="M120 152c-10-14-24-14-24 0s14 14 24 0zm0 0c10-14 24-14 24 0s-14 14-24 0z"/>' +
        '<path d="M120 92V206M152 96l-20-8"/><circle cx="156" cy="88" r="4" fill="' + c + '" stroke="none"/>' +
        '<path d="M74 236h92M74 236v14M166 236v14"/></g>';
    },
    priestess: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M78 96v168M162 96v168"/><path d="M70 96h16M154 96h16"/>' +
        '<circle cx="120" cy="150" r="26" fill="' + c + '" fill-opacity=".1"/>' +
        '<path d="M120 176a34 34 0 0 0 0-52 26 26 0 0 1 0 52z" fill="' + c + '" fill-opacity=".3" stroke="none"/>' +
        '<path d="M104 206c10-8 22-8 32 0"/>' +
        '<path d="M120 232v12M114 238h12" stroke-opacity=".7"/></g>';
    },
    empress: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M120 108c-14 10-22 26-22 44s8 34 22 44c14-10 22-26 22-44s-8-34-22-44z" fill="' + c + '" fill-opacity=".1"/>' +
        '<path d="M120 118v70"/><path d="M98 220c8-6 16-6 22 0 6-6 14-6 22 0"/>' +
        '<path d="M96 96l-6-14 12 6 6-14 6 14 6-14 6 14 12-6-6 14z" fill="' + c + '" fill-opacity=".18"/>' +
        '<path d="M78 244c6-14 14-20 24-20M162 244c-6-14-14-20-24-20"/></g>';
    },
    emperor: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<rect x="86" y="132" width="68" height="86" rx="6"/>' +
        '<path d="M86 176h68M120 132v86" stroke-opacity=".55"/>' +
        '<path d="M92 118c-8-4-12-12-12-20 10 0 16 4 20 12M148 118c8-4 12-12 12-20-10 0-16 4-20 12"/>' +
        '<path d="M104 96h32l-6-12h-20z"/>' +
        '<path d="M70 246h100M120 218v28"/></g>';
    },
    hierophant: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M120 92v120M104 118h32M100 146h40M108 92h24"/>' +
        '<circle cx="120" cy="82" r="6"/>' +
        '<path d="M96 214c0 12 10 22 24 22s24-10 24-22"/>' +
        '<path d="M84 200c8-8 20-8 28 0M128 200c8-8 20-8 28 0" stroke-width="2"/>' +
        '<circle cx="110" cy="204" r="4" stroke-width="2"/><circle cx="130" cy="204" r="4" stroke-width="2"/></g>';
    },
    lovers: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<circle cx="96" cy="176" r="24" fill="' + c + '" fill-opacity=".1"/><circle cx="144" cy="176" r="24" fill="' + c + '" fill-opacity=".1"/>' +
        '<path d="M120 96c-16 0-28 12-28 26M120 96c16 0 28 12 28 26"/>' +
        '<path d="M92 108c8-4 18-4 28 4 10-8 20-8 28-4" stroke-opacity=".7"/>' +
        '<path d="M120 142v66" stroke-opacity=".4"/>' +
        '<path d="M120 200c-8-6-14-4-14 2 0 6 8 10 14 14 6-4 14-8 14-14 0-6-6-8-14-2z" fill="' + c + '" fill-opacity=".25"/></g>';
    },
    chariot: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M86 150h68v56H86z" fill="' + c + '" fill-opacity=".08"/>' +
        '<path d="M78 132h84"/><circle cx="120" cy="126" r="8"/>' +
        '<circle cx="94" cy="226" r="14"/><circle cx="146" cy="226" r="14"/>' +
        '<path d="M106 226h28M94 212v-18M146 212v-18" stroke-opacity=".6"/>' +
        '<path d="M112 168h16M120 158v20" stroke-width="2"/></g>';
    },
    strength: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M120 150c-10-16-30-16-30 0s20 22 30 34c10-12 30-18 30-34s-20-16-30 0z" fill="' + c + '" fill-opacity=".12"/>' +
        '<circle cx="120" cy="196" r="26" stroke-opacity=".5"/>' +
        '<path d="M104 196h8l4-10 6 20 4-10h10"/>' +
        '<path d="M104 128c-12-12-30-8-30 8s18 22 30 14M136 128c12-12 30-8 30 8s-18 22-30 14" stroke-opacity=".55"/>' +
        '<path d="M120 88v10M112 94h16" stroke-opacity=".6"/></g>';
    },
    hermit: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M120 96c-16 0-26 14-26 34v88h52V130c0-20-10-34-26-34z" fill="' + c + '" fill-opacity=".1"/>' +
        '<circle cx="120" cy="122" r="10" fill="' + c + '" fill-opacity=".2"/>' +
        '<path d="M152 168v-14l10-6 10 6v14z"/><path d="M162 142v-6"/>' +
        '<circle cx="162" cy="170" r="4" fill="' + c + '" stroke="none"/>' +
        '<path d="M86 218h68" stroke-opacity=".5"/></g>';
    },
    wheel: function (c) {
      var spokes = '';
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4;
        spokes += '<path d="M' + (120 + Math.cos(a) * 46).toFixed(1) + ' ' + (168 + Math.sin(a) * 46).toFixed(1) +
          'L' + (120 - Math.cos(a) * 46).toFixed(1) + ' ' + (168 - Math.sin(a) * 46).toFixed(1) + '"/>';
      }
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<circle cx="120" cy="168" r="52"/><circle cx="120" cy="168" r="40" stroke-opacity=".55"/><circle cx="120" cy="168" r="12" fill="' + c + '" fill-opacity=".2"/>' +
        spokes + '<circle cx="120" cy="100" r="3" fill="' + c + '" stroke="none"/><circle cx="120" cy="236" r="3" fill="' + c + '" stroke="none"/>' +
        '<circle cx="52" cy="168" r="3" fill="' + c + '" stroke="none"/><circle cx="188" cy="168" r="3" fill="' + c + '" stroke="none"/></g>';
    },
    justice: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M120 92v132M120 92h-4M104 104h32"/><path d="M92 96h56" stroke-opacity=".5"/>' +
        '<path d="M76 150h56M104 120v30"/><path d="M70 150l6 16h20l6-16M70 150h32"/>' +
        '<path d="M150 128v52M138 128h24"/>' +
        '<path d="M104 224h32" stroke-width="2"/></g>';
    },
    hanged: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M84 92h72M120 92v34"/><path d="M100 92l20 34 20-34" stroke-opacity=".6"/>' +
        '<circle cx="120" cy="150" r="11" fill="' + c + '" fill-opacity=".2"/>' +
        '<path d="M120 161v46M120 174l-18 18M120 174l18 18M120 207l-16 26M120 207l16 26"/>' +
        '<path d="M120 240h0" stroke-width="3"/></g>';
    },
    death: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M150 96c-30 20-46 62-46 108" /><path d="M150 96c6 14 4 24-4 32-14-4-20-14-18-26" stroke-opacity=".8"/>' +
        '<path d="M112 140c-16-6-28 4-30 18" stroke-opacity=".6"/>' +
        '<path d="M74 226h44"/><path d="M74 218v16M96 218v16" stroke-opacity=".6"/>' +
        '<circle cx="166" cy="150" r="16"/><path d="M166 134v-8M158 138l-6-6M174 138l6-6" stroke-opacity=".6"/>' +
        '<path d="M96 226c0-8 6-14 14-14" stroke-opacity=".5"/></g>';
    },
    temperance: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M92 140h24c0 10-6 16-12 16s-12-6-12-16z" fill="' + c + '" fill-opacity=".14"/>' +
        '<path d="M128 168h24c0 10-6 16-12 16s-12-6-12-16z" fill="' + c + '" fill-opacity=".14"/>' +
        '<path d="M104 156c8 4 12 10 12 20M140 152c6 4 8 8 8 16" stroke-opacity=".7"/>' +
        '<path d="M76 116c14-10 26-6 32 6s18 12 28 2" stroke-opacity=".55"/>' +
        '<path d="M120 208v26M96 234h48"/></g>';
    },
    devil: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<circle cx="120" cy="152" r="30" fill="' + c + '" fill-opacity=".1"/>' +
        '<path d="M120 132l5 12 13 2-9 9 2 13-11-6-11 6 2-13-9-9 13-2z" fill="' + c + '" fill-opacity=".22"/>' +
        '<path d="M96 126c-4-12-14-16-20-10M144 126c4-12 14-16 20-10"/>' +
        '<path d="M96 196c0 12 10 20 24 20s24-8 24-20"/>' +
        '<circle cx="98" cy="222" r="5" stroke-width="2"/><circle cx="112" cy="228" r="5" stroke-width="2"/><circle cx="86" cy="230" r="5" stroke-width="2"/></g>';
    },
    tower: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M98 120h44v110H98z" fill="' + c + '" fill-opacity=".08"/>' +
        '<path d="M98 120l10-14 12 14 12-14 10 14"/>' +
        '<path d="M108 150h10M130 150h10M108 180h10M130 180h10" stroke-opacity=".6"/>' +
        '<path d="M120 96l-8 22 14-4-6 18" stroke-width="2.4"/>' +
        '<circle cx="76" cy="108" r="4" fill="' + c + '" stroke="none"/><circle cx="166" cy="124" r="3" fill="' + c + '" stroke="none"/>' +
        '<path d="M84 240h72" stroke-opacity=".5"/></g>';
    },
    star: function (c) {
      var s = '';
      for (var i = 0; i < 7; i++) {
        var a = -Math.PI / 2 + i * Math.PI * 2 / 7;
        s += '<circle cx="' + (120 + Math.cos(a) * 62).toFixed(1) + '" cy="' + (168 + Math.sin(a) * 62).toFixed(1) + '" r="2.6" fill="' + c + '" stroke="none"/>';
      }
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M120 116l7 20 21 2-16 14 5 21-17-11-17 11 5-21-16-14 21-2z" fill="' + c + '" fill-opacity=".16"/>' + s +
        '<path d="M84 222c10-6 22-6 32 0M132 222c10-6 18-6 26 0" stroke-opacity=".55"/></g>';
    },
    moon: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M130 118a40 40 0 0 0 0 76 30 30 0 0 1 0-76z" fill="' + c + '" fill-opacity=".16"/>' +
        '<path d="M148 108l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="' + c + '" stroke="none"/>' +
        '<path d="M78 222v-30l10-8 10 8v30M142 222v-24l9-7 9 7v24" stroke-opacity=".7"/>' +
        '<path d="M92 242c6 4 14 4 20 0M120 248c6 4 14 4 20 0" stroke-opacity=".45"/>' +
        '<circle cx="164" cy="196" r="2.4" fill="' + c + '" stroke="none"/></g>';
    },
    sun: function (c) {
      var rays = '';
      for (var i = 0; i < 12; i++) {
        var a = i * Math.PI / 6;
        rays += '<path d="M' + (120 + Math.cos(a) * 44).toFixed(1) + ' ' + (160 + Math.sin(a) * 44).toFixed(1) +
          'L' + (120 + Math.cos(a) * 60).toFixed(1) + ' ' + (160 + Math.sin(a) * 60).toFixed(1) + '"/>';
      }
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<circle cx="120" cy="160" r="34" fill="' + c + '" fill-opacity=".2"/>' + rays +
        '<circle cx="108" cy="152" r="3" fill="' + c + '" stroke="none"/><circle cx="132" cy="152" r="3" fill="' + c + '" stroke="none"/>' +
        '<path d="M108 172c8 8 16 8 24 0"/>' +
        '<path d="M84 240c10-10 22-10 32 0M132 240c10-10 18-10 26 0" stroke-opacity=".5"/></g>';
    },
    judgement: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M92 96l58 30M92 96l-6 18 58 30"/>' +
        '<path d="M150 126l-6 10M150 126l8-4" stroke-opacity=".7"/>' +
        '<path d="M74 176c0-10 8-18 18-18s18 8 18 18" /><circle cx="92" cy="150" r="8"/>' +
        '<path d="M132 176c0-10 8-18 18-18s18 8 18 18"/><circle cx="150" cy="150" r="8"/>' +
        '<path d="M60 208c20 10 40 14 60 14s40-4 60-14" stroke-opacity=".5"/>' +
        '<path d="M104 196v14M120 192v18M136 196v14" stroke-opacity=".55"/></g>';
    },
    world: function (c) {
      return '<g stroke="' + c + '" fill="none" stroke-width="2.6" stroke-linecap="round">' +
        '<ellipse cx="120" cy="166" rx="46" ry="66"/><ellipse cx="120" cy="166" rx="38" ry="58" stroke-opacity=".45"/>' +
        '<circle cx="120" cy="166" r="12" fill="' + c + '" fill-opacity=".2"/>' +
        '<path d="M120 150v32M112 158l16 16M128 158l-16 16" stroke-width="2"/>' +
        '<circle cx="64" cy="110" r="4" fill="' + c + '" stroke="none"/><circle cx="176" cy="110" r="4" fill="' + c + '" stroke="none"/>' +
        '<circle cx="64" cy="224" r="4" fill="' + c + '" stroke="none"/><circle cx="176" cy="224" r="4" fill="' + c + '" stroke="none"/></g>';
    }
  };

  function courtArt(suit, rank, color, line) {
    // rank: 11 page, 12 knight, 13 queen, 14 king
    var crown = '';
    if (rank === 11) crown = '<path d="M104 116h32l-4-8h-24z" fill="' + color + '" fill-opacity=".35"/>';
    if (rank === 12) crown = '<path d="M100 112h40l-6-10-8 6-6-8-6 8-8-6z" fill="' + color + '" fill-opacity=".35"/>';
    if (rank === 13) crown = '<path d="M98 114h44l-6-12-8 6-8-6-8 6z" fill="' + color + '" fill-opacity=".4"/><circle cx="120" cy="96" r="3" fill="' + color + '"/>';
    if (rank === 14) crown = '<path d="M96 114h48l-8-16-8 8-8-8-8 8-8-8z" fill="' + color + '" fill-opacity=".45"/><path d="M120 88v-6" stroke="' + color + '"/>';
    return '<g stroke="' + line + '" fill="none" stroke-width="2.4" stroke-linecap="round">' +
      '<path d="M84 244v-52c0-20 16-34 36-34s36 14 36 34v52" fill="' + color + '" fill-opacity=".07"/>' +
      '<circle cx="120" cy="138" r="17" fill="' + color + '" fill-opacity=".16"/>' + crown +
      '<path d="M96 244v-44c0-12 10-22 24-22s24 10 24 22v44" stroke-opacity=".7"/>' +
      '<path d="M120 186v34" stroke-opacity=".45"/>' +
      SUIT_SYMBOL[suit](120, 210, 0.62, color) +
      '</g>';
  }

  function numeral(card) {
    if (card.type === 'major') {
      var R = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
      return R[card.n];
    }
    var n = card.n;
    if (n === 1) return 'A';
    if (n <= 10) return String(n);
    return { 11: 'P', 12: 'N', 13: 'Q', 14: 'K' }[n];
  }

  /* 일러스트 세로 위치 — 2026-12-16 재실측(tools/measure_art2.py).
   * 카드 viewBox 240x400에서 아트가 놓이는 '제목 위 빈 공간'은
   * 숫자 밑줄 y=58 ~ 제목 상단 y≈333, 그 정중앙은 y=195.5.
   * 그림마다 실제 bbox 중심이 달라(78장 실측 중심 155~180) 한 값으로 밀면
   * 펜타클 4·은둔자처럼 위아래가 어긋난다 → 카드별 ART_DY 로 중심을 정확히 맞춘다.
   * dy = 195.5 - (측정된 bbox 중심). 값은 같은 SVG를 쓰는 웹·PNG 저장본에 모두 적용된다. */
  var ART_CY = 195.5;
  var ART_DY = {c1:24.5,c10:26.9,c11:19.5,c12:23.5,c13:27.0,c14:32.5,c2:25.2,c3:34.2,c4:28.5,c5:28.5,c6:27.6,c7:15.7,c8:18.7,c9:19.8,m0:25.5,m1:28.5,m10:27.5,m11:37.5,m12:29.5,m13:30.5,m14:23.3,m15:21.4,m16:27.5,m17:30.6,m18:16.0,m19:25.5,m2:15.5,m20:36.5,m21:29.5,m3:36.5,m4:30.5,m5:39.5,m6:39.5,m7:16.5,m8:40.5,m9:38.5,p1:27.5,p10:28.5,p11:19.5,p12:23.5,p13:27.0,p14:32.5,p2:27.5,p3:36.5,p4:30.5,p5:30.5,p6:29.5,p7:17.5,p8:20.5,p9:21.5,s1:25.7,s10:27.5,s11:19.5,s12:23.5,s13:27.0,s14:32.5,s2:26.1,s3:35.1,s4:29.3,s5:29.3,s6:28.4,s7:16.4,s8:19.4,s9:20.5,w1:31.2,w10:30.5,w11:19.5,w12:23.5,w13:27.0,w14:32.5,w2:30.4,w3:39.4,w4:33.0,w5:33.0,w6:31.9,w7:19.8,w8:22.7,w9:23.6};
  var ILLU_Y = 0;   /* 과거 일괄 +10 보정은 카드별 ART_DY 로 대체 */

  /* 카드 앞면 SVG */
  function cardFace(card, opt) {
    opt = opt || {};
    var p = PALETTE[opt.theme || 'gold'];
    var color = card.el === '메이저' ? p.accent : (EL_COLOR[card.el] || p.accent);
    var uid = 'f' + card.id + (opt.theme || 'gold') + (opt.suffix || '');
    var art;
    if (card.type === 'major') art = MAJOR_ART[card.glyph](color);
    else if (card.n >= 11) art = courtArt(card.suit, card.n, color, p.line);
    else {
      var pips = PIPS[card.n], g = '';
      for (var i = 0; i < pips.length; i++) {
        g += SUIT_SYMBOL[card.suit](120 + pips[i][0], 168 + pips[i][1], pips[i][2], color);
      }
      art = '<g>' + g + '</g>';
    }
    var num = numeral(card);
    /* 카드별 중심 보정 → (역방향이면) 아트 영역 정중앙을 축으로 180° 회전 */
    var dy = ART_DY[card.id] || 0;
    var orient = 'translate(0,' + dy + ')' + (rev ? ' rotate(180 120 ' + ART_CY + ')' : '');
    var rev = opt.reversed;
    var corner = '<g stroke="' + p.line + '" stroke-opacity=".4" fill="none" stroke-width="1">' +
      '<path d="M28 34h14M28 34v10"/><path d="M212 34h-14M212 34v10"/>' +
      '<path d="M28 366h14M28 366v-10"/><path d="M212 366h-14M212 366v-10"/></g>';
    var halo = card.type === 'major'
      ? '<circle cx="120" cy="195.5" r="82" fill="none" stroke="' + p.line + '" stroke-opacity=".16" stroke-width=".9"/>' +
        '<circle cx="120" cy="195.5" r="70" fill="none" stroke="' + p.line + '" stroke-opacity=".08" stroke-width=".8" stroke-dasharray="2 5"/>'
      : '<circle cx="120" cy="195.5" r="86" fill="none" stroke="' + p.line + '" stroke-opacity=".1" stroke-width=".8"/>';
    return '<svg viewBox="0 0 240 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
      card.ko + (rev ? ' 역방향' : ' 정방향') + '">' +
      '<defs>' +
      '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p.bg1 + '"/><stop offset="1" stop-color="' + p.bg2 + '"/></linearGradient>' +
      '<radialGradient id="' + uid + 'gl" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="' + color + '" stop-opacity=".22"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient>' +
      '<filter id="' + uid + 'soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.7"/></filter>' +
      '</defs>' +
      '<rect width="240" height="400" rx="16" fill="url(#' + uid + 'bg)"/>' +
      '<rect width="240" height="400" rx="16" fill="url(#' + uid + 'gl)"/>' +
      stars(card.id.length + card.n + (card.suit ? card.suit.length : 0), p.line, 26) +
      '<rect x="7" y="7" width="226" height="386" rx="12" fill="none" stroke="' + p.line + '" stroke-opacity=".55" stroke-width="1.3"/>' +
      '<rect x="13" y="13" width="214" height="374" rx="9" fill="none" stroke="' + p.line + '" stroke-opacity=".22" stroke-width=".8"/>' +
      corner +
      '<g class="tc-illu" transform="translate(0,' + ILLU_Y + ')">' +
      halo +
      '<g opacity=".95"><g filter="url(#' + uid + 'soft)" opacity=".3" transform="' + orient + '">' + art + '</g>' +
      '<g transform="' + orient + '">' + art + '</g></g>' +
      '</g>' +
      '<g>' +
      '<text x="120" y="48" text-anchor="middle" fill="' + p.text + '" font-family="Georgia,serif" font-size="15" letter-spacing="2" opacity=".9">' + num + '</text>' +
      '<path d="M104 58h32" stroke="' + p.line + '" stroke-opacity=".45" stroke-width=".9"/>' +
      '<text x="120" y="348" text-anchor="middle" fill="' + p.text + '" font-family="Pretendard,Pretendard Variable,sans-serif" font-size="15" font-weight="600" letter-spacing="-.2">' + card.ko + '</text>' +
      '<text x="120" y="368" text-anchor="middle" fill="' + p.line + '" font-family="Georgia,serif" font-size="9.5" letter-spacing="1.6" opacity=".75">' + (card.en || '').toUpperCase() + '</text>' +
      '</g>' +
      (rev ? '<g><rect x="172" y="20" width="44" height="19" rx="9.5" fill="' + color + '" fill-opacity=".92"/>' +
        '<text x="194" y="33.5" text-anchor="middle" fill="' + p.face + '" font-family="Pretendard,sans-serif" font-size="9.5" font-weight="700">역방향</text></g>' : '') +
      '</svg>';
  }

  /* 카드 뒷면 */
  function cardBack(opt) {
    opt = opt || {};
    var p = PALETTE[opt.theme || 'gold'];
    var uid = 'b' + (opt.theme || 'gold') + (opt.suffix || '');
    var ring = '';
    for (var i = 0; i < 24; i++) {
      var a = i * Math.PI / 12;
      ring += '<circle cx="' + (120 + Math.cos(a) * 74).toFixed(1) + '" cy="' + (200 + Math.sin(a) * 74).toFixed(1) + '" r="1.4" fill="' + p.line + '" fill-opacity=".45"/>';
    }
    var rays = '';
    for (var k = 0; k < 8; k++) {
      var ang = k * Math.PI / 4;
      rays += '<path d="M120 200L' + (120 + Math.cos(ang) * 52).toFixed(1) + ' ' + (200 + Math.sin(ang) * 52).toFixed(1) +
        '" stroke="' + p.line + '" stroke-opacity=".5" stroke-width="1.1"/>';
    }
    return '<svg viewBox="0 0 240 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="카드 뒷면">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p.back1 + '"/><stop offset="1" stop-color="' + p.back2 + '"/></linearGradient>' +
      '<radialGradient id="' + uid + 'g" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="' + p.accent + '" stop-opacity=".18"/><stop offset="1" stop-color="' + p.accent + '" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="240" height="400" rx="16" fill="url(#' + uid + ')"/>' +
      '<rect width="240" height="400" rx="16" fill="url(#' + uid + 'g)"/>' +
      '<rect x="8" y="8" width="224" height="384" rx="12" fill="none" stroke="' + p.line + '" stroke-opacity=".5" stroke-width="1.2"/>' +
      '<rect x="16" y="16" width="208" height="368" rx="8" fill="none" stroke="' + p.line + '" stroke-opacity=".22" stroke-width=".8"/>' +
      ring + rays +
      '<circle cx="120" cy="200" r="30" fill="none" stroke="' + p.line + '" stroke-opacity=".7" stroke-width="1.4"/>' +
      '<path d="M120 182l5.2 12.8 12.8 5.2-12.8 5.2-5.2 12.8-5.2-12.8-12.8-5.2 12.8-5.2z" fill="' + p.accent + '" fill-opacity=".85"/>' +
      '<circle cx="120" cy="200" r="3" fill="' + p.face + '"/>' +
      '<path d="M120 118v-14M120 296v14M62 200h-14M178 200h14" stroke="' + p.line + '" stroke-opacity=".35" stroke-width="1"/>' +
      '<text x="120" y="352" text-anchor="middle" fill="' + p.line + '" font-family="Georgia,serif" font-size="9" letter-spacing="3" opacity=".7">PALJA COMPASS</text>' +
      '</svg>';
  }

  root.PC_ART = {
    PALETTE: PALETTE, cardFace: cardFace, cardBack: cardBack, EL_COLOR: EL_COLOR, ILLU_Y: ILLU_Y, ART_DY: ART_DY
  };
})(typeof window !== 'undefined' ? window : globalThis);
