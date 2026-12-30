{
const KEY='boss-check-v1', $=i=>document.getElementById(i);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const UNITS=[[1e21,'Sx'],[1e18,'Qi'],[1e15,'Qa'],[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']];
const big=n=>{if(!isFinite(n))return '0';for(const [v,u] of UNITS)if(n>=v)return (n/v).toFixed(n/v>=100?0:n/v>=10?1:2)+u;return Math.round(n).toLocaleString('en-US')};
const parse=t=>{const m=String(t).replace(/[,\s%]/g,'').match(/^(-?[\d.]+)(sx|qi|qa|q|t|b|m|k)?$/i);if(!m)return 0;const u={k:1e3,m:1e6,b:1e9,t:1e12,q:1e15,qa:1e15,qi:1e18,sx:1e21}[(m[2]||'').toLowerCase()]||1;return (+m[1]||0)*u};
const r1=n=>Math.round(n*10)/10, pct=n=>(n>=0?'+':'')+(Math.abs(n)>=1000?Math.round(n).toLocaleString('en-US'):n.toFixed(1))+'%', delta=n=>`<span class="${n>.05?'up':n<-.05?'dn':''}">${pct(n)}</span>`;
let uid=1;const it=(kind,slot,name,stats,on,x={})=>({id:'s'+uid++,kind,slot,name,stats,on:!!on,...x});
const SAMPLE=()=>({sample:true,cls:'Night Lord',lv:92,boss:'c14',k:0,kNote:'',
  ch:{atk:182000,atkPct:620,main:4200,sub:600,statProp:43.5,damage:165,amp:0,boss:88,basic:35,skill:42,final:38,status:12,critRate:71,critDmg:118,min:92,max:148,pen:31,speed:46,acc:121},
  fight:{T:60,basicShare:50,stun:0,artSlots:3,compSlots:7},lock:[],presets:[],build:null,
  items:[it('gear','Hat','Worn hat',{boss:8,main:120},1),it('gear','Hat','Crit hat',{critRate:11}),it('gear','Gloves','Worn gloves',{critDmg:14},1),it('gear','Gloves','Heavy gloves',{damage:22}),
  it('gear','Shoulder','Worn shoulder',{pen:6},1),it('gear','Shoulder','Boss shoulder',{boss:16}),it('gear','Cape','Worn cape',{final:4},1),
  it('weapon','Weapon','Unique T3',{atkPct:weaponAtk('Unique',3,80)},1,{r:'Unique',t:3,lvl:80}),
  it('comp','Companion','Night Lord',{boss:12},1,{tier:2,lvl:10}),it('comp','Companion','Fire/Poison Mage',{critRate:7},1,{tier:2,lvl:8}),it('comp','Companion','Hero',{max:15},0,{tier:3,lvl:3}),
  it('art','Artifact','The Contract of Darkness',{},1,{lvl:3}),it('art','Artifact','Hexagon Necklace',{},1,{lvl:1}),it('art','Artifact','Rainbow-colored Snail Shell',{},1,{lvl:2}),it('art','Artifact','Star Rock',{},0,{lvl:0})]});
const BLANK=()=>({...SAMPLE(),sample:false,cls:'',lv:'',ch:{min:65,max:100,critDmg:30},items:[],boss:'c1'});
let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch{}
S=valid(S)?S:SAMPLE();
function valid(o){return !!(o&&o.ch&&o.fight&&Array.isArray(o.items)&&Array.isArray(o.presets)&&Array.isArray(o.lock))}
const MODES={char:'Character',item:'Equipment',comp:'Companion',art:'Artifacts'};
let scan={mode:'char',rows:[],arts:[],name:'',slot:'',msg:'',busy:false,seen:false},cap=null,timer=0;
let form={},filter={gear:'All',art:'All',skill:SKILLS[S.cls]?S.cls:'Hero',set:'chapter'},trial={},last=null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// ---- calculations on the current state
const K0=14.5; // default: a 4th job basic attack, 290% x 5, once per second
const boss=()=>BOSSES.find(b=>b.id===S.boss)||BOSSES[0], T=()=>Math.max(1,+S.fight.T||60), K=()=>S.k||K0;
const worn=()=>S.items.filter(p=>p.on), byId=ids=>ids.map(i=>S.items.find(p=>p.id===i)).filter(Boolean);
const chosen=()=>S.build?byId(S.build):worn();
const base=()=>strip(S.ch,worn());
const dps=(pieces=chosen(),extra,b=boss(),bs=base())=>K()*power(build(bs,pieces,b,T(),extra),b,S.fight);
const slotsOf=p=>p.kind==='comp'?+S.fight.compSlots:p.kind==='art'?+S.fight.artSlots:1;
const same=(a,b)=>a.kind===b.kind&&a.slot===b.slot;
function swapGain(p){const w=worn(),now=dps(w);if(!now)return 0;
  if(p.on)return (now/dps(w.filter(x=>x!==p))-1)*100;
  const pool=w.filter(x=>same(x,p));if(pool.length<slotsOf(p))return (dps([...w,p])/now-1)*100;
  return (Math.max(...pool.map(o=>dps([...w.filter(x=>x!==o),p])))/now-1)*100}
function weights(){const p=chosen(),now=dps(p);return Object.keys(STATS).filter(k=>STATS[k][2]).map(k=>[k,now?(dps(p,{[k]:STATS[k][2]})/now-1)*100:0]).sort((a,b)=>b[1]-a[1])}
function needed(){const p=chosen(),need=boss().hp/T();if(dps(p)>=need)return [];
  return weights().map(([k])=>{let lo=0,hi=CAP[k]||(k==='critRate'?100:k==='main'||k==='sub'?1e6:5000);if(k==='atkPct')hi=50000;if(dps(p,{[k]:hi})<need)return [k,null];for(let i=0;i<50;i++){const m=(lo+hi)/2;dps(p,{[k]:m})>=need?hi=m:lo=m}return [k,hi]}).filter(x=>x[1]!=null).sort((a,b)=>a[1]/STATS[a[0]][2]-b[1]/STATS[b[0]][2])}

// ---- shared pieces of markup
const opt=(v,l,c)=>`<option value="${esc(v)}"${String(v)===String(c)?' selected':''}>${esc(l)}</option>`;
const statOpts=c=>opt('','No stat',c)+Object.entries(STATS).map(([k,s])=>opt(k,k==='atkPct'?'Attack %':s[0],c)).join('');
const field=(id,l,v,attr='')=>`<label class="f" for="${id}">${l}<input id="${id}" value="${esc(v)}" ${attr||'inputmode="decimal"'}></label>`;
const sel=(id,l,o)=>`<label class="f" for="${id}">${l}<select id="${id}">${o}</select></label>`;
const statText=p=>p.kind==='art'?esc((ARTIFACTS.find(a=>a[0]===p.name)||[])[3]||''):Object.entries(p.stats).filter(x=>STATS[x[0]]).map(([k,v])=>`${k==='atkPct'?'Attack':STATS[k][0]} +${(+v).toLocaleString('en-US')}${STATS[k][1]}`).join('<br>')||'No boss damage stats';
const sub=p=>p.kind==='weapon'?`Level ${esc(p.lvl)}`:p.kind==='comp'?`${COMP_TIERS[p.tier]||''}, level ${esc(p.lvl)}`:p.kind==='art'?`Awakening ${esc(p.lvl)}`:esc(p.slot);
const card=p=>`<article class="card ${p.on?'on':''}"><h3>${esc(p.name)}</h3><small>${sub(p)}</small><div>${statText(p)}</div><div class="end"><span>${delta(swapGain(p))} <small>${p.on?'from wearing it':'if swapped in'}</small></span></div><div class="row"><button class="m" data-a="wear" data-id="${esc(p.id)}" aria-pressed="${p.on}">${p.on?'Worn':'Not worn'}</button><button class="m" data-a="del" data-id="${esc(p.id)}">Delete</button></div></article>`;
const list=(ps,empty)=>ps.length?`<div class="cards">${ps.map(card).join('')}</div>`:`<div class="panel"><p>${empty}</p></div>`;
const bossSel=id=>sel(id,'Boss',`<optgroup label="Chapter bosses">${BOSSES.filter(b=>b.kind==='chapter').map(b=>opt(b.id,b.group.slice(8)+'. '+b.name,S.boss)).join('')}</optgroup><optgroup label="World Boss">${BOSSES.filter(b=>b.kind==='world').map(b=>opt(b.id,b.name.replace('World Boss s','S'),S.boss)).join('')}</optgroup>`);

function hero(){const b=boss(),d=dps(),dealt=d*T(),left=Math.max(0,1-dealt/b.hp),win=dealt>=b.hp;
  const title=S.sample?'Can this set beat it?':win?`${esc(b.name)} should go down`:`${esc(b.name)} survives this set`;
  if(!$('hp')){$('hero').innerHTML=`<div class="hrow"><h1 id="ht"></h1></div><div class="hud"><div class="hudtop"><span id="hn"></span><span id="hv" class="num"></span></div><div class="bar"><i id="hp" style="width:100%"></i></div><p id="hs"></p></div>`}
  $('ht').innerHTML=title;$('hn').innerHTML=`${esc(b.name)}, ${esc(b.group)}`;$('hv').textContent=`${big(b.hp)} HP`;
  $('hp').style.width=Math.max(0,left*100)+'%';
  $('hs').innerHTML=(win?`<b class="up">Cleared in ${big(Math.max(1,b.hp/d))} sec</b> of your ${T()} sec limit.`:`<b class="dn">${r1(left*100)}% HP left</b> after ${T()} sec. You need ${(x=>x<100?x.toFixed(1):big(x))(b.hp/T()/(d||1e-9))}x this damage.`)+` ${S.build?'Showing your test set.':'Showing what you wear now.'} ${S.k?'':'Rough estimate until you calibrate it on the Character page.'}`}

const PAGES={
check:['Boss check',()=>{const b=boss(),d=dps(),bs=base(),p=chosen(),w=weights(),mx=Math.max(.1,w[0][1]),n=needed();let far=0;const reach=BOSSES.map(x=>dps(p,null,x,bs)*T()>=x.hp);
  return `<section><h2>Boss check</h2><div class="g">${bossSel('boss')}${field('f-T','Time limit (sec)',S.fight.T)}</div><small>Set the time limit to what the game shows for this fight.</small></section>
  <section class="kf"><div><small>Your damage per second</small><b>${big(d)}</b></div><div><small>Needed per second</small><b>${big(b.hp/T())}</b></div><div><small>Boss Defense</small><b>${b.def.toLocaleString('en-US')}</b></div><div><small>Boss Evasion</small><b>${b.eva}</b></div></section>
  <section><h3>What adds the most damage here</h3><p class="s">Gain from adding 10% of each stat, or the amount shown.</p><div>${w.map(([k,v])=>`<div class="w"><span>${STATS[k][0]}${STATS[k][1]?'':' +'+STATS[k][2].toLocaleString('en-US')}</span><div><i style="width:${Math.max(0,v/mx*100)}%"></i></div><span class="num">${pct(v)}</span></div>`).join('')}</div></section>
  ${d*T()>=b.hp?'':`<section><h3>What it would take to win</h3>${n.length?`<p class="s">Any one of these alone closes the gap.</p><div class="scroll"><table><thead><tr><th>Stat</th><th class="num">Extra needed</th></tr></thead><tbody>${n.slice(0,6).map(([k,v])=>`<tr><td>${STATS[k][0]}</td><td class="num">+${Math.ceil(v).toLocaleString('en-US')}${STATS[k][1]}</td></tr>`).join('')}</tbody></table></div>`:'<p>No single stat closes this gap alone. You need gains in several stats at once.</p>'}</section>`}
  <section><h3>Bosses within reach</h3><div class="row"><button data-a="set" data-v="chapter" aria-pressed="${filter.set==='chapter'}">Chapters</button><button data-a="set" data-v="world" aria-pressed="${filter.set==='world'}">World Boss</button></div><p class="s">Green means this set clears it inside ${T()} sec. Pick one to check it.</p><div class="ladder">${BOSSES.map((x,i)=>x.kind!==filter.set?'':`<button class="${reach[i]?'yes':''}" data-a="boss" data-id="${x.id}" aria-pressed="${x.id===S.boss}" aria-label="${esc(x.group+' '+x.name)}${reach[i]?', within reach':''}" title="${esc(x.name)}">${x.id.slice(1)}</button>`).join('')}</div></section>`}],
scan:['Scan',()=>{const canShare=!!navigator.mediaDevices?.getDisplayMedia,m=scan.mode;
  const help={char:'Open your stats screen in game. If it scrolls, scan each part and the results add up here.',item:'Open one item so its options show.',comp:'Open one companion so its equip stat shows.',art:'Open your artifact list or a single artifact. Names are matched, then you set the awakening.'}[m];
  const rows=scan.rows.map((r,i)=>`<div class="row srow"><select id="sr-k${i}" data-c="srk" data-i="${i}" aria-label="Stat ${i+1}">${statOpts(r.k)}</select><input id="sr-v${i}" data-c="srv" data-i="${i}" aria-label="Amount ${i+1}" inputmode="decimal" value="${esc(r.v)}"><button class="m" data-a="srdel" data-i="${i}">Remove</button>${r.low?'<span class="dn">Check this one</span>':m==='char'&&S.ch[r.k]&&Math.abs(S.ch[r.k]-r.v)>.001?`<small>was ${(+S.ch[r.k]).toLocaleString('en-US')}</small>`:''}</div>`).join('');
  const found=m==='art'?scan.arts.map((a,i)=>`<div class="row srow"><span style="width:250px">${esc(a.name)}</span><select data-c="sra" id="sr-a${i}" data-i="${i}" aria-label="Awakening of ${esc(a.name)}" style="width:150px">${Array.from({length:a.max+1},(_,q)=>opt(q,'Awakening '+q,a.lvl)).join('')}</select><button class="m" data-a="srdel" data-i="${i}">Remove</button></div>`).join(''):rows;
  return `<section><h2>Scan</h2><p>Reads your stats from a picture of the game. You check everything before it is saved, and pictures stay on this device.</p><div class="row">${Object.entries(MODES).map(([k,l])=>`<button class="m" data-a="smode" data-v="${k}" aria-pressed="${m===k}">${l}</button>`).join('')}</div></section>
  <section class="panel" id="drop"><h3>${help}</h3><div class="row"><button class="p" data-a="spick">Choose picture</button>${canShare?(cap?'<button class="p" data-a="sgrab">Scan now</button><button data-a="sauto" aria-pressed="'+!!timer+'">'+(timer?'Stop repeating':'Keep scanning')+'</button><button data-a="sstop">Stop sharing</button>':'<button data-a="sshare">Share game window</button>'):''}<input type="file" id="sfile" accept="image/*" multiple hidden></div><p class="s">You can also press Ctrl+V to paste a screenshot, or drop one here. On Windows, Win+Shift+S takes one.${canShare?' Sharing works if the game runs on this computer.':''}</p><div class="bar scanbar ${scan.busy?'go':''}"><i></i></div><p id="smsg" role="status">${esc(scan.msg||'Nothing scanned yet.')}</p></section>
  ${scan.seen||scan.rows.length?`<section><h3>Check what it read</h3>${m==='item'?`<div class="g">${field('sr-name','Name',scan.name,'placeholder="Optional"')}${sel('sr-slot','Slot',opt('','Choose a slot',scan.slot)+SLOTS.map(x=>opt(x,x,scan.slot)).join(''))}</div>`:m==='comp'?`<div class="g">${sel('sr-name','Companion',opt('','Choose one',scan.name)+Object.keys(COMPANIONS).map(x=>opt(x,x,scan.name)).join(''))}${sel('sr-tier','Job tier',COMP_TIERS.map((t,i)=>opt(i,t,scan.tier??2)).join(''))}${field('sr-lvl','Level',scan.lvl||1)}</div>`:''}<div class="srows">${found||'<p>No '+(m==='art'?'artifact names':'stats')+' found. Try a sharper or closer picture.</p>'}</div>
  ${m==='char'&&scan.rows.length?(l=>l.length?`<p class="s">Not seen yet: ${l.map(k=>STATS[k][0]).join(', ')}. Scan again or type them in.</p>`:'')(Object.keys(STATS).filter(k=>k!=='atkPct'&&k!=='amp'&&!scan.rows.some(r=>r.k===k))):''}<div class="row">${m==='art'?'':'<button data-a="sradd">Add a stat</button>'}<button class="p" data-a="srsave">${m==='char'?'Save to character':m==='art'?'Save artifacts':'Add to my gear'}</button><button data-a="srclear">Clear</button></div></section>`:''}`}],
character:['Character',()=>{const G={core:'Attack and main stats',dmg:'Damage',hit:'Crits, range and speed'};
  return `<section><h2>Character</h2><p>Copy these from your stats screen while standing out of battle, with the gear you mark as worn. Or <a href="#scan">scan a screenshot</a>.</p><div class="g">${sel('c-cls','Class',opt('','Choose a class',S.cls)+Object.keys(CLASSES).map(c=>opt(c,c,S.cls)).join(''))}${field('c-lv','Level',S.lv)}</div>${S.cls&&CLASSES[S.cls]?`<small>Main stat ${CLASSES[S.cls][0]}, sub stat ${CLASSES[S.cls][1]}.</small>`:''}</section>
  ${Object.entries(G).map(([g,t])=>`<section><h3>${t}</h3><div class="g">${Object.entries(STATS).filter(x=>x[1][3]===g).map(([k,s])=>field('st-'+k,s[0]+(s[1]?' (%)':''),S.ch[k]??'')).join('')}</div>${g==='core'?'<small>Attack % bonus is the total from your weapon and other sources. Without it, flat Attack and weapon swaps are less exact. You can type 1.2M or 350K.</small>':''}</section>`).join('')}
  <section class="panel"><h3>Calibrate with a real fight</h3><p>Your skill rotation is hard to predict, so measure it. Fight any boss in the list with your worn gear, then enter the damage you dealt.</p><div class="g">${bossSel('cal-b')}${field('cal-d','Damage dealt','','placeholder="e.g. 45.2B"')}${field('cal-t','Seconds fought','')}</div><div class="row"><button class="p" data-a="cal">Calibrate</button>${S.k?'<button data-a="uncal">Clear</button>':''}<span class="s">${S.k?esc(S.kNote):'Not calibrated yet.'}</span></div></section>
  <section><h3>Fight assumptions</h3><div class="g">${field('f-basicShare','Damage from basic attacks (%)',S.fight.basicShare)}${field('f-stun','Time boss is stunned (%)',S.fight.stun)}${field('f-artSlots','Artifact slots open',S.fight.artSlots)}${field('f-compSlots','Companion slots open',S.fight.compSlots)}</div></section>`}],
gear:['Equipment',()=>{const g=S.items.filter(p=>p.kind==='gear'&&(filter.gear==='All'||p.slot===filter.gear));
  return `<section><h2>Equipment</h2><p>Add what you own, with stats as the item shows them in game. Mark what you wear now, because your character stats already include it.</p></section>
  <section class="panel"><h3>Add an item</h3><div class="g">${field('g-name','Name','','placeholder="e.g. Zakum Helmet"')}${sel('g-slot','Slot',SLOTS.map(s=>opt(s,s,filter.gear)).join(''))}</div><div class="g">${[0,1,2,3,4,5].map(i=>`<div class="f"><label for="g-k${i}">Stat ${i+1}</label><select id="g-k${i}">${statOpts('')}</select><input id="g-v${i}" aria-label="Amount for stat ${i+1}" inputmode="decimal" placeholder="Amount"></div>`).join('')}</div><div class="row"><button class="p" data-a="addgear">Add item</button></div></section>
  <section><div class="g">${sel('flt-gear','Show slot',['All',...SLOTS].map(s=>opt(s,s,filter.gear)).join(''))}</div>${list(g,'Nothing here yet. Add your first item above.')}</section>`}],
weapons:['Weapons',()=>{return `<section><h2>Weapons</h2><p>Attack is worked out from rarity, tier and level.</p></section><section class="panel"><h3>Add a weapon</h3><div class="g">${sel('w-r','Rarity',RARITY.map(r=>opt(r,r,'Unique')).join(''))}${sel('w-t','Tier',[4,3,2,1].map(t=>opt(t,'T'+t,4)).join(''))}${field('w-l','Level',1)}</div><div class="row"><button class="p" data-a="addwep">Add weapon</button></div></section>
  <section>${list(S.items.filter(p=>p.kind==='weapon'),'No weapons added yet.')}</section>
  <section><h3>All weapons</h3><p class="s">Equipped Attack at level 1. Unequipped weapons still give part of it, already in your stats.</p><div class="scroll"><table><thead><tr><th>Rarity</th>${[4,3,2,1].map(t=>`<th class="num">T${t}</th>`).join('')}</tr></thead><tbody>${RARITY.map(r=>`<tr><td>${r}</td>${[0,1,2,3].map(i=>`<td class="num">${WEAPONS[r][i]?WEAPONS[r][i].toLocaleString('en-US')+'%':''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`}],
companions:['Companions',()=>`<section><h2>Companions</h2><p>One main and up to six sub companions give their equip stat. Damage from the main companion's own attacks is not counted yet.</p></section>
  <section class="panel"><h3>Add a companion</h3><div class="g">${sel('k-n','Companion',Object.keys(COMPANIONS).map(c=>opt(c,c,form.comp||'Night Lord')).join(''))}${sel('k-t','Job tier',COMP_TIERS.map((t,i)=>opt(i,t,2)).join(''))}${field('k-l','Level',1)}${sel('k-k','Equip stat',statOpts(COMPANIONS[form.comp||'Night Lord']||''))}${field('k-v','Equip amount','')}</div><div class="row"><button class="p" data-a="addcomp">Add companion</button></div></section>
  <section>${list(S.items.filter(p=>p.kind==='comp'),'No companions added yet.')}</section>
  <section><h3>All companions</h3><div class="scroll"><table><thead><tr><th>Companion</th><th>Equip stat, 2nd job and up</th><th>Good to know</th></tr></thead><tbody>${Object.entries(COMPANIONS).map(([n,k])=>`<tr><td>${n}</td><td>${k==='normal'?'Normal Monster Damage':k?STATS[k][0]:'Not listed'}</td><td>${COMP_TIP[n]}</td></tr>`).join('')}</tbody></table></div><small>No job and 1st job companions give flat Attack instead.</small></section>`],
artifacts:['Artifacts',()=>{const own=n=>S.items.find(p=>p.kind==='art'&&p.name===n),w=worn(),now=dps(w);
  const rows=ARTIFACTS.filter(a=>filter.art==='All'||(filter.art==='Owned'?own(a[0]):a[1]===filter.art));
  return `<section><h2>Artifacts</h2><p>Tick the ones you own and set their awakening. Gains are for ${esc(boss().name)} in ${T()} sec.</p><div class="row">${['All','Owned','Epic','Unique','Legendary'].map(x=>`<button class="m" data-a="art" data-v="${x}" aria-pressed="${filter.art===x}">${x}</button>`).join('')}</div></section>
  <section><div class="cards">${rows.map(a=>{const o=own(a[0]),i=ARTIFACTS.indexOf(a),mx=a[1]==='Legendary'?7:5,p=o||{kind:'art',slot:'Artifact',name:a[0],lvl:0};const alone=now?(dps([...w.filter(x=>x.name!==a[0]||x.kind!=='art'),p])/dps(w.filter(x=>x.name!==a[0]||x.kind!=='art'))-1)*100:0;
  return `<article class="card ${o?.on?'on':''}"><h3>${esc(a[0])}</h3><small>${a[1]}. Owned: ${esc(a[2])}</small><div>${esc(a[3])}</div>${a[5]?`<small>${esc(a[5])}</small>`:''}<div class="end"><span>${a[4].length?delta(alone)+' <small>when equipped</small>':'<small>No counted boss damage</small>'}</span></div><div class="row"><label class="row" for="own${i}"><input type="checkbox" id="own${i}" data-c="own" data-i="${i}" ${o?'checked':''}>Own</label>${o?`<select id="aw${i}" data-c="aw" data-i="${i}" aria-label="Awakening of ${esc(a[0])}" style="width:76px">${Array.from({length:mx+1},(_,q)=>opt(q,q,o.lvl)).join('')}</select><button class="m" data-a="wear" data-id="${esc(o.id)}" aria-pressed="${o.on}">${o.on?'Worn':'Not worn'}</button>`:''}</div></article>`}).join('')}</div>${rows.length?'':'<div class="panel"><p>You have not ticked any artifacts yet. Choose All to see them.</p></div>'}</section>`}],
build:['Auto build',()=>{const L=lineup(),cur=chosen(),d0=dps(worn()),d1=dps(cur);
  return `<section><h2>Auto build</h2><p>Finds the highest damage set from everything you own, for the boss you picked. Lock a slot to keep what is in it.</p><div class="g">${bossSel('boss')}</div><div class="row"><button class="p" data-a="opt">Find best set</button>${S.build?'<button data-a="clear">Back to worn</button><button data-a="apply">I equipped this</button>':''}</div></section>
  <section class="kf"><div><small>Worn now</small><b>${big(d0)}</b></div><div><small>${S.build?'Test set':'Same set'}</small><b>${big(d1)}</b></div><div><small>Change</small><b>${d0?pct((d1/d0-1)*100):'0%'}</b></div></section>
  <section><h3>Set</h3><div class="scroll"><table><thead><tr><th>Lock</th><th>Slot</th><th>Use</th><th>Stats</th></tr></thead><tbody>${L.map(s=>{const n=S.items.filter(p=>same(p,s.like)).length;const p=s.now,ch=p&&!p.on;return `<tr><td><input type="checkbox" id="lk${s.key.replace(/\W/g,'')}" data-c="lock" data-k="${esc(s.key)}" aria-label="Lock ${esc(s.key)}" ${S.lock.includes(s.key)?'checked':''}></td><td>${esc(s.key)}</td><td>${n?`<select id="pick${s.key.replace(/\W/g,'')}" data-c="pick" data-k="${esc(s.key)}" aria-label="Item for ${esc(s.key)}" style="min-width:170px">${opt('','Empty',p?.id||'')}${S.items.filter(q=>same(q,s.like)).map(q=>opt(q.id,q.name,p?.id)).join('')}</select>`:'<small>Nothing added</small>'}</td><td class="s">${p?statText(p):''}${ch?' <b class="up">Swap in</b>':''}</td></tr>`}).join('')}</tbody></table></div></section>
  <section class="panel"><h3>Saved sets</h3><div class="row"><input id="ps-n" placeholder="Name, e.g. World Boss" aria-label="Set name" style="width:230px"><button class="p" data-a="saveset">Save this set</button></div>${S.presets.length?`<div class="scroll"><table><thead><tr><th>Set</th><th class="num">Damage per sec</th><th></th></tr></thead><tbody>${S.presets.map((q,i)=>`<tr><td>${esc(q.name)}</td><td class="num">${big(dps(byId(q.ids)))}</td><td><div class="row"><button class="m" data-a="loadset" data-i="${i}">Load</button><button class="m" data-a="delset" data-i="${i}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`:'<small>No saved sets yet.</small>'}</section>`}],
whatif:['What if',()=>{const p=chosen(),now=dps(p),ex=Object.fromEntries(Object.entries(trial).filter(x=>x[1])),b=boss();const then=dpsShift(ex);
  return `<section><h2>What if</h2><p>Shift stats around without touching your character. Use a minus to take some away, for example Critical Rate -10 and Boss Monster Damage 20.</p></section><section class="kf"><div><small>Now</small><b>${big(now)}</b></div><div><small>After</small><b>${big(then)}</b></div><div><small>Change</small><b>${now?pct((then/now-1)*100):'0%'}</b></div><div><small>${esc(b.name)}</small><b>${then*T()>=b.hp?'Cleared':r1((1-then*T()/b.hp)*100)+'% left'}</b></div></section>
  <section><div class="g">${Object.entries(STATS).map(([k,s])=>field('wi-'+k,(k==='atk'?'Flat Attack':s[0])+(s[1]?' (%)':''),trial[k]||'','placeholder="0"')).join('')}</div><div class="row"><button data-a="wiclear">Clear</button></div></section>`}],
hero:['Hero Power',()=>{const p=chosen(),now=dps(p);const R=RARITY.slice(0,6);
  return `<section><h2>Hero Power</h2><p>What each ability line is worth to you on ${esc(boss().name)}. The gain is for a top roll, on top of your current stats.</p><div class="scroll"><table><thead><tr><th>Line</th>${R.slice(2).map(r=>`<th class="num">${r}</th>`).join('')}</tr></thead><tbody>${Object.entries(ABILITY).map(([k,v])=>[k,v,now?dps(p,{[k]:v[5][1]})/now:0]).sort((a,b)=>b[2]-a[2]).map(([k,v])=>`<tr><td>${STATS[k][0]}</td>${v.slice(2).map(x=>`<td class="num">${x?`${delta(now?(dps(p,{[k]:x[1]})/now-1)*100:0)}<br><small>${x[0].toLocaleString('en-US')} to ${x[1].toLocaleString('en-US')}${STATS[k][1]}</small>`:''}</td>`).join('')}</tr>`).join('')}</tbody></table></div><small>Lines that do not add boss damage, such as Max HP and Evasion, are left out. If you already have a line, compare rolls on the What if page.</small></section>`}],
enhance:['Enhance',()=>{const p=chosen(),now=dps(p),lv=+S.lv||1,a=form.sfA??10,b=form.sfB??12,m=parse(form.sfM??0),s=+form.sfS||0,k=form.sfK||'boss',A=STAR[a],B=STAR[b];
  const dm=m*(B[0]-A[0])/100,ds=s*(B[1]-A[1])/100,g=now?(dps(p,{atk:dm,[k==='atk'?'main':k]:ds})/now-1)*100:0;
  return `<section><h2>Enhance</h2></section><section class="panel"><h3>Star Force</h3><p>Enter the item's options without the Star Force bonus.</p><div class="g">${sel('sf-a','From star',STAR.map((_,i)=>opt(i,i,a)).join(''))}${sel('sf-b','To star',STAR.map((_,i)=>opt(i,i,b)).join(''))}${field('sf-m','Main option Attack',form.sfM??'')}${sel('sf-k','Sub option',statOpts(k))}${field('sf-s','Sub option amount',form.sfS??'')}</div><div class="kf"><div><small>Main option boost</small><b>${A[0]}% to ${B[0]}%</b></div><div><small>Sub option boost</small><b>${A[1]}% to ${B[1]}%</b></div><div><small>Your damage</small><b>${pct(g)}</b></div></div></section>
  <section><h3>Special potential by slot</h3><p class="s">First line value, with the gain on ${esc(boss().name)}. Main Stat per level uses your level.</p><div class="scroll"><table><thead><tr><th>Slot</th><th>Special stat</th>${['Unique','Legendary','Mystic'].map(r=>`<th class="num">${r}</th>`).join('')}</tr></thead><tbody>${POTENTIAL.map(([sl,l,k,v])=>`<tr><td>${sl}</td><td>${l}</td>${v.slice(1).map(x=>`<td class="num">${x[0]}${k&&now?`<br>${delta((dps(p,k==='mainLv'?{main:x[0]*lv}:{[k]:x[0]})/now-1)*100)}`:''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section><h3>Star Force rates</h3><div class="scroll"><table><thead><tr><th>Star</th><th class="num">Main</th><th class="num">Sub</th><th class="num">Success</th><th class="num">Destroy</th></tr></thead><tbody>${STAR.slice(1).map((r,i)=>`<tr><td>${i+1}</td>${r.map(x=>`<td class="num">${x}%</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`}],
skills:['Skills',()=>`<section><h2>Skills</h2><p>Level 1 values. Skills are for reference here; your real rotation comes in through calibration.</p><div class="g">${sel('flt-skill','Class',Object.keys(SKILLS).map(c=>opt(c,c,filter.skill)).join(''))}</div>${S.cls&&!SKILLS[S.cls]?`<small>The wiki has no skill list for ${esc(S.cls)} yet.</small>`:''}</section><section class="scroll"><table><thead><tr><th>Level</th><th>Skill</th><th>Type</th><th>Effect</th></tr></thead><tbody>${SKILLS[filter.skill].map(r=>`<tr><td>${r[0]==='0'?'Start':r[0]}</td><td><b>${esc(r[2])}</b></td><td>${r[1]==='A'?'Active':'Passive'}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody></table></section>`],
data:['Data and backup',()=>`<section><h2>Data and backup</h2><p>Everything you enter stays in this browser. Copy a backup to move it to another device or to a new address of this site.</p><div class="row"><button class="p" data-a="copy">Copy backup</button><button data-a="restore">Restore</button><button data-a="blank">Start empty</button></div><textarea id="bk" aria-label="Backup text" placeholder="Paste a backup here, then choose Restore"></textarea></section>
  <section><h3>What the numbers leave out</h3><p>Party raids such as Zakum, Horntail and Pink Bean use an extra adjustment Nexon has not published in full, so they are not listed. Survival, set effects and companion attacks are not counted either. The miss chance between equal and 100 points of Evasion over Accuracy is assumed to rise evenly to 70%.</p></section>
  <section><h3>Sources</h3><p>Damage formula and stat rules: <a href="https://maplestoryidle.nexon.com/en/guide">Nexon's Battle System Guide</a>, updated November 26, 2026.</p><p>Weapons, artifacts, companions, skills, abilities, potential and Star Force: <a href="https://idle.maplestorywiki.net/">MapleStory Idle RPG Wiki</a>, shortened and reworked, shared under <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/">CC BY-NC-SA 3.0</a>.</p><p>Boss HP, Defense and Evasion: <a href="https://mapleidle.gg/database/chapters">MapleIdle.gg</a>, updated December 18, 2026.</p><p>This is a personal fan project, not made or endorsed by Nexon. MapleStory names belong to Nexon.</p></section>`]
};
function dpsShift(ex){const s=copy(base());for(const p of chosen())p.kind==='art'?putArtifact(s,p,boss(),T()):put(s,p.stats);const pos={},neg={};for(const k in ex)ex[k]>0?pos[k]=ex[k]:neg[k]=-ex[k];put(s,neg,-1);put(s,pos);return K()*power(finish(s,boss()),boss(),S.fight)}
function lineup(){const L=[],cur=chosen();const add=(kind,slot,n,label)=>{const mine=cur.filter(p=>p.kind===kind&&p.slot===slot);for(let i=0;i<n;i++)L.push({key:n>1?`${label} ${i+1}`:label,like:{kind,slot},now:mine[i]||null})};
  add('weapon','Weapon',1,'Weapon');SLOTS.forEach(s=>add('gear',s,1,s));add('comp','Companion',+S.fight.compSlots||1,'Companion');add('art','Artifact',+S.fight.artSlots||1,'Artifact');return L}

// ---- drawing
const cur=()=>PAGES[location.hash.slice(1)]?location.hash.slice(1):'check';
function draw(fresh){const c=cur(),f=document.activeElement?.id;
  $('nav').innerHTML=Object.entries(PAGES).map(([k,p])=>`<a href="#${k}"${k===c?' aria-current="page"':''}>${p[0]}</a>`).join('');
  hero();const v=$('view');v.classList.toggle('new',!!fresh);
  v.innerHTML=(S.sample?`<div class="note"><span>These are made-up sample stats so you can look around.</span><button class="p" data-a="blank">Enter mine</button></div>`:'')+PAGES[c][1]();
  if(f&&$(f))$(f).focus({preventScroll:true});
  if(fresh&&innerWidth<=900){const n=$('nav'),a=n.querySelector('[aria-current]');n.scrollLeft=a.offsetLeft-20}}
let tt;const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)};
const commit=m=>{save();draw();if(m)toast(m)};
const wearable=(p,quiet)=>{const pool=S.items.filter(x=>x.on&&same(x,p));if(pool.length>=slotsOf(p))pool[0].on=false;p.on=true};
const clampInt=(v,lo,hi)=>Math.max(lo,Math.min(hi,Math.round(parse(v))||lo));
const ACT={
  smode:d=>{scan={mode:d.v,rows:[],arts:[],name:'',slot:'',msg:'',busy:false,seen:false};clearInterval(timer);timer=0;draw()},
  spick:()=>$('sfile').click(),
  sshare:async()=>{try{const st=await navigator.mediaDevices.getDisplayMedia({video:true});cap=document.createElement('video');cap.srcObject=st;cap.muted=true;await cap.play();st.getVideoTracks()[0].onended=()=>{ACT.sstop()};scan.msg='Sharing. Open the right screen in game, then choose Scan now.'}catch{scan.msg='The window was not shared. You can paste a screenshot instead.'}draw()},
  sgrab:()=>{if(cap?.videoWidth)readPic(cap,cap.videoWidth,cap.videoHeight)},
  sauto:()=>{if(timer){clearInterval(timer);timer=0;scan.msg='Stopped repeating. Check the results, then save.'}else{timer=setInterval(()=>{if(!scan.busy)ACT.sgrab()},3000);scan.msg='Scanning every few seconds. Go through your screens in game, then come back.';ACT.sgrab()}draw()},
  sstop:()=>{cap?.srcObject?.getTracks().forEach(t=>t.stop());cap=null;clearInterval(timer);timer=0;if(cur()==='scan')draw()},
  srdel:d=>{(scan.mode==='art'?scan.arts:scan.rows).splice(d.i,1);draw()}, sradd:()=>{scan.rows.push({k:'',v:''});draw()},
  srclear:()=>ACT.smode({v:scan.mode}),
  srsave:()=>{const m=scan.mode,good=scan.rows.filter(r=>r.k&&+r.v);
    if(m==='art'){if(!scan.arts.length)return toast('No artifacts to save');for(const a of scan.arts){const o=S.items.find(p=>p.kind==='art'&&p.name===a.name);if(o)o.lvl=a.lvl;else S.items.push({id:newId(),kind:'art',slot:'Artifact',name:a.name,lvl:a.lvl,stats:{},on:false})}}
    else if(!good.length)return toast('No stats to save yet');
    else if(m==='char'){if(S.sample){S={...BLANK(),boss:S.boss,cls:S.cls}}for(const r of good)S.ch[r.k]=+r.v}
    else{const stats={};for(const r of good)stats[r.k]=(stats[r.k]||0)+ +r.v;if(m==='item'){if(!scan.slot)return toast('Choose the slot first');S.items.push({id:newId(),kind:'gear',slot:scan.slot,name:scan.name.trim()||scan.slot,stats,on:false})}
      else{if(!scan.name)return toast('Choose the companion first');S.items.push({id:newId(),kind:'comp',slot:'Companion',name:scan.name,tier:+(scan.tier??2),lvl:scan.lvl||1,stats,on:false})}}
    const n=m==='char'?good.length+' stats saved':m==='art'?'Artifacts saved':'Added. Mark it as worn if you wear it now';scan={mode:m,rows:[],arts:[],name:'',slot:'',msg:n+'. Ready for the next one.',busy:false,seen:false};commit(n)},
  boss:d=>{S.boss=d.id;commit()}, set:d=>{filter.set=d.v;draw()}, art:d=>{filter.art=d.v;draw()},
  wear:d=>{const p=S.items.find(p=>p.id===d.id);p.on?p.on=false:wearable(p);S.build=null;commit()},
  del:d=>{const i=S.items.findIndex(p=>p.id===d.id);last=S.items.splice(i,1)[0];S.build=S.build?.filter(x=>x!==d.id)||null;commit(`Deleted ${last.name}`)},
  addgear:()=>{const stats={};for(let i=0;i<6;i++){const k=$('g-k'+i).value,v=parse($('g-v'+i).value);if(k&&v)stats[k]=(stats[k]||0)+v}if(!Object.keys(stats).length)return toast('Add at least one stat and its amount');const slot=$('g-slot').value;S.items.push({id:newId(),kind:'gear',slot,name:$('g-name').value.trim()||slot,stats,on:false});commit('Item added. Mark it as worn if you wear it now')},
  addwep:()=>{const r=$('w-r').value,t=+$('w-t').value,l=clampInt($('w-l').value,1,200),a=weaponAtk(r,t,l);if(!a)return toast(`${r} weapons only have T4 so far`);S.items.push({id:newId(),kind:'weapon',slot:'Weapon',name:`${r} T${t}`,r,t,lvl:l,stats:{atkPct:a},on:false});commit('Weapon added')},
  addcomp:()=>{const n=$('k-n').value,k=$('k-k').value,v=parse($('k-v').value);if(k&&!v)return toast('Enter the equip amount shown in game');S.items.push({id:newId(),kind:'comp',slot:'Companion',name:n,tier:+$('k-t').value,lvl:clampInt($('k-l').value,1,999),stats:k?{[k]:v}:{},on:false});commit('Companion added')},
  cal:()=>{const b=BOSSES.find(x=>x.id===$('cal-b').value),d=parse($('cal-d').value),t=parse($('cal-t').value);if(!(d>0&&t>0))return toast('Enter the damage dealt and the seconds fought');const p=power(build(base(),worn(),b,t),b,S.fight);if(!p)return toast('Fill in your stats first');S.k=d/t/p;S.kNote=`Calibrated on ${b.name}: ${big(d)} in ${t} sec.`;commit('Calibrated')},
  uncal:()=>{S.k=0;commit()},
  opt:()=>{const L=lineup(),b=boss(),bs=base();const slots=L.map(s=>({pool:S.items.filter(p=>same(p,s.like)),lock:S.lock.includes(s.key)}));const pick=optimise(slots,ps=>power(build(bs,ps,b,T()),b,S.fight),L.map(s=>s.now));S.build=pick.filter(Boolean).map(p=>p.id);const w=worn().map(p=>p.id).sort().join();const g=(dps()/dps(worn())-1)*100;if([...S.build].sort().join()===w||!(g>1e-6)){S.build=null;commit('What you wear is already the best set you own')}else commit(`Found a set with ${pct(g)} damage`)},
  clear:()=>{S.build=null;commit()},
  apply:()=>{const s=copy(base()),n=chosen();for(const p of n)if(p.kind!=='art')put(s,p.stats);for(const k in STATS)S.ch[k]=Math.round((k==='atk'?s.flat*mult(s.atkPct):s[k])*100)/100;S.items.forEach(p=>p.on=n.includes(p));S.build=null;commit('Your stats and worn gear are updated')},
  saveset:()=>{S.presets.push({name:$('ps-n').value.trim()||'Set '+(S.presets.length+1),ids:chosen().map(p=>p.id)});commit('Set saved')},
  loadset:d=>{S.build=byId(S.presets[d.i].ids).map(p=>p.id);commit('Set loaded as your test set')}, delset:d=>{S.presets.splice(d.i,1);commit('Set deleted')},
  wiclear:()=>{trial={};draw()},
  copy:async()=>{const t=JSON.stringify(S);$('bk').value=t;try{await navigator.clipboard.writeText(t);toast('Backup copied')}catch{$('bk').select();toast('Select the text and copy it')}},
  restore:()=>{try{const o=JSON.parse($('bk').value);if(!valid(o))throw 0;S=o;commit('Backup restored')}catch{toast('That text is not a backup from this site')}},
  blank:()=>{if(!S.sample&&!form.sure){form.sure=1;setTimeout(()=>form.sure=0,5000);return toast('This erases your data. Choose Start empty again to confirm')}form={};S=BLANK();save();if(cur()==='character')draw(1);else location.hash='character'}
};
async function readPic(src,w,h){if(scan.busy)return;const my=scan;my.busy=true;my.msg='Reading the picture. The first one takes longer.';if(cur()==='scan')draw();
  try{const ws=await Scan.read(src,w,h);if(my!==scan)return;const c=CLASSES[S.cls]||[];const m=my.mode;let n=0;
    if(m==='art'){const got=Scan.names(ws,ARTIFACTS.map(a=>a[0]));for(const g of got)if(!my.arts.some(a=>a.name===g)){const a=ARTIFACTS.find(x=>x[0]===g);my.arts.push({name:g,lvl:S.items.find(p=>p.kind==='art'&&p.name===g)?.lvl||0,max:a[1]==='Legendary'?7:5})}n=got.length}
    else{const r=Scan.stats(ws,{mainStat:c[0],subStat:c[1],item:m!=='char'});n=r.length;
      if(m==='char'){for(const x of r){const o=my.rows.find(y=>y.k===x.k);if(!o)my.rows.push(x);else if(!o.edited&&(!x.low||o.low))Object.assign(o,x)}}
      else{my.rows=r;if(m==='item'){my.slot=Scan.slot(ws)||my.slot}else{my.name=Scan.names(ws,Object.keys(COMPANIONS)).sort((a,b)=>b.length-a.length)[0]||my.name;my.lvl=Scan.level(ws)||my.lvl}}}
    my.seen=true;my.msg=`Found ${n} ${m==='art'?'artifact':'stat'}${n===1?'':'s'} in the last picture.${m==='char'&&!c.length?' Choose your class on the Character page so your main stat is read too.':''}`}
  catch{my.msg='The text reader did not load. Check your connection and try again.'}
  finally{my.busy=false;if(my===scan&&cur()==='scan'&&!(timer&&/^sr-/.test(document.activeElement?.id)))draw()}}
async function readFiles(fs){for(const f of [...fs].filter(f=>f.type.startsWith('image/'))){try{const b=await createImageBitmap(f);await readPic(b,b.width,b.height)}catch{toast('That picture could not be opened')}}}
document.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith('image/'));if(!f.length)return;e.preventDefault();if(cur()!=='scan')location.hash='scan';readFiles(f)});
document.addEventListener('dragover',e=>{if(cur()==='scan')e.preventDefault()});
document.addEventListener('drop',e=>{if(cur()==='scan'){e.preventDefault();readFiles(e.dataTransfer.files)}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)ACT[b.dataset.a](b.dataset)});
document.addEventListener('change',e=>{const t=e.target,id=t.id,d=t.dataset;const go=()=>setTimeout(commit);
  if(id==='sfile'){const fs=[...t.files];t.value='';return readFiles(fs)}
  if(d.c==='srk'){const r=scan.rows[d.i];r.k=t.value;r.edited=true;return} if(d.c==='srv'){const r=scan.rows[d.i];r.v=parse(t.value);r.low=false;r.edited=true;return} if(d.c==='sra'){scan.arts[d.i].lvl=+t.value;return}
  if(id.startsWith('sr-')){const k=id.slice(3);scan[k]=k==='lvl'?clampInt(t.value,1,999):t.value;return}
  if(id==='boss'){S.boss=t.value;return go()}
  if(id.startsWith('st-')){S.ch[id.slice(3)]=parse(t.value);S.sample=false;return go()}
  if(id==='c-cls'){S.cls=t.value;S.sample=false;if(SKILLS[S.cls])filter.skill=S.cls;return go()}
  if(id==='c-lv'){S.lv=clampInt(t.value,1,999);return go()}
  if(id.startsWith('f-')){const k=id.slice(2),R={T:[1,3600],basicShare:[0,100],stun:[0,100],artSlots:[1,10],compSlots:[1,10]}[k];S.fight[k]=Math.max(R[0],Math.min(R[1],parse(t.value)));if(k.endsWith('Slots'))S.fight[k]=Math.round(S.fight[k]);return go()}
  if(id.startsWith('wi-')){trial[id.slice(3)]=parse(t.value);return setTimeout(draw)}
  if(id==='flt-gear'){filter.gear=t.value;return draw()} if(id==='flt-skill'){filter.skill=t.value;return draw()}
  if(id==='k-n'){$('k-k').value=STATS[COMPANIONS[t.value]]?COMPANIONS[t.value]:'';return}
  if(id==='k-t'){$('k-k').value=+t.value<2?'atk':STATS[COMPANIONS[$('k-n').value]]?COMPANIONS[$('k-n').value]:'';return}
  if(id.startsWith('sf-')){form['sf'+id[3].toUpperCase()]='ab'.includes(id[3])?+t.value:t.value;return setTimeout(draw)}
  if(d.c==='own'){const a=ARTIFACTS[d.i];const i=S.items.findIndex(p=>p.kind==='art'&&p.name===a[0]);if(i>=0){S.build=S.build?.filter(x=>x!==S.items[i].id)||null;S.items.splice(i,1)}else S.items.push({id:newId(),kind:'art',slot:'Artifact',name:a[0],lvl:0,stats:{},on:false});return go()}
  if(d.c==='aw'){S.items.find(p=>p.kind==='art'&&p.name===ARTIFACTS[d.i][0]).lvl=+t.value;return go()}
  if(d.c==='lock'){S.lock=t.checked?[...S.lock,d.k]:S.lock.filter(x=>x!==d.k);return save()}
  if(d.c==='pick'){const L=lineup();const s=L.find(x=>x.key===d.k),p=S.items.find(q=>q.id===t.value)||null;const o=L.find(x=>x!==s&&x.now&&x.now===p);if(o)o.now=s.now;s.now=p;S.build=L.map(x=>x.now?.id).filter(Boolean);return go()}
});
addEventListener('hashchange',()=>{draw(1);const y=$('nav').getBoundingClientRect().top+scrollY-16;if(scrollY>y)scrollTo(0,y)});
draw(1);
}
