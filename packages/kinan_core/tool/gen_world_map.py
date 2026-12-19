#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Regenerates lib/core/ui/geo/world_map_data.dart from Natural Earth (public domain) GeoJSON.

Usage: python3 -I tool/gen_world_map.py ne_110m_land.geojson ne_110m_admin_0_countries.geojson lib/core/ui/geo/world_map_data.dart
Source: https://github.com/nvkelso/natural-earth-vector (geojson/ne_110m_land.geojson, geojson/ne_110m_admin_0_countries.geojson).
"""
import json,sys
src,cty,out=sys.argv[1],sys.argv[2],sys.argv[3]
def dp(pts,eps):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1]; dmax=0; idx=0
    for i in range(1,len(pts)-1):
        p=pts[i]; dx,dy=b[0]-a[0],b[1]-a[1]
        L=(dx*dx+dy*dy)**.5
        d=abs(dy*p[0]-dx*p[1]+b[0]*a[1]-b[1]*a[0])/L if L else ((p[0]-a[0])**2+(p[1]-a[1])**2)**.5
        if d>dmax: dmax=d; idx=i
    if dmax>eps: return dp(pts[:idx+1],eps)[:-1]+dp(pts[idx:],eps)
    return [a,b]
def area(r): return abs(sum(r[i][0]*r[i-1][1]-r[i-1][0]*r[i][1] for i in range(len(r))))/2
d=json.load(open(src)); rings=[]
for f in d['features']:
    g=f['geometry']; polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    for p in polys:
        r=p[0]
        if max(y for _,y in r)< -55: continue
        if area(r)<1.5: continue
        s=dp(r,0.35)
        if len(s)<4: continue
        rings.append([v for x,y in s[:-1] for v in (round(x*10),round(y*10))])
c=json.load(open(cty)); cen={}
for f in c['features']:
    p=f['properties']; iso=p.get('ISO_A2_EH') or p.get('ISO_A2')
    if iso and len(iso)==2 and iso!='-9' and iso not in cen: cen[iso]=(round(p['LABEL_Y'],1),round(p['LABEL_X'],1))
# Small countries missing from the 110m set that KINAN ships to.
for k,v in {'MT':(35.9,14.4),'SG':(1.35,103.8),'BH':(26.0,50.55),'LU':(49.8,6.1),'HK':(22.3,114.2),'AD':(42.5,1.5),'MC':(43.7,7.4),'LI':(47.15,9.55),'SM':(43.9,12.45),'CY':(35.0,33.2)}.items(): cen.setdefault(k,v)
n=sum(len(r) for r in rings)//2
with open(out,'w') as o:
    o.write("// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.\n// Proprietary and confidential. See LICENSE.\n\n")
    o.write("// GENERATED from Natural Earth 1:110m land and admin-0 countries (public domain, naturalearthdata.com):\n")
    o.write("// rings simplified (Douglas-Peucker, 0.35 deg), Antarctica and islands under 1.5 sq deg dropped.\n")
    o.write("// Do not edit by hand.\n\n")
    o.write("/// Land outlines as comma-separated (longitude, latitude) pairs in tenths of a degree; %d rings, %d vertices.\n" % (len(rings),n))
    o.write("const List<String> worldLandRings = [\n")
    for r in rings:
        r=",".join(map(str,r)); parts=[]
        while len(r)>110:
            cut=r.rfind(",",0,110)+1; parts.append(r[:cut]); r=r[cut:]
        parts.append(r)
        o.write("  " + "\n      ".join("'%s'" % q for q in parts) + ",\n")
    o.write("];\n\n/// Label point (latitude, longitude) of each country by ISO 3166-1 alpha-2 code.\n")
    o.write("const Map<String, (double, double)> countryLabelPoints = {\n")
    for k in sorted(cen): o.write("  '%s': (%s, %s),\n" % (k,cen[k][0],cen[k][1]))
    o.write("};\n")
print(len(rings),n,len(cen))
