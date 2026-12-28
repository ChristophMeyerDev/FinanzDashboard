{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const CATS={in:['Gehalt','Nebenjob','Unterstützung','Verkauf','Zinsen','Sonstiges'],out:['Wohnen','Lebensmittel','Mobilität','Versicherungen','Gesundheit','Freizeit','Kleidung','Abos & Telefon','Bildung','Sonstiges']};
const VIEWS={dashboard:'Dashboard',einkommen:'Einkommen',ausgaben:'Ausgaben',budget:'Budget',sparziele:'Sparziele'};
const eur=(c,d=2)=>(c/100).toLocaleString('de-DE',{style:'currency',currency:'EUR',minimumFractionDigits:d,maximumFractionDigits:d});
const plain=c=>(c/100).toLocaleString('de-DE',{minimumFractionDigits:2});
const p2=n=>String(n).padStart(2,'0'),today=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const shift=(m,n)=>{const[y,k]=m.split('-').map(Number),d=new Date(y,k-1+n,1);return d.getFullYear()+'-'+p2(d.getMonth()+1)};
const mName=(m,o={month:'long',year:'numeric'})=>{const[y,k]=m.split('-').map(Number);return new Date(y,k-1,1).toLocaleDateString('de-DE',o)};
const day=s=>s.split('-').reverse().join('.');
// "1.234,56", "1234.56" und "12" werden als Cent gelesen, alles andere ergibt null
const parse=s=>{s=s.replace(/[\s€]/g,'');if(s.includes(',')){if(!/^(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(s))return null;s=s.replace(/\./g,'').replace(',','.')}else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
 if(!/^\d+(\.\d{0,2})?$/.test(s))return null;const c=Math.round(parseFloat(s)*100);return c<=1e11?c:null};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8),catId=n=>'c'+[...n].map(c=>c.codePointAt().toString(36)).join('-');

const store={entries:new Map,limits:new Map,goals:new Map,deposits:new Map};let month=today().slice(0,7),edit={in:null,out:null},touched={in:false,out:false};
const data=()=>store;
const all=()=>[...data().entries.values()].sort((a,b)=>b.date.localeCompare(a.date)||(b.at||0)-(a.at||0));
const sum=(t,m)=>{let s=0;for(const e of data().entries.values())if(e.type===t&&e.date.startsWith(m))s+=e.cents;return s};
const byCat=m=>{const o=new Map;for(const e of data().entries.values())if(e.type==='out'&&e.date.startsWith(m))o.set(e.cat,(o.get(e.cat)||0)+e.cents);return o};
const limits=()=>new Map([...data().limits.values()].map(l=>[l.name,l.cents]));
const catList=t=>{const s=new Set(CATS[t]);if(t==='out')for(const l of data().limits.values())s.add(l.name);for(const e of data().entries.values())if(e.type===t)s.add(e.cat);return[...s]};

// ---- Speicher: alles liegt im localStorage dieses Browsers, nichts wird übertragen ----
const KEY='finanz-dashboard:daten',KEY_BAK='finanz-dashboard:letzte-sicherung';
const isDate=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x),isId=x=>typeof x==='string'&&/^[\w-]{1,200}$/.test(x),isAmt=x=>Number.isSafeInteger(x)&&x>=0;
const VALID={entries:e=>isId(e.id)&&(e.type==='in'||e.type==='out')&&isAmt(e.cents)&&isDate(e.date)&&typeof e.desc==='string'&&typeof e.cat==='string',
 limits:l=>typeof l.name==='string'&&isAmt(l.cents),goals:g=>isId(g.id)&&typeof g.name==='string'&&isAmt(g.cents)&&g.cents>0&&isDate(g.date),deposits:d=>isId(d.id)&&isId(d.goal)&&isAmt(d.cents)&&isDate(d.date)};
const pack=()=>({app:'finanz-dashboard',version:1,...Object.fromEntries(Object.keys(store).map(k=>[k,[...store[k].values()]]))});
// Liest ein gespeichertes Objekt; liefert null, wenn es kein Finanz-Dashboard-Format ist
function unpack(o){if(!o||o.app!=='finanz-dashboard'||!Object.keys(VALID).every(k=>Array.isArray(o[k])))return null;const out={},skip=[];
 for(const k in VALID)out[k]=new Map(o[k].filter(x=>x&&typeof x==='object'&&VALID[k](x)||(skip.push(x),false)).map(x=>[k==='limits'?catId(x.name):x.id,x]));return{maps:out,skipped:skip.length}}
