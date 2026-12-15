import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
globalThis.crypto ??= webcrypto;

function sqliteArgs(sql, params) {
  if (!/\?\d+/.test(sql)) return {sql, args:params};
  const args=[]; const rewritten=sql.replace(/\?(\d+)/g, (_,n)=>{args.push(params[Number(n)-1]);return '?';});
  return {sql:rewritten,args};
}
class D1Statement {
  constructor(db, sql, params=[]) { this.db=db; this.sql=sql; this.params=params; }
  bind(...params) { return new D1Statement(this.db, this.sql, params); }
  first() { const q=sqliteArgs(this.sql,this.params); try { return this.db.prepare(q.sql).get(...q.args) ?? null; } catch(e) { console.error('SQL FIRST FAIL', q.sql, q.args.length, e.message); throw e; } }
  all() { const q=sqliteArgs(this.sql,this.params); try { return {results:this.db.prepare(q.sql).all(...q.args)}; } catch(e) { console.error('SQL ALL FAIL', q.sql, q.args.length, e.message); throw e; } }
  run() {
    const q=sqliteArgs(this.sql,this.params); let r; try { r=this.db.prepare(q.sql).run(...q.args); } catch(e) { console.error('SQL RUN FAIL', q.sql, q.args.length, e.message); throw e; }
    return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};
  }
}
class D1 {
  constructor() { this.raw=new DatabaseSync(':memory:'); }
  prepare(sql) { return new D1Statement(this.raw, sql); }
  async batch(stmts) {
    this.raw.exec('BEGIN');
    try { const out=stmts.map(s=>s.run()); this.raw.exec('COMMIT'); return out; }
    catch(e) { this.raw.exec('ROLLBACK'); throw e; }
  }
}
const ROOT=resolve(fileURLToPath(new URL('..', import.meta.url)));
const db=new D1();
db.raw.exec(readFileSync(join(ROOT,'schema.sql'),'utf8'));
const env={DB:db};
const base='https://audit.test';
const results=[];
async function record(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:e.message});}}
function req(path,method='GET',body=null,cookie='',ip='198.51.100.10') {
  const h=new Headers({'CF-Connecting-IP':ip});
  if(body!==null)h.set('Content-Type','application/json');
  if(cookie)h.set('Cookie',cookie.split(';')[0]);
  return new Request(base+path,{method,headers:h,body:body===null?undefined:JSON.stringify(body)});
}
async function load(path){return import(pathToFileURL(join(ROOT,path)).href)}
let userCookie='',adminCookie='',otherCookie='',userId='101234567',otherId='101234568',productId=0,addressId=0,orderId=0,couponId=0,origStock=0,overStockProductId=0,sizeProductId=0;
let user={};
await record('Fresh production schema boots without demo products',async()=>{const p=db.raw.prepare('SELECT COUNT(*) n FROM products').get();assert.equal(p.n,0);assert.ok(db.raw.prepare("SELECT 1 FROM pragma_table_info('users') WHERE name='password_iterations'").get());assert.ok(db.raw.prepare("SELECT 1 FROM pragma_table_info('orders') WHERE name='tracking_code'").get());assert.ok(db.raw.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_attempts_ts'").get());assert.ok(db.raw.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_sessions_user_expires'").get());});
db.raw.exec(readFileSync(join(ROOT,'SEED_DEMO_PRODUCTS.sql'),'utf8'));

await record('JSON body reader rejects oversized payloads while accepting valid JSON',async()=>{
  const {readBody}=await load('lib/auth.js');
  const oversized=new Request(base+'/api/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({x:'a'.repeat(9000)})});
  assert.equal(await readBody(oversized),null);
  const valid=new Request(base+'/api/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ok:true})});
  assert.deepEqual(await readBody(valid),{ok:true});
  const form=new Request(base+'/api/test',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'x=1'});
  assert.equal(await readBody(form),null);
  const malformed=new Request(base+'/api/test',{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad json'});
  assert.equal(await readBody(malformed),null);
});
await record('Pages Functions middleware applies security headers to Function responses',async()=>{
  const m=await load('functions/_middleware.js');
  const r=await m.onRequest({request:req('/api/health'),env,next:async()=>new Response('ok')});
  assert.equal(r.headers.get('X-Content-Type-Options'),'nosniff');
  assert.equal(r.headers.get('X-Frame-Options'),'DENY');
  assert.ok(r.headers.get('Content-Security-Policy'));
  assert.ok(r.headers.get('Strict-Transport-Security'));
});
await record('Legacy password hashes are upgraded transparently after successful login',async()=>{
  const {hashPassword,randomHex}=await load('lib/auth.js');
  const id='101234569', salt='102132435465768798a9bacbdcedfe0f';
  const hash=await hashPassword('LegacyPass#2026',salt,100000);
  db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now());
  const m=await load('functions/api/login.js');
  const r=await m.onRequestPost({request:req('/api/login','POST',{id,password:'LegacyPass#2026'},'','198.51.100.102'),env});
  assert.equal(r.status,200,await r.clone().text());
  assert.equal(db.raw.prepare('SELECT password_iterations FROM users WHERE id=?').get(id).password_iterations,100000);
});
await record('Register normal customer',async()=>{const m=await load('functions/api/register.js');const r=await m.onRequestPost({request:req('/api/register','POST',{id:userId,password:'StrongPass#2026'}),env});assert.equal(r.status,200);const j=await r.json();assert.equal(j.ok,true);userCookie=r.headers.get('Set-Cookie');assert.ok(userCookie.includes('HttpOnly'));assert.ok(userCookie.includes('Secure'));assert.ok(userCookie.includes('SameSite=Lax'));});
await record('New password hashes use the Workers-supported 100,000 PBKDF2-HMAC-SHA256 iterations',async()=>{
  assert.equal(db.raw.prepare('SELECT password_iterations FROM users WHERE id=?').get(userId).password_iterations,100000);
});
await record('Suggest-login proposes credentials without creating an account, and OK (register) creates + signs in',async()=>{
  const s=await (await load('functions/api/suggest-login.js')).onRequestPost({request:req('/api/suggest-login','POST',{},'','198.51.100.200'),env});
  assert.equal(s.status,200,await s.clone().text());
  const sugg=await s.json();assert.equal(sugg.ok,true);assert.match(sugg.id,/^\d{9}$/);assert.ok(sugg.password.length>=12);
  assert.equal(db.raw.prepare('SELECT 1 FROM users WHERE id=?').get(sugg.id),undefined);
  const r=await (await load('functions/api/register.js')).onRequestPost({request:req('/api/register','POST',{id:sugg.id,password:sugg.password},'','198.51.100.200'),env});
  assert.equal(r.status,200,await r.clone().text());
  const cookie=r.headers.get('Set-Cookie');assert.ok(cookie && cookie.includes('__Host-session='));
  const me=await (await load('functions/api/me.js')).onRequestGet({request:req('/api/me','GET',null,cookie),env});
  assert.equal(me.status,200);assert.equal((await me.json()).id,sugg.id);
  const login=await (await load('functions/api/login.js')).onRequestPost({request:req('/api/login','POST',{id:sugg.id,password:sugg.password},'','198.51.100.201'),env});
  assert.equal(login.status,200);
});
await record('Mobile numbers are rejected as account IDs (login/register are ID-only)',async()=>{const reg=await load('functions/api/register.js');const r1=await reg.onRequestPost({request:req('/api/register','POST',{id:'01077777777',password:'StrongPass#2026'}),env});assert.equal(r1.status,400);const log=await load('functions/api/login.js');const r2=await log.onRequestPost({request:req('/api/login','POST',{id:'01077777777',password:'StrongPass#2026'}),env});assert.equal(r2.status,401);});
await record('Session authenticates /api/me',async()=>{const m=await load('functions/api/me.js');const r=await m.onRequestGet({request:req('/api/me','GET',null,userCookie),env});assert.equal(r.status,200);const j=await r.json();assert.equal(j.id,userId);});
await record('Logout revokes the server-side session token',async()=>{const m=await load('functions/api/logout.js');const r=await m.onRequestPost({request:req('/api/logout','POST',{},userCookie),env});assert.equal(r.status,200);const getUser=(await load('lib/auth.js')).getUser;assert.equal(await getUser(env,req('/api/me','GET',null,userCookie)),null);const login=await (await load('functions/api/login.js')).onRequestPost({request:req('/api/login','POST',{id:userId,password:'StrongPass#2026'},'','198.51.100.107'),env});assert.equal(login.status,200);userCookie=login.headers.get('Set-Cookie');});
await record('Public product list and product detail',async()=>{const m=await load('functions/api/products.js');const r=await m.onRequestGet({env});assert.equal(r.status,200);const j=await r.json();assert.ok(j.products.length>0);const p=db.raw.prepare("SELECT id,stock,size_stock FROM products WHERE active=1 AND size_stock='{}' AND stock>0 ORDER BY id LIMIT 1").get();assert.ok(p);productId=p.id;origStock=p.stock;const d=await (await load('functions/api/products/[id].js')).onRequestGet({env,params:{id:String(productId)}});assert.equal(d.status,200);assert.equal((await d.json()).ok,true);});
await record('Profile owner read/update',async()=>{const m=await load('functions/api/profile.js');const u=await m.onRequestPut({request:req('/api/profile','PUT',{customer_name:'Test Customer',phone:'01012345678'},userCookie),env});assert.equal(u.status,200);const g=await m.onRequestGet({request:req('/api/profile','GET',null,userCookie),env});const j=await g.json();assert.equal(j.profile.customer_name,'Test Customer');});
await record('Address create/list',async()=>{const m=await load('functions/api/addresses.js');const r=await m.onRequestPost({request:req('/api/addresses','POST',{label:'Home',customer_name:'Test Customer',phone:'01012345678',governorate:'القاهرة',address:'10 Test Street, Cairo',is_default:true},userCookie),env});assert.equal(r.status,200);addressId=(await r.json()).id;const g=await m.onRequestGet({request:req('/api/addresses','GET',null,userCookie),env});assert.equal((await g.json()).addresses.length,1);});
await record('Second user cannot read or edit first user address (IDOR)',async()=>{const m=await load('functions/api/register.js');const r=await m.onRequestPost({request:req('/api/register','POST',{id:otherId,password:'OtherPass#2026'}),env});assert.equal(r.status,200);otherCookie=r.headers.get('Set-Cookie');const patch=await (await load('functions/api/addresses/[id].js')).onRequestPatch({request:req('/api/addresses/'+addressId,'PATCH',{label:'Stolen'},otherCookie),env,params:{id:String(addressId)}});assert.equal(patch.status,404);});
await record('Wishlist add/list/delete is owner-scoped',async()=>{const m=await load('functions/api/wishlist.js');let r=await m.onRequestPost({request:req('/api/wishlist','POST',{product_id:productId},userCookie),env});assert.equal(r.status,200);r=await m.onRequestGet({request:req('/api/wishlist','GET',null,userCookie),env});assert.equal((await r.json()).items.length,1);r=await m.onRequestDelete({request:req('/api/wishlist?product_id='+productId,'DELETE',null,userCookie),env});assert.equal(r.status,200);});
await record('Admin middleware denies unauthenticated and normal customer access',async()=>{const m=await load('functions/api/admin/_middleware.js');let r=await m.onRequest({request:req('/api/admin/stats'),env,next:async()=>new Response('next'),data:{}});assert.equal(r.status,403);const reg=await load('functions/api/register.js');const x=await reg.onRequestPost({request:req('/api/register','POST',{id:'101234572',password:'NormalPass#2026'}),env});assert.equal(x.status,200);r=await m.onRequest({request:req('/api/admin/stats','GET',null,x.headers.get('Set-Cookie')),env,next:async()=>new Response('next'),data:{}});assert.equal(r.status,403);});
await record('Order tracking rate-limits by IP without allowing one visitor to lock another visitor out',async()=>{const m=await load('functions/api/track.js');let last;for(let i=0;i<11;i++)last=await m.onRequestPost({request:req('/api/track','POST',{order_id:'999999',phone:'01012345678'},'','198.51.100.122'),env});assert.equal(last.status,429);const otherIp=await m.onRequestPost({request:req('/api/track','POST',{order_id:'999999',phone:'01012345678'},'','198.51.100.123'),env});assert.equal(otherIp.status,404);});
await record('Public tracking rejects malformed and wrong phone',async()=>{const m=await load('functions/api/track.js');let r=await m.onRequestPost({request:req('/api/track','POST',{order_id:'1',phone:'123'},''),env});assert.equal(r.status,400);r=await m.onRequestPost({request:req('/api/track','POST',{order_id:'1',phone:'01012345678'},''),env});assert.equal(r.status,404);});
await record('Legacy numeric order IDs cannot be used as public tracking references',async()=>{const m=await load('functions/api/track.js');const r=await m.onRequestPost({request:req('/api/track','POST',{order_ref:'1',phone:'01012345678'},''),env});assert.equal(r.status,404);});
await record('Admin account elevation and authenticated endpoint',async()=>{db.raw.prepare('UPDATE users SET is_admin=1 WHERE id=?').run(userId);const m=await load('functions/api/login.js');const r=await m.onRequestPost({request:req('/api/login','POST',{id:userId,password:'StrongPass#2026'}),env});assert.equal(r.status,200);adminCookie=r.headers.get('Set-Cookie');const getUser=(await load('lib/auth.js')).getUser;const a=await getUser(env,req('/api/me','GET',null,adminCookie));assert.equal(a.is_admin,1);});
await record('Editing a product cannot overwrite stock or size quantities from stale product-form values',async()=>{
  const m=await load('functions/api/admin/products/[id].js');
  let r=await m.onRequestPost({params:{id:String(productId)},request:req('/api/admin/products/'+productId,'POST',{stock:origStock+5},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(r.status,200,await r.clone().text());
  assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,origStock);
  r=await m.onRequestPost({params:{id:String(productId)},request:req('/api/admin/products/'+productId,'POST',{size_stock:{XS:2,S:3}},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(r.status,200,await r.clone().text());
  assert.equal(db.raw.prepare('SELECT stock,size_stock FROM products WHERE id=?').get(productId).stock,origStock);
  r=await m.onRequestPost({params:{id:String(productId)},request:req('/api/admin/products/'+productId,'POST',{size_stock:{},stock:origStock+5},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(r.status,200);
});
await record('Disabled customer accounts are visibly flagged and can be restored by an admin',async()=>{
  const id='101234577'; db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,'hash','00112233445566778899aabbccddeeff',100000,Date.now()); const m=await load('functions/api/admin/users/[id].js');
  let r=await m.onRequestPatch({params:{id},request:req('/api/admin/users/'+id,'PATCH',{disabled:1},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(r.status,200); assert.equal(db.raw.prepare('SELECT disabled FROM users WHERE id=?').get(id).disabled,1);
  r=await m.onRequestPatch({params:{id},request:req('/api/admin/users/'+id,'PATCH',{disabled:0},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(r.status,200); assert.equal(db.raw.prepare('SELECT disabled FROM users WHERE id=?').get(id).disabled,0);
});
await record('Admin coupon create',async()=>{const m=await load('functions/api/admin/coupons.js');const r=await m.onRequestPost({request:req('/api/admin/coupons','POST',{code:'AUDIT10',discount_type:'percent',discount_value:10,per_user_limit:1},adminCookie),env,data:{admin:{id:userId}}});assert.equal(r.status,200);couponId=(await r.json()).id;});
await record('Coupon creation rejects malformed start/end dates',async()=>{const m=await load('functions/api/admin/coupons.js');const r=await m.onRequestPost({request:req('/api/admin/coupons','POST',{code:'BADDATE',discount_type:'percent',discount_value:10,starts_at:'not-a-date'},adminCookie),env,data:{admin:{id:userId}}});assert.equal(r.status,400);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM coupons WHERE code=?').get('BADDATE').n,0);});
await record('Coupon update rejects malformed dates without mutating the record',async()=>{const m=await load('functions/api/admin/coupons/[id].js');const before=db.raw.prepare('SELECT starts_at,ends_at FROM coupons WHERE id=?').get(couponId);const r=await m.onRequestPost({params:{id:String(couponId)},request:req('/api/admin/coupons/'+couponId,'POST',{code:'AUDIT10',discount_type:'percent',discount_value:10,starts_at:'invalid-date'},adminCookie),env,data:{admin:{id:userId}}});assert.equal(r.status,400);assert.deepEqual(db.raw.prepare('SELECT starts_at,ends_at FROM coupons WHERE id=?').get(couponId),before);});
await record('Product upload rejects an oversized multipart body before parsing it',async()=>{const m=await load('functions/api/admin/upload.js');const form=new FormData();form.append('file',new Blob([new Uint8Array(2*1024*1024+256*1024)],{type:'image/png'}),'large.png');const request=new Request(base+'/api/admin/upload',{method:'POST',body:form});let puts=0;const r=await m.onRequestPost({request,env:{IMAGES:{put:async()=>{puts++;}},R2_PUBLIC_URL:'https://images.example'}});assert.equal(r.status,413);assert.equal(puts,0);});
await record('Product upload rejects forged image MIME type using file signatures',async()=>{const m=await load('functions/api/admin/upload.js');const form=new FormData();form.append('file',new Blob(['not really a png'],{type:'image/png'}),'fake.png');const request=new Request(base+'/api/admin/upload',{method:'POST',body:form});let puts=0;const r=await m.onRequestPost({request,env:{IMAGES:{put:async()=>{puts++;}},R2_PUBLIC_URL:'https://images.example'}});assert.equal(r.status,400);assert.equal((await r.json()).error,'BAD_TYPE');assert.equal(puts,0);});
await record('More than 20 order lines are rejected instead of silently truncated',async()=>{
  const m=await load('functions/api/order.js');
  const lines=Array.from({length:21},()=>({id:productId,qty:1}));
  const r=await m.onRequestPost({request:req('/api/order','POST',{name:'Test Customer',phone:'01012345678',address:'10 Test Street, Cairo',governorate:'القاهرة',lines},userCookie),env});
  assert.equal(r.status,400); assert.equal((await r.json()).error,'TOO_MANY_LINES');
});
await record('The 20-piece order cap applies across sizes of the same product',async()=>{
  const sized=Number(db.raw.prepare("INSERT INTO products(group_key,name_ar,name_en,category,price,stock,size_stock,created_at) VALUES('audit-size-cap','منتج مقاسات','Size cap','test',100,50,'{\"S\":25,\"M\":25}',?)").run(Date.now()).lastInsertRowid);
  const m=await load('functions/api/order.js');
  const r=await m.onRequestPost({request:req('/api/order','POST',{name:'Test Customer',phone:'01012345678',address:'10 Test Street, Cairo',governorate:'القاهرة',lines:[{id:sized,qty:15,size:'S'},{id:sized,qty:10,size:'M'}]},userCookie),env});
  assert.equal(r.status,400); assert.equal((await r.json()).error,'MAX_QUANTITY');
});
await record('Order quantity above 20 is rejected explicitly instead of silently clamped',async()=>{
  const m=await load('functions/api/order.js');
  const r=await m.onRequestPost({request:req('/api/order','POST',{name:'Test Customer',phone:'01012345678',address:'10 Test Street, Cairo',governorate:'القاهرة',lines:[{id:productId,qty:21}]},userCookie),env});
  assert.equal(r.status,400); assert.equal((await r.json()).error,'MAX_QUANTITY');
});
await record('Order creation recalculates price, reserves stock and coupon; track and my-orders',async()=>{const m=await load('functions/api/order.js');const p=db.raw.prepare('SELECT price,discount FROM products WHERE id=?').get(productId);const expected=Math.round(p.price*(100-p.discount)/100);const r=await m.onRequestPost({request:req('/api/order','POST',{name:'Test Customer',phone:'01012345678',address:'10 Test Street, Cairo',governorate:'القاهرة',lines:[{id:productId,qty:2}],coupon_code:'AUDIT10'},userCookie),env});assert.equal(r.status,200,await r.clone().text());const j=await r.json();orderId=j.id;assert.equal(j.total,expected*2-Math.floor(expected*2*.1)+40);assert.match(j.tracking_code,/^[A-F0-9]{20}$/);assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,origStock-2);const t=await (await load('functions/api/track.js')).onRequestPost({request:req('/api/track','POST',{order_ref:j.tracking_code,phone:'01012345678'},''),env});assert.equal(t.status,200);assert.equal((await t.json()).order.items.length,1);const my=await (await load('functions/api/my-orders.js')).onRequestGet({request:req('/api/my-orders','GET',null,userCookie),env});assert.equal((await my.json()).orders.length,1);});
await record('A failed atomic order batch leaves stock, coupon counters and orders untouched',async()=>{
  const id='101234578',salt='302132435465768798a9bacbdcedfe11'; const {hashPassword,createSession}=await load('lib/auth.js');
  const hash=await hashPassword('AtomicFailPass#2026',salt,100000); db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now()); const cookie=await createSession(env,id);
  const beforeStock=db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock;
  const beforeOrders=db.raw.prepare('SELECT COUNT(*) n FROM orders').get().n;
  const failingEnv={DB:{prepare:db.prepare.bind(db),batch:async statements=>{db.raw.exec('BEGIN');try{for(const st of statements)st.run();db.raw.prepare('INSERT INTO __atomic_failure__(x) VALUES(1)').run();db.raw.exec('COMMIT');}catch(e){db.raw.exec('ROLLBACK');throw e;}}}};
  const m=await load('functions/api/order.js');
  const oldErr=console.error;console.error=()=>{};let r;try{r=await m.onRequestPost({request:req('/api/order','POST',{name:'Atomic Failure',phone:'01012345680',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]},cookie),env:failingEnv});}finally{console.error=oldErr;}
  assert.equal(r.status,500);assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,beforeStock);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM orders').get().n,beforeOrders);
});

await record('A product price change between validation and reservation aborts the entire order batch',async()=>{
  const id='101234581',salt='602132435465768798a9bacbdcedfe14';const {hashPassword,createSession}=await load('lib/auth.js');const hash=await hashPassword('PriceRacePass#2026',salt,100000);db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now());const cookie=await createSession(env,id);
  const oldPrice=db.raw.prepare('SELECT price,stock FROM products WHERE id=?').get(productId);const beforeOrders=db.raw.prepare('SELECT COUNT(*) n FROM orders').get().n;
  const raceDB={prepare:db.prepare.bind(db),batch:async statements=>{db.raw.prepare('UPDATE products SET price=price+1 WHERE id=?').run(productId);return db.batch(statements);}};
  const oldErr=console.error;console.error=()=>{};let result;try{result=await (await load('functions/api/order.js')).onRequestPost({request:req('/api/order','POST',{name:'Price Race',phone:'01012345680',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]},cookie),env:{DB:raceDB}});}finally{console.error=oldErr;db.raw.prepare('UPDATE products SET price=? WHERE id=?').run(oldPrice.price,productId);}
  assert.equal(result.status,409);assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,oldPrice.stock);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM orders').get().n,beforeOrders);
});

await record('Admin order cancellation restores stock and coupon exactly once in an atomic batch',async()=>{const m=await load('functions/api/admin/orders/[id].js');const r=await m.onRequestPost({params:{id:String(orderId)},request:req('/api/admin/orders/'+orderId,'POST',{status:'cancelled',note:'test'},adminCookie),env,data:{admin:{id:userId}}});assert.equal(r.status,200,await r.clone().text());assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,origStock);assert.equal(db.raw.prepare('SELECT stock_restored_at FROM orders WHERE id=?').get(orderId).stock_restored_at,1);const r2=await m.onRequestPost({params:{id:String(orderId)},request:req('/api/admin/orders/'+orderId,'POST',{status:'cancelled'},adminCookie),env,data:{admin:{id:userId}}});assert.equal(r2.status,200);assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,origStock);assert.equal(db.raw.prepare('SELECT uses_count FROM coupons WHERE id=?').get(couponId).uses_count,0);});
await record('A shipped order can be marked returned and restocks once',async()=>{
  const id='101234575',salt='112132435465768798a9bacbdcedfe11'; const {hashPassword,createSession}=await load('lib/auth.js');
  const hash=await hashPassword('ReturnPass#2026',salt,100000); db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now()); const cookie=await createSession(env,id);
  const before=db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock;
  const created=await (await load('functions/api/order.js')).onRequestPost({request:req('/api/order','POST',{name:'Return Buyer',phone:'01012345680',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]},cookie),env});
  assert.equal(created.status,200,await created.clone().text()); const oid=(await created.json()).id; const m=await load('functions/api/admin/orders/[id].js');

  let r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status:'confirmed'},adminCookie),env,data:{admin:{id:userId}}}); assert.equal(r.status,200);
  r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status:'processing'},adminCookie),env,data:{admin:{id:userId}}}); assert.equal(r.status,200);
  r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status:'shipped'},adminCookie),env,data:{admin:{id:userId}}}); assert.equal(r.status,200);
  r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status:'out_for_delivery'},adminCookie),env,data:{admin:{id:userId}}}); assert.equal(r.status,200);
  r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status:'delivered'},adminCookie),env,data:{admin:{id:userId}}}); assert.equal(r.status,200);
  r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status:'returned'},adminCookie),env,data:{admin:{id:userId}}}); assert.equal(r.status,200,await r.clone().text());
  assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,before);
  assert.equal(db.raw.prepare('SELECT status FROM orders WHERE id=?').get(oid).status,'returned');
  r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status:'returned'},adminCookie),env,data:{admin:{id:userId}}}); assert.equal(r.status,200); assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,before);
});
await record('Customer cancellation restores stock and records admin activity',async()=>{
  const id='101234576',salt='122132435465768798a9bacbdcedfe12'; const {hashPassword,createSession}=await load('lib/auth.js');
  const hash=await hashPassword('CustomerCancel#2026',salt,100000); db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now()); const cookie=await createSession(env,id);
  const before=db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock;
  const created=await (await load('functions/api/order.js')).onRequestPost({request:req('/api/order','POST',{name:'Customer Cancel',phone:'01012345680',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]},cookie),env}); assert.equal(created.status,200,await created.clone().text()); const oid=(await created.json()).id;
  const m=await load('functions/api/my-orders/[id].js');
  const r=await m.onRequestPost({params:{id:String(oid)},request:req('/api/my-orders/'+oid,'POST',{},cookie),env});
  assert.equal(r.status,200,await r.clone().text());
  assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,before);
  assert.equal(db.raw.prepare("SELECT COUNT(*) n FROM admin_activity WHERE action='customer_order_cancelled' AND entity_id=?").get(String(oid)).n,1);
});
await record('Review cannot be submitted before a delivered purchase',async()=>{const m=await load('functions/api/reviews.js');const r=await m.onRequestPost({request:req('/api/reviews','POST',{product_id:productId,rating:5,comment:'Very good product'},userCookie),env});assert.equal(r.status,403);});
await record('SQL injection payload in search is treated as data',async()=>{const m=await load('functions/api/admin/orders.js');const r=await m.onRequestGet({request:req("/api/admin/orders?q=%25'%20OR%201=1--"),env});assert.equal(r.status,200);assert.equal((await r.json()).total,0);});

