"""Read the two reference curves and effective temperature data of S42.
Usage: python qa/spectroscopy.py 00090OA.pdf  (PyMuPDF required).
No network or file writing. Coordinates are PDF points, not pixels.
"""
import sys,fitz,math,json
pdf=fitz.open(sys.argv[1])
spec={}
for d in pdf[4].get_drawings():
    r=d['rect']
    if not (r.x0>324 and r.y0>270 and r.width>180 and len(d['items'])>350):continue
    color=tuple(round(v,2) for v in d['fill'])
    key={(0.,0.,0.):'high',(.5,0.,.5):'low'}.get(color)
    if not key:continue
    segs=[(p,q) for op,p,*mid,q in d['items'] if op in ['l','c']]
    def sample(lam):
        x=336.83+(lam-13)*(461.72-336.83)/2
        rows=[p.y+(q.y-p.y)*(x-p.x)/(q.x-p.x) for p,q in segs if min(p.x,q.x)<=x<max(p.x,q.x)]
        return round((454.30-sum(rows)/len(rows))/(454.30-281.01),4)
    spec[key]=[sample(12.9+j*.025) for j in range(114)]
temp=[]
for d in pdf[5].get_drawings():
    r=d['rect']
    if 3.6<r.width<3.8 and 3.6<r.height<3.8 and 335<r.y0<390 and r.x0>345 and round((d['fill']or[-1])[0],2)==.15:
        x,y=(r.x1+r.x0)/2,(r.y1+r.y0)/2
        F=300*(800/300)**((x-348.96)/(539.58-348.96))
        T=32*(40/32)**((391.19-y)/(391.19-341.54))
        temp.append([round(F/10)*10,round(T,2)])
assert len(temp)==9 and len(spec)==2
print(json.dumps(dict(temp=sorted(temp),**spec)))