const useMaps=m=>{for(const k in store){store[k].clear();for(const[i,v]of m[k])store[k].set(i,v)}};
let locked=false;
function load(){let raw;try{raw=localStorage.getItem(KEY)}catch{locked=true;warn('Dieser Browser erlaubt kein Speichern. Im privaten Modus gehen Einträge verloren.');return}
 if(raw==null){useMaps({entries:[],limits:[],goals:[],deposits:[]});return}
 let u=null;try{u=unpack(JSON.parse(raw))}catch{}
 if(!u||u.skipped){try{localStorage.setItem(KEY+':defekt',raw)}catch{}warn(u?'Einige gespeicherte Einträge waren unlesbar und werden nicht angezeigt.':'Die gespeicherten Daten sind unlesbar. Lade unten auf dem Dashboard eine Sicherung.')}
 if(u)useMaps(u.maps);else locked=true}
function save(){localStorage.setItem(KEY,JSON.stringify(pack()))}
async function write(kind,id,val){
 if(!locked)load(); // übernimmt Änderungen aus einem zweiten offenen Tab
 const m=store[kind],had=m.has(id),old=m.get(id);val?m.set(id,val):m.delete(id);
 try{if(locked)throw 0;save()}catch{had?m.set(id,old):m.delete(id);render();toast(locked?'Speichern ist gerade nicht möglich. Beachte den Hinweis oben.':'Der Speicher dieses Browsers ist voll. Das wurde nicht gespeichert.');return false}
 render();return true}

// Leerzustände: Symbol, Meldung und der nächste sinnvolle Schritt
const ICON={plus:'<path d="M12 5v14M5 12h14"/>',find:'<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',limit:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 6"/>',flag:'<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>'};
const blank=(icon,title,text,btn,act)=>`<div class="blank"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}</svg><strong>${esc(title)}</strong><p>${esc(text)}</p>${btn?`<button type="button" data-act="${act}">${esc(btn)}</button>`:''}</div>`;
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]')?.dataset.act;if(!a)return;const[k,v]=a.split(':');
 if(k==='go')location.hash=v;if(k==='focus'){$(v).scrollIntoView({block:'center'});$(v).focus({preventScroll:true})}if(k==='clear'){$(v+'-q').value=$(v+'-f').value='';list(v)}});
let tt;function toast(msg,undo){const t=$('toast'),b=t.children[1];t.children[0].textContent=msg;b.hidden=!undo;b.onclick=()=>{t.hidden=true;undo()};t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?8000:4500)}
const view=()=>VIEWS[location.hash.slice(1)]?location.hash.slice(1):'dashboard';

function hero(v){const I=sum('in',month),O=sum('out',month),pm=shift(month,-1),pI=sum('in',pm),pO=sum('out',pm),pn=mName(pm,{month:'long'});
 const vs=(a,b)=>!b?`Im ${pn} nichts eingetragen`:a===b?`Wie im ${pn}`:`${a>b?'+':'−'}${eur(Math.abs(a-b))} zum ${pn}`;
 const N=I-O,L=limits();let rows;
 const net=['Netto-Saldo',eur(N),I?(N>=0?`${Math.round(N/I*100)} % deiner Einnahmen bleiben übrig`:'Du hast mehr ausgegeben als eingenommen'):O?'Noch keine Einnahmen in diesem Monat':'Noch nichts eingetragen'];
 const ein=['Gesamteinnahmen',eur(I),vs(I,pI)],aus=['Gesamtausgaben',eur(O),vs(O,pO)];
 if(v==='einkommen')rows=[ein,aus,net];else if(v==='ausgaben')rows=[aus,ein,net];
 else if(v==='budget'){let lim=0,used=0;const c=byCat(month);for(const[n,x]of L){lim+=x;used+=c.get(n)||0}
  const r=lim-used;rows=[[r<0?'Über dem Gesamtlimit':'Noch verfügbar',L.size?eur(Math.abs(r)):'–',L.size?'in Kategorien mit Limit':'Setze unten dein erstes Limit'],['Summe der Limits',eur(lim),L.size===1?'1 Kategorie':L.size+' Kategorien'],['Davon ausgegeben',eur(used),lim?Math.round(used/lim*100)+' % der Limits':'']]}
 else if(v==='sparziele'){let z=0,g=0,o=0,n=0;for(const x of data().goals.values()){const p=saved(x.id);z+=x.cents;g+=p;o+=Math.max(0,x.cents-p);if(p>=x.cents)n++}const k=data().goals.size;
  rows=[['Insgesamt gespart',eur(g),k?`${n} von ${k} ${k===1?'Ziel':'Zielen'} erreicht`:'Noch kein Sparziel angelegt'],['Summe der Ziele',eur(z),k===1?'1 Sparziel':k+' Sparziele'],['Noch zu sparen',eur(o),'über alle offenen Ziele']]}
 else rows=[net,ein,aus];
 rows.forEach((r,i)=>{const c=$('l'+i).parentElement.classList;c.toggle('ein',r===ein||(v==='budget'||v==='sparziele')&&i===1);c.toggle('aus',r===aus||(v==='budget'||v==='sparziele')&&i===2);$('l'+i).textContent=r[0];$('v'+i).textContent=r[1];$('s'+i).textContent=r[2]})}