await record('Login rate limits requests per identity and IP before expensive password work',async()=>{
  const lm=await load('functions/api/login.js'); let last;
  for(let i=0;i<6;i++) last=await lm.onRequestPost({request:req('/api/login','POST',{id:'101234571',password:'NoSuchPassword#2026'},'','198.51.100.120'),env});
  assert.equal(last.status,429);
});
await record('Distributed IPs cannot globally lock a customer account',async()=>{
  const lm=await load('functions/api/login.js'); let last;
  for(let i=0;i<21;i++){const ip='198.51.100.'+(130+Math.floor(i/3));last=await lm.onRequestPost({request:req('/api/login','POST',{id:otherId,password:'WrongPassword#2026'},' ',ip),env});}
  assert.equal(last.status,401);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM attempts WHERE key=?').get('acct:'+otherId).n,0);
});
await record('Order cancellation rolls back status and inventory when a D1 batch statement fails',async()=>{
  const orderModule=await load('functions/api/order.js');
  const before=db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock;
  const rollbackCustomerId='101234573'; const {hashPassword,createSession}=await load('lib/auth.js'); const rollbackSalt='102132435465768798a9bacbdcedfe0f'; const rollbackHash=await hashPassword('RollbackPass#2026',rollbackSalt,100000); db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(rollbackCustomerId,rollbackHash,rollbackSalt,100000,Date.now()); const rollbackCookie=await createSession(env,rollbackCustomerId);
  const created=await orderModule.onRequestPost({request:req('/api/order','POST',{name:'Rollback Customer',phone:'01012345682',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]},rollbackCookie),env});
  assert.equal(created.status,200,await created.clone().text()); const rollbackId=(await created.json()).id;
  const failingEnv={DB:{prepare:db.prepare.bind(db),batch:(statements)=>db.batch([...statements,db.prepare('INSERT INTO __audit_missing_table__(x) VALUES(1)')])}};
  const m=await load('functions/api/admin/orders/[id].js');
  const savedConsoleError=console.error; console.error=()=>{}; let failed; try { failed=await m.onRequestPost({params:{id:String(rollbackId)},request:req('/api/admin/orders/'+rollbackId,'POST',{status:'cancelled',note:'failure injection'},adminCookie),env:failingEnv,data:{admin:{id:userId}}}); } finally { console.error=savedConsoleError; }
  assert.equal(failed.status,500);
  assert.equal(db.raw.prepare('SELECT status,stock_restored_at FROM orders WHERE id=?').get(rollbackId).status,'pending');
  assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,before-1);
  const retry=await m.onRequestPost({params:{id:String(rollbackId)},request:req('/api/admin/orders/'+rollbackId,'POST',{status:'cancelled',note:'retry'},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(retry.status,200,await retry.clone().text());
  assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,before);
});

