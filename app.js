'use strict';
const $=i=>document.getElementById(i), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const M=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const ML=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const F=['title','day','month','year','cinema','stars','time','room','seat','note'];
const ls={get:k=>{try{return localStorage.getItem('ingressos.'+k)||''}catch{return ''}},set:(k,v)=>{try{localStorage.setItem('ingressos.'+k,v)}catch{}}};
$('month').insertAdjacentHTML('beforeend',ML.map((m,i)=>`<option value="${i+1}">${m}</option>`).join(''));
let rows=[],cur=null,draft=null,busy=false;

/* ---------- coleção, guardada no aparelho ---------- */
const bank=new Promise((ok,no)=>{const r=indexedDB.open('meus-ingressos',1);r.onupgradeneeded=()=>r.result.createObjectStore('ingressos',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function tx(mode,fn){const t=(await bank).transaction('ingressos',mode),q=fn(t.objectStore('ingressos'));return new Promise((ok,no)=>{t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error)})}
async function load(){rows=(await tx('readonly',s=>s.getAll())).sort((a,b)=>(a.created||0)-(b.created||0)||(a.id<b.id?-1:1));draw()}

/* ---------- pôster ---------- */
const NOPIC='<svg viewBox="0 0 100 150" aria-hidden="true"><g fill="none" stroke="#77777e" stroke-width="2"><rect x="26" y="51" width="48" height="48"/><path d="M36 51v48M64 51v48M36 75h28M26 63h10M26 75h10M26 87h10M64 63h10M64 75h10M64 87h10"/></g></svg>';
const okPath=p=>/^\/[\w-]+\.(jpg|png)$/.test(p||'');
const tm=(p,w)=>`https://image.tmdb.org/t/p/${w}${p}`;
const urls=new WeakMap(), blobUrl=b=>{if(!urls.has(b))urls.set(b,URL.createObjectURL(b));return urls.get(b)};
function poster(t,w='w342'){
 const u=t.photo instanceof Blob?blobUrl(t.photo):okPath(t.poster)?tm(t.poster,w):'';
 return u?`<img src="${u}"${u[0]==='h'?' crossorigin="anonymous"':''} alt="Pôster de ${esc(t.title)}" loading="lazy">`:NOPIC;
}
// sem internet e sem cópia guardada: mostra o desenho em vez de imagem quebrada
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.outerHTML=NOPIC},true);

