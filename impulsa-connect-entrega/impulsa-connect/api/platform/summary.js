import { json, method, requireUser, safeError } from '../_lib.js';
export default async function handler(req,res){if(!method(req,res,'GET'))return;try{const {client}=await requireUser(req,res);const {data,error}=await client.rpc('fid_platform_finance_summary');if(error)throw error;return json(res,200,{summary:data||{}})}catch(e){return json(res,e.status||403,{error:safeError(e)});}}
