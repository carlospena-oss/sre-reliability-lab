import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
const original='../portfolio/';
mkdirSync('public/legacy',{recursive:true});mkdirSync('public/evidence',{recursive:true});
for(const file of ['style.css','i18n.js','lab.js','topology.js','ui.js'])copyFileSync(original+file,'public/legacy/'+file);
copyFileSync(original+'evidence/native-drill.json','public/evidence/native-drill.json');
let legacy=readFileSync('public/legacy/i18n.js','utf8');
legacy=legacy.replaceAll('Reliability is','Reliability engineering').replaceAll('by design.','in practice.').replaceAll("'Confiabilidad'","'Ingeniería de confiabilidad'").replaceAll('desde el diseño.','en la práctica.').replaceAll("'Confiabilidade'","'Engenharia de confiabilidade'").replaceAll('desde a concepção.','na prática.');
writeFileSync('public/legacy/i18n.js',legacy);
let html=readFileSync(original+'index.html','utf8').replace('Reliability is<br><em>by design.</em>','Reliability engineering<br><em>in practice.</em>');
html=html.replace('href="style.css"','href="./legacy/style.css"');
for(const name of ['i18n','lab','topology','ui'])html=html.replace('src="'+name+'.js"','src="./legacy/'+name+'.js"');
html=html.replace('<div class="architecture" id="service-topology">','<div id="v2-topology"></div><div class="architecture" id="service-topology">');
html=html.replace('<div id="timeline" class="timeline"></div>','<div id="v2-evidence"></div><div id="timeline" class="timeline"></div>');
html=html.replace('</body>','<script src="./legacy/bridge.js"></script><script type="module" src="/src/main.tsx"></script></body>');
writeFileSync('index.html',html);
writeFileSync('public/legacy/bridge.js',`window.portfolioBridge={getTools:()=>topologyTools, getLang:()=>lang,getSelected:()=>currentTool,select:(key)=>showTool(key)};const v2OriginalShow=showTool;showTool=function(key,focus){v2OriginalShow(key,focus);window.dispatchEvent(new CustomEvent('portfolio-selection',{detail:key}))};`);
console.log('Legacy content copied; v1 remains untouched.');


