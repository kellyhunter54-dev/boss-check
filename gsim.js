// The gear sim. It looks for the set with the most damage in two steps: quick maths on thousands of sets, then the whole fight, attack by attack, for the best ones.
// env: {spots:[{kind,slot,pool,lock}], start:[[pick,ability]], abils, quick(pick,abil,test), full(pick,abil), tests, exempt(p), alive(), tell(o)}
// A pick is one piece (or null) for every spot. The same piece is never in it twice.
const SIM_FAR=1/4,SIM_RULES=2; // An item is ignored when it gives less than a quarter of your weakest pick in every test. SIM_RULES goes up when the maths learns something new, which clears the list.
const simPrint=p=>[SIM_RULES,p.kind,p.name,p.tier||'',p.lvl||0,p.slot||'',Object.entries(p.stats||{}).filter(x=>+x[1]).sort().map(x=>x.join(':')).join(',')].join('|');
async function gearSim(env){
  let at=performance.now(),tested=0,fights=0,phase='',done=0;const N=env.spots.length,wait=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();r()};c.port2.postMessage(0)});
  const rest=async()=>{if(performance.now()-at<16)return;env.tell({phase,done,tested,fights,best:top?.[0]});await wait();if(!env.alive())throw new Error('stopped');at=performance.now()};
  const key=(p,a)=>p.map(x=>x?.id||'').sort().join()+'|'+a,memo=new Map(),deep=new Map();let top=null;
  const quick=(p,a)=>{const k=key(p,a);let v=memo.get(k);if(v==null){v=env.quick(p,a);tested++;memo.set(k,v);if(!found.has(k)&&(found.size<60||v>low)){found.set(k,[v,p.slice(),a]);if(found.size>60){const L=[...found].sort((x,y)=>y[1][0]-x[1][0]);found.delete(L.pop()[0]);low=L.at(-1)[1][0]}}}return v};
  const found=new Map();let low=-1;const full=(p,a)=>{const k=key(p,a);let v=deep.get(k);if(v==null){v=env.full(p,a);fights++;deep.set(k,v);if(!top||v>top[0])top=[v,p.slice(),a]}return v};
  const free=env.spots.map((s,i)=>i).filter(i=>!env.spots[i].lock),swap=(p,i,x)=>{const q=p.slice();q[i]=x;return q};
  // Best single change, again and again, until nothing helps.
  const climb=async(p,a,score)=>{let v=score(p,a);for(let n=0;n<60;n++){let b=null;for(let j=0;j<env.abils;j++)if(j!==a){const w=score(p,j);if(w>v*(1+1e-7)&&(!b||w>b[0]))b=[w,p,j]}
      for(const i of free)for(const x of env.spots[i].pool){if(p.includes(x))continue;const q=swap(p,i,x),w=score(q,a);if(w>v*(1+1e-7)&&(!b||w>b[0]))b=[w,q,a];await rest()}if(!b)break;[v,p,a]=b}return [v,p,a]};
  const pairs=async(p,a,score,keep)=>{const v=score(p,a);let b=null;for(let m=0;m<free.length;m++)for(let n=m+1;n<free.length;n++){const i=free[m],j=free[n];for(const x of env.spots[i].pool){if(p.includes(x)||!keep(x))continue;for(const y of env.spots[j].pool){if(x===y||p.includes(y)||!keep(y))continue;const q=swap(p,i,x);q[j]=y;const w=score(q,a);if(w>v*(1+1e-7)&&(!b||w>b[0]))b=[w,q,a];await rest()}}}return b};
  // 1. Quick maths from many starting points: your own sets first, then mixed ones.
  phase='Trying sets';const starts=env.start.slice(),mix=r=>{const u=new Set(env.spots.filter(s=>s.lock).map((s,i)=>s));const p=[];env.spots.forEach((s,i)=>{if(s.lock)return p.push(env.start[0][0][i]);const L=s.pool.filter(x=>!p.includes(x)&&!env.start[0][0].some((y,j)=>y===x&&env.spots[j].lock));p.push(L[(r*7+i*3)%(L.length||1)]||null)});return p};
  for(let r=0;r<6;r++)starts.push([mix(r),r%env.abils]);let best=null;
  for(let i=0;i<starts.length;i++){done=.35*i/starts.length;const c=await climb(starts[i][0],starts[i][1],quick);if(!best||c[0]>best[0])best=c}
  // 2. Two changes at once, for things that only work together. Only pieces that are close to being picked.
  phase='Trying pairs';for(let n=0;n<4;n++){done=.35+.08*n;const near=new Map();for(const i of free)for(const x of env.spots[i].pool)if(!best[1].includes(x)){const w=quick(swap(best[1],i,x),best[2]);near.set(x,Math.max(near.get(x)||0,w));await rest()}
    const by={};for(const [x,w] of near)(by[x.kind+(x.kind==='gear'?x.slot:'')]??=[]).push([w,x]);const ok=new Set(Object.values(by).flatMap(L=>L.sort((a,b)=>b[0]-a[0]).slice(0,9).map(z=>z[1])));const b=await pairs(best[1],best[2],quick,x=>ok.has(x));if(!b)break;best=await climb(b[1],b[2],quick)}
  // 3. The whole fight for the best sets, then single changes again, now with whole fights.
  phase='Playing full fights';const base=full(...env.start[0]);const L=[...found.values()].sort((a,b)=>b[0]-a[0]);for(let i=0;i<L.length;i++){done=.65+.1*i/L.length;full(L[i][1],L[i][2]);await rest()}
  done=.75;await climb(top[1],top[2],full);const [bv,bp,ba]=top;
  // 4. One change at a time from what you have now.
  phase='Checking single changes';done=.88;const [sp,sa]=env.start[0],one=new Map();for(const i of free)for(const x of env.spots[i].pool)if(!sp.includes(x)){const w=quick(swap(sp,i,x),sa),o=one.get(x);if(!o||w>o[0])one.set(x,[w,i]);await rest()}
  const single=[];for(const [x,[w,i]] of [...one].sort((a,b)=>b[1][0]-a[1][0]).slice(0,14)){const v=full(swap(sp,i,x),sa);if(v>base*1.001)single.push({in:x,out:sp[i],gain:(v/base-1)*100});await rest()}
  // 5. What is so far behind that it never needs a test again. Checked in your set and in the best one, on every test boss.
  phase='Sorting out what is useless';done=.95;const skip=[];const sets=[[bp,ba],[sp,sa]],inUse=new Set([...bp,...env.start.flatMap(s=>s[0])]),ruler=[];
  for(const [p,a] of sets)for(const t of env.tests){const w={};env.spots.forEach((s,i)=>{if(!p[i])return;const k=s.kind+(s.kind==='gear'?s.slot:''),g=env.quick(p,a,t)/env.quick(swap(p,i,null),a,t)-1;if(!w[k]||g<w[k][0])w[k]=[g,i]});ruler.push([p,a,t,w])}
  for(const x of new Set(env.spots.flatMap(s=>s.pool))){if(inUse.has(x)||env.exempt(x))continue;let far=true,most=0,n=0;for(const [p,a,t,w] of ruler){const r=w[x.kind+(x.kind==='gear'?x.slot:'')];if(!r){far=false;break}const none=swap(p,r[1],null),g=env.quick(swap(p,r[1],x),a,t)/env.quick(none,a,t)-1;n++;most=Math.max(most,g/Math.max(r[0],1e-9));if(!(g<r[0]*SIM_FAR)){far=false;break}await rest()}if(far&&n)skip.push([x,Math.max(0,most)])}
  // What each change is worth inside the best set.
  const worth=(i,x)=>(bv/full(swap(bp,i,x),ba)-1)*100;
  return {base,best:bv,pick:bp,abil:ba,single:single.sort((a,b)=>b.gain-a.gain).slice(0,6),skip,tested,fights,worth,abilWorth:j=>(bv/full(bp,j)-1)*100}}