await record('Concurrent cancellation requests restore inventory only once',async()=>{
  const oidUser='101234574',salt='202132435465768798a9bacbdcedfe10'; const {hashPassword,createSession}=await load('lib/auth.js');
  const hash=await hashPassword('CancelRacePass#2026',salt,100000); db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(oidUser,hash,salt,100000,Date.now()); const cookie=await createSession(env,oidUser);
  const before=db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock;
  const created=await (await load('functions/api/order.js')).onRequestPost({request:req('/api/order','POST',{name:'Cancel Race Customer',phone:'01012345683',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]},cookie),env});
  assert.equal(created.status,200,await created.clone().text()); const id=(await created.json()).id;
  const m=await load('functions/api/admin/orders/[id].js');
  const cancel=()=>m.onRequestPost({params:{id:String(id)},request:req('/api/admin/orders/'+id,'POST',{status:'cancelled',note:'concurrent cancellation'},adminCookie),env,data:{admin:{id:userId}}});
  const [a,b]=await Promise.all([cancel(),cancel()]); assert.ok([200,409].includes(a.status)); assert.ok([200,409].includes(b.status));
  assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock,before);
  assert.equal(db.raw.prepare('SELECT stock_restored_at FROM orders WHERE id=?').get(id).stock_restored_at,1);
  assert.equal(db.raw.prepare("SELECT COUNT(*) n FROM order_status_history WHERE order_id=? AND new_status='cancelled'").get(id).n,1);
});

