/* Shared glass FAQ shell for finance dashboards — same shell as the Cards / Loans / Bank Directory FAQ
   (sidebar category tabs + search + accordion). Source: wp/faq-glass.js -> R2 media/site/faq-glass.v1.js.
   Usage: SHFaqGlass.mount(hostEl, { prefix, items:[{q,a}], cats:[{id,label}], catOf:[cat ids], aria, search });
   Renders inside hostEl, scoped .fqg-* classes, light + dark tokens. */
(function (root) {
  'use strict';
  var doc = root.document;
  if (doc.head && !doc.getElementById('sh-fqg-css')) {
    var st = doc.createElement('style');
    st.id = 'sh-fqg-css';
    st.textContent =
      '.fqg-host{max-width:1000px;margin:14px auto 0}' +
      '.fqg-host .fqg-shell{display:grid;grid-template-columns:250px 1fr;border-radius:24px;background:rgba(255,255,255,.62);backdrop-filter:blur(28px) saturate(175%);-webkit-backdrop-filter:blur(28px) saturate(175%);border:1px solid rgba(255,255,255,.85);box-shadow:0 20px 50px -20px rgba(15,23,42,.14),inset 0 1px 0 rgba(255,255,255,.9);overflow:hidden;margin-top:0;color:#0f172a;--fqg-text:#0f172a;--fqg-muted:#526071;--fqg-card:rgba(255,255,255,.52);--fqg-card-open:rgba(255,255,255,.85);--fqg-active:rgba(255,255,255,.9);--fqg-border:rgba(15,23,42,.08);--fqg-border-strong:rgba(255,255,255,.9);--fqg-focus:#2563eb}' +
      'html[data-theme="dark"] .fqg-host .fqg-shell{background:rgba(22,26,35,.58);border-color:rgba(255,255,255,.14);color:#f1f5f9;--fqg-text:#f1f5f9;--fqg-muted:#94a3b8;--fqg-card:rgba(255,255,255,.035);--fqg-card-open:rgba(255,255,255,.075);--fqg-active:rgba(255,255,255,.11);--fqg-border:rgba(255,255,255,.09);--fqg-border-strong:rgba(255,255,255,.14);--fqg-focus:#60a5fa;box-shadow:0 24px 60px -20px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.12)}' +
      'html[data-theme="dark"] .fqg-host .fqg-side{background:rgba(14,17,24,.42)}' +
      '.fqg-host .fqg-side{padding:28px 18px;background:rgba(255,255,255,.36);border-right:1px solid var(--fqg-border)}' +
      '.fqg-host .fqg-nav{display:flex;flex-direction:column;gap:4px}' +
      '.fqg-host .fqg-tab{appearance:none;background:transparent;border:1px solid transparent;text-align:left;font:inherit;font-size:14px;font-weight:500;color:var(--fqg-muted);padding:10px 14px;border-radius:12px;cursor:pointer;transition:background-color .16s ease,color .16s ease,box-shadow .16s ease,border-color .16s ease}' +
      '.fqg-host .fqg-tab:hover{color:var(--fqg-text);background:rgba(128,128,128,.08)}' +
      '.fqg-host .fqg-tab[aria-selected="true"]{background:var(--fqg-active);color:var(--fqg-text);border-color:var(--fqg-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
      '.fqg-host .fqg-tab:focus-visible,.fqg-host .fqg-trigger:focus-visible,.fqg-host .fqg-search:focus-visible{outline:2px solid var(--fqg-focus);outline-offset:2px}' +
      '.fqg-host .fqg-main{padding:32px 36px 36px;min-width:0}' +
      '.fqg-host .fqg-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px}' +
      '.fqg-host .fqg-title{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0;color:var(--fqg-text)}' +
      '.fqg-host .fqg-search{width:230px;height:38px;padding:0 12px;font:inherit;font-size:14px;color:var(--fqg-text);background:var(--fqg-card);border:1px solid var(--fqg-border);border-radius:10px;outline:none;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background-color .15s ease,border-color .15s ease}' +
      '.fqg-host .fqg-search::placeholder{color:var(--fqg-muted)}' +
      '.fqg-host .fqg-search:focus{background:var(--fqg-active);border-color:var(--fqg-muted)}' +
      '.fqg-host .fqg-list{display:flex;flex-direction:column;gap:10px}' +
      '.fqg-host .fqg-item{border-radius:14px;background:var(--fqg-card);border:1px solid var(--fqg-border);transition:background-color .18s ease,border-color .18s ease,box-shadow .18s ease}' +
      '.fqg-host .fqg-item[data-open="true"]{background:var(--fqg-card-open);border-color:var(--fqg-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
      '.fqg-host .fqg-trigger{width:100%;appearance:none;background:transparent;border:0;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:20px;text-align:left;font:inherit;font-size:15px;font-weight:500;color:var(--fqg-text);cursor:pointer}' +
      '.fqg-host .fqg-icon{flex-shrink:0;width:18px;height:18px;position:relative;color:var(--fqg-muted)}' +
      '.fqg-host .fqg-icon::before,.fqg-host .fqg-icon::after{content:"";position:absolute;background:currentColor;top:50%;left:50%;transform:translate(-50%,-50%);transition:transform .2s cubic-bezier(.22,1,.36,1),opacity .18s ease}' +
      '.fqg-host .fqg-icon::before{width:12px;height:1.5px}' +
      '.fqg-host .fqg-icon::after{width:1.5px;height:12px}' +
      '.fqg-host .fqg-trigger[aria-expanded="true"] .fqg-icon::after{transform:translate(-50%,-50%) rotate(90deg);opacity:0}' +
      '.fqg-host .fqg-panel{display:grid;grid-template-rows:0fr;transition:grid-template-rows .24s cubic-bezier(.22,1,.36,1)}' +
      '.fqg-host .fqg-panel[data-open="true"]{grid-template-rows:1fr}' +
      '.fqg-host .fqg-panel-inner{overflow:hidden}' +
      '.fqg-host .fqg-answer{padding:0 28px 18px 20px;margin:0;font-size:14px;line-height:1.65;color:var(--fqg-muted)}' +
      '.fqg-host .fqg-empty{padding:36px 4px;margin:0;font-size:14px;color:var(--fqg-muted)}' +
      '@media(max-width:720px){.fqg-host .fqg-shell{grid-template-columns:1fr;border-radius:20px}.fqg-host .fqg-side{padding:16px;border-right:0;border-bottom:1px solid var(--fqg-border)}.fqg-host .fqg-nav{flex-direction:row;overflow-x:auto;gap:6px}.fqg-host .fqg-tab{white-space:nowrap}.fqg-host .fqg-main{padding:22px 18px 24px}.fqg-host .fqg-head{flex-direction:column;align-items:stretch}.fqg-host .fqg-search{width:100%}}' +
      '@media (prefers-reduced-motion:reduce){.fqg-host .fqg-panel,.fqg-host .fqg-icon::before,.fqg-host .fqg-icon::after,.fqg-host .fqg-item{transition:none}}';
    doc.head.appendChild(st);
  }
  function esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function mount(host, o) {
    if (!host) return;
    o = o || {};
    var items = o.items || [], cats = o.cats || [], catOf = o.catOf || [];
    var prefix = o.prefix || 'fqg';
    var state = { cat: cats.length ? cats[0].id : '', q: '', open: null };
    host.classList.add('fqg-host');
    host.innerHTML = '<div class="fqg-shell">' +
      '<aside class="fqg-side"><nav class="fqg-nav" role="tablist" aria-label="' + esc(o.aria || 'FAQ categories') + '">' +
        cats.map(function (c) { return '<button class="fqg-tab" type="button" role="tab" data-fqgcat="' + esc(c.id) + '">' + esc(c.label) + '</button>'; }).join('') +
      '</nav></aside>' +
      '<section class="fqg-main"><header class="fqg-head"><h4 class="fqg-title" id="' + prefix + 'FqgTitle"></h4>' +
      '<input type="search" class="fqg-search" id="' + prefix + 'FqgSearch" placeholder="Search questions" aria-label="' + esc(o.search || 'Search questions') + '"></header>' +
      '<div class="fqg-list" id="' + prefix + 'FqgList" role="region" aria-live="polite"></div></section></div>';
    var shell = host.querySelector('.fqg-shell');
    var list = shell.querySelector('.fqg-list');
    var title = shell.querySelector('.fqg-title');
    var search = shell.querySelector('.fqg-search');
    function filtered() {
      var norm = state.q.trim().toLowerCase(), out = [];
      items.forEach(function (x, i) {
        if (norm) { if (((x.q || '') + ' ' + (x.a || '')).toLowerCase().indexOf(norm) > -1) out.push({ i: i, x: x }); }
        else if (!cats.length || catOf[i] === state.cat) out.push({ i: i, x: x });
      });
      return { norm: norm, items: out };
    }
    function paint() {
      var r = filtered(), norm = r.norm;
      var cur = cats.filter(function (c) { return c.id === state.cat; })[0];
      title.textContent = norm ? ('Search results (' + r.items.length + ')') : ((cur && cur.label) || o.title || 'FAQ');
      Array.prototype.forEach.call(shell.querySelectorAll('.fqg-tab'), function (t) { t.setAttribute('aria-selected', String(!norm && t.getAttribute('data-fqgcat') === state.cat)); });
      if (!r.items.length) { list.innerHTML = '<p class="fqg-empty">No results for "' + esc(state.q.trim()) + '". Try another word or pick a category.</p>'; return; }
      list.innerHTML = r.items.map(function (it) {
        var open = state.open === it.i, pid = prefix + '-fqg-p-' + it.i;
        return '<div class="fqg-item" data-open="' + open + '" data-idx="' + it.i + '"><button class="fqg-trigger" type="button" aria-expanded="' + open + '" aria-controls="' + pid + '"><span>' + esc(it.x.q) + '</span><span class="fqg-icon" aria-hidden="true"></span></button>' +
          '<div class="fqg-panel" id="' + pid + '" data-open="' + open + '"><div class="fqg-panel-inner"><p class="fqg-answer">' + esc(it.x.a) + '</p></div></div></div>';
      }).join('');
    }
    function pickFirst() { var r = filtered(); state.open = r.items.length ? r.items[0].i : null; paint(); }
    shell.addEventListener('click', function (e) {
      var tab = e.target.closest && e.target.closest('.fqg-tab');
      if (tab) { state.cat = tab.getAttribute('data-fqgcat'); state.q = ''; if (search) search.value = ''; pickFirst(); return; }
      var tr = e.target.closest && e.target.closest('.fqg-trigger');
      if (tr) { var it = tr.closest('.fqg-item'); var idx = +it.getAttribute('data-idx'); state.open = (state.open === idx) ? null : idx; paint(); }
    });
    if (search) search.addEventListener('input', function () { state.q = search.value; pickFirst(); });
    var nav = shell.querySelector('.fqg-nav');
    if (nav) nav.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      var idx = cats.map(function (c) { return c.id; }).indexOf(state.cat);
      var n = (idx + (e.key === 'ArrowDown' ? 1 : cats.length - 1)) % cats.length;
      state.cat = cats[n].id; state.q = ''; if (search) search.value = ''; pickFirst();
      var tabs = shell.querySelectorAll('.fqg-tab'); if (tabs[n]) tabs[n].focus();
    });
    pickFirst();
  }
  root.SHFaqGlass = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
