import {readFileSync} from 'node:fs';
const env=Object.fromEntries(readFileSync('.env','utf8').trim().split(/\r?\n/).map(l=>l.split('=')));
const [path='incidents',action,value]=process.argv.slice(2);const target=action?`/${path}/${action}`:`/${path}`;
const payload=action==='ticket'?{ticket:value}:action==='ack'?{actor:value||'Carlos'}:{note:value||'Service recovered'};
const r=await fetch('http://127.0.0.1:8090'+target,{method:action?'POST':'GET',headers:{Authorization:`Bearer ${env.OPS_TOKEN}`,'Content-Type':'application/json'},...(action?{body:JSON.stringify(payload)}:{})});console.log(r.status,JSON.stringify(await r.json(),null,2));if(!r.ok)process.exitCode=1;
