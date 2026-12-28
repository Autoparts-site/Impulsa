import webpush from 'web-push';
export async function notifyMerchant(client,merchantId,title,body,url='/'){
 if(!process.env.VAPID_PUBLIC_KEY||!process.env.VAPID_PRIVATE_KEY)return {sent:0,skipped:true};
 const {data,error}=await client.rpc('fid_get_push_subscriptions',{p_merchant_id:merchantId});if(error)throw error;
 const subscriptions=Array.isArray(data)?data:[];if(!subscriptions.length)return {sent:0,skipped:false};
 webpush.setVapidDetails(process.env.VAPID_SUBJECT||'mailto:privacidade@seudominio.com.br',process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
 const safeUrl=typeof url==='string'&&url.startsWith('/')&&!url.startsWith('//')?url:'/';
 let sent=0;
 await Promise.all(subscriptions.map(async s=>{const target=safeUrl==='/'&&s.card_token?`/cartao/${s.card_token}`:safeUrl;const payload=JSON.stringify({title:String(title).slice(0,80),body:String(body).slice(0,240),url:target});try{await webpush.sendNotification({endpoint:s.endpoint,keys:s.keys},payload);sent++;}catch(e){if(e.statusCode===404||e.statusCode===410)await client.rpc('fid_deactivate_push_subscription',{p_id:s.id,p_merchant_id:merchantId}).catch(()=>{});}}));
 return {sent,skipped:false,total:subscriptions.length};
}
