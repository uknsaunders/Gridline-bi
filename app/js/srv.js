'use strict';
/* just_bi served from a just_bi server: sign-in, invitations, the contents page, opening encrypted reports, and Manage for authors */
const SRV_VIEWS=['signin','srvsetup','srvinvite','manage'];
async function srvApi(base,token,p,method='GET',body,bin){
  const o={method,headers:{}};if(token)o.headers.Authorization='Bearer '+token;
  if(body instanceof Uint8Array){o.body=body;o.headers['Content-Type']='application/octet-stream'}else if(body!==undefined){o.body=JSON.stringify(body);o.headers['Content-Type']='application/json'}
  let r;try{r=await fetch(base+p,o)}catch(e){throw Error('Can’t reach the server'+(base?' at '+base:''))}
  if(!r.ok){let m='';try{m=(await r.json()).error}catch(e){}const er=Error(m||('Server error '+r.status));er.status=r.status;throw er}
  return bin?new Uint8Array(await r.arrayBuffer()):r.json()}
const sapi=(p,m,b,bin)=>srvApi('',window.SRV.token,p,m,b,bin);
/* keep the unlocked private key on this device (as a non-exportable key) when "remember me" is ticked */
async function keyStore(k,v){try{return await kv(k,v)}catch(e){return null}}

/* ---------- reports published to a folder (no server): files/*.js call JB_FOLDER(...) ---------- */
const FOLDER={got:{},wait:{}};
window.JB_FOLDER=o=>{const k=o.kind==='file'?o.id:o.kind;FOLDER.got[k]=o;const w=FOLDER.wait[k];if(w){delete FOLDER.wait[k];w(o)}};
function folderLoad(name){if(FOLDER.got[name])return Promise.resolve(FOLDER.got[name]);
  return new Promise((ok,no)=>{const sc=document.createElement('script');FOLDER.wait[name]=ok;sc.src='files/'+encodeURIComponent(name)+'.js?v='+Date.now();
    sc.onerror=()=>{delete FOLDER.wait[name];no(Error(`Couldn’t find files/${name}.js next to this page. Was the folder moved or only partly copied?`))};document.head.appendChild(sc)})}
const fkey=()=>'justbi.folder.'+(SRV.contentsAll?.wsid||'x');
async function folderBoot(){window.SRV={folder:true,token:null,me:null,priv:null,contents:null,ds:null,reps:{},access:null,msg:''};document.body.classList.add('srvmode');
  M=blankModel();ensureWorkspace();S=blankSec();resetView();R.pub=true;R.locked=true;
  try{SRV.contentsAll=await folderLoad('contents')}catch(e){SRV.msg=e.message;R.view='signin';SRV.broken=true;return render()}
  if(SRV.contentsAll.plain){SRV.me={id:'*',name:'',role:'viewer'};SRV.priv='plain';return srvHome()}
  try{const rem=JSON.parse(localStorage.getItem(fkey())||'null');if(rem){const k=await keyStore('fpriv:'+SRV.contentsAll.wsid+':'+rem.id);if(k){SRV.me=rem;SRV.priv=k;return srvHome()}}}catch(e){}
  R.view='signin';render()}
function folderContents(){const c=SRV.contentsAll,me=SRV.me.id;return{...c,sections:c.sections.map(s=>({...s,tiles:s.tiles.filter(t=>c.plain||(!t.hidden&&(t.users||[]).includes(me))).map(({users,...t})=>({...t,ok:true}))})).filter(s=>s.tiles.length)}}
async function srvBytes(id){if(SRV.folder){const o=await folderLoad(id);return JBC.unb64(o.b64)}return sapi('/api/files/'+id+'/mine','GET',undefined,true)}

/* ---------- start ---------- */
async function srvBoot(){if(window.JUSTBI_FOLDER)return folderBoot();window.SRV={token:null,me:null,priv:null,contents:null,ds:null,reps:{},access:null,msg:''};document.body.classList.add('srvmode');
  if(new URLSearchParams(location.search).has('embed'))document.body.classList.add('embed');
  M=blankModel();ensureWorkspace();S=blankSec();resetView();R.pub=true;R.locked=true;
  let m;if(m=/^\/setup\/([\w-]+)$/.exec(location.pathname)){SRV.setupToken=m[1];R.view='srvsetup';return render()}
  if(m=/^\/invite\/([\w-]+)$/.exec(location.pathname)){SRV.inviteToken=m[1];R.view='srvinvite';try{SRV.invitee=await sapi('/api/invite/check','POST',{token:m[1]})}catch(e){SRV.msg=e.message}return render()}
  const tok=localStorage.getItem('justbi.token')||sessionStorage.getItem('justbi.token');
  if(tok){SRV.token=tok;try{SRV.me=await sapi('/api/me');SRV.priv=await keyStore('priv:'+SRV.me.id)||null}catch(e){SRV.token=null}}
  if(SRV.token&&SRV.priv)return srvHome();if(SRV.token&&SRV.me){SRV.unlockOnly=true}R.view='signin';render()}
