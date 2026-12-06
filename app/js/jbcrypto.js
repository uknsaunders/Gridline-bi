'use strict';
/* just_bi encrypted files (.jbd dataset, .jbr report) and user keys.
   File: "JBF1" | uint32 header length | header JSON | sections.
   Each section is AES-256-GCM encrypted (gzip first) with its own random key.
   header.keys[user][section] = that key wrapped with the user's RSA-OAEP public key.
   Passwords never leave the device: one PBKDF2 derivation signs in, a different one unlocks the private key.
   Works in browsers and in Node 18+ (globalThis.crypto). */
(function(root){
const C=globalThis.crypto||(typeof require==='function'?require('crypto').webcrypto:null),SUB=C.subtle,enc=new TextEncoder(),dec=new TextDecoder(),MAGIC='JBF1',ITER=310000;
const b64=u=>{u=u instanceof Uint8Array?u:new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rand=n=>C.getRandomValues(new Uint8Array(n));
async function gz(u,inflate){if(typeof CompressionStream==='undefined')return u;const s=new Blob([u]).stream().pipeThrough(inflate?new DecompressionStream('gzip'):new CompressionStream('gzip'));return new Uint8Array(await new Response(s).arrayBuffer())}
/* ---------- passwords and user keys ---------- */
async function pbkdf(pw,salt,info){const k=await SUB.importKey('raw',enc.encode(info+':'+pw),'PBKDF2',false,['deriveBits']);return new Uint8Array(await SUB.deriveBits({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},k,256))}
async function authProof(pw,saltAuth){return[...await pbkdf(pw,unb64(saltAuth),'auth')].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function encKey(pw,saltEnc){return SUB.importKey('raw',await pbkdf(pw,unb64(saltEnc),'enc'),'AES-GCM',false,['encrypt','decrypt'])}
async function aesSeal(key,data){const iv=rand(12),ct=new Uint8Array(await SUB.encrypt({name:'AES-GCM',iv},key,data)),o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return o}
async function aesOpen(key,data){return new Uint8Array(await SUB.decrypt({name:'AES-GCM',iv:data.subarray(0,12)},key,data.subarray(12)))}
const RSA={name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
/* new account: returns what the server stores (no secrets) plus the unlocked private key */
async function newAccount(pw){const saltAuth=b64(rand(16)),saltEnc=b64(rand(16)),kp=await SUB.generateKey(RSA,true,['encrypt','decrypt']);
  const pub=b64(await SUB.exportKey('spki',kp.publicKey)),pk=new Uint8Array(await SUB.exportKey('pkcs8',kp.privateKey)),encPriv=b64(await aesSeal(await encKey(pw,saltEnc),pk));
  const priv=await SUB.importKey('pkcs8',pk,{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt']);
  return{saltAuth,saltEnc,auth:await authProof(pw,saltAuth),pub,encPriv,priv}}
async function unlock(pw,saltEnc,encPriv){const pk=await aesOpen(await encKey(pw,saltEnc),unb64(encPriv));return SUB.importKey('pkcs8',pk,{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt'])}
async function rewrap(pw,newPw,a){/* change password: same key pair, new salts */const pk=await aesOpen(await encKey(pw,a.saltEnc),unb64(a.encPriv)),saltAuth=b64(rand(16)),saltEnc=b64(rand(16));
  return{saltAuth,saltEnc,auth:await authProof(newPw,saltAuth),encPriv:b64(await aesSeal(await encKey(newPw,saltEnc),pk))}}
const pubKey=s=>SUB.importKey('spki',unb64(s),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
async function wrapFor(pubB64,raw){return b64(await SUB.encrypt({name:'RSA-OAEP'},await pubKey(pubB64),raw))}
async function unwrap(priv,w){return new Uint8Array(await SUB.decrypt({name:'RSA-OAEP'},priv,unb64(w)))}
/* ---------- container ---------- */
function pack(header,blobs){const hb=enc.encode(JSON.stringify(header)),total=8+hb.length+blobs.reduce((n,b)=>n+b.length,0),o=new Uint8Array(total);
  o.set(enc.encode(MAGIC));new DataView(o.buffer).setUint32(4,hb.length,true);o.set(hb,8);let p=8+hb.length;for(const b of blobs){o.set(b,p);p+=b.length}return o}
function readHeader(bytes){bytes=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(dec.decode(bytes.subarray(0,4))!==MAGIC)throw Error('Not a just_bi encrypted file');
  const n=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true);return{header:JSON.parse(dec.decode(bytes.subarray(8,8+n))),body:8+n,bytes}}
/* build: sections [{id,data}] ; access {userId:{pub,secs:[ids]}} */
async function build(meta,sections,access,opt={}){const keys={},blobs=[],secs=[];let off=0;
  for(const s of sections){const raw=rand(32),k=await SUB.importKey('raw',raw,'AES-GCM',false,['encrypt']),pt=await gz(enc.encode(JSON.stringify(s.data))),ct=await aesSeal(k,pt);
    keys[s.id]=raw;secs.push({id:s.id,off,len:ct.length});off+=ct.length;blobs.push(ct)}
  const kr={};if(opt.plain)kr['*']=Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,b64(v)]));/* open to anyone who has the file */
  else for(const[u,a]of Object.entries(access||{})){if(!a.pub)continue;kr[u]={};for(const id of a.secs)if(keys[id])kr[u][id]=await wrapFor(a.pub,keys[id])}
  return{bytes:pack({...meta,fmt:1,plain:!!opt.plain,sections:secs,keys:kr},blobs),keys}}
/* server side: keep only what one user can open */
function trimFor(bytes,user,extra){const{header,body,bytes:b}=readHeader(bytes),kr={...(header.keys?.[user]||{}),...(extra||{})},secs=header.sections.filter(s=>kr[s.id]);let off=0;
  const ns=secs.map(s=>{const o={id:s.id,off,len:s.len};off+=s.len;return o});return pack({...header,sections:ns,keys:{[user]:kr}},secs.map(s=>b.subarray(body+s.off,body+s.off+s.len)))}
/* viewer: decrypt every section the user holds a key for */
async function open(bytes,user,priv){const{header,body,bytes:b}=readHeader(bytes),kr=header.plain?header.keys['*']:header.keys?.[user]||{},out={};
  for(const s of header.sections){if(!kr[s.id])continue;const k=await SUB.importKey('raw',header.plain?unb64(kr[s.id]):await unwrap(priv,kr[s.id]),'AES-GCM',false,['decrypt']);
    out[s.id]=JSON.parse(dec.decode(await gz(await aesOpen(k,b.subarray(body+s.off,body+s.off+s.len)),true)))}return{header,sections:out}}
/* author: re-wrap section keys the author holds for another user's public key */
async function grant(header,author,priv,pubB64,secIds){const kr=header.keys?.[author]||{},o={};for(const id of secIds){if(!kr[id])continue;o[id]=await wrapFor(pubB64,await unwrap(priv,kr[id]))}return o}
async function sha256(bytes){return[...new Uint8Array(await SUB.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')}
const api={b64,unb64,newAccount,unlock,rewrap,authProof,build,readHeader,trimFor,open,grant,wrapFor,sha256,pack};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.JBC=api})(typeof window!=='undefined'?window:globalThis);
