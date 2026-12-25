# Spatial join: India Post office points -> Assembly Constituency (AC) and Parliamentary Constituency (PC)
# Source shapefiles: skthewimp/india-constituency-maps (post-2008 + redelimited J&K/Assam/Ladakh).
import json, os, sys, collections
import shapefile
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

TMP = os.path.join(os.environ['TEMP'], 'opencode', 'constituency-maps')
ROOT = 'D:/project/website'
AC_MAIN = os.path.join(TMP, 'post2008__assembly__india_assembly.shp')
AC_JK = os.path.join(TMP, 'redelimited__assembly__U08_AC.shp')
PC_MAIN = os.path.join(TMP, 'post2008__parliamentary__india_parliamentary.shp')
PC_AS = os.path.join(TMP, 'redelimited__parliamentary__S03_PC.shp')
PC_JK = os.path.join(TMP, 'redelimited__parliamentary__U08_PC.shp')
PC_LA = os.path.join(TMP, 'redelimited__parliamentary__U09_PC.shp')

def load(shp, name_fields):
    r = shapefile.Reader(shp)
    fields = [f[0] for f in r.fields[1:]]
    geoms, metas = [], []
    for sr in r.iterShapeRecords():
        try:
            g = shape(sr.shape.__geo_interface__)
            if not g.is_valid:
                g = g.buffer(0)
            if g.is_empty:
                continue
        except Exception:
            continue
        rec = sr.record
        metas.append({k: (rec[fields.index(k)] if k in fields else '') for k in name_fields})
        geoms.append(g)
    return geoms, metas

print('loading AC main...', flush=True)
ac_geoms, ac_meta = load(AC_MAIN, ['ST_CODE', 'ST_NAME', 'AC_NO', 'AC_NAME', 'PC_NAME'])
ac_tree = STRtree(ac_geoms)
print('AC main', len(ac_geoms), flush=True)
print('loading AC J&K...', flush=True)
jk_geoms, jk_meta = load(AC_JK, ['ST_CODE', 'ST_NAME', 'AC_NO', 'AC_NAME'])
jk_tree = STRtree(jk_geoms)
print('loading PCs...', flush=True)
pc_geoms, pc_meta = load(PC_MAIN, ['ST_CODE', 'ST_NAME', 'PC_NO', 'PC_NAME'])
pc_tree = STRtree(pc_geoms)
as_geoms, as_meta = load(PC_AS, ['ST_CODE', 'ST_NAME', 'PC_NO', 'PC_NAME'])
as_tree = STRtree(as_geoms)
jkp_geoms, jkp_meta = load(PC_JK, ['ST_CODE', 'ST_NAME', 'PC_NO', 'PC_NAME'])
jkp_tree = STRtree(jkp_geoms)
la_geoms, la_meta = load(PC_LA, ['ST_CODE', 'ST_NAME', 'PC_NO', 'PC_NAME'])
la_tree = STRtree(la_geoms)

def find(tree, geoms, metas, pt, extra_pts=None):
    idx = tree.query(pt)
    for i in idx:
        if geoms[i].contains(pt):
            return metas[i]
    # nearest fallback within ~0.03 degree (~3 km) for slivers / coastal points
    if extra_pts is None:
        near = tree.nearest(pt)
        g = geoms[near]
        if g.distance(pt) < 0.03:
            return metas[near]
    return None

src = json.load(open(os.path.join(ROOT, 'wp', 'routes-places.v3.json'), encoding='utf-8'))
postal = src['postal']
by_pin = collections.defaultdict(list)
for name, pin, lat, lon in postal:
    by_pin[str(pin)].append((lat, lon))

out = {}
stats = collections.Counter()
for pi, (pin, pts) in enumerate(sorted(by_pin.items())):
    ac_counts = collections.Counter()
    pc_counts = collections.Counter()
    ac_info = {}
    pc_info = {}
    for lat, lon in pts:
        pt = Point(lon, lat)
        in_jk = (32.2 <= lat <= 37.3 and 72.4 <= lon <= 80.6)
        m = find(jk_tree, jk_geoms, jk_meta, pt) if in_jk else find(ac_tree, ac_geoms, ac_meta, pt)
        if m:
            key = (m['AC_NAME'], m.get('ST_NAME', ''))
            ac_counts[key] += 1
            ac_info[key] = m
        # PC
        if in_jk:
            pm = find(jkp_tree, jkp_geoms, jkp_meta, pt, True)
            if not pm:
                pm = find(jkp_tree, jkp_geoms, jkp_meta, pt)
        elif 35.0 <= lat <= 37.5 and 76.0 <= lon <= 80.5:
            pm = find(la_tree, la_geoms, la_meta, pt, True) or find(la_tree, la_geoms, la_meta, pt)
        elif 24.0 <= lat <= 28.2 and 89.5 <= lon <= 96.2:
            pm = find(as_tree, as_geoms, as_meta, pt)
        else:
            pm = find(pc_tree, pc_geoms, pc_meta, pt)
        if pm:
            pkey = (pm['PC_NAME'], pm.get('ST_NAME', ''))
            pc_counts[pkey] += 1
            pc_info[pkey] = pm
    if ac_counts:
        (ac_name, st_name), _ = ac_counts.most_common(1)[0]
        m = ac_info[(ac_name, st_name)]
        # PC from AC attribute is reliable for main AC file
        pcn = m.get('PC_NAME') or ''
        # prefer directly computed PC majority
        if pc_counts:
            (pc_name, pst), _ = pc_counts.most_common(1)[0]
        else:
            pc_name, pst = pcn, st_name
        out[pin] = [ac_name, pc_name, st_name]
        stats['ok'] += 1
    else:
        stats['no_ac'] += 1
    if (pi + 1) % 2000 == 0:
        print('processed', pi + 1, 'pins', dict(stats), flush=True)

# Add PCs where AC matched but pc is empty (fallback from AC PC_NAME)
for pin, v in out.items():
    if not v[1]:
        v[1] = ''
print('done', len(out), dict(stats), 'of pins', len(by_pin), flush=True)
json.dump(out, open(os.path.join(ROOT, 'data', 'reps', 'pin-constituency.v1.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('written')
