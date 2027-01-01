from zipfile import ZipFile
import numpy as np,cv2 as cv,sys
from pathlib import Path
cv.setNumThreads(1)
labels='कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह'
labels=list(labels)+['क्ष','त्र','ज्ञ']+list('०१२३४५६७८९')
assert len(labels)==46
if __name__=='__main__':
 with ZipFile(sys.argv[1]) as z:
    for split in ['Train','Test']:
        arr=[]
        for i in range(46):
            prefix=('character_'+str(i+1)+'_' if i<36 else 'digit_'+str(i-36)+'/')
            keys=sorted(k for k in z.namelist() if ('/'+split+'/'+prefix) in k and k.endswith('.png'))
            assert len(keys)==(1700 if split=='Train' else 300)
            arr.append(np.stack([cv.imdecode(np.frombuffer(z.read(k),np.uint8),cv.IMREAD_GRAYSCALE) for k in keys]))
        np.save(Path(sys.argv[2])/split,np.stack(arr))