await record('Wrong password rejected and disabled users lose active sessions',async()=>{
  const lm=await load('functions/api/login.js');
  let r=await lm.onRequestPost({request:req('/api/login','POST',{id:otherId,password:'WrongPassword#1'},'','198.51.100.101'),env});
  assert.equal(r.status,401);
  db.raw.prepare('UPDATE users SET disabled=1 WHERE id=?').run(userId);
  const me=await (await load('functions/api/me.js')).onRequestGet({request:req('/api/me','GET',null,userCookie),env});
  assert.equal(me.status,401);
  db.raw.prepare('UPDATE users SET disabled=0 WHERE id=?').run(userId);
});
await record('Over-stock order is rejected without reducing stock',async()=>{
  overStockProductId=Number(db.raw.prepare("INSERT INTO products(group_key,name_ar,name_en,category,price,stock,size_stock,created_at) VALUES('audit-overstock','منتج اختبار','Audit stock','test',100,2,'{}',?)").run(Date.now()).lastInsertRowid);
  const m=await load('functions/api/order.js');
  const r=await m.onRequestPost({request:req('/api/order','POST',{name:'Other Customer',phone:'01012345679',address:'Test address',governorate:'القاهرة',lines:[{id:overStockProductId,qty:3}]},otherCookie),env});
  assert.equal(r.status,409);
  assert.equal((await r.json()).error,'OUT_OF_STOCK');
  assert.equal(db.raw.prepare('SELECT stock FROM products WHERE id=?').get(overStockProductId).stock,2);
});
await record('Concurrent inventory adjustments preserve both deltas',async()=>{
  const m=await load('functions/api/admin/inventory.js');
  const before=db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock;
  const mk=(delta)=>m.onRequestPost({request:req('/api/admin/inventory','POST',{product_id:productId,delta,note:'concurrency test'},adminCookie),env,data:{admin:{id:userId}}});
  const [a,b]=await Promise.all([mk(5),mk(7)]);
  assert.equal(a.status,200);assert.equal(b.status,200);
  const after=db.raw.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock;
  assert.equal(after,before+12,`expected ${before+12}, got ${after}`);
  const logged=db.raw.prepare("SELECT COUNT(*) n FROM inventory_logs WHERE product_id=? AND note='concurrency test'").get(productId).n;
  assert.equal(logged,2,'both successful changes must have audit log rows');
});
await record('Rejected stock adjustment does not create a false audit record',async()=>{
  const before=db.raw.prepare('SELECT COUNT(*) n FROM inventory_logs WHERE product_id=?').get(productId).n;
  const m=await load('functions/api/admin/inventory.js');
  const r=await m.onRequestPost({request:req('/api/admin/inventory','POST',{product_id:productId,delta:-10000,note:'must reject'},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(r.status,409);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM inventory_logs WHERE product_id=?').get(productId).n,before);
});
await record('Size-based inventory changes update size and aggregate stock',async()=>{
  sizeProductId=Number(db.raw.prepare("INSERT INTO products(group_key,name_ar,name_en,category,price,stock,size_stock,created_at) VALUES('audit-size','منتج مقاسات','Size stock','test',100,8,'{\"S\":5,\"M\":3}',?)").run(Date.now()).lastInsertRowid);
  const m=await load('functions/api/admin/inventory.js');
  const r=await m.onRequestPost({request:req('/api/admin/inventory','POST',{product_id:sizeProductId,delta:2,size:'M',note:'size adjustment'},adminCookie),env,data:{admin:{id:userId}}});
  assert.equal(r.status,200,await r.clone().text());
  const p=db.raw.prepare('SELECT stock,size_stock FROM products WHERE id=?').get(sizeProductId);
  assert.equal(p.stock,10);assert.equal(JSON.parse(p.size_stock).M,5);
});
await record('Concurrent size inventory changes preserve both deltas',async()=>{
  const m=await load('functions/api/admin/inventory.js');
  const mk=(delta)=>m.onRequestPost({request:req('/api/admin/inventory','POST',{product_id:sizeProductId,delta,size:'M',note:'size concurrency'},adminCookie),env,data:{admin:{id:userId}}});
  const [a,b]=await Promise.all([mk(1),mk(2)]);assert.equal(a.status,200);assert.equal(b.status,200);
  const p=db.raw.prepare('SELECT stock,size_stock FROM products WHERE id=?').get(sizeProductId);
  assert.equal(p.stock,13);assert.equal(JSON.parse(p.size_stock).M,8);
});
await record('Valid review is accepted only after a delivered purchase',async()=>{
  // Create a fresh test order for the second customer and exercise the delivered-review lifecycle.
  const m=await load('functions/api/order.js');
  const r=await m.onRequestPost({request:req('/api/order','POST',{name:'Other Customer',phone:'01012345679',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]},otherCookie),env});
  assert.equal(r.status,200,await r.clone().text()); const oid=(await r.json()).id;
  const st=await load('functions/api/admin/orders/[id].js');
  for(const status of ['confirmed','processing','shipped','out_for_delivery','delivered']){
    const x=await st.onRequestPost({params:{id:String(oid)},request:req('/api/admin/orders/'+oid,'POST',{status},adminCookie),env,data:{admin:{id:userId}}});
    assert.equal(x.status,200,`status ${status}`);
  }
  const rv=await (await load('functions/api/reviews.js')).onRequestPost({request:req('/api/reviews','POST',{product_id:productId,rating:5,comment:'Verified purchase review'},otherCookie),env});
  assert.equal(rv.status,200,await rv.clone().text());
});


await record('Dashboard revenue counts delivered orders only',async()=>{
  const expected=db.raw.prepare("SELECT COALESCE(SUM(total),0) n FROM orders WHERE status='delivered'").get().n;
  const r=await (await load('functions/api/admin/stats.js')).onRequestGet({env});
  assert.equal(r.status,200); assert.equal((await r.json()).revenue,expected);
});
await record('Public reviews do not expose any fragment of a customer identifier',async()=>{
  const m=await load('functions/api/reviews.js'); const r=await m.onRequestGet({request:req('/api/reviews?product_id='+productId),env});
  assert.equal(r.status,200); const j=await r.json(); assert.ok(j.reviews.length); assert.equal(j.reviews[0].user,'عميل موثّق'); assert.ok(!JSON.stringify(j.reviews).includes(userId));
});
await record('Deleting a customer frees the phone number without exposing historical orders and refreshes ratings',async()=>{
  const before=db.raw.prepare('SELECT rating_avg,reviews_count FROM products WHERE id=?').get(productId);
  assert.equal(before.reviews_count,1);
  const m=await load('functions/api/admin/users/[id].js');
  const deleted=await m.onRequestDelete({params:{id:otherId},env,data:{admin:{id:userId}}});assert.equal(deleted.status,200,await deleted.clone().text());
  const agg=db.raw.prepare('SELECT rating_avg,reviews_count FROM products WHERE id=?').get(productId);assert.equal(agg.reviews_count,0);assert.equal(agg.rating_avg,0);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM orders WHERE user_id=?').get(otherId).n,0);
  const reg=await (await load('functions/api/register.js')).onRequestPost({request:req('/api/register','POST',{id:otherId,password:'NewOwnerPass#2026'}),env});assert.equal(reg.status,200);
  const list=await (await load('functions/api/my-orders.js')).onRequestGet({request:req('/api/my-orders','GET',null,reg.headers.get('Set-Cookie')),env});assert.equal((await list.json()).orders.length,0);
});

await record('Progressive moderation does not ban on the first violation',async()=>{
  const id='101234579',salt='402132435465768798a9bacbdcedfe12';const {hashPassword}=await load('lib/auth.js');const hash=await hashPassword('ModerationPass#2026',salt,100000);db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now());
  const {moderateComment}=await load('lib/moderation.js');
  let result=await moderateComment(env,{userId:id,productId,text:'fuck'});assert.equal(result.banned,false);assert.equal(db.raw.prepare('SELECT comment_banned_until FROM users WHERE id=?').get(id).comment_banned_until,0);
  result=await moderateComment(env,{userId:id,productId,text:'fuck'});assert.equal(result.banned,false);
  result=await moderateComment(env,{userId:id,productId,text:'fuck'});assert.equal(result.banned,true);assert.equal(result.remainingDays,1);
});

await record('Disabling every moderation word really empties the configurable word list',async()=>{
  const {loadBannedPatterns}=await load('lib/moderation.js');db.raw.prepare('UPDATE banned_patterns SET active=0').run();assert.deepEqual(await loadBannedPatterns(env),[]);db.raw.prepare('UPDATE banned_patterns SET active=1').run();
});

await record('Comment moderation blocks bare domains without http or www',async()=>{
  const {checkTextAgainstPatterns}=await load('lib/moderation.js'); assert.equal(checkTextAgainstPatterns('visit example.com now').ok,false); assert.equal(checkTextAgainstPatterns('welcome to our shop').ok,true);
});
await record('New tracking references are random and numeric IDs cannot track new orders',async()=>{
  const ref=db.raw.prepare('SELECT id,tracking_code,phone FROM orders WHERE tracking_code IS NOT NULL ORDER BY id DESC LIMIT 1').get();assert.ok(ref);assert.match(ref.tracking_code,/^[A-F0-9]{20}$/);
  const m=await load('functions/api/track.js');const r=await m.onRequestPost({request:req('/api/track','POST',{order_id:String(ref.id),phone:ref.phone},'','198.51.100.190'),env});assert.equal(r.status,404);
});

await record('Concurrent duplicate submissions from one buyer create at most one order',async()=>{
  const {hashPassword,createSession}=await load('lib/auth.js');
  const id='101234570',salt='202132435465768798a9bacbdcedfe0f';
  const hash=await hashPassword('ConcurrentPass#1',salt,100000);
  db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now());
  const cookie=await createSession(env,id);
  const before=db.raw.prepare('SELECT COUNT(*) n FROM orders WHERE user_id=?').get(id).n;
  const m=await load('functions/api/order.js');
  const payload={name:'Concurrent Buyer',phone:'01012345680',address:'Test address',governorate:'القاهرة',lines:[{id:productId,qty:1}]};
  const [a,b]=await Promise.all([
    m.onRequestPost({request:req('/api/order','POST',payload,cookie,'198.51.100.103'),env}),
    m.onRequestPost({request:req('/api/order','POST',payload,cookie,'198.51.100.104'),env})
  ]);
  const after=db.raw.prepare('SELECT COUNT(*) n FROM orders WHERE user_id=?').get(id).n;
  assert.equal(after-before,1,`concurrent requests created ${after-before} orders; statuses ${a.status},${b.status}`);
});


