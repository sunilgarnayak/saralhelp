/* Project Reports studio — PMEGP / Mudra / MSME DPR estimator + templates & checklists.
   Source: wp/dash-dpr.js. R2: media/site/dash-dpr.vN.js. Draft bankable formats, not an official filing.
   v11: all six PDFs unified on the finance-wide chrome — PMEGP/Mudra DPRs gain a brand cover page
   (they previously shipped with a blank page 1), MSME + Mudra one-pager gain the brand band, template
   and quick-draft PDFs rebuilt on SHCore pdfOpen/pdfTable/pdfLine, every PDF gets the uniform
   page n-of-m footer band (pdfFoot). Layout logic of the big builders untouched beyond that.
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
   Not built by design: React/ECharts/framer-motion port (WP-vanilla + Chart.js 4.4.7), pdfjs document parsing. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var SCHEMES = {
    'pmegp-dpr': { title: 'PMEGP DPR', kicker: 'KVIC / PMEGP margin-money subsidy workbench', note: 'PMEGP margin money subsidy: 15% urban general, 25% rural general, plus 10% for special category (SC/ST/OBC/women/minority/physically disabled/ex-servicemen/NE/Hill) — so 25% rural special / 35% urban special on manufacturing. Promoter contribution 10% (general) / 5% (special). Maximum project cost: ₹50 lakh manufacturing / ₹20 lakh service. The subsidy is parked in a 3-year TDR and adjusted against the loan. Verify current KVIC norms.', tenure: 7, rate: 11 },
    'mudra-dpr': { title: 'Mudra Loan DPR', kicker: 'PMMY Mudra workbench · Shishu · Kishore · Tarun · Tarun Plus', note: 'PMMY tiers: Shishu up to ₹50,000, Kishore ₹50,001–₹5 lakh, Tarun ₹5,00,001–₹10 lakh, Tarun Plus ₹10,00,001–₹20 lakh (repeat borrowers who repaid a previous Tarun loan). All Mudra loans up to ₹20 lakh are collateral-free under the CGFMU guarantee (extended to 31 March 2031). Rates are lender-set and indicative; Shishu carries zero processing fee at most lenders. Verify current norms with the bank / mudra.org.in.', tenure: 5, rate: 11 },
    'msme-others': { title: 'MSME & Others', kicker: 'MSME · Stand-Up India · Vishwakarma · PM-FME · CGTMSE workbench', note: 'CGTMSE: collateral-free cover for micro & small enterprises, ceiling ₹10 crore for banks from 1 April 2025 (₹2 crore for SFB/RRB/co-op), coverage 75–90% and annual fees 0.37%–1.20% from the 01.04.2025 slabs. Stand-Up India: ₹10L–₹1Cr greenfield credit for SC/ST and women promoters, extended to 31 March 2031. PM Vishwakarma: ₹1L + ₹2L at 5% fixed with ₹15,000 toolkit. PM-FME: 35% subsidy on machinery + technical civil work, capped ₹10L. Odisha MKUY: 40%/50% capital subsidy on fixed capital excluding land. Terms change — confirm with the lender, DIC or the official portal.', tenure: 7, rate: 11 },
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
  /* ---------- Mudra (PMMY) workbench data ----------
     Tiers (PIB/PMFY 2024+): Shishu up to ₹50,000 · Kishore ₹50,001–₹5L · Tarun ₹5,00,001–₹10L ·
     Tarun Plus ₹10L–₹20L, only for promoters who availed and repaid a previous Tarun loan.
     CGFMU (NCGTC): collateral-free micro loans up to ₹20L under PMMY, continued to 31.03.2031. */
  var MUDRA_TIERS = [
    { k: 'shishu', n: 'Shishu', band: 'Up to ₹50,000', cap: 50000, note: 'Zero processing fee at most lenders' },
    { k: 'kishore', n: 'Kishore', band: '₹50,001 – ₹5,00,000', cap: 500000, note: 'Shop setup + first inventory' },
    { k: 'tarun', n: 'Tarun', band: '₹5,00,001 – ₹10,00,000', cap: 1000000, note: 'Established unit expansion' },
    { k: 'tarunplus', n: 'Tarun Plus', band: '₹10,00,001 – ₹20,00,000', cap: 2000000, note: 'Repeat borrowers · previous Tarun loan repaid' },
  ];
  var MUDRA_CATS = [['all', 'All 25'], ['retail', 'Retail & Kirana'], ['food', 'Food & Cloud Kitchen'], ['service', 'Services & Salons'], ['transport', 'Transport'], ['agri', 'Artisans & Allied Agri']];
  /* 25 presets: n, c (category), tr (suggested tier), d, daily ₹/day, gm %, rent, staff, power (₹/month),
     eq [[item, ₹]], stock (working capital ₹). */
  var MUDRA_BIZ = [
    { n: 'Kirana & general provision store', c: 'retail', tr: 'kishore', d: 'Daily-needs grocery counter with packed and loose goods.', daily: 6500, gm: 18, rent: 8000, staff: 6000, power: 2500, eq: [['Shop fittings & racks', 35000], ['Deep freezer', 25000], ['Billing machine & scale', 23000]], stock: 180000 },
    { n: 'Readymade garments & saree showroom', c: 'retail', tr: 'tarun', d: 'Apparel and saree display with seasonal festival stock.', daily: 9000, gm: 30, rent: 12000, staff: 10000, power: 3000, eq: [['Display racks & mannequins', 45000], ['Counters & trial mirror', 25000], ['Billing machine', 15000]], stock: 420000 },
    { n: 'Medical store / pharmacy', c: 'retail', tr: 'tarun', d: 'Licensed drug store with cold-chain fridge stock.', daily: 8500, gm: 22, rent: 10000, staff: 9000, power: 3500, eq: [['Medicine racks', 30000], ['Refrigerator (vaccines/insulin)', 25000], ['Computer & billing', 30000]], stock: 450000 },
    { n: 'Mobile phone & accessories repair shop', c: 'retail', tr: 'kishore', d: 'Handset service plus covers, chargers and spare parts.', daily: 4000, gm: 35, rent: 6000, staff: 5000, power: 1500, eq: [['Repair toolkits & microscope', 15000], ['Fast-moving spare stock', 40000], ['Display counter', 20000]], stock: 120000 },
    { n: 'Hardware, paint & sanitaryware shop', c: 'retail', tr: 'tarunplus', d: 'Building materials, paints and fittings for contractors.', daily: 11000, gm: 20, rent: 15000, staff: 12000, power: 2500, eq: [['Heavy-duty racks & shelving', 60000], ['Delivery cart', 10000]], stock: 950000 },
    { n: 'Stationery, xerox & book store', c: 'retail', tr: 'kishore', d: 'Photocopy, printouts, stationery and exam books.', daily: 3500, gm: 30, rent: 7000, staff: 4000, power: 2500, eq: [['Multifunction photocopier', 65000], ['Laser printer', 18000], ['Racks & counters', 15000]], stock: 90000 },
    { n: 'Tea, snacks & fast-food corner', c: 'food', tr: 'shishu', d: 'High-footfall tea stall with packaged snacks.', daily: 2200, gm: 40, rent: 3000, staff: 0, power: 800, eq: [['Tea boiler & burner', 8000], ['Counter & utensils', 15000], ['Commercial gas connection', 7000]], stock: 12000 },
    { n: 'Tiffin service & cloud kitchen', c: 'food', tr: 'kishore', d: 'Subscription lunch/dinner tiffins delivered locally.', daily: 3500, gm: 35, rent: 6000, staff: 7000, power: 2500, eq: [['Bulk cookware & burners', 25000], ['Insulated tiffin crates', 20000], ['Packing & sealing machine', 12000]], stock: 25000 },
    { n: 'Sweet shop & namkeen outlet', c: 'food', tr: 'tarun', d: 'Fresh sweets, namkeen and festive gifting packs.', daily: 7000, gm: 32, rent: 10000, staff: 12000, power: 3000, eq: [['Kadhais, boilers & mixers', 25000], ['Refrigerated display counter', 45000], ['Fryer & sealing unit', 20000]], stock: 120000 },
    { n: 'Bakery & cake studio', c: 'food', tr: 'kishore', d: 'Cakes, cookies and bread with custom orders.', daily: 4500, gm: 38, rent: 8000, staff: 6000, power: 3500, eq: [['Deck oven', 45000], ['Planetary mixer', 25000], ['Decorating tools & moulds', 12000]], stock: 30000 },
    { n: 'Catering & event food service', c: 'food', tr: 'tarunplus', d: 'Marriage and event catering with serving crews.', daily: 12000, gm: 30, rent: 8000, staff: 18000, power: 2000, eq: [['Bulk cookware & burners', 80000], ['Serving sets & chafing dishes', 40000], ['Transport crates & canopies', 20000]], stock: 150000 },
    { n: "Men's salon / unisex beauty parlour", c: 'service', tr: 'kishore', d: 'Grooming services with styling and facial menus.', daily: 2800, gm: 55, rent: 7000, staff: 8000, power: 1500, eq: [['Styling chairs & mirrors', 30000], ['Dryers, trimmers & steriliser', 20000], ['Facial & spa kit', 15000]], stock: 10000 },
    { n: 'Two-wheeler mechanic & spare parts workshop', c: 'service', tr: 'kishore', d: 'Periodic servicing, tyres and genuine spares.', daily: 3500, gm: 28, rent: 6000, staff: 7000, power: 2000, eq: [['Workshop tool kit & compressor', 35000], ['Ramp & work bench', 20000]], stock: 150000 },
    { n: 'Tailoring & boutique studio', c: 'service', tr: 'kishore', d: 'Custom stitching, alterations and boutique orders.', daily: 2200, gm: 45, rent: 4000, staff: 5000, power: 1200, eq: [['Lockstitch machines (2)', 16000], ['Overlock machine', 12000], ['Cutting table & shears', 8000]], stock: 30000 },
    { n: 'Laundry & dry-cleaning unit', c: 'service', tr: 'kishore', d: 'Wash-and-fold, ironing and dry-cleaning pickup.', daily: 2600, gm: 50, rent: 6000, staff: 6000, power: 3500, eq: [['Commercial washing machine', 55000], ['Dryer', 35000], ['Steam press & iron', 12000]], stock: 8000 },
    { n: 'Gym & fitness studio', c: 'service', tr: 'tarunplus', d: 'Membership gym with cardio and strength floor.', daily: 7000, gm: 60, rent: 20000, staff: 12000, power: 6000, eq: [['Motorised treadmills (2)', 110000], ['Weight plates, rods & benches', 90000], ['Exercise cycles (2)', 36000]], stock: 5000 },
    { n: 'Computer / coaching / CSC centre', c: 'service', tr: 'kishore', d: 'Computer classes, online services and printing.', daily: 3200, gm: 55, rent: 8000, staff: 6000, power: 3000, eq: [['Desktop computers (3)', 84000], ['Printer & scanner', 15000], ['AC & furniture', 50000]], stock: 5000 },
    { n: 'E-rickshaw / passenger auto-rickshaw', c: 'transport', tr: 'kishore', d: 'Last-mile passenger ferrying on fixed routes.', daily: 1200, gm: 65, rent: 1500, staff: 0, power: 1000, eq: [['E-rickshaw with battery', 145000], ['Spare battery & charger', 25000]], stock: 5000 },
    { n: 'Commercial light goods vehicle / pickup van', c: 'transport', tr: 'tarun', d: 'Local freight hire for traders and hardware yards.', daily: 3500, gm: 55, rent: 2000, staff: 10000, power: 500, eq: [['Pickup van (used, commercial)', 650000], ['Body fabrication & tarpaulin', 40000]], stock: 8000 },
    { n: 'Taxi / cab fleet expansion', c: 'transport', tr: 'tarunplus', d: 'Second cab added to an existing ride-hailing fleet.', daily: 4000, gm: 50, rent: 0, staff: 12000, power: 500, eq: [['Sedan cab (used, commercial)', 550000], ['GPS, meter & branding', 10000]], stock: 10000 },
    { n: 'Last-mile delivery bike & logistics', c: 'transport', tr: 'shishu', d: 'Contract delivery runs for e-commerce and kirana.', daily: 1400, gm: 55, rent: 0, staff: 0, power: 300, eq: [['Delivery motorcycle', 85000], ['Insulated delivery bags', 5000]], stock: 3000 },
    { n: 'Small dairy unit (4–10 cows/buffaloes)', c: 'agri', tr: 'tarun', d: 'Milk sales to local societies and sweet shops.', daily: 2200, gm: 35, rent: 0, staff: 5000, power: 1500, eq: [['Milch animals (4)', 140000], ['Milking machine', 25000], ['Cattle shed fittings & troughs', 40000]], stock: 60000 },
    { n: 'Poultry broiler/layer farm', c: 'agri', tr: 'tarun', d: 'Batch-wise bird rearing with feed-cycle credit.', daily: 2600, gm: 22, rent: 0, staff: 4000, power: 2500, eq: [['Shed fittings, feeders & drinkers', 60000], ['Brooding & heating unit', 15000], ['Day-old chicks (batch)', 40000]], stock: 70000 },
    { n: 'Handloom / terracotta / handicraft workshop', c: 'agri', tr: 'shishu', d: 'Artisan production sold at exhibitions and online.', daily: 1500, gm: 40, rent: 1500, staff: 0, power: 800, eq: [['Loom / potter wheel', 15000], ['Tools, dyes & moulds', 10000], ['Drying racks', 5000]], stock: 20000 },
    { n: 'Beekeeping & honey processing', c: 'agri', tr: 'kishore', d: 'Box colonies with extraction and jar packing.', daily: 1800, gm: 45, rent: 0, staff: 0, power: 500, eq: [['Bee boxes with colonies (30)', 90000], ['Honey extractor', 20000], ['Handling gear & jars stock', 10000]], stock: 10000 },
  ];
  /* Bank rates: indicative compiled ranges (IIFL Finance + mudrabank 2026 comparison pages).
     No verified published range found for AU SFB / Bandhan in this pass — shown as "ask branch". */
  var MUDRA_BANKS = [
    { n: 'State Bank of India', lo: 9.5, hi: 12.65, ten: 'Up to 7 yrs', fee: 'Nil for Shishu' },
    { n: 'Punjab National Bank', lo: 9.4, hi: 12.0, ten: 'Up to 7 yrs', fee: 'Low to nil' },
    { n: 'Bank of Baroda', lo: 9.65, hi: 12.5, ten: 'Up to 7 yrs', fee: 'Varies' },
    { n: 'Canara Bank', lo: 9.8, hi: 12.1, ten: 'Up to 7 yrs', fee: 'Nominal' },
    { n: 'Union Bank of India', lo: 9.65, hi: 11.8, ten: 'Up to 5 yrs', fee: 'Nil for Shishu' },
    { n: 'HDFC Bank', lo: 10.75, hi: 15.5, ten: 'Up to 5 yrs', fee: 'Typically 0.5–2%' },
    { n: 'ICICI Bank', lo: 11.0, hi: 16.0, ten: 'Up to 5 yrs', fee: 'Typically 0.5–2%' },
    { n: 'Axis Bank', lo: 12.0, hi: 18.0, ten: 'Up to 5 yrs', fee: 'Typically 0.5–2%' },
    { n: 'AU Small Finance Bank', lo: 0, hi: 0, ten: 'Ask branch', fee: 'Ask branch' },
    { n: 'Bandhan Bank', lo: 0, hi: 0, ten: 'Ask branch', fee: 'Ask branch' },
  ];
  var MUDRA_FAQ = [
    { q: 'What are the four Mudra loan categories and their limits?', a: 'Shishu covers loans up to ₹50,000, Kishore ₹50,001–₹5 lakh, Tarun ₹5,00,001–₹10 lakh, and Tarun Plus ₹10,00,001–₹20 lakh. Tarun Plus was added in 2024 and is available only to entrepreneurs who have already availed and successfully repaid a previous Tarun-category Mudra loan.' },
    { q: 'Is a Mudra loan really collateral-free?', a: 'Yes. Under PMMY, loans up to ₹20 lakh are collateral-free — the Credit Guarantee Fund for Micro Units (CGFMU), managed by NCGTC, provides guarantee cover to the lender. The Union Cabinet has extended CGFMU to 31 March 2031. You still repay the loan in full; the guarantee protects the bank, not you.' },
    { q: 'What interest rate will I pay on a Mudra loan?', a: 'The government does not fix the rate — each bank prices it on its own MCLR and your credit profile. Indicative 2026 compiled ranges: PSU banks roughly 9.4–12.65% (SBI, PNB, Bank of Baroda, Canara, Union Bank), private banks and NBFCs roughly 11–18%. Shishu loans carry zero or minimal processing fee at most lenders. Always confirm the current card rate with the branch.' },
    { q: 'How does the Mudra Card (working-capital cash credit) work?', a: 'Besides the term loan for equipment, banks can sanction a working-capital limit operated through a RuPay Mudra Card. You pay interest only on the amount actually drawn for stock purchases, not on the full limit — which is why shifting inventory funding to the Mudra Card usually saves interest versus inflating the term loan EMI.' },
    { q: 'Who can apply, and where?', a: 'Any non-corporate, non-farm micro or small enterprise — shopkeepers, vendors, artisans, service units and allied-agriculture activities like dairy, poultry, fishery and beekeeping (core crop farming is excluded). Individuals aged 18–65 with no loan defaults apply through udyamimitra.in, jansamarth.in or any bank branch; Udyam/Udyam Assist registration is strongly recommended.' },
  ];

  var DRAFT_KEY = 'sh-dpr-pmegp-draft-v4', CK_KEY = 'sh-dpr-pmegp-ck-v4';

  /* Studio style layer, scoped to [data-dpr] so no other finance studio's ab-* look changes. */
  var DPR_CSS = `
[data-dpr] {
  --dpr-paper: #F5F5F7; --dpr-tile: #E9E9ED; --dpr-card: #FFFFFF;
  --dpr-ink: #1D1D1F; --dpr-muted: #6E6E73; --dpr-line: rgba(0, 0, 0, 0.085);
  --dpr-acc: #0071E3; --dpr-acc-ink: #0059B3; --dpr-pos: #0B7A3E; --dpr-neg: #C9252B;
  --dpr-on: #FFFFFF; --dpr-on-soft: rgba(255, 255, 255, 0.84);
  --dpr-inktile: #1D1D1F; --dpr-inktile-fg: #FFFFFF;
  --dpr-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 24px 60px -36px rgba(0, 0, 0, 0.22);
  --dpr-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05), 0 10px 24px -16px rgba(0, 0, 0, 0.20);
  --dpr-serif: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif;
  --dpr-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  /* let nested shared .ab-* elements read the same palette */
  --ab-canvas: #F5F5F7; --ab-card: #FFFFFF; --ab-glass: #FFFFFF;
  --ab-border: rgba(0, 0, 0, 0.085); --ab-border-strong: rgba(0, 0, 0, 0.14);
  --ab-text: #1D1D1F; --ab-muted: #6E6E73; --ab-indigo: #0071E3; --ab-teal: #0071E3;
  --ab-amber: #B45309; --ab-rose: #C9252B; --ab-pos: #0B7A3E; --ab-neg: #C9252B;
  --ab-indigo-soft: rgba(0, 113, 227, 0.10); --ab-teal-soft: rgba(0, 113, 227, 0.10);
  --ab-amber-soft: rgba(180, 83, 9, 0.10); --ab-rose-soft: rgba(201, 37, 43, 0.10);
  --ab-ink-indigo: #0059B3; --ab-ink-teal: #0059B3; --ab-ink-amber: #8A4207; --ab-ink-rose: #9B1C22;
  --ab-sans: var(--dpr-serif); --ab-serif: var(--dpr-serif); --ab-mono: var(--dpr-mono);
  --ab-radius: 16px; --ab-radius-lg: 24px;
}
html[data-theme="dark"] [data-dpr] {
  --dpr-paper: #000000; --dpr-tile: #2C2C2E; --dpr-card: #1C1C1E;
  --dpr-ink: #F5F5F7; --dpr-muted: #A1A1A6; --dpr-line: rgba(255, 255, 255, 0.11);
  --dpr-acc: #0A84FF; --dpr-acc-ink: #6CB6FF; --dpr-pos: #30D158; --dpr-neg: #FF453A;
  --dpr-on: #000000; --dpr-on-soft: rgba(255, 255, 255, 0.86);
  --dpr-inktile: #F5F5F7; --dpr-inktile-fg: #1D1D1F;
  --dpr-shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 24px 60px -36px rgba(0, 0, 0, 0.9);
  --dpr-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.4), 0 10px 24px -16px rgba(0, 0, 0, 0.8);
  --ab-canvas: #000000; --ab-card: #1C1C1E; --ab-glass: #1C1C1E;
  --ab-border: rgba(255, 255, 255, 0.11); --ab-border-strong: rgba(255, 255, 255, 0.20);
  --ab-text: #F5F5F7; --ab-muted: #A1A1A6; --ab-indigo: #0A84FF; --ab-teal: #0A84FF;
  --ab-amber: #FF9F0A; --ab-rose: #FF453A; --ab-pos: #30D158; --ab-neg: #FF453A;
  --ab-indigo-soft: rgba(10, 132, 255, 0.18); --ab-teal-soft: rgba(10, 132, 255, 0.18);
  --ab-amber-soft: rgba(255, 159, 10, 0.16); --ab-rose-soft: rgba(255, 69, 58, 0.16);
  --ab-ink-indigo: #6CB6FF; --ab-ink-teal: #6CB6FF; --ab-ink-amber: #FFD60A; --ab-ink-rose: #FF6961;
}
[data-dpr] :focus-visible { outline: 2px solid var(--dpr-acc); outline-offset: 2px; border-radius: 8px; }

/* head */
[data-dpr] .ab-head { align-items: flex-end; gap: 12px 28px; margin: 4px 0 26px; padding-bottom: 20px; border-bottom: 1px solid var(--dpr-line); }
[data-dpr] .ab-kicker { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; letter-spacing: 0; color: var(--dpr-acc); margin-bottom: 10px; }
[data-dpr] .ab-kicker::before { display: none; }
[data-dpr] .ab-title { font-family: var(--dpr-serif); font-size: clamp(32px, 4vw, 44px); font-weight: 600; line-height: 1.06; letter-spacing: -0.032em; color: var(--dpr-ink); text-wrap: balance; }
[data-dpr] .ab-sub { margin-top: 10px; max-width: 62ch; color: var(--dpr-muted); font-size: 15px; line-height: 1.55; }
[data-dpr] .ab-badge { padding: 4px 10px; border-radius: 999px; background: transparent; border: 1px solid var(--dpr-line); color: var(--dpr-muted); font-size: 11.5px; font-weight: 600; }

/* shell: trust chips + note + segmented tool rail */
[data-dpr] .dpr-shell { display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px; }
[data-dpr] .dpr-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
[data-dpr] .dpr-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 28px; padding: 0 11px; border-radius: 999px; border: 1px solid var(--dpr-line); background: var(--dpr-card); color: var(--dpr-muted); font-size: 11.5px; font-weight: 600; white-space: nowrap; }
[data-dpr] .dpr-chip i { width: 6px; height: 6px; border-radius: 50%; background: var(--dpr-pos); flex: none; }
[data-dpr] .dpr-note { margin-left: auto; font-size: 12px; color: var(--dpr-muted); font-variant-numeric: tabular-nums; }
[data-dpr] .dpr-lbl { font-size: 11.5px; font-weight: 600; color: var(--dpr-muted); margin-bottom: -4px; }
[data-dpr] .dpr-seg { display: flex; flex-wrap: wrap; gap: 7px; }
[data-dpr] .dpr-rail { display: flex; gap: 2px; padding: 3px; border-radius: 14px; background: var(--dpr-tile); border: 1px solid transparent; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; width: fit-content; max-width: 100%; }
html[data-theme="dark"] [data-dpr] .dpr-rail { background: #2C2C2E; }
[data-dpr] .dpr-rail::-webkit-scrollbar { display: none; }
[data-dpr] .dpr-tab { appearance: none; display: inline-flex; align-items: center; gap: 7px; flex: none; min-height: 36px; padding: 0 14px; border: 0; border-radius: 11px; background: transparent; color: var(--dpr-muted); font: inherit; font-size: 13px; font-weight: 600; letter-spacing: -0.005em; cursor: pointer; white-space: nowrap; transition: background-color .18s ease, color .18s ease, box-shadow .18s ease; }
[data-dpr] .dpr-tab:hover { color: var(--dpr-ink); }
[data-dpr] .dpr-tab-i { font-family: var(--dpr-mono); font-size: 10px; font-weight: 500; font-variant-numeric: tabular-nums; opacity: .65; }
[data-dpr] .dpr-tab[aria-pressed="true"] { background: var(--dpr-card); color: var(--dpr-ink); box-shadow: 0 1px 2px rgba(0, 0, 0, .10), 0 2px 8px -2px rgba(0, 0, 0, .12); }
html[data-theme="dark"] [data-dpr] .dpr-tab[aria-pressed="true"] { background: #636366; color: #FFFFFF; box-shadow: none; }
[data-dpr] .dpr-tab[aria-pressed="true"] .dpr-tab-i { color: var(--dpr-acc); opacity: 1; }
html[data-theme="dark"] [data-dpr] .dpr-tab[aria-pressed="true"] .dpr-tab-i { color: #FFFFFF; }

/* pills / segment active state */
[data-dpr] .ab-pill.active, [data-dpr] .ab-pill.is-active, [data-dpr] .ab-pill[aria-pressed="true"] { background: var(--dpr-inktile); border-color: var(--dpr-inktile); color: var(--dpr-inktile-fg); }
[data-dpr] .ab-pill { border-radius: 999px; border-color: var(--dpr-line); color: var(--dpr-muted); background: var(--dpr-card); min-height: 34px; font-size: 12.5px; font-weight: 600; }
[data-dpr] .ab-pill:hover { color: var(--dpr-ink); border-color: var(--ab-border-strong); }

/* stat tiles */
[data-dpr] .ab-kpis { gap: 12px; }
[data-dpr] .ab-kpi { padding: 20px 20px 18px; border-radius: 20px; background: var(--dpr-card); border: 1px solid var(--dpr-line); box-shadow: var(--dpr-shadow-sm); }
[data-dpr] .ab-kpi::before { display: none; }
[data-dpr] .ab-kpi-k { font-size: 12px; font-weight: 600; color: var(--dpr-muted); gap: 7px; }
[data-dpr] .ab-kpi-k::before { width: 6px; height: 6px; border-radius: 50%; background: var(--dpr-acc); }
[data-dpr] .ab-kpi-v { margin-top: 12px; font-family: var(--dpr-serif); font-size: clamp(26px, 2.9vw, 38px); font-weight: 600; line-height: 1.05; letter-spacing: -0.035em; color: var(--dpr-ink); font-variant-numeric: tabular-nums; }
[data-dpr] .ab-kpi-sub { margin-top: 8px; font-size: 12px; line-height: 1.45; color: var(--dpr-muted); }
[data-dpr] .ab-kpi-v-txt { font-size: clamp(19px, 2.2vw, 26px); letter-spacing: -0.02em; }
[data-dpr] .ab-kpi[data-accent="rose"] .ab-kpi-v { color: var(--dpr-neg); }
[data-dpr] .ab-kpi[data-accent="rose"] .ab-kpi-k::before { background: var(--dpr-neg); }
[data-dpr] .ab-kpi[data-accent="teal"] { background: var(--dpr-acc); border-color: var(--dpr-acc); }
[data-dpr] .ab-kpi[data-accent="amber"] { background: var(--dpr-inktile); border-color: var(--dpr-inktile); }
[data-dpr] .ab-kpi[data-accent="teal"] .ab-kpi-v, [data-dpr] .ab-kpi[data-accent="amber"] .ab-kpi-v { color: var(--dpr-inktile-fg); }
[data-dpr] .ab-kpi[data-accent="teal"] .ab-kpi-v { color: #FFFFFF; }
[data-dpr] .ab-kpi[data-accent="teal"] .ab-kpi-k, [data-dpr] .ab-kpi[data-accent="teal"] .ab-kpi-sub { color: rgba(255, 255, 255, 0.86); }
[data-dpr] .ab-kpi[data-accent="amber"] .ab-kpi-k, [data-dpr] .ab-kpi[data-accent="amber"] .ab-kpi-sub { color: var(--dpr-inktile-fg); opacity: .72; }
[data-dpr] .ab-kpi[data-accent="teal"] .ab-kpi-k::before, [data-dpr] .ab-kpi[data-accent="amber"] .ab-kpi-k::before { background: currentColor; }

/* verdict band */
[data-dpr] .ab-verdict { padding: 14px 16px; border-radius: 16px; font-size: 13.5px; font-weight: 500; line-height: 1.55; color: var(--dpr-ink); background: color-mix(in srgb, var(--dpr-pos) 8%, var(--dpr-card)); border: 1px solid color-mix(in srgb, var(--dpr-pos) 22%, transparent); border-left: 3px solid var(--dpr-pos); }
[data-dpr] .ab-verdict.is-neg { background: color-mix(in srgb, var(--dpr-neg) 8%, var(--dpr-card)); border-color: color-mix(in srgb, var(--dpr-neg) 24%, transparent); border-left-color: var(--dpr-neg); color: var(--dpr-ink); }
[data-dpr] .dpr-vk { font-size: 11.5px; font-weight: 700; letter-spacing: 0; color: var(--dpr-pos); margin-bottom: 5px; }
[data-dpr] .ab-verdict.is-neg .dpr-vk { color: var(--dpr-neg); }
[data-dpr] .dpr-vt { margin: 0; }

/* cards & tables */
[data-dpr] .ab-section { margin-top: 34px; }
[data-dpr] .ab-card, [data-dpr] .ab-chart { border-radius: 24px; border: 1px solid var(--dpr-line); background: var(--dpr-card); box-shadow: var(--dpr-shadow-sm); }
[data-dpr] .ab-card { padding: 22px; }
[data-dpr] .ab-card-title { font-family: var(--dpr-serif); font-size: 17px; font-weight: 600; letter-spacing: -0.015em; color: var(--dpr-ink); }
[data-dpr] .ab-card-note, [data-dpr] .ab-small { font-size: 12.5px; line-height: 1.5; color: var(--dpr-muted); }
[data-dpr] .ab-chart-box { position: relative; height: 250px; }
[data-dpr] .ab-chart-box canvas { max-height: 250px; }
[data-dpr] .ab-table { font-variant-numeric: tabular-nums; }
[data-dpr] .ab-table th { background: transparent; color: var(--dpr-muted); font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; border-bottom: 1px solid var(--dpr-line); }
[data-dpr] .ab-table th, [data-dpr] .ab-table td { border-bottom-color: var(--dpr-line); padding-top: 11px; padding-bottom: 11px; }
[data-dpr] .ab-table tbody tr:hover td { background: color-mix(in srgb, var(--dpr-acc) 5%, transparent); }
[data-dpr] .ab-table td:last-child, [data-dpr] .ab-table th:last-child { font-variant-numeric: tabular-nums; }

/* forms */
[data-dpr] .ab-field label { font-size: 12.5px; font-weight: 500; color: var(--dpr-muted); }
[data-dpr] .ab-input, [data-dpr] .ab-select, [data-dpr] .ab-input-group { border-radius: 12px; }
[data-dpr] .ab-input { background: var(--dpr-card); color: var(--dpr-ink); border: 1px solid var(--dpr-line); }
[data-dpr] .ab-input:focus { border-color: var(--dpr-acc); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dpr-acc) 20%, transparent); }
[data-dpr] .ab-input-group .ab-prefix { color: var(--dpr-muted); }

/* buttons */
[data-dpr] .ab-btn { border-radius: 999px; border-color: var(--dpr-line); background: var(--dpr-card); color: var(--dpr-ink); font-weight: 600; font-size: 13px; }
[data-dpr] .ab-btn:hover { border-color: var(--ab-border-strong); color: var(--dpr-ink); }
[data-dpr] .ab-btn-primary { background: var(--dpr-acc); border-color: var(--dpr-acc); color: #fff; }
[data-dpr] .ab-btn-primary:hover { background: var(--dpr-acc-ink); border-color: var(--dpr-acc-ink); color: #fff; }
[data-dpr] .dpr-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; padding-top: 18px; border-top: 1px solid var(--dpr-line); }
[data-dpr] .dpr-actions .ab-btn { min-height: 42px; padding: 0 20px; }
[data-dpr] .ab-disclaimer, [data-dpr] .ab-note { color: var(--dpr-muted); font-size: 12px; line-height: 1.55; }

@media (max-width: 900px) {
  [data-dpr] .ab-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  [data-dpr] .dpr-note { margin-left: 0; flex-basis: 100%; }
}
@media (max-width: 560px) {
  [data-dpr] .ab-kpis { grid-template-columns: 1fr; }
  [data-dpr] .ab-title { font-size: 30px; }
  [data-dpr] .ab-kpi-v { font-size: 30px; }
  [data-dpr] .dpr-tab { min-height: 40px; padding: 0 12px; font-size: 12.5px; }
}

/* ----- v2 premium layer: grouped canvas, Apple controls ----- */
[data-dpr] { background: var(--dpr-paper); border-radius: 28px; padding: 30px 30px 40px; }
html[data-theme="dark"] [data-dpr] { box-shadow: inset 0 0 0 1px var(--dpr-line); }
[data-dpr] .ab-title { font-size: clamp(34px, 4.2vw, 48px); line-height: 1.03; letter-spacing: -0.036em; }
[data-dpr] .ab-kicker { font-size: 12.5px; margin-bottom: 12px; }
[data-dpr] .ab-sub { font-size: 15.5px; line-height: 1.5; margin-top: 12px; }
[data-dpr] .ab-head { margin: 0 0 30px; padding-bottom: 24px; }
[data-dpr] .ab-card, [data-dpr] .ab-chart { padding: 24px; border-radius: 26px; box-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 16px 36px -26px rgba(0, 0, 0, .24); }
[data-dpr] .ab-card-title { font-size: 18px; letter-spacing: -0.022em; }
[data-dpr] .ab-field { display: flex; flex-direction: column; justify-content: flex-end; min-width: 0; }
[data-dpr] .ab-field label { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; font-size: 12.5px; font-weight: 600; color: var(--dpr-ink); line-height: 1.35; }
[data-dpr] .ab-input-group { min-height: 46px; border-radius: 14px; border: 1px solid transparent; background: var(--dpr-paper); transition: background-color .15s ease, border-color .15s ease, box-shadow .15s ease; overflow: hidden; }
[data-dpr] .ab-input-group:focus-within { background: var(--dpr-card); border-color: var(--dpr-acc); box-shadow: 0 0 0 4px color-mix(in srgb, var(--dpr-acc) 16%, transparent); }
[data-dpr] .ab-input-group .ab-input { border: 0; box-shadow: none; background: transparent; min-height: 44px; padding: 0 14px; font-size: 15px; font-weight: 500; color: var(--dpr-ink); font-variant-numeric: tabular-nums; }
[data-dpr] .ab-input-group .ab-input:focus { border: 0; box-shadow: none; }
[data-dpr] .ab-input-group .ab-prefix, [data-dpr] .ab-input-group .ab-suffix { color: var(--dpr-muted); font-size: 13px; padding: 0 12px; background: transparent; }
[data-dpr] .ab-input:not(.ab-input-group .ab-input), [data-dpr] .ab-select { min-height: 46px; border-radius: 14px; border: 1px solid transparent; background: var(--dpr-paper); padding: 0 14px; font-size: 14.5px; font-weight: 500; color: var(--dpr-ink); }
[data-dpr] .ab-input:not(.ab-input-group .ab-input):focus, [data-dpr] .ab-select:focus { background: var(--dpr-card); border-color: var(--dpr-acc); box-shadow: 0 0 0 4px color-mix(in srgb, var(--dpr-acc) 16%, transparent); outline: 0; }
[data-dpr] .ab-btn { min-height: 40px; padding: 0 16px; }
[data-dpr] .ab-pill { background: var(--dpr-card); border: 1px solid transparent; box-shadow: 0 1px 1px rgba(0, 0, 0, .04); color: var(--dpr-ink); }
[data-dpr] .ab-pill.active, [data-dpr] .ab-pill.is-active, [data-dpr] .ab-pill[aria-pressed="true"] { background: var(--dpr-inktile); color: var(--dpr-inktile-fg); box-shadow: none; }
[data-dpr] .ab-table th { border-bottom-color: var(--dpr-line); }
[data-dpr] a { color: var(--dpr-acc); }
@media (max-width: 720px) {
  [data-dpr] { padding: 18px 14px 26px; border-radius: 22px; }
  [data-dpr] .ab-head { padding-bottom: 18px; margin-bottom: 20px; }
  [data-dpr] .ab-card, [data-dpr] .ab-chart { padding: 18px; border-radius: 22px; }
  [data-dpr] .ab-title { font-size: 32px; }
}
`;

  function mount(el, ctx) {
    var C = root.SHCore, E = root.SHEmiEngine; var esc = C.esc;
    var active = 'pmegp-dpr';
    var charts = {}, tool = 'snapshot', sector = 'all', presetQ = '';
    var state = null;
    el.setAttribute('data-dpr', '');
    if (!document.getElementById('dprStudioCss')) {
      var sheet = document.createElement('style'); sheet.id = 'dprStudioCss'; sheet.textContent = DPR_CSS;
      document.head.appendChild(sheet);
    }
    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Project Reports</p><h2 class="ab-title" id="prTitle">PMEGP DPR</h2><p class="ab-sub" id="prSub">KVIC / PMEGP margin-money subsidy report.</p></div><span class="ab-badge">Draft estimator · verify with bank / KVIC</span></div><div id="prBody"></div>';
    var $ = function (s) { return el.querySelector(s); };
    /* shell parts shared by the three workbenches */
    function metaRow(noteId, note, saved) {
      return '<div class="dpr-meta">' +
        ['Runs in your browser', saved || 'Auto-saved on this device', 'Bank-ready draft'].map(function (t) {
          return '<span class="dpr-chip"><i aria-hidden="true"></i>' + esc(t) + '</span>';
        }).join('') + '<span class="dpr-note" id="' + noteId + '">' + esc(note) + '</span></div>';
    }
    function rail(list, attr, cur, label) {
      return '<div class="dpr-rail" role="group" aria-label="' + esc(label) + '">' + list.map(function (p, i) {
        var n = (i < 9 ? '0' : '') + (i + 1);
        return '<button type="button" class="dpr-tab" data-' + attr + '="' + p[0] + '" aria-pressed="' + (p[0] === cur) + '"><span class="dpr-tab-i" aria-hidden="true">' + n + '</span>' + esc(p[1]) + '</button>';
      }).join('') + '</div>';
    }
    /* keep the selected step visible when the rail overflows on phones */
    function revealTab() {
      var r = el.querySelector('.dpr-rail'); if (!r) return;
      var b = r.querySelector('.dpr-tab[aria-pressed="true"]'); if (!b) return;
      if (b.offsetLeft < r.scrollLeft) r.scrollLeft = b.offsetLeft - 8;
      else if (b.offsetLeft + b.offsetWidth > r.scrollLeft + r.clientWidth) r.scrollLeft = b.offsetLeft + b.offsetWidth - r.clientWidth + 8;
    }
    function money(n) { return isFinite(n) ? '₹' + Math.round(n).toLocaleString('en-IN') : '—'; }
    function moneyP(n) { return isFinite(n) ? 'Rs ' + Math.round(n).toLocaleString('en-IN') : '—'; }
    function themeColors() {
      var cs = getComputedStyle(el);
      function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; }
      return { text: v('--dpr-ink', '#1D1D1F'), muted: v('--dpr-muted', '#6E6E73'), grid: v('--dpr-line', 'rgba(0,0,0,.08)'), indigo: v('--dpr-acc', '#0071E3'), amber: '#86868B', teal: v('--dpr-pos', '#0B7A3E'), rose: v('--dpr-neg', '#C9252B') };
    }
    /* Series colours in the studio palette: accent, ink, tan, green, stone — theme-aware. */
    function seriesColors() {
      var c = themeColors(), dk = (document.documentElement.getAttribute('data-theme') || '').indexOf('dark') >= 0;
      return dk ? ['#0A84FF', '#F5F5F7', '#64D2FF', '#30D158', '#A1A1A6', '#FF9F0A'] : ['#0071E3', '#1D1D1F', '#5AC8FA', '#0B7A3E', '#86868B', '#FF9500'];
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
    function faqSecHtml(id, title) {
      return '<section class="ab-section" aria-labelledby="' + id + 'Title"><h3 class="ab-card-title" id="' + id + 'Title" style="text-align:center">' + title + '</h3><div id="' + id + '" class="fqg-host"></div></section>';
    }
    var TPL_FAQ = [
      { q: 'What are these templates and checklists for?', a: 'They are general bank-document outlines for the PMEGP, Mudra and MSME project-report routes. Each card lists the documents a lender typically asks for at application, and each can be downloaded as a PDF for offline reference.' },
      { q: 'Are these official government or bank forms?', a: 'No. No official forms are reproduced here. The exact format, annexures and numbering depend on the scheme portal, bank and state nodal agency, so always use the current official form from the portal or branch.' },
      { q: 'How do I download a checklist?', a: 'Click Download PDF on any checklist card. The PDF is generated in your browser from the checklist items with the site header and disclaimer; nothing is uploaded or stored on a server.' },
      { q: 'Do these checklists guarantee loan approval?', a: 'No. They only help you gather documents; eligibility, subsidy and sanction are decided by the lender or nodal agency under the scheme rules. Use the PMEGP, Mudra or MSME workbench to draft the project figures first.' },
      { q: 'Which scheme workbench should I start with?', a: 'For a new manufacturing or service unit under PMEGP, start with the PMEGP DPR workbench. For micro-enterprise loans under PMMY, use the Mudra Loan DPR workbench. For CGTMSE, PM Vishwakarma or PM-FME cases, use MSME & Others. The checklists then help you assemble the paperwork.' }
    ];
    var DPR_FQ_SETS = {
      pmegp: { prefix: 'pm', items: FAQ_QA, cats: [{ id: 'c1', label: 'Margin money' }, { id: 'c2', label: 'Project cost' }, { id: 'c3', label: 'Subsidy TDR' }, { id: 'c4', label: 'Eligibility & collateral' }], catOf: ['c1', 'c2', 'c3', 'c4', 'c4'], aria: 'PMEGP FAQ categories', search: 'Search PMEGP questions' },
      mudra: { prefix: 'mu', items: MUDRA_FAQ, cats: [{ id: 'c1', label: 'Loan categories' }, { id: 'c2', label: 'Collateral' }, { id: 'c3', label: 'Interest & card' }, { id: 'c4', label: 'Eligibility & where' }], catOf: ['c1', 'c2', 'c3', 'c3', 'c4'], aria: 'Mudra FAQ categories', search: 'Search Mudra questions' },
      msme: { prefix: 'ms', items: function () { return MSME_FAQ; }, cats: [{ id: 'c1', label: 'CGTMSE cover' }, { id: 'c2', label: 'PM Vishwakarma' }, { id: 'c3', label: 'PM-FME subsidy' }], catOf: ['c1', 'c1', 'c1', 'c2', 'c3'], aria: 'MSME FAQ categories', search: 'Search MSME questions' },
      tpl: { prefix: 'tpl', items: TPL_FAQ, cats: [{ id: 'c1', label: 'Using checklists' }, { id: 'c2', label: 'Official forms' }, { id: 'c3', label: 'Downloads' }, { id: 'c4', label: 'Which scheme' }], catOf: ['c1', 'c2', 'c3', 'c1', 'c4'], aria: 'Checklist FAQ categories', search: 'Search checklist questions' }
    };
    function mountFaq(id, key) {
      var host = document.getElementById(id), set = DPR_FQ_SETS[key];
      if (!host || !set || !root.SHFaqGlass) return;
      var items = typeof set.items === 'function' ? set.items() : set.items;
      root.SHFaqGlass.mount(host, { prefix: set.prefix, items: items, cats: set.cats, catOf: set.catOf, aria: set.aria, search: set.search });
    }
    function renderSub(sub) {
      active = sub;
      var titles = { 'pmegp-dpr': ['PMEGP DPR', 'Bankability workbench for KVIC / PMEGP margin-money subsidy projects.'], 'mudra-dpr': ['Mudra Loan DPR', 'PMMY workbench: tier caps, Mudra Card split, daily break-even, DSCR and bank-ready PDF.'], 'msme-others': ['MSME & Others', 'MSME term-loan CMA workbench: CGTMSE cover, Stand-Up India, PM Vishwakarma, PM-FME and state subsidy math.'], 'templates-checklists': ['Templates & Checklists', 'Ready-to-download formats and bank document checklists.'] };
      $('#prTitle').textContent = titles[sub][0]; $('#prSub').textContent = titles[sub][1];
      killAll();
      if (sub === 'pmegp-dpr') renderWorkbench(); else if (sub === 'mudra-dpr') renderMudra(); else if (sub === 'msme-others') renderMsme(); else if (sub === 'templates-checklists') renderTemplates(); else renderGenerator(sub);
    }
    function renderWorkbench() {
      loadDraft();
      $('#prBody').innerHTML =
        '<div class="dpr-shell">' + metaRow('pmNote', pmNote()) + rail(TOOL_PILLS, 'pmtool', tool, 'PMEGP workbench steps') + '</div>' +
        '<div id="pmBody" class="dpr-body"></div>' +
        '<div class="dpr-actions"><button class="ab-btn ab-btn-primary" type="button" id="pmPdf">Download 8-page DPR (PDF)</button><button class="ab-btn" type="button" id="pmReset">Reset draft</button></div>' +
        '<p class="ab-disclaimer">' + esc(SCHEMES['pmegp-dpr'].note) + ' All figures are browser-computed drafts for discussion with your bank and the KVIC/DIC office — not an official sanction or filing.</p>' +
        '<script type="application/ld+json" id="pmLd">' + JSON.stringify(ldJson()) + '</' + 'script>';
      $('#prBody').insertAdjacentHTML('beforeend', faqSecHtml('pmFaq', 'PMEGP DPR rules, in plain terms'));
      mountFaq('pmFaq', 'pmegp');
      markPills(); renderTool();
    }
    function pmNote() { return 'Subsidy ' + subsidyPct() + '% · own contribution ' + ownPct() + '% · ceiling ' + (state.kind === 'service' ? '₹20L service' : '₹50L manufacturing'); }
    function ldJson() {
      return { '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebApplication', name: 'SaralHelp PMEGP DPR & Bankability Workbench', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Browser-computed PMEGP project report: margin-money subsidy (15/25/35%), means of finance, 5-year CMA projections, DSCR, break-even, amortisation with subsidy TDR and eligibility checks.' },
        { '@type': 'HowTo', name: 'Prepare a bankable PMEGP DPR', step: TOOL_PILLS.map(function (p, i) { return { '@type': 'HowToStep', position: i + 1, name: p[1], text: 'Use the ' + p[1] + ' tool in the workbench to complete this step of the DPR.' }; }) },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ] };
    }
    function markPills() {
      el.querySelectorAll('[data-pmtool]').forEach(function (b) { var on = b.getAttribute('data-pmtool') === tool; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      revealTab();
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
      $('#pmBody').innerHTML = '<div class="ab-verdict ' + (dscrV >= 1.5 && !over ? '' : 'is-neg') + '"><p class="dpr-vk">Bankability verdict</p><p class="dpr-vt">' + esc(verdict) + '</p></div>' +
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
    function kpiTxt(k, txt, sub, acc) { return '<div class="ab-kpi" data-accent="' + acc + '"><div class="ab-kpi-k">' + esc(k) + '</div><div class="ab-kpi-v ab-kpi-v-txt">' + esc(txt) + '</div><div class="ab-kpi-sub">' + esc(sub) + '</div></div>'; }
    function row(label, val, bad) { return '<tr><td>' + esc(label) + '</td><td class="ab-right" style="color:' + (bad ? 'var(--dpr-neg,#C9252B)' : 'var(--dpr-pos,#0B7A3E)') + '">' + esc(val) + '</td></tr>'; }
    function inL(n) { return n >= 100000 ? (n / 100000).toFixed(1).replace(/\.0$/, '') + 'L' : Math.round(n).toLocaleString('en-IN'); }
    function drawCostChart(m) {
      var cv = document.getElementById('pmCost'); if (!root.Chart || !cv) return;
      killChart('cost'); var col = themeColors();
      charts.cost = new root.Chart(cv, { type: 'doughnut', data: { labels: ['Plant & machinery', 'Building', 'Furniture', 'Pre-operative', 'WC margin'], datasets: [{ data: [m.pm, m.b, m.f, m.pre, m.wc], backgroundColor: seriesColors(), borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + money(c.raw); } } } } } });
    }
    function drawMofChart(m) {
      var cv = document.getElementById('pmMof'); if (!root.Chart || !cv) return;
      killChart('mof'); var col = themeColors();
      charts.mof = new root.Chart(cv, { type: 'bar', data: { labels: ['Project cost'], datasets: [
        { label: 'Own contribution ' + m.op + '%', data: [m.own], backgroundColor: seriesColors()[2] },
        { label: 'Subsidy ' + m.sp + '% (TDR)', data: [m.subsidy], backgroundColor: seriesColors()[0] },
        { label: 'Term loan', data: [m.tl], backgroundColor: seriesColors()[1] }] },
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
      var note = document.getElementById('pmNote');
      if (note) note.textContent = pmNote();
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
        { label: 'Turnover', data: pl.out.map(function (r) { return Math.round(r.turn); }), borderColor: col.indigo, backgroundColor: 'rgba(192,65,26,.12)', fill: true, tension: .3, pointRadius: 0, borderWidth: 2 },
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
    /* Uniform PDF chrome (finance-wide wave): teal brand band, cover page for multi-section
       documents, footer page n-of-m via SHCore.pdfFoot. Teal/ink/mute match finance-core v4. */
    function dprBand(doc) {
      doc.setFillColor(15, 118, 110); doc.rect(0, 0, 595, 6, 'F');
      doc.setFont('helvetica', 'bold'); doc.setTextColor(15, 118, 110); doc.setFontSize(10); doc.text('SARALHELP', 40, 26);
      doc.setTextColor(0); doc.setFont('helvetica', 'normal');
    }
    function dprCover(doc, title, sub) {
      dprBand(doc);
      var lines = doc.splitTextToSize(String(title), 500);
      doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 41, 59); doc.setFontSize(21);
      lines.forEach(function (a, i) { doc.text(a, 40, 150 + i * 26); });
      var ty = 150 + lines.length * 26;
      doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139); doc.setFontSize(10);
      doc.text(doc.splitTextToSize(String(sub), 480), 40, ty + 10);
      doc.text('Draft prepared ' + new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' · 100% browser-computed · not an official filing', 40, 700);
      doc.setTextColor(0);
    }
    function buildPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var m = model(), pl = m.pl, doc = new J({ unit: 'pt', format: 'a4' }), y = 0;
      dprCover(doc, 'PMEGP — Draft Project Report', 'Activity: ' + state.kind + ' · Location: ' + state.area + ' · Category: ' + state.cat + ' · ' + (state.unit || 'Proposed unit'));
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
      C.pdfFoot({ doc: doc }, 'PMEGP draft project report — not a sanction, filing or official document. Verify independently.');
      doc.save('pmegp-dpr-' + (state.unit || 'draft').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.pdf');
      C.toast('8-page PMEGP DPR downloaded');
    }


    /* ---------- Mudra (PMMY) workbench ---------- */
    var MD_KEY = 'sh-dpr-mudra-draft-v7', MCK_KEY = 'sh-dpr-mudra-ck-v7';
    var MU_TOOLS = [['presets', 'Business presets'], ['builder', 'DPR builder'], ['cash', 'Daily cash-flow'], ['proj', 'Projections & DSCR'], ['card', 'Card vs Term'], ['banks', 'Bank rates'], ['docs', 'PDF & checklist']];
    var mtool = 'builder', muSector = 'all', muQ = '', mstate = null, mSaveT = 0;
    function mDefault() {
      var p = MUDRA_BIZ[0];
      return { tier: 'kishore', biz: p.n, prop: 'Applicant name', stateO: 'Odisha', entity: 'proprietor', stage: 'new', repaid: false,
        mach: p.eq.map(function (r) { return [r[0], r[1]]; }), stock: p.stock, daily: p.daily, days: 26, gm: p.gm,
        rent: p.rent, staff: p.staff, power: p.power, rate: 10.5, tenure: 5, util: 75, growth: 8,
        marginPct: 10, age18: true, nonfarm: true, nodefault: true, docs: false };
    }
    function mSaveNow() { try { localStorage.setItem(MD_KEY, JSON.stringify(mstate)); } catch (e) {} }
    function mSave() { clearTimeout(mSaveT); mSaveT = setTimeout(mSaveNow, 300); }
    function mLoad() {
      if (mstate) return;
      try { var raw = localStorage.getItem(MD_KEY); mstate = raw ? JSON.parse(raw) : null; } catch (e) { mstate = null; }
      if (!mstate || typeof mstate !== 'object' || !Array.isArray(mstate.mach) || !mstate.mach.length) mstate = mDefault();
    }
    function mLoadCk() { try { return JSON.parse(localStorage.getItem(MCK_KEY) || '{}'); } catch (e) { return {}; } }
    function mSaveCk(o) { try { localStorage.setItem(MCK_KEY, JSON.stringify(o)); } catch (e) {} }
    function mTierObj() { return MUDRA_TIERS.filter(function (t) { return t.k === mstate.tier; })[0] || MUDRA_TIERS[1]; }
    function mMarginPct() { return Math.max(0, C.num(mstate.marginPct)); }
    function mModel() {
      var eq = mstate.mach.reduce(function (a, r) { return a + Math.max(0, C.num(r[1])); }, 0);
      var stock = Math.max(0, C.num(mstate.stock)), total = eq + stock;
      var T = mTierObj(), cap = T.cap;
      var marginAmt = Math.min(total, total * mMarginPct() / 100);
      var termLoan = Math.max(0, eq - marginAmt), cc = stock, exposure = termLoan + cc;
      var rate = Math.max(0.5, C.num(mstate.rate)), yrs = Math.max(1, Math.round(C.num(mstate.tenure)));
      var emi = E.emi(termLoan, rate, yrs * 12);
      var util = Math.min(100, Math.max(0, C.num(mstate.util)));
      var ccIntM = cc * util / 100 * rate / 1200;
      var daily = Math.max(0, C.num(mstate.daily)), days = Math.max(1, Math.round(C.num(mstate.days)));
      var salesM = daily * days, gm = C.num(mstate.gm);
      var cogs = salesM * (100 - gm) / 100, gross = salesM - cogs;
      var opex = Math.max(0, C.num(mstate.rent)) + Math.max(0, C.num(mstate.staff)) + Math.max(0, C.num(mstate.power));
      var netB = gross - opex - ccIntM, netA = netB - emi;
      var beDaily = days * gm / 100 > 0 ? (opex + emi + ccIntM) / (days * gm / 100) : 0;
      var cushion = daily > 0 ? (daily - beDaily) / daily * 100 : 0;
      var dscr = emi + ccIntM > 0 ? netB / (emi + ccIntM) : 0;
      var dep = eq * 0.15;
      var out = [];
      for (var y = 1; y <= 5; y++) {
        var rev = salesM * 12 * Math.pow(1 + C.num(mstate.growth) / 100, y - 1);
        var opY = opex * 12 * Math.pow(1.05, y - 1);
        var gr = rev - rev * (100 - gm) / 100;
        var net = gr - opY - ccIntM * 12 - emi * 12;
        out.push({ yr: y, rev: rev, gp: gr, opex: opY, ccInt: ccIntM * 12, dep: dep, emi: emi * 12, net: net, dscr: emi + ccIntM > 0 ? (net + dep) / (emi * 12 + ccIntM * 12) : 0 });
      }
      var payback = netA > 0 ? total / (netA * 12) : 0;
      return { eq: eq, stock: stock, total: total, T: T, cap: cap, marginAmt: marginAmt, termLoan: termLoan, cc: cc, exposure: exposure,
        emi: emi, ccIntM: ccIntM, salesM: salesM, cogs: cogs, gross: gross, opex: opex, netB: netB, netA: netA, beDaily: beDaily, cushion: cushion, dscr: dscr, out: out, payback: payback, dep: dep };
    }
    function renderMudra() {
      mLoad();
      var T = mTierObj();
      $('#prBody').innerHTML =
        '<div class="dpr-shell">' + metaRow('muNote', 'Tier ' + T.n + ' · ' + T.band + ' · CGFMU collateral-free', 'Auto-saved on this device') +
        '<p class="dpr-lbl">Loan tier</p><div class="dpr-seg">' + MUDRA_TIERS.map(function (t) {
          return '<button type="button" class="ab-pill" data-mutier="' + t.k + '" title="' + esc(t.note) + '">' + t.n + ' · ' + t.band + '</button>';
        }).join('') + '</div>' +
        '<div class="ab-kpis" id="muKpis"></div>' +
        rail(MU_TOOLS, 'mutool', mtool, 'Mudra workbench steps') + '</div>' +
        '<div id="muBody"></div>' +
        '<div class="dpr-actions"><button class="ab-btn ab-btn-primary" type="button" id="muPdf">Download Mudra DPR (PDF)</button><button class="ab-btn" type="button" id="muPdf1">1-Page Application Summary</button><button class="ab-btn" type="button" id="muReset">Reset draft</button></div>' +
        '<p class="ab-disclaimer">' + esc(SCHEMES['mudra-dpr'].note) + ' Interest rates shown are indicative compiled ranges — confirm the card rate with the lender. This is a browser-computed draft for your bank discussion, not a sanction or official filing.</p>' +
        '<script type="application/ld+json" id="muLd">' + JSON.stringify(ldJsonM()) + '</' + 'script>';
      $('#prBody').insertAdjacentHTML('beforeend', faqSecHtml('muFaq', 'Mudra loan rules, in plain terms'));
      mountFaq('muFaq', 'mudra');
      markMuPills(); renderMuKpis(); renderMTool();
    }
    function ldJsonM() {
      return { '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebApplication', name: 'SaralHelp Mudra Loan DPR Workbench', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Browser-computed PMMY Mudra project report: Shishu/Kishore/Tarun/Tarun Plus tier caps, term-loan vs Mudra Card split, daily break-even sales, monthly cash-flow, 5-year DSCR projections and collateral-free CGFMU guidance.' },
        { '@type': 'LoanOrCredit', name: 'PMMY Mudra Loan (Shishu, Kishore, Tarun, Tarun Plus)', amount: { '@type': 'MonetaryAmount', currency: 'INR', minValue: 10000, maxValue: 2000000 }, collateralRequirement: 'Collateral-free; CGFMU guarantee cover up to ₹20 lakh (extended to 31 March 2031)', interestRate: 'Indicative 9.4%–18% p.a. depending on lender, category and credit profile', annualPercentageRate: 'Varies by lender MCLR; confirm the card rate with the branch' },
        { '@type': 'FAQPage', mainEntity: MUDRA_FAQ.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ] };
    }
    function markMuPills() {
      el.querySelectorAll('[data-mutier]').forEach(function (b) { var on = b.getAttribute('data-mutier') === mstate.tier; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      el.querySelectorAll('[data-mutool]').forEach(function (b) { var on = b.getAttribute('data-mutool') === mtool; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      revealTab();
    }
    function renderMuKpis() {
      var m = mModel();
      var dscrTxt = m.dscr >= 1.5 ? 'Strong' : m.dscr >= 1.25 ? 'Adequate' : 'Tight';
      var host = document.getElementById('muKpis'); if (!host) return;
      host.innerHTML =
        kpi('Mudra exposure (TL + CC)', m.exposure, 'Tier cap ' + money(m.cap) + (m.exposure > m.cap ? ' — OVER CAP' : ''), m.exposure > m.cap ? 'rose' : 'indigo') +
        kpi('Monthly EMI (term loan)', m.emi, 'Over ' + mstate.tenure + ' yrs @ ' + mstate.rate + '%', 'amber') +
        kpiTxt('Break-even sales', money(m.beDaily) + ' / day', 'Cushion ' + m.cushion.toFixed(0) + '% over your ' + money(C.num(mstate.daily)) + ' estimate', 'teal') +
        kpiTxt('DSCR & readiness', m.dscr.toFixed(2) + '×', dscrTxt + ' · cash-flow DSCR, bank norm ≥ 1.25–1.5', m.dscr >= 1.5 ? 'indigo' : 'rose');
    }
    function renderMTool() {
      if (mtool === 'presets') renderMu0(); else if (mtool === 'builder') renderMu1(); else if (mtool === 'cash') renderMu2(); else if (mtool === 'proj') renderMu3(); else if (mtool === 'card') renderMu4(); else if (mtool === 'banks') renderMu5(); else renderMu6();
    }
    /* Tool 0: business presets */
    function renderMu0() {
      $('#muBody').innerHTML =
        '<div class="ab-card" style="padding:12px 16px"><div class="ab-pill-row">' + MUDRA_CATS.map(function (c) {
          return '<button type="button" class="ab-pill" data-mucat="' + c[0] + '">' + c[1] + '</button>';
        }).join('') + '</div><div class="ab-field" style="margin-top:10px"><label>Search business types</label><input class="ab-input" id="muQ" type="text" value="' + esc(muQ) + '" placeholder="e.g. kirana, salon, dairy"></div></div>' +
        '<div id="muGrid" class="ab-grid-2" style="margin-top:12px">' + muGridHtml() + '</div>';
      markMuCats();
    }
    function markMuCats() {
      el.querySelectorAll('[data-mucat]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mucat') === muSector); });
    }
    function muField(f, label, type, step) {
      var v = mstate[f];
      if (type === 'number') return '<div class="ab-field"><label>' + label + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" data-mu="' + f + '" type="number" min="0" step="' + step + '" value="' + esc(String(v)) + '"></div></div>';
      if (type === 'plain') return '<div class="ab-field"><label>' + label + '</label><input class="ab-input" data-mu="' + f + '" type="text" value="' + esc(String(v)) + '"></div>';
      return '';
    }
    function muRows() {
      return mstate.mach.map(function (r, i) {
        return '<tr><td><input class="ab-input" data-mri="' + i + '" data-mrf="0" type="text" value="' + esc(String(r[0])) + '"></td><td><input class="ab-input" data-mri="' + i + '" data-mrf="1" type="number" min="0" step="5000" value="' + esc(String(r[1])) + '"></td><td><button class="ab-btn ab-btn-sm" type="button" data-mudel="' + i + '" aria-label="Remove row">✕</button></td></tr>';
      }).join('');
    }
    /* Tool 1: DPR builder */
    function renderMu1() {
      var m = mModel();
      $('#muBody').innerHTML =
        '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">Applicant &amp; shop profile</h3><div class="ab-tool-grid" style="margin-top:10px">' +
          muField('biz', 'Business / shop name', 'plain') +
          muField('prop', 'Proprietor / applicant name', 'plain') +
          muField('stateO', 'State', 'plain') +
          '<div class="ab-field"><label>Entity type</label><select class="ab-select" data-mu="entity"><option value="proprietor"' + (mstate.entity === 'proprietor' ? ' selected' : '') + '>Proprietorship</option><option value="partnership"' + (mstate.entity === 'partnership' ? ' selected' : '') + '>Partnership</option></select></div>' +
          '<div class="ab-field"><label>Business stage</label><select class="ab-select" data-mu="stage"><option value="new"' + (mstate.stage === 'new' ? ' selected' : '') + '>New unit</option><option value="existing"' + (mstate.stage === 'existing' ? ' selected' : '') + '>Existing unit</option></select></div>' +
          (mstate.tier === 'tarunplus' ? '<div class="ab-field"><label>Previous Tarun loan repaid successfully?</label><select class="ab-select" data-mu="repaid"><option value="no"' + (!mstate.repaid ? ' selected' : '') + '>No / not yet</option><option value="yes"' + (mstate.repaid ? ' selected' : '') + '>Yes — closure letter available</option></select></div>' : '') +
        '</div>' +
        '<h3 class="ab-card-title" style="margin-top:16px">Equipment / assets (term loan)</h3>' +
        '<div class="ab-table-wrap" style="margin-top:8px"><table class="ab-table"><thead><tr><th>Item</th><th style="width:130px" class="ab-right">Cost (₹)</th><th style="width:40px"></th></tr></thead><tbody id="muMachRows">' + muRows() + '</tbody></table></div>' +
        '<div class="ab-row ab-mt"><button class="ab-btn ab-btn-sm" type="button" id="muAddRow">+ Add item row</button></div>' +
        muField('stock', 'Working capital / inventory stock (Mudra Card CC limit)', 'number', 5000) +
        '</div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Split &amp; means of finance</h3>' +
        '<div class="ab-alert ab-alert-amber" style="margin-top:10px"><span>PMMY tiers are set by loan amount: Shishu up to ₹50,000, Kishore ₹50,001–₹5L, Tarun ₹5,00,001–₹10L, Tarun Plus ₹10L–₹20L. Exposure above the selected tier cap is flagged below.</span></div>' +
        '<div class="ab-grid-2" style="margin-top:10px">' +
        '<div class="ab-chart-box"><canvas id="muSplit"></canvas></div>' +
        '<div class="ab-chart-box"><canvas id="muMof"></canvas></div></div>' +
        '<div class="ab-field" style="margin-top:12px"><label>Promoter margin (' + mMarginPct() + '% — indicative default; margin norms vary by lender and category, confirm with the branch)</label><div class="ab-input-group"><input class="ab-input" data-mu="marginPct" type="number" min="0" max="50" step="1" value="' + esc(String(mstate.marginPct)) + '"><span class="ab-suffix">%</span></div></div>' +
        '<div id="muOut" style="margin-top:12px"></div>' +
        '</div></div>';
      drawMuSplit(m); drawMuMof(m); renderMuOut();
    }
    function renderMuOut() {
      var m = mModel(), notes = '', suggested = MUDRA_TIERS.filter(function (t) { return m.exposure <= t.cap; })[0] || MUDRA_TIERS[3];
      if (m.exposure > m.cap) notes += '<div class="ab-alert ab-alert-rose"><span>Exposure ' + money(m.exposure) + ' exceeds the ' + m.T.n + ' cap of ' + money(m.cap) + ' — reduce the cost or switch to the ' + suggested.n + ' tier.</span></div>';
      if (mstate.tier === 'tarunplus' && !mstate.repaid) notes += '<div class="ab-alert ab-alert-rose"><span>Tarun Plus is only for promoters who availed and successfully repaid a previous Tarun loan — confirm repayment and keep the closure letter ready.</span></div>';
      if (mstate.tier === 'shishu') notes += '<div class="ab-alert ab-alert-amber" style="margin-top:8px"><span>Shishu loans attract zero processing fee at most lenders.</span></div>';
      if (suggested.k !== mstate.tier && m.exposure <= suggested.cap && m.exposure > 0) notes += '<div class="ab-alert ab-alert-amber" style="margin-top:8px"><span>Exposure ' + money(m.exposure) + ' actually falls in the ' + suggested.n + ' band — banks will categorise it there.</span></div>';
      $('#muOut').innerHTML = notes + '<div class="ab-table-wrap"><table class="ab-table"><thead><tr><th>Means of finance</th><th class="ab-right">Amount</th></tr></thead><tbody>' +
        '<tr><td>Equipment / assets (term-loan purpose)</td><td class="ab-right">' + money(m.eq) + '</td></tr>' +
        '<tr><td>Working-capital stock (Mudra Card CC)</td><td class="ab-right">' + money(m.stock) + '</td></tr>' +
        '<tr><td><strong>Total project cost</strong></td><td class="ab-right"><strong>' + money(m.total) + '</strong></td></tr>' +
        '<tr><td>Promoter margin (' + mMarginPct() + '%)</td><td class="ab-right">' + money(m.marginAmt) + '</td></tr>' +
        '<tr><td>Mudra term loan</td><td class="ab-right">' + money(m.termLoan) + '</td></tr>' +
        '<tr><td>Mudra Card CC limit (pay interest only on amount drawn)</td><td class="ab-right">' + money(m.cc) + '</td></tr>' +
        '<tr><td><strong>Total Mudra exposure (TL + CC)</strong></td><td class="ab-right"><strong>' + money(m.exposure) + '</strong></td></tr>' +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">Check: margin + term loan + CC = ' + money(m.marginAmt + m.termLoan + m.cc) + ' · collateral-free under CGFMU ✓</p>';
      renderMuKpis();
    }
    function drawMuSplit(m) {
      var cv = document.getElementById('muSplit'); if (!root.Chart || !cv) return;
      killChart('mSplit'); var col = themeColors();
      charts.mSplit = new root.Chart(cv, { type: 'doughnut', data: { labels: ['Equipment (term loan)', 'Stock / WC (CC)'], datasets: [{ data: [m.eq, m.stock], backgroundColor: [col.indigo, col.teal], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + money(c.raw); } } } } } });
    }
    function drawMuMof(m) {
      var cv = document.getElementById('muMof'); if (!root.Chart || !cv) return;
      killChart('mMof'); var col = themeColors();
      charts.mMof = new root.Chart(cv, { type: 'bar', data: { labels: ['Project cost'], datasets: [
        { label: 'Promoter margin', data: [m.marginAmt], backgroundColor: col.indigo },
        { label: 'Mudra term loan', data: [m.termLoan], backgroundColor: col.amber },
        { label: 'Mudra Card CC', data: [m.cc], backgroundColor: col.teal }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
        scales: { x: { stacked: true, ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } }, y: { stacked: true, display: false } } } });
    }
    /* Tool 2: daily sales & monthly cash-flow */
    function renderMu2() {
      $('#muBody').innerHTML =
        '<div class="ab-card"><h3 class="ab-card-title">Daily sales assumptions</h3><div class="ab-tool-grid" style="margin-top:10px">' +
        muField('daily', 'Expected daily sales (₹)', 'number', 100) +
        muField('days', 'Working days per month', 'number', 1).replace('<span class="ab-prefix">₹</span>', '') +
        muField('gm', 'Gross profit margin (% of sales)', 'number', 1).replace('<span class="ab-prefix">₹</span>', '') +
        muField('rent', 'Monthly shop rent (₹)', 'number', 500) +
        muField('staff', 'Monthly staff wages (₹)', 'number', 500) +
        muField('power', 'Monthly electricity & utilities (₹)', 'number', 250) +
        muField('growth', 'Sales growth per year (%)', 'number', 1).replace('<span class="ab-prefix">₹</span>', '') +
        '</div><div id="muCashOut"></div></div>';
      updateMu2Out();
    }
    function updateMu2Out() {
      var m = mModel();
      $('#muCashOut').innerHTML =
        '<div class="ab-verdict ab-mt">Your shop breaks even at ' + money(m.beDaily) + '/day of sales — you plan ' + money(C.num(mstate.daily)) + '/day, leaving a ' + (m.cushion >= 0 ? m.cushion.toFixed(0) + '% safety cushion.' : 'shortfall of ' + Math.abs(m.cushion).toFixed(0) + '% — raise margins, cut costs or negotiate the EMI.') + '</div>' +
        '<div class="ab-chart-box ab-mt" style="height:320px"><canvas id="muFlow"></canvas></div>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Monthly cash flow</th><th class="ab-right">Amount</th></tr></thead><tbody>' +
        wfRow('Monthly sales (' + C.num(mstate.days) + ' days × ' + money(C.num(mstate.daily)) + ')', m.salesM) +
        wfRow('− Cost of goods sold (' + (100 - C.num(mstate.gm)) + '%)', -m.cogs) +
        wfRow('− Rent + staff + electricity', -m.opex) +
        wfRow('− CC interest on drawn stock (' + mstate.util + '% of ' + money(m.cc) + ')', -m.ccIntM) +
        wfRow('− Term-loan EMI', -m.emi) +
        '<tr><td><strong>Net monthly take-home profit</strong></td><td class="ab-right" style="font-weight:700;color:' + (m.netA >= 0 ? 'var(--ab-teal,#0d9488)' : 'var(--ab-rose,#e11d48)') + '">' + money(m.netA) + '</td></tr>' +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">Annual take-home ' + money(m.netA * 12) + ' · payback on project cost ≈ ' + (m.payback > 0 ? m.payback.toFixed(1) + ' years' : 'not achievable at these margins') + '.</p>';
      drawMuFlow(m);
    }
    function wfRow(l, v) { return '<tr><td>' + esc(l) + '</td><td class="ab-right" style="color:' + (v >= 0 ? 'inherit' : 'var(--ab-rose,#e11d48)') + '">' + money(v) + '</td></tr>'; }
    function drawMuFlow(m) {
      var cv = document.getElementById('muFlow'); if (!root.Chart || !cv) return;
      killChart('mFlow'); var col = themeColors();
      var cum = m.salesM, pts = [];
      pts.push({ l: 'Sales', d: [0, m.salesM], c: col.indigo });
      var ded = [['− Cost of goods', m.cogs, col.rose], ['− Rent/Staff/Power', m.opex, col.rose], ['− CC interest', m.ccIntM, col.rose], ['− EMI', m.emi, col.rose]];
      ded.forEach(function (x) { pts.push({ l: x[0], d: [cum - x[1], cum], c: x[2] }); cum -= x[1]; });
      pts.push({ l: 'Net take-home', d: [Math.min(0, cum), Math.max(0, cum)], c: col.teal });
      charts.mFlow = new root.Chart(cv, { type: 'bar', data: { labels: pts.map(function (x) { return x.l; }), datasets: [{ data: pts.map(function (x) { return x.d; }), backgroundColor: pts.map(function (x) { return x.c; }), borderRadius: 3, borderSkipped: false, maxBarThickness: 46 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw[1] - c.raw[0]) + (c.label === 'Sales' ? '' : ' deducted'); } } } },
        scales: { x: { ticks: { color: col.muted, font: { size: 9 }, maxRotation: 40 }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } } } } });
    }
    /* Tool 3: projections & DSCR gauge */
    function renderMu3() {
      var m = mModel();
      var band = m.dscr >= 1.5 ? 'Emerald strong — comfortably clears appraisal' : m.dscr >= 1.25 ? 'Amber adequate — most Mudra lenders accept ≥1.25' : 'Rose tight — improve margins, extend tenure or trim the loan';
      $('#muBody').innerHTML =
        '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">Repayment comfort</h3>' +
        '<div class="ab-chart-box ab-mt" style="height:230px;position:relative"><canvas id="muGauge"></canvas><div style="position:absolute;left:0;right:0;bottom:6%;text-align:center"><div style="font-size:24px;font-weight:700">' + m.dscr.toFixed(2) + '×</div><div class="ab-small ab-muted">cash-flow DSCR</div></div></div>' +
        '<div class="ab-verdict ab-mt">' + esc(band) + '</div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">DSCR = monthly cash profit before debt ÷ monthly debt service (EMI + CC interest). Micro-credit appraisals typically want ≥1.25×, comfortable files show ≥1.5×.</p></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">5-year revenue vs surplus</h3><div class="ab-chart-box ab-mt" style="height:280px"><canvas id="muProj"></canvas></div></div>' +
        '</div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Projected profitability (annual, cash-flow basis)</h3><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Year</th><th class="ab-right">Revenue</th><th class="ab-right">Gross profit</th><th class="ab-right">Opex</th><th class="ab-right">CC interest</th><th class="ab-right">Dep.</th><th class="ab-right">EMI paid</th><th class="ab-right">Net surplus</th><th class="ab-right">DSCR</th></tr></thead><tbody>' +
        m.out.map(function (r) { return '<tr><td>Y' + r.yr + '</td>' + [r.rev, r.gp, r.opex, r.ccInt, r.dep, r.emi, r.net].map(function (x) { return '<td class="ab-right">' + money(x) + '</td>'; }).join('') + '<td class="ab-right" style="font-weight:600;color:' + (r.dscr >= 1.5 ? 'var(--ab-teal,#0d9488)' : r.dscr >= 1.25 ? 'var(--ab-amber,#d97706)' : 'var(--ab-rose,#e11d48)') + '">' + r.dscr.toFixed(2) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">Revenue grows ' + mstate.growth + '% p.a.; operating costs assumed to rise 5% p.a.; depreciation at 15% WDV on equipment. Projections are pre-tax — add GST and income-tax dues if the branch asks for a taxed projection.</p></div>';
      drawMuGauge(m); drawMuProj(m);
    }
    function drawMuGauge(m) {
      var cv = document.getElementById('muGauge'); if (!root.Chart || !cv) return;
      killChart('mGauge'); var col = themeColors();
      var v = Math.min(2, Math.max(0, m.dscr));
      var good = m.dscr >= 1.5 ? col.teal : m.dscr >= 1.25 ? col.amber : col.rose;
      charts.mGauge = new root.Chart(cv, { type: 'doughnut', data: { datasets: [{ data: [v, 2 - v], backgroundColor: [good, col.grid], borderWidth: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, rotation: 270, circumference: 180, cutout: '76%', plugins: { legend: { display: false }, tooltip: { enabled: false } } } });
    }
    function drawMuProj(m) {
      var cv = document.getElementById('muProj'); if (!root.Chart || !cv) return;
      killChart('mProj'); var col = themeColors();
      charts.mProj = new root.Chart(cv, { data: { labels: m.out.map(function (r) { return 'Yr ' + r.yr; }), datasets: [
        { type: 'bar', label: 'Revenue', data: m.out.map(function (r) { return Math.round(r.rev); }), backgroundColor: 'rgba(192,65,26,.75)', borderRadius: 4, maxBarThickness: 34 },
        { type: 'line', label: 'Net surplus', data: m.out.map(function (r) { return Math.round(r.net); }), borderColor: col.teal, fill: false, tension: .3, pointRadius: 3, borderWidth: 2 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
        scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } } } } });
    }
    /* Tool 4: Mudra Card vs term-loan optimizer */
    function renderMu4() {
      $('#muBody').innerHTML =
        '<div class="ab-card"><h3 class="ab-card-title">Term loan vs Mudra Card — interest optimiser</h3>' +
        '<p class="ab-small ab-muted" style="margin:8px 0 0">A term loan charges interest on the full sanctioned amount from day one. A Mudra Card cash-credit limit charges interest only on what you actually draw for stock — so inventory funding is usually cheaper on the card.</p>' +
        '<div class="ab-field" style="margin-top:12px"><label>Average utilisation of the CC limit (you pay interest only on this share)</label><div class="ab-input-group"><input class="ab-input" data-mu="util" type="number" min="0" max="100" step="5" value="' + esc(String(mstate.util)) + '"><span class="ab-suffix">%</span></div></div>' +
        '<div id="muCardOut"></div></div>';
      updateMu4Out();
    }
    function updateMu4Out() {
      var m = mModel();
      var rate = Math.max(0.5, C.num(mstate.rate)), yrs = Math.max(1, Math.round(C.num(mstate.tenure)));
      // scenario A: whole stock funded inside the term loan
      var emiA = E.emi(m.termLoan + m.stock, rate, yrs * 12);
      var intA = emiA * yrs * 12 - (m.termLoan + m.stock);
      // scenario B: stock on Mudra Card CC (interest only on drawn %), equipment on term loan
      var intB = E.emi(m.termLoan, rate, yrs * 12) * yrs * 12 - m.termLoan + m.cc * C.num(mstate.util) / 100 * rate / 100 * yrs;
      var saved = intA - intB;
      $('#muCardOut').innerHTML =
        '<div class="ab-kpis ab-mt">' +
        kpi('Scenario A — all term loan (stock included)', intA, 'Interest over ' + yrs + ' yrs on ' + money(m.termLoan + m.stock) + ' @ ' + mstate.rate + '%', 'rose') +
        kpi('Scenario B — equipment TL + stock on Mudra Card', intB, 'Interest over ' + yrs + ' yrs · ' + mstate.util + '% CC utilisation', 'teal') +
        kpi('Interest saved by using the Mudra Card', Math.max(0, saved), 'Over the full ' + yrs + '-yr tenure @ ' + mstate.rate + '%', 'indigo') + '</div>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Funding split</th><th class="ab-right">Amount</th></tr></thead><tbody>' +
        '<tr><td>Term loan (equipment − margin)</td><td class="ab-right">' + money(m.termLoan) + '</td></tr>' +
        '<tr><td>Mudra Card CC limit (stock)</td><td class="ab-right">' + money(m.cc) + '</td></tr>' +
        '<tr><td>CC interest paid per month at ' + mstate.util + '% utilisation</td><td class="ab-right">' + money(m.ccIntM) + '</td></tr>' +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">CC limits are renewable annually and subject to stock verification; the RuPay Mudra Card lets you draw and repay daily — ideal for grocery, pharma and hardware stock cycles.</p>';
    }
    /* Tool 5: bank rate comparator + eligibility */
    function renderMu5() {
      var m = mModel();
      $('#muBody').innerHTML =
        '<div class="ab-card"><h3 class="ab-card-title">Indicative Mudra rates — 2026 compiled ranges</h3>' +
        '<p class="ab-small ab-muted" style="margin:8px 0 0">Compiled from IIFL Finance and MudraBank 2026 comparison pages; rates are set by each lender\u2019s MCLR and your profile. Always confirm the current card rate with the branch before applying.</p>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Lender</th><th class="ab-right">Indicative range (p.a.)</th><th>Max tenure</th><th>Processing fee</th><th></th></tr></thead><tbody>' +
        MUDRA_BANKS.map(function (b, i) {
          return '<tr><td>' + esc(b.n) + '</td><td class="ab-right">' + (b.lo ? b.lo.toFixed(2) + '% – ' + b.hi.toFixed(2) + '%' : '—') + '</td><td>' + esc(b.ten) + '</td><td>' + esc(b.fee) + '</td><td>' + (b.lo ? '<button class="ab-btn ab-btn-sm" type="button" data-muload="' + i + '">Load rate →</button>' : '') + '</td></tr>';
        }).join('') +
        '</tbody></table></div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">PMMY eligibility & CGFMU collateral-free checker</h3><div class="ab-tool-grid" style="margin-top:10px">' +
        muSel('age18', 'Applicant is 18 or older (up to 65)') +
        muSel('nonfarm', 'Non-corporate, non-farm micro enterprise (allied agri like dairy/poultry counts; core crop farming does not)') +
        muSel('nodefault', 'No defaults on previous bank loans') +
        muSel('docs', 'Udyam / Udyam Assist registration done or planned') +
        '</div><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Check</th><th class="ab-right">Status</th></tr></thead><tbody>' +
        row('Age 18–65', mstate.age18 ? 'Pass' : 'Not eligible', !mstate.age18) +
        row('Eligible activity type', mstate.nonfarm ? 'Pass' : 'Crop farming / corporates are excluded', !mstate.nonfarm) +
        row('Clean repayment record', mstate.nodefault ? 'Pass' : 'Defaults block approval', !mstate.nodefault) +
        row('Udyam / Udyam Assist registration', mstate.docs ? 'Ready' : 'Register free at udyamregistration.gov.in', !mstate.docs) +
        row('Collateral', 'Not required — CGFMU guarantee covers lenders up to ₹20 lakh (to 31.03.2031)', false) +
        row('Tier category for exposure ' + money(m.exposure), m.T.n + ' (' + m.T.band + ')', m.exposure > m.cap) +
        '</tbody></table></div></div>';
    }
    function muSel(f, label) {
      return '<div class="ab-field"><label>' + esc(label) + '</label><select class="ab-select" data-mu="' + f + '"><option value="no"' + (!mstate[f] ? ' selected' : '') + '>No</option><option value="yes"' + (mstate[f] ? ' selected' : '') + '>Yes</option></select></div>';
    }
    /* Tool 6: PDF preview & checklist */
    var MU_CK = ['Aadhaar card', 'PAN card', 'Udyam / Udyam Assist certificate', '6-month bank statement', 'Shop rent agreement / Gumasta / trade licence', 'Equipment quotation(s)', 'Previous Tarun loan closure letter (Tarun Plus only)'];
    function renderMu6() {
      $('#muBody').innerHTML =
        '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">What the bank-ready PDF contains</h3><ol style="margin:10px 0 0 18px;padding:0;color:var(--ab-muted);font-size:13.5px;line-height:1.9">' +
        ['Cover & PMMY tier header (' + mTierObj().n + ' tier, ' + mTierObj().band + ')', 'Applicant profile & business model summary', 'Cost of project (equipment + stock) & means of finance', 'Monthly cash-flow & daily break-even analysis', '3–5 year projected profitability, amortisation & DSCR statement', 'Declaration & CGFMU collateral-free note'].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') +
        '</ol><p class="ab-small ab-muted" style="margin:10px 0 0">Use the PDF buttons below the workbench (visible on every tool) to export.</p></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">JanSamarth submission checklist (saved in this browser)</h3><div style="margin-top:10px;line-height:2">' +
        MU_CK.map(function (x) { return '<label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" data-muck="' + esc(x) + '"' + (mLoadCk()[x] ? ' checked' : '') + '> <span style="font-size:13.5px">' + esc(x) + '</span></label>'; }).join('') +
        '</div><h3 class="ab-card-title" style="margin-top:16px">Official links</h3><div class="ab-row" style="gap:8px;flex-wrap:wrap">' +
        '<a class="ab-btn ab-btn-sm" href="https://www.jansamarth.in" target="_blank" rel="noopener">jansamarth.in ↗</a>' +
        '<a class="ab-btn ab-btn-sm" href="https://udyamregistration.gov.in" target="_blank" rel="noopener">udyamregistration.gov.in ↗</a>' +
        '<a class="ab-btn ab-btn-sm" href="https://www.mudra.org.in" target="_blank" rel="noopener">mudra.org.in ↗</a>' +
        '<a class="ab-btn ab-btn-sm" href="https://www.udyamimitra.in" target="_blank" rel="noopener">udyamimitra.in ↗</a></div></div>' +
        '</div>';
    }
    function useMuPreset(i) {
      var p = MUDRA_BIZ[i]; if (!p) return;
      mstate = { tier: p.tr, biz: p.n, prop: mstate.prop || 'Applicant name', stateO: mstate.stateO || 'Odisha', entity: mstate.entity || 'proprietor', stage: mstate.stage || 'new', repaid: mstate.repaid === true,
        mach: p.eq.map(function (r) { return [r[0], r[1]]; }), stock: p.stock, daily: p.daily, days: mstate.days || 26, gm: p.gm,
        rent: p.rent, staff: p.staff, power: p.power, rate: mstate.rate || 10.5, tenure: mstate.tenure || 5, util: mstate.util || 75, growth: mstate.growth || 8,
        marginPct: p.tr === 'shishu' ? 5 : p.tr === 'kishore' ? 10 : 15, age18: mstate.age18 !== false, nonfarm: mstate.nonfarm !== false, nodefault: mstate.nodefault !== false, docs: mstate.docs === true };
      mSaveNow(); mtool = 'builder'; updateMuShell(); renderMudra();
      C.toast('Preset loaded: ' + p.n + ' (' + p.tr + ' tier)');
    }
    function updateMuShell() {
      var T = mTierObj(), s = $('#prBody').querySelector('.ab-between .ab-small');
      if (s) s.textContent = 'Tier ' + T.n + ' · ' + T.band + ' · CGFMU collateral-free';
    }
    function updateMuGrid() {
      var g = document.getElementById('muGrid'); if (g) g.innerHTML = muGridHtml();
    }

    function muGridHtml() {
      var q = muQ.toLowerCase();
      var list = MUDRA_BIZ.filter(function (p) { return (muSector === 'all' || p.c === muSector) && (!q || (p.n + ' ' + p.d).toLowerCase().indexOf(q) >= 0); });
      if (!list.length) return '<p class="ab-small ab-muted" style="margin-top:12px">No preset matches — build the DPR manually in the builder with your own quotations.</p>';
      return list.map(function (p) {
        var eq = p.eq.reduce(function (a, r) { return a + r[1]; }, 0);
        var tier = MUDRA_TIERS.filter(function (t) { return t.k === p.tr; })[0];
        return '<div class="ab-card" style="box-shadow:none"><div class="ab-between"><h3 class="ab-card-title">' + esc(p.n) + '</h3><span class="ab-badge ab-badge-amber">' + tier.n + '</span></div>' +
          '<p class="ab-small ab-muted" style="margin:6px 0 0">' + esc(p.d) + '</p>' +
          '<div class="ab-table-wrap" style="margin-top:8px"><table class="ab-table"><tbody>' +
          p.eq.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="ab-right">' + money(r[1]) + '</td></tr>'; }).join('') +
          '<tr><td>Inventory stock (CC)</td><td class="ab-right">' + money(p.stock) + '</td></tr>' +
          '<tr><td><strong>Approx. project cost</strong></td><td class="ab-right"><strong>' + money(eq + p.stock) + '</strong></td></tr></tbody></table></div>' +
          '<p class="ab-small ab-muted" style="margin:6px 0 0">₹' + inL(p.daily) + '/day sales · margin ' + p.gm + '% · rent ₹' + inL(p.rent) + '/mo · ' + (p.staff ? 'staff ₹' + inL(p.staff) + '/mo' : 'self-operated') + '</p>' +
          '<div class="ab-row ab-mt"><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" data-muuse="' + MUDRA_BIZ.indexOf(p) + '">Use this business</button></div></div>';
      }).join('');
    }
    /* ---------- Mudra PDF builders ---------- */
    function muPdfHead(doc, first) {
      if (!first) { doc.addPage(); }
      var y = 46; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('PMMY Mudra Loan DPR — ' + (mstate.biz || 'Proposed business'), 40, y); y += 10;
      doc.setFont('helvetica', 'normal'); doc.setDrawColor(200); doc.line(40, y, 555, y); y += 18; doc.setFontSize(10);
      return y;
    }
    function buildMuPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var m = mModel(), doc = new J({ unit: 'pt', format: 'a4' }), y = 0;
      dprCover(doc, 'PMMY Mudra Loan DPR — ' + (mstate.biz || 'Proposed business'), 'Tier ' + m.T.n + ' (' + m.T.band + ') · Applicant: ' + mstate.prop + ' · ' + mstate.stateO);
      function kv(k, v, bold) { var arr = doc.splitTextToSize(String(k), 330); arr.forEach(function (a) { if (y > 790) { doc.addPage(); y = 46; } doc.text(a, 40, y); y += 14; }); var yy = y - 14 * arr.length; doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.text(String(v), 555, yy, { align: 'right' }); doc.setFont('helvetica', 'normal'); }
      function ln(t, size) { doc.setFontSize(size || 10); doc.splitTextToSize(String(t), 515).forEach(function (a) { if (y > 790) { doc.addPage(); y = 46; } doc.text(a, 40, y); y += size === 8 ? 11 : 14; }); y += 3; }
      function title(t) { y = muPdfHead(doc, false); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(t, 40, y); y += 16; doc.setFont('helvetica', 'normal'); }
      // p1 cover + tier header
      doc.setFontSize(15); doc.text('SaralHelp — PMMY Mudra Loan DPR & Bankability Report', 40, 50);
      var T = m.T, d = new Date();
      doc.setFontSize(10);
      doc.text('Tier: ' + T.n + ' (' + T.band + ') · ' + (mstate.entity === 'partnership' ? 'Partnership' : 'Proprietorship') + ' · ' + (mstate.stage === 'new' ? 'New unit' : 'Existing unit') + ' · State: ' + mstate.stateO, 40, 74);
      doc.text('Applicant: ' + mstate.prop + ' · Business: ' + mstate.biz, 40, 92);
      doc.text('Prepared: ' + d.toLocaleDateString('en-IN') + ' · 100% browser-computed · auto-saved locally · not an official filing', 40, 110);
      y = 130;
      ln('Collateral-free under the Credit Guarantee Fund for Micro Units (CGFMU): NCGTC guarantee cover for PMMY loans up to Rs 20 lakh, extended to 31 March 2031. ' + (mstate.tier === 'tarunplus' ? 'Tarun Plus tier — previous Tarun loan repaid: ' + (mstate.repaid ? 'yes, closure letter attached' : 'NOT CONFIRMED') + '.' : ''));
      ln('Key figures', 11);
      kv('Total project cost', moneyP(m.total), true);
      kv('Promoter margin (' + mMarginPct() + '%)', moneyP(m.marginAmt));
      kv('Mudra term loan (equipment)', moneyP(m.termLoan), true);
      kv('Mudra Card CC limit (stock)', moneyP(m.cc));
      kv('Total Mudra exposure', moneyP(m.exposure), true);
      kv('Monthly EMI (term loan)', moneyP(m.emi));
      kv('Break-even daily sales', moneyP(m.beDaily) + ' / day');
      kv('Cash-flow DSCR', m.dscr.toFixed(2) + '×');
      // p2 applicant & business model
      title('1. Applicant profile & business model');
      kv('Business / shop', mstate.biz); kv('Proprietor', mstate.prop); kv('State', mstate.stateO); kv('Entity / stage', (mstate.entity === 'partnership' ? 'Partnership' : 'Proprietorship') + ' · ' + (mstate.stage === 'new' ? 'New unit' : 'Existing unit')); kv('Daily sales expected', moneyP(mstate.daily) + ' × ' + mstate.days + ' days'); kv('Gross margin', mstate.gm + '%');
      y += 6; ln('Business model: ' + (MUDRA_BIZ.filter(function (p) { return p.n === mstate.biz; })[0] || { d: 'As described by the applicant.' }).d, 9);
      // p3 cost & MoF
      title('2. Cost of project & means of finance');
      mstate.mach.forEach(function (r) { kv(r[0] || 'Equipment item', moneyP(Math.max(0, C.num(r[1])))); });
      kv('Inventory / working-capital stock', moneyP(m.stock)); kv('Total project cost', moneyP(m.total), true);
      kv('Promoter margin (' + mMarginPct() + '%)', moneyP(m.marginAmt)); kv('Mudra term loan', moneyP(m.termLoan)); kv('Mudra Card CC limit', moneyP(m.cc)); kv('Total exposure (' + T.n + ' tier)', moneyP(m.exposure), true);
      // p4 cash flow & break-even
      title('3. Monthly cash-flow & daily break-even');
      kv('Monthly sales (' + mstate.days + ' days)', moneyP(m.salesM)); kv('Cost of goods sold', moneyP(-m.cogs)); kv('Rent + staff + power', moneyP(-m.opex)); kv('CC interest (' + mstate.util + '% drawn)', moneyP(-m.ccIntM)); kv('Term-loan EMI', moneyP(-m.emi)); kv('Net monthly take-home', moneyP(m.netA), true);
      y += 6; ln('Break-even: the business covers all fixed costs and debt service at ' + moneyP(m.beDaily) + ' of sales per day. Planned ' + moneyP(mstate.daily) + '/day leaves a ' + (m.cushion >= 0 ? m.cushion.toFixed(0) + '% cushion.' : 'shortfall of ' + Math.abs(m.cushion).toFixed(0) + '% — revise margins or costs.'), 9);
      // p5 projections & DSCR
      title('4. Projected profitability, amortisation & DSCR');
      m.out.forEach(function (r) { ln('Year ' + r.yr + ':  revenue ' + moneyP(r.rev) + ' · gross profit ' + moneyP(r.gp) + ' · opex ' + moneyP(r.opex) + ' · CC interest ' + moneyP(r.ccInt) + ' · depreciation ' + moneyP(r.dep) + ' · EMI ' + moneyP(r.emi) + ' · net surplus ' + moneyP(r.net) + ' · DSCR ' + r.dscr.toFixed(2), 9); });
      y += 4; kv('Cash-flow DSCR (year 1)', m.dscr.toFixed(2) + '×', true); kv('Payback on project cost', m.payback > 0 ? m.payback.toFixed(1) + ' years' : 'not at these margins');
      // p6 declaration & CGFMU
      title('5. Declaration & CGFMU collateral-free note');
      ln('I declare that the information above is true to the best of my knowledge, that the funds will be used solely for the business purpose stated, and that I have not defaulted on any previous bank loan.', 9);
      y += 4; ln('The loan is collateral-free under PMMY; the lender receives guarantee cover from CGFMU (NCGTC) for loans up to Rs 20 lakh. Tarun Plus is available only to promoters who have repaid a previous Tarun loan.' + (mstate.tier === 'tarunplus' ? ' Closure letter enclosed.' : ''), 9);
      y += 4; ln('Documents enclosed: ' + MU_CK.filter(function (x) { return mLoadCk()[x]; }).join('; ') || '—', 9);
      y += 8; ln('Draft prepared with the SaralHelp browser workbench for discussion with the bank / JanSamarth portal. Rates are indicative; verify the card rate and current norms with the lender. Not a sanction or official filing.', 8);
      C.pdfFoot({ doc: doc }, 'Mudra draft DPR — not a sanction or official filing. Verify norms with the lender.');
      doc.save('mudra-dpr-' + (mstate.biz || 'draft').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.pdf');
      C.toast('Mudra DPR PDF downloaded');
    }
    function buildMuOnePager() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var m = mModel(), doc = new J({ unit: 'pt', format: 'a4' }), y = 0;
      dprBand(doc);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text('Mudra Loan Application Summary — 1 page', 40, 50); doc.setFont('helvetica', 'normal');
      doc.setFontSize(10); doc.text('Tier ' + m.T.n + ' (' + m.T.band + ') · ' + mstate.biz + ' · Applicant: ' + mstate.prop + ' · ' + mstate.stateO, 40, 72);
      y = 96;
      function kv(k, v, bold) { var arr = doc.splitTextToSize(String(k), 300); arr.forEach(function (a) { doc.text(a, 40, y); y += 13; }); var yy = y - 13 * arr.length; doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.text(String(v), 555, yy, { align: 'right' }); doc.setFont('helvetica', 'normal'); }
      kv('Total project cost', moneyP(m.total), true);
      kv('Promoter margin (' + mMarginPct() + '%)', moneyP(m.marginAmt));
      kv('Mudra term loan requested', moneyP(m.termLoan), true);
      kv('Mudra Card CC limit (working capital)', moneyP(m.cc));
      kv('Tenure / indicative rate', mstate.tenure + ' yrs @ ' + mstate.rate + '% (indicative)');
      kv('Monthly EMI', moneyP(m.emi));
      kv('Daily sales planned', moneyP(mstate.daily) + ' × ' + mstate.days + ' days');
      kv('Monthly take-home after debt service', moneyP(m.netA), true);
      kv('Break-even daily sales', moneyP(m.beDaily));
      kv('Cash-flow DSCR', m.dscr.toFixed(2) + '×', true);
      y += 8; doc.setFontSize(9);
      doc.splitTextToSize('Collateral-free under CGFMU (NCGTC guarantee, PMMY loans up to Rs 20 lakh). Purpose: ' + mstate.mach.map(function (r) { return r[0]; }).join(', ') + ' plus inventory stock. Full DPR attached.', 515).forEach(function (a) { doc.text(a, 40, y); y += 12; });
      y += 6; doc.text('Signature: ____________________    Date: ____________', 40, y + 10);
      C.pdfFoot({ doc: doc }, 'Mudra application summary — indicative figures; verify with the lender.');
      doc.save('mudra-1page-summary.pdf');
      C.toast('1-page application summary downloaded');
    }


  /* ---------- MSME & special schemes data ----------
     Verified facts (Dec 2026):
     CGTMSE: ceiling Rs 10 Cr for banks/FIs from 1 Apr 2025 (circular 250/2024-25); SFB/RRB/SFC/co-op Rs 2 Cr; MFI Rs 50L.
     Coverage 75% standard; 85% micro <=5L; 80% NE/J&K/Ladakh <=50L; 90% women/Agniveer; 85% SC/ST/PwD/transgender/aspirational/ZED; +5pp credit-deficient districts.
     AGF w.e.f. 01.04.2025: <=10L 0.37% | 10-50L 0.55% | 50L-1Cr 0.60% | 1-2Cr 0.85% | 2-5Cr 1.00% | 5-8Cr 1.10% | 8-10Cr 1.20%; 10% concession categories.
     Stand-Up India: Rs 10L-1Cr greenfield, SC/ST or women promoter, extended to 31.03.2031.
     PM Vishwakarma: T1 up to Rs 1L (18 mo) + T2 up to Rs 2L (30 mo) @ 5% fixed (Govt subvention up to 8%); Rs 15k toolkit e-voucher; Rs 500/day stipend; 18 trades; one member per family; no similar-scheme loan in past 5 yrs (repaid Mudra/SVANidhi exempt); CGTMSE portfolio guarantee.
     PM-FME: 35% credit-linked capital subsidy on (plant & machinery + technical civil work), capped Rs 10L/unit; own contribution >=10%.
     Odisha MKUY: capital investment subsidy 40% (general male) / 50% (women, SC/ST, transgender, PwD, agri-allied graduates) on fixed capital excluding land, cap Rs 1 Cr.
     Odisha CMEGP: subsidy 15% urban / 25% rural (general), 25% urban / 35% rural (special), own contribution 10%/5%. */
  var MSME_SCHEMES = [
    { k: 'msme', n: 'General MSME Term Loan + CC', band: 'Up to ₹10 Cr · CGTMSE collateral-free', note: 'Conventional bank term loan plus cash-credit limit. No collateral needed up to the CGTMSE ceiling for micro & small enterprises — medium units need collateral or hybrid cover.' },
    { k: 'sui', n: 'Stand-Up India', band: '₹10 L – ₹1 Cr · greenfield · SC/ST or women', note: 'Composite term loan + working capital for greenfield units (manufacturing, services, trading or allied agri) promoted by SC/ST or women entrepreneurs. Extended to 31 March 2031. At least one SC/ST and one woman borrower per bank branch.' },
    { k: 'vishwakarma', n: 'PM Vishwakarma', band: '₹1 L + ₹2 L @ 5% fixed · 18 artisan trades', note: 'Collateral-free artisan credit: first tranche up to ₹1 lakh over 18 months, second up to ₹2 lakh over 30 months, both at 5% (Government subvention up to 8%). Includes ₹15,000 toolkit e-voucher and ₹500/day training stipend. One member per family; no similar-scheme loan in the past 5 years (fully repaid Mudra/PM SVANidhi loans are exempt).' },
    { k: 'pmfme', n: 'PM-FME (Food Processing)', band: '35% subsidy up to ₹10 L · MoFPI', note: 'Credit-linked capital subsidy of 35% of the eligible project cost — plant & machinery plus technical civil work — capped at ₹10 lakh per individual micro unit, with at least 10% own contribution and the balance as a bank term loan.' },
    { k: 'odisha', n: 'Odisha MKUY / CMEGP', band: 'State capital subsidy up to 50% (MKUY)', note: 'MKUY: 40% capital investment subsidy (general male) / 50% (women, SC/ST, transgender, PwD, agri-allied graduates) on fixed capital excluding land, capped at ₹1 Cr for agri-enterprises including food processing. CMEGP: 15%/25% (general, urban/rural) or 25%/35% (special) margin-money subsidy, 10%/5% own contribution.' },
  ];
  var MSME_CATS = [['all', 'All 20'], ['sui', 'Stand-Up India'], ['pmfme', 'PM-FME'], ['vishwakarma', 'Vishwakarma'], ['msme', 'General MSME']];
  /* 20 presets: n, c (track), d, land, bldg, mach [[item, ₹]], util (misc fixed assets), preop, wc (working capital need),
     turn (year-1 turnover), opm (EBITDA margin %). */
  var MSME_BIZ = [
    { n: 'Modular furniture & woodwork factory', c: 'sui', d: 'Greenfield SC/ST or women-promoted modular furniture unit with CNC panel processing.', land: 2500000, bldg: 9000000, mach: [['CNC panel saw', 8500000], ['Edge-banding machine', 3200000], ['CNC router', 4500000], ['Dust extraction & compressor', 800000]], util: 1200000, preop: 700000, wc: 5500000, turn: 22000000, opm: 16 },
    { n: 'Diagnostic & imaging healthcare centre', c: 'sui', d: 'Greenfield diagnostics with X-ray, ultrasound and pathology lab.', land: 3500000, bldg: 13000000, mach: [['Digital X-ray (DR) system', 6500000], ['Colour doppler ultrasound', 4500000], ['Fully automated pathology analyser', 5500000], ['DG set & medical furniture', 1500000]], util: 1800000, preop: 1200000, wc: 4000000, turn: 18000000, opm: 22 },
    { n: 'Solar EPC & battery assembly unit', c: 'sui', d: 'Rooftop solar EPC with in-house battery pack assembly line.', land: 3000000, bldg: 10000000, mach: [['PV module assembly line', 12000000], ['Lithium cell spot-welding & BMS line', 9000000], ['Solar simulator & IV tester', 3500000]], util: 2500000, preop: 1500000, wc: 9000000, turn: 32000000, opm: 14 },
    { n: 'Boutique hotel / eco-resort', c: 'sui', d: '12-key eco-resort with restaurant and event lawn.', land: 12000000, bldg: 28000000, mach: [['Furnishings, HVAC & kitchen', 9500000], ['Gensets, solar water heating & STP', 4500000], ['Vehicles (utility)', 2200000]], util: 3000000, preop: 1800000, wc: 7000000, turn: 26000000, opm: 24 },
    { n: 'Packaging & corrugated box plant', c: 'sui', d: 'Corrugated sheet-to-box plant serving FMCG and agro clients.', land: 2800000, bldg: 11000000, mach: [['Corrugation machine (2-ply to 5-ply)', 9500000], ['Flexo printing & die-cutting', 6500000], ['Stitching/gluing & bundling line', 3000000], ['Material handling & compressor', 1200000]], util: 1600000, preop: 900000, wc: 7500000, turn: 30000000, opm: 13 },
    { n: 'Cold-pressed edible oil & ghee plant', c: 'pmfme', d: 'Wood-pressed groundnut/sesame oil and desi ghee under own brand.', land: 1500000, bldg: 7000000, mach: [['Wood-press oil expellers (2)', 2800000], ['Ghee kettle, churner & boiler', 2200000], ['Oil filling, capping & labelling', 1600000], ['Cold storage & testing kit', 1800000]], util: 900000, preop: 500000, wc: 3500000, turn: 14000000, opm: 18 },
    { n: 'Dehydrated fruits & vegetables unit', c: 'pmfme', d: 'Solar-assisted dehydration of seasonal produce into packaged snacks.', land: 1200000, bldg: 6000000, mach: [['Cabinet & heat-pump dryers', 3400000], ['Washing, peeling & slicing line', 2200000], ['Pouch packing machines', 1400000], ['Pulveriser & blending', 800000]], util: 700000, preop: 400000, wc: 3000000, turn: 12000000, opm: 19 },
    { n: 'Millet (Shree Anna) snacks & bakery', c: 'pmfme', d: 'Millet-based bakery lines — biscuits, rusks, laddus for retail and Anganwadi supply.', land: 1100000, bldg: 5500000, mach: [['Rotary oven & planetary mixers', 2600000], ['Biscuit moulding & cooling conveyor', 2200000], ['Multi-head packing machines', 1500000]], util: 600000, preop: 350000, wc: 2800000, turn: 10000000, opm: 20 },
    { n: 'Pickle, papad & sauce processing', c: 'pmfme', d: 'Traditional pickle/papad/sauces with FSSAI-compliant packing hall.', land: 1000000, bldg: 5000000, mach: [['Sauce kettle line & pulper', 2200000], ['Papad making & drying machines', 1800000], ['Filling, capping & induction sealers', 1400000], ['Batch mixers & oil presses', 800000]], util: 500000, preop: 300000, wc: 2500000, turn: 9000000, opm: 21 },
    { n: 'Cashew / pulse / dal mill', c: 'pmfme', d: 'Cashew grading and dal-mill processing with colour sorting.', land: 1800000, bldg: 8000000, mach: [['Cashew shelling & grading line', 5500000], ['Dal mill with emery rollers', 2800000], ['Colour sorter (CCD)', 4200000], ['Weighing & bagging', 700000]], util: 1100000, preop: 600000, wc: 5500000, turn: 22000000, opm: 12 },
    { n: 'Carpentry & furniture craft (Vishwakarma)', c: 'vishwakarma', d: 'Master-craftsperson woodwork shop making bespoke furniture.', land: 0, bldg: 0, mach: [['Radial saw & planer', 42000], ['Router, drill & hand tools', 28000], ['Spray booth & compressor', 18000]], util: 0, preop: 12000, wc: 30000, turn: 600000, opm: 28 },
    { n: 'Goldsmith / jewellery workshop', c: 'vishwakarma', d: 'Hallmark-bound jewellery making with customer gold work.', land: 0, bldg: 0, mach: [['Casting & melting set', 55000], ['Rolling mill & wire draw', 30000], ['Polishing, laser-weld & tools', 25000]], util: 0, preop: 10000, wc: 40000, turn: 900000, opm: 30 },
    { n: 'Tailoring & embroidery studio', c: 'vishwakarma', d: 'Bespoke tailoring with computerised embroidery for boutiques.', land: 0, bldg: 0, mach: [['Computerised embroidery machine', 90000], ['Lockstitch & overlock machines (3)', 24000], ['Cutting & finishing tables', 12000]], util: 0, preop: 8000, wc: 25000, turn: 700000, opm: 32 },
    { n: 'Pottery & terracotta craft', c: 'vishwakarma', d: 'Studio pottery and terracotta decor for retail and export.', land: 0, bldg: 0, mach: [['Electric kiln (6 cu ft)', 65000], ['Potter wheels (2) & pugmill', 22000], ['Glazing & hand tools', 13000]], util: 0, preop: 8000, wc: 20000, turn: 500000, opm: 30 },
    { n: 'Blacksmith / toolmaking & welding', c: 'vishwakarma', d: 'Fabrication and hand-tool forging shop for farm and construction tools.', land: 0, bldg: 0, mach: [['Welding set & plasma cutter', 75000], ['Forging hearth, anvil & press', 30000], ['Drill, grinder & bench tooling', 25000]], util: 0, preop: 10000, wc: 30000, turn: 800000, opm: 27 },
    { n: 'CNC precision machining workshop', c: 'msme', d: 'Job-shop CNC turning and VMC machining for auto and pump OEMs.', land: 3500000, bldg: 15000000, mach: [['VMC 850 (4-axis)', 45000000], ['CNC turning centres (2)', 38000000], ['Cylindrical grinder & bandsaw', 12000000], ['Metrology lab (CMM, surface)', 8000000]], util: 3500000, preop: 2000000, wc: 20000000, turn: 85000000, opm: 18 },
    { n: 'Plastic recycling & granules unit', c: 'msme', d: 'Waste-plastic washing, extrusion and granule manufacturing.', land: 2500000, bldg: 10000000, mach: [['Washing line with friction cleaners', 8500000], ['Twin-stage extruder pelletiser', 12000000], ['Shredders & baling press', 4500000], ['Melt-flow testing lab', 1500000]], util: 2000000, preop: 1000000, wc: 12000000, turn: 60000000, opm: 14 },
    { n: 'Multi-specialty dental / polyclinic', c: 'msme', d: 'Five-chair dental polyclinic with OPG and sterilisation suite.', land: 2000000, bldg: 9000000, mach: [['Dental chairs & units (5)', 7500000], ['OPG digital radiography', 4500000], ['Implant kit & autoclave suite', 3500000], ['Clinic furniture & software', 1500000]], util: 1200000, preop: 800000, wc: 3000000, turn: 14000000, opm: 26 },
    { n: 'Warehouse & logistics hub', c: 'msme', d: '20,000 sq ft racked warehouse with last-mile fleet.', land: 8000000, bldg: 30000000, mach: [['Racking, forklifts & dock levelers', 14000000], ['WMS, CCTV & weighing systems', 4500000], ['Delivery vehicles (6)', 9000000]], util: 2500000, preop: 1500000, wc: 10000000, turn: 70000000, opm: 20 },
    { n: 'Commercial dairy & milk chilling plant (MKUY)', c: 'msme', d: 'Odisha MKUY-compatible dairy: 500-LPD chilling with cattle block.', land: 3000000, bldg: 12000000, mach: [['Milch animals (60)', 24000000], ['500-LPD bulk milk chiller', 3800000], ['Milking parlour & vet equipment', 3200000], ['Feed mixer & sheds fittings', 2500000]], util: 1800000, preop: 1200000, wc: 8000000, turn: 26000000, opm: 17 },
  ];
  var VK_TRADES = ['Carpenter (Suthar/Badhai)', 'Boat maker', 'Armourer', 'Blacksmith (Lohar)', 'Hammer & tool kit maker', 'Locksmith', 'Goldsmith (Sonar)', 'Potter (Kumhar)', 'Sculptor & stone breaker', 'Cobbler (Mochi)', 'Mason (Rajmistri)', 'Basket/mat & broom maker', 'Doll & toy maker', 'Barber (Nai)', 'Garland maker (Malakar)', 'Washerman (Dhobi)', 'Tailor (Darji)', 'Fishing net maker'];
  var CGTMSE_FEES = [
    { lo: 0, hi: 1000000, fee: 0.37 }, { lo: 1000000, hi: 5000000, fee: 0.55 }, { lo: 5000000, hi: 10000000, fee: 0.60 },
    { lo: 10000000, hi: 20000000, fee: 0.85 }, { lo: 20000000, hi: 50000000, fee: 1.00 }, { lo: 50000000, hi: 80000000, fee: 1.10 }, { lo: 80000000, hi: 100000000, fee: 1.20 },
  ];
  var MSME_FAQ = [
    { q: 'What is the CGTMSE guarantee limit in 2026?', a: 'The ceiling was raised from ₹5 crore to ₹10 crore per borrower for guarantees approved by banks and select financial institutions on or after 1 April 2025 (CGTMSE Circular 250/2024-25). Small finance banks, RRBs, state financial corporations and co-operative banks carry a ₹2 crore ceiling; microfinance institutions ₹50 lakh. Medium enterprises are not covered — the scheme is for micro and small enterprises.' },
    { q: 'What percentage of a CGTMSE loan is covered?', a: 'Coverage is a share of the amount in default: 75% for most borrowers, 85% for micro loans up to ₹5 lakh and for SC/ST, PwD, transgender, Aspirational-district and ZED-certified units, 80% for North East/J&K/Ladakh units up to ₹50 lakh, and 90% for women entrepreneurs and Agniveer-promoted MSEs. MSEs in RBI-identified credit-deficient districts get 5 percentage points extra.' },
    { q: 'What does the CGTMSE annual guarantee fee cost?', a: 'From 1 April 2025 the slabs are: 0.37% up to ₹10 lakh, 0.55% up to ₹50 lakh, 0.60% up to ₹1 crore, 0.85% up to ₹2 crore, 1.00% up to ₹5 crore, 1.10% up to ₹8 crore and 1.20% up to ₹10 crore per year, plus GST. Women, SC/ST, PwD, Agniveer, transgender entrepreneurs and NE/aspirational-district units get a 10% concession. The year-one fee is on the guaranteed amount, later years on the outstanding amount.' },
    { q: 'How does PM Vishwakarma lending work?', a: 'Registered artisans in 18 traditional trades get a collateral-free first tranche of up to ₹1 lakh repaid over 18 months and a second tranche of up to ₹2 lakh over 30 months, both at a fixed 5% (the Government pays the bank up to 8% subvention). There is a ₹15,000 toolkit e-voucher and ₹500-per-day training stipend. Only one member per family can register, and applicants who took a PMEGP, Mudra or PM SVANidhi loan in the past five years are excluded unless that loan is fully repaid (Mudra/PM SVANidhi only).' },
    { q: 'How is the PM-FME subsidy calculated?', a: 'PM-FME pays a 35% credit-linked capital subsidy on the eligible project cost — plant and machinery plus technical civil work — capped at ₹10 lakh per individual micro unit. You contribute at least 10% of the project cost and the bank finances the balance after appraisal. Land and general civil work sit outside the eligible cost, so build the DPR around machinery and technical civil-work values.' },
  ];


    /* ---------- MSME & special schemes workbench ---------- */
    var MS_KEY = 'sh-dpr-msme-draft-v8', MSCK_KEY = 'sh-dpr-msme-ck-v8';
    var MS_TOOLS = [['presets', 'Project presets'], ['builder', 'DPR builder'], ['cma', 'CMA & ratios'], ['cgtmse', 'CGTMSE calculator'], ['schemes', 'Vishwakarma · PM-FME'], ['mpbf', 'MPBF Nayak · Tandon'], ['docs', 'PDF & portals']];
    var mstool = 'builder', msSector = 'all', msQ = '', msstate = null, msSaveT = 0;
    function msDefault() {
      var p = MSME_BIZ[15];
      return { scheme: 'msme', biz: p.n, prop: 'Applicant name', stateO: 'Odisha', entity: 'proprietor', udyam: 'small',
        land: p.land, bldg: p.bldg, mach: p.mach.map(function (r) { return [r[0], r[1]]; }), util: p.util, preop: p.preop,
        wc: p.wc, wcMarginPct: 25, turn: p.turn, opm: p.opm, growth: 10, equityPct: 20, rate: 11, ccRate: 11, tenure: 6, morat: 6, ccUtil: 75,
        vkTrade: 0, vkT1: 100000, vkT2: 0, fmeMach: 2000000,
        suiGreen: true, suiSc: false, cgLoan: 5000000, cgCat: 'std', cgLender: 'bank', cgDef: false, age: true, udyamOK: false, docs: false };
    }
    function msSaveNow() { try { localStorage.setItem(MS_KEY, JSON.stringify(msstate)); } catch (e) {} }
    function msSave() { clearTimeout(msSaveT); msSaveT = setTimeout(msSaveNow, 300); }
    function msLoadDraft() {
      if (msstate) return;
      try { var raw = localStorage.getItem(MS_KEY); msstate = raw ? JSON.parse(raw) : null; } catch (e) { msstate = null; }
      if (!msstate || typeof msstate !== 'object' || !Array.isArray(msstate.mach) || !msstate.mach.length) msstate = msDefault();
    }
    function msLoadCk() { try { return JSON.parse(localStorage.getItem(MSCK_KEY) || '{}'); } catch (e) { return {}; } }
    function msSaveCk(o) { try { localStorage.setItem(MSCK_KEY, JSON.stringify(o)); } catch (e) {} }
    function msSchemeObj() { return MSME_SCHEMES.filter(function (s) { return s.k === msstate.scheme; })[0] || MSME_SCHEMES[0]; }
    function msIrr(flows) {
      function npv(r) { return flows.reduce(function (a, c, i) { return a + c / Math.pow(1 + r, i); }, 0); }
      var lo = 0, hi = 1;
      for (var i = 0; i < 80; i++) { var mid = (lo + hi) / 2; if (npv(mid) > 0) lo = mid; else hi = mid; }
      return npv(lo) > 0 ? lo : 0;
    }
    function msAmortise(loan, rate, yrs, moratM) {
      var n = yrs * 12, r = rate / 1200, rows = [], bal = loan;
      if (r <= 0) return { rows: [], emi: loan / n };
      var emiEff = E.emi(loan, rate, n - moratM), y = 0;
      for (var m = 1; m <= n; m++) {
        var int_ = bal * r, pr = 0;
        if (m <= moratM) { bal += int_; } else { pr = Math.min(bal, emiEff - int_); bal -= pr; }
        y = Math.ceil(m / 12);
        if (!rows[y - 1]) rows[y - 1] = { int: 0, pr: 0, bal: 0 };
        rows[y - 1].int += int_; rows[y - 1].pr += pr; rows[y - 1].bal = Math.max(0, bal);
        if (bal <= 0.5) break;
      }
      return { rows: rows, emi: emiEff };
    }
    function msCgFee(amt, concessional) {
      var slab = CGTMSE_FEES.filter(function (s) { return amt > s.lo && amt <= s.hi; })[0];
      var fee = slab ? slab.fee : 0;
      if (concessional) fee = fee * 0.9;
      return fee;
    }
    function msCgCover(loan, cat, lenderCap, def) {
      var pct = 75;
      if (cat === 'micro5') pct = 85; else if (cat === 'women') pct = 90; else if (cat === 'scst') pct = 85; else if (cat === 'ne') pct = 80;
      if (def) pct = Math.min(95, pct + 5);
      var base = Math.min(loan, lenderCap);
      return { pct: pct, base: base, covered: base * pct / 100 };
    }
    function msModel() {
      var s = msstate;
      var machSum = s.mach.reduce(function (a, r) { return a + Math.max(0, C.num(r[1])); }, 0);
      var fixed = Math.max(0, C.num(s.land)) + Math.max(0, C.num(s.bldg)) + machSum + Math.max(0, C.num(s.util)) + Math.max(0, C.num(s.preop));
      var wc = Math.max(0, C.num(s.wc)), wcMargin = wc * Math.min(100, Math.max(0, C.num(s.wcMarginPct))) / 100, cc = wc - wcMargin;
      var tpc = fixed + wcMargin;
      var subsidy = 0, subNote = '';
      if (s.scheme === 'pmfme') { subsidy = Math.min(machSum * 0.35, 1000000); subNote = '35% of plant & machinery + technical civil work (machinery rows here), capped ₹10L'; }
      if (s.scheme === 'odisha') { var pct = s.udyam === 'special' ? 50 : 40; subsidy = Math.min((fixed - Math.max(0, C.num(s.land))) * pct / 100, 10000000); subNote = pct + '% of fixed capital excluding land, capped ₹1 Cr'; }
      if (s.scheme === 'vishwakarma') { subNote = 'No capital subsidy — 5% concessional credit + ₹15,000 toolkit e-voucher'; }
      var equity = tpc * Math.min(60, Math.max(0, C.num(s.equityPct))) / 100;
      var ccLimit = cc;
      var tl = Math.max(0, tpc - equity - subsidy - ccLimit);
      var rate = Math.max(0.5, C.num(s.rate)), ccRate = Math.max(0.5, C.num(s.ccRate));
      var yrs = Math.min(7, Math.max(5, Math.round(C.num(s.tenure)))), morat = Math.min(12, Math.max(0, Math.round(C.num(s.morat))));
      var am = msAmortise(tl, rate, yrs, morat);
      var ccIntM = ccLimit * Math.min(100, C.num(s.ccUtil)) / 100 * ccRate / 1200;
      var turn = Math.max(0, C.num(s.turn)), opm = C.num(s.opm);
      var depMach = machSum * 0.15, depBldg = Math.max(0, C.num(s.bldg)) * 0.10, depUtil = (Math.max(0, C.num(s.util)) + Math.max(0, C.num(s.preop))) * 0.10;
      var dep = depMach + depBldg + depUtil;
      var rows = [], cumPat = 0, cumDebt = 0, dscrSum = 0, dscrN = 0;
      for (var y = 1; y <= yrs; y++) {
        var rev = turn * Math.pow(1 + C.num(s.growth) / 100, y - 1);
        var ebitda = rev * opm / 100;
        var r = am.rows[y - 1] || { int: 0, pr: 0, bal: 0 };
        var int_ = r.int + ccIntM * 12, pat = ebitda - dep - int_;
        var dscr = (int_ + r.pr) > 0 ? (pat + dep + int_) / (int_ + r.pr) : 0;
        cumPat += pat; cumDebt = r.bal + ccLimit;
        var ca = wc + Math.max(0, cumPat), cl = ccLimit + r.pr;
        var cr = cl > 0 ? ca / cl : 0;
        var tol = cumDebt, tnw = equity + Math.max(0, cumPat);
        rows.push({ y: y, rev: rev, ebitda: ebitda, dep: dep, int: int_, pat: pat, pr: r.pr, bal: r.bal, dscr: dscr, cr: cr, tol: tol, tnw: tnw, tolltnw: tnw > 0 ? tol / tnw : 0 });
        dscrSum += dscr; dscrN++;
      }
      var fixedCost = dep + am.rows[0].int + ccIntM * 12;
      var bep = rows[0] && rows[0].ebitda > 0 ? fixedCost / rows[0].ebitda * 100 : 0;
      /* project IRR: pre-tax EBITDA flows + year-end WC & residual-book recovery */
      var flows = [-tpc].concat(rows.map(function (r, i) { return r.ebitda + (i === rows.length - 1 ? wc + r.bal : 0); }));
      var irr = msIrr(flows);
      var payback = rows[0] && rows[0].ebitda > 0 ? tpc / (rows[0].ebitda - rows[0].int) : 0;
      return { machSum: machSum, fixed: fixed, wc: wc, wcMargin: wcMargin, cc: ccLimit, tpc: tpc, subsidy: subsidy, subNote: subNote, equity: equity, tl: tl,
        am: am, ccIntM: ccIntM, rows: rows, dscr: dscrN ? dscrSum / dscrN : 0, cr: rows[0] ? rows[0].cr : 0, bep: bep, irr: irr, payback: payback, dep: dep, rate: rate, yrs: yrs, morat: morat };
    }
    function renderMsme() {
      msLoadDraft();
      var S = msSchemeObj();
      $('#prBody').innerHTML =
        '<div class="dpr-shell">' + metaRow('msNote', S.n + ' · ' + S.band) +
        '<p class="dpr-lbl">Scheme</p><div class="dpr-seg">' + MSME_SCHEMES.map(function (s) {
          return '<button type="button" class="ab-pill" data-msch="' + s.k + '" title="' + esc(s.note) + '">' + esc(s.n) + '</button>';
        }).join('') + '</div>' +
        '<div class="ab-kpis" id="msKpis"></div>' +
        rail(MS_TOOLS, 'mstool', mstool, 'MSME workbench steps') + '</div>' +
        '<div id="msBody"></div>' +
        '<div class="dpr-actions"><button class="ab-btn ab-btn-primary" type="button" id="msPdf">Download 10-page CMA & DPR (PDF)</button><button class="ab-btn" type="button" id="msReset">Reset draft</button></div>' +
        '<p class="ab-disclaimer">' + esc(SCHEMES['msme-others'].note) + ' Ratios use a simplified CMA model (pre-tax, operating-margin based) — your CA builds the statutory CMA forms. Scheme terms change; confirm with the lender, DIC or the official portal before applying.</p>' +
        '<script type="application/ld+json" id="msLd">' + JSON.stringify(ldJsonMs()) + '</' + 'script>';
      $('#prBody').insertAdjacentHTML('beforeend', faqSecHtml('msFaq', 'MSME & scheme rules, in plain terms'));
      mountFaq('msFaq', 'msme');
      markMsPills(); renderMsKpis(); renderMsTool();
    }
    function ldJsonMs() {
      return { '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebApplication', name: 'SaralHelp MSME & Special Schemes DPR Workbench', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Browser-computed MSME term-loan CMA project report with CGTMSE collateral-free cover up to ₹10 crore, Stand-Up India, PM Vishwakarma and PM-FME subsidy math, DSCR, current ratio, TOL/TNW, IRR and a 10-page bank-ready PDF.' },
        { '@type': 'LoanOrCredit', name: 'MSME Term Loan with CGTMSE Credit Guarantee', amount: { '@type': 'MonetaryAmount', currency: 'INR', minValue: 100000, maxValue: 100000000 }, collateralRequirement: 'Collateral-free for micro & small enterprises under CGTMSE (ceiling ₹10 crore from 1 April 2025; medium enterprises not covered)', interestRate: 'Lender-set; indicative 9.5%–14% p.a. for secured-quality MSME files' },
        { '@type': 'FAQPage', mainEntity: MSME_FAQ.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ] };
    }
    function markMsPills() {
      el.querySelectorAll('[data-msch]').forEach(function (b) { var on = b.getAttribute('data-msch') === msstate.scheme; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      el.querySelectorAll('[data-mstool]').forEach(function (b) { var on = b.getAttribute('data-mstool') === mstool; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      revealTab();
    }
    function renderMsKpis() {
      var m = msModel(), S = msSchemeObj();
      var dscrTxt = m.dscr >= 1.5 ? 'Passes the 1.5× SIDBI norm' : m.dscr >= 1.25 ? 'Below the 1.5× norm — banks often accept 1.25×' : 'Below 1.25× — projected cash cannot service the EMI';
      var crTxt = m.cr >= 1.33 ? 'Meets the 1.33× Tandon benchmark' : 'Below the 1.33× Tandon benchmark';
      var subTxt = m.subsidy > 0 ? money(m.subsidy) : (msstate.scheme === 'msme' ? 'CGTMSE cover' : 'Rate concession');
      var host = document.getElementById('msKpis'); if (!host) return;
      host.innerHTML =
        kpi('Total project cost', m.tpc, 'Fixed capital + WC margin', 'indigo') +
        kpiTxt('Subsidy / guarantee', subTxt, m.subNote || '75–90% of default covered by CGTMSE', 'amber') +
        kpiTxt('Avg DSCR', m.dscr.toFixed(2) + '×', dscrTxt, m.dscr >= 1.5 ? 'indigo' : 'rose') +
        kpiTxt('Current ratio (Yr 1)', m.cr.toFixed(2) + '×', crTxt, m.cr >= 1.33 ? 'indigo' : 'rose');
    }
    function renderMsTool() {
      if (mstool === 'presets') renderMs0(); else if (mstool === 'builder') renderMs1(); else if (mstool === 'cma') renderMs2(); else if (mstool === 'cgtmse') renderMs3(); else if (mstool === 'schemes') renderMs4(); else if (mstool === 'mpbf') renderMs5(); else renderMs6();
    }
    function msField(f, label, step) {
      return '<div class="ab-field"><label>' + label + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" data-ms="' + f + '" type="number" min="0" step="' + step + '" value="' + esc(String(msstate[f])) + '"></div></div>';
    }
    function msFieldPlain(f, label) {
      return '<div class="ab-field"><label>' + label + '</label><input class="ab-input" data-ms="' + f + '" type="text" value="' + esc(String(msstate[f])) + '"></div>';
    }
    function msFieldPct(f, label, max) {
      return '<div class="ab-field"><label>' + label + '</label><div class="ab-input-group"><input class="ab-input" data-ms="' + f + '" type="number" min="0" max="' + max + '" step="1" value="' + esc(String(msstate[f])) + '"><span class="ab-suffix">%</span></div></div>';
    }
    function msMachRows() {
      return msstate.mach.map(function (r, i) {
        return '<tr><td><input class="ab-input" data-msri="' + i + '" data-msf="0" type="text" value="' + esc(String(r[0])) + '"></td><td><input class="ab-input" data-msri="' + i + '" data-msf="1" type="number" min="0" step="10000" value="' + esc(String(r[1])) + '"></td><td><button class="ab-btn ab-btn-sm" type="button" data-msdel="' + i + '" aria-label="Remove row">✕</button></td></tr>';
      }).join('');
    }
    /* Tool 1: DPR builder */
    function renderMs1() {
      var m = msModel(), S = msSchemeObj();
      $('#msBody').innerHTML =
        '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">Entity &amp; project profile</h3><div class="ab-tool-grid" style="margin-top:10px">' +
          msFieldPlain('biz', 'Unit / firm name') +
          msFieldPlain('prop', 'Promoter / partner names') +
          msFieldPlain('stateO', 'State (for state subsidy track)') +
          '<div class="ab-field"><label>Constitution</label><select class="ab-select" data-ms="entity">' + ['proprietor', 'partnership', 'llp', 'pvtltd'].map(function (v) { return '<option value="' + v + '"' + (msstate.entity === v ? ' selected' : '') + '>' + v.charAt(0).toUpperCase() + v.slice(1) + '</option>'; }).join('') + '</select></div>' +
          '<div class="ab-field"><label>Udyam tier</label><select class="ab-select" data-ms="udyam">' + [['micro', 'Micro'], ['small', 'Small'], ['medium', 'Medium (not CGTMSE-eligible)'], ['special', 'Special (SC/ST/women/PwD — state subsidy)']].map(function (v) { return '<option value="' + v[0] + '"' + (msstate.udyam === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') + '</select></div>' +
          (msstate.scheme === 'sui' ? '<div class="ab-field"><label>Stand-Up India status</label><select class="ab-select" data-ms="suiGreen"><option value="yes"' + (msstate.suiGreen ? ' selected' : '') + '>Greenfield unit (first-time venture)</option><option value="no"' + (!msstate.suiGreen ? ' selected' : '') + '>Existing / brownfield — NOT eligible</option></select></div>' : '') +
        '</div>' +
        '<h3 class="ab-card-title" style="margin-top:16px">Fixed capital schedule</h3>' +
        '<div class="ab-tool-grid" style="margin-top:10px">' + msField('land', 'Land (excluded from state subsidy)', 100000) + msField('bldg', 'Building / shed / civil works', 100000) + msField('util', 'Misc. fixed assets & utilities', 50000) + msField('preop', 'Pre-operative expenses', 25000) + '</div>' +
        '<h3 class="ab-card-title" style="margin-top:16px">Plant &amp; machinery</h3>' +
        '<div class="ab-table-wrap" style="margin-top:8px"><table class="ab-table"><thead><tr><th>Item</th><th style="width:140px" class="ab-right">Cost (₹)</th><th style="width:40px"></th></tr></thead><tbody id="msMachRows">' + msMachRows() + '</tbody></table></div>' +
        '<div class="ab-row ab-mt"><button class="ab-btn ab-btn-sm" type="button" id="msAddRow">+ Add machinery row</button></div>' +
        '</div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Working capital &amp; means of finance</h3>' +
        '<div class="ab-tool-grid" style="margin-top:10px">' + msField('wc', 'Working-capital requirement (Nayak ≈ 25% of turnover)', 100000) + msFieldPct('wcMarginPct', 'WC margin (promoter share of WC)', 50) + msField('turn', 'Year-1 projected turnover', 100000) + msFieldPct('opm', 'Operating (EBITDA) margin', 60) + msFieldPct('equityPct', 'Promoter equity / margin on total cost', 60) + msField('rate', 'Term-loan interest rate', 0.05).replace('<span class="ab-prefix">₹</span>', '') + msField('tenure', 'Tenure (5–7 yrs)', 1).replace('<span class="ab-prefix">₹</span>', '') + msField('morat', 'Moratorium (0–12 months)', 1).replace('<span class="ab-prefix">₹</span>', '') + msField('ccRate', 'CC interest rate', 0.05).replace('<span class="ab-prefix">₹</span>', '') + msFieldPct('ccUtil', 'CC utilisation', 100) + '</div>' +
        '<div class="ab-grid-2" style="margin-top:12px"><div class="ab-chart-box"><canvas id="msMof"></canvas></div><div id="msMofNotes" style="min-width:0"></div></div>' +
        '<div id="msOut" style="margin-top:12px"></div></div></div>';
      drawMsMof(m); renderMsOut();
    }
    function renderMsOut() {
      var m = msModel(), S = msSchemeObj(), notes = '';
      var exposure = m.tl + m.cc;
      if (msstate.scheme === 'sui') {
        if (!msstate.suiGreen) notes += '<div class="ab-alert ab-alert-rose"><span>Stand-Up India covers greenfield units only — brownfield expansion must use the general MSME route.</span></div>';
        if (!msstate.suiSc && !/special/.test(msstate.udyam)) notes += '<div class="ab-alert ab-alert-amber" style="margin-top:8px"><span>Mark the Udyam tier as Special (SC/ST/women) or confirm promoter eligibility — the scheme serves SC/ST or women entrepreneurs.</span></div>';
        if (exposure < 1000000 || exposure > 10000000) notes += '<div class="ab-alert ab-alert-rose" style="margin-top:8px"><span>Composite exposure ' + money(exposure) + ' is outside the Stand-Up India band ₹10L – ₹1Cr.</span></div>';
      }
      if (msstate.scheme === 'vishwakarma' && m.tl > 300000) notes += '<div class="ab-alert ab-alert-rose" style="margin-top:8px"><span>Vishwakarma credit is capped at ₹1L (tranche 1) + ₹2L (tranche 2). Term loan here is ' + money(m.tl) + ' — trim the project or use the dedicated estimator in Vishwakarma · PM-FME.</span></div>';
      if (msstate.udyam === 'medium' && msstate.scheme === 'msme') notes += '<div class="ab-alert ab-alert-amber" style="margin-top:8px"><span>Medium enterprises are not covered by CGTMSE — collateral or hybrid security will be required.</span></div>';
      if (m.equity / m.tpc * 100 < 10) notes += '<div class="ab-alert ab-alert-rose" style="margin-top:8px"><span>Promoter equity below 10% of project cost — most appraisals require at least 10% (PM-FME norm).</span></div>';
      $('#msOut').innerHTML = notes +
        '<div class="ab-table-wrap"><table class="ab-table"><thead><tr><th>Means of finance</th><th class="ab-right">Amount</th></tr></thead><tbody>' +
        '<tr><td>Land &amp; building / civil works</td><td class="ab-right">' + money(Math.max(0, C.num(msstate.land)) + Math.max(0, C.num(msstate.bldg))) + '</td></tr>' +
        '<tr><td>Plant &amp; machinery (incl. misc fixed + pre-op)</td><td class="ab-right">' + money(m.machSum + Math.max(0, C.num(msstate.util)) + Math.max(0, C.num(msstate.preop))) + '</td></tr>' +
        '<tr><td>Working-capital margin</td><td class="ab-right">' + money(m.wcMargin) + '</td></tr>' +
        '<tr><td><strong>Total project cost</strong></td><td class="ab-right"><strong>' + money(m.tpc) + '</strong></td></tr>' +
        '<tr><td>Promoter equity (' + C.num(msstate.equityPct) + '%)</td><td class="ab-right">' + money(m.equity) + '</td></tr>' +
        (m.subsidy > 0 ? '<tr><td>Capital subsidy (' + esc(S.n.split(' ')[0]) + ')</td><td class="ab-right">' + money(m.subsidy) + '</td></tr>' : '') +
        '<tr><td>Bank term loan</td><td class="ab-right">' + money(m.tl) + '</td></tr>' +
        '<tr><td>Working-capital CC limit (margin ' + C.num(msstate.wcMarginPct) + '%)</td><td class="ab-right">' + money(m.cc) + '</td></tr>' +
        '</tbody></table></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Check: equity + subsidy + term loan + CC = ' + money(m.equity + m.subsidy + m.tl + m.cc) + ' ✓ · Debt:Equity ' + (m.equity > 0 ? ((m.tl + m.cc) / m.equity).toFixed(2) : '—') + '× (appraisal comfort ≤ 3:1)</p>';
      renderMsKpis();
    }
    function drawMsMof(m) {
      var cv = document.getElementById('msMof'); if (!root.Chart || !cv) return;
      killChart('xMof'); var col = themeColors();
      charts.xMof = new root.Chart(cv, { type: 'bar', data: { labels: ['Project cost'], datasets: [
        { label: 'Promoter equity', data: [m.equity], backgroundColor: col.indigo },
        { label: 'Govt subsidy', data: [m.subsidy], backgroundColor: col.amber },
        { label: 'Bank term loan', data: [m.tl], backgroundColor: seriesColors()[5] },
        { label: 'Working-capital CC', data: [m.cc], backgroundColor: col.teal }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
        scales: { x: { stacked: true, ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } }, y: { stacked: true, display: false } } } });
    }

    /* Tool 2: CMA projections & ratio matrix */
    function renderMs2() {
      $('#msBody').innerHTML =
        '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">Assumption sliders</h3><div class="ab-tool-grid" style="margin-top:10px">' +
          msFieldPct('growth', 'Revenue growth p.a.', 40) +
          msFieldPct('opm', 'Operating (EBITDA) margin', 60) +
          msField('rate', 'Term-loan rate (%)', 0.05).replace('<span class="ab-prefix">₹</span>', '') +
          msField('tenure', 'Tenure (5–7 yrs)', 1).replace('<span class="ab-prefix">₹</span>', '') +
          msField('morat', 'Moratorium (0–12 months)', 1).replace('<span class="ab-prefix">₹</span>', '') +
          msFieldPct('ccUtil', 'CC utilisation', 100) +
        '</div>' +
        '<div class="ab-verdict ab-mt" id="msCmaVerdict"></div></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Revenue · EBITDA · PAT</h3><div class="ab-chart-box ab-mt" style="height:300px"><canvas id="msCma"></canvas></div></div>' +
        '</div>' +
        '<div class="ab-card"><h3 class="ab-card-title">CMA profitability & key ratios (simplified model)</h3><div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Year</th><th class="ab-right">Revenue</th><th class="ab-right">EBITDA</th><th class="ab-right">Dep.</th><th class="ab-right">Interest</th><th class="ab-right">PAT</th><th class="ab-right">Principal</th><th class="ab-right">DSCR</th><th class="ab-right">CR</th><th class="ab-right">TOL/TNW</th></tr></thead><tbody id="msCmaRows"></tbody></table></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">DSCR = (PAT + depreciation + interest) ÷ (interest + principal). Current ratio and TOL/TNW come from a simplified balance-sheet model (current assets ≈ working-capital block + retained surplus; pre-tax PAT). IRR ' + (msModel().irr * 100).toFixed(1) + '% · payback ≈ ' + (msModel().payback > 0 ? msModel().payback.toFixed(1) + ' yrs' : 'not at these margins') + ' · BEP ≈ ' + msModel().bep.toFixed(0) + '% ((depreciation + interest) ÷ EBITDA shortcut — build a fixed/variable split for the bank\'s form).</p></div>';
      updateMs2Out();
    }
    function updateMs2Out() {
      var m = msModel(), col = themeColors();
      var band = m.dscr >= 1.5 ? 'Strong file — average DSCR ' + m.dscr.toFixed(2) + '× clears the 1.5× SIDBI norm' : m.dscr >= 1.25 ? 'Adequate — DSCR ' + m.dscr.toFixed(2) + '× passes most MSME appraisal floors but not the 1.5× comfort zone' : 'Tight — DSCR ' + m.dscr.toFixed(2) + '×; extend tenure, trim the loan or improve margins';
      var v = $('#msCmaVerdict'); if (v) v.textContent = band;
      var host = document.getElementById('msCmaRows');
      if (host) host.innerHTML = m.rows.map(function (r) {
        return '<tr><td>Y' + r.y + '</td>' + [r.rev, r.ebitda, r.dep, r.int, r.pat, r.pr].map(function (x) { return '<td class="ab-right">' + money(x) + '</td>'; }).join('') +
          '<td class="ab-right" style="font-weight:600;color:' + (r.dscr >= 1.5 ? 'var(--ab-teal,#0d9488)' : r.dscr >= 1.25 ? 'var(--ab-amber,#d97706)' : 'var(--ab-rose,#e11d48)') + '">' + r.dscr.toFixed(2) + '</td>' +
          '<td class="ab-right" style="color:' + (r.cr >= 1.33 ? 'var(--ab-teal,#0d9488)' : 'var(--ab-amber,#d97706)') + '">' + r.cr.toFixed(2) + '</td>' +
          '<td class="ab-right">' + (r.tolltnw > 0 ? r.tolltnw.toFixed(2) : '—') + '</td></tr>';
      }).join('');
      var cv = document.getElementById('msCma');
      if (root.Chart && cv) {
        killChart('xCma');
        charts.xCma = new root.Chart(cv, { data: { labels: m.rows.map(function (r) { return 'Yr ' + r.y; }), datasets: [
          { type: 'bar', label: 'Revenue', data: m.rows.map(function (r) { return Math.round(r.rev); }), backgroundColor: 'rgba(192,65,26,.75)', borderRadius: 4, maxBarThickness: 30 },
          { type: 'line', label: 'EBITDA', data: m.rows.map(function (r) { return Math.round(r.ebitda); }), borderColor: col.amber, tension: .3, pointRadius: 3, borderWidth: 2 },
          { type: 'line', label: 'PAT', data: m.rows.map(function (r) { return Math.round(r.pat); }), borderColor: col.teal, tension: .3, pointRadius: 3, borderWidth: 2 }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
          scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } } } } });
      }
      renderMsKpis();
    }
    /* Tool 3: CGTMSE calculator */
    function renderMs3() {
      $('#msBody').innerHTML =
        '<div class="ab-card"><h3 class="ab-card-title">CGTMSE collateral-free guarantee calculator</h3>' +
        '<p class="ab-small ab-muted" style="margin:8px 0 0">Ceiling ₹10 crore per borrower for banks and select financial institutions from 1 April 2025 (Circular 250/2024-25); ₹2 crore for small finance banks, RRBs, state financial corporations and co-operative banks; ₹50 lakh for MFIs. Medium enterprises are not covered. Loans above ₹50 lakh need an investment-grade internal rating.</p>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
          msField('cgLoan', 'Loan / facility amount', 100000) +
          '<div class="ab-field"><label>Borrower category</label><select class="ab-select" data-ms="cgCat">' +
            [['std', 'Standard MSE'], ['micro5', 'Micro — loan up to ₹5L'], ['women', 'Women entrepreneur / Agniveer-promoted'], ['scst', 'SC/ST, PwD, transgender, ZED or Aspirational District'], ['ne', 'North East / J&K / Ladakh (≤ ₹50L)']].map(function (v) { return '<option value="' + v[0] + '"' + (msstate.cgCat === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') + '</select></div>' +
          '<div class="ab-field"><label>Lender type (sets the ceiling)</label><select class="ab-select" data-ms="cgLender">' +
            [['bank', 'Scheduled bank / select FI — ₹10 Cr'], ['sfb', 'SFB / RRB / SFC / co-op — ₹2 Cr'], ['mfi', 'MFI — ₹50L']].map(function (v) { return '<option value="' + v[0] + '"' + (msstate.cgLender === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') + '</select></div>' +
          '<div class="ab-field"><label>RBI credit-deficient district (+5pp coverage)</label><select class="ab-select" data-ms="cgDef"><option value="no"' + (!msstate.cgDef ? ' selected' : '') + '>No</option><option value="yes"' + (msstate.cgDef ? ' selected' : '') + '>Yes</option></select></div>' +
        '</div><div id="msCgOut" style="margin-top:12px"></div></div>';
      updateMs3Out();
    }
    function updateMs3Out() {
      var lenderCap = msstate.cgLender === 'bank' ? 100000000 : msstate.cgLender === 'sfb' ? 20000000 : 500000;
      var cov = msCgCover(C.num(msstate.cgLoan), msstate.cgCat, lenderCap, msstate.cgDef);
      var concessional = msstate.cgCat !== 'std' && msstate.cgCat !== 'micro5';
      var fee = msCgFee(cov.base, concessional);
      var feeAmt = cov.base * fee / 100;
      var retained = cov.base - cov.covered;
      var col = themeColors(), cv = document.getElementById('msCgBar');
      $('#msCgOut').innerHTML =
        '<div class="ab-kpis">' +
        kpiTxt('Guarantee coverage', cov.pct + '%', 'of the amount in default, on ' + money(cov.base) + ' of exposure', 'indigo') +
        kpi('Guaranteed amount', cov.covered, 'Bank retains risk of ' + money(retained), 'teal') +
        kpi('Annual guarantee fee', feeAmt, fee.toFixed(3) + '% p.a.' + (concessional ? ' (10% concession applied)' : '') + ' + GST · year 1', 'amber') +
        kpiTxt('Collateral required', 'None', 'CGTMSE covers the lender; you still repay in full', 'rose') + '</div>' +
        '<div class="ab-chart-box ab-mt" style="height:110px">' + (cv ? '' : '<canvas id="msCgBar"></canvas>') + '</div>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Guaranteed amount slab</th><th class="ab-right">Standard fee (w.e.f. 01.04.2025)</th></tr></thead><tbody>' +
        [['Up to ₹10L', '0.37%'], ['₹10L – ₹50L', '0.55%'], ['₹50L – ₹1 Cr', '0.60%'], ['₹1 – ₹2 Cr', '0.85%'], ['₹2 – ₹5 Cr', '1.00%'], ['₹5 – ₹8 Cr', '1.10%'], ['₹8 – ₹10 Cr', '1.20%']].map(function (r) { return '<tr><td>' + r[0] + '</td><td class="ab-right">' + r[1] + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">10% concession for women, SC/ST, PwD, Agniveer and transgender entrepreneurs; NE/J&K/Ladakh units up to ₹50L; aspirational-district and ZED-certified MSEs. Year-1 fee is on the guaranteed amount, later years on the outstanding amount. The fee is the lender\'s liability but is usually passed to the borrower — check the sanction letter.</p>';
      var cv2 = document.getElementById('msCgBar');
      if (root.Chart && cv2) {
        killChart('xCg');
        charts.xCg = new root.Chart(cv2, { type: 'bar', data: { labels: ['Risk split'], datasets: [
          { label: 'CGTMSE covered', data: [cov.covered], backgroundColor: col.teal },
          { label: 'Bank retained risk', data: [retained], backgroundColor: col.rose }] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
          scales: { x: { stacked: true, ticks: { color: col.muted, callback: function (v) { return '₹' + inL(v); }, font: { size: 10 } }, grid: { color: col.grid } }, y: { stacked: true, display: false } } } });
      }
    }
    /* Tool 4: Vishwakarma & PM-FME estimators */
    function renderMs4() {
      $('#msBody').innerHTML =
        '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">PM Vishwakarma estimator</h3>' +
        '<div class="ab-field" style="margin-top:10px"><label>Trade (18 official trades)</label><select class="ab-select" data-ms="vkTrade">' + VK_TRADES.map(function (t, i) { return '<option value="' + i + '"' + (+msstate.vkTrade === i ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
        '<div class="ab-tool-grid" style="margin-top:10px">' + msField('vkT1', 'Tranche 1 (≤ ₹1L, 18 months @ 5%)', 5000) + msField('vkT2', 'Tranche 2 (≤ ₹2L, 30 months @ 5%)', 5000) + '</div>' +
        '<div id="msVkOut"></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Tranche 2 opens only after tranche 1 is fully repaid with a standard account (and digital-payment adoption or Advanced Training), not within 6 months of the first disbursement. One member per family; a PMEGP/PM SVANidhi/Mudra loan in the past 5 years blocks registration unless fully repaid (Mudra/PM SVANidhi only). CGTMSE covers these loans on a portfolio basis.</p></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">PM-FME subsidy estimator</h3>' +
        '<div class="ab-tool-grid" style="margin-top:10px">' + msField('fmeMach', 'Eligible project cost (plant & machinery + technical civil work)', 100000) + '</div>' +
        '<div id="msFmeOut"></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Land and general civil work sit outside the eligible cost — only plant & machinery plus technical civil work count toward the 35% subsidy. Individual micro units cap at ₹10 lakh subsidy; SHG members get ₹40,000 seed capital instead. Apply through the MoFPI portal with FSSAI registration in hand.</p></div>' +
        '</div>';
      updateMs4Out();
    }
    function updateMs4Out() {
      var vkEmi1 = E.emi(Math.min(100000, C.num(msstate.vkT1)), 5, 18);
      var vkEmi2 = E.emi(Math.min(200000, C.num(msstate.vkT2)), 5, 30);
      var vkMkt1 = E.emi(Math.min(100000, C.num(msstate.vkT1)), 12, 18);
      var vkMkt2 = E.emi(Math.min(200000, C.num(msstate.vkT2)), 12, 30);
      var vkSave = (vkMkt1 + vkMkt2) - (vkEmi1 + vkEmi2);
      var fmeMach = Math.max(0, C.num(msstate.fmeMach));
      var fmeSub = Math.min(fmeMach * 0.35, 1000000);
      var fmeOwn = fmeMach * 0.10, fmeLoan = fmeMach - fmeOwn - fmeSub;
      var a = document.getElementById('msVkOut'), b = document.getElementById('msFmeOut');
      if (a) a.innerHTML = '<div class="ab-kpis ab-mt">' +
        kpi('Tranche EMIs @ 5%', vkEmi1 + vkEmi2, money(vkEmi1) + ' (18 mo) + ' + money(vkEmi2) + ' (30 mo)', 'indigo') +
        kpi('Same loans @ 12% market', vkMkt1 + vkMkt2, 'Approx. commercial NBFC pricing', 'rose') +
        kpi('Interest you save', Math.max(0, vkSave), 'Plus ₹15,000 toolkit e-voucher + ₹500/day stipend', 'teal') + '</div>';
      if (b) b.innerHTML = '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>PM-FME split</th><th class="ab-right">Amount</th></tr></thead><tbody>' +
        '<tr><td>Eligible project cost</td><td class="ab-right">' + money(fmeMach) + '</td></tr>' +
        '<tr><td>Promoter own contribution (10%)</td><td class="ab-right">' + money(fmeOwn) + '</td></tr>' +
        '<tr><td>Credit-linked capital subsidy (35%, cap ₹10L)</td><td class="ab-right">' + money(fmeSub) + '</td></tr>' +
        '<tr><td><strong>Bank term loan (balance, appraised)</strong></td><td class="ab-right"><strong>' + money(Math.max(0, fmeLoan)) + '</strong></td></tr>' +
        '</tbody></table></div>';
    }
    /* Tool 5: MPBF Nayak vs Tandon */
    function renderMs5() {
      $('#msBody').innerHTML =
        '<div class="ab-card"><h3 class="ab-card-title">Working-capital assessment — Nayak Committee vs Tandon Method II</h3>' +
        '<p class="ab-small ab-muted" style="margin:8px 0 0">Banks use one of two norms to fix your cash-credit limit. Nayak: total WC = 25% of projected turnover (5% promoter margin + 20% bank CC), applicable for limits up to ₹5 Cr. Tandon Method II: bank finances 75% of the working-capital gap (current assets − current liabilities), which forces a 1.33× current ratio.</p>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label>Projected annual turnover</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mpTurn" type="number" min="0" step="100000" value="' + esc(String(msstate.turn)) + '"></div></div>' +
        '<div class="ab-field"><label>Projected current assets (stock + receivables + cash)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mpCa" type="number" min="0" step="100000" value="' + esc(String(Math.round(msstate.wc * 1.15))) + '"></div></div>' +
        '<div class="ab-field"><label>Projected current liabilities (creditors + other CL)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mpCl" type="number" min="0" step="100000" value="' + esc(String(Math.round(msstate.wc * 0.25))) + '"></div></div>' +
        '</div><div id="msMpOut" style="margin-top:12px"></div></div>';
      updateMs5Out();
    }
    function updateMs5Out() {
      var turn = Math.max(0, C.num(($('#mpTurn') || {}).value)), ca = Math.max(0, C.num(($('#mpCa') || {}).value)), cl = Math.max(0, C.num(($('#mpCl') || {}).value));
      var nayakTotal = turn * 0.25, nayakMargin = turn * 0.05, nayakCc = turn * 0.20;
      var gap = Math.max(0, ca - cl), tandon2 = gap * 0.75;
      var suggested = Math.min(nayakCc, tandon2);
      $('#msMpOut').innerHTML =
        '<div class="ab-kpis">' +
        kpi('Nayak Committee CC limit', nayakCc, '20% of ' + money(turn) + ' turnover · promoter margin ' + money(nayakMargin), 'indigo') +
        kpi('Tandon Method II limit', tandon2, '75% of WC gap ' + money(gap) + ' · post-limit CR 1.33× by design', 'teal') +
        kpi('Practical sanction expectation', suggested, 'Banks apply the stricter norm for limits up to ₹5 Cr', 'amber') + '</div>' +
        '<div class="ab-table-wrap ab-mt"><table class="ab-table"><thead><tr><th>Method</th><th class="ab-right">Bank CC finance</th><th class="ab-right">Promoter margin</th><th class="ab-right">Total WC</th></tr></thead><tbody>' +
        '<tr><td>Nayak Committee (Turnover Method)</td><td class="ab-right">' + money(nayakCc) + '</td><td class="ab-right">' + money(nayakMargin) + '</td><td class="ab-right">' + money(nayakTotal) + '</td></tr>' +
        '<tr><td>Tandon Method II (75% of WC gap)</td><td class="ab-right">' + money(tandon2) + '</td><td class="ab-right">' + money(gap - tandon2) + '</td><td class="ab-right">' + money(gap) + '</td></tr>' +
        '</tbody></table></div><p class="ab-small ab-muted" style="margin-top:8px">Keep current liabilities realistic — overstated creditors inflate the Tandon gap and invite scrutiny. Cash-credit limits are reviewed annually against stock and book-debt statements.</p>';
    }

    function msGridHtml() {
      var q = msQ.toLowerCase();
      var list = MSME_BIZ.filter(function (p) { return (msSector === 'all' || p.c === msSector) && (!q || (p.n + ' ' + p.d).toLowerCase().indexOf(q) >= 0); });
      if (!list.length) return '<p class="ab-small ab-muted" style="margin-top:12px">No preset matches — build the DPR manually in the builder with your own quotations.</p>';
      return list.map(function (p) {
        var fixed = p.land + p.bldg + p.util + p.preop + p.mach.reduce(function (a, r) { return a + r[1]; }, 0);
        var sch = MSME_SCHEMES.filter(function (s) { return s.k === p.c; })[0];
        return '<div class="ab-card" style="box-shadow:none"><div class="ab-between"><h3 class="ab-card-title">' + esc(p.n) + '</h3><span class="ab-badge ab-badge-amber">' + esc(sch.n.split(' ')[0]) + '</span></div>' +
          '<p class="ab-small ab-muted" style="margin:6px 0 0">' + esc(p.d) + '</p>' +
          '<div class="ab-table-wrap" style="margin-top:8px"><table class="ab-table"><tbody>' +
          (p.land ? '<tr><td>Land</td><td class="ab-right">' + money(p.land) + '</td></tr>' : '') +
          (p.bldg ? '<tr><td>Building / civil works</td><td class="ab-right">' + money(p.bldg) + '</td></tr>' : '') +
          p.mach.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="ab-right">' + money(r[1]) + '</td></tr>'; }).join('') +
          (p.util ? '<tr><td>Misc. fixed & utilities</td><td class="ab-right">' + money(p.util) + '</td></tr>' : '') +
          '<tr><td>Pre-operative</td><td class="ab-right">' + money(p.preop) + '</td></tr>' +
          '<tr><td>Working capital</td><td class="ab-right">' + money(p.wc) + '</td></tr>' +
          '<tr><td><strong>Approx. total project cost</strong></td><td class="ab-right"><strong>' + money(fixed + p.wc * 0.25) + '</strong></td></tr></tbody></table></div>' +
          '<p class="ab-small ab-muted" style="margin:6px 0 0">Yr-1 turnover ₹' + inL(p.turn) + ' · EBITDA margin ' + p.opm + '%</p>' +
          '<div class="ab-row ab-mt"><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" data-msuse="' + MSME_BIZ.indexOf(p) + '">Use this project</button></div></div>';
      }).join('');
    }
    function renderMs0() {
      $('#msBody').innerHTML =
        '<div class="ab-card" style="padding:12px 16px"><div class="ab-pill-row">' + MSME_CATS.map(function (c) {
          return '<button type="button" class="ab-pill" data-mscat="' + c[0] + '">' + c[1] + '</button>';
        }).join('') + '</div><div class="ab-field" style="margin-top:10px"><label>Search project types</label><input class="ab-input" id="msQ" type="text" value="' + esc(msQ) + '" placeholder="e.g. dairy, CNC, pickle, resort"></div></div>' +
        '<div id="msGrid" class="ab-grid-2" style="margin-top:12px">' + msGridHtml() + '</div>';
      el.querySelectorAll('[data-mscat]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mscat') === msSector); });
    }
    function useMsPreset(i) {
      var p = MSME_BIZ[i]; if (!p) return;
      msstate = { scheme: p.c, biz: p.n, prop: msstate.prop || 'Applicant name', stateO: msstate.stateO || 'Odisha', entity: msstate.entity || 'proprietor', udyam: p.c === 'sui' ? 'special' : msstate.udyam === 'special' ? 'special' : 'small',
        land: p.land, bldg: p.bldg, mach: p.mach.map(function (r) { return [r[0], r[1]]; }), util: p.util, preop: p.preop,
        wc: p.wc, wcMarginPct: msstate.wcMarginPct || 25, turn: p.turn, opm: p.opm, growth: msstate.growth || 10,
        equityPct: p.c === 'pmfme' ? 10 : p.c === 'sui' ? 15 : p.c === 'vishwakarma' ? 5 : 20, rate: msstate.rate || 11, ccRate: msstate.ccRate || 11,
        tenure: msstate.tenure || 6, morat: msstate.morat || 6, ccUtil: msstate.ccUtil || 75,
        vkTrade: msstate.vkTrade || 0, vkT1: msstate.vkT1 || 100000, vkT2: msstate.vkT2 || 0, fmeMach: msstate.fmeMach || 2000000,
        suiGreen: true, suiSc: p.c === 'sui', cgLoan: msstate.cgLoan || 5000000, cgCat: msstate.cgCat || 'std', cgLender: msstate.cgLender || 'bank', cgDef: msstate.cgDef === true,
        age: true, udyamOK: false, docs: false };
      msSaveNow(); mstool = 'builder'; renderMsme();
      C.toast('Preset loaded: ' + p.n + ' (' + p.c + ' track)');
    }
    /* ---------- MSME PDF builders (10 pages) ---------- */
    function msPdfTitle(doc, t) {
      doc.addPage(); var y = 46;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(t, 40, y); y += 6;
      doc.setDrawColor(200); doc.line(40, y, 555, y); y += 18; doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      return y;
    }
    function buildMsPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var m = msModel(), s = msstate, S = msSchemeObj(), doc = new J({ unit: 'pt', format: 'a4' }), y = 0;
      dprBand(doc);
      function kv(k, v, bold) { var arr = doc.splitTextToSize(String(k), 330); arr.forEach(function (a) { if (y > 790) { doc.addPage(); y = 46; } doc.text(a, 40, y); y += 14; }); var yy = y - 14 * arr.length; doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.text(String(v), 555, yy, { align: 'right' }); doc.setFont('helvetica', 'normal'); }
      function ln(t, size) { doc.setFontSize(size || 10); doc.splitTextToSize(String(t), 515).forEach(function (a) { if (y > 790) { doc.addPage(); y = 46; } doc.text(a, 40, y); y += size === 8 ? 11 : 14; }); y += 3; }
      var d = new Date();
      // p1 cover
      doc.setFontSize(15); doc.text('SaralHelp — MSME CMA & DPR (' + S.n + ')', 40, 50);
      doc.setFontSize(10);
      doc.text('Unit: ' + s.biz + ' · Constitution: ' + s.entity + ' · Udyam tier: ' + s.udyam + ' · State: ' + s.stateO, 40, 74);
      doc.text('Promoters: ' + s.prop, 40, 92);
      doc.text('Prepared: ' + d.toLocaleDateString('en-IN') + ' · 100% browser-computed · not an official filing', 40, 110);
      y = 130;
      ln('Executive summary: proposed ' + s.biz.toLowerCase() + ' with a total project cost of ' + moneyP(m.tpc) + ' — promoter equity ' + moneyP(m.equity) + ' (' + s.equityPct + '%), ' + (m.subsidy > 0 ? 'capital subsidy ' + moneyP(m.subsidy) + ', ' : '') + 'bank term loan ' + moneyP(m.tl) + ' over ' + m.yrs + ' years at ' + s.rate + '% and a working-capital CC limit of ' + moneyP(m.cc) + '. Year-1 revenue is projected at ' + moneyP(s.turn) + ' at a ' + s.opm + '% EBITDA margin, giving an average DSCR of ' + m.dscr.toFixed(2) + 'x and year-1 current ratio ' + m.cr.toFixed(2) + 'x. ' + (s.scheme === 'msme' ? 'The facility is proposed to be covered under CGTMSE (collateral-free up to the applicable ceiling).' : '') + ' ' + S.note);
      y += 4; kv('Total project cost', moneyP(m.tpc), true);
      kv('Promoter equity', moneyP(m.equity)); kv('Capital subsidy', m.subsidy > 0 ? moneyP(m.subsidy) : '—');
      kv('Bank term loan', moneyP(m.tl), true); kv('CC limit', moneyP(m.cc));
      kv('Avg DSCR / CR', m.dscr.toFixed(2) + 'x / ' + m.cr.toFixed(2) + 'x', true);
      // p2 promoter & Udyam
      y = msPdfTitle(doc, '1. Promoter & Udyam profile');
      kv('Unit name', s.biz); kv('Promoters', s.prop); kv('Constitution', s.entity); kv('Udyam tier', s.udyam); kv('State', s.stateO);
      y += 4; ln('Udyam registration, PAN and GST details to be attached as per the checklist. For SC/ST or women promoters under Stand-Up India, attach community/women-ownership proof; for state subsidy (MKUY/CMEGP), attach the DIC application and category certificate where applicable.', 9);
      // p3 industry & process flow
      y = msPdfTitle(doc, '2. Industry & process flow');
      var preset = MSME_BIZ.filter(function (p) { return p.n === s.biz; })[0];
      ln(preset ? preset.d : 'Business model as described by the promoter.', 9);
      ln('Process: procurement of inputs -> processing / service delivery in the itemised machinery schedule -> quality check and packaging -> dispatch to institutional and retail buyers. Key raw materials, utilities and statutory licences (Udyam, GST, FSSAI/factory licence where applicable) are enumerated in the annexures. The machinery schedule in Section 4 reflects current supplier quotations.', 9);
      // p4 cost of project & machinery
      y = msPdfTitle(doc, '3. Cost of project & machinery');
      if (s.land) kv('Land', moneyP(s.land));
      if (s.bldg) kv('Building / civil works', moneyP(s.bldg));
      s.mach.forEach(function (r) { kv(r[0] || 'Machinery item', moneyP(Math.max(0, C.num(r[1])))); });
      if (s.util) kv('Misc. fixed assets & utilities', moneyP(s.util));
      if (s.preop) kv('Pre-operative expenses', moneyP(s.preop));
      kv('Working-capital margin', moneyP(m.wcMargin)); kv('Total project cost', moneyP(m.tpc), true);
      // p5 MoF & subsidy/CGTMSE
      y = msPdfTitle(doc, '4. Means of finance & subsidy / CGTMSE');
      kv('Promoter equity', moneyP(m.equity) + ' (' + s.equityPct + '%)');
      kv('Capital subsidy', m.subsidy > 0 ? moneyP(m.subsidy) : '—');
      kv('Bank term loan', moneyP(m.tl), true); kv('CC limit', moneyP(m.cc));
      y += 4;
      ln((m.subNote ? 'Subsidy basis: ' + m.subNote + '. ' : '') + (s.scheme === 'msme' || s.scheme === 'sui' ? 'Collateral-free cover requested under CGTMSE as applicable to the sanctioned exposure. ' : '') + 'Moratorium: ' + m.morat + ' months. Repayment by equated monthly instalments after moratorium.', 9);
      // p6 CMA profitability
      y = msPdfTitle(doc, '5. CMA profitability (5-7 year projection)');
      m.rows.forEach(function (r) { ln('Year ' + r.y + ':  revenue ' + moneyP(r.rev) + ' · EBITDA ' + moneyP(r.ebitda) + ' · depreciation ' + moneyP(r.dep) + ' · interest ' + moneyP(r.int) + ' · PAT ' + moneyP(r.pat) + ' · principal ' + moneyP(r.pr) + ' · DSCR ' + r.dscr.toFixed(2), 9); });
      // p7 depreciation & amortisation
      y = msPdfTitle(doc, '6. Depreciation & amortisation');
      kv('Dep. on plant & machinery (15% WDV)', moneyP(m.machSum * 0.15));
      kv('Dep. on building (10% WDV)', moneyP(Math.max(0, C.num(s.bldg)) * 0.10));
      kv('Dep. on misc fixed + pre-op (10% WDV)', moneyP((Math.max(0, C.num(s.util)) + Math.max(0, C.num(s.preop))) * 0.10));
      y += 4; ln('Amortisation: ' + m.yrs + '-year term loan at ' + s.rate + '% with a ' + m.morat + '-month principal moratorium (interest serviced during moratorium). Year-wise principal/interest split is reflected in the CMA table above. Working capital carries ' + s.ccUtil + '% average utilisation of the CC limit at ' + s.ccRate + '%.', 9);
      // p8 ratio analysis
      y = msPdfTitle(doc, '7. Ratio analysis');
      kv('Average DSCR', m.dscr.toFixed(2) + 'x', true);
      kv('Year-1 current ratio', m.cr.toFixed(2) + 'x');
      kv('Year-' + m.yrs + ' TOL/TNW', m.rows[m.yrs - 1].tolltnw > 0 ? m.rows[m.yrs - 1].tolltnw.toFixed(2) + 'x' : '—');
      kv('Project IRR (pre-tax)', (m.irr * 100).toFixed(1) + '%');
      kv('Payback on project cost', m.payback > 0 ? m.payback.toFixed(1) + ' years' : 'not at these margins');
      kv('Break-even (approx.)', m.bep.toFixed(0) + '%');
      y += 4; ln('Simplified CMA model — pre-tax, operating-margin based, single-factor depreciation. The statutory CMA forms (I-VI) will be prepared by the promoter\'s CA from these workings.', 9);
      // p9 CGTMSE terms
      y = msPdfTitle(doc, '8. CGTMSE / guarantee terms');
      ln('Coverage tiers (share of amount in default): 75% standard; 85% for micro loans up to Rs 5 lakh and SC/ST, PwD, transgender, Aspirational-district and ZED units; 80% for NE/J&K/Ladakh up to Rs 50 lakh; 90% for women entrepreneurs and Agniveer-promoted MSEs; +5 percentage points in RBI credit-deficient districts. Annual guarantee fee from 01.04.2025: 0.37% (up to Rs 10 lakh) rising slab-wise to 1.20% (Rs 8-10 crore), with a 10% concession for eligible categories. Ceiling: Rs 10 crore for banks and select FIs from 1 April 2025; Rs 2 crore for SFB/RRB/SFC/co-operative banks; Rs 50 lakh for MFIs. Medium enterprises are not covered.', 9);
      // p10 declaration
      y = msPdfTitle(doc, '9. Declaration & document checklist');
      ln('We declare that the information in this report is true to the best of our knowledge, that the credit facilities will be used solely for the purposes stated, and that the unit meets the eligibility conditions of the scheme indicated above.', 9);
      y += 4; ln('Documents: ' + (MS_CK.filter(function (x) { return msLoadCk()[x]; }).join('; ') || 'to be attached'), 9);
      y += 8; ln('Prepared with the SaralHelp browser workbench for discussion with the bank / portal. Scheme terms verified December 2026; confirm current norms with the lender, DIC or official portal. Not a sanction or official filing.', 8);
      C.pdfFoot({ doc: doc }, 'MSME CMA & DPR draft — not a sanction or official filing. Verify with your CA.');
      doc.save('msme-dpr-' + (s.biz || 'draft').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.pdf');
      C.toast('MSME CMA & DPR PDF downloaded');
    }
    /* Tool 6: PDF preview, checklist & portals */
    var MS_CK = ['Udyam registration certificate', 'PAN & GST registration', 'Promoter Aadhaar & KYC', '3-year ITR / financials (existing units)', 'Machinery quotations', 'Title deed / rent agreement for premises', 'Community or women-ownership certificate (Stand-Up India)', 'PM Vishwakarma registration ID & closure proof of prior loans', 'FSSAI licence (PM-FME units)', 'DIC / APICOL application (MKUY / CMEGP)', 'CGTMSE cover request in sanction terms'];
    var MS_PORTALS = [['jansamarth.in', 'https://www.jansamarth.in'], ['standupmitra.in', 'https://www.standupmitra.in'], ['pmvishwakarma.gov.in', 'https://pmvishwakarma.gov.in'], ['pmfme.mofpi.gov.in', 'https://pmfme.mofpi.gov.in'], ['cgtmse.in', 'https://www.cgtmse.in'], ['udyamregistration.gov.in', 'https://udyamregistration.gov.in']];
    function renderMs6() {
      var m = msModel();
      $('#msBody').innerHTML =
        '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">What the 10-page bank PDF contains</h3><ol style="margin:10px 0 0 18px;padding:0;color:var(--ab-muted);font-size:13.5px;line-height:1.9">' +
        ['Cover & executive summary (' + msSchemeObj().n + ')', 'Promoter & Udyam profile', 'Industry & process flow', 'Cost of project & machinery schedule', 'Means of finance & subsidy / CGTMSE', '5–7 year CMA profitability', 'Depreciation & amortisation', 'Ratio analysis (DSCR · CR · TOL/TNW · IRR · BEP)', 'CGTMSE / guarantee terms', 'Declaration & document checklist'].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') +
        '</ol><p class="ab-small ab-muted" style="margin:10px 0 0">Export from the buttons below the workbench.</p></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Submission checklist (saved in this browser)</h3><div style="margin-top:10px;line-height:2">' +
        MS_CK.map(function (x) { return '<label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" data-msck="' + esc(x) + '"' + (msLoadCk()[x] ? ' checked' : '') + '> <span style="font-size:13.5px">' + esc(x) + '</span></label>'; }).join('') +
        '</div><h3 class="ab-card-title" style="margin-top:16px">Official portals</h3><div class="ab-row" style="gap:8px;flex-wrap:wrap">' +
        MS_PORTALS.map(function (p) { return '<a class="ab-btn ab-btn-sm" href="' + p[1] + '" target="_blank" rel="noopener">' + p[0] + ' ↗</a>'; }).join('') + '</div></div>' +
        '</div>';
    }

    /* ---------- legacy generator (Mudra / MSME subs) ---------- */
    function renderGenerator(sub) {
      var s = SCHEMES[sub];
      var b = $('#prBody');
      var otherSel = '<div class="ab-field"><label for="prOther">Scheme</label><select class="ab-select" id="prOther"><option value="msme">General MSME term loan</option><option value="standup">Stand-Up India</option><option value="cmegp">CMEGP</option></select></div>';
      b.innerHTML = '<div class="ab-card"><h3 class="ab-card-title">' + esc(s.kicker) + '</h3>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="prName">Promoter name</label><input class="ab-input" id="prName" type="text" value="Applicant name"></div>' +
          '<div class="ab-field"><label for="prUnit">Enterprise / unit name</label><input class="ab-input" id="prUnit" type="text" value="Proposed enterprise"></div>' +
          otherSel +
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
        {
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
      b.insertAdjacentHTML('beforeend', faqSecHtml('tplFaq', 'Checklist rules, in plain terms'));
      mountFaq('tplFaq', 'tpl');
    }
    function downloadTemplate(name) {
      var t = C.pdfOpen(name, 'Document checklist outline — ' + CHECKLISTS[name].length + ' items, general bank-document outline only.');
      if (!t) { C.toast('PDF library unavailable'); return; }
      C.pdfSection(t, 'Checklist');
      C.pdfTable(t,
        [{ x: 40, w: 45, label: '#' }, { x: 85, w: 470, label: 'Document' }],
        CHECKLISTS[name].map(function (x, i) { return [String(i + 1), x]; }));
      C.pdfLine(t, 'The actual format depends on the scheme portal, bank and state nodal agency. No official forms are reproduced here.', 8.5);
      C.pdfFoot(t, 'Checklist outline from saralhelp.com — verify the current format with the scheme portal, bank or nodal agency.');
      t.doc.save(name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pdf');
      C.toast('Downloaded ' + name);
    }
    function downloadDpr() {
      var lines = reportLines();
      var t = C.pdfOpen(String(lines[0]).replace(/^SaralHelp — /, ''), 'Draft project report estimate · Promoter: ' + ($('#prName') ? $('#prName').value : '—') + ' · Unit: ' + ($('#prUnit') ? $('#prUnit').value : '—'));
      if (!t) { C.toast('PDF library unavailable'); return; }
      lines.slice(1).forEach(function (ln) {
        var s = String(ln);
        if (/^(Promoter|Unit): /.test(s)) return; // already in the header subtitle
        if (!s) { t.y += 6; return; }
        C.pdfLine(t, s, 10);
        t.y += 2;
      });
      C.pdfFoot(t, 'Indicative draft for discussion with your banker — not an official sanction.');
      t.doc.save(active + '-draft.pdf'); C.toast('DPR draft PDF downloaded');
    }

    /* ---------- events ---------- */
    var saveT = 0;
    function debouncedSave() { clearTimeout(saveT); saveT = setTimeout(saveDraft, 300); }
    el.addEventListener('input', function (e) {
      var t = e.target;
      if (active === 'msme-others') {
        if (t.id === 'msQ') { msQ = t.value; var mg = document.getElementById('msGrid'); if (mg) mg.innerHTML = msGridHtml(); return; }
        if (t.id === 'mpTurn' || t.id === 'mpCa' || t.id === 'mpCl') { updateMs5Out(); return; }
        var msf = t.getAttribute && t.getAttribute('data-ms');
        if (msf) { msstate[msf] = t.type === 'number' ? C.num(t.value) : t.value; msSave(); if (mstool === 'builder') { renderMsOut(); drawMsMof(msModel()); } else if (mstool === 'cma') updateMs2Out(); else if (mstool === 'cgtmse') updateMs3Out(); else if (mstool === 'schemes') updateMs4Out(); return; }
        var msri = t.getAttribute && t.getAttribute('data-msri');
        if (msri !== null && msstate.mach[+msri]) { msstate.mach[+msri][t.getAttribute('data-msf') === '1' ? 1 : 0] = t.getAttribute('data-msf') === '1' ? C.num(t.value) : t.value; msSave(); if (mstool === 'builder') { renderMsOut(); drawMsMof(msModel()); } }
        return;
      }
      if (active === 'mudra-dpr') {
        if (t.id === 'muQ') { muQ = t.value; updateMuGrid(); return; }
        var mf = t.getAttribute && t.getAttribute('data-mu');
        if (mf) { mstate[mf] = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? C.num(t.value) : (mf === 'repaid' || mf === 'age18' || mf === 'nonfarm' || mf === 'nodefault' || mf === 'docs' ? t.value === 'yes' : t.value)); mSave(); if (mtool === 'builder') { renderMuOut(); drawMuSplit(mModel()); drawMuMof(mModel()); } else if (mtool === 'cash') { updateMu2Out(); renderMuKpis(); } else if (mtool === 'card') { updateMu4Out(); renderMuKpis(); } else if (mtool === 'proj') { renderMTool(); renderMuKpis(); } return; }
        var mri = t.getAttribute && t.getAttribute('data-mri');
        if (mri !== null && mstate.mach[+mri]) { mstate.mach[+mri][t.getAttribute('data-mrf') === '1' ? 1 : 0] = t.getAttribute('data-mrf') === '1' ? C.num(t.value) : t.value; mSave(); if (mtool === 'builder') renderMuOut(); }
        return;
      }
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
      if (active === 'msme-others') {
        var msf2 = t.getAttribute && t.getAttribute('data-ms');
        if (msf2) { msstate[msf2] = t.type === 'checkbox' ? t.checked : (msf2 === 'suiGreen' || msf2 === 'cgDef' ? t.value === 'yes' : t.value); msSave(); if (mstool === 'builder') { renderMsOut(); drawMsMof(msModel()); renderMsKpis(); } else if (mstool === 'cma') updateMs2Out(); else if (mstool === 'cgtmse') updateMs3Out(); else if (mstool === 'schemes') updateMs4Out(); }
        return;
      }
      if (active === 'mudra-dpr') {
        var mf2 = t.getAttribute && t.getAttribute('data-mu');
        if (mf2) { mstate[mf2] = t.type === 'checkbox' ? t.checked : (mf2 === 'repaid' || mf2 === 'age18' || mf2 === 'nonfarm' || mf2 === 'nodefault' || mf2 === 'docs' ? t.value === 'yes' : t.value); mSave(); if (mf2 === 'tier' || mf2 === 'entity' || mf2 === 'stage') { updateMuShell(); renderMudra(); } else if (mtool === 'builder') { renderMuOut(); if (mf2 === 'stock') { killChart('mSplit'); killChart('mMof'); drawMuSplit(mModel()); drawMuMof(mModel()); } } else { renderMTool(); renderMuKpis(); } }
        return;
      }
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
      var mtier = t.closest && t.closest('[data-mutier]'); if (mtier) { mstate.tier = mtier.getAttribute('data-mutier'); mSave(); renderMudra(); return; }
      var mtool2 = t.closest && t.closest('[data-mutool]'); if (mtool2) { mtool = mtool2.getAttribute('data-mutool'); killAll(); markMuPills(); renderMTool(); return; }
      var mcat = t.closest && t.closest('[data-mucat]'); if (mcat) { muSector = mcat.getAttribute('data-mucat'); renderMudra(); return; }
      var muse = t.closest && t.closest('[data-muuse]'); if (muse) { useMuPreset(+muse.getAttribute('data-muuse')); return; }
      var mload = t.closest && t.closest('[data-muload]'); if (mload) { var mb = MUDRA_BANKS[+mload.getAttribute('data-muload')]; mstate.rate = (mb.lo + mb.hi) / 2; mSave(); C.toast('Rate set to ' + mstate.rate.toFixed(2) + '% (midpoint of ' + mb.n + ' indicative range)'); renderMudra(); return; }
      if (t.id === 'muAddRow') { mstate.mach.push(['New equipment item', 0]); mSave(); renderMudra(); return; }
      var mdel = t.closest && t.closest('[data-mudel]'); if (mdel) { mstate.mach.splice(+mdel.getAttribute('data-mudel'), 1); if (!mstate.mach.length) mstate.mach.push(['Main equipment', 0]); mSave(); renderMudra(); return; }
      if (t.id === 'muPdf') { buildMuPdf(); return; }
      if (t.id === 'muPdf1') { buildMuOnePager(); return; }
      if (t.id === 'muReset') { if (window.confirm('Reset the Mudra draft stored in this browser?')) { try { localStorage.removeItem(MD_KEY); } catch (x) {} mstate = null; mLoad(); renderMudra(); } return; }
      var mck = t.closest && t.closest('[data-muck]'); if (mck) { var mo = mLoadCk(); mo[mck.getAttribute('data-muck')] = mck.checked; mSaveCk(mo); return; }
      var msch = t.closest && t.closest('[data-msch]'); if (msch) { msstate.scheme = msch.getAttribute('data-msch'); msSave(); renderMsme(); return; }
      var mst2 = t.closest && t.closest('[data-mstool]'); if (mst2) { mstool = mst2.getAttribute('data-mstool'); killAll(); markMsPills(); renderMsTool(); return; }
      var mscat = t.closest && t.closest('[data-mscat]'); if (mscat) { msSector = mscat.getAttribute('data-mscat'); renderMsme(); return; }
      var msuse = t.closest && t.closest('[data-msuse]'); if (msuse) { useMsPreset(+msuse.getAttribute('data-msuse')); return; }
      if (t.id === 'msAddRow') { msstate.mach.push(['New machinery item', 0]); msSave(); renderMsme(); return; }
      var msdel = t.closest && t.closest('[data-msdel]'); if (msdel) { msstate.mach.splice(+msdel.getAttribute('data-msdel'), 1); if (!msstate.mach.length) msstate.mach.push(['Main machinery', 0]); msSave(); renderMsme(); return; }
      if (t.id === 'msPdf') { buildMsPdf(); return; }
      if (t.id === 'msReset') { if (window.confirm('Reset the MSME draft stored in this browser?')) { try { localStorage.removeItem(MS_KEY); } catch (x) {} msstate = null; msLoadDraft(); renderMsme(); } return; }
      var msck = t.closest && t.closest('[data-msck]'); if (msck) { var mso = msLoadCk(); mso[msck.getAttribute('data-msck')] = msck.checked; msSaveCk(mso); return; }
    });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'project-reports') renderSub(e.detail.sub || 'pmegp-dpr'); });
    if (C.onThemeChange) C.onThemeChange(function () { if (active === 'pmegp-dpr') { killAll(); renderTool(); } else if (active === 'mudra-dpr') { killAll(); renderMudra(); } else if (active === 'msme-others') { killAll(); renderMsme(); } });

    function show(sub) { renderSub(sub || 'pmegp-dpr'); }
    root.SHDashboards.dpr.show = show;
  }
  root.SHDashboards.dpr = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
