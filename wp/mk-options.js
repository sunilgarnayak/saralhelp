/* SaralHelp Markets — Option chain panel directly BELOW the chart in the Live Indices studio
   (page 17). The underlying follows the symbol open in the chart (owner 2026-12-25).
   Source: wp/mk-options.js. R2: media/site/mk-options.vN.js (immutable; bump every change).
   v1 (2026-12-25): owner: "JUST ABOVE TOP GAINERS AND TOP LOSERS CAN WE SHOW THE OPTIONS LIST
   WITH PRICE LIVE UPDATED, ON LEFT CE ON RIGHT PE".
   v5 (2026-12-25): owner: "NIFTY 50 OPTION CHAIN SHOULD SHOW WHEN I OPEN NIFTY 50 CHART, BANK
   NIFTY OPTION SHOULD SHOW WHEN BANK NIFTY CHART OPENS, IF STOCK CHART IS OPENED THEN STOCK
   OPTION CHAIN SHOULD SHOW" -> the chain follows #mkStrip[data-sym]:
     ^NSEI -> nifty, ^NSEBANK -> nifty-bank, an NSE stock -> its Groww option-chain searchId
     (FNO_SLUGS, e.g. RELIANCE.NS -> reliance-industries-ltd); a US/global symbol keeps the
     NIFTY 50 chain (Groww lists no chain for it) and an NSE stock with no listed options says
     so plainly instead of showing a wrong chain.
   - Placement: own host #mkOptionsHost inside #mkBody, kept immediately AFTER #mkStage (below
     the chart, above Position and trend). Never edits dash-markets.js or mk-movers.*; a
     #mkBody childList observer repositions the host when those scripts inject.
   - Data: GET /wp-json/saralhelp/v1/markets/option-chain?underlying=<slug>&strikes=11
     (mu-plugins/saralhelp-markets-options.php -> Groww public NSE option chain, normalised to an
     around-the-money window). A symbol Groww does not list answers 404 not_listed (shown as
     "no listed options"). Nothing is estimated here; missing values show an em dash.
   - Live update: polls every 5 s while NSE is open (09:15-15:30 IST Mon-Fri), every 30 s when
     closed, every 10 s after an error; pauses while the tab is hidden. */
