// Execute a fault, acknowledge it, recover, and export sanitized evidence.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
const env=Object.fromEntries(readFileSync('.env','utf8').trim().split(/\r?\n/).map(l=>l.split('=')));
const checkout='http://127.0.0.1:8080',hub='http://127.0.0.1:8090';
const post=async(url,token,data)=>{const r=await fetch(url,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error(`${url.split('/').at(-1)} HTTP ${r.status}`);return r.json()};
const get=async path=>{const r=await fetch(hub+path,{headers:{Authorization:`Bearer ${env.OPS_TOKEN}`}});if(!r.ok)throw Error(`Hub HTTP ${r.status}`);return r.json()};
const wait=async(fn)=>{for(let i=0;i<45;i++){const result=await fn();if(result)return result;await new Promise(r=>setTimeout(r,1000));}throw Error('Timed out waiting for observed state');};
const existing=await get('/incidents');if(existing.some(x=>x.state!=='resolved'&&x.fingerprint==='native-checkout-probe'))throw Error('A native-probe incident is already open; resolve existing incident first');
const start=Date.now();let incident,ack;
try{
 await post(checkout+'/admin/fault',env.ADMIN_TOKEN,{mode:'error',seconds:90});
 incident=await wait(async()=>(await get('/incidents')).find(x=>x.fingerprint==='native-checkout-probe'&&x.state==='triggered'&&Date.parse(x.opened)>=start));
 ack=await post(hub+`/incidents/${incident.id}/ack`,env.OPS_TOKEN,{actor:'portfolio-operator'});
}finally{await post(checkout+'/admin/fault',env.ADMIN_TOKEN,{mode:'normal'});}
const resolved=await wait(async()=>{const r=await get(`/incidents/${incident.id}`);return r.state==='resolved'?r:null;});
const result={scenario:'Native synthetic checkout fault/recovery',environment:'local development',generated_at:new Date().toISOString(),incident_state:resolved.state,events:resolved.timeline.map(x=>({event:x.event,at:x.at})),mttd_seconds:(Date.parse(incident.opened)-start)/1000,mtta_seconds:(Date.parse(ack.acked)-Date.parse(incident.opened))/1000,mttr_seconds:(Date.parse(resolved.resolved)-Date.parse(incident.opened))/1000,notes:'One controlled scenario; not production SLO evidence. Synthetic probe, not Prometheus.'};
mkdirSync('portfolio/evidence',{recursive:true});writeFileSync('portfolio/evidence/native-drill.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
