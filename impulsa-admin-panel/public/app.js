const $ = (id) => document.getElementById(id);
const state = { merchants: [], finance: null, view: "overview" };
const money = (v) => new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(v||0));
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
async function api(path, options={}) {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type","application/json");
  const csrf = document.cookie.split("; ").find(x=>x.startsWith("impulsa_csrf="))?.split("=")[1];
  if(csrf && !["GET","HEAD"].includes((options.method||"GET").toUpperCase())) headers.set("X-CSRF-Token",decodeURIComponent(csrf));
  const res = await fetch(path,{...options,headers,credentials:"same-origin"});
  const data = await res.json().catch(()=>({error:"Resposta inválida do servidor"}));
  if(!res.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
  return data;
}
function showApp(user){
  $("loginView").hidden=true;
  $("appView").hidden=false;
  $("adminIdentity").textContent=user?.email||"Equipe Impulsa";
  setView("overview");
  window.scrollTo({top:0,behavior:"instant"});
}
function showLogin(){$("loginView").hidden=false;$("appView").hidden=true;window.scrollTo({top:0,behavior:"instant"})}
function setView(view){
  state.view=view;
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  document.querySelectorAll(".view").forEach(el=>el.hidden=!el.id.startsWith(view));
  const titles={overview:"Visão geral",merchants:"Estabelecimentos",applications:"Solicitações",finance:"Financeiro",loyalty:"Fidelidade"};
  $("pageTitle").textContent=titles[view]||"Painel";
  if(view==="finance") loadFinance();
  window.scrollTo({top:0,behavior:"instant"});
}
function renderMerchants(target, list){
  if(!list?.length){target.innerHTML='<div class="empty">Nenhum estabelecimento encontrado.</div>';return}
  target.innerHTML=`<table class="data-table"><thead><tr><th>Estabelecimento</th><th>Contato</th><th>Clientes</th><th>Situação</th><th>Cadastro</th></tr></thead><tbody>${list.map(m=>`<tr><td><strong>${esc(m.name)}</strong><br><small>${esc(m.slug||"")}</small></td><td>${esc(m.email||m.phone||"—")}</td><td><strong>${Number(m.customers_count||0).toLocaleString("pt-BR")}</strong></td><td><span class="pill ${esc((m.status||"").toLowerCase())}">${esc(m.status||"—")}</span></td><td>${m.created_at?new Date(m.created_at).toLocaleDateString("pt-BR"):"—"}</td></tr>`).join("")}</tbody></table>`;
}
async function loadOverview(){
  const data=await api("/api/merchants");
  state.merchants=data.merchants||[];
  const active=state.merchants.filter(m=>m.status==="active"||m.status==="ativo").length;
  const customers=state.merchants.reduce((total,m)=>total+Number(m.customers_count||0),0);
  $("metricMerchants").textContent=state.merchants.length;
  $("metricCustomers").textContent=customers.toLocaleString("pt-BR");
  $("metricActive").textContent=active;
  $("metricPending").textContent=data.pending_applications ?? "—";
  renderMerchants($("recentMerchants"),state.merchants.slice(0,6));
  renderMerchants($("merchantList"),state.merchants);
  $("metricRevenue").textContent=money(data.month_received||0);
}
async function loadFinance(){
  try{
    const d=await api("/api/finance-summary");state.finance=d;
    $("financeTotal").textContent=money(d.total_received);
    $("financePaid").textContent=d.paid_count??0;
    $("financePending").textContent=d.pending_count??0;
    $("financeSuspended").textContent=d.suspended_count??0;
    $("financeList").innerHTML=(d.merchants||[]).length?`<table class="data-table"><thead><tr><th>Estabelecimento</th><th>Mensalidade</th><th>Status</th><th>Vencimento</th><th>Histórico</th></tr></thead><tbody>${d.merchants.map(m=>`<tr><td>${esc(m.name)}</td><td>${money(m.billing_amount)}</td><td><span class="pill ${m.paid?"paid":m.suspended?"suspended":"pending"}">${m.paid?"Pago":m.suspended?"Suspenso":"Pendente"}</span></td><td>Dia ${esc(m.due_day||15)}</td><td>${esc(m.last_payment||"—")}</td></tr>`).join("")}</tbody></table>`:'<div class="empty">Nenhum lançamento financeiro encontrado. Configure a mensalidade de cada estabelecimento para iniciar o controle.</div>';
  }catch(e){$("financeList").innerHTML=`<p class="error">${esc(e.message)}</p>`}
}
async function boot(){
  try{const s=await api("/api/session");showApp(s.user);await loadOverview();}catch{showLogin()}
}
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();
  $("loginError").textContent="";
  const button=$("loginForm").querySelector('button[type="submit"]');
  button.disabled=true;
  button.textContent="Entrando...";
  try{
    const r=await api("/api/login",{method:"POST",body:JSON.stringify({email:$("email").value,password:$("password").value})});
    showApp(r.user);
    await loadOverview();
    toast("Acesso autorizado.");
  }catch(err){$("loginError").textContent=err.message}
  finally{button.disabled=false;button.textContent="Acessar painel"}
});
$("logoutBtn").addEventListener("click",async()=>{try{await api("/api/logout",{method:"POST",body:"{}"})}finally{showLogin()}});
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
$("refreshBtn").addEventListener("click",async()=>{try{await loadOverview();if(state.view==="finance")await loadFinance();toast("Dados atualizados.")}catch(e){toast(e.message)}});
let financeTimer;
document.addEventListener("visibilitychange",()=>{clearInterval(financeTimer);if(!document.hidden)financeTimer=setInterval(()=>{if(state.view==="finance")loadFinance().catch(()=>{})},60000)});
boot();
