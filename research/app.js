/* Sector research pages — Machines & Money. Reads /research/data/*.json. No build step. */
(function () {
  'use strict';
  var BASE = '/research/';
  var app = document.getElementById('app');
  var page = document.body.dataset.page;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (n) { return Number(n || 0).toLocaleString('en-US'); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  function md(src) {
    if (!src) return '';
    var html = window.marked ? window.marked.parse(src, { gfm: true, breaks: false }) : '<pre>' + esc(src) + '</pre>';
    return html.replace(/<table>/g, '<div class="tablewrap"><table>').replace(/<\/table>/g, '</table></div>').replace(/<a href="http/g, '<a target="_blank" rel="noopener" href="http');
  }
  function inline(src) { return window.marked ? window.marked.parseInline(String(src || '')).replace(/<a href="http/g, '<a target="_blank" rel="noopener" href="http') : esc(src); }
  function load(name) { return fetch(BASE + 'data/' + name + '.json').then(function (r) { if (!r.ok) throw new Error('Could not load ' + name); return r.json(); }); }
  function fail(e) { app.innerHTML = '<p class="pad muted">This page could not load its data (' + esc(e.message) + '). Try reloading.</p>'; }

  /* collapsible section: Hide/Show on each, Collapse all / Expand all at the top */
  var secs = [];
  function section(id, title, sub, open, render) {
    secs.push({ id: id, render: render, done: false });
    return '<section class="sec" id="' + id + '" data-closed="' + (open ? 0 : 1) + '"><header><div><h2>' + esc(title) + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') +
      '</div><button class="btn" data-toggle="' + id + '" aria-expanded="' + (open ? 'true' : 'false') + '">' + (open ? 'Hide' : 'Show') + '</button></header><div class="body"></div></section>';
  }
  function setOpen(id, open) {
    var el = document.getElementById(id); if (!el) return;
    el.dataset.closed = open ? 0 : 1;
    var b = el.querySelector('[data-toggle]'); b.textContent = open ? 'Hide' : 'Show'; b.setAttribute('aria-expanded', open ? 'true' : 'false');
    var s = secs.filter(function (x) { return x.id === id; })[0];
    if (open && s && !s.done) { s.done = true; s.render(el.querySelector('.body')); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-toggle]'); if (t) { var el = document.getElementById(t.dataset.toggle); setOpen(t.dataset.toggle, el.dataset.closed === '1'); return; }
    var a = e.target.closest('[data-all]'); if (a) { secs.forEach(function (s) { setOpen(s.id, a.dataset.all === 'open'); }); return; }
    var j = e.target.closest('[data-jump]'); if (j) { setOpen(j.dataset.jump, true); document.getElementById(j.dataset.jump).scrollIntoView(); }
  });
  function initSecs() { secs.forEach(function (s) { var el = document.getElementById(s.id); if (el.dataset.closed !== '1') { s.done = true; s.render(el.querySelector('.body')); } }); }

  /* ---------------- hub ---------------- */
  function hub(ix) {
    var T = ix.totals, order = [], groups = {};
    ix.sectors.forEach(function (s) { if (!groups[s.sector_name]) { groups[s.sector_name] = []; order.push(s.sector_name); } groups[s.sector_name].push(s); });
    var h = '<div class="kicker">Sector research</div><h1>How each industry works, who is in it, and what just happened</h1>' +
      '<p class="lede">Sixteen plain-language sector guides, each with an interactive landscape map, a dated timeline, the companies that matter, a glossary and the underlying data tables. Every figure traces back to a published source.</p>' +
      '<div class="stats">' + [['sectors', T.sectors], ['words of research', T.words], ['timeline events', T.events], ['glossary terms', T.terms], ['mapped deals', T.deals], ['sources', T.sources]].map(function (x) { return '<div class="stat"><b>' + fmt(x[1]) + '</b><span>' + x[0] + '</span></div>'; }).join('') + '</div>' +
      '<div class="bar"><input type="search" id="q" placeholder="Find a sector, e.g. batteries, lidar, CAR-T" aria-label="Find a sector">' +
      '<button class="btn" data-all="close">Collapse all</button><button class="btn" data-all="open">Expand all</button></div><div id="cards"></div>';
    h += section('latest', 'Latest across all sectors', 'The 40 most recent dated events from every timeline.', true, function (b) {
      b.innerHTML = ix.latest.map(function (e) { return '<div class="ev"><div class="d">' + esc(e.d) + '<span class="era"><a href="' + BASE + e.slug + '">' + esc(e.sector) + '</a></span></div><div><p>' + esc(e.x) + (e.u ? ' <a target="_blank" rel="noopener" href="' + esc(e.u) + '">source</a>' : '') + '</p></div></div>'; }).join('');
    });
    h += section('maps', 'More landscape maps', 'Maps that are not tied to one of the sector guides.', true, function (b) {
      b.innerHTML = '<div class="grid" style="margin-top:14px">' + ix.maps.map(function (m) { return '<a class="card" href="' + BASE + 'maps/' + m.slug + '"><b>' + esc(m.title) + '</b><p>' + esc(m.blurb) + '</p><div class="meta">' + m.areas + ' areas · ' + m.companies + ' companies · ' + m.deals + ' deals</div></a>'; }).join('') + '</div>';
    });
    h += '<p class="faint small">Data last built ' + esc(ix.built) + '.</p>';
    app.innerHTML = h;
    function cards() {
      var term = document.getElementById('q').value.trim().toLowerCase(), out = '';
      order.forEach(function (g) {
        var rows = groups[g].filter(function (s) { return !term || (s.name + ' ' + s.blurb).toLowerCase().indexOf(term) >= 0; });
        if (!rows.length) return;
        out += '<div class="grp">' + esc(g) + '</div><div class="grid">' + rows.map(function (s) {
          return '<a class="card" href="' + BASE + s.slug + '"><b>' + esc(s.name) + '</b><p>' + esc(s.blurb) + '</p><div class="meta">' + fmt(s.events) + ' events · ' + s.map_companies + ' mapped companies · ' + s.deals + ' deals · ' + s.terms + ' terms</div></a>';
        }).join('') + '</div>';
      });
      document.getElementById('cards').innerHTML = out || '<p class="muted pad">No sector matches that search.</p>';
    }
    document.getElementById('q').addEventListener('input', cards); cards(); initSecs();
  }

  /* ---------------- sector ---------------- */
  function sector(d) {
    var g = d.guide, name = g.title.replace(/\s+(industry\s+)?complete guide$/, '');
    var summary = d.sections.filter(function (s) { return s.cat === 'summary'; })[0];
    var nav = [['overview', 'Overview'], ['map', 'Landscape map'], ['timeline', 'Timeline'], ['companies', 'Companies'], ['glossary', 'Glossary'], ['tables', 'Data tables'], ['guide', 'Full guide'], ['sources', 'Sources']];
    var h = '<div class="crumb"><a href="/research">Sector research</a> / ' + esc(g.sector_name) + '</div><div class="kicker">' + esc(g.sector_name) + '</div><h1>' + esc(name) + '</h1>' +
      '<p class="lede">' + esc(g.blurb) + '</p>' +
      '<div class="stats">' + [['timeline events', d.events.length], ['mapped companies', d.map ? d.map.companies : 0], ['mapped deals', d.map ? d.map.deals : 0], ['glossary terms', d.glossary.length], ['data tables', d.tables.length], ['sources', d.sources.length]].map(function (x) { return '<div class="stat"><b>' + fmt(x[1]) + '</b><span>' + x[0] + '</span></div>'; }).join('') + '</div>' +
      '<div class="bar">' + nav.map(function (n) { return '<button class="chip" data-jump="' + n[0] + '">' + n[1] + '</button>'; }).join('') +
      '<button class="btn" data-all="close">Collapse all</button><button class="btn" data-all="open">Expand all</button></div>';

    h += section('overview', 'Overview', 'The short version.', true, function (b) {
      b.innerHTML = '<div class="md">' + (g.lede ? '<p>' + esc(g.lede) + '</p>' : '') + (summary ? summary.subs.map(function (s) { return (s.h ? '<h3>' + inline(s.h) + '</h3>' : '') + md(s.md); }).join('') : '') + '</div>' +
        '<p class="faint small">Guide written ' + esc(g.created_on || '') + (g.last_refreshed ? ' · refreshed ' + esc(g.last_refreshed) : '') + ' · ' + fmt(g.n_words) + ' words</p>';
    });

    h += section('map', 'Landscape map', d.map ? d.map.areas + ' areas, ' + d.map.companies + ' companies and ' + d.map.deals + ' deals. Click a company to see its deals.' : 'No map yet.', true, function (b) {
      if (!d.map || !d.map.has_file) { b.innerHTML = '<p class="muted">No landscape map is available for this sector yet.</p>'; return; }
      b.innerHTML = '<div class="bar"><a class="chip" target="_blank" rel="noopener" href="' + BASE + 'maps/' + d.map.slug + '">Open the map full screen</a><span class="faint small">' + esc(d.map.note || '') + '</span></div>' +
        '<iframe class="mapframe" loading="lazy" title="' + esc(d.map.title) + '" src="' + BASE + 'maps/' + d.map.slug + '.html"></iframe>';
    });

    h += section('timeline', 'Timeline', fmt(d.events.length) + ' dated events, each with its source.', true, function (b) {
      var eras = []; d.events.forEach(function (e) { if (e.era && eras.indexOf(e.era) < 0) eras.push(e.era); });
      var st = { q: '', era: '', f: 'all', desc: true, n: 80 };
      b.innerHTML = '<div class="bar"><input type="search" id="tq" placeholder="Search the timeline" aria-label="Search the timeline">' +
        '<select id="tera" aria-label="Era"><option value="">All eras</option>' + eras.map(function (e) { return '<option>' + esc(e) + '</option>'; }).join('') + '</select></div>' +
        '<div class="bar" id="tchips">' + [['all', 'All events'], ['recent', '2025 onward'], ['checked', 'Hide unverified'], ['new', 'Newest first']].map(function (c) { return '<button class="chip" data-f="' + c[0] + '" aria-pressed="' + (c[0] === 'all' || c[0] === 'new') + '">' + c[1] + '</button>'; }).join('') + '<span class="faint small" id="tcount"></span></div><div id="tlist"></div><div class="bar"><button class="btn" id="tmore">Show more</button></div>';
      function draw() {
        var rows = d.events.filter(function (e) {
          if (st.era && e.era !== st.era) return false;
          if (st.f === 'recent' && !(e.y >= 2025)) return false;
          if (st.f === 'checked' && (e.r || e.v)) return false;
          if (st.q && ((e.d + ' ' + (e.t || '') + ' ' + e.x + ' ' + (e.w || '')).toLowerCase().indexOf(st.q) < 0)) return false;
          return true;
        });
        if (st.desc) rows = rows.slice().reverse();
        document.getElementById('tcount').textContent = fmt(rows.length) + ' shown';
        document.getElementById('tlist').innerHTML = rows.slice(0, st.n).map(function (e) {
          return '<div class="ev"><div class="d">' + esc(e.d) + (e.era ? '<span class="era">' + esc(e.era) + '</span>' : '') + '</div><div><p>' + esc(e.x) +
            (e.v ? '<span class="tag">unverified</span>' : e.r ? '<span class="tag">reference source, not re-checked</span>' : '') + (e.u ? ' <a target="_blank" rel="noopener" href="' + esc(e.u) + '">source</a>' : '') + '</p>' + (e.w ? '<p class="why">Why it mattered: ' + esc(e.w) + '</p>' : '') + '</div></div>';
        }).join('') || '<p class="muted">No events match.</p>';
        document.getElementById('tmore').hidden = rows.length <= st.n;
      }
      b.querySelector('#tq').addEventListener('input', function (e) { st.q = e.target.value.trim().toLowerCase(); st.n = 80; draw(); });
      b.querySelector('#tera').addEventListener('change', function (e) { st.era = e.target.value; st.n = 80; draw(); });
      b.querySelector('#tmore').addEventListener('click', function () { st.n += 200; draw(); });
      b.querySelector('#tchips').addEventListener('click', function (e) {
        var c = e.target.closest('[data-f]'); if (!c) return;
        if (c.dataset.f === 'new') { st.desc = !st.desc; c.setAttribute('aria-pressed', st.desc); }
        else { st.f = c.dataset.f; b.querySelectorAll('#tchips [data-f]').forEach(function (x) { if (x.dataset.f !== 'new') x.setAttribute('aria-pressed', x.dataset.f === st.f); }); }
        st.n = 80; draw();
      });
      draw();
    });

    h += section('companies', 'Companies', (d.companies.length ? d.companies.length + ' public companies under $50B with a solid position' : 'Companies on the landscape map') + (d.map ? ', plus all ' + d.map.companies + ' on the map.' : '.'), false, function (b) {
      var out = '';
      if (d.companies.length) {
        out += '<h3>Public companies under $50B with a solid position</h3><p class="faint small">Market caps are the late-October 2026 snapshot from the company list, not live prices.</p><div class="tablewrap"><table><thead><tr><th>Company</th><th>Ticker</th><th class="num">Cap, $B</th><th>What protects it</th><th>Main risk</th></tr></thead><tbody>' +
          d.companies.map(function (c) { return '<tr><td><b>' + esc(c.name) + '</b><div class="faint small">' + esc(c.exchange || '') + '</div></td><td>' + esc(c.us_ticker || c.ticker || '') + '</td><td class="num">' + (c.cap == null ? '' : c.cap.toFixed(1)) + '</td><td>' + esc(c.moat || '') + '</td><td>' + esc(c.risk || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }
      if (d.map) {
        out += '<h3>Every company on the landscape map</h3><div class="bar"><input type="search" id="cq" placeholder="Filter by name or ticker" aria-label="Filter companies">' +
          ['All', 'US-listed', 'Listed abroad', 'Private', 'Government'].map(function (s, i) { return '<button class="chip" data-s="' + (i ? s : '') + '" aria-pressed="' + (i === 0) + '">' + s + '</button>'; }).join('') + '</div><div class="tablewrap"><table><thead><tr><th>Company</th><th>Status</th><th class="num">Deals</th><th>What it does</th></tr></thead><tbody id="cbody"></tbody></table></div>';
      }
      b.innerHTML = out || '<p class="muted">No company data for this sector.</p>';
      if (!d.map) return;
      var cs = { q: '', s: '' };
      function draw() {
        document.getElementById('cbody').innerHTML = d.map.cos.filter(function (c) { return (!cs.s || c.s === cs.s) && (!cs.q || (c.n + ' ' + c.k).toLowerCase().indexOf(cs.q) >= 0); }).map(function (c) {
          return '<tr><td><b>' + esc(c.n) + '</b>' + (c.t ? ' <span class="faint">' + esc(c.t) + '</span>' : '') + '</td><td>' + esc(c.s) + '</td><td class="num">' + c.nd + '</td><td>' + esc(c.d) + '</td></tr>';
        }).join('');
      }
      b.querySelector('#cq').addEventListener('input', function (e) { cs.q = e.target.value.trim().toLowerCase(); draw(); });
      b.addEventListener('click', function (e) { var c = e.target.closest('[data-s]'); if (!c) return; cs.s = c.dataset.s; b.querySelectorAll('[data-s]').forEach(function (x) { x.setAttribute('aria-pressed', x === c); }); draw(); });
      draw();
    });

    h += section('glossary', 'Glossary', d.glossary.length + ' terms in plain language.', false, function (b) {
      b.innerHTML = '<div class="bar"><input type="search" id="gq" placeholder="Look up a term" aria-label="Look up a term"></div><dl id="glist"></dl>';
      function draw(q) { document.getElementById('glist').innerHTML = d.glossary.filter(function (t) { return !q || (t[0] + ' ' + t[1]).toLowerCase().indexOf(q) >= 0; }).map(function (t) { return '<dt>' + esc(t[0]) + '</dt><dd>' + esc(t[1]) + '</dd>'; }).join('') || '<p class="muted">No term matches.</p>'; }
      b.querySelector('#gq').addEventListener('input', function (e) { draw(e.target.value.trim().toLowerCase()); }); draw('');
    });

    h += section('tables', 'Data tables', d.tables.length + ' tables from the guide: market sizes, makers, prices and comparisons.', false, function (b) {
      b.innerHTML = d.tables.map(function (t, i) {
        return '<details><summary>' + esc(t.sub || t.sec) + '<span>' + t.rows.length + ' rows · ' + esc(t.sec) + '</span></summary><div class="tablewrap"><table><thead><tr>' + t.h.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          t.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>';
      }).join('') || '<p class="muted">No tables.</p>';
    });

    h += section('guide', 'Full guide', 'The complete text, ' + fmt(g.n_words) + ' words, chapter by chapter.', false, function (b) {
      var parts = d.sections.filter(function (s) { return s.cat !== 'summary' && s.cat !== 'glossary'; });
      b.innerHTML = parts.map(function (s, i) { return '<details data-i="' + i + '"><summary>' + esc(s.h) + '<span>' + fmt(s.w) + ' words</span></summary><div class="md"></div></details>'; }).join('') +
        (g.doc_url ? '<p class="faint small">Source document: <a target="_blank" rel="noopener" href="' + esc(g.doc_url) + '">' + esc(g.title) + '</a></p>' : '');
      b.querySelectorAll('details').forEach(function (el) {
        el.addEventListener('toggle', function () {
          var box = el.querySelector('.md'); if (!el.open || box.dataset.done) return; box.dataset.done = 1;
          box.innerHTML = parts[+el.dataset.i].subs.map(function (s) { return (s.h ? '<h3>' + inline(s.h) + '</h3>' : '') + md(s.md); }).join('');
        });
      });
    });

    h += section('sources', 'Sources', fmt(d.sources.length) + ' sources cited in this guide, most-cited first.', false, function (b) {
      b.innerHTML = '<div class="bar"><input type="search" id="sq" placeholder="Filter by publisher or title" aria-label="Filter sources"></div><div class="cols" id="slist"></div>';
      function draw(q) { document.getElementById('slist').innerHTML = d.sources.filter(function (s) { return !q || ((s.title || '') + ' ' + s.publisher).toLowerCase().indexOf(q) >= 0; }).slice(0, 600).map(function (s) { return '<div><a target="_blank" rel="noopener" href="' + esc(s.url) + '">' + esc(s.title || s.url) + '</a> <span class="faint">' + esc(s.publisher) + (s.n > 1 ? ' · cited ' + s.n + '×' : '') + '</span></div>'; }).join(''); }
      b.querySelector('#sq').addEventListener('input', function (e) { draw(e.target.value.trim().toLowerCase()); }); draw('');
    });

    app.innerHTML = h; initSecs();
    if (location.hash && document.getElementById(location.hash.slice(1))) setOpen(location.hash.slice(1), true);
  }

  if (page === 'hub') load('index').then(hub).catch(fail);
  else if (page === 'sector') load(document.body.dataset.slug).then(sector).catch(fail);
})();
