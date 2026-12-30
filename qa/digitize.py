"""Compare S26 PDF vector symbols to the frozen CSV. No network or writes."""
import sys,fitz
from pathlib import Path
doc=fitz.open(sys.argv[1])
allpoints=doc[7].get_drawings()
import csv
from collections import defaultdict
a=defaultdict(list)
for item in allpoints:
 r=item['rect'];x=(r.x1+r.x0)/2;y=(r.y1+r.y0)/2
 if not (3<r.width<5.5 and 3<=r.height<=5.8 and y>73.48 and y<218.68 and 91.54<x<115.76):continue
 conf={(0.78,18):(27,10,77.8),(0.78,3):(27,30,126.8),(0.56,18):(34,10,61.3),(0.56,3):(34,40,109.3),(0.02,11):(39,10,50.5),(0.02,4):(39,40,92.2),(0,22):(43,10,45.1),(0,1):(43,25,72.9)}
 color=tuple(round(i,2) for i in item['fill'])
 if not color:continue
 key=color[0],len(item['items'])
 if key not in conf or color==(0.,0.,0.):continue
 t=(x-86.697)/9.6832
 R=(218.685-y)/.52802
 a[conf[key]].append([round(t,2),round(R,1)])
assert len(a)==8, 'Unexpected vector layout'
rows=[[float(x) for x in (*k,*point)] for k,items in sorted(a.items()) for point in sorted(items)]
file=Path(__file__).resolve().parents[1]/'docs/validation/liu-fig4a.csv'
with file.open() as f:
 expected=[list(map(float,row)) for row in list(csv.reader(f))[1:]]
assert rows==expected
print('Verified',len(rows),'figure readings')
