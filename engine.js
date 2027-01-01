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
// Silver Pendant, from the description in the game: when attacking, 15% chance that the target takes 10% more damage for 5 seconds, up to 5 stacks, and every stack runs out on its own.
// (The 30 seconds in that description is its HP Recovery part.)
const PEND_P=.15,PEND_MAX=5,PEND_TIME=5;
// The average number of stacks after n attacks within the last 5 seconds.
const pendFrom=n=>{const one=n=>{let t=0,c=(1-PEND_P)**n;for(let k=0;k<=n;k++){t+=c*Math.min(PEND_MAX,k);c*=(n-k)/(k+1)*PEND_P/(1-PEND_P)}return t},a=Math.floor(n);return one(a)+(n-a)*(one(a+1)-one(a))};
// The same over a fight of T seconds. It takes 5 seconds to get going.
function pendStacks(T,rate){return pendFrom(rate*PEND_TIME)*(T>PEND_TIME?1-PEND_TIME/2/T:T/PEND_TIME/2)}
const peachOn=s=>1-.8**(5*(1+Math.min(CAP.speed,s.speed)/100));
const UP={half:()=>.5,
  first15:T=>Math.min(15,T)/T,first40:T=>Math.min(40,T)/T,mid20:T=>Math.max(0,Math.min(40,T)-20)/T,
  hexagon:T=>(Math.max(0,Math.min(T,40)-20)+2*Math.max(0,Math.min(T,60)-40)+3*Math.max(0,T-60))/T, // a stack at 20, 40 and 60 sec
  world:(T,b)=>b.kind==='world'?1:0,flute:(T,b)=>(Math.floor(T/90)*30+Math.min(T%90,30))/T*(b.kind==='chapter'?2:1)};
