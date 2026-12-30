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
const BLANK=()=>({...SAMPLE(),v:19,sample:false,cls:'',lv:'',ch:{min:65,max:100,critDmg:30},items:[],boss:'c1'});
let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch{}
S=valid(S)?fixed(S):SAMPLE();
function fixed(o){delete o.bat;
  // Before version 19 stars could land one row off, and items with similar names could share a slot. Move or drop those.
  if((o.v||0)<19&&o.slots){for(const n in o.slots)delete o.slots[n].star;const w=o.items.filter(p=>p.kind==='gear'&&p.on);w.forEach((a,i)=>w.slice(i+1).forEach(b=>{const A=o.slots[a.slot],B=o.slots[b.slot]||{};if(A&&!B.pot&&!B.scroll&&Scan.close(b.name,a.name)){o.slots[b.slot]={...B,...A};delete o.slots[a.slot]}}))}o.v=19;
  for(const p of o.items)if(p.slot==='Ring 1')p.slot='Ring';o.lock=o.lock.map(x=>x==='Ring 1'?'Ring':x);return o}
function valid(o){return !!(o&&o.ch&&o.fight&&Array.isArray(o.items)&&Array.isArray(o.presets)&&Array.isArray(o.lock))}
const ORDER=Object.keys(STATS);
const EMPTY=()=>({kind:'',rows:[],arts:[],gear:[],comps:[],info:null,feed:[],read:[],keys:'',msg:'',busy:false,seen:false});
let scan=EMPTY(),cap=null,timer=0;
// What was scanned but not saved yet survives a refresh.
const DRAFT='boss-check-draft',keep=()=>{try{localStorage.setItem(DRAFT,JSON.stringify({...scan,snap:'',busy:false,v:19}))}catch{}};
try{const d=JSON.parse(localStorage.getItem(DRAFT));if(d?.v===19)scan={...EMPTY(),...d,msg:'This is from your last visit and not saved yet.'}}catch{}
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
function weights(){const p=chosen(),now=dps(p);return Object.keys(STATS).filter(k=>STATS[k][2]&&(k!=='atkPct'||+S.ch.atkPct)).map(k=>[k,now?(dps(p,{[k]:STATS[k][2]})/now-1)*100:0]).sort((a,b)=>b[1]-a[1])}
function needed(){const p=chosen(),need=boss().hp/T();if(dps(p)>=need)return [];
  return weights().map(([k])=>{let lo=0,hi=CAP[k]||(k==='critRate'?100:k==='main'||k==='sub'?1e6:5000);if(k==='atkPct')hi=50000;if(dps(p,{[k]:hi})<need)return [k,null];for(let i=0;i<50;i++){const m=(lo+hi)/2;dps(p,{[k]:m})>=need?hi=m:lo=m}return [k,hi]}).filter(x=>x[1]!=null).sort((a,b)=>a[1]/STATS[a[0]][2]-b[1]/STATS[b[0]][2])}

// ---- shared pieces of markup
const opt=(v,l,c)=>`<option value="${esc(v)}"${String(v)===String(c)?' selected':''}>${esc(l)}</option>`;
const statOpts=c=>opt('','No stat',c)+Object.entries(STATS).map(([k,s])=>opt(k,k==='atkPct'?'Attack %':s[0],c)).join('');
const field=(id,l,v,attr='')=>`<label class="f" for="${id}">${l}<input id="${id}" value="${esc(v)}" ${attr||'inputmode="decimal"'}></label>`;
const sel=(id,l,o)=>`<label class="f" for="${id}">${l}<select id="${id}">${o}</select></label>`;
const statText=p=>p.kind==='art'?esc((ARTIFACTS.find(a=>a[0]===p.name)||[])[3]||'')+(p.stats&&Object.keys(p.stats).length?'<br>Potential: '+esc(statBit(p.stats)):''):Object.entries(p.stats).filter(x=>STATS[x[0]]).map(([k,v])=>`${k==='atkPct'?'Attack':STATS[k][0]} +${(+v).toLocaleString('en-US')}${STATS[k][1]}`).join('<br>')||'No boss damage stats';
const sub=p=>p.kind==='weapon'?`Level ${esc(p.lvl)}`:p.kind==='comp'?`${COMP_TIERS[p.tier]||''}, level ${esc(p.lvl)}`:p.kind==='art'?`Awakening ${esc(p.lvl)}`:esc([p.slot,p.tier&&'T'+p.tier,p.lvl&&'Lv. '+p.lvl].filter(Boolean).join(', '));

