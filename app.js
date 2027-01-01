const DEFAULT_LOGO_SVG=`data:image/svg+xml;utf8,`+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 260"><path d="M120 8 L220 45 L220 135 C220 198 172 238 120 254 C68 238 20 198 20 135 L20 45 Z" fill="#0a308f" stroke="#ff5e00" stroke-width="5"/><g fill="#ff5e00"><polygon points="120,24 128,64 112,64"/><polygon points="155,34 146,72 134,66"/><polygon points="186,55 162,84 152,75"/><polygon points="205,86 172,102 167,90"/><polygon points="85,34 94,72 106,66"/><polygon points="54,55 78,84 88,75"/><polygon points="35,86 68,102 73,90"/></g><circle cx="120" cy="122" r="56" fill="#fff" stroke="#111827" stroke-width="4"/><polygon points="120,104 136,116 130,135 110,135 104,116" fill="#111827"/><polygon points="120,66 135,76 128,90 112,90 105,76" fill="#111827"/><polygon points="168,105 174,122 158,132 150,115" fill="#111827"/><polygon points="72,105 66,122 82,132 90,115" fill="#111827"/><polygon points="145,168 160,154 144,145 133,160" fill="#111827"/><polygon points="95,168 80,154 96,145 107,160" fill="#111827"/><path d="M10 176 L230 176 L218 197 L230 218 L10 218 L22 197 Z" fill="#ff5e00" stroke="#062166" stroke-width="3"/><text x="120" y="194" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="14" fill="#111827">ESCUELITA</text><text x="120" y="211" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="15" fill="#111827">QUIERO FÚTBOL</text></svg>`);
const MONTHS=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const SHORT_M=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const STORAGE_KEY='quiero_futbol_app_v1', SYNC_CFG_KEY='quiero_futbol_sync_cfg_v1';
let state={updatedAt:0,config:{schoolName:'Quiero Fútbol',defaultFee:1500,fieldHourCost:1600,distributorPhone:'',logoDataUrl:null,groups:['Grupo 1 (Menores)','Grupo 2 (Mayores)']},students:[],payments:{},fieldLogs:[],fieldPaid:{},coachLogs:[],gearOrders:[],parentNotices:[]};
let syncMeta={url:'',pin:'quiero2026',lastSyncedAt:0,dirty:false}, paymentView='monthly', deferredInstallPrompt=null, toastTimer=null, parentApiUrl='', cachedLogoPng=null, lastAutoSync=0;
let leTool='brush', leColor='#0a308f', leDrawing=false, leLast=null, leUndoStack=[], leInit=false;

function showToast(m){const e=document.getElementById('toast');e.textContent=m;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),3200)}
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;if(!localStorage.getItem('qf_hide_install')&&!parentApiUrl)document.getElementById('installBanner').classList.add('show')});
function checkIosInstallBanner(){const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),st=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;if(ios&&!st&&!localStorage.getItem('qf_hide_install')&&!parentApiUrl){document.getElementById('installBannerText').textContent='En iPad tocá "Instalar" para agregarla al inicio.';document.getElementById('installBanner').classList.add('show')}}
async function triggerInstall(){if(deferredInstallPrompt){deferredInstallPrompt.prompt();const{outcome}=await deferredInstallPrompt.userChoice;if(outcome==='accepted')document.getElementById('installBanner').classList.remove('show');deferredInstallPrompt=null}else openModal('iosHelpModal')}
function dismissInstallBanner(){localStorage.setItem('qf_hide_install','1');document.getElementById('installBanner').classList.remove('show')}
function downloadPwaIcons(){const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{[{size:192,filename:'icon-192.png'},{size:512,filename:'icon-512.png'},{size:180,filename:'apple-touch-icon.png'}].forEach((t,i)=>setTimeout(()=>{const c=document.createElement('canvas');c.width=t.size;c.height=t.size;const x=c.getContext('2d');x.fillStyle='#0a308f';x.fillRect(0,0,t.size,t.size);const p=Math.round(t.size*.12),a=t.size-p*2,r=Math.min(a/img.width,a/img.height),w=img.width*r,h=img.height*r;x.drawImage(img,(t.size-w)/2,(t.size-h)/2,w,h);const l=document.createElement('a');l.href=c.toDataURL('image/png');l.download=t.filename;l.click()},i*350));showToast('Descargando íconos PNG...')};img.src=state.config.logoDataUrl||'./icon-192.png'}
function cacheLogoForPdf(src){const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{try{const c=document.createElement('canvas');c.width=160;c.height=160;const x=c.getContext('2d'),r=Math.min(160/img.width,160/img.height),w=img.width*r,h=img.height*r;x.drawImage(img,(160-w)/2,(160-h)/2,w,h);cachedLogoPng=c.toDataURL('image/png')}catch(e){}};img.onerror=()=>{if(src!==DEFAULT_LOGO_SVG)cacheLogoForPdf(DEFAULT_LOGO_SVG)};img.src=src}

function openLogoEditor(){
  const cv=document.getElementById('leCanvas'),ctx=cv.getContext('2d');leUndoStack=[];initLogoEditorEvents();setLeTool('brush');setLeColor(leColor);ctx.clearRect(0,0,cv.width,cv.height);openModal('logoEditorModal');
  const drawImg=src=>{const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{ctx.clearRect(0,0,cv.width,cv.height);const pad=8,area=cv.width-pad*2,r=Math.min(area/img.width,area/img.height),w=img.width*r,h=img.height*r;ctx.drawImage(img,(cv.width-w)/2,(cv.height-h)/2,w,h)};img.onerror=()=>{if(src!==DEFAULT_LOGO_SVG)drawImg(DEFAULT_LOGO_SVG)};img.src=src};
  drawImg(state.config.logoDataUrl||'./icon-192.png');
}
function initLogoEditorEvents(){
  if(leInit)return;leInit=true;const cv=document.getElementById('leCanvas');
  const coords=e=>{const r=cv.getBoundingClientRect();return{x:Math.max(0,Math.min(cv.width-1,Math.floor((e.clientX-r.left)*(cv.width/r.width)))),y:Math.max(0,Math.min(cv.height-1,Math.floor((e.clientY-r.top)*(cv.height/r.height))))}};
  cv.addEventListener('pointerdown',e=>{e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(err){}lePushUndo();const pt=coords(e);if(leTool==='fill'){leFloodFill([[pt.x,pt.y]],hexToRgba(leColor));return}leDrawing=true;leLast=pt;leDrawLine(pt.x,pt.y,pt.x,pt.y)});
  cv.addEventListener('pointermove',e=>{if(!leDrawing)return;e.preventDefault();const pt=coords(e);leDrawLine(leLast.x,leLast.y,pt.x,pt.y);leLast=pt});
  const stop=()=>{leDrawing=false;leLast=null};cv.addEventListener('pointerup',stop);cv.addEventListener('pointercancel',stop);
}
function lePushUndo(){const cv=document.getElementById('leCanvas');leUndoStack.push(cv.getContext('2d').getImageData(0,0,cv.width,cv.height));if(leUndoStack.length>12)leUndoStack.shift()}
function leUndo(){if(!leUndoStack.length)return showToast('Nada para deshacer.');document.getElementById('leCanvas').getContext('2d').putImageData(leUndoStack.pop(),0,0)}
function setLeTool(t){leTool=t;document.querySelectorAll('#leToolBtns button[data-tool]').forEach(b=>b.className=b.dataset.tool===t?'btn btn-sm btn-primary':'btn btn-sm btn-outline')}
function setLeColor(c,btn){leColor=c;document.getElementById('leColorPicker').value=c;document.querySelectorAll('.swatch').forEach(s=>s.classList.toggle('active',s===btn||s.dataset.c===c.toLowerCase()))}
function hexToRgba(h){const n=parseInt(h.replace('#',''),16);return[(n>>16)&255,(n>>8)&255,n&255,255]}
function leDrawLine(x0,y0,x1,y1){const ctx=document.getElementById('leCanvas').getContext('2d'),sz=Number(document.getElementById('leSize').value||14);ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=sz;if(leTool==='erase'){ctx.globalCompositeOperation='destination-out';ctx.strokeStyle='rgba(0,0,0,1)'}else{ctx.globalCompositeOperation='source-over';ctx.strokeStyle=leColor}ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1===x0&&y1===y0?x0+.1:x1,y1);ctx.stroke();ctx.restore()}
function leFloodFill(seeds,fillRgba){
  const cv=document.getElementById('leCanvas'),ctx=cv.getContext('2d'),w=cv.width,h=cv.height,img=ctx.getImageData(0,0,w,h),d=img.data,tol=Number(document.getElementById('leTol').value||45),vis=new Uint8Array(w*h),q=new Int32Array(w*h);let head=0,tail=0;
  const s0=seeds[0],i0=(s0[1]*w+s0[0])*4,sr=d[i0],sg=d[i0+1],sb=d[i0+2],sa=d[i0+3],isTrans=sa<30;if(isTrans&&fillRgba[3]===0)return;
  const match=idx=>{const o=idx*4,a=d[o+3];if(isTrans)return a<30;if(a<30)return false;return Math.max(Math.abs(d[o]-sr),Math.abs(d[o+1]-sg),Math.abs(d[o+2]-sb))<=tol};
  seeds.forEach(([sx,sy])=>{const idx=sy*w+sx;if(!vis[idx]&&match(idx)){vis[idx]=1;q[tail++]=idx}});
  while(head<tail){const cur=q[head++],o=cur*4;d[o]=fillRgba[0];d[o+1]=fillRgba[1];d[o+2]=fillRgba[2];d[o+3]=fillRgba[3];const cx=cur%w,cy=(cur-cx)/w;if(cx>0&&!vis[cur-1]&&match(cur-1)){vis[cur-1]=1;q[tail++]=cur-1}if(cx<w-1&&!vis[cur+1]&&match(cur+1)){vis[cur+1]=1;q[tail++]=cur+1}if(cy>0&&!vis[cur-w]&&match(cur-w)){vis[cur-w]=1;q[tail++]=cur-w}if(cy<h-1&&!vis[cur+w]&&match(cur+w)){vis[cur+w]=1;q[tail++]=cur+w}}
  ctx.putImageData(img,0,0);
}
function leAutoRemoveBg(){
  const cv=document.getElementById('leCanvas'),ctx=cv.getContext('2d'),w=cv.width,h=cv.height,d=ctx.getImageData(0,0,w,h).data,tol=Number(document.getElementById('leTol').value||45);
  let ref=null;for(const[cx,cy]of[[0,0],[w-1,0],[0,h-1],[w-1,h-1]]){const o=(cy*w+cx)*4;if(d[o+3]>=30){ref=[d[o],d[o+1],d[o+2]];break}}
  if(!ref)return showToast('El fondo ya es transparente.');
  lePushUndo();const seeds=[];for(let x=0;x<w;x++)seeds.push([x,0],[x,h-1]);for(let y=1;y<h-1;y++)seeds.push([0,y],[w-1,y]);
  const valid=seeds.filter(([x,y])=>{const o=(y*w+x)*4;return d[o+3]>=30&&Math.max(Math.abs(d[o]-ref[0]),Math.abs(d[o+1]-ref[1]),Math.abs(d[o+2]-ref[2]))<=tol});
  if(valid.length)leFloodFill(valid,[0,0,0,0]);showToast('🪄 Fondo quitado.');
}
function leFillBehind(){lePushUndo();const cv=document.getElementById('leCanvas'),t=document.createElement('canvas');t.width=cv.width;t.height=cv.height;const tx=t.getContext('2d');tx.fillStyle=leColor;tx.fillRect(0,0,t.width,t.height);tx.drawImage(cv,0,0);const ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(t,0,0);showToast('🎨 Fondo pintado.')}
function saveLogoEditor(){state.config.logoDataUrl=document.getElementById('leCanvas').toDataURL('image/png');saveState();applyBranding();closeModal('logoEditorModal');showToast('✅ Escudo guardado.')}

