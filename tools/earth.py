"""Convert Natural Earth 110m land polygons to a small dot mask for the header."""
import sys, json, math
from pathlib import Path
src=json.loads(Path(sys.argv[1]).read_text())
shapes=[f['geometry']['coordinates'] for f in src['features']]
pixels=set()
for j in range(1,151):
    lat=90-1.2*j
    n=max(1,round(300*math.cos(math.radians(lat))))
    for shape in shapes:
        crossings=[]
        for ring in shape:
            for a,b in zip(ring,ring[1:]):
                if (a[1]>lat)!=(b[1]>lat):
                    crossings.append(a[0]+(b[0]-a[0])*(lat-a[1])/(b[1]-a[1]))
        crossings.sort()
        for low,high in zip(crossings[::2],crossings[1::2]):
            for k in range(math.ceil((low+180)*n/360),math.ceil((high+180)*n/360)):
                lon=k*360/n-180
                if -115<lon<155 and lat>-60:
                    pixels.add((j,k))
output=Path(__file__).resolve().parents[1]/'web/earth.json'
output.write_text(json.dumps(sorted(pixels),separators=(',',':'))+'\n')
