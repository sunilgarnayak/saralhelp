#!/usr/bin/env python3
"""Download Overture Maps Places for India (or one state) with DuckDB, filter to the SaralHelp
local-directory categories (hospitals, schools/colleges, police, fire stations, courts, post offices,
banks/ATMs, government + utility offices, tourist attractions) and export a lightweight JSON (and
optional SQLite) file for the offline-first layer of /local/.

The /local/ page engine checks `/data/local-pois/{state}.json` (then the R2 mirror
`media/site/data/local-pois/{state}.json`) and merges it with live Overpass / Wikipedia / India Post.

Requirements: pip install duckdb   (public Overture S3 bucket; no credentials needed)
Usage:
  python scripts/build_overture_india.py                         # latest release, Odisha, data/local-pois/odisha.json
  python scripts/build_overture_india.py --area india --out data/local-pois/india.json
  python scripts/build_overture_india.py --release 2025-10-22.0 --bbox 17.7,81.3,22.7,87.6 --sqlite data/local-pois/odisha.sqlite
"""
import argparse
import datetime as _dt
import json
import os
import re
import sqlite3
import sys
import urllib.request
import xml.etree.ElementTree as ET

OVERTURE_BUCKET = "https://overturemaps-us-west-2.s3.amazonaws.com/"
AREA_BBOX = {
    # min_lat, min_lon, max_lat, max_lon
    "odisha": (17.70, 81.30, 22.75, 87.65),
    "india": (6.50, 68.00, 35.80, 97.60),
}
CATEGORY_PATTERNS = [
    (r"hospital|clinic|doctor|pharmac|health", "hospital", "hospitals", "hospital", "Hospital"),
    (r"college|university|school|kindergarten|academy|education", "school", "schools", "school", "School / College"),
    (r"police", "police", "government", "police", "Police station"),
    (r"fire.?station|fire_department", "fire", "utility", "fire", "Fire station"),
    (r"court|judicial|tribunal", "courthouse", "government", "courthouse", "Court"),
    (r"post.?office|courier", "post_office", "government", "post_office", "Post office"),
    (r"atm", "bank", "utility", "bank", "ATM"),
    (r"bank|credit_union|financial", "bank", "utility", "bank", "Bank"),
    (r"utilit|electric|water|telecom|energy|gas|bus_station|railway|train_station|public_building|transport", "utility", "utility", "utility", "Utility office"),
    (r"tourist|museum|park|garden|temple|mandir|monument|historic|attraction|viewpoint|zoo|fort|waterfall|beach|lake|heritage|shrine|mosque|church|gurudwara", "tourism", "tourism", "tourism", "Tourist spot"),
    (r"government|townhall|city_hall|courthouse|embassy|police", "government", "government", "government", "Government office"),
]
SQL_CATEGORY_LIKE = "hospital|clinic|doctor|pharmac|health|college|university|school|kindergarten|police|fire|court|post.?office|bank|atm|utilit|electric|water|telecom|energy|gas|bus_station|railway|public_building|tourist|museum|park|temple|monument|historic|attraction|viewpoint|zoo|fort|waterfall|government|townhall"


def latest_release():
    url = OVERTURE_BUCKET + "?list-type=2&prefix=release/&delimiter=/"
    with urllib.request.urlopen(url, timeout=30) as r:
        xml = r.read()
    root = ET.fromstring(xml)
    ns = {"s3": "http://s3.amazonaws.com/doc/2006-03-01/"}
    prefixes = [p.text for p in root.findall(".//s3:CommonPrefixes/s3:Prefix", ns) if p.text]
    rels = sorted(p.rstrip("/").split("/")[-1] for p in prefixes if p.rstrip("/").split("/")[-1][:4].isdigit())
    if not rels:
        raise SystemExit("Could not discover Overture releases; pass --release explicitly.")
    return rels[-1]


def classify(primary, alternate=""):
    text = ((primary or "") + " " + (alternate or "")).lower().replace("-", "_")
    for pattern, cat, tab, map_cat, sub in CATEGORY_PATTERNS:
        if re.search(pattern, text):
            return {"category": cat, "tabGroup": tab, "mapCategory": map_cat, "subType": sub}
    return None