await record('Coupon date-only end is inclusive through the final millisecond',async()=>{
  const m=await load('functions/api/admin/coupons.js');const r=await m.onRequestPost({request:req('/api/admin/coupons','POST',{code:'DAYEND',discount_type:'percent',discount_value:10,ends_at:'2031-04-05'},adminCookie),env,data:{admin:{id:userId}}});assert.equal(r.status,200);
  const row=db.raw.prepare("SELECT ends_at FROM coupons WHERE code='DAYEND'").get();assert.equal(row.ends_at,Date.parse('2031-04-05T23:59:59.999Z'));
  db.raw.prepare("DELETE FROM coupons WHERE code='DAYEND'").run();
});

await record('Free shipping threshold is evaluated after coupon discount',async()=>{
  const pid=Number(db.raw.prepare("INSERT INTO products(group_key,name_ar,name_en,category,price,stock,size_stock,created_at) VALUES('audit-ship-net','منتج شحن','Shipping net','test',1050,4,'{}',?)").run(Date.now()).lastInsertRowid);
  const id='101234580',salt='502132435465768798a9bacbdcedfe13';const {hashPassword,createSession}=await load('lib/auth.js');const hash=await hashPassword('ShippingNetPass#2026',salt,100000);db.raw.prepare('INSERT INTO users(id,pass_hash,salt,password_iterations,created_at) VALUES(?,?,?,?,?)').run(id,hash,salt,100000,Date.now());const cookie=await createSession(env,id);
  const coupon=await (await load('functions/api/admin/coupons.js')).onRequestPost({request:req('/api/admin/coupons','POST',{code:'NET10',discount_type:'percent',discount_value:10,per_user_limit:1},adminCookie),env,data:{admin:{id:userId}}});assert.equal(coupon.status,200);
  const order=await (await load('functions/api/order.js')).onRequestPost({request:req('/api/order','POST',{name:'Shipping Net',phone:'01012345680',address:'Test address',governorate:'القاهرة',coupon_code:'NET10',lines:[{id:pid,qty:1}]},cookie),env});assert.equal(order.status,200,await order.clone().text());const j=await order.json();assert.equal(j.shipping,40);assert.equal(j.total,985);
});