async function initParentMode(apiUrl){
  parentApiUrl=apiUrl;document.getElementById('appHeader').style.display='none';document.getElementById('appMain').style.display='none';document.getElementById('parentRegisterView').style.display='block';
  const ld=document.getElementById('prLoading'),ct=document.getElementById('prContent'),pl=document.getElementById('prLogo'),sn=document.getElementById('prSchoolName');
  const finish=(name,logoSrc)=>{if(name)sn.textContent=name;pl.onerror=()=>{pl.onerror=null;pl.src=DEFAULT_LOGO_SVG};pl.src=logoSrc||'./icon-192.png';if(ld)ld.style.display='none';if(ct)ct.style.display='block'};
  try{const cached=JSON.parse(localStorage.getItem('qf_pb_v1')||'null');if(cached&&cached.logoDataUrl)finish(cached.schoolName,cached.logoDataUrl)}catch(e){}
  const timer=setTimeout(()=>{if(ct&&ct.style.display==='none')finish('Quiero Fútbol','./icon-192.png')},3500);
  try{
    const sep=apiUrl.includes('?')?'&':'?',r=await fetch(`${apiUrl}${sep}action=publicInfo&t=${Date.now()}`),j=await r.json();clearTimeout(timer);
    if(j&&j.ok){try{localStorage.setItem('qf_pb_v1',JSON.stringify({schoolName:j.schoolName||'Quiero Fútbol',logoDataUrl:j.logoDataUrl||''}))}catch(e){}finish(j.schoolName||'Quiero Fútbol',j.logoDataUrl||'./icon-192.png')}
    else if(ct&&ct.style.display==='none')finish('Quiero Fútbol','./icon-192.png');
  }catch(e){clearTimeout(timer);if(ct&&ct.style.display==='none')finish('Quiero Fútbol','./icon-192.png')}
}
async function submitParentRegistration(e){
  e.preventDefault();const btn=document.getElementById('prSubmitBtn');btn.disabled=true;btn.textContent='⏳ Enviando...';const n=new Date();
  const ch={id:'st_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),fullName:document.getElementById('prName').value.trim(),group:'',joinDate:`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}`,birthDate:document.getElementById('prDob').value||'',medicalExpiry:document.getElementById('prMed').value||'',mutualista:document.getElementById('prMutualista').value.trim(),emergencia:document.getElementById('prEmergencia').value.trim(),guardian:document.getElementById('prGuardian').value.trim(),phone:document.getElementById('prPhone').value.trim(),guardian2:document.getElementById('prGuardian2').value.trim(),phone2:document.getElementById('prPhone2').value.trim(),imageConsent:document.getElementById('prImageConsent').checked,notes:document.getElementById('prNotes').value.trim(),active:true,scholarship:false};
  try{const res=await fetch(parentApiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'register',child:ch})}),j=await res.json();if(!j.ok)throw new Error();document.getElementById('prForm').style.display='none';document.getElementById('prChildNameDone').textContent=`Los datos de ${ch.fullName} fueron enviados.`;document.getElementById('prSuccess').style.display='block'}
  catch(err){alert('❌ Error al enviar. Verificá tu conexión.')}finally{btn.disabled=false;btn.textContent='✅ Enviar Ficha del Niño'}
}
function resetParentForm(){document.getElementById('prForm').reset();document.getElementById('prForm').style.display='block';document.getElementById('prSuccess').style.display='none'}
function getParentLink(){if(!syncMeta.url)return'';const m=syncMeta.url.match(/\/macros\/s\/([^/]+)\/exec/);return(m&&m[1])?`${location.origin}${location.pathname}?r=${encodeURIComponent(m[1])}`:`${location.origin}${location.pathname}?registro=${encodeURIComponent(syncMeta.url)}`}
async function copyParentLink(){
  const l=getParentLink();if(!l){switchTab('config');return alert('Conectá primero tu Link de Google Script en Ajustes.')}
  if(navigator.share){try{await navigator.share({title:'Inscripción Quiero Fútbol',text:'⚽ Inscripción Quiero Fútbol — Completá los datos del niño/a aquí:',url:l});return}catch(e){}}
  try{await navigator.clipboard.writeText(`⚽ *Inscripción Quiero Fútbol*\n${l}`);showToast('🔗 Link copiado para WhatsApp.')}catch(e){prompt('Copiá este link:',l)}
}
function normName(s){return String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ')}
function nameWords(s){return normName(s).split(' ').filter(w=>w.length>=3&&!['del','las','los'].includes(w))}

function findPossibleDuplicates(){
  const dups=[],list=state.students;
  for(let i=0;i<list.length;i++){for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j],wa=nameWords(a.fullName),wb=nameWords(b.fullName);if(!wa.length||!wb.length)continue;
    const shared=wa.filter(w=>wb.includes(w));
    if(a.birthDate&&b.birthDate&&a.birthDate===b.birthDate&&shared.length>=1)dups.push({a,b,reason:`Misma F. Nac. (${formatDateAR(a.birthDate)}) y repite "${shared[0]}"`});
    else if((!a.birthDate||!b.birthDate||a.birthDate===b.birthDate)&&(normName(a.fullName)===normName(b.fullName)||(shared.length>=2&&shared.length>=Math.min(wa.length,wb.length))))dups.push({a,b,reason:'Nombre muy parecido / repetido'});
  }}
  return dups;
}

function loadSyncMeta(){try{const r=localStorage.getItem(SYNC_CFG_KEY);if(r)syncMeta={...syncMeta,...JSON.parse(r)}}catch(e){}}
function saveSyncMeta(){localStorage.setItem(SYNC_CFG_KEY,JSON.stringify(syncMeta));updateSyncUI()}
function updateSyncUI(){
  const b=document.getElementById('syncBtn'),s=document.getElementById('syncStatusSub'),bg=document.getElementById('cfgCloudBadge'),nf=document.getElementById('cfgSyncInfo'),pa=document.getElementById('cfgParentLinkA');
  document.getElementById('cfgSyncUrl').value=syncMeta.url||'';document.getElementById('cfgSyncPin').value=syncMeta.pin||'';
  const pl=getParentLink();if(pa){if(pl){pa.href=pl;pa.textContent='📝 Inscripción Quiero Fútbol';pa.style.opacity='1'}else{pa.href='#';pa.textContent='Conectá la nube abajo primero';pa.style.opacity='.6'}}
  if(!syncMeta.url){b.className='sync-btn';b.textContent='🔄 Actualizar';s.textContent='Control de Escuelita';if(bg){bg.className='badge bg-gr';bg.textContent='Sin configurar'}if(nf)nf.textContent='Configurá el link arriba.';return}
  const lt=syncMeta.lastSyncedAt?new Date(syncMeta.lastSyncedAt).toLocaleString('es-UY',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Nunca';
  if(syncMeta.dirty){b.className='sync-btn pending';b.textContent='🔄 Actualizar •';s.textContent='Cambios sin subir';if(bg){bg.className='badge bg-a';bg.textContent='Pendiente'}}
  else{b.className='sync-btn synced';b.textContent='🔄 Actualizar';s.textContent=syncMeta.lastSyncedAt?`Sync: ${lt}`:'Conectado';if(bg){bg.className='badge bg-g';bg.textContent='Conectado'}}
  if(nf)nf.textContent=`Última sync: ${lt}`;
}
async function cloudFetchGet(ex=''){const sep=syncMeta.url.includes('?')?'&':'?',r=await fetch(`${syncMeta.url}${sep}pin=${encodeURIComponent(syncMeta.pin)}${ex}&t=${Date.now()}`),j=await r.json();if(j.ok===false)throw new Error(j.error||'PIN inválido');return j}
async function cloudFetchPost(o){const r=await fetch(syncMeta.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(o)}),j=await r.json();if(j.ok===false)throw new Error(j.error||'Error');return j}
async function checkSwUpdate(){try{if(!('serviceWorker'in navigator))return false;const r=await navigator.serviceWorker.getRegistration();if(!r)return false;await r.update();if(r.waiting){r.waiting.postMessage('SKIP_WAITING');return true}}catch(e){}return false}
function addParentNotice(studentId,fullName,type){state.parentNotices=state.parentNotices.filter(n=>n.studentId!==studentId);state.parentNotices.unshift({id:'pn_'+Date.now()+'_'+Math.random().toString(36).slice(2,5),studentId,fullName,type,at:Date.now()})}
function clearParentNotices(){state.parentNotices=[];saveState();renderDashboard();showToast('✅ Novedades marcadas como vistas.')}
async function syncNow(silent=false){
  lastAutoSync=Date.now();const b=document.getElementById('syncBtn');
  if(!syncMeta.url){if(await checkSwUpdate()){showToast('🚀 Nueva versión, recargando...');setTimeout(()=>location.reload(),900);return}if(!silent){switchTab('config');showToast('Pegá tu Link en Ajustes.')}return}
  if(!navigator.onLine){if(!silent)showToast('📵 Sin internet.');return}
  b.disabled=true;b.textContent='⏳ Actualizando...';
  try{
    const c=await cloudFetchGet(),ct=Number(c.updatedAt||0),hasC=c&&c.data&&Array.isArray(c.data.students);
    if(syncMeta.dirty){
      if(hasC&&ct>syncMeta.lastSyncedAt){if(confirm('Cambios en nube y locales.\n• ACEPTAR: descargar nube.\n• CANCELAR: subir este equipo.'))applyCloudState(c.data,ct);else await pushLocalToCloud()}
      else await pushLocalToCloud();
    }else if(hasC&&ct>(state.updatedAt||0))applyCloudState(c.data,ct);
    let added=0,updated=0;
    try{
      const pr=await cloudFetchGet('&action=getPending');
      if(pr&&Array.isArray(pr.pending)&&pr.pending.length){
        const ids=[];
        pr.pending.forEach(ch=>{
          if(ch&&ch.fullName){
            const cn=normName(ch.fullName),ex=state.students.find(s=>{if(s.id===ch.id)return true;if(normName(s.fullName)!==cn)return false;if(s.birthDate&&ch.birthDate&&s.birthDate!==ch.birthDate)return false;return true});
            if(ex){if(ex.id!==ch.id){['birthDate','medicalExpiry','mutualista','emergencia','guardian','phone','guardian2','phone2'].forEach(k=>{if(ch[k])ex[k]=ch[k]});if(ch.notes){if(!ex.notes)ex.notes=ch.notes;else if(!ex.notes.includes(ch.notes))ex.notes+=' | '+ch.notes}if(!ex.joinDate&&ch.joinDate)ex.joinDate=ch.joinDate;ex.imageConsent=!!ch.imageConsent;addParentNotice(ex.id,ex.fullName,'updated');updated++}}
            else{state.students.push(ch);addParentNotice(ch.id,ch.fullName,'added');added++}
            ids.push(ch.id);
          }
        });
        if(added>0||updated>0){state.updatedAt=Date.now();await pushLocalToCloud();renderAll()}
        if(ids.length)await cloudFetchPost({pin:syncMeta.pin,action:'clearPending',ids});
      }
    }catch(pe){}
    if(added>0&&updated>0)showToast(`🔔 ¡${added} nuevo(s) y ${updated} actualizado(s) por padres!`);
    else if(added>0)showToast(`🔔 ¡${added} niño(s) nuevo(s) inscripto(s) por padres!`);
    else if(updated>0)showToast(`🔔 ¡${updated} niño(s) actualizado(s) por padres!`);
    else if(!hasC&&(state.students.length||state.fieldLogs.length||state.coachLogs.length||state.gearOrders.length)&&!syncMeta.lastSyncedAt){await pushLocalToCloud();showToast('✅ Subido.')}
    else{syncMeta.lastSyncedAt=Date.now();saveSyncMeta();if(!silent)showToast('✅ ¡Actualizado!')}
    if(await checkSwUpdate()){showToast('🚀 Nueva versión, recargando...');setTimeout(()=>location.reload(),1000)}
  }catch(err){if(!silent)alert('❌ Error: '+err.message)}finally{b.disabled=false;updateSyncUI()}
}
function normalizeState(p){const c={schoolName:'Quiero Fútbol',defaultFee:1500,fieldHourCost:1600,distributorPhone:'',logoDataUrl:null,groups:['Grupo 1 (Menores)','Grupo 2 (Mayores)'],...(p.config||{})};if(!Array.isArray(c.groups)||c.groups.length<2)c.groups=['Grupo 1 (Menores)','Grupo 2 (Mayores)'];if(c.fieldHourCost==null)c.fieldHourCost=1600;return{updatedAt:p.updatedAt||0,config:c,students:Array.isArray(p.students)?p.students:[],payments:p.payments||{},fieldLogs:Array.isArray(p.fieldLogs)?p.fieldLogs:[],fieldPaid:p.fieldPaid||{},coachLogs:Array.isArray(p.coachLogs)?p.coachLogs:[],gearOrders:Array.isArray(p.gearOrders)?p.gearOrders:[],parentNotices:Array.isArray(p.parentNotices)?p.parentNotices:[]}}
function applyCloudState(d,t){state=normalizeState({...d,updatedAt:t||Date.now()});localStorage.setItem(STORAGE_KEY,JSON.stringify(state));syncMeta.lastSyncedAt=t||Date.now();syncMeta.dirty=false;saveSyncMeta();applyBranding();resetFieldForm();resetCoachForm();resetGearForm();renderAll()}
async function pushLocalToCloud(){if(!state.updatedAt)state.updatedAt=Date.now();localStorage.setItem(STORAGE_KEY,JSON.stringify(state));await cloudFetchPost({pin:syncMeta.pin,updatedAt:state.updatedAt,data:state});syncMeta.lastSyncedAt=state.updatedAt;syncMeta.dirty=false;saveSyncMeta()}
async function autoPushIfConfigured(){if(!syncMeta.url||!navigator.onLine)return;try{await pushLocalToCloud();showToast('☁️ Guardado en la nube')}catch(e){updateSyncUI()}}
async function saveSyncConfig(){syncMeta.url=document.getElementById('cfgSyncUrl').value.trim();syncMeta.pin=document.getElementById('cfgSyncPin').value.trim();saveSyncMeta();if(!syncMeta.url)return showToast('Nube desactivada.');await syncNow(false)}
async function forcePushCloud(){syncMeta.url=document.getElementById('cfgSyncUrl').value.trim();syncMeta.pin=document.getElementById('cfgSyncPin').value.trim();if(!syncMeta.url)return alert('Pegá el Link primero.');if(!confirm('¿Subir datos a la nube?'))return;try{state.updatedAt=Date.now();await pushLocalToCloud();showToast('☁️ Subido.')}catch(e){alert('❌ Error: '+e.message)}}

function loadState(){try{const r=localStorage.getItem(STORAGE_KEY);if(r)state=normalizeState(JSON.parse(r))}catch(e){}}
function saveState(){state.updatedAt=Date.now();localStorage.setItem(STORAGE_KEY,JSON.stringify(state));if(syncMeta.url){syncMeta.dirty=true;saveSyncMeta();autoPushIfConfigured()}}
function initApp(){
  const qs=new URLSearchParams(location.search),rid=qs.get('r'),ru=qs.get('registro');
  if(rid){initParentMode(`https://script.google.com/macros/s/${rid}/exec`);return}
  if(ru){initParentMode(ru);return}
  loadSyncMeta();loadState();populatePeriodSelectors();applyBranding();resetFieldForm();resetCoachForm();resetGearForm();updateSyncUI();renderAll();checkIosInstallBanner();
  if(syncMeta.url&&navigator.onLine)setTimeout(()=>syncNow(true),400);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&syncMeta.url&&navigator.onLine&&Date.now()-lastAutoSync>15000)syncNow(true)});
  setInterval(()=>{if(document.visibilityState==='visible'&&syncMeta.url&&navigator.onLine)syncNow(true)},60000);
}

