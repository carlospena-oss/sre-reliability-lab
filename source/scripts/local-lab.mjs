// Start a private native lab without Docker. Ctrl+C shuts down child processes.
import {spawn,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,mkdirSync,openSync,closeSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');process.chdir(root);
if(!existsSync('.env')){const result=spawnSync(process.execPath,['scripts/init-env.mjs'],{stdio:'inherit'});if(result.status!==0)process.exit(1);}
const values=Object.fromEntries(readFileSync('.env','utf8').trim().split(/\r?\n/).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
for(const key of ['DEMO_TOKEN','ADMIN_TOKEN','OPS_TOKEN','WEBHOOK_TOKEN'])if(!values[key]||values[key]==='CHANGE_ME')throw Error(`Invalid ${key}; initialize environment`);
mkdirSync('data/native',{recursive:true});
const env={...process.env,...values,BIND_HOST:'127.0.0.1',LOG_DIR:path.resolve('data/native/logs'),OPS_DATA:path.resolve('data/native/ops'),CHECKOUT_URL:'http://127.0.0.1:8080',HUB_URL:'http://127.0.0.1:8090',OTLP_URL:''};
// Never start over a service already listening on the required ports.
const {createServer}=await import('node:net');for(const port of [8080,8090])await new Promise((resolve,reject)=>{const probe=createServer().once('error',reject);probe.listen(port,'127.0.0.1',()=>probe.close(resolve));});
const children=[];let shuttingDown=false;
function stop(code=0){if(shuttingDown)return;shuttingDown=true;for(const child of children)child.kill();process.exitCode=code;}
function start(name,file,extra={}){const log=openSync(`data/native/${name}.log`,'a');const child=spawn(process.execPath,[file],{env:{...env,...extra},stdio:['ignore',log,log],windowsHide:true});closeSync(log);children.push(child);child.on('error',e=>{console.error(`${name}: ${e.message}`);stop(1)});child.on('exit',code=>{if(!shuttingDown){console.error(`${name} exited unexpectedly: ${code}`);stop(1);}});}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
start('checkout','app/server.mjs',{PORT:'8080'});start('incident-hub','ops/server.mjs',{PORT:'8090'});
for(let attempt=0;attempt<30;attempt++){try{const results=await Promise.all([fetch(env.CHECKOUT_URL+'/healthz'),fetch(env.HUB_URL+'/healthz')]);if(results.every(r=>r.ok))break;}catch{}if(attempt===29){stop(1);throw Error('Services did not become ready');}await new Promise(r=>setTimeout(r,200));}
if(!shuttingDown){start('probe','scripts/local-probe.mjs');console.log('Native lab ready: http://127.0.0.1:8080 | Incident Hub: http://127.0.0.1:8090');console.log('Private loopback only. Native probe active. Ctrl+C to stop.');if(process.argv.includes('--drill')){try{await import('./hybrid-drill.mjs');}finally{stop();}}}
