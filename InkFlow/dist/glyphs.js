// Akshar 0.2 • generate a whole vector character from a mean and five
// learned displacement modes. No font or rendering context is needed here.
let db={};
export async function loadGlyphs(data){
  const bytes=Uint8Array.from(atob(data.trim()),c=>c.charCodeAt(0));
  db=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  if(Object.keys(db).length!==46)throw Error('Wrong glyph count');
  return Object.keys(db);
}
function smooth(a){
  if(a.length<3)return a;
  const points=[a[0]];
  for(let i=1;i<a.length;i++){
    const b=a[i-1],c=a[i];
    points.push([.78*b[0]+.22*c[0],.78*b[1]+.22*c[1]],[.22*b[0]+.78*c[0],.22*b[1]+.78*c[1]]);
  }
  points.push(a.at(-1));
  return points;
}
export function generateGlyph(key,latent,advance=640){
  if(!Object.hasOwn(db,key))return null;
  const [sizes,mu,modes]=db[key],pts=[];
  const digit=/[०-९]/u.test(key);
  for(let i=0;i<mu.length;i+=2){
    const p=[];
    for(const j of [i,i+1]){
      let value=mu[j];
      for(let m=0;m<5;m++)value+=modes[j*5+m]*latent[m];
      p.push(value);
    }
    pts.push(p);
  }
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;
  const width=digit?advance*.78:advance*.925;
  const height=key==='क्ष'?707:key==='छ'?647:585;
  let end=0;
  return sizes.map(size=>{
    const raw=pts.slice(end,end+=size);
    const head=!digit&&raw.every(p=>(p[1]-top)/h<.23);
    const path=raw.map(([x,y])=>[
       (x-left)/w*width+(advance-width)*.5,
       -614+(y-top)/h*height
    ]);
    if(head){
      if(path[0][0]>path.at(-1)[0])path.reverse();
      if(path[0][0]<advance*.22)path[0][0]=-8;
      if(path.at(-1)[0]>advance*.76)path.at(-1)[0]=advance+18;
    }
    return smooth(path).flat();
  });
}