function populatePeriodSelectors(){
  const n=new Date(),cm=n.getMonth()+1,cy=n.getFullYear(),om=MONTHS.map((m,i)=>`<option value="${i+1}">${m}</option>`).join('');let yh='';for(let y=cy-3;y<=cy+2;y++)yh+=`<option value="${y}">${y}</option>`;
  ['payMonthSelect','fieldMonthSelect','coachMonthSelect','dashMonthSelect'].forEach(i=>{const e=document.getElementById(i);e.innerHTML=om;e.value=String(cm)});
  ['payYearSelect','fieldYearSelect','coachYearSelect','dashYearSelect'].forEach(i=>{const e=document.getElementById(i);e.innerHTML=yh;e.value=String(cy)});
  document.getElementById('stJoinMonth').innerHTML='<option value="">Mes...</option>'+SHORT_M.map((m,i)=>`<option value="${String(i+1).padStart(2,'0')}">${m}</option>`).join('');
  let jy='<option value="">Año...</option>';for(let y=cy+1;y>=cy-8;y--)jy+=`<option value="${y}">${y}</option>`;document.getElementById('stJoinYear').innerHTML=jy;
}
function stepDashMonth(delta){
  const ms=document.getElementById('dashMonthSelect'),ys=document.getElementById('dashYearSelect');
  let m=Number(ms.value)+delta,y=Number(ys.value);
  if(m<1){m=12;y--}else if(m>12){m=1;y++}
  if(Array.from(ys.options).some(o=>Number(o.value)===y)){ys.value=String(y);ms.value=String(m)}
  renderDashboard();
}
function resetDashToday(){const n=new Date();document.getElementById('dashYearSelect').value=String(n.getFullYear());document.getElementById('dashMonthSelect').value=String(n.getMonth()+1);renderDashboard()}

function populateGroupSelects(){
  const g1=state.config.groups[0]||'Grupo 1',g2=state.config.groups[1]||'Grupo 2';
  ['dashPendingGroupFilter','studentGroupFilter','payGroupFilter','repGroupFilter'].forEach(i=>{const e=document.getElementById(i);if(!e)return;const p=e.value||'all';e.innerHTML=`<option value="all">Todos los grupos</option><option value="1">${escapeHtml(g1)}</option><option value="2">${escapeHtml(g2)}</option><option value="none">Sin asignar</option>`;e.value=['all','1','2','none'].includes(p)?p:'all'});
  const sg=document.getElementById('stGroup');if(sg){const p=sg.value||'';sg.innerHTML=`<option value="">Sin asignar (elegir luego)</option><option value="1">${escapeHtml(g1)}</option><option value="2">${escapeHtml(g2)}</option>`;sg.value=['','1','2'].includes(p)?p:''}
}
function applyBranding(){
  const l=state.config.logoDataUrl||'./icon-192.png',n=state.config.schoolName||'Quiero Fútbol';
  ['headerLogo','configLogoPreview','printLogo'].forEach(i=>{const el=document.getElementById(i);if(!el)return;el.onerror=()=>{el.onerror=null;el.src=DEFAULT_LOGO_SVG};el.src=l});
  cacheLogoForPdf(l);
  const ic=document.querySelector('link[rel="icon"]');if(ic&&state.config.logoDataUrl)ic.href=state.config.logoDataUrl;
  document.getElementById('headerSchoolName').textContent=n;document.getElementById('printSchoolName').textContent=n;document.title=`${n} - Control`;
  document.getElementById('cfgSchoolName').value=n;document.getElementById('cfgDefaultFee').value=state.config.defaultFee??1500;
  document.getElementById('cfgFieldCost').value=state.config.fieldHourCost??1600;document.getElementById('cfgDistPhone').value=state.config.distributorPhone||'';
  document.getElementById('cfgGroup1').value=state.config.groups[0]||'Grupo 1 (Menores)';document.getElementById('cfgGroup2').value=state.config.groups[1]||'Grupo 2 (Mayores)';populateGroupSelects();
}
function renderAll(){renderDashboard();renderStudents();renderPayments();renderGear();renderField();renderCoaches();renderReport()}

function escapeHtml(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function pdfSafe(s){return String(s||'').replace(/[^\x20-\xFF]/g,'').trim()}
function getGroupLabel(v){return v==='1'?(state.config.groups[0]||'Grupo 1'):(v==='2'?(state.config.groups[1]||'Grupo 2'):'Sin asignar')}
function getGroupBadgeHtml(v){return`<span class="badge ${v==='1'?'bg-b':(v==='2'?'bg-o':'bg-a')}">${escapeHtml(getGroupLabel(v))}</span>`}
function normalizeMethod(m){return m==='italia'?'itau':(m||'')}
function getMethodLabel(m){const x=normalizeMethod(m);return x==='brou'?'Brou':(x==='itau'?'Itaú':(x==='efectivo'?'Efectivo':'-'))}
function getMethodBadgeHtml(m){const x=normalizeMethod(m);return x==='brou'?'<span class="badge bg-b">Brou</span>':(x==='itau'?'<span class="badge bg-o">Itaú</span>':(x==='efectivo'?'<span class="badge bg-g">Efectivo</span>':'<span class="badge bg-gr">Sin indicar</span>'))}
function matchesGroupFilter(s,f){return f==='all'?true:(f==='none'?(s.group!=='1'&&s.group!=='2'):s.group===f)}
function parseLocalDate(s){if(!s)return null;const p=s.split('-').map(Number);return p.length===3?new Date(p[0],p[1]-1,p[2]):null}
function formatDateAR(s){if(!s)return'-';const p=s.split('-');return p.length===3?`${p[2]}/${p[1]}/${p[0]}`:s}
function formatJoinDate(ym){if(!ym)return'-';const p=ym.split('-');return p.length===2?`${SHORT_M[Number(p[1])-1]||p[1]}/${p[0]}`:ym}
function getTodayISO(){const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function calcAge(dob){const b=parseLocalDate(dob);if(!b)return null;const t=new Date();let a=t.getFullYear()-b.getFullYear();const m=t.getMonth()-b.getMonth();if(m<0||(m===0&&t.getDate()<b.getDate()))a--;return a}
function getMedicalStatus(e){if(!e)return{code:'none',label:'Sin cargar',badge:'bg-gr',days:null};const x=parseLocalDate(e),n=new Date(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate()),d=Math.round((x-t)/86400000);if(d<0)return{code:'expired',label:`Vencida (${Math.abs(d)}d)`,badge:'bg-r',days:d};if(d<=30)return{code:'expiring',label:d===0?'Vence hoy':`Vence ${d}d`,badge:'bg-a',days:d};return{code:'valid',label:'Vigente',badge:'bg-g',days:d}}
function formatMoney(n){const v=Math.round(Number(n||0));return(v<0?'-$':'$')+Math.abs(v).toLocaleString('es-UY')}
function formatWaPhone(p){let d=String(p||'').replace(/\D/g,'');if(!d)return'';if(d.startsWith('09')&&d.length===9)d='598'+d.slice(1);return d}
function paymentKey(id,y,m){return`${id}_${y}_${m}`}
function countStudentPayments(id){return Object.keys(state.payments).filter(k=>k.startsWith(id+'_')).length}
function getMonthFeeStatus(s,y,m){const p=state.payments[paymentKey(s.id,y,m)];if(p)return p.scholarship?{status:'scholarship',pay:p,fixed:!!s.scholarship}:{status:'paid',pay:p,fixed:false};return s.scholarship?{status:'scholarship',pay:null,fixed:true}:{status:'pending',pay:null,fixed:false}}
function getMonthCollectedTotal(y,m){let t=0;state.students.filter(s=>s.active!==false).forEach(s=>{const f=getMonthFeeStatus(s,y,m);if(f.status==='paid')t+=Number(f.pay.amount||0)});return t}
function getMonthFieldStats(y,m){const p=`${y}-${String(m).padStart(2,'0')}`,logs=state.fieldLogs.filter(l=>(l.date||'').startsWith(p)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));let h=0,c=0;logs.forEach(l=>{const hr=Number(l.hours||0);h+=hr;c+=Math.round(hr*Number(l.rate||0))});return{logs,hours:Math.round(h*100)/100,cost:c,paidInfo:state.fieldPaid[`${y}_${m}`]||null}}
function getMonthCoachStats(y,m){const p=`${y}-${String(m).padStart(2,'0')}`,logs=state.coachLogs.filter(l=>(l.date||'').startsWith(p)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));let tot=0,pt=0,pe=0;logs.forEach(l=>{const a=Number(l.amount||0);tot+=a;if(l.paid)pt+=a;else pe+=a});return{logs,total:tot,paidTotal:pt,pendingTotal:pe}}

function switchTab(id){document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));document.getElementById(`tab-${id}`).classList.add('active');const btn=document.querySelector(`.nav-btn[data-tab="${id}"]`);if(btn)btn.classList.add('active');if(id==='dashboard')renderDashboard();if(id==='gear')renderGear();if(id==='expenses'){renderField();renderCoaches()}if(id==='reports')renderReport()}
function setExpenseView(v){document.getElementById('expBtnField').classList.toggle('active',v==='field');document.getElementById('expBtnCoaches').classList.toggle('active',v==='coaches');document.getElementById('expFieldView').style.display=v==='field'?'block':'none';document.getElementById('expCoachesView').style.display=v==='coaches'?'block':'none';if(v==='field')renderField();else renderCoaches()}
function openExpensesTab(v){
  const cy=document.getElementById('dashYearSelect').value,cm=document.getElementById('dashMonthSelect').value;
  if(cy&&cm){document.getElementById('fieldYearSelect').value=cy;document.getElementById('fieldMonthSelect').value=cm;document.getElementById('coachYearSelect').value=cy;document.getElementById('coachMonthSelect').value=cm}
  switchTab('expenses');setExpenseView(v);
}
function goToPendingPayments(){
  const cy=document.getElementById('dashYearSelect').value,cm=document.getElementById('dashMonthSelect').value;
  document.getElementById('payMonthSelect').value=cm;document.getElementById('payYearSelect').value=cy;
  document.getElementById('payStatusFilter').value='pending';document.getElementById('payMethodFilter').value='all';document.getElementById('payGroupFilter').value=document.getElementById('dashPendingGroupFilter').value||'all';setPaymentView('monthly');switchTab('payments');
}
function payGearFromDash(id){switchTab('gear');editGearOrder(id,true)}

