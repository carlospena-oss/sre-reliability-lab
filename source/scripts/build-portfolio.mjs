// Generate the single-file GitHub Pages artifact with CSS, locale catalog and verified evidence embedded.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const html=read('portfolio/index.html');
const css=read('portfolio/style.css');
const evidence=JSON.stringify(JSON.parse(read('portfolio/evidence/native-drill.json'))).replaceAll('<','\\u003c');
const js=read('portfolio/i18n.js').replace('const embeddedEvidence = null;',`const embeddedEvidence = ${evidence};`);
const lab=read('portfolio/lab.js');
const topology=read('portfolio/topology.js');
const result=html.replace('<link rel="stylesheet" href="style.css">',()=>`<style>\n${css}\n</style>`).replace('<script src="i18n.js"></script>',()=>`<script>\n${js}\n</script>`).replace('<script src="lab.js"></script>',()=>`<script>\n${lab}\n</script>`).replace('<script src="topology.js"></script>',()=>`<script>\n${topology}\n</script>`);
if(result.includes('src="lab.js"')||result.includes('src="i18n.js"')||result.includes('href="style.css"')||!result.includes('const embeddedEvidence = {'))throw Error('Failed to inline assets');
mkdirSync('data/github-public',{recursive:true});writeFileSync('data/github-public/index.html',result,'utf8');
console.log('Generated data/github-public/index.html');

