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

const LANGUAGE_KEY='bl3_salary_language_v1';
let currentLanguage=localStorage.getItem(LANGUAGE_KEY)||'fr';

const I18N={
fr:{
home:'Accueil',payments:'Paiements',workers:'Travailleurs',tools:'Outils',logout:'Déconnexion',install:'Installer',
title:'Paiement des salaires',subtitle:'Registre simple, rapide et relié à WhatsApp.',
total:'Total enregistré',paid:'Payé',pending:'En attente',failed:'Échec',
newPayment:'+ Nouveau paiement',newWorker:'+ Travailleur',recent:'Derniers paiements',recentSub:'Les opérations les plus récentes.',
register:'Registre des paiements',registerSub:'N° · Noms · Montant · Téléphone · Observation',
searchPay:'Rechercher nom, téléphone, observation...',allStatus:'Tous les statuts',
workersSub:'Chaque travailleur garde un identifiant permanent.',searchWorker:'Rechercher un travailleur...',
exportTitle:'Export & sauvegarde',exportNote:'Les données sont partagées et synchronisées. Exportez régulièrement pour vos archives.',
exportExcel:'Exporter Excel (.xlsx)',backup:'Sauvegarde JSON',restore:'Restaurer JSON',clear:'Effacer toutes les données partagées',
config:'Configuration',site:'Nom du site',currency:'Devise',save:'Enregistrer',cancel:'Annuler',
worker:'Travailleur',newWorkerTitle:'Nouveau travailleur',names:'Noms *',phone:'Numéro téléphone / WhatsApp *',observation:'Observation',
salary:'Salaire',newPaymentTitle:'Nouveau paiement',amount:'Montant *',date:'Date *',status:'Statut *',choose:'Choisir...',
confirm:'Confirmer',accessTitle:'Accès au registre des salaires',
accessText:'Entrez votre code d’accès. Votre rôle détermine ce que vous pouvez modifier.',open:'Ouvrir le registre',
sync:'Synchroniser maintenant',accountant:'Comptable',viewer:'Lecture seule',share:'Partager',accessCode:'Code d’accès',admin:'Admin',synced:'Synchronisé',
process:'Traiter le paiement',reference:'Référence / transaction',processedBy:'Traité par',
edit:'Modifier',delete:'Supprimer',pay:'Payer',developer:'Developed by Nelson Moraro',
tableNo:'N°',tableNames:'Noms',tableAmount:'Montant',tablePhone:'Téléphone',tableObservation:'Observation',tableDate:'Date',tableStatus:'Statut',tableAction:'Action',
noPayments:'Aucun paiement trouvé.',noWorkers:'Aucun travailleur enregistré.',noRecent:'Aucun paiement enregistré.',
workerDeleted:'Travailleur supprimé',noObservation:'Sans observation',noReference:'Sans réf.',
paymentCount:'paiement(s)',paidLower:'payé',addPayment:'+ Paiement',editWorkerTitle:'Modifier travailleur',editPaymentTitle:'Modifier paiement',
requiredNamePhone:'Nom et téléphone obligatoires',adminRequired:'Accès administrateur requis',addWorkerFirst:'Ajoutez d’abord un travailleur',
paymentSaved:'Paiement enregistré',paymentEdited:'Paiement modifié',workerSaved:'Travailleur ajouté',workerEdited:'Travailleur modifié',deleted:'Supprimé'
},
en:{
home:'Home',payments:'Payments',workers:'Workers',tools:'Tools',logout:'Logout',install:'Install',
title:'Salary Payments',subtitle:'Simple, fast payroll register linked to WhatsApp.',
total:'Total recorded',paid:'Paid',pending:'Pending',failed:'Failed',
newPayment:'+ New payment',newWorker:'+ Worker',recent:'Recent payments',recentSub:'Most recent transactions.',
register:'Payment register',registerSub:'No. · Names · Amount · Phone · Observation',
searchPay:'Search name, phone, observation...',allStatus:'All statuses',
workersSub:'Each worker keeps a permanent employee ID.',searchWorker:'Search worker...',
exportTitle:'Export & backup',exportNote:'Data is shared and synchronized. Export regularly for your records.',
exportExcel:'Export Excel (.xlsx)',backup:'JSON backup',restore:'Restore JSON',clear:'Delete all shared data',
config:'Configuration',site:'Site name',currency:'Currency',save:'Save',cancel:'Cancel',
worker:'Worker',newWorkerTitle:'New worker',names:'Names *',phone:'Phone / WhatsApp number *',observation:'Observation',
salary:'Salary',newPaymentTitle:'New payment',amount:'Amount *',date:'Date *',status:'Status *',choose:'Choose...',
confirm:'Confirm',accessTitle:'Salary register access',
accessText:'Enter your access code. Your role determines what you can change.',open:'Open register',
sync:'Sync now',accountant:'Accountant',viewer:'View only',share:'Share',accessCode:'Access code',admin:'Admin',synced:'Synced',
process:'Process payment',reference:'Reference / transaction',processedBy:'Processed by',
edit:'Edit',delete:'Delete',pay:'Pay',developer:'Developed by Nelson Moraro',
tableNo:'No.',tableNames:'Names',tableAmount:'Amount',tablePhone:'Phone',tableObservation:'Observation',tableDate:'Date',tableStatus:'Status',tableAction:'Action',
noPayments:'No payments found.',noWorkers:'No workers registered.',noRecent:'No payment recorded.',
workerDeleted:'Deleted worker',noObservation:'No observation',noReference:'No ref.',
paymentCount:'payment(s)',paidLower:'paid',addPayment:'+ Payment',editWorkerTitle:'Edit worker',editPaymentTitle:'Edit payment',
requiredNamePhone:'Name and phone are required',adminRequired:'Administrator access required',addWorkerFirst:'Add a worker first',
paymentSaved:'Payment recorded',paymentEdited:'Payment updated',workerSaved:'Worker added',workerEdited:'Worker updated',deleted:'Deleted'
},
zh:{
home:'首页',payments:'付款',workers:'工人',tools:'工具',logout:'退出',install:'安装',
title:'工资支付',subtitle:'简单、快速，并可连接 WhatsApp 的工资登记系统。',
total:'已登记总额',paid:'已支付',pending:'待处理',failed:'失败',
newPayment:'+ 新付款',newWorker:'+ 新工人',recent:'最近付款',recentSub:'最近的付款记录。',
register:'付款登记',registerSub:'编号 · 姓名 · 金额 · 电话 · 备注',
searchPay:'搜索姓名、电话、备注...',allStatus:'全部状态',
workersSub:'每位工人都有永久员工编号。',searchWorker:'搜索工人...',
exportTitle:'导出与备份',exportNote:'数据为共享同步数据，请定期导出存档。',
exportExcel:'导出 Excel (.xlsx)',backup:'JSON 备份',restore:'恢复 JSON',clear:'删除全部共享数据',
config:'设置',site:'工地名称',currency:'货币',save:'保存',cancel:'取消',
worker:'工人',newWorkerTitle:'新增工人',names:'姓名 *',phone:'电话 / WhatsApp *',observation:'备注',
salary:'工资',newPaymentTitle:'新增付款',amount:'金额 *',date:'日期 *',status:'状态 *',choose:'选择...',
confirm:'确认',accessTitle:'工资登记系统登录',
accessText:'请输入访问代码。您的角色决定可修改的内容。',open:'进入系统',
sync:'立即同步',accountant:'会计',viewer:'只读',share:'分享',accessCode:'访问代码',admin:'管理员',synced:'已同步',
process:'处理付款',reference:'付款参考号 / 交易号',processedBy:'处理人',
edit:'编辑',delete:'删除',pay:'付款',developer:'Developed by Nelson Moraro',
tableNo:'编号',tableNames:'姓名',tableAmount:'金额',tablePhone:'电话',tableObservation:'备注',tableDate:'日期',tableStatus:'状态',tableAction:'操作',
noPayments:'没有找到付款记录。',noWorkers:'尚未登记工人。',noRecent:'暂无付款记录。',
workerDeleted:'已删除工人',noObservation:'无备注',noReference:'无参考号',
paymentCount:'笔付款',paidLower:'已支付',addPayment:'+ 付款',editWorkerTitle:'编辑工人',editPaymentTitle:'编辑付款',
requiredNamePhone:'姓名和电话为必填项',adminRequired:'需要管理员权限',addWorkerFirst:'请先添加工人',
paymentSaved:'付款已登记',paymentEdited:'付款已更新',workerSaved:'工人已添加',workerEdited:'工人已更新',deleted:'已删除'
},
ln:{
home:'Ebandeli',payments:'Bafutami',workers:'Basali',tools:'Bisaleli',logout:'Bima',install:'Tya app',
title:'Kofuta salaire',subtitle:'Registre ya salaire ya pete, ya mbangu mpe ekangani na WhatsApp.',
total:'Nyonso ekomami',paid:'Efutami',pending:'Ezali kozela',failed:'Elongi te',
newPayment:'+ Kofuta sika',newWorker:'+ Mosali',recent:'Bafutami ya sika',recentSub:'Makambo ya suka oyo esalemaki.',
register:'Registre ya bafutami',registerSub:'N° · Bakombo · Mbongo · Téléphone · Observation',
searchPay:'Luka kombo, téléphone, observation...',allStatus:'Statut nyonso',
workersSub:'Mosali nyonso azali na numéro na ye ya libela.',searchWorker:'Luka mosali...',
exportTitle:'Export & sauvegarde',exportNote:'Ba données ezali partagé mpe ezali ko synchroniser. Sala export mbala na mbala.',
exportExcel:'Exporter Excel (.xlsx)',backup:'Sauvegarde JSON',restore:'Restaurer JSON',clear:'Longola ba données nyonso ya partagé',
config:'Configuration',site:'Kombo ya site',currency:'Devise',save:'Bomba',cancel:'Tika',
worker:'Mosali',newWorkerTitle:'Mosali ya sika',names:'Bakombo *',phone:'Numéro téléphone / WhatsApp *',observation:'Observation',
salary:'Salaire',newPaymentTitle:'Kofuta sika',amount:'Montant *',date:'Mokolo *',status:'Statut *',choose:'Pona...',
confirm:'Ndima',accessTitle:'Kokota na registre ya salaire',
accessText:'Koma code ya accès. Role na yo nde ekopesa yo makoki ya kobongola makambo.',open:'Kota na registre',
sync:'Synchroniser sikoyo',accountant:'Comptable',viewer:'Lecture seule',share:'Partager',accessCode:'Code d’accès',admin:'Admin',synced:'Synchronisé',
process:'Sala paiement',reference:'Référence / transaction',processedBy:'Esalemi na',
edit:'Bongisa',delete:'Longola',pay:'Futa',developer:'Developed by Nelson Moraro'
}
};
function t(k){return I18N[currentLanguage]?.[k]||I18N.fr[k]||k;}
function setTxt(sel,key){const el=document.querySelector(sel);if(el)el.textContent=t(key);}
function setPh(sel,key){const el=document.querySelector(sel);if(el)el.placeholder=t(key);}
function translateStaticUI(){
  document.documentElement.lang=currentLanguage==='zh'?'zh-CN':currentLanguage;
  setTxt('.tab[data-view="dashboard"]','home');setTxt('.tab[data-view="payments"]','payments');
  setTxt('.tab[data-view="workers"]','workers');setTxt('.tab[data-view="settings"]','tools');
  setTxt('#shareTopBtn','share');setTxt('#logoutTopBtn','logout');setTxt('#installBtn','install');setTxt('.topbar h1','title');setTxt('.topbar p','subtitle');
  const st=document.querySelectorAll('.stat-card span');if(st[0])st[0].textContent=t('workers');if(st[1])st[1].textContent=t('total');if(st[2])st[2].textContent=t('paid');if(st[3])st[3].textContent=t('pending');
  setTxt('#quickPaymentBtn','newPayment');setTxt('#quickWorkerBtn','newWorker');
  const dh=document.querySelector('#dashboard .card h2');if(dh)dh.textContent=t('recent');
  const dp=document.querySelector('#dashboard .card p');if(dp)dp.textContent=t('recentSub');
  const ph=document.querySelector('#payments .card h2');if(ph)ph.textContent=t('register');
  const pp=document.querySelector('#payments .card-head p');if(pp)pp.textContent=t('registerSub');
  setTxt('#newPaymentBtn','addPayment');
  setPh('#paymentSearch','searchPay');const sf=$('statusFilter');if(sf){sf.options[0].text=t('allStatus');sf.options[1].text=t('paid');sf.options[2].text=t('pending');}
  const th=document.querySelectorAll('#payments thead th');
  const thKeys=['tableNo','tableNames','tableAmount','tablePhone','tableObservation','tableDate','tableStatus','tableAction'];
  th.forEach((el,i)=>{if(thKeys[i])el.textContent=t(thKeys[i]);});
  setTxt('#paymentsEmpty','noPayments');
  const wh=document.querySelector('#workers .card h2');if(wh)wh.textContent=t('workers');const wp=document.querySelector('#workers .card-head p');if(wp)wp.textContent=t('workersSub');
  setTxt('#newWorkerBtn','newWorker');setPh('#workerSearch','searchWorker');setTxt('#workersEmpty','noWorkers');
  const cards=document.querySelectorAll('#settings .card');if(cards[0]){cards[0].querySelector('h2').textContent=t('exportTitle');cards[0].querySelector('p').textContent=t('exportNote');}
  setTxt('#exportCsvBtn','exportExcel');setTxt('#backupBtn','backup');setTxt('#clearBtn','clear');
  const restore=document.querySelector('label.file-btn');if(restore&&restore.firstChild)restore.firstChild.nodeValue=t('restore')+' ';
  if(cards[1])cards[1].querySelector('h2').textContent=t('config');setTxt('#saveSettingsBtn','save');
  const cfl=cards[1]?.querySelectorAll('label');if(cfl?.[0])cfl[0].childNodes[0].nodeValue=t('site')+'\n              ';if(cfl?.[1])cfl[1].childNodes[0].nodeValue=t('currency')+'\n              ';
  setTxt('#workerDialog .eyebrow','worker');setTxt('#workerDialogTitle','newWorkerTitle');setTxt('#saveWorkerBtn','save');
  const wl=$('workerDialog')?.querySelectorAll('label');if(wl?.[0])wl[0].childNodes[0].nodeValue=t('names')+'\n          ';if(wl?.[1])wl[1].childNodes[0].nodeValue=t('phone')+'\n          ';if(wl?.[2])wl[2].childNodes[0].nodeValue=t('observation')+'\n          ';
  const wc=$('workerDialog')?.querySelector('.modal-actions [data-close-dialog]');if(wc)wc.textContent=t('cancel');
  setTxt('#paymentDialog .eyebrow','salary');setTxt('#paymentDialogTitle','newPaymentTitle');setTxt('#savePaymentBtn','save');
  const pl=$('paymentDialog')?.querySelectorAll('label');if(pl?.[0])pl[0].childNodes[0].nodeValue=t('worker')+' *\n          ';if(pl?.[1])pl[1].childNodes[0].nodeValue=t('amount')+'\n          ';if(pl?.[2])pl[2].childNodes[0].nodeValue=t('date')+'\n          ';if(pl?.[3])pl[3].childNodes[0].nodeValue=t('status')+'\n          ';if(pl?.[4])pl[4].childNodes[0].nodeValue=t('observation')+'\n          ';
  const pc=$('paymentDialog')?.querySelector('.modal-actions [data-close-dialog]');if(pc)pc.textContent=t('cancel');
  setTxt('#confirmTitle','confirm');const cc=$('confirmDialog')?.querySelector('.modal-actions [data-close-dialog]');if(cc)cc.textContent=t('cancel');
  setTxt('#developerCredit','developer');
  if($('accessOverlay')){$('accessOverlay').querySelector('h2').textContent=t('accessTitle');$('accessOverlay').querySelector('p').textContent=t('accessText');setPh('#accessCodeInput','accessCode');setTxt('#accessLoginBtn','open');}
  if($('syncNowBtn'))setTxt('#syncNowBtn','sync');if($('logoutBtn'))setTxt('#logoutBtn','logout');
  updateLanguageButtons();
  if($('processDialog')){$('processDialog').querySelector('h2').textContent=t('process');const ls=$('processDialog').querySelectorAll('label');if(ls[1])ls[1].childNodes[0].nodeValue=t('reference');if(ls[2])ls[2].childNodes[0].nodeValue=t('processedBy');const cb=$('processDialog').querySelector('.modal-actions [data-close-dialog]');if(cb)cb.textContent=t('cancel');setTxt('#processSaveBtn','save');}

}
function updateLanguageButtons(){
  document.querySelectorAll('[data-lang]').forEach(btn=>btn.classList.toggle('active',btn.dataset.lang===currentLanguage));
}
function bindLanguageButtons(){
  document.querySelectorAll('[data-lang]').forEach(btn=>{
    btn.onclick=()=>changeLanguage(btn.dataset.lang);
  });
  updateLanguageButtons();
}
function changeLanguage(lang){
  currentLanguage=lang;
  localStorage.setItem(LANGUAGE_KEY,lang);
  renderAll();
  translateStaticUI();
  updateLanguageButtons();
}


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
  overlay.innerHTML=`<div class="access-box"><div class="eyebrow">BOLEBOLE 3</div><h2>Accès au registre des salaires</h2><p>Entrez votre code d’accès. Votre rôle détermine ce que vous pouvez modifier.</p>
  <div class="language-choices" aria-label="Choisir la langue">
    <button type="button" class="lang-choice" data-lang="fr">Français</button>
    <button type="button" class="lang-choice" data-lang="en">English</button>
    <button type="button" class="lang-choice" data-lang="zh">中文</button>
    <button type="button" class="lang-choice" data-lang="ln">Lingala</button>
  </div>
  <input id="accessCodeInput" type="password" autocomplete="current-password" placeholder="Code d’accès"><button id="accessLoginBtn" class="btn primary">Ouvrir le registre</button><div id="accessError" style="color:#b42318;margin-top:10px;font-size:.88rem"></div></div>`;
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
  if($('shareTopBtn'))$('shareTopBtn').onclick=shareApp;
  if($('logoutTopBtn'))$('logoutTopBtn').onclick=()=>logout(true);
  bindLanguageButtons();
  translateStaticUI();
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


