import { DatabaseSync } from 'node:sqlite';
import { randomBytes,createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const hash=x=>createHash('sha256').update(x).digest('hex');
const token=()=>randomBytes(32).toString('base64url');
const validEmail=x=>typeof x==='string'&&x.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(x);
export function createEmailAuth({directory,publicUrl,deliver,now=Date.now}){
  const origin=new URL(publicUrl).origin;if(!origin.startsWith('https://'))throw Error('LAB_PUBLIC_URL must be HTTPS');
  mkdirSync(directory,{recursive:true});
  const db=new DatabaseSync(directory+'/auth.db');
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS links(digest TEXT PRIMARY KEY,email TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY,verified_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,email TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS rate(key TEXT PRIMARY KEY,window INTEGER NOT NULL,count INTEGER NOT NULL);`);
  const limit=(key,max)=>{const time=now(),window=Math.floor(time/900000);db.prepare('DELETE FROM rate WHERE window<?').run(window-1);db.prepare('INSERT INTO rate(key,window,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window').run(hash(key),window);return db.prepare('SELECT count FROM rate WHERE key=?').get(hash(key)).count<=max;};
  const purge=()=>{db.prepare('DELETE FROM links WHERE expires<=?').run(now());db.prepare('DELETE FROM sessions WHERE expires<=?').run(now());};
  const cookie=req=>String(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('lab_session='))?.slice(12)||'';
  function verified(req){purge();const value=cookie(req);return value.length===43&&!!db.prepare('SELECT email FROM sessions WHERE digest=? AND expires>?').get(hash(value),now());}
  async function request(email,ip){purge();if(!validEmail(email))return false;email=email.toLowerCase();if(!limit('ip:'+ip,12)||!limit('email:'+email,3))return false;const code=token();db.prepare('DELETE FROM links WHERE email=?').run(email);db.prepare('INSERT INTO links VALUES(?,?,?)').run(hash(code),email,now()+900000);
    try{await deliver({email,url:origin+'/api/auth/verify?token='+encodeURIComponent(code)});}catch{db.prepare('DELETE FROM links WHERE digest=?').run(hash(code));return false;}return true;
  }
  function confirm(code){purge();if(typeof code!=='string'||code.length!==43)return null;const row=db.prepare('DELETE FROM links WHERE digest=? AND expires>? RETURNING email').get(hash(code),now());if(!row)return null;
    db.prepare('INSERT OR IGNORE INTO accounts VALUES(?,?)').run(row.email,now());const session=token();db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),row.email,now()+8*3600000);return 'lab_session='+session+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800';
  }
  function logout(req){const value=cookie(req);if(value)db.prepare('DELETE FROM sessions WHERE digest=?').run(hash(value));return 'lab_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';}
  return {request,confirm,verified,logout,origin,close:()=>db.close()};
}
export function sendmailDelivery(from){
 if(!validEmail(from))throw Error('LAB_MAIL_FROM must be a valid sender');
 return ({email,url})=>new Promise((resolve,reject)=>{
   const child=spawn('/usr/sbin/sendmail',['-t','-i'],{stdio:['pipe','ignore','ignore']});
   child.on('error',reject);child.stdin.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Mail delivery failed')));
   child.stdin.end('From: '+from+'\r\nTo: '+email+'\r\nSubject: Reliability Lab - confirm access\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nConfirm your lab access within 15 minutes:\r\n'+url+'\r\nIf you did not ask for this email, ignore it.\r\n');
   setTimeout(()=>child.kill(),10000).unref();
 });
}