(function (root) {
  'use strict';
  var doc = root.document;
  var API = '/wp-json/saralhelp/v1/markets/option-chain';
  var HOST_ID = 'mkOptionsHost';
  var TICK_OPEN = 5000, TICK_CLOSED = 30000, TICK_ERR = 10000;
  var state = {
    slug: '', label: '', sym: '', data: null, prev: {}, timer: 0, inflight: false, lastErr: null,
    notListed: false,
    host: null, symEl: null, symObs: null, bodyEl: null, bodyObs: null
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fmtPrice(v) {
    if (!isNum(v)) return '—';
    try { return v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    catch (e) { return v.toFixed(2); }
  }
  function fmtStrike(v) {
    if (!isNum(v)) return '—';
    try { return v.toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
    catch (e) { return String(v); }
  }
  function fmtPct(v) {
    if (!isNum(v)) return '—';
    var s = Math.abs(v).toFixed(2) + '%';
    return (v > 0 ? '+' : (v < 0 ? '-' : '')) + s;
  }
  function dirClass(v) { return v > 0 ? 'is-up' : (v < 0 ? 'is-down' : ''); }

  function istParts() {
    try {
      var p = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      var mins = Number(p.hour) * 60 + Number(p.minute);
      var open = !(p.weekday === 'Sat' || p.weekday === 'Sun') && mins >= 555 && mins <= 930;
      return { open: open, time: p.hour + ':' + p.minute + ':' + p.second };
    } catch (e) { return { open: false, time: '' }; }
  }
  function istTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d); }
    catch (e) { return ''; }
  }

  /* Groww option-chain searchId per NSE F&O stock (ticker -> slug); filled by the 2026-12-25 probe,
     every entry verified to return a chain. Tickers come from #mkStrip[data-sym] without .NS. */
  var FNO_SLUGS = {
    "ABB":"abb-india-ltd","ABCAPITAL":"aditya-birla-capital-ltd","ADANIENT":"adani-enterprises-ltd","ADANIGREEN":"adani-green-energy-ltd",
    "ADANIPORTS":"adani-ports-and-special-economic-zone-ltd","ADANIPOWER":"adani-power-ltd","ALKEM":"alkem-laboratories-ltd","AMBER":"amber-enterprises-india-ltd",
    "AMBUJACEM":"ambuja-cements-ltd","APARINDS":"apar-industries-ltd","APLAPOLLO":"apl-apollo-tubes-ltd","APOLLOHOSP":"apollo-hospitals-enterprise-ltd",
    "ASHOKLEY":"ashok-leyland-ltd","ASIANPAINT":"asian-paints-ltd","ATHERENERG":"ather-energy-ltd","AUBANK":"au-small-finance-bank-ltd",
    "AUROPHARMA":"aurobindo-pharma-ltd","AXISBANK":"axis-bank-ltd","BAJAJ-AUTO":"bajaj-auto-ltd","BAJAJFINSV":"bajaj-finserv-ltd",
    "BAJFINANCE":"bajaj-finance-ltd","BANDHANBNK":"bandhan-bank-ltd","BANKBARODA":"bank-of-baroda","BANKINDIA":"bank-of-india",
    "BDL":"bharat-dynamics-ltd","BEL":"bharat-electronics-ltd","BHARATFORG":"bharat-forge-ltd","BHARTIARTL":"bharti-airtel-ltd",
    "BHEL":"bharat-heavy-electricals-ltd","BIOCON":"biocon-ltd","BLUESTARCO":"blue-star-ltd","BOSCHLTD":"bosch-ltd",
    "BPCL":"bharat-petroleum-corporation-ltd","BRITANNIA":"britannia-industries-ltd","BSE":"bse-ltd","CAMS":"computer-age-management-services-ltd",
    "CANBK":"canara-bank","CIPLA":"cipla-ltd","COALINDIA":"coal-india-ltd","COCHINSHIP":"cochin-shipyard-ltd",
    "CONCOR":"container-corporation-of-india-ltd","COROMANDEL":"coromandel-international-ltd","CROMPTON":"crompton-greaves-consumer-electricals-ltd","CUB":"city-union-bank-ltd",
    "CUMMINSIND":"cummins-india-ltd","DABUR":"dabur-india-ltd","DELHIVERY":"delhivery-ltd","DLF":"dlf-ltd",
    "DMART":"avenue-supermarts-ltd","EICHERMOT":"eicher-motors-ltd","ENRIN":"siemens-energy-india-ltd","ETERNAL":"zomato-ltd",
    "FORCEMOT":"force-motors-ltd","FORTIS":"fortis-healthcare-ltd","GLENMARK":"glenmark-pharmaceuticals-ltd","GODFRYPHLP":"godfrey-phillips-india-ltd",
    "GODREJCP":"godrej-consumer-products-ltd","GODREJPROP":"godrej-properties-ltd","GRASIM":"grasim-industries-ltd","HAL":"hindustan-aeronautics-ltd",
    "HAVELLS":"havells-india-ltd","HCLTECH":"hcl-technologies-ltd","HDFCAMC":"hdfc-asset-management-company-ltd","HDFCBANK":"hdfc-bank-ltd",
    "HEROMOTOCO":"hero-motocorp-ltd","HINDALCO":"hindalco-industries-ltd","HINDPETRO":"hindustan-petroleum-corporation-ltd","HINDUNILVR":"hindustan-unilever-ltd",
    "HINDZINC":"hindustan-zinc-ltd","HYUNDAI":"hyundai-motor-india-ltd","ICICIBANK":"icici-bank-ltd","ICICILIFE":"icici-prudential-life-insurance-company-ltd",
    "IDEA":"vodafone-idea-ltd","INDIANB":"indian-bank","INDIGO":"interglobe-aviation-ltd","INDUSINDBK":"indusind-bank-ltd",
    "INFY":"infosys-ltd","INOXWIND":"inox-wind-ltd","IOC":"indian-oil-corporation-ltd","IRFC":"indian-railway-finance-corporation-ltd",
    "ITC":"itc-ltd","JIOFIN":"jio-financial-services-ltd","JSWENERGY":"jsw-energy-ltd","JSWSTEEL":"jsw-steel-ltd",
    "JUBLFOOD":"jubilant-foodworks-ltd","KALYANKJIL":"kalyan-jewellers-india-ltd","KARURVYSYA":"karur-vysya-bank-ltd","KAYNES":"kaynes-technology-india-ltd",
    "KEI":"kei-industries-ltd","KFINTECH":"kfin-technologies-ltd","KOTAKBANK":"kotak-mahindra-bank-ltd","LAURUSLABS":"laurus-labs-ltd",
    "LICHSGFIN":"lic-housing-finance-ltd","LICI":"life-insurance-corporation-of-india","LODHA":"lodha-developers-ltd","LT":"larsen-toubro-ltd",
    "LUPIN":"lupin-ltd","M&M":"mahindra-mahindra-ltd","MANAPPURAM":"manappuram-finance-ltd","MANKIND":"mankind-pharma-ltd",
    "MARICO":"marico-ltd","MARUTI":"maruti-suzuki-india-ltd","MAXHEALTH":"max-healthcare-institute-ltd","MCX":"multi-commodity-exchange-of-india-ltd",
    "MFSL":"max-financial-services-ltd","MOTILALOFS":"motilal-oswal-financial-services-ltd","MPHASIS":"mphasis-ltd","MUTHOOTFIN":"muthoot-finance-ltd",
    "NAVINFLUOR":"navin-fluorine-international-ltd","NESTLEIND":"nestle-india-ltd","NHPC":"nhpc-ltd","NMDC":"nmdc-ltd",
    "NTPC":"ntpc-ltd","OBEROIRLTY":"oberoi-realty-ltd","OFSS":"oracle-financial-services-software-ltd","OIL":"oil-india-ltd",
    "ONGC":"oil-natural-gas-corporation-ltd","PAGEIND":"page-industries-ltd","PERSISTENT":"persistent-systems-ltd","PETRONET":"petronet-lng-ltd",
    "PFC":"power-finance-corporation-ltd","PGEL":"pg-electroplast-ltd","PHOENIXLTD":"phoenix-mills-ltd","PIDILITIND":"pidilite-industries-ltd",
    "PIIND":"pi-industries-ltd","PNB":"punjab-national-bank","PNBHOUSING":"pnb-housing-finance-ltd","POLICYBZR":"pb-fintech-ltd",
    "POLYCAB":"polycab-india-ltd","POWERGRID":"power-grid-corporation-of-india-ltd","PREMIERENE":"premier-energies-ltd","RADICO":"radico-khaitan-ltd",
    "RBLBANK":"rbl-bank-ltd","RECLTD":"rec-ltd","RELIANCE":"reliance-industries-ltd","RVNL":"rail-vikas-nigam-ltd",
    "SAIL":"steel-authority-of-india-ltd","SBILIFE":"sbi-life-insurance-company-ltd","SBIN":"state-bank-of-india","SHREECEM":"shree-cement-ltd",
    "SIEMENS":"siemens-ltd","SOLARINDS":"solar-industries-india-ltd","SONACOMS":"sona-blw-precision-forgings-ltd","SRF":"srf-ltd",
    "SUNPHARMA":"sun-pharmaceutical-industries-ltd","SUPREMEIND":"supreme-industries-ltd","SUZLON":"suzlon-energy-ltd","SWIGGY":"swiggy-ltd",
    "SYRMA":"syrma-sgs-technology-ltd","TATAELXSI":"tata-elxsi-ltd","TATASTEEL":"tata-steel-ltd","TCS":"tata-consultancy-services-ltd",
    "TECHM":"tech-mahindra-ltd","TIINDIA":"tube-investments-of-india-ltd","TITAN":"titan-company-ltd","TMCV":"tata-motors-ltd",
    "TMPV":"tata-motors-ltd","TORNTPHARM":"torrent-pharmaceuticals-ltd","TRENT":"trent-ltd","TVSMOTOR":"tvs-motor-company-ltd",
    "ULTRACEMCO":"ultratech-cement-ltd","UNIONBANK":"union-bank-of-india","UNITDSPR":"united-spirits-ltd","UPL":"upl-ltd",
    "VBL":"varun-beverages-ltd","VEDL":"vedanta-ltd","VMM":"vishal-mega-mart-ltd","VOLTAS":"voltas-ltd",
    "WAAREEENER":"waaree-energies-ltd","WIPRO":"wipro-ltd","YESBANK":"yes-bank-ltd"
  };
  function slugOf(sym) {
    var s = String(sym || '').toUpperCase();
    if (!s) return 'nifty';
    if (s === '^NSEBANK') return 'nifty-bank';
    if (s === '^NSEI') return 'nifty';
    if (/\.NS$/.test(s)) return FNO_SLUGS[s.slice(0, -3)] || 'none';
    if (FNO_SLUGS[s]) return FNO_SLUGS[s];
    /* any other index or global stock: no option chain is published for it on NSE, say so */
    return 'none';
  }
  /* { slug, label } for the chart's open symbol: label is the symbol's display name for the
     "no listed options" note. */
  function activeTarget() {
    var strip = doc.getElementById('mkStrip');
    var sym = strip ? (strip.getAttribute('data-sym') || '') : '';
    var inp = doc.getElementById('mkQuery');
    var label = ((inp && inp.value) || String(sym).replace(/\.NS$/, '') || 'this symbol').trim().replace(/\.+$/, '');
    return { sym: sym, slug: slugOf(sym), label: label };
  }
  function activeSlug() { return activeTarget().slug; }
  function syncSlug() {
    var t = activeTarget();
    if (t.slug === state.slug) {
      if (t.slug === 'none' && (t.label !== state.label || t.sym !== state.sym)) {
        state.label = t.label; state.sym = t.sym; render();
      }
      return false;
    }
    state.slug = t.slug; state.label = t.label; state.sym = t.sym;
    state.data = null; state.prev = {}; state.lastErr = null; state.notListed = (t.slug === 'none');
    render();
    return true;
  }

  function shellHtml() {
    return '<div class="mko-head">' +
      '<div class="mko-head-l"><h3 class="mko-title" data-mko-title>Option chain</h3>' +
      '<p class="mko-sub"><span data-mko-exp>Expiry —</span><span class="mko-sep" aria-hidden="true">·</span><span data-mko-lot>Lot —</span></p></div>' +
      '<div class="mko-head-r"><div class="mko-quote"><span class="mko-quote-name" data-mko-qname></span><span class="mko-quote-ltp" data-mko-qlpt>—</span><span class="mko-quote-chg" data-mko-qchg></span></div>' +
      '<div class="mko-status"><i class="mko-dot" data-mko-dot data-state="idle" aria-hidden="true"></i><span data-mko-status>Loading option chain…</span></div></div></div>' +
      '<div class="mko-body"><div class="mko-table-wrap" data-mko-wrap hidden><table class="mko-table">' +
      '<caption class="mko-sr">Option chain: call (CE) prices on the left, strike in the middle, put (PE) prices on the right</caption>' +
      '<thead><tr>' +
      '<th scope="col" class="mko-th">CE LTP</th><th scope="col" class="mko-th mko-chg">CE Chg %</th><th scope="col" class="mko-th">Strike</th><th scope="col" class="mko-th mko-chg">PE Chg %</th><th scope="col" class="mko-th">PE LTP</th>' +
      '</tr></thead><tbody data-mko-rows></tbody></table></div>' +
      '<div class="mko-msg" data-mko-msg>Loading option chain…</div></div>' +
      '<p class="mko-foot" data-mko-foot hidden>Indicative option prices from NSE via Groww, refreshed automatically. Verify with your broker before trading.</p>';
  }

  function statusInfo() {
    var d = state.data, ist = istParts();
    if (state.notListed) return { state: 'idle', text: 'No listed options for ' + state.label + ' on NSE' };
    if (!d) return { state: state.lastErr ? 'error' : 'idle', text: state.lastErr ? 'Option chain unavailable — retrying…' : 'Loading option chain…' };
    var t = d.updatedAt ? istTime(d.updatedAt) : ist.time;
    if (d.stale) return { state: 'warn', text: 'Last available · ' + t + ' IST' };
    if (state.lastErr) return { state: 'warn', text: 'Reconnecting · showing ' + t + ' IST' };
    var open = typeof d.marketOpen === 'boolean' ? d.marketOpen : ist.open;
    if (open) return { state: 'live', text: 'Live · updated ' + t + ' IST' };
    return { state: 'closed', text: 'Market closed · last update ' + t + ' IST' };
  }
  function setHeading(name) {
    var host = state.host; if (!host) return;
    var tEl = host.querySelector('[data-mko-title]');
    if (tEl) tEl.textContent = name ? (name + ' option chain') : 'Option chain';
    var qn = host.querySelector('[data-mko-qname]');
    if (qn) qn.textContent = name || '';
  }

  function render() {
    var host = state.host;
    if (!host) return;
    var q = function (sel) { return host.querySelector(sel); };
    var st = statusInfo();
    var dot = q('[data-mko-dot]'), stEl = q('[data-mko-status]');
    if (dot) dot.setAttribute('data-state', st.state);
    if (stEl) stEl.textContent = st.text;

    var d = state.data;
    var wrap = q('[data-mko-wrap]'), msg = q('[data-mko-msg]'), foot = q('[data-mko-foot]');
    if (state.notListed) {
      /* a symbol with no listed NSE options: say so plainly, never show another symbol's chain */
      if (wrap) wrap.hidden = true;
      if (foot) foot.hidden = true;
      setHeading(state.label || 'Option chain');
      var ql0 = q('[data-mko-qlpt]'); if (ql0) ql0.textContent = '—';
      var qc0 = q('[data-mko-qchg]'); if (qc0) { qc0.textContent = ''; qc0.className = 'mko-quote-chg'; }
      var ex0 = q('[data-mko-exp]'); if (ex0) ex0.textContent = 'Expiry —';
      var lt0 = q('[data-mko-lot]'); if (lt0) lt0.textContent = 'Lot —';
      if (msg) { msg.hidden = false; msg.textContent = 'No NSE option chain is published for ' + (state.label || 'this symbol') + '. F&O indices and stocks (NIFTY 50, Bank NIFTY, Reliance, TCS…) show their live chain here.'; }
      var r0 = q('[data-mko-rows]'); if (r0) r0.innerHTML = '';
      return;
    }
    if (!d) {
      if (wrap) wrap.hidden = true;
      if (foot) foot.hidden = true;
      if (msg) { msg.hidden = false; msg.textContent = state.lastErr ? 'Live option chain is unavailable right now. Retrying…' : 'Loading option chain…'; }
      return;
    }

    var u = d.underlying || {};
    var name = u.name || u.symbol || 'Index';
    var tEl = q('[data-mko-title]'); if (tEl) tEl.textContent = name + ' option chain';
    var qn = q('[data-mko-qname]'); if (qn) qn.textContent = name;
    var ql = q('[data-mko-qlpt]'); if (ql) ql.textContent = fmtPrice(u.ltp);
    var qc = q('[data-mko-qchg]');
    if (qc) {
      if (isNum(u.changePct)) {
        qc.textContent = (u.changePct >= 0 ? '▲ ' : '▼ ') + fmtPct(u.changePct);
        qc.className = 'mko-quote-chg ' + dirClass(u.changePct);
      } else { qc.textContent = ''; qc.className = 'mko-quote-chg'; }
    }
    var ex = q('[data-mko-exp]'); if (ex) ex.textContent = 'Expiry ' + (d.expiryLabel || d.expiry || '—');
    var lt = q('[data-mko-lot]'); if (lt) lt.textContent = d.lotSize != null ? 'Lot ' + d.lotSize : 'Lot —';

    var rows = d.rows || [];
    var rowsEl = q('[data-mko-rows]');
    if (!rows.length) {
      if (wrap) wrap.hidden = true;
      if (foot) foot.hidden = true;
      if (msg) { msg.hidden = false; msg.textContent = 'No option contracts are available for this expiry right now.'; }
      return;
    }
    if (wrap) wrap.hidden = false;
    if (msg) msg.hidden = true;
    if (foot) foot.hidden = false;

    var html = '';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], ce = r.ce, pe = r.pe, k = String(r.strike);
      html += '<tr class="mko-row' + (r.atm ? ' is-atm' : '') + '">' +
        '<td class="mko-td"><b class="mko-ltp" data-mko-k="' + k + '|ce">' + (ce ? fmtPrice(ce.ltp) : '—') + '</b></td>' +
        '<td class="mko-td mko-chg"><span class="mko-pct ' + dirClass(ce && ce.chgPct) + '" data-mko-k="' + k + '|cep">' + (ce ? fmtPct(ce.chgPct) : '—') + '</span></td>' +
        '<td class="mko-td mko-strike"><b>' + fmtStrike(r.strike) + '</b>' + (r.atm ? '<span class="mko-atm">ATM</span>' : '') + '</td>' +
        '<td class="mko-td mko-chg"><span class="mko-pct ' + dirClass(pe && pe.chgPct) + '" data-mko-k="' + k + '|pep">' + (pe ? fmtPct(pe.chgPct) : '—') + '</span></td>' +
        '<td class="mko-td"><b class="mko-ltp" data-mko-k="' + k + '|pe">' + (pe ? fmtPrice(pe.ltp) : '—') + '</b></td>' +
        '</tr>';
    }
    if (rowsEl) rowsEl.innerHTML = html;

    // brief tint flash on figures that changed since the previous poll
    var prev = state.prev, next = {};
    var cells = rowsEl ? rowsEl.querySelectorAll('[data-mko-k]') : [];
    for (var c = 0; c < cells.length; c++) {
      var cell = cells[c], key = cell.getAttribute('data-mko-k'), val = cell.textContent;
      next[key] = val;
      var old = prev[key];
      if (old === undefined || old === val) continue;
      var dir = '';
      if (key.slice(-1) === 'p') {
        if (val.charAt(0) === '-') dir = 'down'; else if (val.charAt(0) === '+') dir = 'up';
      } else {
        var nv = parseFloat(val.replace(/,/g, '')), ov = parseFloat(old.replace(/,/g, ''));
        if (isFinite(nv) && isFinite(ov) && nv !== ov) dir = nv > ov ? 'up' : 'down';
      }
      if (!dir) continue;
      var td = cell.closest ? cell.closest('td') : cell;
      if (td && td.classList) td.classList.add('mko-flash-' + dir);
    }
    state.prev = next;
  }

  function ensureHost() {
    var body = doc.getElementById('mkBody');
    if (!body) return null;
    var host = doc.getElementById(HOST_ID);
    var created = false;
    if (!host) {
      host = doc.createElement('section');
      host.id = HOST_ID;
      host.className = 'mko-host';
      host.setAttribute('aria-label', 'Option chain');
      host.innerHTML = shellHtml();
      created = true;
    }
    /* directly below the chart (#mkStage); the docked movers decks above the chart stay put */
    var stage = doc.getElementById('mkStage');
    if (stage && stage.parentNode === body) {
      if (host.parentNode !== body || host.previousElementSibling !== stage) body.insertBefore(host, stage.nextSibling);
    } else if (host.parentNode !== body) {
      body.appendChild(host);
    }
    if (host !== state.host) {
      state.host = host;
      state.prev = {};
      if (created) render();
    }
    return host;
  }

  function schedule(delay) {
    clearTimeout(state.timer);
    if (!delay) {
      var open = (state.data && typeof state.data.marketOpen === 'boolean') ? state.data.marketOpen : istParts().open;
      delay = open ? TICK_OPEN : TICK_CLOSED;
    }
    state.timer = setTimeout(function () { refresh(); }, delay);
  }

  function refresh() {
    clearTimeout(state.timer);
    syncSlug();
    var slug = state.slug;
    if (!state.host || doc.hidden) { schedule(); return; }
    if (slug === 'none') { state.lastErr = null; state.notListed = true; render(); schedule(TICK_CLOSED * 4); return; }
    if (state.inflight) { schedule(); return; }
    state.inflight = true;
    var url = API + '?underlying=' + encodeURIComponent(slug) + '&strikes=11&_=' + Date.now();
    fetch(url, { cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (res) {
        return res.text().then(function (t) { return { ok: res.ok, body: t.replace(/^\uFEFF/, '') }; });
      })
      .then(function (r) {
        state.inflight = false;
        var j = null;
        try { j = JSON.parse(r.body); } catch (e) {}
        if (r.ok && j && j.ok && j.rows && j.rows.length) {
          if (slug !== activeSlug()) { state.slug = ''; refresh(); return; }
          state.data = j; state.lastErr = null; state.notListed = false;
          render(); schedule();
        } else if (j && j.error === 'not_listed') {
          /* Groww lists no chain for this underlying (non-F&O stock): plain message, re-check rarely */
          state.data = null; state.lastErr = null; state.notListed = true; state.prev = {};
          render(); schedule(TICK_CLOSED * 4);
        } else {
          state.lastErr = 'error';
          render(); schedule(TICK_ERR);
        }
      })
      .catch(function () {
        state.inflight = false;
        state.lastErr = 'error';
        render(); schedule(TICK_ERR);
      });
  }

  function bindObservers() {
    var strip = doc.getElementById('mkStrip');
    if (strip && strip !== state.symEl) {
      if (state.symObs) state.symObs.disconnect();
      state.symEl = strip;
      state.symObs = new MutationObserver(function () { if (syncSlug()) refresh(); });
      state.symObs.observe(strip, { attributes: true, attributeFilter: ['data-sym'] });
    }
    var body = doc.getElementById('mkBody');
    if (body && body !== state.bodyEl) {
      if (state.bodyObs) state.bodyObs.disconnect();
      state.bodyEl = body;
      state.bodyObs = new MutationObserver(function () { ensureHost(); });
      state.bodyObs.observe(body, { childList: true });
    }
  }

  function tick() {
    var host = ensureHost();
    bindObservers();
    if (!host) return;
    var cur = activeSlug();
    /* first run or the chart symbol changed while the observer was not bound yet */
    if (cur !== state.slug) { syncSlug(); refresh(); return; }
    if (!state.slug && !state.inflight) { render(); refresh(); }
  }

  function start() {
    tick();
    setInterval(tick, 600);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) refresh(); });
    doc.addEventListener('sh-finance-route', function () { setTimeout(tick, 80); });
  }

  root.SHMkOptions = { refresh: refresh, ensureHost: ensureHost, activeSlug: activeSlug, _state: state };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
