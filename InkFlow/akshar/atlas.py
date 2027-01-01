"""Compile Hindi glyph runs with HarfBuzz. Trace the medial axis of each glyph once."""
import math, sys, json, gzip, base64, itertools
from pathlib import Path
import numpy as np
import uharfbuzz as hb
import freetype
from skimage.morphology import skeletonize
from skimage.measure import approximate_polygon
from scipy.ndimage import gaussian_filter1d

font=hb.Font(hb.Face(Path(sys.argv[1]).read_bytes()))
face=freetype.Face(sys.argv[1])
EM=144
face.set_pixel_sizes(0,EM)
glyphs={}
def shape(text):
    buf=hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font,buf)
    result=[]
    for info,pos in zip(buf.glyph_infos,buf.glyph_positions):
        assert info.codepoint and not pos.y_advance,text
        g=(info.codepoint,pos.x_offset,-pos.y_offset,pos.x_advance)
        result.append(glyphs.setdefault(g,len(glyphs)))
    return tuple(result)

def strokes(gid):
    face.load_glyph(gid,freetype.FT_LOAD_RENDER|freetype.FT_LOAD_NO_HINTING)
    g=face.glyph
    im=np.array(g.bitmap.buffer).reshape(g.bitmap.rows,-1)
    sk=skeletonize(np.pad(im>120,3))
    nodes={(int(x),int(y)) for y,x in np.argwhere(sk)}
    # Avoid diagonal shortcuts at corners, pair opposite edges at intersections.
    links={p:set() for p in nodes}
    for x,y in nodes:
        for i,j in [(1,0),(0,1),(1,1),(-1,1)]:
            q=(x+i,y+j)
            if q not in nodes: continue
            if i*j and ((x+i,y) in nodes or (x,y+j) in nodes):continue
            links[x,y].add(q);links[q].add((x,y))
    paths=[]
    for p in sorted(nodes):
        if not links[p]:paths.append([p,p])
    while True:
        remaining=[p for p in links if links[p]]
        if not remaining:break
        p=min(remaining,key=lambda a:(len(links[a])!=1,a[0]+a[1],a))
        path=[p]
        while links[p]:
            x,y=path[max(0,len(path)-7)]
            def score(q):
                dx,dy=q[0]-p[0],q[1]-p[1]
                return (((p[0]-x)*dx+(p[1]-y)*dy)/math.hypot(dx,dy),dx,dy)
            q=max(links[p],key=score)
            links[q].remove(p);links[p].remove(q)
            p=q;path.append(p)
        if len(path)>4 or len(nodes)<15:paths.append(path)
    # Headlines play after the lower strokes. Keep dots as short capped strokes.
    def encode(path):
        a=np.array(path,float)+[g.bitmap_left-3,-g.bitmap_top-3]
        a=gaussian_filter1d(a,1.6,axis=0,mode='nearest')
        a=approximate_polygon(a,tolerance=1.1)
        if len(a)<2:a=np.vstack([a,a])
        a=np.rint(a*1000/EM).astype(int)
        if np.all(a[0]==a[-1]) and len(a)==2:a[-1,1]+=16
        return a.flatten().tolist()
    out=[encode(p) for p in paths]
    assert out,gid
    return sorted(out,key=lambda a:(max(a[1::2])<-665, max(a[1::2])<-530,a[0]))

cons=list('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ')+[x+'़' for x in 'कखगजडढफयरनळ']
singles=list('अआइईउऊऋऌऍएऐऑओऔॐ०१२३४५६७८९।॥')
pairs=[a+'्'+b for a in cons for b in cons if a!='र']
triples=[a+'्'+b+'्र' for a in cons[:33] for b in 'कगचजटडतदधनपबभमयवशषसह' if a!='र']
triples+='क्ष्य स्त्य ष्ट्य ष्ठ्य न्द्य न्त्य त्त्व द्ध्य द्भ्य द्द्य द्य्व द्ध्व त्स्य त्स्न ह्न्य ङ्क्ष ङ्ग्य न्ध्य स्प्ल स्ट्र स्क्व ष्ट्र्य न्त्र्य क्त्य द्ग्ध द्ग्र स्त्व श्च्य न्य्र म्प्ल च्छ् च्छ्र च्छ्व स्त्र्य क्ष्म'.split()
triples+='स्थ्य स्त्य स्क्र स्ट्र स्प्र स्क्ल ष्क्र न्स्ट न्स्प ङ्क्त ङ्ग्ल च्छ्य क्ट्स क्ट्र क्श्य क्स्ट क्स्प क्स्क क्स्ट्र ग्ध्य न्त्व न्द्व न्द्र्य द्भ्र द्ध्र द्ध्व त्त्य त्त्र त्त्व्य त्क्र त्क्ष त्स्व त्स्य त्थ्य थ्य्र द्ग्र द्ग्व द्द्व द्ध्य श्व्र श्र्य ष्ट्व ष्ट्य त्र्य स्त्व स्प्ल स्त्य स्त्र्य श्च्य श्न्य ष्ण्य ष्प्र ष्ठ्य द्व्य ह्म्य ह्व्य क्ष्ण क्ष्व क्ष्ण्य त्म्य म्प्र म्ब्र न्व्य ग्न्य न्ध्र स्क्व श्च्र श्व्य द्र्य क्त्र क्त्व क्ल्य म्भ्र न्स्क'.split()
marks=['','ं','ँ','ः','्']+[v+t for v in 'ािीुूृॄॅेैॉोौ' for t in ('','ं','ँ','ः')]
tables={}
edits={}
bases={}
def add(key):
    if key in bases:return
    base=shape(key)
    table=[]
    for m in marks:
        seq=shape(key+m) if m else base
        # Encode repeated glyphs by their index in the unmarked run.
        edit=tuple(-1-base.index(g) if g in base else g for g in seq)
        table.append(edits.setdefault(edit,len(edits)))
    bases[key]=[*base,tables.setdefault(tuple(table),len(tables))]
for c in singles+cons+pairs+triples:
    add(c)
    if c not in singles:add('र्'+c)
print('bases, tables, edits, placements',len(bases),len(tables),len(edits),len(glyphs),flush=True)
outlines={}
runs=[]
for gid,x,y,w in glyphs:
    idx=outlines.setdefault(gid,len(outlines))
    runs.append([idx,x,y,w])
atlas=[marks,bases,list(tables),list(edits),runs,[strokes(g) for g in outlines]]
data=json.dumps(atlas,ensure_ascii=False,separators=(',',':')).encode()
packed=gzip.compress(data,compresslevel=9,mtime=0)
Path(sys.argv[2]).write_text(base64.b64encode(packed).decode()+'\n')
print('outlines, JSON bytes, gzip bytes',len(outlines),len(data),len(packed))
