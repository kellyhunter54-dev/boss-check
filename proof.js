// Proof: plain text of everything the scanner read, kept so a wrong number can be traced to what was seen.
// Shape: {class: {section: {name: {part: [{x: text, f: first time, l: last time, n: times, m: from a screenshot sent by hand}]}}}}
const Proof=(()=>{
  const EXTRA={hpPct:['Max HP','%'],defPct:['Defense','%'],mpPct:['Max MP','%'],mainPct:['Main Stat','%'],atkPct:['Attack','%'],main:['Main Stat',''],meso:['Meso Drop','%'],exp:['EXP Gain','%'],slAll:['All Skill Levels',''],sl1:['1st job Skill Lv.',''],sl2:['2nd job Skill Lv.',''],sl3:['3rd job Skill Lv.',''],sl4:['4th job Skill Lv.','']};
  const lab=k=>EXTRA[k]||STATS[k]||[k,''],say=(k,v)=>`${lab(k)[0]} ${typeof v==='number'?v.toLocaleString('en-US'):v}${lab(k)[1]}`,all=o=>Object.entries(o||{}).filter(([,v])=>typeof v!=='object').map(([k,v])=>say(k,v)).join(', ');
  // Commas inside braces belong to the same piece.
  function split(t){const out=[];let d=0,a=0;for(let i=0;i<t.length;i++){if(t[i]==='{')d++;else if(t[i]==='}')d--;else if(t[i]===','&&t[i+1]===' '&&!d){out.push(t.slice(a,i));a=i+2}}out.push(t.slice(a));return out.filter(Boolean)}
  const json=t=>{try{return JSON.parse(t)}catch{return null}},JOB=['No job','1st job','2nd job','3rd job','4th job'];
  function item(t){const m=t.match(/^(?:inv=([\d.]+) )?(worn )?(.*?) T(\d) Lv\.(\d+): ?(.*)$/);if(!m)return null;const st=m[6].split(' ').map(q=>q.match(/^(\w+)=([\d.]+)(\??)$/)).filter(Boolean).map(q=>say(q[1],+q[2])+(q[3]?' (unsure)':'')).join(', ');
    const w=m[3].match(/^(.*?) ?weapon (\S+)$/);if(w)return {s:'Weapons',n:`${w[2]} T${m[4]}`,p:w[1]||'Open weapon',x:`Lv. ${m[5]}, ${st}${m[1]?`, owned Attack ${m[1]}%`:''}${m[2]?', worn':''}`};
    const s=[...SLOTS].sort((a,b)=>b.length-a.length).find(s=>m[3].endsWith(s));return {s:'Gear',n:s||'Slot not read',p:(s?m[3].slice(0,-s.length):m[3].replace(/ ?\?$/,'')).trim()||'Item',x:`${+m[4]?'T'+m[4]+', ':''}Lv. ${m[5]}, ${st}${m[2]?', worn':''}`}}
  function read(mode,text,name){const T=split(text),out=[],push=(s,n,p,x)=>x&&out.push({s,n,p,x});let list=false,slot='';
    for(const t of T){let m;
      if(mode==='char'&&(m=t.match(/^(\w+)=(\S+)( \(unsure\))?$/)))push('Stats',lab(m[1])[0]+(lab(m[1])[0]==='Attack'&&m[1]==='atkPct'?' %':''),'',(+m[2]).toLocaleString('en-US')+lab(m[1])[1]+(m[3]||''));
      else if(m=t.match(/^maple rank (\{.*)$/)){const o=json(m[1]);if(o){push('Stats','Special Stat','',all(o.rank));push('Stats','Maple Rank','',o.cards&&Object.keys(o.cards).length?'Each point: '+all(o.cards):'')}}
      else if(mode==='player'){if(/^\d+$/.test(t))push('Stats','Level','',t);else push('Stats','Class','',t)}
      else if(m=t.match(/^plan (.+?): (.+?) = (.+)$/))push('Presets',m[1],m[2][0].toUpperCase()+m[2].slice(1),m[3].replace(/ \+ /g,', '));
      else if(m=t.match(/^set (.+?): (.+?) = (.+)$/))push('Sets',m[1],m[2],m[3]);
      else if(/ Lv\.\d+: /.test(t)&&(m=item(t)))out.push(m);
      else if(m=t.match(/^slot ([^:]+): (\d+) stars$/)){slot=m[1]==='?'?'':m[1];if(slot&&+m[2])push('Gear',slot,'Stars',m[2]);out.lines=[]}
      else if(mode==='weps'&&(m=t.match(/^(\w+) T(\d) (locked|Lv\.(\d+|\?))$/)))push('Weapons',`${m[1]} T${m[2]}`,'',m[4]?'Lv. '+m[4]:'Locked');
      else if(mode==='comp'&&(m=t.match(/^(.*) ([0-4]) (locked|Lv\.(\d+|\?)( worn)?)$/)))push('Companions',`${m[1]}, ${JOB[m[2]]}`,'',m[4]?`Lv. ${m[4]}${m[5]?', worn':''}`:'Locked');
      else if(mode==='mate'&&(m=t.match(/^(.*) \((\w+ job|No job)\) Lv\.(\d+)( worn)?(?: (\w+)=([\d.]+))?$/)))push('Companions',`${m[1]}, ${m[2]}`,'Its own window',`Lv. ${m[3]}${m[4]?', worn':''}${m[5]?', '+say(m[5],+m[6]):''}`);
      else if(mode==='slot'&&(m=t.match(/^(.*) = (.+)$/))){slot=m[2]==='?'?'':m[2];if(m[1].trim()&&slot)push('Gear',slot,'Open in Enhance',m[1]);out.lines=[]}
      else if(mode==='slot'&&(m=t.match(/^(.+) (\d{1,2})$/))&&SLOTS.includes(m[1]))push('Gear',m[1],'Stars',m[2]);
      else if(m=t.match(/^star (\d+)$/)){if(slot)push('Gear',slot,'Stars',m[1])}
      else if(mode==='slot'&&(m=t.match(/^ranks (.+)$/))){if(slot)push('Gear',slot,'Ranks, potential / bonus',m[1])}
      else if(mode==='slot'&&(m=t.match(/^pity (pot|bonus|star) (.+)$/))){if(slot)push('Gear',slot,{pot:'Potential pity',bonus:'Bonus potential pity',star:'Star Force pity'}[m[1]],m[2])}
      else if(m=t.match(/^option tab (\{.*)$/)){const o=json(m[1]);if(o&&slot)push('Gear',slot,'Option tab',all(o.stats))}
      else if(t.startsWith('list ')||list){list=true;const q=t.replace(/^list /,'').match(/^(.*) (locked|\d+)$/);if(q)push('Artifacts',q[1],'In the list',q[2]==='locked'?'Locked':`${q[2]} stars`)}
      else if(m=t.match(/^resonance (\{.*)$/))push('Other','Artifact Resonance','',all(json(m[1])));
      else if(mode==='art'&&(m=t.match(/^(.*) inventory (\{.*)$/)))push('Artifacts',m[1],'Owned effect',all(json(m[2])));
      else if(mode==='art'&&(m=t.match(/^(.*?) (\d+)( worn)?( \{.*)?$/))){const e=all(json(m[4]||'{}'));push('Artifacts',m[1],'Its own window',`${m[2]} stars${m[3]?', worn':''}${e?', potential: '+e:''}`)}
      else if(m=t.match(/^([a-z][\w' ]*?(?: \w+)?) (\{.*)$/)){const o=json(m[2]);if(o){const j=m[1].match(/^journey (\d+)$/);push(j?"Hero's Journey":'Other',j?'Chapter '+j[1]:name?name(m[1]):m[1],'',o.done!=null?`${o.done} steps done`:all(o))}}
      else if(slot&&out.lines&&/ [\d.,]+%?$/.test(t))out.lines.push(t);// scroll and potential lines
    }
    if(slot&&slot!=='?'&&out.lines?.length)push('Gear',slot,'Scrolls and potential',out.lines.join(', '));return out.map(({s,n,p,x})=>({s,n,p:p||'',x}))}
  function add(P,cls,L,when,by){const C=P[cls]??={};for(const q of L){const a=((C[q.s]??={})[q.n]??={})[q.p]??=[];const i=a.findIndex(r=>r.x===q.x);if(i>=0){const r=a.splice(i,1)[0];r.n++;if(when>r.l)r.l=when;if(when<r.f)r.f=when;a.unshift(r)}else a.unshift({x:q.x,f:when,l:when,n:1,...(by?{m:1}:{})});a.sort((x,y)=>x.l<y.l?1:x.l>y.l?-1:0);if(a.length>10)a.length=10}return P}
  function join(A,B){const P=JSON.parse(JSON.stringify(A||{}));for(const c in B||{})for(const s in B[c])for(const n in B[c][s])for(const p in B[c][s][n]){const a=(((P[c]??={})[s]??={})[n]??={})[p]??=[];for(const r of B[c][s][n][p]){const o=a.find(q=>q.x===r.x);if(o){o.n+=r.n;if(r.l>o.l)o.l=r.l;if(r.f<o.f)o.f=r.f}else a.push({...r})}a.sort((x,y)=>x.l<y.l?1:-1)}return P}
  return {read,add,join,split}})();
