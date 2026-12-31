import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
const dir=process.env.OPS_DATA||'./data/ops';mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(`${dir}/incidents.db`);
db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS incidents(id INTEGER PRIMARY KEY,fingerprint TEXT NOT NULL,service TEXT NOT NULL,title TEXT NOT NULL,severity TEXT NOT NULL,state TEXT NOT NULL,opened TEXT NOT NULL,acked TEXT,resolved TEXT,updated TEXT NOT NULL,escalated INTEGER DEFAULT 0,external_ticket TEXT); CREATE UNIQUE INDEX IF NOT EXISTS active_fingerprint ON incidents(fingerprint) WHERE state!='resolved'; CREATE TABLE IF NOT EXISTS timeline(id INTEGER PRIMARY KEY,incident_id INTEGER NOT NULL,at TEXT NOT NULL,event TEXT NOT NULL,detail TEXT NOT NULL);`);
db.exec(`CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,incident_id INTEGER UNIQUE,kind TEXT NOT NULL,title TEXT NOT NULL,service TEXT NOT NULL,priority TEXT NOT NULL,state TEXT NOT NULL,created TEXT NOT NULL,updated TEXT NOT NULL,description TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS ticket_events(id INTEGER PRIMARY KEY,ticket_id INTEGER NOT NULL,at TEXT NOT NULL,event TEXT NOT NULL,detail TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY,incident_id INTEGER NOT NULL,channel TEXT NOT NULL,recipient TEXT NOT NULL,state TEXT NOT NULL,created TEXT NOT NULL,UNIQUE(incident_id,channel));
CREATE TABLE IF NOT EXISTS configuration_items(id TEXT PRIMARY KEY,document TEXT NOT NULL);`);
const now=()=>new Date().toISOString();
const log=(id,event,detail='')=>db.prepare('INSERT INTO timeline(incident_id,at,event,detail) VALUES(?,?,?,?)').run(id,now(),event,detail);
function ticketEvent(id,event,detail=''){db.prepare('INSERT INTO ticket_events(ticket_id,at,event,detail) VALUES(?,?,?,?)').run(id,now(),event,detail);}
function page(id,channel,recipient){db.prepare("INSERT OR IGNORE INTO notifications(incident_id,channel,recipient,state,created) VALUES(?,?,?,'simulated',?)").run(id,channel,recipient,now());}
function ticketForIncident(id,service,title,severity){const r=db.prepare("INSERT INTO tickets(incident_id,kind,title,service,priority,state,created,updated) VALUES(?,'incident',?,?,?,'open',?,?)").run(id,title,service,severity==='critical'?'P1':'P2',now(),now());ticketEvent(Number(r.lastInsertRowid),'created','Automatic incident ticket');}
function syncTicket(id,state){const item=db.prepare('SELECT id,state FROM tickets WHERE incident_id=?').get(id);if(item&&item.state!==state){db.prepare('UPDATE tickets SET state=?,updated=? WHERE id=?').run(state,now(),item.id);ticketEvent(item.id,state,'Incident lifecycle synchronization');}}
const secret=process.env.OPS_TOKEN||'';const webhook=process.env.WEBHOOK_TOKEN||'';
function equal(a,b){const x=Buffer.from(a||''),y=Buffer.from(b||'');return y.length>0&&x.length===y.length&&timingSafeEqual(x,y);}
function send(res,s,v){res.writeHead(s,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));}
async function read(req){let s='';for await(const c of req){s+=c;if(s.length>262144)throw new Error('too large');}return JSON.parse(s||'{}');}
function ingest(alert){
 const l=alert.labels||{},a=alert.annotations||{};const fingerprint=String(alert.fingerprint||`${l.source||'alertmanager'}:${l.alertname||'unknown'}:${l.service||'checkout'}:${l.instance||''}`).slice(0,256);
 const existing=db.prepare("SELECT * FROM incidents WHERE fingerprint=? AND state!='resolved'").get(fingerprint);
 if(alert.status==='resolved'){if(existing){db.prepare("UPDATE incidents SET state='resolved',resolved=?,updated=? WHERE id=?").run(now(),now(),existing.id);log(existing.id,'resolved','Monitoring recovery');syncTicket(existing.id,'resolved');}return existing?.id;}
 if(alert.status!=='firing')return;
 if(existing){db.prepare('UPDATE incidents SET updated=? WHERE id=?').run(now(),existing.id);return existing.id;}
 const severity=['critical','warning','info'].includes(l.severity)?l.severity:'warning';
 const r=db.prepare('INSERT INTO incidents(fingerprint,service,title,severity,state,opened,updated) VALUES(?,?,?,?,?,?,?)').run(fingerprint,String(l.service||'checkout').slice(0,100),String(a.summary||l.alertname||'Alert').slice(0,250),severity,'triggered',now(),now());const id=Number(r.lastInsertRowid);log(id,'triggered',String(a.description||'').slice(0,1000));ticketForIncident(id,String(l.service||'checkout').slice(0,100),String(a.summary||l.alertname||'Alert').slice(0,250),severity);page(id,'primary','platform-primary');return id;
}
const escalateSeconds=Number(process.env.ESCALATE_SECONDS||120);
setInterval(()=>{for(const i of db.prepare("SELECT * FROM incidents WHERE state='triggered' AND escalated=0").all()){if(Date.now()-Date.parse(i.opened)>=escalateSeconds*1000){db.prepare('UPDATE incidents SET escalated=1,updated=? WHERE id=?').run(now(),i.id);log(i.id,'escalated','Primary on-call missed ack; fallback team notified (lab event)');page(i.id,'secondary','platform-secondary');console.log(JSON.stringify({event:'escalated',incident_id:i.id,team:'platform-secondary'}));}}},5000).unref();
const cmdb=[{id:'SVC-001',name:'Checkout API',type:'business-service',owner:'SRE / Platform',tier:1,dependencies:['CI-001'],slo:'99.9% successful requests'},{id:'CI-001',name:'Checkout runtime',type:'application',owner:'Platform',dependencies:['CI-002']},{id:'CI-002',name:'Container host',type:'compute',owner:'Infrastructure',dependencies:[]},{id:'SVC-002',name:'Incident Hub',type:'support-service',owner:'Service Operations',dependencies:['CI-002']}];
for(const ci of cmdb)db.prepare('INSERT OR IGNORE INTO configuration_items(id,document) VALUES(?,?)').run(ci.id,JSON.stringify(ci));
const server=http.createServer(async(req,res)=>{const path=new URL(req.url,'http://localhost').pathname;try{
 if(path==='/console'&&req.method==='GET'){const html=readFileSync(new URL('./console.html',import.meta.url));res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});return res.end(html);}
 if(path==='/healthz')return send(res,200,{status:'ok'});
 if(path.startsWith('/hooks/')&&req.method==='POST'){
   if(!equal(req.headers['x-webhook-token'],webhook)&&!equal(req.headers.authorization,webhook?'Bearer '+webhook:''))return send(res,403,{error:'Forbidden'});
   const payload=await read(req);if(!Array.isArray(payload.alerts))return send(res,400,{error:'Expected alerts array'});const ids=[];db.exec('BEGIN');try{for(const alert of payload.alerts.slice(0,100))ids.push(ingest(alert));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return send(res,200,{incident_ids:ids.filter(Boolean)});
 }
 if(!equal(req.headers.authorization,secret?'Bearer '+secret:''))return send(res,403,{error:'Forbidden'});
 if(path==='/incidents'&&req.method==='GET')return send(res,200,db.prepare('SELECT * FROM incidents ORDER BY id DESC LIMIT 200').all());
 if(path==='/cmdb'&&req.method==='GET')return send(res,200,db.prepare('SELECT document FROM configuration_items ORDER BY id').all().map(x=>JSON.parse(x.document)));
 if(path==='/notifications'&&req.method==='GET')return send(res,200,db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 200').all());
 if(path==='/tickets'&&req.method==='GET')return send(res,200,db.prepare('SELECT * FROM tickets ORDER BY id DESC LIMIT 200').all());
 if(path==='/tickets'&&req.method==='POST'){const b=await read(req);if(typeof b.title!=='string'||!b.title.trim()||b.title.length>250||typeof b.service!=='string'||!b.service.trim()||b.service.length>100)return send(res,400,{error:'Invalid request'});const r=db.prepare("INSERT INTO tickets(kind,title,service,priority,state,created,updated,description) VALUES('request',?,?,?,'open',?,?,?)").run(b.title,b.service,'P3',now(),now(),String(b.description||'').slice(0,1000));const id=Number(r.lastInsertRowid);ticketEvent(id,'created','Service request');return send(res,201,db.prepare('SELECT * FROM tickets WHERE id=?').get(id));}
 const ticketMatch=path.match(/^\/tickets\/(\d+)(?:\/(transition))?$/);
 if(ticketMatch){const id=Number(ticketMatch[1]),item=db.prepare('SELECT * FROM tickets WHERE id=?').get(id);if(!item)return send(res,404,{error:'Not found'});if(req.method==='GET'&&!ticketMatch[2])return send(res,200,{...item,events:db.prepare('SELECT * FROM ticket_events WHERE ticket_id=? ORDER BY id').all(id)});if(req.method==='POST'&&ticketMatch[2]){if(item.kind==='incident')return send(res,409,{error:'Incident tickets follow the incident lifecycle'});const b=await read(req);const allowed={open:['in_progress'],in_progress:['resolved'],resolved:['closed'],closed:[]};if(!allowed[item.state]?.includes(b.state))return send(res,409,{error:'Invalid ticket transition'});db.prepare('UPDATE tickets SET state=?,updated=? WHERE id=?').run(b.state,now(),id);ticketEvent(id,b.state,String(b.note||'').slice(0,500));return send(res,200,db.prepare('SELECT * FROM tickets WHERE id=?').get(id));}}

 const m=path.match(/^\/incidents\/(\d+)(?:\/(ack|resolve|ticket))?$/);
 if(m){const id=Number(m[1]),i=db.prepare('SELECT * FROM incidents WHERE id=?').get(id);if(!i)return send(res,404,{error:'Not found'});if(req.method==='GET'&&!m[2])return send(res,200,{...i,timeline:db.prepare('SELECT * FROM timeline WHERE incident_id=? ORDER BY id').all(id)});
 if(req.method==='POST'){const b=await read(req);if(m[2]==='ack'&&i.state==='triggered'){db.prepare("UPDATE incidents SET state='acknowledged',acked=?,updated=? WHERE id=?").run(now(),now(),id);log(id,'acknowledged',String(b.actor||'operator'));syncTicket(id,'in_progress');}else if(m[2]==='resolve'&&i.state!=='resolved'){db.prepare("UPDATE incidents SET state='resolved',resolved=?,updated=? WHERE id=?").run(now(),now(),id);log(id,'resolved',String(b.note||'Manual recovery'));syncTicket(id,'resolved');}else if(m[2]==='ticket'&&typeof b.ticket==='string'){db.prepare('UPDATE incidents SET external_ticket=?,updated=? WHERE id=?').run(b.ticket.slice(0,128),now(),id);log(id,'ticket_linked',b.ticket.slice(0,128));}else return send(res,409,{error:'Invalid transition'});return send(res,200,db.prepare('SELECT * FROM incidents WHERE id=?').get(id));}}
 if(path==='/kpis'&&req.method==='GET'){const all=db.prepare('SELECT * FROM incidents').all();const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;return send(res,200,{total:all.length,active:all.filter(i=>i.state!=='resolved').length,acknowledged:all.filter(i=>i.acked).length,resolved:all.filter(i=>i.resolved).length,mtta_seconds:avg(all.filter(i=>i.acked).map(i=>(Date.parse(i.acked)-Date.parse(i.opened))/1000)),mttr_seconds:avg(all.filter(i=>i.resolved).map(i=>(Date.parse(i.resolved)-Date.parse(i.opened))/1000))});}
 return send(res,404,{error:'Not found'});
 }catch(e){console.error('request error',e.message);return send(res,400,{error:'Invalid request'});}});
server.listen(Number(process.env.PORT||8090),process.env.BIND_HOST||'0.0.0.0',()=>console.log('Incident Hub listening'));