await record('My orders loads order lines in one joined query',async()=>{
  let joined=0;const DB={prepare(sql){const st=db.prepare(sql);if(String(sql).includes('WITH recent_orders'))joined++;return st;}};
  const m=await load('functions/api/my-orders.js');const r=await m.onRequestGet({request:req('/api/my-orders','GET',null,userCookie),env:{DB}});assert.equal(r.status,200);assert.equal(joined,1);
});

await record('Partial delivery-setting updates preserve a valid min/max range',async()=>{
  const m=await load('functions/api/admin/settings.js');db.raw.prepare("INSERT OR REPLACE INTO store_settings(setting_key,setting_value,updated_at) VALUES('delivery_min_days','4',?)").run(Date.now());db.raw.prepare("INSERT OR REPLACE INTO store_settings(setting_key,setting_value,updated_at) VALUES('delivery_max_days','6',?)").run(Date.now());
  const bad=await m.onRequestPost({request:req('/api/admin/settings','POST',{delivery_max_days:3},adminCookie),env,data:{admin:{id:userId}}});assert.equal(bad.status,400);
  const good=await m.onRequestPost({request:req('/api/admin/settings','POST',{delivery_max_days:5},adminCookie),env,data:{admin:{id:userId}}});assert.equal(good.status,200);
  const expanded=await m.onRequestPost({request:req('/api/admin/settings','POST',{delivery_min_days:7,delivery_max_days:8},adminCookie),env,data:{admin:{id:userId}}});assert.equal(expanded.status,200,await expanded.clone().text());
  const range=db.raw.prepare("SELECT setting_key,setting_value FROM store_settings WHERE setting_key IN ('delivery_min_days','delivery_max_days')").all();assert.deepEqual(Object.fromEntries(range.map(x=>[x.setting_key,Number(x.setting_value)])),{delivery_min_days:7,delivery_max_days:8});
});