const row=(e,acts)=>`<li><span>${esc(e.desc)}<small>${esc(day(e.date))} · ${esc(e.cat)}</small></span><span class="amt">${e.type==='in'?'+':'−'} ${esc(eur(e.cents))}${acts?`<span class="acts"><button data-edit="${esc(e.id)}" aria-label="${esc(e.desc)} bearbeiten">Bearbeiten</button><button data-del="${esc(e.id)}" aria-label="${esc(e.desc)} löschen">Löschen</button></span>`:''}</span></li>`;
// Warnstufe ab 80 % des Limits; gerechnet wird in ganzen Cent
const WARN=80,level=(s,l)=>l==null?'':s>l?'over':l>0&&s*100>=l*WARN?'warn':'ok',pct=(s,l)=>l?Math.floor(s/l*100):s?100:0;
const status=(s,l)=>{const v=level(s,l);return`<span class="st ${v}">${l?pct(s,l)+' %':v==='over'?'!':'0 %'}</span> `+(v==='over'?`<span class="over">${esc(eur(s-l))} über dem Limit</span> von ${esc(eur(l))}`:s===l&&l?`Limit von ${esc(eur(l))} erreicht`:`${v==='warn'?'Nur noch':'Noch'} ${esc(eur(l-s))} von ${esc(eur(l))} frei`)};
const meter=(m,n,s,l)=>{m.hidden=l==null;m.className='meter '+level(s,l);m.firstChild.style.width=Math.min(100,pct(s,l))+'%';m.setAttribute('role','progressbar');m.setAttribute('aria-label',n+': Anteil am Limit');m.setAttribute('aria-valuenow',Math.min(100,pct(s,l)));m.setAttribute('aria-valuetext',pct(s,l)+' % vom Limit')};

function summary(list,L){const I=sum('in',month),O=sum('out',month),N=I-O,c=new Map(list),top=list.filter(x=>x[1]===list[0][1]),over=[],near=[];
 for(const[n,l]of L){const v=level(c.get(n)||0,l);if(v==='over')over.push(n);if(v==='warn')near.push(n)}
 $('sumT').textContent='Monatsübersicht '+mName(month);
 $('sum').innerHTML=`<div>${!I&&!O?'Saldo<strong>Noch offen</strong><small class="soft">Keine Buchungen in diesem Monat</small>':N>0?`Positiver Saldo<strong class="pos">▲ +${esc(eur(N))}</strong><small class="soft">Du hast weniger ausgegeben als eingenommen.</small>`:N<0?`Negativer Saldo<strong class="neg">▼ −${esc(eur(-N))}</strong><small class="soft">Du hast mehr ausgegeben als eingenommen.</small>`:`Ausgeglichener Saldo<strong>${esc(eur(0))}</strong><small class="soft">Einnahmen und Ausgaben sind gleich hoch.</small>`}</div>
<div>Höchste Ausgabenkategorie<strong>${list.length?esc(top.map(x=>x[0]).join(' und ')):'Keine'}</strong><small class="soft">${list.length?`${top.length>1?'je ':''}${esc(eur(top[0][1]))}, ${top.length>1?'je ':''}${Math.round(top[0][1]/O*100)} % aller Ausgaben`:'Noch keine Ausgaben in diesem Monat'}</small></div>
<div>Limits<strong class="${over.length?'neg':''}">${!L.size?'Keine gesetzt':over.length?over.length+' überschritten':near.length?near.length+' ab 80 %':'Alle im Rahmen'}</strong><small class="soft">${esc(!L.size?'Lege sie im Bereich Budget fest.':[over.length?'Überschritten: '+over.join(', '):'',near.length?'Ab 80 %: '+near.join(', '):''].filter(Boolean).join('. ')||'Keine Kategorie hat 80 % erreicht.')}</small></div>`}

function dash(){const c=byCat(month),L=limits(),list=[...c].sort((a,b)=>b[1]-a[1]);summary(list,L);
 $('start').hidden=data().entries.size>0;
 $('cats').innerHTML=list.map(([n,s])=>{const l=L.get(n);return`<div class="cat"><div><span>${esc(n)}</span><span class="amt">${esc(eur(s))}</span></div><div class="meter"><i></i></div><small class="soft">${l==null?'Kein Limit gesetzt':status(s,l)}</small></div>`}).join('')||`<div class="empty">${blank('plus','Keine Ausgaben im '+mName(month),'Trag eine Ausgabe ein, dann siehst du hier, welche Kategorie wie viel kostet.','Ausgabe eintragen','go:ausgaben')}</div>`;
 list.forEach(([n,s],i)=>meter($('cats').children[i].querySelector('.meter'),n,s,L.get(n)));
 const es=all().filter(e=>e.date.startsWith(month));$('recent').innerHTML=es.slice(0,6).map(e=>row(e)).join('')||`<li class="empty">${blank('plus','Keine Buchungen im '+mName(month),'Hier erscheinen die neuesten Einnahmen und Ausgaben. Mit den Pfeilen oben wechselst du den Monat.','Einkommen eintragen','go:einkommen')}</li>`;draw()}

