(()=>{const K='noor_haptic',V={light:15,medium:35,strong:70,off:0},N={light:'خفيف',medium:'متوسط',strong:'قوي',off:'إيقاف'};
const get=()=>{try{return localStorage.getItem(K)||'light'}catch(e){return'light'}};
function buzz(){const l=get();if(!V[l])return;const H=window.Capacitor?.Plugins?.Haptics;
if(H)H.impact({style:{light:'LIGHT',medium:'MEDIUM',strong:'HEAVY'}[l]}).catch(()=>{});else navigator.vibrate?.(V[l])}
document.addEventListener('click',e=>{if(e.target.closest('button,a,[onclick],[role=button],select,input,summary'))buzz()},true);
const box=(css)=>{const d=document.createElement('div');d.style.cssText='position:fixed;z-index:100000;background:#0d241c;color:#f5d98b;border:1px solid #d4af37;border-radius:12px;padding:10px;text-align:center;direction:rtl;'+css;return d};
const btn=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.style.cssText='margin:4px;padding:6px 12px;border:1px solid #d4af37;border-radius:8px';b.onclick=f;return b};
window.noorHaptics=()=>{const d=box('top:30%;left:8%;right:8%');d.append('📳 الاهتزاز — الحالي: '+N[get()],document.createElement('br'));
for(const k in N)d.append(btn(N[k],()=>{try{localStorage.setItem(K,k)}catch(e){}buzz();d.remove()}));document.body.append(d)};
let bar,cur,t;const hide=a=>{if(a&&a!==cur)return;clearTimeout(t);bar?.remove();bar=null};
function show(a){hide();cur=a;bar=box('top:env(safe-area-inset-top,0px);left:8px;right:8px');const s=document.createElement('span');s.textContent='⏳ جارٍ تحميل الصوت… ';
bar.append(s,btn('إلغاء',()=>{a.pause();hide()}),Object.assign(document.createElement('progress'),{style:'display:block;width:100%;height:4px'}));document.body.append(bar);
t=setTimeout(()=>{s.textContent='الاتصال بطيء ';bar.insertBefore(btn('إعادة المحاولة',()=>{a.load();a.play().catch(()=>{})}),s.nextSibling)},15000)}
const P=HTMLMediaElement.prototype,play=P.play,seen=new WeakSet();
P.play=function(){const a=this;if(!seen.has(a)){seen.add(a);['playing','pause','error','ended','emptied'].forEach(n=>a.addEventListener(n,()=>hide(a)));
a.addEventListener('waiting',()=>show(a))}if(a.readyState<3)show(a);const r=play.call(a);r?.catch(()=>hide(a));return r};
const M=window.MediaMetadata;if(M)window.MediaMetadata=function(o={}){const m=/^سورة رقم (\d+)(.*)$/.exec(o.title||'');
if(m){const op=[...document.querySelectorAll('select option')].find(x=>x.value===m[1]&&/[.]/.test(x.textContent));if(op)o={...o,title:'سورة '+op.textContent.split('. ').pop()+m[2]}}
return new M({artwork:[{src:'icon-512x512.png',sizes:'512x512',type:'image/png'}],...o})};
const c=document.createElement('style');c.textContent='#quran-sticky-bar{box-sizing:border-box;max-width:calc(100% - 16px);overflow:hidden;background:#0b0f0d!important}#quran-sticky-bar *{min-width:0;text-overflow:ellipsis}';document.head.append(c)})();
(()=>{const pool=new Map();window.noorPrefetch=urls=>{for(const[u,a]of pool)if(!urls.includes(u)){a.removeAttribute('src');a.load();pool.delete(u)}
for(const u of urls)if(!pool.has(u)){const a=new Audio();a.preload='auto';a.src=u;pool.set(u,a)}};
const c=document.createElement('style');c.textContent='.nv-player{box-sizing:border-box!important;position:relative!important;inset:auto!important;transform:none!important;width:100%!important;max-width:100%!important;margin-inline:0!important;border-radius:14px;overflow:hidden}';document.head.append(c)})();
