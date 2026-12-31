import {readFileSync} from 'node:fs';
const env=Object.fromEntries(readFileSync('.env','utf8').trim().split(/\r?\n/).map(l=>l.split('=')));
const mode=process.argv[2]||'error';const seconds=Number(process.argv[3]||120);
const response=await fetch('http://127.0.0.1:8080/admin/fault',{method:'POST',headers:{Authorization:`Bearer ${env.ADMIN_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({mode,seconds})});
console.log(response.status,await response.text());if(!response.ok)process.exitCode=1;