const I={check:'M12 3v3M12 18v3M3 12h3M18 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',build:'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z',whatif:'M4 8h10M18 8h2M4 16h2M10 16h10M14 6v4M6 14v4',scan:'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M4 12h16',character:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c.6-3.4 3.4-5 7-5s6.400 1.600 7 5',gear:'M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z',weapons:'M14 4h6v6L10 20l-2-2-3 3-2-2 3-3-2-2z',companions:'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c.4-3 2.600-5 6-5s5.600 2 6 5M16 4.500a3.500 3.500 0 0 1 0 6.200M18 15.500c1.800.8 2.800 2.400 3 4.500',artifacts:'M6 4h12l3 5-9 11L3 9zM3 9h18M9 9l3 11 3-11',hero:'M13 3L5 14h6l-1 7 8-11h-6z',enhance:'M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500-5-2.800L7 19l1.100-5.500L4 9.700 9.600 9z',skills:'M5 4h11l3 3v13H5zM9 10h6M9 14h6',data:'M4 7c0-4 16-4 16 0v10c0 4-16 4-16 0zM4 12c0 4 16 4 16 0M4 7c0 4 16 4 16 0'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const BIN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>', PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const NAV={'Fight':['check','build','whatif'],'My character':['scan','character','gear','weapons','companions','artifacts'],'Upgrades':['hero','enhance','skills','data']};
const head=(t,p='',r='')=>`<section class="head"><div><h2>${t}</h2>${p?`<p>${p}</p>`:''}</div>${r?`<div class="row">${r}</div>`:''}</section>`;
const seg=(a,o,c)=>`<div class="seg">${Object.entries(o).map(([k,l])=>`<button data-a="${a}" data-v="${k}" aria-pressed="${k===c}">${l}</button>`).join('')}</div>`;
const adder=(k,t,body,none)=>`<details class="card" data-d="${k}" ${form['open_'+k]??none?'open':''}><summary>${PLUS}${t}</summary><div>${body}</div></details>`;
const kf=a=>`<div class="kf">${a.map(([l,v,c])=>`<div><small>${l}</small><span class="big ${c||''}">${v}</span></div>`).join('')}</div>`;
const tone=n=>n>.05?'up':n<-.05?'dn':'';
const compText=c=>{const q=compStat(c.name,c.tier,c.lvl,S.compSeen);return !q.v?'Amount not known yet':`${STATS[q.k][0]} ${q.v.toLocaleString('en-US')}${STATS[q.k][1]}${q.sure?'':', estimated'}`};
const card=p=>`<article class="item ${p.on?'on':''}"><h3><span>${esc(p.name)}</span>${delta(swapGain(p))}</h3><small>${sub(p)}</small><div class="body">${p.kind==='comp'&&COMPANIONS[p.name]&&p.tier>1?`${esc(compText(p))}${compStat(p.name,p.tier,p.lvl,S.compSeen).sure?'':`<br><label class="amt">Shown in game <input id="ca${esc(p.id)}" data-c="ca" data-id="${esc(p.id)}" inputmode="decimal" placeholder="${STATS[COMPANIONS[p.name][0]][1]?'%':'Amount'}"></label>`}`:statText(p)}</div><div class="row"><button class="m" data-a="wear" data-id="${esc(p.id)}" aria-pressed="${p.on}">${p.on?'Worn':'Not worn'}</button><button class="i" data-a="del" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">${BIN}</button></div></article>`;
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
scan:['Scan',()=>{const canShare=!!navigator.mediaDevices?.getDisplayMedia;
  const rows=scan.rows.map((r,i)=>`<div class="row srow"><select id="sr-k${i}" data-c="srk" data-i="${i}" aria-label="Stat ${i+1}">${statOpts(r.k)}</select><input id="sr-v${i}" data-c="srv" data-i="${i}" aria-label="Amount ${i+1}" inputmode="decimal" value="${esc(show(r.v))}"><button class="i" data-a="srdel" data-t="rows" data-i="${i}" aria-label="Remove">${BIN}</button>${r.low?'<span class="dn">Check this one</span>':r.top>r.lo?`<small>read more than one way, using the most common</small>`:sheetNow()[r.k]&&Math.abs(sheetNow()[r.k]-r.v)>.001?`<small>was ${(+sheetNow()[r.k]).toLocaleString('en-US')}</small>`:''}</div>`).join('');
  const gear=scan.gear.map((g,i)=>`<article class="item found"><div class="row" style="flex-wrap:nowrap"><input id="sr-gn${i}" data-c="gn" data-i="${i}" aria-label="Item name" value="${esc(g.name)}"><button class="i" data-a="srdel" data-t="gear" data-i="${i}" aria-label="Remove">${BIN}</button></div><div class="row" style="flex-wrap:nowrap">${g.kind==='weapon'?'<span class="nm">Weapon</span>':`<select id="sr-gs${i}" data-c="gs" data-i="${i}" aria-label="Slot">${opt('','Choose a slot',g.slot)+SLOTS.map(x=>opt(x,x,g.slot)).join('')}</select>`}<label class="own"><input type="checkbox" id="sr-gw${i}" data-c="gw" data-i="${i}" ${g.worn?'checked':''}>Worn</label></div><small>${[g.rarity,g.tier&&'T'+g.tier,g.lvl&&'Lv. '+g.lvl].filter(Boolean).join(', ')}</small><div class="lines">${Object.entries(g.stats).map(([k,v])=>`<div><label for="sr-gv${i}${k}">${k==='atkPct'?'Attack %':STATS[k][0]}${g.low.includes(k)?' <span class="dn">check</span>':''}</label><input id="sr-gv${i}${k}" data-c="gv" data-i="${i}" data-k="${k}" value="${esc(show(v))}"></div>`).join('')}</div></article>`).join('');
  const arts=scan.arts.map((a,i)=>`<div class="row srow"><span class="nm">${esc(a.name)}</span><select data-c="sra" id="sr-a${i}" data-i="${i}" aria-label="Awakening of ${esc(a.name)}" style="width:150px">${Array.from({length:a.max+1},(_,q)=>opt(q,'Awakening '+q,a.lvl)).join('')}</select><label class="own"><input type="checkbox" id="sr-aw${i}" data-c="sraw" data-i="${i}" ${a.on?'checked':''}>Worn</label><button class="i" data-a="srdel" data-t="arts" data-i="${i}" aria-label="Remove">${BIN}</button><small>${esc(statBit(a.stats))}</small></div>`).join('');
  const comps=[4,3,2,1].map(t=>[t,scan.comps.map((c,i)=>[c,i]).filter(x=>x[0].tier===t)]).filter(x=>x[1].length).map(([t,L])=>`<h4>${COMP_TIERS[t]}</h4><div class="mates">${L.map(([c,i])=>`<div><label for="sr-cl${i}">${esc(c.name)}${c.lvl?'':' <span class="dn">check</span>'}</label><input id="sr-cl${i}" data-c="srcl" data-i="${i}" inputmode="numeric" value="${c.lvl||''}"><label class="own"><input type="checkbox" id="sr-cw${i}" data-c="srcw" data-i="${i}" ${c.on?'checked':''}>Worn</label></div>`).join('')}</div>`).join('');
  const extra=[scan.weps&&`${Object.keys(scan.weps).length} weapon levels`,scan.slots&&`upgrades for ${Object.keys(scan.slots).length} slots`].filter(Boolean).join(' and ');
  const any=extra||scan.rows.length||scan.gear.length||scan.arts.length||scan.comps.length||scan.info,miss=scan.rows.length?statLeft():[];
  return `${head('Scan','Open your stats, equipment, weapon, companions or artifacts in the game. It works out which one it is looking at.')}<section>
  <div class="card" id="drop"><h3>${cap?'Your game is shared':'Share the game, then play'}</h3><p>${cap?'The overlay opens on top of the game. Green means go on to the next one.':'Works if the game runs on this computer. You can also paste a screenshot with Ctrl+V.'}</p><div class="row">${canShare&&!cap?'<button class="p" data-a="sshare">Share game</button>':''}${cap?`<button class="p" data-a="sauto">${timer?'Stop':'Start scanning'}</button><button data-a="ssnap">Take screenshot</button><button data-a="sstop">Stop sharing</button>`:''}<button data-a="spick">Choose picture</button><input type="file" id="sfile" accept="image/*" multiple hidden></div>
  <p class="s">Scan stats in the Pet Walkway, where no buffs are running.</p><div class="scanbar ${scan.busy&&!timer?'go':''}"><i></i></div><p id="smsg" role="status">${esc(scan.msg||'Nothing scanned yet.')}</p></div></section>
  ${any?`<section><div class="head"><h3>Check what it read</h3><div class="row"><button data-a="srclear">Clear</button><button class="p" data-a="srsave">Save all</button></div></div>${scan.info?`<p>${esc([scan.info.cls,scan.info.lv?'level '+scan.info.lv:''].filter(Boolean).join(', '))}</p>`:''}
  ${extra?`<p>Also read ${extra}.</p>`:''}${gear?`<h3>Equipment</h3><div class="cards">${gear}</div>`:''}${arts?`<div class="card"><h3>Artifacts</h3><div class="srows">${arts}</div></div>`:''}
  ${comps?`<div class="card"><h3>Companions</h3>${comps}</div>`:''}
  ${rows?`<div class="card" style="display:grid;gap:12px"><h3>Stats</h3>${statCheck()}<div class="srows">${rows}</div>${miss.length?`<p class="s">Not seen yet: ${miss.map(k=>STATS[k][0]).join(', ')}.</p>`:''}<div class="row"><button data-a="sradd">Add a stat</button></div></div>`:''}</section>`:''}
  <section class="card"><div class="head"><div><h3>Scan report</h3><small>${log.length?`${log.filter(x=>x.type==='scan').length} scans and ${log.filter(x=>x.type==='save').length} saves logged${snaps().length?`, ${snaps().length} screenshots`:''}`:'Nothing logged yet'}</small></div><div class="row"><button data-a="logclear">Clear log</button><button data-a="logcopy">Copy as text</button><button data-a="logdl">Download report</button></div></div><input id="lognote" aria-label="Notes" placeholder="What looked wrong? Optional"><p class="s">The download includes the pictures from this visit, so get it before you refresh.</p><textarea id="logbox" aria-label="Report text" hidden></textarea></section>`}],
character:['Character',()=>`${head('Character','Use the numbers from your stats screen, out of battle, with your worn gear on.','<a href="#scan">Scan them instead</a>')}
  <section class="card"><div class="g">${sel('c-cls','Class',opt('','Choose a class',S.cls)+Object.keys(CLASSES).map(c=>opt(c,c,S.cls)).join(''))}${field('c-lv','Level',S.lv)}</div>${S.cls&&CLASSES[S.cls]?`<small>Main stat ${CLASSES[S.cls][0]}, sub stat ${CLASSES[S.cls][1]}</small>`:''}</section>
  ${sheet('st-',k=>S.ch[k]??'')}<p class="s">Attack bonus is the total from your weapon and everything else. It makes weapon swaps more exact. You can type numbers the way the game shows them, like 720M 717K.</p>
  ${sheet('st-',k=>S.ch[k]??'',null,{body:'Survival',more:'Other',levels:'Skill levels'})}${sheet('st-',k=>S.ch[k]??'',null,{raw:'Raw stats',gain:'Gains'})}
  <section class="card"><div class="head"><div><h3>Calibrate with a real fight</h3><small>${S.k?esc(S.kNote):'Fight any boss with your worn gear, then enter the damage you dealt.'}</small></div><div class="row">${S.k?'<button data-a="uncal">Clear</button>':''}<button class="p" data-a="cal">Calibrate</button></div></div><div class="g">${bossSel('cal-b')}${field('cal-d','Damage dealt','','placeholder="45.2B"')}${field('cal-t','Seconds fought','','placeholder="60"')}</div></section>
  <section class="card"><h3>Fight assumptions</h3><div class="g">${field('f-basicShare','Damage from basic attacks (%)',S.fight.basicShare)}${field('f-stun','Time boss is stunned (%)',S.fight.stun)}${field('f-artSlots','Artifact slots open',S.fight.artSlots)}${field('f-compSlots','Companion slots open',S.fight.compSlots)}</div></section>`],
gear:['Equipment',()=>{const G=S.items.filter(p=>p.kind==='gear'),g=G.filter(p=>filter.gear==='All'||p.slot===filter.gear);
  return `${head('Equipment','Add what you own and mark what you wear now. The percentage is what wearing or swapping to it does for you.')}${mine0()&&!+S.ch.atkPct?'<div class="note" style="padding:14px 20px"><span>Attack on gear counts for too little right now. Your total Attack bonus % is missing, so these percentages are not reliable yet.</span></div>':''}
  <section><div class="slots"><button data-a="slot" data-v="All" aria-pressed="${filter.gear==='All'}"><small>All slots</small><b>${G.length} item${G.length===1?'':'s'}</b></button>${SLOTS.map(s=>{const o=G.find(p=>p.slot===s&&p.on);return `<button data-a="slot" data-v="${s}" aria-pressed="${filter.gear===s}"><small>${s}</small><b>${o?esc(o.name):'Empty'}</b></button>`}).join('')}</div></section>
  <section>${adder('gear','Add an item',`<div class="g">${field('g-name','Name','','placeholder="Optional"')}${sel('g-slot','Slot',SLOTS.map(s=>opt(s,s,filter.gear)).join(''))}</div><div class="g six">${[0,1,2,3,4,5].map(i=>`<div class="f"><label for="g-k${i}">Stat ${i+1}</label><select id="g-k${i}">${statOpts('')}</select><input id="g-v${i}" aria-label="Amount for stat ${i+1}" inputmode="decimal" placeholder="Amount"></div>`).join('')}</div><div class="row"><button class="p" data-a="addgear">Add item</button></div>`,!G.length)}${list(g,'Nothing here yet','Add an item, or scan one from the game.')}</section>`}],
weapons:['Weapons',()=>{const W=S.items.filter(p=>p.kind==='weapon'),t=weaponSum(),n=Object.keys(S.weps||{}).length;return `${head('Weapons','Every weapon you own adds Attack, even when it is not equipped.')}
  <section class="card">${kf([['Worn weapon',pct(t.worn)],['From all you own',pct(t.inv)],['Attack bonus in use',pct(+S.ch.atkPct||0)]])}${n&&n<28?`<p class="s">${28-n} weapons not read yet, so this is a little low.</p>`:''}${S.ch.atkPct&&!S.atkAuto?'<p class="s">You typed the Attack bonus yourself. Clear it on the Character page to use this total.</p>':''}</section>
  <section><h3>Levels</h3><p class="s">Type them in, or open Weapon while scanning and scroll the list.</p>${table(['Rarity','#T4','#T3','#T2','#T1'],[...RARITY].reverse().map(r=>`<tr><td>${r}</td>${[4,3,2,1].map(q=>`<td class="num"><input id="wl${r}${q}" data-c="wl" data-k="${r}|${q}" value="${S.weps?.[r+'|'+q]||''}" inputmode="numeric" placeholder="0" aria-label="Level of ${r} T${q}" style="width:72px;text-align:right"></td>`).join('')}</tr>`))}</section>
  <section>${adder('weapon','Add a weapon to compare',`<div class="g">${sel('w-r','Rarity',RARITY.map(r=>opt(r,r,'Unique')).join(''))}${sel('w-t','Tier',[4,3,2,1].map(t=>opt(t,'T'+t,4)).join(''))}${field('w-l','Level',1)}</div><div class="row"><button class="p" data-a="addwep">Add weapon</button></div>`)}${W.length?list(W):''}</section>`}],
companions:['Companions',()=>{const C=S.items.filter(p=>p.kind==='comp'),own=(n,t)=>C.find(p=>p.name===n&&p.tier===t);return `${head('Companions','Type the level of each one you own, or scan them. Stats follow from the level.')}
  <section>${table(['Companion','Equip stat','#4th job','#3rd job','#2nd job','#1st job'],Object.entries(COMPANIONS).map(([n,[k]])=>`<tr><td title="${esc(COMP_TIP[n]||'')}">${n}</td><td class="s">${STATS[k][0]}</td>${[4,3,2,1].map(t=>`<td class="num"><input id="cl${t}${n.replace(/\W/g,'')}" data-c="cl" data-n="${n}" data-t="${t}" value="${own(n,t)?.lvl||''}" inputmode="numeric" placeholder="0" aria-label="Level of ${n}, ${COMP_TIERS[t]}" style="width:64px;text-align:right"></td>`).join('')}</tr>`))}</section>
  ${C.some(p=>p.tier>1)?`<section><div class="head"><h3>Yours</h3><small>${C.filter(p=>p.on).length} of ${S.fight.compSlots} slots worn</small></div><div class="cards">${C.filter(p=>p.tier>1).sort((a,b)=>b.on-a.on||b.tier-a.tier||b.lvl-a.lvl).map(card).join('')}</div><p class="s">Amounts marked as estimated follow the 4th job growth rule. Open that companion during a scan, or type the amount the game shows, to replace them.</p></section>`:''}`}],
artifacts:['Artifacts',()=>{const own=n=>S.items.find(p=>p.kind==='art'&&p.name===n),w=worn(),now=dps(w);
  const rows=ARTIFACTS.filter(a=>filter.art==='All'||(filter.art==='Owned'?own(a[0]):a[1]===filter.art));
  return `${head('Artifacts',`Tick what you own. Gains are against ${esc(boss().name)} in ${T()} sec.`)}<section>${seg('art',{All:'All',Owned:'Owned',Epic:'Epic',Unique:'Unique',Legendary:'Legendary'},filter.art)}
  ${rows.length?`<div class="cards">${rows.map(a=>{const o=own(a[0]),i=ARTIFACTS.indexOf(a),mx=a[1]==='Legendary'?7:5,p=o||{kind:'art',slot:'Artifact',name:a[0],lvl:0},rest=w.filter(x=>x.name!==a[0]||x.kind!=='art');const alone=now?(dps([...rest,p])/dps(rest)-1)*100:0;
  return `<article class="item art ${o?.on?'on':''}"><h3><span>${esc(a[0])}</span>${a[4].length?delta(alone):''}</h3><small><span class="dot" style="background:var(--${a[1].toLowerCase()})"></span>${a[1]}</small><div class="body">${esc(a[3])}<br>${o&&o.stats&&Object.keys(o.stats).length?'Potential: '+esc(statBit(o.stats))+'<br>':''}<small>Owned: ${esc(a[2])}${a[5]?'. '+esc(a[5]):''}</small></div><div class="row"><label class="own" for="own${i}"><input type="checkbox" id="own${i}" data-c="own" data-i="${i}" ${o?'checked':''}>Own</label>${o?`<select id="aw${i}" data-c="aw" data-i="${i}" aria-label="Awakening of ${esc(a[0])}" style="width:72px;flex:none">${Array.from({length:mx+1},(_,q)=>opt(q,q,o.lvl)).join('')}</select><button class="m" data-a="wear" data-id="${esc(o.id)}" aria-pressed="${o.on}">${o.on?'Worn':'Not worn'}</button>`:''}</div></article>`}).join('')}</div>`:empty('None ticked yet','Choose All to see every artifact.')}</section>`}],
hero:['Hero Power',()=>{const p=chosen(),now=dps(p),R=RARITY.slice(2,6);
  return `${head('Hero Power',`What a top roll of each ability line is worth against ${esc(boss().name)}.`)}<section>${table(['Line',...R.map(r=>'#'+r)],Object.entries(ABILITY).map(([k,v])=>[k,v,now?dps(p,{[k]:v[5][1]})/now:0]).sort((a,b)=>b[2]-a[2]).map(([k,v])=>`<tr><td>${STATS[k][0]}</td>${v.slice(2).map(x=>`<td class="num">${x?`${delta(now?(dps(p,{[k]:x[1]})/now-1)*100:0)}<br><small>${x[0].toLocaleString('en-US')} to ${x[1].toLocaleString('en-US')}${STATS[k][1]}</small>`:''}</td>`).join('')}</tr>`))}<p class="s">Lines that add no boss damage are left out.</p></section>`}],
enhance:['Enhance',()=>{const p=chosen(),now=dps(p),lv=+S.lv||1,a=form.sfA??10,b=form.sfB??12,m=parse(form.sfM??0),s=parse(form.sfS??0),k=form.sfK||'boss',A=STAR[a],B=STAR[b],dm=m*(B[0]-A[0])/100,ds=s*(B[1]-A[1])/100,g=now?(dps(p,k==='atk'?{atk:dm+ds}:{atk:dm,[k]:ds})/now-1)*100:0;
  const Q=S.sample?{}:S.slots||{},up=worn().filter(p=>p.kind==='gear'&&Q[p.slot]?.star>0&&STAR[Q[p.slot].star+1]).map(p=>{const n=Q[p.slot].star,g=now?(dpsShift(starGain(p,n))/now-1)*100:0;return {p,n,g,rate:STAR[n+1][2],risk:STAR[n+1][3]}}).sort((a,b)=>b.g*b.rate-a.g*a.rate);
  const line=L=>L?.length?L.map(x=>`${esc(x.l)} ${x.v.toLocaleString('en-US')}${x.pc?'%':''}`).join('<br>'):'<small>Not read yet</small>',worth=L=>{const o={};for(const x of L||[])if(x.k&&STATS[x.k]&&(x.pc?STATS[x.k][1]:!STATS[x.k][1]))o[x.k]=(o[x.k]||0)-x.v;return now&&Object.keys(o).length?(now/dpsShift(o)-1)*100:0},known=SLOTS.filter(n=>Q[n]?.pot||Q[n]?.bonus||Q[n]?.scroll);
  return `${head('Enhance',`What the next upgrade is worth against ${esc(boss().name)}.`)}${up.length?`<section><h3>Next star to go for</h3><p class="s">Best value first: the gain, weighed by how often it succeeds.</p>${table(['Slot','Item','#Stars','#Gain','#Success','#Destroy'],up.map(x=>`<tr><td>${x.p.slot}</td><td class="s">${esc(x.p.name)}</td><td class="num">${x.n} to ${x.n+1}</td><td class="num"><span class="${tone(x.g)}">+${x.g.toFixed(2)}%</span></td><td class="num">${x.rate}%</td><td class="num">${x.risk?`<span class="dn">${x.risk}%</span>`:'0%'}</td></tr>`))}</section>`:'<section class="card empty"><h3>See which star to go for next</h3><p>Open Enhance Equipment Slot in the game while scanning.</p></section>'}
  ${known.length?`<section><h3>What each slot has</h3><p class="s">This stays with the slot when you change gear. The percentage is what those lines do for you now.</p>${table(['Slot','Potential','Bonus potential','Scrolls'],known.map(n=>`<tr><td>${n}</td>${['pot','bonus','scroll'].map(k=>`<td class="s">${line(Q[n][k])}${worth(Q[n][k])>.005?`<br><span class="up">+${worth(Q[n][k]).toFixed(1)}%</span>`:''}</td>`).join('')}</tr>`))}</section>`:''}
  <section class="card"><div><h3>Star Force by hand</h3><small>Enter the item's options without the Star Force bonus</small></div><div class="g">${sel('sf-a','From star',STAR.map((_,i)=>opt(i,i,a)).join(''))}${sel('sf-b','To star',STAR.map((_,i)=>opt(i,i,b)).join(''))}${field('sf-m','Main option Attack',form.sfM??'')}${sel('sf-k','Sub option',statOpts(k))}${field('sf-s','Sub option amount',form.sfS??'')}</div>${kf([['Main option boost',`${A[0]}% to ${B[0]}%`],['Sub option boost',`${A[1]}% to ${B[1]}%`],['Your damage',pct(g),tone(g)]])}</section>
  <section><h3>Special potential by slot</h3><p class="s">First line value, and the gain against ${esc(boss().name)}.</p>${table(['Slot','Special stat','#Unique','#Legendary','#Mystic'],POTENTIAL.map(([sl,l,k,v])=>`<tr><td>${sl}</td><td>${l}</td>${v.slice(1).map(x=>`<td class="num">${x[0]}${k&&now?`<br>${delta((dps(p,k==='mainLv'?{main:x[0]*lv}:{[k]:x[0]})/now-1)*100)}`:''}</td>`).join('')}</tr>`))}</section>
  <section><h3>Star Force rates</h3>${table(['Star','#Main','#Sub','#Success','#Destroy'],STAR.slice(1).map((r,i)=>`<tr><td>${i+1}</td>${r.map(x=>`<td class="num">${x}%</td>`).join('')}</tr>`))}</section>`}],
skills:['Skills',()=>`${head('Skills','Level 1 values, for reference.',`<select id="flt-skill" aria-label="Class" style="width:220px">${Object.keys(SKILLS).map(c=>opt(c,c,filter.skill)).join('')}</select>`)}${S.cls&&!SKILLS[S.cls]?`<p class="s">The wiki has no skill list for ${esc(S.cls)} yet.</p>`:''}<section>${table(['Level','Skill','Type','Effect'],SKILLS[filter.skill].map(r=>`<tr><td>${r[0]==='0'?'Start':r[0]}</td><td><b>${esc(r[2])}</b></td><td class="s">${r[1]==='A'?'Active':'Passive'}</td><td class="s">${esc(r[3])}</td></tr>`))}</section>`],
data:['Data and backup',()=>`${head('Data and backup','Everything you enter stays in this browser. Copy a backup to move it to another device.')}<section class="card"><textarea id="bk" aria-label="Backup text" placeholder="Paste a backup here, then choose Restore"></textarea><div class="row"><button class="p" data-a="copy">Copy backup</button><button data-a="restore">Restore</button><button data-a="blank">Start empty</button></div></section>
  <section><h3>What the numbers leave out</h3><p>Party raids such as Zakum, Horntail and Pink Bean use an extra adjustment Nexon has not published in full, so they are not listed. Survival, set effects and companion attacks are not counted either. The miss chance between equal and 100 points of Evasion over Accuracy is assumed to rise evenly to 70%.</p></section>
  <section><h3>Sources</h3><p>Damage formula and stat rules: <a href="https://maplestoryidle.nexon.com/en/guide">Nexon's Battle System Guide</a>, updated November 26, 2026.</p><p>Weapons, artifacts, companions, skills, abilities, potential and Star Force: <a href="https://idle.maplestorywiki.net/">MapleStory Idle RPG Wiki</a>, shortened and reworked, shared under <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/">CC BY-NC-SA 3.0</a>.</p><p>Boss HP, Defense and Evasion: <a href="https://mapleidle.gg/database/chapters">MapleIdle.gg</a>, updated December 18, 2026.</p><p>Companion amounts: level 1 values from <a href="https://forum.nexon.com/maplestoryidle/board_view?board=6675&thread=3575991">Nexon's patch notes</a> where published, growth per level worked out from in-game screenshots.</p><p>This is a personal fan project, not made or endorsed by Nexon. MapleStory names belong to Nexon.</p></section>`]
};
function sheet(pre,val,name,G={core:'Attack',dmg:'Damage',hit:'Crit, range and speed'}){return `<section class="sheet">${Object.entries(G).map(([g,t])=>`<div class="card"><h3>${t}</h3><div class="lines">${Object.entries(STATS).filter(x=>x[1][3]===g).map(([k,s])=>`<div><label for="${pre+k}">${name?.(k)||s[0]}${s[1]?'&nbsp;<small>%</small>':''}</label><input id="${pre+k}" value="${esc(show(val(k)))}" inputmode="decimal" placeholder="0"></div>`).join('')}</div></div>`).join('')}</section>`}
// Stat Prop. Damage is 1% per 100 main stat and 0.25% per 100 sub stat, so the three numbers prove each other.
const PAIR={str:'dex',dex:'str',int:'luk',luk:'dex'};
function mainOf(rows,cls){const g=k=>+(rows.find(r=>r.k===k)?.v)||0;const top=['str','dex','int','luk'].sort((a,b)=>g(b)-g(a))[0];if(!g(top))return null;const c=CLASSES[cls]?.map(x=>x.toLowerCase());const ok=c&&c[0]===top;return {top,sub:ok?c[1]:PAIR[top],main:g(top),subV:g(ok?c[1]:PAIR[top]),ok:!!ok}}
const sheetNow=()=>S.ch||{};
function statCheck(){const x=mainOf(scan.rows,scan.info?.cls||S.cls),sp=+(scan.rows.find(r=>r.k==='statProp')?.v)||0;if(!x||!sp)return '';const want=x.main/100+x.subV/400,ok=Math.abs(want-sp)<.15;
  return `<p class="s">${ok?`<span class="up">${x.top.toUpperCase()} and Stat Prop. Damage match the game's own math.</span>`:`<span class="dn">${x.top.toUpperCase()} and Stat Prop. Damage do not agree. Check those numbers.</span>`}</p>`}
// What one more star adds. Main options and sub options grow at different rates.
function starGain(p,n){const A=STAR[n],B=STAR[n+1],m=(B[0]-A[0])/(100+A[0]),q=(B[1]-A[1])/(100+A[1]),o={};for(const k in p.stats){const v=+p.stats[k]||0;if(k==='atk')o.atk=(v-(p.subAtk||0))*m+(p.subAtk||0)*q;else if(k==='main')o.main=v*m;else if(!['hp','mp','def'].includes(k)&&!k.startsWith('sl'))o[k]=v*q}if(n>=19)o.final=.2;return o}// from 20 stars each one adds 0.2% Final Damage too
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
// Only the name, job and level are stored by hand. The stat always comes from the level.
function setComp(name,tier,lvl,on){let i=S.items.findIndex(p=>p.kind==='comp'&&p.name===name&&p.tier===tier);if(!lvl){if(i>=0){S.build=S.build?.filter(x=>x!==S.items[i].id)||null;S.items.splice(i,1)}return}
  const p=i<0?{id:newId(),kind:'comp',slot:'Companion',name,tier,on:false}:S.items[i];if(i<0)S.items.push(p);const q=compStat(name,tier,lvl,S.compSeen);p.lvl=lvl;p.stats=q.v?{[q.k]:q.v}:{};if(on&&!p.on)wearable(p)}
// Every weapon you own adds Attack, worn or not. Together with the worn one that is the Attack bonus the game never shows.
const wepsNow=()=>({...(S.sample?{}:S.weps),...scan.weps}), slotsNow=()=>{const o={},a=S.sample?{}:S.slots||{},b=scan.slots||{};for(const n of new Set([...Object.keys(a),...Object.keys(b)]))o[n]={...a[n],...b[n]};return o};
const weaponSum=()=>{const inv=Object.entries(S.weps||{}).reduce((t,[q,l])=>{const [r,n]=q.split('|');return t+(l?weaponInv(r,+n,l):0)},0),on=S.items.find(p=>p.kind==='weapon'&&p.on);return {inv,worn:+on?.stats.atkPct||0}};
function sumWeapons(){if(S.ch.atkPct&&!S.atkAuto||!Object.keys(S.weps||{}).length)return;const t=weaponSum();S.ch.atkPct=Math.round((t.inv+t.worn)*10)/10;S.atkAuto=true}
const refit=()=>{for(const p of S.items)if(p.kind==='comp'&&COMPANIONS[p.name]&&p.tier>1)setComp(p.name,p.tier,p.lvl)};
const clampInt=(v,lo,hi)=>Math.max(lo,Math.min(hi,Math.round(parse(v))||lo));
const ACT={
  menu:()=>menu(), theme:()=>{const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;r.dataset.theme=dark?'light':'dark';try{localStorage.setItem('boss-check-theme',r.dataset.theme)}catch{}},
  slot:d=>{filter.gear=d.v;draw()},
  logcopy:async()=>{const t=report();$('logbox').value=t;$('logbox').hidden=false;try{await navigator.clipboard.writeText(t);toast('Report copied. Paste it to Claude')}catch{$('logbox').select();toast('Select the text and copy it')}},
  logdl:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([reportHtml()],{type:'text/html'}));a.download='scan-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);toast('Report downloaded')},
  logclear:()=>{log=[];pics.clear();saveLog();draw();toast('Log cleared')},
  ssnap:()=>{const w=cap?.videoWidth,h=cap?.videoHeight;if(!w)return toast('Share the game first');if(snaps().length>=25)return setDot('off','25 screenshots is the limit','Download the report, then clear the log');
    const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(cap,0,0);const id=newId();log.push({id,t:stamp(),type:'snap',note:'',size:w+'x'+h});pics.set(id,c.toDataURL('image/jpeg',.88));saveLog();scan.snap=id;feed(`Screenshot ${snaps().length} added`);if(timer)drawLive();else{toast('Screenshot added to the report');draw()}(pip?.document||document).getElementById('snapnote')?.focus()},
  sec:d=>{secOpen[d.v]=secOpen[d.v]?'':'user';drawLive()},
  snapok:()=>{scan.snap='';drawLive()},
  spick:()=>$('sfile').click(),
  sshare:async()=>{try{const st=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:10}});cap=document.createElement('video');cap.srcObject=st;cap.muted=true;await cap.play();st.getVideoTracks()[0].onended=()=>{ACT.sstop()};scan.msg='Press Start scanning, then go to the game.'}catch{scan.msg='The window was not shared. You can paste a screenshot instead.'}draw()},
  sauto:()=>{if(timer){stopLoop();scan.msg='Stopped. Check what it read, then save.'}else{openDot();startLoop();scan.msg='Scanning. Go to the game, the checklist stays on top.'}draw()},
  sstop:()=>{cap?.srcObject?.getTracks().forEach(t=>t.stop());cap=null;stopLoop();if(cur()==='scan')draw()},
  srdel:d=>{scan[d.t].splice(d.i,1);draw()}, sradd:()=>{scan.rows.push({k:'',v:''});draw()},
  srclear:()=>{scan=EMPTY();keep();if(timer)eye={kind:''};draw()},
  srsave:()=>{const good=scan.rows.filter(r=>r.k&&(+r.v||r.v===0)),done=[];if(!good.length&&!scan.gear.length&&!scan.arts.length&&!scan.comps.length&&!scan.info&&!scan.slots&&!scan.weps)return toast('Nothing to save yet');
    const bad=scan.gear.find(g=>!g.slot&&g.kind!=='weapon');if(bad)return toast(`Choose the slot for ${bad.name} first`);
    if(S.sample)S={...BLANK(),boss:S.boss};
    if(scan.info){if(scan.info.cls)S.cls=scan.info.cls;if(scan.info.lv)S.lv=scan.info.lv;done.push('class')}
    if(good.length){const x=mainOf(scan.rows,S.cls),to=S.ch;if(x){to.main=x.main;to.sub=x.subV;if(!x.ok)S.cls=''}for(const r of good)to[r.k]=+r.v;done.push(`${good.length} stats`)}
    if(SKILLS[S.cls])filter.skill=S.cls;
    if(scan.compSeen)S.compsRead={...S.compsRead,...scan.compSeen};
    if(scan.slots){S.slots??={};for(const n in scan.slots)S.slots[n]={...S.slots[n],...scan.slots[n]};done.push('slot upgrades')}
    if(scan.weps){S.weps={...S.weps,...scan.weps};done.push(`${Object.keys(scan.weps).length} weapon levels`)}
    for(const g of scan.gear.filter(g=>g.kind==='weapon')){const r=RARITY.find(x=>x.toLowerCase()===(g.rarity||'').toLowerCase())||'';let p=S.items.find(p=>p.kind==='weapon'&&(p.name===g.name||p.r===r&&p.t===g.tier));if(!p)S.items.push(p={id:newId(),kind:'weapon',slot:'Weapon',on:false});Object.assign(p,{name:g.name,r,t:g.tier,lvl:g.lvl,inv:g.inv,stats:{...g.stats}});if(g.worn){S.items.forEach(q=>{if(q!==p&&q.kind==='weapon')q.on=false});p.on=true}}
    const mates=scan.comps.filter(c=>c.lvl);for(const c of mates)if(c.grid&&!c.on){const p=S.items.find(p=>p.kind==='comp'&&p.name===c.name&&p.tier===c.tier);if(p)p.on=false}
    for(const c of mates){if(c.read)((S.compSeen??={})[c.name+'|'+c.tier]??={})[c.read.lvl]=c.read.v;setComp(c.name,c.tier,c.lvl,c.on)}
    if(mates.length){refit();done.push(`${mates.length} companion${mates.length>1?'s':''}`)}
    for(const g of scan.gear.filter(g=>g.kind!=='weapon')){const ks=o=>Object.keys(o).sort().join();let p=S.items.find(p=>p.kind==='gear'&&p.slot===g.slot&&p.name===g.name&&(p.lvl||0)===(g.lvl||0)&&ks(p.stats)===ks(g.stats));if(!p)S.items.push(p={id:newId(),kind:'gear',on:false});Object.assign(p,{slot:g.slot,name:g.name,stats:{...g.stats},lvl:g.lvl,tier:g.tier,rarity:g.rarity,subAtk:g.subAtk||0});if(g.worn){S.items.forEach(q=>{if(q!==p&&same(q,p))q.on=false});p.on=true}}
    if(scan.gear.length)done.push(`${scan.gear.length} item${scan.gear.length>1?'s':''}`);
    if(scan.arts.length){const on=scan.arts.filter(a=>a.on);if(on.length>S.fight.artSlots)S.fight.artSlots=on.length;if(on.length>1)S.items.forEach(p=>{if(p.kind==='art')p.on=false});for(const a of scan.arts){let p=S.items.find(p=>p.kind==='art'&&p.name===a.name);if(!p)S.items.push(p={id:newId(),kind:'art',slot:'Artifact',name:a.name,stats:{},on:false});p.lvl=a.lvl;if(a.open)p.seen=true;if(Object.keys(a.stats).length)p.stats=a.stats;if(on.length>1)p.on=a.on;else if(a.on&&!p.on)wearable(p)}done.push(`${scan.arts.length} artifact${scan.arts.length>1?'s':''}`)}
    sumWeapons();S.build=null;logSave();const n='Saved '+done.join(', ');scan={...EMPTY(),kind:scan.kind,feed:[n,...scan.feed].slice(0,12),msg:n+'.'+(!S.cls?' Your class is not set. Open Player Info in the game, or pick it on the Character page.':'')};keep();commit(n);if(timer)setDot('done',n,'Open the next window')},
  boss:d=>{S.boss=d.id;commit()}, set:d=>{filter.set=d.v;draw()}, art:d=>{filter.art=d.v;draw()},
  wear:d=>{const p=S.items.find(p=>p.id===d.id);p.on?p.on=false:wearable(p);S.build=null;commit()},
  del:d=>{const i=S.items.findIndex(p=>p.id===d.id);last=S.items.splice(i,1)[0];S.build=S.build?.filter(x=>x!==d.id)||null;commit(`Deleted ${last.name}`)},
  addgear:()=>{const stats={};for(let i=0;i<6;i++){const k=$('g-k'+i).value,v=parse($('g-v'+i).value);if(k&&v)stats[k]=(stats[k]||0)+v}if(!Object.keys(stats).length)return toast('Add at least one stat and its amount');const slot=$('g-slot').value;S.items.push({id:newId(),kind:'gear',slot,name:$('g-name').value.trim()||slot,stats,on:false});commit('Item added. Mark it as worn if you wear it now')},
  addwep:()=>{const r=$('w-r').value,t=+$('w-t').value,l=clampInt($('w-l').value,1,200),a=weaponAtk(r,t,l);S.items.push({id:newId(),kind:'weapon',slot:'Weapon',name:`${r} T${t}`,r,t,lvl:l,stats:{atkPct:a},on:false});commit('Weapon added')},
  cal:()=>{const b=BOSSES.find(x=>x.id===$('cal-b').value),d=parse($('cal-d').value),t=parse($('cal-t').value);if(!(d>0&&t>0))return toast('Enter the damage dealt and the seconds fought');const p=power(build(base(),worn(),b,t),b,S.fight);if(!p)return toast('Fill in your stats first');S.k=d/t/p;S.kNote=`Calibrated on ${b.name}: ${big(d)} in ${t} sec.`;commit('Calibrated')},
  uncal:()=>{S.k=0;commit()},
  opt:()=>{const L=lineup(),b=boss(),bs=base();const slots=L.map(s=>({pool:S.items.filter(p=>same(p,s.like)),lock:S.lock.includes(s.key)}));const pick=optimise(slots,ps=>power(build(bs,ps,b,T()),b,S.fight),L.map(s=>s.now));S.build=pick.filter(Boolean).map(p=>p.id);const w=worn().map(p=>p.id).sort().join();const g=(dps()/dps(worn())-1)*100;if([...S.build].sort().join()===w||!(g>1e-6)){S.build=null;commit('What you wear is already the best set you own')}else commit(`Found a set with ${pct(g)} damage`)},
  clear:()=>{S.build=null;commit()},
  apply:()=>{const s=copy(base()),n=chosen();for(const p of n)put(s,p.stats);for(const k in STATS)S.ch[k]=Math.round((k==='atk'?s.flat*mult(s.atkPct):s[k])*100)/100;S.items.forEach(p=>p.on=n.includes(p));S.build=null;commit('Your stats and worn gear are updated')},
  saveset:()=>{S.presets.push({name:$('ps-n').value.trim()||'Set '+(S.presets.length+1),ids:chosen().map(p=>p.id)});commit('Set saved')},
  loadset:d=>{S.build=byId(S.presets[d.i].ids).map(p=>p.id);commit('Set loaded as your test set')}, delset:d=>{S.presets.splice(d.i,1);commit('Set deleted')},
  wiclear:()=>{trial={};draw()},
  copy:async()=>{const t=JSON.stringify(S);$('bk').value=t;try{await navigator.clipboard.writeText(t);toast('Backup copied')}catch{$('bk').select();toast('Select the text and copy it')}},
  restore:()=>{try{const o=JSON.parse($('bk').value);if(o.addStats&&o.ch){if(S.sample)S={...BLANK(),boss:S.boss};for(const k of ['cls','lv'])if(o[k])S[k]=o[k];const num=x=>Object.fromEntries(Object.entries(x||{}).filter(([k,v])=>STATS[k]&&isFinite(v)).map(([k,v])=>[k,+v]));Object.assign(S.ch,num(o.ch));S.k=0;return commit('Stats added')}if(!valid(o))throw 0;S=fixed(o);commit('Backup restored')}catch{toast('That text is not a backup from this site')}},
  blank:()=>{if(!S.sample&&!form.sure){form.sure=1;setTimeout(()=>form.sure=0,5000);return toast('This erases your data. Choose Start empty again to confirm')}form={};trial={};S=BLANK();save();if(cur()==='character')draw(1);else location.hash='character'}
};
// Scan log: what the reader saw, what it made of it, and what was changed by hand before saving.
const LOGKEY='boss-check-log', pics=new Map();let log=[];try{log=JSON.parse(localStorage.getItem(LOGKEY))||[]}catch{}
if(!Array.isArray(log))log=[];
const saveLog=()=>{const old=log.filter(x=>x.type!=='snap').slice(0,-100);if(old.length)log=log.filter(x=>!old.includes(x));while(log.length){try{localStorage.setItem(LOGKEY,JSON.stringify(log));return}catch{log.shift()}}try{localStorage.removeItem(LOGKEY)}catch{}};
const stamp=()=>new Date().toLocaleString('en-CA',{hour12:false});
function logScan(src,w,h,ws,mode,got,ms,near){const sig=mode+JSON.stringify(got),prev=log.at(-1);if(prev?.sig===sig&&timer){prev.repeat=(prev.repeat||1)+1;return saveLog()}
  const id=newId();log.push({id,t:stamp(),type:'scan',mode,size:w+'x'+h,ms,cls:S.cls,via:timer?'share':'picture',got,sig,near,
    text:Scan.rows(ws).map(r=>Math.round(r.m)+': '+r.w.map(x=>`${x.t}@${Math.round(x.x0)}(${Math.round(x.c)})`).join(' '))});
  try{const k=Math.min(1,(mode==='char'?1400:2000)/w),c=document.createElement('canvas');c.width=w*k;c.height=h*k;c.getContext('2d').drawImage(src,0,0,c.width,c.height);pics.set(id,c.toDataURL('image/jpeg',.75));trimPics()}catch{}
  saveLog()}
