'use strict'
const $=id=>document.getElementById(id)
const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let db,loc,t,c,w,m,k,state,selected,report,busy=false
const extra=['One-time access code|Server approval only. No on-chain signature.|Conflict or reused evidence|Provisional|Try the demo','一次性访问码|仅服务器批准，未在链上签名。|冲突或凭证重复|暂定|试用演示','Código de acceso único|Aprobación del servidor sin firma en cadena.|Conflicto o prueba reutilizada|Provisional|Probar demo','Code à usage unique|Approbation serveur sans signature sur la chaîne.|Conflit ou preuve réutilisée|Provisoire|Essayer la démo','رمز دخول لمرة واحدة|اعتماد الخادم فقط دون توقيع على الشبكة.|تعارض أو دليل مكرر|مؤقت|جرّب العرض','קוד חד פעמי|אישור שרת בלבד ללא חתימה בשרשרת.|התנגשות או ראיה כפולה|זמני|הדגמה','Einmaliger Zugangscode|Nur Serverfreigabe ohne On-Chain-Signatur.|Konflikt oder mehrfacher Nachweis|Vorläufig|Demo testen','일회용 접근 코드|서버 승인만 적용되며 온체인 서명은 없습니다.|충돌 또는 증빙 재사용|잠정|데모 실행','ワンタイムアクセスコード|サーバー承認のみ。オンチェーン署名なし。|競合または証拠の再利用|暫定|デモを試す']
async function api(path,b={}){
const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
if(!r.ok)throw r.status
return r.json()}
function language(){
const i=Math.max(0,db.languages.findIndex(x=>x[0]===$('lang').value))
t=db.languages[i];w=db.words[i];m=db.menu[i];c=db.campaignLabels[i];k=extra[i].split('|')
document.documentElement.lang=t[0];document.documentElement.dir=['ar','he'].includes(t[0])?'rtl':'ltr'
$('lang').setAttribute('aria-label',t[2]);document.title='Antipaying · '+w[21]
render()}
function button(id,text,primary=false){return '<button type="button" data-id="'+id+'" class="'+(primary?'primary':'')+'">'+text+'</button>'}
function field(id,label,attrs=''){return '<label>'+label+'<input id="'+id+'" required '+attrs+'></label>'}
function line(a,b){return '<div class="ledger"><div>'+a+'</div><div dir="auto">'+b+'</div></div>'}
function render(){
const root=$('setup')
if(!state){root.innerHTML='<h2>'+w[0]+'</h2><form id="login">'+field('code',k[0],'type=password dir=ltr autocomplete=one-time-code maxlength=64')+'<button class="primary">'+w[0]+'</button></form><a href="/demo">'+k[4]+' ↗</a>';return}
const {u,plans}=state
let h='<div class="bar"><strong>'+safe(u.org)+'</strong>'+button('logout',w[25])+'</div>'+line(safe(u.email),u.role==='owner'?w[22]:m[u.role==='distributor'?16:17])+'<h2>'+m[1]+'</h2>'
const p=plans.find(x=>x.id===selected)
if(!p){
for(const x of plans)h+=line(button(x.id,safe(x.payload.name)),safe(x.payload.budget)+' XLM · '+(x.approval?t[12]:m[11]))
if(u.role==='distributor')h+='<section><h3>'+m[8]+'</h3><form id="create">'+field('name',m[9],'maxlength=80')+field('budget',m[10]+' · XLM','dir=ltr inputmode=decimal')+field('sender',c[1],'dir=ltr maxlength=56')+field('end',c[2]+' UTC','type=datetime-local')+'<code dir=ltr>obligation_id,destination,amount</code><input type=file hidden id=csv accept=".csv">'+button('pick',t[52])+' <span id="filename"></span><button class=primary>'+m[12]+'</button></form></section>'
h+='<section><h3>'+m[6]+'</h3>'+state.log.map(e=>line(safe(e.actor)+' · '+({create:m[12],approve:t[41],scan:c[6]})[e.action]+' · '+safe(plans.find(x=>x.id===e.ref)?.payload.name||''),new Date(e.at).toLocaleString(t[0]))).join('')+'</section>'
}else{
const x=p.payload
h+=button('list','‹ '+m[1])+'<h3>'+safe(x.name)+'</h3>'+line(m[10],x.budget+' XLM')+line(m[16],safe(p.author))+line(c[1],x.sender)+line(c[2],x.end)+'<p class=warning>'+k[1]+'</p>'
if(p.approval)h+=line(t[12],safe(p.approval.by))+line('SHA-256',p.approval.sha256)
h+='<details open><summary>'+c[25]+' · '+x.rows.length+'</summary>'+x.rows.map(a=>line(a.id+'<br><code>'+a.to+'</code>',a.amount+' XLM')).join('')+'</details>'
if(!p.approval&&u.role==='owner')h+=button('approve',t[41],true)
if(p.approval&&u.role==='reviewer')h+=button('scan',c[6],true)
h+='<h3>'+m[4]+'</h3>'+p.reports.map((v,i)=>button('r'+v.id,'#'+(p.reports.length-i)+' · '+v.id.slice(0,8))+' ').join('')
if(report){
const r=report.result
h+='<section>'+line(c[23],report.cutoff)+(report.final?'':'<strong>'+k[3]+'</strong>')+line(t[13],r.credited)+line(t[14],r.outstanding)+line(c[17],r.excess)+line(t[24],r.unlisted)
for(const a of r.rows)h+=line(a.id,safe(a.received)+' XLM · '+(!report.final&&a.status===26?m[28]:t[a.status]))
for(const a of r.wrong)h+=line(t[25],safe(a.to+' '+a.asset_code))
h+='<p>'+c[24]+'</p>'+button('export',c[8])+'</section>'
}}
root.innerHTML=h
if($('csv'))$('csv').onchange=()=>$('filename').textContent=$('csv').files[0]?.name||''
}
async function action(fn){
if(busy)return
busy=true;$('lang').disabled=true;$('setup').inert=true;$('alert').textContent=''
try{await fn()}catch(e){if(e===401){state=selected=report=null;render()}
$('alert').textContent=e===401?w[27]:e===409?k[2]:e===400||e===413?c[10]+' · '+c[11]+' · '+c[12]:c[13];$('alert').scrollIntoView()}
finally{busy=false;$('lang').disabled=false;$('setup').inert=false}}
async function refresh(){state=await api('state');render()}
document.onsubmit=e=>{e.preventDefault();action(async()=>{
if(e.target.id==='login')await api('login',{code:$('code').value})
else{const f=$('csv').files[0];if(!f||f.size>100000)throw 400
selected=(await api('create',{name:$('name').value,sender:$('sender').value,end:$('end').value+'Z',budget:$('budget').value.replace(',','.'),csv:await f.text()})).id}
await refresh()})}
$('setup').onclick=e=>{
const id=e.target.dataset.id;if(!id)return
if(id==='pick')return $('csv').click()
action(async()=>{
if(id==='logout'){await api('logout');state=report=selected=null;render();return}
if(id==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));a.download='Antipaying-'+selected+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);return}
report=null
if(id==='scan'||id==='approve'){render();$('alert').textContent=id==='scan'?c[14]:'…';const res=await api(id,{id:selected});if(res.report)report=await api('report',{id:selected,report:res.report});$('alert').textContent=''}
else if(id.startsWith('r'))report=await api('report',{id:selected,report:id.slice(1)})
else selected=id==='list'?null:id
await refresh()})}
fetch('/locales.json').then(r=>r.json()).then(async d=>{
db=d;try{$('lang').value=localStorage.getItem('antipaying.locale')||'en'}catch{}
$('lang').onchange=()=>{language();try{localStorage.setItem('antipaying.locale',t[0])}catch{}}
language();try{await refresh()}catch(e){if(e!==401)$('alert').textContent=c[13]}})