function draw(){const svg=$('chart'),W=svg.clientWidth;if(!W)return;const H=270,l=58,b=30,t=14,ms=[-5,-4,-3,-2,-1,0].map(i=>shift(month,i)),d=ms.map(m=>[sum('in',m),sum('out',m)]);
 const top=Math.max(10000,...d.flat())/100,raw=top/4,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].find(k=>k*mag>=raw)*mag,mx=step*Math.ceil(top/step),y=v=>H-b-(H-b-t)*v/mx,sw=(W-l)/6,bw=Math.min(24,sw*.32);
 let s='';for(let v=0;v<=mx+step/2;v+=step)s+=`<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-8}" y="${y(v)+4}" text-anchor="end">${mx>=10000?(v/1000).toLocaleString('de-DE')+' Tsd.':v.toLocaleString('de-DE')+' €'}</text>`;
 const bar=(x,c,f)=>{const v=c/100,h=y(0)-y(v),r=Math.min(4,h);return c?`<path fill="${f}" d="M${x} ${y(0)}V${y(v)+r}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}V${y(0)}z"/>`:''};
 ms.forEach((m,i)=>{const cx=l+sw*(i+.5);s+=bar(cx-bw-1,d[i][0],'var(--in)')+bar(cx+1,d[i][1],'var(--out)')+`<text x="${cx}" y="${H-8}" text-anchor="middle" style="${i===5?'fill:var(--ink);font-weight:600':''}">${esc(mName(m,{month:'short'}))}</text><rect class="hit" tabindex="0" role="button" data-i="${i}" data-m="${m}" x="${l+sw*i}" y="0" width="${sw}" height="${H}" rx="8" aria-label="${esc(`${mName(m)}: Einnahmen ${eur(d[i][0])}, Ausgaben ${eur(d[i][1])}. Monat öffnen`)}"/>`});
 svg.innerHTML=s;$('cEmpty').hidden=d.flat().some(Boolean);$('tip').hidden=true;
 const tip=e=>{const r=e.target.closest?.('.hit');if(!r)return;const i=+r.dataset.i,T=$('tip');T.innerHTML=`<b>${esc(mName(ms[i]))}</b><br>Einnahmen ${esc(eur(d[i][0]))}<br>Ausgaben ${esc(eur(d[i][1]))}<br>Saldo ${esc(eur(d[i][0]-d[i][1]))}`;T.hidden=false;const c=l+sw*(i+.5),w=T.offsetWidth;T.style.left=(c+bw+10+w<W?c+bw+10:Math.max(0,c-bw-10-w))+'px'};
 svg.onpointerover=tip;svg.onfocusin=tip;svg.onpointerleave=()=>$('tip').hidden=true;
 $('tbl').innerHTML=ms.map((m,i)=>`<tr><td>${esc(mName(m,{month:'short',year:'numeric'}))}</td><td>${esc(eur(d[i][0]))}</td><td>${esc(eur(d[i][1]))}</td><td>${esc(eur(d[i][0]-d[i][1]))}</td></tr>`).join('')}

function fill(id,opts,first){const s=$(id),v=s.value,h=(first?`<option value="">${first}</option>`:'')+opts.map(o=>`<option>${esc(o)}</option>`).join('');if(s._h!==h){s._h=h;s.innerHTML=h;if([...s.options].some(o=>o.value===v))s.value=v}}
function list(t){fill(t+'-cat',catList(t),'Bitte wählen');fill(t+'-f',catList(t),'Alle');const q=$(t+'-q').value.trim().toLowerCase(),f=$(t+'-f').value,m=all().filter(e=>e.type===t&&e.date.startsWith(month)),es=m.filter(e=>(!q||e.desc.toLowerCase().includes(q))&&(!f||e.cat===f));
 $(t+'-list').innerHTML=es.map(e=>row(e,1)).join('')||`<li class="empty">${m.length?blank('find','Nichts gefunden','Keine Buchung passt zu Suche und Filter.','Suche und Filter zurücksetzen','clear:'+t):t==='in'?blank('plus','Noch kein Einkommen im '+mName(month),'Trag dein Gehalt oder andere Einnahmen über das Formular ein.','Erstes Einkommen eintragen','focus:in-desc'):blank('plus','Noch keine Ausgaben im '+mName(month),'Trag Miete, Einkäufe oder Abos über das Formular ein.','Erste Ausgabe eintragen','focus:out-desc')}</li>`}

