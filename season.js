/* Christmas edition, on from 2026-12-23 to 2027-01-06 (Asia/Seoul); test with ?today=YYYY-MM-DD.
   Adds class "xmas" to <html>; puts a festive card on the home screen (after the opening photo, home tab only)
   and a small band on record pages. Every seasonal rule lives in season.css under .xmas.
   Loaded by index.html (season:start/end lines) and, for record pages, by v2/session.js (season:start/end block).
   To remove: delete season.js, season.css and those two marked blocks. */
(function () {
  var q = /[?&]today=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  var t = q ? q[1] : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
  if (!(t >= '2026-12-23' && t <= '2027-01-06')) return;
  var R = document.documentElement;
  if (R.classList.contains('xmas')) return;          // loaded once
  R.classList.add('xmas');

  var VERSE = '지극히 높은 곳에서는 하나님께 영광이요 땅에서는 하나님이 기뻐하신 사람들 중에 평화로다 하니라';
  var CITE = '누가복음 2:14';

  // a string of small lights along a soft curve, with pine sprigs at both ends (drawn, no text)
  function garland(w) {
    var P = [[0, 10], [w * .25, 46], [w * .5, 16], [w * .75, -14], [w, 10]], s = '', cols = ['#F2C94C', '#E0604F', '#FFF3D6', '#7FC29B'];
    function pt(a, b, c, u) { return [(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * b[0] + u * u * c[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * b[1] + u * u * c[1]]; }
    var k = 0;
    for (var seg = 0; seg < 2; seg++) for (var i = 1; i <= 7; i++) {
      var p = pt(P[seg * 2], P[seg * 2 + 1], P[seg * 2 + 2], i / 8), c = cols[k++ % 4];
      s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + (p[1] + 7).toFixed(1) + '" r="9" fill="' + c + '" opacity=".18"/>' +
           '<rect x="' + (p[0] - 1.6).toFixed(1) + '" y="' + (p[1] + 0.5).toFixed(1) + '" width="3.2" height="3" rx="1" fill="#C9B27A"/>' +
           '<ellipse cx="' + p[0].toFixed(1) + '" cy="' + (p[1] + 7).toFixed(1) + '" rx="3.6" ry="4.8" fill="' + c + '"/>';
    }
    function sprig(x, flip) {
      var g = '<g transform="translate(' + x + ',6) scale(' + (flip ? -1 : 1) + ',1)" stroke="#5FA37A" stroke-width="1.6" stroke-linecap="round" fill="none">' +
              '<path d="M0 0 L34 22"/>';
      for (var j = 0; j < 6; j++) { var a = 5 + j * 5, b = a * 22 / 34; g += '<path d="M' + a + ' ' + b.toFixed(1) + ' l7 -7 M' + a + ' ' + b.toFixed(1) + ' l-2 9"/>'; }
      return g + '</g><circle cx="' + (flip ? x - 30 : x + 30) + '" cy="30" r="3.2" fill="#D9473C"/><circle cx="' + (flip ? x - 24 : x + 24) + '" cy="32" r="3.2" fill="#D9473C"/>';
    }
    return '<svg class="xm-garland" viewBox="-6 -8 ' + (w + 12) + ' 66" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M0 10 Q' + w * .25 + ' 46 ' + w * .5 + ' 16 T' + w + ' 10" stroke="#3E6B55" stroke-width="1.4" fill="none"/>' + s +
      sprig(0, false) + sprig(w, true) + '</svg>';
  }
  var STAR = '<svg class="xm-star" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#F2C94C" opacity=".16"/>' +
             '<path d="M20 5 L23.6 15.4 L34.6 15.6 L25.8 22.2 L29 32.8 L20 26.6 L11 32.8 L14.2 22.2 L5.4 15.6 L16.4 15.4 Z" fill="#F2C94C"/></svg>';
  function snow(n) {
    var s = '<div class="xm-snow" aria-hidden="true">';
    for (var i = 0; i < n; i++) {
      var left = (i * 37 + 11) % 100, dur = 9 + (i * 7) % 8, delay = -((i * 13) % 17), size = 3 + (i % 3) * 1.5;
      s += '<i style="left:' + left + '%;width:' + size + 'px;height:' + size + 'px;animation-duration:' + dur + 's;animation-delay:' + delay + 's;top:' + ((i * 29) % 90) + '%"></i>';
    }
    return s + '</div>';
  }

  function card() {
    var box = document.createElement('div');
    box.className = 'xm-hero';
    box.innerHTML = snow(18) + garland(360) + STAR + '<p class="xm-title">기쁜 성탄입니다</p>' +
      '<p class="xm-verse">' + VERSE + '</p><p class="xm-cite">' + CITE + '</p>';
    return box;
  }
  function band() {
    var box = document.createElement('div');
    box.className = 'xm-band';
    box.innerHTML = snow(8) + garland(360) + '<p class="xm-title">' + STAR + '기쁜 성탄입니다</p>';
    return box;
  }
  function start() {
    var app = document.getElementById('app');
    if (app) {                                                        // home (one-page app): after the opening photo
      var put = function () {
        var hero = app.querySelector('.lhero');
        if (hero && !app.querySelector('.xm-hero')) hero.parentNode.insertBefore(card(), hero.nextSibling);
      };
      put(); new MutationObserver(put).observe(app, { childList: true });
      return;
    }
    var wrap = document.querySelector('.wrap');                       // record pages: small band at the top
    if (wrap && !wrap.querySelector('.xm-band')) wrap.insertBefore(band(), wrap.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
