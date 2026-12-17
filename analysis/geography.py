"""Natural Earth public-domain outlines via world-atlas 2.0.2, projected locally."""
import json, math
from prepare import ROOT, countries
data=json.loads((ROOT/'analysis/world.json').read_text())
sx,sy=data["transform"]["scale"]
tx,ty=data["transform"]["translate"]
def point(lon,lat):
    return f"{(lon*math.cos(math.radians(lat)*.62)+180)*2.5:.1f},{(85-lat)*2.75:.1f}"
def arc(seq):
    x=y=0
    for dx,dy in seq:
        x+=dx
        y+=dy
        yield (x*sx+tx,y*sy+ty)
arcs=[list(arc(a)) for a in data['arcs']]
def ring(ids):
    points=[pt for i in ids for pt in (arcs[i] if i>=0 else arcs[~i][::-1])[:-1]]
    # Keep antimeridian seam vertices on the same side as their polygon.
    xs=[x for x,y in points if abs(x)<179.999]
    side=1 if sum(xs)>0 else -1
    return "M"+"L".join(point(x+side*360 if side*x < -150 and max(xs)-min(xs)>300 else x,y) for x,y in points)+"Z"
paths=[]
for g in data['objects']['countries']['geometries']:
    key=g['properties']['name']
    if key in ['Antarctica','Fr. S. Antarctic Lands']:continue
    country=countries.get({'United States of America':'United States','Czechia':'Czech Republic'}.get(key,key))
    polys=g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]
    paths.append([country,''.join(ring(r) for p in polys for r in p)])
for key,lon,lat in [('Hong Kong',114.17,22.32),('Macau',113.55,22.2),('Singapore',103.82,1.35)]:
    paths.append([countries[key],'M'+point(lon,lat)+'m-1.1,0a1.1,1.1 0 1,0 2.2,0a1.1,1.1 0 1,0 -2.2,0'])
assert set(countries.values()) <= {k for k,d in paths}
(ROOT/'qs-dashboard/src/content/dashboard/map.json').write_text(json.dumps(paths,ensure_ascii=False))

