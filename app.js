{
const KEY='boss-check-v1', $=i=>document.getElementById(i);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const UNITS=[[1e24,'AD'],[1e21,'AC'],[1e18,'AB'],[1e15,'AA'],[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']];
const big=n=>{if(!isFinite(n))return '0';for(const [v,u] of UNITS)if(n>=v)return (n/v).toFixed(n/v>=100?0:n/v>=10?1:2)+u;return Math.round(n).toLocaleString('en-US')};
const parse=t=>{const U={k:1e3,m:1e6,b:1e9,t:1e12,aa:1e15,ab:1e18,ac:1e21,ad:1e24};const s=String(t).replace(/,/g,'').trim().toLowerCase(),neg=s.startsWith('-');let v=0,hit=false;for(const m of s.matchAll(/(\d*\.?\d+)\s*(a[a-d]|[kmbt])?/g)){v+=m[1]*(U[m[2]]||1);hit=true;if(!m[2])break}return hit?(neg?-v:v):0};
const twoPart=v=>{const i=UNITS.findIndex(u=>v>=u[0]),[a,n]=UNITS[i],[b,m]=UNITS[i+1]||[1,''],r=Math.floor(v%a/b);return Math.floor(v/a)+n+(r?' '+r+m:'')};
const show=v=>Math.abs(v)>=1e10?twoPart(+v):v===''||v==null?'':Math.abs(v)>=1e4?(+v).toLocaleString('en-US'):v;
const r1=n=>Math.round(n*10)/10, pct=n=>Math.abs(n)<.05?'0%':(n>=0?'+':'')+(Math.abs(n)>=1000?Math.round(n).toLocaleString('en-US'):n.toFixed(1))+'%', delta=n=>`<span class="${n>.05?'up':n<-.05?'dn':''}">${pct(n)}</span>`;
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
const ORDER=Object.keys(STATS);
let scan={mode:'char',place:'town',rows:[],arts:[],name:'',slot:'',msg:'',busy:false,seen:false},cap=null,timer=0;
let form={},filter={gear:'All',art:'All',skill:SKILLS[S.cls]?S.cls:'Hero',set:'chapter'},trial={},last=null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// ---- calculations on the current state
const K0=14.5; // default: a 4th job basic attack, 290% x 5, once per second
const boss=()=>BOSSES.find(b=>b.id===S.boss)||BOSSES[0], T=()=>Math.max(1,+S.fight.T||60), K=()=>S.k||K0;
const worn=()=>S.items.filter(p=>p.on), byId=ids=>ids.map(i=>S.items.find(p=>p.id===i)).filter(Boolean);
const chosen=()=>S.build?byId(S.build):worn();
const base=()=>{const b=strip(S.ch,worn());if(S.bat)b.buffs=battleBuffs(build(b,worn(),boss(),T()),S.bat);return b};
const dps=(pieces=chosen(),extra,b=boss(),bs=base())=>K()*power(build(bs,pieces,b,T(),extra),b,S.fight);
const slotsOf=p=>p.kind==='comp'?+S.fight.compSlots:p.kind==='art'?+S.fight.artSlots:1;
const same=(a,b)=>a.kind===b.kind&&a.slot===b.slot;
function swapGain(p){const w=worn(),now=dps(w);if(!now)return 0;
  if(p.on)return (now/dps(w.filter(x=>x!==p))-1)*100;
  const pool=w.filter(x=>same(x,p));if(pool.length<slotsOf(p))return (dps([...w,p])/now-1)*100;
  return (Math.max(...pool.map(o=>dps([...w.filter(x=>x!==o),p])))/now-1)*100}
function weights(){const p=chosen(),now=dps(p);return Object.keys(STATS).filter(k=>STATS[k][2]&&(k!=='atkPct'||+S.ch.atkPct)).map(k=>[k,now?(dps(p,{[k]:STATS[k][2]})/now-1)*100:0]).sort((a,b)=>b[1]-a[1])}
function needed(){const p=chosen(),need=boss().hp/T();if(dps(p)>=need)return [];
  return weights().map(([k])=>{let lo=0,hi=CAP[k]||(k==='critRate'?100:k==='main'||k==='sub'?1e6:5000);if(k==='atkPct')hi=50000;if(dps(p,{[k]:hi})<need)return [k,null];for(let i=0;i<50;i++){const m=(lo+hi)/2;dps(p,{[k]:m})>=need?hi=m:lo=m}return [k,hi]}).filter(x=>x[1]!=null).sort((a,b)=>a[1]/STATS[a[0]][2]-b[1]/STATS[b[0]][2])}

// ---- shared pieces of markup
const opt=(v,l,c)=>`<option value="${esc(v)}"${String(v)===String(c)?' selected':''}>${esc(l)}</option>`;
const statOpts=c=>opt('','No stat',c)+Object.entries(STATS).map(([k,s])=>opt(k,k==='atkPct'?'Attack %':s[0],c)).join('');
const field=(id,l,v,attr='')=>`<label class="f" for="${id}">${l}<input id="${id}" value="${esc(v)}" ${attr||'inputmode="decimal"'}></label>`;
const sel=(id,l,o)=>`<label class="f" for="${id}">${l}<select id="${id}">${o}</select></label>`;
const statText=p=>p.kind==='art'?esc((ARTIFACTS.find(a=>a[0]===p.name)||[])[3]||''):Object.entries(p.stats).filter(x=>STATS[x[0]]).map(([k,v])=>`${k==='atkPct'?'Attack':STATS[k][0]} +${(+v).toLocaleString('en-US')}${STATS[k][1]}`).join('<br>')||'No boss damage stats';
const sub=p=>p.kind==='weapon'?`Level ${esc(p.lvl)}`:p.kind==='comp'?`${COMP_TIERS[p.tier]||''}, level ${esc(p.lvl)}`:p.kind==='art'?`Awakening ${esc(p.lvl)}`:esc(p.slot);

const I={check:'M12 3v3M12 18v3M3 12h3M18 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',build:'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z',whatif:'M4 8h10M18 8h2M4 16h2M10 16h10M14 6v4M6 14v4',scan:'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M4 12h16',character:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c.6-3.4 3.4-5 7-5s6.400 1.600 7 5',gear:'M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z',weapons:'M14 4h6v6L10 20l-2-2-3 3-2-2 3-3-2-2z',companions:'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c.4-3 2.600-5 6-5s5.600 2 6 5M16 4.500a3.500 3.500 0 0 1 0 6.200M18 15.500c1.800.8 2.800 2.400 3 4.500',artifacts:'M6 4h12l3 5-9 11L3 9zM3 9h18M9 9l3 11 3-11',hero:'M13 3L5 14h6l-1 7 8-11h-6z',enhance:'M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500-5-2.800L7 19l1.100-5.500L4 9.700 9.600 9z',skills:'M5 4h11l3 3v13H5zM9 10h6M9 14h6',data:'M4 7c0-4 16-4 16 0v10c0 4-16 4-16 0zM4 12c0 4 16 4 16 0M4 7c0 4 16 4 16 0'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const BIN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>', PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const NAV={'Fight':['check','build','whatif'],'My character':['scan','character','gear','weapons','companions','artifacts'],'Upgrades':['hero','enhance','skills','data']};
const head=(t,p='',r='')=>`<section class="head"><div><h2>${t}</h2>${p?`<p>${p}</p>`:''}</div>${r?`<div class="row">${r}</div>`:''}</section>`;
const seg=(a,o,c)=>`<div class="seg">${Object.entries(o).map(([k,l])=>`<button data-a="${a}" data-v="${k}" aria-pressed="${k===c}">${l}</button>`).join('')}</div>`;
const adder=(k,t,body,none)=>`<details class="card" data-d="${k}" ${form['open_'+k]??none?'open':''}><summary>${PLUS}${t}</summary><div>${body}</div></details>`;
const kf=a=>`<div class="kf">${a.map(([l,v,c])=>`<div><small>${l}</small><span class="big ${c||''}">${v}</span></div>`).join('')}</div>`;
const tone=n=>n>.05?'up':n<-.05?'dn':'';
const card=p=>`<article class="item ${p.on?'on':''}"><h3><span>${esc(p.name)}</span>${delta(swapGain(p))}</h3><small>${sub(p)}</small><div class="body">${statText(p)}</div><div class="row"><button class="m" data-a="wear" data-id="${esc(p.id)}" aria-pressed="${p.on}">${p.on?'Worn':'Not worn'}</button><button class="i" data-a="del" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">${BIN}</button></div></article>`;
const empty=(t,s)=>`<div class="card empty"><h3>${t}</h3><p>${s}</p></div>`;
const list=(ps,t,s)=>ps.length?`<div class="cards">${ps.map(card).join('')}</div>`:empty(t,s);
const table=(h,rows)=>`<div class="card scroll"><table><thead><tr>${h.map(x=>x[0]==='#'?`<th class="num">${x.slice(1)}</th>`:`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const bossOpts=()=>`<optgroup label="Chapter bosses">${BOSSES.filter(b=>b.kind==='chapter').map(b=>opt(b.id,b.group.slice(8)+'. '+b.name,S.boss)).join('')}</optgroup><optgroup label="World Boss">${BOSSES.filter(b=>b.kind==='world').map(b=>opt(b.id,b.name,S.boss)).join('')}</optgroup>`;
const bossSel=id=>sel(id,'Boss',bossOpts());
// Bars and counters start from their last value, so changes are visible.
const prev={};let hpLeft=100;
const bar=(k,w)=>`<i data-w="${k}" data-to="${w}" style="width:${prev[k]??0}%"></i>`;
function settle(){const els=[...document.querySelectorAll('[data-w]')];if(!els.length)return;els[0].offsetWidth;for(const e of els){e.style.width=e.dataset.to+'%';prev[e.dataset.w]=e.dataset.to}}

function hero(){const b=boss(),d=dps(),left=Math.max(0,1-d*T()/b.hp)*100;
  const s=$('boss');if(s.options.length!==BOSSES.length)s.innerHTML=bossOpts();s.value=S.boss;if(document.activeElement!==$('f-T'))$('f-T').value=S.fight.T;
  $('hp').style.width=left+'%';$('hv').textContent=left?`${r1(left)}% HP left`:`Cleared in ${big(Math.max(1,b.hp/d))} sec`;$('hv').className=left?'':'up';hpLeft=left}

const PAGES={
check:['Boss check',()=>{const b=boss(),d=dps(),bs=base(),p=chosen(),w=weights(),mx=Math.max(.1,w[0][1]),n=needed(),win=d*T()>=b.hp,left=Math.max(0,1-d*T()/b.hp)*100;const reach=BOSSES.map(x=>dps(p,null,x,bs)*T()>=x.hp);const set=BOSSES.map((x,i)=>[x,reach[i]]).filter(x=>x[0].kind===filter.set),ok=set.filter(x=>x[1]).length;
  return `<section class="verdict"><div class="head"><div><p>${esc(b.group)}${S.build?', using your test set':''}</p><h1>${esc(b.name)} ${win?'goes down':'survives'}</h1></div></div><div class="hp">${bar('hp',left)}</div>
  ${kf([[win?'Clear time':'HP left',win?big(Math.max(1,b.hp/d))+' sec':r1(left)+'%',win?'up':''],['Your damage per sec',big(d)],['Needed per sec',big(b.hp/T())],['Boss HP',big(b.hp)],['Defense',b.def.toLocaleString('en-US')],['Evasion',b.eva]])}
  ${S.k?'':`<p class="s">This is a rough estimate. <a href="#character">Calibrate it with a real fight</a> to make it accurate.</p>`}</section>
  <section class="two"><div class="card"><div><h3>What adds the most damage</h3><small>Gain from 10% more of each, or the amount shown</small></div><div>${w.map(([k,v])=>`<div class="w"><span>${STATS[k][0]}${STATS[k][1]?'':' +'+STATS[k][2].toLocaleString('en-US')}</span><div>${bar('w'+k,Math.max(0,v/mx*100))}</div><span class="num">${pct(v)}</span></div>`).join('')}</div></div>
  <div class="card"><div><h3>${win?'You have enough':'What it takes to win'}</h3><small>${win?`This set does ${(x=>x<100?x.toFixed(1):big(x))(d*T()/b.hp)}x the damage you need.`:n.length?'Any one of these alone':'No single stat closes this gap. You need gains in several.'}</small></div>${win||!n.length?'':`<div class="lines">${n.slice(0,8).map(([k,v])=>`<div><span>${STATS[k][0]}</span><b class="num">+${Math.ceil(v).toLocaleString('en-US')}${STATS[k][1]}</b></div>`).join('')}</div>`}</div></section>
  <section class="card"><div class="head"><div><h3>Within reach</h3><small>${ok} of ${set.length} cleared inside ${T()} sec</small></div>${seg('set',{chapter:'Chapters',world:'World Boss'},filter.set)}</div><div class="ladder">${set.map(([x,y])=>`<button class="${y?'yes':''}" data-a="boss" data-id="${x.id}" aria-pressed="${x.id===S.boss}" aria-label="${esc(x.group+' '+x.name)}${y?', within reach':''}" title="${esc(x.name)}">${x.id.slice(1)}</button>`).join('')}</div></section>`}],
build:['Auto build',()=>{const L=lineup(),c=chosen(),d0=dps(worn()),d1=dps(c),g=d0?(d1/d0-1)*100:0;
  return `${head('Auto build','Finds the strongest set from everything you own for the boss above.',`${S.build?'<button data-a="clear">Back to worn</button><button data-a="apply">I equipped this</button>':''}<button class="p" data-a="opt">Find best set</button>`)}
  <section class="card">${kf([['Worn now',big(d0)],[S.build?'Test set':'Same set',big(d1)],['Change',pct(g),tone(g)]])}</section>
  <section>${table(['Slot','Item','Stats','#Lock'],L.map(s=>{const mine=S.items.filter(q=>same(q,s.like)),p=s.now,id=s.key.replace(/\W/g,'');return `<tr><td style="white-space:nowrap">${esc(s.key)}</td><td style="width:240px">${mine.length?`<select id="pick${id}" data-c="pick" data-k="${esc(s.key)}" aria-label="Item for ${esc(s.key)}" style="width:216px">${opt('','Empty',p?.id||'')}${mine.map(q=>opt(q.id,q.name,p?.id)).join('')}</select>`:'<small>Nothing added</small>'}</td><td class="s">${p?statText(p):''}${p&&!p.on?'<br><b class="up">Swap in</b>':''}</td><td class="num"><input type="checkbox" id="lk${id}" data-c="lock" data-k="${esc(s.key)}" aria-label="Lock ${esc(s.key)}" ${S.lock.includes(s.key)?'checked':''}></td></tr>`}))}</section>
  <section class="card"><div class="head"><h3>Saved sets</h3><div class="row"><input id="ps-n" placeholder="Set name" aria-label="Set name" style="width:200px"><button data-a="saveset">Save this set</button></div></div>${S.presets.length?`<div class="lines">${S.presets.map((q,i)=>`<div><span>${esc(q.name)}</span><span class="row"><span class="num">${big(dps(byId(q.ids)))} per sec</span><button class="m" data-a="loadset" data-i="${i}">Load</button><button class="i" data-a="delset" data-i="${i}" aria-label="Delete ${esc(q.name)}">${BIN}</button></span></div>`).join('')}</div>`:'<p class="s">Save a set to compare it later.</p>'}</section>`}],
whatif:['What if',()=>{const now=dps(),ex=Object.fromEntries(Object.entries(trial).filter(x=>x[1])),b=boss(),then=dpsShift(ex),g=now?(then/now-1)*100:0,left=(1-then*T()/b.hp)*100;
  return `${head('What if','Shift stats around without touching your character. Use a minus to take some away.','<button data-a="wiclear">Clear</button>')}<section class="card">${kf([['Now',big(now)],['After',big(then)],['Change',pct(g),tone(g)],[esc(b.name),left<=0?'Cleared':r1(left)+'% left',left<=0?'up':'']])}</section>${sheet('wi-',k=>trial[k]||'',k=>k==='atk'?'Flat Attack':null)}`}],
scan:['Scan',()=>{const canShare=!!navigator.mediaDevices?.getDisplayMedia,m=scan.mode;
  const help={char:['Open the Character screen',scan.place==='battle'?'Do it while hunting, so your skills and buffs count. Scroll the list under your character, top to bottom.':'Do it in the Pet Walkway, where no buffs are running. Scroll the list under your character, top to bottom.'],item:['Open one item','Make sure its options are showing.'],comp:['Open one companion','Make sure its equip stat is showing.'],art:['Open your artifacts','Names are matched, then you set the awakening.']}[m];
  const rows=scan.rows.map((r,i)=>`<div class="row srow"><select id="sr-k${i}" data-c="srk" data-i="${i}" aria-label="Stat ${i+1}">${statOpts(r.k)}</select><input id="sr-v${i}" data-c="srv" data-i="${i}" aria-label="Amount ${i+1}" inputmode="decimal" value="${esc(show(r.v))}"><button class="i" data-a="srdel" data-i="${i}" aria-label="Remove">${BIN}</button>${r.low?'<span class="dn">Check this one</span>':r.top>r.lo?`<small>${scan.place==='battle'?`moves between ${r.lo.toLocaleString('en-US')} and ${r.top.toLocaleString('en-US')}, using the middle`:'read more than one way, using the most common'}</small>`:m==='char'&&sheetNow()[r.k]&&Math.abs(sheetNow()[r.k]-r.v)>.001?`<small>was ${(+sheetNow()[r.k]).toLocaleString('en-US')}</small>`:''}</div>`).join('');
  const found=m==='art'?scan.arts.map((a,i)=>`<div class="row srow"><span class="nm">${esc(a.name)}</span><select data-c="sra" id="sr-a${i}" data-i="${i}" aria-label="Awakening of ${esc(a.name)}" style="width:150px">${Array.from({length:a.max+1},(_,q)=>opt(q,'Awakening '+q,a.lvl)).join('')}</select><button class="i" data-a="srdel" data-i="${i}" aria-label="Remove">${BIN}</button></div>`).join(''):rows;
  const miss=m==='char'&&scan.rows.length?Object.keys(STATS).filter(k=>!['atkPct','main','sub','sl1','sl2','critRes','tolIgn','compDur','cdSec','cp','atkPct'].includes(k)&&!scan.rows.some(r=>r.k===k)):[];
  return `${head('Scan','Reads your stats from a picture of the game. You check everything before it saves.')}<section><div class="row" style="gap:12px">${seg('smode',MODES,m)}${m==='char'?seg('splace',{town:'In town',battle:'In battle'},scan.place):''}</div>
  <div class="card" id="drop"><h3>${help[0]}</h3><p>${help[1]}</p><div class="row">${canShare&&!cap?'<button class="p" data-a="sshare">Share game</button>':''}${cap?`<button class="p" data-a="sgrab">Scan now</button><button data-a="sauto" aria-pressed="${!!timer}">${timer?'Stop repeating':'Keep scanning'}</button><button data-a="sstop">Stop sharing</button>`:''}<button data-a="spick">Choose picture</button><input type="file" id="sfile" accept="image/*" multiple hidden></div><p class="s">Or take one with Win+Shift+S and press Ctrl+V here.</p><div class="scanbar ${scan.busy?'go':''}"><i></i></div><p id="smsg" role="status">${esc(scan.msg||'Nothing scanned yet.')}</p></div></section>
  ${scan.seen||scan.rows.length?`<section class="card"><div class="head"><h3>Check what it read</h3><div class="row"><button data-a="srclear">Clear</button><button class="p" data-a="srsave">${m==='char'?'Save stats':m==='art'?'Save artifacts':'Add to gear'}</button></div></div>${m==='item'?`<div class="g">${field('sr-name','Name',scan.name,'placeholder="Optional"')}${sel('sr-slot','Slot',opt('','Choose a slot',scan.slot)+SLOTS.map(x=>opt(x,x,scan.slot)).join(''))}</div>`:m==='comp'?`<div class="g">${sel('sr-name','Companion',opt('','Choose one',scan.name)+Object.keys(COMPANIONS).map(x=>opt(x,x,scan.name)).join(''))}${sel('sr-tier','Job tier',COMP_TIERS.map((t,i)=>opt(i,t,scan.tier??2)).join(''))}${field('sr-lvl','Level',scan.lvl||1)}</div>`:''}${m==='char'&&scan.info?`<p>${esc([scan.info.cls,scan.info.lv?'level '+scan.info.lv:''].filter(Boolean).join(', '))} found</p>`:''}${m==='char'?statCheck():''}<div class="srows">${found||`<p>No ${m==='art'?'artifact names':'stats'} found. Try a sharper or closer picture.</p>`}</div>${miss.length?`<p class="s">Not seen yet: ${miss.map(k=>STATS[k][0]).join(', ')}.</p>`:''}${m==='art'?'':'<div class="row"><button data-a="sradd">Add a stat</button></div>'}</section>`:''}
  <section class="card"><div class="head"><div><h3>Scan report</h3><small>${log.length?`${log.filter(x=>x.type==='scan').length} scans and ${log.filter(x=>x.type==='save').length} saves logged`:'Nothing logged yet'}</small></div><div class="row"><button data-a="logclear">Clear log</button><button data-a="logcopy">Copy as text</button><button class="p" data-a="logdl">Download report</button></div></div><input id="lognote" aria-label="Notes" placeholder="What looked wrong? Optional"><p class="s">The download includes the pictures from this visit, so get it before you refresh.</p><textarea id="logbox" aria-label="Report text" hidden></textarea></section>`}],
character:['Character',()=>`${head('Character','Use the numbers from your stats screen, out of battle, with your worn gear on.','<a href="#scan">Scan them instead</a>')}
  <section class="card"><div class="g">${sel('c-cls','Class',opt('','Choose a class',S.cls)+Object.keys(CLASSES).map(c=>opt(c,c,S.cls)).join(''))}${field('c-lv','Level',S.lv)}</div>${S.cls&&CLASSES[S.cls]?`<small>Main stat ${CLASSES[S.cls][0]}, sub stat ${CLASSES[S.cls][1]}</small>`:''}</section>
  ${sheet('st-',k=>S.ch[k]??'')}<p class="s">Attack bonus is the total from your weapon and everything else. It makes weapon swaps more exact. You can type numbers the way the game shows them, like 720M 717K.</p>
  ${sheet('st-',k=>S.ch[k]??'',null,{body:'Survival',more:'Other',levels:'Skill levels'})}${sheet('st-',k=>S.ch[k]??'',null,{raw:'Raw stats',gain:'Gains'})}
  ${battleCard()}
  <section class="card"><div class="head"><div><h3>Calibrate with a real fight</h3><small>${S.k?esc(S.kNote):'Fight any boss with your worn gear, then enter the damage you dealt.'}</small></div><div class="row">${S.k?'<button data-a="uncal">Clear</button>':''}<button class="p" data-a="cal">Calibrate</button></div></div><div class="g">${bossSel('cal-b')}${field('cal-d','Damage dealt','','placeholder="45.2B"')}${field('cal-t','Seconds fought','','placeholder="60"')}</div></section>
  <section class="card"><h3>Fight assumptions</h3><div class="g">${field('f-basicShare','Damage from basic attacks (%)',S.fight.basicShare)}${field('f-stun','Time boss is stunned (%)',S.fight.stun)}${field('f-artSlots','Artifact slots open',S.fight.artSlots)}${field('f-compSlots','Companion slots open',S.fight.compSlots)}</div></section>`],
gear:['Equipment',()=>{const G=S.items.filter(p=>p.kind==='gear'),g=G.filter(p=>filter.gear==='All'||p.slot===filter.gear);
  return `${head('Equipment','Add what you own and mark what you wear now. The percentage is what wearing or swapping to it does for you.')}
  <section><div class="slots"><button data-a="slot" data-v="All" aria-pressed="${filter.gear==='All'}"><small>All slots</small><b>${G.length} item${G.length===1?'':'s'}</b></button>${SLOTS.map(s=>{const o=G.find(p=>p.slot===s&&p.on);return `<button data-a="slot" data-v="${s}" aria-pressed="${filter.gear===s}"><small>${s}</small><b>${o?esc(o.name):'Empty'}</b></button>`}).join('')}</div></section>
  <section>${adder('gear','Add an item',`<div class="g">${field('g-name','Name','','placeholder="Optional"')}${sel('g-slot','Slot',SLOTS.map(s=>opt(s,s,filter.gear)).join(''))}</div><div class="g six">${[0,1,2,3,4,5].map(i=>`<div class="f"><label for="g-k${i}">Stat ${i+1}</label><select id="g-k${i}">${statOpts('')}</select><input id="g-v${i}" aria-label="Amount for stat ${i+1}" inputmode="decimal" placeholder="Amount"></div>`).join('')}</div><div class="row"><button class="p" data-a="addgear">Add item</button></div>`,!G.length)}${list(g,'Nothing here yet','Add an item, or scan one from the game.')}</section>`}],
weapons:['Weapons',()=>{const W=S.items.filter(p=>p.kind==='weapon');return `${head('Weapons','Attack comes from rarity, tier and level.')}<section>${adder('weapon','Add a weapon',`<div class="g">${sel('w-r','Rarity',RARITY.map(r=>opt(r,r,'Unique')).join(''))}${sel('w-t','Tier',[4,3,2,1].map(t=>opt(t,'T'+t,4)).join(''))}${field('w-l','Level',1)}</div><div class="row"><button class="p" data-a="addwep">Add weapon</button></div>`,!W.length)}${W.length?list(W):''}</section>
  <section><h3>All weapons</h3><p class="s">Equipped Attack at level 1.</p>${table(['Rarity','#T4','#T3','#T2','#T1'],RARITY.map(r=>`<tr><td>${r}</td>${[0,1,2,3].map(i=>`<td class="num">${WEAPONS[r][i]?WEAPONS[r][i].toLocaleString('en-US')+'%':''}</td>`).join('')}</tr>`))}</section>`}],
companions:['Companions',()=>{const C=S.items.filter(p=>p.kind==='comp');return `${head('Companions','Main and sub companions both give their equip stat. The main one\'s own attacks are not counted yet.')}
  <section>${adder('comp','Add a companion',`<div class="g">${sel('k-n','Companion',Object.keys(COMPANIONS).map(c=>opt(c,c,'Night Lord')).join(''))}${sel('k-t','Job tier',COMP_TIERS.map((t,i)=>opt(i,t,2)).join(''))}${field('k-l','Level',1)}${sel('k-k','Equip stat',statOpts('boss'))}${field('k-v','Equip amount','')}</div><div class="row"><button class="p" data-a="addcomp">Add companion</button></div>`,!C.length)}${C.length?list(C):''}</section>
  <section><h3>All companions</h3><p class="s">Equip stat from 2nd job up. Earlier ones give flat Attack.</p>${table(['Companion','Equip stat','Good to know'],Object.entries(COMPANIONS).map(([n,k])=>`<tr><td>${n}</td><td>${k==='normal'?'Normal Monster Damage':k?STATS[k][0]:'Not listed'}</td><td class="s">${COMP_TIP[n]}</td></tr>`))}</section>`}],
artifacts:['Artifacts',()=>{const own=n=>S.items.find(p=>p.kind==='art'&&p.name===n),w=worn(),now=dps(w);
  const rows=ARTIFACTS.filter(a=>filter.art==='All'||(filter.art==='Owned'?own(a[0]):a[1]===filter.art));
  return `${head('Artifacts',`Tick what you own. Gains are against ${esc(boss().name)} in ${T()} sec.`)}<section>${seg('art',{All:'All',Owned:'Owned',Epic:'Epic',Unique:'Unique',Legendary:'Legendary'},filter.art)}
  ${rows.length?`<div class="cards">${rows.map(a=>{const o=own(a[0]),i=ARTIFACTS.indexOf(a),mx=a[1]==='Legendary'?7:5,p=o||{kind:'art',slot:'Artifact',name:a[0],lvl:0},rest=w.filter(x=>x.name!==a[0]||x.kind!=='art');const alone=now?(dps([...rest,p])/dps(rest)-1)*100:0;
  return `<article class="item art ${o?.on?'on':''}"><h3><span>${esc(a[0])}</span>${a[4].length?delta(alone):''}</h3><small><span class="dot" style="background:var(--${a[1].toLowerCase()})"></span>${a[1]}</small><div class="body">${esc(a[3])}<br><small>Owned: ${esc(a[2])}${a[5]?'. '+esc(a[5]):''}</small></div><div class="row"><label class="own" for="own${i}"><input type="checkbox" id="own${i}" data-c="own" data-i="${i}" ${o?'checked':''}>Own</label>${o?`<select id="aw${i}" data-c="aw" data-i="${i}" aria-label="Awakening of ${esc(a[0])}" style="width:72px;flex:none">${Array.from({length:mx+1},(_,q)=>opt(q,q,o.lvl)).join('')}</select><button class="m" data-a="wear" data-id="${esc(o.id)}" aria-pressed="${o.on}">${o.on?'Worn':'Not worn'}</button>`:''}</div></article>`}).join('')}</div>`:empty('None ticked yet','Choose All to see every artifact.')}</section>`}],
hero:['Hero Power',()=>{const p=chosen(),now=dps(p),R=RARITY.slice(2,6);
  return `${head('Hero Power',`What a top roll of each ability line is worth against ${esc(boss().name)}.`)}<section>${table(['Line',...R.map(r=>'#'+r)],Object.entries(ABILITY).map(([k,v])=>[k,v,now?dps(p,{[k]:v[5][1]})/now:0]).sort((a,b)=>b[2]-a[2]).map(([k,v])=>`<tr><td>${STATS[k][0]}</td>${v.slice(2).map(x=>`<td class="num">${x?`${delta(now?(dps(p,{[k]:x[1]})/now-1)*100:0)}<br><small>${x[0].toLocaleString('en-US')} to ${x[1].toLocaleString('en-US')}${STATS[k][1]}</small>`:''}</td>`).join('')}</tr>`))}<p class="s">Lines that add no boss damage are left out.</p></section>`}],
enhance:['Enhance',()=>{const p=chosen(),now=dps(p),lv=+S.lv||1,a=form.sfA??10,b=form.sfB??12,m=parse(form.sfM??0),s=parse(form.sfS??0),k=form.sfK||'boss',A=STAR[a],B=STAR[b],dm=m*(B[0]-A[0])/100,ds=s*(B[1]-A[1])/100,g=now?(dps(p,k==='atk'?{atk:dm+ds}:{atk:dm,[k]:ds})/now-1)*100:0;
  return `${head('Enhance')}<section class="card"><div><h3>Star Force</h3><small>Enter the item's options without the Star Force bonus</small></div><div class="g">${sel('sf-a','From star',STAR.map((_,i)=>opt(i,i,a)).join(''))}${sel('sf-b','To star',STAR.map((_,i)=>opt(i,i,b)).join(''))}${field('sf-m','Main option Attack',form.sfM??'')}${sel('sf-k','Sub option',statOpts(k))}${field('sf-s','Sub option amount',form.sfS??'')}</div>${kf([['Main option boost',`${A[0]}% to ${B[0]}%`],['Sub option boost',`${A[1]}% to ${B[1]}%`],['Your damage',pct(g),tone(g)]])}</section>
  <section><h3>Special potential by slot</h3><p class="s">First line value, and the gain against ${esc(boss().name)}.</p>${table(['Slot','Special stat','#Unique','#Legendary','#Mystic'],POTENTIAL.map(([sl,l,k,v])=>`<tr><td>${sl}</td><td>${l}</td>${v.slice(1).map(x=>`<td class="num">${x[0]}${k&&now?`<br>${delta((dps(p,k==='mainLv'?{main:x[0]*lv}:{[k]:x[0]})/now-1)*100)}`:''}</td>`).join('')}</tr>`))}</section>
  <section><h3>Star Force rates</h3>${table(['Star','#Main','#Sub','#Success','#Destroy'],STAR.slice(1).map((r,i)=>`<tr><td>${i+1}</td>${r.map(x=>`<td class="num">${x}%</td>`).join('')}</tr>`))}</section>`}],
skills:['Skills',()=>`${head('Skills','Level 1 values, for reference.',`<select id="flt-skill" aria-label="Class" style="width:220px">${Object.keys(SKILLS).map(c=>opt(c,c,filter.skill)).join('')}</select>`)}${S.cls&&!SKILLS[S.cls]?`<p class="s">The wiki has no skill list for ${esc(S.cls)} yet.</p>`:''}<section>${table(['Level','Skill','Type','Effect'],SKILLS[filter.skill].map(r=>`<tr><td>${r[0]==='0'?'Start':r[0]}</td><td><b>${esc(r[2])}</b></td><td class="s">${r[1]==='A'?'Active':'Passive'}</td><td class="s">${esc(r[3])}</td></tr>`))}</section>`],
data:['Data and backup',()=>`${head('Data and backup','Everything you enter stays in this browser. Copy a backup to move it to another device.')}<section class="card"><textarea id="bk" aria-label="Backup text" placeholder="Paste a backup here, then choose Restore"></textarea><div class="row"><button class="p" data-a="copy">Copy backup</button><button data-a="restore">Restore</button><button data-a="blank">Start empty</button></div></section>
  <section><h3>What the numbers leave out</h3><p>Party raids such as Zakum, Horntail and Pink Bean use an extra adjustment Nexon has not published in full, so they are not listed. Survival, set effects and companion attacks are not counted either. The miss chance between equal and 100 points of Evasion over Accuracy is assumed to rise evenly to 70%.</p></section>
  <section><h3>Sources</h3><p>Damage formula and stat rules: <a href="https://maplestoryidle.nexon.com/en/guide">Nexon's Battle System Guide</a>, updated November 26, 2026.</p><p>Weapons, artifacts, companions, skills, abilities, potential and Star Force: <a href="https://idle.maplestorywiki.net/">MapleStory Idle RPG Wiki</a>, shortened and reworked, shared under <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/">CC BY-NC-SA 3.0</a>.</p><p>Boss HP, Defense and Evasion: <a href="https://mapleidle.gg/database/chapters">MapleIdle.gg</a>, updated December 18, 2026.</p><p>This is a personal fan project, not made or endorsed by Nexon. MapleStory names belong to Nexon.</p></section>`]
};
function sheet(pre,val,name,G={core:'Attack',dmg:'Damage',hit:'Crit, range and speed'}){return `<section class="sheet">${Object.entries(G).map(([g,t])=>`<div class="card"><h3>${t}</h3><div class="lines">${Object.entries(STATS).filter(x=>x[1][3]===g).map(([k,s])=>`<div><label for="${pre+k}">${name?.(k)||s[0]}${s[1]?'&nbsp;<small>%</small>':''}</label><input id="${pre+k}" value="${esc(show(val(k)))}" inputmode="decimal" placeholder="0"></div>`).join('')}</div></div>`).join('')}</section>`}
function battleCard(){const ks=['atk','damage','amp','boss','basic','skill','final','critRate','critDmg','min','max','pen','speed','statProp'];
  return `<section class="card"><div class="head"><div><h3>Town and battle</h3><small>${S.bat?'Gear swaps start from your town stats. Boss damage uses your battle stats.':'Scan the same list during a fight, so your skills and buffs count toward boss damage.'}</small></div><div class="row">${S.bat?'<button data-a="batclear">Remove battle</button>':'<button class="p" data-a="batscan">Scan in battle</button>'}</div></div>${S.bat?`<div class="scroll"><table><thead><tr><th>Stat</th><th class="num">Town</th><th class="num">Battle</th></tr></thead><tbody>${ks.map(k=>`<tr><td>${STATS[k][0]}</td><td class="num">${k==='atk'?big(+S.ch[k]||0):(+S.ch[k]||0).toLocaleString('en-US')+STATS[k][1]}</td><td class="num">${S.bat[k]==null?'':k==='atk'?big(S.bat[k]):(+S.bat[k]).toLocaleString('en-US')+STATS[k][1]}</td></tr>`).join('')}</tbody></table></div>`:''}</section>`}
// Stat Prop. Damage is 1% per 100 main stat and 0.25% per 100 sub stat, so the three numbers prove each other.
const PAIR={str:'dex',dex:'str',int:'luk',luk:'dex'};
function mainOf(rows,cls){const g=k=>+(rows.find(r=>r.k===k)?.v)||0;const top=['str','dex','int','luk'].sort((a,b)=>g(b)-g(a))[0];if(!g(top))return null;const c=CLASSES[cls]?.map(x=>x.toLowerCase());const ok=c&&c[0]===top;return {top,sub:ok?c[1]:PAIR[top],main:g(top),subV:g(ok?c[1]:PAIR[top]),ok:!!ok}}
const sheetNow=()=>(scan.place==='battle'?S.bat:S.ch)||{};
function statCheck(){const x=mainOf(scan.rows,scan.info?.cls||S.cls),sp=+(scan.rows.find(r=>r.k==='statProp')?.v)||0;if(!x||!sp)return '';const want=x.main/100+x.subV/400,ok=Math.abs(want-sp)<.15;
  return `<p class="s">${ok?`<span class="up">${x.top.toUpperCase()} and Stat Prop. Damage match the game's own math.</span>`:`<span class="dn">${x.top.toUpperCase()} and Stat Prop. Damage do not agree. Check those numbers.</span>`}</p>`}
function dpsShift(ex){const s=copy(base());for(const p of chosen())p.kind==='art'?putArtifact(s,p,boss(),T()):put(s,p.stats);const pos={},neg={};for(const k in ex)ex[k]>0?pos[k]=ex[k]:neg[k]=-ex[k];put(s,neg,-1);put(s,pos);return K()*power(finish(s,boss()),boss(),S.fight)}
function lineup(){const L=[],cur=chosen();const add=(kind,slot,n,label)=>{const mine=cur.filter(p=>p.kind===kind&&p.slot===slot);for(let i=0;i<n;i++)L.push({key:n>1?`${label} ${i+1}`:label,like:{kind,slot},now:mine[i]||null})};
  add('weapon','Weapon',1,'Weapon');SLOTS.forEach(s=>add('gear',s,1,s));add('comp','Companion',+S.fight.compSlots||1,'Companion');add('art','Artifact',+S.fight.artSlots||1,'Artifact');return L}

// ---- drawing
const cur=()=>PAGES[location.hash.slice(1)]?location.hash.slice(1):'check';
function draw(fresh){const c=cur(),f=document.activeElement?.id;document.body.dataset.page=c;
  if(!$('pill'))$('nav').innerHTML='<div id="pill"></div>'+Object.entries(NAV).map(([g,ks])=>`<span>${g}</span>${ks.map(k=>`<a href="#${k}" id="nav-${k}">${ico(k)}${PAGES[k][0]}</a>`).join('')}`).join('');
  document.querySelectorAll('#nav a').forEach(a=>a.id==='nav-'+c?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('pill').style.transform=`translateY(${$('nav-'+c).offsetTop}px)`;
  hero();const v=$('view');v.classList.toggle('new',!!fresh);
  v.innerHTML=(S.sample&&c!=='scan'?`<div class="note"><span>These are made-up sample stats.</span><button class="p" data-a="blank">Enter mine</button></div>`:'')+PAGES[c][1]();
  if(f&&$(f)&&v.contains($(f)))$(f).focus({preventScroll:true});settle()}
const menu=o=>{document.body.classList.toggle('open',o);$('menu').setAttribute('aria-expanded',document.body.classList.contains('open'))};
let tt;const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)};
const commit=m=>{save();draw();if(m)toast(m)};
const wearable=(p,quiet)=>{const pool=S.items.filter(x=>x.on&&same(x,p));if(pool.length>=slotsOf(p))pool[0].on=false;p.on=true};
const clampInt=(v,lo,hi)=>Math.max(lo,Math.min(hi,Math.round(parse(v))||lo));
const ACT={
  menu:()=>menu(), theme:()=>{const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;r.dataset.theme=dark?'light':'dark';try{localStorage.setItem('boss-check-theme',r.dataset.theme)}catch{}},
  batclear:()=>{S.bat=null;commit('Battle stats removed')}, batscan:()=>{scan.mode='char';ACT.splace({v:'battle'});location.hash='scan'},
  slot:d=>{filter.gear=d.v;draw()},
  logcopy:async()=>{const t=report();$('logbox').value=t;$('logbox').hidden=false;try{await navigator.clipboard.writeText(t);toast('Report copied. Paste it to Claude')}catch{$('logbox').select();toast('Select the text and copy it')}},
  logdl:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([reportHtml()],{type:'text/html'}));a.download='scan-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Report downloaded')},
  logclear:()=>{log=[];pics.clear();saveLog();draw();toast('Log cleared')},
  splace:d=>{const m=scan.mode;ACT.smode({v:m});scan.place=d.v;draw()},
  smode:d=>{scan={mode:d.v,place:scan.place,rows:[],arts:[],name:'',slot:'',msg:'',busy:false,seen:false};stopLoop();draw()},
  spick:()=>$('sfile').click(),
  sshare:async()=>{try{const st=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:10}});cap=document.createElement('video');cap.srcObject=st;cap.muted=true;await cap.play();st.getVideoTracks()[0].onended=()=>{ACT.sstop()};scan.msg='Sharing. Press Keep scanning, then go to the game.'}catch{scan.msg='The window was not shared. You can paste a screenshot instead.'}draw()},
  sgrab:()=>{if(cap?.videoWidth)readPic(cap,cap.videoWidth,cap.videoHeight)},
  sauto:()=>{if(timer){stopLoop();scan.msg='Stopped. Check the results, then save.'}else{openDot();startLoop();scan.msg='Scanning. Watch the small circle: green means scroll to the next part.'}draw()},
  sstop:()=>{cap?.srcObject?.getTracks().forEach(t=>t.stop());cap=null;stopLoop();if(cur()==='scan')draw()},
  srdel:d=>{(scan.mode==='art'?scan.arts:scan.rows).splice(d.i,1);draw()}, sradd:()=>{scan.rows.push({k:'',v:''});draw()},
  srclear:()=>ACT.smode({v:scan.mode}),
  srsave:()=>{const m=scan.mode,good=scan.rows.filter(r=>r.k&&(+r.v||r.v===0));
    if(m==='art'){if(!scan.arts.length)return toast('No artifacts to save');for(const a of scan.arts){const o=S.items.find(p=>p.kind==='art'&&p.name===a.name);if(o)o.lvl=a.lvl;else S.items.push({id:newId(),kind:'art',slot:'Artifact',name:a.name,lvl:a.lvl,stats:{},on:false})}}
    else if(!good.length&&!(m==='char'&&scan.info))return toast('No stats to save yet');
    else if(m==='char'){if(S.sample)S={...BLANK(),boss:S.boss};if(scan.info?.cls)S.cls=scan.info.cls;if(scan.info?.lv)S.lv=scan.info.lv;const x=mainOf(scan.rows,S.cls),to=scan.place==='battle'?(S.bat={}):S.ch;if(x){to.main=x.main;to.sub=x.subV;if(!x.ok)S.cls=''}for(const r of good)to[r.k]=+r.v;if(SKILLS[S.cls])filter.skill=S.cls}
    else{const stats={};for(const r of good)stats[r.k]=(stats[r.k]||0)+ +r.v;if(m==='item'){if(!scan.slot)return toast('Choose the slot first');S.items.push({id:newId(),kind:'gear',slot:scan.slot,name:scan.name.trim()||scan.slot,stats,on:false})}
      else{if(!scan.name)return toast('Choose the companion first');S.items.push({id:newId(),kind:'comp',slot:'Companion',name:scan.name,tier:+(scan.tier??2),lvl:scan.lvl||1,stats,on:false})}}
    logSave();const next=m==='char'&&scan.place==='town'&&!S.bat?'battle':scan.place;const n=m==='char'?good.length+' stats saved':m==='art'?'Artifacts saved':'Added. Mark it as worn if you wear it now';scan={mode:m,place:next,rows:[],arts:[],name:'',slot:'',msg:(next!==scan.place?'Town stats saved. Now scan the same list in battle.':n+'. Ready for the next one.')+(m==='char'&&!S.cls?' Your class is not set. Scan your Player Info window, or pick it on the Character page.':''),busy:false,seen:false};commit(n)},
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
  restore:()=>{try{const o=JSON.parse($('bk').value);if(o.addStats&&o.ch){if(S.sample)S={...BLANK(),boss:S.boss};for(const k of ['cls','lv'])if(o[k])S[k]=o[k];const num=x=>Object.fromEntries(Object.entries(x||{}).filter(([k,v])=>STATS[k]&&isFinite(v)).map(([k,v])=>[k,+v]));Object.assign(S.ch,num(o.ch));if(o.bat)S.bat=num(o.bat);S.k=0;return commit('Stats added')}if(!valid(o))throw 0;S=o;commit('Backup restored')}catch{toast('That text is not a backup from this site')}},
  blank:()=>{if(!S.sample&&!form.sure){form.sure=1;setTimeout(()=>form.sure=0,5000);return toast('This erases your data. Choose Start empty again to confirm')}form={};trial={};S=BLANK();save();if(cur()==='character')draw(1);else location.hash='character'}
};
// Scan log: what the reader saw, what it made of it, and what was changed by hand before saving.
const LOGKEY='boss-check-log', pics=new Map();let log=[];try{log=JSON.parse(localStorage.getItem(LOGKEY))||[]}catch{}
if(!Array.isArray(log))log=[];
const saveLog=()=>{log=log.slice(-40);while(log.length){try{localStorage.setItem(LOGKEY,JSON.stringify(log));return}catch{log.shift()}}try{localStorage.removeItem(LOGKEY)}catch{}};
const stamp=()=>new Date().toLocaleString('en-CA',{hour12:false});
function logScan(src,w,h,ws,mode,got,ms){const sig=mode+JSON.stringify(got),prev=log.at(-1);if(prev?.sig===sig&&timer){prev.repeat=(prev.repeat||1)+1;return saveLog()}
  const id=newId();log.push({id,t:stamp(),type:'scan',mode,size:w+'x'+h,ms,cls:S.cls,via:src===cap||timer?'share':'picture',got,sig,
    text:Scan.rows(ws).map(r=>Math.round(r.m)+': '+r.w.map(x=>`${x.t}@${Math.round(x.x0)}(${Math.round(x.c)})`).join(' '))});
  try{const k=Math.min(1,1400/w),c=document.createElement('canvas');c.width=w*k;c.height=h*k;c.getContext('2d').drawImage(src,0,0,c.width,c.height);pics.set(id,c.toDataURL('image/jpeg',.75));if(pics.size>40)pics.delete(pics.keys().next().value)}catch{}
  saveLog()}
