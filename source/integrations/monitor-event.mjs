// Normalizes a Zabbix / Pandora problem or recovery into the Incident Hub contract.
// Usage: node integrations/monitor-event.mjs zabbix stable-id firing checkout critical "HTTP failed"
const [source,key,status,service,severity,summary]=process.argv.slice(2);
if(!['zabbix','pandora'].includes(source)||!key||!['firing','resolved'].includes(status)||!service||!['critical','warning','info'].includes(severity)||!summary||!process.env.WEBHOOK_TOKEN)throw new Error('Required: source key firing|resolved service severity summary; WEBHOOK_TOKEN');
const response=await fetch((process.env.HUB_URL||'http://127.0.0.1:8090')+'/hooks/alerts',{method:'POST',headers:{Authorization:`Bearer ${process.env.WEBHOOK_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({alerts:[{fingerprint:`${source}:${key}`,status,labels:{source,service,severity,alertname:`${source}-event`},annotations:{summary}}]})});
console.log(response.status,await response.text());if(!response.ok)process.exitCode=1;
