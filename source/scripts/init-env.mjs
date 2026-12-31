import {randomBytes} from 'node:crypto';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
if(existsSync('.env'))throw new Error('.env already exists; refusing to overwrite');
const content=readFileSync('.env.example','utf8').replaceAll('CHANGE_ME',()=>randomBytes(24).toString('hex'));
writeFileSync('.env',content,{mode:0o600,flag:'wx'});mkdirSync('data',{recursive:true});
const token=content.match(/^WEBHOOK_TOKEN=(.+)$/m)[1];writeFileSync('data/alert-token',token+'\n',{mode:0o644});
console.log('Created .env and data/alert-token. Keep both private.');
