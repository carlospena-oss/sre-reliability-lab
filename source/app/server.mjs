import http from 'node:http';
import {createEmailAuth,sendmailDelivery} from './email-auth.mjs';
import { randomUUID, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, appendFileSync, readFileSync, statSync, renameSync, existsSync, unlinkSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const port = Number(process.env.PORT || 8080);
const demo = process.env.DEMO_TOKEN || '';
const admin = process.env.ADMIN_TOKEN || '';
const logs = process.env.LOG_DIR || './data/logs';
mkdirSync(logs, {recursive:true});
const index = readFileSync(new URL('../web/index.html',import.meta.url));
const emailAuth=process.env.LAB_AUTH_ENABLED==='1'?createEmailAuth({directory:process.env.LAB_AUTH_DATA||'./data/auth',publicUrl:process.env.LAB_PUBLIC_URL,deliver:sendmailDelivery(process.env.LAB_MAIL_FROM)}):null;
const buckets = [.01,.025,.05,.1,.25,.5,1,2,5];
const stats = new Map();
let fault = {mode:'normal',until:0};
let orders = 0;
const sleep = ms => new Promise(r=>setTimeout(r,ms));
function auth(req, token) {
  const received = Buffer.from(req.headers.authorization || '');
  const expected = Buffer.from('Bearer '+token);
  return token.length>0 && received.length===expected.length && timingSafeEqual(received,expected);
}
function send(res,status,data,type='application/json') {
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(type==='application/json'?JSON.stringify(data):data);
}
async function body(req) {
  let raw=''; for await(const c of req){raw+=c;if(raw.length>8192)throw new Error('body too large');}
  return JSON.parse(raw || '{}');
}
function activeFault(){if(Date.now()>=fault.until)fault={mode:'normal',until:0};return fault.mode;}
function record(route,status,elapsed,traceId,spanId,start) {
  const key=JSON.stringify([route,status]);
  const v=stats.get(key)||{count:0,sum:0,buckets:buckets.map(()=>0)};
  v.count++; v.sum+=elapsed; buckets.forEach((b,i)=>{if(elapsed<=b)v.buckets[i]++;});stats.set(key,v);
  const entry=JSON.stringify({timestamp:new Date().toISOString(),service:'checkout',route,status,duration_ms:Math.round(elapsed*1000),trace_id:traceId,level:status>=500?'error':'info'});
  console.log(entry);try{const file=`${logs}/checkout.jsonl`;if(existsSync(file)&&statSync(file).size>5*1024*1024){if(existsSync(file+'.1'))unlinkSync(file+'.1');renameSync(file,file+'.1');}appendFileSync(file,entry+'\n');}catch(e){console.error('log file unavailable');}
  if(process.env.OTLP_URL){
    const nano=s=>String(BigInt(Math.round(s))*1000000n);
    const span={traceId,spanId,name:route,kind:2,startTimeUnixNano:nano(start),endTimeUnixNano:nano(Date.now()),attributes:[{key:'http.response.status_code',value:{intValue:status}}],status:{code:status>=500?2:1}};
    fetch(process.env.OTLP_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({resourceSpans:[{resource:{attributes:[{key:'service.name',value:{stringValue:'checkout'}}]},scopeSpans:[{scope:{name:'sre-lab'},spans:[span]}]}]}),signal:AbortSignal.timeout(1500)}).catch(()=>{});
  }
}
function metrics(){
  let lines=['# TYPE http_requests_total counter','# TYPE http_request_duration_seconds histogram'];
  for(const [key,v] of stats){const [route,code]=JSON.parse(key);const l=`route="${route}",status="${code}"`;
    lines.push(`http_requests_total{${l}} ${v.count}`,`http_request_duration_seconds_count{${l}} ${v.count}`,`http_request_duration_seconds_sum{${l}} ${v.sum}`);
    buckets.forEach((b,i)=>lines.push(`http_request_duration_seconds_bucket{${l},le="${b}"} ${v.buckets[i]}`));lines.push(`http_request_duration_seconds_bucket{${l},le="+Inf"} ${v.count}`);
  }
  lines.push('# TYPE checkout_orders_total counter',`checkout_orders_total ${orders}`,'# TYPE checkout_fault_active gauge',`checkout_fault_active ${activeFault()==='normal'?0:1}`);return lines.join('\n')+'\n';
}
const server=http.createServer(async(req,res)=>{
  const parsed=new URL(req.url,'http://localhost');const path=parsed.pathname;
  const start=Date.now(), mono=performance.now(),traceId=randomBytes(16).toString('hex'),spanId=randomBytes(8).toString('hex');
  let route='other',status=404;
  res.setHeader('X-Trace-Id',traceId);
  const reply=(s,d,t)=>{status=s;send(res,s,d,t);};
  try {
    if(path==='/api/auth/config'&&req.method==='GET'){route='/api/auth/config';reply(200,{enabled:!!emailAuth,verified:!!emailAuth?.verified(req)});return;}
    if(path==='/api/auth/register'&&req.method==='POST'&&emailAuth){route='/api/auth/register';if(req.headers.origin!==emailAuth.origin){reply(403,{error:'Forbidden'});return;}const data=await body(req);await emailAuth.request(data.email,req.socket.remoteAddress||'unknown');reply(202,{message:'If eligible, check your email for an access link.'});return;}
    if(path==='/api/auth/verify'&&req.method==='GET'&&emailAuth){route='/api/auth/verify';const cookie=emailAuth.confirm(parsed.searchParams.get('token'));if(!cookie){reply(400,{error:'Expired or invalid access link'});return;}res.setHeader('Set-Cookie',cookie);res.setHeader('Referrer-Policy','no-referrer');res.writeHead(303,{Location:'/', 'Cache-Control':'no-store'});status=303;res.end();return;}
    if(path==='/api/auth/logout'&&req.method==='POST'&&emailAuth){route='/api/auth/logout';if(req.headers.origin!==emailAuth.origin){reply(403,{error:'Forbidden'});return;}res.setHeader('Set-Cookie',emailAuth.logout(req));reply(200,{status:'signed_out'});return;}
    if(path==='/metrics'&&req.method==='GET'){send(res,200,metrics(),'text/plain; version=0.0.4');return;}
    if(path==='/'&&req.method==='GET'){route='/';reply(200,index,'text/html; charset=utf-8');}
    else if(path==='/healthz'&&req.method==='GET'){route='/healthz';reply(200,{status:'alive'});}
    else if(path==='/readyz'&&req.method==='GET'){route='/readyz';reply(200,{status:'ready'});}
    else if(path==='/api/status'&&req.method==='GET'){route='/api/status';reply(200,{service:'Checkout API',environment:'sandbox',status:activeFault()==='normal'?'operational':'degraded'});}
    else if(path==='/api/orders'&&req.method==='POST'){
      route='/api/orders';if(!auth(req,demo)&&!(emailAuth?.verified(req)&&req.headers.origin===emailAuth.origin)){reply(401,{error:'Authentication required'});return;}
      const data=await body(req);if(typeof data.sku!=='string'||data.sku.length>64||!Number.isInteger(data.quantity)||data.quantity<1||data.quantity>10){reply(400,{error:'Invalid order'});return;}
      const mode=activeFault();if(mode==='slow')await sleep(900);if(mode==='error'){reply(503,{error:'Simulated dependency unavailable',trace_id:traceId});return;}
      orders++;reply(201,{id:randomUUID(),status:'accepted',sandbox:true,trace_id:traceId});
    }else if(path==='/admin/fault'&&req.method==='POST'){
      route='/admin/fault';if(!auth(req,admin)){reply(403,{error:'Forbidden'});return;}
      const data=await body(req);if(!['normal','slow','error'].includes(data.mode)){reply(400,{error:'Invalid mode'});return;}
      const requested=Number(data.seconds??120);if(!Number.isFinite(requested)){reply(400,{error:'Invalid duration'});return;}
      fault={mode:data.mode,until:Date.now()+Math.max(1,Math.min(600,requested))*1000};reply(200,fault);
    }else reply(404,{error:'Not found'});
  }catch(e){if(!res.headersSent)reply(400,{error:'Invalid request'});}
  finally{if(path!=='/metrics')record(route,status,(performance.now()-mono)/1000,traceId,spanId,start);}
});
server.listen(port,process.env.BIND_HOST||'0.0.0.0',()=>console.log(`Checkout listening ${port}`));
