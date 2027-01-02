// Sheet coordinates are relative to the centres of the four printed marks.
export const alphabets=['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
'अआइईउऊऋएऐओऔकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह०१२३४५६७८९'];
const W=960,H=1400;
export function drawSheet(ctx,lang){
  ctx.save();ctx.scale(2,2);ctx.fillStyle='white';ctx.fillRect(0,0,1080,1528);
  ctx.translate(60,64);ctx.fillStyle='black';
  for(const x of [0,W])for(const y of [0,H])ctx.fillRect(x-19,y-19,38,38);
  // Asymmetric identification marks encode orientation and alphabet.
  for(const x of [80,140,lang?260:200])ctx.fillRect(x-12,-12,24,24);
  ctx.font='bold 29px sans-serif';ctx.fillText('InkFlow    /    '+(lang?'Hindi':'English'),0,68);
  ctx.font='18px sans-serif';ctx.fillText('Use dark ink. Write once inside each box, below the label. Leave unwanted boxes blank.',0,104);
  ctx.fillText('Photograph the full page in even light. Keep all four black squares visible.',0,1360);
  for(const [i,k] of [...alphabets[lang]].entries()){
    const x=i%8*120,y=140+Math.floor(i/8)*150;
    ctx.fillStyle='#283754';ctx.font='bold 23px sans-serif';ctx.fillText(k,x+6,y+24);
    ctx.strokeStyle='#90a2bc';ctx.strokeRect(x+2,y+34,116,110);
  }
  ctx.restore();
}

// Map a unit rectangle onto a photographed quadrilateral.
export function project([[a,b],[c,d],[e,f],[g,h]]){
  const u=c-e,v=g-e,s=d-f,t=h-f,m=a-c+e-g,n=b-d+f-h;
  const det=u*t-v*s,p=(m*t-n*v)/det,q=(u*n-s*m)/det;
  return (x,y)=>{
    x/=W;y/=H;
    const z=1+p*x+q*y;
    return [(a+(c-a+p*c)*x+(g-a+q*g)*y)/z,(b+(d-b+p*d)*x+(h-b+q*h)*y)/z];
  };
}
function markers(gray,w,h){
  const seen=new Uint8Array(gray.length),stack=new Int32Array(gray.length),marks=[];
  const min=Math.min(w,h);
  for(let i=0;i<gray.length;i++){
    if(seen[i]||gray[i]>105)continue;
    let l=w,r=0,t=h,b=0,count=0,sx=0,sy=0,len=1;
    stack[0]=i;seen[i]=1;
    while(len){
      const j=stack[--len],x=j%w,y=Math.floor(j/w);
      l=Math.min(x,l);r=Math.max(x,r);t=Math.min(t,y);b=Math.max(b,y);
      sx+=x;sy+=y;count++;
      for(const k of [j-1,j+1,j-w,j+w]){
        if(gray[k]<=105&&!seen[k]){seen[k]=1;stack[len++]=k}
      }
    }
    const dx=r-l+1,dy=b-t+1;
    if(dx>min*.012&&dx<min*.09&&dy/dx>.52&&dy/dx<1.9&&count>dx*dy*.54)
      marks.push([sx/count,sy/count,count]);
  }
  return marks;
}
function register(gray,w,h){
  const marks=markers(gray,w,h);
  const corners=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>marks
    .filter(([a,b])=>Math.abs(a-x)<w*.42&&Math.abs(b-y)<h*.42)
    .sort((a,b)=>b[2]-a[2]).slice(0,5));
  for(const a of corners[0])for(const b of corners[1])for(const c of corners[2])for(const d of corners[3]){
    const group=[a,b,c,d],areas=group.map(k=>k[2]);
    if(Math.max(...areas)>3*Math.min(...areas))continue;
    for(let i=0;i<4;i++){
      const pts=group.slice(i).concat(group.slice(0,i));
      const map=project(pts);
      const dark=x=>{
        const [u,v]=map(x,0);
        return gray[Math.round(v)*w+Math.round(u)]<120;
      };
      if(dark(80)&&dark(140)&&dark(200)!==dark(260)&&!dark(110)&&!dark(320)){
        const size=Math.abs((b[0]-d[0])*(c[1]-a[1])-(b[1]-d[1])*(c[0]-a[0]))/2;
        if(areas.every(n=>n>size*.00045&&n<size*.0026))return {map,lang:+dark(260)};
      }
    }
  }
  throw Error('Could not align the sheet. Fill the frame with the flat InkFlow page, including all four black squares, and try again.');
}