function renderDashboard(){
  const active=state.students.filter(s=>s.active!==false),now=new Date(),cy=Number(document.getElementById('dashYearSelect').value)||now.getFullYear(),cm=Number(document.getElementById('dashMonthSelect').value)||(now.getMonth()+1);
  const tb=document.getElementById('dashTodayBtn');if(tb)tb.style.display=(cy!==now.getFullYear()||cm!==now.getMonth()+1)?'inline-flex':'none';
  let paid=0,schol=0,coll=0,sB=0,sI=0,sE=0,g1=0,g2=0;const med=[],pend=[];
  active.forEach(s=>{if(s.group==='1')g1++;if(s.group==='2')g2++;const f=getMonthFeeStatus(s,cy,cm);if(f.status==='paid'){paid++;const a=Number(f.pay.amount||0);coll+=a;const m=normalizeMethod(f.pay.method);if(m==='brou')sB+=a;else if(m==='itau')sI+=a;else if(m==='efectivo')sE+=a}else if(f.status==='scholarship')schol++;else pend.push(s);const ms=getMedicalStatus(s.medicalExpiry);if(ms.code!=='valid')med.push({student:s,status:ms})});
  const fs=getMonthFieldStats(cy,cm),cs=getMonthCoachStats(cy,cm),net=coll-fs.cost-cs.total;
  document.getElementById('kpiGrid').innerHTML=`
    <div class="kpi"><div class="kl">Niños Activos</div><div class="kv">${active.length}</div><div class="ks">G1:${g1} • G2:${g2} • Bec:${schol}</div></div>
    <div class="kpi green"><div class="kl">Recaudado (${MONTHS[cm-1]} ${cy})</div><div class="kv">${formatMoney(coll)}</div><div class="ks">${paid}/${active.length-schol} • Brou ${formatMoney(sB)} | Itaú ${formatMoney(sI)} | Efec ${formatMoney(sE)}</div></div>
    <div class="kpi orange" style="cursor:pointer" onclick="openExpensesTab('field')"><div class="kl">Cancha (${MONTHS[cm-1]} ${cy})</div><div class="kv">${formatMoney(fs.cost)}</div><div class="ks">${fs.hours} hs usadas</div></div>
    <div class="kpi purple" style="cursor:pointer" onclick="openExpensesTab('coaches')"><div class="kl">Entrenadores (${MONTHS[cm-1]} ${cy})</div><div class="kv">${formatMoney(cs.total)}</div><div class="ks">Pago:${formatMoney(cs.paidTotal)} • Pend:${formatMoney(cs.pendingTotal)}</div></div>
    <div class="kpi ${net>=0?'green':'red'}"><div class="kl">Saldo Neto (${MONTHS[cm-1]})</div><div class="kv">${formatMoney(net)}</div><div class="ks">Cuotas − Cancha − Profes</div></div>
    <div class="kpi red"><div class="kl">Cuotas Pend. (${MONTHS[cm-1]})</div><div class="kv">${pend.length}</div><div class="ks">${pend.length===0?'¡Al día!':'Sin pago'} • Apt:${med.filter(a=>a.status.code!=='none').length}</div></div>`;

  const notices=state.parentNotices||[],nb=document.getElementById('navDashBtn'),pac=document.getElementById('dashParentAlertsCard'),paco=document.getElementById('dashParentAlertsContainer');
  if(nb)nb.innerHTML=notices.length?`Inicio <span class="badge bg-r" style="padding:1px 6px;margin-left:3px;">${notices.length}</span>`:'Inicio';
  if(notices.length){
    pac.style.display='block';
    paco.innerHTML=`<div class="tw"><table><thead><tr><th>Niño</th><th>Novedad</th><th>Acción</th></tr></thead><tbody>${notices.map(n=>`<tr><td><strong>${escapeHtml(n.fullName)}</strong></td><td><span class="badge ${n.type==='added'?'bg-g':'bg-b'}">${n.type==='added'?'🆕 Nuevo ingreso':'✏️ Datos actualizados'}</span></td><td><button class="btn btn-outline btn-sm" onclick="openStudentModal('${n.studentId}')">✏️ Ver / Grupo</button></td></tr>`).join('')}</tbody></table></div>`;
  }else pac.style.display='none';

  const dups=findPossibleDuplicates(),dc=document.getElementById('dashDuplicatesCard'),dcc=document.getElementById('dashDuplicatesContainer');
  if(dups.length){dc.style.display='block';dcc.innerHTML=`<div class="tw"><table><thead><tr><th>Niños con coincidencia</th><th>Motivo</th><th>Acción</th></tr></thead><tbody>${dups.map(d=>`<tr><td><strong>${escapeHtml(d.a.fullName)}</strong><br><span style="color:var(--m);font-size:.82rem;">↔ ${escapeHtml(d.b.fullName)}</span></td><td><span class="badge bg-a">${escapeHtml(d.reason)}</span></td><td><button class="btn btn-primary btn-sm" onclick="openMergeModal('${d.a.id}','${d.b.id}')">🔀 Revisar y Unir</button></td></tr>`).join('')}</tbody></table></div>`}else dc.style.display='none';

  const dq=document.getElementById('dashStudentSearch').value.trim().toLowerCase(),qc=document.getElementById('dashQuickStudentsContainer'),noG=state.students.filter(s=>s.active!==false&&s.group!=='1'&&s.group!=='2'),ql=dq?state.students.filter(s=>(s.fullName||'').toLowerCase().includes(dq)||(s.guardian||'').toLowerCase().includes(dq)):noG;
  if(ql.length){const sr=[...ql].sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||'','es')).slice(0,15);qc.innerHTML=`<div class="tw"><table><thead><tr><th>${dq?'Resultado':'🆕 Sin grupo asignado'}</th><th>Grupo</th><th>Padre, madre o tutor</th><th>Editar</th></tr></thead><tbody>${sr.map(s=>`<tr><td><strong>${escapeHtml(s.fullName)}</strong></td><td>${getGroupBadgeHtml(s.group)}</td><td><small style="color:var(--m);">${escapeHtml(s.guardian||'-')} ${s.phone?'• '+escapeHtml(s.phone):''}</small></td><td><button class="btn btn-outline btn-sm" onclick="openStudentModal('${s.id}')">✏️ Editar</button></td></tr>`).join('')}</tbody></table></div>`}
  else qc.innerHTML=dq?`<div class="es" style="padding:12px;">Sin resultados para "${escapeHtml(dq)}".</div>`:`<div style="font-size:.84rem;color:var(--m);">Escribí arriba el nombre de cualquier niño para editar sus datos al instante.</div>`;

  document.getElementById('dashPendingTitle').textContent=`⏳ Pendientes — ${MONTHS[cm-1]} ${cy}`;
  const dg=document.getElementById('dashPendingGroupFilter').value||'all',fp=pend.filter(s=>matchesGroupFilter(s,dg)).sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||'','es')),pc=document.getElementById('pendingPaymentsContainer');
  if(!active.length)pc.innerHTML=`<div class="es">Sin niños cargados.</div>`;
  else if(!fp.length)pc.innerHTML=`<div class="es" style="color:var(--g);font-weight:600;">✅ Sin pendientes en este filtro.</div>`;
  else pc.innerHTML=`<div class="tw"><table><thead><tr><th>Niño</th><th>Grupo</th><th>Contacto</th><th>Acción</th></tr></thead><tbody>${fp.map(s=>`<tr><td><strong>${escapeHtml(s.fullName)}</strong></td><td>${getGroupBadgeHtml(s.group)}</td><td><small style="color:var(--m);">${escapeHtml(s.guardian||'')} ${s.phone?'• '+escapeHtml(s.phone):''}</small></td><td><div style="display:flex;gap:6px;"><button class="btn btn-primary btn-sm" onclick="openPaymentModal('${s.id}',${cy},${cm})">💵 Cobrar</button><button class="btn btn-outline btn-sm" onclick="openStudentModal('${s.id}')">✏️</button></div></td></tr>`).join('')}</tbody></table></div>`;

  const gearPend=state.gearOrders.filter(o=>!o.paid),gpCard=document.getElementById('dashGearPendingCard'),gpCont=document.getElementById('dashGearPendingContainer');
  if(gearPend.length){
    gpCard.style.display='block';
    gpCont.innerHTML=`<div class="tw"><table><thead><tr><th>Niño</th><th>Pedido</th><th>Monto</th><th>Acción</th></tr></thead><tbody>${gearPend.map(o=>{const st=state.students.find(s=>s.id===o.studentId),sn=st?st.fullName:'-';return`<tr><td><strong>${escapeHtml(sn)}</strong></td><td>${escapeHtml(GEAR_CATS[o.category]||o.category)} • ${escapeHtml(GEAR_PART_LBL[o.part]||o.part)} (T.${escapeHtml(o.size)})</td><td><strong>${formatMoney(o.amount)}</strong></td><td><button class="btn btn-primary btn-sm" onclick="payGearFromDash('${o.id}')">💵 Cobrar</button></td></tr>`}).join('')}</tbody></table></div>`;
  }else gpCard.style.display='none';

  const mc=document.getElementById('medicalAlertsContainer');
  if(!active.length){mc.innerHTML=`<div class="es">Tocá <strong>"+ Nuevo Niño"</strong> para empezar.</div>`;return}
  if(!med.length){mc.innerHTML=`<div class="es" style="color:var(--g);font-weight:600;">✅ Todos con aptitud vigente.</div>`;return}
  med.sort((a,b)=>(a.status.days??9999)-(b.status.days??9999));
  mc.innerHTML=`<div class="tw"><table><thead><tr><th>Niño</th><th>Grupo</th><th>Edad</th><th>Venc.</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${med.map(({student:s,status:st})=>{const ag=calcAge(s.birthDate);return`<tr><td><strong>${escapeHtml(s.fullName)}</strong></td><td>${getGroupBadgeHtml(s.group)}</td><td>${ag!==null?ag+' años':'-'}</td><td>${formatDateAR(s.medicalExpiry)}</td><td><span class="badge ${st.badge}">${st.label}</span></td><td><button class="btn btn-outline btn-sm" onclick="openStudentModal('${s.id}')">✏️ Editar</button></td></tr>`}).join('')}</tbody></table></div>`;
}

function renderStudents(){
  const dups=findPossibleDuplicates(),dupIds=new Set();dups.forEach(d=>{dupIds.add(d.a.id);dupIds.add(d.b.id)});
  const db=document.getElementById('studentsDupBanner');
  if(dups.length){db.style.display='flex';db.innerHTML=`<span>⚠️ Hay ${dups.length} posible(s) niño(s) duplicado(s).</span><button class="btn btn-primary btn-sm" onclick="openMergeModal('${dups[0].a.id}','${dups[0].b.id}')">🔀 Revisar y Unir</button>`}else db.style.display='none';

  const q=document.getElementById('studentSearch').value.trim().toLowerCase(),gf=document.getElementById('studentGroupFilter').value||'all',sf=document.getElementById('studentStatusFilter').value;
  const list=state.students.filter(s=>{const a=s.active!==false;if(sf==='active'&&!a)return false;if(sf==='inactive'&&a)return false;if(sf==='scholarship'&&(!a||!s.scholarship))return false;if(!matchesGroupFilter(s,gf))return false;return!q||(s.fullName||'').toLowerCase().includes(q)||(s.guardian||'').toLowerCase().includes(q)||(s.guardian2||'').toLowerCase().includes(q)}).sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||'','es'));
  const tb=document.getElementById('studentsTableBody');
  if(!list.length){tb.innerHTML=`<tr><td colspan="7" class="es">Sin niños con ese filtro.</td></tr>`;return}
  tb.innerHTML=list.map(s=>{const ag=calcAge(s.birthDate),ms=getMedicalStatus(s.medicalExpiry),hc=[s.mutualista,s.emergencia].filter(Boolean).join(' • '),c1=[s.guardian,s.phone].filter(Boolean).join(' • '),c2=[s.guardian2,s.phone2].filter(Boolean).join(' • ');return`<tr><td><strong>${escapeHtml(s.fullName)}</strong>${dupIds.has(s.id)?'<span class="badge bg-a" style="margin-left:6px;">⚠️ Posible duplicado</span>':''}${s.scholarship?'<span class="badge bg-p" style="margin-left:6px;">🎓 Becado</span>':''}${s.active===false?'<span class="badge bg-gr" style="margin-left:6px;">Inactivo</span>':''}${s.notes?`<div style="font-size:.78rem;color:var(--m);">${escapeHtml(s.notes)}</div>`:''}</td><td>${getGroupBadgeHtml(s.group)}</td><td><strong>${ag!==null?ag+' años':'-'}</strong></td><td><div>Nac: ${formatDateAR(s.birthDate)}</div><small style="color:var(--b);">Ing: ${formatJoinDate(s.joinDate)}</small></td><td><div>${formatDateAR(s.medicalExpiry)}</div><span class="badge ${ms.badge}">${ms.label}</span>${hc?`<div style="font-size:.75rem;color:var(--m);margin-top:2px;">🏥 ${escapeHtml(hc)}</div>`:''}</td><td><div style="font-size:.82rem;">${escapeHtml(c1||'-')}</div>${c2?`<div style="font-size:.76rem;color:var(--m);">2°: ${escapeHtml(c2)}</div>`:''}<span class="badge ${s.imageConsent?'bg-b':'bg-gr'}" style="margin-top:2px;">${s.imageConsent?'📸 Redes: Sí':'🚫 Redes: No'}</span></td><td><div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" onclick="openStudentModal('${s.id}')">✏️</button><button class="btn btn-danger btn-sm" onclick="deleteStudent('${s.id}')">🗑️</button></div></td></tr>`}).join('');
}
function openStudentModal(id=null){
  document.getElementById('studentForm').reset();document.getElementById('stId').value=id||'';document.getElementById('stAgePreview').textContent='';
  if(id){
    const s=state.students.find(x=>x.id===id);if(!s)return;
    document.getElementById('studentModalTitle').textContent='Editar Niño';document.getElementById('stName').value=s.fullName||'';document.getElementById('stGroup').value=(s.group==='1'||s.group==='2')?s.group:'';
    const jp=(s.joinDate||'').split('-');document.getElementById('stJoinYear').value=jp[0]||'';document.getElementById('stJoinMonth').value=jp[1]||'';
    document.getElementById('stDob').value=s.birthDate||'';document.getElementById('stMed').value=s.medicalExpiry||'';document.getElementById('stActive').value=s.active===false?'false':'true';document.getElementById('stScholarship').checked=!!s.scholarship;
    document.getElementById('stMutualista').value=s.mutualista||'';document.getElementById('stEmergencia').value=s.emergencia||'';document.getElementById('stGuardian').value=s.guardian||'';document.getElementById('stPhone').value=s.phone||'';document.getElementById('stGuardian2').value=s.guardian2||'';document.getElementById('stPhone2').value=s.phone2||'';document.getElementById('stImageConsent').checked=!!s.imageConsent;document.getElementById('stNotes').value=s.notes||'';updateModalAgePreview();
  }else{
    const n=new Date();document.getElementById('studentModalTitle').textContent='Nuevo Niño';document.getElementById('stGroup').value='1';document.getElementById('stActive').value='true';document.getElementById('stScholarship').checked=false;document.getElementById('stImageConsent').checked=false;document.getElementById('stJoinMonth').value=String(n.getMonth()+1).padStart(2,'0');document.getElementById('stJoinYear').value=String(n.getFullYear());
  }
  document.getElementById('studentModal').classList.add('open');
}
function updateModalAgePreview(){const a=calcAge(document.getElementById('stDob').value);document.getElementById('stAgePreview').textContent=a!==null?`Edad: ${a} años`:''}
function saveStudent(e){e.preventDefault();const id=document.getElementById('stId').value,jm=document.getElementById('stJoinMonth').value,jy=document.getElementById('stJoinYear').value,d={id:id||'st_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),fullName:document.getElementById('stName').value.trim(),group:document.getElementById('stGroup').value,joinDate:(jm&&jy)?`${jy}-${jm}`:'',birthDate:document.getElementById('stDob').value||'',medicalExpiry:document.getElementById('stMed').value||'',mutualista:document.getElementById('stMutualista').value.trim(),emergencia:document.getElementById('stEmergencia').value.trim(),active:document.getElementById('stActive').value==='true',scholarship:document.getElementById('stScholarship').checked,guardian:document.getElementById('stGuardian').value.trim(),phone:document.getElementById('stPhone').value.trim(),guardian2:document.getElementById('stGuardian2').value.trim(),phone2:document.getElementById('stPhone2').value.trim(),imageConsent:document.getElementById('stImageConsent').checked,notes:document.getElementById('stNotes').value.trim()};if(id){const i=state.students.findIndex(x=>x.id===id);if(i>=0)state.students[i]=d}else state.students.push(d);saveState();closeModal('studentModal');renderAll()}
function deleteStudent(id){const s=state.students.find(x=>x.id===id);if(!s||!confirm(`¿Eliminar a "${s.fullName}", sus pagos y pedidos?`))return;state.students=state.students.filter(x=>x.id!==id);Object.keys(state.payments).forEach(k=>{if(k.startsWith(id+'_'))delete state.payments[k]});state.gearOrders=state.gearOrders.filter(o=>o.studentId!==id);state.parentNotices=state.parentNotices.filter(n=>n.studentId!==id);saveState();renderAll()}

const MERGE_FIELDS=[
  {key:'fullName',label:'Nombre Completo'},{key:'group',label:'Grupo',fmt:v=>getGroupLabel(v)},{key:'active',label:'Estado',boolDef:true,fmt:v=>v===false?'Inactivo':'Activo'},
  {key:'scholarship',label:'Becado',boolDef:false,fmt:v=>v?'🎓 Sí (Becado)':'No'},{key:'joinDate',label:'Fecha de Ingreso',fmt:v=>formatJoinDate(v)},{key:'birthDate',label:'Fecha de Nacimiento',fmt:v=>formatDateAR(v)},
  {key:'medicalExpiry',label:'Venc. Aptitud Física',fmt:v=>formatDateAR(v)},{key:'mutualista',label:'Mutualista'},{key:'emergencia',label:'Emergencia médica'},
  {key:'guardian',label:'Padre, madre o tutor'},{key:'phone',label:'Teléfono'},{key:'guardian2',label:'Otro adulto'},{key:'phone2',label:'Tel. otro adulto'},
  {key:'imageConsent',label:'Derecho de Imagen',boolDef:false,fmt:v=>v?'📸 Sí (Redes)':'🚫 No'},{key:'notes',label:'Observaciones',allowBoth:true}
];
function openMergeModal(preKeep=null,preRem=null){
  if(state.students.length<2)return alert('Necesitás al menos 2 niños cargados para unir.');
  const sorted=[...state.students].sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||'','es')),opts=sorted.map(s=>`<option value="${s.id}">${escapeHtml(s.fullName)} (${getGroupLabel(s.group)} • ${countStudentPayments(s.id)} pagos)</option>`).join('');
  document.getElementById('mgKeep').innerHTML=opts;document.getElementById('mgRemove').innerHTML=opts;
  if(preKeep&&preRem){const pa=countStudentPayments(preKeep),pb=countStudentPayments(preRem);if(pb>pa){document.getElementById('mgKeep').value=preRem;document.getElementById('mgRemove').value=preKeep}else{document.getElementById('mgKeep').value=preKeep;document.getElementById('mgRemove').value=preRem}}
  else if(sorted.length>1)document.getElementById('mgRemove').selectedIndex=1;
  renderMergePreview();openModal('mergeModal');
}
function renderMergePreview(){
  const keepId=document.getElementById('mgKeep').value,remId=document.getElementById('mgRemove').value,cont=document.getElementById('mgDiffContainer');
  if(!keepId||!remId||keepId===remId){cont.innerHTML=`<div class="es" style="padding:12px;">Elegí dos niños distintos.</div>`;return}
  const k=state.students.find(s=>s.id===keepId),r=state.students.find(s=>s.id===remId);if(!k||!r)return;
  const diffs=[];
  MERGE_FIELDS.forEach(f=>{
    const isBool=f.boolDef!==undefined,v1=isBool?(f.boolDef?k[f.key]!==false:!!k[f.key]):(k[f.key]||''),v2=isBool?(f.boolDef?r[f.key]!==false:!!r[f.key]):(r[f.key]||'');
    if(v1===v2)return;
    const t1=f.fmt?f.fmt(v1):(v1||'(vacío)'),t2=f.fmt?f.fmt(v2):(v2||'(vacío)'),def=(!isBool&&!v1&&v2)?'2':(f.allowBoth&&v1&&v2?'both':'1');
    let h=`<div class="diff-box"><strong style="font-size:.82rem;color:var(--bd);">${f.label}</strong><label class="diff-opt"><input type="radio" name="mg_f_${f.key}" value="1" ${def==='1'?'checked':''}/><span><b>1°:</b> ${escapeHtml(t1)}</span></label><label class="diff-opt"><input type="radio" name="mg_f_${f.key}" value="2" ${def==='2'?'checked':''}/><span><b>2°:</b> ${escapeHtml(t2)}</span></label>`;
    if(f.allowBoth&&v1&&v2)h+=`<label class="diff-opt"><input type="radio" name="mg_f_${f.key}" value="both" ${def==='both'?'checked':''}/><span><b>Unir ambos:</b> ${escapeHtml(v1+' | '+v2)}</span></label>`;
    diffs.push(h+'</div>');
  });
  const info=`<div style="font-size:.82rem;color:var(--g);font-weight:700;">💳 Se mantienen todos los pagos y pedidos de ambos (${countStudentPayments(keepId)} + ${countStudentPayments(remId)} cuotas).</div>`;
  cont.innerHTML=diffs.length?(info+`<p style="font-size:.82rem;color:var(--m);">Elegí qué dato dejar en cada apartado distinto:</p>`+diffs.join('')):(info+`<div style="font-size:.85rem;color:var(--m);">Tienen los mismos datos. Tocá confirmar para unirlos.</div>`);
}
function mergeStudents(e){
  e.preventDefault();const keepId=document.getElementById('mgKeep').value,remId=document.getElementById('mgRemove').value;
  if(!keepId||!remId||keepId===remId)return alert('Elegí dos niños distintos.');
  const k=state.students.find(s=>s.id===keepId),r=state.students.find(s=>s.id===remId);if(!k||!r)return;
  if(!confirm(`¿Unir "${r.fullName}" dentro de "${k.fullName}"?`))return;
  MERGE_FIELDS.forEach(f=>{const sel=document.querySelector(`input[name="mg_f_${f.key}"]:checked`);if(!sel)return;if(sel.value==='2')k[f.key]=f.boolDef!==undefined?(f.boolDef?r[f.key]!==false:!!r[f.key]):(r[f.key]||'');else if(sel.value==='both')k[f.key]=[k[f.key],r[f.key]].filter(Boolean).join(' | ');else if(f.boolDef!==undefined)k[f.key]=f.boolDef?k[f.key]!==false:!!k[f.key]});
  Object.keys(state.payments).forEach(pk=>{if(pk.startsWith(remId+'_')){const nk=keepId+'_'+pk.slice(remId.length+1);if(!state.payments[nk])state.payments[nk]=state.payments[pk];delete state.payments[pk]}});
  state.gearOrders.forEach(o=>{if(o.studentId===remId)o.studentId=keepId});
  state.parentNotices=state.parentNotices.filter(n=>n.studentId!==remId);
  state.students=state.students.filter(s=>s.id!==remId);saveState();closeModal('mergeModal');renderAll();showToast('✅ Niños unidos.');
}