function logSave(){const m=scan.mode,first=new Map((scan.read||[]).map(r=>[r.k,r.v])),now=scan.rows.filter(r=>r.k);
  log.push({id:newId(),t:stamp(),type:'save',mode:m,name:scan.name,slot:scan.slot,saved:m==='art'?scan.arts.map(a=>a.name+' '+a.lvl):now.map(r=>`${r.k}=${r.v}`),
    changed:m==='art'?[]:now.filter(r=>first.has(r.k)&&first.get(r.k)!==+r.v).map(r=>`${r.k}: read ${first.get(r.k)}, saved ${r.v}`),added:m==='art'?[]:now.filter(r=>!first.has(r.k)).map(r=>`${r.k}=${r.v}`),removed:[...first.keys()].filter(k=>!now.some(r=>r.k===k))});saveLog()}
const report=()=>{const scans=log.filter(x=>x.type==='scan').length,sv=log.filter(x=>x.type==='save');
  return [`BOSS CHECK SCAN REPORT, ${stamp()}`,`Browser: ${navigator.userAgent}`,`Class: ${S.cls||'not set'}`,`Scans: ${scans}. Saves: ${sv.length}. Fixed by hand: ${sv.reduce((n,x)=>n+x.changed.length+x.added.length+x.removed.length,0)}`,`Notes: ${$('lognote')?.value||'none'}`,'',
  ...log.flatMap(x=>x.type==='scan'?[`--- SCAN ${x.t} [${x.mode}] ${x.size} ${x.via} ${x.ms}ms${x.repeat?' seen '+x.repeat+' times':''}`,`Got: ${x.got.join(', ')||'nothing'}`,...(x.text||[]),'']:x.type==='error'?[`--- ERROR ${x.t} [${x.mode}] ${x.what}`,'']:[`--- SAVE ${x.t} [${x.mode}] ${x.slot||''} ${x.name||''}`,`Saved: ${x.saved.join(', ')}`,`Changed by hand: ${x.changed.join('; ')||'none'}`,`Added by hand: ${x.added.join(', ')||'none'}`,`Removed: ${x.removed.join(', ')||'none'}`,''])].join('\n')};