/* ---------- lista ---------- */
const date=t=>[t.day,t.month&&M[t.month-1],t.year].filter(Boolean).join(' ');
const stars=t=>{const n=+t.stars||0;return '★'.repeat(n)+(n%1?'½':'')}; // 4.5 vira ★★★★½
const key=t=>(+t.year||0)*1e4+(+t.month||0)*100+(+t.day||0);
const num=t=>String(rows.indexOf(t)+1).padStart(4,'0');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// quantas linhas o título ocupa em cada tamanho (medidas em % da largura do ingresso, iguais às do style.css)
const pen=document.createElement('canvas').getContext('2d');
function tam(title){
 pen.font='100px Anton,Impact,sans-serif';
 const W=43.5,ws=title.toUpperCase().split(/\s+/),w=x=>pen.measureText(x).width/100;
 for(const [c,size,max] of [['',6.1,3],['m',4.8,4]]){
  let n=1,line='',ok=true;
  for(const x of ws){if(w(x)*size>W){ok=false;break}const j=line?line+' '+x:x;if(w(j)*size>W){n++;line=x}else line=j}
  if(ok&&n<=max)return c;
 }
 return 's';
}
function ticket(t){
 const room=t.room&&(/^sala\b/i.test(t.room)?t.room:'Sala '+t.room);
 return `<button class="t" data-id="${esc(t.id)}" aria-label="Abrir ingresso de ${esc(t.title)}"><span class="p">${poster(t)}</span><span class="i"><span class="cine">${esc(t.cinema||'Cinema')}</span><b class="${tam(t.title)}">${esc(t.title)}</b><span class="l">${esc([date(t),t.time].filter(Boolean).join(' · '))}</span><span class="l duo"><span>${esc(room||t.seat)}</span>${room&&t.seat?`<span> · ${esc(t.seat)}</span>`:''}</span><span class="l star">${stars(t)}</span></span><span class="k"><span class="a">ADMIT ONE</span><span class="n">Nº ${num(t)}</span></span></button>`;
}
function draw(){
 const q=norm($('q').value.trim()), s=$('sort').value;
 $('tools').hidden=!rows.length;
 $('count').textContent=rows.length?(rows.length===1?'1 filme visto no cinema':rows.length+' filmes vistos no cinema'):'Sua coleção começa aqui.';
 $('cines').innerHTML=[...new Set(rows.map(t=>t.cinema).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
 if(!rows.length){$('out').innerHTML=`<div class="list"><button class="t blank"><span class="p"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4v32M4 20h32" stroke="#161618" stroke-width="3"/></svg></span><span class="i"><span class="cine">Em qual cinema?</span><b>Seu primeiro filme</b><span class="l">Toque para</span><span class="l">buscar</span></span><span class="k"><span class="a">ADMIT ONE</span><span class="n">Nº 0001</span></span></button></div>`;return}
 const L=rows.filter(t=>norm([t.title,t.cinema,t.year,t.film?.director,t.film?.original].join(' ')).includes(q));
 const az=(a,b)=>a.title.localeCompare(b.title,'pt-BR');
 L.sort(s==='az'?az:s==='top'?(a,b)=>(b.stars||0)-(a.stars||0)||key(b)-key(a):s==='old'?(a,b)=>(key(a)||1e9)-(key(b)||1e9)||az(a,b):(a,b)=>key(b)-key(a)||az(a,b));
 if(!L.length){$('out').innerHTML='<p>Nenhum ingresso com essa busca.</p>';return}
 if(s==='az'||s==='top'){$('out').innerHTML=`<div class="list" style="margin-top:18px">${L.map(ticket).join('')}</div>`;return}
 const G=new Map();for(const t of L){const y=t.year||'Sem data';G.has(y)||G.set(y,[]);G.get(y).push(t)}
 $('out').innerHTML=[...G].map(([y,a])=>`<h2>${esc(y)}<span>${a.length} ${a.length===1?'filme':'filmes'}</span></h2><div class="list">${a.map(ticket).join('')}</div>`).join('');
}
let tt;const toast=m=>{$('toast').textContent=m;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,3500)};

/* ---------- TMDB ---------- */
// aceita as duas chaves que o TMDB entrega: a curta (32 letras e números) e o token longo
const isShort=k=>/^[0-9a-f]{32}$/i.test(k), isLong=k=>/^[\w-]+\.[\w-]+\.[\w-]+$/.test(k);
async function api(path,args={},{signal,k=ls.get('chave')}={}){
 const u=new URL('https://api.themoviedb.org/3'+path);u.search=new URLSearchParams({language:'pt-BR',...args,...(isShort(k)?{api_key:k}:{})});
 const r=await fetch(u,{signal,headers:isShort(k)?{}:{Authorization:'Bearer '+k}});
 if(!r.ok)throw Object.assign(Error('tmdb'),{status:r.status});
 return r.json();
}
const why=e=>e?.status===401?'A chave do TMDB foi recusada. Confira em Ajustes.':e?.status===429?'Muitas buscas seguidas. Espere alguns segundos.':'Não consegui buscar. Confira a internet.';

let ctl=null,wait=0,found=new Map();
function setup(note=''){
 $('res').innerHTML=`<form class="box" id="kf"><h2>Ligar a busca de filmes</h2><p>Os pôsteres vêm do TMDB, um catálogo gratuito. Você cola a chave uma vez, e ela fica só neste aparelho.</p><ol><li>Entre em <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener">themoviedb.org/settings/api</a>.</li><li>Copie a chave da API ou o token de leitura. Qualquer um serve.</li><li>Cole aqui.</li></ol><input id="kv" type="password" autocomplete="off" aria-label="Chave do TMDB" placeholder="Chave do TMDB"><p id="ke" role="alert">${esc(note)}</p><button class="main" id="kb">Ligar busca</button></form><button class="hand" data-hand>Escrever o filme à mão</button>`;
 $('kf').onsubmit=async e=>{e.preventDefault();const k=$('kv').value.trim().replace(/^Bearer\s+/i,'');
  if(!isShort(k)&&!isLong(k)){$('ke').textContent='Isso não parece uma chave do TMDB. Copie de novo, inteira.';return}
  $('kb').disabled=true;$('ke').textContent='Conferindo…';
  try{await api('/configuration',{},{k});ls.set('chave',k);$('fq').focus();search()}
  catch(x){if($('ke')){$('ke').textContent=x.status===401?'O TMDB recusou essa chave. Copie de novo, inteira.':why(x);$('kb').disabled=false}}};
}
function results(list,head){
 found=new Map(list.map(m=>[String(m.id),m]));
 const have=new Set(rows.map(t=>t.tmdb).filter(Boolean));
 $('res').innerHTML=(head?`<h2>${head}</h2>`:'')+list.map(m=>{const y=(m.release_date||'').slice(0,4),o=m.original_title!==m.title?m.original_title:'';
  return `<button class="f" data-m="${esc(m.id)}"><span class="p">${okPath(m.poster_path)?`<img src="${tm(m.poster_path,'w154')}" crossorigin="anonymous" alt="" loading="lazy">`:NOPIC}</span><span><b>${esc(m.title)}</b><small>${esc([y,o].filter(Boolean).join(' · '))}</small>${have.has(m.id)?'<small class="ja">Já está na coleção</small>':''}</span></button>`}).join('')
  +'<button class="hand" data-hand>Não achei, escrever à mão</button>';
 $('res').scrollTop=0;
}
async function search(){
 ctl?.abort();if(!ls.get('chave')){if(!$('kf'))setup();return}
 const c=ctl=new AbortController(), q=$('fq').value.trim();
 try{
  if(!q){const d=await api('/movie/now_playing',{region:'BR'},{signal:c.signal});if(c===ctl)results(d.results,'Em cartaz');return}
  const m=q.match(/^(.+?)\s+\(?((?:19|20)\d\d)\)?$/); // "Duna 2021" filtra pelo ano
  const [a,b]=await Promise.all([api('/search/movie',{query:q},{signal:c.signal}),m?api('/search/movie',{query:m[1],year:m[2]},{signal:c.signal}):{results:[]}]);
  if(c!==ctl)return;
  const seen=new Set(),L=[...b.results,...a.results].filter(x=>!seen.has(x.id)&&seen.add(x.id));
  results(L,L.length?'':'Nenhum filme com esse nome.');
 }catch(e){if(e.name==='AbortError'||c!==ctl)return;if(e.status===401){setup('A chave guardada foi recusada pelo TMDB. Cole outra.');return}
  $('res').innerHTML=`<div class="box"><p role="alert">${why(e)}</p><button data-again>Tentar de novo</button></div><button class="hand" data-hand>Escrever o filme à mão</button>`}
}
function openFind(){$('fq').value='';$('res').innerHTML='';$('find').showModal();$('fq').focus();search()}
$('fq').oninput=()=>{clearTimeout(wait);wait=setTimeout(search,250)};
$('fq').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(wait);search();$('fq').blur()}};
$('fx').onclick=()=>$('find').close();
$('find').onclose=()=>{clearTimeout(wait);ctl?.abort();ctl=null};
$('res').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if('again' in b.dataset)return search();
 if('hand' in b.dataset){const title=$('fq').value.trim();$('find').close();return form({title})}
 const m=found.get(b.dataset.m);if(!m)return;
 $('find').close();
 form({tmdb:m.id,title:m.title,poster:okPath(m.poster_path)?m.poster_path:'',film:{year:(m.release_date||'').slice(0,4),original:m.original_title!==m.title?m.original_title:''}});
 details(draft);
};
// direção, gênero, duração e os outros pôsteres do filme
async function details(d){
 d.loading=true;info();
 try{
  const m=await api('/movie/'+d.tmdb,{append_to_response:'credits,images',include_image_language:'pt,en,null'});
  const h=Math.floor((m.runtime||0)/60),n=(m.runtime||0)%60;
  d.film={year:(m.release_date||'').slice(0,4),original:m.original_title!==m.title?m.original_title:'',director:(m.credits?.crew||[]).filter(c=>c.job==='Director').map(c=>c.name).join(', '),genre:(m.genres||[]).slice(0,2).map(g=>g.name).join(', '),runtime:m.runtime?[h&&h+'h',n&&n+'min'].filter(Boolean).join(' '):''};
  d.pics=[...new Set([m.poster_path,...(m.images?.posters||[]).map(p=>p.file_path)])].filter(okPath).slice(0,30);
 }catch(e){d.failed=why(e)}
 d.loading=false;if(d===draft){info();pics()}
}