const N=104,dirs=[-N,1-N,1,N+1,N,N-1,-1,-N-1];
// Zhang–Suen thinning, followed by tracing the centreline graph.
function trace(mask){
  // Remove flecks before thinning. Preserve isolated dots on i and j.
  const seen=new Uint8Array(mask.length);
  for(let i=0;i<mask.length;i++){
    if(!mask[i]||seen[i])continue;
    const region=[i];seen[i]=1;
    for(const pos of region)for(const delta of dirs){
      const neighbor=pos+delta;
      if(mask[neighbor]&&!seen[neighbor]){seen[neighbor]=1;region.push(neighbor)}
    }
    if(region.length<6)for(const pos of region)mask[pos]=0;
  }
  let change=true;
  while(change){
    change=false;
    for(let pass=0;pass<2;pass++){
      const remove=[];
      for(let j=N;j<mask.length-N;j++)if(mask[j]){
        const ring=dirs.map(d=>mask[j+d]),[a,,b,,c,,d]=ring;
        const sum=ring.reduce((x,y)=>x+y);
        if(sum<2||sum>6||ring.filter((v,k)=>v&&!ring[(k+1)%8]).length!==1)continue;
        if(pass?a*d*(b+c):a*b*c+b*c*d)continue;
        remove.push(j);
      }
      if(remove.length)change=true;
      for(const j of remove)mask[j]=0;
    }
  }
  const paths=[],neighbors=j=>dirs.map(d=>j+d).filter(k=>mask[k]);
  for(const ends of [true,false])for(let i=0;i<mask.length;i++){
    if(!mask[i]||(ends&&neighbors(i).length>1))continue;
    let j=i,prev=0,line=[];
    while(j!==undefined){
      mask[j]=0;line.push([268+j%N*3.5,Math.floor(j/N)*3.5]);
      const options=neighbors(j);
      const next=options.find(k=>k-j===prev)??options[0];prev=next-j;j=next;
    }
    paths.push(line);
  }
  const points=paths.flat();
  if(points.length<10||points.length>900||paths.length>65)return;
  const ys=points.map(p=>p[1]);
  if(Math.max(...ys)-Math.min(...ys)<36)return;
  return paths;
}
export function extract(ctx){
  const {width:w,height:h}=ctx.canvas;
  if(Math.min(w,h)<500)throw Error('Use a larger photo, at least 500 pixels on the short side.');
  const pixels=ctx.getImageData(0,0,w,h).data;
  const gray=new Uint8Array(w*h);
  for(let i=0;i<gray.length;i++)gray[i]=(pixels[i*4]+2*pixels[i*4+1]+pixels[i*4+2])/4;
  const {map,lang}=register(gray,w,h),items=[];
  for(const [i,key] of [...alphabets[lang]].entries()){
    const data=new Uint8Array(N*N),mask=new Uint8Array(N*N);
    let sum=0;
    for(let y=2;y<N-2;y++)for(let x=2;x<N-2;x++){
      const [u,v]=map(i%8*120+9+x,Math.floor(i/8)*150+178+y);
      sum+=data[y*N+x]=gray[Math.round(v)*w+Math.round(u)];
    }
    const threshold=sum/10000*.74;
    let count=0;
    for(let y=2;y<N-2;y++)for(let x=2;x<N-2;x++){
      const j=y*N+x;
      if(data[j]<threshold){mask[j]=1;count++}
    }
    if(count<24||count>4100)continue;
    const paths=trace(mask);
    if(paths)items.push([key,paths]);
  }
  if(!items.length)throw Error('No writing found. Use a dark pen and write larger, inside the boxes.');
  return {items,lang};
}
