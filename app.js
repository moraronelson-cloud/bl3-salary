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
let currentRole = 'admin';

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
function mapPayment(p){ return {
  id:p.id,workerId:p.worker_id,amount:Number(p.amount),currency:p.currency||'FC',
  date:p.payment_date,status:p.status,observation:p.observation||'',
  paymentReference:p.payment_reference||'',processedBy:p.processed_by||'',
  processedAt:p.processed_at||null,createdAt:p.created_at,updatedAt:p.updated_at
}; }
async function syncData(silent=false){
  if(!accessCode || syncing) return;
  syncing=true;
  try{
    const data=await api('list');
    currentRole=data.role||currentRole;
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

  const dlg=document.createElement('dialog');
  dlg.id='processDialog';
  dlg.innerHTML=`<form method="dialog" class="modal-card">
    <div class="modal-head"><div><span class="eyebrow">COMPTABILITÉ</span><h2>Traiter le paiement</h2></div>
    <button class="icon-btn" type="button" data-close-dialog="processDialog" aria-label="Fermer">×</button></div>
    <input type="hidden" id="processPaymentId">
    <div class="form-grid one">
      <label>Statut<select id="processStatus"><option value="paid">Payé</option><option value="pending">En attente</option><option value="failed">Échec</option></select></label>
      <label>Référence / transaction<input id="processReference" placeholder="Ex. Référence banque / mobile money"></label>
      <label>Traité par<input id="processBy" placeholder="Nom du comptable"></label>
    </div>
    <div class="modal-actions"><button class="btn" type="button" data-close-dialog="processDialog">Annuler</button>
    <button class="btn primary" type="button" id="processSaveBtn">Enregistrer</button></div>
  </form>`;
  document.body.appendChild(dlg);
  $('processSaveBtn').onclick=saveProcessedPayment;
}
async function loginFromOverlay(){
  const input=$('accessCodeInput'); const err=$('accessError');
  const candidate=(input.value||'').trim().toUpperCase(); if(!candidate)return;
  $('accessLoginBtn').disabled=true; $('accessLoginBtn').textContent='Connexion…'; err.textContent='';
  accessCode=candidate;
  try{
    const auth=await api('ping');
    currentRole=auth.role||'admin';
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
  try{ const auth=await api('ping'); currentRole=auth.role||'admin'; $('syncPill').classList.remove('hidden'); await syncData(true); }
  catch{ logout(false); }
}


function applyRoleUI(){
  const accountant=currentRole==='accountant';
  ['newWorkerBtn','quickWorkerBtn','newPaymentBtn','quickPaymentBtn','clearBtn','saveSettingsBtn'].forEach(id=>{
    const el=$(id); if(el) el.classList.toggle('hidden',accountant);
  });
  const workerTab=document.querySelector('.tab[data-view="workers"]');
  if(workerTab) workerTab.classList.toggle('hidden',accountant);
  if(accountant && document.querySelector('#workers.view.active')) switchView('payments');
  const pill=$('syncPill');
  if(pill) pill.textContent=accountant?'☁ Comptable · Synchronisé':'☁ Admin · Synchronisé';
}
function openProcessPayment(id){
  const p=state.payments.find(x=>x.id===id); if(!p)return;
  $('processPaymentId').value=p.id;
  $('processStatus').value=p.status==='failed'?'failed':p.status;
  $('processReference').value=p.paymentReference||'';
  $('processBy').value=p.processedBy||'';
  $('processDialog').showModal();
}
async function saveProcessedPayment(){
  const id=$('processPaymentId').value;
  const status=$('processStatus').value;
  const paymentReference=$('processReference').value.trim();
  const processedBy=$('processBy').value.trim();
  if(status==='paid' && !paymentReference) return toast('Ajoutez la référence du paiement');
  if(!processedBy) return toast('Ajoutez le nom du comptable');
  try{
    const out=await api('process_payment',{id,status,paymentReference,processedBy});
    $('processDialog').close();
    await syncData(true);
    toast(status==='paid'?'Paiement marqué payé':status==='failed'?'Paiement marqué échec':'Paiement remis en attente');
    const payment=mapPayment(out.payment);
    if(status==='paid') setTimeout(()=>askConfirm('Envoyer le reçu WhatsApp ?','Le paiement est traité. Voulez-vous ouvrir WhatsApp avec le reçu préparé ?',()=>openWhatsApp(payment)),120);
  }catch(e){toast(e.message);}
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
  $('workersList').innerHTML=workers.map(w=>{
    const totals=state.payments.filter(p=>p.workerId===w.id);
    const paid=totals.filter(p=>p.status==='paid').reduce((sum,p)=>sum+Number(p.amount||0),0);
    const actions=currentRole==='admin'
      ? `<div class="actions"><button class="btn mini" data-action="pay-worker" data-id="${w.id}">Payer</button><button class="btn mini" data-action="edit-worker" data-id="${w.id}">Modifier</button><button class="btn mini danger-outline" data-action="delete-worker" data-id="${w.id}">Supprimer</button></div>`
      : '';
    return `<article class="worker-card"><div class="worker-id">${workerCode(w)}</div><h3>${esc(w.name)}</h3><div class="worker-meta">${esc(w.phone)}${w.note?`<br>${esc(w.note)}`:''}<br>${totals.length} paiement(s) · ${money(paid)} payé</div>${actions}</article>`;
  }).join('');
}
function renderPaymentWorkerOptions(){
  const current=$('paymentWorker').value;
  $('paymentWorker').innerHTML='<option value="">Choisir...</option>'+state.workers.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(w=>`<option value="${w.id}">${workerCode(w)} — ${esc(w.name)}</option>`).join('');
  if(state.workers.some(w=>w.id===current))$('paymentWorker').value=current;
}
function renderPayments(){
  const q=$('paymentSearch').value.trim().toLowerCase(),sf=$('statusFilter').value;
  const payments=state.payments.slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).filter(p=>{
    const w=getWorker(p.workerId);
    return [w?.name,w?.phone,p.observation,p.amount,p.date,p.paymentReference,p.processedBy].join(' ').toLowerCase().includes(q)&&(sf==='all'||p.status===sf);
  });
  $('paymentsEmpty').classList.toggle('hidden',payments.length>0);
  $('paymentsTable').innerHTML=payments.map(p=>{
    const w=getWorker(p.workerId);
    const statusLabel=p.status==='paid'?'Payé':p.status==='failed'?'Échec':'En attente';
    const statusClass=p.status==='paid'?'paid':'pending';
    const audit=p.paymentReference||p.processedBy
      ? `<div style="font-size:.75rem;color:#667085;margin-top:4px">${esc(p.paymentReference||'Sans réf.')}${p.processedBy?` · ${esc(p.processedBy)}`:''}</div>`:'';
    const actions=currentRole==='accountant'
      ? `<button class="btn mini primary" data-action="process-payment" data-id="${p.id}">Traiter</button>`
      : `<button class="btn mini whatsapp" data-action="whatsapp" data-id="${p.id}">WhatsApp</button><button class="btn mini" data-action="edit-payment" data-id="${p.id}">Modifier</button><button class="btn mini danger-outline" data-action="delete-payment" data-id="${p.id}">Suppr.</button>`;
    return `<tr><td>${paymentNo(p)}</td><td><strong>${esc(w?.name||'Travailleur supprimé')}</strong></td><td>${money(p.amount)}</td><td>${esc(w?.phone||'—')}</td><td>${esc(p.observation||'—')}${audit}</td><td>${formatDate(p.date)}</td><td><span class="badge ${statusClass}">${statusLabel}</span></td><td><div class="actions">${actions}</div></td></tr>`;
  }).join('');
}
function renderSettings(){ $('siteNameInput').value=state.settings.siteName; $('currencyInput').value=state.settings.currency; }
function renderAll(){ renderDashboard();renderPaymentWorkerOptions();renderPayments();renderWorkers();renderSettings();applyRoleUI(); }

function openWorker(id=null){
  if(currentRole==='accountant') return toast('Accès administrateur requis');
  $('workerForm').reset();$('workerEditId').value='';$('workerDialogTitle').textContent=id?'Modifier travailleur':'Nouveau travailleur';
  if(id){const w=getWorker(id);if(!w)return;$('workerEditId').value=w.id;$('workerName').value=w.name;$('workerPhone').value=w.phone;$('workerNote').value=w.note||'';}
  $('workerDialog').showModal();
}
function openPayment(id=null,workerId=null){
  if(currentRole==='accountant') return toast('Le comptable ne peut pas modifier le montant');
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
  if(action==='process-payment') return openProcessPayment(id);
  if(action==='whatsapp'){const p=state.payments.find(x=>x.id===id);if(p)openWhatsApp(p);}
  if(action==='edit-payment')openPayment(id);
  if(action==='delete-payment')askConfirm('Supprimer ce paiement ?','Il sera supprimé pour tous les téléphones connectés.',async()=>{try{await api('delete_payment',{id});await syncData(true);toast('Paiement supprimé');}catch(e){toast(e.message);}});
  if(action==='pay-worker')openPayment(null,id);
  if(action==='edit-worker')openWorker(id);
  if(action==='delete-worker'){const count=state.payments.filter(p=>p.workerId===id).length;askConfirm('Supprimer ce travailleur ?',count?`Il a ${count} paiement(s). Ils seront aussi supprimés pour tous les utilisateurs.`:'Cette opération ne peut pas être annulée.',async()=>{try{await api('delete_worker',{id});await syncData(true);toast('Travailleur supprimé');}catch(e){toast(e.message);}});}
});

