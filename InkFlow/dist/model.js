// Browser adaptation of the supplied NumPy handwriting network.
// Each printable byte stores two base-nine weights.
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabdefghijklmnpqrtuy';
const w=new Float64Array(3920), clamp=(n,l=0,h=1)=>Math.min(h,Math.max(l,n));
export function initialize(data){
  data=data.trim();
  if(data.length!==1960) throw Error('Invalid handwriting model');
  for(let i=0;i<3920;i++) w[i]=Math.floor(data.charCodeAt(i%1960)/(i<1960?1:9))%9-4;
}
function normal(seed){
  let a=seed|0;
  function next(){
    let t=a+=0x6D2B79F5;
    t=Math.imul(t^t>>>15,t|1);
    t^=t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)/4294967296;
  }
  return ()=>Math.sqrt(-2*Math.log(1-next()))*Math.cos(2*Math.PI*next());
}
const punct={
  '.':[[[0,0],[0,.1]]],',':[[[1,-1],[0,4]]],"'":[[[1,-20],[0,-15]]],
  '-':[[[0,-8],[7,-8]]],'!':[[[1,-20],[0,-6]],[[0,0],[0,.1]]],
  '?':[[[0,-16],[2,-19],[6,-20],[9,-18],[9,-14],[4,-10],[4,-6]],[[4,0],[4,.1]]],
  ':':[[[0,-10],[0,-9.9]],[[0,0],[0,.1]]],';':[[[0,-10],[0,-9.9]],[[1,-1],[0,4]]],
  '"':[[[1,-20],[0,-16]],[[6,-20],[5,-16]]], '/':[[[0,1],[9,-20]]],
  '+':[[[0,-8],[12,-8]],[[6,-14],[6,-2]]],'=':[[[0,-11],[12,-11]],[[0,-5],[12,-5]]],
  '(': [[[5,-21],[2,-17],[.5,-12],[0,-6],[1,0],[5,5]]],
  ')': [[[0,-21],[3,-17],[4.5,-12],[5,-6],[4,0],[0,5]]]
};
const cache=new Map();
export function writer(seed,style){
  const g=normal(seed),e=Array.from({length:6},g);
  return function letter(c,pos){
    if(punct[c])return {paths:punct[c],width:Math.max(...punct[c].flat().map(p=>p[0]))+5};
    const d=alphabet.indexOf('cosvwxz'.includes(c)?c.toUpperCase():c);
    if(d<0)return {fallback:c,width: c.codePointAt(0)>255?23:16};
    const key=[seed,style,c,pos%17].join('/');
    if(cache.has(key))return cache.get(key);
    const code=c.charCodeAt(0), k=code>96?Number('01010121431100022004000020'[code-97]):1;
    const random=normal(seed*1171+code*111+pos%17),shared=normal(seed*71+code);
    const x=new Float64Array(21),h=new Float64Array(40);
    for(let i=0;i<21;i++)x[i]=(random()*.81+shared()*.59)*(i<5?.2:.1);
    x[0]=x[0]*.23+e[0]*.30; x[1]=x[1]*.91+e[1]*.15; x[2]=x[2]*.32+e[2]*.19;
    // Integrate the network's predicted changes in control points.
    for(let i=0;i<32;i++){
      for(let m=0;m<40;m++){
        let v=w[(d+22)*40+m]*4.35+w[840+m]*i*.105;
        for(let a=0;a<21;a++)v+=w[a*40+m]*x[a];
        h[m]=Math.max(0,v);
      }
      for(let a=0;a<21;a++){
        const delay=Math.floor(Math.max(a-5,0)/2)*4/7;
        const delta=clamp((i+1)*5/32-delay)-clamp(i*5/32-delay);
        if(!delta)continue;
        let v=0;
        for(let m=0;m<40;m++)v+=w[(77+a)*40+m]*h[m];
        x[a]+=v*(.0001615-.0000033*i)*delta*32;
      }
    }
    x[1]=clamp(x[1],-.75,1.48);
    const q=Array.from({length:8},(_,i)=>[x[5+2*i]*(x[1]/2+.76)+x[6+2*i]*x[0]/2,x[6+2*i]]);
    const n=x[4]<0?6:2, end=q[8-n/2];
    q.forEach(([u,v],i)=>{if(Math.hypot(u-end[0],v-end[1])<.45)q[i]=end});
    if(n===2){
      const a=q[1][0]-q[0][0],b=q[1][1]-q[0][1];
      const f=clamp(((q[2][0]-q[0][0])*a+(q[2][1]-q[0][1])*b)/(a*a+b*b+1e-12));
      q[2]=[q[0][0]+f*a,q[0][1]+f*b];
    }
    const knots=[...q.slice(0,n),q[n-1],q[n],...q.slice(n)];
    const samples=Array.from({length:221},(_,i)=>{
      const t=clamp((i-20)/20,0,9),l=Math.floor(t);
      return knots[l].map((v,j)=>v+(t-l)*(knots[Math.ceil(t)][j]-v));
    });
    const paths=[[],[]];
    for(let i=0;i<202;i+=2){
      if(i>20*n+1 && (i<20*n+40 || (x[3]<=0&&n===6)))continue;
      let u=0,v=0;
      for(let j=0;j<20;j++){u+=samples[i+j][0];v+=samples[i+j][1]}
      paths[+(i>20*n+1)].push([u/20,v/20]);
    }
    if(!paths[1].length)paths.pop();
    const pts=paths.flat(),ys=pts.map(p=>p[1]),max=Math.max(...ys);
    const scale=[13.6,20,19.6,25.6,17][k]*(1+clamp(random(),-2,2)*.033)/Math.max(.01,max-Math.min(...ys));
    for(const p of pts){
      p[1]=(p[1]-max)*scale+(k===2||k===3?6:0)+randomShift(pos,seed);
      p[0]=p[0]*scale*[1,.92,1.13][style]-p[1]*[.02,.26,-.055][style];
    }
    const min=Math.min(...pts.map(p=>p[0]));
    for(const p of pts)p[0]-=min;
    const result={paths,width:Math.max(...pts.map(p=>p[0]))+[4,3.3,5][style],weight:clamp(1+.15*x[2],.8,1.15)};
    if(cache.size>4000)cache.clear();
    cache.set(key,result);
    return result;
  }
}
function randomShift(pos,s){return .55*Math.sin(pos*19.7+s*3)}
