'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,randomUUID,createHash}=require('node:crypto')
const {schedule,validG,units,fmt,scan,reconcile,digest}=require('./engine.cjs')
const hash=x=>createHash('sha256').update(x).digest('hex')
const token=()=>randomBytes(32).toString('hex')
function check(ok,status=400){if(!ok)throw new Error(String(status))}
function start(file,origin,read=scan){
const db=new DatabaseSync(file)
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,org TEXT,role TEXT);
CREATE TABLE IF NOT EXISTS auth(key TEXT PRIMARY KEY,email TEXT,kind TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY,org TEXT,author TEXT,payload TEXT,approval TEXT);
CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,plan TEXT,body TEXT);
CREATE TABLE IF NOT EXISTS used(op TEXT PRIMARY KEY,plan TEXT);
CREATE TABLE IF NOT EXISTS log(org TEXT,actor TEXT,action TEXT,ref TEXT,at INTEGER);`)
const run=(sql,...v)=>db.prepare(sql).run(...v),get=(sql,...v)=>db.prepare(sql).get(...v),all=(sql,...v)=>db.prepare(sql).all(...v)
function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
function issue(email,org,role){
check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&org?.trim()&&['owner','distributor','reviewer'].includes(role))
const code=token()
transaction(()=>{
run('INSERT OR REPLACE INTO users VALUES(?,?,?)',email,org,role)
run('DELETE FROM auth WHERE email=? OR expires<=?',email,Date.now())
run('INSERT INTO auth VALUES(?,?,?,?)',hash(code),email,'login',Date.now()+600000)
})
return code
}
const secure=origin.startsWith('https://')?'; Secure':''
const server=http.createServer(async(req,res)=>{
res.setHeader('Cache-Control','no-store')
res.setHeader('X-Content-Type-Options','nosniff')
res.setHeader('Referrer-Policy','no-referrer')
res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
const send=(s,x)=>{res.writeHead(s,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(x))}
try{
const url=req.url
if(req.method==='GET'&&['/','/app.js','/locales.json','/demo'].includes(url)){
const [file,mime]={'/':['index.html','text/html'],'/demo':['Antipaying-Campaigns.html','text/html'],'/app.js':['app.js','text/javascript'],'/locales.json':['locales.json','application/json']}[url]
if(url==='/demo')res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src https://horizon-testnet.stellar.org; frame-ancestors 'none'")
res.setHeader('Content-Type',mime+'; charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,file)))
}
check(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json',403)
let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;check(raw.length<=110000,413)}
let b;try{b=JSON.parse(raw)}catch{check(false)}
check(b&&typeof b==='object')
const sid=hash((req.headers.cookie||'').match(/(?:^|; )ap=([a-f0-9]{64})/)?.[1]||'')
const cookie=(v,sec)=>res.setHeader('Set-Cookie','ap='+v+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+sec+secure)
if(url==='/login'){
check(typeof b.code==='string',401)
const key=hash(b.code.trim()),s=token()
transaction(()=>{
const row=get("DELETE FROM auth WHERE key=? AND kind='login' AND expires>? RETURNING email",key,Date.now())
check(row,401);run('DELETE FROM auth WHERE key=?',sid)
run('INSERT INTO auth VALUES(?,?,?,?)',hash(s),row.email,'session',Date.now()+28800000)
});cookie(s,28800);return send(200,{})
}
const user=()=>get("SELECT users.* FROM users JOIN auth USING(email) WHERE key=? AND kind='session' AND expires>?",sid,Date.now())
const u=user();check(u,401)
const {email,role,org}=u
const record=(action,id)=>run('INSERT INTO log VALUES(?,?,?,?,?)',org,email,action,id,Date.now())
if(url==='/logout'){run('DELETE FROM auth WHERE key=?',sid);cookie('',0);return send(200,{})}
if(url==='/state')return send(200,{u,plans:all('SELECT id,author,payload,approval FROM plans WHERE org=? ORDER BY rowid DESC',org).map(p=>({...p,payload:JSON.parse(p.payload),approval:JSON.parse(p.approval),reports:all('SELECT id FROM reports WHERE plan=? ORDER BY rowid DESC',p.id)})),log:all('SELECT actor,action,ref,at FROM log WHERE org=? ORDER BY rowid DESC LIMIT 50',org)})
if(url==='/create'){
check(role==='distributor',403)
check(['name','sender','end','budget','csv'].every(k=>typeof b[k]==='string')&&b.name.trim()&&b.name.length<=80&&validG(b.sender)&&Date.parse(b.end)>Date.now())
const id=randomUUID(),plan={version:1,id,network:'Stellar Testnet',name:b.name.trim(),sender:b.sender,end:new Date(b.end).toISOString(),budget:fmt(units(b.budget)),rows:schedule(b.csv,b.budget,b.sender)}
transaction(()=>{run('INSERT INTO plans VALUES(?,?,?,?,NULL)',id,org,email,JSON.stringify(plan));record('create',id)})
return send(201,{id})
}
check(typeof b.id==='string')
const row=get('SELECT * FROM plans WHERE id=? AND org=?',b.id,org);check(row,404)
const plan=JSON.parse(row.payload)
if(url==='/approve'){
check(role==='owner'&&row.author!==email,403);check(!row.approval&&Date.parse(plan.end)>Date.now(),409)
plan.start=new Date().toISOString();plan.nonce=token()
const approval={by:email,sha256:await digest(plan)}
transaction(()=>{check(user(),401);check(run('UPDATE plans SET payload=?,approval=? WHERE id=? AND approval IS NULL',JSON.stringify(plan),JSON.stringify(approval),b.id).changes,409);record('approve',b.id)})
return send(200,approval)
}
if(url==='/report'){
const r=get('SELECT body FROM reports WHERE plan=? AND id=?',b.id,b.report);check(r,404);return send(200,JSON.parse(r.body))
}
check(url==='/scan',404);check(role==='reviewer',403);check(row.approval,409)
const approval=JSON.parse(row.approval)
check(await digest(plan)===approval.sha256,409)
let snapshot
try{const {ops,cutoff}=await read(plan);check(Date.parse(cutoff)>Date.parse(plan.start));snapshot={plan,approval,cutoff,final:Date.parse(cutoff)>=Date.parse(plan.end),result:reconcile(plan,ops)}}catch{throw Error('503')}
const report=randomUUID()
transaction(()=>{
check(user(),401)
for(const op of snapshot.result.evidence){
run('INSERT OR IGNORE INTO used VALUES(?,?)',op.id,b.id)
check(get('SELECT plan FROM used WHERE op=?',op.id).plan===b.id,409)
}
run('INSERT INTO reports VALUES(?,?,?)',report,b.id,JSON.stringify(snapshot));record('scan',b.id)
})
return send(200,{report})
}catch(e){const status=[400,401,403,404,409,413,503].includes(+e.message)?+e.message:typeof e==='number'||e.row?400:500;send(status,{status,row:e.row})}
})
return {server,issue,db}
}
module.exports=start
if(require.main===module){
const origin=process.env.APP_ORIGIN||'http://127.0.0.1:4173'
const app=start(process.env.AP_DB||path.join(__dirname,'antipaying.sqlite'),origin)
if(process.argv[2]==='issue'){console.log(app.issue(...process.argv.slice(3)));app.db.close()}
else app.server.listen(4173,'127.0.0.1',()=>console.log(origin))
}
