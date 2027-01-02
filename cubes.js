// Cubing odds. Pure counting, no game values in here: app.js gives it the chance of every roll and what each is worth.
// A rank is {up, sure, at, rolls}: chance to rank up, cubes until pity, pity now, and rolls as [damage against your lines now, chance], 1.02 is 2% more.
// A cube that ranks the slot up rolls its lines at the new rank. Pity starts at 0 there.
function cubeWalk(ranks,need,stop){const F=ranks.map(r=>r.rolls.reduce((a,x)=>a+(x[0]>need?x[1]:0),0)),last=ranks.length-1;let st=ranks.map(()=>new Map()),top=0;if(last===0)top=1;else st[0].set(ranks[0].at||0,1);
  const left=[1];for(let n=1;n<=stop;n++){const nx=ranks.map(()=>new Map());let t=top*(1-F[last]),sum=0;
    for(let r=0;r<last;r++)for(const [c,a] of st[r]){const u=c+1>=ranks[r].sure?1:ranks[r].up,go=a*u*(1-F[r+1]),stay=a*(1-u)*(1-F[r]);if(go){if(r+1===last)t+=go;else nx[r+1].set(0,(nx[r+1].get(0)||0)+go)}if(stay)nx[r].set(c+1,(nx[r].get(c+1)||0)+stay)}
    st=nx;top=t;for(const m of st)for(const a of m.values())sum+=a;left.push(sum+top);if(!sum&&stop>1e5)break}
  return {left,top,chance:F[0],end:F[last]}}
// Cubes until a roll is better than need: the chance of the next cube, the average, and how many give a 50% and a 90% chance. Infinity when it cannot happen.
function cubeNeed(ranks,need){const w=cubeWalk(ranks,need,1e6),n=w.left.length-1,rest=w.left[n],q=1-w.end,next=1-w.left[1];
  const avg=rest>1e-15?w.end?w.left.slice(0,n).reduce((a,b)=>a+b,0)+rest/w.end:Infinity:w.left.reduce((a,b)=>a+b,0);
  const at=x=>{const i=w.left.findIndex(v=>v<=1-x+1e-12);return i>=0?i:w.end?n+Math.ceil(Math.log((1-x)/rest)/Math.log(q)-1e-9):Infinity};
  return {next,avg,half:at(.5),most:at(.9)}}
// Average damage gained in % after n cubes when you keep the best roll.
function cubeGain(ranks,n){const best=Math.max(1,...ranks.flatMap(r=>r.rolls.map(x=>x[0])))-1,N=120;if(!best)return 0;let g=0;for(let i=0;i<N;i++){const a=(i/N)**2*best,b=((i+1)/N)**2*best,w=cubeWalk(ranks,1+(a+b)/2,n).left;g+=(1-w[Math.min(n,w.length-1)])*(b-a)}return g*100}