const reportHtml=()=>`<!DOCTYPE html><meta charset="utf-8"><title>Boss Check scan report</title><body style="font:14px sans-serif;max-width:1000px;margin:20px auto"><pre style="white-space:pre-wrap">${esc(report())}</pre>${log.filter(x=>pics.has(x.id)).map(x=>`<h3>${esc(x.t)} ${esc(x.mode)}</h3><img style="max-width:100%" src="${pics.get(x.id)}">`).join('')}`;
// Keep scanning: read as soon as the list stops moving, and show when it is fine to move on.
const NEED=['atk','def','hp','mp','critRate','critDmg','speed','str','dex','int','luk','statProp','takenDec','damage','amp','basic','skill','boss','normal','acc','eva','min','max','final'];
let pip=null,dot={},eye={};
function startLoop(){eye={};const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),350)'])));w.onmessage=tick;timer=w;setDot('wait','Looking','Open your stats list')}
function stopLoop(){if(timer)timer.terminate();timer=0;pip?.close();pip=null;setDot()}
// Always compare stills: a browser shrinks live video a little differently from a picture.
let still;function freeze(w,h){still??=document.createElement('canvas');if(still.width!==w||still.height!==h){still.width=w;still.height=h}still.getContext('2d').drawImage(cap,0,0);return still}
function tick(){if(!timer||scan.busy||!cap?.videoWidth)return;const w=cap.videoWidth,h=cap.videoHeight,now=performance.now();
  const go=async()=>{eye.at=now;const pic=document.createElement('canvas');pic.width=w;pic.height=h;pic.getContext('2d').drawImage(cap,0,0);const mine=scan;mine.live=true;setDot('wait','Hold still','Reading');await readPic(pic,w,h);if(!timer||mine!==scan)return;eye.read=mine.mode==='char'?Scan.look(pic,w,h):null;eye.n=mine.last||0;eye.tries=eye.n?(eye.tries||0)+1:0;eye.prev=null;
    // Scrolled while reading: say nothing yet, the next look reads the new part.
    const keys=mine.keys||'',same=keys&&keys===eye.keys;eye.keys=keys;
    if(eye.read&&!same&&Scan.moved(Scan.look(freeze(w,h),w,h),eye.read)>=MOVE){eye.tries=0;return setDot('wait','Hold still','Reading the new part')}
    if(eye.read&&eye.n&&eye.tries<2&&scan.rows.some(r=>r.low&&!r.edited))return go();judge()};
  if(scan.mode!=='char'){if(now-(eye.at||-9e9)>2500)go();return}
  const see=Scan.look(freeze(w,h),w,h);if(!see||!eye.read){if(now-(eye.at||-9e9)>900)go();return}
  const shift=Scan.moved(see,eye.prev),since=Scan.moved(see,eye.read);eye.prev=see;
  if(since<MOVE)return judge();
  if(shift>MOVE)return setDot('wait','Hold still','Let it settle');
  eye.tries=0;go()}
