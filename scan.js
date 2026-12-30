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
  const SLOT_WORDS = {Hat:'Hat',Cap:'Hat',Helmet:'Hat',Top:'Top',Clothes:'Top',Bottom:'Bottom',Pants:'Bottom',Gloves:'Gloves',Glove:'Gloves',Shoes:'Shoes',Cape:'Cape',Belt:'Belt',Shoulder:'Shoulder',Ring:'Ring 1',Necklace:'Necklace',Pendant:'Necklace',Eye:'Eye accessory',Earrings:'Earrings',Face:'Face accessory'};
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
  const tidy=words=>words.flatMap(w=>{const m=w.text.trim().match(/^([\d.,]+(?:a[a-d]|[kmbt]))(\d[\d.,]*[kmbt])$/i);if(!m)return [w];const {x0,x1,y0,y1}=w.bbox,mid=x0+(x1-x0)*m[1].length/(m[1].length+m[2].length);return [{...w,text:m[1],bbox:{x0,x1:mid,y0,y1}},{...w,text:m[2],bbox:{x0:mid,x1,y0,y1}}]});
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
    const R=[];for(const w of ws){const r=R.find(r=>Math.abs(r.m-w.m)<.5*Math.min(r.h,w.h)+2);if(r){r.w.push(w);r.m=r.w.reduce((s,x)=>s+x.m,0)/r.w.length}else R.push({m:w.m,h:w.h,w:[w]})}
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
      let k=L[best[0]];if(!k)continue;const a=valueAt(line,i);if(k==='cdPct'&&!a.pc)k='cdSec';if(a.pc&&PLAIN.includes(k))continue;
      const low=a.c<80||(!PLAIN.includes(k)&&!a.pc)||(CAPS[k]&&a.v>CAPS[k]);const o=out.find(x=>x.k===k);if(!o)out.push({k,v:a.v,low:!!low});(out.ys??=[]).push(v.m)}
    out.edge=edge;out.h=h;return out}
  // CP is always at the top left of the game window, such as 23AA 178T.
  function cpOf(words){for(let i=0;i<words.length-1;i++){const a=words[i],b=words[i+1];if(/^\d+a[a-d]$/i.test(a.text)&&/^\d+(t|a[a-c])$/i.test(b.text)&&a.confidence>75&&b.confidence>75)return number(a.text).v+number(b.text).v}return 0}
  // Job and level from the Player Info window.
  function player(words,classes){const t=words.map(w=>w.text).join(' ');if(!/player\s*info/i.test(t))return null;const cls=names(words,classes).sort((a,b)=>b.length-a.length)[0];const lv=level(words);return cls||lv?{...(cls&&{cls}),...(lv&&{lv})}:null}
  function stats(words,{mainStat,subStat,item}={}){
    const L={...LABELS};['1st','2nd','3rd','4th'].forEach((n,i)=>{for(const t of ['Job Skill Level','Job Skill Levels','Job Skill Lv'])L[n+' '+t]='sl'+(i+1)});if(item)for(const s of ['STR','DEX','INT','LUK'])L[s]=s===mainStat?'main':s===subStat?'sub':null;
    if(words.panel){const o=sheet(tidy(words),L);if(words.cp&&!o.some(x=>x.k==='cp'))o.push({k:'cp',v:words.cp,low:false});return o}const R=rows(tidy(words)),out=[];
    const take=(l,ws,i)=>{if(l.k===null||l.k===undefined)return;const w=valueAt(ws,i),{v,pc}=w;let k=l.k;
      if(k==='atk'&&pc)k='atkPct';if(k==='cdPct'&&!pc)k='cdSec';if(pc&&PLAIN.includes(k))return;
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
    const d=g.getImageData(0,0,c.width,c.height),p=d.data;let sum=0;for(let i=0;i<p.length;i+=4){const v=p[i]*.3+p[i+1]*.59+p[i+2]*.11;p[i]=v;sum+=v}const inv=sum/(p.length/4)<115;for(let i=0;i<p.length;i+=4){const v=inv?255-p[i]:p[i];p[i]=p[i+1]=p[i+2]=v}g.putImageData(d,0,0);return c}
  let worker;
  const lib=()=>window.Tesseract?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=ok;s.onerror=()=>{s.remove();no(new Error('load'))};document.head.append(s)});
  // Read doubtful or missing values again, one at a time and larger. A thin 1 is easy to lose in a long list.
  async function recheck(k,src,w,h,B,words){const S=Math.min(4,Math.max(1,44/B.h)),W=words.filter(x=>x.text.trim()),mid=x=>(x.bbox.y0+x.bbox.y1)/2,nums=W.filter(x=>isNum(x.text.trim()));if(!nums.length)return;
    const edge=Math.max(...nums.map(x=>x.bbox.x1)),hh=B.h*S,vals=nums.filter(x=>edge-x.bbox.x1<hh*1.6),todo=[];
    for(const v of vals)if(v.confidence<90&&!nums.some(n=>n!==v&&Math.abs(mid(n)-mid(v))<hh*.5&&n.bbox.x1<=v.bbox.x0+2&&v.bbox.x0-n.bbox.x1<hh*1.6))todo.push({v,x0:v.bbox.x0-hh*.9,y:mid(v)});
    const left=W.filter(x=>/[a-z]{2}/i.test(x.text)&&x.confidence>60&&x.bbox.x1<edge-hh*2).map(mid).sort((a,b)=>a-b),gaps=[];
    for(const y of left){if(y<hh*2.5||vals.some(v=>Math.abs(mid(v)-y)<hh*1.35))continue;const g=gaps.at(-1);g&&y-g.at(-1)<hh*1.6?g.push(y):gaps.push([y])}
    for(const g of gaps)todo.push({x0:edge-hh*3,y:(g[0]+g.at(-1))/2});
    if(!todo.length)return;await k.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789.,%KMBTAsec'});
    try{for(const t of todo.slice(0,8)){let best=null;for(const z of [30,64]){const box={x0:Math.max(0,B.x0+t.x0/S),x1:Math.min(w,B.x0+(edge+hh*.5)/S),y0:Math.max(0,B.y0+(t.y-hh*.85)/S),y1:Math.min(h,B.y0+(t.y+hh*.85)/S),h:B.h*44/z};
        const got=((await k.recognize(prepare(src,w,h,box))).data.words||[]).filter(x=>isNum(x.text.trim()));const g=got.at(-1);if(g&&got.length===1&&(!best||g.confidence>best.confidence))best=g}
      if(!best)continue;const text=best.text.trim();
      if(t.v){const a=t.v.text.trim(),longer=text.endsWith(a)&&text.length>a.length;if(longer){t.v.text=text;t.v.confidence=Math.min(79,best.confidence)}else if(text===a)t.v.confidence=Math.max(best.confidence,t.v.confidence);else t.v.confidence=Math.min(79,t.v.confidence)}
      else words.push({text,confidence:Math.min(79,best.confidence),bbox:{x0:edge-hh*.6*text.length,x1:edge,y0:t.y-hh/2,y1:t.y+hh/2}})}}
    finally{await k.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:''})}}
  async function read(src,w,h,mode){await lib();worker??=Tesseract.createWorker('eng',1).then(async k=>{await k.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'});return k});
    let k;try{k=await worker}catch(e){worker=null;throw e}
    if(mode==='char'&&known&&known.w===w&&known.h===h){const near=await list(k,src,w,h,known.B);if(near.area){known.area=near.area;return near}known=null}
    const big=prepare(src,w,h),words=(await k.recognize(big)).data.words||[];if(mode!=='char')return words;
    const box=panel(rows(tidy(words)),LABELS);if(!box)return words;const f=1/big.s,B={x0:box.x0*f,y0:box.y0*f,x1:Math.min(w,box.x1*f),y1:h,h:box.h*f};
    const near=await list(k,src,w,h,B);near.cp=cpOf(words);if(near.area)known={w,h,B,area:near.area};return near}
  let known=null;
  async function list(k,src,w,h,B){const near=(await k.recognize(prepare(src,w,h,B))).data.words||[];near.panel=true;await recheck(k,src,w,h,B,near);
    const S=Math.min(4,Math.max(1,44/B.h)),o=sheet(tidy(near),LABELS),ys=o.ys||[];
    // Only the rows that were read, so the moving game behind the window never counts as scrolling.
    near.area=ys.length>1?{x0:B.x0+B.h*1.7,x1:B.x0+o.edge/S,y0:B.y0+(Math.min(...ys)-o.h*.6)/S,y1:B.y0+(Math.max(...ys)+o.h*.6)/S}:null;return near}
  // A small grey copy of the list, to notice when it scrolls. The moving game around it is left out.
  let tiny;function look(src,w,h){if(!known?.area||known.w!==w||known.h!==h)return null;const a=known.area;tiny??=Object.assign(document.createElement('canvas'),{width:96,height:128});const g=tiny.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,a.x0,a.y0,a.x1-a.x0,a.y1-a.y0,0,0,96,128);const d=g.getImageData(0,0,96,128).data,o=new Uint8Array(96*128);for(let i=0;i<o.length;i++)o[i]=(d[i*4]*3+d[i*4+1]*6+d[i*4+2])/10;return o}
  const moved=(a,b)=>{if(!a||!b)return 255;let t=0;for(let i=0;i<a.length;i++)t+=Math.abs(a[i]-b[i]);return t/a.length};
    // Several readings of one stat: drop ones that only lost their first digits (70,128 for 170,128), then settle on a value.
  function settle(seen,battle){let v=Object.keys(seen);const d=x=>String(x).replace(/\D/g,'');v=v.filter(a=>!v.some(b=>a!==b&&+b>+a&&d(b).endsWith(d(a))));
    const n=v.map(Number).sort((a,b)=>a-b);return {v:battle?Math.round((n[0]+n.at(-1))*50)/100:+v.sort((a,b)=>seen[b]-seen[a]||b-a)[0],lo:n[0],hi:n.at(-1)}}
  return {look,moved,settle,player,stats,slot,names,level,read,number,rows};
})();