async function shareApp(){
  const d={title:'BL3 Salary',text:'BL3 Salary — Developed by Nelson Moraro',url:'https://bl3-salary.pages.dev'};
  try{
    if(navigator.share) await navigator.share(d);
    else if(navigator.clipboard){await navigator.clipboard.writeText(d.url);toast('Lien copié');}
    else prompt('Copiez ce lien',d.url);
  }catch(e){if(e?.name!=='AbortError')toast('Impossible de partager');}
}
function applyRoleUI(){
  const accountant=currentRole==='accountant';
  const viewer=currentRole==='viewer';
  const restricted=accountant||viewer;
  ['newWorkerBtn','quickWorkerBtn','newPaymentBtn','quickPaymentBtn','clearBtn','saveSettingsBtn','backupBtn'].forEach(id=>{
    const el=$(id); if(el) el.classList.toggle('hidden',restricted);
  });
  const restore=document.querySelector('label.file-btn'); if(restore) restore.classList.toggle('hidden',restricted);
  const workerTab=document.querySelector('.tab[data-view="workers"]');
  if(workerTab) workerTab.classList.toggle('hidden',accountant);
  if(accountant && document.querySelector('#workers.view.active')) switchView('payments');
  const pill=$('syncPill');
  if(pill) pill.textContent=accountant?`☁ ${t('accountant')} · ${t('synced')}`:viewer?`☁ ${t('viewer')} · ${t('synced')}`:`☁ ${t('admin')} · ${t('synced')}`;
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
  const obs=p.observation||'';
  if(currentLanguage==='en') return `Hello ${w.name}. Your payment of ${money(p.amount)} is ${p.status==='paid'?'paid':'pending'} for ${formatDate(p.date)}.${obs?` Observation: ${obs}.`:''} Site: ${state.settings.siteName}. Thank you.`;
  if(currentLanguage==='zh') return `${w.name}，您好。您在 ${formatDate(p.date)} 的付款 ${money(p.amount)} ${p.status==='paid'?'已支付':'待处理'}。${obs?`备注：${obs}。`:''}工地：${state.settings.siteName}。谢谢。`;
  if(currentLanguage==='ln') return `Mbote ${w.name}. Paiement na yo ya ${money(p.amount)} mpo na ${formatDate(p.date)} ${p.status==='paid'?'efutami':'ezali kozela'}.${obs?` Observation: ${obs}.`:''} Site: ${state.settings.siteName}. Matondi.`;
  return `Bonjour ${w.name}. Votre paiement de ${money(p.amount)} ${p.status==='paid'?'a été payé':'est en attente'} pour le ${formatDate(p.date)}.${obs?` Observation: ${obs}.`:''} Site: ${state.settings.siteName}. Merci.`;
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
  $('recentPayments').innerHTML=recent.length?recent.map(p=>{const w=getWorker(p.workerId);return `<div class="list-item"><div><strong>${esc(w?.name||t('workerDeleted'))}</strong><small>${formatDate(p.date)} · ${esc(p.observation||t('noObservation'))}</small></div><div><strong>${money(p.amount)}</strong><span class="badge ${p.status}">${p.status==='paid'?t('paid'):t('pending')}</span></div></div>`}).join(''):`<div class="empty">${t('noRecent')}</div>`;
}
function renderWorkers(){
  const q=$('workerSearch').value.trim().toLowerCase();
  const workers=state.workers.filter(w=>[w.name,w.phone,w.note].join(' ').toLowerCase().includes(q));
  $('workersEmpty').classList.toggle('hidden',workers.length>0);
  $('workersList').innerHTML=workers.map(w=>{
    const totals=state.payments.filter(p=>p.workerId===w.id);
    const paid=totals.filter(p=>p.status==='paid').reduce((sum,p)=>sum+Number(p.amount||0),0);
    const actions=currentRole==='admin'
      ? `<div class="actions"><button class="btn mini" data-action="pay-worker" data-id="${w.id}">${t('pay')}</button><button class="btn mini" data-action="edit-worker" data-id="${w.id}">${t('edit')}</button><button class="btn mini danger-outline" data-action="delete-worker" data-id="${w.id}">${t('delete')}</button></div>`
      : '';
    return `<article class="worker-card"><div class="worker-id">${workerCode(w)}</div><h3>${esc(w.name)}</h3><div class="worker-meta">${esc(w.phone)}${w.note?`<br>${esc(w.note)}`:''}<br>${totals.length} ${t('paymentCount')} · ${money(paid)} ${t('paidLower')}</div>${actions}</article>`;
  }).join('');
}
function renderPaymentWorkerOptions(){
  const current=$('paymentWorker').value;
  $('paymentWorker').innerHTML=`<option value="">${t('choose')}</option>`+state.workers.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(w=>`<option value="${w.id}">${workerCode(w)} — ${esc(w.name)}</option>`).join('');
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
    const statusLabel=p.status==='paid'?t('paid'):p.status==='failed'?t('failed'):t('pending');
    const statusClass=p.status==='paid'?'paid':'pending';
    const audit=p.paymentReference||p.processedBy
      ? `<div style="font-size:.75rem;color:#667085;margin-top:4px">${esc(p.paymentReference||t('noReference'))}${p.processedBy?` · ${esc(p.processedBy)}`:''}</div>`:'';
    const actions=currentRole==='accountant'
      ? `<button class="btn mini primary" data-action="process-payment" data-id="${p.id}">${t('process')}</button>`
      : currentRole==='viewer' ? `<span style="color:#667085;font-size:.8rem">${t('viewer')}</span>` : `<button class="btn mini whatsapp" data-action="whatsapp" data-id="${p.id}">WhatsApp</button><button class="btn mini" data-action="edit-payment" data-id="${p.id}">${t('edit')}</button><button class="btn mini danger-outline" data-action="delete-payment" data-id="${p.id}">${t('delete')}</button>`;
    return `<tr><td>${paymentNo(p)}</td><td><strong>${esc(w?.name||t('workerDeleted'))}</strong></td><td>${money(p.amount)}</td><td>${esc(w?.phone||'—')}</td><td>${esc(p.observation||'—')}${audit}</td><td>${formatDate(p.date)}</td><td><span class="badge ${statusClass}">${statusLabel}</span></td><td><div class="actions">${actions}</div></td></tr>`;
  }).join('');
}
function renderSettings(){ $('siteNameInput').value=state.settings.siteName; $('currencyInput').value=state.settings.currency; }
function renderAll(){renderDashboard();renderPaymentWorkerOptions();renderPayments();renderWorkers();renderSettings();applyRoleUI();translateStaticUI();}

