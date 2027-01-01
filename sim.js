// A fight, one attack at a time. The same rules as the damage number in engine.js, but with every buff at the moment it is on.
// Chances are averaged, so the same plan always gives the same answer. With f.rnd (a dice) everything is rolled instead: every strike, crit, proc and stack.
// A plan says for every skill: auto, hold it until a second, or off.
// [name, from level, seconds it lasts, attack skill]. Cooldowns are the ones on the Math page.
// In the order of Kelly's skill bar: the game goes through it slot by slot and casts what is ready, seen on Dec 31.
const SIM_SKILLS=[['Holy Fountain',66,40],['Infinity',110,15],['Nimble Feet',1,15],['Advanced Blessing',107,20],['Bless',40,15],['Holy Magic Shell',69,22],['Heal',38,10],['Magic Guard',15,15],['Angel Ray',103,0,1],['Bahamut',115,30,1],['Genesis',105,0,1]];
// A dice that gives the same rolls for the same seed.
const dice=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const simCd=(n,lv)=>{const a=SKILL_ACT.find(x=>x[0]===n);return a[3]&&lv>=a[4]?a[3]:a[2]};
const simList=lv=>SIM_SKILLS.filter(x=>lv>=x[1]).map(x=>x[0]);
// How many stacks are left on average, by the number of attacks in the last 5 seconds.
const PEND_BY=[];
function fightSim(s,boss,f,plan={},T=60,detail=true){
  const lv=f.lv,L=j=>skillLv(j,lv,s),at=(n,j,b,m)=>Math.floor(skillAt(n,b,m,L(j))*10+1e-6)/10,long=mult(s.buffDur||0),steps=L=>1+L.filter(x=>lv>=x[0]).reduce((t,x)=>t+x[1],0)/100;
  const S=SIM_SKILLS.filter(x=>lv>=x[1]&&plan[x[0]]?.mode!=='off').map(([n,,d,hit])=>({n,hit,cd:Math.max(1,simCd(n,lv)*(1-Math.min(100,s.cdPct||0)/100)-(s.cdSec||0)),
    dur:n==='Heal'?d*(1+(lv>=39?.5:0)+(s.buffDur||0)/100):n==='Holy Fountain'||n==='Bahamut'?d:n==='Bless'?d*(1+(lv>=44?.3:0)+(s.buffDur||0)/100):d*long,next:plan[n]?.mode==='hold'?+plan[n].at||0:0,end:-1,from:-1}));
  const by=Object.fromEntries(S.map(x=>[x.n,x])),on=(n,t)=>by[n]&&t<by[n].end;
  const pend=s.fx.find(x=>x[0]==='pendant'),ring=s.fx.find(x=>x[0]==='ring'),rate0=mult(Math.min(CAP.speed,s.speed));
  const taken0=s.taken-(pend?pend[1]*pendStacks(pend[2],rate0):0),ringOn=ring&&s.critRate>=100,ringSkill=ringOn?40*ring[2]:0,ringBasic=ringOn?6*ring[2]*Math.min(10,Math.floor((s.critRate-100)/10+1e-9)):0;
  const bottle=s.fx.find(x=>x[0]==='bottle'),bottleAt=v=>Math.min(10*bottle[2],Math.max(0,Math.min(CAP.speed,v)-60)/3*bottle[1]),speedAt=(x,full)=>addCap(Math.min(CAP.speed,s.speed),(on('Nimble Feet',x)?15:0)-(lv>=49&&!full?7:0),CAP.speed);
  const V={mg:at('',1,12,.004),heal:at('',2,10,.004),bless:at('',2,16,.004),shell:at('',3,15,.004),adv:at('',4,7,.004),inf:at('',4,15,.004),more:at('',4,1,.004),amp:lv>=75?at('',3,15,.003):0};
  const cr=Math.max(0,Math.min(100,s.critRate))/100,hit=1-Math.min(.7,Math.max(0,boss.eva-s.acc)*.007),K=f.k||1;
  const unit=K*s.atk*mult(s.amp)*mult(s.statProp)*(1+cr*s.critDmg/100)*((Math.min(s.min,s.max)+s.max)/200)*mult(s.final)*hit/100;
  // One strike: does it land, does it crit, and where between Min and Max Damage. Divided by the average that is already in unit.
  const rnd=f.rnd,lowD=Math.min(s.min,s.max),meanD=(1+cr*s.critDmg/100)*(lowD+s.max)/2*hit,strike=()=>rnd()>=hit?0:(rnd()<cr?1+s.critDmg/100:1)*(lowD+(s.max-lowD)*rnd())/meanD;let fAt=0;
  const def=cut=>5000/(boss.def*(1-cut/100)*(1-Math.min(100,s.pen)/100)+6000);
  let t=0,mp=s.mp||0,potion=0,total=0,kill=null,asleep=1,woken=[],n=0;const M=s.mate&&plan.Companion?.mode!=='off'&&COMP_KIT[s.mate.name],mate=M?{next:Math.max(COMP_READY,plan.Companion?.mode==='hold'?+plan.Companion.at||0:0),end:-1}:null;
  const drinkAt=f.potion?.at??POTION_AT,drinks=[],parts={},line=detail?Array(Math.ceil(T)).fill(0):null,casts={},spans={},low=[],mpLine=[];
  // give: how much of each damage would be gone without one buff. hits: every hit of the skills you time, with the buffs behind it.
  let hint=null; // for the companion: how much of the hit a normal mob takes, and how many targets it hits
  const give={},hits=[],log=[],states=[],credit=(name,v,x,e,B,aura,each)=>{log.push([x,name,v,each,B,mobFoe(x)/foe(x),hint]);const put=(n,k)=>{if(k>1)(give[n]=give[n]||{})[name]=(give[n][name]||0)+v*(1-1/k)};for(const [n,k] of e.by)put(n,k||mult(B)/mult(B-10));if(aura>1)put('Companion',aura);if(['Bahamut','Angel Ray','Genesis'].includes(name))hits.push({n:name,t:x,v,by:e.by})};
  const add=(name,v,x=t,e,B,aura,k=1)=>{if(kill!=null)return;if(x>=T)return;let each;if(rnd){each=Array.from({length:k},()=>v/k*strike());v=each.reduce((a,b)=>a+b,0)}if(detail&&e)credit(name,v,x,e,B,aura,each);total+=v;parts[name]=(parts[name]||0)+v;if(line)line[Math.floor(x)]+=v;if(total>=boss.hp)kill=x};
  // What your buffs do at time x. taken and Defense sit on the boss, so the companion gets those live too.
  const self=x=>{const full=!s.mp||mp>=s.mp*MP_LOW[1]/100,ampOn=!s.mp||mp>=s.mp*MP_LOW[0]/100;let a=0,fi=ampOn?1:1/mult(V.amp);
    if(on('Magic Guard',x))a+=V.mg;if(on('Heal',x))a+=V.heal;if(on('Bless',x))a+=V.bless;if(on('Holy Magic Shell',x))a+=V.shell;
    if(on('Advanced Blessing',x))fi*=mult(V.adv+(lv>=113&&full?4:0));if(on('Infinity',x))fi*=mult(V.inf+V.more*Math.min(10,Math.floor(x-by.Infinity.from)));
    if(lv>=120)fi*=1+5*at('',4,3,.003)/100;if(lv>=125)fi*=1+at('',4,5,.003)/100;
    const sym=lv>=90&&x%28<14*(1+(lv>=98?.5:0)+(s.buffDur||0)/100)?25:0,r=x>=5,bot=bottle?mult(bottleAt(speedAt(x,full)))/mult(bottleAt(s.speed)):1; // Bottle of Emotion follows your Attack Speed of that moment
    const got=[];if(detail){const A=mult(a),atk=(n,v)=>on(n,x)&&got.push([n,A/mult(a-v),v,'Attack']),fd=(n,v,y)=>y&&got.push([n,mult(v),v,'Final Damage']);
      fd('Infinity',by.Infinity?V.inf+V.more*Math.min(10,Math.floor(x-by.Infinity.from)):0,on('Infinity',x));fd('Advanced Blessing',V.adv+(lv>=113&&full?4:0),on('Advanced Blessing',x));atk('Holy Magic Shell',V.shell);atk('Bless',V.bless);atk('Magic Guard',V.mg);atk('Heal',V.heal);
      if(lv>=68&&by['Holy Fountain']&&on('Holy Fountain',x))got.push(['Holy Fountain',0,10,'Boss Damage']);if(sym)got.push(['Holy Symbol',mult(s.damage+sym)/mult(s.damage),sym,'Damage']);if(V.amp&&s.mp)fd('Element Amplification',V.amp,ampOn)}
    const art=s.timed?s.timed.at(x,!!mate&&x<mate.end,f):[1,1];if(detail&&art[1]>1.0001)got.push([s.timed.name,art[1],(art[1]-1)*100,'All damage']);
    return {by:got,m:art[0]*mult(a)*fi*bot*mult(s.damage+sym),boss:s.boss+(lv>=68&&by['Holy Fountain']&&by['Holy Fountain'].from>=0&&on('Holy Fountain',x)?10:0),basic:s.basic-(r?0:ringBasic),skill:s.skill-(r?0:ringSkill),full}};
  const foe=x=>{const st=pend?stacks(x)*pend[1]:0;return mult(taken0+st+(mate&&x<mate.area?M.area[0]:0))*def(mate&&x<mate.cut?M.defCut[0]:0)};
  // The same on a normal mob: the companion's area is half as strong there, and the Defense cut is only for bosses.
  const KA=M&&COMP_MOBS[s.mate.name],mobFoe=x=>mult(taken0+(pend?stacks(x)*pend[1]:0)+(mate&&x<mate.area?KA.area:0))*def(0);
  // Silver Pendant: every attack can add a stack, and every stack lasts 5 seconds on its own. Averaged: how many are left from the attacks of the last 5 seconds.
  const pins=[],swings=[];const stacks=x=>{if(!pend)return 0;let n=0;for(let i=swings.length-1;i>=0&&swings[i]+PEND_TIME>x;i--)if(swings[i]<x||rnd)n++;return rnd?Math.min(PEND_MAX,n):PEND_BY[n]??=pendFrom(n)};
  const proc=()=>{if(rnd){if(pend&&rnd()<PEND_P){swings.push(t);pins.push(t)}if(asleep&&rnd()<.15){asleep=0;woken.push([t,1])}return}
    if(pend)swings.push(t);const w=asleep*.15;asleep-=w;woken.push([t,w,1])};
  const bang=lv>=100?at('',4,290,.004)*steps([[102,10],[106,11],[116,12],[120,13],[128,14],[132,15]])*(lv>=136?6:5):at('',3,80,.004)*steps([[62,10],[66,11],[76,12],[80,13],[88,14],[92,15]])*(lv>=96?6:5),bangBoss=(lv>=100?[111,124]:[71,84]).filter(x=>lv>=x).length*10,bangName=lv>=100?'Big Bang':'Shining Ray';
  const feather=lv>=63?at('',3,150,.004)*steps([[73,50]])*(lv>=104?3:2)*mult(lv>=100?at('Maple Warrior',4,50,.05):0):0,fp=.35+(lv>=78?.1:0);
  const angel=at('',4,680,.005)*(6*steps([[108,50]])+(lv>=122?6:0)),gen=at('',4,700,.005)*6*steps([[118,50]]),bah=at('',4,3500,.005)*steps([[130,50]]);
  // What the companion puts on the boss, and when. Only for showing it, the damage uses m.cut and m.area.
  const snaps=[],debs={},deb=(n,a,b)=>{if(detail)(debs[n]??=[]).push([a,b])};
  // Everything the companion does between two of your attacks.
  const mateTo=x=>{if(!mate||mate.end<0)return;while(mate.t<x&&mate.t<mate.end&&mate.t<T){const m=mate,z=m.t,c=m.casts.find(c=>c.next<=z),grow=mult(M.grow[0]*Math.min(M.grow[1],Math.floor(z-m.from)))*m.fin*mateArt(s,Math.min(10,Math.floor((z-m.from)/3))),q=unit*m.snap.m*mult(m.snap.boss)*s.mate.rate/100*grow*foe(z);
      while(m.dot<=z&&m.dot<m.dotEnd){hint=KA.dot;add(m.name,q*M.casts[0].dot[0]*mult(m.snap.skill),z,m.snap,m.snap.boss);m.dot++}
      if(c){c.next=z+c.every;hint=KA.casts[m.casts.indexOf(c)];if(c.hits)add(m.name,q*c.hits[0]*c.hits[1]*mult(m.snap.skill),z,m.snap,m.snap.boss,0,c.hits[1]);if(c.dot){m.dot=z+1;m.dotEnd=z+1+c.dot[1];m.cut=z+M.defCut[1];deb('cut',z,m.cut);deb('dot',z+1,m.dotEnd)}if(!c.hits){m.area=z+M.area[1];deb('area',z,m.area)}}
      else{hint=KA.auto;add(m.name,q*M.auto[0]*M.auto[1]*mult(m.snap.basic),z,m.snap,m.snap.boss,0,M.auto[1])}
      hint=KA.proc;if((!c||c.hits)&&(!rnd||rnd()*100<M.proc[0]))add(m.name,q*(rnd?1:M.proc[0]/100)*M.proc[1]*mult(m.snap.skill),z,m.snap,m.snap.boss);m.t+=1/m.speed;hint=null}};
  const bare=()=>mult(taken0+(pend?stacks(t)*pend[1]:0))*def(0);let guard=0;while(t<T&&kill==null&&guard++<5000){
    if(s.mp&&t>=potion&&mp<=s.mp*drinkAt/100){mp=Math.min(s.mp,mp+(f.potStage?mpPotion(f.potStage,f.potLvl):s.mp));potion=t+MP_POTION;if(detail)drinks.push(t)}
    if(mate&&t>=mate.next&&t>mate.end){const e=self(t);Object.assign(mate,{name:s.mate.name+' companion',from:t,t:t+1,end:t+COMP_OUT[0]*mult(s.compDur||0),next:t+COMP_OUT[1],snap:e,speed:mult(addCap(Math.min(CAP.speed,s.speed),(on('Nimble Feet',t)?15:0)-(e.full?0:7),CAP.speed)),fin:COMP_FINAL.reduce((q,[l,v])=>s.mate.lvl>=l?q*mult(v):q,1),casts:M.casts.map(c=>({...c,next:t+1})),dot:Infinity,dotEnd:-1,cut:-1,area:-1});
      (casts.Companion=casts.Companion||[]).push(t);(spans.Companion=spans.Companion||[]).push([t,Math.min(T,mate.end)]);const q=unit*e.m*mult(e.boss)*s.mate.rate/100*mate.fin*mateArt(s,0)*foe(t);snaps.push({n:'Companion',t,by:e.by});hint=KA.summon;add(mate.name,q*M.summon[0]*M.summon[1]*mult(e.skill),t+.6,e,e.boss,0,M.summon[1]);hint=null}
    const e=self(t),out=mate&&t<mate.end,u=unit*e.m*foe(t),B=e.boss+(out?M.boss:0),sp=mult(addCap(Math.min(CAP.speed,s.speed),(on('Nimble Feet',t)?15:0)-(lv>=49&&!e.full?7:0),CAP.speed)),dt=1/sp,aura=q=>detail&&out?foe(t)/bare()*mult(q)/mult(q-M.boss):1;
    woken=woken.filter(w=>{if(w[0]+10*long<=t){asleep+=w[1];return false}return true});
    const c=S.find(x=>x.next<=t);let struck=true;
    if(c){c.next=t+c.cd;c.from=t;c.end=t+c.dur;(casts[c.n]=casts[c.n]||[]).push(t);if(c.dur&&!(spans[c.n]?.length&&spans[c.n].at(-1)[1]>=t&&(spans[c.n].at(-1)[1]=Math.min(T,c.end))))(spans[c.n]=spans[c.n]||[]).push([t,Math.min(T,c.end)]);
      if(c.n==='Angel Ray')add(c.n,u*mult(B)*angel*mult(e.skill),t,e,B,aura(B),6);else if(c.n==='Genesis')add(c.n,u*mult(B)*gen*mult(e.skill),t,e,B,aura(B),6);else struck=false;if(c.n==='Bahamut')c.tick=t+4}
    else add(bangName,u*mult(B+bangBoss)*bang*mult(e.basic),t,e,B+bangBoss,aura(B+bangBoss),lv>=136||lv<100&&lv>=96?6:5);
    if(struck&&rnd){if(!asleep&&t>=fAt-1e-9&&rnd()<fp){add('Triumph Feather',u*mult(B)*feather*mult(e.skill),t,e,B,aura(B),lv>=104?3:2);fAt=t+1}if(s.mp)mp=Math.min(s.mp,Math.max(0,mp+(rnd()<.5?1:-1)*.0075*s.mp));proc()}
    else if(struck){// The exact average of the rule above: for every moment it could have woken up, how likely it is free to throw a feather again.
      let w=0;for(const g of woken){g[3]=(g[3]||[]).filter(z=>z[0]<=t+1e-9?(g[2]+=z[1],false):true);const q=(g[2]??=1)*fp;g[2]-=q;g[3].push([t+1,q]);w+=g[1]*q}
      if(w)add('Triumph Feather',u*mult(B)*feather*mult(e.skill)*w,t,e,B,aura(B));proc()}
    // Bahamut hits with the buffs you have at that moment. It does not keep the ones from its cast, unlike the companion.
    const b=by.Bahamut;if(b&&b.tick&&b.tick<=t&&b.tick<=b.from+4*BAH_HITS+.01){add('Bahamut',u*mult(B)*bah*mult(e.skill),t,e,B,aura(B));b.tick+=4}
    if(detail)states.push([t,[...e.by,...(pend?[['Silver Pendant',1,0,'',`${stacks(t).toFixed(1)} stacks`]]:[]),...(ringOn&&t>=5?[['Ring of Cycles',1,0,'','On']]:[]),...(rnd&&!asleep?[['Triumph Feather',1,0,'','Awake']]:[])],{stacks:stacks(t),all:foe(t)/def(0)}]);
    if(detail)for(const n of ['Holy Symbol','Element Amplification',s.timed?.name])if(e.by.some(x=>x[0]===n)){const L=spans[n]=spans[n]||[],l=L.at(-1);l&&t-l[1]<.01?l[1]=t+dt:L.push([t,t+dt])}
    if(detail){if(!e.full||mp<s.mp*MP_LOW[0]/100){if(s.mp&&mp<s.mp*MP_LOW[0]/100){const l=low.at(-1);l&&t-l[1]<1.2?l[1]=t+dt:low.push([t,t+dt])}}mpLine.push([t,s.mp?mp/s.mp:1])}
    const used=dt*(c?castLen(c.n):1);mp=Math.max(0,mp-MP_USE.Bishop+(s.mpRec||0)*used);t+=used;mateTo(t);n++}
  return {total,kill,parts,line,casts,spans,low,mpLine,drinks,give,hits,snaps,debs,pins,pend:pend?pend[1]:0,taken0,kit:M||null,log:log.sort((a,b)=>a[0]-b[0]),states,times:Object.fromEntries(S.map(x=>[x.n,[x.cd,x.dur]])),left:Math.max(0,1-total/boss.hp)}}
