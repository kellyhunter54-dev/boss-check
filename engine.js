// Damage model. Formula and combining rules follow Nexon's official Battle System Guide.
const CAP = {pen:100, speed:150};
const addCap=(v,a,c)=>v+(c-v)*(a/c), subCap=(v,a,c)=>a>=c?0:Math.max(0,(v-a)/(1-a/c));
const mult = n => 1 + n/100;
// Take gear off a sheet, so other gear can be put on.
function strip(ch, worn){
  const s={};for(const k in STATS)s[k]=+ch[k]||0;
  s.atkPct=Math.max(s.atkPct,worn.reduce((t,p)=>t+(+p.stats.atkPct||0),0));
  s.flat=s.atk/mult(s.atkPct);s.atkMul=0;s.taken=0;s.fx=[];
  for(const p of worn)put(s,p.stats,-1);
  return s;
}
function put(s,stats,dir=1){
  for(const k in stats){const v=+stats[k]||0;if(!v)continue;
    if(k==='atk')s.flat+=dir*v;
    // A percentage adds to the other percentages first, so what it gives shrinks as they grow.
    else if(k==='mainPct'){const p=s.mainPct||0,m=s.main*((100+p+dir*v)/(100+p)-1);s.mainPct=p+dir*v;s.main+=m;s.flat+=m;s.statProp+=m/100}
    // Flat main stat is raised by every main stat %. What Defense turns into is not.
    else if(k==='main'||k==='plainMain'){const m=dir*v*(k==='main'?mult(s.mainPct||0):1);s.main+=m;s.flat+=m;s.statProp+=m/100}
    else if(k==='sub'){s.sub+=dir*v;s.flat+=dir*v/4;s.statProp+=dir*v/400}
    else if(CAP[k])s[k]=dir>0?addCap(s[k],Math.min(v,CAP[k]),CAP[k]):subCap(s[k],v,CAP[k]);
    else if(k==='final')s.final=((dir>0?mult(s.final)*mult(v):mult(s.final)/mult(v))-1)*100;
    else if(k in s)s[k]+=dir*v;
  }
}
const UP={half:()=>.5,most:()=>.8,first15:T=>Math.min(15,T)/T,first40:T=>Math.min(40,T)/T,mid20:T=>Math.max(0,Math.min(40,T)-20)/T,
  hexagon:T=>(Math.min(T,20)+2*Math.max(0,Math.min(T,40)-20)+3*Math.max(0,T-40))/T,
  world:(T,b)=>b.kind==='world'?1:0,flute:(T,b)=>(Math.floor(T/90)*30+Math.min(T%90,30))/T*(b.kind==='chapter'?2:1)};
function putArtifact(s,p,boss,T){
  const a=ARTIFACTS.find(a=>a[0]===p.name);if(!a)return put(s,p.stats||{});
  put(s,p.stats||{});                 // potential lines count like gear; the equip effect only happens in battle
  const m=1+.2*(+p.lvl||0);
  for(const [k,b,u] of a[4]){const v=b*m*(u?UP[u](T,boss):1);if(k in STATS||k==='atkMul'||k==='taken')put(s,{[k]:v});else s.fx.push([k,v,m])}
}
function finish(s,boss){
  if(s.grow)s.grow(s); // passives follow the skill levels on the gear
  if(s.where?.[boss.kind])put(s,s.where[boss.kind]); // guild skills that only work in one kind of fight
  for(const [k,v,m] of s.fx){
    if(k==='plainMain')put(s,{plainMain:v});
    if(k==='fromDef')put(s,{plainMain:v-(s.main-Math.floor(s.main+1e-6))}); // main stat loses its decimals first
    if(k==='mushmom')s.damage+=Math.min(20*m,Math.max(0,s.acc-boss.eva)*v);
    if(k==='athena')s.max+=s.speed*v/100;
    if(k==='book')s.critDmg+=s.critRate*v/100; // all of it counts, also above 100%: 231.3% gives 383.1% in game
    if(k==='bottle')put(s,{final:Math.min(10*m,Math.max(0,s.speed-60)/3*v)});
    if(k==='ring'){if(s.critRate<100)s.critRate+=v;else s.skill+=40*m}
  }
  // Hexagon Necklace grows the whole Damage stat, so it goes last.
  for(const [k,v] of s.fx)if(k==='hexDmg')s.damage*=mult(v);
  s.atk=Math.max(0,Math.floor(s.flat+1e-6))*mult(s.atkPct)*mult(s.atkMul);
  return s;
}
// Damage per second for each 100% of skill damage thrown per second.
function power(s,boss,f){
  const def=5000/(boss.def*(1-Math.min(100,s.pen)/100)+6000), cr=Math.max(0,Math.min(100,s.critRate))/100, w=f.basicShare/100;
  const hit=1-Math.min(.7,Math.max(0,boss.eva-s.acc)*.007);
  return s.atk*def*mult(s.taken)*mult(s.damage)*mult(s.amp)*mult(s.boss)*(w*mult(s.basic)+(1-w)*mult(s.skill))*mult(s.statProp)
    *(1+cr*s.critDmg/100)*((Math.min(s.min,s.max)+s.max)/200)*(1+f.stun/100*s.status/100)*mult(s.final)*mult(Math.min(150,s.speed))*hit;
}
const copy=s=>({...s,fx:[...s.fx]});
function build(base,pieces,boss,T,extra){
  const s=copy(base);
  for(const p of pieces)if(p)p.kind==='art'?putArtifact(s,p,boss,T):put(s,p.stats);
  if(extra)put(s,extra);
  return finish(s,boss);
}
// Search for the best set: improve one slot at a time, then pairs, from several starting points.
function optimise(slots,score,start){
  // slots: [{pool:[pieces]}], pool shared by slots of the same type. Returns array of pieces or null.
  const run=pick=>{let best=score(pick),moved=true,n=0;
    const attempt=ch=>{const t=[...pick];for(const [i,p] of ch){const j=p?t.findIndex((x,q)=>x&&x.id===p.id&&q!==i):-1;if(j>=0){if(slots[j].lock)return;const o=t[i];t[j]=slots[j].pool.includes(o)?o:null}t[i]=p}const v=score(t);if(v>best*(1+1e-9)){pick=t;best=v;moved=true}};
    const free=slots.map((s,i)=>i).filter(i=>!slots[i].lock&&slots[i].pool.length);
    while(moved&&n++<40){moved=false;
      for(const i of free)for(const p of slots[i].pool)if(pick[i]!==p)attempt([[i,p]]);
      if(!moved)for(let a=0;a<free.length;a++)for(let b=a+1;b<free.length;b++){const A=slots[free[a]].pool,B=slots[free[b]].pool;if(A.length*B.length>400)continue;for(const p of A)for(const q of B)if(p.id!==q.id)attempt([[free[a],p],[free[b],q]])}
    }return [best,pick]};
  let top=run([...start]);
  for(let r=0;r<4;r++){const used=new Set(slots.map((s,i)=>s.lock&&start[i]?.id));const p=slots.map((s,i)=>{if(s.lock)return start[i];const o=s.pool.filter(x=>!used.has(x.id));const c=o[(r*7+i*3)%(o.length||1)]||null;if(c)used.add(c.id);return c});const t=run(p);if(t[0]>top[0])top=t}
  return top[1];
}
if(typeof module!=='undefined')module.exports={};