function openWorker(id=null){
  if(currentRole!=='admin') return toast(t('adminRequired'));
  $('workerForm').reset();$('workerEditId').value='';$('workerDialogTitle').textContent=id?t('editWorkerTitle'):t('newWorkerTitle');
  if(id){const w=getWorker(id);if(!w)return;$('workerEditId').value=w.id;$('workerName').value=w.name;$('workerPhone').value=w.phone;$('workerNote').value=w.note||'';}
  $('workerDialog').showModal();
}
function openPayment(id=null,workerId=null){
  if(currentRole!=='admin') return toast(t('adminRequired'));
  if(!state.workers.length){toast(t('addWorkerFirst'));return openWorker();}
  $('paymentForm').reset();$('paymentEditId').value='';$('paymentDate').value=today();$('paymentStatus').value='paid';renderPaymentWorkerOptions();$('paymentDialogTitle').textContent=id?t('editPaymentTitle'):t('newPaymentTitle');
  if(id){const p=state.payments.find(x=>x.id===id);if(!p)return;$('paymentEditId').value=p.id;$('paymentWorker').value=p.workerId;$('paymentAmount').value=p.amount;$('paymentDate').value=p.date;$('paymentStatus').value=p.status;$('paymentObservation').value=p.observation||'';} else if(workerId){$('paymentWorker').value=workerId;}
  $('paymentDialog').showModal();
}
function askConfirm(title,text,cb){$('confirmTitle').textContent=title;$('confirmText').textContent=text;confirmCallback=cb;$('confirmDialog').showModal();}

