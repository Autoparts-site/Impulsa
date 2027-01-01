const COOKIE = "__Host-impulsa_session";
const CSRF = "impulsa_csrf";
const MAX_AGE = Math.min(Number(process.env.SESSION_MAX_AGE_SECONDS || 3600), 3600);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const ANON = process.env.SUPABASE_ANON_KEY || "";
const ORIGIN = process.env.APP_ORIGIN || "";

function json(res,status,body,headers={}){res.statusCode=status;for(const [k,v] of Object.entries(headers))res.setHeader(k,v);res.setHeader("Content-Type","application/json; charset=utf-8");res.end(JSON.stringify(body))}
function cookies(req){return Object.fromEntries((req.headers.cookie||"").split(";").map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf("=");return [x.slice(0,i),decodeURIComponent(x.slice(i+1))]}))}
function setCookie(res,name,value,opts={}){const parts=[`${name}=${encodeURIComponent(value)}`,"Path=/","Secure","HttpOnly","SameSite=Lax",`Max-Age=${opts.maxAge??MAX_AGE}`];if(name===CSRF)parts.splice(3,1);res.setHeader("Set-Cookie",[...(res.getHeader("Set-Cookie")||[]),parts.join("; ")])}
function clearCookie(res,name){setCookie(res,name,"",{maxAge:0})}
function safeEqual(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
function originOk(req){const origin=req.headers.origin;if(!origin)return req.method==="GET"||req.method==="HEAD";try{return new URL(origin).origin===new URL(ORIGIN||`https://${req.headers.host}`).origin}catch{return false}}
function csrfOk(req){if(["GET","HEAD","OPTIONS"].includes(req.method))return true;const c=cookies(req);return safeEqual(c[CSRF]||"",req.headers["x-csrf-token"]||"")}
async function sb(path,{method="GET",token,body,headers={}}={}){const r=await fetch(`${SUPABASE_URL}${path}`,{method,headers:{"apikey":ANON,"Authorization":`Bearer ${token||ANON}`,"Content-Type":"application/json",...headers},body:body===undefined?undefined:JSON.stringify(body)});const t=await r.text();let data;try{data=t?JSON.parse(t):null}catch{data={message:t}}if(!r.ok){const e=new Error(data?.msg||data?.message||"Falha no serviço de autenticação/dados.");e.status=r.status;throw e}return data}
async function body(req){let s="";for await(const c of req)s+=c;if(s.length>1_000_000)throw Object.assign(new Error("Requisição muito grande."),{status:413});try{return s?JSON.parse(s):{}}catch{throw Object.assign(new Error("Corpo da requisição inválido."),{status:400})}}
function route(req){const u=new URL(req.url,`https://${req.headers.host}`);return u.pathname.replace(/^\/api\/?/,"").replace(/\/$/,"")||"index"}
async function auth(req){const c=cookies(req);const token=c[COOKIE];if(!token)throw Object.assign(new Error("Sessão não encontrada."),{status:401});const user=await sb("/auth/v1/user",{token});return {token,user}}
async function requireAdmin(req){const session=await auth(req);await sb("/rest/v1/rpc/fid_platform_list_merchants",{method:"POST",token:session.token,body:{}});return session}
function noStore(res){res.setHeader("Cache-Control","no-store, private");res.setHeader("Vary","Cookie")}
export default async function handler(req,res){
  noStore(res);
  if(!SUPABASE_URL||!ANON)return json(res,500,{error:"Configuração Supabase ausente."});
  if(!originOk(req))return json(res,403,{error:"Origem não autorizada."});
  const name=route(req);
  // Cadastro público: a validação estrita de Origin acima protege a rota sem exigir cookie CSRF prévio.
  if(!csrfOk(req)&&!["portal-signup","recover","password-update"].includes(name))return json(res,403,{error:"Validação CSRF não autorizada."});
  try{
    if(name==="login"&&req.method==="POST"){
      const b=await body(req);if(!b.email||!b.password)return json(res,400,{error:"Informe e-mail e senha."});
      const session=await sb("/auth/v1/token?grant_type=password",{method:"POST",body:{email:b.email,password:b.password}});
      const user=await sb("/auth/v1/user",{token:session.access_token});
      let role="admin",merchants=[];
      try{await sb("/rest/v1/rpc/fid_platform_list_merchants",{method:"POST",token:session.access_token,body:{}})}
      catch{
        role="merchant";
        const context=await sb("/rest/v1/rpc/fid_my_merchant_context",{method:"POST",token:session.access_token,body:{}});
        merchants=Array.isArray(context)?context:[];
        if(!merchants.length)throw Object.assign(new Error("A conta ainda não possui acesso ativo a um estabelecimento. Aguarde a aprovação da solicitação."),{status:403});
      }
      setCookie(res,COOKIE,session.access_token);setCookie(res,CSRF,crypto.randomUUID(),{maxAge:MAX_AGE});
      return json(res,200,{user:{id:user.id,email:user.email},role,merchants});
    }
    if(name==="session"&&req.method==="GET"){
      const s=await auth(req);
      try{await sb("/rest/v1/rpc/fid_platform_list_merchants",{method:"POST",token:s.token,body:{}});return json(res,200,{user:{id:s.user.id,email:s.user.email},role:"admin"})}
      catch{const context=await sb("/rest/v1/rpc/fid_my_merchant_context",{method:"POST",token:s.token,body:{}});const merchants=Array.isArray(context)?context:[];if(!merchants.length)return json(res,403,{error:"A conta não possui acesso ativo a um estabelecimento."});return json(res,200,{user:{id:s.user.id,email:s.user.email},role:"merchant",merchants})}
    }
    if(name==="logout"&&req.method==="POST"){
      const c=cookies(req);if(c[COOKIE])await sb("/auth/v1/logout",{method:"POST",token:c[COOKIE]}).catch(()=>{});
      clearCookie(res,COOKIE);clearCookie(res,CSRF);return json(res,200,{ok:true});
    }
    if(name==="merchants"&&req.method==="GET"){
      const s=await requireAdmin(req);
      const [merchants,applications]=await Promise.all([
        sb("/rest/v1/rpc/fid_platform_list_merchants",{method:"POST",token:s.token,body:{}}),
        sb("/rest/v1/rpc/fid_platform_list_merchant_applications",{method:"POST",token:s.token,body:{}})
      ]);
      const list=Array.isArray(applications)?applications:[];
      return json(res,200,{merchants:Array.isArray(merchants)?merchants:[],pending_applications:list.filter(a=>a.status==="pending").length,month_received:0});
    }
    if(name==="applications"&&req.method==="GET"){
      const s=await requireAdmin(req);
      const applications=await sb("/rest/v1/rpc/fid_platform_list_merchant_applications",{method:"POST",token:s.token,body:{}});
      return json(res,200,{applications:Array.isArray(applications)?applications:[]});
    }
    if(name==="application-review"&&req.method==="POST"){
      const s=await requireAdmin(req);const b=await body(req);
      if(!b.application_id||!["approved","rejected"].includes(b.decision))return json(res,400,{error:"Solicitação ou decisão inválida."});
      const merchantId=await sb("/rest/v1/rpc/fid_platform_review_merchant_application",{method:"POST",token:s.token,body:{p_application_id:b.application_id,p_decision:b.decision,p_notes:String(b.notes||"").slice(0,1000)}});
      return json(res,200,{ok:true,merchant_id:merchantId||null});
    }
    if(name==="finance-summary"&&req.method==="GET"){
      const s=await requireAdmin(req);let total=0,paid=0,pending=0,suspended=0;const merchants=[];
      const list=await sb("/rest/v1/rpc/fid_platform_list_merchants",{method:"POST",token:s.token,body:{}});
      const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"}).formatToParts(new Date());
      const year=parts.find(x=>x.type==="year").value,monthNumber=parts.find(x=>x.type==="month").value;
      const currentMonth=`${year}-${monthNumber}`;
      for(const m of (Array.isArray(list)?list:[])){
        let payments=[];try{payments=await sb("/rest/v1/rpc/fid_platform_list_payments",{method:"POST",token:s.token,body:{p_merchant_id:m.id}})}catch{}
        if(!Array.isArray(payments))payments=payments?.payments||payments?.data||[];
        const current=payments.find(p=>String(p.period_month||"").slice(0,7)===currentMonth);
        const subscription=m.subscription&&typeof m.subscription==="object"?m.subscription:{};
        const amount=Number(current?.amount??subscription.billing_amount??0);
        const isPaid=Boolean(current?.paid);
        if(isPaid){total+=Number(current?.amount||0);paid++}else if(current&&amount>0)pending++;
        const status=String(subscription.status||m.status||"").toLowerCase();
        const todayParts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const todayIso=todayParts.filter(x=>["year","month","day"].includes(x.type)).map(x=>x.value).join("-");
        const day=Number(todayParts.find(x=>x.type==="day").value);let suggestedPeriod=currentMonth+"-01";if(!current&&day>15){const next=new Date(Number(year),Number(monthNumber),1);suggestedPeriod=next.getFullYear()+"-"+String(next.getMonth()+1).padStart(2,"0")+"-01";}
        const dueDay=Number(subscription.billing_due_day||15);
        const currentDueDate=current?.due_date||currentMonth+"-"+String(dueDay).padStart(2,"0");
        const overduePayment=payments.some(p=>!p.paid&&Number(p.amount||0)>0&&String(p.due_date||String(p.period_month||"").slice(0,7)+"-15").slice(0,10)<todayIso);
        const subscriptionOverdue=["active","past_due"].includes(status)&&Number(subscription.billing_amount||0)>0&&todayIso>currentDueDate&&!isPaid;
        const isSuspended=Boolean(subscription.access_suspended||subscription.manual_access_suspended)||["suspended","suspenso","cancelled"].includes(status)||overduePayment||subscriptionOverdue;
        if(isSuspended)suspended++;
        merchants.push({id:m.id,name:m.name,status:m.status||subscription.status||"",billing_amount:amount,due_day:dueDay,paid:isPaid,suspended:isSuspended,manual_suspended:Boolean(subscription.manual_access_suspended),has_current_payment:Boolean(current),suggested_period:suggestedPeriod,last_payment:current?.paid_at?new Date(current.paid_at).toLocaleDateString("pt-BR"):"—",current_period:currentMonth+"-01",history:payments.slice(0,12).map(p=>({period_month:p.period_month,amount:Number(p.amount||0),paid:Boolean(p.paid),due_date:p.due_date||null,paid_at:p.paid_at||null,notes:p.notes||""}))});
      }
      return json(res,200,{period:currentMonth, total_received:total,paid_count:paid,pending_count:pending,suspended_count:suspended,merchants});
    }
    if(name==="payment-set"&&req.method==="POST"){
      const s=await requireAdmin(req);const b=await body(req);
      const merchantId=String(b.merchant_id||"");
      const period=String(b.period_month||"");
      const amount=Number(b.amount);
      if(!merchantId||!/^[0-9a-f-]{36}$/i.test(merchantId)||!/^[0-9]{4}-[0-9]{2}-01$/.test(period)||!Number.isFinite(amount)||amount<0||amount>1000000||typeof b.paid!=="boolean")return json(res,400,{error:"Confira estabelecimento, competência, valor e situação do pagamento."});
      const notes=String(b.notes||"").slice(0,1000);
      const result=await sb("/rest/v1/rpc/fid_platform_set_payment",{method:"POST",token:s.token,body:{p_merchant_id:merchantId,p_period_month:period,p_amount:amount,p_paid:b.paid,p_suspend_access:false,p_notes:notes||null}});
      return json(res,200,{ok:true,payment_id:result||null,message:b.paid?"Pagamento confirmado.":"Mensalidade salva como pendente."});
    }
    if(name==="merchant-access"&&req.method==="POST"){
      const s=await requireAdmin(req);const b=await body(req);
      const merchantId=String(b.merchant_id||"");
      if(!merchantId||!/^[0-9a-f-]{36}$/i.test(merchantId)||typeof b.suspended!=="boolean")return json(res,400,{error:"Estabelecimento ou ação de acesso inválida."});
      const notes=String(b.notes||"").slice(0,1000);
      const result=await sb("/rest/v1/rpc/fid_platform_set_merchant_access",{method:"POST",token:s.token,body:{p_merchant_id:merchantId,p_suspended:b.suspended,p_notes:notes||null}});
      return json(res,200,{ok:true,access_id:result||null,message:b.suspended?"Acesso suspenso.":"Solicitação de reativação processada. Se houver mensalidade vencida, o sistema manterá o bloqueio até a regularização."});
    }
    if(name==="recover"&&req.method==="POST"){
      const b=await body(req);if(!b.email)return json(res,400,{error:"Informe o e-mail."});
      const appOrigin=ORIGIN||new URL(req.url,`https://${req.headers.host}`).origin;
      await sb(`/auth/v1/recover?redirect_to=${encodeURIComponent(appOrigin+"/recover")}`,{method:"POST",body:{email:String(b.email).trim().toLowerCase(),gotrue_meta_security:{}}});return json(res,200,{ok:true});
    }
    if(name==="portal-signup"&&req.method==="POST"){
      const b=await body(req);
      const company=String(b.company_name||"").trim(),owner=String(b.owner_name||"").trim(),phone=String(b.phone||"").trim(),email=String(b.email||"").trim().toLowerCase(),password=String(b.password||"");
      if(company.length<2||company.length>120||owner.length<2||owner.length>120||phone.replace(/\D/g,"").length<8||phone.length>30||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||password.length<12||password.length>128)return json(res,400,{error:"Confira os dados. A senha deve ter entre 12 e 128 caracteres."});
      const created=await sb("/auth/v1/signup",{method:"POST",body:{email,password,data:{company_name:company,owner_name:owner,phone}}});
      if(!created?.user?.id&&!created?.id)return json(res,400,{error:"Não foi possível iniciar o cadastro. Confira os dados e tente novamente."});
      return json(res,200,{ok:true,message:"Cadastro iniciado. Confirme o e-mail enviado para concluir sua solicitação. Depois da confirmação, a equipe Impulsa analisará seu cadastro."});
    }
    if(name==="password-update"&&req.method==="POST"){
      const b=await body(req);const token=String(b.access_token||""),password=String(b.password||"");
      if(token.length<20||password.length<12||password.length>128)return json(res,400,{error:"O link expirou ou a senha não atende aos requisitos. Solicite outro link e use uma senha de pelo menos 12 caracteres."});
      await sb("/auth/v1/user",{method:"PUT",token,body:{password}});
      return json(res,200,{ok:true,message:"Senha atualizada. Você já pode entrar com a nova senha."});
    }
    if(name==="merchant-context"&&req.method==="GET"){
      const s=await auth(req);const context=await sb("/rest/v1/rpc/fid_my_merchant_context",{method:"POST",token:s.token,body:{}});
      return json(res,200,{merchants:Array.isArray(context)?context:[]});
    }
    if(name==="merchant-dashboard"&&req.method==="GET"){
      const s=await auth(req);const merchantId=new URL(req.url,`https://${req.headers.host}`).searchParams.get("merchant_id");
      if(!merchantId)return json(res,400,{error:"Estabelecimento não informado."});
      const dashboard=await sb("/rest/v1/rpc/fid_get_merchant_dashboard",{method:"POST",token:s.token,body:{p_merchant_id:merchantId}});
      const programs=await sb("/rest/v1/rpc/fid_list_merchant_programs",{method:"POST",token:s.token,body:{p_merchant_id:merchantId}});
      return json(res,200,{dashboard,programs:Array.isArray(programs)?programs:[]});
    }
    if(name==="program-create"&&req.method==="POST"){
      const s=await auth(req);const b=await body(req);
      const merchantId=String(b.merchant_id||""),programName=String(b.name||"").trim(),stamps=Number(b.stamps_required),reward=String(b.reward_description||"").trim();
      if(!/^[0-9a-f-]{36}$/i.test(merchantId)||programName.length<2||programName.length>120||!Number.isInteger(stamps)||stamps<2||stamps>100||reward.length>500)return json(res,400,{error:"Confira nome, quantidade de selos (2 a 100) e recompensa."});
      const id=await sb("/rest/v1/rpc/fid_create_program",{method:"POST",token:s.token,body:{p_merchant_id:merchantId,p_name:programName,p_stamps_required:stamps,p_reward_description:reward||null}});
      return json(res,200,{ok:true,program_id:id});
    }
    if(name==="program-update"&&req.method==="POST"){
      const s=await auth(req);const b=await body(req);
      const programId=String(b.program_id||""),programName=String(b.name||"").trim(),stamps=Number(b.stamps_required),reward=String(b.reward_description||"").trim();
      if(!/^[0-9a-f-]{36}$/i.test(programId)||programName.length<2||programName.length>120||!Number.isInteger(stamps)||stamps<2||stamps>100||typeof b.active!=="boolean"||reward.length>500)return json(res,400,{error:"Confira os dados do programa."});
      await sb("/rest/v1/rpc/fid_update_program",{method:"POST",token:s.token,body:{p_program_id:programId,p_name:programName,p_stamps_required:stamps,p_reward_description:reward||null,p_active:b.active}});
      return json(res,200,{ok:true});
    }
    if(name==="reward-create"&&req.method==="POST"){
      const s=await auth(req);const b=await body(req);
      const merchantId=String(b.merchant_id||""),programId=String(b.program_id||""),rewardName=String(b.name||"").trim(),description=String(b.description||"").trim(),cost=Number(b.stamps_cost);
      if(!/^[0-9a-f-]{36}$/i.test(merchantId)||!/^[0-9a-f-]{36}$/i.test(programId)||rewardName.length<2||rewardName.length>120||description.length>500||!Number.isInteger(cost)||cost<1||cost>100)return json(res,400,{error:"Confira nome, descrição e custo em selos (1 a 100)."});
      const id=await sb("/rest/v1/rpc/fid_create_reward",{method:"POST",token:s.token,body:{p_merchant_id:merchantId,p_program_id:programId,p_name:rewardName,p_description:description||null,p_stamps_cost:cost}});
      return json(res,200,{ok:true,reward_id:id});
    }
    if(name==="customer-register"&&req.method==="POST"){
      const s=await auth(req);const b=await body(req);
      const merchantId=String(b.merchant_id||""),programId=String(b.program_id||""),fullName=String(b.full_name||"").trim(),phone=String(b.phone||"").trim();
      if(!/^[0-9a-f-]{36}$/i.test(merchantId)||!/^[0-9a-f-]{36}$/i.test(programId)||fullName.length<2||fullName.length>120||phone.length>30)return json(res,400,{error:"Confira estabelecimento, programa, nome e telefone."});
      const id=await sb("/rest/v1/rpc/fid_register_customer_card",{method:"POST",token:s.token,body:{p_merchant_id:merchantId,p_program_id:programId,p_full_name:fullName,p_phone:phone||null}});
      return json(res,200,{ok:true,card_id:id});
    }
    if(name==="customer-search"&&req.method==="POST"){
      const s=await auth(req);const b=await body(req);
      if(!b.merchant_id||String(b.search||"").trim().length<2)return json(res,400,{error:"Informe o estabelecimento e pelo menos 2 caracteres para buscar."});
      const customers=await sb("/rest/v1/rpc/fid_staff_find_customer",{method:"POST",token:s.token,body:{p_merchant_id:b.merchant_id,p_search:String(b.search).trim()}});
      return json(res,200,{customers:Array.isArray(customers)?customers:[]});
    }
    if(name==="issue-stamp"&&req.method==="POST"){
      const s=await auth(req);const b=await body(req);
      if(!b.card_id)return json(res,400,{error:"Cartão não informado."});
      await sb("/rest/v1/rpc/fid_issue_stamps",{method:"POST",token:s.token,body:{p_card_id:b.card_id,p_description:"Selo concedido pelo estabelecimento",p_source_reference:"merchant-panel"}});
      return json(res,200,{ok:true});
    }
    if(name==="merchant-logo"&&req.method==="POST"){
      const s=await requireAdmin(req);const b=await body(req);
      if(!b.merchant_id||!b.file_base64||!["image/png","image/jpeg","image/webp"].includes(b.content_type))return json(res,400,{error:"Arquivo ou estabelecimento inválido."});
      const bytes=Buffer.from(b.file_base64,"base64");const max=Number(process.env.MAX_LOGO_BYTES||2097152);if(bytes.length>max)return json(res,413,{error:"A imagem deve ter até 2 MB."});
      const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[b.content_type];const path=`${b.merchant_id}/logo.${ext}`;
      const up=await fetch(`${SUPABASE_URL}/storage/v1/object/fid-merchant-logos/${path}`,{method:"POST",headers:{"apikey":ANON,"Authorization":`Bearer ${s.token}`,"Content-Type":b.content_type,"x-upsert":"true"},body:bytes});
      if(!up.ok)return json(res,up.status,{error:"Não foi possível enviar o logotipo."});
      await sb("/rest/v1/rpc/fid_platform_set_merchant_logo",{method:"POST",token:s.token,body:{p_merchant_id:b.merchant_id,p_logo_path:path}});return json(res,200,{ok:true,path});
    }
    return json(res,404,{error:"Rota não encontrada."});
  }catch(e){return json(res,e.status||500,{error:e.status===401?"Sessão inválida ou acesso não autorizado.":e.message||"Erro interno."})}
}
