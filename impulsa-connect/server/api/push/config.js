import { json, method } from '../_lib.js';
export default async function handler(req,res){if(!method(req,res,'GET'))return;return json(res,200,{enabled:!!(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY),public_key:process.env.VAPID_PUBLIC_KEY||null});}
