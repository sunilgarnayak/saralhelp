#!/usr/bin/env node
/**
 * Full rebuild driver for one state: Overpass (bbox) + Wikipedia + state-level Wikidata overlays.
 * Writes data/local-pois/raw/{slug}.overpass.json (merged into existing categories, refilling empty
 * ones from the earlier run) and data/local-pois/raw/{slug}.wiki.json with all new Wikipedia pages
 * plus any earlier non-place items kept (deduped on output).
 *
 * Usage: node scripts/run_state_pois.mjs odisha [--osm] [--wiki]
 */
import fs from 'node:fs';
import path from 'node:path';

const UA = { 'User-Agent': 'SaralHelpLocalDirectory/1.0 (https://saralhelp.com/local/)' };
const OUT_DIR = 'data/local-pois';
const RAW_DIR = OUT_DIR + '/raw';
const STATES = {
  'andhra-pradesh': { name: 'Andhra Pradesh', bbox: [12.6, 76.7, 19.9, 84.8], capital: [16.5131, 80.5165], wiki: { name: 'Andhra Pradesh', capital: 'Amaravati', festivals: ['Ugadi', 'Sankranti', 'Pongal', 'Makar Sankranti', 'Lumbini Festival', 'Visakha Utsav', 'Tirupati Brahmotsavam', 'Sri Rama Navami', 'Karthika Deepam'] } },
  'arunachal-pradesh': { name: 'Arunachal Pradesh', bbox: [26.6, 91.5, 29.5, 97.4], capital: [27.0844, 93.6053], wiki: { name: 'Arunachal Pradesh', capital: 'Itanagar', festivals: ['Losar', 'Mopin', 'Solung', 'Dree Festival', 'Nyokum', 'Si-Donyi', 'Reh Festival', 'Aran', 'Boori Boot', 'Sangken'] } },
  'assam': { name: 'Assam', bbox: [24.1, 89.6, 28.0, 96.1], capital: [26.1433, 91.7898], wiki: { name: 'Assam', capital: 'Dispur', festivals: ['Bihu', 'Bohag Bihu', 'Magh Bihu', 'Kati Bihu', 'Ambubachi Mela', 'Ali-Ai-Ligang', 'Baishagu', 'Me-Dam-Me-Phi', 'Jonbeel Mela', 'Rongali Bihu'] } },
  'bihar': { name: 'Bihar', bbox: [24.2, 83.2, 27.6, 88.3], capital: [25.5941, 85.1376], wiki: { name: 'Bihar', capital: 'Patna', festivals: ['Chhath', 'Sonepur Cattle Fair', 'Pitrapaksha Mela', 'Rajgir Mahotsav', 'Bihula', 'Sama Chakeva', 'Jur Sital', 'Eid', 'Diwali', 'Holi'] } },
  'chhattisgarh': { name: 'Chhattisgarh', bbox: [17.7, 80.2, 24.2, 84.4], capital: [21.2514, 81.6296], wiki: { name: 'Chhattisgarh', capital: 'Raipur', festivals: ['Bastar Dussehra', 'Hareli', 'Madai Festival', 'Goncha', 'Champaran Mela', 'Rajim Kumbh', 'Bhoramdeo Mahotsav', 'Pola', 'Teeja'] } },
  'goa': { name: 'Goa', bbox: [14.9, 73.6, 15.9, 74.4], capital: [15.4909, 73.8278], wiki: { name: 'Goa', capital: 'Panaji', festivals: ['Carnival', 'Goa Carnival', 'Shigmo', 'Sao Joao', 'Bonderam', 'Chikal Kalo', 'Zagor', 'Ladainha', 'Sanjao'] } },
  'gujarat': { name: 'Gujarat', bbox: [20.0, 68.1, 24.8, 74.6], capital: [23.2156, 72.6369], wiki: { name: 'Gujarat', capital: 'Gandhinagar', festivals: ['Navratri', 'Garba', 'Uttarayan', 'Rann Utsav', 'Tarnetar Fair', 'Bhavnath Mahadev Fair', 'Modhera Dance Festival', 'Vautha Fair', 'Shamlaji Fair', 'Madhavpur Ghed Fair'] } },
  'haryana': { name: 'Haryana', bbox: [27.6, 74.4, 31.1, 77.7], capital: [30.7333, 76.7794], wiki: { name: 'Haryana', capital: 'Chandigarh', festivals: ['Surajkund International Crafts Mela', 'Gugga Naumi', 'Teej', 'Baisakhi', 'Kartik Cultural Festival', 'Mango Festival', 'Phalgun Mela', 'Pehowa Fair'] } },
  'himachal-pradesh': { name: 'Himachal Pradesh', bbox: [30.3, 75.5, 33.3, 79.1], capital: [31.1048, 77.1734], wiki: { name: 'Himachal Pradesh', capital: 'Shimla', festivals: ['Kullu Dussehra', 'Minjar Fair', 'Lavi Fair', 'Shivratri Fair', 'Fulaich', 'Halda', 'Losar', 'Sair', 'Renuka Fair', 'Nalwari Fair'] } },
  'jharkhand': { name: 'Jharkhand', bbox: [21.9, 83.3, 25.4, 88.0], capital: [23.3441, 85.3096], wiki: { name: 'Jharkhand', capital: 'Ranchi', festivals: ['Sarhul', 'Karma', 'Sohrai', 'Bandna', 'Tusu Parab', 'Jani Shikar', 'Mage Parab', 'Karama', 'Jawa', 'Chhath'] } },
  'karnataka': { name: 'Karnataka', bbox: [11.5, 74.0, 18.6, 78.6], capital: [12.9716, 77.5946], wiki: { name: 'Karnataka', capital: 'Bengaluru', festivals: ['Mysuru Dasara', 'Hampi Utsav', 'Kambala', 'Karaga', 'Ugadi', 'Makar Sankranti', 'Vairamudi Festival', 'Godachi Fair', 'Pattadakal Dance Festival', 'Mahamastakabhisheka'] } },
  'kerala': { name: 'Kerala', bbox: [8.2, 74.8, 12.9, 77.5], capital: [8.5241, 76.9366], wiki: { name: 'Kerala', capital: 'Thiruvananthapuram', festivals: ['Onam', 'Thrissur Pooram', 'Vishu', 'Theyyam', 'Nehru Trophy Boat Race', 'Attukal Pongala', 'Aranmula Uthrattadi Vallamkali', 'Chettikulangara Bharani', 'Kollam Pooram', 'Periyar Vallamkali'] } },
  'madhya-pradesh': { name: 'Madhya Pradesh', bbox: [21.0, 74.0, 26.9, 82.9], capital: [23.2599, 77.4126], wiki: { name: 'Madhya Pradesh', capital: 'Bhopal', festivals: ['Khajuraho Dance Festival', 'Tansen Samaroh', 'Malwa Utsav', 'Lokrang', 'Bhagoria Haat', 'Nagaji Mela', 'Ujjain Simhastha', 'Chandan Yatra', 'Maha Shivaratri'] } },
  'maharashtra': { name: 'Maharashtra', bbox: [15.6, 72.6, 22.1, 80.9], capital: [19.076, 72.8777], wiki: { name: 'Maharashtra', capital: 'Mumbai', festivals: ['Ganesh Chaturthi', 'Pandharpur Wari', 'Ellora Festival', 'Ajanta Festival', 'Nag Panchami', 'Pola', 'Gudi Padwa', 'Narali Purnima', 'Bail Pola', 'Kalidas Festival', 'Banganga Festival'] } },
  'manipur': { name: 'Manipur', bbox: [23.8, 93.0, 25.7, 94.8], capital: [24.817, 93.9368], wiki: { name: 'Manipur', capital: 'Imphal', festivals: ['Yaoshang', 'Lai Haraoba', 'Sangai Festival', 'Ningol Chakouba', 'Cheiraoba', 'Kut', 'Gang-Ngai', 'Chumpha', 'Kang', 'Heikru Hidongba'] } },
  'meghalaya': { name: 'Meghalaya', bbox: [25.0, 89.8, 26.2, 92.9], capital: [25.5788, 91.8933], wiki: { name: 'Meghalaya', capital: 'Shillong', festivals: ['Wangala', 'Shad Suk Mynsiem', 'Behdienkhlam', 'Nongkrem Dance', 'Strawberry Festival', 'Cherry Blossom Festival', 'Ahaia', 'Ka Pomblang Nongkrem'] } },
  'mizoram': { name: 'Mizoram', bbox: [21.9, 92.2, 24.6, 93.5], capital: [23.7271, 92.7176], wiki: { name: 'Mizoram', capital: 'Aizawl', festivals: ['Chapchar Kut', 'Mim Kut', 'Pawl Kut', 'Thalfavang Kut', 'Anthurium Festival'] } },
  'nagaland': { name: 'Nagaland', bbox: [25.2, 93.3, 27.1, 95.4], capital: [25.6751, 94.1086], wiki: { name: 'Nagaland', capital: 'Kohima', festivals: ['Hornbill Festival', 'Sekrenyi', 'Moatsu', 'Aoleang', 'Tuluni', 'Yemshe', 'Mimkut', 'Naknyulem', 'Metemneo'] } },
  'odisha': { name: 'Odisha', bbox: [17.7, 81.3, 22.8, 87.7], capital: [20.2961, 85.8245], wiki: { name: 'Odisha', capital: 'Bhubaneswar', festivals: ['Rath Yatra', 'Konark Dance Festival', 'Raja Parba', 'Nuakhai', 'Bali Jatra', 'Dhanu Jatra', 'Chhau', 'Mahaveer Jayanti', 'Kalinga Mahotsav', 'Raj Rani Festival', 'Dhanu Jatra', 'Sitalsasthi'] } },
  'punjab': { name: 'Punjab', bbox: [29.5, 73.8, 32.6, 76.9], capital: [30.7333, 76.7794], wiki: { name: 'Punjab, India', capital: 'Chandigarh', festivals: ['Baisakhi', 'Lohri', 'Hola Mohalla', 'Basant Panchami', 'Teeyan', 'Kila Raipur Rural Olympics', 'Harballabh Sangeet Sammelan', 'Maghi', 'Diwali'] } },
  'rajasthan': { name: 'Rajasthan', bbox: [23.0, 69.5, 30.2, 78.3], capital: [26.9124, 75.7873], wiki: { name: 'Rajasthan', capital: 'Jaipur', festivals: ['Pushkar Fair', 'Jaipur Literature Festival', 'Desert Festival', 'Gangaur', 'Teej', 'Marwar Festival', 'Elephant Festival', 'Mewar Festival', 'Baneshwar Fair', 'Nagaur Fair', 'Urs'] } },
  'sikkim': { name: 'Sikkim', bbox: [27.0, 88.0, 28.2, 89.0], capital: [27.3389, 88.6065], wiki: { name: 'Sikkim', capital: 'Gangtok', festivals: ['Losar', 'Losar Festival', 'Saga Dawa', 'Pang Lhabsol', 'Bumchu', 'Tendong Lho Rum Faat', 'Maghe Sankranti', 'Tihar', 'Dasain'] } },
  'tamil-nadu': { name: 'Tamil Nadu', bbox: [8.0, 76.2, 13.6, 80.4], capital: [13.0827, 80.2707], wiki: { name: 'Tamil Nadu', capital: 'Chennai', festivals: ['Pongal', 'Thai Pongal', 'Mattu Pongal', 'Chithirai Thiruvizha', 'Natyanjali', 'Mamallapuram Dance Festival', 'Karthigai Deepam', 'Mahamaham', 'Velankanni Festival', 'Aadi Perukku', 'Jallikattu'] } },
  'telangana': { name: 'Telangana', bbox: [15.8, 77.2, 19.9, 81.4], capital: [17.385, 78.4867], wiki: { name: 'Telangana', capital: 'Hyderabad', festivals: ['Bonalu', 'Bathukamma', 'Sammakka Saralamma Jatara', 'Kakatiya Utsav', 'Peerla Panduga', 'Sadar', 'Ugadi', 'Sankranti'] } },
  'tripura': { name: 'Tripura', bbox: [22.9, 91.0, 24.6, 92.4], capital: [23.8315, 91.2868], wiki: { name: 'Tripura', capital: 'Agartala', festivals: ['Kharchi Puja', 'Garia Puja', 'Ker Puja', 'Bizhu', 'Orange and Tourism Festival', 'Neermahal Water Festival'] } },
  'uttar-pradesh': { name: 'Uttar Pradesh', bbox: [23.8, 77.0, 30.5, 84.7], capital: [26.8467, 80.9462], wiki: { name: 'Uttar Pradesh', capital: 'Lucknow', festivals: ['Kumbh Mela', 'Ganga Mahotsav', 'Taj Mahotsav', 'Lathmar Holi', 'Ayodhya Deepotsav', 'Dev Deepawali', 'Ram Navami', 'Krishna Janmashtami', 'Bateshwar Fair', 'Nauchandi Mela'] } },
  'uttarakhand': { name: 'Uttarakhand', bbox: [28.7, 77.5, 31.5, 81.1], capital: [30.3165, 78.0322], wiki: { name: 'Uttarakhand', capital: 'Dehradun', festivals: ['Nanda Devi Raj Jat', 'Kumbh Mela', 'Harela', 'Phool Dei', 'Uttarayani', 'Hilljatra', 'Bagwal', 'Kandali Festival', 'Ganga Dussehra'] } },
  'west-bengal': { name: 'West Bengal', bbox: [21.5, 85.8, 27.3, 89.9], capital: [22.5726, 88.3639], wiki: { name: 'West Bengal', capital: 'Kolkata', festivals: ['Durga Puja', 'Kali Puja', 'Poush Mela', 'Gajan', 'Jhapan', 'Bishnupur Mela', 'Ganga Sagar Mela', 'Rash Yatra', 'Charak Puja', 'Bhai Phonta'] } },
  'andaman-and-nicobar-islands': { name: 'Andaman and Nicobar Islands', bbox: [6.7, 92.2, 13.6, 94.3], capital: [11.6234, 92.7265], wiki: { name: 'the Andaman and Nicobar Islands', capital: 'Port Blair', festivals: ['Island Tourism Festival', 'Subhash Mela', 'Vivekananda Mela', 'Panguni Uthiram'] } },
  'chandigarh': { name: 'Chandigarh', bbox: [30.6, 76.6, 30.8, 76.9], capital: [30.7333, 76.7794], wiki: { name: 'Chandigarh', capital: 'Chandigarh', festivals: ['Rose Festival', 'Chandigarh Carnival', 'Mango Festival', 'Teej', 'Baisakhi'] } },
  'dadra-and-nagar-haveli-and-daman-and-diu': { name: 'Dadra and Nagar Haveli and Daman and Diu', bbox: [20.0, 72.5, 20.6, 73.3], capital: [20.3974, 72.8328], wiki: { name: 'Dadra and Nagar Haveli and Daman and Diu', capital: 'Daman', festivals: ['Nariyal Purnima', 'Garba', 'Tarpa Festival', 'Bhavada', 'Gangaji Fair'] } },
  'delhi': { name: 'Delhi', bbox: [28.4, 76.8, 28.9, 77.4], capital: [28.6139, 77.209], wiki: { name: 'Delhi', capital: 'New Delhi', festivals: ['Phool Walon Ki Sair', 'Qutub Festival', 'Delhi International Arts Festival', 'Garden Tourism Festival', 'Mango Festival', 'Urs of Nizamuddin', 'Basant Panchami'] } },
  'jammu-and-kashmir': { name: 'Jammu and Kashmir', bbox: [32.3, 73.8, 37.1, 80.3], capital: [34.0837, 74.7973], wiki: { name: 'Jammu and Kashmir', capital: 'Srinagar', festivals: ['Tulip Festival', 'Navreh', 'Kheer Bhawani Mela', 'Baisakhi', 'Urs', 'Shikara Festival', 'Saffron Festival', 'Lohri'] } },
  'ladakh': { name: 'Ladakh', bbox: [32.5, 76.0, 37.1, 80.3], capital: [34.1526, 77.5771], wiki: { name: 'Ladakh', capital: 'Leh', festivals: ['Hemis Festival', 'Losar', 'Dosmoche', 'Yuru Kabgyat', 'Sindhu Darshan Festival', 'Naropa Festival', 'Galdan Namchot', 'Spituk Gustor'] } },
  'lakshadweep': { name: 'Lakshadweep', bbox: [8.0, 71.7, 12.5, 74.1], capital: [10.5669, 72.642], wiki: { name: 'Lakshadweep', capital: 'Kavaratti', festivals: ['Minicoy Lava Festival', 'Eid', 'Milad-un-Nabi', 'Bakrid'] } },
  'puducherry': { name: 'Puducherry', bbox: [10.0, 79.5, 12.1, 80.0], capital: [11.9416, 79.8083], wiki: { name: 'Puducherry', capital: 'Pondicherry', festivals: ['Masi Magam', 'Bastille Day', 'Villianur Car Festival', 'Fete de Puducherry', 'Mangani Festival', 'Pongal'] } },
};

