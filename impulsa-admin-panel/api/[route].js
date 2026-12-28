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
async function body(req){let s="";for await(const c of req)s+=c;if(s.length>1_000_000)throw Object.assign(new Error("Requisição muito grande."),{status:413});return s?JSON.parse(s):{}}
function route(req){const u=new URL(req.url,`https://${req.headers.host}`);return u.pathname.replace(/^\/api\/?/,"").replace(/\/$/,"")||"index"}
async function auth(req){const c=cookies(req);const token=c[COOKIE];if(!token)throw Object.assign(new Error("Sessão não encontrada."),{status:401});const user=await sb("/auth/v1/user",{token});return {token,user}}
async function requireAdmin(req){const session=await auth(req);const data=await sb("/rest/v1/rpc/fid_platform_list_merchants",{method:"POST",token:session.token,body:{}});return {...session,merchants:Array.isArray(data)?data:(data?.merchants||[])}}
function noStore(res){res.setHeader("Cache-Control","no-store, private");res.setHeader("Vary","Cookie")}
export default async function handler(req,res){
  noStore(res);
  if(!SUPABASE_URL||!ANON)return json(res,500,{error:"Configuração Supabase ausente."});
  if(!originOk(req))return json(res,403,{error:"Origem não autorizada."});
  if(!csrfOk(req))return json(res,403,{error:"Validação CSRF não autorizada."});
  const name=route(req);
  try{
    if(name==="login"&&req.method==="POST"){
      const b=await body(req);if(!b.email||!b.password)return json(res,400,{error:"Informe e-mail e senha."});
      const session=await sb("/auth/v1/token?grant_type=password",{method:"POST",body:{email:b.email,password:b.password}});
      const user=await sb("/auth/v1/user",{token:session.access_token});
      // A RPC é a barreira de autorização do painel: usuário autenticado sem papel de administrador não recebe sessão.
      await sb("/rest/v1/rpc/fid_platform_list_merchants",{method:"POST",token:session.access_token,body:{}});
      setCookie(res,COOKIE,session.access_token);
      setCookie(res,CSRF,crypto.randomUUID(),{maxAge:MAX_AGE});
      return json(res,200,{user:{id:user.id,email:user.email}});
    }
    if(name==="session"&&req.method==="GET"){
      const s=await requireAdmin(req);return json(res,200,{user:{id:s.user.id,email:s.user.email}});
    }
    if(name==="logout"&&req.method==="POST"){
      const c=cookies(req);if(c[COOKIE])await sb("/auth/v1/logout",{method:"POST",token:c[COOKIE]}).catch(()=>{});
      clearCookie(res,COOKIE);clearCookie(res,CSRF);return json(res,200,{ok:true});
    }
    if(name==="merchants"&&req.method==="GET"){
      const s=await requireAdmin(req);const data=s.merchants;
      return json(res,200,{merchants:data,pending_applications:0,month_received:0});
    }
    if(name==="finance-summary"&&req.method==="GET"){
      const s=await requireAdmin(req);let total=0,paid=0,pending=0,suspended=0;const merchants=[];
      for(const m of s.merchants){
        let payments=[];try{payments=await sb(`/rest/v1/rpc/fid_platform_list_payments`,{method:"POST",token:s.token,body:{p_merchant_id:m.id}})}catch{}
        if(!Array.isArray(payments))payments=payments?.payments||payments?.data||[];
        const now=new Date();const month=now.toISOString().slice(0,7);
        const current=payments.find(p=>String(p.period_month||"").slice(0,7)===month);
        const amount=Number(current?.amount??m.billing_amount??0);const isPaid=Boolean(current?.paid);
        if(isPaid){total+=amount;paid++}else if(amount>0)pending++;
        const isSuspended=String(m.status||"").toLowerCase()==="suspended"||String(m.status||"").toLowerCase()==="suspenso";
        if(isSuspended)suspended++;
        merchants.push({id:m.id,name:m.name,billing_amount:amount,due_day:15,paid:isPaid,suspended:isSuspended,last_payment:current?.paid_at?new Date(current.paid_at).toLocaleDateString("pt-BR"):"—"});
      }
      return json(res,200,{total_received:total,paid_count:paid,pending_count:pending,suspended_count:suspended,merchants});
    }
    if(name==="recover"&&req.method==="POST"){
      const b=await body(req);if(!b.email)return json(res,400,{error:"Informe o e-mail."});
      await sb("/auth/v1/recover",{method:"POST",body:{email:b.email,gotrue_meta_security:{}}});
      return json(res,200,{ok:true});
    }
    if(name==="portal-signup"&&req.method==="POST"){
      const b=await body(req);
      if(!b.email||!b.password||!b.company_name||!b.owner_name||!b.phone)return json(res,400,{error:"Preencha os campos obrigatórios."});
      if(String(b.password).length<12)return json(res,400,{error:"Use uma senha com pelo menos 12 caracteres."});
      await sb("/auth/v1/signup",{method:"POST",body:{email:b.email,password:b.password,data:{company_name:b.company_name,owner_name:b.owner_name,phone:b.phone}}});
      return json(res,200,{ok:true,message:"Solicitação enviada. Confira seu e-mail para confirmar o cadastro."});
    }
    if(name==="merchant-logo"&&req.method==="POST"){
      const s=await requireAdmin(req);const b=await body(req);
      if(!b.merchant_id||!b.file_base64||!["image/png","image/jpeg","image/webp"].includes(b.content_type))return json(res,400,{error:"Arquivo ou estabelecimento inválido."});
      const bytes=Buffer.from(b.file_base64,"base64");const max=Number(process.env.MAX_LOGO_BYTES||2097152);
      if(bytes.length>max)return json(res,413,{error:"A imagem deve ter até 2 MB."});
      const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[b.content_type];
      const path=`${b.merchant_id}/logo.${ext}`;
      const up=await fetch(`${SUPABASE_URL}/storage/v1/object/fid-merchant-logos/${path}`,{method:"POST",headers:{"apikey":ANON,"Authorization":`Bearer ${s.token}`,"Content-Type":b.content_type,"x-upsert":"true"},body:bytes});
      if(!up.ok)return json(res,up.status,{error:"Não foi possível enviar o logotipo."});
      await sb("/rest/v1/rpc/fid_platform_set_merchant_logo",{method:"POST",token:s.token,body:{p_merchant_id:b.merchant_id,p_logo_path:path}});
      return json(res,200,{ok:true,path});
    }
    return json(res,404,{error:"Rota não encontrada."});
  }catch(e){return json(res,e.status||500,{error:e.status===401?"Sessão inválida ou acesso não autorizado.":e.message||"Erro interno."})}
}
