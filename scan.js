// Reads stats from screenshots. The text reader (Tesseract) runs in the browser, so images never leave the device.
const Scan = (() => {
  // Text shown in game: stat key. null means recognised but not used, so it is not mistaken for another stat.
  const LABELS = {
    'Attack':'atk','Main Stat':'main','Stat Prop Damage':'statProp','Damage':'damage','Damage Amplification':'amp',
    'Boss Monster Damage':'boss','Boss Damage':'boss','Basic Attack Damage':'basic','Skill Damage':'skill','Final Damage':'final',
    'Status Effect Damage':'status','Status Damage':'status','Critical Rate':'critRate','Critical Damage':'critDmg',
    'Min Damage Multiplier':'min','Max Damage Multiplier':'max','Defense Penetration':'pen','Attack Speed':'speed','Accuracy':'acc',
    'Normal Monster Damage':null,'Max HP':null,'Max MP':null,'Defense':null,'Evasion':null,'Critical Resistance':null,'Damage Taken Decrease':null,
    'Damage Taken Increase':null,'Debuff Tolerance':null,'Debuff Tolerance Ignore':null,'Basic Attack Target':null,'Skill Cooldown Decrease':null,'Main Stat per Level':null,
    'Buff Duration Increase':null,'Companion Summoning Duration Increase':null,'All Skill Levels':null,'HP Recovery Per Sec':null,'MP Recovery Per Sec':null,'Speed':null,'Combat Power':null,'EXP Gain':null,'Meso Drop':null
  };
  const SLOT_WORDS = {Hat:'Hat',Cap:'Hat',Helmet:'Hat',Top:'Top',Clothes:'Top',Bottom:'Bottom',Pants:'Bottom',Gloves:'Gloves',Glove:'Gloves',Shoes:'Shoes',Cape:'Cape',Belt:'Belt',Shoulder:'Shoulder',Ring:'Ring 1',Necklace:'Necklace',Pendant:'Necklace',Eye:'Eye accessory',Earrings:'Earrings',Face:'Face accessory'};
  const PLAIN = ['atk','main','sub','acc'];
  const norm = s => s.toLowerCase().replace(/[^a-z]/g,'');
  function dist(a,b){const d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}return d[b.length]}
  const near = (a,b) => {if(a===b)return true;if(Math.abs(a.length-b.length)>3||b.length<5)return false;return dist(a,b)<=Math.floor(b.length/6)};
  const isNum = t => /^[+x-]?[\d][\d.,]*\s*(%|sx|qi|qa|q|t|b|m|k)?%?$/i.test(t);
  function number(t){const pc=/%/.test(t);let s=t.replace(/^[+x-]|%/gi,'').replace(/[.,]+$/,'');
    const u=(s.match(/[a-z]+$/i)||[''])[0].toLowerCase();s=s.replace(/[a-z]+$/i,'');
    if(/^\d{1,3}([.,]\d{3})+$/.test(s)&&!(pc&&/^\d+\.\d+$/.test(s)))s=s.replace(/[.,]/g,'');else s=s.replace(/,(?=\d{3}(\D|$))/g,'').replace(',','.');
    const mul={k:1e3,m:1e6,b:1e9,t:1e12,q:1e15,qa:1e15,qi:1e18,sx:1e21}[u]||1;return {v:Math.round((parseFloat(s)||0)*mul*100)/100,pc}}
  // Join words into rows by height on the page.
  function rows(words){const ws=words.filter(w=>w.text.trim()).map(w=>({t:w.text.trim(),c:w.confidence,x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1})).map(w=>({...w,m:(w.y0+w.y1)/2,h:w.y1-w.y0})).sort((a,b)=>a.m-b.m);
    const R=[];for(const w of ws){const r=R.find(r=>Math.abs(r.m-w.m)<.5*Math.min(r.h,w.h)+2);if(r){r.w.push(w);r.m=r.w.reduce((s,x)=>s+x.m,0)/r.w.length}else R.push({m:w.m,h:w.h,w:[w]})}
    R.forEach(r=>r.w.sort((a,b)=>a.x0-b.x0));return R.sort((a,b)=>a.m-b.m)}
  function labelsIn(r,L){const out=[];for(let i=0;i<r.w.length;){let hit=null;for(let n=Math.min(5,r.w.length-i);n>0&&!hit;n--){const part=r.w.slice(i,i+n);if(part.some(p=>isNum(p.t)))continue;const s=norm(part.map(p=>p.t).join(''));const k=Object.keys(L).filter(k=>near(s,norm(k))).sort((a,b)=>dist(s,norm(a))-dist(s,norm(b)))[0];if(k)hit={k:L[k],name:k,n,x0:part[0].x0,x1:part[n-1].x1,c:Math.min(...part.map(p=>p.c)),i}}
    if(hit){out.push(hit);i+=hit.n}else i++}return out}
  // words: [{text,confidence,bbox}]. Returns [{k,v,low}]
  function stats(words,{mainStat,subStat,item}={}){
    const L={...LABELS};for(const s of ['STR','DEX','INT','LUK'])L[s]=s===mainStat?'main':s===subStat?'sub':null;
    const R=rows(words),out=[];
    const take=(l,w)=>{if(l.k===null||l.k===undefined)return;const {v,pc}=number(w.t);let k=l.k;
      if(k==='atk'&&pc)k='atkPct';if((k==='main'||k==='sub'||k==='acc')&&pc)return;
      if(!v)return;const plain=PLAIN.includes(k);
      const low=w.c<75||l.c<50||(!plain&&!pc)||(!plain&&v>2000&&k!=='atkPct')||(CAPS[k]&&v>CAPS[k]);
      const o=out.find(x=>x.k===k);if(o){if(item){o.v=Math.round((o.v+v)*100)/100;o.low=true}else if(o.low&&!low)Object.assign(o,{v,low})}else out.push({k,v,low:!!low})};
    R.forEach((r,ri)=>{const ls=labelsIn(r,L);ls.forEach((l,i)=>{const stop=ls[i+1]?.x0??1e9;const w=r.w.find(w=>w.x0>=l.x1-2&&w.x0<stop&&isNum(w.t));if(w)return take(l,w);
      const b=R[ri+1];if(!b||b.m-r.m>r.h*3.2)return;const mid=(l.x0+l.x1)/2,w2=b.w.filter(w=>isNum(w.t)&&w.x1>l.x0-40&&w.x0<l.x1+40).sort((a,c)=>Math.abs((a.x0+a.x1)/2-mid)-Math.abs((c.x0+c.x1)/2-mid))[0];if(w2&&!labelsIn(b,L).length)take(l,w2)})});
    return out}
  const CAPS={pen:100,speed:150};
  function slot(words){for(const w of words){const k=Object.keys(SLOT_WORDS).find(k=>norm(w.text)===norm(k));if(k)return SLOT_WORDS[k]}return ''}
  // Which of these names appears in the picture? Also finds "Awakening 3" or "Lv. 12" next to it.
  function names(words,list){const all=rows(words).map(r=>norm(r.w.map(w=>w.t).join('')));const flat=all.join('|');
    return list.filter(n=>{const s=norm(n);return flat.includes(s)||all.some(r=>r.length>=s.length-2&&r.length<=s.length+3&&s.length>7&&dist(r,s)<=2)})}
  function level(words){const m=words.map(w=>w.text).join(' ').match(/L[vV][.,]?\s*(\d{1,3})/);return m?+m[1]:0}
  // Bigger, grey and dark-on-light reads best.
  function prepare(src,w,h){const s=Math.min(3,Math.max(1,2400/w)),c=document.createElement('canvas');c.width=w*s;c.height=h*s;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,0,0,c.width,c.height);
    const d=g.getImageData(0,0,c.width,c.height),p=d.data;let sum=0;for(let i=0;i<p.length;i+=4){const v=p[i]*.3+p[i+1]*.59+p[i+2]*.11;p[i]=v;sum+=v}const inv=sum/(p.length/4)<115;for(let i=0;i<p.length;i+=4){const v=inv?255-p[i]:p[i];p[i]=p[i+1]=p[i+2]=v}g.putImageData(d,0,0);return c}
  let worker;
  const lib=()=>window.Tesseract?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=ok;s.onerror=()=>{s.remove();no(new Error('load'))};document.head.append(s)});
  async function read(src,w,h){await lib();worker??=Tesseract.createWorker('eng',1).then(async k=>{await k.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'});return k});
    let k;try{k=await worker}catch(e){worker=null;throw e}
    const r=await k.recognize(prepare(src,w,h));return r.data.words||[]}
  return {stats,slot,names,level,read,number,rows};
})();