$('workerForm').addEventListener('submit',async e=>{
  if(e.submitter?.value==='cancel')return;e.preventDefault();
  const name=$('workerName').value.trim(),phone=$('workerPhone').value.trim(),note=$('workerNote').value.trim(),id=$('workerEditId').value;
  if(!name||!phone)return toast(t('requiredNamePhone'));
  try{await api('upsert_worker',{worker:{id:id||undefined,name,phone,note}});$('workerDialog').close();await syncData(true);toast(id?t('workerEdited'):t('workerSaved'));}catch(err){toast(err.message);}
});
$('paymentForm').addEventListener('submit',async e=>{
  if(e.submitter?.value==='cancel')return;e.preventDefault();
  const workerId=$('paymentWorker').value,amount=Number($('paymentAmount').value),date=$('paymentDate').value,status=$('paymentStatus').value,observation=$('paymentObservation').value.trim(),id=$('paymentEditId').value;
  if(!workerId||!date||!(amount>=0))return toast('Complétez les champs obligatoires');
  try{const out=await api('upsert_payment',{payment:{id:id||undefined,worker_id:workerId,amount,currency:state.settings.currency,payment_date:date,status,observation}});$('paymentDialog').close();await syncData(true);toast(id?t('paymentEdited'):t('paymentSaved'));const payment=mapPayment(out.payment);if(status==='paid')setTimeout(()=>askConfirm('Envoyer le reçu WhatsApp ?','Le paiement est enregistré. Voulez-vous ouvrir WhatsApp avec le message déjà préparé ?',()=>openWhatsApp(payment)),120);}catch(err){toast(err.message);}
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
