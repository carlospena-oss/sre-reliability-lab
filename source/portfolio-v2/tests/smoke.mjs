import { chromium } from '@playwright/test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+sep))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const chrome=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined);
const browser=await chromium.launch({headless:true,executablePath:chrome});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(12000);
 await page.route('https://**',r=>r.abort());
 await page.goto('http://127.0.0.1:'+server.address().port+'/?lang=es');
 await page.locator('.react-flow__node').first().waitFor({timeout:15000});
 assert.equal(await page.locator('.react-flow__node').count(),11);
 await page.getByRole('tab',{name:'Catálogo de servicios'}).click();
 assert.equal(await page.locator('.v2-table tbody tr').count(),11);
 console.log('Catalog loaded');await page.getByRole('button',{name:'Zabbix',exact:true}).click();console.log('Zabbix selected');
 assert.equal(await page.locator('.v2-inspector h3').textContent(),'Zabbix');
 assert.equal(await page.locator('.v2-inspector a').first().getAttribute('href'),'http://127.0.0.1:8082/');
 await page.getByRole('tab',{name:'Mapa de dependencias'}).click();
 await page.locator('#language').selectOption('pt');
 await page.getByRole('tab',{name:'Mapa de dependências'}).waitFor();
 await page.locator('#lab-fault').click();assert.equal(await page.locator('#lab-http').textContent(),'503');
 await page.locator('#lab-ack').click();await page.locator('#lab-restore').click();assert.equal(await page.locator('#lab-http').textContent(),'201');
 await page.locator('.theme-toggle').click();
 await page.locator('.v2-chart canvas').first().waitFor();
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.screenshot({path:'../data/portfolio-v2-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth,undefined,{timeout:5000}).catch(async()=>{const offenders=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>{const b=el.getBoundingClientRect();return b.right>innerWidth+1&&b.width>0&&!el.closest('.react-flow,.v2-catalog')}).slice(0,12).map(el=>[el.tagName,el.className?.baseVal||el.className,Math.round(el.getBoundingClientRect().right)]));throw Error('Mobile overflow: '+JSON.stringify(offenders))});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.screenshot({path:'../data/portfolio-v2-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS: 11 graph nodes, catalog, inspector link, languages, graph/chart, simulation, theme, no mobile overflow or page errors');
}finally{await browser.close();server.close()}


