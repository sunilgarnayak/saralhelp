// Parse a myneta.info candidate affidavit page into a compact representative record.

export function clean(s) {
  return String(s == null ? '' : s)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&rarr;/g, '>').replace(/&mdash;|&ndash;/g, '-')
    .replace(/\s+/g, ' ').trim();
}
export function num(s) {
  const m = String(s || '').replace(/&nbsp;/g, ' ').match(/([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, ''));
  return isFinite(n) ? n : null;
}
function parseTableRows(tableHtml) {
  const rows = [];
  const trs = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  for (const tr of trs) {
    const cells = [];
    const re = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let m;
    while ((m = re.exec(tr))) cells.push(m[1]);
    if (cells.length) rows.push(cells);
  }
  return rows;
}
function tableById(html, id) {
  const re = new RegExp('<table[^>]*id=["\']?' + id + '["\']?[^>]*>[\\s\\S]*?<\\/table>', 'i');
  const m = html.match(re);
  return m ? m[0] : '';
}
function tablesById(html, id) {
  const re = new RegExp('<table[^>]*id=["\']?' + id + '["\']?[^>]*>[\\s\\S]*?<\\/table>', 'gi');
  return html.match(re) || [];
}

export function parseCandidate(html, meta) {
  const t = html || '';
  const out = {
    id: meta.id,
    house: meta.house || 'MLA',
    election: meta.election || '',
    state: meta.state || '',
    name: meta.name || '',
    constituency: meta.constituency || '',
    district: meta.district || '',
    party: meta.party || '',
    age: null,
    photo: '',
    relative_name: '',
    self_profession: '',
    spouse_profession: '',
    education: meta.education || '',
    education_detail: '',
    assets: num(meta.assetsText),
    liabilities: num(meta.liabilitiesText),
    movable_assets: null,
    immovable_assets: null,
    crime_count: Number(meta.crime) || 0,
    cases: [],
    itr: [],
    source: meta.url || '',
    fetched_at: new Date().toISOString()
  };

  // photo
  const ph = t.match(/<img[^>]+src=["']?([^"'\s>]+images_candidate[^"'\s>]+)/i) || t.match(/<img[^>]+src=["']?([^"'\s>]+\.(?:jpg|jpeg|png))["']?[^>]*alt=['"]profile/i);
  if (ph) out.photo = ph[1].replace(/^http:\/\//, 'https://');

  // breadcrumb: Home -> Election -> District -> Constituency -> Name (assembly) / Home -> Lok Sabha 2024 -> STATE -> PC -> Name
  const bcStart = t.search(/<a href=["']?\/["']?>Home<\/a>/i);
  if (bcStart > -1) {
    const seg = t.slice(bcStart, bcStart + 1800);
    const end = seg.indexOf('</div>');
    const linkPart = end > -1 ? seg.slice(0, end) : seg;
    const parts = linkPart.split(/&rarr;|&gt;/).map(clean).filter(Boolean);
    if (parts.length >= 4) {
      if (out.house === 'MP') {
        const st = parts[2] || '';
        if (st && st.toLowerCase() !== 'lok sabha 2024') out.state = st.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bAnd\b/g, 'and');
        if (parts[3]) out.constituency = parts[3];
      } else {
        out.district = out.district || parts[2] || '';
        if (parts[3]) out.constituency = parts[3];
      }
    }
    const last = parts[parts.length - 1] || '';
    const nm = last.replace(/\(Winner\)/i, '').replace(/\(Criminal[\s\S]*$/i, '').trim();
    if (nm && nm.length < 90) out.name = nm;
  }
  const h5 = t.match(/<h5[^>]*>([\s\S]*?)<\/h5>/i);
  if (h5) {
    const h5t = clean(h5[1]);
    if (out.house !== 'MP') {
      const m = h5t.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
      if (m) { out.constituency = out.constituency || m[1].trim(); out.district = out.district || m[2].trim(); }
      else if (!out.constituency) out.constituency = h5t;
    } else if (!out.constituency) out.constituency = h5t.replace(/\s*\([^)]*\)\s*$/, '');
  }

  const party = t.match(/<b>Party:<\/b>\s*([^<]+)/i);
  if (party) out.party = clean(party[1]) || out.party;
  const age = t.match(/<b>Age:<\/b>\s*(\d{1,3})/i);
  if (age) out.age = Number(age[1]);
  const rel = t.match(/S\/o\|D\/o\|W\/o:<\/b>\s*([^<]+)/i);
  if (rel) out.relative_name = clean(rel[1]);
  const sp = t.match(/<b>Self Profession:<\/b>\s*([\s\S]*?)<br\s*\/?>/i);
  if (sp) out.self_profession = clean(sp[1]);
  const spo = t.match(/<b>Spouse Profession:<\/b>\s*([\s\S]*?)<\/p>/i);
  if (spo) out.spouse_profession = clean(spo[1]);

  // education
  const edu = t.match(/<h3>\s*Educational Details\s*<\/h3>\s*<hr\s*\/?>([\s\S]*?)<\/div>/i);
  if (edu) {
    const parts = edu[1].replace(/<br\s*\/?>/gi, '\n').split('\n').map(clean).filter(Boolean);
    const catLine = parts.find(p => /^Category:/i.test(p));
    if (catLine) {
      out.education = catLine.replace(/^Category:\s*/i, '').trim();
      out.education_detail = parts.filter(p => p !== catLine).join(' ');
    } else {
      out.education_detail = parts.join(' ');
      if (!out.education) out.education = out.education_detail.slice(0, 80);
    }
  }

  // totals (card)
  const aM = t.match(/Assets:\s*<\/td>\s*<td>\s*<b>\s*Rs&nbsp;([\d,\.]+)/i);
  if (aM) out.assets = num(aM[1]);
  const lM = t.match(/Liabilities:\s*<\/td>\s*<td>\s*<b>\s*(?:Rs&nbsp;)?([\d,\.]+)/i);
  if (lM) out.liabilities = num(lM[1]);

  // immovable total row from table
  const immTable = tableById(t, 'immovable_assets');
  if (immTable) {
    const rows = parseTableRows(immTable);
    for (let i = rows.length - 1; i >= 0; i--) {
      const cells = rows[i].map(clean);
      if (cells.some(c => /Total.*Market Value/i.test(c))) {
        let total = null;
        for (let k = cells.length - 1; k >= 1; k--) {
          if (/Total.*Market Value/i.test(cells[k])) continue;
          if (/\bNil\b/i.test(cells[k]) && !/\d/.test(cells[k])) { if (total == null) total = 0; continue; }
          const n = num(cells[k]);
          if (n != null) { total = n; break; }
        }
        if (total != null) out.immovable_assets = total;
        break;
      }
    }
  }
  if (out.assets != null && out.immovable_assets != null) out.movable_assets = Math.max(0, out.assets - out.immovable_assets);
  if (out.liabilities == null) out.liabilities = 0;

  // ITR table
  const itrTable = tableById(t, 'income_tax');
  if (itrTable) {
    const rows = parseTableRows(itrTable).slice(1);
    for (const r of rows) {
      const relType = clean(r[0]).toLowerCase();
      if (!/^(self|spouse)$/.test(relType)) continue;
      const cell = r[3] || '';
      const parts = cell.split(/<br\s*\/?>/i);
      for (const p of parts) {
        const fy = clean(p).match(/(\d{4}\s*-\s*\d{4})/);
        const rawP = p.replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ');
        const rs = rawP.match(/Rs\.?\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i);
        const amt = rs ? num(rs[1]) : null;
        if (fy && amt != null && !/^none/i.test(clean(p)) && amt >= 0) {
          out.itr.push({ relation: relType, fy: fy[1].replace(/\s+/g, ''), income: amt });
        }
      }
    }
    out.itr = out.itr.slice(0, 12);
  }

  // criminal cases (IPC + BNS tables, id="cases")
  const caseTables = tablesById(t, 'cases');
  let idx = 0;
  for (const tb of caseTables) {
    const rows = parseTableRows(tb);
    if (!rows.length) continue;
    const head = rows[0].map(c => clean(c).toLowerCase());
    const isBns = head.some(h => /bns/i.test(h));
    for (let i = 1; i < rows.length; i++) {
      const c = rows[i].map(clean);
      if (!c.join('').trim()) continue;
      idx++;
      // header variants: [serial, fir, case, court, ipc, other, charges, date, appeal, status]
      let o;
      if (head.some(h => /^fir/i.test(h))) {
        o = { type: isBns ? 'BNS' : 'IPC', fir: c[1], case_no: c[2], court: c[3], sections: c[4], other: c[5], charges_framed: c[6], date_framed: c[7], appeal: c[8], status: c[9] };
      } else {
        o = { type: isBns ? 'BNS' : 'IPC', case_no: c[1], court: c[2], sections: c[3], other: c[4], punishment: c[5], date: c[6], status: c[7] };
      }
      out.cases.push(o);
    }
  }
  if (!out.crime_count && out.cases.length) out.crime_count = out.cases.length;
  return out;
}
