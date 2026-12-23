/* BooKLove — members-only records (needs supabase/migrate_09_private_records.sql).
   The page itself is an empty shell: the record text is never in the site files. After login the page asks the
   server (m_private_record) and the server answers only to members on that record's access list.
   Two uses, both by markup:
     <div id="private-record" data-slug="…"></div>     record page: renders the record here
     <div data-private-list="BOOK-SLUG"></div>          book page / home: a link card per record the member may read
   Needs community/config.js (window.BOOKLOVE_CONFIG) loaded first. The login token is the site-wide 'blk_acct'.
   body_html is our own house-style HTML, but it is still cleaned before it is shown: only known tags and attributes,
   no scripts, styles, frames, event handlers or javascript: links. */
(function () {
  'use strict';
  var CFG = window.BOOKLOVE_CONFIG || {};
  var me = document.currentScript, ROOT = me ? me.src.replace(/v2\/private\.js(\?.*)?$/, '') : '/';
  var MSG = '수요멤버만 보는 기록입니다.';
  var TAG = '수요멤버만 보는 기록입니다';
  var SHORT = { 'wed-yearend-2026': '수요북클럽 송년회' };   // display name on the home feature card
  function acct() { try { var a = JSON.parse(localStorage.getItem('blk_acct')); return a && a.t && a.id ? a : null; } catch (e) { return null; } }
  function rpc(name, body) {
    if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) return Promise.resolve({ ok: false, error: 'network' });
    return fetch(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + name, {
      method: 'POST', body: JSON.stringify(body),
      headers: { apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + CFG.supabaseAnonKey, 'Content-Type': 'application/json' }
    }).then(function (r) { return r.ok ? r.json() : { ok: false, error: r.status === 404 ? 'missing' : 'network' }; },
      function () { return { ok: false, error: 'network' }; });
  }

  // ---------- cleaning ----------
  var TAGS = ('a abbr article aside b blockquote br caption cite code dd del details div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 ' +
    'header hr i img ins kbd li mark nav ol p pre q s section small span strong sub summary sup table tbody td tfoot th thead time tr u ul').split(' ');
  var ATTRS = ['class', 'id', 'href', 'src', 'alt', 'title', 'width', 'height', 'colspan', 'rowspan', 'datetime', 'lang', 'role', 'aria-label', 'aria-hidden', 'loading', 'decoding', 'open'];
  function okUrl(u, img) {
    u = String(u || '').trim();
    if (/^(https:)?\/\//i.test(u)) return img ? /^https:\/\/(images\.unsplash\.com|seungmok43\.github\.io)\//i.test(u) : true;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u)) return img;
    return !/^[a-z][a-z0-9+.-]*:/i.test(u) || /^mailto:/i.test(u);   // relative paths, #anchors, mailto
  }
  function clean(html) {
    var tpl = document.createElement('template'); tpl.innerHTML = String(html || '');
    (function walk(node) {
      for (var c = node.firstChild, next; c; c = next) {
        next = c.nextSibling;
        if (c.nodeType === 8) { node.removeChild(c); continue; }        // comments
        if (c.nodeType !== 1) continue;
        var tag = c.tagName.toLowerCase();
        if (TAGS.indexOf(tag) < 0) {
          if (/^(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math|template|noscript)$/.test(tag)) node.removeChild(c);
          else { while (c.firstChild) node.insertBefore(c.firstChild, c); node.removeChild(c); }   // unknown wrapper: keep its text
          continue;
        }
        for (var i = c.attributes.length - 1; i >= 0; i--) {
          var a = c.attributes[i], n = a.name.toLowerCase();
          if (ATTRS.indexOf(n) < 0 && n.indexOf('data-') !== 0) { c.removeAttribute(a.name); continue; }
          if ((n === 'href' || n === 'src') && !okUrl(a.value, n === 'src')) c.removeAttribute(a.name);
        }
        if (tag === 'a' && /^https?:/i.test(c.getAttribute('href') || '')) { c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener'); }
        walk(c);
      }
    })(tpl.content);
    return tpl.content;
  }

  // ---------- record page ----------
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function gentle(box, loggedIn) {
    box.textContent = '';
    var w = el('div', 'pr-note');
    w.appendChild(el('p', 'pr-msg', MSG));
    if (!loggedIn) {
      w.appendChild(el('p', 'pr-sub', '수요 북클럽 멤버라면 로그인한 뒤 다시 열어 주십시오.'));
      var a = el('a', 'pr-btn', '로그인하기'); a.href = ROOT + '#/account'; w.appendChild(a);
    }
    box.appendChild(w);
  }
  // ---------- photos (encrypted files next to the record page) ----------
  // body_html may carry <section class="photos" data-photokey="BASE64 AES-256 key" data-photos="name:w:h,…|…">.
  // Each p/NAME.bin is 12-byte IV + AES-GCM ciphertext of a JPEG; the key exists only in the server's record,
  // so the files in the site are unreadable without a permitted login. "|" separates groups: one photo shows large,
  // a group of several becomes a swipe row.
  function b64bytes(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function photos(sec) {
    var k = sec.getAttribute('data-photokey') || '', spec = sec.getAttribute('data-photos') || '';
    sec.removeAttribute('data-photokey');
    var C = window.crypto && window.crypto.subtle;
    if (!C || !k || !spec) { sec.remove(); return; }
    var base = new URL('p/', location.href), jobs = [];
    var keyP = C.importKey('raw', b64bytes(k), { name: 'AES-GCM' }, false, ['decrypt']);
    spec.split('|').forEach(function (g) {
      var items = g.split(',').map(function (x) { var p = x.split(':'); return { n: p[0], w: +p[1], h: +p[2] }; })
        .filter(function (x) { return /^[0-9a-f]{16}$/.test(x.n) && x.w > 0 && x.h > 0; });
      if (!items.length) return;
      var many = items.length > 1, row = el('div', many ? 'ph-row' : 'ph-one');
      items.forEach(function (x) {
        var s = el('div', 'ph-s'); s.style.aspectRatio = x.w + ' / ' + x.h;
        row.appendChild(s);
        jobs.push(fetch(new URL(x.n + '.bin', base).href).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
          .then(function (buf) { return keyP.then(function (key) { return C.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12)); }); })
          .then(function (jpg) {
            var img = document.createElement('img'); img.alt = ''; img.width = x.w; img.height = x.h;
            img.src = URL.createObjectURL(new Blob([jpg], { type: 'image/jpeg' }));
            s.appendChild(img); s.classList.add('on');
          }, function () { s.remove(); }));
      });
      sec.appendChild(row);
      if (many) {
        var dots = el('div', 'ph-dots'); dots.setAttribute('aria-hidden', 'true');
        items.forEach(function (_, i) { dots.appendChild(el('span', i ? '' : 'on')); });
        sec.appendChild(dots);
        row.addEventListener('scroll', function () {
          var kids = row.children, best = 0, mid = row.scrollLeft + row.clientWidth / 2;
          for (var i = 0; i < kids.length; i++) if (Math.abs(kids[i].offsetLeft + kids[i].offsetWidth / 2 - mid) < Math.abs(kids[best].offsetLeft + kids[best].offsetWidth / 2 - mid)) best = i;
          [].forEach.call(dots.children, function (d, i) { d.className = i === best ? 'on' : ''; });
        }, { passive: true });
      }
    });
    Promise.all(jobs.map(function (j) { return j.catch(function () {}); })).then(function () { if (!sec.querySelector('img')) sec.remove(); });
  }

  function record(box) {
    var a = acct(), slug = box.getAttribute('data-slug');
    if (!a) { gentle(box, false); return; }
    box.textContent = ''; box.appendChild(el('p', 'pr-load', '기록을 불러오는 중입니다…'));
    rpc('m_private_record', { p_token: a.t, p_slug: slug }).then(function (r) {
      if (!r || !r.ok || !r.body_html) { gentle(box, !(r && r.error === 'login_required')); return; }
      box.textContent = '';
      box.appendChild(clean(r.body_html));
      [].forEach.call(box.querySelectorAll('section.photos[data-photokey]'), photos);
      if (r.title) document.title = r.title + ' · BooKLove';
      document.dispatchEvent(new CustomEvent('blk:private-record', { detail: { slug: slug } }));
      var t = document.createElement('script'); t.src = ROOT + 'v2/toc.js'; document.body.appendChild(t);   // 목차 from the record's headings
    });
  }

  // ---------- link cards (book page, home) ----------
  function list(box) {
    var a = acct(), book = box.getAttribute('data-private-list') || '', feature = box.classList.contains('home');
    if (!a || box.getAttribute('data-pr-done')) return;   // the page start and the app may both ask for the same box
    box.setAttribute('data-pr-done', '1');
    rpc('m_private_records', { p_token: a.t }).then(function (r) {
      if (!r || !r.ok) return;
      (r.rows || []).filter(function (x) { return !book || x.book_slug === book; }).forEach(function (x) {
        if (!x.path) return;
        var c = el('a', 'pr-card'); c.href = ROOT + x.path;
        var d = x.date ? String(x.date).slice(0, 10).replace(/-/g, '.') : '';
        if (feature) {   // home: one prominent card at the very top
          c.className = 'pr-card pr-feat';
          c.appendChild(el('span', 'pr-tag', TAG));
          c.appendChild(el('b', null, SHORT[x.slug] || x.title));
          var f = el('span', 'pr-foot'); if (d) f.appendChild(el('span', 'pr-d', d)); f.appendChild(el('span', 'pr-go', '기록 보기 →'));
          c.appendChild(f);
        } else {
          c.appendChild(el('span', 'pr-tag', TAG));
          c.appendChild(el('b', null, x.title));
          if (d) c.appendChild(el('span', 'pr-d', d));
        }
        box.appendChild(c);
      });
      box.hidden = !box.firstChild;
    });
  }

  function start() {
    var r = document.getElementById('private-record'); if (r) record(r);
    [].forEach.call(document.querySelectorAll('[data-private-list]'), list);
  }
  window.BLK_PRIVATE = { list: list };   // the one-page app calls this for its home card
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
