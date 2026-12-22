/* Project Reports studio — PMEGP / Mudra / MSME DPR estimator + templates & checklists.
   Source: wp/dash-dpr.js. R2: media/site/dash-dpr.vN.js. Draft bankable formats, not an official filing.
   v4: pmegp-dpr sub rebuilt as a 6-tool bankability workbench — snapshot verdict + MoF/cost charts,
   27-industry preset library, DPR builder with machinery table + validations, 5-yr CMA P&L with
   DSCR/BEP/stress, Nayak WC + amortisation (6-month moratorium, subsidy-in-TDR) + WDV schedules,
   eligibility + negative-list checker, 8-page jsPDF DPR, localStorage draft + checklist.
   Verified KVIC/PMEGP facts (Dec 2026): cost ceilings ₹50L manufacturing / ₹20L service; margin money
   subsidy 15% (urban general) / 25% (rural general), +10% special category → 25/35/35/45 upper bands;
   own contribution 10% general / 5% special; subsidy parked in a 3-year TDR and adjusted against the
   loan, with the bank levying interest on the net loan during the lock-in; VIII-pass or EDP training
   required for manufacturing projects above ₹10L / service above ₹5L; EDP 10 days >₹5L, 5 days ≤₹5L,
   not insisted up to ₹2L; cost of land is not admissible; only new units, one unit per beneficiary.
   Depreciation (IT Act WDV): plant & machinery 15%, furniture & fittings 10%, non-residential building 10%.
   Not built by design: React/ECharts/framer-motion port (WP-vanilla + Chart.js 4.4.7), NVIDIA cron
   (extractive-only rule), pdfjs document parsing. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var SCHEMES = {
    'pmegp-dpr': { title: 'PMEGP DPR', kicker: 'KVIC / PMEGP margin-money subsidy workbench', note: 'PMEGP margin money subsidy: 15% urban general, 25% rural general, plus 10% for special category (SC/ST/OBC/women/minority/physically disabled/ex-servicemen/NE/Hill) — so 25% rural special / 35% urban special on manufacturing. Promoter contribution 10% (general) / 5% (special). Maximum project cost: ₹50 lakh manufacturing / ₹20 lakh service. The subsidy is parked in a 3-year TDR and adjusted against the loan. Verify current KVIC norms.', tenure: 7, rate: 11 },
    'mudra-dpr': { title: 'Mudra Loan DPR', kicker: 'Shishu · Kishore · Tarun · Tarun Plus business loan report', note: 'Mudra categories: Shishu up to ₹50,000, Kishore ₹50,001–₹5 lakh, Tarun ₹5,00,001–₹10 lakh, Tarun Plus ₹10–20 lakh. Indicative ceiling only; final sanction depends on the lender.', tenure: 5, rate: 11 },
    'msme-others': { title: 'MSME & Others', kicker: 'General MSME · Stand-Up India · CMEGP bankable report', note: 'Stand-Up India term loan ₹10 lakh–₹1 crore for SC/ST/women entrepreneurs. CMEGP and general MSME terms vary by state and lender. Verify eligibility with the bank or state nodal agency.', tenure: 7, rate: 11 },
  };
  var CHECKLISTS = {
    'DPR outline': ['Executive summary and promoter profile', 'Product / service and market demand', 'Project cost and means of finance', 'Projected P&L, balance sheet and cash flow (3–5 years)', 'DSCR, break-even and sensitivity notes', 'Loan request, repayment schedule and security'],
    'CMA data sheet': ['Operating statement (3 years)', 'Balance sheet and fund flow', 'MPBF assessment (Tandon / Nayak)', 'Ratio analysis and DSCR', 'Sensitivity and break-even'],
    'Bank documents': ['PAN, Aadhaar and KYC of promoter(s)', 'Udyam registration / business licences', 'GST registration and returns', 'ITR and financial statements (2–3 years)', 'Bank statements (6–12 months)', 'Quotations for machinery and civil work', 'Proof of promoter contribution', 'Caste / special category certificate if claiming subsidy'],
    'Scheme forms': ['Scheme application (KVIC / Mudra / Stand-Up portal)', 'DPR / project report', 'Promoter contribution proof', 'Quotations and layout plan', 'Statutory approvals / NOCs'],
  };
  var FAQ_QA = [
    { q: 'What is the PMEGP margin money subsidy and how is it calculated?', a: 'The margin money subsidy is a percentage of the total project cost: 15% for urban general-category promoters, 25% for rural general-category promoters, and 10% more for special categories (SC/ST/OBC, women, minority, physically disabled, ex-servicemen, NER/hill areas) — 25% urban special and 35% rural special. It is not a cash payout: the bank parks it in a 3-year term deposit receipt (TDR) and adjusts it against your loan principal after the lock-in.' },
    { q: 'What is the maximum project cost under PMEGP?', a: '₹50 lakh for manufacturing/production units and ₹20 lakh for service/business units. Cost of land is not admissible in the project cost (only lease/rent arrangements qualify, as per current KVIC norms). Own contribution is 10% of project cost for the general category and 5% for special categories.' },
    { q: 'How does the 3-year subsidy TDR reduce my interest cost?', a: 'During the 3-year lock-in the bank charges interest only on the net loan (sanction minus the TDR balance), not on the full loan. This workbench models that: monthly interest is levied on loan-minus-subsidy for the first 36 months, then the TDR amount is adjusted against the outstanding principal, cutting both interest outgo and tenure pressure. On a ₹10 lakh project at 11% with a 25% subsidy, the saving over 3 years is roughly ₹82,000 of interest.' },
    { q: 'Who is eligible for PMEGP and what about education or EDP training?', a: 'Any individual above 18 years; only new units are eligible and a beneficiary can set up only one unit. For manufacturing projects above ₹10 lakh or service projects above ₹5 lakh, the promoter must be at least VIII-pass or have undergone EDP (entrepreneurship development programme) training. EDP is 10 days for projects above ₹5 lakh and 5 days up to ₹5 lakh, and is not insisted upon for projects up to ₹2 lakh.' },
    { q: 'Do I need collateral, and how is working capital assessed?', a: 'Loans up to ₹10 lakh are collateral-free as per RBI circular; above that, banks typically route the term loan through CGTMSE cover (indicative limit ₹2 crore — confirm the current ceiling). Working capital for new units is commonly assessed on the Nayak Committee formula: 25% of the projected annual turnover, of which the bank finances 20% as a cash-credit limit and the promoter brings 5% as margin.' },
  ];
  var NEGATIVE = [
    { t: 'Cattle grazing', r: 'Expressly listed in the PMEGP negative list of activities.' },
    { t: 'Sale of country liquor / wine shop', r: 'Intoxicant sale is not permitted under the scheme.' },
    { t: 'Sale of lottery tickets', r: 'Pure sale activity with no value addition.' },
    { t: 'Polythene carry bags below the prescribed thickness', r: 'Banned under the Plastic Waste Management Rules; KVIC lists polythene bags in the negative list — confirm the current micron threshold with KVIC before applying.' },
    { t: 'Pure trading / buying & selling without processing', r: 'PMEGP funds manufacturing and service activities with value addition, not trade.' },
    { t: 'Re-bagging / repacking without processing', r: 'No value addition; treated as a trading activity.' },
    { t: 'Existing unit / already availed another government subsidy', r: 'Only new units are eligible; a beneficiary who has already availed PMEGP or a similar government subsidy cannot apply again.' },
  ];
  /* 27 presets. s: sector key (food, mfg, service, textile). svc: true = service class (₹20L ceiling).
     m: machinery/equipment rows [label, ₹]. b: building/shed ₹. f: furniture/fittings ₹.
     w: working-capital margin ₹. t: year-1 turnover ₹. g: gross margin %. o: opex % of turnover. */
  var INDUSTRIES = [
    { n: 'Paper plate & dona making', s: 'food', svc: false, d: 'Areca/paper plates and donas for functions and caterers.', m: [['Hydraulic paper plate machine', 185000], ['Spare die set', 15000], ['Sealing/embossing unit', 8000]], b: 200000, f: 20000, w: 60000, t: 900000, g: 28, o: 8 },
    { n: 'Mini flour mill (atta/chakki)', s: 'food', svc: false, d: 'Whole-wheat atta and besan milling with retail packing.', m: [['Flour mill 5 hp with accessories', 65000], ['Grading/cleaning machine', 18000], ['Platform weighing scale', 8000]], b: 250000, f: 15000, w: 80000, t: 1200000, g: 14, o: 7 },
    { n: 'Bakery unit', s: 'food', svc: false, d: 'Bread, buns, cookies and cakes for local retailers.', m: [['Electric deck oven', 90000], ['Planetary mixer', 55000], ['Proofer cabinet', 35000], ['Trays, moulds & tools', 20000]], b: 350000, f: 25000, w: 120000, t: 1800000, g: 35, o: 10 },
    { n: 'Pickle, papad & murabba making', s: 'food', svc: false, d: 'Traditional preserves with FSSAI-licensed packing.', m: [['Wet grinder', 25000], ['Sealing machine', 12000], ['Weighing scale & vessels', 21000]], b: 250000, f: 20000, w: 90000, t: 1300000, g: 32, o: 10 },
    { n: 'Spice grinding & packing', s: 'food', svc: false, d: 'Chilli/turmeric/coriander powder in retail packs.', m: [['Pulverizer (spice mill)', 85000], ['Pneumatic packing machine', 95000], ['Weighing scale', 10000]], b: 300000, f: 20000, w: 110000, t: 1600000, g: 22, o: 9 },
    { n: 'Mini oil mill (expeller)', s: 'food', svc: false, d: 'Groundnut/sesame/mustard oil by ghani or expeller.', m: [['Oil expeller 6 hp', 165000], ['Oil filter press', 45000], ['Boiler & accessories', 30000]], b: 350000, f: 15000, w: 150000, t: 2000000, g: 15, o: 7 },
    { n: 'Dairy products (paneer/khoa/lassi)', s: 'food', svc: false, d: 'Milk products for kirana, hotels and sweet shops.', m: [['Double-jacket milk boiler', 45000], ['Paneer press & hoops', 20000], ['Deep freezer', 55000], ['Milk cans & crates', 25000]], b: 300000, f: 20000, w: 150000, t: 1700000, g: 25, o: 10 },
    { n: 'Fruit juice & squash bottling', s: 'food', svc: false, d: 'Seasonal fruit squash, juice and RTS beverages.', m: [['Fruit juice extractor', 45000], ['Bottle washing unit', 15000], ['Crown corking machine', 8000], ['Sealing & labelling unit', 20000]], b: 350000, f: 20000, w: 120000, t: 1500000, g: 30, o: 10 },
    { n: 'Mushroom cultivation unit', s: 'food', svc: false, d: 'Oyster/button mushroom growing room with spawn.', m: [['Humidifier & controller', 20000], ['Growing racks & structure', 80000], ['Steam boiler (spawn room)', 25000]], b: 250000, f: 10000, w: 70000, t: 800000, g: 40, o: 12 },
    { n: 'Broiler poultry farm (2,000 birds)', s: 'food', svc: false, d: 'Batch-wise broiler rearing for local traders.', m: [['Feeders & drinkers (set)', 30000], ['Brooder/chick guards', 15000], ['Feed grinder & mixer', 25000]], b: 350000, f: 10000, w: 100000, t: 1100000, g: 20, o: 9 },
    { n: 'Vermicompost unit', s: 'food', svc: false, d: 'Organic manure from farm-waste beds for nurseries.', m: [['Waste shredder', 25000], ['Rotary sieving machine', 35000], ['Hand tools & wheelbarrows', 5000]], b: 100000, f: 5000, w: 40000, t: 500000, g: 45, o: 10 },
    { n: 'Agarbatti manufacturing', s: 'mfg', svc: false, d: 'Machine-rolled incense sticks with fragrances.', m: [['Automatic agarbatti machine', 220000], ['Powder mixing unit', 35000], ['Drying rack & dryer', 20000]], b: 250000, f: 15000, w: 90000, t: 1400000, g: 26, o: 10 },
    { n: 'Fabrication & welding unit', s: 'mfg', svc: false, d: 'Grills, gates, shutters and structural jobs.', m: [['Arc welding set', 35000], ['Angle/pillar cutting machine', 22000], ['Bench drill', 12000], ['Grinder & hand tools', 8000]], b: 300000, f: 15000, w: 120000, t: 1500000, g: 28, o: 10 },
    { n: 'Wire nails & binding wire', s: 'mfg', svc: false, d: 'Hardware nails and binding wire coils.', m: [['Wire nail making machine', 95000], ['Wire drawing machine', 120000], ['Polishing drum', 15000]], b: 300000, f: 10000, w: 130000, t: 1900000, g: 16, o: 7 },
    { n: 'Corrugated box making', s: 'mfg', svc: false, d: 'Packaging cartons for local FMCG and agri trade.', m: [['Corrugation machine', 280000], ['Board cutting & creasing', 65000], ['Box stitching machine', 35000]], b: 350000, f: 15000, w: 150000, t: 2200000, g: 18, o: 8 },
    { n: 'Readymade garments stitching', s: 'textile', svc: false, d: 'School uniforms, blouses and ladies' + "'" + ' tailoring job-work.', m: [['Lockstitch machines (6)', 108000], ['Overlock machine (2)', 25000], ['Cutting table & shears', 15000], ['Button/knot machine', 8000]], b: 250000, f: 20000, w: 130000, t: 1600000, g: 27, o: 10 },
    { n: 'Hosiery & knitting unit', s: 'textile', svc: false, d: 'Knitted fabric and innerwear blanks.', m: [['Circular knitting machines (2)', 170000], ['Linking & overedging', 30000], ['Fabric inspection table', 12000]], b: 250000, f: 15000, w: 120000, t: 1500000, g: 24, o: 9 },
    { n: 'Jute bag making', s: 'textile', svc: false, d: 'Eco shopping/jute carry bags for exporters & retail.', m: [['Jute bag sewing machine', 45000], ['Cutting machine', 25000], ['Block printing unit', 55000]], b: 250000, f: 15000, w: 100000, t: 1200000, g: 26, o: 10 },
    { n: 'Leather footwear unit', s: 'mfg', svc: false, d: 'Gents/ladies leather chappals and shoes.', m: [['Sole attaching machine', 65000], ['Upper stitching machine', 35000], ['Hydraulic cutting press', 30000], ['Finishing & polishing', 20000]], b: 250000, f: 20000, w: 110000, t: 1300000, g: 28, o: 11 },
    { n: 'Bamboo & cane products', s: 'textile', svc: false, d: 'Baskets, furniture and handicraft items.', m: [['Bamboo splitter & slicer', 15000], ['Polishing machine', 12000], ['Lamination press', 40000]], b: 200000, f: 10000, w: 70000, t: 900000, g: 32, o: 11 },
    { n: 'Detergent & phenyl making', s: 'mfg', svc: false, d: 'Detergent powder, liquid soap and phenyl.', m: [['Mixing/making tank', 45000], ['Filling & packing machine', 55000], ['Pouch sealer', 12000]], b: 250000, f: 15000, w: 100000, t: 1400000, g: 30, o: 10 },
    { n: 'Candle making unit', s: 'mfg', svc: false, d: 'Decorative and utility candles for retail.', m: [['Wax melting tank', 20000], ['Mould sets (assorted)', 15000], ['Wick winding machine', 8000]], b: 150000, f: 10000, w: 40000, t: 500000, g: 35, o: 10 },
    { n: 'Beauty parlour & grooming academy', s: 'service', svc: true, d: 'Salon services with short-term beauty training batches.', m: [['Facial beds & steamer', 60000], ['Hair styling & dryers', 40000], ['Academy training kit', 25000]], b: 0, f: 50000, w: 50000, t: 700000, g: 55, o: 12 },
    { n: 'Mobile repair & service centre', s: 'service', svc: true, d: 'Handset repair, screen work and accessories.', m: [['Soldering/tool stations', 35000], ['BGA rework station', 25000], ['Testing & multimeters', 15000]], b: 0, f: 30000, w: 40000, t: 700000, g: 45, o: 10 },
    { n: 'Computer, DTP & photocopy centre', s: 'service', svc: true, d: 'DTP job-work, printing, scanning and lamination.', m: [['Computers (2)', 70000], ['Photocopier (multifunction)', 65000], ['Laser printer & scanner', 20000]], b: 0, f: 30000, w: 40000, t: 800000, g: 42, o: 10 },
    { n: 'Two-wheeler servicing garage', s: 'service', svc: true, d: 'Periodic service, tyre and battery work.', m: [['Two-wheeler lift/ramp', 55000], ['Pneumatic tool kit', 25000], ['OBD scanner', 30000], ['Air compressor', 20000]], b: 200000, f: 20000, w: 60000, t: 900000, g: 38, o: 10 },
    { n: 'Clinical lab sample-collection centre', s: 'service', svc: true, d: 'Phlebotomy collection with basic semi-auto testing.', m: [['Semi-auto biochemistry analyser', 120000], ['Centrifuge', 25000], ['Microscope', 20000]], b: 150000, f: 40000, w: 60000, t: 900000, g: 48, o: 11 },
  ];
  var SECTORS = [['all', 'All sectors'], ['food', 'Food & agro'], ['mfg', 'Manufacturing'], ['textile', 'Textile & crafts'], ['service', 'Services']];
  var PALETTE = ['#6366f1', '#14b8a6', '#f59e0b', '#f43f5e', '#8b5cf6', '#0ea5e9'];
  var DRAFT_KEY = 'sh-dpr-pmegp-draft-v4', CK_KEY = 'sh-dpr-pmegp-ck-v4';

  function mount(el, ctx) {
    var C = root.SHCore, E = root.SHEmiEngine; var esc = C.esc;
    var active = 'pmegp-dpr';
    var charts = {}, tool = 'snapshot', sector = 'all', presetQ = '';
    var state = null;
    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Project Reports</p><h2 class="ab-title" id="prTitle">PMEGP DPR</h2><p class="ab-sub" id="prSub">KVIC / PMEGP margin-money subsidy report.</p></div><span class="ab-badge ab-badge-amber">Draft estimator · verify with bank / KVIC</span></div><div id="prBody"></div>';
    var $ = function (s) { return el.querySelector(s); };
    function money(n) { return isFinite(n) ? '₹' + Math.round(n).toLocaleString('en-IN') : '—'; }
    function moneyP(n) { return isFinite(n) ? 'Rs ' + Math.round(n).toLocaleString('en-IN') : '—'; }
    function themeColors() {
      var cs = getComputedStyle(el);
      function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; }
      return { text: v('--ab-text', '#111827'), muted: v('--ab-muted', '#64748B'), grid: v('--ab-border', '#E2E8F0'), indigo: v('--ab-indigo', '#4F46E5'), amber: v('--ab-amber', '#D97706'), teal: v('--ab-teal', '#0D9488'), rose: v('--ab-rose', '#E11D48') };
    }
    function killChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }
    function killAll() { Object.keys(charts).forEach(killChart); }
    function defaultState() {
      return { unit: 'Proposed enterprise', promoter: 'Applicant name', area: 'urban', cat: 'general', kind: 'manufacturing',
        mach: [['Plant & machinery (main equipment)', 1800000]], building: 300000, furniture: 100000, preop: 80000, wc: 250000,
        turnover: 2200000, gm: 26, opex: 9, rate: 11, tenure: 7, morat: true, growth: 8 };
    }
    function saveDraft() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch (e) {} }
    function loadDraft() {
      if (state) return;
      try { var raw = localStorage.getItem(DRAFT_KEY); state = raw ? JSON.parse(raw) : null; } catch (e) { state = null; }
      if (!state || typeof state !== 'object' || !Array.isArray(state.mach) || !state.mach.length) state = defaultState();
    }
    function loadCk() { try { return JSON.parse(localStorage.getItem(CK_KEY) || '{}'); } catch (e) { return {}; } }
    function saveCk(o) { try { localStorage.setItem(CK_KEY, JSON.stringify(o)); } catch (e) {} }

    /* ---------- shared model ---------- */
    function machSum() { return state.mach.reduce(function (a, r) { return a + Math.max(0, C.num(r[1])); }, 0); }
    function subsidyPct() { return (state.area === 'rural' ? 25 : 15) + (state.cat === 'special' ? 10 : 0); }
    function ownPct() { return state.cat === 'special' ? 5 : 10; }
    function ceiling() { return state.kind === 'service' ? 2000000 : 5000000; }
    function model() {
      var b = Math.max(0, C.num(state.building)), f = Math.max(0, C.num(state.furniture)), pre = Math.max(0, C.num(state.preop));
      var pm = machSum(), wc = Math.max(0, C.num(state.wc));
      var fixed = pm + b + f, total = fixed + pre + wc;
      var sp = subsidyPct(), op = ownPct();
      var subsidy = total * sp / 100, own = total * op / 100;
      var tl = Math.max(0, total - own - subsidy);
      var rate = Math.max(0.5, C.num(state.rate)), yrs = Math.max(1, Math.round(C.num(state.tenure)));
      var emi = E.emi(tl, rate, yrs * 12);
      var turn = Math.max(0, C.num(state.turnover)), g = C.num(state.gm), opexPct = C.num(state.opex), growth = C.num(state.growth);
      var ccLimit = turn * 0.2, nayakWc = turn * 0.25, nayakMargin = turn * 0.05;
      var am = amortise(tl, rate, yrs, emi, subsidy, state.morat);
      var pl = projections(total, fixed, b, f, pm, pre, wc, subsidy, own, tl, rate, yrs, turn, g, opexPct, growth, ccLimit, am);
      return { pm: pm, b: b, f: f, pre: pre, wc: wc, fixed: fixed, total: total, sp: sp, op: op, subsidy: subsidy, own: own, tl: tl,
        emi: emi, rate: rate, yrs: yrs, turn: turn, ccLimit: ccLimit, nayakWc: nayakWc, nayakMargin: nayakMargin, am: am, pl: pl };
    }
    /* Monthly amortisation with optional 6-month moratorium and subsidy-in-TDR:
       interest is levied on (balance − TDR) for months 1–36; at month 36 the TDR is adjusted against principal. */
    function amortise(loan, rate, yrs, emi, subsidy, morat) {
      var r = rate / 1200, mths = yrs * 12, bal = loan, rows = [];
      var emiEff = emi, m0 = 1;
      if (state.morat && mths > 6) { emiEff = E.emi(loan, rate, mths - 6); m0 = 7; }
      var y = 0, totalInt = 0, tNoTdr = 0;
      for (var m = 1; m <= mths; m++) {
        var net = (subsidy > 0 && m <= 36) ? Math.max(0, bal - subsidy) : bal;
        var i = bal * r;
        var iNet = net * r;
        var saved = i - iNet;
        var pay = m < m0 ? iNet : emiEff;
        var pr = Math.min(bal, Math.max(0, pay - iNet));
        var balAfterAdj = bal - pr;
        if (m === 36 && subsidy > 0) balAfterAdj = Math.max(0, balAfterAdj - subsidy);
        var rec = null;
        if (!rows.length || rows[rows.length - 1].yr !== Math.ceil(m / 12)) {
          rec = { yr: Math.ceil(m / 12), open: bal, int: 0, intNet: 0, pr: 0 };
          rows.push(rec);
        }
        rec = rows[rows.length - 1];
        rec.int += i; rec.intNet += iNet; rec.pr += pr;
        totalInt += iNet; tNoTdr += i;
        bal = balAfterAdj;
        if (bal <= 0.5) {
          rec.pr += bal; bal = 0;
          break;
        }
      }
      // sanity: leftover balance (rounding) added to last year
      if (bal > 0.5 && rows.length) { rows[rows.length - 1].pr += bal; rows[rows.length - 1].int += 0; }
      return { rows: rows, emiEff: emiEff, totalInt: totalInt, tNoTdr: tNoTdr, saved: tNoTdr - totalInt };
    }
    /* 5-year projections: turnover growth, WDV dep (15/10/10), TDR-adjusted TL interest + Nayak CC interest. */
    function projections(total, fixed, b, f, pm, pre, wc, subsidy, own, tl, rate, yrs, turn, g, opexPct, growth, ccLimit, am) {
      var blocks = [{ n: 'Plant & machinery', o: pm, r: 15 }, { n: 'Building', o: b, r: 10 }, { n: 'Furniture & fittings', o: f, r: 10 }];
      var dep = blocks.map(function (x) { return { n: x.n, o: x.o, r: x.r, rows: [] }; });
      var wdv = blocks.map(function (x) { return { n: x.n, r: x.r, rows: [] }; });
      var out = [], cash = [], cum = 0;
      for (var t = 1; t <= 5; t++) {
        var turnT = turn * Math.pow(1 + g / 100, t - 1);
        var gp = turnT * g / 100;
        var opex = turnT * opexPct / 100;
        var totDep = 0;
        dep.forEach(function (blk) {
          var open = blk.o;
          var d = open * blk.r / 100;
          blk.o = open - d; totDep += d;
          wdv[dep.indexOf(blk)].rows.push({ yr: t, open: open, dep: d, close: open - d });
        });
        var intTl = am.rows[Math.min(t - 1, am.rows.length - 1)] ? am.rows[Math.min(t - 1, am.rows.length - 1)].intNet : 0;
        var intCc = (turnT * 0.2) * rate / 100;
        var pbt = gp - opex - totDep - intTl - intCc;
        var emi = am.emiEff * 12;
        var emiY = (state.morat && t === 1) ? am.emiEff * 6 : emi;
        var dscr = (pbt + totDep + intTl) / (emiY + intTl);
        var surplus = pbt + totDep;
        var bep = gp > 0 ? (opex + totDep + intTl + intCc) / gp * 100 : 0;
        cum += surplus - emiY;
        out.push({ yr: t, turn: turnT, gp: gp, opex: opex, dep: totDep, intTl: intTl, intCc: intCc, pbt: pbt, dscr: dscr, surplus: surplus, emi: emiY, bep: bep });
        cash.push({ yr: t, in: surplus, out: emiY, close: cum });
      }
      var avgDscr = out.reduce(function (a, x) { return a + x.dscr; }, 0) / out.length;
      var minDscr = out.reduce(function (a, x) { return Math.min(a, x.dscr); }, Infinity);
      var bep1 = out[0].bep;
      return { out: out, cash: cash, wdv: wdv, avgDscr: avgDscr, minDscr: minDscr, bep1: bep1, depBlocks: blocks };
    }

    /* ---------- sub routing ---------- */
    var TOOL_PILLS = [['snapshot', 'Snapshot'], ['presets', 'Industry presets'], ['builder', 'DPR builder'], ['projections', '5-yr projections'], ['schedules', 'Loan schedules'], ['eligibility', 'Eligibility & list']];
    function renderSub(sub) {
      active = sub;
      var titles = { 'pmegp-dpr': ['PMEGP DPR', 'Bankability workbench for KVIC / PMEGP margin-money subsidy projects.'], 'mudra-dpr': ['Mudra Loan DPR', 'Shishu, Kishore, Tarun and Tarun Plus business loan project reports.'], 'msme-others': ['MSME & Others', 'General MSME, Stand-Up India and CMEGP bankable project reports.'], 'templates-checklists': ['Templates & Checklists', 'Ready-to-download formats and bank document checklists.'] };
      $('#prTitle').textContent = titles[sub][0]; $('#prSub').textContent = titles[sub][1];
      killAll();
      if (sub === 'pmegp-dpr') renderWorkbench(); else if (sub === 'templates-checklists') renderTemplates(); else renderGenerator(sub);
    }
    function renderWorkbench() {
      loadDraft();
      $('#prBody').innerHTML =
        '<div class="ab-card" style="padding:12px 16px"><div class="ab-between" style="flex-wrap:wrap;gap:8px"><span class="ab-badge ab-badge-amber" style="white-space:normal;max-width:100%">🔒 100% Browser-Computed • Bank-Ready PMEGP DPR • Auto-Saved Locally</span><span class="ab-small ab-muted">Subsidy ' + subsidyPct() + '% · own contribution ' + ownPct() + '% · ceiling ' + (state.kind === 'service' ? '₹20L service' : '₹50L manufacturing') + '</span></div>' +
        '<div class="ab-pill-row" style="margin-top:10px">' + TOOL_PILLS.map(function (p) { return '<button type="button" class="ab-pill" data-pmtool="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
        '<div id="pmBody"></div>' +
        '<div class="ab-row" style="margin-top:14px"><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" id="pmPdf">Download 8-page DPR (PDF)</button><button class="ab-btn ab-btn-sm" type="button" id="pmReset">Reset draft</button></div>' +
        '<p class="ab-disclaimer">' + esc(SCHEMES['pmegp-dpr'].note) + ' All figures are browser-computed drafts for discussion with your bank and the KVIC/DIC office — not an official sanction or filing.</p>' +
        '<script type="application/ld+json" id="pmLd">' + JSON.stringify(ldJson()) + '</' + 'script>';
      markPills(); renderTool();
    }
    function ldJson() {
      return { '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebApplication', name: 'SaralHelp PMEGP DPR & Bankability Workbench', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Browser-computed PMEGP project report: margin-money subsidy (15/25/35%), means of finance, 5-year CMA projections, DSCR, break-even, amortisation with subsidy TDR and eligibility checks.' },
        { '@type': 'HowTo', name: 'Prepare a bankable PMEGP DPR', step: TOOL_PILLS.map(function (p, i) { return { '@type': 'HowToStep', position: i + 1, name: p[1], text: 'Use the ' + p[1] + ' tool in the workbench to complete this step of the DPR.' }; }) },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ] };
    }
    function markPills() {
      el.querySelectorAll('[data-pmtool]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-pmtool') === tool); });
    }
    function renderTool() {
      if (tool === 'snapshot') renderSnapshot(); else if (tool === 'presets') renderPresets(); else if (tool === 'builder') renderBuilder(); else if (tool === 'projections') renderProjections(); else if (tool === 'schedules') renderSchedules(); else renderEligibility();
    }

    /* ---------- tool 1: snapshot ---------- */
    function renderSnapshot() {
      var m = model();
      var over = m.total > ceiling();
      var dscrV = m.pl.avgDscr;
      var verdict = !over && dscrV >= 2 ? 'Bankable on these numbers: project within the ' + (state.kind === 'service' ? '₹20 lakh service' : '₹50 lakh manufacturing') + ' ceiling and DSCR ' + dscrV.toFixed(2) + ' clears the usual 1.5–2 bank norm.'
        : dscrV >= 1.5 ? 'Adequate cover: DSCR ' + dscrV.toFixed(2) + ' meets the common norm, but keep the ceiling and promoter margin clean before filing.'
        : dscrV >= 1 ? 'Tight: DSCR ' + dscrV.toFixed(2) + ' only just covers debt service — banks prefer 1.5+. Improve margins or reduce the loan.'
        : 'Not bankable yet: average DSCR ' + dscrV.toFixed(2) + ' is below 1 — the projection does not service the EMI.';
      $('#pmBody').innerHTML = '<div class="ab-verdict ' + (dscrV >= 1.5 && !over ? '' : ' is-neg') + '">' + esc(verdict) + '</div>' +
        '<div class="ab-kpis ab-mt">' +
        kpi('Project cost', m.total, 'Fixed ₹' + inL(m.fixed) + ' + pre-op ₹' + inL(m.pre) + ' + WC margin ₹' + inL(m.wc), 'indigo') +
        kpi('Margin money subsidy (' + m.sp + '%)', m.subsidy, '3-yr TDR · bank charges interest on loan minus TDR', 'teal') +
        kpi('Term loan', m.tl, 'Own contribution ' + m.op + '% = ' + money(m.own), 'amber') +
        kpi('EMI (monthly)', m.am.emiEff, (state.morat ? 'After 6-month moratorium · ' : '') + state.tenure + ' yrs @ ' + state.rate + '%', 'rose') + '</div>' +
        '<div class="ab-grid-2 ab-mt">' +
        '<div class="ab-card"><h3 class="ab-card-title">Cost of project</h3><div class="ab-chart-box ab-mt"><canvas id="pmCost"></canvas></div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Means of finance</h3><div class="ab-chart-box ab-mt"><canvas id="pmMof"></canvas></div></div></div>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Bankability check</th><th class="ab-right">Status</th></tr></thead><tbody>' +
        row('Project cost vs ' + money(ceiling()) + ' ' + state.kind + ' ceiling', over ? 'Exceeds ceiling — restructure' : 'Within ceiling', over) +
        row('Average DSCR (5-yr)', m.pl.avgDscr.toFixed(2) + ' (norm ≥ 1.5)', m.pl.avgDscr < 1.5) +
        row('Break-even (year 1)', m.pl.bep1.toFixed(1) + '% of gross profit', m.pl.bep1 > 90) +
        row('WC margin vs Nayak 5% of turnover', money(m.wc) + ' vs ' + money(m.nayakMargin), m.wc < m.nayakMargin) +
        row('Land cost in project cost', 'Excluded — not admissible under PMEGP (lease/rent only)', false) +
        '</tbody></table></div>';
      drawCostChart(m); drawMofChart(m);
    }
    function kpi(k, v, sub, acc) { return '<div class="ab-kpi" data-accent="' + acc + '"><div class="ab-kpi-k">' + esc(k) + '</div><div class="ab-kpi-v">' + money(v) + '</div><div class="ab-kpi-sub">' + esc(sub) + '</div></div>'; }
    function row(label, val, bad) { return '<tr><td>' + esc(label) + '</td><td class="ab-right" style="color:' + (bad ? 'var(--ab-rose,#e11d48)' : 'var(--ab-teal,#0d9488)') + '">' + esc(val) + '</td></tr>'; }
    function inL(n) { return n >= 100000 ? (n / 100000).toFixed(1).replace(/\.0$/, '') + 'L' : Math.round(n).toLocaleString('en-IN'); }
    function drawCostChart(m) {
      var cv = document.getElementById('pmCost'); if (!root.Chart || !cv) return;
      killChart('cost'); var col = themeColors();
      charts.cost = new root.Chart(cv, { type: 'doughnut', data: { labels: ['Plant & machinery', 'Building', 'Furniture', 'Pre-operative', 'WC margin'], datasets: [{ data: [m.pm, m.b, m.f, m.pre, m.wc], backgroundColor: PALETTE, borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + money(c.raw); } } } } } });
    }
    function drawMofChart(m) {
      var cv = document.getElementById('pmMof'); if (!root.Chart || !cv) return;
      killChart('mof'); var col = themeColors();
      charts.mof = new root.Chart(cv, { type: 'bar', data: { labels: ['Project cost'], datasets: [
        { label: 'Own contribution ' + m.op + '%', data: [m.own], backgroundColor: col.indigo },
        { label: 'Subsidy ' + m.sp + '% (TDR)', data: [m.subsidy], backgroundColor: col.teal },
        { label: 'Term loan', data: [m.tl], backgroundColor: col.amber }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
        scales: { x: { stacked: true, ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } }, y: { stacked: true, display: false } } } });
    }

    /* ---------- tool 2: presets ---------- */
    function renderPresets() {
      $('#pmBody').innerHTML = '<div class="ab-card"><div class="ab-between" style="flex-wrap:wrap;gap:10px"><div class="ab-pill-row">' + SECTORS.map(function (s) { return '<button type="button" class="ab-pill" data-pmsector="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
        '<input class="ab-input" style="max-width:260px" type="search" id="pmPresetQ" placeholder="Search 27 presets…" value="' + esc(presetQ) + '" aria-label="Search industry presets"></div>' +
        '<div class="ab-grid-2 ab-mt" id="pmGrid">' + presetGridHtml() + '</div></div>';
      el.querySelectorAll('[data-pmsector]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-pmsector') === sector); });
    }
    function presetGridHtml() {
      var q = presetQ.toLowerCase();
      var list = INDUSTRIES.filter(function (p) { return (sector === 'all' || p.s === sector) && (!q || (p.n + ' ' + p.d).toLowerCase().indexOf(q) >= 0); });
      if (!list.length) return '<p class="ab-small ab-muted" style="margin-top:12px">No preset matches — use the DPR builder with your own equipment quotes.</p>';
      return list.map(function (p) {
        var pm = p.m.reduce(function (a, r) { return a + r[1]; }, 0);
        return '<div class="ab-card" style="box-shadow:none"><div class="ab-between"><h3 class="ab-card-title">' + esc(p.n) + '</h3><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" data-pmuse="' + INDUSTRIES.indexOf(p) + '">Use</button></div>' +
          '<p class="ab-small ab-muted" style="margin:6px 0 0">' + esc(p.d) + '</p>' +
          '<div class="ab-table-wrap" style="margin-top:8px"><table class="ab-table"><tbody>' +
          p.m.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="ab-right">' + money(r[1]) + '</td></tr>'; }).join('') +
          '<tr><td>Building / shed</td><td class="ab-right">' + money(p.b) + '</td></tr><tr><td>WC margin</td><td class="ab-right">' + money(p.w) + '</td></tr>' +
          '<tr><td><strong>Approx. project cost</strong></td><td class="ab-right"><strong>' + money(pm + p.b + p.f + Math.round(pm * 0.04) + p.w) + '</strong></td></tr></tbody></table></div>' +
          '<p class="ab-small ab-muted" style="margin:6px 0 0">Year-1 turnover ₹' + inL(p.t) + ' · gross margin ' + p.g + '% · ' + (p.svc ? 'service (₹20L ceiling)' : 'manufacturing (₹50L ceiling)') + '</p></div>';
      }).join('');
    }
    function updatePresetGrid() { var g = $('#pmGrid'); if (g) g.innerHTML = presetGridHtml(); }
    function usePreset(i) {
      var p = INDUSTRIES[i]; if (!p) return;
      state = { unit: p.n + ' (proposed)', promoter: state.promoter || 'Applicant name', area: state.area || 'urban', cat: state.cat || 'general', kind: p.svc ? 'service' : 'manufacturing',
        mach: p.m.map(function (r) { return [r[0], r[1]]; }), building: p.b, furniture: p.f, preop: Math.round((p.m.reduce(function (a, r) { return a + r[1]; }, 0) + p.b + p.f) * 0.04), wc: p.w,
        turnover: p.t, gm: p.g, opex: p.o, rate: state.rate || 11, tenure: state.tenure || 7, morat: state.morat !== false, growth: state.growth || 8 };
      saveDraft(); tool = 'builder'; renderWorkbenchShellRefresh();
      C.toast('Preset loaded: ' + p.n);
    }
    function renderWorkbenchShellRefresh() {
      // refresh the shell note (subsidy line depends on state) and re-render tool body
      var note = $('#pmBody').previousElementSibling;
      if (note && note.querySelector('.ab-small')) note.querySelector('.ab-small').textContent = 'Subsidy ' + subsidyPct() + '% · own contribution ' + ownPct() + '% · ceiling ' + (state.kind === 'service' ? '₹20L service' : '₹50L manufacturing');
      killAll(); markPills(); renderTool();
    }

    /* ---------- tool 3: DPR builder ---------- */
    function renderBuilder() {
      $('#pmBody').innerHTML =
        '<div class="ab-card"><h3 class="ab-card-title">Promoter &amp; scheme</h3><div class="ab-tool-grid" style="margin-top:10px">' +
          '<div class="ab-field"><label>Enterprise / unit name</label><input class="ab-input" data-pm="unit" type="text" value="' + esc(state.unit) + '"></div>' +
          '<div class="ab-field"><label>Promoter name</label><input class="ab-input" data-pm="promoter" type="text" value="' + esc(state.promoter) + '"></div>' +
          '<div class="ab-field"><label>Activity class (sets the ceiling)</label><select class="ab-select" data-pm="kind"><option value="manufacturing"' + (state.kind === 'manufacturing' ? ' selected' : '') + '>Manufacturing (₹50L ceiling)</option><option value="service"' + (state.kind === 'service' ? ' selected' : '') + '>Service / business (₹20L ceiling)</option></select></div>' +
          '<div class="ab-field"><label>Location</label><select class="ab-select" data-pm="area"><option value="rural"' + (state.area === 'rural' ? ' selected' : '') + '>Rural (25% general subsidy)</option><option value="urban"' + (state.area === 'urban' ? ' selected' : '') + '>Urban (15% general subsidy)</option></select></div>' +
          '<div class="ab-field"><label>Category</label><select class="ab-select" data-pm="cat"><option value="general"' + (state.cat === 'general' ? ' selected' : '') + '>General (own contribution 10%)</option><option value="special"' + (state.cat === 'special' ? ' selected' : '') + '>Special category (+10% subsidy, own 5%)</option></select></div>' +
        '</div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Cost of project</h3>' +
          '<div class="ab-alert ab-alert-amber" style="margin-top:10px"><span>Cost of land is not admissible in the PMEGP project cost — only lease/rent agreements qualify. Show leased premises separately and keep purchase land out of these figures.</span></div>' +
          '<div class="ab-table-wrap" style="margin-top:10px"><table class="ab-table"><thead><tr><th>Plant, machinery &amp; equipment</th><th style="width:130px" class="ab-right">Amount (₹)</th><th style="width:40px"></th></tr></thead><tbody id="pmMachRows">' + machRows() + '</tbody></table></div>' +
          '<div class="ab-row ab-mt"><button class="ab-btn ab-btn-sm" type="button" id="pmAddRow">+ Add equipment row</button></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
            numField('building', 'Building / shed / civil work (₹)', state.building, 10000) +
            numField('furniture', 'Furniture &amp; fittings (₹)', state.furniture, 5000) +
            numField('preop', 'Preliminary &amp; pre-operative (₹)', state.preop, 5000) +
            numField('wc', 'Working-capital margin (₹)', state.wc, 10000) +
          '</div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Operating &amp; loan assumptions</h3><div class="ab-tool-grid" style="margin-top:10px">' +
            numField('turnover', 'Projected year-1 turnover (₹)', state.turnover, 50000) +
            numField('growth', 'Turnover growth per year (%)', state.growth, 1) +
            numField('gm', 'Gross margin (% of turnover)', state.gm, 1) +
            numField('opex', 'Operating expenses (% of turnover)', state.opex, 0.5) +
            numField('rate', 'Interest rate (% p.a.)', state.rate, 0.25) +
            numField('tenure', 'Term-loan tenure (years)', state.tenure, 1) +
          '</div>' +
          '<label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13.5px;cursor:pointer"><input type="checkbox" data-pm="morat"' + (state.morat ? ' checked' : '') + '> Take a 6-month interest-only moratorium before EMI starts</label>' +
          '<div id="pmOut" style="margin-top:14px"></div></div>';
      renderBuilderOut();
    }
    function numField(pm, label, v, step) { return '<div class="ab-field"><label>' + label + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" data-pm="' + pm + '" type="number" min="0" step="' + step + '" value="' + esc(String(v)) + '"></div></div>'; }
    function machRows() {
      return state.mach.map(function (r, i) {
        return '<tr><td><input class="ab-input" data-mi="' + i + '" data-mf="0" type="text" value="' + esc(String(r[0])) + '"></td><td><input class="ab-input" data-mi="' + i + '" data-mf="1" type="number" min="0" step="5000" value="' + esc(String(r[1])) + '"></td><td><button class="ab-btn ab-btn-sm" type="button" data-pmdel="' + i + '" aria-label="Remove row">✕</button></td></tr>';
      }).join('');
    }
    function renderBuilderOut() {
      var m = model(), notes = '';
      if (m.total > ceiling()) notes += '<div class="ab-alert ab-alert-rose"><span>Project cost ' + money(m.total) + ' exceeds the ' + money(ceiling()) + ' ' + state.kind + ' ceiling — restructure the cost or change the activity class.</span></div>';
      if (m.wc < m.nayakMargin) notes += '<div class="ab-alert ab-alert-amber"><span>Working-capital margin ' + money(m.wc) + ' is below the Nayak-norm 5% of projected turnover (' + money(m.nayakMargin) + '). Banks assess WC at 25% of turnover — 5% promoter margin + 20% cash credit.</span></div>';
      $('#pmOut').innerHTML = notes + '<div class="ab-table-wrap"><table class="ab-table"><thead><tr><th>Means of finance</th><th class="ab-right">Amount</th></tr></thead><tbody>' +
        '<tr><td>Fixed capital (machinery + building + furniture)</td><td class="ab-right">' + money(m.fixed) + '</td></tr>' +
        '<tr><td>Preliminary &amp; pre-operative</td><td class="ab-right">' + money(m.pre) + '</td></tr>' +
        '<tr><td>Working-capital margin</td><td class="ab-right">' + money(m.wc) + '</td></tr>' +
        '<tr><td><strong>Total project cost</strong></td><td class="ab-right"><strong>' + money(m.total) + '</strong></td></tr>' +
        '<tr><td>Promoter contribution (' + m.op + '%)</td><td class="ab-right">' + money(m.own) + '</td></tr>' +
        '<tr><td>PMEGP margin money subsidy (' + m.sp + '% → 3-yr TDR)</td><td class="ab-right">' + money(m.subsidy) + '</td></tr>' +
        '<tr><td><strong>Term loan requested</strong></td><td class="ab-right"><strong>' + money(m.tl) + '</strong></td></tr>' +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">Check: total = own + subsidy + term loan = ' + money(m.own + m.subsidy + m.tl) + ' ✓</p>';
    }

    /* ---------- tool 4: 5-yr projections ---------- */
    function renderProjections() {
      var m = model(), pl = m.pl;
      function stress(s) { var keep = state.turnover; state.turnover = m.turn * (1 - s / 100); var mm = model(); state.turnover = keep; return mm.pl; }
      var shocks = [0, 10, 20, 30].map(function (s) { var p = stress(s); return { s: s, avg: p.avgDscr, min: p.minDscr }; });
      $('#pmBody').innerHTML = '<div class="ab-kpis">' +
        kpi('Avg DSCR (5-yr)', pl.avgDscr * 1000 / 1000, 'Bank norm ≥ 1.5 · worst year ' + pl.minDscr.toFixed(2), pl.avgDscr >= 1.5 ? 'teal' : 'rose') +
        kpi('Break-even (yr 1)', pl.bep1, '% of gross profit covered by fixed costs', pl.bep1 < 80 ? 'teal' : 'amber') +
        kpi('Year-1 cash surplus', pl.out[0].surplus, 'PBT + depreciation added back', 'indigo') +
        kpi('Year-5 turnover', pl.out[4].turn, 'Growth ' + state.growth + '% p.a. over ₹' + inL(m.turn) + ' base', 'amber') + '</div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Projected P&amp;L (5 years, pre-tax)</h3><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Year</th><th class="ab-right">Turnover</th><th class="ab-right">Gross profit</th><th class="ab-right">Opex</th><th class="ab-right">Dep.</th><th class="ab-right">Int. TL</th><th class="ab-right">Int. CC</th><th class="ab-right">PBT</th><th class="ab-right">Cash surplus</th><th class="ab-right">DSCR</th></tr></thead><tbody>' +
        pl.out.map(function (r) { return '<tr><td>Y' + r.yr + '</td>' + [r.turn, r.gp, r.opex, r.dep, r.intTl, r.intCc, r.pbt, r.surplus].map(function (x) { return '<td class="ab-right">' + money(x) + '</td>'; }).join('') + '<td class="ab-right" style="font-weight:600;color:' + (r.dscr >= 1.5 ? 'var(--ab-teal,#0d9488)' : r.dscr >= 1 ? 'var(--ab-amber,#d97706)' : 'var(--ab-rose,#e11d48)') + '">' + r.dscr.toFixed(2) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">DSCR = (PBT + depreciation + term-loan interest) ÷ (EMI + term-loan interest). Interest on the term loan is net of the 3-year subsidy TDR. Projections are pre-tax; add income-tax and statutory dues if your bank asks for PAT-based DSCR.</p>' +
        '<div class="ab-chart-box ab-mt"><canvas id="pmPl"></canvas></div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Stress test — revenue shock</h3><div class="ab-chart-box ab-mt"><canvas id="pmStress"></canvas></div>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Revenue falls by</th><th class="ab-right">Avg DSCR</th><th class="ab-right">Worst-year DSCR</th><th class="ab-right">Bank norm</th></tr></thead><tbody>' +
        shocks.map(function (x) { return '<tr><td>' + x.s + '%</td><td class="ab-right">' + x.avg.toFixed(2) + '</td><td class="ab-right">' + x.min.toFixed(2) + '</td><td class="ab-right" style="color:' + (x.avg >= 1.5 ? 'var(--ab-teal,#0d9488)' : 'var(--ab-rose,#e11d48)') + '">' + (x.avg >= 1.5 ? 'Pass' : 'Tight / fail') + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>';
      drawPlChart(m, pl); drawStressChart(shocks);
    }
    function drawPlChart(m, pl) {
      var cv = document.getElementById('pmPl'); if (!root.Chart || !cv) return;
      killChart('pl'); var col = themeColors();
      charts.pl = new root.Chart(cv, { type: 'line', data: { labels: pl.out.map(function (r) { return 'Yr ' + r.yr; }), datasets: [
        { label: 'Turnover', data: pl.out.map(function (r) { return Math.round(r.turn); }), borderColor: col.indigo, backgroundColor: 'rgba(99,102,241,.12)', fill: true, tension: .3, pointRadius: 0, borderWidth: 2 },
        { label: 'Cash surplus', data: pl.out.map(function (r) { return Math.round(r.surplus); }), borderColor: col.teal, fill: false, tension: .3, pointRadius: 3, borderWidth: 2 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
        scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } } } } });
    }
    function drawStressChart(shocks) {
      var cv = document.getElementById('pmStress'); if (!root.Chart || !cv) return;
      killChart('stress'); var col = themeColors();
      charts.stress = new root.Chart(cv, { type: 'bar', data: { labels: shocks.map(function (x) { return '−' + x.s + '%'; }), datasets: [
        { label: 'Avg DSCR', data: shocks.map(function (x) { return +x.avg.toFixed(2); }), backgroundColor: shocks.map(function (x) { return x.avg >= 1.5 ? col.teal : x.avg >= 1 ? col.amber : col.rose; }), borderRadius: 4, maxBarThickness: 40 },
        { label: 'Bank norm', data: shocks.map(function () { return 1.5; }), borderColor: col.muted, borderDash: [5, 4], borderWidth: 1, type: 'line', pointRadius: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return 'DSCR ' + c.raw; } } } },
        scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { beginAtZero: true, ticks: { color: col.muted, font: { size: 10 } }, grid: { color: col.grid } } } } });
    }

    /* ---------- tool 5: schedules ---------- */
    function renderSchedules() {
      var m = model(), am = m.am;
      var closing = m.tl, rowsY = [];
      am.rows.forEach(function (r) {
        var adj = (r.yr === 3 && m.subsidy > 0) ? m.subsidy : 0;
        var close = Math.max(0, closing - r.pr - adj);
        rowsY.push({ yr: r.yr, open: closing, int: r.intNet, pr: r.pr, adj: adj, close: close });
        closing = close;
      });
      $('#pmBody').innerHTML =
        '<div class="ab-card"><h3 class="ab-card-title">Working capital — Nayak Committee norm</h3><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Basis (projected annual turnover ' + money(m.turn) + ')</th><th class="ab-right">Amount</th></tr></thead><tbody>' +
        '<tr><td>Working-capital requirement — 25% of turnover</td><td class="ab-right">' + money(m.nayakWc) + '</td></tr>' +
        '<tr><td>Promoter margin — 5% of turnover</td><td class="ab-right">' + money(m.nayakMargin) + '</td></tr>' +
        '<tr><td><strong>Bank cash-credit limit — 20% of turnover</strong></td><td class="ab-right"><strong>' + money(m.ccLimit) + '</strong></td></tr>' +
        '<tr><td>Your DPR working-capital margin (editable in builder)</td><td class="ab-right" style="color:' + (m.wc >= m.nayakMargin ? 'var(--ab-teal,#0d9488)' : 'var(--ab-rose,#e11d48)') + '">' + money(m.wc) + '</td></tr>' +
        '</tbody></table></div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Term-loan amortisation — yearly summary</h3>' +
        '<p class="ab-small ab-muted" style="margin:8px 0 0">Loan ' + money(m.tl) + ' · ' + state.tenure + ' yrs @ ' + state.rate + '% · EMI ' + money(am.emiEff) + (state.morat ? ' (interest-only for the first 6 months)' : '') + '. The margin-money subsidy of ' + money(m.subsidy) + ' sits in a 3-year TDR: the bank charges interest only on the loan balance net of the TDR for 36 months, then adjusts the TDR against the principal.</p>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Year</th><th class="ab-right">Opening</th><th class="ab-right">Interest charged (net)</th><th class="ab-right">Principal repaid</th><th class="ab-right">TDR adjusted</th><th class="ab-right">Closing</th></tr></thead><tbody>' +
        rowsY.map(function (r) { return '<tr><td>Y' + r.yr + '</td><td class="ab-right">' + money(r.open) + '</td><td class="ab-right">' + money(r.int) + '</td><td class="ab-right">' + money(r.pr) + '</td><td class="ab-right">' + (r.adj ? money(r.adj) : '—') + '</td><td class="ab-right">' + money(r.close) + '</td></tr>'; }).join('') +
        '<tr><td><strong>Total</strong></td><td class="ab-right"></td><td class="ab-right"><strong>' + money(am.totalInt) + '</strong></td><td class="ab-right"><strong>' + money(am.rows.reduce(function (a, r) { return a + r.pr; }, 0) + m.subsidy) + '</strong></td><td class="ab-right"><strong>' + money(m.subsidy) + '</strong></td><td class="ab-right"><strong>₹0</strong></td></tr>' +
        '</tbody></table></div><div class="ab-verdict ab-mt">Subsidy-in-TDR saves about ' + money(am.saved) + ' of interest over the 3-year lock-in (total interest ' + money(am.totalInt) + ' vs ' + money(am.tNoTdr) + ' without the TDR benefit).</div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Depreciation schedule (WDV, 5 years)</h3><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Block</th><th class="ab-right">Rate</th><th>Year</th><th class="ab-right">Opening WDV</th><th class="ab-right">Depreciation</th><th class="ab-right">Closing WDV</th></tr></thead><tbody>' +
        m.pl.wdv.map(function (b) { return b.rows.map(function (r, i) { return '<tr><td>' + (i === 0 ? esc(b.n) : '') + '</td><td class="ab-right">' + (i === 0 ? b.r + '%' : '') + '</td><td>Y' + r.yr + '</td><td class="ab-right">' + money(r.open) + '</td><td class="ab-right">' + money(r.dep) + '</td><td class="ab-right">' + money(r.close) + '</td></tr>'; }).join(''); }).join('') +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">Income-tax WDV rates: plant &amp; machinery 15%, furniture &amp; fittings 10%, non-residential building 10%. Confirm block-specific rates (computers 40%, etc.) with your CA.</p></div>';
    }

    /* ---------- tool 6: eligibility & negative list ---------- */
    function renderEligibility() {
      var m = model();
      var needEdu = state.kind === 'manufacturing' ? m.total > 1000000 : m.total > 500000;
      var eduOk = !needEdu || state.edu8 || state.edp;
      var edpDays = m.total > 500000 ? 10 : 5;
      var acts = [['manufacturing', 'Manufacturing unit'], ['service', 'Service / business unit'], ['trading', 'Pure trading / resale'], ['negative', 'Activity on the negative list']];
      $('#pmBody').innerHTML = '<div class="ab-card"><h3 class="ab-card-title">Eligibility checker</h3><div class="ab-tool-grid" style="margin-top:10px">' +
        '<div class="ab-field"><label>Promoter age (years)</label><input class="ab-input" data-pm="age" type="number" min="18" step="1" value="' + esc(state.age || 25) + '"></div>' +
        '<div class="ab-field"><label>Activity type</label><select class="ab-select" data-pm="act">' + acts.map(function (a) { return '<option value="' + a[0] + '"' + (state.act === a[0] ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select></div>' +
        '<div class="ab-field"><label>At least VIII standard passed?</label><select class="ab-select" data-pm="edu8"><option value="no"' + (!state.edu8 ? ' selected' : '') + '>No</option><option value="yes"' + (state.edu8 ? ' selected' : '') + '>Yes</option></select></div>' +
        '<div class="ab-field"><label>EDP training completed?</label><select class="ab-select" data-pm="edp"><option value="no"' + (!state.edp ? ' selected' : '') + '>No</option><option value="yes"' + (state.edp ? ' selected' : '') + '>Yes</option></select></div>' +
        '<div class="ab-field"><label>Already availed PMEGP / similar subsidy?</label><select class="ab-select" data-pm="prior"><option value="no"' + (!state.prior ? ' selected' : '') + '>No</option><option value="yes"' + (state.prior ? ' selected' : '') + '>Yes</option></select></div>' +
        '</div><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Rule</th><th class="ab-right">Status</th></tr></thead><tbody>' +
        row('Age 18 or above', (state.age || 25) >= 18 ? 'Eligible' : 'Below 18 — not eligible', (state.age || 25) < 18) +
        row('New unit only, one unit per beneficiary', state.prior ? 'Already availed — not eligible' : 'Not availed earlier', !!state.prior) +
        row('Activity must be manufacturing or service (not trade / negative list)', state.act === 'manufacturing' || state.act === 'service' ? state.act.charAt(0).toUpperCase() + state.act.slice(1) : state.act === 'trading' ? 'Trading — not eligible' : 'Negative-list activity', !(state.act === 'manufacturing' || state.act === 'service')) +
        row(needEdu ? 'Project above ₹' + inL(state.kind === 'manufacturing' ? 1000000 : 500000) + ': VIII-pass or EDP training required' : 'No education/EDP bar at this project size', eduOk ? 'Met' : 'Incomplete', !eduOk) +
        row('EDP duration for this size: ' + edpDays + ' days (not insisted up to ₹2 lakh project)', state.edp ? 'Completed' : 'To be done at DIC / KVIC centre', false) +
        row('Project cost vs ' + money(ceiling()) + ' ' + state.kind + ' ceiling', m.total > ceiling() ? 'Exceeds ceiling' : 'Within ceiling', m.total > ceiling()) +
        row('Collateral: loans up to ₹10 lakh are collateral-free; CGTMSE cover available above', 'Indicative — confirm with the bank', false) +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">Self-help groups, trusts and co-operative societies are also eligible under separate norms. Verify the current checklist with KVIC / the district DIC before filing.</p></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">PMEGP negative list of activities</h3><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Activity</th><th>Why it is excluded</th></tr></thead><tbody>' +
        NEGATIVE.map(function (x) { return '<tr><td>' + esc(x.t) + '</td><td class="ab-small ab-muted">' + esc(x.r) + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Pre-filing checklist (saved in this browser)</h3><div style="margin-top:10px;line-height:2">' +
        CHECKLISTS['Bank documents'].concat(CHECKLISTS['Scheme forms']).map(function (x) {
          var id = 'ck' + CHECKLISTS['Bank documents'].concat(CHECKLISTS['Scheme forms']).indexOf(x);
          return '<label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" data-pmck="' + esc(x) + '"' + (loadCk()[x] ? ' checked' : '') + '> <span style="font-size:13.5px">' + esc(x) + '</span></label>';
        }).join('') + '</div></div>';
    }

    /* ---------- 8-page DPR PDF ---------- */
    function buildPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var m = model(), pl = m.pl, doc = new J({ unit: 'pt', format: 'a4' }), y = 0;
      function title(t) { doc.addPage(); y = 46; doc.setFontSize(13); doc.text(t, 40, y); y += 10; doc.setDrawColor(200); doc.line(40, y, 555, y); y += 20; doc.setFontSize(10); }
      function ln(t, size) { doc.setFontSize(size || 10); doc.splitTextToSize(String(t), 515).forEach(function (a) { if (y > 790) { doc.addPage(); y = 46; } doc.text(a, 40, y); y += size === 8 ? 11 : 14; }); y += 3; }
      function kv(k, v, bold) { var w = 330; var arr = doc.splitTextToSize(String(k), w); arr.forEach(function (a) { if (y > 790) { doc.addPage(); y = 46; } doc.text(a, 40, y); y += 14; }); var yy = y - 14 * arr.length; doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.text(String(v), 555, yy, { align: 'right' }); doc.setFont('helvetica', 'normal'); }
      function hdr1() { doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text('PMEGP DPR — ' + (state.unit || 'Proposed enterprise'), 40, 90); doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.text('SaralHelp bankability workbench · draft for bank / KVIC discussion', 40, 116); doc.setFontSize(10); var d = new Date(); doc.text('Prepared: ' + d.toLocaleDateString('en-IN') + ' · Promoter: ' + state.promoter + ' · ' + (state.area === 'rural' ? 'Rural' : 'Urban') + ', ' + state.cat + ' category · ' + state.kind + ' activity', 40, 140); doc.text('100% browser-computed · auto-saved locally · not an official filing', 40, 160); y = 180; }
      // p1 cover
      doc.setFontSize(15); doc.text('SaralHelp — PMEGP DPR & Bankability Report', 40, 50); hdr1();
      ln('This draft DPR is computed entirely in your browser from the figures you entered. Subsidy slabs, ceilings and the TDR mechanic follow KVIC PMEGP norms as verified at preparation time; confirm current norms before filing.');
      ln('Key figures', 11);
      kv('Total project cost', moneyP(m.total), true); kv('Own contribution (' + m.op + '%)', moneyP(m.own)); kv('Margin money subsidy (' + m.sp + '%, 3-yr TDR)', moneyP(m.subsidy)); kv('Term loan requested', moneyP(m.tl), true); kv('EMI' + (state.morat ? ' (post 6-month moratorium)' : ''), moneyP(m.am.emiEff)); kv('Average DSCR (5-yr)', m.pl.avgDscr.toFixed(2)); kv('Break-even (yr 1)', m.pl.bep1.toFixed(1) + '%');
      // p2 snapshot + checks
      title('1. Project at a glance & bankability checks');
      kv('Fixed capital (machinery/building/furniture)', moneyP(m.fixed)); kv('Pre-operative & preliminary', moneyP(m.pre)); kv('Working-capital margin', moneyP(m.wc)); kv('Projected year-1 turnover', moneyP(m.turn)); kv('Gross margin / opex', state.gm + '% / ' + state.opex + '% of turnover');
      y += 6; ln('Ceiling: ' + moneyP(ceiling()) + ' ' + state.kind + ' — project cost is ' + (m.total > ceiling() ? 'OVER' : 'within') + ' the ceiling. Land cost is not admissible under PMEGP (lease/rent only).', 9);
      // p3 cost + machinery
      title('2. Cost of the project');
      state.mach.forEach(function (r) { kv(r[0] || 'Equipment', moneyP(Math.max(0, C.num(r[1])))); });
      kv('Building / shed / civil work', moneyP(m.b)); kv('Furniture & fittings', moneyP(m.f)); kv('Preliminary & pre-operative', moneyP(m.pre)); kv('Working-capital margin', moneyP(m.wc)); kv('Total project cost', moneyP(m.total), true);
      // p4 MoF + subsidy
      title('3. Means of finance & margin money subsidy');
      kv('Promoter contribution (' + m.op + '%)', moneyP(m.own)); kv('PMEGP margin money subsidy (' + m.sp + '%)', moneyP(m.subsidy)); kv('Term loan requested', moneyP(m.tl)); kv('Check: own + subsidy + loan', moneyP(m.own + m.subsidy + m.tl));
      y += 6; ln('Subsidy mechanics: the margin money is parked in a 3-year TDR with the lending bank; interest is levied only on the net loan during the lock-in, and the TDR is adjusted against the principal at unlock. Slabs: urban general 15%, rural general 25%, +10% special category.', 9);
      // p5 P&L
      title('4. Projected profit & loss (5 years, pre-tax)');
      pl.out.forEach(function (r) { ln('Year ' + r.yr + ':  turnover ' + moneyP(r.turn) + ' · gross profit ' + moneyP(r.gp) + ' · opex ' + moneyP(r.opex) + ' · depreciation ' + moneyP(r.dep) + ' · interest TL/CC ' + moneyP(r.intTl) + '/' + moneyP(r.intCc) + ' · PBT ' + moneyP(r.pbt) + ' · cash surplus ' + moneyP(r.surplus) + ' · DSCR ' + r.dscr.toFixed(2), 9); });
      // p6 DSCR/BEP/stress
      title('5. DSCR, break-even & stress test');
      kv('Average DSCR (5-yr)', pl.avgDscr.toFixed(2), true); kv('Worst-year DSCR', pl.minDscr.toFixed(2)); kv('Break-even (year 1)', pl.bep1.toFixed(1) + '% of gross profit');
      y += 6; ln('Stress test (average DSCR): no shock ' + (function () { var k = state.turnover; state.turnover = m.turn; var p = model().pl; state.turnover = k; return p.avgDscr.toFixed(2); })() + ' · −10% ' + (function () { var k = state.turnover; state.turnover = m.turn * 0.9; var p = model().pl; state.turnover = k; return p.avgDscr.toFixed(2); })() + ' · −20% ' + (function () { var k = state.turnover; state.turnover = m.turn * 0.8; var p = model().pl; state.turnover = k; return p.avgDscr.toFixed(2); })() + ' · −30% ' + (function () { var k = state.turnover; state.turnover = m.turn * 0.7; var p = model().pl; state.turnover = k; return p.avgDscr.toFixed(2); })(), 9);
      ln('Bank norm: DSCR 1.5–2 typical. Projections are pre-tax; add statutory dues for PAT-based DSCR if the bank requires it.', 9);
      // p7 schedules
      title('6. Amortisation & depreciation schedules');
      kv('Term loan', moneyP(m.tl) + ' @ ' + state.rate + '% for ' + state.tenure + ' yrs'); kv('EMI' + (state.morat ? ' (post moratorium)' : ''), moneyP(m.am.emiEff)); kv('Interest with subsidy TDR / without', moneyP(m.am.totalInt) + ' / ' + moneyP(m.am.tNoTdr)); kv('Interest saved by TDR', moneyP(m.am.saved), true);
      y += 6; ln('Nayak Committee working capital: 25% of projected turnover = ' + moneyP(m.nayakWc) + ' (promoter margin 5% = ' + moneyP(m.nayakMargin) + '; bank cash credit 20% = ' + moneyP(m.ccLimit) + ').', 9);
      pl.wdv.forEach(function (b) { b.rows.forEach(function (r) { kv(b.n + ' · Y' + r.yr + ' (WDV ' + b.r + '%)', moneyP(r.open) + ' → ' + moneyP(r.close)); }); });
      // p8 eligibility + checklist
      title('7. Eligibility summary & documents');
      ln('Activity: ' + state.kind + ' (' + (state.kind === 'manufacturing' ? '₹50 lakh' : '₹20 lakh') + ' ceiling) · location: ' + state.area + ' · category: ' + state.cat + '. VIII-pass/EDP requirement applies to manufacturing above ₹10 lakh and service above ₹5 lakh. One new unit per beneficiary; negative-list activities are excluded (see in-app list).', 9);
      y += 4; ln('Documents to attach', 11);
      CHECKLISTS['Bank documents'].concat(CHECKLISTS['Scheme forms']).forEach(function (x, i) { ln((i + 1) + '. ' + x, 9); });
      y += 8; ln('Disclaimer: draft prepared with the SaralHelp browser tool for discussion with your bank, DIC and KVIC office. It is not a sanction, filing or official project report. Verify all norms, rates and quotations independently.', 8);
      doc.save('pmegp-dpr-' + (state.unit || 'draft').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.pdf');
      C.toast('8-page PMEGP DPR downloaded');
    }

    /* ---------- legacy generator (Mudra / MSME subs) ---------- */
    function renderGenerator(sub) {
      var s = SCHEMES[sub];
      var b = $('#prBody');
      var mudraCats = '<div class="ab-field"><label for="prMudra">Mudra category</label><select class="ab-select" id="prMudra"><option value="shishu">Shishu (up to ₹50,000)</option><option value="kishore" selected>Kishore (₹50,001 – ₹5,00,000)</option><option value="tarun">Tarun (₹5,00,001 – ₹10,00,000)</option><option value="tarunplus">Tarun Plus (₹10,00,000 – ₹20,00,000)</option></select></div>';
      var otherSel = '<div class="ab-field"><label for="prOther">Scheme</label><select class="ab-select" id="prOther"><option value="msme">General MSME term loan</option><option value="standup">Stand-Up India</option><option value="cmegp">CMEGP</option></select></div>';
      b.innerHTML = '<div class="ab-card"><h3 class="ab-card-title">' + esc(s.kicker) + '</h3>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="prName">Promoter name</label><input class="ab-input" id="prName" type="text" value="Applicant name"></div>' +
          '<div class="ab-field"><label for="prUnit">Enterprise / unit name</label><input class="ab-input" id="prUnit" type="text" value="Proposed enterprise"></div>' +
          (sub === 'mudra-dpr' ? mudraCats : otherSel) +
        '</div>' +
        '<h3 class="ab-card-title" style="margin-top:18px">Project cost &amp; returns</h3>' +
        '<div class="ab-tool-grid" style="margin-top:10px">' +
          '<div class="ab-field"><label for="prFixed">Land, building, plant &amp; machinery, furniture (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prFixed" type="number" min="0" step="10000" value="800000"></div></div>' +
          '<div class="ab-field"><label for="prWc">Working capital margin (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prWc" type="number" min="0" step="10000" value="150000"></div></div>' +
          '<div class="ab-field"><label for="prPre">Preliminary &amp; pre-operative expenses (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prPre" type="number" min="0" step="5000" value="50000"></div></div>' +
          '<div class="ab-field"><label for="prTurn">Projected annual turnover (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prTurn" type="number" min="0" step="50000" value="1400000"></div></div>' +
          '<div class="ab-field"><label for="prOpex">Annual operating cost excl. loan EMI (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prOpex" type="number" min="0" step="50000" value="1000000"></div></div>' +
          '<div class="ab-field"><label for="prRate">Indicative interest rate (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="prRate" type="number" min="1" max="25" step="0.25" value="' + s.rate + '"><span class="ab-suffix">%</span></div></div>' +
          '<div class="ab-field"><label for="prYrs">Loan tenure (years)</label><div class="ab-input-group"><input class="ab-input" id="prYrs" type="number" min="1" max="15" step="1" value="' + s.tenure + '"><span class="ab-suffix">yrs</span></div></div>' +
        '</div><div id="prOut" style="margin-top:16px"></div></div>' +
        '<p class="ab-disclaimer">' + esc(s.note) + ' This is an indicative draft for discussion with your banker, not an official sanction or filing.</p>';
      update();
      function update() {
        var fixed = Math.max(0, C.num($('#prFixed').value)), wc = Math.max(0, C.num($('#prWc').value)), pre = Math.max(0, C.num($('#prPre').value));
        var total = fixed + wc + pre, turn = Math.max(0, C.num($('#prTurn').value)), opex = Math.max(0, C.num($('#prOpex').value)), rate = C.num($('#prRate').value), yrs = Math.max(1, Math.round(C.num($('#prYrs').value)));
        var promoterPct, subsidy = 0, promoter = 0, schemeLabel = s.title, subsidyLabel = 'Margin money subsidy', capNote = '';
        if (sub === 'mudra-dpr') {
          promoterPct = 10; promoter = total * promoterPct / 100;
          var mc = $('#prMudra').value; schemeLabel = 'Mudra ' + ({ shishu: 'Shishu', kishore: 'Kishore', tarun: 'Tarun', tarunplus: 'Tarun Plus' }[mc]);
          var lim = { shishu: [0, 50000], kishore: [50001, 500000], tarun: [500001, 1000000], tarunplus: [1000001, 2000000] }[mc];
          if (total < lim[0] || total > lim[1]) capNote = 'Project cost ' + money(total) + ' is outside the ' + schemeLabel + ' band (' + money(lim[0]) + ' – ' + money(lim[1]) + ').';
        } else {
          promoterPct = 15; promoter = total * promoterPct / 100;
          var sc = $('#prOther') ? $('#prOther').value : 'msme';
          schemeLabel = sc === 'standup' ? 'Stand-Up India' : sc === 'cmegp' ? 'CMEGP' : 'General MSME';
          if (sc === 'standup' && (total < 1000000 || total > 100000000)) capNote = 'Stand-Up India term loan is ₹10 lakh – ₹1 crore.';
        }
        var loan = Math.max(0, total - promoter - subsidy);
        var emi = E.emi(loan, rate, yrs * 12), annualDebt = emi * 12, netSurplus = turn - opex, dscr = annualDebt > 0 ? netSurplus / annualDebt : 0;
        var dscrOk = dscr >= 1.5;
        $('#prOut').innerHTML = '<div class="ab-kpis">' +
          '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">Project cost</div><div class="ab-kpi-v">' + money(total) + '</div><div class="ab-kpi-sub">Fixed + WC margin + pre-operative</div></div>' +
          '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">' + esc(subsidyLabel) + '</div><div class="ab-kpi-v">' + money(subsidy) + '</div><div class="ab-kpi-sub">Promoter contribution ' + promoterPct + '% = ' + money(promoter) + '</div></div>' +
          '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Bank loan required</div><div class="ab-kpi-v">' + money(loan) + '</div><div class="ab-kpi-sub">' + esc(schemeLabel) + ' · ' + yrs + ' yrs @ ' + rate + '%</div></div>' +
          '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Estimated EMI</div><div class="ab-kpi-v">' + money(emi) + '</div><div class="ab-kpi-sub">DSCR ' + (isFinite(dscr) ? dscr.toFixed(2) : '—') + ' · net surplus ' + money(netSurplus) + ' / yr</div></div></div>' +
          (capNote ? '<div class="ab-alert ab-alert-amber" style="margin-top:12px"><span>' + esc(capNote) + '</span></div>' : '') +
          '<div class="ab-verdict ab-mt' + (dscrOk ? '' : ' is-neg') + '">' + (!annualDebt ? 'No loan required at this cost.' : dscr >= 2 ? 'DSCR ' + dscr.toFixed(2) + ': comfortable debt-service cover on these projections.' : dscr >= 1.5 ? 'DSCR ' + dscr.toFixed(2) + ': adequate cover; banks usually prefer 1.5–2.' : dscr >= 1 ? 'DSCR ' + dscr.toFixed(2) + ': tight — the projection only just covers the EMI.' : 'DSCR ' + dscr.toFixed(2) + ': below 1 — projected surplus does not cover the EMI.') + '</div>' +
          '<div class="ab-row" style="margin-top:12px"><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" id="prPdf">Download DPR PDF</button><button class="ab-btn ab-btn-sm" type="button" id="prPrint">Print report</button><span class="ab-small ab-muted">Promoter: ' + esc($('#prName').value) + ' · Unit: ' + esc($('#prUnit').value) + '</span></div>' +
          '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table"><thead><tr><th>Means of finance</th><th class="ab-right">Amount</th></tr></thead><tbody><tr><td>Promoter contribution (' + promoterPct + '%)</td><td class="ab-right">' + money(promoter) + '</td></tr>' + (subsidy ? '<tr><td>' + esc(subsidyLabel) + '</td><td class="ab-right">' + money(subsidy) + '</td></tr>' : '') + '<tr><td>Bank loan</td><td class="ab-right">' + money(loan) + '</td></tr><tr><td><strong>Total</strong></td><td class="ab-right"><strong>' + money(total) + '</strong></td></tr></tbody></table></div>';
      }
      el._prUpdate = update;
    }
    function reportLines() {
      var s = SCHEMES[active] || SCHEMES['mudra-dpr'];
      var txt = $('#prOut') ? $('#prOut').innerText : '';
      return ['SaralHelp — ' + s.title + ' (draft project report estimate)', 'Promoter: ' + ($('#prName') ? $('#prName').value : ''), 'Unit: ' + ($('#prUnit') ? $('#prUnit').value : ''), 'Scheme: ' + s.kicker, '', txt, '', s.note, 'This is an indicative draft for discussion with your banker, not an official sanction.'];
    }

    /* ---------- templates & checklists (4th sub) ---------- */
    function renderTemplates() {
      var b = $('#prBody');
      b.innerHTML = '<div class="ab-grid-2">' + Object.keys(CHECKLISTS).map(function (k) {
        return '<div class="ab-card"><div class="ab-between"><h3 class="ab-card-title">' + esc(k) + '</h3><button class="ab-btn ab-btn-sm" type="button" data-prdl="' + esc(k) + '">Download PDF</button></div><ul style="margin:12px 0 0 18px;padding:0;color:var(--ab-muted);font-size:13.5px;line-height:1.8">' + CHECKLISTS[k].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div><p class="ab-disclaimer">Checklists are general bank-document outlines; the actual format depends on the scheme portal, bank and state nodal agency. No official forms are reproduced here.</p>';
    }
    function downloadTemplate(name) {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      doc.setFontSize(16); doc.text('SaralHelp — ' + name, 40, 50); doc.setFontSize(11);
      var y = 84; CHECKLISTS[name].forEach(function (x, i) { doc.text((i + 1) + '. ' + x, 40, y); y += 20; });
      doc.setFontSize(9); doc.text('General outline only — verify the current format with the scheme portal, bank or nodal agency.', 40, y + 18);
      doc.save(name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pdf');
      C.toast('Downloaded ' + name);
    }
    function downloadDpr() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      var lines = reportLines(); var y = 44;
      lines.forEach(function (ln, i) {
        doc.setFontSize(i === 0 ? 14 : 10);
        var arr = doc.splitTextToSize(String(ln), 515);
        arr.forEach(function (a) { if (y > 800) { doc.addPage(); y = 44; } doc.text(a, 40, y); y += i === 0 ? 22 : 13; });
        y += 2;
      });
      doc.save(active + '-draft.pdf'); C.toast('DPR draft PDF downloaded');
    }

    /* ---------- events ---------- */
    var saveT = 0;
    function debouncedSave() { clearTimeout(saveT); saveT = setTimeout(saveDraft, 300); }
    el.addEventListener('input', function (e) {
      var t = e.target;
      if (active !== 'pmegp-dpr') { if (t.id && t.id.indexOf('pr') === 0 && el._prUpdate && $('#prOut')) el._prUpdate(); return; }
      if (t.id === 'pmPresetQ') { presetQ = t.value; updatePresetGrid(); return; }
      var f = t.getAttribute && t.getAttribute('data-pm');
      if (f) {
        state[f] = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? C.num(t.value) : t.value);
        if (f === 'edu8' || f === 'edp' || f === 'prior') state[f] = t.value === 'yes';
        debouncedSave(); updateShellNote();
        if (tool === 'builder') { if (t.id !== undefined && t.getAttribute('data-pm') === 'unit') {} renderBuilderOut(); }
        return;
      }
      var mi = t.getAttribute && t.getAttribute('data-mi');
      if (mi !== null && state.mach[+mi]) {
        state.mach[+mi][t.getAttribute('data-mf') === '1' ? 1 : 0] = t.getAttribute('data-mf') === '1' ? C.num(t.value) : t.value;
        debouncedSave(); renderBuilderOut();
      }
    });
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (active !== 'pmegp-dpr') { if (t.tagName === 'SELECT' && t.id && t.id.indexOf('pr') === 0 && el._prUpdate && $('#prOut')) el._prUpdate(); return; }
      var f = t.getAttribute && t.getAttribute('data-pm');
      if (f) { state[f] = t.type === 'checkbox' ? t.checked : (t.value === 'yes' || t.value === 'no' ? t.value === 'yes' : t.value); if (f === 'kind' || f === 'area' || f === 'cat') { saveDraft(); renderWorkbenchShellRefresh(); } else { debouncedSave(); if (tool === 'eligibility') renderTool(); } }
    });
    function updateShellNote() {
      var note = $('#prBody').querySelector('.ab-between .ab-small');
      if (note) note.textContent = 'Subsidy ' + subsidyPct() + '% · own contribution ' + ownPct() + '% · ceiling ' + (state.kind === 'service' ? '₹20L service' : '₹50L manufacturing');
    }
    el.addEventListener('click', function (e) {
      var t = e.target;
      if (t.id === 'prPdf') { downloadDpr(); return; }
      if (t.id === 'prPrint') { window.print(); return; }
      var q = t.closest && t.closest('[data-prdl]'); if (q) { downloadTemplate(q.getAttribute('data-prdl')); return; }
      var p = t.closest && t.closest('[data-pmtool]'); if (p) { tool = p.getAttribute('data-pmtool'); killAll(); markPills(); renderTool(); return; }
      var s = t.closest && t.closest('[data-pmsector]'); if (s) { sector = s.getAttribute('data-pmsector'); renderPresets(); return; }
      var u = t.closest && t.closest('[data-pmuse]'); if (u) { usePreset(+u.getAttribute('data-pmuse')); return; }
      if (t.id === 'pmPdf') { buildPdf(); return; }
      if (t.id === 'pmReset') { if (window.confirm('Reset the PMEGP draft stored in this browser?')) { try { localStorage.removeItem(DRAFT_KEY); } catch (x) {} state = null; loadDraft(); renderWorkbench(); } return; }
      if (t.id === 'pmAddRow') { state.mach.push(['New equipment item', 0]); saveDraft(); renderBuilder(); return; }
      var d = t.closest && t.closest('[data-pmdel]'); if (d) { state.mach.splice(+d.getAttribute('data-pmdel'), 1); if (!state.mach.length) state.mach.push(['Plant & machinery', 0]); saveDraft(); renderBuilder(); return; }
      var ck = t.closest && t.closest('[data-pmck]'); if (ck) { var o = loadCk(); o[ck.getAttribute('data-pmck')] = ck.checked; saveCk(o); return; }
    });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'project-reports') renderSub(e.detail.sub || 'pmegp-dpr'); });
    if (C.onThemeChange) C.onThemeChange(function () { if (active !== 'pmegp-dpr') return; killAll(); renderTool(); });

    function show(sub) { renderSub(sub || 'pmegp-dpr'); }
    root.SHDashboards.dpr.show = show;
  }
  root.SHDashboards.dpr = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
