// Native smoke-test monitor, not a replacement for Prometheus/Alertmanager.
const base=process.env.CHECKOUT_URL||'http://127.0.0.1:8080';
const hub=process.env.HUB_URL||'http://127.0.0.1:8090';
const interval=Number(process.env.PROBE_INTERVAL_MS||3000);
let consecutive=0,open=false;
const token=process.env.DEMO_TOKEN,webhook=process.env.WEBHOOK_TOKEN;
if(!token||!webhook)throw Error('Demo and webhook tokens are required');
async function emit(status,detail){
  const r=await fetch(`${hub}/hooks/alerts`,{method:'POST',headers:{Authorization:`Bearer ${webhook}`,'Content-Type':'application/json'},body:JSON.stringify({alerts:[{status,fingerprint:'native-checkout-probe',labels:{alertname:'NativeCheckoutProbe',service:'checkout',severity:'critical'},annotations:{summary:'Synthetic checkout failed',description:detail}}]}),signal:AbortSignal.timeout(2000)});
  if(!r.ok)throw Error(`Incident webhook HTTP ${r.status}`);
  console.log(JSON.stringify({kind:'incident_notification',status}));
}
async function tick(){
  let status='unreachable';const start=performance.now();
  try{const r=await fetch(`${base}/api/orders`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({sku:'SYNTHETIC-PROBE',quantity:1}),signal:AbortSignal.timeout(2000)});status=r.status;}catch{}
  console.log(JSON.stringify({kind:'synthetic_probe',http_status:status,latency_ms:Math.round(performance.now()-start)}));
  consecutive=status===201?0:consecutive+1;
  try{if(consecutive>=2&&!open){await emit('firing',`Two consecutive failed probes, latest status ${status}`);open=true;}
  if(status===201&&open){await emit('resolved','Synthetic checkout recovered (201)');open=false;}}catch(e){console.error(e.message)}
  setTimeout(tick,interval);
}
tick();
