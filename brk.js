// A chapter breakthrough stage. The fight is the same one sim.js plays. This puts its attacks on groups of monsters that walk to the gate, and on the boss that follows them.
// Whoever is closest to the gate is hit first. Every attack hits as many as its skill can, so the boss only gets hit when there is room left.
// o: {boss: second the boss shows up, reach: seconds before something that shows up can be hit, lag: first skill after the clock starts, walk: seconds to the gate by name}
const BRK_HITS={'Big Bang':6,'Angel Ray':1,Genesis:10,Bahamut:3,'Triumph Feather':7};
const breakUnits=(st,o)=>{const L=[];for(const [t,k,n] of st.waves){const m=st.mobs[k];for(let i=0;i<n;i++)L.push({n:m[0],hp:m[1]*1e15,full:m[1]*1e15,t,at:t+o.walk[m[0]]})}
  L.push({n:st.boss,hp:st.hp*1e15,full:st.hp*1e15,t:o.boss,at:o.boss+o.walk[st.boss],boss:1});return L};
function breakRun(s,b,f,plan,st,o,T){
  const r=fightSim(s,{...b,hp:Infinity},f,plan,T,true),U=breakUnits(st,o),B=U.at(-1),L=skillLv(3,f.lv,s),sym=f.lv>=72?Math.floor(skillAt('Holy Symbol',15,.003,L)*10+1e-6)/10:0,up=14*(1+(f.lv>=98?.5:0)+(s.buffDur||0)/100),bottle=s.fx.find(x=>x[0]==='sealed')?.[1]||0;
  let kills=0,won=null,sec=0;const bossLine=[],mobLine=[],note=t=>{while(sec<=t){bossLine.push(B.hp/B.full);mobLine.push(U.filter(u=>!u.boss&&u.t<=sec&&u.hp>0).length);sec++}};
  for(const [t0,name,v,,Bm,weak,own] of r.log){const t=t0+o.lag;note(t);
    const n=own?own[1]:(BRK_HITS[name]||1)+(name==='Big Bang'||name==='Shining Ray'?+s.targets||0:0),hit=U.filter(u=>u.hp>0&&u.t+o.reach<=t).sort((x,y)=>x.at-y.at).slice(0,n),k=Math.min(30,kills);
    for(const u of hit){u.hp-=u.boss?v*mult(Bm+2*bottle*k)/mult(Bm):v/mult(Bm)*weak*(own?own[0]:1)*mult(s.normal+(t0%28<up?sym:0)+bottle*k);if(u.hp<=0){u.end=t;if(!u.boss)kills++}}
    if(U.every(u=>u.hp<=0)){won=t;break}}
  const life={};for(const u of U)life[u.n]=Math.max(life[u.n]||0,(u.end??T)-u.t);
  // You lose when anything reaches the gate (Kelly, Jan 1).
  const late=U.filter(u=>(u.end??Infinity)>u.at).sort((x,y)=>x.at-y.at)[0]||null;
  return {won,late,life,left:Math.max(0,B.hp/B.full),bossLine,mobLine,units:U,spans:r.spans}}
