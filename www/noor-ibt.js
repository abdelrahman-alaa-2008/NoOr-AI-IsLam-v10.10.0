/* مكتبة الابتهالات: تحميل أوفلاين، تبويبات، إخفاء من لا تسجيلات له */
(function(){
const api=window.__noorIbt, list=document.getElementById('ibtihalat-list'), grid=document.getElementById('mubtahilin-grid');
if(!api||!list||!grid)return;
const st=api.state;
const db=new Promise((ok,no)=>{const r=indexedDB.open('noor-ibt',1);r.onupgradeneeded=()=>r.result.createObjectStore('mp3');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const idb=async(mode,fn)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('mp3',mode),q=fn(t.objectStore('mp3'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})};
const key=t=>[t.sheikhId||'',t.identifier,t.file||''].join('|');
const saved=new Set();

/* نسخة خارج التطبيق: تنزيلات الهاتف أو الكمبيوتر */
async function exportFile(t,blob){
  const name=(t.title||'ابتهال').replace(/[\\/:*?"<>|]+/g,' ').trim().slice(0,90)+'.mp3';
  const A=window.AndroidNative;
  if(A&&A.beginSave){
    const id=A.beginSave(name,'audio/mpeg');
    if(id<0)return false;
    let ok=true;
    try{
      for(let p=0;ok&&p<blob.size;p+=262144){
        const url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(blob.slice(p,p+262144))});
        ok=A.appendSave(id,url.slice(url.indexOf(',')+1));
      }
    }catch(e){ok=false}
    return A.endSave(id,ok);
  }
  if(window.Capacitor?.getPlatform?.()==='ios'){
    const file=new File([blob],name,{type:'audio/mpeg'});
    if(!navigator.canShare?.({files:[file]}))return false;
    try{await navigator.share({files:[file]});return true}catch(e){return false}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  return true;
}

async function download(t,btn){
  const k=key(t);btn.disabled=true;
  try{
    const old=saved.has(k)&&await idb('readonly',s=>s.get(k));
    if(old){btn.textContent=await exportFile(t,old.blob)?'✓ محفوظ':'محفوظ داخل التطبيق فقط';btn.disabled=false;return}
    let file=t.file;
    if(!file){
      const m=await(await fetch('https://archive.org/metadata/'+encodeURIComponent(t.identifier))).json();
      const f=(m.files||[]).filter(f=>/\.mp3$/i.test(f.name)&&!/sample/i.test(f.name)&&(typeof noorIbtFileOk!=='function'||noorIbtFileOk(f.name,f.title,f.album))).sort((a,b)=>a.size-b.size)[0];
      if(!f)throw new Error('no mp3');file=f.name;
    }
    const r=await fetch('https://archive.org/download/'+encodeURIComponent(t.identifier)+'/'+encodeURIComponent(file).replace(/%2F/g,'/'));
    if(!r.ok)throw new Error(r.status);
    const total=+r.headers.get('Content-Length'),rd=r.body.getReader(),parts=[];let n=0;
    for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;btn.textContent=total?Math.round(n*100/total)+'%':(n/1048576).toFixed(1)+' MB'}
    if(total&&n<total)throw new Error('incomplete');
    const blob=new Blob(parts,{type:'audio/mpeg'});
    await idb('readwrite',s=>s.put({track:t,blob},k));
    saved.add(k);btn.textContent=await exportFile(t,blob)?'✓ محفوظ':'محفوظ داخل التطبيق فقط';
  }catch(e){console.warn('ibt download',e);btn.disabled=false;btn.textContent='فشل — أعد المحاولة'}
}

const online=window.playIbtihalTrack;
let url;
window.playIbtihalTrack=async function(i){
  const t=st.currentIbtihalTracks[i];
  if(t&&saved.has(key(t))&&(!t.sheikhId||!st.selectedMubtahilId||t.sheikhId===st.selectedMubtahilId)){
    const rec=await idb('readonly',s=>s.get(key(t))),a=document.getElementById('ibtihal-audio');
    st.currentIbtihalIndex=i;st.ibtTok=(st.ibtTok||0)+1;
    if(url)URL.revokeObjectURL(url);
    a.src=url=URL.createObjectURL(rec.blob);
    document.getElementById('ibtihal-now-playing').textContent=t.title;
    return a.play().catch(()=>{});
  }
  return online.apply(this,arguments);
};

/* زر «تنزيل الابتهال MP3»: يحفظ داخل التطبيق للتشغيل أوفلاين */
window.downloadCurrentIbtihal=function(){
  const t=st.currentIbtihalTracks[st.currentIbtihalIndex],b=document.querySelector('[onclick="downloadCurrentIbtihal()"]');
  if(!t||!b)return;
  const html=b.innerHTML;
  download(t,b).then(()=>{decorateSaved(t);setTimeout(()=>{b.innerHTML=html;b.disabled=false},2500)});
};
function decorateSaved(t){
  const i=st.currentIbtihalTracks.indexOf(t),x=saved.has(key(t))&&list.children[i]?.querySelector('.noor-dl');
  if(x){x.textContent='✓ محفوظ';x.disabled=true}
}

const TABS={'الكل':/./,'ابتهالات':/ابتهال|مناجا|ibtih|ebteh/i,'تواشيح':/تواشيح|توشيح|موشح|tawash/i,'أناشيد':/[أا]ناشيد|[أا]نشود|[إا]نشاد|nasheed|nshad/i,'رمضان':/رمضان|ramad/i};
let tab='الكل';
const bar=document.createElement('div');bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:8px 0';
for(const name in TABS){const b=document.createElement('button');b.type='button';b.textContent=name;b.className='px-3 py-1 rounded-lg text-xs font-bold border border-brand-gold';b.onclick=()=>{tab=name;decorate()};bar.appendChild(b)}
list.before(bar);

function decorate(){
  [...bar.children].forEach(b=>b.style.opacity=b.textContent===tab?1:.55);
  [...list.children].forEach((row,i)=>{
    const t=st.currentIbtihalTracks[i];if(!t)return;
    row.style.display=TABS[tab].test(t.title)?'':'none';
    if(row.querySelector('.noor-dl'))return;
    const b=document.createElement('button');b.type='button';
    b.className='noor-dl px-2 py-1 rounded-lg text-xs font-bold bg-brand-gold text-brand-950';
    b.textContent=saved.has(key(t))?'✓ محفوظ':'تحميل MP3';b.disabled=saved.has(key(t));
    b.onclick=e=>{e.stopPropagation();download(t,b)};
    row.appendChild(b);
  });
}
new MutationObserver(decorate).observe(list,{childList:true});

/* دون إنترنت: المحفوظ لهذا الشيخ يظهر في قائمته */
const open=window.openMubtahil;
window.openMubtahil=async function(id){
  await open.apply(this,arguments);
  const keys=(await idb('readonly',s=>s.getAllKeys())).filter(k=>k.startsWith(id+'|'));
  const extra=[];
  for(const k of keys){if(!st.currentIbtihalTracks.some(t=>key(t)===k)){const tr=(await idb('readonly',s=>s.get(k))).track;if(!window.noorIbtAllowed||window.noorIbtAllowed(tr))extra.push(tr)}}
  if(st.selectedMubtahilId!==id||!extra.length)return;
  st.currentIbtihalTracks=extra.concat(st.currentIbtihalTracks);
  if(typeof renderIbtihalatList==='function')renderIbtihalatList();
};

/* الإخفاء فقط عند رد ناجح فارغ من الأرشيف، لا عند انقطاع الشبكة. يُعاد الفحص بعد أسبوع */
const EK='noor_ibt_empty';let empty={};
try{empty=JSON.parse(localStorage.getItem(EK))||{}}catch(e){}
const hidden=id=>empty[id]&&Date.now()-empty[id]<6048e5;
function prune(){[...grid.children].forEach(c=>{const m=/openMubtahil\('([^']+)'/.exec(c.getAttribute('onclick')||'');if(m)c.style.display=hidden(m[1])?'none':''})}
new MutationObserver(prune).observe(grid,{childList:true});
async function scan(){
  for(const m of api.db){
    if(!navigator.onLine)return;
    if(hidden(m.id))continue;
    try{
      const all=await api.fetchAll(m);
      if(all.length){api.save(m.id,all);delete empty[m.id]}
      else if((await api.fetch(m.searchQuery,m,1)).length)delete empty[m.id];
      else empty[m.id]=Date.now();
      localStorage.setItem(EK,JSON.stringify(empty));prune();
    }catch(e){}
  }
}
idb('readonly',s=>s.getAllKeys()).then(k=>k.forEach(x=>saved.add(x))).catch(()=>{});
prune();setTimeout(scan,5000);
/* بحث في أسماء الابتهالات: أي كلمة من أول الاسم أو وسطه أو آخره، ويعمل دون إنترنت */
const norm=x=>String(x||'').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[_\-.()\[\]،,]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
const first=document.getElementById('ibt-view-mubtahilin');
const box=document.createElement('div');box.style.cssText='margin-bottom:16px';
box.innerHTML='<input type="search" id="ibt-title-search" placeholder="🔎 ابحث عن ابتهال بأي جزء من اسمه" aria-label="بحث في الابتهالات" class="w-full p-3 rounded-xl border-2 border-brand-gold bg-slate-800 text-white font-bold"><div id="ibt-title-results" style="display:grid;gap:6px;max-height:50vh;overflow:auto;margin-top:6px"></div>';
first.before(box);
const inp=box.querySelector('input'),out=box.querySelector('#ibt-title-results');
function allTracks(){const seen=new Set(),o=[];api.db.forEach(m=>{let full=[];try{full=JSON.parse(localStorage.getItem('noor_ibt_full:'+m.id))||[]}catch(e){}
  full.concat((window.NOOR_IBT_CATALOG||{})[m.id]||[]).forEach(t=>{const k=key(t);if(t.sheikhId===m.id&&!seen.has(k)&&(!window.noorIbtAllowed||window.noorIbtAllowed(t))){seen.add(k);o.push([t,m])}})});return o}
function search(){out.textContent='';const q=norm(inp.value);if(q.length<2)return;
  const words=q.split(' '),tight=q.replace(/ /g,'');
  const hits=allTracks().filter(([t])=>{const n=norm(t.title);return words.every(w=>n.includes(w))||n.replace(/ /g,'').includes(tight)});
  const head=document.createElement('div');head.className='text-sm font-bold text-brand-gold';
  head.textContent=hits.length?'النتائج: '+hits.length+(hits.length>60?' (أول 60، اكتب كلمة أخرى للتضييق)':''):'لا يوجد ابتهال بهذا الاسم. جرّب كلمة أخرى أو زر البحث في الإنترنت.';out.appendChild(head);
  hits.slice(0,60).forEach(([t,m])=>{const b=document.createElement('button');b.type='button';b.className='text-right p-3 rounded-xl border border-brand-gold bg-slate-800 text-white font-bold text-sm';
    b.textContent='▶ '+t.title+' — '+m.name;b.onclick=()=>{out.textContent='';inp.value='';api.play(Object.assign({},t),m)};out.appendChild(b)})}
let wait;inp.addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(search,200)});
/* زر البحث في الإنترنت، وقائمة المحمّل للتشغيل دون إنترنت */
const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:6px';
const mk=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.className='px-4 py-2 rounded-lg font-bold bg-brand-900 text-brand-amber border border-brand-gold';b.style.flex='1';b.onclick=fn;row.appendChild(b)};
mk('🌐 ابحث في الإنترنت',()=>{const q=inp.value.trim();if(q.length<2){inp.focus();return}out.textContent='';window.noorIbtSearch()});
mk('▶ ابحث في يوتيوب',()=>{const q=inp.value.trim();if(q.length<2){inp.focus();return}
  window.open('https://www.youtube.com/results?search_query='+encodeURIComponent((/ابتهال|تواشيح|توشيح/.test(q)?'':'ابتهال ')+q),'_blank','noopener,noreferrer')});
mk('⬇ المحمّل (بدون نت)',async()=>{out.textContent='';const keys=await idb('readonly',s=>s.getAllKeys());
  if(!keys.length){out.textContent='لم تحمّل أي ابتهال بعد.';return}
  for(const k of keys){const t=(await idb('readonly',s=>s.get(k))).track;saved.add(k);const b=document.createElement('button');b.type='button';
    b.className='text-right p-3 rounded-xl border border-brand-gold bg-slate-800 text-white font-bold text-sm';b.textContent='▶ '+t.title;
    b.onclick=()=>{out.textContent='';api.play(Object.assign({},t),api.db.find(m=>m.id===t.sheikhId))};out.appendChild(b)}});
inp.after(row);
inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();row.firstChild.click()}});
})();