// Pictures she takes herself are kept in full size and never pushed out by automatic ones.
const snaps=()=>log.filter(x=>x.type==='snap');
function trimPics(){const mine=new Set(snaps().map(x=>x.id)),auto=[...pics.keys()].filter(k=>!mine.has(k));for(const k of auto.slice(0,Math.max(0,auto.length-45)))pics.delete(k)}
function logSave(){const first=new Map((scan.read||[]).map(r=>[r.k,r.v])),now=scan.rows.filter(r=>r.k);
  log.push({id:newId(),t:stamp(),type:'save',mode:'all',name:'',slot:'',saved:[...now.map(r=>`${r.k}=${r.v}`),...scan.gear.map(g=>`[${g.worn?'worn ':''}${g.name} ${g.slot||g.kind} ${JSON.stringify(g.stats)}${g.edited?' edited':''}]`),...scan.arts.map(a=>`[${a.name} ${a.lvl}${a.on?' worn':''} ${JSON.stringify(a.stats)}]`),...scan.comps.map(c=>`[${c.name} ${c.tier} Lv.${c.lvl}${c.on?' worn':''}]`),...Object.entries(scan.weps||{}).map(x=>x.join(' ')),...Object.entries(scan.slots||{}).map(([n,q])=>n+' '+JSON.stringify(q))],
    changed:[...now.filter(r=>first.has(r.k)&&first.get(r.k)!==+r.v).map(r=>`${r.k}: read ${first.get(r.k)}, saved ${r.v}`),...scan.gear.flatMap(g=>g.fixes||[])],added:now.filter(r=>!first.has(r.k)).map(r=>`${r.k}=${r.v}`),removed:[...first.keys()].filter(k=>!now.some(r=>r.k===k))});saveLog()}