const MOVE=2;
function judge(){if(scan.mode!=='char')return eye.n?setDot('go','Got it','Come back to save it'):setDot('off','Nothing read','Open the right screen');
  if(!eye.n)return setDot('off','No stats here','Open your stats list');
  const miss=NEED.filter(k=>!scan.rows.some(r=>r.k===k)),end=scan.rows.some(r=>r.k==='slAll');
  if(!miss.length&&end)return setDot('done','All done','Come back and save');
  if(end&&miss.length)return setDot('go','Missed '+STATS[miss[0]][0],miss.length>1?`and ${miss.length-1} more, scroll back up`:'Scroll back up to it');
  setDot('go','Scroll down',`${scan.rows.length} stats so far`)}
function setDot(s,t='',u=''){dot={s,t,u};let d=$('dot');if(!s){d?.remove();return}if(pip){d?.remove();const b=pip.document.body;b.className=s;b.querySelector('b').textContent=t;b.querySelector('small').textContent=u;return}
  if(!d){d=document.createElement('div');d.id='dot';d.setAttribute('role','status');d.innerHTML='<i></i><span><b></b><small></small></span>';document.body.append(d)}d.className=s;if(d.querySelector('b').textContent!==t)d.querySelector('b').textContent=t;d.querySelector('small').textContent=u}