/* ---------- formulário ---------- */
function info(){
 const d=draft,f=d.film||{};
 $('prev').innerHTML=poster(d);$('fn').textContent=d.tmdb?d.title:'';
 $('fi').textContent=[f.year,f.director,f.genre,f.runtime].filter(Boolean).join(' · ')+(d.loading?' · buscando detalhes…':d.failed?' '+d.failed:'');
 $('swap').textContent=d.photo||d.poster?'Trocar pôster':'Escolher pôster';
}
function pics(){
 const d=draft,L=d.pics||[];
 $('pics').innerHTML='<label for="file">Da galeria</label>'+L.map(p=>`<button type="button" data-p="${p}" aria-pressed="${!d.photo&&d.poster===p}" aria-label="Usar este pôster"><img src="${tm(p,'w154')}" crossorigin="anonymous" alt="" loading="lazy"></button>`).join('');
}
function fail(m){$('err').textContent=m||'';$('err').hidden=!m;if(m)$('err').scrollIntoView({block:'nearest'})}
function form(t){
 draft={...t};for(const k of F)$(k).value=t[k]??'';
 $('ft').textContent=t.id?'Editar ingresso':'Novo ingresso';$('tbox').hidden=!!t.tmdb;$('pics').hidden=true;$('file').value='';
 fail('');info();pics();$('edit').showModal();$('edit').scrollTop=0;
}
$('swap').onclick=()=>{$('pics').hidden=!$('pics').hidden;if(!$('pics').hidden&&draft.tmdb&&!draft.pics&&!draft.loading)details(draft)};
$('pics').onclick=e=>{const b=e.target.closest('[data-p]');if(!b)return;draft.poster=b.dataset.p;draft.photo=null;info();for(const x of $('pics').querySelectorAll('[data-p]'))x.setAttribute('aria-pressed',x===b)};
$('file').onchange=async()=>{
 const f=$('file').files[0],d=draft;if(!f)return;fail('');const u=URL.createObjectURL(f);
 try{const im=new Image();im.src=u;await im.decode();
  const k=Math.min(1,1100/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*k));cv.height=Math.max(1,Math.round(im.naturalHeight*k));
  const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.drawImage(im,0,0,cv.width,cv.height);
  const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.86));if(!b)throw 0;
  d.photo=b;if(d===draft){info();pics()}
 }catch{fail('Não consegui abrir essa imagem. Tente uma captura de tela do pôster.')}
 URL.revokeObjectURL(u);$('file').value='';
};
$('today').onclick=()=>{const n=new Date();$('day').value=n.getDate();$('month').value=n.getMonth()+1;$('year').value=n.getFullYear()};
$('f').onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const v=Object.fromEntries(F.map(k=>[k,$(k).value.trim()])),y=+v.year,m=+v.month,d=+v.day;
 if(!v.title){fail('Escreva o nome do filme.');$('title').focus();return}
 if(v.year&&!(/^\d{4}$/.test(v.year)&&y>=1895&&y<=new Date().getFullYear()+1))return fail('Confira o ano: use quatro números, como 2019.');
 if(v.day&&!v.month)return fail('Escolha também o mês, ou deixe o dia vazio.');
 if(v.month&&!v.year)return fail('Escreva também o ano, ou deixe o mês vazio.');
 if(v.day&&!(/^\d{1,2}$/.test(v.day)&&d>=1&&d<=new Date(y,m,0).getDate()))return fail('Esse dia não existe nesse mês.');
 if(d)v.day=String(d);
 busy=true;$('save').disabled=true;const t=draft,isNew=!t.id;
 try{
  await tx('readwrite',s=>s.put({...v,id:t.id||(crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),tmdb:t.tmdb||0,film:t.film||null,poster:t.poster||'',photo:t.photo||null,created:t.created||Date.now()}));
  $('edit').close();await load();toast(isNew?'Ingresso guardado':'Ingresso atualizado');navigator.storage?.persist?.().catch(()=>{});
 }catch(x){fail(x?.name==='QuotaExceededError'?'O aparelho está sem espaço para guardar.':'Não deu para guardar. Tente de novo.')}
 busy=false;$('save').disabled=false;
};
$('cancel').onclick=()=>$('edit').close();

