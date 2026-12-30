// Reads stats from screenshots. The text reader (Tesseract) runs in the browser, so images never leave the device.
const Scan = (() => {
  // Text shown in game: stat key. null means recognised but not used, so it is not mistaken for another stat.
  const LABELS = {
    'Attack':'atk','Main Stat':'main','Stat Prop Damage':'statProp','Damage':'damage','Damage Amplification':'amp',
    'Boss Monster Damage':'boss','Boss Damage':'boss','Basic Attack Damage':'basic','Skill Damage':'skill','Final Damage':'final',
    'Status Effect Damage':'status','Status Damage':'status','Critical Rate':'critRate','Critical Damage':'critDmg',
    'Min Damage Multiplier':'min','Max Damage Multiplier':'max','Defense Penetration':'pen','Attack Speed':'speed','Accuracy':'acc',
    'Normal Monster Damage':'normal','Max HP':'hp','HP':'hp','Max MP':'mp','Defense':'def','Evasion':'eva','Critical Resistance':'critRes','Damage Taken Decrease':'takenDec',
    'Debuff Tolerance':'tol','Debuff Tolerance Ignore':'tolIgn','Basic Attack Target Increase':'targets','Increased Basic Attack Target':'targets','Basic Attack Target':'targets','Skill Cooldown Decrease':'cdPct',
    'Buff Duration Increase':'buffDur','Buff Duration':'buffDur','Companion Summoning Duration Increase':'compDur','Companion Summon Duration':'compDur','Companion Duration':'compDur','All Skill Levels':'slAll','All Skill Level':'slAll','CP':'cp','Combat Power':'cp',
    'Main Stat Per Level':'mainLv','Main Stat Per Levels':'main4','MP Recovery Per Sec':'mpRec','EXP Gain':'exp','Meso Drop':'meso','STR':'str','DEX':'dex','INT':'int','LUK':'luk',
    'Damage Taken Increase':null,'HP Recovery Per Sec':null,'HP Recovery':null,'MP Recovery':null,'Speed':null,'Item Drop Rate':null
  };
  const SLOT_WORDS = {Hat:'Hat',Cap:'Hat',Helmet:'Hat',Top:'Top',Clothes:'Top',Overall:'Top',Bottom:'Bottom',Pants:'Bottom',Gloves:'Gloves',Glove:'Gloves',Shoes:'Shoes',Cape:'Cape',Belt:'Belt',Shoulder:'Shoulder',Pauldron:'Shoulder',Ring:'Ring',Pocket:'Pocket',Necklace:'Necklace',Pendant:'Necklace',Eye:'Eye accessory',Earrings:'Earrings',Face:'Face accessory'};
  const PLAIN = ['atk','main','sub','acc','hp','mp','def','eva','tol','tolIgn','targets','cdSec','sl1','sl2','sl3','sl4','slAll','cp','str','dex','int','luk','mainLv','mpRec'];
  const UNIT = {k:1e3,m:1e6,b:1e9,t:1e12,aa:1e15,ab:1e18,ac:1e21,ad:1e24};
  const norm = s => s.toLowerCase().replace(/\b([1-4])(st|nd|rd|th)\b/g,(m,d)=>['','first','second','third','fourth'][d]).replace(/[^a-z]/g,'');
  function dist(a,b){const d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}return d[b.length]}
  const near = (a,b) => {if(a===b)return true;if(Math.abs(a.length-b.length)>3||b.length<5)return false;return dist(a,b)<=Math.floor(b.length/6)};
  const isNum = t => /^[+x-]?\d[\d.,]*(%|a[a-d]|t|b|m|k|s|sec)?$/i.test(t);
  function number(t){const pc=/%/.test(t);let s=t.replace(/^[+x-]|%/gi,'').replace(/[.,]+$/,'');
    const u=(s.match(/[a-z]+$/i)||[''])[0].toLowerCase();s=s.replace(/[a-z]+$/i,'');
    if(/^\d{1,3}([.,]\d{3})+$/.test(s)&&!(pc&&/^\d+\.\d+$/.test(s)))s=s.replace(/[.,]/g,'');else s=s.replace(/,(?=\d{3}(\D|$))/g,'').replace(',','.');
    const mul=UNIT[u]||1;return {v:Math.round((parseFloat(s)||0)*mul*100)/100,pc}}
  // The game writes big numbers in two parts, such as 720M 717K. Add the parts that follow in smaller units.
  function valueAt(ws,i){const w=ws[i],a=number(w.t);let c=w.c,x1=w.x1;let last=UNIT[(w.t.match(/[a-z]+$/i)||[''])[0].toLowerCase()];
    for(let j=i+1;last&&j<ws.length;j++){const u=UNIT[(ws[j].t.match(/[a-z]+$/i)||[''])[0].toLowerCase()];if(!isNum(ws[j].t)||!u||u>=last||ws[j].x0-x1>w.h*1.6)break;a.v+=number(ws[j].t).v;c=Math.min(c,ws[j].c);x1=ws[j].x1;last=u}
    return {...a,c,x1}}
  // Tesseract sometimes joins or splits the two parts, so tidy the words first.
  const tidy=words=>words.flatMap(w=>{const d=w.text.trim().match(/^(\d[\d.,]*%?)([+-]\d[\d.,]*%?)$/);if(d){const {x0,x1,y0,y1}=w.bbox,q=x0+(x1-x0)*d[1].length/(d[1].length+d[2].length);return [{...w,text:d[1],bbox:{x0,x1:q-1,y0,y1}},{...w,text:d[2],bbox:{x0:q+1,x1,y0,y1}}]}
    const m=w.text.trim().match(/^([\d.,]+(?:a[a-d]|[kmbt]))(\d[\d.,]*[kmbt])$/i);if(!m)return [w];const {x0,x1,y0,y1}=w.bbox,mid=x0+(x1-x0)*m[1].length/(m[1].length+m[2].length);return [{...w,text:m[1],bbox:{x0,x1:mid,y0,y1}},{...w,text:m[2],bbox:{x0:mid,x1,y0,y1}}]});
  // On the Character screen the real stats are the list under the character. The cards on the right are upgrades.
  function panel(R,L){const text=R.map(r=>norm(r.w.map(w=>w.t).join(''))).join('|');if(!/maplerank|specialstat|maxlevel|enhancestat/.test(text))return null;
    const all=R.flatMap(r=>labelsIn(r,L).map(l=>({...l,h:r.h}))),h=all.map(l=>l.h).sort((a,b)=>a-b)[all.length>>1]||20;
    const right=R.flatMap(r=>r.w).filter(w=>/^(maple|special)$/i.test(w.t)).map(w=>w.x0).sort((a,b)=>a-b)[0]??1e9;
    const left=all.filter(l=>l.x0<right-h*3);if(!left.length)return null;// Walk left from each name to where its line starts, then take the most common start.
    const starts=left.map(l=>{const r=R.find(r=>r.w.some(w=>w.x0===l.x0&&Math.abs(w.x1-l.x1)<h*20));let x=l.x0;for(const w of [...(r?.w||[])].reverse())if(w.x1<=x&&x-w.x1<h&&/[a-z]{2}/i.test(w.t))x=w.x0;return x});
    const votes=x=>starts.filter(y=>Math.abs(x-y)<h*.6).length,x0=[...starts].sort((a,b)=>votes(b)-votes(a)||a-b)[0]-h*1.7;
    const cp=R.flatMap(r=>r.w).find(w=>/cp\)?$/i.test(w.t)&&w.x0<right-h*3&&w.x0>x0-h),top=cp?cp.y0-h:Math.min(...left.map(l=>R.find(r=>r.w.some(w=>w.x0===l.x0&&w.x1<=l.x1)).m))-h*2;return {x0:Math.max(0,x0),x1:right-h*1.5,y0:Math.max(0,top),h}}
  // Join words into rows by height on the page.
  function rows(words){const ws=words.filter(w=>w.text.trim()).map(w=>({t:w.text.trim(),c:w.confidence,x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1})).map(w=>({...w,m:(w.y0+w.y1)/2,h:w.y1-w.y0})).sort((a,b)=>a.m-b.m);
    const hh=ws.map(w=>w.h).sort((a,b)=>a-b)[ws.length>>1]||20,R=[];for(const w of ws){const r=R.find(r=>Math.abs(r.m-w.m)<.4*Math.min(Math.max(r.h,w.h),hh*1.3)+2);if(r){r.w.push(w);r.m=r.w.reduce((s,x)=>s+x.m,0)/r.w.length}else R.push({m:w.m,h:w.h,w:[w]})}
    R.forEach(r=>r.w.sort((a,b)=>a.x0-b.x0));return R.sort((a,b)=>a.m-b.m)}
  function labelsIn(r,L){const out=[];for(let i=0;i<r.w.length;){let hit=null;for(let n=Math.min(5,r.w.length-i);n>0&&!hit;n--){const part=r.w.slice(i,i+n);if(part.some(p=>isNum(p.t)))continue;const s=norm(part.map(p=>p.t).join(''));const k=Object.keys(L).filter(k=>near(s,norm(k))).sort((a,b)=>dist(s,norm(a))-dist(s,norm(b)))[0];if(k)hit={k:L[k],name:k,n,x0:part[0].x0,x1:part[n-1].x1,c:Math.min(...part.map(p=>p.c)),i}}
    if(hit){out.push(hit);i+=hit.n}else i++}return out}
  // words: [{text,confidence,bbox}]. Returns [{k,v,low}]
  // The list under the character: a value on the right, its name on the left over one or two lines.
  function sheet(words,L){const W=words.map(w=>({t:w.text.trim().replace(/^[oO](?=sec$)/,'0'),c:w.confidence,x0:w.bbox.x0,x1:w.bbox.x1,h:w.bbox.y1-w.bbox.y0,m:(w.bbox.y0+w.bbox.y1)/2})).filter(w=>w.t);
    const edge=Math.max(...W.filter(w=>isNum(w.t)).map(w=>w.x1)),hs=W.filter(w=>/[a-z]{4}/i.test(w.t)).map(w=>w.h).sort((a,b)=>a-b),h=hs[hs.length>>1]||20,out=[],keys=Object.keys(L);
    for(const v of W.filter(w=>isNum(w.t)&&edge-w.x1<h*1.6)){
      const line=W.filter(w=>Math.abs(w.m-v.m)<h*.5&&isNum(w.t)&&w.x1<=v.x1).sort((a,b)=>a.x0-b.x0);let i=line.length-1;const unit=t=>UNIT[(t.match(/[a-z]+$/i)||[''])[0].toLowerCase()];
      while(i>0&&unit(line[i].t)&&unit(line[i-1].t)>unit(line[i].t)&&line[i].x0-line[i-1].x1<h*1.6)i--;
      const start=line[i].x0,near2=W.filter(w=>w.x1<start&&Math.abs(w.m-v.m)<h*1.35&&/[a-z]{2}|^%$/i.test(w.t)&&w.c>30);
      const lines=[];for(const w of near2.sort((a,b)=>a.m-b.m)){const q=lines.find(q=>Math.abs(q[0].m-w.m)<h*.5);q?q.push(w):lines.push([w])}
      const txt=norm(lines.map(q=>q.sort((a,b)=>a.x0-b.x0).map(w=>w.t).join(' ')).join(' '));if(txt.length<2)continue;
      const best=keys.map(k=>[k,dist(txt,norm(k)),norm(k).length]).sort((a,b)=>a[1]-b[1]||b[2]-a[2])[0];if(best[1]>Math.max(0,Math.floor(best[2]/5)))continue;
      let k=L[best[0]];if(!k)continue;const a=valueAt(line,i);if(k==='cdPct'&&!a.pc)k='cdSec';if(a.pc&&k==='mp')k='mpPct';if(a.pc&&PLAIN.includes(k))continue;
      const low=a.c<80||(!PLAIN.includes(k)&&!a.pc)||(CAPS[k]&&a.v>CAPS[k]);const o=out.find(x=>x.k===k);if(!o)out.push({k,v:a.v,low:!!low});(out.ys??=[]).push(v.m);out.left=Math.min(out.left??1e9,...near2.map(w=>w.x0))}
    out.edge=edge;out.h=h;return out}
  // CP is always at the top left of the game window, such as 23AA 178T.
  function cpOf(words){for(let i=0;i<words.length-1;i++){const a=words[i],b=words[i+1];if(/^\d+a[a-d]$/i.test(a.text)&&/^\d+(t|a[a-c])$/i.test(b.text)&&a.confidence>75&&b.confidence>75)return number(a.text).v+number(b.text).v}return 0}
  // Job and level from the Player Info window.
  function player(words,classes){const t=words.map(w=>w.text).join(' ');if(!/player\s*info/i.test(t))return null;const cls=names(words,classes).sort((a,b)=>b.length-a.length)[0];const lv=level(words);return cls||lv?{...(cls&&{cls}),...(lv&&{lv})}:null}
  function stats(words,{mainStat,subStat,item}={}){
    const L={...LABELS};['1st','2nd','3rd','4th'].forEach((n,i)=>{for(const t of ['Job Skill Level','Job Skill Levels','Job Skill Lv'])L[n+' '+t]='sl'+(i+1)});if(item)for(const s of ['STR','DEX','INT','LUK'])L[s]=s===mainStat?'main':s===subStat?'sub':null;
    if(words.panel){const o=sheet(tidy(words),L);if(words.cp&&!o.some(x=>x.k==='cp'))o.push({k:'cp',v:words.cp,low:false});return o}const R=rows(tidy(words)),out=[];
    const take=(l,ws,i)=>{if(l.k===null||l.k===undefined)return;const w=valueAt(ws,i),{v,pc}=w;let k=l.k;
      if(k==='atk'&&pc)k='atkPct';if(k==='cdPct'&&!pc)k='cdSec';if(k==='mp'&&pc)k='mpPct';if(pc&&PLAIN.includes(k))return;
      if(!v)return;const plain=PLAIN.includes(k);
      const low=w.c<75||l.c<50||(!plain&&!pc)||(!plain&&v>50000&&k!=='atkPct'&&k!=='statProp')||(CAPS[k]&&v>CAPS[k]);
      const o=out.find(x=>x.k===k);if(o){if(item){o.v=Math.round((o.v+v)*100)/100;o.low=true}else if(o.low&&!low)Object.assign(o,{v,low})}else out.push({k,v,low:!!low})};
    R.forEach((r,ri)=>{const ls=labelsIn(r,L);ls.forEach((l,i)=>{const stop=ls[i+1]?.x0??1e9;const q=r.w.findIndex(w=>w.x0>=l.x1-2&&w.x0<stop&&isNum(w.t));if(q>=0)return take(l,r.w,q);
      const b=R[ri+1];if(!b||b.m-r.m>r.h*3.2)return;const mid=(l.x0+l.x1)/2,w2=b.w.filter(w=>isNum(w.t)&&w.x1>l.x0-40&&w.x0<l.x1+40).sort((a,c)=>Math.abs((a.x0+a.x1)/2-mid)-Math.abs((c.x0+c.x1)/2-mid))[0];if(w2&&!labelsIn(b,L).length)take(l,b.w,b.w.indexOf(w2))})});
    return out}
  const CAPS={pen:100,speed:150};
  function slot(words){for(const w of words){const k=Object.keys(SLOT_WORDS).find(k=>norm(w.text)===norm(k));if(k)return SLOT_WORDS[k]}return ''}
  // Which of these names appears in the picture? Also finds "Awakening 3" or "Lv. 12" next to it.
  function names(words,list){const all=rows(words).map(r=>norm(r.w.map(w=>w.t).join('')));const flat=all.join('|');
    return list.filter(n=>{const s=norm(n);return flat.includes(s)||all.some(r=>r.length>=s.length-2&&r.length<=s.length+3&&s.length>7&&dist(r,s)<=2)})}
  function level(words){const m=words.map(w=>w.text).join(' ').match(/L[vV][.,]?\s*(\d{1,3})/);return m?+m[1]:0}
  // Bigger, grey and dark-on-light reads best.
  function prepare(src,w,h,box){const b=box||{x0:0,y0:0,x1:w,y1:h},bw=b.x1-b.x0,bh=b.y1-b.y0,s=box?Math.min(4,Math.max(1,44/box.h)):Math.min(3,Math.max(1,2400/w)),c=document.createElement('canvas');c.width=Math.round(bw*s);c.height=Math.round(bh*s);const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,b.x0,b.y0,bw,bh,0,0,c.width,c.height);c.s=s;
    const d=g.getImageData(0,0,c.width,c.height),p=d.data;let sum=0;// See-through windows: keep only bright text and drop whatever shows through behind it.
    if(b.dark)for(let i=0;i<p.length;i+=4){const v=Math.max(p[i],p[i+1],p[i+2]);p[i]=p[i+1]=p[i+2]=Math.max(0,Math.min(255,(v-125)*2.6))}
    for(let i=0;i<p.length;i+=4){const v=p[i]*.3+p[i+1]*.59+p[i+2]*.11;p[i]=v;sum+=v}const inv=sum/(p.length/4)<115;for(let i=0;i<p.length;i+=4){const v=inv?255-p[i]:p[i];p[i]=p[i+1]=p[i+2]=v}g.putImageData(d,0,0);return c}
  let worker;
  const lib=()=>window.Tesseract?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=ok;s.onerror=()=>{s.remove();no(new Error('load'))};document.head.append(s)});
  // Read doubtful or missing values again, one at a time and larger. A thin 1 is easy to lose in a long list.
  async function recheck(k,src,w,h,B,words){const S=Math.min(4,Math.max(1,44/B.h)),W=words.filter(x=>x.text.trim()),mid=x=>(x.bbox.y0+x.bbox.y1)/2,nums=W.filter(x=>isNum(x.text.trim()));if(!nums.length)return;
    const hh=B.h*S,sure=nums.filter(x=>x.confidence>80).map(x=>x.bbox.x1),ends=sure.length>2?sure:nums.map(x=>x.bbox.x1),near2=x=>ends.filter(y=>Math.abs(x-y)<hh*.5).length,edge=[...ends].sort((a,b)=>near2(b)-near2(a)||b-a)[0],vals=nums.filter(x=>edge-x.bbox.x1<hh*1.6&&x.bbox.x1-edge<hh*.8),todo=[];
    for(const v of vals)if(v.confidence<(B.dark?70:90)&&!nums.some(n=>n!==v&&Math.abs(mid(n)-mid(v))<hh*.5&&n.bbox.x1<=v.bbox.x0+2&&v.bbox.x0-n.bbox.x1<hh*1.6))todo.push({v,x0:v.bbox.x0-hh*.9,y:mid(v)});
    const left=W.filter(x=>/[a-z]{2}/i.test(x.text)&&x.confidence>60&&x.bbox.x1<edge-hh*2).map(mid).sort((a,b)=>a-b),gaps=[];
    for(const y of left){if(y<hh*2.5||vals.some(v=>Math.abs(mid(v)-y)<hh*1.35))continue;const g=gaps.at(-1);g&&y-g.at(-1)<hh*1.6?g.push(y):gaps.push([y])}
    for(const g of gaps)todo.push({gap:1,x0:edge-hh*3,y:(g[0]+g.at(-1))/2});
    if(!todo.length)return;await k.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789.,%KMBTAsec'});
    try{for(const t of todo.slice(0,B.dark?4:8)){let best=null;for(const z of B.dark?t.gap?[44,34]:[44]:[30,64]){const box={x0:Math.max(0,B.x0+t.x0/S),x1:Math.min(w,B.x0+(edge+hh*.5)/S),y0:Math.max(0,B.y0+(t.y-hh*.85)/S),y1:Math.min(h,B.y0+(t.y+hh*.85)/S),h:B.h*44/z,dark:B.dark};
        const got=((await k.recognize(prepare(src,w,h,box))).data.words||[]).filter(x=>isNum(x.text.trim()));const g=got.at(-1);if(g&&got.length===1&&(!best||g.confidence>best.confidence))best=g}
      if(!best)continue;const text=best.text.trim();
      if(t.v){const a=t.v.text.trim(),longer=text.endsWith(a)&&text.length>a.length;if(longer){t.v.text=text;t.v.confidence=Math.min(79,best.confidence)}else if(text===a)t.v.confidence=Math.max(best.confidence,t.v.confidence);else t.v.confidence=Math.min(79,t.v.confidence)}
      else words.push({text,confidence:Math.min(79,best.confidence),bbox:{x0:edge-hh*.6*text.length,x1:edge,y0:t.y-hh/2,y1:t.y+hh/2}})}}
    finally{await k.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:''})}}
  // ---- Which game window is open?
  const joined=ws=>norm(ws.filter(w=>w.confidence>55).map(w=>w.text).join(''));
  // "On-Equip Effect" can lose its first letters. The word after it says where it should start.
  function mend(ws){const E=ws.filter(w=>/^effect/i.test(w.text.trim()));for(const w of ws)if(/^.{0,4}equip$/i.test(w.text.trim())&&!/^on.?equip$/i.test(w.text.trim())){const a=w.bbox,m=(a.y0+a.y1)/2,e=E.find(q=>Math.abs((q.bbox.y0+q.bbox.y1)/2-m)<a.y1-a.y0&&q.bbox.x0>a.x1&&q.bbox.x0-a.x1<(a.y1-a.y0)*2);if(e){w.text='On-Equip';w.confidence=90;a.x0=Math.min(a.x0,e.bbox.x1-(e.bbox.x1-e.bbox.x0)*2.64);a.y0=Math.min(a.y0,e.bbox.y0);a.y1=Math.max(a.y1,a.y0+(e.bbox.y1-e.bbox.y0)*1.3)}}return ws}
  // Preset Settings: the chosen preset is the blue tab on the left. Its name is white, so the red channel shows it best.
  async function preset(k,src,w,h){const W=Math.round(w*.143),g0=document.createElement('canvas');g0.width=W;g0.height=h;const g=g0.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,W,h,0,0,W,h);const blue=(x,y)=>{const [r,G,b]=g.getImageData(x,y,1,1).data;return r<90&&G>140&&b>160};
    let a=-1,b=-1;for(let y=Math.round(h*.08);y<h;y+=3)if([.06,.1,.14].filter(q=>blue(Math.round(W*q),y)).length>1){if(a<0)a=y;b=y}else if(a>=0&&b-a>h*.04)break;else a=-1;if(a<0||b-a<h*.04||b-a>h*.2)return '';
    const S=2,c=document.createElement('canvas');c.width=W*S;c.height=(b-a)*S;const G=c.getContext('2d',{willReadFrequently:true});G.imageSmoothingQuality='high';G.drawImage(src,0,a,W,b-a,0,0,c.width,c.height);const d=G.getImageData(0,0,c.width,c.height),p=d.data;for(let i=0;i<p.length;i+=4){const v=255-Math.max(0,Math.min(255,(p[i]-120)*2));p[i]=p[i+1]=p[i+2]=v}G.putImageData(d,0,0);
    await k.setParameters({tessedit_pageseg_mode:'6'});try{return ((await k.recognize(c)).data.words||[]).filter(q=>q.confidence>45&&/[a-z0-9]/i.test(q.text)).map(q=>q.text.trim().replace(/[^\w'&.-]/g,'')).join(' ').slice(0,40)}finally{await k.setParameters({tessedit_pageseg_mode:'11'})}}
  function detect(ws){const t=joined(ws);
    if(/securityverification/.test(t))return 'halt';
    if(/weaponmastery.*reachawakening/.test(t)||ws.filter(w=>/^enhanced$/i.test(w.text.trim())).length>1&&ws.some(w=>/^[1-4](st|nd|rd|th)$/i.test(w.text.trim())))return 'more';
    // Guild research pages are full of stat names, but they are not the character sheet.
    if(/researchlist|labeffects|guildmember.*guildshop/.test(t)&&!/appliedstats.*guildmemberskill.*damage.*%/.test(t.replace(/researchlist/,'')))return '';
    if(/playerinfo/.test(t))return 'player';
    if(/heropower.*ability|medalinventoryeffect|journeychest|herosjourney.*(inventoryeffect|specialoption)|appliedstats|costumeinventoryeffect/.test(t))return 'more';
    if(/equippedartifact|artifactresonance|resonanceamplification/.test(t))return 'art';
    if(/enhanceequipmentslot|equipmentslot.*starforce|scrollenhancement.*starforce|starforce.*potentialoptions/.test(t))return 'slot';
    if(/weapon.?mast|weapon.{0,8}ery|awakenall/.test(t))return 'weps';
    if(/summoningeffect|successionrate/.test(t)&&!/maincompanion/.test(t)&&ws.some(w=>/^\((1st|2nd|3rd|4th)\)$/i.test(w.text.trim())))return 'mate';
    if(/maincompanion|subcompanion/.test(t)||/levelupall/.test(t)&&/applypreset|successionrate|cooldown|companion/.test(t))return 'comp';
    if(/onequipeffect/.test(t))return 'item';
    if(/maplerank|specialstat/.test(t)&&panel(rows(tidy(ws)),LABELS))return 'char';
    return ''}
  const RAR=/^(normal|rare|epic|unique|l?egendary|mystic|ancient)\+?$/i;
  const flat=ws=>tidy(ws).map(w=>({t:w.text.trim(),c:w.confidence,x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1,h:w.bbox.y1-w.bbox.y0,m:(w.bbox.y0+w.bbox.y1)/2})).filter(w=>w.t);
  function match(text,L=LABELS){const s=norm(text);if(s.length<2)return null;const b=Object.keys(L).map(k=>[k,dist(s,norm(k)),norm(k).length]).sort((a,b)=>a[1]-b[1]||b[2]-a[2])[0];return b[1]<=Math.floor(b[2]/6)?b[0]:null}
  const line=(ws,y,h)=>ws.filter(w=>Math.abs(w.m-y)<h*.5).sort((a,b)=>a.x0-b.x0);
  // Item pop-ups: every "On-Equip Effect" heading is one item. The one marked Equipped is what is worn.
  function popups(ws,w,h){const F=flat(ws),heads=F.filter(a=>/^on.?equip$/i.test(a.t)&&F.some(b=>/^effect/i.test(b.t)&&Math.abs(a.m-b.m)<a.h&&b.x0>a.x1&&b.x0-a.x1<a.h*3)).sort((a,b)=>a.x0-b.x0);
    return heads.map((a,i)=>{const H=a.h,n=heads[i+1],e=F.find(b=>/^effect/i.test(b.t)&&Math.abs(a.m-b.m)<a.h&&b.x0>a.x1&&b.x0-a.x1<a.h*3),wide=Math.max(H*23,(e.x1-a.x0)*2.85);return {x0:Math.max(0,a.x0-H),x1:Math.min(w,n?n.x0-H*1.1:i?a.x0+(a.x0-heads[i-1].x0)*.965:a.x0+wide),y0:Math.max(0,a.m-H*14),y1:Math.min(h,a.m+H*17),h:H*.85}})}
  function item(ws,labels={}){const F=flat(ws),a=F.find(w=>/^on.?equip$/i.test(w.t));if(!a)return null;const H=a.h,L={...LABELS,...labels},o={kind:'gear',stats:{},low:[],worn:F.some(w=>/^equipped$/i.test(w.t)&&w.m<a.m)};
    ['1st','2nd','3rd','4th'].forEach((n,i)=>{for(const t of ['Job Skill Level','Job Skill Lv'])L[n+' '+t]='sl'+(i+1)});
    const r=F.find(w=>RAR.test(w.t)&&w.m<a.m);if(r){o.rarity=/egendary/i.test(r.t)?'Legendary':r.t.replace('+','');const type=F.filter(w=>w.m>r.m-H*.6&&w.m<r.m+H*1.9&&w.x0>=r.x0-H*.4&&w!==r&&(/[a-z]{3}/i.test(w.t)||w.t==='2')&&!/^equipped$/i.test(w.t)&&w.x0<r.x0+H*11).sort((p,q)=>Math.abs(p.m-q.m)<H*.5?p.x0-q.x0:p.m-q.m).map(w=>w.t).join(' ');o.type=type;
      for(const k in SLOT_WORDS){const m=type.match(new RegExp('\\b'+k+'\\b(\\s*2\\b)?','i'));if(m){o.slot=SLOT_WORDS[k]+(m[1]&&/ring|necklace/i.test(k)?' 2':'');break}}
      const up=F.filter(w=>w.m<r.m-H*1.2&&w.m>r.m-H*5&&w.c>35&&/^[a-z'’\-]{2,}$/i.test(w.t));if(up.length){const y=Math.max(...up.map(w=>w.m));const nm=line(up,y,H);o.name=nm.map(w=>w.t.replace(/^vv/i,'W')).map(t=>t[0].toUpperCase()+t.slice(1)).join(' ');o.nameC=nm.reduce((t,w)=>t+w.c*w.t.length,0)}}
    const top=F.filter(w=>w.m<a.m);const under=top.filter(w=>!r||w.x0>=r.x0-H*.5);o.tier=+(under.filter(w=>/^T[1-4]$/.test(w.t)).map(w=>w.t[1])[0]||(r&&under.some(w=>/^T[TtlIi|]$/.test(w.t)&&w.m>r.m&&w.x0<r.x0+H)?1:0));
    // The level is under the rarity. The copy on the item's picture is too small to trust.
    const lvs=top.map((w,i)=>{const m=w.t.match(/^L[vy][.,]?(\d{1,3})?(\/\d+)?$/i);if(!m)return null;const n=m[1]||top.find(q=>q!==w&&/^\d{1,3}(\/\d+)?$/.test(q.t)&&Math.abs(q.m-w.m)<H*.5&&q.x0>w.x1-2&&q.x0-w.x1<H)?.t;return n?{v:parseInt(n),x:w.x0,m:w.m}:null}).filter(q=>q&&q.v>0&&q.v<=200&&(!r||q.x>=r.x0-H*1.3&&q.m>r.m));o.lvl=lvs.sort((p,q)=>q.m-p.m)[0]?.v||0;
    const own=F.find(w=>/^inventory$/i.test(w.t)&&w.m>a.m+H&&Math.abs(w.x0-a.x0)<H*2);if(!o.slot&&(own||F.some(w=>/^awakening$/i.test(w.t)&&w.m<a.m)))o.kind='weapon';
    const end=own?own.m:F.find(w=>/^(dismantle|equip)$/i.test(w.t)&&w.m>a.m+H*2)?.m??1e9,done=new Set();
    if(own){const ln=F.filter(w=>w.m>own.m+H&&w.m<own.m+H*5),n=ln.find(w=>/^attack$/i.test(w.t)),v=n&&ln.find(w=>isNum(w.t)&&/%/.test(w.t)&&Math.abs(w.m-n.m)<H*.5);if(v)o.inv=number(v.t).v}
    for(const w of F.filter(w=>w.m>a.m+H&&w.m<end-H*.6&&/[a-z]{2}/i.test(w.t)&&!isNum(w.t)).sort((p,q)=>p.m-q.m)){const key=Math.round(w.m/(H*.8));if(done.has(key)||done.has(key-1)&&[...done.values()].length&&line(F,w.m,H).some(x=>x.used))continue;
      const ln=line(F,w.m,H),i=ln.findIndex(x=>isNum(x.t)&&!/^(1st|2nd|3rd|4th)$/i.test(x.t));ln.forEach(x=>x.used=1);done.add(key);if(i<1)continue;
      o.lines=(o.lines||0)+1;const name=match(ln.slice(0,i).filter(x=>/[a-z]{2}|^\d(st|nd|rd|th)$/i.test(x.t)).map(x=>x.t).join(' '),L);let k=name&&L[name];if(!k)continue;const v=valueAt(ln,i);let val=v.v,low=v.c<80;
      if(k==='atk'&&v.pc)k='atkPct';if(k==='mp'&&v.pc)k='mpPct';if(v.pc&&PLAIN.includes(k))continue;if(!v.pc&&!PLAIN.includes(k))low=true;
      // "8 8" next to each other can be read as one 88 when the change equals the value.
      const tw=String(val).match(/^(\d{1,2})\1$/);if(!o.worn&&tw&&/^(sl|acc|eva|tol)/.test(k)&&!ln.slice(i+1).some(x=>isNum(x.t))){val=+tw[1];low=true}
      if(o.kind==='weapon'&&k in o.stats){if(k==='atkPct')o.inv=val;continue}// the second Attack is the inventory one
      if(/^sl\d$/.test(k)&&val>99){val=+String(val).slice(0,2);low=true}
      (o.order??=[]).push(k);if(k in o.stats){(o.extra??={})[k]=val;if(k==='atk')o.subAtk=val}
      o.stats[k]=Math.round(((o.stats[k]||0)+val)*100)/100;if(low&&!o.low.includes(k))o.low.push(k)}
    return o}
  // Companion details: only the name, job and level are needed, the rest follows from those.
  function mate(ws,all){const F=flat(ws),t=F.find(w=>/^[([]?(1st|2nd|3rd|4th)[)\]]?$/i.test(w.t));if(!t)return null;const H=t.h,ln=line(F,t.m,H*1.2).filter(w=>w.x1<=t.x0+2&&/[a-z]{2}/i.test(w.t)&&w.x0>t.x0-H*16).map(w=>w.t),s=norm(ln.join(''));
    let name=all.map(n=>[n,dist(s.slice(-norm(n).length),norm(n)),norm(n).length]).filter(b=>b[1]<=Math.floor(b[2]/5)).sort((a,b)=>a[1]-b[1]||b[2]-a[2])[0]?.[0];
    if(!name&&/lightning|icel/.test(s))name=all.find(n=>/^Ice/.test(n));if(!name&&/poison|firep/.test(s))name=all.find(n=>/^Fire/.test(n));
    const lv=F.filter(w=>/^(L[vy][.,]?)?\d{1,2}\/\d{1,2}$/i.test(w.t)&&w.m>t.m&&w.m-t.m<H*5&&w.x0<t.x1).map(w=>w.t.match(/(\d+)\/(\d+)/)).find(m=>+m[1]&&+m[1]<=+m[2]);if(!name||!lv)return null;
    return {name,tier:+t.t.match(/\d/)[0],lvl:+lv[1],max:+lv[2],worn:F.some(w=>/^(equipped|unequip)$/i.test(w.t))}}
  // Artifact window: the equipped list on the left, and the one that is open in the middle.
  function artifacts(ws,all){const F=flat(ws).filter(w=>w.c>45),hs=F.filter(w=>/[a-z]{4}/i.test(w.t)).map(w=>w.h).sort((a,b)=>a-b),H=hs[hs.length>>1]||24,out=[];
    const find=s=>{s=norm(s);return s.length<5?null:all.map(n=>[n,dist(s,norm(n)),norm(n).length]).sort((a,b)=>a[1]-b[1]).filter(b=>b[1]<=Math.floor(b[2]/5))[0]?.[0]||null};
    for(const st of F.filter(w=>/^stage$/i.test(w.t))){const ln=line(F,st.m,H*1.2),i=ln.indexOf(st),n=ln.slice(i+1).find(w=>/^\d{1,2}$/.test(w.t)&&w.x0-st.x1<H*5);if(!n)continue;
      const p=ln.slice(0,i).filter(w=>/^prop/i.test(w.t)).at(-1);if(!p)continue;const left=[];let x=p.x0;for(const w of ln.filter(w=>w.x1<=p.x0+2&&/[a-z]{2}/i.test(w.t)).reverse()){if(x-w.x1>H*7)break;left.unshift(w);x=w.x0}
      const text=left.map(w=>w.t).join(' '),lvl=+n.t;
      if(/inventory/i.test(text)){const x0=left.find(w=>/inventory/i.test(w.t)).x0-H*1.3,x1=n.x1+H,col=F.filter(w=>w.x0>x0&&w.x1<x1&&w.c>80&&/[a-z]{2}/i.test(w.t)&&w.m<st.m).sort((a,b)=>Math.abs(a.m-b.m)<H*.5?a.x0-b.x0:a.m-b.m).map(w=>w.t);
          const t=norm(col.slice(0,9).join(''));const name=[...all].sort((a,b)=>b.length-a.length).find(k=>t.includes(norm(k)));if(!name)continue;const stats={};
          const pot=F.find(w=>/^potential$/i.test(w.t)&&w.x0>x0&&w.x1<x1&&w.m>st.m);if(pot){potential(F.filter(w=>w.x0>x0&&w.x1<x1&&w.m>pot.m+H&&w.m<pot.m+H*11),H,stats);out.pot={x0,x1,y0:pot.m+H,y1:pot.m+H*11,h:H}}
          out.push({name,lvl,stats,open:true})}
      else{const name=find(text);if(name)out.push({name,lvl,worn:true})}}
    return out}
  function potential(F,H,stats,min=80){const seen=[];for(const n of F.filter(w=>isNum(w.t)&&w.c>=min)){if(seen.some(y=>Math.abs(y-n.m)<H*.6))continue;const q=line(F,n.m,H*1.2),j=q.indexOf(n);if(q.slice(0,j).some(w=>isNum(w.t)))continue;// a star with a number means that line is still locked
    const t=match(q.slice(0,j).filter(w=>!RAR.test(w.t)&&/[a-z]{2}/i.test(w.t)&&w.c>60).map(w=>w.t).join(' ')),k=t&&LABELS[t];if(!k)continue;seen.push(n.m);const v=valueAt(q,j);if(v.v)stats[v.pc&&k==='atk'?'atkPct':v.pc&&k==='main'?'mainPct':k]=v.v}return stats}
  const box=(bs)=>({x0:Math.min(...bs.map(b=>b.x0)),x1:Math.max(...bs.map(b=>b.x1)),y0:Math.min(...bs.map(b=>b.y0)),y1:Math.max(...bs.map(b=>b.y1))});
  // Reads one picture and says which window it was: char, player, item, mate, art, comp or nothing.
  async function read(src,w,h,arts=[],live=false,mates=[],knows=()=>true){await lib();worker??=Tesseract.createWorker('eng',1).then(async k=>{await k.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'});return k});
    let k;try{k=await worker}catch(e){worker=null;throw e}
    if(known?.kind==='char'&&known.w===w&&known.h===h){const near=await list(k,src,w,h,known.B);if(near.area&&Math.abs(near.left-known.left)<known.B.h){known.area=near.area;near.kind='char';near.rank=await rank(k,src,w,h);return near}}
    if(known?.kind==='comp'&&known.s&&known.w===w&&known.h===h){const m=await tiles(k,src,w,h,known.s);if(m){const o=[];o.kind='comp';o.mates=m;return o}}
    // Only the weapon list was scrolled: no need to read the open weapon again.
    if(known?.kind==='weps'&&known.w===w&&known.h===h&&known.pop&&moved(text(src,known.pop),known.ink)<9){const q=await weapons(k,src,w,h);if(q?.length){const o=[];o.kind='weps';o.weps=q;o.items=[];return o}}
    known=null;const big=prepare(src,w,h),f=1/big.s,words=mend((await k.recognize(big)).data.words||[]);let kind=detect(words);words.kind=kind;
    const whole=b=>({x0:b.x0*f,x1:b.x1*f,y0:b.y0*f,y1:b.y1*f});
    if(kind==='char'){const b=panel(rows(tidy(words)),LABELS),B={x0:b.x0*f,y0:b.y0*f,x1:Math.min(w,b.x1*f),y1:h,h:b.h*f},near=await list(k,src,w,h,B);near.cp=cpOf(words);near.kind='char';if(near.area){known={kind,w,h,B,area:near.area,left:near.left,also:{x0:w*.36,x1:w*.935,y0:h*.578,y1:h*.905}};near.rank=await rank(k,src,w,h)}return near}
    if(kind==='mate'){const c=words.mate=mate(words,mates);
      if(c&&!knows(c)){const b=popups(words,big.width,big.height)[0];if(b){b.x1=big.width*.585;const B={...whole(b),h:b.h*f,dark:true},near=(await k.recognize(prepare(src,w,h,B))).data.words||[];await recheck(k,src,w,h,B,near);const g=words.filter(q=>q.bbox.x0*f>=b.x0*f-2&&q.bbox.x1<=b.x1+2),wide=item(g),it=item(near);c.stats={...it?.stats,...wide?.stats};c.low=[...(wide?.low||it?.low||[])]}}
      known={kind,w,h,area:{x0:w*.6,x1:w*.98,y0:h*.03,y1:h*.21}}}
    else if(kind==='more'){words.more=await extra(k,src,words.map(q=>({...q,bbox:whole(q.bbox)})),w,h);const on=Object.keys(words.more||{}).join();known={kind,w,h,light:/hero|medal|costume|mastery (R|E|U|L|M|A)/.test(on),area:/journey/.test(on)?{x0:w*.6,x1:w*.97,y0:h*.14,y1:h*.75}:/hero/.test(on)?{x0:w*.03,x1:w*.36,y0:h*.2,y1:h*.95}:/guild/.test(on)?{x0:w*.335,x1:w*.665,y0:h*.3,y1:h*.75}:{x0:w*.18,x1:w*.7,y0:h*.18,y1:h*.95}}}
    else if(kind==='slot'){words.slot=await enhance(k,src,w,h,words,f);known={kind,w,h,area:{x0:w*.21,x1:w*.93,y0:h*.18,y1:h*.94}}}
    else if(kind==='item'||kind==='weps'){const pre=/presetsettings/.test(joined(words)),set=pre?await preset(k,src,w,h):'';words.set=set;const P=popups(words,big.width,big.height).map(b=>({...whole(b),h:b.h*f}));if(pre)for(const b of P)b.y0=Math.max(0,b.y0-b.h*2);words.items=[];for(const b of P){b.dark=true;const bag=words.find(q=>/^inventory$/i.test(q.text)&&q.bbox.x0*f>=b.x0-2&&q.bbox.x0*f<b.x0+b.h*4&&q.bbox.y0*f>b.y0+(b.y1-b.y0)*.4),full=b.y1;if(bag)b.y1=bag.bbox.y0*f-b.h*.3;const near=mend((await k.recognize(prepare(src,w,h,b))).data.words||[]);await recheck(k,src,w,h,b,near);words.near=(words.near||[]).concat(near);let it=item(near);
        // The first, wider look often has the cleaner name, and can fill in a line the close look missed.
        const g=words.filter(q=>q.bbox.x0*f>=b.x0&&q.bbox.x1*f<=b.x1+2&&q.bbox.y0*f>=b.y0&&q.bbox.y1*f<=full),o=item(g);if(!it){it=o;if(!it)continue}else if(o){if(o.name&&(!it.name||o.nameC>it.nameC))it.name=o.name;for(const q of ['slot','rarity','tier','lvl','inv'])it[q]||=o[q];if(it.slot)it.kind='gear';for(const q in o.stats)if(it.stats[q]==null&&!o.low.includes(q)){it.stats[q]=o.stats[q];it.low.push(q)}}
        it.kind=it.slot?'gear':bag||it.kind==='weapon'||o?.kind==='weapon'?'weapon':'gear';if(it.kind==='weapon'){it.inv||=o?.inv;if(o?.name&&o.nameC>70*o.name.length)it.name=o.name}if(it.kind==='gear')await six(k,src,w,h,b,near,it);if(pre){if(it.worn&&set)it.set=set;it.worn=false;it.preset=true}if(Object.keys(it.stats).length)words.items.push(it)}
      if(words.items.some(i=>(i.worn||i.set)&&i.kind==='gear'))words.up=await beside(k,src,w,h,words,f);
      if(kind==='weps'||words.items.some(i=>i.kind==='weapon')){kind=words.kind='weps';words.weps=await weapons(k,src,w,h);const q=words.weps?.s||w/2000;known={kind,w,h,pop:P[0]&&box(P),ink:P[0]&&text(src,box(P)),area:{x0:w-640*q,x1:w-105*q,y0:h*.17,y1:h*.83}}}
      else if(P.length)known={kind,w,h,area:box(P.map(b=>({...b,y0:b.y0+(b.y1-b.y0)*.12})))}}
    else if(kind==='art'){words.arts=artifacts(words,arts);const p=words.arts.pot,a=words.arts.find(a=>a.open);if(p&&a){const B={...whole(p),h:p.h*f*.8},near=(await k.recognize(prepare(src,w,h,B))).data.words||[],F=flat(near),H=p.h*f*Math.min(4,Math.max(1,44/B.h)),more=potential(F,H,{},60);words.near=near;for(const q in more)a.stats[q]??=more[q]}
      words.shelf=shelf(src,w,h,words.arts.filter(a=>a.worn).map(a=>a.name),a?.name);const rs=flat(words).map(q=>({...q,x0:q.x0*f,x1:q.x1*f,m:q.m*f})),iv=rs.find(q=>/^inventory$/i.test(q.t)&&q.x0>w*.33&&q.x0<w*.45),po=iv&&rs.find(q=>/^potential$/i.test(q.t)&&q.x0>w*.33&&q.x0<w*.45&&q.m>iv.m);
      // The real inventory effect, as the game shows it, beats the worked out one.
      if(iv&&a){const got={},end=po?po.m-8:iv.m+h*.13;for(const n of rs.filter(q=>q.c>60&&isNum(q.t)&&q.x0>w*.5&&q.x1<w*.7&&q.m>iv.m+h*.02&&q.m<end)){const m=match(rs.filter(q=>q.c>50&&Math.abs(q.m-n.m)<n.h*f*.7&&q.x0>w*.34&&q.x1<=n.x0).sort((a,b)=>a.x0-b.x0).map(q=>q.t).join(' '));const v=number(n.t);if(m&&LABELS[m]&&v.v)got[LABELS[m]+(v.pc&&PLAIN.includes(LABELS[m])?'Pct':'')]=v.v}if(Object.keys(got).length)a.inv=got}
      const ra=rs.find(q=>/^resonance$/i.test(q.t)&&q.x0>w*.7&&q.m>h*.7);if(ra){words.more={resonance:{}};for(const [n,k] of [['stat','main'],['hp','hp']]){const l=rs.find(q=>q.t.toLowerCase()===n&&q.x0>w*.7&&q.m>ra.m),v=l&&rs.find(q=>isNum(q.t)&&Math.abs(q.m-l.m)<q.h*.7*f&&q.x0>l.x1&&q.c>60);if(v)words.more.resonance[k]=number(v.t).v}}
      known={kind,w,h,area:{x0:w*.34,x1:w*.985,y0:h*.14,y1:h*.67}}}
    else if(kind==='comp'){words.mates=await tiles(k,src,w,h,0);const s=words.mates?.s;if(s){known={kind,w,h,s,area:{x0:w-572*s,x1:w-30*s,y0:h-985*s,y1:h-120*s}}}else known={kind,w,h,area:{x0:0,x1:w,y0:h*.12,y1:h*.95}}}
    else if(kind==='player')known={kind,w,h,area:{x0:w*.25,x1:w*.8,y0:h*.2,y1:h*.8}};
    else{known={kind:'',w,h,area:{x0:0,x1:w,y0:0,y1:h}};if(!live&&!/guild|researchlist|equipment|reachawakening/.test(joined(words))){const s=stats(words,{});if(s.length>4)words.kind='char'}}
    return words}
  // ---- Companion list: 5 beginners, then the same 16 in every rarity, always in this order and 4 to a row.
  // Colour patches of each face, in the order of ORDER.
  const FACES=['877986976976865765865865865875654865865754654998654654a97433fff998788edc89a987ba9ffffffeeeddbedbcbaccbeeeffffffdcb765776655876b98fff','ba8da8ca7b97976ca7db8dc9ca8ba8b97c97ca8db9fecba9976865a97a97ffea98899edc8a9a98ba9ffefffeedcbaeecdcb987baaffffffcbb876876987baa999eee','9ac22233333343389a2213224334439aa111765886554eff443765a97edafff987876aa8dc9676ccbffffffddd766ba8cb9a98fffffffff888666655875655dddfff','567abbeffeffeffbcedffceecefdefbcdacdabdabd9bdccdaaaaa9edc887bccabcdccfedddcbccacdcdeabc67a889cbb8885698acacc9bc58b5573335559ab7ad9bc','abdeedffeddcdcccbcfeeffeb99b98cbbedceeddcbdbacaab98a99987dbaaaa987ca8db9dbac96877eeeeed887877a87b99a88baafffedddcc776887bbb999dcbeee','bcfbbbdbbdcbaa9cdecbbdcbdcbcbbcdddcbdcbdcbdcbeeeb99cbaba9a98fff977975edc984976a87dccfff988ba9ddccba876a88ccbeddb99a99788aab766b99bba','879735735845735857845a88745835746967edc846845746756cbacaa423cbc876cc8fedbb7856745dcdfffa89cbbcba987634a89ffffff877554564433634a99fff','ba87947a4bb8edbd87875997dc9dcce97d87d97ca9e97d87a77e98a99965b65699da99ba798a55c66e98ebadbbedcdcbb77b55e87daafffdddbaaa99533a44e87eee','668436436436436547436537537537667325324334334aab323554767666eee999999ddb989987dcbffffffeeeaa9dcbaa9999ffffffffffff565aaa666bbbeeefff','cddffffffffffffdddeeefffeeeeeedddccccccccbccbaaa7779a9cba4659aa555343544443988988dedbbb666222333322222888ffffffcbb421422832532666fff','779211422433322778211432854633999543a85b99755dcc743643733943a77755765999ba8998887eeea88866766765a87aa9eeefffa77945666543bbb554ffffff','765876444654655654333444654654544987ba9cbaba9a99dcaa98dca988cbaa87a7aeecc9cb89ca7965dcbcbadbadcbcbacb9dcaa75dcadcbcbaa88aaab96dcaedb','678556445445445556567678668556344445446445a99677223333556988ddd555987dcca99766765dddfffbbbbaaeedccb555778cccfffddcbab332989dddaaaddd','9ab998aa8ba9997aaa887887887987aa9876887987876bbb655776876665eee877776edb776876ba9ffffffeeedcbedbdca766dddfffffffff887765333444eeefff','b77e54e54e54e64c54e64e64e64e64b43b33b33b44b33923933a87ca9876caa844799edb89a877944cbbfffa77ccaca9dcb744523988fffeeea75765a65744965b99','bcaeb8ec8ec8ec8cb9ec9edaedbedaca8db9ec9ec9ec8dbacb9a97c97865dcb986799edc79a887a86964ffecbadcbedbdcaca8a87a64fffcbc875ca7a86977866a75'].map(t=>[...t].map(c=>parseInt(c,16)*17));
  const ORDER=['Hero','Paladin','Dark Knight','Ice/Lightning Mage','Fire/Poison Mage','Bishop','Bowmaster','Marksman','Night Lord','Shadower','Buccaneer','Corsair','Night Walker','Wind Archer','Blaze Wizard','Dawn Warrior'];
  const placeOf=i=>i<5?{tier:0,face:[0,3,6,9,11][i]}:i<69?{tier:1+(i-5>>4),face:(i-5)%16}:null;
  // Average colour of small patches of the face, away from the level and the E badge.
  function face(g,x,y,s){const W=125*s,d=g.getImageData(Math.round(x),Math.round(y),Math.round(W),Math.round(W)),n=d.width,v=[];
    for(let r=0;r<7;r++)for(let c=0;c<8;c++){if(c>4&&r<4)continue;const x0=Math.round(n*(.06+c*.11)),x1=Math.round(n*(.17+c*.11)),y0=Math.round(n*(.26+r*.095)),y1=Math.round(n*(.355+r*.095)),t=[0,0,0];let k=0;for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){const p=(j*n+i)*4;t[0]+=d.data[p];t[1]+=d.data[p+1];t[2]+=d.data[p+2];k++}v.push(t[0]/k,t[1]/k,t[2]/k)}
    // Border colour gives the rarity. A locked one is dark.
    const e=[0,0,0];let k=0;for(let j=Math.round(n*.3);j<n*.8;j++)for(const i of [Math.round(1.5*s),Math.round(2*s)]){const p=(j*n+i)*4;for(let q=0;q<3;q++)e[q]+=d.data[p+q];k++}const [R,G,B]=e.map(q=>q/k),mx=Math.max(R,G,B),mn=Math.min(R,G,B),sat=(mx-mn)/(mx||1);
    const tier=sat<.18?0:B===mx?(R>G?2:1):G===mx?4:3;
    let badge=0,all=0;for(let j=Math.round(n*.38);j<n*.6;j++)for(let i=Math.round(n*.7);i<n*.93;i++){const p=(j*n+i)*4,[r,gg,b]=[d.data[p],d.data[p+1],d.data[p+2]];all++;if(r>120&&gg>150&&b<140&&gg-b>55&&gg>r+6)badge++}
    return {v,tier,dark:mx<105,worn:badge/all>.05&&badge/all<.4}}
  const like=(a,b)=>{const n=a.length,ma=a.reduce((x,y)=>x+y)/n,mb=b.reduce((x,y)=>x+y)/n;let p=0,q=0,r=0;for(let i=0;i<n;i++){const x=a[i]-ma,y=b[i]-mb;p+=x*y;q+=x*x;r+=y*y}return p/Math.sqrt(q*r||1)};
  // Which row of the full list is at the top? The faces and border colours together say.
  function place(R){let pick=null;for(let r0=0;r0<18;r0++){let t=0,n=0;R.forEach((r,j)=>r.forEach((q,i)=>{const z=placeOf((r0+j)*4+i);if(z){t+=like(q.v,FACES[z.face])+(q.tier===z.tier?.5:-.5);n++}else if(r0+j>17)t-=1}));if(!n)continue;t/=n;if(!pick||t>pick.t)pick={r0,t}}return pick}
  // Where a 4-column list of tiles sits, in units of a 2000 wide window. Scores how well its edges stand out.
  const GRID={comp:{x:570,top:1000,bot:112,row:175},art:{x:582.5,top:1012,bot:395,row:179.3}};
  function grid(lum,w,h,L0,s,dx,q){const X=[0,1,2,3].map(i=>w-(q.x-137.4*i)*s+dx),top=Math.max(0,h-q.top*s),bot=Math.min(h,h-q.bot*s),P=q.row*s;if(X[0]<L0+8*s||bot-top<P)return null;const L=[];for(let y=Math.floor(top);y<bot;y++){let t=0;for(const x of X)for(let a=25;a<100;a+=6)t+=lum(x+a*s,y);L.push(t/52)}
      const at=y=>L[Math.round(y)]??50;let best=null;for(let o=0;o<P;o++){let t=0,n=0;for(let y=o;y+125*s<L.length;y+=P){if(y<5*s)continue;t+=(at(y+1.5*s)+at(y+123*s)-at(y-3*s)-at(y+128*s))/2;n++}if(n>1&&(!best||t/n>best.t))best={o,t:t/n}}if(!best)return null;
      const Y=[];for(let y=best.o;y+125*s<L.length;y+=P)if(y>=4*s)Y.push(Math.floor(top)+y);let v=0,n=0;for(const y of Y)for(const x of X)for(let a=20;a<110;a+=9){v+=(lum(x+1.5*s,y+a*s)+lum(x+123*s,y+a*s)-lum(x-4*s,y+a*s)-lum(x+129*s,y+a*s))/2;n++}return {s,X,Y,t:best.t+v/n}}
  // Finds the tiles, works out which row of the full list is on top, then reads the levels in one go.
  async function tiles(k,src,w,h,s){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,w,h);
    // Find the grid by its own edges: try likely sizes, keep the few whose rows and columns stand out most, then let the faces decide.
    const L0=Math.floor(w*.5),D=g.getImageData(L0,0,w-L0,h),dw=D.width,lum=(x,y)=>{const p=(Math.round(y)*dw+Math.round(x)-L0)*4;return p<0||x>=w||y>=h||x<L0||y<0?50:Math.max(D.data[p],D.data[p+1],D.data[p+2])};
    const spot=(s,dx)=>grid(lum,w,h,L0,s,dx,GRID.comp);
    const look=S=>{let B=S.flatMap(s=>[0,-6,6].map(d=>spot(s,d*s))).filter(Boolean).sort((a,b)=>b.t-a.t).slice(0,3);B=B.flatMap(b=>[-.006,-.003,0,.003,.006].flatMap(z=>[-3,0,3].map(d=>spot(b.s*(1+z),b.X[0]-(w-570*b.s)+d*b.s)))).filter(Boolean).sort((a,b)=>b.t-a.t).slice(0,3);
      let top=null;for(const b of B){const R=b.Y.map(y=>b.X.map(x=>({x,y,...face(g,x,y,b.s)}))),p=place(R);if(p&&p.t>=.9&&(!top||p.t>top.pick.t))top={R,pick:p,s:b.s}}return top};
    const near=s=>[.98,.99,1,1.01,1.02].map(z=>s*z),a=w/2000,b=h/1170,all=[];for(let s=Math.max(a,b)*1.05;s>Math.min(a,b)*.6;s*=.985)all.push(s);
    const hit=(s&&look([s]))||look([...near(a),...(Math.abs(a-b)>.02*a?near(b):[])])||look(all);if(!hit)return null;const {R,pick}=hit;s=hit.s;
    const T=R.flatMap((r,j)=>r.map((q,i)=>({...q,i:(pick.r0+j)*4+i,...placeOf((pick.r0+j)*4+i)}))).filter(q=>q.face!==undefined);
    const out=T.map(q=>({i:q.i,name:ORDER[q.face],tier:q.tier,own:!q.dark,worn:q.worn,lvl:0,x:q.x,y:q.y}));
    await digits(k,src,out.filter(q=>q.own),q=>[q.x+43*s,q.y+4*s,80*s,27*s],q=>COMP_MAX[q.tier]);
    out.s=s;return out}
  // Reads small white numbers drawn over pictures, all of them in one go. Anything missed gets another look with a different cut.
  async function digits(k,src,list,rect,max){for(const q of list)q.lvl=0;for(const cut of [150,190,115]){const own=list.filter(q=>!q.lvl);if(!own.length)break;const B=own.map(rect),cw=Math.round(Math.max(...B.map(b=>b[2]/b[3]))*65),ch=65,step=ch+34,m=document.createElement('canvas');m.width=cw+60;m.height=step*own.length+30;const mg=m.getContext('2d',{willReadFrequently:true});mg.fillStyle='#fff';mg.fillRect(0,0,m.width,m.height);mg.imageSmoothingQuality='high';
      B.forEach((b,i)=>mg.drawImage(src,...b,30,30+i*step,cw,ch));const id=mg.getImageData(0,0,m.width,m.height),p=id.data;
      own.forEach((q,i)=>{for(let y=30+i*step,e=y+ch;y<e;y++)for(let x=30;x<30+cw;x++){const a=(y*m.width+x)*4,v=Math.min(p[a],p[a+1],p[a+2]);p[a]=p[a+1]=p[a+2]=255-Math.max(0,Math.min(255,(v-cut)*2.6*(cut>150?1.6:1)))}});clean(p,m.width,own.map((q,i)=>30+i*step),cw,ch);mg.putImageData(id,0,0);
      await k.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'Lv.0123456789 '});let ws;try{ws=(await k.recognize(m)).data.words||[]}finally{await k.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:''})}
      own.forEach((q,i)=>{const Y=30+i*step,mid=w=>(w.bbox.y0+w.bbox.y1)/2,n=ws.filter(w=>mid(w)>Y&&mid(w)<Y+ch).sort((a,b)=>a.bbox.x0-b.bbox.x0).map(w=>w.text).join('').match(/(\d{1,3})\D*$/);q.lvl=n&&+n[1]<=max(q)?+n[1]:0})}}
  // The panel beside a worn item: its slot's potentials, and the stars on top of the item itself.
  async function beside(k,src,w,h,ws,f){const F=flat(ws).map(q=>({...q,x0:q.x0*f,x1:q.x1*f,m:q.m*f,h:q.h*f})),s=w/2000,E=F.find(q=>/^enhancement$/i.test(q.t)&&q.m<h*.2&&F.some(p=>/^slot$/i.test(p.t)&&Math.abs(p.m-q.m)<q.h*1.2&&p.x1<q.x0+2));if(!E)return null;
    const head=F.filter(q=>Math.abs(q.m-E.m)<E.h&&q.x0<E.x0&&q.x0>E.x0-420*s&&!/^slot$/i.test(q.t)&&/[a-z\d]/i.test(q.t)).sort((a,b)=>a.x0-b.x0),P=F.filter(q=>/^potential$/i.test(q.t)&&q.m>E.m).sort((a,b)=>a.m-b.m),B=F.find(q=>/^bonus$/i.test(q.t)&&q.m>E.m);if(!P.length)return null;const L=P[0].x0-8*s,Rr=L+512*s,o={pot:[],bonus:[],star:0,title:head.filter(q=>q.x0>L-6*s).map(q=>q.t).join(' ')};
    const y0=P[0].m+24*s,y1=(B?B.m+175*s:P[0].m+390*s),c=prepare(src,w,h,{x0:L,x1:Rr,y0,y1,h:20*s,dark:true}),W=flat((await k.recognize(c)).data.words||[]).map(q=>({...q,x0:q.x0/c.s+L,x1:q.x1/c.s+L,m:q.m/c.s+y0,h:q.h/c.s}));
    const lines=(W,y)=>{const n=W.filter(q=>isNum(q.t)&&q.x1>Rr-130*s&&Math.abs(q.m-y)<17*s).sort((a,b)=>b.x1-a.x1)[0];if(!n)return null;const l=match(W.filter(q=>Math.abs(q.m-y)<17*s&&q.x1<=n.x0+2&&/[a-z]{2}/i.test(q.t)).sort((a,b)=>a.x0-b.x0).map(q=>q.t.replace(/^\W*[l1|]?NT$/,'INT')).join(' '));if(!l)return null;const v=number(n.t);return v.v?{l,k:LABELS[l],v:v.v,pc:v.pc}:null};
    const one=async y=>{const a=lines(W,y)||lines(F,y);if(a)return a;await k.setParameters({tessedit_pageseg_mode:'7'});try{const c=prepare(src,w,h,{x0:L+4*s,x1:Rr-4*s,y0:y-19*s,y1:y+19*s,h:19*s,dark:true}),q=flat((await k.recognize(c)).data.words||[]).map(q=>({...q,x0:q.x0/c.s+L,x1:q.x1/c.s+L,m:y}));return lines(q,y)}finally{await k.setParameters({tessedit_pageseg_mode:'11'})}};
    for(let i=0;i<3;i++){const a=await one(P[0].m+(56+41.7*i)*s);if(a)o.pot.push(a);if(B){const b=await one(B.m+(56+41.7*i)*s);if(b)o.bonus.push(b)}}
    const rank=y=>F.find(q=>RAR.test(q.t)&&Math.abs(q.m-y)<20*s&&q.x0>L+200*s)?.t||'';o.potR=rank(P[0].m);o.bonusR=B?rank(B.m):'';
    // Two rows of fifteen stars above the name. Gold ones count.
    const cv=document.createElement('canvas');cv.width=Math.round(440*s);cv.height=Math.round(80*s);const g=cv.getContext('2d',{willReadFrequently:true}),X=L-494*s,Y=E.m-5*s;g.drawImage(src,X-20*s,Y-20*s,cv.width,cv.height,0,0,cv.width,cv.height);const D=g.getImageData(0,0,cv.width,cv.height).data;
    const gold=(x,y)=>{let n=0;for(let a=-4;a<=4;a+=2)for(let b=-4;b<=4;b+=2){const p=(Math.round(y+20*s+b*s)*cv.width+Math.round(x+20*s+a*s))*4;if(D[p]>200&&D[p+1]>150&&D[p+2]<120)n++}return n>=8};
    for(let r=0;r<2;r++)for(let i=0;i<15;i++){const x=(i%5)*23.3+Math.floor(i/5)*137;if(gold(x*s,r*33.5*s))o.star++;else r=9}
    return o}
  // Maple Rank, on the right of the Character window. Two columns of cards: the name, then the amount below it.
  async function rank(k,src,w,h){const s=w/2000,x0=w*.36,x1=w*.935,y0=h*.578,y1=h*.905,c=prepare(src,w,h,{x0,x1,y0,y1,h:20*s}),F=flat((await k.recognize(c)).data.words||[]).map(q=>({...q,x0:q.x0/c.s+x0,x1:q.x1/c.s+x0,m:q.m/c.s+y0,h:q.h/c.s})).filter(q=>q.c>35),o={},seen=[];
    for(const col of [w*.363,w*.645]){const C=F.filter(q=>q.x0>col-6*s&&q.x1<col+300*s),V=C.filter(q=>/^\d[\d.,]*%?$/.test(q.t)&&q.x0<col+75*s);for(const v of V){const l=match(C.filter(q=>v.m-q.m>32*s&&v.m-q.m<78*s&&/[a-z]{2}/i.test(q.t)&&q.x1<col+285*s).sort((a,b)=>Math.abs(a.m-b.m)<12*s?a.x0-b.x0:a.m-b.m).map(q=>q.t).join(' '));if(!l||!LABELS[l]){seen.push(['?',v.m]);continue}const n=number(v.t);if(!n.v)continue;const key=LABELS[l]+(n.pc&&PLAIN.includes(LABELS[l])?'Pct':'');o[key]=n.v;seen.push([key,v.m])}}
    const cy0=h*.32,cc=prepare(src,w,h,{x0,x1,y0:cy0,y1:h*.44,h:20*s,dark:true}),K=flat((await k.recognize(cc)).data.words||[]).map(q=>({...q,x0:q.x0/cc.s+x0,x1:q.x1/cc.s+x0,m:q.m/cc.s+cy0})),cards={};
    for(const v of K.filter(q=>/^\+?\d[\d,]*$/.test(q.t))){const mid=(v.x0+v.x1)/2,l=match(K.filter(q=>v.m-q.m>30*s&&v.m-q.m<85*s&&Math.abs((q.x0+q.x1)/2-mid)<110*s&&/[a-z]{2}/i.test(q.t)).sort((a,b)=>a.x0-b.x0).map(q=>q.t).join(' '));if(l&&['main','def','hp'].includes(LABELS[l]))cards[LABELS[l]]=number(v.t).v}
    if(!Object.keys(o).length)return null;const top=Math.min(...seen.map(x=>x[1]));return {rank:o,cards,top:!seen.some(x=>x[0]==='?')&&top<y0+130*s&&top>y0+55*s,end:'main' in o}}
  // A worn item has up to six lines at fixed heights. Any line that was missed is read again on its own.
  const LV4={};['1st','2nd','3rd','4th'].forEach((n,i)=>{for(const t of ['Job Skill Levels','Job Skill Level','Job Skill Lv'])LV4[n+' '+t]='sl'+(i+1)});
  async function six(k,src,w,h,b,near,it){const S=Math.min(4,Math.max(1,44/b.h)),s=w/2000,W=flat(near).map(q=>({...q,x0:q.x0/S+b.x0,x1:q.x1/S+b.x0,m:q.m/S+b.y0})),g0=b.h/.85,H=W.find(q=>/^on.?equip/i.test(q.t))||(b.y0>0?{m:b.y0+14*g0,x0:b.x0+g0}:null);if(!H||!it.slot)return;const L={...LABELS,...LV4};
    const read=q=>{const n=q.filter(p=>isNum(p.t)&&p.x0>H.x0+300*s).sort((a,b)=>b.x1-a.x1)[0];if(!n)return null;const l=match(q.filter(p=>p.x1<=n.x0+2&&p.c>30&&/[a-z]{2}|^\d(st|nd|rd|th)$/i.test(p.t)).sort((a,b)=>a.x0-b.x0).map(p=>p.t).join(' '),L);if(!l)return null;const v=number(n.t);let key=L[l];if(key==='mp'&&v.pc)key='mpPct';return v.v&&v.pc===!PLAIN.includes(key)&&!/^sl|acc|eva|tol/.test(key)||v.v&&!v.pc&&(PLAIN.includes(key)||/^sl|acc|eva|tol/.test(key))?{key,v:v.v}:null};
    const got=[];for(const d of [56,102,148,214.5,260,306,352]){const y=H.m+d*s,own=W.filter(q=>Math.abs(q.m-y)<15*s);let r=read(own);if(!r){await k.setParameters({tessedit_pageseg_mode:'7'});try{const c=prepare(src,w,h,{x0:H.x0-6*s,x1:H.x0+512*s,y0:y-20*s,y1:y+20*s,h:19*s,dark:true});r=read(flat((await k.recognize(c)).data.words||[]).map(q=>({...q,x0:q.x0/c.s+H.x0-6*s,x1:q.x1/c.s+H.x0-6*s,m:y})))}finally{await k.setParameters({tessedit_pageseg_mode:'11'})}}if(r)got.push(r)}
    for(const r of got)if(it.stats[r.key]==null){it.stats[r.key]=r.v;it.lines=Math.max(it.lines||0,got.length)}
    // A name that lost its first word, such as Damage for Critical Damage, shows up as an extra line with the same amount.
    if(got.length>=5)for(const q of Object.keys(it.stats))if(!got.some(r=>r.key===q)&&got.some(r=>r.v===it.stats[q]))delete it.stats[q]}
  // ---- Artifact list: 40 in a fixed order. Colour gives the rarity, the stars under each one its stage.
  function shelf(src,w,h,known,open){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,w,h);const L0=Math.floor(w*.5),D=g.getImageData(L0,0,w-L0,h),dw=D.width,px=(x,y)=>{const p=(Math.round(y)*dw+Math.round(x)-L0)*4;return [D.data[p]||0,D.data[p+1]||0,D.data[p+2]||0]},lum=(x,y)=>x<L0||x>=w||y<0||y>=h?50:Math.max(...px(x,y));
    let best=null;for(const b of [w/2000,h/1170])for(const z of [.985,.99,.995,1,1.005,1.01,1.015])for(const d of [-4,0,4]){const q=grid(lum,w,h,L0,b*z,d*b,GRID.art);if(q&&(!best||q.t>best.t))best=q}if(!best)return null;const s=best.s,all=ARTIFACTS,want={Epic:2,Unique:3,Legendary:4};
    // The colour of the tile's own background gives the rarity: purple, orange or green.
    const hue=(x,y)=>{const n=[0,0,0];for(let i=8;i<=112;i+=4)for(const [a,b] of [[i,5],[i,9],[6,i*.7],[116,i*.7]]){const [r,G,B]=px(x+a*s,y+b*s),hi=Math.max(r,G,B),lo=Math.min(r,G,B);if(hi<40||(hi-lo)/hi<.2)continue;if(G===hi&&G-r>hi*.15)n[2]++;else if(r===hi&&r-B>hi*.25)n[1]++;else if(B===hi&&B-G>hi*.15)n[0]++}const m=Math.max(...n);return m<8||n.filter(v=>v>m*.7).length>1?0:n.indexOf(m)+2};
    const R=best.Y.map(y=>best.X.map(x=>{const f=face(g,x,y,s),sel=[[-1,30],[-1,62],[-1,95],[1,30],[1,62],[1,95]].filter(([d,v])=>[2,3.5,5,6.5].some(e=>{const o=px(d<0?x-e*s:x+124*s+e*s,y+v*s);return o[2]>150&&o[1]>140&&o[2]-o[0]>45})).length>=4,cut=sel?.62:1;// count the stars by how wide the yellow strip is
      let a=1e9,b=-1;for(let i=8;i<117;i++){let n=0;for(let j=103;j<113;j+=1.5){const [r,gg,bl]=px(x+i*s,y+j*s);if(r>215*cut&&gg>165*cut&&bl<125*cut&&r-bl>95*cut)n++}if(n>=3){a=Math.min(a,i);b=Math.max(b,i)}}
      const wide=b-a+1;return {x,y,tier:hue(x,y),dark:f.dark&&!sel,worn:f.worn,sel,wide,mid:(a+b)/2,lvl:b<0||Math.abs((a+b)/2-62)>9?0:Math.max(1,Math.round((wide-11)/15)+1)}}));
    let pick=null;for(let r0=0;r0<=10-R.length;r0++){let t=0;R.forEach((r,j)=>r.forEach((q,i)=>{const A=all[(r0+j)*4+i];if(!A)return;t+=!q.tier||q.tier===want[A[1]]?0:-2;if(q.worn)t+=known.includes(A[0])?2:-2;else if(known.includes(A[0])&&!q.dark)t-=1;if(q.sel)t+=open===A[0]?4:-2;if(q.lvl>(A[1]==='Legendary'?7:5))t-=1}));if(!pick||t>pick.t)pick={r0,t,tie:false};else if(t===pick.t)pick.tie=true}
    if(!pick||pick.tie||pick.t<-1)return null;return R.flatMap((r,j)=>r.map((q,i)=>({i:(pick.r0+j)*4+i,name:all[(pick.r0+j)*4+i]?.[0],own:!q.dark,lvl:q.lvl,worn:q.worn,wide:q.wide}))).filter(q=>q.name)}
  // ---- Other places stats come from: Hero Power, medals, Hero's Journey and guild skills.
  async function extra(k,src,ws,w,h){const all=flat(ws),F=all.filter(q=>q.c>40),t=joined(ws),s=w/2000,out={},raw=[];
    const say=q=>q.filter(p=>/[a-z]{2}|^\(?%/i.test(p.t)).sort((a,b)=>a.x0-b.x0).map(p=>p.t).join(' '),put=(o,l,n)=>{const m=match(l);if(!m||!LABELS[m])return;const v=number(n.replace(/^\+/,'')),key=LABELS[m]+(v.pc&&PLAIN.includes(LABELS[m])?'Pct':'');if(!v.v||(!v.pc&&!PLAIN.includes(LABELS[m])&&!['acc','eva','tol'].includes(LABELS[m])))return;o[key]=Math.round(((o[key]||0)+v.v)*100)/100};
    // Look at one part again, larger, and report back where everything is in the whole picture.
    const zoom=async(x0,y0,x1,y1)=>{const c=prepare(src,w,h,{x0,y0,x1,y1,h:20*s,dark:true}),W=(await k.recognize(c)).data.words||[];raw.push(...W);return flat(W).map(q=>({...q,x0:q.x0/c.s+x0,x1:q.x1/c.s+x0,m:q.m/c.s+y0,h:q.h/c.s}))};
    const rows=(o,G,x0,xn,x1,y0,y1)=>{for(const n of G.filter(q=>q.c>30&&isNum(q.t)&&q.x0>xn&&q.x1<x1&&q.m>y0&&q.m<y1))put(o,say(G.filter(q=>q.c>40&&Math.abs(q.m-n.m)<n.h*.8&&q.x0>x0&&q.x1<=n.x0)),n.t)};
    if(/heropower/.test(t)&&/ability/.test(t)){const o=out.hero={},G=await zoom(w*.085,h*.28,w*.33,h*.97);for(const n of G.filter(q=>q.c>30&&isNum(q.t)&&q.x0<w*.115))put(o,say(G.filter(q=>q.c>40&&n.m-q.m>18*s&&n.m-q.m<62*s)),n.t);
      // The first locked slot says which stage opens it, so the stage now is one less.
      const L=F.filter(q=>/^[2-9]$/.test(q.t)&&q.x0>w*.5&&F.some(p=>/^stage$/i.test(p.t)&&Math.abs(p.m-q.m)<14*s&&q.x0-p.x1<30*s&&q.x0>p.x0)).map(q=>+q.t);if(L.length)out['hero stage']={hpPct:heroHp(Math.min(...L)-1)}}
    else if(/medalinventoryeffect/.test(t)){const y=(F.find(q=>/^medal$/i.test(q.t)&&q.x0>w*.3)?.m||h*.3)+18*s,G=F.map(q=>({...q,t:q.t.replace(/\/[\d.,]+%?$/,'')}));rows(out.medal={},G,w*.33,w*.5,w*.67,y,h*.7)}
    else if(/costumeinventoryeffect/.test(t)){const o=out.costume={},x0=w*.335,x1=w*.665,y0=h*.27,y1=h*.67,c=prepare(src,w,h,{x0,x1,y0,y1,h:17*s}),G=flat((await k.recognize(c)).data.words||[]).map(q=>({...q,t:q.t.replace(/\/[\d.,]*%?$/,''),x0:q.x0/c.s+x0,x1:q.x1/c.s+x0,m:q.m/c.s+y0,h:q.h/c.s})).filter(q=>q.t);
      for(const l of G.filter(q=>/^(main|meso|exp)$/i.test(q.t)&&q.x0<w*.4)){const n=G.concat(F.map(q=>({...q,t:q.t.replace(/\/[\d.,]*%?$/,'')}))).filter(q=>isNum(q.t)&&Math.abs(q.m-l.m)<13*s&&q.x0>w*.55).sort((a,b)=>a.x0-b.x0)[0];if(n)put(o,/main/i.test(l.t)?'Main Stat':/meso/i.test(l.t)?'Meso Drop':'EXP Gain',n.t);else out.partial=true}}
    else if(F.filter(q=>/^enhanced$/i.test(q.t)&&q.x0>w*.6).length>1){// Skill Enhancement: the first number on each line is what you have now.
      const H=F.find(q=>/^(advancement|job)$/i.test(q.t)&&q.x0>w*.6),n=H&&F.map(q=>q.t.match(/^([1-4])(st|nd|rd|th)$/i)&&Math.abs(q.m-H.m)<H.h*1.2?q.t[0]:null).find(Boolean),E=F.find(q=>/^enhanced$/i.test(q.t)&&H&&q.m>H.m);
      if(n&&E){const o=out['skillup '+n]={},G=[...await zoom(E.x0-10*s,E.m+18*s,w*.955,E.m+145*s),...F];for(const l of G.filter(q=>/^(attack|max)$/i.test(q.t)&&q.m>E.m+15*s&&q.m<E.m+140*s&&q.x0<E.x0+60*s)){const k=/attack/i.test(l.t)?'atk':'hp',v=G.filter(q=>/^\d[\d,]*$/.test(q.t)&&Math.abs(q.m-l.m)<14*s&&q.x0>l.x1+60*s).sort((a,b)=>a.x0-b.x0)[0];if(v&&!o[k])o[k]=number(v.t).v}if(!(o.atk&&o.hp))out.partial=true}}
    else if(/weaponmastery/.test(t)){// Only the progress is needed: the rewards are the same for everyone.
      const G=await zoom(w*.3,h*.172,w*.85,h*.222),n=G.map(q=>q.t.match(/^(\d+)\/(\d+)$/)&&q.x0>w*.7?+q.t.split('/')[0]:null).find(v=>v!=null),A=MASTERY_TIERS.find(m=>G.some(q=>q.x0<w*.42&&dist(norm(q.t),norm(m))<=1))||MASTERY_TIERS.find(m=>F.filter(q=>q.x0>w*.4&&dist(norm(q.t),norm(m))<=1).length>1);if(A&&n!=null&&n<=MASTERY[A].length)out['mastery '+A]={done:n}}
    else if(/journeychest|herosjourney/.test(t)){const ch=F.find(q=>/^chapter$/i.test(q.t)&&q.x0>w*.7&&q.m<h*.25),n=ch&&F.find(q=>/^\d+$/.test(q.t)&&Math.abs(q.m-ch.m)<ch.h&&q.x0>ch.x0),sp=F.find(q=>/^special$/i.test(q.t)&&q.x0>w*.58),top=F.find(q=>/^inventory$/i.test(q.t)&&q.x0>w*.58);
      if(n&&sp&&top){const o=out['journey '+n.t]={},G=await zoom(w*.697,top.m+22*s,w*.937,sp.m-16*s);rows(o,G,w*.69,w*.8,w*.95,top.m,sp.m);
        // A lone digit, such as Accuracy 3, is easily missed. Read those cells on their own.
        const miss=[];for(let i=0;i<3;i++){const m=top.m+(59.5+72.5*i)*s,row=G.filter(q=>Math.abs(q.m-m)<20*s);if(!row.some(q=>q.c>30&&isNum(q.t)))miss.push({m,l:say(row.filter(q=>q.c>40))})}
        if(miss.length){const c=document.createElement('canvas');c.width=Math.round(w*.038);c.height=h;const g=c.getContext('2d');g.drawImage(src,w*.9,0,c.width,h,0,0,c.width,h);const d=g.getImageData(0,0,c.width,h);for(let i=0;i<d.data.length;i+=4)d.data[i]=d.data[i+1]=d.data[i+2]=Math.max(d.data[i],d.data[i+1],d.data[i+2])*1.25;g.putImageData(d,0,0);
          await digits(k,c,miss,q=>[0,q.m-17*s,c.width,34*s],()=>99);for(const q of miss)if(q.lvl&&/accuracy|evasion|tolerance/i.test(q.l))put(o,q.l,''+q.lvl);else out.partial=true}
        // The special option is dim, and does not get read, until it is switched on.
        rows(o,F,w*.6,w*.8,w*.97,sp.m+14*s,sp.m+110*s)}}
    else if(/appliedstats/.test(t)&&!/researchlist/.test(t)){// Guild totals. Lines with [brackets] only count in that mode.
      const A=F.find(q=>/^applied$/i.test(q.t)&&q.x0>w*.38&&q.x0<w*.6),mas=F.find(q=>/^mastery$/i.test(q.t)&&A&&q.m>A.m+20*s&&q.m<A.m+130*s&&q.x0>w*.45),mem=F.find(q=>/^member$/i.test(q.t)&&A&&q.m>A.m+20*s&&q.m<A.m+130*s&&q.x0>w*.33);
      if(A){const ty=(mas||mem||{m:A.m+82*s}).m,c=document.createElement('canvas');c.width=1;c.height=1;const g=c.getContext('2d',{willReadFrequently:true}),cy=x=>{g.drawImage(src,x,ty-24*s,60*s,4*s,0,0,1,1);const d=g.getImageData(0,0,1,1).data;return d[2]-d[0]},side=cy(w*.585-30*s)>cy(w*.413-30*s)?'guild mastery':'guild member',o=out[side]={},yb=ty+32*s,G=await zoom(w*.333,yb,w*.665,Math.min(h,ty+440*s));
        for(const n of G.filter(q=>q.c>30&&/^\d[\d.,]*%$/.test(q.t)&&q.x0>w*.58)){const L=G.filter(q=>q.c>40&&Math.abs(q.m-n.m)<11*s&&q.x1<=n.x0&&/[a-z\[]/i.test(q.t));if(!L.length||L.some(q=>/[\[\]]/.test(q.t))||G.some(q=>/^\[/.test(q.t)&&q.m<n.m&&n.m-q.m<26*s))continue;put(o,say(L),n.t)}}}
    for(const q in out)if(q!=='partial'&&!Object.keys(out[q]).length)delete out[q];return Object.keys(out).length?out:null}
  // ---- Weapon list: one rarity per row, T4 to T1. The coloured strip on top of each tile gives the rarity.
  const TINT=[['Normal',150,150,150],['Rare',85,140,235],['Epic',150,100,230],['Unique',230,161,24],['Legendary',48,189,122],['Mystic',217,58,71],['Ancient',84,87,252]];
  async function weapons(k,src,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,w,h);let best=null;
    for(const s0 of [w/2000,h/1170])for(const z of [1,.985,1.015]){const s=s0*z,X=[0,1,2,3].map(i=>w-(625.6-137.4*i)*s),y0=Math.round(h*.13),H=Math.round(h*.84)-y0;if(X[0]<0)continue;const D=X.map(x=>g.getImageData(Math.round(x+7*s),y0,Math.max(1,Math.round(4*s)),H).data),n=D[0].length/4/H,B=[];let from=-1;
      for(let y=0;y<=H;y++){const on=y<H&&D.every(d=>{const p=y*n*4,a=Math.max(d[p],d[p+1],d[p+2]),b=Math.min(d[p],d[p+1],d[p+2]);return (a-b)/(a||1)>.42||a<175});if(on&&from<0)from=y;if(!on&&from>=0){const t=y-from;if(t>28*s&&t<40*s)B.push(y0+from);from=-1}}
      const ok=B.filter((y,i)=>B.some((q,j)=>j!==i&&Math.abs(Math.abs(q-y)/(170.6*s)-Math.round(Math.abs(q-y)/(170.6*s)))<.04));if(ok.length>(best?.ok.length||1))best={ok,X,s}}
    if(!best)return null;const {ok,X,s}=best,out=[];
    const rows=ok.map(y=>{const col=X.map(x=>{const d=g.getImageData(Math.round(x+7*s),Math.round(y+8*s),4,8).data,t=[0,0,0];for(let i=0;i<d.length;i+=4)for(let q=0;q<3;q++)t[q]+=d[i+q]/(d.length/4);return t}),b=col.map(c=>Math.max(...c)),top=col[b.indexOf(Math.max(...b))];return {y,b,at:Math.round((y-ok[0])/(170.6*s)),lit:Math.max(...b)>130,c:top.map(v=>v/Math.max(...top))}});
    // Rows follow the rarity order, so place them all together. A still locked row above Ancient has no level to read.
    const lit=rows.filter(r=>r.lit);let pick=null;for(let r0=-6;r0<7;r0++){let t=0;for(const r of lit){const z=TINT[r0+r.at];t+=z?z.slice(1).reduce((e,v,i)=>e+(v/Math.max(...z.slice(1))-r.c[i])**2,0):9}if(lit.length&&(!pick||t<pick.t))pick={r0,t}}
    if(!pick||pick.t/lit.length>.12)return null;for(const r of rows){const z=TINT[pick.r0+r.at];if(z)X.forEach((x,i)=>out.push({r:z[0],t:4-i,x,y:r.y,own:r.b[i]>130}))}
    await digits(k,src,out.filter(q=>q.own),q=>[q.x+50*s,q.y,74*s,32*s],()=>200);
    // Stars along the bottom of each weapon.
    for(const q of out){if(!q.own){q.star=0;continue}if(q.y+116*s>h*.838){q.star=null;continue}const d=g.getImageData(Math.round(q.x+4*s),Math.round(q.y+99*s),Math.round(116*s),Math.max(1,Math.round(12*s))),W=d.width,H=d.height;let a=1e9,b=-1;for(let x=0;x<W;x++){let n=0;for(let y=0;y<H;y++){const p=(y*W+x)*4;if(d.data[p]>215&&d.data[p+1]>165&&d.data[p+2]<125)n++}if(n>=H*.22){a=Math.min(a,x);b=Math.max(b,x)}}q.star=b<0?0:Math.max(1,Math.min(5,Math.round(((b-a+1)/s-17)/16.7)+1))}
    out.s=s;return out}
  // ---- Enhance Equipment Slot: stars for every slot on the left, and the open item's scroll and potential lines.
  const SLOT_ORDER=['Hat','Cape','Top','Shoulder','Bottom','Belt','Gloves','Shoes','Ring','Ring 2','Necklace','Necklace 2','Eye accessory','Face accessory','Earrings','Pocket'];
  async function enhance(k,src,w,h,ws,f){const F=flat(ws).map(q=>({...q,x0:q.x0*f,x1:q.x1*f,m:q.m*f,h:q.h*f})),T=F.find(q=>/^equipment$/i.test(q.t)&&q.x0>w*.4&&F.some(p=>/^(slot|enhance)$/i.test(p.t)&&Math.abs(p.m-q.m)<q.h))||F.find(q=>/^slot$/i.test(q.t)&&q.m<h*.3&&Math.abs(q.x0-w/2-119*w/2000)<w*.02);if(!T)return null;const s=w/2000,E=F.find(q=>/^enhance$/i.test(q.t)&&Math.abs(q.m-T.m)<T.h&&q.x0>w*.35);T.m=E?E.m:/^slot$/i.test(T.t)?T.m:T.m-3*s;const o={stars:{},pot:[],bonus:[],scroll:null,name:'',star:0},L=w/2-841*s,Y=T.m+107.5*s;
    const at=(x0,x1,y0,y1)=>F.filter(q=>q.x0>=x0&&q.x1<=x1&&q.m>y0&&q.m<y1),clean=q=>q.filter(p=>/[a-z]{2}/i.test(p.t)&&p.c>50);
    const nm=clean(at(w*.28,w*.48,T.m+90*s,T.m+160*s)).sort((a,b)=>a.x0-b.x0);o.name=nm.map(q=>q.t).join(' ');
    // Main options grow by the star's percentage, so 20,910 (4,182+16,728) gives the star.
    for(const q of at(w*.2,w*.48,T.m+150*s,h)){const m=q.t.match(/^\(?([\d,]{3,})\+([\d,]{3,})\)?$/);if(!m)continue;const r=number(m[2]).v/number(m[1]).v*100,i=STAR.findIndex(a=>Math.abs(a[0]-r)<=Math.max(1,a[0]*.01));if(i>0){o.star=i;break}}
    const pairs=(x0,xn,x1,y0,y1)=>{const out=[];for(const n of at(xn,x1,y0,y1).filter(q=>isNum(q.t)&&q.c>60).sort((a,b)=>a.m-b.m)){const t=clean(F.filter(q=>Math.abs(q.m-n.m)<n.h*.7&&q.x0>=x0&&q.x1<n.x0)).sort((a,b)=>a.x0-b.x0).map(q=>q.t.replace(/^\W*[l1|]?NT$/,'INT')).join(' ');let l=match(t);if(!l)continue;const v=number(n.t);if(l==='Damage Amplification'&&!v.pc)continue;if(v.pc&&l==='Damage Amplification'&&v.v>=20)v.v/=10;// a scroll never gives this much, so a decimal point was lost
      out.push({l,k:LABELS[l],v:v.v,pc:v.pc,m:n.m})}return out};
    // The Option tab has every line of the item: the name, then the total on the next line.
    {const it={stats:{},lines:0},L4={...LABELS};['1st','2nd','3rd','4th'].forEach((n,i)=>{for(const t of ['Job Skill Levels','Job Skill Level','Job Skill Lv'])L4[n+' '+t]='sl'+(i+1)});for(const q of F.filter(q=>/^\d[\d.,]*%?($|\()/.test(q.t)&&Math.abs(q.x0-(w/2-561*s))<12*s&&q.m>T.m+200*s).sort((a,b)=>a.m-b.m)){const l=F.filter(p=>q.m-p.m>22*s&&q.m-p.m<62*s&&p.x0>w/2-573*s&&p.x1<w/2-140*s&&/[a-z]{2}|^\d(st|nd|rd|th)$/i.test(p.t)&&!/^sub$/i.test(p.t)).sort((a,b)=>a.x0-b.x0).map(p=>p.t).join(' ');it.lines++;const v=number(q.t.split('(')[0]);let k=L4[match(l,L4)];if(k==='mp'&&v.pc)k='mpPct';if(!k||v.pc&&PLAIN.includes(k)||!v.pc&&!PLAIN.includes(k)||!v.v)continue;(it.order??=[]).push(k);const ab=[q,...F.filter(p=>Math.abs(p.m-q.m)<q.h*.7&&p.x0>q.x0&&p.x1<w/2-140*s)].map(p=>p.t).join('').match(/\(([\d.,]+)%?\+([\d.,]+)%?\)/);if(ab){const A=number(ab[1]).v,B=number(ab[2]).v;if(Math.abs(A+B-v.v)<.15)(it.base??={})[k+(k in it.stats?'*':'')]=[A,B]}if(k in it.stats){(it.extra??={})[k]=v.v;if(k==='atk')it.subAtk=v.v}it.stats[k]=Math.round(((it.stats[k]||0)+v.v)*100)/100}if(it.stats.atk)o.item=it}
    const B=F.find(q=>/^bonus$/i.test(q.t)&&q.x0>w*.48);if(B){const R=pairs(w*.57,w*.8,w*.93,T.m+130*s,h*.85);
      // Six lines at fixed heights. Any that was missed gets a closer look on its own.
      const nom=[243.4,293.3,344,501.6,550.7,601.4].map(y=>T.m+y*s),off=[0,3].map(b=>{const d=nom.slice(b,b+3).map(y=>R.map(r=>r.m-y).filter(v=>Math.abs(v)<20*s)[0]).filter(v=>v!=null);return d.length?d.reduce((a,v)=>a+v,0)/d.length:null}),miss=nom.map((y,i)=>y+(off[i>2?1:0]??off[i>2?0:1]??0)).filter(y=>!R.some(r=>Math.abs(r.m-y)<18*s));if(miss.length&&miss.length<6){await k.setParameters({tessedit_pageseg_mode:'7'});try{for(const y of miss){const c=(await k.recognize(prepare(src,w,h,{x0:w*.584,x1:w*.906,y0:y-19*s,y1:y+19*s,h:19*s}))).data.words||[],q=flat(c),n0=q.filter(p=>isNum(p.t)).at(-1);let n=n0&&n0.c>=40?n0:null,l=n&&match(q.filter(p=>p.x1<=n.x0+2&&/[a-z]{2}/i.test(p.t)).map(p=>p.t.replace(/^\W*[l1|]?NT$/,'INT')).join(' '));if(!l){const look=async(a,b)=>flat((await k.recognize(prepare(src,w,h,{x0:a,x1:b,y0:y-19*s,y1:y+19*s,h:19*s}))).data.words||[]);const L=match((await look(w*.584,w*.78)).filter(p=>/[a-z]{2}/i.test(p.t)).map(p=>p.t.replace(/^\W*[l1|]?NT$/,'INT')).join(' '));for(const a of [.857,.866])if(L&&!l){const z=(await look(w*a,w*.898)).filter(p=>isNum(p.t)&&p.c>=40).at(-1);if(z){n=z;l=L}}}if(l){const v=number(n.t);R.push({l,k:LABELS[l],v:v.v,pc:v.pc,m:y})}}}finally{await k.setParameters({tessedit_pageseg_mode:'11'})}R.sort((a,b)=>a.m-b.m)}o.pot=R.filter(r=>r.m<B.m-30*s).slice(0,3);o.bonus=R.filter(r=>r.m>=B.m-30*s).slice(0,3);const t=F.filter(q=>RAR.test(q.t)&&q.x0>w*.57).sort((a,b)=>a.m-b.m);o.potR=t.find(q=>q.m<B.m-100*s)?.t||'';o.bonusR=t.find(q=>q.m>B.m-100*s)?.t||''}
    // Rank of each box from the colour of its badge, and the pity on the right of it. Mystic is the top, so it has none.
    if(B){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const G=cv.getContext('2d',{willReadFrequently:true});G.drawImage(src,0,0,w,h);const badge=y=>{const n={};const D=G.getImageData(Math.round(w/2+166*s),Math.round(y-15*s),Math.round(130*s),Math.round(30*s)).data;for(let i=0;i<D.length;i+=4){const [r,g,b]=[D[i],D[i+1],D[i+2]],hi=Math.max(r,g,b),lo=Math.min(r,g,b);if(hi<90||hi-lo<60)continue;const k=r===hi?(g>r*.45?'Unique':'Mystic'):g===hi?'Legendary':r>g*1.12?'Epic':'Rare';n[k]=(n[k]||0)+1}const t=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];return t&&t[1]>D.length/4*.02?t[0]:''};
      o.pity={};for(const [key,y,rk] of [['pot',181,'potR'],['bonus',445,'bonusR']]){const Y=T.m+y*s,rank=badge(Y);if(rank)o[rk]=rank;const ok=t=>{const m=t.replace(/[^\d/]/g,'').match(/^(\d{1,3})\/(\d{2,3})$/);return m&&+m[1]<=+m[2]?[+m[1],+m[2]]:null};if(o[rk]==='Mystic')continue;
        let v=F.filter(q=>q.x0>w*.8&&q.x1<w*.91&&Math.abs(q.m-(Y-9*s))<16*s).map(q=>ok(q.t)).find(Boolean),top=Object.values(CUBE_PITY[key]).filter(Boolean);if(!v||!top.includes(v[1])){await k.setParameters({tessedit_pageseg_mode:'7'});try{const r=ok(((await k.recognize(prepare(src,w,h,{x0:w*.815,x1:w*.898,y0:Y-24*s,y1:Y+6*s,h:16*s}))).data.words||[]).map(q=>q.text).join(''));if(r&&(!v||top.includes(r[1])))v=r}finally{await k.setParameters({tessedit_pageseg_mode:'11'})}}/* the limit belongs to one rank, so it settles the rank too */if(v){o.pity[key]=v;const only=Object.keys(CUBE_PITY[key]).find(r=>CUBE_PITY[key][r]===v[1]);if(only)o[rk]=only}}}
    // Star Force tab: the points toward a sure next star.
    else{const q=F.filter(q=>q.x0>w*.82&&q.x1<w*.92&&q.m>T.m+500*s).map(q=>q.t.match(/^(\d{1,3})\/(\d{1,3})$/)).find(m=>m&&+m[1]<=+m[2]&&STAR_PITY.includes(+m[2])&&+m[2]);if(q)o.starPity=[+q[1],+q[2]]}
    if(!F.some(q=>/^next$/i.test(q.t))){const R=pairs(w*.2,w*.38,w*.48,T.m+150*s,h*.9);
      // Every slot shows at least three lines at fixed heights, sometimes a fourth. Look again for any that is missing.
      if(R.length){const miss=[283,327,371,415].map(d=>T.m+d*s).filter((y,i)=>!R.some(r=>Math.abs(r.m-y)<18*s)&&(i<3||F.some(q=>Math.abs(q.m-y)<14*s&&q.x0>w*.21&&q.x1<w*.4&&/[a-z]{3}/i.test(q.t)&&q.c>60)));if(miss.length){await k.setParameters({tessedit_pageseg_mode:'7'});try{for(const y of miss){const c=(await k.recognize(prepare(src,w,h,{x0:w/2-575*s,x1:w/2-42*s,y0:y-20*s,y1:y+20*s,h:19*s}))).data.words||[],q=flat(c),n=q.filter(p=>isNum(p.t)).at(-1);if(!n)continue;const l=match(q.filter(p=>p.x1<=n.x0+2&&/[a-z]{2}/i.test(p.t)).map(p=>p.t).join(' ')),v=number(n.t);if(l&&v.v&&(l!=='Damage Amplification'||v.pc))R.push({l,k:LABELS[l],v:l==='Damage Amplification'&&v.v>=20?v.v/10:v.v,pc:v.pc,m:y})}}finally{await k.setParameters({tessedit_pageseg_mode:'11'})}R.sort((a,b)=>a.m-b.m)}o.scroll=R}}
    // The list on the left has 8 rows and shows 7. The arrow under it is only there while it is at the top.
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,w,h);const sat=(x,y)=>{const d=g.getImageData(Math.round(x),Math.round(y),1,1).data,a=Math.max(d[0],d[1],d[2]);return (a-Math.min(d[0],d[1],d[2]))/(a||1)};
    const pick=q=>{let n=0;for(const [dx,dy] of [[-4,25],[-4,52],[-4,78],[107,25],[107,52],[107,78]]){const d=g.getImageData(Math.round(q.x+dx*s),Math.round(q.y+dy*s),1,1).data;if(d[2]>170&&d[1]>150&&d[2]-d[0]>45)n++}return n};
    let bar=0;for(const d of [20,60,100,150,190])bar+=Math.max(...g.getImageData(Math.round(L+d*s),Math.round(T.m+918*s),1,1).data.slice(0,3))/5;const skip=bar<175?0:2,tiles=SLOT_ORDER.slice(skip,skip+14).map((slot,i)=>({slot,x:L+(i%2)*118.6*s,y:Y+(i>>1)*116.6*s})),top=tiles.slice(1,12).filter(q=>sat(q.x+12*s,q.y+4*s)>.35&&sat(q.x+60*s,q.y-6*s)<.15).length;
    const lit=tiles.map(q=>[pick(q),q.slot]).sort((a,b)=>b[0]-a[0])[0];if(top>7&&lit&&lit[0]>=4)o.slot=lit[1];
    if(top>7){const V=tiles.filter(q=>q.y+103*s<T.m+(skip?925:905)*s);const V2=V.map(q=>({...q})),V3=V.map(q=>({...q})),spot=d=>q=>[q.x+(73+d)*s,q.y+(76-d)*s,(30-d)*s,(24+d)*s];await digits(k,src,V,spot(0),()=>30);await digits(k,src,V2,spot(1.5),()=>30);if(V.some((q,i)=>!q.lvl||q.lvl!==V2[i].lvl))await digits(k,src,V3,spot(-1.5),()=>30);for(const [i,q] of V.entries()){const v=[q.lvl,V2[i].lvl,V3[i].lvl];const long=v.filter(a=>a>9),use=long.length?long:v;q.lvl=use.find(a=>a>1&&use.indexOf(a)!==use.lastIndexOf(a))||(long.length===1&&v.some(a=>a&&a<10&&String(long[0]).includes(a))?long[0]:0)}/* a 16 can lose its 6, so the longer reading wins */for(const q of V)if(q.lvl)o.stars[q.slot]=q.lvl;o.full=true}
    return o}
  // Light hair or a light background touching the edge of the strip is not part of a letter.
  function clean(p,W,tops,cw,ch){const st=[];const push=(x,y)=>{const a=(y*W+x)*4;if(p[a]<150)st.push(x,y),p[a]=255,p[a+1]=p[a+2]=255};for(const Y of tops){for(let x=30;x<30+cw;x++){push(x,Y);push(x,Y+ch-1)}for(let y=Y;y<Y+ch;y++){push(30,y);push(29+cw,y)}while(st.length){const y=st.pop(),x=st.pop();for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]])if(x+i>=30&&x+i<30+cw&&y+j>=Y&&y+j<Y+ch)push(x+i,y+j)}}}
  let known=null;
  async function list(k,src,w,h,B){const near=(await k.recognize(prepare(src,w,h,B))).data.words||[];near.panel=true;await recheck(k,src,w,h,B,near);
    const S=Math.min(4,Math.max(1,44/B.h)),o=sheet(tidy(near),LABELS),ys=o.ys||[];
    // Only the rows that were read, so the moving game behind the window never counts as scrolling.
    near.area=ys.length>1?{x0:B.x0+B.h*1.7,x1:B.x0+o.edge/S,y0:B.y0+(Math.min(...ys)-o.h*.6)/S,y1:B.y0+(Math.max(...ys)+o.h*.6)/S}:null;near.left=B.x0+(o.left||0)/S;return near}
  // A small grey copy of the list, to notice when it scrolls. The moving game around it is left out.
  let tiny;function look(src,w,h){if(!known?.area||known.w!==w||known.h!==h)return null;if(known.also){const {also}=known,a=[known.area,also].map(q=>small(src,q)),o=new Uint8Array(a[0].length*2);o.set(a[0]);o.set(a[1],a[0].length);o.two=1;return o}const a=known.area;if(['item','mate','slot','more'].includes(known.kind))return text(src,a,known.light);return small(src,a)}
  function small(src,a){tiny??=Object.assign(document.createElement('canvas'),{width:96,height:128});const g=tiny.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,a.x0,a.y0,a.x1-a.x0,a.y1-a.y0,0,0,96,128);const d=g.getImageData(0,0,96,128).data,o=new Uint8Array(96*128);for(let i=0;i<o.length;i++)o[i]=(d[i*4]*3+d[i*4+1]*6+d[i*4+2])/10;return o}
  // Item pop-ups all look alike and the game shows through them, so compare only the bright text.
  let ink;function text(src,a,light){const W=384,H=512;ink??=Object.assign(document.createElement('canvas'),{width:W,height:H});const g=ink.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,a.x0,a.y0,a.x1-a.x0,a.y1-a.y0,0,0,W,H);const d=g.getImageData(0,0,W,H).data,o=new Float32Array(48*64);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,v=light?150-Math.max(d[i],d[i+1],d[i+2]):Math.min(d[i],d[i+1],d[i+2])-110;if(v>0)o[(y>>3)*48+(x>>3)]+=v}o.ink=1;return o}
  const moved=(a,b)=>{if(!a||!b||a.length!==b.length)return 255;if(a.two&&b.two){const n=a.length/2;return Math.max(moved(a.subarray(0,n),b.subarray(0,n)),moved(a.subarray(n),b.subarray(n)))}if(a.ink){let t=0,n=1;for(let i=0;i<a.length;i++){t+=Math.abs(a[i]-b[i]);n+=Math.max(a[i],b[i])}return t/n*100}let t=0;for(let i=0;i<a.length;i++)t+=Math.abs(a[i]-b[i]);return t/a.length};
    // Several readings of one stat: drop ones that only lost their first digits (70,128 for 170,128), then settle on a value.
  function settle(seen){let v=Object.keys(seen);const d=x=>String(x).replace(/\D/g,'');v=v.filter(a=>!v.some(b=>a!==b&&+b>+a&&d(b).endsWith(d(a))));
    const n=v.map(Number).sort((a,b)=>a-b);return {v:+v.sort((a,b)=>seen[b]-seen[a]||b-a)[0],lo:n[0],hi:n.at(-1)}}
  return {key:l=>LABELS[l],apart:(a,b)=>dist(norm(a),norm(b))/(norm(b).length||1),close:(a,b)=>!!a&&!!b&&dist(norm(a),norm(b))<=Math.ceil(norm(b).length/4),detect,item,mate,artifacts,look,moved,settle,player,stats,slot,names,level,read,number,rows};
})();
