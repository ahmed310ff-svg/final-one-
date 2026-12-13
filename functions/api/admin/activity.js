import {json} from "../../../lib/auth.js";
export async function onRequestGet({env}){try{const {results}=await env.DB.prepare("SELECT id,admin_id,action,entity_type,entity_id,details,created_at FROM admin_activity ORDER BY created_at DESC LIMIT 200").all();return json({ok:true,activity:results||[]})}catch(e){return json({ok:false,error:"SERVER_ERROR"},500)}}