const snapNote=t=>{const x=log.find(x=>x.id===scan.snap);if(x){x.note=t;saveLog()}};
const report=()=>{const scans=log.filter(x=>x.type==='scan').length,sv=log.filter(x=>x.type==='save');
  return [`BOSS CHECK SCAN REPORT, ${stamp()}`,`Browser: ${navigator.userAgent}`,`Class: ${S.cls||'not set'}`,`Scans: ${scans}. Saves: ${sv.length}. Screenshots: ${snaps().length}. Fixed by hand: ${sv.reduce((n,x)=>n+x.changed.length+x.added.length+x.removed.length,0)}`,`Notes: ${$('lognote')?.value||'none'}`,'','EVERYTHING SAVED',JSON.stringify({...S,presets:undefined}),'','READ BUT NOT SAVED',JSON.stringify({...scan,rows:scan.rows.map(r=>r.k+'='+r.v),feed:undefined,read:undefined,compSeen:undefined}),'',
  ...log.flatMap(x=>x.type==='scan'?[`--- SCAN ${x.t} [${x.mode}] ${x.size} ${x.via} ${x.ms}ms${x.repeat?' seen '+x.repeat+' times':''}`,`Got: ${x.got.join(', ')||'nothing'}`,...(x.near?['Close look: '+x.near]:[]),...(x.text||[]),'']:x.type==='snap'?[`--- SCREENSHOT ${x.t} ${x.size} ${x.note||'no note'}`,'']:x.type==='error'?[`--- ERROR ${x.t} [${x.mode}] ${x.what}`,'']:[`--- SAVE ${x.t} [${x.mode}] ${x.slot||''} ${x.name||''}`,`Saved: ${x.saved.join(', ')}`,`Changed by hand: ${x.changed.join('; ')||'none'}`,`Added by hand: ${x.added.join(', ')||'none'}`,`Removed: ${x.removed.join(', ')||'none'}`,''])].join('\n')};
