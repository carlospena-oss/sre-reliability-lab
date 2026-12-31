import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createEmailAuth} from '../app/email-auth.mjs';
test('email verification: single-use, expiry, hashed session, rate limit and logout',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'sre-auth-'));let time=Date.now(),mail=[];
 const auth=createEmailAuth({directory,publicUrl:'https://lab.example.test',deliver:async m=>mail.push(m),now:()=>time});
 try{
  assert.equal(await auth.request('invalid','a'),false);
  assert.equal(auth.verified({headers:{}}),false);
  assert.equal(await auth.request('recruiter@example.test','a'),true);
  const code=new URL(mail[0].url).searchParams.get('token');
  const cookie=auth.confirm(code);assert.ok(cookie.includes('HttpOnly; Secure; SameSite=Strict'));
  assert.equal(auth.confirm(code),null);
  const request={headers:{cookie:cookie.split(';')[0]}};assert.equal(auth.verified(request),true);
  auth.logout(request);assert.equal(auth.verified(request),false);
  await auth.request('recruiter@example.test','a');const expired=new URL(mail[1].url).searchParams.get('token');
  time+=900001;assert.equal(auth.confirm(expired),null);
  for(let i=0;i<3;i++)assert.equal(await auth.request('rate@example.test','b'),true);
  assert.equal(await auth.request('rate@example.test','b'),false);
 }finally{auth.close();rmSync(directory,{recursive:true,force:true});}
});
