// Hand-drawn overlays for each animated page. Coordinates are normalized to
// the reserved strip, so tall and wide compositions use the same geometry.
export function sketch(ctx,s,book,progress){
  const {W,H}=book;
  const time=Math.min(1,Math.max(0,progress)),vertical=H>W;
  const color=s.board?'#ffe58d':s.ink,accent=s.board?'#7ce4d2':'#eb7343';
  ctx.save();
  ctx.translate(W/2,H-(vertical?210:102));
  const f=vertical?1.06:1;
  ctx.scale(f,f);ctx.strokeStyle=color;ctx.lineWidth=4;ctx.fillStyle=color;
  ctx.lineCap=ctx.lineJoin='round';
  function draw(points,at=0,len=.25){
    const t=Math.min(1,(time-at)/len);
    if(t<=0)return;
    let distance=0;
    for(let j=1;j<points.length;j++)distance+=Math.hypot(points[j][0]-points[j-1][0],points[j][1]-points[j-1][1]);
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
    ctx.setLineDash([Math.max(.01,t*distance),distance+1]);ctx.stroke();ctx.setLineDash([]);
  }
  function circle(x,y,rx,ry,start,len){
    draw(Array.from({length:63},(_,i)=>{
      const a=i/62*Math.PI*2;
      return [x+rx*Math.cos(a)+Math.sin(3*a),y+ry*Math.sin(a)+Math.sin(5*a)];
    }),start,len);
  }
  if(s.sketch==='teacher'){
    // A presenter draws attention to the example on the page.
    circle(-28,-39,22,23,0,.12);
    draw([[-28,-16],[-30,28],[-54,66]],.075,.13);
    draw([[-30,28],[-5,65]],.15,.07);
    draw([[-28,-8],[-55,6],[-63,22]],.18,.08);
    const a=-.68+.32*Math.sin(time*12);
    const elbow=[-2,-2],hand=[elbow[0]+31*Math.cos(a),elbow[1]+31*Math.sin(a)];
    draw([[-28,-8],elbow,hand],.2,.1);
    draw([[-34,-34],[-29,-31],[-23,-34]],.16,.06);
    if(time>.13)for(const x of [-35,-23]){ctx.beginPath();ctx.arc(x,-43,2.3,0,7);ctx.fill()}
    ctx.strokeStyle=accent;
    draw([hand,[hand[0]+64*Math.cos(a),hand[1]+64*Math.sin(a)]],.29,.12);
    for(let i=-1;i<2;i++)draw([[91,9+18*i],[112,10+24*i]],.44+.07*i,.1);
  }else{
    const labels=s.labels.split(',').map(l=>l.trim()).filter(Boolean);
    const d=vertical?202:294,w=vertical?75:108;
    for(let i=0;i<3;i++){
      const x=(i-1)*d,at=.31*i;
      circle(x,0,w,42,at,.15);
      if(time>at+.1){
        ctx.save();ctx.globalAlpha=Math.min(1,(time-at-.1)*11);
        ctx.font='bold '+(vertical?25:29)+'px sans-serif';ctx.textAlign='center';
        ctx.fillText(labels[i]||['Idea','Action','Result'][i],x,9,w*1.65);
        ctx.restore();
      }
      if(i===2)break;
      const l=x+w+9,r=x+d-w-9;
      ctx.strokeStyle=accent;
      draw([[l,1],[(l+r)/2,-2],[r,0]],at+.17,.08);
      draw([[r-11,-10],[r,0],[r-12,10]],at+.23,.05);
      ctx.strokeStyle=color;
    }
  }
  ctx.restore();
}
