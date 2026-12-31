import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
const env=Object.fromEntries(readFileSync('.env','utf8').trim().split(/\r?\n/).map(x=>x.split('=')));
const url='http://127.0.0.1:8080',hub='http://127.0.0.1:8090',prom='http://127.0.0.1:9090',am='http://127.0.0.1:9093',grafana='http://127.0.0.1:3000';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(label,fn,max=120000){const end=Date.now()+max;while(Date.now()<end){try{const x=await fn();if(x)return x;}catch{}await sleep(2000);}throw Error('Timed out: '+label);}
async function get(u,token){const r=await fetch(u,{headers:token?{Authorization:'Bearer '+token}:{},signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
async function post(u,token,body){const r=await fetch(u,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
async function query(q){const r=await get(prom+'/api/v1/query?query='+encodeURIComponent(q));return r.data.result;}
for(const [name,endpoint] of Object.entries({checkout:url+'/healthz',hub:hub+'/healthz',prometheus:prom+'/-/ready',alertmanager:am+'/-/ready',grafana:grafana+'/api/health'})){await wait(name,async()=>(await fetch(endpoint,{signal:AbortSignal.timeout(4000)})).ok);console.log(name+' ready');}
await wait('checkout and blackbox scrape',async()=>{const data=await query('up{job="checkout"}');const black=await query('probe_success{job="blackbox"}');return data.some(x=>Number(x.value[1])===1)&&black.length>=2&&black.every(x=>Number(x.value[1])===1);});
await wait('synthetic traffic',async()=>(await query('checkout:requests:rate5m')).some(x=>Number(x.value[1])>0));
const stamp=Date.now();let opened,acked;
try{
 await post(url+'/admin/fault',env.ADMIN_TOKEN,{mode:'error',seconds:180});
 opened=await wait('Prometheus alert routed to incident hub',async()=>(await get(hub+'/incidents',env.OPS_TOKEN)).find(i=>i.title==='Checkout error rate exceeds 5%'&&i.state==='triggered'&&Date.parse(i.opened)>=stamp),170000);
 acked=await post(hub+'/incidents/'+opened.id+'/ack',env.OPS_TOKEN,{actor:'ci-smoke'});
}finally{await post(url+'/admin/fault',env.ADMIN_TOKEN,{mode:'normal',seconds:1});}
const resolved=await wait('rolling window recovery',async()=>{const i=await get(hub+'/incidents/'+opened.id,env.OPS_TOKEN);return i.state==='resolved'?i:null;},390000);
const tickets=await get(hub+'/tickets',env.OPS_TOKEN);if(!tickets.some(t=>t.incident_id===opened.id&&t.state==='resolved'))throw Error('Ticket not synchronized');
const report={environment:'ephemeral GitHub Actions Linux Compose',generated_at:new Date().toISOString(),scenario:'Prometheus to Alertmanager to Incident Hub, automatic ticket and recovery',incident_state:resolved.state,events:resolved.timeline.map(x=>({event:x.event,at:x.at})),mttd_seconds:(Date.parse(opened.opened)-stamp)/1000,mtta_seconds:(Date.parse(acked.acked)-Date.parse(opened.opened))/1000,mttr_seconds:(Date.parse(resolved.resolved)-Date.parse(opened.opened))/1000};
mkdirSync('ci-evidence',{recursive:true});writeFileSync('ci-evidence/compose-drill.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