function budget(){const box=$('lims'),c=byCat(month),L=limits(),names=catList('out'),key=names.join('\n');$('b-none').hidden=L.size>0;if(!L.size)$('b-none').innerHTML=blank('limit','Noch keine Limits gesetzt','Trag bei einer Kategorie einen Betrag ein. Ab 80 % Verbrauch bekommst du eine Warnung.','Erstes Limit setzen','focus:lim-0');
 if(box._k!==key){box._k=key;box.innerHTML=names.map((n,i)=>`<div class="lim"><div><h3>${esc(n)}</h3><div class="meter"><i></i></div><small class="soft"></small></div><label for="lim-${i}">Limit in €<input id="lim-${i}" inputmode="decimal" autocomplete="off" placeholder="kein Limit" aria-label="Monatslimit für ${esc(n)} in Euro"></label></div>`).join('');
  names.forEach((n,i)=>{$('lim-'+i).onchange=e=>setLimit(n,e.target)})}
 names.forEach((n,i)=>{const r=box.children[i],s=c.get(n)||0,l=L.get(n),m=r.querySelector('.meter');meter(m,n,s,l);r.querySelector('small').innerHTML=l==null?`${esc(eur(s))} ausgegeben`:`${status(s,l)} · ${esc(eur(s))} ausgegeben`;
  const inp=$('lim-'+i);if(inp!==document.activeElement)inp.value=l==null?'':plain(l)})}
async function setLimit(n,inp){const raw=inp.value.trim(),c=raw?parse(raw):null,old=data().limits.get(catId(n));
 if(raw&&c==null){toast('Bitte einen Betrag wie 250 oder 249,90 eingeben.');inp.value=old?plain(old.cents):'';return}
 if((old?.cents??null)===c)return;
 if(await write('limits',catId(n),raw?{name:n,cents:c}:null))toast(raw?`Limit für ${n}: ${eur(c)} im Monat`:`Limit für ${n} entfernt`,()=>write('limits',catId(n),old?{...old}:null))}

// Sparziele: Ziele und Einzahlungen liegen in eigenen Sammlungen, getrennt von den Buchungen
const cards=new Map;let draft={},editGoal=null;
const deps=id=>[...data().deposits.values()].filter(d=>d.goal===id).sort((a,b)=>b.date.localeCompare(a.date)||(b.at||0)-(a.at||0));
const saved=id=>{let n=0;for(const d of data().deposits.values())if(d.goal===id)n+=d.cents;return n};
function goalHint(g,rest){if(rest<=0)return['done','✓ Ziel erreicht'+(rest<0?`, ${eur(-rest)} mehr als geplant`:'')];const t=today();if(g.date<t)return['late','Zieldatum überschritten'];
 const[a,b]=t.split('-').map(Number),[c,d]=g.date.split('-').map(Number),m=(c-a)*12+d-b;return['',m<1?'Zieldatum ist noch in diesem Monat':`Noch ${m} ${m===1?'Monat':'Monate'}, dafür brauchst du etwa ${eur(Math.ceil(rest/m))} pro Monat`]}
