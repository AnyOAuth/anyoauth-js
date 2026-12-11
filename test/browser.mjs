import assert from 'node:assert/strict';
import {startLogin,getProfile,logout,SDKError} from '../index.js';
const profile={subject:'usr_test',provider:'google',providerSubject:'123',name:null,username:null,email:null,emailVerified:false,avatarUrl:null};
const originalFetch=globalThis.fetch,originalLocation=globalThis.location;
const calls=[];let result=Response.json(profile),assigned;
globalThis.location={origin:'https://app.example',href:'https://app.example/',assign:url=>{assigned=url;}};
globalThis.fetch=async(url,init)=>{calls.push({url,init});return result.clone();};
try {
  startLogin('google');assert.equal(assigned,'https://app.example/auth/login/google');
  startLogin('github','/api/auth');assert.equal(assigned,'https://app.example/api/auth/login/github');
  assert.throws(()=>startLogin('other'),SDKError);
  for(const authUrl of ['https://evil.example/auth','//evil.example/auth','/auth?returnTo=evil','/auth#x','https://user:secret@app.example/auth','/auth\\evil'])assert.throws(()=>startLogin('google',authUrl),SDKError);
  for(const authUrl of ['',null,'/auth'+String.fromCharCode(1),'/'+ 'x'.repeat(2050),'ftp://app.example/auth','http://public.example/auth','http://[invalid'])assert.throws(()=>startLogin('google',authUrl),SDKError);
  assert.deepEqual(await getProfile(),profile);assert.equal(calls.at(-1).url,'https://app.example/auth/profile');assert.equal(calls.at(-1).init.credentials,'same-origin');assert.equal(calls.at(-1).init.redirect,'error');
  result=Response.json({error:'unauthorized'},{status:401});assert.equal(await getProfile(),null);
  result=Response.json({subject:'forged'});await assert.rejects(getProfile(),error=>error.code==='protocol_error');
  result=Response.json({error:'unavailable'},{status:503});await assert.rejects(getProfile(),error=>error.status===503);
  result=new Response(null,{status:204});await logout();assert.equal(calls.at(-1).url,'https://app.example/auth/logout');assert.equal(calls.at(-1).init.method,'POST');assert.equal(calls.at(-1).init.credentials,'same-origin');
  result=Response.json({error:'forbidden'},{status:403});await assert.rejects(logout(),error=>error.status===403);
  globalThis.fetch=async()=>{throw new Error('transport');};await assert.rejects(getProfile(),error=>error.code==='transport_error');await assert.rejects(logout(),error=>error.code==='transport_error');
  await assert.rejects(logout('/auth?invalid'),SDKError);
  await assert.rejects(getProfile('/auth?invalid'),SDKError);
  globalThis.location=undefined;assert.throws(()=>startLogin('google','https://app.example/auth'),SDKError);
  globalThis.fetch=async()=>Response.json(profile);assert.deepEqual(await getProfile('http://127.0.0.1/auth'),profile);
  console.log('PASS browser helpers: backend redirects, same-origin credentials, signed-out state, response validation, logout and errors');
}finally{globalThis.fetch=originalFetch;if(originalLocation===undefined)delete globalThis.location;else globalThis.location=originalLocation;}