// --- MÓDULO INDUMENTARIA ---
const GEAR_CATS={juego_jugador:'Jugador',juego_arquero:'Arquero',equipo_largo:'Invierno',camperon:'Camperón'};
const GEAR_PARTS={juego_jugador:[['completo','Completo (Camiseta + Short)'],['camiseta','Solo Camiseta'],['short','Solo Short']],juego_arquero:[['completo','Completo (Camiseta + Short)'],['camiseta','Solo Camiseta'],['short','Solo Short']],equipo_largo:[['completo','Completo (Camperita + Pantalón)'],['camperita','Solo Camperita'],['pantalon','Solo Pantalón']],camperon:[['unico','Camperón']]};
const GEAR_PART_LBL={completo:'Completo',camiseta:'Solo Camiseta',short:'Solo Short',camperita:'Solo Camperita',pantalon:'Solo Pantalón',unico:'Camperón'};
function isGearInOrder(o){return o.inOrder!==undefined?!!o.inOrder:!o.delivered}
function getActiveGearOrders(){return state.gearOrders.filter(isGearInOrder).sort((a,b)=>{const sa=state.students.find(s=>s.id===a.studentId),sb=state.students.find(s=>s.id===b.studentId);return(sa?sa.fullName:'').localeCompare(sb?sb.fullName:'','es')})}
function updateGearParts(){const cat=document.getElementById('grCategory').value,parts=GEAR_PARTS[cat]||[],pw=document.getElementById('grPartWrap'),ps=document.getElementById('grPart');ps.innerHTML=parts.map(([v,l])=>`<option value="${v}">${l}</option>`).join('');pw.style.display=cat==='camperon'?'none':'flex'}
function toggleGearPaidFields(){document.getElementById('grMethodWrap').style.display=document.getElementById('grPaid').value==='true'?'flex':'none'}
function updateGearMethodUI(){document.querySelectorAll('#grMethodWrap .mo').forEach(l=>l.classList.toggle('sel',l.querySelector('input').checked))}
function setGearMethod(v){const m=normalizeMethod(v),t=['brou','itau','efectivo'].includes(m)?m:'efectivo';document.querySelectorAll('input[name="grMethod"]').forEach(r=>r.checked=r.value===t);updateGearMethodUI()}
function getGearMethod(){const c=document.querySelector('input[name="grMethod"]:checked');return c?c.value:'efectivo'}
function populateGearStudents(selectedId=''){const el=document.getElementById('grStudent');if(!el)return;const list=state.students.filter(s=>s.active!==false||s.id===selectedId).sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||'','es'));el.innerHTML=list.length?list.map(s=>`<option value="${s.id}">${escapeHtml(s.fullName)} (${getGroupLabel(s.group)})</option>`).join(''):'<option value="">Primero cargá niños...</option>';if(selectedId)el.value=selectedId}
function resetGearForm(){document.getElementById('grEditId').value='';document.getElementById('grFormTitle').textContent='➕ Nuevo Pedido de Indumentaria';populateGearStudents();document.getElementById('grCategory').value='juego_jugador';updateGearParts();document.getElementById('grSize').value='10';document.getElementById('grShirtName').value='';document.getElementById('grShirtNum').value='';document.getElementById('grAmount').value='';document.getElementById('grDate').value=getTodayISO();document.getElementById('grPaid').value='false';setGearMethod('efectivo');toggleGearPaidFields();document.getElementById('grDelivered').checked=false;document.getElementById('grNote').value='';document.getElementById('grCancelBtn').style.display='none';document.getElementById('grSubmitBtn').textContent='+ Guardar Pedido'}
function saveGearOrder(e){
  e.preventDefault();const sid=document.getElementById('grStudent').value;if(!sid)return alert('Primero cargá al menos un niño.');
  const eid=document.getElementById('grEditId').value,cat=document.getElementById('grCategory').value,isP=document.getElementById('grPaid').value==='true',deliv=document.getElementById('grDelivered').checked,prev=eid?state.gearOrders.find(x=>x.id===eid):null;
  const ord={id:eid||'gr_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),studentId:sid,category:cat,part:cat==='camperon'?'unico':document.getElementById('grPart').value,size:document.getElementById('grSize').value,shirtName:document.getElementById('grShirtName').value.trim().toUpperCase(),shirtNumber:document.getElementById('grShirtNum').value.trim(),amount:Number(document.getElementById('grAmount').value),date:document.getElementById('grDate').value,paid:isP,method:isP?getGearMethod():'',delivered:deliv,inOrder:deliv?false:(prev?isGearInOrder(prev):true),note:document.getElementById('grNote').value.trim()};
  if(eid){const i=state.gearOrders.findIndex(x=>x.id===eid);if(i>=0)state.gearOrders[i]=ord}else state.gearOrders.push(ord);
  saveState();resetGearForm();renderAll();showToast('✅ Pedido guardado.');
}
function editGearOrder(id,fp=false){
  const o=state.gearOrders.find(x=>x.id===id);if(!o)return;
  document.getElementById('grEditId').value=o.id;document.getElementById('grFormTitle').textContent='✏️ Modificar / Cobrar Pedido';populateGearStudents(o.studentId);document.getElementById('grCategory').value=o.category||'juego_jugador';updateGearParts();
  document.getElementById('grPart').value=o.part||'completo';document.getElementById('grSize').value=o.size||'10';document.getElementById('grShirtName').value=o.shirtName||'';document.getElementById('grShirtNum').value=o.shirtNumber||'';document.getElementById('grAmount').value=o.amount??0;document.getElementById('grDate').value=o.date||getTodayISO();
  const p=fp?true:!!o.paid;document.getElementById('grPaid').value=p?'true':'false';setGearMethod(o.method||'efectivo');toggleGearPaidFields();document.getElementById('grDelivered').checked=!!o.delivered;document.getElementById('grNote').value=o.note||'';document.getElementById('grCancelBtn').style.display='inline-flex';document.getElementById('grSubmitBtn').textContent='Guardar Cambios';document.getElementById('gearForm').scrollIntoView({behavior:'smooth',block:'center'});
}
function toggleGearDelivered(id){const o=state.gearOrders.find(x=>x.id===id);if(!o)return;o.delivered=!o.delivered;if(o.delivered)o.inOrder=false;saveState();renderAll()}
function toggleGearInOrder(id,fm=false){const o=state.gearOrders.find(x=>x.id===id);if(!o)return;o.inOrder=!isGearInOrder(o);saveState();renderGear();if(fm)renderGearOrderModal()}
function deleteGearOrder(id){if(!confirm('¿Eliminar este pedido?'))return;state.gearOrders=state.gearOrders.filter(x=>x.id!==id);saveState();renderAll()}
function openGearOrderModal(){renderGearOrderModal();openModal('gearOrderModal')}
function goToAddGear(){closeModal('gearOrderModal');resetGearForm();document.getElementById('gearForm').scrollIntoView({behavior:'smooth',block:'center'})}
function renderGearOrderModal(){
  const active=getActiveGearOrders(),excluded=state.gearOrders.filter(o=>!isGearInOrder(o));
  document.getElementById('goCountLabel').textContent=`${active.length} prenda(s) en el pedido actual`;
  const al=document.getElementById('goActiveList');
  if(!active.length)al.innerHTML=`<div class="es" style="padding:14px;">El pedido activo está vacío.</div>`;
  else al.innerHTML=`<table><thead><tr><th>Niño</th><th>Prenda</th><th>Nombre / N°</th><th>Sacar</th></tr></thead><tbody>${active.map(o=>{const st=state.students.find(s=>s.id===o.studentId),sn=st?st.fullName:'-';return`<tr><td><strong>${escapeHtml(sn)}</strong></td><td>${GEAR_PART_LBL[o.part]||o.part} T.${escapeHtml(o.size)}<br><small style="color:var(--m);">${GEAR_CATS[o.category]||o.category}</small></td><td>${escapeHtml(o.shirtName||'-')} / ${escapeHtml(o.shirtNumber||'-')}</td><td><button class="btn btn-danger btn-sm" onclick="toggleGearInOrder('${o.id}',true)">➖ Sacar</button></td></tr>`}).join('')}</tbody></table>`;
  const ew=document.getElementById('goExcludedWrap'),el=document.getElementById('goExcludedList');
  if(excluded.length){ew.style.display='block';el.innerHTML=`<table><tbody>${excluded.map(o=>{const st=state.students.find(s=>s.id===o.studentId),sn=st?st.fullName:'-';return`<tr><td><strong>${escapeHtml(sn)}</strong></td><td>${GEAR_CATS[o.category]||o.category} • ${GEAR_PART_LBL[o.part]||o.part} (T.${escapeHtml(o.size)})</td><td><button class="btn btn-green btn-sm" onclick="toggleGearInOrder('${o.id}',true)">➕ Agregar</button></td></tr>`}).join('')}</tbody></table>`}else ew.style.display='none';
}
function getFilteredGearOrders(){
  const q=document.getElementById('grSearch').value.trim().toLowerCase(),cf=document.getElementById('grCatFilter').value,pf=document.getElementById('grPayFilter').value,df=document.getElementById('grDelivFilter').value;
  return state.gearOrders.filter(o=>{const st=state.students.find(s=>s.id===o.studentId),sn=(st?st.fullName:'').toLowerCase();if(cf!=='all'&&o.category!==cf)return false;if(pf==='paid'&&!o.paid)return false;if(pf==='pending'&&o.paid)return false;if(df==='yes'&&!o.delivered)return false;if(df==='no'&&o.delivered)return false;return!q||sn.includes(q)||(o.shirtName||'').toLowerCase().includes(q)||(o.shirtNumber||'').toLowerCase().includes(q)}).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
}
function renderGear(){
  populateGearStudents(document.getElementById('grStudent').value);
  const activeOrders=getActiveGearOrders(),ab=document.getElementById('btnActiveGearOrder');if(ab)ab.textContent=`📋 Pedido Activo (${activeOrders.length})`;
  let totPaid=0,totPend=0,pendCnt=0,noDeliv=0,sB=0,sI=0,sE=0;
  state.gearOrders.forEach(o=>{const a=Number(o.amount||0);if(o.paid){totPaid+=a;const m=normalizeMethod(o.method);if(m==='brou')sB+=a;else if(m==='itau')sI+=a;else if(m==='efectivo')sE+=a}else{totPend+=a;pendCnt++}if(!o.delivered)noDeliv++});
  document.getElementById('gearKpiGrid').innerHTML=`<div class="kpi"><div class="kl">Pedidos Totales</div><div class="kv">${state.gearOrders.length}</div><div class="ks">En envío: ${activeOrders.length} • Sin entregar: ${noDeliv}</div></div><div class="kpi green"><div class="kl">Cobrado Ropa</div><div class="kv">${formatMoney(totPaid)}</div><div class="ks">Brou ${formatMoney(sB)} | Itaú ${formatMoney(sI)} | Efec ${formatMoney(sE)}</div></div><div class="kpi red"><div class="kl">Por Cobrar</div><div class="kv">${formatMoney(totPend)}</div><div class="ks">${pendCnt} pendiente(s)</div></div>`;
  const list=getFilteredGearOrders(),cont=document.getElementById('gearTableContainer');
  if(!list.length){cont.innerHTML=`<div class="es">Sin pedidos con ese filtro.</div>`;return}
  cont.innerHTML=`<table><thead><tr><th>Niño</th><th>Equipo / Talle</th><th>Camiseta</th><th>Pago / Cuenta</th><th>Monto</th><th>Envío / Entrega</th><th>Acciones</th></tr></thead><tbody>${list.map(o=>{
    const st=state.students.find(s=>s.id===o.studentId),sname=st?st.fullName:'(Eliminado)',partLbl=o.category==='camperon'?'':` • ${GEAR_PART_LBL[o.part]||o.part}`,pt=[o.shirtName?`<b>${escapeHtml(o.shirtName)}</b>`:'',o.shirtNumber?`N° ${escapeHtml(o.shirtNumber)}`:''].filter(Boolean).join(' • ')||'-',inOrd=isGearInOrder(o);
    return`<tr><td><strong>${escapeHtml(sname)}</strong><div style="font-size:.75rem;color:var(--m);">${formatDateAR(o.date)}</div></td><td><strong>${GEAR_CATS[o.category]||o.category}</strong><div style="font-size:.8rem;color:var(--b);">Talle <b>${escapeHtml(o.size)}</b>${escapeHtml(partLbl)}</div>${o.note?`<small style="color:var(--m);">${escapeHtml(o.note)}</small>`:''}</td><td>${pt}</td><td>${o.paid?`<span class="badge bg-g">Pagado</span> ${getMethodBadgeHtml(o.method)}`:'<span class="badge bg-r">Pendiente</span>'}</td><td><strong>${formatMoney(o.amount)}</strong></td><td><div style="display:flex;gap:4px;flex-wrap:wrap;"><button class="btn btn-sm ${inOrd?'btn-blue':'btn-outline'}" onclick="toggleGearInOrder('${o.id}')">${inOrd?'📋 En envío':'— Fuera'}</button><button class="btn btn-sm ${o.delivered?'btn-green':'btn-outline'}" onclick="toggleGearDelivered('${o.id}')">${o.delivered?'📦 Entregado':'⏳ Pend.'}</button></div></td><td><div style="display:flex;gap:5px;">${!o.paid?`<button class="btn btn-primary btn-sm" onclick="editGearOrder('${o.id}',true)">💵</button>`:''}<button class="btn btn-outline btn-sm" onclick="editGearOrder('${o.id}')">✏️</button><button class="btn btn-danger btn-sm" onclick="deleteGearOrder('${o.id}')">🗑️</button></div></td></tr>`;
  }).join('')}</tbody></table>`;
}

function buildGearPdfDoc(){
  if(!window.jspdf||!window.jspdf.jsPDF){alert('Conectate a internet una vez para activar el generador de PDF.');return null}
  const list=getActiveGearOrders();if(!list.length){alert('El Pedido Activo está vacío. Agregá o incluí prendas desde "📋 Pedido Activo".');return null}
  const{jsPDF}=window.jspdf,doc=new jsPDF({orientation:'p',unit:'mm',format:'a4'});
  doc.setFillColor(255,94,0);doc.rect(0,0,210,4,'F');
  if(cachedLogoPng){try{doc.addImage(cachedLogoPng,'PNG',14,9,22,22)}catch(e){}}
  doc.setTextColor(6,33,102);doc.setFont('helvetica','bold');doc.setFontSize(20);doc.text(pdfSafe(state.config.schoolName||'Quiero Fútbol'),40,18);
  doc.setTextColor(255,94,0);doc.setFontSize(12);doc.text('Pedido de Indumentaria',40,24.5);
  doc.setTextColor(100,116,139);doc.setFont('helvetica','normal');doc.setFontSize(9.5);doc.text(`Fecha: ${formatDateAR(getTodayISO())}   |   Total prendas: ${list.length}`,40,30);
  doc.setDrawColor(255,94,0);doc.setLineWidth(.7);doc.line(14,34,196,34);
  const cols=[{t:'Nombre y apellido',x:14,w:58},{t:'Equipo',x:72,w:46},{t:'Tipo de equipo',x:118,w:28},{t:'Nombre',x:146,w:32},{t:'Número',x:178,w:18}];
  const drawHdr=yPos=>{doc.setFillColor(10,48,143);doc.rect(14,yPos,182,8.5,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(9);cols.forEach(c=>doc.text(c.t,c.x+2,yPos+5.8))};
  let y=39;drawHdr(y);y+=8.5;
  list.forEach((o,idx)=>{
    const st=state.students.find(s=>s.id===o.studentId),sname=pdfSafe(st?st.fullName:'-');
    const eq=pdfSafe(`${GEAR_PART_LBL[o.part]||o.part} (Talle ${o.size})`),tipo=pdfSafe(GEAR_CATS[o.category]||o.category),nom=pdfSafe(o.shirtName||'-'),num=pdfSafe(o.shirtNumber||'-');
    doc.setFontSize(9);
    const l0=doc.splitTextToSize(sname,cols[0].w-4),l1=doc.splitTextToSize(eq,cols[1].w-4),l3=doc.splitTextToSize(nom,cols[3].w-4);
    const maxL=Math.max(l0.length,l1.length,l3.length,1),rowH=Math.max(8,maxL*4.6+3.5);
    if(y+rowH>278){doc.addPage();y=14;drawHdr(y);y+=8.5}
    if(idx%2===1){doc.setFillColor(248,250,252);doc.rect(14,y,182,rowH,'F')}
    doc.setDrawColor(220,227,238);doc.setLineWidth(.2);doc.rect(14,y,182,rowH,'S');
    doc.setTextColor(30,41,59);doc.setFont('helvetica','bold');doc.text(l0,cols[0].x+2,y+5.2);
    doc.setFont('helvetica','normal');doc.text(l1,cols[1].x+2,y+5.2);doc.text(tipo,cols[2].x+2,y+5.2);
    doc.setFont('helvetica','bold');doc.text(l3,cols[3].x+2,y+5.2);doc.text(num,cols[4].x+2,y+5.2);
    y+=rowH;
  });
  return{doc,fileName:`pedido-indumentaria-quiero-futbol-${getTodayISO()}.pdf`};
}
function downloadGearPDF(){const res=buildGearPdfDoc();if(!res)return;res.doc.save(res.fileName);showToast('📥 PDF descargado en tu dispositivo.')}
function sendGearPdfWhatsApp(){
  const res=buildGearPdfDoc();if(!res)return;
  const blob=res.doc.output('blob'),file=new File([blob],res.fileName,{type:'application/pdf'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    navigator.share({files:[file],title:`Pedido de Indumentaria - ${state.config.schoolName||'Quiero Fútbol'}`}).catch(err=>{if(err&&err.name!=='AbortError'){res.doc.save(res.fileName);showToast('📥 PDF guardado. Adjuntalo en WhatsApp.')}});
  }else{
    res.doc.save(res.fileName);
    const ph=formatWaPhone(state.config.distributorPhone),txt=`Hola! Te envío adjunto el PDF del pedido de indumentaria de ${state.config.schoolName||'Quiero Fútbol'}.`,url=ph?`https://wa.me/${ph}?text=${encodeURIComponent(txt)}`:`https://wa.me/?text=${encodeURIComponent(txt)}`;
    showToast('📥 PDF guardado. Ahora adjuntalo en WhatsApp.');if(!window.open(url,'_blank'))location.href=url;
  }
}
function exportGearCSV(){
  const list=getFilteredGearOrders();if(!list.length)return alert('No hay pedidos para exportar.');
  const esc=v=>`"${String(v??'').replace(/"/g,'""')}"`,hdr=['Nombre y apellido','Equipo','Tipo de equipo','Nombre','Numero','Talle','Monto','Pago','Cuenta','Fecha','Entregado'].map(esc).join(',');
  const rows=list.map(o=>{const st=state.students.find(s=>s.id===o.studentId);return[st?st.fullName:'',GEAR_PART_LBL[o.part]||o.part,GEAR_CATS[o.category]||o.category,o.shirtName||'',o.shirtNumber||'',o.size,o.amount,o.paid?'Pagado':'Pendiente',o.paid?getMethodLabel(o.method):'-',formatDateAR(o.date),o.delivered?'Si':'No'].map(esc).join(',')});
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+[hdr,...rows].join('\n')],{type:'text/csv;charset=utf-8;'}));a.download=`indumentaria-quiero-futbol-${getTodayISO()}.csv`;a.click();
}