function newCard(id){const c=document.createElement('article');c.className='goal';
 c.innerHTML=`<div class="ghead"><div><h3></h3><small class="soft"></small></div><span class="acts"><button data-a="edit">Bearbeiten</button><button data-a="del">Löschen</button></span></div><div class="meter sav" role="progressbar"><i></i></div><dl class="trio"><div><dt>Gespart</dt><dd></dd></div><div><dt>Fortschritt</dt><dd></dd></div><div><dt>Restbetrag</dt><dd></dd></div></dl><p class="hint"></p>
<form class="dep" novalidate><label>Einzahlung in €<input class="da" inputmode="decimal" autocomplete="off" placeholder="0,00"></label><label>Datum<input class="dd" type="date"></label><button>Einzahlen</button><p class="err" role="alert"></p></form><details><summary></summary><ul class="rows"></ul></details>`;
 const A=c.querySelector('.da'),D=c.querySelector('.dd'),f=c.querySelector('.dep'),er=f.querySelector('.err');A.id='da-'+id;D.id='dd-'+id;A.value=draft[id]?.a||'';D.value=draft[id]?.d||today();
 A.oninput=()=>(draft[id]??={}).a=A.value;D.oninput=()=>(draft[id]??={}).d=D.value;
 f.onsubmit=async ev=>{ev.preventDefault();const g=data().goals.get(id),x=parse(A.value),date=draft[id]?.d??today();if(!g)return;er.textContent=!x?'Bitte einen Betrag über 0 eingeben, z. B. 50.':!/^\d{4}-\d\d-\d\d$/.test(date)?'Bitte ein gültiges Datum wählen.':'';if(er.textContent){(x?D:A).focus();return}
  const b=f.querySelector('button'),n=newId(),was=saved(id);b.disabled=true;let ok=await write('deposits',n,{id:n,goal:id,cents:x,date,at:Date.now()});
  b.disabled=false;if(!ok)return;
  delete draft[id];A.value='';D.value=today();toast(was<g.cents&&was+x>=g.cents?`Geschafft! „${g.name}“ ist erreicht.`:`${eur(x)} für „${g.name}“ eingezahlt`,()=>write('deposits',n,null))};
 c.onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;const g=data().goals.get(id);if(!g)return;
  if(b.dataset.a==='edit'){editGoal=id;$('g-name').value=g.name;$('g-amt').value=plain(g.cents);$('g-date').value=g.date;goalMode();$('f-goal').scrollIntoView({block:'center'});$('g-name').focus({preventScroll:true})}
  else if(b.dataset.a==='del'){const l=deps(id);if(!await write('goals',id,null))return;if(editGoal===id)resetGoal();for(const d of l)if(!await write('deposits',d.id,null))break;
   toast(`„${g.name}“ gelöscht`,async()=>{if(await write('goals',id,{...g}))for(const d of l)await write('deposits',d.id,{...d})})}
  else if(b.dataset.dep){const d=data().deposits.get(b.dataset.dep);if(d&&await write('deposits',d.id,null))toast(`Einzahlung von ${eur(d.cents)} gelöscht`,()=>write('deposits',d.id,{...d}))}};
 return c}
function goals(){const box=$('goals'),l=[...data().goals.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'de'));$('g-none').hidden=l.length>0;if(!l.length)$('g-none').innerHTML=blank('flag','Noch keine Sparziele','Lege ein Ziel mit Betrag und Datum an. Danach trägst du Einzahlungen ein und siehst deinen Fortschritt.','Erstes Sparziel anlegen','focus:g-name');
 for(const[id,c]of cards)if(!data().goals.has(id)){c.remove();cards.delete(id)}
 l.forEach((g,i)=>{let c=cards.get(g.id);if(!c)cards.set(g.id,c=newCard(g.id));if(box.children[i]!==c)box.insertBefore(c,box.children[i]||null);
  const n=saved(g.id),q=Math.floor(n/g.cents*100),rest=g.cents-n,ds=deps(g.id),m=c.querySelector('.meter'),dd=c.querySelectorAll('.trio dd'),[k,t]=goalHint(g,rest),h=c.querySelector('.hint');
  c.querySelector('h3').textContent=g.name;c.querySelector('.ghead small').textContent=`${eur(g.cents)} bis ${day(g.date)}`;
  c.querySelector('[data-a=edit]').setAttribute('aria-label',g.name+' bearbeiten');c.querySelector('[data-a=del]').setAttribute('aria-label',g.name+' löschen');
  m.classList.toggle('done',rest<=0);m.firstChild.style.width=Math.min(100,q)+'%';m.setAttribute('aria-label','Fortschritt '+g.name);m.setAttribute('aria-valuenow',Math.min(100,q));m.setAttribute('aria-valuetext',q+' %');
  dd[0].textContent=eur(n);dd[1].textContent=q+' %';dd[2].textContent=eur(Math.max(0,rest));h.className='hint '+k;h.textContent=t;
  c.querySelector('details').hidden=!ds.length;c.querySelector('summary').textContent=ds.length===1?'1 Einzahlung':ds.length+' Einzahlungen';
  c.querySelector('.rows').innerHTML=ds.map(d=>`<li><span>${esc(day(d.date))}</span><span class="amt">+ ${esc(eur(d.cents))}<span class="acts"><button data-dep="${esc(d.id)}" aria-label="Einzahlung vom ${esc(day(d.date))} löschen">Löschen</button></span></span></li>`).join('')})}
