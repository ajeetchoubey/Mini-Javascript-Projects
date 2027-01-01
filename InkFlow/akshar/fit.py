"""Fit a statistical shape model to each character without a font."""
from prepare import *
from functools import partial
from multiprocessing import Pool
N=64
xx,yy=np.meshgrid(np.arange(N,dtype='f'),np.arange(N,dtype='f'))
def aligned(k,folder):
    images=np.load(folder/'Train.npy',mmap_mode='r')[k]
    # Normalize stroke contrast, then select a compact neighborhood of typical hands.
    low=np.stack([cv.GaussianBlur(im,(7,7),1.35) for im in images]).reshape(len(images),-1).astype('f')
    low/=np.linalg.norm(low,axis=1,keepdims=True)+1e-6
    score=low@low.mean(0)
    order=np.argsort(-score)
    def full(i):
        a=cv.resize(images[i],(N,N),interpolation=cv.INTER_CUBIC)
        return cv.GaussianBlur(a,(5,5),1.)
    ref=full(order[pick.get(k,0)])
    chosen=order[:300] if k not in pick else np.argsort(-(low@low[order[pick[k]]]))[:180]
    train=[full(i) for i in chosen]
    for step in range(3):
        flows=[];align=[]
        for target in train:
            flow=cv.calcOpticalFlowFarneback(ref,target,None,0.5,3,13,4,5,1.25,0)
            flows.append(flow)
            align.append(cv.remap(target,xx+flow[:,:,0],yy+flow[:,:,1],cv.INTER_LINEAR))
        mean=np.mean(align,0)
        if step<2:
            drift=np.mean(flows,0)
            ref=cv.remap(mean.astype('uint8'),xx-drift[:,:,0],yy-drift[:,:,1],cv.INTER_LINEAR)
    np.savez(folder/(str(k)+'.npz'),ref=mean.astype('uint8'),flow=np.array(flows,dtype='f'))
pick={5:120,6:90,8:75,9:60,19:1470,27:1450,29:1530,33:15,37:1550,44:1540,45:1410}
if __name__=='__main__':
    folder=Path(sys.argv[1])
    with Pool(5) as pool:
        pool.map(partial(aligned,folder=folder),range(46))
