const assert=require('node:assert/strict'),start=require('./server.cjs'),fs=require('fs'),os=require('os'),path=require('path')
const {template,exampleG,scan}=require('./engine.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ap-test-')),file=path.join(dir,'test.sqlite'),origin='http://127.0.0.1:4173'
let app,url,fail=true
async function boot(){
app=start(file,origin,async p=>{
if(fail)throw Error('offline')
const op={id:'100',created_at:p.end,transaction_successful:true,type:'payment',asset_type:'native',amount:'100',from:p.sender,to:exampleG(1)}
return {ops:[op,op],cutoff:p.end}
})
await new Promise(r=>app.server.listen(0,'127.0.0.1',r))
url='http://127.0.0.1:'+app.server.address().port
}
async function stop(){await new Promise(r=>app.server.close(r));app.db.close()}
async function call(route,cookie='',payload={},status=200,site=origin){
let r=await fetch(url+'/'+route,{method:'POST',headers:{origin:site,'Content-Type':'application/json',cookie},body:JSON.stringify(payload)})
assert.equal(r.status,status,route+' '+r.status+' expected '+status)
return {...await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
async function login(role,org='A'){
const code=app.issue(role+org+'@example.org',org,role)
const {cookie}=await call('login','',{code});await call('login','',{code},401);return cookie}
async function test(){
await boot()
let owner=await login('owner'),agent=await login('distributor'),review=await login('reviewer'),other=await login('owner','B')
await call('state','',{},401);await call('state',owner,{},403,'https://other.invalid')
const p={name:'Grants',sender:exampleG(7),budget:'400',csv:template,end:new Date(Date.now()+600000).toISOString()}
await call('create',review,p,403);await call('create',agent,{...p,budget:'401'},400)
const {id}=await call('create',agent,p,201)
await call('approve',other,{id},404);await call('approve',agent,{id},403);await call('scan',review,{id},409)
await call('approve',owner,{id});await call('approve',owner,{id},409)
await call('scan',owner,{id},403);await call('scan',review,{id},503)
assert.equal((await call('state',owner)).plans[0].reports.length,0)
fail=false
const {report}=await call('scan',review,{id})
await stop();await boot()
const r=await call('report',review,{id,report})
assert.equal(r.result.credited,'100.0000000');assert.equal(r.result.outstanding,'300.0000000')
assert.equal((await call('state',other)).plans.length,0)
await call('report',other,{id,report},404)
const b=await call('create',agent,p,201);await call('approve',owner,{id:b.id});await call('scan',review,{id:b.id},409)
await call('logout',agent);await call('state',agent,{},401)
await stop();fs.unlinkSync(file);fs.rmdirSync(dir)
console.log('PASS: OTP replay, session, origin, roles, tenant isolation, invalid budget, approval lock, offline scan, evidence reuse, deduplication, restart, logout')
}
test().catch(e=>{console.error(e);process.exitCode=1;app?.server.close()})
