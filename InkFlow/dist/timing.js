// Align edited words to the original transcript. Preserve untouched anchors
// and share the gap between anchors among inserted or corrected words.
export const clean=t=>t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'');
export function align(text,words,duration){
  const a=(text.match(/\S+/gu)||[]).map(clean),b=words.map(w=>clean(w.text));
  const n=a.length,m=b.length,starts=new Array(n);
  if(!n)return [];
  const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
    dp[i][j]=a[i]===b[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
  let i=0,j=0,previous=-1;
  function fill(to,at){
    const from=previous+1;
    if(from===to)return;
    const last=previous<0?0:starts[previous];
    const first=previous<0?0:Math.min(at,last+(at-last)/(to-previous));
    for(let k=from;k<to;k++)starts[k]=first+(at-first)*(k-from)/(to-from);
  }
  while(i<n&&j<m){
    if(a[i]===b[j]){
      starts[i]=Math.max(0,Math.min(duration,words[j].start));fill(i,starts[i]);previous=i;i++;j++;
    }else if(dp[i+1][j]>=dp[i][j+1])i++;else j++;
  }
  fill(n,duration);
  const min=Math.min(.035,duration/(n+1));
  return starts.map((t,k)=>{
    starts[k]=Math.min(duration-(n-k)*min,Math.max(t,k?starts[k-1]+min:0));
    return starts[k];
  });
}
export function timeline(book,text,words,duration){
  const starts=align(text,words,duration);
  const segments=book.words.map((r,i)=>{
    const t=starts[i],next=starts[i+1]??duration;
    const estimated=Math.max(.14,Math.min(.85,.052*r.token.length+.1));
    const end=words[i]&&clean(words[i].text)===clean(r.token)?words[i].end:0;
    return {t,finish:Math.min(next,Math.max(t+estimated,end||0)),from:r.from,to:r.to};
  });
  // Keep the last completed page in view through pauses.
  function distance(t){
    if(t>=duration)return book.total;
    const k=segments.findLastIndex(seg=>t>=seg.t);
    if(k<0)return 0;
    const {from,to,t:start,finish}=segments[k];
    return from+(to-from)*Math.min(1,Math.max(0,(t-start)/Math.max(.001,finish-start)));
  }
  return {distance,starts,segments};
}
export function keywords(text,manual=''){
  const tokens=(manual.trim()||text).match(/\S+/gu)||[];
  if(manual.trim())return new Set(manual.split(/[,\s]+/u).map(clean).filter(Boolean));
  const ignore=new Set('about across towards toward against through sometimes another around into here there everyone first next finally before between underneath people thing after again before could would should there their these those while which where what today hello everyone every always really because through have will then more some learn going into from this that with when your something आपको हमारे क्योंकि होता करते करने किया जाता अगर हमें इसे लिए एक हैं और'.split(' '));
  const count=new Map();
  for(const t of tokens){
    const k=clean(t);
    if(!k||ignore.has(k)||k.length<5&&!/\d/.test(k))continue;
    count.set(k,(count.get(k)||0)+1);
  }
  const score=([w,c])=>c*7+Math.min(12,w.length)+(/\d/.test(w)?6:0);
  return new Set([...count].sort((a,b)=>score(b)-score(a)).slice(0,Math.min(12,Math.ceil(tokens.length/7))).map(x=>x[0]));
}
