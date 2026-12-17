/* SaralHelp Local masthead v1 — search dropdown + scrim + stars (site chrome supplies header/footer/theme).
   Demo data (data-status demo): pincodes/places are a static well-known GPO set; services are generic
   categories. No invented businesses. Served from R2 media/site/local-masthead.vN.js (immutable; bump). */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const wrap = document.querySelector('.sh-local-masthead');
  if (!wrap) return;

  /* ---------- Toast ---------- */
  let toastTm;
  const showToast = msg => {
    const t = $('locToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTm);
    toastTm = setTimeout(() => t.classList.remove('show'), 2400);
  };

  /* ---------- Live frosted search: pincode / place name + nearby help ----------
     Digits → pincode mode; letters → place names and nearby-help categories.
     Only well-known GPO pincodes are named; any complete 6-digit pincode still
     gets a generic (unnamed) row. Static demo set until the real directory exists. */
  const PLACES = [
    { name: 'Connaught Place, Delhi', pin: '110001' },
    { name: 'Fort, Mumbai', pin: '400001' },
    { name: 'Bengaluru (GPO)', pin: '560001' },
    { name: 'Kolkata (GPO)', pin: '700001' },
    { name: 'Chennai (GPO)', pin: '600001' },
    { name: 'Hyderabad (GPO)', pin: '500001' },
    { name: 'Jaipur (GPO)', pin: '302001' },
    { name: 'Ahmedabad (GPO)', pin: '380001' }
  ];
  const SERVICES = [
    { cat: 'Essentials', label: 'Pharmacy — medicines & daily needs', meta: 'Near you' },
    { cat: 'Essentials', label: 'Groceries — food & household basics', meta: 'Near you' },
    { cat: 'Care', label: 'Clinic — care near you', meta: 'Care' },
    { cat: 'Care', label: 'Hospital — urgent & planned care', meta: 'Care' },
    { cat: 'Care', label: 'Blood bank — donation & requests', meta: 'Care' },
    { cat: 'Repairs', label: 'Plumber — water, taps & leaks', meta: 'Home' },
    { cat: 'Repairs', label: 'Electrician — wiring, fans & fittings', meta: 'Home' },
    { cat: 'Out & about', label: 'Petrol pump — fuel for your journey', meta: 'Travel' },
    { cat: 'Out & about', label: 'Hotel — a place to stay nearby', meta: 'Travel' },
    { cat: 'Food', label: 'Food — meals from nearby kitchens', meta: 'Near you' }
  ];
  const sw = $('searchWrap'), si = $('searchInput'), sd = $('searchDropdown'), sc = $('searchClear');
  let flatMatches = [], activeIdx = -1;

  function buildMatches(raw) {
    const q = raw.trim();
    const out = [];
    if (/^\d+$/.test(q)) {
      PLACES.filter(p => p.pin.startsWith(q)).forEach(p =>
        out.push({ group: 'Places', label: p.name, meta: p.pin, value: p.name, msg: 'Demo result — local directories are coming soon. ' + p.name + ' · ' + p.pin }));
      if (q.length === 6 && !PLACES.some(p => p.pin === q))
        out.push({ group: 'Pincode', label: 'Pincode ' + q, meta: 'Local help', value: q, msg: 'Demo result — pincode ' + q + '. Local directories are coming soon.' });
      return out;
    }
    const lq = q.toLowerCase();
    PLACES.filter(p => !lq || p.name.toLowerCase().includes(lq) || p.pin.includes(lq)).forEach(p =>
      out.push({ group: 'Places', label: p.name, meta: p.pin, value: p.name, msg: 'Demo result — ' + p.name + ' · ' + p.pin }));
    SERVICES.filter(s => !lq || s.label.toLowerCase().includes(lq) || s.cat.toLowerCase().includes(lq)).forEach(s =>
      out.push({ group: s.group || s.cat, label: s.label, meta: s.meta, value: s.label, msg: 'Demo result — ' + s.label }));
    return out;
  }

  function renderDropdown() {
    const raw = si.value;
    const q = raw.trim();
    sw.classList.toggle('has-val', q.length > 0);
    flatMatches = buildMatches(raw);
    activeIdx = -1;
    sd.textContent = '';
    const prompt = document.createElement('div');
    prompt.className = 'sr-prompt';
    const pTitle = document.createElement('div'); pTitle.className = 'sr-prompt-title';
    const pHint = document.createElement('div'); pHint.className = 'sr-prompt-hint';
    if (/^\d+$/.test(q) && q.length < 6) {
      pTitle.textContent = 'Pincode ' + q;
      pHint.textContent = 'Enter all 6 digits to search by pincode.';
    } else {
      pTitle.textContent = 'Search your pincode or place name';
      pHint.textContent = 'Try 110001, or a place like Jaipur.';
    }
    prompt.append(pTitle, pHint);
    sd.appendChild(prompt);
    if (!flatMatches.length) {
      const empty = document.createElement('div');
      empty.className = 'sr-empty';
      empty.textContent = 'No matches for “' + q + '”. Try a pincode, place, plumber or pharmacy.';
      sd.appendChild(empty);
      return;
    }
    const grouped = {};
    flatMatches.forEach((it, idx) => {
      if (!grouped[it.group]) grouped[it.group] = [];
      grouped[it.group].push(Object.assign({}, it, { idx }));
    });
    for (const group of Object.keys(grouped)) {
      const gl = document.createElement('div');
      gl.className = 'sr-group-label'; gl.textContent = group;
      sd.appendChild(gl);
      grouped[group].forEach(it => {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'sr-item'; btn.setAttribute('role', 'option');
        btn.dataset.idx = String(it.idx);
        const span = document.createElement('span'); span.textContent = it.label;
        const small = document.createElement('small'); small.textContent = it.meta;
        btn.append(span, small);
        sd.appendChild(btn);
      });
    }
  }

  /* The plate clips overflow, so while open the dropdown is portalled to <body>
     and fixed under the pill; it returns home on close. */
  const sdNext = sd.nextSibling;
  function portalIn() {
    if (sd.parentNode !== document.body) document.body.appendChild(sd);
    const r = sw.getBoundingClientRect();
    sd.style.position = 'fixed';
    sd.style.left = r.left + 'px';
    sd.style.top = (r.bottom + 10) + 'px';
    sd.style.width = r.width + 'px';
    sd.style.zIndex = '120';
  }
  function portalOut() {
    if (sdNext && sdNext.parentNode === sw) sw.insertBefore(sd, sdNext); else sw.appendChild(sd);
    sd.removeAttribute('style');
  }
  const openSearch = o => {
    sw.classList.toggle('open', o);
    document.body.classList.toggle('sh-loc-search-open', o);
    si.setAttribute('aria-expanded', String(o));
    if (o) portalIn(); else portalOut();
  };
  const syncActive = () => sd.querySelectorAll('.sr-item').forEach(b => b.classList.toggle('active', Number(b.dataset.idx) === activeIdx));
  const pick = idx => {
    const item = flatMatches[idx];
    if (!item) return;
    si.value = item.value;
    openSearch(false);
    renderDropdown();
    showToast(item.msg);
  };
  si.addEventListener('focus', () => { renderDropdown(); openSearch(true); });
  si.addEventListener('input', () => { renderDropdown(); openSearch(true); });
  si.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { activeIdx = Math.min(activeIdx + 1, flatMatches.length - 1); syncActive(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { activeIdx = Math.max(activeIdx - 1, 0); syncActive(); e.preventDefault(); }
    else if (e.key === 'Enter' && sw.classList.contains('open')) { pick(activeIdx < 0 ? 0 : activeIdx); e.preventDefault(); }
    else if (e.key === 'Escape') { openSearch(false); si.blur(); }
  });
  sd.addEventListener('mousedown', e => {
    const btn = e.target.closest('.sr-item');
    if (btn) { e.preventDefault(); pick(Number(btn.dataset.idx)); }
  });
  if (sc) sc.addEventListener('click', () => { si.value = ''; renderDropdown(); si.focus(); });
  document.addEventListener('click', e => { if (!e.target.closest('#searchWrap') && !e.target.closest('#searchDropdown')) openSearch(false); });
  window.addEventListener('resize', () => { if (sw.classList.contains('open')) openSearch(false); });
  document.addEventListener('scroll', e => {
    if (sw.classList.contains('open') && e.target !== sd) openSearch(false);
  }, true);

  /* ---------- Twinkling stars, placed clear of the Earth disc ---------- */
  (function makeStars() {
    const stars = $('locStars'), globe = $('earth-globe');
    if (!stars || !globe) return;
    const COLORS = ['#FFB000', '#5B9BFF', '#2FD0DE', '#FFFFFF', '#FF9A3D'];
    let seed = 1234567;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    function build() {
      stars.textContent = '';
      const pr = wrap.querySelector('.unified-plate').getBoundingClientRect();
      const gr = globe.getBoundingClientRect();
      const cx = gr.left + gr.width / 2 - pr.left, cy = gr.top + gr.height / 2 - pr.top;
      const r = Math.min(gr.width, gr.height) * 0.385 + 22;
      let placed = 0, guard = 0;
      while (placed < 46 && guard++ < 600) {
        const topZone = rnd() < 0.35;
        const xPct = topZone ? 36 + rnd() * 60 : 58 + rnd() * 39;
        const yPct = topZone ? 4 + rnd() * 14 : 8 + rnd() * 80;
        const x = xPct / 100 * pr.width, y = yPct / 100 * pr.height;
        if (Math.hypot(x - cx, y - cy) < r) continue;
        const s = document.createElement('span');
        const spark = rnd() < 0.22;
        s.className = 'star' + (spark ? ' spark' : '');
        const size = spark ? 7 + rnd() * 6 : 2 + rnd() * 2.5;
        s.style.width = s.style.height = size + 'px';
        s.style.left = xPct + '%'; s.style.top = yPct + '%';
        s.style.setProperty('--sc', COLORS[Math.floor(rnd() * COLORS.length)]);
        s.style.setProperty('--o', (0.35 + rnd() * 0.55).toFixed(2));
        s.style.setProperty('--d', (2.2 + rnd() * 2.6).toFixed(2) + 's');
        s.style.animationDelay = (-rnd() * 4).toFixed(2) + 's';
        stars.appendChild(s);
        placed++;
      }
    }
    build();
    let resizeTm;
    window.addEventListener('resize', () => { clearTimeout(resizeTm); resizeTm = setTimeout(build, 180); });
  })();
})();