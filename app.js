const API_URL = 'https://psqirjistwghakjnymtw.supabase.co/functions/v1/bl3-salary-api';
const ACCESS_KEY = 'bl3_salary_access_code_v2';
const SETTINGS_KEY = 'bl3_salary_settings_v2';

const $ = (id) => document.getElementById(id);
const today = () => new Date().toISOString().slice(0,10);
const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const digits = (phone='') => phone.replace(/[^\d]/g,'');

let state = { workers: [], payments: [], settings: loadSettings() };
let confirmCallback = null;
let deferredInstallPrompt = null;
let accessCode = localStorage.getItem(ACCESS_KEY) || '';
let syncing = false;

function loadSettings(){
  try { return {siteName:'Bolebole 3',currency:'FC',...(JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}'))}; }
  catch { return {siteName:'Bolebole 3',currency:'FC'}; }
}
function saveSettings(){ localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)); }
function money(n){ return `${new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(Number(n)||0)} ${state.settings.currency}`; }
function formatDate(d){ if(!d)return ''; const [y,m,day]=d.split('-'); return `${day}/${m}/${y}`; }
function getWorker(id){ return state.workers.find(w=>w.id===id); }
function workerCode(w){ return `EMP-${String(w.employeeNo || 0).padStart(3,'0')}`; }
function paymentNo(p){
  const ordered=state.payments.slice().sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)));
  return String(ordered.findIndex(x=>x.id===p.id)+1).padStart(3,'0');
}
function toast(msg){
  const el=$('toast'); if(!el)return; el.textContent=msg; el.classList.add('show');
  clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove('show'),2400);
}
function switchView(view){
  document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id===view));
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.view===view));
}

async function api(action, payload={}){
  const res = await fetch(API_URL, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({accessCode,action,...payload})
  });
  let data={}; try{ data=await res.json(); }catch{}
  if(res.status===401){ logout(false); throw new Error('Code d’accès incorrect'); }
  if(!res.ok) throw new Error(data.error || `Erreur serveur (${res.status})`);
  return data;
}
function mapWorker(w){ return {id:w.id,employeeNo:w.employee_no,name:w.name,phone:w.phone,note:w.note||'',createdAt:w.created_at,updatedAt:w.updated_at}; }
function mapPayment(p){ return {id:p.id,workerId:p.worker_id,amount:Number(p.amount),currency:p.currency||'FC',date:p.payment_date,status:p.status,observation:p.observation||'',createdAt:p.created_at,updatedAt:p.updated_at}; }
async function syncData(silent=false){
  if(!accessCode || syncing) return;
  syncing=true;
  try{
    const data=await api('list');
    state.workers=(data.workers||[]).map(mapWorker);
    state.payments=(data.payments||[]).map(mapPayment);
    renderAll();
    if(!silent) toast('Données synchronisées');
  }catch(e){ if(!silent) toast(e.message); }
  finally{ syncing=false; }
}