// The same effects at one moment of a fight instead of their average. x is the second, out is whether the companion is there.
const UP_AT={half:x=>x%10<5?1:0,first15:x=>x<15?1:0,first40:x=>x<40?1:0,mid20:x=>x>=20&&x<40?1:0,hexagon:x=>Math.min(3,Math.floor(x/20)),flute:(x,b,out)=>out?b.kind==='chapter'?2:1:0};
let upNow=null;
function putArtifact(s,p,boss,T){
  const a=ARTIFACTS.find(a=>a[0]===p.name);if(!a)return put(s,p.stats||{});
  put(s,p.stats||{});                 // potential lines count like gear; the equip effect only happens in battle
  const m=1+.2*(+p.lvl||0);
  for(const [k,b,u] of a[4]){if(k==='pendant'){s.fx.push([k,b*m,T]);continue}const v=b*m*(u?upNow&&UP_AT[u]?upNow[u]:UP[u](T,boss):1);if(k in STATS||k==='atkMul'||k==='taken')put(s,{[k]:v});else s.fx.push([k,v,m])}
}
function finish(s,boss){
  if(s.grow)s.grow(s); // passives follow the skill levels on the gear
  if(s.where?.[boss.kind])put(s,s.where[boss.kind]); // guild skills that only work in one kind of fight
  for(const [k,v,m] of s.fx){
    if(k==='plainMain')put(s,{plainMain:v});
    if(k==='fromDef')put(s,{plainMain:v-(s.main-Math.floor(s.main+1e-6))}); // main stat loses its decimals first
    if(k==='mushmom')s.damage+=Math.min(20*m,Math.max(0,s.acc-boss.eva)*v);
    if(k==='pendant')s.taken+=v*pendStacks(m,1+Math.min(CAP.speed,s.speed)/100);
    // Peach Tree Herb Pouch: 20% chance on every attack, for 5 seconds.
    if(k==='peach')s.taken+=v*peachOn(s);
    // Flaming Lava needs a debuff on the boss. Silver Pendant keeps one on for 30 seconds each time, Peach Tree Herb Pouch for 5.
    if(k==='lava'){const up=s.fx.some(x=>x[0]==='pendant')?1:s.fx.some(x=>x[0]==='peach')?peachOn(s):0;if(up)put(s,{final:v*up})}
    if(k==='athena')s.max+=s.speed*v/100;
    if(k==='book')s.critDmg+=s.critRate*v/100; // all of it counts, also above 100%: 231.3% gives 383.1% in game
    if(k==='bottle')put(s,{final:Math.min(10*m,Math.max(0,s.speed-60)/3*v)});
    if(k==='ring'){if(s.critRate<100)s.critRate+=v;else{s.skill+=40*m;s.basic+=6*m*Math.min(10,Math.floor((s.critRate-100)/10+1e-9))}}
  }
  // Hexagon Necklace grows the whole Damage stat, so it goes last.
  for(const [k,v] of s.fx)if(k==='hexDmg')s.damage*=mult(v);
  s.atk=Math.max(0,Math.floor(s.flat+1e-6))*mult(s.atkPct)*mult(s.atkMul); // what the game shows in combat: 461M 912K for the boss set, with Bottle of Emotion 18% and the Heal mastery 8% added together
  return s;
}
// Damage per second for each 100% of skill damage thrown per second.
// Bishop's own skills in a fight, on one target. Everything is per second, with 1 for each 100% of damage thrown.
// One basic attack a second without Attack Speed. A buff takes 0.8 of a basic attack and an attack skill 1.15, both timed in a video.
// opt.skip leaves a skill out, opt.free casts it without losing any time: together they give how long a cast may take before it costs damage.
const KIT_CAST=[.8,1.15],castLen=n=>KIT_CAST[['Angel Ray','Bahamut','Genesis'].includes(n)?1:0]; // timed in the full auto video: 8 buffs in 3.35 seconds, then 3 attack skills in 1.8, at about 1.9 attacks a second
// Average share of T seconds that something is on when every attack has a 15% chance to start it for 10 seconds, starting asleep.
const awake=(T,rate,on=10)=>{const off=1/.15/rate,up=on/(on+off),start=off*up*(1-Math.exp(-T/off));return Math.max(0,up-start/T)};
function bishopKit(s,f,opt={}){
  const lv=f.lv,T=Math.max(1,f.T||60),L=j=>skillLv(j,lv,s),at=(n,j,b,m)=>Math.floor(skillAt(n,b,m,L(j))*10+1e-6)/10,long=mult(s.buffDur||0);
  const cool=c=>Math.max(1,c*(1-Math.min(100,s.cdPct||0)/100)-(s.cdSec||0)),casts=c=>Math.floor((T-1e-9)/c)+1,up=(d,c)=>{const n=casts(c);return ((n-1)*Math.min(d,c)+Math.min(d,c,T-(n-1)*c))/T};
  const used={},use=(name,from,cd)=>{if(lv<from||opt.skip===name||f.off&&f.off.includes(name))return 0;const c=cool(cd);used[name]=casts(c);return c};
  // How much of the time MP is under a limit: it empties evenly until the next potion.
  const spent12=MP_USE.Bishop*mult(Math.min(CAP.speed,s.speed))*MP_POTION,under=p=>s.mp>0?Math.max(0,1-s.mp*(1-p/100)/spent12):0,low=under(MP_LOW[0]),half=under(MP_LOW[1]);
  let atk=0,dmg=0,bossUp=0,fin=1,haste=0,c;
  if(lv>=75){const e=at('',3,15,.003);fin*=1-low*(1-1/mult(e))}
  if(lv>=49)haste-=7*half;
  if(c=use('Nimble Feet',1,60))haste+=15*up(15*long,c);
  if(c=use('Magic Guard',15,lv>=21?21:30))atk+=at('',1,12,.004)*up(15*long,c);
  if(c=use('Heal',38,18))atk+=at('',2,10,.004)*up(10*(1+(lv>=39?.5:0)+(s.buffDur||0)/100),c);
  if(c=use('Bless',40,24))atk+=at('',2,16,.004)*up(15*(1+(lv>=44?.3:0)+(s.buffDur||0)/100),c);
  if(c=use('Holy Fountain',66,30))bossUp+=lv>=68?10*up(40,c):0;
  if(c=use('Holy Magic Shell',69,27))atk+=at('',3,15,.004)*up(22*long,c);
  if(c=use('Advanced Blessing',107,26))fin*=1+(at('',4,7,.004)+(lv>=113?4*(1-half):0))/100*up(20*long,c);
  if(c=use('Infinity',110,30)){const d=Math.min(15*long,c),ramp=(d<10?d/2:10-50/d)*at('',4,1,.004);fin*=1+(at('',4,15,.004)+ramp)/100*up(d,c)}
  if(lv>=90)dmg+=25*up(14*(1+(lv>=98?.5:0)+(s.buffDur||0)/100),28);
  if(lv>=120)fin*=1+5*at('',4,3,.003)/100;
  if(lv>=125)fin*=1+at('',4,5,.003)/100;
  const speed=mult(addCap(Math.min(CAP.speed,s.speed),haste,CAP.speed)),parts={},steps=(L,b)=>1+L.filter(x=>lv>=x[0]).reduce((t,x)=>t+x[1],0)/100;
  // The buffs together, measured against the sheet they start from.
  const buffs=mult(atk)*mult(s.damage+dmg)/mult(s.damage)*fin*mult(s.boss+bossUp)/mult(s.boss);
  const skill=mult(s.skill),each={};
  if(c=use('Angel Ray',103,17))each['Angel Ray']=at('',4,680,.005)*(6*steps([[108,50]])+(lv>=122?6:0));
  if(c=use('Genesis',105,lv>=126?16.1:23))each.Genesis=at('',4,700,.005)*6*steps([[118,50]]);
  if(c=use('Bahamut',115,lv>=138?56:80))each.Bahamut=at('',4,3500,.005)*steps([[130,50]])*Array.from({length:used.Bahamut},(_,k)=>Math.min(BAH_HITS,Math.floor((T-k*c)/4))).reduce((t,x)=>t+x,0)/used.Bahamut;
  for(const n in each)parts[n]=each[n]/100*used[n]/T*skill;
  const all=Object.values(used).reduce((t,v)=>t+v,0),spent=Object.entries(used).reduce((t,[n,v])=>t+(opt.free===n?0:v*castLen(n)),0),basics=Math.max(0,speed*T-spent-(opt.lose||0))/T;
  const name=lv>=100?'Big Bang':'Shining Ray',one=lv>=100?at('',4,290,.004)*steps([[102,10],[106,11],[116,12],[120,13],[128,14],[132,15]])*(lv>=136?6:5):at('',3,80,.004)*steps([[62,10],[66,11],[76,12],[80,13],[88,14],[92,15]])*(lv>=96?6:5),plus=(lv>=100?[111,124]:[71,84]).filter(x=>lv>=x).length*10;
  parts[name]=one/100*basics*mult(s.basic)*mult(s.boss+bossUp+plus)/mult(s.boss+bossUp);
  // Triumph Feather only works while it is awake: 15% on an attack wakes it for 10 seconds, then it has to be woken again. Seen in a recorded fight, where it slept for 11 seconds.
  // Triumph Feather: a chance on every attack, once a second at most on the same target. After that second it waits for the next attack, half an attack away on average.
  const hits=basics+all/T,p=.35+(lv>=78?.1:0);if(hits>0)parts['Triumph Feather']=at('',3,150,.004)*steps([[73,50]])*(lv>=104?3:2)/100*mult(lv>=100?at('Maple Warrior',4,50,.05):0)*skill/(1+(1/p-.5)/hits)*awake(T,hits,10*long);
  // The companion keeps the buffs you have at the moment it is summoned, seen in a video where yours ran out and its hits did not drop. Counted as summoned with every Attack and Final Damage buff on, Infinity halfway up.
  const on=(n,v)=>used[n]?v:0,peak=mult(on('Magic Guard',at('',1,12,.004))+on('Heal',at('',2,10,.004))+on('Bless',at('',2,16,.004))+on('Holy Magic Shell',at('',3,15,.004)))*mult(on('Advanced Blessing',at('',4,7,.004)+(lv>=113?4:0)))*mult(on('Infinity',at('',4,15,.004)+5*at('',4,1,.004)))*mult(s.damage+dmg)/mult(s.damage)*(lv>=120?1+5*at('',4,3,.003)/100:1)*(lv>=125?1+at('',4,5,.003)/100:1)*mult(s.boss+bossUp)/mult(s.boss);
  let total=0;for(const n in parts){parts[n]*=buffs;total+=parts[n]}
  return {total,parts,used,speed,basics,buffs,peak}}
