const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function crc(bytes){let c=0;for(const x of bytes){c^=x<<8;for(let j=0;j<8;j++)c=((c<<1)^((c&32768)?4129:0))&65535}return c}
function validG(s){if(!/^G[A-Z2-7]{55}$/.test(s))return false;const b=s.split('').map(x=>alpha.indexOf(x).toString(2).padStart(5,'0')).join('').match(/.{8}/g).map(x=>parseInt(x,2));return b[0]===48&&crc(b.slice(0,33))===b[33]+256*b[34]}
function exampleG(n){const b=[48,...Array(32).fill(n)],c=crc(b);return [...b,c&255,c>>8].map(x=>x.toString(2).padStart(8,'0')).join('').match(/.{5}/g).map(x=>alpha[parseInt(x,2)]).join('')}
function units(s){if(!/^\d{1,12}(\.\d{1,7})?$/.test(s))throw 10;let [a,b='']=s.split('.'),v=BigInt(a+b.padEnd(7,'0'));if(v<=0n||v>9223372036854775807n)throw 10;return v}
function fmt(v){return (v/10000000n)+'.'+String(v%10000000n).padStart(7,'0')}
function amountText(v){return fmt(v).replace(/\.?0+$/,'')}
function schedule(str,budget,sender){
const lines=str.trim().split(/\r?\n/);if(lines.shift()!=='obligation_id,destination,amount'||!lines.length||lines.length>500)throw 10;
const ids=new Set(),wallets=new Set([sender]);let sum=0n;
const rows=lines.map((line,i)=>{try{let p=line.split(',').map(v=>v.trim().replace(/^"([^"]*)"$/,'$1')), [id,to,a]=p;
if(p.length!==3||!/^[A-Za-z0-9_-]{1,64}$/.test(id)||!validG(to)||ids.has(id)||wallets.has(to))throw 10;
ids.add(id);wallets.add(to);sum+=units(a);return {id,to,amount:fmt(units(a))}
}catch{throw {row:i+2}}});
if(sum!==units(budget))throw 11;return rows.sort((a,b)=>a.id<b.id?-1:1)}
async function digest(o){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(o)))),b=>b.toString(16).padStart(2,'0')).join('')}
function reconcile(plan,ops){
let received=new Map(),seenIds=new Map(),sent=0n,credited=0n,excess=0n,unlisted=0n,wrong=[],evidence=[];
for(const op of ops){
if(!op.transaction_successful||op.from!==plan.sender||Date.parse(op.created_at)<=Date.parse(plan.start)||Date.parse(op.created_at)>Date.parse(plan.end))continue;
if(!op.id||!Number.isFinite(Date.parse(op.created_at))||op.type!=='payment'||!validG(op.to)||op.to_muxed||op.from_muxed||op.to===plan.sender)throw 22;
if(seenIds.has(op.id)){if(seenIds.get(op.id)!==JSON.stringify(op))throw 13;continue}
seenIds.set(op.id,JSON.stringify(op));evidence.push(op);
if(op.asset_type!=='native'){wrong.push(op);continue}
let x=units(op.amount);sent+=x;received.set(op.to,(received.get(op.to)||0n)+x)}
let rows=plan.rows.map(r=>{const a=units(r.amount),v=received.get(r.to)||0n;received.delete(r.to);credited+=v>a?a:v;excess+=v>a?v-a:0n;
return {...r,received:fmt(v),status:v>a?28:v===a?19:v?27:wrong.some(x=>x.to===r.to)?25:26}});
for(let [to,v] of received){unlisted+=v;rows.push({to,id:'—',amount:'0',received:fmt(v),status:24})}
return {rows,sent:fmt(sent),credited:fmt(credited),outstanding:fmt(units(plan.budget)-credited),excess:fmt(excess),unlisted:fmt(unlisted),wrong,evidence}}
async function scan(plan){
const root='https://horizon-testnet.stellar.org';
async function get(path){const r=await fetch(root+path,{signal:AbortSignal.timeout(15000),cache:'no-store'});if(!r.ok)throw 13;return r.json()}
const net=await get('');if(net.network_passphrase!=='Test SDF Network ; September 2015'||!net.history_elder_ledger||!net.history_latest_ledger)throw 13;
const first=await get('/ledgers/'+net.history_elder_ledger),last=await get('/ledgers/'+net.history_latest_ledger);
if(!(Date.parse(first.closed_at)<=Date.parse(plan.start)&&Date.parse(last.closed_at)>Date.parse(plan.start)))throw 13;
let cursor=String((BigInt(last.sequence)+1n)<<32n),ops=[];
for(let i=0;i<50;i++){
const list=(await get('/accounts/'+plan.sender+'/operations?order=desc&limit=200&cursor='+cursor))._embedded.records;
for(const op of list){
if(!Number.isFinite(Date.parse(op.created_at)))throw 13;
if(Date.parse(op.created_at)<=Date.parse(plan.start))return {cutoff:last.closed_at,ops};
if(op.source_account===plan.sender&&op.type!=='payment'&&op.transaction_successful&&Date.parse(op.created_at)<=Date.parse(plan.end))throw 22;
if(op.type==='payment')ops.push(op)
}
if(list.length<200)return {cutoff:last.closed_at,ops};cursor=list.at(-1).paging_token;if(!/^\d+$/.test(cursor))throw 13
}throw 13}
const template='obligation_id,destination,amount\n'+[1,2,3,4].map(i=>'G0'+i+','+exampleG(i)+',100').join('\n');

module.exports={validG,units,fmt,schedule,scan,reconcile,digest,template,exampleG}