function injectAccessUI(){
  const style=document.createElement('style');
  style.textContent=`
    .access-overlay{position:fixed;inset:0;background:#f4f7fb;z-index:99999;display:grid;place-items:center;padding:20px}
    .access-box{width:min(430px,100%);background:#fff;border:1px solid #e4e7ec;border-radius:22px;padding:24px;box-shadow:0 20px 60px rgba(16,24,40,.14)}
    .access-box h2{margin:4px 0 8px;font-size:1.55rem}.access-box p{color:#667085;margin:0 0 18px;line-height:1.45}
    .access-box input{font-size:1.05rem;text-transform:uppercase}.access-box .btn{width:100%;margin-top:10px}
    .sync-pill{position:fixed;right:14px;bottom:14px;z-index:1000;background:#101828;color:white;border-radius:999px;padding:7px 10px;font-size:.75rem;opacity:.9}
  `;
  document.head.appendChild(style);
  const overlay=document.createElement('div'); overlay.id='accessOverlay'; overlay.className='access-overlay hidden';
  overlay.innerHTML=`<div class="access-box"><div class="eyebrow">BOLEBOLE 3</div><h2>Accès au registre des salaires</h2><p>Entrez le code d’accès partagé. Les données sont synchronisées entre les téléphones autorisés.</p><input id="accessCodeInput" type="password" autocomplete="current-password" placeholder="Code d’accès"><button id="accessLoginBtn" class="btn primary">Ouvrir le registre</button><div id="accessError" style="color:#b42318;margin-top:10px;font-size:.88rem"></div></div>`;
  document.body.appendChild(overlay);
  const pill=document.createElement('div'); pill.id='syncPill'; pill.className='sync-pill hidden'; pill.textContent='☁ Synchronisé'; document.body.appendChild(pill);
  $('accessLoginBtn').onclick=loginFromOverlay;
  $('accessCodeInput').addEventListener('keydown',e=>{if(e.key==='Enter')loginFromOverlay();});

  const settingsCard=$('settings')?.querySelector('.card:last-of-type');
  if(settingsCard){
    const row=document.createElement('div'); row.className='tool-grid'; row.style.marginTop='14px';
    row.innerHTML='<button class="btn" id="syncNowBtn">Synchroniser maintenant</button><button class="btn danger-outline" id="logoutBtn">Déconnexion</button>';
    settingsCard.appendChild(row);
    $('syncNowBtn').onclick=()=>syncData(false); $('logoutBtn').onclick=()=>logout(true);
  }
  if($('clearBtn')) $('clearBtn').textContent='Effacer toutes les données partagées';
}
async function loginFromOverlay(){
  const input=$('accessCodeInput'); const err=$('accessError');
  const candidate=(input.value||'').trim().toUpperCase(); if(!candidate)return;
  $('accessLoginBtn').disabled=true; $('accessLoginBtn').textContent='Connexion…'; err.textContent='';
  accessCode=candidate;
  try{
    await api('ping');
    localStorage.setItem(ACCESS_KEY,accessCode);
    $('accessOverlay').classList.add('hidden'); $('syncPill').classList.remove('hidden');
    await syncData(true); toast('Registre partagé connecté');
  }catch(e){ err.textContent=e.message; accessCode=''; }
  finally{ $('accessLoginBtn').disabled=false; $('accessLoginBtn').textContent='Ouvrir le registre'; }
}
function logout(showToast=true){
  localStorage.removeItem(ACCESS_KEY); accessCode=''; state.workers=[]; state.payments=[]; renderAll();
  $('accessOverlay')?.classList.remove('hidden'); $('syncPill')?.classList.add('hidden');
  if(showToast) toast('Déconnecté');
}
async function bootAuth(){
  injectAccessUI();
  if(!accessCode){ $('accessOverlay').classList.remove('hidden'); return; }
  try{ await api('ping'); $('syncPill').classList.remove('hidden'); await syncData(true); }
  catch{ logout(false); }
}

