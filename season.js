/* Christmas season, 2026-12-23 → 2027-01-06 (Korea time; ?today=YYYY-MM-DD to check another day).
   v2/gate.js sets html.xmas and loads this file with season.css. This file only adds slow snow dots to the
   home opening photo (none when the reader prefers less motion; CSS hides them). No banner, no text.
   To remove: delete season.js, season.css and the season:start/end block in v2/gate.js. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('xmas') || window.__blkSeason) return;
  window.__blkSeason = 1;
  function snow(n) {
    var s = '';
    for (var i = 0; i < n; i++) {
      var x = (i * 37 + 11) % 100, sz = 2 + (i * 7) % 4, d = 14 + (i * 13) % 12, dl = -((i * 29) % 24);
      s += '<i style="left:' + x + '%;width:' + sz + 'px;height:' + sz + 'px;animation-duration:' + d + 's;animation-delay:' + dl + 's"></i>';
    }
    return s;
  }
  function start() {
    var app = document.getElementById('app'); if (!app) return;
    var put = function () {
      var hero = app.querySelector('.lhero');
      if (hero && !hero.querySelector('.xm-snow')) { var d = document.createElement('div'); d.className = 'xm-snow'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = snow(20); hero.appendChild(d); }
    };
    put(); new MutationObserver(put).observe(app, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