$('newWorkerBtn').onclick=()=>openWorker();$('quickWorkerBtn').onclick=()=>openWorker();$('newPaymentBtn').onclick=()=>openPayment();$('quickPaymentBtn').onclick=()=>openPayment();
$('paymentSearch').addEventListener('input',renderPayments);$('statusFilter').addEventListener('change',renderPayments);$('workerSearch').addEventListener('input',renderWorkers);

function xlsxXmlEsc(v){
  return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
function xlsxColName(n){
  let s=''; while(n){ n--; s=String.fromCharCode(65+(n%26))+s; n=Math.floor(n/26); } return s;
}
function excelDateSerial(value){
  if(!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
    ? new Date(`${value}T00:00:00Z`)
    : new Date(value);
  if(Number.isNaN(d.getTime())) return null;
  return d.getTime()/86400000 + 25569;
}
const XLSX_CRC_TABLE=(()=>{
  const t=new Uint32Array(256);
  for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}
  return t;
})();
function xlsxCrc32(bytes){
  let c=0xFFFFFFFF;
  for(const b of bytes)c=XLSX_CRC_TABLE[(c^b)&0xFF]^(c>>>8);
  return (c^0xFFFFFFFF)>>>0;
}
function xlsxLe16(v){const b=new Uint8Array(2);new DataView(b.buffer).setUint16(0,v,true);return b;}
function xlsxLe32(v){const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,v>>>0,true);return b;}
function xlsxJoin(parts){
  const len=parts.reduce((s,p)=>s+p.length,0),out=new Uint8Array(len);
  let o=0; for(const p of parts){out.set(p,o);o+=p.length;} return out;
}
function xlsxZipStore(files){
  const enc=new TextEncoder(), locals=[], centrals=[]; let offset=0;
  for(const file of files){
    const name=enc.encode(file.name), data=typeof file.data==='string'?enc.encode(file.data):file.data;
    const crc=xlsxCrc32(data), size=data.length;
    const local=xlsxJoin([
      xlsxLe32(0x04034b50),xlsxLe16(20),xlsxLe16(0x0800),xlsxLe16(0),xlsxLe16(0),xlsxLe16(0),
      xlsxLe32(crc),xlsxLe32(size),xlsxLe32(size),xlsxLe16(name.length),xlsxLe16(0),name,data
    ]);
    locals.push(local);
    const central=xlsxJoin([
      xlsxLe32(0x02014b50),xlsxLe16(20),xlsxLe16(20),xlsxLe16(0x0800),xlsxLe16(0),xlsxLe16(0),xlsxLe16(0),
      xlsxLe32(crc),xlsxLe32(size),xlsxLe32(size),xlsxLe16(name.length),xlsxLe16(0),xlsxLe16(0),
      xlsxLe16(0),xlsxLe16(0),xlsxLe32(0),xlsxLe32(offset),name
    ]);
    centrals.push(central); offset+=local.length;
  }
  const central=xlsxJoin(centrals);
  const end=xlsxJoin([
    xlsxLe32(0x06054b50),xlsxLe16(0),xlsxLe16(0),xlsxLe16(files.length),xlsxLe16(files.length),
    xlsxLe32(central.length),xlsxLe32(offset),xlsxLe16(0)
  ]);
  return new Blob([...locals,central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function xlsxTextCell(ref,value,style=0){
  return `<c r="${ref}" t="inlineStr"${style?` s="${style}"`:''}><is><t xml:space="preserve">${xlsxXmlEsc(value)}</t></is></c>`;
}
function xlsxNumCell(ref,value,style=0){
  if(value===null||value===undefined||Number.isNaN(Number(value)))return `<c r="${ref}"${style?` s="${style}"`:''}/>`;
  return `<c r="${ref}"${style?` s="${style}"`:''}><v>${Number(value)}</v></c>`;
}
function buildPayrollXlsx(){
  const headers=['N°','Worker ID','Noms','Numéro téléphone','Montant','Devise','Date paiement','Statut','Référence paiement','Traité par','Date de traitement','Observation'];
  const rows=state.payments.slice().sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))).map(p=>{
    const w=getWorker(p.workerId);
    return [
      paymentNo(p), workerCode(w||{employeeNo:0}), w?.name||'', w?.phone||'', Number(p.amount)||0,
      p.currency||state.settings.currency, p.date||'',
      p.status==='paid'?'Payé':p.status==='failed'?'Échec':'En attente',
      p.paymentReference||'', p.processedBy||'', p.processedAt||'', p.observation||''
    ];
  });
  const widths=[8,14,28,20,16,10,16,14,24,22,21,34];
  let sheetRows=`<row r="1" ht="24" customHeight="1">`;
  headers.forEach((h,i)=>sheetRows+=xlsxTextCell(`${xlsxColName(i+1)}1`,h,1));
  sheetRows+='</row>';
  rows.forEach((r,ri)=>{
    const n=ri+2;
    sheetRows+=`<row r="${n}">`;
    sheetRows+=xlsxTextCell(`A${n}`,r[0]);
    sheetRows+=xlsxTextCell(`B${n}`,r[1]);
    sheetRows+=xlsxTextCell(`C${n}`,r[2]);
    sheetRows+=xlsxTextCell(`D${n}`,r[3]);
    sheetRows+=xlsxNumCell(`E${n}`,r[4],2);
    sheetRows+=xlsxTextCell(`F${n}`,r[5]);
    sheetRows+=xlsxNumCell(`G${n}`,excelDateSerial(r[6]),3);
    sheetRows+=xlsxTextCell(`H${n}`,r[7]);
    sheetRows+=xlsxTextCell(`I${n}`,r[8]);
    sheetRows+=xlsxTextCell(`J${n}`,r[9]);
    sheetRows+=xlsxNumCell(`K${n}`,excelDateSerial(r[10]),4);
    sheetRows+=xlsxTextCell(`L${n}`,r[11]);
    sheetRows+='</row>';
  });
  const last=Math.max(1,rows.length+1);
  const cols=widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('');
  const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols}</cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:L${last}"/>
<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF155EEF"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFD0D5DD"/></left><right style="thin"><color rgb="FFD0D5DD"/></right><top style="thin"><color rgb="FFD0D5DD"/></top><bottom style="thin"><color rgb="FFD0D5DD"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const files=[
    {name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`},
    {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`},
    {name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Paiements BL3" sheetId="1" r:id="rId1"/></sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',data:styles},
    {name:'xl/worksheets/sheet1.xml',data:sheet},
    {name:'docProps/core.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>BL3 Paiement des salaires</dc:title><dc:creator>BL3 Salary App</dc:creator><cp:lastModifiedBy>BL3 Salary App</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:created></cp:coreProperties>`},
    {name:'docProps/app.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>BL3 Salary App</Application></Properties>`}
  ];
  return xlsxZipStore(files);
}

function download(filename,content,type='text/plain'){const blob=new Blob([content],{type});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();URL.revokeObjectURL(a.href);}
$('exportCsvBtn').onclick=()=>{
  try{
    const blob=buildPayrollXlsx();
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=`BL3_Salaires_${today()}.xlsx`;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    toast('Fichier Excel exporté');
  }catch(e){console.error(e);toast('Erreur pendant l’export Excel');}
};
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