async function openDot(){if(!window.documentPictureInPicture)return;try{const w=await documentPictureInPicture.requestWindow({width:260,height:84});w.document.title='Boss Check';const st=w.document.createElement('style');st.textContent='*{box-sizing:border-box}body{margin:0;height:100vh;display:flex;align-items:center;gap:14px;padding:0 18px;background:#1d1f22;color:#f2f2f3;font:14px system-ui,sans-serif;overflow:hidden}i{width:34px;height:34px;border-radius:50%;flex:none;background:#777;transition:background .15s}b{display:block;font-size:16px}small{color:#a0a3aa}.wait i{background:#e0a02c;animation:p 1s infinite alternate}.go i,.done i{background:#2fc27f}.done i{box-shadow:0 0 0 5px #2fc27f55}.off i{background:#ee4b2b}@keyframes p{to{opacity:.45}}';w.document.head.append(st);w.document.body.innerHTML='<i></i><span><b></b><small></small></span>';pip=w;w.addEventListener('pagehide',()=>{pip=null;if(timer)setDot(dot.s,dot.t,dot.u)});setDot(dot.s||'wait',dot.t||'Looking',dot.u||'Open your stats list')}catch{pip=null}}
async function readPic(src,w,h){if(scan.busy)return;const my=scan,t0=performance.now();my.busy=true;my.msg='Reading the picture. The first one takes longer.';my.last=0;if(cur()==='scan'&&!my.live)draw();
  try{const ws=await Scan.read(src,w,h,my.mode);if(my!==scan)return;const c=CLASSES[S.cls]||[];const m=my.mode;let n=0,got=[];
    if(m==='art'){got=Scan.names(ws,ARTIFACTS.map(a=>a[0]));for(const g of got)if(!my.arts.some(a=>a.name===g)){const a=ARTIFACTS.find(x=>x[0]===g);my.arts.push({name:g,lvl:S.items.find(p=>p.kind==='art'&&p.name===g)?.lvl||0,max:a[1]==='Legendary'?7:5})}n=got.length;logScan(src,w,h,ws,m,got,Math.round(performance.now()-t0))}
    else{const r=Scan.stats(ws,{mainStat:c[0],subStat:c[1],item:m!=='char'});n=r.length;got=r.map(x=>x.k);logScan(src,w,h,ws,m,r.map(x=>`${x.k}=${x.v}${x.low?' (unsure)':''}`),Math.round(performance.now()-t0));if(m!=='char')my.read=r.map(x=>({k:x.k,v:x.v}));
      if(m==='char'){for(const x of r){let o=my.rows.find(y=>y.k===x.k);if(!o)my.rows.push(o={...x,seen:{}});if(o.edited)continue;if(x.low){if(!Object.keys(o.seen).length){o.v=x.v;o.low=true}continue}
        o.seen[x.v]=(o.seen[x.v]||0)+1;const z=Scan.settle(o.seen,my.place==='battle');Object.assign(o,{v:z.v,lo:z.lo,top:z.hi,low:false})}
        const info=Scan.player(ws,Object.keys(CLASSES));if(info){my.info={...my.info,...info};n=n||1}
        my.rows.sort((a,b)=>ORDER.indexOf(a.k)-ORDER.indexOf(b.k));my.read=[...(my.read||[]).filter(o=>!my.rows.some(y=>y.k===o.k&&!y.edited)),...my.rows.filter(y=>!y.edited).map(y=>({k:y.k,v:y.v}))]}
      else{my.rows=r;if(m==='item'){my.slot=Scan.slot(ws)||my.slot}else{my.name=Scan.names(ws,Object.keys(COMPANIONS)).sort((a,b)=>b.length-a.length)[0]||my.name;my.lvl=Scan.level(ws)||my.lvl}}}
    my.last=n;my.keys=got.join();my.seen=true;my.msg=`Found ${n} ${m==='art'?'artifact':'stat'}${n===1?'':'s'} in the last picture.${m==='char'&&n&&my.rows.length<25?' Keep scrolling the list.':''}`}
  catch(e){log.push({id:newId(),t:stamp(),type:'error',mode:my.mode,what:String(e?.message||e)});saveLog();my.msg='The text reader did not load. Check your connection and try again.'}
  finally{my.busy=false;if(my===scan&&cur()==='scan'&&!(timer&&/^sr-/.test(document.activeElement?.id)))draw()}}