def main():
    ap = argparse.ArgumentParser(description="Build SaralHelp local POI dataset from Overture Maps Places")
    ap.add_argument("--area", choices=sorted(AREA_BBOX), default="odisha", help="India or Odisha bbox preset")
    ap.add_argument("--bbox", default="", help="Override bbox: min_lat,min_lon,max_lat,max_lon")
    ap.add_argument("--release", default="latest", help="Overture release id (default: latest)")
    ap.add_argument("--out", default="", help="JSON output path (default data/local-pois/<area>.json)")
    ap.add_argument("--sqlite", default="", help="Optional SQLite output path")
    ap.add_argument("--limit", type=int, default=0, help="Optional row cap for testing")
    args = ap.parse_args()

    try:
        import duckdb
    except ImportError:
        raise SystemExit("duckdb is required: pip install duckdb")

    if args.bbox:
        min_lat, min_lon, max_lat, max_lon = [float(x) for x in args.bbox.split(",")]
    else:
        min_lat, min_lon, max_lat, max_lon = AREA_BBOX[args.area]

    release = latest_release() if args.release == "latest" else args.release
    parquet = f"s3://overturemaps-us-west-2/release/{release}/theme=places/type=place/*.parquet"
    out_path = args.out or os.path.join("data", "local-pois", f"{args.area}.json")
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)

    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs;")
    con.execute("SET s3_region='us-west-2';")
    sql = f"""
        SELECT
            id,
            coalesce(names.primary, names.common[1]) AS name,
            categories.primary AS primary_category,
            array_to_string(coalesce(categories.alternate, []), '|') AS alt_categories,
            coalesce(addresses[1].freeform, '') AS freeform,
            coalesce(addresses[1].locality, '') AS locality,
            coalesce(addresses[1].region, '') AS region,
            coalesce(addresses[1].postcode, '') AS postcode,
            coalesce(phones[1].value, '') AS phone,
            coalesce(websites[1].url, '') AS website,
            (bbox.xmin + bbox.xmax) / 2.0 AS lon,
            (bbox.ymin + bbox.ymax) / 2.0 AS lat
        FROM read_parquet('{parquet}')
        WHERE bbox.xmin <= ? AND bbox.xmax >= ? AND bbox.ymin <= ? AND bbox.ymax >= ?
          AND coalesce(names.primary, '') <> ''
          AND regexp_matches(
                lower(concat_ws(' ', coalesce(categories.primary, ''), array_to_string(coalesce(categories.alternate, []), ' '))),
                '{SQL_CATEGORY_LIKE}'
              )
        {('LIMIT ' + str(args.limit)) if args.limit > 0 else ''}
    """
    print(f"[overture] reading {release} bbox=({min_lat},{min_lon},{max_lat},{max_lon}) ...", flush=True)
    rows = con.execute(sql, [max_lon, min_lon, max_lat, min_lat]).fetchall()
    cols = [c[0] for c in con.description]
    items, seen = [], set()
    for row in rows:
        rec = dict(zip(cols, row))
        c = classify(rec.get("primary_category") or "", rec.get("alt_categories") or "")
        if not c:
            continue
        lat, lon = rec.get("lat"), rec.get("lon")
        if lat is None or lon is None:
            continue
        name = (rec.get("name") or "").strip()
        if not name:
            continue
        key = (name.lower(), round(float(lat), 4), round(float(lon), 4))
        if key in seen:
            continue
        seen.add(key)
        address = ", ".join(x for x in [rec.get("freeform"), rec.get("locality"), rec.get("region"), rec.get("postcode")] if x)
        items.append({
            "id": "overture-" + str(rec.get("id")),
            "name": name,
            "category": c["category"],
            "mapCategory": c["mapCategory"],
            "tabGroup": c["tabGroup"],
            "subType": c["subType"],
            "address": address,
            "lat": float(lat),
            "lon": float(lon),
            "phone": rec.get("phone") or "",
            "website": rec.get("website") or "",
            "source": "Overture Maps",
        })
    payload = {
        "area": args.area, "bbox": [min_lat, min_lon, max_lat, max_lon], "release": release,
        "generated": _dt.datetime.now(_dt.timezone.utc).isoformat(), "count": len(items), "items": items,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[overture] wrote {out_path} ({len(items)} items, {os.path.getsize(out_path) / 1024:.0f} KB)")
    if args.sqlite:
        os.makedirs(os.path.dirname(args.sqlite) or ".", exist_ok=True)
        if os.path.exists(args.sqlite):
            os.remove(args.sqlite)
        db = sqlite3.connect(args.sqlite)
        db.execute("""CREATE TABLE pois (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT, mapCategory TEXT, tabGroup TEXT, subType TEXT,
            address TEXT, lat REAL, lon REAL, phone TEXT, website TEXT, source TEXT)""")
        db.executemany("INSERT OR REPLACE INTO pois VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [
            (x["id"], x["name"], x["category"], x["mapCategory"], x["tabGroup"], x["subType"], x["address"], x["lat"], x["lon"], x["phone"], x["website"], x["source"])
            for x in items
        ])
        db.execute("CREATE INDEX idx_pois_tab ON pois(tabGroup)")
        db.execute("CREATE INDEX idx_pois_latlon ON pois(lat, lon)")
        db.commit()
        db.close()
        print(f"[overture] wrote {args.sqlite}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
