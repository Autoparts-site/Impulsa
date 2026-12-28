import { json, method, supabaseAnon } from '../_lib.js';
export default async function handler(req,res){if(!method(req,res,'GET'))return;try{const {data,error}=await supabaseAnon().rpc('fid_get_policy_versions');if(error)throw error;return json(res,200,data||{terms:'1.0',privacy:'1.0'});}catch{return json(res,503,{error:'Versões de política indisponíveis.'});}}