async function readFiles(fs){for(const f of [...fs].filter(f=>f.type.startsWith('image/'))){try{const b=await createImageBitmap(f);await readPic(b,b.width,b.height)}catch{toast('That picture could not be opened')}}}
document.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith('image/'));if(!f.length)return;e.preventDefault();if(cur()!=='scan')location.hash='scan';readFiles(f)});
document.addEventListener('dragover',e=>{if(cur()==='scan'){e.preventDefault();$('drop')?.classList.add('over')}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop')?.classList.remove('over')});
document.addEventListener('drop',e=>{if(cur()==='scan'){e.preventDefault();$('drop')?.classList.remove('over');readFiles(e.dataTransfer.files)}});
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
  if(id==='flt-skill'){filter.skill=t.value;return draw()}
  if(id==='k-n'){$('k-k').value=STATS[COMPANIONS[t.value]]?COMPANIONS[t.value]:'';return}
  if(id==='k-t'){$('k-k').value=+t.value<2?'atk':STATS[COMPANIONS[$('k-n').value]]?COMPANIONS[$('k-n').value]:'';return}
  if(id.startsWith('sf-')){form['sf'+id[3].toUpperCase()]='ab'.includes(id[3])?+t.value:t.value;return setTimeout(draw)}
  if(d.c==='own'){const a=ARTIFACTS[d.i];const i=S.items.findIndex(p=>p.kind==='art'&&p.name===a[0]);if(i>=0){S.build=S.build?.filter(x=>x!==S.items[i].id)||null;S.items.splice(i,1)}else S.items.push({id:newId(),kind:'art',slot:'Artifact',name:a[0],lvl:0,stats:{},on:false});return go()}
  if(d.c==='aw'){S.items.find(p=>p.kind==='art'&&p.name===ARTIFACTS[d.i][0]).lvl=+t.value;return go()}
  if(d.c==='lock'){S.lock=t.checked?[...S.lock,d.k]:S.lock.filter(x=>x!==d.k);return save()}
  if(d.c==='pick'){const L=lineup();const s=L.find(x=>x.key===d.k),p=S.items.find(q=>q.id===t.value)||null;const o=L.find(x=>x!==s&&x.now&&x.now===p);if(o)o.now=s.now;s.now=p;S.build=L.map(x=>x.now?.id).filter(Boolean);return go()}
});
document.addEventListener('toggle',e=>{const k=e.target.dataset?.d;if(k)form['open_'+k]=e.target.open},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
addEventListener('hashchange',()=>{menu(false);draw(1);scrollTo(0,0)});
draw(1);
}
