import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const path=url.pathname.replace(/^\/sre-reliability-lab(?=\/)/,'');const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+sep))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const chrome=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined);
const browser=await chromium.launch({headless:true,executablePath:chrome});
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:900}});const page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(12000);
 await page.route('https://**',r=>r.abort());
 await page.goto('http://127.0.0.1:'+server.address().port+'/sre-reliability-lab/?lang=es');
 await page.locator('.react-flow__node').first().waitFor({timeout:15000});
 assert.equal(await page.locator('.react-flow__node').count(),11);
 const reports=[];
 async function audit(name){const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();reports.push({name,violations:result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:result.incomplete.map(v=>v.id)});console.log(name+': '+(result.violations.map(v=>v.id+': '+v.nodes.length).join(', ')||'no violations'))}
 await audit('desktop-dark-map-es');
 await page.getByRole('tab',{name:'Catálogo de servicios'}).click();
 assert.equal(await page.locator('.v2-table tbody tr').count(),11);
 const filter=page.getByRole('searchbox',{name:'Filtrar servicios'});await filter.fill('zabbix');assert.equal(await page.locator('.v2-table tbody tr').count(),1);await filter.fill('xyz-no-match');assert.equal(await page.locator('.v2-table tbody tr').count(),0);await filter.fill('');
 await page.locator('.theme-toggle').click();await audit('desktop-light-catalog-es');await page.locator('.theme-toggle').click();
 console.log('Catalog loaded');await page.getByRole('button',{name:'Zabbix',exact:true}).click();console.log('Zabbix selected');
 assert.equal(await page.locator('.v2-inspector h3').textContent(),'Zabbix');
 assert.equal(await page.locator('.v2-inspector a').first().getAttribute('href'),'http://127.0.0.1:8082/');
 await page.getByRole('tab',{name:'Mapa de dependencias'}).click();
 await page.locator('#language').selectOption('pt');
 await page.getByRole('tab',{name:'Mapa de dependências'}).waitFor();
 assert.ok((await page.locator('.hero h1').textContent()).includes('Engenharia de confiabilidade'));
 await page.locator('#lab-fault').click();assert.equal(await page.locator('#lab-http').textContent(),'503');
 await page.locator('#lab-ack').click();await page.locator('#lab-restore').click();assert.equal(await page.locator('#lab-http').textContent(),'201');
 await page.locator('.theme-toggle').click();
 await page.locator('.v2-chart canvas').first().waitFor();
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.screenshot({path:'../data/portfolio-v2-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth,undefined,{timeout:5000}).catch(async()=>{const offenders=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>{const b=el.getBoundingClientRect();return b.right>innerWidth+1&&b.width>0&&!el.closest('.react-flow,.v2-catalog')}).slice(0,12).map(el=>[el.tagName,el.className?.baseVal||el.className,Math.round(el.getBoundingClientRect().right)]));throw Error('Mobile overflow: '+JSON.stringify(offenders))});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await audit('mobile-light-map-pt');
 await writeFile('../data/portfolio-v2-accessibility.json',JSON.stringify(reports,null,2));
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.screenshot({path:'../data/portfolio-v2-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS: 11 graph nodes, catalog, inspector link, languages, graph/chart, simulation, theme, no mobile overflow or page errors');
}finally{await browser.close();server.close()}