const reportHtml=()=>`<!DOCTYPE html><meta charset="utf-8"><title>Boss Check scan report</title><body style="font:14px sans-serif;max-width:1000px;margin:20px auto"><pre style="white-space:pre-wrap">${esc(report())}</pre>${log.filter(x=>pics.has(x.id)).map(x=>`<h3>${esc(x.t)} ${x.type==='snap'?'SCREENSHOT '+esc(x.note):esc(x.mode)}</h3><img style="max-width:100%" src="${pics.get(x.id)}">`).join('')}`;
// ---- Live scanning: read a window once, stay green until it really changes, and keep a checklist on top of the game.
const NEED=['atk','def','hp','mp','critRate','critDmg','speed','str','dex','int','luk','statProp','takenDec','damage','amp','basic','skill','boss','normal','acc','eva','min','max','final'];
let pip=null,dot={},eye={};
const LIM={char:2,item:9,art:4,comp:5,mate:9,weps:2,slot:9,player:5};
function startLoop(){eye={};const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),300)'])));w.onmessage=tick;timer=w;setDot('wait','Looking','Open any window in the game')}
function stopLoop(){if(timer)timer.terminate();timer=0;pip?.close();pip=null;setDot()}
// Always compare stills: a browser shrinks live video a little differently from a picture.
let still;function freeze(w,h){still??=document.createElement('canvas');if(still.width!==w||still.height!==h){still.width=w;still.height=h}still.getContext('2d').drawImage(cap,0,0);return still}
function tick(){if(!timer||scan.busy||!cap?.videoWidth)return;const w=cap.videoWidth,h=cap.videoHeight,now=performance.now(),lim=LIM[eye.kind]||0;
  const go=async quiet=>{eye.at=now;const pic=document.createElement('canvas');pic.width=w;pic.height=h;pic.getContext('2d').drawImage(cap,0,0);const mine=scan;if(!quiet)setDot('wait','Hold still','Reading');await readPic(pic,w,h);if(!timer)return;
    eye.kind=mine.kind;eye.read=Scan.look(pic,w,h);eye.prev=null;eye.since=0;eye.tries=(eye.tries||0)+1;const L=LIM[eye.kind];
    // Moved on while it was reading: the next look takes the new part.
    if(L&&Scan.moved(Scan.look(freeze(w,h),w,h),eye.read)>=L*1.5&&mine.keys!==eye.keys){eye.keys=mine.keys;eye.tries=0;return setDot('wait','Hold still','Reading the new part')}
    eye.keys=mine.keys;if(eye.kind==='char'&&eye.tries<2&&scan.rows.some(r=>r.low&&!r.edited))return go(true);if(eye.kind==='comp'&&eye.tries<3&&scan.compMiss)return go(true);judge()};
  if(!eye.read)return void go();
  const see=Scan.look(freeze(w,h),w,h),since=Scan.moved(see,eye.read);
  // Nothing readable is open. Keep checking quietly, without flashing.
  if(!lim){if(now-eye.at>1200){eye.tries=0;go(since<14)}return}
  if(since<lim){eye.since=0;eye.prev=see;if(dot.s==='wait')judge();return}
  const shift=Scan.moved(see,eye.prev);eye.prev=see;eye.since||=now;
  if(shift>=lim&&now-eye.since<2500)return setDot('wait','Hold still','Let it settle');
  eye.tries=0;go()}