/* ---------- ingresso aberto ---------- */
function open(id){
 const t=rows.find(r=>r.id===id);if(!t)return;cur=t;const f=t.film||{};
 const d=(k,v,w)=>v?`<div class="${w?'w':''}"><dt>${k}</dt><dd>${esc(v)}</dd></div>`:'';
 $('big').innerHTML=`<div class="big"><div class="p">${poster(t,'w780')}</div><div class="bi"><h3>${esc(t.title)}</h3><dl>${d('Cinema',t.cinema,1)}${d('Data',date(t))}${d('Sessão',t.time)}${d('Sala',t.room)}${d('Poltrona',t.seat)}${d('Nota',stars(t))}${d('Ingresso','Nº '+num(t))}${d('Direção',f.director,1)}${d('Título original',f.original,1)}${d('Lançamento',f.year)}${d('Duração',f.runtime)}${d('Gênero',f.genre,1)}${d('Lembrança',t.note,1)}</dl><div class="bar"></div></div></div>`;
 $('acts').hidden=false;$('ask').hidden=true;$('view').showModal();$('view').scrollTop=0;
}
$('out').onclick=e=>{const b=e.target.closest('.t');if(b)b.dataset.id?open(b.dataset.id):openFind()};
$('add').onclick=openFind;
$('vclose').onclick=()=>$('view').close();
$('view').onclick=e=>{if(e.target===$('view'))$('view').close()};
$('vedit').onclick=()=>{$('view').close();form(cur)};
$('vdel').onclick=()=>{$('acts').hidden=true;$('ask').hidden=false;$('no').focus()};
$('no').onclick=()=>{$('acts').hidden=false;$('ask').hidden=true};
$('yes').onclick=async()=>{try{await tx('readwrite',s=>s.delete(cur.id));await load();toast('Ingresso excluído')}catch{toast('Não deu para excluir. Tente de novo.')}$('view').close()};
$('q').oninput=draw;$('sort').onchange=()=>{ls.set('ordem',$('sort').value);draw()};
if(['new','old','az','top'].includes(ls.get('ordem')))$('sort').value=ls.get('ordem');