function whatsappMessage(p){
  const w=getWorker(p.workerId); if(!w)return '';
  const status=p.status==='paid'?'a été payé':'est en attente';
  const obs=p.observation?` Observation: ${p.observation}.`:'';
  return `Bonjour ${w.name}. Votre paiement de ${money(p.amount)} ${status} pour le ${formatDate(p.date)}.${obs} Site: ${state.settings.siteName}. Merci.`;
}
function openWhatsApp(p){
  const w=getWorker(p.workerId); if(!w)return toast('Travailleur introuvable');
  const phone=digits(w.phone); if(!phone)return toast('Numéro WhatsApp invalide');
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(whatsappMessage(p))}`,'_blank','noopener');
}

function renderDashboard(){
  const paid=state.payments.filter(p=>p.status==='paid').reduce((s,p)=>s+Number(p.amount||0),0);
  const pending=state.payments.filter(p=>p.status==='pending').reduce((s,p)=>s+Number(p.amount||0),0);
  $('statWorkers').textContent=state.workers.length; $('statTotal').textContent=money(paid+pending); $('statPaid').textContent=money(paid); $('statPending').textContent=money(pending);
  const recent=state.payments.slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,6);
  $('recentPayments').innerHTML=recent.length?recent.map(p=>{const w=getWorker(p.workerId);return `<div class="list-item"><div><strong>${esc(w?.name||'Travailleur supprimé')}</strong><small>${formatDate(p.date)} · ${esc(p.observation||'Sans observation')}</small></div><div><strong>${money(p.amount)}</strong><span class="badge ${p.status}">${p.status==='paid'?'Payé':'En attente'}</span></div></div>`}).join(''):'<div class="empty">Aucun paiement enregistré.</div>';
}
function renderWorkers(){
  const q=$('workerSearch').value.trim().toLowerCase();
  const workers=state.workers.filter(w=>[w.name,w.phone,w.note].join(' ').toLowerCase().includes(q));
  $('workersEmpty').classList.toggle('hidden',workers.length>0);
  $('workersList').innerHTML=workers.map(w=>{const totals=state.payments.filter(p=>p.workerId===w.id);const paid=totals.filter(p=>p.status==='paid').reduce((s,p)=>s+Number(p.amount||0),0);return `<article class="worker-card"><div class="worker-id">${workerCode(w)}</div><h3>${esc(w.name)}</h3><div class="worker-meta">${esc(w.phone)}${w.note?`<br>${esc(w.note)}`:''}<br>${totals.length} paiement(s) · ${money(paid)} payé</div><div class="actions"><button class="btn mini" data-action="pay-worker" data-id="${w.id}">Payer</button><button class="btn mini" data-action="edit-worker" data-id="${w.id}">Modifier</button><button class="btn mini danger-outline" data-action="delete-worker" data-id="${w.id}">Supprimer</button></div></article>`}).join('');
}
function renderPaymentWorkerOptions(){
  const current=$('paymentWorker').value;
  $('paymentWorker').innerHTML='<option value="">Choisir...</option>'+state.workers.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(w=>`<option value="${w.id}">${workerCode(w)} — ${esc(w.name)}</option>`).join('');
  if(state.workers.some(w=>w.id===current))$('paymentWorker').value=current;
}
function renderPayments(){
  const q=$('paymentSearch').value.trim().toLowerCase(),sf=$('statusFilter').value;
  const payments=state.payments.slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).filter(p=>{const w=getWorker(p.workerId);return [w?.name,w?.phone,p.observation,p.amount,p.date].join(' ').toLowerCase().includes(q)&&(sf==='all'||p.status===sf)});
  $('paymentsEmpty').classList.toggle('hidden',payments.length>0);
  $('paymentsTable').innerHTML=payments.map(p=>{const w=getWorker(p.workerId);return `<tr><td>${paymentNo(p)}</td><td><strong>${esc(w?.name||'Travailleur supprimé')}</strong></td><td>${money(p.amount)}</td><td>${esc(w?.phone||'—')}</td><td>${esc(p.observation||'—')}</td><td>${formatDate(p.date)}</td><td><span class="badge ${p.status}">${p.status==='paid'?'Payé':'En attente'}</span></td><td><div class="actions"><button class="btn mini whatsapp" data-action="whatsapp" data-id="${p.id}">WhatsApp</button><button class="btn mini" data-action="edit-payment" data-id="${p.id}">Modifier</button><button class="btn mini danger-outline" data-action="delete-payment" data-id="${p.id}">Suppr.</button></div></td></tr>`}).join('');
}
function renderSettings(){ $('siteNameInput').value=state.settings.siteName; $('currencyInput').value=state.settings.currency; }
function renderAll(){ renderDashboard();renderPaymentWorkerOptions();renderPayments();renderWorkers();renderSettings(); }

function openWorker(id=null){
  $('workerForm').reset();$('workerEditId').value='';$('workerDialogTitle').textContent=id?'Modifier travailleur':'Nouveau travailleur';
  if(id){const w=getWorker(id);if(!w)return;$('workerEditId').value=w.id;$('workerName').value=w.name;$('workerPhone').value=w.phone;$('workerNote').value=w.note||'';}
  $('workerDialog').showModal();
}
function openPayment(id=null,workerId=null){
  if(!state.workers.length){toast('Ajoutez d’abord un travailleur');return openWorker();}
  $('paymentForm').reset();$('paymentEditId').value='';$('paymentDate').value=today();$('paymentStatus').value='paid';renderPaymentWorkerOptions();$('paymentDialogTitle').textContent=id?'Modifier paiement':'Nouveau paiement';
  if(id){const p=state.payments.find(x=>x.id===id);if(!p)return;$('paymentEditId').value=p.id;$('paymentWorker').value=p.workerId;$('paymentAmount').value=p.amount;$('paymentDate').value=p.date;$('paymentStatus').value=p.status;$('paymentObservation').value=p.observation||'';} else if(workerId){$('paymentWorker').value=workerId;}
  $('paymentDialog').showModal();
}
function askConfirm(title,text,cb){$('confirmTitle').textContent=title;$('confirmText').textContent=text;confirmCallback=cb;$('confirmDialog').showModal();}

$('workerForm').addEventListener('submit',async e=>{
  if(e.submitter?.value==='cancel')return;e.preventDefault();
  const name=$('workerName').value.trim(),phone=$('workerPhone').value.trim(),note=$('workerNote').value.trim(),id=$('workerEditId').value;
  if(!name||!phone)return toast('Nom et téléphone obligatoires');
  try{await api('upsert_worker',{worker:{id:id||undefined,name,phone,note}});$('workerDialog').close();await syncData(true);toast(id?'Travailleur modifié':'Travailleur ajouté');}catch(err){toast(err.message);}
});
$('paymentForm').addEventListener('submit',async e=>{
  if(e.submitter?.value==='cancel')return;e.preventDefault();
  const workerId=$('paymentWorker').value,amount=Number($('paymentAmount').value),date=$('paymentDate').value,status=$('paymentStatus').value,observation=$('paymentObservation').value.trim(),id=$('paymentEditId').value;
  if(!workerId||!date||!(amount>=0))return toast('Complétez les champs obligatoires');
  try{const out=await api('upsert_payment',{payment:{id:id||undefined,worker_id:workerId,amount,currency:state.settings.currency,payment_date:date,status,observation}});$('paymentDialog').close();await syncData(true);toast(id?'Paiement modifié':'Paiement enregistré');const payment=mapPayment(out.payment);if(status==='paid')setTimeout(()=>askConfirm('Envoyer le reçu WhatsApp ?','Le paiement est enregistré. Voulez-vous ouvrir WhatsApp avec le message déjà préparé ?',()=>openWhatsApp(payment)),120);}catch(err){toast(err.message);}
});
$('confirmActionBtn').addEventListener('click',e=>{e.preventDefault();$('confirmDialog').close();const cb=confirmCallback;confirmCallback=null;cb?.();});

document.addEventListener('click',e=>{
  const tab=e.target.closest('.tab');if(tab)return switchView(tab.dataset.view);
  const b=e.target.closest('[data-action]');if(!b)return;const {action,id}=b.dataset;
  if(action==='whatsapp'){const p=state.payments.find(x=>x.id===id);if(p)openWhatsApp(p);}
  if(action==='edit-payment')openPayment(id);
  if(action==='delete-payment')askConfirm('Supprimer ce paiement ?','Il sera supprimé pour tous les téléphones connectés.',async()=>{try{await api('delete_payment',{id});await syncData(true);toast('Paiement supprimé');}catch(e){toast(e.message);}});
  if(action==='pay-worker')openPayment(null,id);
  if(action==='edit-worker')openWorker(id);
  if(action==='delete-worker'){const count=state.payments.filter(p=>p.workerId===id).length;askConfirm('Supprimer ce travailleur ?',count?`Il a ${count} paiement(s). Ils seront aussi supprimés pour tous les utilisateurs.`:'Cette opération ne peut pas être annulée.',async()=>{try{await api('delete_worker',{id});await syncData(true);toast('Travailleur supprimé');}catch(e){toast(e.message);}});}
});

$('newWorkerBtn').onclick=()=>openWorker();$('quickWorkerBtn').onclick=()=>openWorker();$('newPaymentBtn').onclick=()=>openPayment();$('quickPaymentBtn').onclick=()=>openPayment();
$('paymentSearch').addEventListener('input',renderPayments);$('statusFilter').addEventListener('change',renderPayments);$('workerSearch').addEventListener('input',renderWorkers);
function download(filename,content,type='text/plain'){const blob=new Blob([content],{type});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();URL.revokeObjectURL(a.href);}
$('exportCsvBtn').onclick=()=>{const rows=[['Numéro','Noms','Montant','Devise','Numéro téléphone','Observation','Date','Statut']];state.payments.slice().sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))).forEach(p=>{const w=getWorker(p.workerId);rows.push([paymentNo(p),w?.name||'',p.amount,state.settings.currency,w?.phone||'',p.observation||'',p.date,p.status==='paid'?'Payé':'En attente'])});const csv='\ufeff'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(';')).join('\n');download(`salaires_${today()}.csv`,csv,'text/csv;charset=utf-8');toast('CSV exporté');};
$('backupBtn').onclick=()=>{download(`sauvegarde_salaires_${today()}.json`,JSON.stringify({workers:state.workers,payments:state.payments,settings:state.settings},null,2),'application/json');toast('Sauvegarde créée');};
$('restoreInput').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!Array.isArray(data.workers)||!Array.isArray(data.payments))throw new Error('Fichier invalide');const map=new Map();for(const w of data.workers){const out=await api('upsert_worker',{worker:{name:w.name,phone:w.phone,note:w.note||''}});map.set(w.id,out.worker.id);}for(const p of data.payments){const wid=map.get(p.workerId)||p.worker_id;if(!wid)continue;await api('upsert_payment',{payment:{worker_id:wid,amount:p.amount,currency:p.currency||state.settings.currency,payment_date:p.date||p.payment_date,status:p.status||'paid',observation:p.observation||''}});}await syncData(true);toast('Sauvegarde importée dans le registre partagé');}catch(err){toast(err.message||'Fichier invalide');}e.target.value='';});
$('clearBtn').onclick=()=>askConfirm('Effacer TOUTES les données partagées ?','Cette action supprimera les travailleurs et paiements pour tous les téléphones. Faites une sauvegarde avant.',async()=>{try{for(const w of [...state.workers])await api('delete_worker',{id:w.id});await syncData(true);toast('Toutes les données ont été effacées');}catch(e){toast(e.message);}});
$('saveSettingsBtn').onclick=()=>{state.settings.siteName=$('siteNameInput').value.trim()||'Bolebole 3';state.settings.currency=$('currencyInput').value;saveSettings();renderAll();toast('Configuration enregistrée sur cet appareil');};

window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;$('installBtn').classList.remove('hidden');});
$('installBtn').onclick=async()=>{if(!deferredInstallPrompt)return;deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;$('installBtn').classList.add('hidden');};
window.addEventListener('focus',()=>syncData(true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncData(true);});
setInterval(()=>syncData(true),15000);

renderAll();
bootAuth();
