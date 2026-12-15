import { json, readBody, getUser, hashPassword, verifyPassword, randomHex, validPass, PASSWORD_ITERATIONS, createSession, serverError, countAttempts, addAttempt } from "../../lib/auth.js";

export async function onRequestPost({request,env}) {
  try {
    const user=await getUser(env,request);
    if(!user)return json({ok:false,error:"UNAUTHORIZED"},401);
    const ip=request.headers.get("CF-Connecting-IP")||"unknown", key="pwd:"+user.id+"|"+ip;
    if(await countAttempts(env,key)>=5)return json({ok:false,error:"RATE_LIMIT"},429);
    await addAttempt(env,key);
    const body=await readBody(request);
    if(!body)return json({ok:false,error:"BAD_REQUEST"},400);
    const next=body.new_password;
    if(!validPass(next))return json({ok:false,error:"WEAK_PASSWORD"},400);
    const row=await env.DB.prepare("SELECT pass_hash,salt,password_iterations,is_admin FROM users WHERE id=?").bind(user.id).first();
    if(!row)return json({ok:false,error:"UNAUTHORIZED"},401);
    if(row.is_admin && String(next).length<14)return json({ok:false,error:"WEAK_PASSWORD"},400);
    const oldOk=await verifyPassword(String(body.current_password||""),row.salt,row.pass_hash,row.password_iterations);
    if(!oldOk)return json({ok:false,error:"BAD_CREDENTIALS"},401);
    const salt=randomHex(16), hash=await hashPassword(next,salt,PASSWORD_ITERATIONS);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET pass_hash=?,salt=?,password_iterations=? WHERE id=?").bind(hash,salt,PASSWORD_ITERATIONS,user.id),
      env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(user.id)
    ]);
    const cookie=await createSession(env,user.id);
    return json({ok:true},200,{"Set-Cookie":cookie});
  } catch(e){return serverError(e,"password_change");}
}
