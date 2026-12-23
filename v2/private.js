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
  var MSG = '수요 멤버만 볼 수 있는 기록입니다.';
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
  function record(box) {
    var a = acct(), slug = box.getAttribute('data-slug');
    if (!a) { gentle(box, false); return; }
    box.textContent = ''; box.appendChild(el('p', 'pr-load', '기록을 불러오는 중입니다…'));
    rpc('m_private_record', { p_token: a.t, p_slug: slug }).then(function (r) {
      if (!r || !r.ok || !r.body_html) { gentle(box, !(r && r.error === 'login_required')); return; }
      box.textContent = '';
      box.appendChild(clean(r.body_html));
      if (r.title) document.title = r.title + ' · BooKLove';
      document.dispatchEvent(new CustomEvent('blk:private-record', { detail: { slug: slug } }));
      var t = document.createElement('script'); t.src = ROOT + 'v2/toc.js'; document.body.appendChild(t);   // 목차 from the record's headings
    });
  }

  // ---------- link cards (book page, home) ----------
  function list(box) {
    var a = acct(), book = box.getAttribute('data-private-list') || '';
    if (!a) return;
    rpc('m_private_records', { p_token: a.t }).then(function (r) {
      if (!r || !r.ok) return;
      (r.rows || []).filter(function (x) { return !book || x.book_slug === book; }).forEach(function (x) {
        if (!x.path) return;
        var c = el('a', 'pr-card'); c.href = ROOT + x.path;
        c.appendChild(el('span', 'pr-tag', '멤버 전용'));
        c.appendChild(el('b', null, x.title));
        if (x.date) c.appendChild(el('span', 'pr-d', String(x.date).slice(0, 10).replace(/-/g, '.')));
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
