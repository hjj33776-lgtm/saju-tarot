#!/usr/bin/env python3
"""78장 × 정/역방향 아트 bbox 중심 검증 — 모두 y=195.5 근처인지 확인."""
from __future__ import annotations

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
CENTER = 195.5

PAGE = """<!doctype html><meta charset="utf-8">
<style>body{margin:0}#box{position:absolute;left:-9999px;top:0;width:240px;height:400px}</style>
<div id="box"></div>
<script src="/assets/tarot-data.js"></script>
<script src="/assets/tarot-art.js"></script>
<script>
window.check = function(){
  var T = window.PC_TAROT, A = window.PC_ART;
  var deck = [];
  T.MAJORS.forEach(function(m){ deck.push({id:'m'+m.n,type:'major',n:m.n,ko:m.ko,en:m.en,glyph:m.glyph,el:m.el,suit:null}); });
  T.SUITS.forEach(function(s){ s.cards.forEach(function(row){ deck.push({id:s.key.charAt(0)+row[0],type:'minor',suit:s.key,n:row[0],ko:row[1],en:row[2],el:s.el}); }); });
  var box = document.getElementById('box'); var out = [];
  deck.forEach(function(card){
    [false,true].forEach(function(rev){
      box.innerHTML = A.cardFace(card, {theme:'gold', suffix:'v', reversed:rev});
      var svg = box.querySelector('svg');
      svg.setAttribute('width','240'); svg.setAttribute('height','400'); svg.style.display='block';
      var illu = box.querySelector('.tc-illu');
      var gs = illu.querySelectorAll(':scope > g');
      var art = gs[gs.length-1].querySelector(':scope > g:last-child');
      var sv = svg.getBoundingClientRect(), rb = art.getBoundingClientRect();
      out.push({id:card.id, rev:rev, top:+(rb.top-sv.top).toFixed(1), bottom:+(rb.bottom-sv.top).toFixed(1),
                cy:+(((rb.top-sv.top)+(rb.bottom-sv.top))/2).toFixed(2)});
    });
  });
  box.innerHTML=''; return out;
};
</script>"""


def main() -> int:
    import http.server
    import socketserver
    import threading

    tmp = ROOT / "tools" / "_verify.html"
    tmp.write_text(PAGE, encoding="utf-8")

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), lambda *a, **k: H(*a, directory=str(ROOT), **k))
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 900, "height": 700})
        pg.goto(f"http://127.0.0.1:{port}/tools/_verify.html")
        pg.wait_for_timeout(400)
        rows = pg.evaluate("() => window.check()")
        b.close()
    srv.shutdown()
    tmp.unlink(missing_ok=True)

    bad = [r for r in rows if abs(r["cy"] - CENTER) > 1.2]
    print(f"검사 {len(rows)}건 · 중심 오차 1.2px 초과 {len(bad)}건")
    for r in bad[:12]:
        print("  ", r)
    for rev in (False, True):
        sel = [r for r in rows if r["rev"] is rev]
        print(("역방향" if rev else "정방향"),
              f"cy min={min(r['cy'] for r in sel):.1f} max={max(r['cy'] for r in sel):.1f}")
    pathlib.Path(ROOT / "tools" / "art-center-check.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
