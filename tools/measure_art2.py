#!/usr/bin/env python3
"""78장 타로 아트의 실제 bbox 중심을 재서 카드별 Y 보정값을 뽑는다.

결과: work/venture/saju_tarot/assets/art-centers.json
      { "m0": {"cy": 171.3, "dy": 24.2}, ... }
"""
from __future__ import annotations

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "art-centers.json"
CENTER = 195.5

PAGE = """<!doctype html><meta charset="utf-8">
<style>body{margin:0}#box{position:absolute;left:-9999px;top:0;width:240px;height:400px}</style>
<div id="box"></div>
<script src="/assets/tarot-data.js"></script>
<script src="/assets/tarot-art.js"></script>
<script>
window.measureAll = function(){
  var T = window.PC_TAROT, A = window.PC_ART;
  var deck = [];
  T.MAJORS.forEach(function(m){ deck.push({id:'m'+m.n,type:'major',n:m.n,ko:m.ko,en:m.en,glyph:m.glyph,el:m.el,suit:null}); });
  T.SUITS.forEach(function(s){ s.cards.forEach(function(row){ deck.push({id:s.key.charAt(0)+row[0],type:'minor',suit:s.key,n:row[0],ko:row[1],en:row[2],el:s.el}); }); });
  var box = document.getElementById('box');
  var out = {};
  deck.forEach(function(card){
    box.innerHTML = So(A.cardFace(card, {theme:'gold', suffix:'meas'}));
    var svg = box.querySelector('svg');
    svg.setAttribute('width','240'); svg.setAttribute('height','400');
    svg.style.display='block';
    var illu = box.querySelector('.tc-illu');
    var groups = illu.querySelectorAll(':scope > g');
    var art = groups[groups.length-1].querySelector(':scope > g:last-child');
    var hb = illu.querySelector('circle');
    var sv = svg.getBoundingClientRect(), rb = art.getBoundingClientRect();
    var top = rb.top - sv.top, bot = rb.bottom - sv.top;
    out[card.id] = {
      top: +top.toFixed(2), bottom: +bot.toFixed(2), h: +(bot-top).toFixed(2),
      cy: +((top+bot)/2).toFixed(2),
      haloCy: hb ? +(+hb.getAttribute('cy')).toFixed(1) : null
    };
  });
  box.innerHTML='';
  return out;
};
function So(s){ return s; }
</script>"""


def main() -> int:
    import http.server
    import socketserver
    import threading

    tmp = ROOT / "tools" / "_measure.html"
    tmp.write_text(PAGE, encoding="utf-8")

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = lambda *a, **k: H(*a, directory=str(ROOT), **k)  # noqa: E731
    srv = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1000, "height": 800})
        pg.goto(f"http://127.0.0.1:{port}/tools/_measure.html")
        pg.wait_for_timeout(500)
        data = pg.evaluate("() => window.measureAll()")
        b.close()
    srv.shutdown()
    tmp.unlink(missing_ok=True)

    table = {}
    for cid, d in data.items():
        table[cid] = {"cy": d["cy"], "dy": round(CENTER - d["cy"], 2),
                      "top": d["top"], "bottom": d["bottom"], "h": d["h"]}
    OUT.write_text(json.dumps(table, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    dys = [v["dy"] for v in table.values()]
    print(f"{len(table)}장 측정 · dy min={min(dys):.1f} max={max(dys):.1f} "
          f"평균={sum(dys)/len(dys):.1f}")
    for cid in sorted(table)[:6]:
        print(" ", cid, table[cid])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