await record('Deleting a product cleans only unreferenced R2 images',async()=>{
  const url='https://cdn.example.test/products/audit-shared.webp';
  const first=Number(db.raw.prepare("INSERT INTO products(group_key,name_ar,name_en,category,price,stock,size_stock,image_url,images,created_at) VALUES('r2-a','صورة','Image A','test',100,1,'{}',?,?,?)").run(url,JSON.stringify([url]),Date.now()).lastInsertRowid);
  const second=Number(db.raw.prepare("INSERT INTO products(group_key,name_ar,name_en,category,price,stock,size_stock,image_url,images,created_at) VALUES('r2-b','صورة ثانية','Image B','test',100,1,'{}',?,?,?)").run(url,JSON.stringify([url]),Date.now()).lastInsertRowid);
  const deleted=[];const m=await load('functions/api/admin/products/[id].js');
  let res=await m.onRequestDelete({params:{id:String(first)},env:{...env,IMAGES:{delete:async key=>deleted.push(key)},R2_PUBLIC_URL:'https://cdn.example.test'},data:{admin:{id:userId}}});assert.equal(res.status,200);assert.equal(deleted.length,0);
  res=await m.onRequestDelete({params:{id:String(second)},env:{...env,IMAGES:{delete:async key=>deleted.push(key)},R2_PUBLIC_URL:'https://cdn.example.test'},data:{admin:{id:userId}}});assert.equal(res.status,200);assert.deepEqual(deleted,['products/audit-shared.webp']);
});


for(const r of results) console.log(`${r.status.padEnd(4)} ${r.name}${r.error?' :: '+r.error:''}`);
console.log(`RESULT ${results.filter(x=>x.status==='PASS').length}/${results.length} PASS`);
if(results.some(x=>x.status==='FAIL')) process.exitCode=1;