// The MP setting that gives the most damage with a plan, trying every 5%. The lowest of the ones that are as good as it gets.
function bestPotion(s,boss,f,plan,T){const L=[];for(let a=10;a<=90;a+=5){const r=fightSim(s,{...boss,hp:Infinity},{...f,potion:{...f.potion,at:a}},plan,T,false);L.push([a,r.total])}const top=Math.max(...L.map(x=>x[1]));return {best:L.find(x=>x[1]>=top*.999)[0],list:L}}
// The best plan it can find: one skill at a time, every second it could start, until nothing gets better.
function bestPlan(s,boss,f,T,start,fixed=[]){
  const names=[...simList(f.lv),...(s.mate?['Companion']:[])].filter(n=>!fixed.includes(n)),score=p=>{const r=fightSim(s,boss,f,p,T,false);return r.kill!=null?1e6-r.kill*1e3+0:r.total/boss.hp};
  const go=p0=>{let p={...p0},best=score(p),more=true,k=0;while(more&&k++<6){more=false;for(const n of names){let pick=null;const tries=[{mode:'auto'},{mode:'off'}];for(let a=2;a<T-1;a+=a<20?1:2)tries.push({mode:'hold',at:a});for(const o of tries){if(n==='Companion'&&o.mode==='off')continue;const v=score({...p,[n]:o});if(v>best*(1+2e-4)||(best<0&&v>best)){best=v;pick=o}}if(pick){p={...p,[n]:pick};more=true}}}return [best,p]};
  const all=[go(start||{})];if(s.mate)for(const a of [12,20,Math.max(8,T-32)])all.push(go({...Object.fromEntries(['Angel Ray','Bahamut','Genesis'].map(n=>[n,{mode:'hold',at:a}])),Companion:{mode:'hold',at:a}}));
  // Keep it simple: anything that hardly matters goes back to auto, and things that can happen together do.
  let [best,p]=all.sort((a,b)=>b[0]-a[0])[0];const near=v=>best>1e5?best-v<350:v>best*.9965,top=best;let give=0;
  for(const n of names){if(!p[n]||p[n].mode==='auto')continue;const q={...p,[n]:{mode:'auto'}},v=score(q);if(near(v)&&(best>1e5?top-v<1000:v>top*.99))p=q,best=Math.min(best,v)}
  for(const n of names){if(p[n]?.mode!=='hold')continue;for(const m of names){if(m===n||p[m]?.mode!=='hold'||p[m].at===p[n].at||Math.abs(p[m].at-p[n].at)>3)continue;const q={...p,[n]:{mode:'hold',at:p[m].at}},v=score(q);if(near(v)&&(best>1e5?top-v<1000:v>top*.99)){p=q;best=Math.min(best,v);break}}}
  for(const n of names){if(!p[n]||p[n].mode==='auto')continue;const q={...p,[n]:{mode:'auto'}},v=score(q);if(near(v)&&(best>1e5?top-v<1000:v>top*.99))p=q,best=Math.min(best,v)}
  return p}