/* ---------- ajustes e cópia de segurança ---------- */
$('gear').onclick=()=>{$('kst').textContent=ls.get('chave')?'Ligada. A chave está guardada neste aparelho.':'Desligada. Falta a chave do TMDB.';$('kch').textContent=ls.get('chave')?'Trocar chave':'Colocar chave';$('conf').showModal()};
$('cx').onclick=()=>$('conf').close();
$('kch').onclick=()=>{$('conf').close();$('fq').value='';$('find').showModal();setup()};
const toData=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b)});
function fromData(s){const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(s||'');if(!m)return null;return new Blob([Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0))],{type:'image/'+m[1]})}
$('exp').onclick=async()=>{
 try{
  const L=await Promise.all(rows.map(async t=>({...t,photo:t.photo?await toData(t.photo):null}))), n=new Date();
  const name=`ingressos-${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}.json`;
  const f=new File([JSON.stringify({app:'meus-ingressos',v:1,ingressos:L})],name,{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
 }catch{toast('Não deu para salvar a cópia.')}
};
$('imp').onclick=()=>$('impf').click();
$('impf').onchange=async()=>{
 const f=$('impf').files[0];$('impf').value='';if(!f)return;
 try{
  const j=JSON.parse(await f.text());if(j.app!=='meus-ingressos'||!Array.isArray(j.ingressos))throw 0;
  const L=j.ingressos.filter(t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&t.title).map(t=>{
   const r=Object.fromEntries(F.map(k=>[k,String(t[k]??'').slice(0,400)])),g=t.film&&typeof t.film==='object'?t.film:null;
   r.stars=/^([1-5]|[0-4]\.5)$/.test(r.stars)?r.stars:'';r.month=/^([1-9]|1[0-2])$/.test(r.month)?r.month:'';
   return {...r,id:t.id.slice(0,80),tmdb:Number.isInteger(t.tmdb)?t.tmdb:0,film:g&&Object.fromEntries(['year','original','director','genre','runtime'].map(k=>[k,String(g[k]??'').slice(0,300)])),poster:okPath(t.poster)?t.poster:'',photo:fromData(t.photo),created:+t.created||Date.now()}});
  await tx('readwrite',s=>{for(const t of L)s.put(t)});await load();$('conf').close();toast(L.length===1?'1 ingresso trazido':L.length+' ingressos trazidos');
 }catch{toast('Esse arquivo não é uma cópia dos seus ingressos.')}
};

/* ---------- instalação ---------- */
const naTela=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
let convite=null;
$('inst').hidden=naTela();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();convite=e;$('inst').hidden=naTela()});
addEventListener('appinstalled',()=>{convite=null;$('inst').hidden=true;$('how').close();toast('App instalado')});
$('inst').onclick=async()=>{
 if(convite){const e=convite;convite=null;e.prompt();await e.userChoice.catch(()=>{});return}
 $('steps').innerHTML=(ios?['Abra esta página no Safari.','Toque no botão Compartilhar.','Escolha Adicionar à Tela de Início e confirme.']:['Abra esta página no Chrome.','Toque nos três pontinhos, no alto da tela.','Escolha Instalar app ou Adicionar à tela inicial.']).map(x=>`<li>${x}</li>`).join('');
 // no iPhone, o ícone guarda os dados separados do Safari
 $('move').hidden=!(ios&&rows.length);$('how').showModal();
};
$('hx').onclick=()=>$('how').close();$('mexp').onclick=()=>$('exp').click();

document.fonts?.load('100px Anton').then(draw).catch(()=>{}); // refaz as medidas quando a letra chega
load().catch(()=>{$('msg').textContent='Este navegador não deixou abrir a coleção. Se estiver em aba anônima, abra em uma aba normal.';$('msg').hidden=false;$('add').disabled=true});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