function setPaymentView(v){paymentView=v;document.getElementById('btnViewMonthly').className=v==='monthly'?'btn btn-sm btn-blue':'btn btn-sm btn-outline';document.getElementById('btnViewAnnual').className=v==='annual'?'btn btn-sm btn-blue':'btn btn-sm btn-outline';['payMonthWrap','payStatusWrap','payMethodWrap'].forEach(i=>document.getElementById(i).style.display=v==='monthly'?'flex':'none');document.getElementById('payTotalBox').style.display=v==='monthly'?'block':'none';document.getElementById('paySummaryBar').style.display=v==='monthly'?'flex':'none';renderPayments()}
function renderPayments(){
  const y=Number(document.getElementById('payYearSelect').value),m=Number(document.getElementById('payMonthSelect').value),gf=document.getElementById('payGroupFilter').value||'all',sf=document.getElementById('payStatusFilter').value||'all',mf=document.getElementById('payMethodFilter').value||'all',q=document.getElementById('paySearch').value.trim().toLowerCase();
  const base=state.students.filter(s=>s.active!==false&&matchesGroupFilter(s,gf)&&(!q||(s.fullName||'').toLowerCase().includes(q))).sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||'','es')),cont=document.getElementById('paymentsContainer');
  if(!base.length){document.getElementById('payMonthTotal').textContent='$0';document.getElementById('paySummaryBar').innerHTML='';cont.innerHTML=`<div class="es">Sin niños activos.</div>`;return}
  if(paymentView==='monthly'){
    let pC=0,sC=0,peC=0,sB=0,sI=0,sE=0;base.forEach(s=>{const f=getMonthFeeStatus(s,y,m);if(f.status==='paid'){pC++;const a=Number(f.pay.amount||0),mc=normalizeMethod(f.pay.method);if(mc==='brou')sB+=a;else if(mc==='itau')sI+=a;else if(mc==='efectivo')sE+=a}else if(f.status==='scholarship')sC++;else peC++});
    const list=base.filter(s=>{const f=getMonthFeeStatus(s,y,m);if(sf!=='all'&&f.status!==sf)return false;if(mf!=='all'&&(f.status!=='paid'||normalizeMethod(f.pay.method)!==mf))return false;return true});
    let vt=0;list.forEach(s=>{const f=getMonthFeeStatus(s,y,m);if(f.status==='paid')vt+=Number(f.pay.amount||0)});
    document.getElementById('payMonthTotal').textContent=formatMoney(vt);
    document.getElementById('paySummaryBar').innerHTML=`<div class="srow"><span>Total: <strong>${base.length}</strong></span><span class="badge bg-g">✅ Pagados: ${pC}</span><span class="badge bg-p">🎓 Becados: ${sC}</span><span class="badge bg-r">⏳ Pendientes: ${peC}</span></div><div class="srow"><span>Por cuenta:</span><span class="badge bg-b">Brou: ${formatMoney(sB)}</span><span class="badge bg-o">Itaú: ${formatMoney(sI)}</span><span class="badge bg-g">Efectivo: ${formatMoney(sE)}</span></div>`;
    if(!list.length){cont.innerHTML=`<div class="es">Sin resultados.</div>`;return}
    cont.innerHTML=`<table><thead><tr><th>Niño</th><th>Grupo</th><th>Estado (${MONTHS[m-1]})</th><th>Cuenta</th><th>Monto</th><th>Fecha</th><th>Detalle</th><th>Acción</th></tr></thead><tbody>${list.map(s=>{
      const f=getMonthFeeStatus(s,y,m);let sb='<span class="badge bg-r">Pendiente</span>',mb='-',am='-',dt='-',nt='',bc='btn-primary',bt='💵 Cobrar';
      if(f.status==='paid'){sb='<span class="badge bg-g">Pagado</span>';mb=getMethodBadgeHtml(f.pay.method);am=formatMoney(f.pay.amount);dt=formatDateAR(f.pay.date);nt=f.pay.note||'';bc='btn-outline';bt='✏️ Editar'}
      else if(f.status==='scholarship'){sb='<span class="badge bg-p">🎓 Becado</span>';mb='<span class="badge bg-gr">Exonerado</span>';am='$0';dt=f.pay?formatDateAR(f.pay.date):'Beca fija';nt=f.pay?(f.pay.note||'Exonerado'):'Beca fija';bc='btn-outline';bt='✏️ Editar'}
      return`<tr><td><strong>${escapeHtml(s.fullName)}</strong></td><td>${getGroupBadgeHtml(s.group)}</td><td>${sb}</td><td>${mb}</td><td><strong>${am}</strong></td><td>${dt}</td><td><small style="color:var(--m);">${escapeHtml(nt)}</small></td><td><button class="btn btn-sm ${bc}" onclick="openPaymentModal('${s.id}',${y},${m})">${bt}</button></td></tr>`;
    }).join('')}</tbody></table>`;
  }else{
    cont.innerHTML=`<table><thead><tr><th>Niño (${y})</th>${SHORT_M.map(x=>`<th style="text-align:center;">${x}</th>`).join('')}</tr></thead><tbody>${base.map(s=>`<tr><td style="white-space:nowrap;"><strong>${escapeHtml(s.fullName)}</strong> ${s.scholarship?'🎓':''}<br>${getGroupBadgeHtml(s.group)}</td>${SHORT_M.map((_,i)=>{
      const mo=i+1,f=getMonthFeeStatus(s,y,mo);let ch='<div class="pp pn">Pend.</div>';
      if(f.status==='paid'){const mc=normalizeMethod(f.pay.method),pc=mc==='brou'?'pb':(mc==='itau'?'pi':'py'),ms=mc==='brou'?'Brou':(mc==='itau'?'Itaú':(mc==='efectivo'?'Efec':''));ch=`<div class="pp ${pc}">${formatMoney(f.pay.amount)}<br><span style="font-size:.63rem;">${formatDateAR(f.pay.date).slice(0,5)}${ms?' • '+ms:''}</span></div>`}
      else if(f.status==='scholarship')ch=`<div class="pp pbc">🎓 Bec.<br><span style="font-size:.65rem;">$0</span></div>`;
      return`<td class="mc" onclick="openPaymentModal('${s.id}',${y},${mo})">${ch}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  }
}
function updateMethodUI(){document.querySelectorAll('#pmMethodWrap .mo').forEach(l=>l.classList.toggle('sel',l.querySelector('input').checked))}
function setSelectedPaymentMethod(v){const m=normalizeMethod(v),t=['brou','itau','efectivo'].includes(m)?m:'efectivo';document.querySelectorAll('input[name="pmMethod"]').forEach(r=>r.checked=r.value===t);updateMethodUI()}
function getSelectedPaymentMethod(){const c=document.querySelector('input[name="pmMethod"]:checked');return c?c.value:'efectivo'}
function openPaymentModal(sid,y,m){const s=state.students.find(x=>x.id===sid);if(!s)return;const ex=state.payments[paymentKey(sid,y,m)],isS=ex?!!ex.scholarship:!!s.scholarship;document.getElementById('pmStudentId').value=sid;document.getElementById('pmYear').value=y;document.getElementById('pmMonth').value=m;document.getElementById('pmStudentName').textContent=`${s.fullName} (${getGroupLabel(s.group)})`;document.getElementById('pmPeriodLabel').textContent=`Cuota: ${MONTHS[m-1]} ${y}`;document.getElementById('pmScholarship').checked=isS;document.getElementById('pmScholarshipAll').checked=!!s.scholarship;setSelectedPaymentMethod(ex?ex.method:'efectivo');document.getElementById('pmAmount').value=isS?0:(ex?ex.amount:(state.config.defaultFee??1500));document.getElementById('pmDate').value=ex?ex.date:getTodayISO();document.getElementById('pmNote').value=ex?(ex.note||''):'';document.getElementById('pmDeleteBtn').style.display=(ex||s.scholarship)?'inline-flex':'none';togglePaymentScholarship(true);document.getElementById('paymentModal').classList.add('open')}
function togglePaymentScholarship(k=false){const isS=document.getElementById('pmScholarship').checked,am=document.getElementById('pmAmount'),aw=document.getElementById('pmScholarshipAllWrap'),mw=document.getElementById('pmMethodWrap'),h=document.getElementById('pmAmountHint');if(isS){am.value=0;am.readOnly=true;aw.style.display='flex';mw.style.display='none';h.textContent='Costo anulado ($0).'}else{am.readOnly=false;aw.style.display='none';mw.style.display='flex';document.getElementById('pmScholarshipAll').checked=false;if(!k&&Number(am.value)===0)am.value=state.config.defaultFee??1500;h.textContent='Editable.'}}
function savePayment(e){e.preventDefault();const id=document.getElementById('pmStudentId').value,y=Number(document.getElementById('pmYear').value),m=Number(document.getElementById('pmMonth').value),isS=document.getElementById('pmScholarship').checked,fix=isS&&document.getElementById('pmScholarshipAll').checked,i=state.students.findIndex(x=>x.id===id);if(i>=0)state.students[i].scholarship=fix;state.payments[paymentKey(id,y,m)]={amount:isS?0:Number(document.getElementById('pmAmount').value),date:document.getElementById('pmDate').value,note:document.getElementById('pmNote').value.trim(),scholarship:isS,method:isS?'':getSelectedPaymentMethod()};saveState();closeModal('paymentModal');renderAll()}
function deletePayment(){const id=document.getElementById('pmStudentId').value,y=Number(document.getElementById('pmYear').value),m=Number(document.getElementById('pmMonth').value);delete state.payments[paymentKey(id,y,m)];const s=state.students.find(x=>x.id===id);if(s&&s.scholarship)s.scholarship=false;saveState();closeModal('paymentModal');renderAll()}

function setFieldHours(v){document.getElementById('flHours').value=v;updateFieldPreview()}
function updateFieldPreview(){const h=Number(document.getElementById('flHours').value||0),r=Number(document.getElementById('flRate').value||0);document.getElementById('flPreview').textContent=`Costo: ${formatMoney(Math.round(h*r))}`;document.querySelectorAll('#fieldForm .chip').forEach(c=>c.classList.toggle('active',Number(c.textContent.replace('h',''))===h))}
function resetFieldForm(){document.getElementById('flEditId').value='';document.getElementById('flFormTitle').textContent='⏱️ Registrar horas';document.getElementById('flDate').value=getTodayISO();document.getElementById('flHours').value=1;document.getElementById('flRate').value=state.config.fieldHourCost??1600;document.getElementById('flNote').value='';document.getElementById('flCancelBtn').style.display='none';document.getElementById('flSubmitBtn').textContent='+ Agregar Horas';updateFieldPreview()}
function saveFieldLog(e){e.preventDefault();const eid=document.getElementById('flEditId').value,en={id:eid||'fl_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),date:document.getElementById('flDate').value,hours:Number(document.getElementById('flHours').value),rate:Number(document.getElementById('flRate').value),note:document.getElementById('flNote').value.trim()};if(eid){const i=state.fieldLogs.findIndex(x=>x.id===eid);if(i>=0)state.fieldLogs[i]=en}else state.fieldLogs.push(en);const[y,m]=en.date.split('-').map(Number);if(y&&m){document.getElementById('fieldYearSelect').value=String(y);document.getElementById('fieldMonthSelect').value=String(m)}saveState();resetFieldForm();renderAll();showToast('✅ Horas guardadas.')}
function editFieldLog(id){const l=state.fieldLogs.find(x=>x.id===id);if(!l)return;document.getElementById('flEditId').value=l.id;document.getElementById('flFormTitle').textContent='✏️ Editar jornada';document.getElementById('flDate').value=l.date;document.getElementById('flHours').value=l.hours;document.getElementById('flRate').value=l.rate;document.getElementById('flNote').value=l.note||'';document.getElementById('flCancelBtn').style.display='inline-flex';document.getElementById('flSubmitBtn').textContent='Guardar';updateFieldPreview();document.getElementById('fieldForm').scrollIntoView({behavior:'smooth',block:'center'})}
function deleteFieldLog(id){if(!confirm('¿Eliminar registro?'))return;state.fieldLogs=state.fieldLogs.filter(x=>x.id!==id);saveState();renderAll()}
function toggleFieldMonthPaid(){const y=Number(document.getElementById('fieldYearSelect').value),m=Number(document.getElementById('fieldMonthSelect').value),k=`${y}_${m}`;if(state.fieldPaid[k]&&state.fieldPaid[k].paid)delete state.fieldPaid[k];else state.fieldPaid[k]={paid:true,date:getTodayISO()};saveState();renderField()}
function renderField(){
  const y=Number(document.getElementById('fieldYearSelect').value),m=Number(document.getElementById('fieldMonthSelect').value),fs=getMonthFieldStats(y,m),cs=getMonthCoachStats(y,m),coll=getMonthCollectedTotal(y,m),net=coll-fs.cost-cs.total,pb=document.getElementById('fieldPaidToggleBtn');
  if(fs.paidInfo&&fs.paidInfo.paid){pb.className='btn btn-sm btn-green';pb.textContent=`✅ Cancha Pagada (${formatDateAR(fs.paidInfo.date)})`}else{pb.className='btn btn-sm btn-outline';pb.textContent='⏳ Marcar Pagada'}
  document.getElementById('fieldKpiGrid').innerHTML=`<div class="kpi"><div class="kl">Horas (${MONTHS[m-1]})</div><div class="kv">${fs.hours} hs</div><div class="ks">${fs.logs.length} jornada(s)</div></div><div class="kpi orange"><div class="kl">Costo Cancha</div><div class="kv">${formatMoney(fs.cost)}</div><div class="ks">Base: ${formatMoney(state.config.fieldHourCost??1600)}/h</div></div><div class="kpi green"><div class="kl">Cuotas</div><div class="kv">${formatMoney(coll)}</div><div class="ks">Profes: ${formatMoney(cs.total)}</div></div><div class="kpi ${net>=0?'green':'red'}"><div class="kl">Saldo Neto</div><div class="kv">${formatMoney(net)}</div><div class="ks">Cuotas − Cancha − Profes</div></div>`;
  const cont=document.getElementById('fieldTableContainer');if(!fs.logs.length){cont.innerHTML=`<div class="es">Sin horas en ${MONTHS[m-1]} ${y}.</div>`;return}
  cont.innerHTML=`<table><thead><tr><th>Fecha</th><th>Horas</th><th>$/h</th><th>Subtotal</th><th>Detalle</th><th>Acciones</th></tr></thead><tbody>${fs.logs.map(l=>`<tr><td><strong>${formatDateAR(l.date)}</strong></td><td><span class="badge bg-b">${l.hours} hs</span></td><td>${formatMoney(l.rate)}</td><td><strong>${formatMoney(Math.round(Number(l.hours||0)*Number(l.rate||0)))}</strong></td><td><small style="color:var(--m);">${escapeHtml(l.note||'-')}</small></td><td><div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" onclick="editFieldLog('${l.id}')">✏️</button><button class="btn btn-danger btn-sm" onclick="deleteFieldLog('${l.id}')">🗑️</button></div></td></tr>`).join('')}</tbody></table>`;
}

function updateCoachMethodUI(){document.querySelectorAll('#trMethodWrap .mo').forEach(l=>l.classList.toggle('sel',l.querySelector('input').checked))}
function setCoachMethod(v){const m=normalizeMethod(v),t=['brou','itau','efectivo'].includes(m)?m:'efectivo';document.querySelectorAll('input[name="trMethod"]').forEach(r=>r.checked=r.value===t);updateCoachMethodUI()}
function getCoachMethod(){const c=document.querySelector('input[name="trMethod"]:checked');return c?c.value:'efectivo'}
function toggleCoachPaidFields(){document.getElementById('trMethodWrap').style.display=document.getElementById('trPaid').value==='true'?'flex':'none'}
function resetCoachForm(){document.getElementById('trEditId').value='';document.getElementById('trFormTitle').textContent='💵 Registrar / Modificar pago';document.getElementById('trName').value='';document.getElementById('trDate').value=getTodayISO();document.getElementById('trAmount').value='';document.getElementById('trPaid').value='true';setCoachMethod('efectivo');toggleCoachPaidFields();document.getElementById('trNote').value='';document.getElementById('trCancelBtn').style.display='none';document.getElementById('trSubmitBtn').textContent='+ Guardar Pago'}
function saveCoachLog(e){e.preventDefault();const eid=document.getElementById('trEditId').value,isP=document.getElementById('trPaid').value==='true',en={id:eid||'tr_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),name:document.getElementById('trName').value.trim(),date:document.getElementById('trDate').value,amount:Number(document.getElementById('trAmount').value),paid:isP,method:isP?getCoachMethod():'',note:document.getElementById('trNote').value.trim()};if(eid){const i=state.coachLogs.findIndex(x=>x.id===eid);if(i>=0)state.coachLogs[i]=en}else state.coachLogs.push(en);const[y,m]=en.date.split('-').map(Number);if(y&&m){document.getElementById('coachYearSelect').value=String(y);document.getElementById('coachMonthSelect').value=String(m)}saveState();resetCoachForm();renderAll();showToast('✅ Pago guardado.')}
function editCoachLog(id,fp=false){const l=state.coachLogs.find(x=>x.id===id);if(!l)return;document.getElementById('trEditId').value=l.id;document.getElementById('trFormTitle').textContent='✏️ Modificar pago';document.getElementById('trName').value=l.name||'';document.getElementById('trDate').value=l.date||getTodayISO();document.getElementById('trAmount').value=l.amount??0;const p=fp?true:!!l.paid;document.getElementById('trPaid').value=p?'true':'false';setCoachMethod(l.method||'efectivo');toggleCoachPaidFields();document.getElementById('trNote').value=l.note||'';document.getElementById('trCancelBtn').style.display='inline-flex';document.getElementById('trSubmitBtn').textContent='Guardar';document.getElementById('coachForm').scrollIntoView({behavior:'smooth',block:'center'})}
function deleteCoachLog(id){if(!confirm('¿Eliminar registro?'))return;state.coachLogs=state.coachLogs.filter(x=>x.id!==id);saveState();renderAll()}
function copyPrevMonthCoaches(){const y=Number(document.getElementById('coachYearSelect').value),m=Number(document.getElementById('coachMonthSelect').value),py=m===1?y-1:y,pm=m===1?12:m-1,pl=getMonthCoachStats(py,pm).logs;if(!pl.length)return alert(`Sin datos en ${MONTHS[pm-1]} ${py}.`);if(!confirm(`¿Copiar ${pl.length} de ${MONTHS[pm-1]} como pendientes?`))return;const n=new Date(),dd=(n.getFullYear()===y&&n.getMonth()+1===m)?getTodayISO():`${y}-${String(m).padStart(2,'0')}-01`;pl.forEach((l,i)=>state.coachLogs.push({id:'tr_'+Date.now()+'_'+i+'_'+Math.random().toString(36).slice(2,5),name:l.name,date:dd,amount:Number(l.amount||0),paid:false,method:'',note:l.note||''}));saveState();renderAll();showToast('✅ Copiados como pendientes.')}
function renderCoaches(){
  const un=[...new Set(state.coachLogs.map(l=>l.name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));document.getElementById('coachNamesList').innerHTML=un.map(n=>`<option value="${escapeHtml(n)}">`).join('');
  const y=Number(document.getElementById('coachYearSelect').value),m=Number(document.getElementById('coachMonthSelect').value),cs=getMonthCoachStats(y,m),fs=getMonthFieldStats(y,m),coll=getMonthCollectedTotal(y,m),net=coll-fs.cost-cs.total;
  document.getElementById('coachKpiGrid').innerHTML=`<div class="kpi purple"><div class="kl">Total (${MONTHS[m-1]})</div><div class="kv">${formatMoney(cs.total)}</div><div class="ks">${cs.logs.length} reg.</div></div><div class="kpi green"><div class="kl">Pagado</div><div class="kv">${formatMoney(cs.paidTotal)}</div></div><div class="kpi red"><div class="kl">Pendiente</div><div class="kv">${formatMoney(cs.pendingTotal)}</div></div><div class="kpi ${net>=0?'green':'red'}"><div class="kl">Saldo Neto</div><div class="kv">${formatMoney(net)}</div><div class="ks">Cuotas − Cancha − Profes</div></div>`;
  const cont=document.getElementById('coachTableContainer');if(!cs.logs.length){cont.innerHTML=`<div class="es">Sin pagos en ${MONTHS[m-1]} ${y}.</div>`;return}
  cont.innerHTML=`<table><thead><tr><th>Entrenador</th><th>Fecha</th><th>Estado</th><th>Cuenta</th><th>Monto</th><th>Detalle</th><th>Acciones</th></tr></thead><tbody>${cs.logs.map(l=>`<tr><td><strong>${escapeHtml(l.name)}</strong></td><td>${formatDateAR(l.date)}</td><td>${l.paid?'<span class="badge bg-g">Pagado</span>':'<span class="badge bg-r">Pendiente</span>'}</td><td>${l.paid?getMethodBadgeHtml(l.method):'-'}</td><td><strong>${formatMoney(l.amount)}</strong></td><td><small style="color:var(--m);">${escapeHtml(l.note||'-')}</small></td><td><div style="display:flex;gap:6px;">${!l.paid?`<button class="btn btn-primary btn-sm" onclick="editCoachLog('${l.id}',true)">💵</button>`:''}<button class="btn btn-outline btn-sm" onclick="editCoachLog('${l.id}')">✏️</button><button class="btn btn-danger btn-sm" onclick="deleteCoachLog('${l.id}')">🗑️</button></div></td></tr>`).join('')}</tbody></table>`;
}

const REPORT_COLUMNS={
  fullName:{label:'Nombre Completo',get:s=>s.fullName},group:{label:'Grupo',get:s=>getGroupLabel(s.group),html:s=>getGroupBadgeHtml(s.group)},
  age:{label:'Edad',get:s=>{const a=calcAge(s.birthDate);return a!==null?`${a} años`:'-'}},birthDate:{label:'Fecha Nac.',get:s=>formatDateAR(s.birthDate)},
  joinDate:{label:'Ingreso',get:s=>formatJoinDate(s.joinDate)},medicalExpiry:{label:'Venc. Aptitud',get:s=>formatDateAR(s.medicalExpiry)},
  healthInfo:{label:'Mutualista / Emerg.',get:s=>[s.mutualista,s.emergencia].filter(Boolean).join(' / ')||'-'},
  guardian:{label:'Padre, madre o tutor',get:s=>[s.guardian,s.phone].filter(Boolean).join(' - ')||'-'},
  guardian2:{label:'Otro adulto',get:s=>[s.guardian2,s.phone2].filter(Boolean).join(' - ')||'-'},
  imageConsent:{label:'Der. Imagen',get:s=>s.imageConsent?'Sí (Redes)':'No',html:s=>`<span class="badge ${s.imageConsent?'bg-b':'bg-gr'}">${s.imageConsent?'📸 Sí':'🚫 No'}</span>`},
  currentFee:{label:'Cuota Mes',get:s=>{const n=new Date(),f=getMonthFeeStatus(s,n.getFullYear(),n.getMonth()+1);return f.status==='paid'?`Pagado (${formatMoney(f.pay.amount)})`:(f.status==='scholarship'?'Becado ($0)':'Pendiente')},html:s=>{const n=new Date(),f=getMonthFeeStatus(s,n.getFullYear(),n.getMonth()+1);return f.status==='paid'?`<span class="badge bg-g">Pagado (${formatMoney(f.pay.amount)})</span>`:(f.status==='scholarship'?'<span class="badge bg-p">🎓 Becado ($0)</span>':'<span class="badge bg-r">Pendiente</span>')}},
  paymentMethod:{label:'Cuenta',get:s=>{const n=new Date(),f=getMonthFeeStatus(s,n.getFullYear(),n.getMonth()+1);return f.status==='paid'?getMethodLabel(f.pay.method):(f.status==='scholarship'?'Exonerado':'-')},html:s=>{const n=new Date(),f=getMonthFeeStatus(s,n.getFullYear(),n.getMonth()+1);return f.status==='paid'?getMethodBadgeHtml(f.pay.method):(f.status==='scholarship'?'<span class="badge bg-gr">Exonerado</span>':'-')}}
};
function getFilteredReportData(){
  const cols=Array.from(document.querySelectorAll('#reportColumnsBox input:checked')).map(c=>c.value),gf=document.getElementById('repGroupFilter').value||'all',ff=document.getElementById('repFeeFilter').value||'all',mf=document.getElementById('repMethodFilter').value||'all',sort=document.getElementById('repSort').value,minA=document.getElementById('repMinAge').value!==''?Number(document.getElementById('repMinAge').value):null,maxA=document.getElementById('repMaxAge').value!==''?Number(document.getElementById('repMaxAge').value):null,medF=document.getElementById('repMedFilter').value,actF=document.getElementById('repActiveFilter').value,now=new Date(),cy=now.getFullYear(),cm=now.getMonth()+1;
  const list=state.students.filter(s=>{if(actF==='active'&&s.active===false)return false;if(!matchesGroupFilter(s,gf))return false;const f=getMonthFeeStatus(s,cy,cm);if(ff!=='all'&&f.status!==ff)return false;if(mf!=='all'&&(f.status!=='paid'||normalizeMethod(f.pay.method)!==mf))return false;const ag=calcAge(s.birthDate);if(minA!==null&&(ag===null||ag<minA))return false;if(maxA!==null&&(ag===null||ag>maxA))return false;if(medF!=='all'&&getMedicalStatus(s.medicalExpiry).code!==medF)return false;return true}).sort((a,b)=>{if(sort==='name_asc')return(a.fullName||'').localeCompare(b.fullName||'','es');if(sort==='name_desc')return(b.fullName||'').localeCompare(a.fullName||'','es');if(sort==='age_asc')return(calcAge(a.birthDate)??999)-(calcAge(b.birthDate)??999);if(sort==='age_desc')return(calcAge(b.birthDate)??-1)-(calcAge(a.birthDate)??-1);if(sort==='dob_asc')return(a.birthDate||'9999').localeCompare(b.birthDate||'9999');if(sort==='join_desc')return(b.joinDate||'').localeCompare(a.joinDate||'');if(sort==='join_asc')return(a.joinDate||'9999').localeCompare(b.joinDate||'9999');if(sort==='med_asc')return(a.medicalExpiry||'9999').localeCompare(b.medicalExpiry||'9999');return 0});
  return{selectedCols:cols,list};
}
function renderReport(){
  const{selectedCols,list}=getFilteredReportData(),th=document.getElementById('reportHead'),tb=document.getElementById('reportBody');
  document.getElementById('printSubtitle').textContent=`Listado (${list.length}) — ${formatDateAR(getTodayISO())}`;document.getElementById('reportCount').textContent=`Mostrando ${list.length} niño(s)`;
  if(!selectedCols.length){th.innerHTML='';tb.innerHTML=`<tr><td class="es">Elegí un parámetro.</td></tr>`;return}
  th.innerHTML=`<tr>${selectedCols.map(c=>`<th>${REPORT_COLUMNS[c].label}</th>`).join('')}</tr>`;
  tb.innerHTML=list.length?list.map(s=>`<tr>${selectedCols.map(c=>`<td>${REPORT_COLUMNS[c].html?REPORT_COLUMNS[c].html(s):escapeHtml(REPORT_COLUMNS[c].get(s))}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${selectedCols.length}" class="es">Sin resultados.</td></tr>`;
}
function exportReportCSV(){const{selectedCols,list}=getFilteredReportData();if(!selectedCols.length||!list.length)return alert('Sin datos.');const esc=v=>`"${String(v??'').replace(/"/g,'""')}"`,csv='\uFEFF'+[selectedCols.map(c=>esc(REPORT_COLUMNS[c].label)).join(','),...list.map(s=>selectedCols.map(c=>esc(REPORT_COLUMNS[c].get(s))).join(','))].join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));a.download=`listado-quiero-futbol-${getTodayISO()}.csv`;a.click()}

function handleLogoUpload(e){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>{const i=new Image();i.onload=()=>{const m=280;let w=i.width,h=i.height;if(w>m||h>m){if(w>h){h=Math.round(h*m/w);w=m}else{w=Math.round(w*m/h);h=m}}const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);state.config.logoDataUrl=c.toDataURL('image/png');saveState();applyBranding();showToast('✅ Escudo subido. Podés retocarlo en "Editar Escudo".')};i.src=ev.target.result};r.readAsDataURL(f)}
function resetDefaultLogo(){state.config.logoDataUrl=null;saveState();applyBranding();showToast('Escudo restaurado.')}
function saveConfig(){state.config.schoolName=document.getElementById('cfgSchoolName').value.trim()||'Quiero Fútbol';state.config.defaultFee=Number(document.getElementById('cfgDefaultFee').value)||0;state.config.fieldHourCost=Number(document.getElementById('cfgFieldCost').value)||0;state.config.distributorPhone=document.getElementById('cfgDistPhone').value.trim();state.config.groups=[document.getElementById('cfgGroup1').value.trim()||'Grupo 1 (Menores)',document.getElementById('cfgGroup2').value.trim()||'Grupo 2 (Mayores)'];saveState();applyBranding();if(!document.getElementById('flEditId').value)resetFieldForm();renderAll();showToast('✅ Configuración guardada.')}
function exportBackup(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download=`respaldo-quiero-futbol-${getTodayISO()}.json`;a.click()}
function importBackup(e){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>{try{const imp=JSON.parse(ev.target.result);if(!imp.students||!imp.payments)throw new Error();if(!confirm('¿Reemplazar datos actuales?'))return;state=normalizeState(imp);saveState();applyBranding();resetFieldForm();resetCoachForm();resetGearForm();renderAll();showToast('✅ Respaldo restaurado.')}catch(err){alert('❌ Archivo inválido.')}};r.readAsText(f);e.target.value=''}
function openModal(id){document.getElementById(id).classList.add('open')}
function closeModal(id){document.getElementById(id).classList.remove('open')}
document.querySelectorAll('.mb').forEach(b=>b.addEventListener('click',e=>{if(e.target===b)b.classList.remove('open')}));

initApp();