// The full list is 69 long. Say which way the unread part is.
const compLeft=()=>{const got=scan.compSeen||{},all=Array.from({length:69},(_,i)=>i),left=all.filter(i=>!got[i]);return [left.length,left.some(i=>i>(scan.compNow||0))?'Scroll down':'Scroll up a little']};
const statLeft=()=>NEED.filter(k=>!scan.rows.some(r=>r.k===k));
function judge(){const k=eye.kind,g=scan.lastGear,a=scan.lastArt;
  if(k==='player')return setDot('go',[scan.info?.cls,scan.info?.lv&&'level '+scan.info.lv].filter(Boolean).join(', ')||'Got it','Open the next window');
  if(k==='item')return g?setDot('go',g,'Open the next item'):setDot('off','Could not read this item','Move the mouse off it');
  if(k==='art')return setDot('go',a||'Got it','Tap the next artifact');
  if(k==='weps'){const n=28-Object.keys(wepsNow()).length;return n?setDot('go','Scroll the weapon list',`${28-n} of 28 weapons so far`):setDot('done','All weapons read','Save, or open the next window')}
  if(k==='slot'){const n=scan.lastSlot,q=n&&slotsNow()[n]||{},need=[!q.pot&&'Potential Options',!q.scroll&&'the Scroll tab'].filter(Boolean);return n?setDot('go',n,need.length?'Open '+need.join(' and '):'Tap the next item'):setDot('off',scan.lastName||'Could not read this','Scan this item in Equipment first')}
  if(k==='comp'){const [n,where]=compLeft();return !scan.compNow?setDot('off','Could not read the list','Scroll it a little to try again'):n?setDot('go',where,`${69-n} of 69 companions so far`):setDot('done','All companions read','Save, or open the next window')}
  if(k==='mate')return scan.lastMate?setDot('go',scan.lastMate,'Close it and open the next one'):setDot('off','Could not read this one','Move the mouse off the name');
  if(k!=='char')return setDot('off','Nothing to read here','Open your stats, gear, weapon or companions');
  const miss=statLeft(),end=scan.rows.some(r=>r.k==='slAll');
  if(!miss.length&&end)return setDot('done','All stats read','Save, or open the next window');
  if(end)return setDot('go','Missed '+STATS[miss[0]][0],'Scroll back up to it');
  setDot('go','Scroll down',`${scan.rows.length} stats so far`)}
const CSSLIVE=`.live{box-sizing:border-box;width:100%;height:100%;display:flex;flex-direction:column;background:#1b1d20;color:#f2f2f3;font:14px/1.4 Geist,system-ui,sans-serif}.live *{box-sizing:border-box}.live .now{display:flex;align-items:center;gap:14px;padding:16px 18px;height:78px;flex:none;border-bottom:1px solid #2e3136}.live .now i{width:30px;height:30px;border-radius:50%;flex:none;background:#777;transition:background .15s}.live .now b{display:block;font:800 17px/1.2 Thicccboi,Geist,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.live .now span{min-width:0}.live small{color:#a0a3aa;font-size:13px}.live.wait .now i{background:#e0a02c}.live.go .now i,.live.done .now i{background:#2fc27f}.live.done .now i{box-shadow:0 0 0 5px #2fc27f55}.live.off .now i{background:#5b5f66}.live.pop .now i{animation:lp .45s cubic-bezier(.2,.8,.2,1)}@keyframes lp{40%{transform:scale(1.35)}}.live .snap{padding:12px 18px;border-top:1px solid #2e3136;flex:none}.live .snap label{display:block;font-size:13px;color:#a0a3aa;margin-bottom:8px}.live .snap div{display:flex;gap:8px}.live .snap input{flex:1;min-width:0;height:40px;border:0;border-radius:10px;padding:0 12px;background:#2b2e33;color:#f2f2f3;font:inherit}.live .snap button{flex:none!important;width:auto;padding:0 14px}.live .foot{display:flex;gap:8px;padding:12px 18px;border-top:1px solid #2e3136;flex:none}.live button{all:unset;box-sizing:border-box;height:38px;border-radius:9px;background:#2d3035;text-align:center;cursor:pointer;font-weight:500;flex:1}.live button:hover{background:#393d43}.live button.p{background:#f2f2f3;color:#17181b}.live button[aria-pressed=true]{background:#4a4f57}.live button:focus-visible{outline:2px solid #fff;outline-offset:2px}@media(prefers-reduced-motion:reduce){.live *{animation:none!important;transition:none!important}}.live .body{flex:1;overflow:auto;padding:4px 0 10px;scrollbar-width:thin;scrollbar-color:#444 transparent}
.live section{border-bottom:1px solid #26292d}.live .sh{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:12px;width:100%;height:50px;padding:0 18px;background:none;border-radius:0}.live .sh:hover{background:#212427}.live .sh b{font:800 16px/1 Thicccboi,Geist,sans-serif;flex:1;text-align:left}.live em{font-style:normal;color:#a0a3aa;font-size:13px;font-variant-numeric:tabular-nums}.live .sh:focus-visible{outline:2px solid #fff;outline-offset:-3px}
.live u{box-sizing:border-box;flex:none;width:22px;height:22px;border-radius:50%;border:2px solid #555a62;text-decoration:none;display:grid;place-items:center;transition:background .2s,border-color .2s}.live .it u{width:16px;height:16px;border-width:1.5px}.live .some>.sh u,.live .it.part u{border-color:#e0a02c}.live .full>.sh u,.live .it.ok u{background:#2fc27f;border-color:#2fc27f}.live u svg{width:100%;height:100%;fill:none;stroke:#10261b;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.live .fold{display:grid;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows .25s ease,visibility .25s}.live .open>.fold{grid-template-rows:1fr;visibility:visible}.live .fold>div{overflow:hidden;min-height:0}.live .fold p{margin:0;padding:0 18px 8px;font-size:13px;color:#a0a3aa}.live .fold p:empty{display:none}.live .rows{padding:0 21px 12px 18px}
.live .it{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr) 16px;gap:12px;align-items:center;min-height:32px}.live .it small{display:block;font-size:12px}.live .it em{text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}@media(prefers-reduced-motion:reduce){.live *{transition:none!important;animation:none!important}}`;
function setDot(s,t='',u=''){const fresh=s!==dot.s||t!==dot.t;dot={s,t,u};if(!s){$('dot')?.remove();return}drawLive(fresh&&(s==='go'||s==='done'))}
// The overlay: one section per window of the game, each with everything it needs.
const SECTION={player:'char',char:'char',item:'gear',weps:'weapons',comp:'comps',mate:'comps',art:'arts',slot:'slots'};
const secOpen={};let secNow='';
function sections(){const mine=!S.sample,got=(v)=>v?'ok':'',row=(state,name,right='',sub='')=>({state,name,right:String(right),sub}),num=(k,v)=>k==='atk'||Math.abs(v)>=1e6?big(v):(+v).toLocaleString('en-US')+(STATS[k][1]||'');
  const cls=scan.info?.cls||(mine&&S.cls)||'',lv=scan.info?.lv||(mine&&S.lv)||'';
  const char=[row(got(cls&&lv),'Class and level',cls?`${cls} ${lv}`:'',cls&&lv?'':'Tap your picture at the top left'),...NEED.map(k=>{const r=scan.rows.find(r=>r.k===k),v=r?r.v:mine?S.ch[k]:null;return row(r?.low?'part':got(v!=null&&v!==''),STATS[k][0],v!=null&&v!==''?num(k,v):'')})];
  const on=n=>scan.gear.find(g=>g.worn&&g.slot===n)||(mine&&S.items.find(p=>p.kind==='gear'&&p.on&&p.slot===n)),bag=scan.gear.filter(g=>!g.worn&&g.kind!=='weapon');
  const gear=[...SLOTS.map(n=>{const g=on(n);return row(got(g),n,g?g.name:'')}),...bag.map(g=>row('ok','To compare',g.name))];
  const w=wepsNow(),weapons=[...RARITY].reverse().map(r=>{const t=[4,3,2,1].filter(n=>w[r+'|'+n]!=null);return row(t.length===4?'ok':t.length?'part':'',r,t.map(n=>w[r+'|'+n]||0).join(', '))});
  const cs={...(mine?S.compsRead:{}),...scan.compSeen},own=[...(mine?S.items.filter(p=>p.kind==='comp'):[]),...scan.comps],comps=[4,3,2,1,0].map(t=>{const from=t?5+16*(t-1):0,len=t?16:5,n=Array.from({length:len},(_,i)=>cs[from+i]).filter(Boolean).length;return row(n===len?'ok':n?'part':'',t?COMP_TIERS[t]:'Beginners',`${n} of ${len}`)});
  const an=new Map();if(mine)for(const p of S.items.filter(p=>p.kind==='art'))an.set(p.name,{lvl:p.lvl,on:p.on,open:Object.keys(p.stats||{}).length>0||p.seen});for(const a of scan.arts)an.set(a.name,{lvl:a.lvl,on:a.on,open:a.open||an.get(a.name)?.open});
  const arts=[...an].sort((a,b)=>b[1].on-a[1].on).map(([n,a])=>row(a.open||!a.on?'ok':'part',n,'Stage '+a.lvl,a.open||!a.on?'':'Tap it to read its potential'));if(!arts.length)arts.push(row('','Artifacts you wear','','Open the Artifact window'));
  const q=slotsNow(),slots=SLOTS.map(n=>{const x=q[n]||{},left=[!x.star&&'stars',!x.pot&&'potential',!x.scroll&&'scrolls'].filter(Boolean);return row(!left.length?'ok':left.length<3?'part':'',n,x.star?x.star+' stars':'',left.length&&left.length<3?'Left: '+left.join(', '):'')});
  return [['char','Character',char,'Open Character in the Pet Walkway and scroll the stats'],['gear','Equipment',gear,'Tap each item you wear'],['weapons','Weapons',weapons,'Open Weapon and scroll the list. Levels are T4 to T1'],['comps','Companions',comps,'Open Companion and scroll the list'],['arts','Artifacts',arts,'Tap each one'],['slots','Slot upgrades',slots,'In Enhance Equipment Slot, keep Scroll and Potential Options open and tap each item']]
    .map(([id,name,rows,tip])=>{const n=rows.filter(r=>r.state==='ok').length;return {id,name,rows,tip,n,full:n===rows.length,any:rows.some(r=>r.state)}})}
