const DB_KEY = 'bl3_salary_app_v1';

const $ = (id) => document.getElementById(id);
const today = () => new Date().toISOString().slice(0,10);
const money = (n) => `${new Intl.NumberFormat('fr-FR', {maximumFractionDigits:2}).format(Number(n)||0)} ${state.settings.currency}`;
const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const digits = (phone='') => phone.replace(/[^\d]/g,'');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

let state = loadState();
let confirmCallback = null;
let deferredInstallPrompt = null;

function defaultState(){
  return { workers: [], payments: [], settings: { siteName:'Bolebole 3', currency:'FC' } };
}
function loadState(){
  try{
    const raw = localStorage.getItem(DB_KEY);
    if(!raw) return defaultState();
    const data = JSON.parse(raw);
    return { ...defaultState(), ...data, settings:{...defaultState().settings,...(data.settings||{})} };
  }catch(e){ return defaultState(); }
}
function saveState(){
  localStorage.setItem(DB_KEY, JSON.stringify(state));
  renderAll();
}
function workerCode(w){
  const index = state.workers.slice().sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).findIndex(x=>x.id===w.id);
  return `EMP-${String(index+1).padStart(3,'0')}`;
}
function paymentNo(p){
  const ordered = state.payments.slice().sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  return String(ordered.findIndex(x=>x.id===p.id)+1).padStart(3,'0');
}
function getWorker(id){ return state.workers.find(w=>w.id===id); }
function toast(msg){
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(()=>el.classList.remove('show'), 2200);
}
function switchView(view){
  document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id===view));
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.view===view));
}
function whatsappMessage(p){
  const w = getWorker(p.workerId);
  if(!w) return '';
  const status = p.status === 'paid' ? 'a été payé' : 'est en attente';
  const obs = p.observation ? ` Observation: ${p.observation}.` : '';
  return `Bonjour ${w.name}. Votre paiement de ${money(p.amount)} ${status} pour le ${formatDate(p.date)}.${obs} Site: ${state.settings.siteName}. Merci.`;
}
function openWhatsApp(p){
  const w = getWorker(p.workerId);
  if(!w) return toast('Travailleur introuvable');
  const phone = digits(w.phone);
  if(!phone) return toast('Numéro WhatsApp invalide');
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(whatsappMessage(p))}`, '_blank', 'noopener');
}
function formatDate(d){
  if(!d) return '';
  const [y,m,day] = d.split('-');
  return `${day}/${m}/${y}`;
}
function renderDashboard(){
  const paid = state.payments.filter(p=>p.status==='paid').reduce((s,p)=>s+Number(p.amount||0),0);
  const pending = state.payments.filter(p=>p.status==='pending').reduce((s,p)=>s+Number(p.amount||0),0);
  $('statWorkers').textContent = state.workers.length;
  $('statTotal').textContent = money(paid+pending);
  $('statPaid').textContent = money(paid);
  $('statPending').textContent = money(pending);

  const recent = state.payments.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,6);
  $('recentPayments').innerHTML = recent.length ? recent.map(p=>{
    const w=getWorker(p.workerId);
    return `<div class="list-item">
      <div><strong>${esc(w?.name || 'Travailleur supprimé')}</strong><small>${formatDate(p.date)} · ${esc(p.observation || 'Sans observation')}</small></div>
      <div><strong>${money(p.amount)}</strong><span class="badge ${p.status}">${p.status==='paid'?'Payé':'En attente'}</span></div>
    </div>`;
  }).join('') : `<div class="empty">Aucun paiement enregistré.</div>`;
}
function renderWorkers(){
  const q = $('workerSearch').value.trim().toLowerCase();
  const workers = state.workers.filter(w => [w.name,w.phone,w.note].join(' ').toLowerCase().includes(q));
  $('workersEmpty').classList.toggle('hidden', workers.length>0);
  $('workersList').innerHTML = workers.map(w=>{
    const totals = state.payments.filter(p=>p.workerId===w.id);
    const paid = totals.filter(p=>p.status==='paid').reduce((s,p)=>s+Number(p.amount||0),0);
    return `<article class="worker-card">
      <div class="worker-id">${workerCode(w)}</div>
      <h3>${esc(w.name)}</h3>
      <div class="worker-meta">${esc(w.phone)}${w.note?`<br>${esc(w.note)}`:''}<br>${totals.length} paiement(s) · ${money(paid)} payé</div>
      <div class="actions">
        <button class="btn mini" data-action="pay-worker" data-id="${w.id}">Payer</button>
        <button class="btn mini" data-action="edit-worker" data-id="${w.id}">Modifier</button>
        <button class="btn mini danger-outline" data-action="delete-worker" data-id="${w.id}">Supprimer</button>
      </div>
    </article>`;
  }).join('');
}
function renderPaymentWorkerOptions(){
  const current = $('paymentWorker').value;
  $('paymentWorker').innerHTML = `<option value="">Choisir...</option>` + state.workers
    .slice().sort((a,b)=>a.name.localeCompare(b.name))
    .map(w=>`<option value="${w.id}">${esc(workerCode(w))} — ${esc(w.name)}</option>`).join('');
  if(state.workers.some(w=>w.id===current)) $('paymentWorker').value=current;
}
function renderPayments(){
  const q = $('paymentSearch').value.trim().toLowerCase();
  const sf = $('statusFilter').value;
  const payments = state.payments.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).filter(p=>{
    const w=getWorker(p.workerId);
    const hay=[w?.name,w?.phone,p.observation,p.amount,p.date].join(' ').toLowerCase();
    return hay.includes(q) && (sf==='all' || p.status===sf);
  });
  $('paymentsEmpty').classList.toggle('hidden', payments.length>0);
  $('paymentsTable').innerHTML = payments.map(p=>{
    const w=getWorker(p.workerId);
    return `<tr>
      <td>${paymentNo(p)}</td>
      <td><strong>${esc(w?.name || 'Travailleur supprimé')}</strong></td>
      <td>${money(p.amount)}</td>
      <td>${esc(w?.phone || '—')}</td>
      <td>${esc(p.observation || '—')}</td>
      <td>${formatDate(p.date)}</td>
      <td><span class="badge ${p.status}">${p.status==='paid'?'Payé':'En attente'}</span></td>
      <td><div class="actions">
        <button class="btn mini whatsapp" data-action="whatsapp" data-id="${p.id}">WhatsApp</button>
        <button class="btn mini" data-action="edit-payment" data-id="${p.id}">Modifier</button>
        <button class="btn mini danger-outline" data-action="delete-payment" data-id="${p.id}">Suppr.</button>
      </div></td>
    </tr>`;
  }).join('');
}
function renderSettings(){
  $('siteNameInput').value = state.settings.siteName;
  $('currencyInput').value = state.settings.currency;
}
function renderAll(){
  renderDashboard(); renderPaymentWorkerOptions(); renderPayments(); renderWorkers(); renderSettings();
}

function openWorker(id=null){
  $('workerForm').reset(); $('workerEditId').value='';
  $('workerDialogTitle').textContent = id ? 'Modifier travailleur' : 'Nouveau travailleur';
  if(id){
    const w=getWorker(id); if(!w)return;
    $('workerEditId').value=w.id; $('workerName').value=w.name; $('workerPhone').value=w.phone; $('workerNote').value=w.note||'';
  }
  $('workerDialog').showModal();
}
function openPayment(id=null, workerId=null){
  if(!state.workers.length){ toast('Ajoutez d’abord un travailleur'); return openWorker(); }
  $('paymentForm').reset(); $('paymentEditId').value=''; $('paymentDate').value=today(); $('paymentStatus').value='paid';
  renderPaymentWorkerOptions();
  $('paymentDialogTitle').textContent = id ? 'Modifier paiement' : 'Nouveau paiement';
  if(id){
    const p=state.payments.find(x=>x.id===id); if(!p)return;
    $('paymentEditId').value=p.id; $('paymentWorker').value=p.workerId; $('paymentAmount').value=p.amount;
    $('paymentDate').value=p.date; $('paymentStatus').value=p.status; $('paymentObservation').value=p.observation||'';
  } else if(workerId){ $('paymentWorker').value=workerId; }
  $('paymentDialog').showModal();
}
function askConfirm(title,text,cb){
  $('confirmTitle').textContent=title; $('confirmText').textContent=text; confirmCallback=cb; $('confirmDialog').showModal();
}

$('workerForm').addEventListener('submit', e=>{
  if(e.submitter?.value==='cancel') return;
  e.preventDefault();
  const name=$('workerName').value.trim(), phone=$('workerPhone').value.trim(), note=$('workerNote').value.trim();
  if(!name || !phone) return toast('Nom et téléphone obligatoires');
  const id=$('workerEditId').value;
  if(id){
    const w=getWorker(id); Object.assign(w,{name,phone,note,updatedAt:new Date().toISOString()});
  } else {
    state.workers.push({id:uid(),name,phone,note,createdAt:new Date().toISOString()});
  }
  saveState(); $('workerDialog').close(); toast(id?'Travailleur modifié':'Travailleur ajouté');
});
$('paymentForm').addEventListener('submit', e=>{
  if(e.submitter?.value==='cancel') return;
  e.preventDefault();
  const workerId=$('paymentWorker').value, amount=Number($('paymentAmount').value), date=$('paymentDate').value;
  const status=$('paymentStatus').value, observation=$('paymentObservation').value.trim();
  if(!workerId || !date || !(amount>=0)) return toast('Complétez les champs obligatoires');
  const id=$('paymentEditId').value;
  let payment;
  if(id){
    payment=state.payments.find(x=>x.id===id); Object.assign(payment,{workerId,amount,date,status,observation,updatedAt:new Date().toISOString()});
  }else{
    payment={id:uid(),workerId,amount,date,status,observation,createdAt:new Date().toISOString()};
    state.payments.push(payment);
  }
  saveState(); $('paymentDialog').close(); toast(id?'Paiement modifié':'Paiement enregistré');
  if(status==='paid') setTimeout(()=>askConfirm('Envoyer le reçu WhatsApp ?','Le paiement est enregistré. Voulez-vous ouvrir WhatsApp avec le message déjà préparé ?',()=>openWhatsApp(payment)),120);
});
$('confirmActionBtn').addEventListener('click',e=>{ e.preventDefault(); $('confirmDialog').close(); const cb=confirmCallback; confirmCallback=null; cb?.(); });

document.addEventListener('click', e=>{
  const tab=e.target.closest('.tab'); if(tab) return switchView(tab.dataset.view);
  const b=e.target.closest('[data-action]'); if(!b)return;
  const {action,id}=b.dataset;
  if(action==='whatsapp'){ const p=state.payments.find(x=>x.id===id); if(p)openWhatsApp(p); }
  if(action==='edit-payment') openPayment(id);
  if(action==='delete-payment'){
    askConfirm('Supprimer ce paiement ?','Cette opération ne peut pas être annulée.',()=>{
      state.payments=state.payments.filter(x=>x.id!==id); saveState(); toast('Paiement supprimé');
    });
  }
  if(action==='pay-worker') openPayment(null,id);
  if(action==='edit-worker') openWorker(id);
  if(action==='delete-worker'){
    const count=state.payments.filter(p=>p.workerId===id).length;
    askConfirm('Supprimer ce travailleur ?', count?`Il a ${count} paiement(s). Ils seront aussi supprimés.`:'Cette opération ne peut pas être annulée.',()=>{
      state.workers=state.workers.filter(x=>x.id!==id); state.payments=state.payments.filter(p=>p.workerId!==id); saveState(); toast('Travailleur supprimé');
    });
  }
});

$('newWorkerBtn').onclick=()=>openWorker();
$('quickWorkerBtn').onclick=()=>openWorker();
$('newPaymentBtn').onclick=()=>openPayment();
$('quickPaymentBtn').onclick=()=>openPayment();
$('paymentSearch').addEventListener('input',renderPayments);
$('statusFilter').addEventListener('change',renderPayments);
$('workerSearch').addEventListener('input',renderWorkers);

function download(filename, content, type='text/plain'){
  const blob=new Blob([content],{type}); const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=filename; a.click(); URL.revokeObjectURL(a.href);
}
$('exportCsvBtn').onclick=()=>{
  const rows=[['Numéro','Noms','Montant','Devise','Numéro téléphone','Observation','Date','Statut']];
  state.payments.slice().sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).forEach(p=>{
    const w=getWorker(p.workerId);
    rows.push([paymentNo(p),w?.name||'',p.amount,state.settings.currency,w?.phone||'',p.observation||'',p.date,p.status==='paid'?'Payé':'En attente']);
  });
  const csv='\ufeff'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(';')).join('\n');
  download(`salaires_${today()}.csv`,csv,'text/csv;charset=utf-8'); toast('CSV exporté');
};
$('backupBtn').onclick=()=>{
  download(`sauvegarde_salaires_${today()}.json`,JSON.stringify(state,null,2),'application/json'); toast('Sauvegarde créée');
};
$('restoreInput').addEventListener('change', async e=>{
  const file=e.target.files?.[0]; if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(!Array.isArray(data.workers)||!Array.isArray(data.payments)) throw new Error();
    state={...defaultState(),...data,settings:{...defaultState().settings,...(data.settings||{})}};
    saveState(); toast('Sauvegarde restaurée');
  }catch(err){ toast('Fichier de sauvegarde invalide'); }
  e.target.value='';
});
$('clearBtn').onclick=()=>askConfirm('Effacer toutes les données ?','Travailleurs et paiements seront supprimés de cet appareil.',()=>{state=defaultState();saveState();toast('Données effacées');});
$('saveSettingsBtn').onclick=()=>{ state.settings.siteName=$('siteNameInput').value.trim()||'Bolebole 3'; state.settings.currency=$('currencyInput').value; saveState(); toast('Configuration enregistrée'); };

window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;$('installBtn').classList.remove('hidden');});
$('installBtn').onclick=async()=>{ if(!deferredInstallPrompt)return; deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt=null; $('installBtn').classList.add('hidden'); };

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
renderAll();