async function srvSignedIn(r,pw,remember,priv){SRV.token=r.token;SRV.me=r.me;SRV.priv=priv||await JBC.unlock(pw,r.me.saltEnc,r.me.encPriv);
  (remember?localStorage:sessionStorage).setItem('justbi.token',r.token);if(remember)await keyStore('priv:'+r.me.id,SRV.priv);
  if(location.pathname!=='/'){history.replaceState(null,'','/'+location.search+location.hash)}SRV.msg='';return srvHome()}
async function srvHome(){if(SRV.folder){SRV.contents=folderContents();const h=location.hash;if(/^#\/r\//.test(h)){lastHash=null;return srvRoute(h)}R.view='contents';return render()}
  try{SRV.contents=await sapi('/api/contents')}catch(e){if(e.status===401)return srvSignOut();SRV.contents={title:'Reports',sections:[]};SRV.msg=e.message}
  const h=location.hash;if(/^#\/r\//.test(h)){lastHash=null;return srvRoute(h)}if(h==='#/manage'&&SRV.me.role==='author')return srvManage();R.view='contents';render()}
async function srvSignOut(){if(SRV.folder){if(SRV.contentsAll?.plain)return;localStorage.removeItem(fkey());if(SRV.me)await keyStore('fpriv:'+SRV.contentsAll.wsid+':'+SRV.me.id,null);Object.assign(SRV,{me:null,priv:null,contents:null,ds:null,reps:{},access:null});M=blankModel();ensureWorkspace();R.view='signin';try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}return render()}
  localStorage.removeItem('justbi.token');sessionStorage.removeItem('justbi.token');if(SRV.me)await keyStore('priv:'+SRV.me.id,null);
  Object.assign(SRV,{token:null,me:null,priv:null,contents:null,ds:null,reps:{},access:null,unlockOnly:false});M=blankModel();ensureWorkspace();R.view='signin';try{history.replaceState(null,'','/'+location.search)}catch(e){}render()}

/* ---------- opening a report ---------- */
function assemble(o){const m=o.sections.m;if(!m)throw Object.assign(Error('no access'),{status:403});const tables={},have=new Set(Object.keys(o.sections));
  for(const t of m.tables)tables[t.name]={name:t.name,cols:t.cols.map(c=>({...c})),rows:[],auto:!!t.auto,src:''};
  for(const X of m.rowsecs){const sec=o.sections[X];if(!sec)continue;for(const[T,rows]of Object.entries(sec)){if(!tables[T])continue;
    for(const[cid,[t,c,x]]of Object.entries(m.colsecs))if(x===X&&t===T&&o.sections[cid]){const vals=o.sections[cid];rows.forEach((r,i)=>{r[c]=vals[i]})}
    for(const r of rows)tables[T].rows.push(r)}}
  const hidden=new Set(m.restricted.filter(k=>!Object.entries(m.colsecs).some(([cid,[t,c]])=>`${t}[${c}]`===k&&have.has(cid))));
  return{m,tables,hidden}}
async function srvDataset(){const id=SRV.contents.dataset;if(SRV.ds?.id===id)return SRV.ds;const b=await srvBytes(id);SRV.ds={id,...assemble(await JBC.open(b,SRV.me.id,SRV.priv))};return SRV.ds}
async function srvReport(rid){if(SRV.reps[rid])return SRV.reps[rid];const b=await srvBytes('rp_'+rid),o=await JBC.open(b,SRV.me.id,SRV.priv),r=o.sections.r;if(!r)throw Object.assign(Error('no access'),{status:403});
  const pages=r.pages.map(id=>o.sections[id]).filter(Boolean);return SRV.reps[rid]={id:rid,name:r.name,desc:r.desc||'',theme:r.theme,pages}}
async function srvOpenReport(rid,pid,filters){if(!SRV.priv)return;showBusy('Opening report…');
  try{const ds=await srvDataset(),rep=await srvReport(rid),m=ds.m;
    if(!M.reports||M.cur!==rid||M.tables!==ds.tables){
      M={name:SRV.contents.title,tables:ds.tables,rels:m.rels.map(normRel),measures:m.measures.map(x=>({...x})),calcs:m.calcs||[],pages:rep.pages,dataVer:(M.dataVer||1)+1,theme:rep.theme,layout:{},reports:[rep],cur:rid,contents:{title:'',sections:[]},loadedAt:m.loadedAt};
      for(const P of rep.pages){P.fmt=P.fmt||{};migrateLayout(P);P.visuals.forEach(normVis)}
      SRV.access={author:false,rows:null,pages:new Set(rep.pages.map(p=>p.id)),hidden:ds.hidden,roles:[]};computeCalcs();R.sel={};R.drill=null;R.dd=null}
    R.page=pid&&rep.pages.some(p=>p.id===pid)?pid:(rep.pages.find(p=>!p.hidden&&!p.tooltip)||rep.pages[0])?.id;
    if(pid&&filters)R.slicers[pid]=slFrom({[pid]:filters})[pid];R.view='report';R.mode='web';hideBusy();render()}
  catch(e){hideBusy();if(SRV.folder&&e.name==='OperationError'){toast('Your sign-in code has changed. Please sign in again.');return srvSignOut()}if(e.status!==403)console.error(e);if(SRV.contents&&(e.status===403||e.status===404||R.view!=='report')){R.view='contents';lastHash='#/';try{history.replaceState(null,'',location.pathname+location.search+'#/')}catch(er){}render()}toast(e.status===403?(SRV.folder?'You don’t have access to this report.':'Your access to this report hasn’t been set up yet. The author needs to publish or give access.'):'Couldn’t open the report: '+e.message);if(e.status===401)srvSignOut()}}
function srvRoute(h){let m;if(!SRV.priv)return;if(!h||h==='#/'||h==='#'){R.view='contents';return render()}
  if(h==='#/manage'&&SRV.me?.role==='author')return srvManage();
  if(m=/^#\/r\/([^/]+)\/?([^/?]*)/.exec(h))return srvOpenReport(m[1],m[2]||null)}
function showBusy(t){let b=$('#busy');if(!b){b=document.createElement('div');b.id='busy';document.body.appendChild(b)}b.textContent=t;b.hidden=false}
function hideBusy(){const b=$('#busy');if(b)b.hidden=true}
function srvUserStrip(){if(!window.SRV?.me)return'';return`<div class="cuser"><span>${esc(SRV.me.name)}</span>${SRV.me.role==='author'&&!SRV.folder?'<button class="lnk" data-a="srvmanage">Manage</button>':''}${SRV.priv==='plain'?'':'<button class="lnk" data-a="srvout">Sign out</button>'}</div>`}

/* ---------- sign-in, first author, invitations ---------- */
function authCard(title,inner,foot=''){return`<div class="authw"><form class="authc" data-form="${R.view}" autocomplete="on"><div class="brand big"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#1240e0"/><path d="M7 17v-5M12 17V7M17 17v-8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg><span>just_bi</span></div><h1>${title}</h1>${SRV.msg?`<div class="banner warn">${esc(SRV.msg)}</div>`:''}${inner}</form>${foot}</div>`}
const fld_=(id,l,type='text',ac='',v='')=>`<label class="full">${l}<input id="${id}" name="${id}" type="${type}" autocomplete="${ac}" value="${esc(v)}" required></label>`;
function srvRender(){
  if(R.view==='signin'&&SRV.folder)return SRV.broken?authCard('Reports',''):authCard(esc(SRV.contentsAll?.title||'Sign in'),`<p class="note">Sign in with your email address and the sign-in code you were sent.</p>${fld_('em','Email','email','username',SRV.lastEmail||'')}${fld_('pw','Sign-in code','password','current-password')}<label class="chk"><input type="checkbox" id="rem" checked> Remember me on this computer</label><button class="btn pri" type="submit">Sign in</button>`);
  if(R.view==='signin')return SRV.unlockOnly?authCard('Welcome back',`<p class="note">Enter your password to unlock your reports on this device.</p>${fld_('pw','Password','password','current-password')}<label class="chk"><input type="checkbox" id="rem" checked> Remember me on this device</label><button class="btn pri" type="submit">Unlock</button><button class="lnk" type="button" data-a="srvout">Use a different account</button>`)
    :authCard('Sign in',`${fld_('em','Email','email','username',SRV.lastEmail||'')}${fld_('pw','Password','password','current-password')}<label class="chk"><input type="checkbox" id="rem" checked> Remember me on this device</label><button class="btn pri" type="submit">Sign in</button><p class="note">Your password unlocks your reports on this device. It is never sent to the server, so it can’t be reset there: ask whoever invited you for a new invitation if you forget it.</p>`);
  if(R.view==='srvsetup')return authCard('Set up this server',`<p class="note">Create the first author account. Authors publish reports from the just_bi app and manage who can see them.</p>${fld_('nm','Your name','text','name')}${fld_('em','Email','email','username')}${fld_('pw','Password (at least 10 characters)','password','new-password')}${fld_('pw2','Password again','password','new-password')}<button class="btn pri" type="submit">Create account</button>`);
  if(R.view==='srvinvite')return SRV.invitee?authCard('Hello '+esc(SRV.invitee.name),`<p class="note">You’ve been invited to view reports as <b>${esc(SRV.invitee.email)}</b>. Choose a password. It unlocks your reports on your devices and is never sent to the server.</p>${fld_('pw','Password (at least 10 characters)','password','new-password')}${fld_('pw2','Password again','password','new-password')}<label class="chk"><input type="checkbox" id="rem" checked> Remember me on this device</label><button class="btn pri" type="submit">Set password and continue</button>`):authCard('Invitation',`<p>${esc(SRV.msg||'Checking…')}</p>`);
  if(R.view==='manage')return manageHTML();return''}
document.addEventListener('submit',async e=>{const f=e.target.closest('form[data-form]');if(!f||!window.SRV)return;e.preventDefault();const v=id=>f.querySelector('#'+id)?.value||'',rem=!!f.querySelector('#rem')?.checked,btn=f.querySelector('button[type=submit]');
  const busy=t=>{btn.disabled=true;btn.textContent=t};SRV.msg='';
  try{if(f.dataset.form==='signin'&&SRV.folder){SRV.lastEmail=v('em');busy('Signing in…');const us=(await folderLoad('users')).users,h=await JBC.sha256(new TextEncoder().encode(v('em').trim().toLowerCase())),u=us.find(x=>x.h===h);
      let priv=null;if(u){try{priv=await JBC.unlock(v('pw').trim().toUpperCase(),u.saltEnc,u.encPriv)}catch(e){}}if(!priv)throw Error('That email address and sign-in code don’t match');
      SRV.me={id:u.id,name:u.name,role:'viewer'};SRV.priv=priv;if(rem){localStorage.setItem(fkey(),JSON.stringify(SRV.me));await keyStore('fpriv:'+SRV.contentsAll.wsid+':'+u.id,priv)}SRV.msg='';return srvHome()}
    if(f.dataset.form==='signin'){if(SRV.unlockOnly){busy('Unlocking…');const priv=await JBC.unlock(v('pw'),SRV.me.saltEnc,SRV.me.encPriv);SRV.unlockOnly=false;return srvSignedIn({token:SRV.token,me:SRV.me},null,rem,priv)}
      SRV.lastEmail=v('em');busy('Signing in…');const s=await sapi('/api/salts?u='+encodeURIComponent(v('em'))),auth=await JBC.authProof(v('pw'),s.saltAuth),r=await sapi('/api/login','POST',{u:v('em'),auth,remember:rem});return srvSignedIn(r,v('pw'),rem)}
    if(v('pw').length<10)throw Error('Use at least 10 characters for the password');if(v('pw')!==v('pw2'))throw Error('The two passwords don’t match');busy('Creating your keys…');const a=await JBC.newAccount(v('pw'));
    if(f.dataset.form==='srvsetup'){const r=await sapi('/api/setup','POST',{token:SRV.setupToken,name:v('nm'),email:v('em'),saltAuth:a.saltAuth,saltEnc:a.saltEnc,auth:a.auth,pub:a.pub,encPriv:a.encPriv});return srvSignedIn(r,null,true,a.priv)}
    if(f.dataset.form==='srvinvite'){const r=await sapi('/api/invite/accept','POST',{token:SRV.inviteToken,saltAuth:a.saltAuth,saltEnc:a.saltEnc,auth:a.auth,pub:a.pub,encPriv:a.encPriv,remember:rem});return srvSignedIn(r,null,rem,a.priv)}}
  catch(er){SRV.msg=er.message==='The operation failed for an operation-specific reason'||er.name==='OperationError'?'That password is wrong':er.message;render()}});

/* ---------- Manage (authors) ---------- */
async function grantPending(api,meId,priv){const pend=await api('/api/pending'),hdr={},by={};let n=0;
  for(const x of pend){const k=x.file+':'+x.v;if(!hdr[k])hdr[k]=(await api('/api/files/'+x.file+'/header?v='+x.v)).header;const g=await JBC.grant(hdr[k],meId,priv,x.pub,x.secs);
    if(Object.keys(g).length){(by[k]=by[k]||{file:x.file,v:x.v,grants:{}}).grants[x.user]=g;n++}}
  for(const b of Object.values(by))await api('/api/files/'+b.file+'/grants','POST',{v:b.v,grants:b.grants});return n}
async function srvManage(){R.view='manage';SRV.mg=SRV.mg||{};showBusy('Loading…');
  try{const[u,f,p,l,c]=await Promise.all([sapi('/api/users'),sapi('/api/files'),sapi('/api/pending'),sapi('/api/log?n=150'),sapi('/api/contents?raw=1')]);Object.assign(SRV.mg,{users:u,files:f,pending:p,log:l,contents:c})}
  catch(e){toast(e.message)}hideBusy();try{if(location.hash!=='#/manage')history.pushState(null,'','#/manage');lastHash='#/manage'}catch(e){}render()}
function manageHTML(){const g=SRV.mg||{},users=g.users||[],files=g.files||[],name=id=>users.find(u=>u.id===id)?.name||id,fname=id=>files.find(f=>f.id===id)?.name||id,dt=s=>s?new Date(s).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
  const pendU=[...new Set((g.pending||[]).map(x=>x.user))];
  return`<div class="cnt mg"><header class="chead"><div><h1>Manage</h1><p>Who can see what, published versions and activity. Add people and change their roles in the just_bi app, then publish.</p></div><div class="cuser"><button class="lnk" data-a="home">Back to reports</button><button class="lnk" data-a="srvout">Sign out</button></div></header>
  ${pendU.length?`<div class="banner warn"><b>${pendU.length} ${pendU.length===1?'person has':'people have'} accepted an invitation and ${pendU.length===1?'is':'are'} waiting for access:</b> ${pendU.map(name).map(esc).join(', ')}. <button class="btn sm pri" data-a="mggrant">Give access</button></div>`:''}
  <section class="doc"><h2>People</h2><div class="scroll"><table class="gt"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last signed in</th><th></th></tr></thead><tbody>${users.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role}</td><td>${u.status==='active'?'Active':'Invited'}${pendU.includes(u.id)?' · waiting for access':''}</td><td>${dt(u.last)}</td>
    <td class="row">${u.id!==SRV.me.id?`<button class="btn sm" data-a="mginvite" data-id="${u.id}">${u.status==='active'?'Reset access…':'New invite link'}</button><button class="btn sm" data-a="mgdel" data-id="${u.id}">Remove</button>`:'<span class="note">you</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${g.link?`<div class="banner"><b>Invitation link for ${esc(g.link.name)}</b> (valid for 14 days): <input class="linkbox" readonly value="${esc(g.link.url)}"> <button class="btn sm" data-a="copylink" data-v="${esc(g.link.url)}">Copy</button> <a class="btn sm" href="mailto:${esc(g.link.email)}?subject=${encodeURIComponent('Your reports')}&body=${encodeURIComponent('You have been invited to view reports. Open this link to choose your password:\n\n'+g.link.url)}">Email…</a></div>`:''}</section>
  <section class="doc"><h2>Published files</h2><div class="scroll"><table class="gt"><thead><tr><th>Name</th><th>Kind</th><th>Version</th><th>Published</th><th>Data as at</th><th>Shown</th><th></th></tr></thead><tbody>${files.map(f=>{const cur=f.versions.find(v=>v.v===f.current);return`<tr><td>${esc(f.name)}</td><td>${f.kind==='dataset'?'Dataset':'Report'}</td>
    <td><select data-a="mgver" data-id="${f.id}">${f.versions.map(v=>`<option value="${v.v}"${v.v===f.current?' selected':''}>v${v.v} · ${dt(v.at)}</option>`).join('')}</select></td><td>${dt(cur?.at)}</td><td>${cur?.asOf?dt(cur.asOf):'—'}</td>
    <td>${f.kind==='report'?`<label class="chk"><input type="checkbox" data-a="mghide" data-id="${f.id}"${f.hidden?'':' checked'}> visible</label>`:''}</td><td></td></tr>`}).join('')}</tbody></table></div><p class="note">Choosing an earlier version restores it for everyone straight away.</p></section>
  <section class="doc"><h2>Contents page</h2>${(g.contents?.sections||[]).map(s=>`<h3>${esc(s.name)}</h3><ol class="mglist">${s.tiles.map((t,i)=>`<li class="${t.hidden?'hid':''}"><span>${esc(t.title||fname('rp_'+t.report))}</span><span class="row"><button class="mini" data-a="mgtile" data-s="${s.id}" data-i="${i}" data-d="-1" title="Move up">▲</button><button class="mini" data-a="mgtile" data-s="${s.id}" data-i="${i}" data-d="1" title="Move down">▼</button><button class="btn sm" data-a="mgtile" data-s="${s.id}" data-i="${i}" data-d="hide">${t.hidden?'Show':'Hide'}</button></span></li>`).join('')}</ol>`).join('')||'<p class="note">Nothing published yet.</p>'}</section>
  <section class="doc"><h2>Activity</h2><div class="scroll"><table class="gt"><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>${(g.log||[]).map(x=>`<tr><td>${dt(x.at)}</td><td>${esc(name(x.user))}</td><td>${esc({open:'Opened',publish:'Published',login:'Signed in',joined:'Accepted invitation',invite:'Invited',grant:'Gave access to',restore:'Restored',removed:'Removed',setup:'Set up the server'}[x.ev]||x.ev)} ${x.file?esc(fname(x.file))+(x.v?' v'+x.v:''):''}${x.users?' for '+x.users.map(name).map(esc).join(', '):''}</td></tr>`).join('')}</tbody></table></div></section></div>`}
async function manageClick(a,d){const g=SRV.mg;
  switch(a){
    case'srvmanage':srvManage();return true;
    case'srvout':srvSignOut();return true;
    case'mggrant':{showBusy('Giving access…');try{const n=await grantPending(sapi,SRV.me.id,SRV.priv);toast('Gave access to '+n+' file'+(n===1?'':'s'))}catch(e){toast(e.message)}hideBusy();srvManage();return true}
    case'mginvite':{const u=g.users.find(x=>x.id===d.id);if(u.status==='active'&&!confirm(`Reset ${u.name}’s access? They’ll need to choose a new password from a new invitation, and you’ll need to give them access again.`))return true;
      try{const r=await sapi('/api/users','POST',{id:u.id,name:u.name,email:u.email,reinvite:u.status==='active'});g.link={name:u.name,email:u.email,url:r.inviteUrl}}catch(e){toast(e.message)}srvManage();return true}
    case'mgdel':{const u=g.users.find(x=>x.id===d.id);if(!confirm(`Remove ${u.name}? They won’t be able to sign in. Republish to change the keys for everything they could open.`))return true;try{await sapi('/api/users/'+d.id,'DELETE')}catch(e){toast(e.message)}srvManage();return true}
    case'mgtile':{const s=g.contents.sections.find(x=>x.id===d.s),i=+d.i;if(d.d==='hide')s.tiles[i].hidden=!s.tiles[i].hidden;else{const j=i+(+d.d);if(j<0||j>=s.tiles.length)return true;[s.tiles[i],s.tiles[j]]=[s.tiles[j],s.tiles[i]]}
      try{await sapi('/api/contents','PUT',g.contents);SRV.contents=await sapi('/api/contents')}catch(e){toast(e.message)}render(true);return true}
    case'copylink':copyText(d.v).then(()=>toast('Link copied'));return true}
  return false}
async function manageChange(a,d,el){if(a==='mgver'){try{await sapi('/api/files/'+d.id+'/current','POST',{v:+el.value});SRV.ds=null;SRV.reps={};toast('Restored v'+el.value)}catch(e){toast(e.message)}srvManage();return true}
  if(a==='mghide'){try{await sapi('/api/files/'+d.id+'/hidden','POST',{hidden:!el.checked});SRV.contents=await sapi('/api/contents')}catch(e){toast(e.message)}return true}return false}
document.addEventListener('click',e=>{if(!window.SRV)return;const t=e.target.closest('[data-a]');if(!t||t.tagName==='INPUT'||t.tagName==='SELECT')return;if(['srvmanage','srvout','mggrant','mginvite','mgdel','mgtile','copylink'].includes(t.dataset.a)){e.stopImmediatePropagation();manageClick(t.dataset.a,t.dataset)}},true);
document.addEventListener('change',e=>{if(!window.SRV)return;const t=e.target;if(['mgver','mghide'].includes(t.dataset?.a)){e.stopImmediatePropagation();manageChange(t.dataset.a,t.dataset,t)}},true);
