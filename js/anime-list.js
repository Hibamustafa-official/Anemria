document.addEventListener('DOMContentLoaded', function () {
  var API = 'https://graphql.anilist.co';
  var list = document.querySelector('.story-list');
  var moreBtn = document.getElementById('storyMore');
  var input = document.getElementById('searchInput');
  var searchBtn = document.getElementById('searchBtn');
  var COLORS = ['story-blue', 'story-pink', 'story-mint'];
  var page = 0, term = '', n = 3;

  var Q = 'query($id:Int,$search:String,$page:Int,$sort:[MediaSort]){Page(page:$page,perPage:9){' +
    'pageInfo{hasNextPage} media(id:$id,search:$search,type:ANIME,sort:$sort,isAdult:false){' +
    'id title{romaji english} genres seasonYear description(asHtml:false)' +
    ' studios(isMain:true){nodes{name}} characters(perPage:4,sort:ROLE){nodes{name{full}}}}}}';

  function api(vars) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ query: Q, variables: vars })
    }).then(function (r) {
      if (!r.ok) throw new Error('API ' + r.status);
      return r.json();
    }).then(function (j) {
      if (j.errors) throw new Error(j.errors[0].message);
      return j.data.Page;
    });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function makeCard(a) {
    var id = 'anime-' + a.id;
    if (document.getElementById(id)) return null;           // duplicate na ho

    var title = a.title.english || a.title.romaji;
    n++;
    var card = el('article', 'story-card api-story ' + COLORS[(n - 1) % 3]);
    card.id = id;
    card.setAttribute('data-title', title.toLowerCase());

    card.appendChild(el('span', 'story-icon'));
    card.appendChild(el('span', 'story-badge', 'Story ' + (n < 10 ? '0' + n : n)));
    card.appendChild(el('h3', '', title));

    var meta = el('ul', 'story-meta');
    if (a.genres && a.genres[0]) meta.appendChild(el('li', '', a.genres.slice(0, 2).join(' • ')));
    var st = a.studios && a.studios.nodes[0];
    if (st) meta.appendChild(el('li', '', 'Studio: ' + st.name));
    if (a.seasonYear) meta.appendChild(el('li', '', 'Year: ' + a.seasonYear));
    card.appendChild(meta);

    var text = (a.description || 'No story available yet.')
      .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').trim();
    text.split(/\n+/).filter(Boolean).slice(0, 4).forEach(function (para) {
      card.appendChild(el('p', '', para));
    });

    var chars = (a.characters && a.characters.nodes) || [];
    if (chars.length) {
      var box = el('div', 'story-chars');
      chars.forEach(function (c) { box.appendChild(el('span', '', c.name.full)); });
      card.appendChild(box);
    }
    return card;
  }

  function loadMore() {
    page++;
    moreBtn.disabled = true;
    moreBtn.textContent = 'Loading...';
    return api({ page: page, search: term || null, sort: [term ? 'SEARCH_MATCH' : 'POPULARITY_DESC'] })
      .then(function (p) {
        p.media.forEach(function (a) {
          var c = makeCard(a);
          if (c) list.appendChild(c);
        });
        moreBtn.disabled = false;
        moreBtn.textContent = 'Load More Stories';
        moreBtn.style.display = p.pageInfo.hasNextPage ? '' : 'none';
        if (!p.media.length && term) moreBtn.style.display = 'none';
      })
      .catch(function () {
        page--;
        moreBtn.disabled = false;
        moreBtn.textContent = 'Retry';
      });
  }

  /* ---------- Search ---------- */
  function runSearch() {
    term = input.value.trim();
    page = 0; n = 3;
    Array.prototype.forEach.call(list.querySelectorAll('.api-story'), function (c) { c.remove(); });
    // 3 purani stories: sirf title match wali dikhao
    Array.prototype.forEach.call(list.querySelectorAll('.story-card:not(.api-story)'), function (c) {
      var t = c.querySelector('h3').textContent.toLowerCase();
      c.style.display = (!term || t.indexOf(term.toLowerCase()) !== -1) ? '' : 'none';
    });
    loadMore();
    document.getElementById('stories').scrollIntoView({ behavior: 'smooth' });
  }
  searchBtn.addEventListener('click', runSearch);
  moreBtn.addEventListener('click', loadMore);
  /* ---------- Live suggestions (search box ke neeche) ---------- */
  (function () {
    var st = document.createElement('style');
    st.id = 'anemriaSuggestStyle';
    st.textContent =
      '.anemria-suggest-box{position:fixed;z-index:999;background:#17132b;' +
      'border:1px solid rgba(255,255,255,0.16);border-radius:12px;' +
      'box-shadow:0 14px 32px rgba(0,0,0,0.45);max-height:320px;overflow-y:auto;text-align:left;}' +
      '.anemria-suggest-item{display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;' +
      'border-bottom:1px solid rgba(255,255,255,0.06);color:#fff;font-size:13px;}' +
      '.anemria-suggest-item:last-child{border-bottom:none;}' +
      '.anemria-suggest-item:hover,.anemria-suggest-item.active{background:rgba(124,92,255,0.28);}' +
      '.anemria-suggest-thumb{width:34px;height:46px;border-radius:6px;flex-shrink:0;' +
      'background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;}' +
      '.anemria-suggest-meta{display:flex;flex-direction:column;min-width:0;flex:1;}' +
      '.anemria-suggest-title{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.anemria-suggest-sub{font-size:11px;opacity:0.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.anemria-suggest-empty{padding:10px 12px;font-size:12px;opacity:0.8;}';
    document.head.appendChild(st);

    var LOCAL = ['Death Note', 'Demon Slayer', "Hell's Paradise"];
    var SQ = 'query($search:String){Page(page:1,perPage:7){media(search:$search,type:ANIME,' +
      'sort:SEARCH_MATCH,isAdult:false){id title{romaji english} coverImage{medium} genres averageScore}}}';

    // box body mein lagate hain, taake search card ka overflow:hidden usay kaat na de
    var box = document.createElement('div');
    box.className = 'anemria-suggest-box';
    box.hidden = true;
    document.body.appendChild(box);

    var items = [], active = -1, token = 0, timer = null;

    function ini(t) {
      return String(t || '?').split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
    }

    function place() {
      var r = input.parentElement.getBoundingClientRect();
      box.style.top = (r.bottom + 6) + 'px';
      box.style.left = r.left + 'px';
      box.style.width = r.width + 'px';
      box.style.right = 'auto';
    }

    function hide() { box.hidden = true; active = -1; }

    function mark() {
      Array.prototype.forEach.call(box.querySelectorAll('.anemria-suggest-item'), function (r, i) {
        r.classList.toggle('active', i === active);
      });
    }

    function pick(it) {
      input.value = it.title;
      hide();
      runSearch();
    }

    function show(list) {
      items = list.slice(0, 8);
      active = -1;
      box.innerHTML = '';
      if (!items.length) {
        box.appendChild(el('div', 'anemria-suggest-empty', 'No matching anime found'));
      }
      items.forEach(function (it, idx) {
        var row = el('div', 'anemria-suggest-item');
        var thumb = el('div', 'anemria-suggest-thumb');
        if (it.img) {
          var im = document.createElement('img');
          im.src = it.img;
          im.alt = '';
          im.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:6px;';
          im.onerror = function () { im.remove(); thumb.textContent = ini(it.title); };
          thumb.appendChild(im);
        } else {
          thumb.textContent = ini(it.title);
        }
        var meta = el('div', 'anemria-suggest-meta');
        meta.appendChild(el('span', 'anemria-suggest-title', it.title));
        meta.appendChild(el('span', 'anemria-suggest-sub', it.sub));
        row.appendChild(thumb);
        row.appendChild(meta);
        row.addEventListener('mousedown', function (e) { e.preventDefault(); pick(it); });
        row.addEventListener('mouseenter', function () { active = idx; mark(); });
        box.appendChild(row);
      });
      place();
      box.hidden = false;
    }

    function fetchSuggest(q) {
      var my = ++token;
      var low = q.toLowerCase();
      var local = LOCAL.filter(function (n) { return n.toLowerCase().indexOf(low) !== -1; })
        .map(function (n) { return { title: n, sub: 'Story on this page', img: '' }; });
      if (local.length) show(local);

      fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ query: SQ, variables: { search: q } })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (my !== token) return;
        var media = (j.data && j.data.Page && j.data.Page.media) || [];
        var seen = {}, out = local.slice();
        out.forEach(function (l) { seen[l.title.toLowerCase()] = 1; });
        media.forEach(function (a) {
          var t = a.title.english || a.title.romaji;
          if (seen[t.toLowerCase()]) return;
          seen[t.toLowerCase()] = 1;
          out.push({
            title: t,
            sub: [(a.genres || []).slice(0, 2).join(', '),
                  a.averageScore ? '★ ' + (a.averageScore / 10).toFixed(1) : ''].filter(Boolean).join(' · '),
            img: a.coverImage && a.coverImage.medium
          });
        });
        show(out);
      }).catch(function () {
        if (my === token && !local.length) show([]);
      });
    }

    input.addEventListener('input', function () {
      clearTimeout(timer);
      var v = input.value.trim();
      if (!v) { token++; hide(); return; }
      timer = setTimeout(function () { fetchSuggest(v); }, 250);
    });

    input.addEventListener('focus', function () {
      if (input.value.trim()) fetchSuggest(input.value.trim());
    });

    input.addEventListener('keydown', function (e) {
      var open = !box.hidden && items.length;
      if (e.key === 'ArrowDown' && open) {
        e.preventDefault();
        active = (active + 1) % items.length;
        mark();
      } else if (e.key === 'ArrowUp' && open) {
        e.preventDefault();
        active = (active - 1 + items.length) % items.length;
        mark();
      } else if (e.key === 'Escape') {
        hide();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (open && active >= 0 && items[active]) {
          pick(items[active]);
        } else {
          hide();
          runSearch();
        }
      }
    });

    searchBtn.addEventListener('click', hide);

    document.addEventListener('click', function (e) {
      if (!box.contains(e.target) && e.target !== input) hide();
    });

    window.addEventListener('scroll', function () { if (!box.hidden) place(); }, true);
    window.addEventListener('resize', function () { if (!box.hidden) place(); });
  })();
  /* ---------- #story=ID par scroll + highlight ---------- */
  function show(node) {
    setTimeout(function () {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      node.classList.add('spot');
      setTimeout(function () { node.classList.remove('spot'); }, 3000);
    }, 150);
  }

  function goHash() {
    var m = location.hash.match(/^#story=(.+)$/);
    if (!m) return;
    var id = decodeURIComponent(m[1]);
    var node = document.getElementById(id);
    if (node) return show(node);

    var num = id.match(/^anime-(\d+)$/);
    if (!num) return;
    api({ id: parseInt(num[1], 10) }).then(function (p) {
      var a = p.media[0];
      if (!a) return;
      var c = makeCard(a);
      if (!c) return;
      list.insertBefore(c, list.firstChild);
      show(c);
    }).catch(function () {});
  }
  window.addEventListener('hashchange', goHash);

  loadMore().then(goHash);
});