const slug = process.argv[2];
const flags = process.argv.slice(3);
if (!STATES[slug]) { console.error('unknown state', slug); process.exit(2); }
const st = STATES[slug];

const MIRRORS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const cooldown = {};
async function overpass(q) {
  let err = '';
  for (let t = 0; t < 8; t++) {
    const now = Date.now(); let url = MIRRORS.find(m => !(cooldown[m] > now));
    if (!url) { await new Promise(r => setTimeout(r, 4000)); continue; }
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), 100000);
    try {
      const r = await fetch(url, { method: 'POST', signal: c.signal, headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' }, body: 'data=' + encodeURIComponent(q) });
      clearTimeout(tm); const text = await r.text();
      if (!r.ok) { err = 'HTTP ' + r.status; cooldown[url] = Date.now() + (r.status === 429 ? 20000 : 8000); continue; }
      return (JSON.parse(text).elements || []);
    } catch (e) { clearTimeout(tm); err = e.message; cooldown[url] = Date.now() + 6000; }
  }
  throw new Error('overpass failed: ' + err);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ------------------------------ OSM ------------------------------ */
const cats = {
  hospitals: [
    'nwr["amenity"~"hospital|clinic|doctors|pharmacy"](BBOX);',
    'nwr["healthcare"~"hospital|clinic|centre"](BBOX);',
  ],
  schools: ['nwr["amenity"~"school|college|university|kindergarten"](BBOX);'],
  government: [
    'nwr["office"~"government|administrative"](BBOX);',
    'nwr["office"]["name"~"RTO|Regional Transport|Collectorate|District Collector|Tahsildar|Tehsildar|Tahsil Office|Municipal Corporation|Municipal Council|Nagar Nigam|Nagar Palika|Block Development Office|BDO Office",i](BBOX);',
    'nwr["amenity"~"townhall|police|courthouse|post_office"](BBOX);',
    'nwr["amenity"]["name"~"RTO|Regional Transport Office|Collectorate|Tahsildar|Tehsildar|Tahsil Office|Municipal Corporation|Municipal Council|Nagar Nigam|Nagar Palika|Block Development Office|BDO Office|Post Office",i](BBOX);',
  ],
  utility: [
    'nwr["amenity"~"bank|atm|bus_station|railway_station|fire_station"](BBOX);',
    'nwr["shop"~"bank|money_lender|financial|insurance|pawnbroker|bureau_de_change"](BBOX);',
    'nwr["office"~"utility|water_utility|energy_supplier|telecommunication|electricity|gas|financial"](BBOX);',
    'nwr["office"]["name"~"Electricity|Electric Supply|Power House|Water Works|Water Supply|Telecom|BSNL|Gas Office|Bank",i](BBOX);',
    'nwr["amenity"="fuel"](BBOX);',
  ],
  tourism: [
    'nwr["tourism"~"attraction|museum|viewpoint|theme_park|zoo|gallery|artwork|aquarium"](BBOX);',
    'nwr["historic"](BBOX);',
    'nwr["leisure"~"park|garden|nature_reserve"](BBOX);',
    'nwr["natural"="waterfall"](BBOX);',
    'nwr["leisure"~"stadium|sports_centre"](BBOX);',
    'nwr["amenity"~"theatre|cinema|arts_centre|planetarium"](BBOX);',
  ],
};
const EXTRA = {
  utility: [
    'nwr["shop"~"bank|money_lender|financial|insurance|pawnbroker|bureau_de_change"](BBOX);',
    'nwr["office"~"financial"](BBOX);',
    'nwr["amenity"="fuel"](BBOX);',
  ],
  tourism: [
    'nwr["leisure"~"stadium|sports_centre"](BBOX);',
    'nwr["amenity"~"theatre|cinema|arts_centre|planetarium"](BBOX);',
  ],
};
function classify(t) {
  const has = (v, list) => list.indexOf(String(v || '').toLowerCase()) > -1;
  const nm = String(t.name || t['name:en'] || '');
  if ((t.amenity && has(t.amenity, 'hospital|clinic|doctors|pharmacy')) || (t.healthcare && has(t.healthcare, 'hospital|clinic|centre'))) {
    let sub = 'Hospital';
    if (t.healthcare === 'clinic' || t.amenity === 'clinic') sub = 'Clinic';
    else if (t.healthcare === 'centre') sub = 'Health centre';
    else if (t.amenity === 'doctors') sub = 'Doctors';
    else if (t.amenity === 'pharmacy') sub = 'Pharmacy';
    return { mapCategory: 'hospital', tabGroup: 'hospitals', subType: sub };
  }
  if (t.amenity && has(t.amenity, 'school|college|university|kindergarten')) {
    const m = { school: 'School', college: 'College', university: 'University', kindergarten: 'Kindergarten' };
    return { mapCategory: 'school', tabGroup: 'schools', subType: m[t.amenity] || 'School' };
  }
  if (t.amenity === 'police' || /\bpolice\b/i.test(nm)) return { mapCategory: 'police', tabGroup: 'government', subType: 'Police station' };
  if (t.amenity === 'fire_station') return { mapCategory: 'fire', tabGroup: 'utility', subType: 'Fire station' };
  if (t.amenity === 'courthouse' || /\bcourt\b/i.test(nm)) return { mapCategory: 'courthouse', tabGroup: 'government', subType: 'Court' };
  if (t.amenity === 'post_office' || /\bpost office\b|^post office$/i.test(nm) || /^[A-Z][A-Za-z .'-]+ (B\.?O|S\.?O|H\.?O)\.?$/.test(nm)) return { mapCategory: 'post_office', tabGroup: 'government', subType: 'Post office' };
  if (t.amenity === 'bank' || t.shop === 'bank' || /^bank\b/i.test(nm)) return { mapCategory: 'bank', tabGroup: 'utility', subType: 'Bank' };
  if (t.amenity === 'atm') return { mapCategory: 'bank', tabGroup: 'utility', subType: 'ATM' };
  if (t.office === 'government' || t.office === 'administrative' || /Collectorate|District Collector|Tahsildar|Tehsildar|Tahsil|Municipal|Nagar Nigam|Nagar Palika|Block Development|BDO Office|\bRTO\b|Regional Transport/i.test(nm)) {
    if (/\bRTO\b|Regional Transport/i.test(nm)) return { mapCategory: 'government', tabGroup: 'government', subType: 'RTO / Transport office' };
    if (/Collectorate|District Collector/i.test(nm)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Collector / District office' };
    if (/Tahsildar|Tehsildar|Tahsil|Tehsil/i.test(nm)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Tehsil office' };
    if (/Municipal|Nagar Nigam|Nagar Palika/i.test(nm)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Municipal office' };
    if (/Block Development|BDO Office/i.test(nm)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Block office' };
    return { mapCategory: 'government', tabGroup: 'government', subType: 'Government office' };
  }
  if (t.amenity === 'townhall') return { mapCategory: 'government', tabGroup: 'government', subType: 'Town hall' };
  if (t.office && /^(utility|water_utility|energy_supplier|telecommunication|electricity|gas|financial)$/i.test(t.office)) {
    const om = { utility: 'Utility office', water_utility: 'Water utility', energy_supplier: 'Energy supplier', telecommunication: 'Telecom office', electricity: 'Electricity office', gas: 'Gas office', financial: 'Bank / Financial office' };
    const sub = om[t.office] || 'Utility office';
    return { mapCategory: /financial/i.test(t.office) ? 'bank' : 'utility', tabGroup: 'utility', subType: sub };
  }
  if (/Electricity|Electric Supply|Power House|Water Works|Water Supply|Telecom|BSNL|Gas Office/i.test(nm)) return { mapCategory: 'utility', tabGroup: 'utility', subType: 'Utility office' };
  if (t.shop && /bank|money_lender|financial|insurance|pawnbroker|bureau_de_change/i.test(t.shop)) return { mapCategory: 'bank', tabGroup: 'utility', subType: 'Bank' };
  if (t.amenity === 'fuel') return { mapCategory: 'utility', tabGroup: 'utility', subType: 'Fuel station' };
  if (t.amenity && has(t.amenity, 'bus_station|railway_station|public_building')) {
    const m = { bus_station: 'Bus station', railway_station: 'Railway station', public_building: 'Public building' };
    return { mapCategory: 'utility', tabGroup: 'utility', subType: m[t.amenity] || 'Public building' };
  }
  if (t.tourism && t.tourism !== 'no') {
    const m = { attraction: 'Tourist attraction', museum: 'Museum', viewpoint: 'Viewpoint', theme_park: 'Theme park', zoo: 'Zoo', gallery: 'Gallery', artwork: 'Artwork', aquarium: 'Aquarium', picnic_site: 'Picnic site', camp_site: 'Campsite' };
    return { mapCategory: 'tourism', tabGroup: 'tourism', subType: m[t.tourism] || titleCase(String(t.tourism).replace(/_/g, ' ')) };
  }
  if (t.historic && t.historic !== 'no') return { mapCategory: 'tourism', tabGroup: 'tourism', subType: titleCase(String(t.historic).replace(/_/g, ' ')) || 'Historic site' };
  if (t.leisure && has(t.leisure, 'park|garden|nature_reserve|stadium|sports_centre')) {
    const m = { park: 'Park', garden: 'Park / Garden', nature_reserve: 'Nature reserve', stadium: 'Stadium / Arena', sports_centre: 'Sports centre' };
    return { mapCategory: 'tourism', tabGroup: 'tourism', subType: m[t.leisure] || 'Park' };
  }
  if (t.amenity && has(t.amenity, 'theatre|cinema|arts_centre|planetarium')) {
    const m = { theatre: 'Theatre', cinema: 'Cinema', arts_centre: 'Arts centre', planetarium: 'Planetarium' };
    return { mapCategory: 'tourism', tabGroup: 'tourism', subType: m[t.amenity] };
  }
  if (t.natural === 'waterfall') return { mapCategory: 'tourism', tabGroup: 'tourism', subType: 'Waterfall' };
  return null;
}
function titleCase(s) { s = String(s || '').trim(); if (!s) return ''; if (s === s.toUpperCase()) s = s.toLowerCase(); return s.replace(/(^|[\s\-/('])([a-z])/g, (m, a, b) => a + b.toUpperCase()); }
function osmItem(el) {
  const lat = el.lat != null ? el.lat : el.center && el.center.lat;
  const lon = el.lon != null ? el.lon : el.center && el.center.lon;
  if (lat == null || lon == null) return null;
  const t = el.tags || {}; const nm = String(t.name || t['name:en'] || '').trim(); if (!nm) return null;
  const c = classify(t); if (!c) return null;
  const addr = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] || t['addr:neighbourhood'], t['addr:city'] || t['addr:town'] || t['addr:village'] || t['addr:district'], t['addr:state'], t['addr:postcode']].filter(Boolean).join(', ') || t['addr:full'] || '';
  return { id: 'osm-' + el.type + '-' + el.id, name: nm, category: c.mapCategory, mapCategory: c.mapCategory, tabGroup: c.tabGroup, subType: c.subType, address: addr, lat: +(+lat).toFixed(5), lon: +(+lon).toFixed(5), phone: t.phone || t['contact:phone'] || '', website: t.website || t['contact:website'] || '', hours: t.opening_hours || '', operator: t.operator || '', source: 'OpenStreetMap', imageUrl: '', summary: '' };
}
const bbox = st.bbox.join(',');
const osmFrom = async (cat, extraOnly) => {
  const def = extraOnly ? EXTRA[cat] : cats[cat];
  const q = `[out:json][timeout:120];(\n` + def.map(p => p.replace('BBOX', bbox)).join('\n') + `\n);out center 9000;`;
  const els = await overpass(q);
  return els.map(osmItem).filter(Boolean);
};

/* ------------------------------ Wikipedia ------------------------------ */
const WIKI = 'https://en.wikipedia.org/w/api.php';
async function jfetch(u) {
  let last;
  for (let a = 0; a < 4; a++) {
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), 25000);
    try {
      const r = await fetch(u, { headers: UA, signal: c.signal }); clearTimeout(tm);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j && j.error) throw new Error(j.error.code + ' ' + j.error.info);
      return j;
    } catch (e) { clearTimeout(tm); last = e; await sleep(1200 * (a + 1)); }
  }
  throw last;
}
async function wikiCat(title, depth, out, seen, max) {
  if (depth < 0 || out.size >= max) return;
  const k = title.toLowerCase(); if (seen.has(k)) return; seen.add(k);
  let cont = ''; let subs = [];
  do {
    const u = `${WIKI}?action=query&list=categorymembers&cmtitle=${encodeURIComponent('Category:' + title)}&cmtype=page|subcat&cmlimit=500&format=json&origin=*${cont ? '&cmcontinue=' + encodeURIComponent(cont) : ''}`;
    let j; try { j = await jfetch(u); } catch (e) { return; }
    for (const m of (j.query && j.query.categorymembers) || []) {
      if (m.ns === 14) subs.push(m.title.replace(/^Category:/, ''));
      else if ((j.query && j.query.categorymembers) && out.size < max) out.add(m.title);
    }
    cont = j.continue && j.continue.cmcontinue;
  } while (cont && out.size < max);
  if (depth > 0) for (const s of subs.slice(0, 16)) { if (out.size >= max) break; if (/established in|by year|by century|by state|by language|people|alumni|images|templates|stubs|disestablish|transport/i.test(s)) continue; await wikiCat(s, depth - 1, out, seen, max); }
}
async function wikiPages(titles) {
  const pages = [];
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    const u = `${WIKI}?action=query&titles=${encodeURIComponent(batch.join('|'))}&redirects=1&prop=coordinates|pageimages|extracts|info&inprop=url&piprop=thumbnail&pithumbsize=320&exintro=1&explaintext=1&exchars=320&colimit=max&format=json&origin=*`;
    let j; try { j = await jfetch(u); } catch (e) { continue; }
    for (const p of Object.values((j.query && j.query.pages) || {})) {
      if (p.missing != null) continue;
      const co = p.coordinates && p.coordinates[0];
      const ex = String(p.extract || '').replace(/\s+/g, ' ').trim();
      pages.push({ title: p.title, lat: co ? +(+co.lat).toFixed(5) : null, lon: co ? +(+co.lon).toFixed(5) : null, thumb: (p.thumbnail && p.thumbnail.source) || '', extract: ex, url: p.fullurl || '' });
    }
  }
  return pages;
}
function wikiSubType(title, kind) {
  const t = String(title || '');
  if (kind === 'festivals') return 'Festival / Fair';
  if (kind === 'education') { if (/university/i.test(t)) return 'University'; if (/college|institute/i.test(t)) return 'College'; if (/school/i.test(t)) return 'School'; return 'College'; }
  if (/waterfall|\bfalls\b/i.test(t)) return 'Waterfall';
  if (/\bfort\b|qila|\bgarh\b/i.test(t)) return 'Fort';
  if (/palace|\bmahal\b/i.test(t)) return 'Palace';
  if (/museum/i.test(t)) return 'Museum';
  if (/stadium|arena|sports complex/i.test(t)) return 'Stadium / Arena';
  if (/temple|mandir|devalaya|shrine|\bdham\b|jagannath|shiva|vishnu|hanuman|durga|\bkali\b|kalika|basilica|cathedral|church|mosque|masjid|dargah|gurudwara/i.test(t)) return 'Religious site';
  if (/\bpark\b|garden|zoo|sanctuary|wildlife|national park/i.test(t)) return 'Park / Wildlife';
  if (/\blake\b|\bsagar\b|reservoir|\bdam\b|beach|island/i.test(t)) return 'Lake / Beach';
  if (/monument|memorial|\btomb\b|stupa|heritage|haveli/i.test(t)) return 'Monument / Heritage';
  if (/\bhill\b|peak|mountain|valley|ghat/i.test(t)) return 'Hill / Valley';
  return 'Tourist attraction';
}

async function doWiki() {
  const w = st.wiki; const cap = st.capital;
  const plan = {
    tourism: [`Tourist attractions in ${w.name}`, `Tourism in ${w.name}`, `Forts in ${w.name}`, `Hindu temples in ${w.name}`, `Waterfalls of ${w.name}`, `Museums in ${w.name}`, `Monuments and memorials in ${w.name}`, `National parks of ${w.name}`, `Wildlife sanctuaries of ${w.name}`, `Beaches of ${w.name}`, `Lakes of ${w.name}`, `Hill stations in ${w.name}`, `Palaces in ${w.name}`, `Dam in ${w.name}`],
    festivals: [`Festivals in ${w.name}`, `Culture of ${w.name}`, `Fairs in ${w.name}`],
    education: [`Universities and colleges in ${w.name}`, `Schools in ${w.name}`, `Medical colleges in ${w.name}`, `Engineering colleges in ${w.name}`],
  };
  const out = [];
  const seenTitles = new Set();
  for (const [kind, catList] of Object.entries(plan)) {
    const set = new Set(), seen = new Set();
    for (const c of catList) { await wikiCat(c, 1, set, seen, kind === 'tourism' ? 900 : kind === 'education' ? 900 : 260); await sleep(250); }
    const pages = await wikiPages([...set]);
    let added = 0;
    for (const p of pages) {
      const key = kind + '|' + p.title.toLowerCase(); if (seenTitles.has(key)) continue;
      const tabGroup = kind === 'education' ? 'schools' : 'tourism';
      const mapCategory = kind === 'education' ? 'school' : 'tourism';
      let lat = p.lat, lon = p.lon, address = '';
      if (lat == null || lon == null) { if (tabGroup === 'tourism') { lat = cap[0]; lon = cap[1]; address = 'Statewide · ' + st.name; } else continue; }
      seenTitles.add(key);
      out.push({ id: 'wiki-' + p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + kind, name: p.title, category: mapCategory, mapCategory, tabGroup, subType: wikiSubType(p.title, kind), address, lat, lon, website: p.url, source: 'Wikipedia', imageUrl: p.thumb, summary: p.extract });
      added++;
    }
    // Named statewide festivals: dedicated Wikipedia pages, anchored at the capital (no coordinates).
    if (kind === 'festivals') {
      const names = (w.festivals || []).filter(n => n && !/^(diwali|holi|eid|chhath|dasain|tihar|pongal|onam|ugadi)$/i.test(n));
      const titles = [...new Set([...names, ...names.map(n => n + ', ' + st.name), ...names.map(n => n + ' ' + st.name)])];
      const fp = await wikiPages(titles);
      const haveTitles = new Set(out.filter(x => x.tabGroup === 'tourism').map(x => x.name.toLowerCase()));
      for (const p of fp) {
        const tl = p.title.toLowerCase();
        if (haveTitles.has(tl) || seenTitles.has('festnav|' + tl)) continue;
        if (!/festival|mela|utsav|yatra|fair|jatra|puja|parba|pongal|bihu|kut|dussehra|pooram|navratri|teej|sankranti|carnival|shigmo|losar|wangala|hornbill|moatsu|sekrenyi|onam|rasa|garba|baisakhi|lohri/i.test(p.title + ' ' + (p.extract || '').slice(0, 120))) continue;
        if ((p.extract || '').toLowerCase().indexOf(st.name.toLowerCase()) === -1 && p.title.indexOf(st.name) === -1 && titles.slice(0, names.length).indexOf(p.title) === -1 && !/yatra|parba|bihu|onam|pongal|dussehra|pooram|hornbill|losar|bali jatra|nuakhai|dhanu|konark/i.test(p.title)) continue;
        seenTitles.add('festnav|' + tl); haveTitles.add(tl);
        const lat = p.lat != null ? p.lat : cap[0], lon = p.lon != null ? p.lon : cap[1];
        out.push({ id: 'wiki-fest-' + p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name: p.title, category: 'tourism', mapCategory: 'tourism', tabGroup: 'tourism', subType: 'Festival / Fair', address: p.lat != null ? '' : ('Statewide · ' + st.name), lat, lon, website: p.url, source: 'Wikipedia', imageUrl: p.thumb, summary: p.extract });
        added++;
      }
    }
    console.log(`[wiki ${slug}] ${kind}: pages ${pages.length} -> added ${added}`);
  }
  const payload = { generatedAt: new Date().toISOString(), items: out };
  const outFile = `${RAW_DIR}/${slug}.wiki2.json`;
  if (out.length || !fs.existsSync(outFile)) fs.writeFileSync(outFile, JSON.stringify(payload));
  else console.log(`[wiki ${slug}] kept previous wiki2 (fetch returned no pages)`);
  return payload;
}

async function doOsm(refillEmpty) {
  const prevFile = `${RAW_DIR}/${slug}.overpass.json`;
  const prev = fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile, 'utf8')) : {};
  const fresh = {};
  for (const cat of Object.keys(cats)) {
    if (refillEmpty && prev[cat] && prev[cat].length) { fresh[cat] = prev[cat]; console.log(`[osm ${slug}] ${cat} kept ${prev[cat].length}`); continue; }
    try { fresh[cat] = await osmFrom(cat); console.log(`[osm ${slug}] ${cat}: ${fresh[cat].length} items`); }
    catch (e) { console.log(`[osm ${slug}] ${cat}: FAILED ${e.message}`); if (prev[cat]) fresh[cat] = prev[cat]; else delete fresh[cat]; }
    await sleep(1500);
  }
  fs.writeFileSync(`${RAW_DIR}/${slug}.overpass.json`, JSON.stringify(fresh));
}

async function main() {
  const doOsmFlag = flags.includes('--osm');
  const doExtraFlag = flags.includes('--extra');
  const doWikiFlag = flags.includes('--wiki');
  if (doWikiFlag) await doWiki();
  if (doOsmFlag) await doOsm(flags.includes('--refill-empty'));
  if (doExtraFlag) {
    // Expanded utility/tourism tags (banks with shop tags, financial offices, fuel pumps, stadiums, theatres, cinemas).
    const prevFile = `${RAW_DIR}/${slug}.overpass.json`;
    const prev = fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile, 'utf8')) : {};
    for (const cat of ['utility', 'tourism']) {
      try {
        const items = await osmFrom(cat, true);
        const seen = new Set((prev[cat] || []).map(x => x.id));
        prev[cat] = (prev[cat] || []).concat(items.filter(x => !seen.has(x.id)));
        console.log(`[extra ${slug}] ${cat}: +${Math.max(0, prev[cat].length - seen.size)} (total ${prev[cat].length})`);
      } catch (e) { console.log(`[extra ${slug}] ${cat}: FAILED ${e.message}`); }
      await sleep(1500);
    }
    fs.writeFileSync(prevFile, JSON.stringify(prev));
  }
}
main().catch(e => { console.error(e); process.exit(1); });