const TICK='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4l2.7 2.7L12 5.6"/></svg>';
function drawLive(pop){if(!dot.s)return;let d;if(pip){$('dot')?.remove();d=pip.document.querySelector('.live')}else{d=$('dot');if(!d){d=document.createElement('div');d.id='dot';document.body.append(d);if(!$('livecss')){const s=document.createElement('style');s.id='livecss';s.textContent=CSSLIVE;document.head.append(s)}}}
  if(!d.querySelector('.body')){d.className='live';d.innerHTML='<div class="now" role="status"><i></i><span><b></b><small></small></span></div><div class="body"></div><div class="snapbox"></div><div class="foot"></div>'}
  // Change only what is different, so sections open and close smoothly and typing is never interrupted.
  const put=(e,h)=>{if(e&&e._h!==h){e.innerHTML=h;e._h=h}},q=x=>d.querySelector(x);
  d.classList.remove('wait','go','done','off','pop');d.classList.add(dot.s);put(q('.now b'),esc(dot.t));put(q('.now small'),esc(dot.u));
  // The section being scanned opens by itself and stays open until another one starts.
  const now=SECTION[eye.kind]||'',L=sections(),body=q('.body');let moved=false;if(now&&now!==secNow){if(secNow&&secOpen[secNow]==='auto')secOpen[secNow]='';if(!secOpen[now])secOpen[now]='auto';secNow=now;moved=true}
  for(const s of L){let e=body.querySelector(`[data-sec="${s.id}"]`);if(!e){e=d.ownerDocument.createElement('section');e.dataset.sec=s.id;e.innerHTML='<button class="sh" data-a="sec"></button><div class="fold"><div><p></p><div class="rows"></div></div></div>';e.firstChild.dataset.v=s.id;body.append(e)}
    const open=!!secOpen[s.id];e.className=(open?'open ':'')+(s.full?'full ':s.any?'some ':'')+(s.id===secNow?'cur':'');e.firstChild.setAttribute('aria-expanded',open);
    put(e.firstChild,`<b>${s.name}</b><em>${s.full?'':s.n+' of '+s.rows.length}</em><u>${s.full?TICK:''}</u>`);put(e.querySelector('p'),s.full?'':esc(s.tip));
    put(e.querySelector('.rows'),s.rows.map(r=>`<div class="it ${r.state}"><span>${esc(r.name)}${r.sub?`<small>${esc(r.sub)}</small>`:''}</span><em>${esc(r.right)}</em><u>${r.state==='ok'?TICK:''}</u></div>`).join(''))}
  if(moved)setTimeout(()=>body.querySelector('.cur')?.scrollIntoView({block:'nearest',behavior:'smooth'}),260);
  put(q('.snapbox'),scan.snap?`<div class="snap"><label for="snapnote">Screenshot ${snaps().length} added. What is it?</label><div><input id="snapnote" placeholder="Optional note"><button data-a="snapok">Done</button></div></div>`:'');
  const fresh=(scan.weps||scan.slots?1:0)+scan.rows.length+scan.gear.length+scan.arts.length+scan.comps.length+(scan.info?1:0);
  put(q('.foot'),`<button data-a="ssnap">Screenshot</button><button class="${fresh?'p':''}" data-a="srsave">Save</button>`);
  if(pop){void d.offsetWidth;d.classList.add('pop')}}
async function openDot(){if(!window.documentPictureInPicture)return;try{const w=await documentPictureInPicture.requestWindow({width:330,height:600});w.document.title='Boss Check';const st=w.document.createElement('style'),u=f=>new URL('fonts/'+f,location.href).href;st.textContent=`@font-face{font-family:Thicccboi;font-weight:800;src:url(${u('thicccboi-latin-800-normal.woff2')})}@font-face{font-family:Geist;font-weight:100 900;src:url(${u('geist.woff2')})}html,body{margin:0;height:100%;background:#1b1d20}`+CSSLIVE;w.document.head.append(st);w.document.body.innerHTML='<div class="live"></div>';
    w.document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b){ACT[b.dataset.a](b.dataset);drawLive()}});pip=w;w.document.addEventListener('input',e=>{if(e.target.id==='snapnote')snapNote(e.target.value)});w.document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='snapnote')ACT.snapok()});w.addEventListener('pagehide',()=>{pip=null;if(timer)drawLive()});drawLive()}catch{pip=null}}