// How many seconds one cast may take before a plain basic attack would have done more.
function kitWorth(s,f){const full=bishopKit(s,f),T=Math.max(1,f.T||60),o={};for(const n in full.used){const a=bishopKit(s,f,{free:n}).total,b=bishopKit(s,f,{skip:n}).total,one=(a-bishopKit(s,f,{free:n,lose:1}).total);if(one>0)o[n]=(a-b)/full.used[n]/one/full.speed}return o}
// Artifacts that raise the Final Damage of the companion itself: Horn Flute while it is out, and Shiny Watch a step every 3 seconds, ten at most.
const mateArt=(s,n)=>s.fx.reduce((t,[k,v])=>k==='mateFin'?t*mult(v):k==='mateUp'?t*mult(v*n):t,1);
// The summoned companion. It fights with a share of your Attack and all your other stats, attacks as often as you do, and every other skill takes it one attack.
// It is out for 30 seconds, again after 90. Returns what it throws, and how much harder you hit because of it, both averaged over the fight.
function mateKit(s,boss,f,k){
  const M=s.mate,K=M&&COMP_KIT[M.name];if(!K)return null;const T=Math.max(1,f.T||60),stay=COMP_OUT[0]*mult(s.compDur||0);
  let out=0,runs=0;for(let t=0;t<T;t+=COMP_OUT[1]){out+=Math.min(stay,T-t);runs++}
  const w=out/runs,share=(d,c)=>{let a=0;for(let t=0;t<w;t+=c)a+=Math.min(d,w-t);return a/w},n=c=>Math.ceil(w/c-1e-9),hits=k.speed*w;
  let casts=0,skill=K.summon[0]*K.summon[1];for(const c of K.casts){const x=n(c.every);casts+=x;if(c.hits)skill+=c.hits[0]*c.hits[1]*x;if(c.dot)skill+=c.dot[0]*w*share(c.dot[1],c.every)}
  skill+=hits*K.proc[0]/100*K.proc[1];
  const auto=K.auto[0]*K.auto[1]*Math.max(0,hits-casts),[g,top]=K.grow,grow=w<=top?g*w/2:g*(top-top*top/2/w),fin=mult(grow)*mateArt(s,Math.min(10,Math.max(0,w/3-1)/2))*COMP_FINAL.reduce((t,[l,v])=>M.lvl>=l?t*mult(v):t,1);
  const d=x=>5000/(boss.def*x*(1-Math.min(100,s.pen)/100)+6000),weak=(1+share(K.area[1],K.area[2])*(mult(s.taken+K.area[0])/mult(s.taken)-1))*(1+share(K.defCut[1],K.defCut[2])*(d(1-K.defCut[0]/100)/d(1)-1));
  const more=weak*mult(s.boss+K.boss)/mult(s.boss);
  return {name:M.name,total:(auto*mult(s.basic)+skill*mult(s.skill))/100*M.rate/100*fin*k.peak*more/T,help:1+out/T*(more-1),out}}