function goalMode(){const f=$('f-goal');f.querySelector('h2').textContent=editGoal?'Sparziel bearbeiten':'Neues Sparziel';f.querySelector('.main').textContent=editGoal?'Änderungen speichern':'Sparziel anlegen';f.querySelector('.cancel').hidden=!editGoal;f.querySelector('.err').textContent=''}
function resetGoal(){editGoal=null;$('g-name').value=$('g-amt').value=$('g-date').value='';goalMode()}
$('f-goal').querySelector('.cancel').onclick=resetGoal;
$('f-goal').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,er=f.querySelector('.err'),b=f.querySelector('.main'),name=$('g-name').value.trim(),cents=parse($('g-amt').value),date=$('g-date').value,old=editGoal&&data().goals.get(editGoal);
 const bad=!name?['name','Bitte einen Zielnamen eingeben.']:!cents?['amt','Bitte einen Zielbetrag über 0 eingeben, z. B. 600.']:!/^\d{4}-\d\d-\d\d$/.test(date)?['date','Bitte ein Zieldatum wählen.']:date<today()&&date!==old?.date?['date','Das Zieldatum liegt in der Vergangenheit.']:null;
 er.textContent=bad?bad[1]:'';if(bad){$('g-'+bad[0]).focus();return}
 const id=editGoal||newId(),was=!!editGoal;b.disabled=true;const ok=await write('goals',id,{id,name,cents,date,at:old?.at||Date.now()});b.disabled=false;if(ok){resetGoal();toast(was?'Sparziel geändert':`Sparziel „${name}“ angelegt`)}};

function render(){const v=view();for(const k in VIEWS)$('v-'+k).hidden=k!==v;document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 $('title').textContent=VIEWS[v];$('mon').textContent=mName(month);$('now').hidden=month===today().slice(0,7);
 for(const t of['in','out'])if(!touched[t]&&!edit[t])$(t+'-date').value=today();
 hero(v);list('in');list('out');if(v==='dashboard')dash();if(v==='budget')budget();document.querySelector('.month').hidden=v==='sparziele';if(v==='sparziele')goals()}

function resetForm(t){edit[t]=null;touched[t]=false;const f=$('f-'+t);$(t+'-desc').value=$(t+'-amt').value='';$(t+'-date').value=today();f.querySelector('.err').textContent='';mode(t)}
function mode(t){const f=$('f-'+t),n=t==='in'?'Einkommen':'Ausgabe',e=edit[t];f.querySelector('h2').textContent=n+(e?' bearbeiten':' eintragen');f.querySelector('.main').textContent=e?'Änderungen speichern':n+' speichern';f.querySelector('.cancel').hidden=!e}
for(const t of['in','out']){const f=$('f-'+t),err=f.querySelector('.err');
 $(t+'-date').oninput=()=>touched[t]=true;$(t+'-q').oninput=$(t+'-f').onchange=()=>list(t);f.querySelector('.cancel').onclick=()=>{resetForm(t);$(t+'-cat').value=''};
 f.onsubmit=async ev=>{ev.preventDefault();const desc=$(t+'-desc').value.trim(),cents=parse($(t+'-amt').value),cat=$(t+'-cat').value,date=touched[t]||edit[t]?$(t+'-date').value:today();
  const bad=!desc?['desc','Bitte eine Beschreibung eingeben.']:!cents?['amt','Bitte einen Betrag über 0 eingeben, z. B. 24,90.']:!/^\d{4}-\d\d-\d\d$/.test(date)?['date','Bitte ein gültiges Datum wählen.']:!cat?['cat','Bitte eine Kategorie wählen.']:null;
  err.textContent=bad?bad[1]:'';if(bad){$(t+'-'+bad[0]).focus();return}
  const old=edit[t]&&data().entries.get(edit[t]),id=edit[t]||newId(),btn=f.querySelector('.main');btn.disabled=true;
  const ok=await write('entries',id,{id,type:t,desc,cents,cat,date,at:old?.at||Date.now()});btn.disabled=false;if(!ok)return;
  const was=!!edit[t];resetForm(t);if(was)$(t+'-cat').value='';month=date.slice(0,7);render();
  const l=t==='out'?limits().get(cat):null,s=byCat(month).get(cat)||0;
  toast(l!=null&&s>l?`Gespeichert. ${cat} liegt ${eur(s-l)} über dem Limit.`:level(s,l)==='warn'?`Gespeichert. ${cat} steht bei ${pct(s,l)} % vom Limit.`:`${was?'Änderung':t==='in'?'Einkommen':'Ausgabe'} gespeichert (${mName(month)})`);if(!was)$(t+'-desc').focus({preventScroll:true})};
 $(t+'-list').onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;const id=b.dataset.edit||b.dataset.del,e=data().entries.get(id);if(!e)return;
  if(b.dataset.edit){edit[t]=id;$(t+'-desc').value=e.desc;$(t+'-amt').value=plain(e.cents);$(t+'-cat').value=e.cat;$(t+'-date').value=e.date;err.textContent='';mode(t);f.scrollIntoView({block:'center'});$(t+'-desc').focus({preventScroll:true})}
  else{if(edit[t]===id)resetForm(t);if(await write('entries',id,null))toast(`„${e.desc}“ gelöscht`,()=>write('entries',id,{...e}))}}}