const mine0=()=>!S.sample;
const feed=t=>{scan.feed=[t,...scan.feed.filter(x=>x!==t)].slice(0,12)};
const statBit=st=>Object.entries(st).filter(([k])=>STATS[k]).map(([k,v])=>`${k==='atkPct'?'Attack':STATS[k][0]} ${(+v).toLocaleString('en-US')}${STATS[k][1]}`).join(', ');
async function readPic(src,w,h){if(scan.busy)return;const my=scan,t0=performance.now();my.busy=true;my.msg='Reading the picture. The first one takes longer.';if(cur()==='scan'&&!timer)draw();
  try{const ws=await Scan.read(src,w,h,ARTIFACTS.map(a=>a[0]),!!timer,Object.keys(COMPANIONS),c=>compStat(c.name,c.tier,c.lvl,S.compSeen).sure);const kind=my.kind=ws.kind||'';let got=[];
    if(kind==='char'){const r=Scan.stats(ws,{}),was=my.rows.length,fresh=[];got=r.map(x=>`${x.k}=${x.v}${x.low?' (unsure)':''}`);
      for(const x of r){let o=my.rows.find(y=>y.k===x.k);if(!o){my.rows.push(o={...x,seen:{}});fresh.push(STATS[x.k]?.[0])}if(o.edited)continue;if(x.low){if(!Object.keys(o.seen).length){o.v=x.v;o.low=true}continue}
        o.seen[x.v]=(o.seen[x.v]||0)+1;const z=Scan.settle(o.seen);Object.assign(o,{v:z.v,lo:z.lo,top:z.hi,low:false})}
      my.rows.sort((a,b)=>ORDER.indexOf(a.k)-ORDER.indexOf(b.k));my.read=[...(my.read||[]).filter(o=>!my.rows.some(y=>y.k===o.k&&!y.edited)),...my.rows.filter(y=>!y.edited).map(y=>({k:y.k,v:y.v}))];
      if(fresh.length)feed(fresh.join(', '))}
    if(kind==='player'){const i=Scan.player(ws,Object.keys(CLASSES));if(i){my.info={...my.info,...i};got=[i.cls,i.lv];feed([i.cls,i.lv&&'level '+i.lv].filter(Boolean).join(', '))}}
    if(kind==='weps'&&ws.weps){my.weps??={};const by={};for(const q of ws.weps){const key=q.r+'|'+q.t;got.push(`${q.r} T${q.t} ${q.own?'Lv.'+(q.lvl||'?'):'locked'}`);if(q.own&&!q.lvl)continue;if(my.weps[key]!==q.lvl)(by[q.r]??=[]).push('T'+q.t+(q.own?' level '+q.lvl:' locked'));my.weps[key]=q.lvl}for(const r in by)feed(`${r}: ${by[r].join(', ')}`)}
    if(kind==='slot'){my.lastSlot='';const q=ws.slot;if(q){my.slots??={};const at=n=>my.slots[n]??={},was=JSON.stringify(my.slots);for(const n in q.stars)at(n).star=q.stars[n];const w=[...my.gear.filter(g=>g.worn),...(S.sample?[]:S.items.filter(p=>p.kind==='gear'&&p.on))].filter(g=>q.name&&Scan.close(q.name,g.name)).sort((a,b)=>Scan.apart(q.name,a.name)-Scan.apart(q.name,b.name))[0],n=w?.slot;my.lastName=q.name;
        const lines=a=>a.map(({l,k,v,pc})=>({l,k,v,pc}));if(n){my.lastSlot=n;if(q.star)at(n).star=q.star;if(q.scroll)at(n).scroll=lines(q.scroll);if(q.pot.length)Object.assign(at(n),{pot:lines(q.pot),potR:q.potR});if(q.bonus.length)Object.assign(at(n),{bonus:lines(q.bonus),bonusR:q.bonusR})}
        if(JSON.stringify(my.slots)!==was)feed(`${n||q.name||'Slots'}: ${[q.pot.length&&'potential',q.scroll&&'scrolls',Object.keys(q.stars).length&&Object.keys(q.stars).length+' star counts'].filter(Boolean).join(', ')}`);
        got.push(`${q.name} = ${n||'?'}`,...Object.entries(q.stars).map(([a,b])=>a+' '+b),q.star&&'star '+q.star,...[...(q.scroll||[]),...q.pot,...q.bonus].map(x=>`${x.l} ${x.v}${x.pc?'%':''}`))}}
    if(kind==='item'||kind==='weps'&&ws.items.length){my.lastGear='';for(const g of ws.items){const twin=ws.items.find(x=>x!==g&&x.nameC>g.nameC&&Scan.close(x.name,g.name));if(twin)g.name=twin.name;const key=[g.kind,g.slot,g.lvl,g.tier,g.worn,Object.keys(g.stats).sort()].join();const o=my.gear.find(x=>x.key===key);
        got.push(`${g.inv?'inv='+g.inv+' ':''}${g.worn?'worn ':''}${g.name} ${g.kind==='weapon'?'weapon '+(g.rarity||'?'):g.slot||'?'} T${g.tier} Lv.${g.lvl}: ${Object.entries(g.stats).map(([k,v])=>k+'='+v+(g.low.includes(k)?'?':'')).join(' ')}`);
        if(!o){my.gear.push({...g,name:g.name||g.slot||(g.kind==='weapon'?'Weapon':'Item'),key});feed(`${g.name||'Item'}${g.worn?', worn':''}: ${statBit(g.stats)}`)}else if(!o.edited)Object.assign(o,{stats:g.stats,low:g.low});my.lastGear=(ws.items.find(x=>!x.worn)||g).name||g.slot||'Item'}}
    if(kind==='comp'&&ws.mates){const L=ws.mates,fresh=[];my.compSeen??={};my.compNow=Math.max(...L.map(c=>c.i));my.compMiss=L.some(c=>c.own&&!c.lvl);for(const c of L){const old=my.compSeen[c.i];if(c.lvl||!c.own)my.compSeen[c.i]=1;if(!c.own||!c.tier)continue;let o=my.comps.find(x=>x.name===c.name&&x.tier===c.tier);if(!o)my.comps.push(o={name:c.name,tier:c.tier,lvl:0,on:false});o.grid=true;if(c.lvl&&!old)fresh.push(c);if(c.lvl&&!o.edited){o.seen??={};o.seen[c.lvl]=(o.seen[c.lvl]||0)+1;o.lvl=+Object.keys(o.seen).sort((a,b)=>o.seen[b]-o.seen[a])[0]}if(!o.edited)o.on=c.worn}
      got=L.map(c=>`${c.name} ${c.tier} ${c.own?'Lv.'+(c.lvl||'?')+(c.worn?' worn':''):'locked'}`);for(const t of [1,2,3,4]){const f=fresh.filter(c=>c.tier===t);if(f.length)feed(`${COMP_TIERS[t]}: ${f.map(c=>c.name+' '+c.lvl).join(', ')}`)}}
    else if(kind==='comp')my.compNow=0;
    if(kind==='mate'){my.lastMate='';const c=ws.mate;if(c){let o=my.comps.find(x=>x.name===c.name&&x.tier===c.tier);const want=COMPANIONS[c.name][0],v=c.stats?.[want==='mainPct'?'main':want],read=v&&!c.low.includes(want)?{lvl:c.lvl,v}:null;got.push(`${c.name} (${COMP_TIERS[c.tier]}) Lv.${c.lvl}${c.worn?' worn':''}${read?` ${want}=${v}`:''}`);my.lastMate=`${c.name} Lv. ${c.lvl}`;
        if(!o){my.comps.push(o={name:c.name,tier:c.tier,lvl:c.lvl,on:c.worn});feed(`${c.name}, ${COMP_TIERS[c.tier]}, level ${c.lvl}`)}if(!o.edited)o.lvl=c.lvl;if(c.worn)o.on=true;if(read)o.read=read}}
    if(kind==='art'){my.lastArt='';for(const a of ws.arts){const A=ARTIFACTS.find(x=>x[0]===a.name),max=A[1]==='Legendary'?7:5,lvl=Math.min(max,a.lvl);let o=my.arts.find(x=>x.name===a.name);got.push(`${a.name} ${a.lvl}${a.worn?' worn':''}${a.stats?' '+JSON.stringify(a.stats):''}`);
        if(!o){my.arts.push(o={name:a.name,lvl,max,on:false,stats:{}});feed(`${a.name}, awakening ${lvl}${a.worn?', worn':''}${a.stats&&Object.keys(a.stats).length?': '+statBit(a.stats):''}`)}if(!o.edited)o.lvl=lvl;if(a.worn)o.on=true;if(a.stats)o.stats=a.stats;if(a.open){my.lastArt=a.name;o.open=true}}
      my.lastArt||=ws.arts.length?`${ws.arts.filter(a=>a.worn).length} equipped artifacts`:''}
    logScan(src,w,h,ws,kind||'none',got.filter(Boolean),Math.round(performance.now()-t0),(ws.near||[]).map(x=>x.text).join(' '));
    my.keys=kind+got.join();my.seen=my.seen||!!got.length;const N={char:'stats',player:'your class and level',item:'equipment',art:'artifacts',comp:'companions',mate:'a companion',weps:'your weapons',slot:'slot upgrades'};
    my.msg=kind&&got.length?`Read ${N[kind]} in the last picture.`:'Nothing readable found in the last picture.'}
  catch(e){log.push({id:newId(),t:stamp(),type:'error',mode:'',what:String(e?.message||e)});saveLog();my.msg='The text reader did not load. Check your connection and try again.'}
  finally{my.busy=false;if(my===scan)keep();if(cur()==='scan'&&!(timer&&/^sr-/.test(document.activeElement?.id)))draw()}}
async function readFiles(fs){for(const f of [...fs].filter(f=>f.type.startsWith('image/'))){try{const b=await createImageBitmap(f);await readPic(b,b.width,b.height)}catch{toast('That picture could not be opened')}}}
document.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith('image/'));if(!f.length)return;e.preventDefault();if(cur()!=='scan')location.hash='scan';readFiles(f)});
document.addEventListener('dragover',e=>{if(cur()==='scan'){e.preventDefault();$('drop')?.classList.add('over')}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop')?.classList.remove('over')});
document.addEventListener('drop',e=>{if(cur()==='scan'){e.preventDefault();$('drop')?.classList.remove('over');readFiles(e.dataTransfer.files)}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)ACT[b.dataset.a](b.dataset)});
document.addEventListener('change',e=>{const t=e.target,id=t.id,d=t.dataset;const go=()=>setTimeout(commit);
  if(id==='sfile'){const fs=[...t.files];t.value='';return readFiles(fs)}
  if(d.c==='srk'){const r=scan.rows[d.i];r.k=t.value;r.edited=true;return} if(d.c==='srv'){const r=scan.rows[d.i];r.v=parse(t.value);r.low=false;r.edited=true;return} if(d.c==='sra'){Object.assign(scan.arts[d.i],{lvl:+t.value,edited:true});return}
  if(d.c==='ca'){const p=S.items.find(p=>p.id===d.id),v=parse(t.value);if(v>0){((S.compSeen??={})[p.name+'|'+p.tier]??={})[p.lvl]=v;refit()}return go()}
  if(d.c==='srcl'){Object.assign(scan.comps[d.i],{lvl:clampInt(t.value,1,99),edited:true});return setTimeout(draw)}
  if(d.c==='srcw'){scan.comps[d.i].on=t.checked;return}
  if(d.c==='sraw'){scan.arts[d.i].on=t.checked;return}
  if(d.c?.[0]==='g'&&scan.gear[d.i]&&d.c.length===2){const g=scan.gear[d.i];g.edited=true;if(d.c==='gn')g.name=t.value.trim()||g.slot;if(d.c==='gs')g.slot=t.value;if(d.c==='gw')g.worn=t.checked;if(d.c==='gv'){(g.fixes??=[]).push(`${g.name} ${d.k}: read ${g.stats[d.k]}, saved ${parse(t.value)}`);g.stats[d.k]=parse(t.value);g.low=g.low.filter(k=>k!==d.k)}return}
  if(id==='boss'){S.boss=t.value;return go()}
  if(d.c==='wl'){const v=clampInt(t.value,0,200);S.weps={...S.weps,[d.k]:v};S.sample=false;sumWeapons();return go()}
  if(id==='st-atkPct'){S.atkAuto=!parse(t.value);S.ch.atkPct=parse(t.value);sumWeapons();S.sample=false;return go()}
  if(id.startsWith('st-')){S.ch[id.slice(3)]=parse(t.value);S.sample=false;return go()}
  if(id==='c-cls'){S.cls=t.value;S.sample=false;if(SKILLS[S.cls])filter.skill=S.cls;return go()}
  if(id==='c-lv'){S.lv=clampInt(t.value,1,999);return go()}
  if(id.startsWith('f-')){const k=id.slice(2),R={T:[1,3600],basicShare:[0,100],stun:[0,100],artSlots:[1,10],compSlots:[1,10]}[k];S.fight[k]=Math.max(R[0],Math.min(R[1],parse(t.value)));if(k.endsWith('Slots'))S.fight[k]=Math.round(S.fight[k]);return go()}
  if(id.startsWith('wi-')){trial[id.slice(3)]=parse(t.value);return setTimeout(draw)}
  if(id==='flt-skill'){filter.skill=t.value;return draw()}
  if(d.c==='cl'){setComp(d.n,+d.t,clampInt(t.value,0,99));S.sample=false;return go()}
  if(id.startsWith('sf-')){form['sf'+id[3].toUpperCase()]='ab'.includes(id[3])?+t.value:t.value;return setTimeout(draw)}
  if(d.c==='own'){const a=ARTIFACTS[d.i];const i=S.items.findIndex(p=>p.kind==='art'&&p.name===a[0]);if(i>=0){S.build=S.build?.filter(x=>x!==S.items[i].id)||null;S.items.splice(i,1)}else S.items.push({id:newId(),kind:'art',slot:'Artifact',name:a[0],lvl:0,stats:{},on:false});return go()}
  if(d.c==='aw'){S.items.find(p=>p.kind==='art'&&p.name===ARTIFACTS[d.i][0]).lvl=+t.value;return go()}
  if(d.c==='lock'){S.lock=t.checked?[...S.lock,d.k]:S.lock.filter(x=>x!==d.k);return save()}
  if(d.c==='pick'){const L=lineup();const s=L.find(x=>x.key===d.k),p=S.items.find(q=>q.id===t.value)||null;const o=L.find(x=>x!==s&&x.now&&x.now===p);if(o)o.now=s.now;s.now=p;S.build=L.map(x=>x.now?.id).filter(Boolean);return go()}
});
document.addEventListener('input',e=>{if(e.target.id==='snapnote')snapNote(e.target.value)});
document.addEventListener('toggle',e=>{const k=e.target.dataset?.d;if(k)form['open_'+k]=e.target.open},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
addEventListener('hashchange',()=>{menu(false);draw(1);scrollTo(0,0)});
draw(1);
}