// Everything thrown at the boss: your part and the companion's.
function thrownOf(s,boss,f){const w=f.basicShare/100,k=f.kit?bishopKit(s,f):{speed:mult(Math.min(CAP.speed,s.speed)),buffs:1,peak:1,parts:null,total:(w*mult(s.basic)+(1-w)*mult(s.skill))*mult(Math.min(CAP.speed,s.speed))},m=mateKit(s,boss,f,k);
  // Other classes still count one attack as 1 here and get their skill amount later, so the companion is put on the same scale.
  if(!m)return {...k,mate:null};const c=f.kit?1:1/f.one,parts=k.parts&&{...Object.fromEntries(Object.entries(k.parts).map(([n,v])=>[n,v*m.help])),[m.name+' companion']:m.total};
  return {...k,parts,mate:m,total:k.total*m.help+m.total*c}}
function power(s,boss,f){
  const def=5000/(boss.def*(1-Math.min(100,s.pen)/100)+6000), cr=Math.max(0,Math.min(100,s.critRate))/100, w=f.basicShare/100;
  const hit=1-Math.min(.7,Math.max(0,boss.eva-s.acc)*.007);
  const thrown=thrownOf(s,boss,f).total;
  return s.atk*def*mult(s.taken)*mult(s.damage)*mult(s.amp)*mult(s.boss)*thrown*mult(s.statProp)
    *(1+cr*s.critDmg/100)*((Math.min(s.min,s.max)+s.max)/200)*(1+f.stun/100*s.status/100)*mult(s.final)*hit;
}
// Its share of your Attack. Levels that were not read yet use the nearest one that was.
const compRate=l=>COMP_RATE[Object.keys(COMP_RATE).sort((a,b)=>Math.abs(a-l)-Math.abs(b-l))[0]];
const copy=s=>({...s,fx:[...s.fx]});
function build(base,pieces,boss,T,extra){
  const s=copy(base);
  const m=pieces.filter(p=>p?.kind==='comp'&&p.tier===4&&COMP_KIT[p.name]).sort((a,b)=>b.lvl-a.lvl)[0];if(m)s.mate={name:m.name,lvl:+m.lvl||1,rate:compRate(+m.lvl||1)};
  for(const p of pieces)if(p)p.kind==='art'?putArtifact(s,p,boss,T):put(s,p.stats);
  if(extra)put(s,extra);
  // Artifacts that switch on and off: how much harder everything hits at one moment, against the average the sheet has, and against not having them.
  const L=pieces.filter(p=>p?.kind==='art'&&ARTIFACTS.find(a=>a[0]===p.name)?.[4].some(e=>UP_AT[e[2]]));
  if(L.length&&!upNow){const memo={},us=[...new Set(L.flatMap(p=>ARTIFACTS.find(a=>a[0]===p.name)[4].map(e=>e[2]).filter(u=>UP_AT[u])))],at=(v,f)=>memo[v.join()]??=(upNow=Object.fromEntries(us.map((u,i)=>[u,v[i]])),(()=>{try{return power(build(base,pieces,boss,T,extra),boss,f)}finally{upNow=null}})());
    let avg=0;s.timed={name:L.length>1?'Timed artifacts':L[0].name,at:(x,out,f)=>{avg||=power(done,boss,f);const now=at(us.map(u=>UP_AT[u](x,boss,out)),f);return [now/avg,now/at(us.map(()=>0),f)]}}}
  const done=finish(s,boss);return done;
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