$('f-cat').onsubmit=async ev=>{ev.preventDefault();const n=$('c-name').value.trim(),c=parse($('c-lim').value),er=ev.target.querySelector('.err');
 er.textContent=!n?'Bitte einen Namen eingeben.':catList('out').some(x=>x.toLowerCase()===n.toLowerCase())?'Diese Kategorie gibt es schon. Setze ihr Limit oben in der Liste.':c==null?'Bitte ein Monatslimit wie 50 oder 49,90 eingeben.':'';
 if(er.textContent)return;if(await write('limits',catId(n),{name:n,cents:c})){$('c-name').value=$('c-lim').value='';toast(`Kategorie ${n} hinzugefügt`)}};
$('prev').onclick=()=>{month=shift(month,-1);render()};$('next').onclick=()=>{month=shift(month,1);render()};$('now').onclick=()=>{month=today().slice(0,7);render()};
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
const pick=e=>{const r=e.target.closest('.hit');if(r&&(e.type==='click'||e.key==='Enter'||e.key===' ')){e.preventDefault();month=r.dataset.m;render()}};$('chart').onclick=pick;$('chart').onkeydown=pick;
addEventListener('hashchange',()=>{render();scrollTo(0,0);const t=document.querySelector('.top');t.classList.remove('swap');void t.offsetWidth;t.classList.add('swap')});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
const ro=new ResizeObserver(draw);ro.observe($('chart'));

const warn=m=>{$('warn').textContent=m;$('warn').hidden=!m};
function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000)}
$('csv').onclick=()=>{const q=s=>'"'+(/^[=+\-@\t]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
 const rows=all().reverse().map(e=>[day(e.date),e.type==='in'?'Einnahme':'Ausgabe',q(e.desc),q(e.cat),(e.type==='in'?'':'-')+(e.cents/100).toFixed(2).replace('.',',')].join(';'));
 if(!rows.length){toast('Es gibt noch keine Buchungen zum Speichern.');return}
 download('finanzen.csv','\ufeffDatum;Art;Beschreibung;Kategorie;Betrag\r\n'+rows.join('\r\n'),'text/csv')};

// ---- Datensicherung ----
let incoming=null;const count=m=>{const n=(x,a,b)=>x+' '+(x===1?a:b);return[n(m.entries.size,'Buchung','Buchungen'),n(m.limits.size,'Limit','Limits'),n(m.goals.size,'Sparziel','Sparziele'),n(m.deposits.size,'Einzahlung','Einzahlungen')].join(', ')};
function lastBackup(){let d=null;try{d=localStorage.getItem(KEY_BAK)}catch{}$('b-last').textContent=isDate(d)?'Letzte Sicherung: '+day(d):'Noch keine Sicherung auf diesem Gerät gespeichert.'}
$('b-save').onclick=()=>{if(!Object.values(store).some(m=>m.size)){toast('Es gibt noch nichts zu sichern.');return}
 download('finanz-sicherung-'+today()+'.json',JSON.stringify({...pack(),gespeichert:today()},null,1),'application/json');try{localStorage.setItem(KEY_BAK,today())}catch{}lastBackup();toast('Die Sicherung liegt in deinen Downloads.')};
$('b-load').onclick=()=>$('b-file').click();
$('b-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let u=null,o;try{o=JSON.parse(await f.text());u=unpack(o)}catch{}
 if(!u){toast('Das ist keine Sicherung aus dem Finanz-Dashboard.');return}
 incoming=u.maps;$('b-info').textContent=`Sicherung${isDate(o.gespeichert)?' vom '+day(o.gespeichert):''}: ${count(u.maps)}.${u.skipped?` ${u.skipped} unlesbare Einträge werden ausgelassen.`:''} Beim Laden werden die jetzigen Daten auf diesem Gerät ersetzt (${count(store)}).`;$('b-ask').hidden=false;$('b-ask').scrollIntoView({block:'center'})};
$('b-no').onclick=()=>{incoming=null;$('b-ask').hidden=true};
function replaceAll(m){const old=Object.fromEntries(Object.keys(store).map(k=>[k,new Map(store[k])]));useMaps(m);try{save();locked=false;warn('')}catch{useMaps(old);render();toast('Die Sicherung konnte nicht gespeichert werden.');return null}
 edit={in:null,out:null};resetForm('in');resetForm('out');resetGoal();draft={};render();return old}
$('b-yes').onclick=()=>{if(!incoming)return;const old=replaceAll(incoming);incoming=null;$('b-ask').hidden=true;if(old)toast('Sicherung geladen',()=>replaceAll(old))};

// ---- Start ----
addEventListener('storage',e=>{if(e.key===KEY){load();render()}});
load();lastBackup();render();
navigator.storage?.persist?.().catch(()=>{}); // bittet den Browser, die Daten nicht automatisch aufzuräumen
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
