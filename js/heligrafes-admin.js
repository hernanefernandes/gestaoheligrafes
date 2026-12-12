(() => {
'use strict';
const $=id=>document.getElementById(id), db=()=>window.heliSupabase;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>(Number(v)||0).toLocaleString('pt-AO',{maximumFractionDigits:2})+' Kz';
let selectedLocation='', range='today', channel=null, adminStockAlertTimer=null, adminRealtimeRefreshTimer=null;
const pendingAdminRefreshes=new Set();
const org=()=>window.HELI_ORG?.id, locations=()=>window.HELI_ALLOWED_LOCATIONS||[];
function admin(){return !!window.HELI_HAS_ROLE?.('owner','admin');}
function queueAdminRefresh(kind){
 pendingAdminRefreshes.add(kind);
 clearTimeout(adminRealtimeRefreshTimer);
 adminRealtimeRefreshTimer=setTimeout(()=>{
  const pending=[...pendingAdminRefreshes];pendingAdminRefreshes.clear();
  if(!$('heli-admin')?.classList.contains('open')||document.visibilityState==='hidden')return;
  const coreRefresh=pending.some(x=>['sales','products','stock'].includes(x));
  if(coreRefresh)void loadAll();
  if(pending.includes('access'))void loadAccess().catch(e=>status('Falha ao actualizar acessos: '+e.message,true));
  if(!coreRefresh&&pending.includes('finance')&&!$('ha-finance')?.classList.contains('hidden'))void loadFinance();
  if(pending.includes('orders')&&!$('ha-orders')?.classList.contains('hidden'))void loadOrders();
 },1200);
}
function status(t,bad=false){const n=$('heli-admin-status');if(n){n.textContent=t;n.style.color=bad?'#b91c1c':'#166534';}}
function inject(){
 if(!$('heli-admin-style')){
 const s=document.createElement('style');s.id='heli-admin-style';s.textContent=
'#heli-admin-launch{position:fixed;right:18px;bottom:78px;z-index:2147483000!important;display:block;visibility:visible;opacity:1;background:#f4b51c;color:#12315c;border:0;border-radius:12px;padding:12px 16px;font-weight:900;box-shadow:0 8px 24px #063b8f33;cursor:pointer}'+
'#heli-admin{position:fixed;inset:0;z-index:10002;background:#f2f6fc;color:#183451;display:none;overflow:auto;font-family:Inter,system-ui,sans-serif}'+
'#heli-admin.open{display:block}#heli-admin .wrap{max-width:1440px;margin:auto;padding:22px}'+
'#heli-admin .head{display:flex;justify-content:space-between;align-items:center;gap:16px;background:linear-gradient(120deg,#062c70,#0755ad);color:white;padding:22px;border-radius:18px}'+
'#heli-admin .head h2{font-size:22px;font-weight:900}#heli-admin .head p{font-size:12px;color:#cde5ff;margin-top:5px}'+
'#heli-admin button,#heli-admin select,#heli-admin input{font:inherit}#heli-admin button{cursor:pointer}'+
'#heli-admin .close{background:#fff;color:#12315c;border-radius:9px;padding:9px 13px;font-weight:900}'+
'#heli-admin .toolbar{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}'+
'#heli-admin select,#heli-admin input{background:white;border:1px solid #cad8e8;border-radius:9px;padding:10px;color:#17324d}'+
'#heli-admin .tabs{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}'+
'#heli-admin .tab{background:#e4edf8;color:#315579;border-radius:9px;padding:10px 14px;font-weight:800;font-size:12px}'+
'#heli-admin .tab.active{background:#0755ad;color:white}'+
'#heli-admin .cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}'+
'#heli-admin .card{background:white;border:1px solid #dce7f3;border-radius:15px;padding:16px;box-shadow:0 6px 18px #1c47710c}'+
'#heli-admin .card small{color:#6b829b;font-size:11px;font-weight:800;text-transform:uppercase}'+
'#heli-admin .card strong{display:block;color:#063b8f;font-size:24px;font-weight:900;margin-top:8px}'+
'#heli-admin h3{font-size:15px;font-weight:900;margin:20px 0 10px}'+
'#heli-admin .tablebox{overflow:auto;background:white;border:1px solid #dce7f3;border-radius:14px}'+
'#heli-admin table{width:100%;border-collapse:collapse;min-width:620px;font-size:12px}'+
'#heli-admin th,#heli-admin td{padding:12px;text-align:left;border-bottom:1px solid #edf2f8}'+
'#heli-admin th{color:#607993;background:#f6f9fd;font-size:10px;text-transform:uppercase}'+
'#heli-admin .low{color:#b91c1c;font-weight:900}#heli-admin .good{color:#047857;font-weight:800}'+
'#heli-admin .formgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;background:white;border:1px solid #dce7f3;border-radius:14px;padding:14px}'+
'#heli-admin .formgrid button{background:#0755ad;color:white;border-radius:9px;padding:10px;font-weight:900}'+
'#heli-admin .muted{color:#6b829b;font-size:12px}#heli-admin .hidden{display:none!important}'+
'@media(max-width:800px){#heli-admin .cards{grid-template-columns:repeat(2,minmax(0,1fr))}#heli-admin .formgrid{grid-template-columns:1fr 1fr}#heli-admin .wrap{padding:12px}#heli-admin .head h2{font-size:18px}}'+
'@media(max-width:460px){#heli-admin .cards{grid-template-columns:1fr 1fr}#heli-admin .formgrid{grid-template-columns:1fr}#heli-admin-launch{right:10px;bottom:70px}}';
 document.head.append(s);
 }

 if(!$('heli-admin-polish-style')){
  const polish=document.createElement('style');polish.id='heli-admin-polish-style';
  polish.textContent=
  '#heli-admin{background:radial-gradient(circle at 92% 0%,#dceeff 0,transparent 30%),linear-gradient(135deg,#f4f8fe,#edf3fb);color:#17324d}'+
  '#heli-admin .wrap{max-width:1500px;padding:clamp(12px,2.4vw,30px)}'+
  '#heli-admin .head{position:relative;overflow:hidden;min-height:118px;padding:clamp(18px,2.5vw,30px);border:1px solid #1c66b5;border-radius:22px;background:linear-gradient(118deg,#04265f 0%,#0755ad 58%,#0b85c5 100%);box-shadow:0 18px 38px #063b8f2b}'+
  '#heli-admin .head:after{content:"";position:absolute;width:220px;height:220px;right:10%;top:-130px;border:22px solid #ffffff16;border-radius:50%;pointer-events:none}'+
  '#heli-admin .head h2{font-size:clamp(20px,2.2vw,28px);letter-spacing:-.035em}'+
  '#heli-admin .head p{font-size:11px;letter-spacing:.13em;font-weight:800;text-transform:uppercase;color:#c9e6ff}'+
  '#heli-admin .close{position:relative;z-index:1;border:1px solid #ffffff8c;background:#fff;color:#12315c;border-radius:12px;padding:10px 15px;box-shadow:0 6px 16px #001c4630;transition:.2s}'+
  '#heli-admin .close:hover{transform:translateY(-2px);background:#fff8e4;box-shadow:0 10px 20px #001c4640}'+
  '#heli-admin .toolbar{align-items:center;padding:12px;border:1px solid #d9e7f6;border-radius:16px;background:#ffffffc9;box-shadow:0 8px 22px #244c780b}'+
  '#heli-admin .toolbar select{min-width:170px}'+
  '#heli-admin .tab{position:relative;border:1px solid #d7e5f4;background:linear-gradient(180deg,#f5f9ff,#e7f0fa);color:#365878;border-radius:11px;padding:10px 14px;transition:transform .18s,box-shadow .18s,background .18s,color .18s}'+
  '#heli-admin .tab:hover{transform:translateY(-2px);box-shadow:0 8px 16px #164b821c;background:#fff;color:#0755ad}'+
  '#heli-admin .tab.active{background:linear-gradient(135deg,#0755ad,#087fc0);border-color:#087fc0;color:#fff;box-shadow:0 8px 18px #0755ad35}'+
  '#heli-admin .cards{gap:14px;margin:14px 0 20px}'+
  '#heli-admin .card{position:relative;overflow:hidden;border:1px solid #d9e7f5;border-radius:17px;background:linear-gradient(145deg,#fff,#f7fbff);box-shadow:0 8px 22px #1c477110;transition:transform .2s,box-shadow .2s,border-color .2s}'+
  '#heli-admin .card:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(180deg,#1faee5,#0755ad)}'+
  '#heli-admin .card:hover{transform:translateY(-3px);border-color:#a9cbea;box-shadow:0 15px 28px #1c47711c}'+
  '#heli-admin .card small{letter-spacing:.08em;color:#68819d}'+
  '#heli-admin .card strong{font-size:clamp(21px,2.3vw,29px);letter-spacing:-.04em;color:#063b8f}'+
  '#heli-admin h3{display:flex;align-items:center;gap:9px;margin:24px 0 11px;color:#123d70;font-size:14px;letter-spacing:.015em}'+
  '#heli-admin h3:before{content:"";width:7px;height:19px;border-radius:9px;background:linear-gradient(180deg,#f9bd17,#f36d16)}'+
  '#heli-admin .tablebox{border:1px solid #dce8f5;border-radius:15px;box-shadow:0 8px 20px #244c7809}'+
  '#heli-admin table{font-size:12px}'+
  '#heli-admin th{position:sticky;top:0;z-index:1;background:#edf5fd;color:#476887;letter-spacing:.08em}'+
  '#heli-admin tbody tr{transition:background .15s}#heli-admin tbody tr:hover{background:#f2f8ff}'+
  '#heli-admin td{color:#294763}'+
  '#heli-admin td button,#heli-admin .formgrid button{border:1px solid #0755ad;background:linear-gradient(135deg,#0755ad,#087fc0)!important;color:#fff!important;border-radius:10px!important;padding:9px 12px!important;font-weight:900;box-shadow:0 5px 12px #0755ad24;transition:transform .18s,box-shadow .18s,filter .18s}'+
  '#heli-admin td button:hover,#heli-admin .formgrid button:hover{transform:translateY(-2px);filter:brightness(1.08);box-shadow:0 9px 18px #0755ad35}'+
  '#heli-admin button:focus-visible,#heli-admin input:focus-visible,#heli-admin select:focus-visible{outline:3px solid #1faee580;outline-offset:2px}'+
  '#heli-admin .formgrid{border:1px solid #dce8f5;border-radius:16px;background:linear-gradient(145deg,#fff,#f7fbff);box-shadow:0 8px 20px #244c7809}'+
  '#heli-admin .formgrid input,#heli-admin .formgrid select{min-width:0;border-color:#d2e0ef;transition:border-color .18s,box-shadow .18s}'+
  '#heli-admin .formgrid input:focus,#heli-admin .formgrid select:focus,#heli-admin .toolbar select:focus{border-color:#1faee5;box-shadow:0 0 0 4px #1faee51c;outline:0}'+
  '#heli-admin #heli-admin-status{display:flex;align-items:center;gap:8px;padding:11px 13px;border:1px solid #dce8f5;border-radius:12px;background:#fff;font-weight:800}'+
  '#heli-admin #heli-admin-status:before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 4px #16a34a18}'+
  '#heli-admin-launch{background:linear-gradient(135deg,#ffd65a,#f4b51c)!important;border:1px solid #e5a900!important;border-radius:14px!important;box-shadow:0 12px 26px #063b8f30!important;transition:transform .2s,box-shadow .2s!important}'+
  '#heli-admin-launch:hover{transform:translateY(-3px) scale(1.02);box-shadow:0 17px 32px #063b8f40!important}'+
  '@media(max-width:800px){#heli-admin .toolbar{align-items:stretch}#heli-admin .toolbar select,#heli-admin .toolbar button{flex:1 1 100%}#heli-admin .tabs{flex-wrap:nowrap;overflow-x:auto;padding:2px 1px 10px;scrollbar-width:thin}#heli-admin .tab{white-space:nowrap}}'+
  '@media(prefers-reduced-motion:reduce){#heli-admin *{transition:none!important;animation:none!important}}';
  document.head.append(polish);
 }
 if(!$('heli-admin')){
 const root=document.createElement('section');root.id='heli-admin';root.innerHTML=
'<div class="wrap"><header class="head"><div><h2>Painel de Administração</h2><p>GRUPO HELIGRAFES · controlo de vendas, stock e equipa</p></div><button class="close" id="heli-admin-close">Fechar ✕</button></header>'+
'<div class="toolbar"><select id="heli-admin-location"><option value="">Todos os locais autorizados</option></select><select id="heli-admin-range"><option value="today">Hoje</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option></select><button class="tab active" id="heli-admin-refresh">Actualizar dados ↻</button></div>'+
'<div class="cards"><div class="card"><small>Vendas recebidas</small><strong id="ha-sales">—</strong></div><div class="card"><small>Número de vendas</small><strong id="ha-count">—</strong></div><div class="card"><small>Produtos cadastrados</small><strong id="ha-products">—</strong></div><div class="card"><small>Produtos com stock baixo</small><strong id="ha-low">—</strong></div></div>'+
'<nav class="tabs"><button class="tab active" data-tab="overview">Resumo</button><button class="tab" data-tab="stock">Stock e reposição</button><button class="tab" data-tab="products">Produtos</button><button class="tab" data-tab="team">Funcionários</button><button class="tab" data-tab="access">Acessos</button><button class="tab" data-tab="performance">Metas e horários</button><button class="tab" data-tab="sales">Vendas</button><button class="tab" data-tab="finance">Financeiro</button><button class="tab" data-tab="orders">Encomendas</button></nav>'+
'<section id="ha-overview"><h3>🔴 Ruptura de stock — aviso exclusivo da administração</h3><div id="ha-zero-alerts" class="tablebox"></div><h3>Produtos em baixa para reposição por local</h3><div id="ha-alerts" class="tablebox"></div><h3>Vendas diárias por local e melhor vendedor</h3><div id="ha-daily-locations" class="tablebox"></div><h3>Últimas vendas</h3><div id="ha-recent" class="tablebox"></div></section>'+
'<section id="ha-stock" class="hidden"><h3>Repor stock</h3><p class="muted">A reposição actualiza o saldo do local e cria um movimento de stock.</p><div class="formgrid"><select id="ha-restock-product"></select><select id="ha-restock-location"></select><input id="ha-restock-qty" type="number" min="0.01" step="0.01" placeholder="Quantidade a adicionar"><input id="ha-restock-cost" type="number" min="0" step="0.01" placeholder="Custo unitário (Kz)"><input id="ha-restock-note" placeholder="Nota / fornecedor"><select id="ha-restock-scope"><option value="single">Apenas o local seleccionado</option><option value="all">Todos os locais</option></select><button id="ha-restock-submit">Registar reposição</button></div><h3>Saldo por local</h3><div id="ha-stock-table" class="tablebox"></div><h3>Movimentos recentes</h3><div id="ha-movements" class="tablebox"></div></section>'+
'<section id="ha-products" class="hidden"><h3>Cadastrar produto</h3><div class="formgrid"><input id="ha-new-sku" placeholder="Código / SKU"><input id="ha-new-name" placeholder="Nome do produto"><input id="ha-new-price" type="number" min="0" placeholder="Preço de venda (Kz)"><input id="ha-new-cost" type="number" min="0" placeholder="Custo (Kz)"><input id="ha-new-min" type="number" min="0" placeholder="Stock mínimo"><input id="ha-new-max" type="number" min="0" placeholder="Stock máximo (0 = sem limite)"><button id="ha-product-submit">Guardar produto</button></div><h3>Catálogo e limites de stock (mínimo/máximo editáveis)</h3><div id="ha-products-table" class="tablebox"></div><h3>Produtos vendidos por local e funcionário</h3><div id="ha-products-by-location" class="tablebox"></div></section>'+
'<section id="ha-team" class="hidden"><h3>Registar funcionário</h3><div class="formgrid"><input id="ha-emp-name" placeholder="Nome completo"><input id="ha-emp-role" placeholder="Função / cargo"><input id="ha-emp-phone" placeholder="Telefone"><select id="ha-emp-location"></select><button id="ha-emp-submit">Guardar funcionário</button></div><p class="muted" style="margin-top:9px">Este formulário regista o funcionário no cadastro de RH. A conta de acesso exige convite seguro pelo serviço de autenticação; não será criada com palavra-passe exposta no navegador.</p><h3>Equipa registada</h3><div id="ha-team-table" class="tablebox"></div></section>'+
'<section id="ha-access" class="hidden"><h3>Criar conta de acesso</h3><p class="muted">Cria a conta, o perfil, a função e o local. O funcionário recebe um link seguro por e-mail para criar a sua própria palavra-passe. Não introduza nem partilhe palavras-passe.</p><div class="formgrid"><input id="ha-account-name" placeholder="Nome completo"><input id="ha-account-email" type="email" placeholder="E-mail do funcionário"><input id="ha-account-phone" type="tel" placeholder="Telefone (opcional)"><select id="ha-account-role"><option value="cashier">Caixa / Vendedor</option><option value="production">Produção</option><option value="hr">Recursos Humanos</option><option value="auditor">Auditoria</option><option value="manager">Gerente</option></select><select id="ha-account-location"></select><button id="ha-account-submit">Criar conta e enviar link seguro</button></div><h3>Pedidos de acesso pendentes</h3><p class="muted">Aprove os funcionários que criaram conta sem convite.</p><div id="ha-pending-requests" class="tablebox"></div><h3>Contas e permissões existentes</h3><p class="muted">Ajuste a função e o local das contas já confirmadas.</p><div id="ha-access-table" class="tablebox"></div></section><section id="ha-performance" class="hidden"><h3>Metas, horários e desempenho por funcionário</h3><p class="muted">Define a meta semanal e mensal e o horário permitido para registar vendas. As vendas fora do horário serão assinaladas para análise.</p><div id="ha-performance-table" class="tablebox"></div><h3>Entradas recentes no sistema</h3><div id="ha-attendance-table" class="tablebox"></div><h3>Produtos mais vendidos</h3><div id="ha-best-products" class="tablebox"></div></section><section id="ha-sales" class="hidden"><h3>Vendas por funcionário (e-mail)</h3><div id="ha-sales-by-user" class="tablebox"></div><h3>Vendas no período</h3><div id="ha-sales-table" class="tablebox"></div></section><section id="ha-finance" class="hidden"><h3>Controlo financeiro por local</h3><p class="muted">Entradas consideram valores pagos nas vendas POS sincronizadas. Saídas consideram despesas lançadas nesta área. Períodos sem registos são apresentados como dados em falta, não como saldo zero confirmado.</p><div class="cards"><div class="card"><small>Entradas · mês actual</small><strong id="hf-month-in">—</strong></div><div class="card"><small>Despesas · mês actual</small><strong id="hf-month-out">—</strong></div><div class="card"><small>Entradas · últimos 7 dias</small><strong id="hf-week-in">—</strong></div><div class="card"><small>Despesas · últimos 7 dias</small><strong id="hf-week-out">—</strong></div></div><h3>Resumo por local · semana e mês</h3><div id="hf-location-summary" class="tablebox"></div><h3>Despesas mensais por categoria e local</h3><div id="hf-category-summary" class="tablebox"></div><h3>Últimas saídas registadas</h3><div id="hf-expense-history" class="tablebox"></div><p id="hf-finance-note" class="muted" style="margin-top:10px"></p></section><section id="ha-orders" class="hidden"><h3>Encomendas, departamentos e dívidas — todos os locais</h3><p class="muted">Visão consolidada de todas as vendas e encomendas sincronizadas, separadas por local e departamento. Esta consulta é exclusiva da administração.</p><div id="ha-orders-summary" class="cards"></div><div class="toolbar"><select id="ha-orders-department"><option value="">Todos os departamentos</option><option value="ACADEMICO">Trabalho Académico</option><option value="TSHIRTS">T-Shirts &amp; Brindes</option><option value="TABACARIA">Venda Diária</option><option value="OUTROS">Outros departamentos</option></select><select id="ha-orders-location"><option value="">Todos os locais</option></select><select id="ha-orders-status"><option value="">Todos os pagamentos</option><option value="pending">Com dívida pendente</option><option value="paid">Totalmente pagos</option></select></div><h3>Registo de encomendas e vendas</h3><div id="ha-orders-table" class="tablebox"></div><h3>Dívidas pendentes por cliente e local</h3><div id="ha-orders-debts" class="tablebox"></div></section><p id="heli-admin-status" class="muted" role="status" style="margin:14px 2px">A preparar painel...</p></div>';
 document.body.append(root);
 }
 let launch=$('heli-admin-launch');
 if(!launch){launch=document.createElement('button');launch.id='heli-admin-launch';launch.textContent='Painel Admin';document.body.append(launch);}
 launch.style.cssText='position:fixed;right:18px;bottom:78px;z-index:2147483000;display:block;visibility:visible;opacity:1;background:#f4b51c;color:#12315c;border:0;border-radius:12px;padding:12px 16px;font-weight:900;box-shadow:0 8px 24px #063b8f33;cursor:pointer';
 launch.onclick=()=>open();if($('heli-admin-close'))$('heli-admin-close').onclick=()=>{ $('heli-admin')?.classList.remove('open'); if(adminStockAlertTimer){clearInterval(adminStockAlertTimer);adminStockAlertTimer=null;} };
 $('heli-admin-refresh').onclick=()=>loadAll();
 $('heli-admin-location').onchange=e=>{selectedLocation=e.target.value;loadAll();};
 $('heli-admin-range').onchange=e=>{range=e.target.value;loadAll();};
 $('heli-admin').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
 $('ha-restock-submit').onclick=restock;$('ha-product-submit').onclick=addProduct;$('ha-emp-submit').onclick=addEmployee;$('ha-account-submit').onclick=createAccount;
}
function tab(name){['overview','stock','products','team','access','performance','sales','finance','orders'].forEach(x=>$('ha-'+x).classList.toggle('hidden',x!==name));document.querySelectorAll('#heli-admin [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));if(name==='access')loadAccess().catch(e=>status('Falha ao carregar acessos: '+e.message,true));if(name==='performance')loadPerformance().catch(e=>status('Falha ao carregar desempenho: '+e.message,true));if(name==='finance')loadFinance().catch(e=>status('Falha ao carregar financeiro: '+e.message,true));if(name==='orders')loadOrders().catch(e=>status('Falha ao carregar encomendas: '+e.message,true));}
function table(headers,rows,empty='Sem registos.'){const safeRows=Array.isArray(rows)?rows.filter(row=>typeof row==='string'):[];if(!Array.isArray(rows))console.error('[Heligrafes Admin] Dados de tabela inválidos; esperado array.',rows);return '<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+(safeRows.length?safeRows.join(''):'<tr><td colspan="'+headers.length+'" class="muted">'+empty+'</td></tr>')+'</tbody></table>';}
function since(){const d=new Date();d.setHours(0,0,0,0);if(range!=='today')d.setDate(d.getDate()-Number(range)+1);return d.toISOString();}
async function getRows(name,select,extra={}){let q=db().from(name).select(select).eq('organization_id',org());if(extra.location)q=q.eq('location_id',extra.location);if(extra.order)q=q.order(extra.order,{ascending:false});if(extra.limit)q=q.limit(extra.limit);if(extra.since)q=q.gte(extra.since[0],extra.since[1]);const r=await q;if(r.error)throw r.error;return r.data||[];}
function populateLocations(){const opts=locations().map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name)+'</option>').join('');['ha-restock-location','ha-emp-location','ha-account-location'].forEach(id=>{const n=$(id);if(n)n.innerHTML=opts||'<option value="">Sem locais permitidos</option>';});$('heli-admin-location').innerHTML='<option value="">Todos os locais autorizados</option>'+opts;}
async function open(){try{if(!admin())throw new Error('Acesso reservado a proprietário ou administrador.');if(window.HELI_OFFLINE_MODE)throw new Error('A aplicação está em modo offline. Actualize a página com ligação à internet.');inject();populateLocations();const panel=$('heli-admin');if(!panel)throw new Error('Não foi possível criar a janela administrativa.');panel.classList.add('open');$('heli-admin-location').value=selectedLocation;await loadAll();if(adminStockAlertTimer)clearInterval(adminStockAlertTimer);adminStockAlertTimer=setInterval(()=>{if(document.visibilityState==='visible'&&$('heli-admin')?.classList.contains('open'))void loadAll();},900000);}catch(e){console.error('[Heligrafes Admin] Abertura:',e);status('Erro ao abrir painel: '+(e?.message||e),true);const panel=$('heli-admin');if(panel)panel.classList.add('open');}}
async function loadOrders(){
 try{
  status('A carregar encomendas, departamentos e dívidas de todos os locais...');
  const result=await db().from('pos_sales_events').select('id,location_id,total,paid,category,seller_name,occurred_at,sale_payload').eq('organization_id',org()).order('occurred_at',{ascending:false}).limit(2000);
  if(result.error)throw result.error;
  const sales=result.data||[],locs=window.HELI_LOCATIONS||locations();
  const locName=id=>locs.find(l=>l.id===id)?.name||'Local não identificado';
  const payload=s=>s.sale_payload&&typeof s.sale_payload==='object'?s.sale_payload:{};
  const label=cat=>({ACADEMICO:'Trabalho Académico',TSHIRTS:'T-Shirts & Brindes',TABACARIA:'Venda Diária',OTHER:'Outros',OUTROS:'Outros',PAPELARIA:'Papelaria & Decoração'}[String(cat||'').toUpperCase()]||String(cat||'Outro'));
  const fmt=d=>d?new Date(d).toLocaleString('pt-PT',{timeZone:'Africa/Luanda',dateStyle:'short',timeStyle:'short'}):'—';
  const debt=s=>Math.max(0,Number(s.total||0)-Number(s.paid||0));
  const total=sales.reduce((a,s)=>a+Number(s.total||0),0),paid=sales.reduce((a,s)=>a+Number(s.paid||0),0),pending=sales.reduce((a,s)=>a+debt(s),0);
  const academic=sales.filter(s=>String(s.category).toUpperCase()==='ACADEMICO');
  const tshirts=sales.filter(s=>String(s.category).toUpperCase()==='TSHIRTS');
  $('ha-orders-summary').innerHTML=[['Registos totais',sales.length],['Trabalho Académico',academic.length],['T-Shirts & Brindes',tshirts.length],['Dívidas pendentes',money(pending)]].map(x=>'<div class="card"><small>'+esc(x[0])+'</small><strong>'+esc(x[1])+'</strong></div>').join('');
  const dept=$('ha-orders-department'),loc=$('ha-orders-location'),pay=$('ha-orders-status');
  const previous=loc.value;
  loc.innerHTML='<option value="">Todos os locais</option>'+locs.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name)+'</option>').join('');
  loc.value=previous;
  const render=()=>{
   const filtered=sales.filter(s=>{
    const cat=String(s.category||'').toUpperCase(),d=debt(s);
    const deptOk=!dept.value||(dept.value==='OUTROS'?!['ACADEMICO','TSHIRTS','TABACARIA'].includes(cat):cat===dept.value);
    return deptOk&&(!loc.value||s.location_id===loc.value)&&(!pay.value||(pay.value==='pending'?d>0:d<=0));
   });
   const rows=filtered.map(s=>{
    const p=payload(s),d=debt(s),client=p.client||p.customer||'Cliente não identificado';
    const desc=p.desc||p.description||'—',phone=p.phone||'—',due=p.deliveryDate||p.due_at||'—';
    const code='GH-'+String(p.id||s.id).slice(-6);
    return '<tr><td><b>'+esc(code)+'</b><br><small>'+esc(locName(s.location_id))+'</small></td><td>'+esc(label(s.category))+'</td><td><b>'+esc(client)+'</b><br><small>'+esc(phone)+'</small></td><td>'+esc(desc)+'</td><td>'+fmt(s.occurred_at)+'</td><td>'+esc(due)+'</td><td>'+money(s.total)+'</td><td>'+money(s.paid)+'</td><td class="'+(d>0?'low':'good')+'">'+money(d)+'</td></tr>';
   });
   $('ha-orders-table').innerHTML=table(['Código / local','Departamento','Cliente / telefone','Descrição','Registada em','Entrega prevista','Total','Pago','Em dívida'],rows,'Não existem registos para os filtros seleccionados.');
   const debts=filtered.filter(s=>debt(s)>0).map(s=>{
    const p=payload(s);
    return '<tr><td><b>'+esc(p.client||p.customer||'Cliente não identificado')+'</b><br><small>'+esc(p.phone||'Sem telefone')+'</small></td><td>'+esc(locName(s.location_id))+'</td><td>'+esc(label(s.category))+'</td><td>'+esc(p.desc||p.description||'—')+'</td><td>'+fmt(s.occurred_at)+'</td><td>'+money(s.total)+'</td><td>'+money(s.paid)+'</td><td class="low">'+money(debt(s))+'</td></tr>';
   });
   $('ha-orders-debts').innerHTML=table(['Cliente / contacto','Local','Departamento','Descrição','Data','Total','Pago','Dívida pendente'],debts,'Não existem dívidas pendentes para os filtros seleccionados.');
  };
  [dept,loc,pay].forEach(el=>{if(!el.dataset.bound){el.addEventListener('change',render);el.dataset.bound='1';}});
  render();
  status('Consulta consolidada: '+sales.length+' registos · '+locs.length+' locais · dívidas pendentes: '+money(pending)+'.');
 }catch(e){console.error('[Heligrafes Admin] Encomendas:',e);status('Erro ao carregar encomendas: '+e.message,true);}
}
async function loadAll(){
 try{
  status('A carregar dados...');
  const filter={location:selectedLocation||undefined};
  const results=await Promise.all([getRows('pos_sales_events','id,location_id,total,paid,seller_name,seller_email,occurred_at,sale_payload',{...filter,order:'occurred_at',limit:500,since:['occurred_at',since()]}),getRows('products','id,sku,name,unit,cost_price,sale_price,track_stock,min_stock,max_stock,is_active',{}),getRows('stock_balances','id,location_id,product_id,quantity',filter),getRows('employees','id,full_name,role_title,phone,is_active,created_at',{}),getRows('stock_admin_alerts','id,location_id,product_id,message,created_at,resolved_at',{...filter,order:'created_at',limit:100})]);
  const sales=results[0].filter(s=>!selectedLocation||s.location_id===selectedLocation),products=results[1],balances=results[2],employees=results[3],stockAlerts=results[4],locs=locations(),pmap=new Map(products.map(p=>[p.id,p]));
  $('ha-sales').textContent=money(sales.reduce((a,x)=>a+Number(x.paid||0),0));$('ha-count').textContent=String(sales.length);$('ha-products').textContent=String(products.length);
  const stockRows=products.filter(p=>p.track_stock!==false).flatMap(p=>(selectedLocation?locs.filter(l=>l.id===selectedLocation):locs).map(l=>{const b=balances.find(x=>x.product_id===p.id&&x.location_id===l.id);return {product:p,location:l,quantity:Number(b?.quantity||0)};}));const low=stockRows.filter(x=>x.quantity<=Number(x.product.min_stock||0));$('ha-low').textContent=String(low.length);
  const lowRows=stockRows.filter(x=>x.quantity<=Number(x.product.min_stock||0));$('ha-alerts').innerHTML=table(['Produto','Local','Stock disponível','Mínimo','Máximo','Estado'],lowRows.map(x=>{const p=x.product,n=x.quantity,min=Number(p.min_stock||0),max=Number(p.max_stock||0);return '<tr><td>'+esc(p.name)+'</td><td>'+esc(x.location.name)+'</td><td><b>'+n+'</b></td><td>'+min+'</td><td>'+(max>0?max:'Sem limite')+'</td><td class="low">'+(n<=0?'ESGOTADO — repor':'BAIXO — repor')+'</td></tr>';}),'Não existem produtos em baixa neste local.');const openStockAlerts=stockAlerts.filter(a=>!a.resolved_at);$('ha-zero-alerts').innerHTML=table(['Aviso','Produto','Local','Data/hora'],openStockAlerts.map(a=>'<tr><td class="low"><b>URGENTE · SEM STOCK</b><br>'+esc(a.message)+'</td><td>'+esc(pmap.get(a.product_id)?.name||a.product_name||'Produto')+'</td><td>'+esc(locs.find(l=>l.id===a.location_id)?.name||a.location_name||'Local')+'</td><td>'+new Date(a.created_at).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'})+'</td></tr>'),'Sem produtos esgotados.');
  const todayKey=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Luanda'});const todaySales=sales.filter(x=>new Date(x.occurred_at).toLocaleDateString('en-CA',{timeZone:'Africa/Luanda'})===todayKey);const dailyByLoc=new Map();todaySales.forEach(x=>{const name=locs.find(l=>l.id===x.location_id)?.name||'Local não definido';const v=dailyByLoc.get(name)||{name,total:0,count:0,sellers:new Map()};v.total+=Number(x.paid||0);v.count++;const seller=String(x.seller_name||x.seller_email||'Sem utilizador');v.sellers.set(seller,(v.sellers.get(seller)||0)+Number(x.paid||0));dailyByLoc.set(name,v);});$('ha-daily-locations').innerHTML=table(['Local','Vendas recebidas hoje','N.º vendas','Quem vendeu mais'],[...dailyByLoc.values()].sort((x,y)=>x.name.localeCompare(y.name)).map(v=>{const top=[...v.sellers.entries()].sort((x,y)=>y[1]-x[1])[0];return '<tr><td>'+esc(v.name)+'</td><td><b>'+money(v.total)+'</b></td><td>'+v.count+'</td><td>'+esc(top?.[0]||'—')+' ('+money(top?.[1]||0)+')</td></tr>';}),'Sem vendas registadas hoje.');
  const recent=sales.slice(0,12).map(x=>'<tr><td>'+new Date(x.occurred_at).toLocaleString('pt-PT')+'</td><td>'+esc(x.seller_email||x.seller_name||'—')+'</td><td>'+esc(locs.find(l=>l.id===x.location_id)?.name||'—')+'</td><td>'+money(x.paid||0)+'</td></tr>');
  $('ha-recent').innerHTML=table(['Data','Funcionário','Local','Recebido'],recent);
  const byUser=new Map();sales.forEach(x=>{const email=String(x.seller_email||x.seller_name||'Sem e-mail').toLowerCase(),loc=locs.find(l=>l.id===x.location_id)?.name||'Local não definido',k=email+'|'+loc;const v=byUser.get(k)||{email,loc,count:0,total:0,paid:0,last:x.occurred_at};v.count++;v.total+=Number(x.total||0);v.paid+=Number(x.paid||0);if(new Date(x.occurred_at)>new Date(v.last))v.last=x.occurred_at;byUser.set(k,v);});
  $('ha-sales-by-user').innerHTML=table(['Funcionário / e-mail','Local atribuído à venda','Vendas','Total vendido','Recebido','Última venda'],[...byUser.values()].sort((a,b)=>b.paid-a.paid).map(v=>'<tr><td><b>'+esc(v.email)+'</b></td><td>'+esc(v.loc)+'</td><td>'+v.count+'</td><td>'+money(v.total)+'</td><td>'+money(v.paid)+'</td><td>'+new Date(v.last).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'})+'</td></tr>'));
  $('ha-sales-table').innerHTML=table(['Data','Funcionário','Local','Total','Recebido'],sales.map(x=>'<tr><td>'+new Date(x.occurred_at).toLocaleString('pt-PT')+'</td><td>'+esc(x.seller_email||x.seller_name)+'</td><td>'+esc(locs.find(l=>l.id===x.location_id)?.name||'—')+'</td><td>'+money(x.total)+'</td><td>'+money(x.paid)+'</td></tr>'));
  $('ha-restock-product').innerHTML=products.filter(p=>p.is_active).map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')||'<option value="">Sem produtos</option>';
  $('ha-products-table').innerHTML=table(['SKU','Produto','Preço','Custo','Mínimo (editar)','Máximo (editar)','Estado','Acção'],products.map(p=>'<tr><td>'+esc(p.sku||'—')+'</td><td>'+esc(p.name)+'</td><td>'+money(p.sale_price)+'</td><td>'+money(p.cost_price)+'</td><td><input type="number" min="0" step="0.01" data-product-min="'+p.id+'" value="'+Number(p.min_stock||0)+'" style="width:95px"></td><td><input type="number" min="0" step="0.01" data-product-max="'+p.id+'" value="'+Number(p.max_stock||0)+'" style="width:95px"></td><td>'+(p.is_active?'Activo':'Inactivo')+'</td><td><button data-stock-limits-save="'+p.id+'" style="background:#0755ad;color:white;border-radius:8px;padding:7px 10px">Guardar</button></td></tr>'));document.querySelectorAll('[data-stock-limits-save]').forEach(b=>b.onclick=()=>saveStockLimits(b.dataset.stockLimitsSave));
  $('ha-stock-table').innerHTML=table(['Produto','Local','Stock disponível','Mínimo','Máximo','Estado'],stockRows.map(x=>{const p=x.product,n=x.quantity,min=Number(p.min_stock||0),max=Number(p.max_stock||0),state=n<=0?'ESGOTADO':n<=min?'BAIXO — repor':max>0&&n>=max?'CHEIO':'NORMAL';return '<tr><td>'+esc(p.name)+'</td><td>'+esc(x.location.name)+'</td><td><b>'+n+'</b></td><td>'+min+'</td><td>'+(max>0?max:'Sem limite')+'</td><td class="'+(state==='CHEIO'?'good':state==='NORMAL'?'':'low')+'">'+state+'</td></tr>';}));
  const soldByLocation=new Map();sales.forEach(s=>{const payload=s.sale_payload||{};const items=Array.isArray(payload.items)?payload.items:[];const loc=locs.find(l=>l.id===s.location_id)?.name||'Local não definido';items.forEach(it=>{const key=[loc,String(s.seller_name||s.seller_email||'Sem utilizador'),String(it.name||it.desc||'Produto')].join('|');const v=soldByLocation.get(key)||{loc,seller:String(s.seller_name||s.seller_email||'Sem utilizador'),product:String(it.name||it.desc||'Produto'),qty:0,total:0};v.qty+=Number(it.qty||it.quantity||1);v.total+=Number(it.total||((it.price||0)*(it.qty||it.quantity||1)));soldByLocation.set(key,v);});});$('ha-products-by-location').innerHTML=table(['Local','Produto vendido','Funcionário','Quantidade','Total'],[...soldByLocation.values()].sort((x,y)=>x.loc.localeCompare(y.loc)||y.qty-x.qty).map(v=>'<tr><td>'+esc(v.loc)+'</td><td>'+esc(v.product)+'</td><td>'+esc(v.seller)+'</td><td>'+v.qty+'</td><td>'+money(v.total)+'</td></tr>'),'Não existem artigos detalhados nas vendas deste período.');
  const movements=await getRows('stock_movements','id,location_id,product_id,movement_type,quantity,unit_cost,notes,created_at',{...filter,order:'created_at',limit:30});
  $('ha-movements').innerHTML=table(['Data','Produto','Local','Tipo','Quantidade','Custo unitário'],movements.map(m=>'<tr><td>'+new Date(m.created_at).toLocaleString('pt-PT')+'</td><td>'+esc(pmap.get(m.product_id)?.name||'—')+'</td><td>'+esc(locs.find(l=>l.id===m.location_id)?.name||'—')+'</td><td>'+esc(m.movement_type)+'</td><td>'+Number(m.quantity)+'</td><td>'+money(m.unit_cost)+'</td></tr>'));
  $('ha-team-table').innerHTML=table(['Funcionário','Função','Telefone','Estado'],employees.map(e=>'<tr><td>'+esc(e.full_name)+'</td><td>'+esc(e.role_title||'—')+'</td><td>'+esc(e.phone||'—')+'</td><td>'+(e.is_active?'Activo':'Inactivo')+'</td></tr>'));
  status('Dados actualizados. Vendas: '+sales.length+' · produtos: '+products.length+' · alertas: '+low.length);
  if(!$('ha-finance')?.classList.contains('hidden'))await loadFinance();
 }catch(e){console.error('[Heligrafes Admin]',e);status('Erro ao carregar: '+e.message,true);}
}
async function loadFinance(){
 try{
  status('A analisar entradas e despesas por local...');
  const from=new Date(Date.now()-70*86400000).toISOString();
  let sq=db().from('pos_sales_events').select('id,location_id,paid,total,occurred_at,seller_name,seller_email').eq('organization_id',org()).gte('occurred_at',from).order('occurred_at',{ascending:false}).limit(5000);
  let eq=db().from('expenses').select('id,location_id,category,description,amount,incurred_at,created_by').eq('organization_id',org()).gte('incurred_at',from).order('incurred_at',{ascending:false}).limit(5000);
  if(selectedLocation){sq=sq.eq('location_id',selectedLocation);eq=eq.eq('location_id',selectedLocation);}
  const [salesResult,expenseResult,profilesResult]=await Promise.all([sq,eq,db().from('user_profiles').select('user_id,full_name,email').eq('organization_id',org())]);
  for(const q of [salesResult,expenseResult,profilesResult])if(q.error)throw q.error;
  const salesRows=salesResult.data||[],expenses=expenseResult.data||[],locs=locations(),profiles=new Map((profilesResult.data||[]).map(p=>[p.user_id,p.full_name||p.email||'Funcionário']));
  const dayKey=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Luanda',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(d));
  const today=dayKey(new Date()),todayDate=new Date(today+'T12:00:00+01:00');
  const offsetKey=n=>{const d=new Date(Date.UTC(todayDate.getUTCFullYear(),todayDate.getUTCMonth(),todayDate.getUTCDate()+n));return d.toISOString().slice(0,10);};
  const weekStart=offsetKey(-6),previousWeekStart=offsetKey(-13),previousWeekEnd=offsetKey(-7),monthKey=today.slice(0,7);
  const income=salesRows.filter(x=>Number(x.paid||0)>0),expenseRows=expenses.filter(x=>Number(x.amount||0)>0);
  const sum=(rows,field)=>rows.reduce((n,x)=>n+Number(x[field]||0),0);
  const monthIncome=sum(income.filter(x=>dayKey(x.occurred_at).slice(0,7)===monthKey),'paid');
  const monthExpense=sum(expenseRows.filter(x=>dayKey(x.incurred_at).slice(0,7)===monthKey),'amount');
  const weekIncome=sum(income.filter(x=>dayKey(x.occurred_at)>=weekStart&&dayKey(x.occurred_at)<=today),'paid');
  const weekExpense=sum(expenseRows.filter(x=>dayKey(x.incurred_at)>=weekStart&&dayKey(x.incurred_at)<=today),'amount');
  $('hf-month-in').textContent=money(monthIncome);$('hf-month-out').textContent=money(monthExpense);
  $('hf-week-in').textContent=money(weekIncome);$('hf-week-out').textContent=money(weekExpense);
  const localRows=(selectedLocation?locs.filter(l=>l.id===selectedLocation):locs).map(l=>{
   const si=income.filter(x=>x.location_id===l.id),se=expenseRows.filter(x=>x.location_id===l.id);
   const mi=sum(si.filter(x=>dayKey(x.occurred_at).slice(0,7)===monthKey),'paid'),me=sum(se.filter(x=>dayKey(x.incurred_at).slice(0,7)===monthKey),'amount');
   const wi=sum(si.filter(x=>dayKey(x.occurred_at)>=weekStart&&dayKey(x.occurred_at)<=today),'paid'),we=sum(se.filter(x=>dayKey(x.incurred_at)>=weekStart&&dayKey(x.incurred_at)<=today),'amount');
   const pwi=sum(si.filter(x=>dayKey(x.occurred_at)>=previousWeekStart&&dayKey(x.occurred_at)<=previousWeekEnd),'paid'),pwe=sum(se.filter(x=>dayKey(x.incurred_at)>=previousWeekStart&&dayKey(x.incurred_at)<=previousWeekEnd),'amount');
   const ratio=mi>0?me/mi:null,state=ratio===null?(me>0?'SEM BASE DE ENTRADAS':'SEM DADOS'):ratio>=.8?'CRÍTICO':ratio>=.6?'ATENÇÃO':'ESTÁVEL',weekRatio=wi>0?we/wi:null,weekState=weekRatio===null?(we>0?'SEM BASE':'SEM DADOS'):weekRatio>=.8?'CRÍTICO':weekRatio>=.6?'ATENÇÃO':'ESTÁVEL',weeklyTrend=pwe>0?((we-pwe)/pwe)*100:null,weeklyIncomeTrend=pwi>0?((wi-pwi)/pwi)*100:null;
   return {l,mi,me,wi,we,pwi,pwe,ratio,state,weekRatio,weekState,weeklyTrend,weeklyIncomeTrend};
  });
  $('hf-location-summary').innerHTML=table(['Local','Entradas mês','Despesas mês','Saldo operacional','Entradas 7 dias','Despesas 7 dias','Variação entradas (7d)','Variação despesas (7d)','Avaliação mês','Avaliação semana'],localRows.map(v=>'<tr><td><b>'+esc(v.l.name)+'</b></td><td>'+money(v.mi)+'</td><td>'+money(v.me)+'</td><td><b>'+money(v.mi-v.me)+'</b></td><td>'+money(v.wi)+'</td><td>'+money(v.we)+'</td><td>'+(v.weeklyIncomeTrend===null?'Sem comparação':(v.weeklyIncomeTrend>0?'+':'')+v.weeklyIncomeTrend.toFixed(1)+'%')+'</td><td>'+(v.weeklyTrend===null?'Sem comparação':(v.weeklyTrend>0?'+':'')+v.weeklyTrend.toFixed(1)+'%')+'</td><td class="'+(v.state==='ESTÁVEL'?'good':v.state==='CRÍTICO'?'low':'')+'"><b>'+v.state+'</b></td><td class="'+(v.weekState==='ESTÁVEL'?'good':v.weekState==='CRÍTICO'?'low':'')+'"><b>'+v.weekState+'</b></td></tr>'),'Sem locais autorizados.');
  const categories=new Map();
  expenseRows.filter(x=>dayKey(x.incurred_at).slice(0,7)===monthKey).forEach(x=>{const loc=locs.find(l=>l.id===x.location_id)?.name||'Local não identificado',category=String(x.category||'Sem categoria'),key=loc+'|'+category,entry=categories.get(key)||{loc,category,total:0,count:0};entry.total+=Number(x.amount||0);entry.count++;categories.set(key,entry);});
  $('hf-category-summary').innerHTML=table(['Local','Categoria','N.º lançamentos','Total do mês'],[...categories.values()].sort((x,y)=>x.loc.localeCompare(y.loc)||y.total-x.total).map(v=>'<tr><td>'+esc(v.loc)+'</td><td><b>'+esc(v.category)+'</b></td><td>'+v.count+'</td><td>'+money(v.total)+'</td></tr>'),'Não existem despesas centralizadas neste mês.');
  $('hf-expense-history').innerHTML=table(['Data/hora','Local','Categoria','Descrição','Responsável','Valor'],expenseRows.slice(0,100).map(x=>'<tr><td>'+new Date(x.incurred_at).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'})+'</td><td>'+esc(locs.find(l=>l.id===x.location_id)?.name||'—')+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.description)+'</td><td>'+esc(profiles.get(x.created_by)||'—')+'</td><td><b>'+money(x.amount)+'</b></td></tr>'),'Não existem saídas centralizadas no período consultado.');
  $('hf-finance-note').textContent='Avaliação: estável quando as despesas representam menos de 60% das entradas do mês; atenção entre 60% e 79,99%; crítico a partir de 80%. “Sem base” indica que não existem entradas POS sincronizadas suficientes. A variação semanal compara os últimos 7 dias com os 7 dias anteriores. Entradas aqui são recebimentos POS (campo pago); dívidas, reforços de caixa e movimentos antigos não sincronizados não estão incluídos.';
  status('Financeiro actualizado. Vendas sincronizadas: '+salesRows.length+' · despesas centralizadas: '+expenses.length+'.');
 }catch(e){console.error('[Heligrafes Financeiro]',e);status('Falha ao carregar financeiro: '+(e.message||e),true);}
}
async function restock(){try{const product=$('ha-restock-product').value,location=$('ha-restock-location').value,scope=$('ha-restock-scope').value,qty=Number($('ha-restock-qty').value),cost=Number($('ha-restock-cost').value||0),notes=$('ha-restock-note').value;if(!product||(!location&&scope==='single')||!(qty>0)||cost<0)return status('Escolha produto, local e valores válidos.',true);const all=scope==='all';if(!all&&!location)return status('Escolha um local para a reposição.',true);const target=all?'todos os locais autorizados':(locations().find(l=>l.id===location)?.name||'local seleccionado');if(!confirm('Confirmar reposição de '+qty+' unidade(s) em '+target+'?'))return;const r=all?await db().rpc('heli_admin_restock_all',{p_product_id:product,p_quantity:qty,p_unit_cost:cost,p_notes:notes}):await db().rpc('heli_admin_restock',{p_product_id:product,p_location_id:location,p_quantity:qty,p_unit_cost:cost,p_notes:notes});if(r.error)throw r.error;$('ha-restock-qty').value='';$('ha-restock-note').value='';status(all?'Reposição registada em '+r.data.locations_updated+' locais.':'Reposição registada. Novo saldo: '+r.data.new_quantity);await loadAll();}catch(e){status('Não foi possível repor stock: '+e.message,true);}}
async function addProduct(){try{const name=$('ha-new-name').value.trim(),sku=$('ha-new-sku').value.trim(),sale=Number($('ha-new-price').value),cost=Number($('ha-new-cost').value||0),min=Number($('ha-new-min').value||0),max=Number($('ha-new-max').value||0);if(!name||sale<0||cost<0||min<0||max<0||(max>0&&max<min))return status('Preencha nome e limites de stock válidos. O máximo deve ser zero (sem limite) ou superior ao mínimo.',true);const r=await db().from('products').insert({organization_id:org(),name,sku:sku||null,sale_price:sale,cost_price:cost,min_stock:min,max_stock:max,track_stock:true,is_active:true});if(r.error)throw r.error;['ha-new-name','ha-new-sku','ha-new-price','ha-new-cost','ha-new-min','ha-new-max'].forEach(id=>$(id).value='');status('Produto cadastrado.');await loadAll();}catch(e){status('Não foi possível cadastrar produto: '+e.message,true);}}
async function saveStockLimits(id){try{const min=Number(document.querySelector('[data-product-min="'+id+'"]').value),max=Number(document.querySelector('[data-product-max="'+id+'"]').value);if(!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<0||(max>0&&max<min))return status('Mínimo e máximo inválidos. O máximo deve ser zero ou superior ao mínimo.',true);const q=await db().from('products').update({min_stock:min,max_stock:max,updated_at:new Date().toISOString()}).eq('id',id).eq('organization_id',org());if(q.error)throw q.error;status('Limites de stock actualizados.');await loadAll();}catch(e){status('Não foi possível actualizar os limites: '+e.message,true);}}
async function addEmployee(){try{const name=$('ha-emp-name').value.trim(),role=$('ha-emp-role').value.trim(),phone=$('ha-emp-phone').value.trim(),location=$('ha-emp-location').value;if(!name)return status('Indique o nome do funcionário.',true);const r=await db().from('employees').insert({organization_id:org(),full_name:name,role_title:role||null,phone:phone||null,is_active:true}).select('id').single();if(r.error)throw r.error;if(location){const a=await db().from('employee_locations').insert({organization_id:org(),employee_id:r.data.id,location_id:location});if(a.error)throw a.error;}['ha-emp-name','ha-emp-role','ha-emp-phone'].forEach(id=>$(id).value='');status('Funcionário registado no cadastro de RH.');await loadAll();}catch(e){status('Não foi possível registar funcionário: '+e.message,true);}}
async function createAccount(){
 try{
  const full_name=$('ha-account-name').value.trim(),email=$('ha-account-email').value.trim().toLowerCase(),phone=$('ha-account-phone').value.trim(),role_code=$('ha-account-role').value,location_id=$('ha-account-location').value;
  if(!full_name||!email||!location_id)return status('Preencha o nome, e-mail e local do funcionário.',true);
  const btn=$('ha-account-submit');btn.disabled=true;btn.textContent='A criar conta...';
  const result=await db().functions.invoke('create-employee-account',{body:{full_name,email,phone,role_code,location_id,organization_id:org()}});
  if(result.error)throw result.error;
  if(result.data?.error)throw new Error(result.data.error);
  ['ha-account-name','ha-account-email','ha-account-phone'].forEach(id=>$(id).value='');
  status(result.data?.message||'Conta criada e convite enviado.');
  await loadAccess();
 }catch(e){status('Falha ao criar conta: '+(e.message||String(e)),true);}
 finally{const btn=$('ha-account-submit');if(btn){btn.disabled=false;btn.textContent='Criar conta e enviar convite';}}
}

async function removeEmployeeAccount(uid,profiles){
 const profile=profiles.find(p=>p.user_id===uid);
 if(!profile)return status('Conta não encontrada.',true);
 if(uid===window.HELI_USER?.id)return status('Não pode eliminar a sua própria conta administrativa.',true);
 if(!confirm('Confirma a remoção do acesso de '+(profile.full_name||profile.email||uid)+'? A conta será desactivada e deixará de conseguir iniciar sessão. O histórico será preservado para auditoria.'))return;
 try{
  const result=await db().functions.invoke('delete-employee-account',{body:{user_id:uid,organization_id:org()}});
  if(result.error)throw result.error;
  if(result.data?.error)throw new Error(result.data.error);
  status('Acesso do funcionário removido. O histórico foi preservado.');
  await loadAccess();await loadAll();
 }catch(e){status('Não foi possível remover o funcionário: '+(e.message||e),true);}
}
async function loadAccess(){
 const results=await Promise.all([
  db().from('user_profiles').select('user_id,full_name,email,is_active').eq('organization_id',org()).order('created_at'),
  db().from('user_role_assignments').select('id,user_id,role_id,location_id').eq('organization_id',org()),
  db().from('roles').select('id,code,name').order('id'),
  db().from('employee_access_requests').select('id,user_id,full_name,email,phone,status,requested_at').eq('organization_id',org()).eq('status','pending').order('requested_at')
 ]);
 results.forEach(q=>{if(q.error)throw q.error;});
 const profiles=results[0].data||[],assignments=results[1].data||[],roles=results[2].data||[],requests=results[3].data||[],locs=locations();
 const staffRoles=roles.filter(r=>!['owner','admin'].includes(r.code));
 const pendingRows=requests.map(p=>{
  const roleOptions=staffRoles.map(r=>'<option value="'+esc(r.code)+'">'+esc(r.name)+'</option>').join('');
  const locationOptions=locs.map(l=>'<option value="'+l.id+'">'+esc(l.name)+'</option>').join('');
  return '<tr><td><b>'+esc(p.full_name)+'</b><br><small>'+esc(p.email)+'</small><br><small>'+esc(p.phone||'')+'</small></td><td>'+new Date(p.requested_at).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'})+'</td><td><select data-request-role="'+p.id+'">'+roleOptions+'</select></td><td><select data-request-location="'+p.id+'">'+locationOptions+'</select></td><td><button data-request-approve="'+p.id+'">Aprovar</button></td></tr>';
 });
 $('ha-pending-requests').innerHTML=table(['Nome / e-mail','Pedido','Função','Local','Acção'],pendingRows,'Não existem pedidos pendentes.');
 document.querySelectorAll('[data-request-approve]').forEach(b=>b.onclick=()=>reviewAccessRequest(b.dataset.requestApprove));
 const accountRows=profiles.map(p=>{
  const a=assignments.find(x=>x.user_id===p.user_id);
  const roleOptions=roles.map(r=>'<option value="'+r.id+'" '+(a?.role_id===r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('');
  const locationOptions='<option value="">Sem local / global (apenas admin)</option>'+locs.map(l=>'<option value="'+l.id+'" '+(a?.location_id===l.id?'selected':'')+'>'+esc(l.name)+'</option>').join('');
  const protectedAccount=(a&&roles.find(r=>r.id===a.role_id)?.code==='owner')||p.user_id===window.HELI_USER?.id;
  return '<tr><td><b>'+esc(p.full_name||'Sem nome')+'</b><br><small>'+esc(p.email||'E-mail não sincronizado')+'</small></td><td><select data-role="'+p.user_id+'" '+(protectedAccount?'disabled':'')+'>'+roleOptions+'</select></td><td><select data-location="'+p.user_id+'" '+(protectedAccount?'disabled':'')+'>'+locationOptions+'</select></td><td><button data-save-access="'+p.user_id+'" '+(protectedAccount?'disabled':'')+'>Guardar</button> <button data-remove-account="'+p.user_id+'" '+(protectedAccount?'disabled':'')+' style="background:#b91c1c;color:white;border-radius:7px;padding:7px 10px">Eliminar</button></td></tr>';
 });
 $('ha-access-table').innerHTML=table(['Conta / funcionário','Função','Local autorizado','Acção'],accountRows,'Ainda não existem contas autorizadas.');
 document.querySelectorAll('[data-save-access]').forEach(b=>b.onclick=()=>saveAccess(b.dataset.saveAccess,assignments,roles));
 document.querySelectorAll('[data-remove-account]').forEach(b=>b.onclick=()=>removeEmployeeAccount(b.dataset.removeAccount,profiles));
}
async function reviewAccessRequest(id){
 try{
  const payload={request_id:id,role_code:document.querySelector('[data-request-role="'+id+'"]').value,location_id:document.querySelector('[data-request-location="'+id+'"]').value};
  const result=await db().functions.invoke('approve-employee-access',{body:payload});
  if(result.error)throw result.error;
  if(result.data?.error)throw new Error(result.data.error);
  status('Pedido aprovado. O funcionário já pode entrar com a palavra-passe que criou.');
  await loadAccess();
 }catch(e){status('Falha ao aprovar pedido: '+(e.message||e),true);}
}

async function saveAccess(uid,assignments,roles){try{const roleId=Number(document.querySelector('[data-role="'+uid+'"]').value),locId=document.querySelector('[data-location="'+uid+'"]').value||null,existing=assignments.find(a=>a.user_id===uid);if(!locId&&!['owner','admin'].includes(roles.find(r=>r.id===roleId)?.code))return status('Funcionário precisa de um local autorizado.',true);if(existing){const q=await db().from('user_role_assignments').update({role_id:roleId,location_id:locId}).eq('id',existing.id);if(q.error)throw q.error;}else{const q=await db().from('user_role_assignments').insert({organization_id:org(),user_id:uid,role_id:roleId,location_id:locId});if(q.error)throw q.error;}status('Permissão guardada. O utilizador deve voltar a iniciar sessão para actualizar o acesso.');await loadAccess();}catch(e){status('Falha ao guardar permissão: '+e.message,true);}}

async function loadPerformance(){
 const [profiles,settings,events,sessions]=await Promise.all([
  db().from('user_profiles').select('user_id,full_name,email,is_active').eq('organization_id',org()).order('created_at'),
  db().from('employee_sales_settings').select('user_id,weekly_target,monthly_target,sales_start,sales_end,timezone,is_active').eq('organization_id',org()),
  db().from('pos_sales_events').select('created_by,seller_email,seller_name,paid,occurred_at,outside_schedule,sale_desc:sale_payload->>desc,sale_qty:sale_payload->>qty').eq('organization_id',org()).gte('occurred_at',new Date(Date.now()-35*86400000).toISOString()).order('occurred_at',{ascending:false}).limit(3000),
  db().from('user_login_sessions').select('user_id,email,location_id,signed_in_at').eq('organization_id',org()).order('signed_in_at',{ascending:false}).limit(100)
 ]);
 for(const q of [profiles,settings,events,sessions])if(q.error)throw q.error;
 const cfg=new Map(settings.data.map(x=>[x.user_id,x])),rows=events.data||[],now=new Date(),weekStart=new Date(now);weekStart.setDate(now.getDate()-((now.getDay()+6)%7));weekStart.setHours(0,0,0,0);const monthStart=new Date(now.getFullYear(),now.getMonth(),1);
 const people=profiles.data.map(p=>{const mine=rows.filter(x=>x.created_by===p.user_id),weekly=mine.filter(x=>new Date(x.occurred_at)>=weekStart).reduce((a,x)=>a+Number(x.paid||0),0),monthly=mine.filter(x=>new Date(x.occurred_at)>=monthStart).reduce((a,x)=>a+Number(x.paid||0),0),c=cfg.get(p.user_id)||{};const todayStart=new Date();todayStart.setHours(0,0,0,0);const daily=mine.filter(x=>new Date(x.occurred_at)>=todayStart).reduce((a,x)=>a+Number(x.paid||0),0),outside=mine.filter(x=>x.outside_schedule).length;return {...p,c,daily,outside,weekly,monthly,weekPct:c.weekly_target?Math.min(100,weekly/c.weekly_target*100):0,monthPct:c.monthly_target?Math.min(100,monthly/c.monthly_target*100):0};});
 $('ha-performance-table').innerHTML=table(['Funcionário / e-mail','Vendas hoje','Vendas semana','Meta semanal','Vendas mês','Meta mensal','Fora do horário','Horário / guardar'],people.map(p=>'<tr><td><b>'+esc(p.full_name||'—')+'</b><br><small>'+esc(p.email||'—')+'</small></td><td>'+money(p.daily)+'</td><td>'+money(p.weekly)+'</td><td><input type="number" min="0" step="100" style="width:110px" data-week="'+p.user_id+'" value="'+Number(p.c.weekly_target||0)+'"></td><td>'+money(p.monthly)+'</td><td><input type="number" min="0" step="100" style="width:110px" data-month="'+p.user_id+'" value="'+Number(p.c.monthly_target||0)+'"></td><td><input type="time" data-start="'+p.user_id+'" value="'+(p.c.sales_start||'')+'"><input type="time" data-end="'+p.user_id+'" value="'+(p.c.sales_end||'')+'"></td><td><button data-target-save="'+p.user_id+'" style="background:#0755ad;color:white;border-radius:8px;padding:7px 10px">Guardar</button><br><small>Semana '+(p.c.weekly_target?Math.round(p.weekPct)+'%':'sem meta')+' · Mês '+(p.c.monthly_target?Math.round(p.monthPct)+'%':'sem meta')+'</small></td></tr>'));
 document.querySelectorAll('[data-target-save]').forEach(b=>b.onclick=()=>savePerformanceSetting(b.dataset.targetSave));
 const locs=locations();$('ha-attendance-table').innerHTML=table(['E-mail','Local','Entrada'],sessions.data.map(x=>'<tr><td>'+esc(x.email)+'</td><td>'+esc(locs.find(l=>l.id===x.location_id)?.name||'—')+'</td><td>'+new Date(x.signed_in_at).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'})+'</td></tr>'));
 const products=new Map();rows.forEach(x=>{const payload=x;let items=[];if(payload.sale_desc)items=[{name:payload.sale_desc,qty:payload.sale_qty||1}];items.forEach(it=>{const name=String(it.name||it.desc||it.product||it.description||'Produto');const qty=Number(it.qty||it.quantity||1);products.set(name,(products.get(name)||0)+qty);});});
 const best=[...products.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15);$('ha-best-products').innerHTML=table(['Produto','Quantidade vendida'],best.map(([n,q])=>'<tr><td>'+esc(n)+'</td><td><b>'+q+'</b></td></tr>'),'Não foi possível identificar linhas de produtos nas vendas sincronizadas.');
}
async function savePerformanceSetting(uid){
 try{const email=(document.querySelector('[data-target-save="'+uid+'"]')?.closest('tr')?.querySelector('small')?.textContent||'').trim();const weekly=Number(document.querySelector('[data-week="'+uid+'"]').value||0),monthly=Number(document.querySelector('[data-month="'+uid+'"]').value||0),start=document.querySelector('[data-start="'+uid+'"]').value||null,end=document.querySelector('[data-end="'+uid+'"]').value||null;if(weekly<0||monthly<0)return status('As metas não podem ser negativas.',true);if((start&&!end)||(!start&&end))return status('Preencha a hora inicial e final do horário.',true);const q=await db().from('employee_sales_settings').upsert({organization_id:org(),user_id:uid,email,weekly_target:weekly,monthly_target:monthly,sales_start:start,sales_end:end,timezone:'Africa/Luanda',updated_by:window.HELI_USER.id,updated_at:new Date().toISOString()},{onConflict:'organization_id,user_id'});if(q.error)throw q.error;status('Meta e horário guardados.');await loadPerformance();}catch(e){status('Falha ao guardar meta: '+e.message,true);}
}

function productPermission(){return !!window.HELI_HAS_ROLE?.('owner','admin','manager');}
function productQuickAdd(){
 if($('heli-product-quick'))return;
 const btn=document.createElement('button');btn.id='heli-product-quick';btn.textContent='＋ Adicionar produto';btn.style.cssText='position:fixed;right:18px;bottom:18px;z-index:9999;background:#087443;color:white;padding:12px 16px;border-radius:12px;font-weight:900;box-shadow:0 8px 24px #064e3b33';
 const allowedLocations=locations();
 const locationOptions=allowedLocations.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name||l.code||'Local')+'</option>').join('');
 const modal=document.createElement('div');modal.id='heli-product-quick-modal';modal.style.cssText='display:none;position:fixed;inset:0;z-index:10003;background:#071a2acc;align-items:center;justify-content:center;padding:16px;overflow:auto';
 modal.innerHTML='<div style="background:white;color:#183451;width:min(460px,100%);max-height:90vh;overflow:auto;padding:22px;border-radius:16px"><h2 style="font-size:20px;font-weight:900;margin-bottom:12px">Adicionar produto ao catálogo</h2><input id="hqp-name" placeholder="Nome do produto" style="width:100%;padding:11px;border:1px solid #cad8e8;border-radius:8px;margin:5px 0"><input id="hqp-sku" placeholder="Código / SKU" style="width:100%;padding:11px;border:1px solid #cad8e8;border-radius:8px;margin:5px 0"><input id="hqp-price" type="number" min="0" step="0.01" placeholder="Preço de venda (Kz)" style="width:100%;padding:11px;border:1px solid #cad8e8;border-radius:8px;margin:5px 0"><input id="hqp-cost" type="number" min="0" step="0.01" placeholder="Custo (Kz)" style="width:100%;padding:11px;border:1px solid #cad8e8;border-radius:8px;margin:5px 0"><input id="hqp-min" type="number" min="0" step="1" placeholder="Stock mínimo" style="width:100%;padding:11px;border:1px solid #cad8e8;border-radius:8px;margin:5px 0"><label for="hqp-initial-stock" style="display:block;font-size:12px;font-weight:800;margin-top:10px">Stock inicial (unidades)</label><input id="hqp-initial-stock" type="number" min="0" step="1" value="0" placeholder="Quantidade inicial" style="width:100%;padding:11px;border:1px solid #cad8e8;border-radius:8px;margin:5px 0"><label for="hqp-stock-location" style="display:block;font-size:12px;font-weight:800;margin-top:8px">Aplicar stock inicial em</label><select id="hqp-stock-location" style="width:100%;padding:11px;border:1px solid #cad8e8;border-radius:8px;margin:5px 0"><option value="all">Todos os locais autorizados — mesma quantidade em cada local</option>'+locationOptions+'</select><p style="font-size:10px;color:#64748b;margin-top:4px">Escolha um local para lançar apenas nesse local. “Todos” aplica a quantidade indicada separadamente a cada local autorizado.</p><p id="hqp-status" style="font-size:12px;margin:8px 0" role="status"></p><div style="display:flex;gap:8px"><button id="hqp-save" style="background:#087443;color:white;padding:10px 14px;border-radius:8px;font-weight:800">Guardar e publicar</button><button id="hqp-close" style="background:#e7edf5;padding:10px 14px;border-radius:8px">Cancelar</button></div></div>';
 document.body.append(btn,modal);
 let createdProductId=null;
 btn.onclick=()=>{modal.style.display='flex';};
 $('hqp-close').onclick=()=>modal.style.display='none';
 $('hqp-save').onclick=async()=>{
  const save=$('hqp-save');
  try{
   const name=$('hqp-name').value.trim(),sku=$('hqp-sku').value.trim(),price=Number($('hqp-price').value),cost=Number($('hqp-cost').value||0),min=Number($('hqp-min').value||0),initial=Number($('hqp-initial-stock').value||0),scope=$('hqp-stock-location').value;
   if(!createdProductId&&(!name||!Number.isFinite(price)||price<=0||cost<0||min<0))throw new Error('Indique o nome e valores válidos para o produto.');
   if(!Number.isInteger(initial)||initial<0)throw new Error('O stock inicial deve ser um número inteiro igual ou superior a zero.');
   if(initial>0&&scope!=='all'&&!allowedLocations.some(l=>l.id===scope))throw new Error('Seleccione um local autorizado válido.');
   if(initial>0&&scope==='all'&&!allowedLocations.length)throw new Error('Não há locais autorizados disponíveis para lançar o stock inicial.');
   save.disabled=true;save.textContent=createdProductId?'A lançar stock...':'A guardar...';
   if(!createdProductId){
    $('hqp-status').textContent='A criar produto no catálogo...';
    const q=await db().from('products').insert({organization_id:org(),name,sku:sku||null,sale_price:price,cost_price:cost,min_stock:min,track_stock:true,is_active:true}).select('id,sku,name,sale_price,cost_price,min_stock,unit,image_path').single();
    if(q.error)throw q.error;
    createdProductId=q.data.id;window.HeligrafesApplyCloudProduct?.(q.data);
   }
   if(initial>0){
    $('hqp-status').textContent='Produto criado. A lançar o stock inicial...';
    const result=scope==='all'
     ?await db().rpc('heli_admin_restock_all',{p_product_id:createdProductId,p_quantity:initial,p_unit_cost:cost,p_notes:'Stock inicial do registo rápido de produto'})
     :await db().rpc('heli_admin_restock',{p_product_id:createdProductId,p_location_id:scope,p_quantity:initial,p_unit_cost:cost,p_notes:'Stock inicial do registo rápido de produto'});
    if(result.error)throw result.error;
   }
   $('hqp-status').textContent=initial>0?'Produto publicado e stock inicial lançado com sucesso.':'Produto publicado. Stock inicial ficou a zero.';
   createdProductId=null;
   ['hqp-name','hqp-sku','hqp-price','hqp-cost','hqp-min','hqp-initial-stock'].forEach(id=>$(id).value='');
   $('hqp-stock-location').value='all';
   setTimeout(()=>modal.style.display='none',1400);
  }catch(e){
   $('hqp-status').textContent=(createdProductId?'O produto já foi criado, mas o stock inicial não foi confirmado. Pode repetir o lançamento sem criar outro produto. ':'')+(e.message||e);
   if(createdProductId)save.textContent='Repetir lançamento de stock';
  }finally{save.disabled=false;}
 };
}
function bindAdminNavigation(){document.querySelectorAll('.app-sidebar .sidebar-link').forEach(item=>{if(!item.hasAttribute('role'))item.setAttribute('role','button');item.setAttribute('tabindex','0');const label=(item.innerText||'').trim();if(label){item.setAttribute('aria-label',label);item.title=label;}if(item.dataset.keyboardReady!=='1'){item.dataset.keyboardReady='1';item.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();item.click();}});}});const nav=$('btn-admin-panel');if(nav){nav.style.cursor='pointer';nav.setAttribute('role','button');nav.setAttribute('tabindex','0');nav.onclick=e=>{e?.preventDefault?.();e?.stopPropagation?.();window.HeligrafesAdmin?.open?.();};nav.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();window.HeligrafesAdmin?.open?.();}};}const live=$('btn-live-sales');if(live){live.style.cursor='pointer';live.setAttribute('role','button');live.setAttribute('tabindex','0');live.onclick=e=>{e?.preventDefault?.();e?.stopPropagation?.();window.HeligrafesSalesLive?.open?.();};live.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();window.HeligrafesSalesLive?.open?.();}};}}
function start(){bindAdminNavigation();if(!db())return;if(admin()){const nav=$('btn-admin-panel');if(nav)nav.style.display='flex';const live=$('btn-live-sales');if(live)live.style.display='flex';if(window.HELI_OFFLINE_MODE)return;inject();const launch=$('heli-admin-launch');if(launch)launch.style.display='none';if(channel===null){channel=db().channel('heli-admin-dashboard-'+org()).on('postgres_changes',{event:'*',schema:'public',table:'pos_sales_events',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('sales')).on('postgres_changes',{event:'*',schema:'public',table:'products',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('products')).on('postgres_changes',{event:'*',schema:'public',table:'stock_balances',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('stock')).on('postgres_changes',{event:'*',schema:'public',table:'stock_movements',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('stock')).on('postgres_changes',{event:'*',schema:'public',table:'user_role_assignments',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('access')).on('postgres_changes',{event:'*',schema:'public',table:'expenses',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('finance')).on('postgres_changes',{event:'*',schema:'public',table:'orders',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('orders')).on('postgres_changes',{event:'*',schema:'public',table:'order_items',filter:'organization_id=eq.'+org()},()=>queueAdminRefresh('orders')).subscribe();}}if(productPermission())productQuickAdd();}
function waitForIdentity(){if(window.HELI_USER&&window.HELI_ORG){start();return true;}return false;}
document.addEventListener('click',e=>{const target=e.target?.closest?.('#btn-admin-panel');if(target){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();window.HeligrafesAdmin?.open?.();}},true);bindAdminNavigation();if(!waitForIdentity()){let attempts=0;const wait=setInterval(()=>{attempts++;bindAdminNavigation();if(waitForIdentity()||attempts>=480)clearInterval(wait);},250);}
window.HeligrafesAdmin={open,refresh:loadAll};
})();