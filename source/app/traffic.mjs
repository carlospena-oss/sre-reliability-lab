const url=process.env.CHECKOUT_URL||'http://checkout:8080';
const token=process.env.DEMO_TOKEN;
const delay=Number(process.env.TRAFFIC_INTERVAL_MS||3000);
if(!token)throw new Error('DEMO_TOKEN required');
async function tick(){try{const r=await fetch(`${url}/api/orders`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({sku:'DEMO-01',quantity:1}),signal:AbortSignal.timeout(5000)});console.log(JSON.stringify({source:'synthetic',status:r.status}));}catch(e){console.log(JSON.stringify({source:'synthetic',status:'unreachable'}));}setTimeout(tick,delay);}
tick();
