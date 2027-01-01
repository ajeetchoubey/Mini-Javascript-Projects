"""Convert a registered image distribution into a probabilistic vector pen.
The only inputs are the 46 per-class fits and the labels in prepare.py.
"""
from prepare import *
import math, json, gzip, base64
from skimage.morphology import skeletonize
from skimage.measure import approximate_polygon
from scipy.ndimage import gaussian_filter1d
def skeleton(k,im):
    sk=skeletonize(im>threshold.get(k,109))
    # Remap skeleton pixels to a graph.
    y,x=np.where(sk)
    nodes=set(zip(x.tolist(),y.tolist()))
    links={p:set() for p in nodes}
    for x,y in nodes:
        for i,j in [(1,0),(0,1),(1,1),(-1,1)]:
            q=(x+i,y+j)
            if q not in nodes:continue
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
            x,y=path[max(0,len(path)-6)]
            def score(q):
                dx,dy=q[0]-p[0],q[1]-p[1]
                return (((p[0]-x)*dx+(p[1]-y)*dy)/math.hypot(dx,dy),dx,dy)
            q=max(links[p],key=score)
            links[q].remove(p);links[p].remove(q)
            p=q;path.append(p)
        if len(path)>3 or k==4:paths.append(path)
    encoded=[]
    for path in paths:
        a=gaussian_filter1d(np.array(path,float),1.1,axis=0,mode='nearest')
        a=approximate_polygon(a,tolerance=.53)
        if len(a)<2:a=np.vstack([a,a])
        if len(a)==2 and np.all(a[0]==a[1]):a[-1,1]+=1.4
        encoded.append(a)
    return encoded

threshold={}
def model(k,folder):
    data=np.load(folder/(str(k)+'.npz'))
    a=skeleton(k,data['ref'])
    points=np.concatenate(a)
    # Fit modes of displacement in vector space. The same latent variable
    # affects every control point in the character.
    flow=data['flow']
    x,y=np.rint(points).astype(int).T
    trails=points+flow[:,y,x]
    mu=trails.mean(0)
    residual=(trails-mu).reshape(len(flow),-1)
    _,s,v=np.linalg.svd(residual,full_matrices=False)
    modes=(v[:5].T*s[:5]/np.sqrt(len(flow)-1)).reshape(-1,2,5)
    return [[len(p) for p in a],np.round(mu*10).astype(int).flatten().tolist(),np.round(modes*10).astype(int).flatten().tolist()]
if __name__=='__main__':
    db={char:model(k,Path(sys.argv[1])) for k,char in enumerate(labels)}
    raw=json.dumps(db,ensure_ascii=False,separators=(',',':')).encode()
    Path(sys.argv[2]).write_text(base64.b64encode(gzip.compress(raw,mtime=0)).decode()+'\n')
    print(len(raw),len(gzip.compress(raw)))
