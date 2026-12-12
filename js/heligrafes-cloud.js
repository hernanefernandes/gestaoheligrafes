(() => {
'use strict';
const cfg=window.HELI_SUPABASE_CONFIG;
if(!cfg||!window.supabase?.createClient){console.error('[Heligrafes] Supabase SDK/config indisponível.');return;}
const client=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
window.heliSupabase=client;
const STATE_KEYS=['multi_sales_v52','multi_products_v52','multi_employees_v52','multi_attendance_v52','multi_payroll_payments_v52','multi_shift_history_v52','multi_shift_audit_logs_v52','multi_extra_cash_v52','multi_debt_payments_v52','multi_chat_deleted_v52'];
let identity=null,originalOnload=null,started=false,timer=null,saving=false;const dirtyCloudKeys=new Set(),pendingCloudKeys=new Set();
function prepareUserLocalState(user,isGlobalAdmin){
 const scopeKey='heli_local_scope_user_v1',previousUser=localStorage.getItem(scopeKey)||'';
 if(previousUser===user.id)return false;
 if(previousUser){
  for(const key of STATE_KEYS){const value=localStorage.getItem(key);if(value!==null)localStorage.setItem('heli_user_state_v1_'+previousUser+'_'+key,value);}
 }else{
  for(const key of STATE_KEYS){
   const value=localStorage.getItem(key);
   if(value!==null)localStorage.setItem(isGlobalAdmin?'heli_user_state_v1_'+user.id+'_'+key:'heli_legacy_unscoped_state_v1_'+key,value);
  }
 }
 for(const key of STATE_KEYS){
  let scoped=localStorage.getItem('heli_user_state_v1_'+user.id+'_'+key);
  if(scoped===null&&isGlobalAdmin)scoped=localStorage.getItem('heli_legacy_unscoped_state_v1_'+key);
  if(scoped===null)localStorage.removeItem(key);else localStorage.setItem(key,scoped);
 }
 localStorage.setItem(scopeKey,user.id);
 return true;
}

const el=id=>document.getElementById(id);
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function message(t,err=false){const n=el('heli-auth-message');if(n){n.textContent=t||'';n.style.color=err?'#b91c1c':'#475569';}}
function showLogin(t=''){
 document.documentElement.classList.add('heli-auth-lock');
 if(!el('heli-auth-root')){
  const root=document.createElement('div');root.id='heli-auth-root';
  root.innerHTML='<main class="heli-auth-card"><div class="heli-auth-mark">H</div><p class="heli-auth-eyebrow">GRUPO HELIGRAFES</p><h1>Gestão Heligrafes</h1><p class="heli-auth-subtitle">Acesso seguro à plataforma de gestão</p><form id="heli-auth-form"><label for="heli-auth-email">E-mail</label><input id="heli-auth-email" type="email" autocomplete="username" required value="hernanelimas88@gmail.com"><label for="heli-auth-password">Palavra-passe</label><input id="heli-auth-password" type="password" autocomplete="current-password" required placeholder="A tua palavra-passe"><button id="heli-auth-submit" type="submit">Entrar</button></form><button id="heli-auth-reset" class="heli-auth-link" type="button">Recuperar palavra-passe</button><button id="heli-auth-create" class="heli-auth-link" type="button">Criar conta</button><p id="heli-auth-message" role="status"></p><small>Autenticação protegida pelo Supabase</small></main>';
  document.body.appendChild(root);
  el('heli-auth-form').addEventListener('submit',signIn);
  el('heli-auth-reset').addEventListener('click',resetPassword);
  el('heli-auth-create').addEventListener('click',showCreateAccountForm);
 }
 message(t);
}
async function loadIdentity(user){
 try{
  const p=await client.from('user_profiles').select('user_id,organization_id,full_name,email,avatar_path,is_active').eq('user_id',user.id).maybeSingle();
  if(p.error)throw p.error;if(!p.data){const rq=await client.from('employee_access_requests').select('status').eq('user_id',user.id).maybeSingle();if(rq.data?.status==='pending')throw new Error('Pedido enviado. Aguarde a aprovação do administrador.');if(rq.data?.status==='rejected')throw new Error('Pedido rejeitado. Contacte o administrador.');throw new Error('A conta ainda não foi autorizada pelo administrador.');}if(!p.data.is_active)throw new Error('A conta não está activa no Grupo Heligrafes.');
  const a=await client.from('user_role_assignments').select('role_id,location_id,organization_id').eq('user_id',user.id).eq('organization_id',p.data.organization_id);
  if(a.error)throw a.error;if(!a.data?.length)throw new Error('A conta ainda não tem função atribuída.');
  const ids=[...new Set(a.data.map(x=>x.role_id))];
  const r=await client.from('roles').select('id,code,name').in('id',ids);if(r.error)throw r.error;
  const o=await client.from('organizations').select('id,name,legal_name,currency_code,timezone').eq('id',p.data.organization_id).single();if(o.error)throw o.error;
  const l=await client.from('locations').select('id,code,name').eq('organization_id',p.data.organization_id).eq('is_active',true).order('code');if(l.error)throw l.error;
  const emailSync=await client.rpc('heli_sync_my_email');if(emailSync.error)throw emailSync.error;
  p.data.email=String(user.email||'').toLowerCase();
  identity={user:user,profile:p.data,assignments:a.data,roles:r.data||[],organization:o.data,locations:l.data||[]};
  window.HELI_OFFLINE_MODE=false;
  try{localStorage.setItem('heli_identity_cache_v1',JSON.stringify({user_id:user.id,profile:p.data,assignments:a.data,roles:r.data||[],organization:o.data,locations:l.data||[],cached_at:new Date().toISOString()}));}catch(_){}
 }catch(err){
  let cached=null;try{cached=JSON.parse(localStorage.getItem('heli_identity_cache_v1')||'null');}catch(_){}
  const networkFailure=!navigator.onLine||err instanceof TypeError||/failed to fetch|network|offline|load failed/i.test(String(err?.message||''));
  if(!networkFailure||!cached||cached.user_id!==user.id)throw err;
  identity={user:user,profile:cached.profile,assignments:cached.assignments||[],roles:cached.roles||[],organization:cached.organization,locations:cached.locations||[]};
  window.HELI_OFFLINE_MODE=true;
 }
 window.HELI_USER=user;window.HELI_PROFILE=identity.profile;window.HELI_ORG=identity.organization;window.HELI_ROLES=identity.roles;window.HELI_LOCATIONS=identity.locations;
 window.HELI_HAS_ROLE=(...codes)=>identity.roles.some(role=>codes.includes(role.code));
 const globalAccess=window.HELI_HAS_ROLE('owner','admin');
 const assignedIds=[...new Set(identity.assignments.map(a=>a.location_id).filter(Boolean))];
 if(!globalAccess&&assignedIds.length!==1)throw new Error('A sua conta deve ter exactamente um local atribuído pelo administrador. Contacte a administração.');
 window.HELI_ALLOWED_LOCATIONS=globalAccess?identity.locations:identity.locations.filter(l=>assignedIds.includes(l.id));
 window.HELI_DEFAULT_LOCATION_ID=globalAccess?null:assignedIds[0];
 const defaultLocation=identity.locations.find(l=>l.id===window.HELI_DEFAULT_LOCATION_ID);
 window.HELI_DEFAULT_LOCATION_NAME=defaultLocation?.name||'';
 if(!globalAccess&&!defaultLocation)throw new Error('O local atribuído à sua conta está inactivo ou indisponível. Contacte a administração.');
 window.HELI_CAN_CLOUD_SYNC=()=>window.HELI_HAS_ROLE('owner','admin');
}
async function pushCloudState(keys=STATE_KEYS){
 if(!identity||!window.HELI_CAN_CLOUD_SYNC())return;
 if(saving){keys.forEach(key=>pendingCloudKeys.add(String(key)));return;}saving=true;
 try{
  const rows=[];
  for(const key of keys){const raw=localStorage.getItem(key);if(raw===null)continue;try{rows.push({organization_id:identity.organization.id,state_key:key,snapshot:JSON.parse(raw),revision:Date.now(),updated_by:identity.user.id,updated_at:new Date().toISOString()});}catch(_){console.warn('[Heligrafes] Estado local inválido:',key);}}
  if(rows.length){const q=await client.from('app_state_snapshots').upsert(rows,{onConflict:'organization_id,state_key'});if(q.error)throw q.error;}
  setCloudStatus('Cloud sincronizada • '+new Date().toLocaleTimeString());
 }catch(err){console.error('[Heligrafes] Falha cloud:',err);setCloudStatus('Falha cloud; dados locais preservados.');}
 finally{saving=false;if(pendingCloudKeys.size){const pending=[...pendingCloudKeys];pendingCloudKeys.clear();void pushCloudState(pending);}}
}
async function restoreCloudState(){
 if(!window.HELI_CAN_CLOUD_SYNC())return;
 const q=await client.from('app_state_snapshots').select('state_key,snapshot,updated_at').eq('organization_id',identity.organization.id);
 if(q.error)throw q.error;
 const cloud=new Map((q.data||[]).map(row=>[row.state_key,row.snapshot]));const missing=[];let changed=false;
 for(const key of STATE_KEYS){
  if(cloud.has(key)){
   const remote=JSON.stringify(cloud.get(key));
   const local=localStorage.getItem(key);
   let localNormalized=local;
   try{if(local!==null)localNormalized=JSON.stringify(JSON.parse(local));}catch(_){}
   if(localNormalized!==remote){
    if(local!==null){try{localStorage.setItem('heli_backup_before_cloud_'+key+'_'+Date.now(),local);}catch(_){}}
    localStorage.setItem(key,remote);changed=true;
   }
  }else if(localStorage.getItem(key)!==null)missing.push(key);
 }
 if(missing.length)await pushCloudState(missing);
 return changed;
}

function normalizeStaffName(value){return String(value||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-PT');}
function formatAttendanceClock(value){if(!value)return '-';const date=new Date(value);if(Number.isNaN(date.getTime()))return '-';return new Intl.DateTimeFormat('pt-PT',{timeZone:'Africa/Luanda',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);}
function normalizeStaffPhone(value){return String(value||'').replace(/\D/g,'');}
async function syncLegacyEmployeesToCloud(){
 if(!window.HELI_USER||!window.HELI_HAS_ROLE?.('owner','admin')||!window.HELI_ORG?.id||window.HELI_OFFLINE_MODE)return;
 let legacy=[];try{legacy=JSON.parse(localStorage.getItem('multi_employees_v52')||'[]');}catch(_){}
 if(!Array.isArray(legacy)||!legacy.length)return;
 const [profilesQ,assignmentsQ,existingQ,locationsQ]=await Promise.all([
  client.from('user_profiles').select('user_id,full_name,phone,is_active').eq('organization_id',window.HELI_ORG.id),
  client.from('user_role_assignments').select('user_id,location_id').eq('organization_id',window.HELI_ORG.id),
  client.from('employees').select('id,legacy_employee_id,full_name,role_title,phone,linked_user_id,is_active').eq('organization_id',window.HELI_ORG.id),
  client.from('locations').select('id,is_active').eq('organization_id',window.HELI_ORG.id)
 ]);
 if(profilesQ.error)throw profilesQ.error;if(assignmentsQ.error)throw assignmentsQ.error;if(existingQ.error)throw existingQ.error;if(locationsQ.error)throw locationsQ.error;
 const profiles=(profilesQ.data||[]).filter(p=>p.is_active),existingRows=existingQ.data||[],assignments=assignmentsQ.data||[];
 const activeLocationIds=new Set((locationsQ.data||[]).filter(l=>l.is_active).map(l=>l.id));
 const linkedUsers=new Map();
 existingRows.forEach(row=>{if(row.linked_user_id)linkedUsers.set(row.linked_user_id,row.id);});
 const synced=[];
 for(const emp of legacy){
  if(!emp||emp.id===undefined||!String(emp.name||'').trim())continue;
  const legacyId=String(emp.id),name=String(emp.name).trim(),key=normalizeStaffName(name),active=emp.active!==false;
  let employee=existingRows.find(item=>String(item.legacy_employee_id||'')===legacyId);
  if(!employee){
   const byName=existingRows.filter(item=>!item.legacy_employee_id&&normalizeStaffName(item.full_name)===key);
   if(byName.length===1)employee=byName[0];
  }
  if(!employee){
   const payload={organization_id:window.HELI_ORG.id,legacy_employee_id:legacyId,full_name:name,is_active:active};
   const inserted=await client.from('employees').upsert(payload,{onConflict:'organization_id,legacy_employee_id'}).select('id,legacy_employee_id,full_name,role_title,phone,linked_user_id,is_active').single();
   if(inserted.error)throw inserted.error;
   employee=inserted.data;existingRows.push(employee);
  }else{
   const patch={};
   if(!employee.legacy_employee_id)patch.legacy_employee_id=legacyId;
   if(employee.full_name!==name)patch.full_name=name;
      if(employee.is_active!==active)patch.is_active=active;
   if(Object.keys(patch).length){
    const updated=await client.from('employees').update(patch).eq('id',employee.id).eq('organization_id',window.HELI_ORG.id).select('id,legacy_employee_id,full_name,role_title,phone,linked_user_id,is_active').single();
    if(updated.error)throw updated.error;
    Object.assign(employee,updated.data);
   }
  }
  synced.push({employee,sourcePhone:emp.phone||''});
 }
 for(const syncedEmployee of synced){
  const employee=syncedEmployee.employee;
  if(!employee.is_active)continue;
  const nameKey=normalizeStaffName(employee.full_name),phoneKey=normalizeStaffPhone(syncedEmployee.sourcePhone);
  const byName=profiles.filter(profile=>normalizeStaffName(profile.full_name)===nameKey);
  const byPhone=phoneKey?profiles.filter(profile=>normalizeStaffPhone(profile.phone)===phoneKey):[];
  let profile=null;
  if(byPhone.length===1&&(!byName.length||byName.some(item=>item.user_id===byPhone[0].user_id)))profile=byPhone[0];
  else if(byPhone.length===0&&byName.length===1)profile=byName[0];
  if(!profile)continue;
  const assignedLocations=[...new Set(assignments.filter(a=>a.user_id===profile.user_id&&a.location_id&&activeLocationIds.has(a.location_id)).map(a=>a.location_id))];
  if(assignedLocations.length!==1)continue;
  const linkedToOther=linkedUsers.get(profile.user_id);
  if(linkedToOther&&linkedToOther!==employee.id)continue;
  if(employee.linked_user_id&&employee.linked_user_id!==profile.user_id)continue;
  if(employee.linked_user_id!==profile.user_id){
   const linked=await client.from('employees').update({linked_user_id:profile.user_id}).eq('id',employee.id).eq('organization_id',window.HELI_ORG.id).select('id,legacy_employee_id,full_name,role_title,phone,linked_user_id,is_active').single();
   if(linked.error)throw linked.error;
   Object.assign(employee,linked.data);linkedUsers.set(profile.user_id,employee.id);
  }
  const existing=await client.from('employee_locations').select('id').eq('organization_id',window.HELI_ORG.id).eq('employee_id',employee.id).eq('location_id',assignedLocations[0]).limit(1).maybeSingle();
  if(existing.error)throw existing.error;
  if(!existing.data){
   const inserted=await client.from('employee_locations').insert({organization_id:window.HELI_ORG.id,employee_id:employee.id,location_id:assignedLocations[0]});
   if(inserted.error)throw inserted.error;
  }
 }
}
async function syncLegacyAbsencesToCloud(){
 if(!window.HELI_USER||!window.HELI_HAS_ROLE?.('owner','admin')||!window.HELI_ORG?.id||window.HELI_OFFLINE_MODE)return;
 let staff=[],records=[];
 try{staff=JSON.parse(localStorage.getItem('multi_employees_v52')||'[]');records=JSON.parse(localStorage.getItem('multi_attendance_v52')||'[]');}catch(_){}
 if(!Array.isArray(staff)||!Array.isArray(records)||!records.length)return;
 // Não reenviar faltas que já foram sincronizadas com sucesso.
 const pending=records.filter(record=>record?.status==='FALTA'&&record.cloudSynced!==true);
 if(!pending.length)return;
 const [employeesQ,linksQ]=await Promise.all([
  client.from('employees').select('id,legacy_employee_id').eq('organization_id',window.HELI_ORG.id).not('legacy_employee_id','is',null),
  client.from('employee_locations').select('employee_id,location_id').eq('organization_id',window.HELI_ORG.id)
 ]);
 if(employeesQ.error)throw employeesQ.error;if(linksQ.error)throw linksQ.error;
 const employeeByLegacy=new Map((employeesQ.data||[]).map(row=>[String(row.legacy_employee_id),row]));
 const locationsByEmployee=new Map();
 (linksQ.data||[]).forEach(row=>{if(!locationsByEmployee.has(row.employee_id))locationsByEmployee.set(row.employee_id,new Set());locationsByEmployee.get(row.employee_id).add(row.location_id);});
 const payload=[],syncedKeys=new Set();
 for(const record of pending){
  const employee=employeeByLegacy.get(String(record.empId??''));if(!employee)continue;
  const locations=[...(locationsByEmployee.get(employee.id)||[])];if(locations.length!==1)continue;
  const date=typeof getAttendanceDateKey==='function'?getAttendanceDateKey(record):String(record.date||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
  payload.push({organization_id:window.HELI_ORG.id,employee_id:employee.id,location_id:locations[0],work_date:date,status:'absent',check_in:null,check_out:null,notes:'Falta automática sincronizada pelo RH'});
  syncedKeys.add(String(record.id));
 }
 if(!payload.length)return;
 const result=await client.from('attendance_records').upsert(payload,{onConflict:'employee_id,work_date',ignoreDuplicates:true});
 if(result.error)throw result.error;
 // Só marcar localmente depois da confirmação do Supabase.
 let changed=false;
 for(const record of records){if(syncedKeys.has(String(record.id))&&record.cloudSynced!==true){record.cloudSynced=true;changed=true;}}
 if(changed){
  if(typeof attendance!=='undefined'&&Array.isArray(attendance))attendance.splice(0,attendance.length,...records);
  localStorage.setItem('multi_attendance_v52',JSON.stringify(records));
 }
}
async function syncCloudAttendanceToLegacy(){
 if(!window.HELI_USER||!window.HELI_HAS_ROLE?.('owner','admin')||!window.HELI_ORG?.id||window.HELI_OFFLINE_MODE)return;
 const employeesQ=await client.from('employees').select('id,legacy_employee_id').eq('organization_id',window.HELI_ORG.id).not('legacy_employee_id','is',null);
 if(employeesQ.error)throw employeesQ.error;
 // Ler o histórico por páginas evita o limite máximo de linhas do PostgREST
 // e mantém os registos antigos disponíveis para o histórico e processamento do RH.
 const attendanceRows=[];const pageSize=1000;let page=0;
 while(true){
  const recordsPage=await client.from('attendance_records')
   .select('id,employee_id,work_date,check_in,check_out,status')
   .eq('organization_id',window.HELI_ORG.id)
   .order('work_date',{ascending:true}).order('id',{ascending:true})
   .range(page*pageSize,(page+1)*pageSize-1);
  if(recordsPage.error)throw recordsPage.error;
  attendanceRows.push(...(recordsPage.data||[]));
  if(!recordsPage.data||recordsPage.data.length<pageSize)break;
  page++;
 }

 const legacyIdByEmployee=new Map((employeesQ.data||[]).map(e=>[e.id,String(e.legacy_employee_id)]));
 let local=[];try{local=JSON.parse(localStorage.getItem('multi_attendance_v52')||'[]');}catch(_){}
 if(!Array.isArray(local))local=[];
 const byKey=new Map();
 local.forEach(row=>{const empId=String(row.empId??''),date=typeof getAttendanceDateKey==='function'?getAttendanceDateKey(row):String(row.date||'').slice(0,10);if(empId&&date)byKey.set(empId+'|'+date,row);});
 for(const row of attendanceRows){
  const legacyId=legacyIdByEmployee.get(row.employee_id),date=String(row.work_date||'').slice(0,10);if(!legacyId||!date)continue;
  const key=legacyId+'|'+date,previous=byKey.get(key)||{},status=row.status==='late'?'ATRASO':row.status==='absent'?'FALTA':row.status==='leave'?'LICENÇA':'PRESENTE';
  byKey.set(key,{...previous,id:previous.id??('cloud-'+row.id),cloudId:row.id,empId:legacyId,date,entry:row.check_in?formatAttendanceClock(row.check_in):'-',exit:row.check_out?formatAttendanceClock(row.check_out):null,status,penalty:status==='ATRASO'?200:status==='FALTA'?1000:0,cloudSynced:true});
 }
 const merged=[...byKey.values()];
 if(typeof attendance!=='undefined'&&Array.isArray(attendance))attendance.splice(0,attendance.length,...merged);
 localStorage.setItem('multi_attendance_v52',JSON.stringify(merged));
 if(typeof renderRH==='function')renderRH();
}
let employeeSyncTimer=null,employeeSyncRunning=false;
async function syncLegacyHrWithCloud(){
 if(employeeSyncRunning||!window.HELI_HAS_ROLE?.('owner','admin')||window.HELI_OFFLINE_MODE)return;
 employeeSyncRunning=true;
 try{await syncLegacyEmployeesToCloud();await syncLegacyAbsencesToCloud();await syncCloudAttendanceToLegacy();}
 catch(error){console.warn('[Heligrafes] Sincronização segura do RH:',error.message||error);}
 finally{employeeSyncRunning=false;}
}
function scheduleLegacyHrSync(){if(!window.HELI_HAS_ROLE?.('owner','admin')||window.HELI_OFFLINE_MODE)return;clearTimeout(employeeSyncTimer);employeeSyncTimer=setTimeout(()=>{void syncLegacyHrWithCloud();},1800);}
window.HeligrafesScheduleEmployeeSync=scheduleLegacyHrSync;

let employeeAbsenceRefreshTimer=null;
function renderEmployeeAbsenceCounter(value){
 const count=Math.max(0,Number(value)||0);
 const card=document.getElementById('heli-employee-absence-counter');
 if(!card)return;
 card.classList.remove('hidden');
 const valueNode=document.getElementById('heli-employee-absence-value');
 if(valueNode)valueNode.textContent=String(count);
}
function startEmployeeAbsenceCounter(initialValue){
 if(window.HELI_HAS_ROLE?.('owner','admin'))return;
 renderEmployeeAbsenceCounter(initialValue);
 if(employeeAbsenceRefreshTimer)return;
 employeeAbsenceRefreshTimer=setInterval(async()=>{
  if(document.visibilityState==='hidden')return;
  try{
   const result=await client.rpc('heli_attendance_bootstrap');
   if(result.error)throw result.error;
   renderEmployeeAbsenceCounter(result.data?.absence_count);
  }catch(error){console.warn('[Heligrafes] Não foi possível actualizar a contagem pessoal de faltas:',error.message||error);}
 },300000);
}
function attendanceGateMarkup(message,showMark,showContinue,showRefresh=false){
 const root=el('heli-auth-root');if(!root)return;
 document.documentElement.classList.add('heli-auth-lock');
 root.innerHTML='<main class="heli-auth-card"><div class="heli-auth-mark">H</div><p class="heli-auth-eyebrow">GRUPO HELIGRAFES · RECURSOS HUMANOS</p><h1>Controlo de Presença</h1><p class="heli-auth-subtitle">'+esc(message)+'</p>'+(showMark?'<button id="heli-attendance-mark" type="button" style="width:100%;margin-top:18px;padding:14px;border:0;border-radius:12px;background:#059669;color:#fff;font-weight:800;cursor:pointer">☀️ MARCAR ENTRADA</button>':'')+(showContinue?'<button id="heli-attendance-continue" type="button" style="width:100%;margin-top:18px;padding:14px;border:0;border-radius:12px;background:#2563eb;color:#fff;font-weight:800;cursor:pointer">ENTRADA REGISTADA · CONTINUAR</button>':'')+(showRefresh?'<button id="heli-attendance-refresh" type="button" style="width:100%;margin-top:10px;padding:12px;border:1px solid #2563eb;border-radius:12px;background:#eff6ff;color:#1d4ed8;font-weight:800;cursor:pointer">ACTUALIZAR VALIDAÇÃO</button>':'')+'<button id="heli-attendance-signout" type="button" style="width:100%;margin-top:10px;padding:11px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#334155;font-weight:700;cursor:pointer">Terminar sessão</button><p id="heli-attendance-feedback" role="status" style="margin-top:12px;font-size:12px"></p></main>';
 el('heli-attendance-signout')?.addEventListener('click',async()=>{const result=await client.auth.signOut();if(result.error){const feedback=el('heli-attendance-feedback');if(feedback)feedback.textContent='Não foi possível terminar a sessão. Verifique a ligação.';return;}window.location.reload();});
 el('heli-attendance-refresh')?.addEventListener('click',()=>window.location.reload());
}
async function enforceEmployeeAttendanceBeforeLaunch(){
 let status;
 try{const result=await client.rpc('heli_attendance_bootstrap');if(result.error)throw result.error;status=result.data||{};}
 catch(error){
  const networkFailure=!navigator.onLine||error instanceof TypeError||/failed to fetch|network|offline|load failed/i.test(String(error?.message||''));
  attendanceGateMarkup(networkFailure?'Sem ligação ao servidor para validar a presença. Verifique a ligação e actualize a validação.':'Não foi possível validar o cadastro RH. Confirme com o administrador se o seu cadastro está activo e se existe um único local de trabalho atribuído.',false,false,true);
  return false;
 }
 window.HELI_ATTENDANCE_REQUIRED=true;window.HELI_ATTENDANCE_EMPLOYEE=status;
 startEmployeeAbsenceCounter(status.absence_count);
 if(status.closed||status.check_out){attendanceGateMarkup('A sua saída já foi registada hoje. O acesso operacional está encerrado. Contacte a administração para solicitar a reabertura.',false,false);return false;}
 if(status.check_in){window.HELI_ATTENDANCE_ENTERED=true;attendanceGateMarkup('A sua entrada já foi registada às '+formatAttendanceClock(status.check_in)+'. Confirme para aceder à área de trabalho.',false,true);return await new Promise(resolve=>el('heli-attendance-continue')?.addEventListener('click',()=>resolve(true)));}
 attendanceGateMarkup('Antes de entrar na área de trabalho, confirme a sua presença. A hora será registada automaticamente. Limite de pontualidade: 08:30.',true,false);
 return await new Promise(resolve=>{
  const button=el('heli-attendance-mark');
  button?.addEventListener('click',async()=>{
   button.disabled=true;button.textContent='A registar presença...';
   try{
    const result=await client.rpc('heli_mark_attendance',{p_action:'IN'});
    if(result.error)throw result.error;
    window.HELI_ATTENDANCE_ENTERED=true;window.HELI_ATTENDANCE_EMPLOYEE=result.data||status;resolve(true);
   }catch(error){
    const feedback=el('heli-attendance-feedback');
    if(feedback)feedback.textContent='A marcação não foi concluída. Verifique a ligação ou contacte o administrador.';
    button.disabled=false;button.textContent='☀️ MARCAR ENTRADA';
   }
  });
 });
}
window.HeligrafesPromptAttendanceExit=function(){
 if(!window.HELI_ATTENDANCE_REQUIRED||window.HELI_ATTENDANCE_EXITED)return Promise.resolve(true);
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.id='heli-attendance-exit-prompt';
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,23,42,.72)';
  overlay.innerHTML='<section style="width:min(440px,100%);padding:26px;border-radius:20px;background:#fff;text-align:center;box-shadow:0 24px 70px #0005"><div style="font-size:34px">🌙</div><h2 style="margin:8px 0;font-size:21px;font-weight:900;color:#0f172a">Marcar saída</h2><p style="font-size:14px;color:#475569">A hora será registada automaticamente. Depois desta marcação, o fecho será impresso e a sessão terá de ser terminada.</p><button id="heli-attendance-confirm-exit" type="button" style="width:100%;margin-top:18px;padding:14px;border:0;border-radius:12px;background:#0f172a;color:#fff;font-weight:900;cursor:pointer">🌙 MARCAR SAÍDA</button><button id="heli-attendance-cancel-exit" type="button" style="width:100%;margin-top:9px;padding:11px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#334155;font-weight:700;cursor:pointer">Cancelar fecho</button><p id="heli-attendance-exit-feedback" style="margin-top:10px;font-size:12px;color:#b91c1c"></p></section>';
  document.body.appendChild(overlay);
  el('heli-attendance-cancel-exit')?.addEventListener('click',()=>{overlay.remove();resolve(false);});
  el('heli-attendance-confirm-exit')?.addEventListener('click',async()=>{
   const button=el('heli-attendance-confirm-exit');if(button){button.disabled=true;button.textContent='A registar saída...';}
   try{await window.HeligrafesMarkAttendanceExit();overlay.remove();resolve(true);}
   catch(error){const feedback=el('heli-attendance-exit-feedback');if(feedback)feedback.textContent='A saída não foi registada. Verifique a ligação ou contacte o administrador.';if(button){button.disabled=false;button.textContent='🌙 MARCAR SAÍDA';}}
  });
 });
};
window.HeligrafesMarkAttendanceExit=async function(){
 if(!window.HELI_ATTENDANCE_REQUIRED||window.HELI_ATTENDANCE_EXITED)return true;
 const result=await client.rpc('heli_mark_attendance',{p_action:'OUT'});if(result.error)throw result.error;
 window.HELI_ATTENDANCE_EXITED=true;return true;
};
window.HeligrafesRequireLogout=function(){
 if(!window.HELI_ATTENDANCE_REQUIRED||el('heli-attendance-logout-lock'))return;
 const overlay=document.createElement('div');overlay.id='heli-attendance-logout-lock';
 overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,23,42,.82)';
 overlay.innerHTML='<section style="width:min(440px,100%);padding:28px;border-radius:20px;background:#fff;text-align:center;box-shadow:0 24px 70px #0005"><div style="font-size:34px">🌙</div><h2 style="margin:8px 0;font-size:22px;font-weight:900;color:#0f172a">Fecho concluído</h2><p style="font-size:14px;color:#475569">A saída foi registada. Para terminar o procedimento, encerre agora a sua sessão.</p><button id="heli-attendance-final-signout" type="button" style="width:100%;margin-top:20px;padding:14px;border:0;border-radius:12px;background:#0f172a;color:#fff;font-weight:900;cursor:pointer">Terminar sessão</button><p id="heli-attendance-logout-feedback" style="margin-top:10px;font-size:12px;color:#b91c1c"></p></section>';
 document.body.appendChild(overlay);
 el('heli-attendance-final-signout')?.addEventListener('click',async()=>{const button=el('heli-attendance-final-signout');if(button){button.disabled=true;button.textContent='A terminar sessão...';}const result=await client.auth.signOut();if(result.error){const feedback=el('heli-attendance-logout-feedback');if(feedback)feedback.textContent='Não foi possível terminar a sessão. Verifique a ligação.';if(button){button.disabled=false;button.textContent='Terminar sessão';}return;}window.location.reload();});
};

function setCloudStatus(t){const n=el('heli-cloud-status');if(n)n.textContent=t;}
function scheduleCloudSave(key){if(!identity||!window.HELI_CAN_CLOUD_SYNC())return;if(key&&STATE_KEYS.includes(String(key)))dirtyCloudKeys.add(String(key));clearTimeout(timer);timer=setTimeout(()=>{const keys=[...dirtyCloudKeys];dirtyCloudKeys.clear();if(keys.length)void pushCloudState(keys);},5000);}
async function addSessionBar(){
 if(el('heli-session-bar'))return;
 const bar=document.createElement('div');bar.id='heli-session-bar';
 const fullName=identity.profile.full_name||identity.user.email||'Funcionário';
 const initials=fullName.trim().split(/\\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'F';
 bar.innerHTML='<div class="heli-session-profile"><span class="heli-session-avatar-wrap"><span class="heli-session-avatar-fallback">'+esc(initials)+'</span><img id="heli-session-avatar" class="heli-session-avatar" alt="Foto de perfil de '+esc(fullName)+'" hidden></span><span class="heli-session-user-wrap"><span class="heli-session-user">'+esc(fullName)+'</span><span class="heli-session-online"><i></i> ONLINE</span></span></div><div class="heli-session-meta"><span class="heli-session-time">Entrada: '+new Date().toLocaleString("pt-PT",{timeZone:"Africa/Luanda"})+'</span><span id="heli-cloud-status">Cloud ligada</span></div><button id="heli-signout" type="button">Terminar sessão</button>';
 const topbar=document.querySelector('.app-topbar');
 (topbar||document.body).appendChild(bar);
 const avatar=el('heli-session-avatar'),fallback=bar.querySelector('.heli-session-avatar-fallback');
 // Imagens de perfil desactivadas para reduzir tráfego e consumo de armazenamento.
 el('heli-signout').addEventListener('click',async()=>{if(!confirm('Pretende terminar a sessão?'))return;if(window.HELI_ATTENDANCE_REQUIRED&&!window.HELI_ATTENDANCE_EXITED){try{await window.HeligrafesMarkAttendanceExit();}catch(err){alert(err.message||'Não foi possível registar a saída.');return;}}const result=await client.auth.signOut();if(result.error){alert(result.error.message);return;}window.location.reload();});
}
let productChannel=null;
let productRefreshTimer=null;
async function syncProductCatalog(){
 if(!window.heliSupabase||!window.HELI_ORG?.id)return;
 const q=await client.from('products').select('id,sku,name,sale_price,cost_price,min_stock,max_stock,unit,category_id,is_active,track_stock,image_path').eq('organization_id',window.HELI_ORG.id).eq('is_active',true);
 if(q.error){console.warn('[Heligrafes] Catálogo cloud:',q.error.message);return;}
 const active=q.data||[];
 const activeIds=new Set(active.map(p=>String(p.id)));
 active.forEach(p=>window.HeligrafesApplyCloudProduct?.(p));
 // Remove do catálogo local apenas IDs UUID geridos pela cloud que já não estão activos.
 const stale=(window.products||[]).filter(p=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(p.id||''))&&!activeIds.has(String(p.id)));
 stale.forEach(p=>window.HeligrafesRemoveCloudProduct?.(p.id));
}
function queueProductCatalogRefresh(){
 clearTimeout(productRefreshTimer);
 productRefreshTimer=setTimeout(()=>{void syncProductCatalog();},350);
}
function subscribeProductCatalog(){
 if(productChannel||!window.HELI_ORG?.id)return;
 productChannel=client.channel('heli-product-catalog-'+window.HELI_ORG.id)
 .on('postgres_changes',{event:'*',schema:'public',table:'products',filter:'organization_id=eq.'+window.HELI_ORG.id},payload=>{
  const p=payload.new||payload.old;
  if(payload.eventType==='DELETE'||p?.is_active===false){
   window.HeligrafesRemoveCloudProduct?.(p?.id);
   return;
  }
  if(p?.is_active===true)window.HeligrafesApplyCloudProduct?.(p);
  else queueProductCatalogRefresh();
 }).subscribe();
}
async function launch(user){
 if(started)return;
 try{
  await loadIdentity(user);
  if(prepareUserLocalState(user,window.HELI_HAS_ROLE('owner','admin'))){window.location.reload();return;}
  if(!window.HELI_OFFLINE_MODE){const login=await client.rpc('heli_register_login');if(login.error)console.warn('[Heligrafes] Registo de entrada:',login.error.message);else window.HELI_LOGIN_SESSION_ID=login.data;}
  const restored=window.HELI_OFFLINE_MODE?false:await restoreCloudState();if(restored){window.location.reload();return;}
  const canAdmin=window.HELI_HAS_ROLE('owner','admin');
  if(!canAdmin){
   if(window.HELI_OFFLINE_MODE){attendanceGateMarkup('A marcação de presença exige ligação ao servidor. Restabeleça a internet e tente novamente.',false,false,true);return;}
   const attendanceAllowed=await enforceEmployeeAttendanceBeforeLaunch();if(!attendanceAllowed)return;
  }
  ['multi_ops_github_config_v52','multi_ops_github_sha_v52','multi_chat_github_config_v52','multi_chat_github_sha_v52'].forEach(k=>localStorage.removeItem(k));
  started=true;document.documentElement.classList.remove('heli-auth-lock');el('heli-auth-root')?.remove();addSessionBar();
  window.dispatchEvent(new CustomEvent('heli-auth-ready'));
  if(!window.HELI_OFFLINE_MODE){await syncProductCatalog();subscribeProductCatalog();}
  if(!canAdmin){
   ['heli-admin-nav-heading','btn-gestao-produtos','btn-stocks','btn-heli-orders-list','btn-relatorios','btn-historico'].forEach(id=>{const n=el(id);if(n)n.style.display='none';});
   document.querySelectorAll('.heli-department-tab[data-tab="heli-orders-list"]').forEach(n=>n.style.display='none');
  }
  if(!window.__heliStorageWrapped){
   const originalSetItem=Storage.prototype.setItem;
   const cloudKeys=new Set(STATE_KEYS);
   Storage.prototype.setItem=function(key,value){
    const result=originalSetItem.call(this,key,value);
    if(this===window.localStorage&&cloudKeys.has(String(key)))scheduleCloudSave(String(key));
    return result;
   };
   window.__heliStorageWrapped=true;
  }
  if(typeof originalOnload==='function')originalOnload.call(window,new Event('load'));
  if(canAdmin&&!window.HELI_OFFLINE_MODE)await syncLegacyHrWithCloud();
  setCloudStatus(window.HELI_OFFLINE_MODE?'Modo offline • vendas serão guardadas neste dispositivo':(window.HELI_CAN_CLOUD_SYNC()?'Cloud ligada • sincronização automática':'Sessão activa • acesso cloud restrito'));
  // restoreCloudState() já publica apenas snapshots em falta; não reenviar todos os módulos no login.
 }catch(err){console.error('[Heligrafes] Erro de arranque:',err);showLogin(err.message||'Não foi possível iniciar a aplicação.');}
}
async function signIn(event){
 event.preventDefault();const btn=el('heli-auth-submit');btn.disabled=true;btn.textContent='A autenticar...';message('A validar as credenciais...');
 try{const q=await client.auth.signInWithPassword({email:el('heli-auth-email').value.trim(),password:el('heli-auth-password').value});if(q.error)throw q.error;sessionStorage.setItem('heli_login_refresh_user_v1',q.data.user.id);const refreshUrl=new URL(window.location.href);refreshUrl.searchParams.set('__heli_login_refresh',String(Date.now()));window.location.replace(refreshUrl.toString());return;}
 catch(err){message(err.message||'Falha no início de sessão.',true);}
 finally{if(btn.isConnected){btn.disabled=false;btn.textContent='Entrar';}}
}
function showCreateAccountForm(){
 const root=el('heli-auth-root');
 root.innerHTML='<main class="heli-auth-card"><div class="heli-auth-mark">H</div><p class="heli-auth-eyebrow">GRUPO HELIGRAFES</p><h1>Criar conta</h1><p class="heli-auth-subtitle">Crie a sua conta. O acesso será activado após aprovação do administrador.</p><form id="heli-signup-form"><label for="heli-signup-name">Nome completo</label><input id="heli-signup-name" required autocomplete="name"><label for="heli-signup-email">E-mail</label><input id="heli-signup-email" type="email" required autocomplete="email" value="'+esc(el('heli-auth-email')?.value||'')+'"><label for="heli-signup-phone">Telefone (opcional)</label><input id="heli-signup-phone" type="tel" autocomplete="tel"><label for="heli-signup-password">Palavra-passe</label><input id="heli-signup-password" type="password" minlength="8" required autocomplete="new-password"><button id="heli-signup-submit" type="submit">Criar conta</button></form><button id="heli-signup-back" class="heli-auth-link" type="button">Voltar ao login</button><p id="heli-auth-message" role="status"></p><small>Sem convite. O administrador aprova o acesso.</small></main>';
 el('heli-signup-back').onclick=()=>showLogin('');
 el('heli-signup-form').addEventListener('submit',async e=>{e.preventDefault();const btn=el('heli-signup-submit');btn.disabled=true;btn.textContent='A criar conta...';try{const full_name=el('heli-signup-name').value.trim(),email=el('heli-signup-email').value.trim().toLowerCase(),phone=el('heli-signup-phone').value.trim(),password=el('heli-signup-password').value;if(full_name.length<3||password.length<8)throw new Error('Informe o nome completo e uma palavra-passe com pelo menos 8 caracteres.');const q=await client.auth.signUp({email,password,options:{data:{full_name,phone}}});if(q.error)throw q.error;if(q.data.session)await client.auth.signOut();message('Conta criada. O pedido foi enviado ao administrador. Aguarde a aprovação antes de entrar.');btn.textContent='Conta criada';}catch(err){message(err.message||'Não foi possível criar a conta.',true);btn.disabled=false;btn.textContent='Criar conta';}});
}
async function resetPassword(){
 const email=el('heli-auth-email').value.trim();if(!email)return message('Introduza o seu e-mail.',true);
 message('A solicitar o link de recuperação...');
 const q=await client.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
 message(q.error?q.error.message:'Se a conta existir, receberá um link de recuperação.');
}
function showSetPassword(user){
 document.documentElement.classList.add('heli-auth-lock');
 let root=el('heli-auth-root');if(!root){root=document.createElement('div');root.id='heli-auth-root';document.body.appendChild(root);}
 root.innerHTML='<main class="heli-auth-card"><div class="heli-auth-mark">H</div><p class="heli-auth-eyebrow">GRUPO HELIGRAFES</p><h1>Definir palavra-passe</h1><p class="heli-auth-subtitle">Crie uma palavra-passe pessoal para concluir a activação da sua conta.</p><form id="heli-set-password-form"><label for="heli-new-password">Nova palavra-passe</label><input id="heli-new-password" type="password" autocomplete="new-password" minlength="8" required placeholder="Mínimo de 8 caracteres"><label for="heli-confirm-password">Confirmar palavra-passe</label><input id="heli-confirm-password" type="password" autocomplete="new-password" minlength="8" required placeholder="Repita a palavra-passe"><button id="heli-set-password-submit" type="submit">Guardar palavra-passe</button></form><p id="heli-auth-message" role="status"></p><small>Depois de guardar, poderá entrar com o seu e-mail.</small></main>';
 root.querySelector('#heli-set-password-form').addEventListener('submit',async e=>{e.preventDefault();const p=el('heli-new-password').value,confirm=el('heli-confirm-password').value,btn=el('heli-set-password-submit');if(p.length<8)return message('Use pelo menos 8 caracteres.',true);if(p!==confirm)return message('As palavras-passe não coincidem.',true);btn.disabled=true;btn.textContent='A guardar...';const result=await client.auth.updateUser({password:p});if(result.error){message(result.error.message,true);btn.disabled=false;btn.textContent='Guardar palavra-passe';return;}history.replaceState({},document.title,window.location.pathname);message('Palavra-passe definida. A abrir a aplicação...');await launch(result.data.user||user);});
}
async function boot(){
 showLogin('A verificar a sessão...');
 const q=await client.auth.getSession();if(q.error)return message(q.error.message,true);
 const session=q.data.session;
 const flow=new URLSearchParams(window.location.search).get('flow');
 const hashType=new URLSearchParams(window.location.hash.replace(/^#/,'')).get('type');
 if(session?.user&&(flow==='invite'||hashType==='invite'||hashType==='recovery')){showSetPassword(session.user);return;}
 if(session?.user){sessionStorage.removeItem('heli_login_refresh_user_v1');await launch(session.user);}else message('Introduza o e-mail e a palavra-passe para entrar.');
}
window.checkPermission=async function(text){if(!identity)return false;const ok=window.HELI_HAS_ROLE('owner','admin');if(!ok)alert(text||'Não tem permissão para esta operação.');return ok;};
originalOnload=window.onload;window.onload=null;boot();
})();