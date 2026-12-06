'use strict';
/* Publish view (author's app): connect to a just_bi server, invite people, encrypt and upload the dataset, reports and contents */
const PUB={url:'',token:null,me:null,priv:null,info:null,users:[],files:[],pending:[],busy:'',msg:'',links:{},log:[]};
const papi=(p,m,b,bin)=>srvApi(PUB.url,PUB.token,p,m,b,bin);
const normUrl=u=>String(u||'').trim().replace(/\/+$/,'').replace(/^(?!https?:\/\/)/,'https://').replace(/^https:\/\/(localhost|127\.0\.0\.1)/,'http://$1');
async function pubConnect(url){PUB.url=normUrl(url);PUB.msg='';PUB.info=null;PUB.busy='Connecting…';render(true);
  try{PUB.info=await srvApi(PUB.url,null,'/api/info');M.publish={...(M.publish||{}),url:PUB.url};dirty();
    const tok=localStorage.getItem('justbi.pub.'+PUB.url);if(tok){PUB.token=tok;try{PUB.me=await papi('/api/me');PUB.priv=await keyStore('pubpriv:'+PUB.url+':'+PUB.me.id)||null}catch(e){PUB.token=null;PUB.me=null}}
    if(PUB.me&&PUB.priv)await pubRefresh()}catch(e){PUB.msg=e.message}PUB.busy='';render(true)}
async function pubRefresh(){if(PUB.me?.role!=='author')return;const[u,f,p]=await Promise.all([papi('/api/users'),papi('/api/files'),papi('/api/pending')]);Object.assign(PUB,{users:u,files:f,pending:p})}
async function pubSignedIn(r,priv,remember){PUB.token=r.token;PUB.me=r.me;PUB.priv=priv;if(remember){localStorage.setItem('justbi.pub.'+PUB.url,r.token);await keyStore('pubpriv:'+PUB.url+':'+r.me.id,priv)}
  if(r.me.role!=='author'){PUB.msg='That account can view reports but can’t publish. Sign in as an author.';return}await pubRefresh()}
async function pubSignOut(){localStorage.removeItem('justbi.pub.'+PUB.url);if(PUB.me)await keyStore('pubpriv:'+PUB.url+':'+PUB.me.id,null);Object.assign(PUB,{token:null,me:null,priv:null,users:[],files:[],pending:[]});render(true)}

/* ---------- what gets published ---------- */
const dsFileId=()=>{if(!M.dsId){M.dsId=uid('d');dirty()}return'ds_'+M.dsId};
function serverAuthors(){return PUB.users.filter(u=>u.role==='author')}
function datasetPlan(){const T=M.tables,sc=fld(S.col),restricted=[...new Set(S.roles.flatMap(r=>[...r.hidden]))].filter(k=>{const f=fld(k);return f&&T[f.table]&&T[f.table].cols.some(c=>c.name===f.col&&!c.calc)});
  const affected=new Set();if(sc&&T[sc.table]){affected.add(sc.table);M.rels.filter(r=>r.to.table===sc.table).forEach(r=>affected.add(r.from.table))}
  const cols=t=>T[t].cols.filter(c=>!c.calc).map(c=>c.name),strip=(t,rows)=>{const cs=cols(t);return rows.map(r=>{const o={};for(const c of cs)o[c]=r[c]??null;return o})};
  const sections=[],rowsecs=[],colsecs={},pval={};
  const addRows=(id,obj)=>{for(const k of restricted){const f=fld(k);if(!obj[f.table]?.length)continue;const cid='c'+restricted.indexOf(k)+'_'+id;sections.push({id:cid,data:obj[f.table].map(r=>r[f.col]??null)});colsecs[cid]=[f.table,f.col,id];obj[f.table].forEach(r=>delete r[f.col])}
    sections.push({id,data:obj});rowsecs.push(id)};
  addRows('s',Object.fromEntries(Object.keys(T).filter(t=>!affected.has(t)).map(t=>[t,strip(t,T[t].rows)])));
  if(affected.size){const D=T[sc.table],facts=M.rels.filter(r=>r.to.table===sc.table&&r.from.table!==sc.table),used=new Map(facts.map(r=>[r,new Set()]));
    const vals=[...new Set(D.rows.map(r=>r[sc.col]).filter(v=>v!=null&&v!=='').map(String))].sort();
    vals.forEach((v,i)=>{const dim=D.rows.filter(r=>String(r[sc.col])===v),obj={[sc.table]:strip(sc.table,dim)};
      for(const rel of facts){const keys=new Set(dim.map(r=>keyOf(r,rel.to.cols))),F=T[rel.from.table],ix=[];F.rows.forEach((r,j)=>{if(keys.has(keyOf(r,rel.from.cols)))ix.push(j)});ix.forEach(j=>used.get(rel).add(j));obj[rel.from.table]=(obj[rel.from.table]||[]).concat(strip(rel.from.table,ix.map(j=>F.rows[j])))}
      addRows('p'+i,obj);pval['p'+i]=v});
    const un={[sc.table]:strip(sc.table,D.rows.filter(r=>r[sc.col]==null||r[sc.col]===''))};for(const rel of facts){const F=T[rel.from.table];un[rel.from.table]=(un[rel.from.table]||[]).concat(strip(rel.from.table,F.rows.filter((r,j)=>!used.get(rel).has(j))))}
    addRows('pu',un)}
  const m={name:M.name,loadedAt:M.loadedAt||'',tables:Object.values(T).map(t=>({name:t.name,auto:!!t.auto,cols:t.cols.filter(c=>!c.calc).map(c=>({name:c.name,type:c.type}))})),rels:M.rels,
    measures:M.measures.map(({name,expr,fmt,dec})=>({name,expr,fmt,dec})),calcs:M.calcs.map(({table,name,expr})=>({table,name,expr})),rowsecs,colsecs,restricted,dq:{warn:dataWarnCount()}};
  sections.unshift({id:'m',data:m});
  const secsFor=a=>{if(a.none)return[];const rs=['s',...rowsecs.filter(x=>x!=='s'&&(a.rows==null||(x!=='pu'&&a.rows.has(pval[x]))))];return['m',...rs,...Object.entries(colsecs).filter(([,[t,c,x]])=>rs.includes(x)&&!a.hidden.has(`${t}[${c}]`)).map(([id])=>id)]};
  const access={};for(const u of S.users)access[u.id]=secsFor(accessFor(u.id));const all=sections.map(s=>s.id);for(const a of serverAuthors())access[a.id]=all;
  return{id:dsFileId(),sections,access}}
function reportPlan(rep){const sections=[{id:'r',data:{id:rep.id,name:rep.name,desc:rep.desc||'',theme:rep.theme,pages:rep.pages.map((p,i)=>'g'+i)}},...rep.pages.map((p,i)=>({id:'g'+i,data:p}))];
  const access={};for(const u of S.users){const a=accessFor(u.id);if(a.none||!repAllowed(rep,a))continue;access[u.id]=['r',...rep.pages.map((p,i)=>(a.pages==null||a.pages.has(p.id)||p.tooltip)?'g'+i:null).filter(Boolean)]}
  const all=sections.map(s=>s.id);for(const a of serverAuthors())access[a.id]=all;return{id:'rp_'+rep.id,sections,access}}
function contentsPlan(){syncRep();const saved=viewer;viewer='author';const C=localContents();viewer=saved;
  const ok=(t,u)=>{const a=accessFor(u.id),r=M.reports.find(x=>x.id===t.report);return!a.none&&r&&repAllowed(r,a)&&(!t.page||a.pages==null||a.pages.has(t.page))};
  const raw=Object.fromEntries(M.contents.sections.flatMap(s=>s.tiles).map(t=>[t.id,t]));
  return{title:C.title,asOf:M.loadedAt||'',dataset:dsFileId(),dq:{warn:dataWarnCount(),block:dataBlocks().length},sections:C.sections.map(s=>({id:s.id,name:s.name,tiles:s.tiles.map(t=>({id:t.id,report:t.report,page:t.page,filters:t.filters,title:t.title,desc:t.desc,pageName:t.pageName,thumb:t.thumb,hidden:t.hidden,users:S.users.filter(u=>ok(raw[t.id],u)).map(u=>u.id)}))}))}}
async function planHash(plan){return JBC.sha256(new TextEncoder().encode(JSON.stringify([plan.sections,Object.fromEntries(Object.entries(plan.access).map(([k,v])=>[k,[...v].sort()]))])))}

/* ---------- publishing ---------- */
async function doPublish(force){const blocks=dataBlocks();if(blocks.length){toast('Fix the blocking data checks first');return}
  PUB.busy='Preparing…';PUB.msg='';render(true);const done=[],skipped=[];
  try{await pubRefresh();
    const plans=[datasetPlan(),...M.reports.map(reportPlan)];M.pubHash=M.pubHash||{};const intended={};
    for(const pl of plans){intended[pl.id]=pl.access;const h=await planHash(pl),exists=PUB.files.some(f=>f.id===pl.id);
      if(!force&&exists&&M.pubHash[pl.id]===h){skipped.push(pl.id);continue}
      PUB.busy='Encrypting '+(pl.id.startsWith('ds_')?'the dataset':M.reports.find(r=>'rp_'+r.id===pl.id)?.name)+'…';render(true);
      const access={};for(const[u,secs]of Object.entries(pl.access)){const pub=await userPub(u);if(pub)access[u]={pub,secs}}
      const rep=M.reports.find(r=>'rp_'+r.id===pl.id),{bytes}=await JBC.build({kind:pl.id.startsWith('ds_')?'dataset':'report',id:pl.id,name:rep?rep.name:M.name+' (data)',asOf:M.loadedAt||'',created:new Date().toISOString()},pl.sections,access);
      PUB.busy='Uploading '+(bytes.length/1024).toFixed(0)+' KB…';render(true);await papi('/api/files/'+pl.id,'PUT',bytes);M.pubHash[pl.id]=h;done.push(pl.id)}
    await papi('/api/access','PUT',intended);await papi('/api/contents','PUT',contentsPlan());
    PUB.busy='Checking access…';render(true);const n=await grantPending(papi,PUB.me.id,PUB.priv);
    M.publish={...(M.publish||{}),url:PUB.url,at:new Date().toISOString()};dirty();await pubRefresh();
    PUB.msg=`Published ${done.length?done.length+' file'+(done.length===1?'':'s'):'the contents page'}${skipped.length?` (${skipped.length} unchanged)`:''}${n?`, and gave ${n} waiting ${n===1?'person':'people'} access`:''}.`}
  catch(e){console.error(e);PUB.msg='Publishing stopped: '+e.message}PUB.busy='';render(true)}
async function userPub(id){if(id===PUB.me.id)return PUB.me.pub;const u=PUB.users.find(x=>x.id===id&&x.status==='active');return u?.pub||null}
async function pubInvite(uids){const out=[];for(const id of uids){const u=S.users.find(x=>x.id===id);if(!u?.email){toast('Add an email address for '+(u?.name||id)+' first');continue}
    try{const r=await papi('/api/users','POST',{id:u.id,name:u.name,email:u.email});if(r.inviteUrl)PUB.links[u.id]=r.inviteUrl;out.push(u.name)}catch(e){toast(u.name+': '+e.message)}}
  await pubRefresh();render(true);if(out.length)toast('Invitation links ready for '+out.join(', '))}

/* ---------- view ---------- */
function embedCode(hash){return`<iframe src="${PUB.url}/?embed=1${hash||''}" width="100%" height="760" style="border:0" allowfullscreen title="Reports"></iframe>`}
function renderPublish(){if((M.publish?.target||'server')==='folder')return renderFolderPublish();if(PUB.url===''&&M.publish?.url&&!PUB.tried){PUB.tried=true;setTimeout(()=>pubConnect(M.publish.url),0)}
  const conn=!!(PUB.me&&PUB.priv&&PUB.me.role==='author'),blocks=dataBlocks();
  let h=`<div class="doc">${pubTargetHTML()}<p class="lead">Publishing encrypts the dataset and each report on this computer and uploads them to your just_bi server. The server stores them but can’t open them: each person gets keys only for the rows, columns and pages their roles allow, and the server only sends them those parts.</p>
    ${PUB.busy?`<div class="banner">${esc(PUB.busy)}</div>`:''}${PUB.msg?`<div class="banner${/stopped|wrong|can’t|isn’t/i.test(PUB.msg)?' warn':''}">${esc(PUB.msg)}</div>`:''}
    <h3>1. Server</h3>`;
  if(!PUB.info)h+=`<form class="row" data-pform="connect"><input id="purl" type="url" placeholder="https://reports.example.com" value="${esc(PUB.url||M.publish?.url||'')}" style="min-width:320px" required><button class="btn pri" type="submit">Connect</button></form><p class="note">Run the just_bi server (see <b>server/README.md</b> in the repo) on any host, then enter its address.</p>`;
  else if(PUB.info.setup&&!PUB.me)h+=`<p>Connected to <b>${esc(PUB.url)}</b>. This server has no accounts yet: create the first author account. The setup code is printed in the server’s console.</p>
    <form class="form" data-pform="setup"><label>Setup code<input id="pcode" required></label><label>Your name<input id="pname" required></label><label>Email<input id="pem" type="email" required autocomplete="username"></label><label>Password (10+ characters)<input id="ppw" type="password" required autocomplete="new-password"></label><label>Password again<input id="ppw2" type="password" required autocomplete="new-password"></label><button class="btn pri" type="submit">Create author account</button></form>`;
  else if(!conn)h+=`<p>Connected to <b>${esc(PUB.url)}</b>. <button class="lnk" data-a="pubdisc">Change server</button></p>${PUB.me&&!PUB.priv?'<p class="note">Enter your password to unlock your publishing key on this computer.</p>':''}
    <form class="form" data-pform="login"><label>Email<input id="pem" type="email" value="${esc(PUB.me?.email||'')}" required autocomplete="username"></label><label>Password<input id="ppw" type="password" required autocomplete="current-password"></label><label class="chk"><input type="checkbox" id="prem" checked> Remember on this computer</label><button class="btn pri" type="submit">Sign in</button></form>`;
  else h+=`<p>Signed in to <b>${esc(PUB.url)}</b> as <b>${esc(PUB.me.name)}</b> (author). <button class="lnk" data-a="pubout">Sign out</button> · <button class="lnk" data-a="pubdisc">Change server</button> · <a href="${esc(PUB.url)}/" target="_blank" rel="noopener">Open the contents page</a></p>`;
  h+='</div>';if(!conn)return h;
  /* people */
  const su=id=>PUB.users.find(u=>u.id===id),pend=new Set(PUB.pending.map(p=>p.user));
  h+=`<div class="doc"><h3 style="margin-top:0">2. People</h3><p class="note">People and their roles come from <b>Security</b>. Add an email address, then send them their invitation link. Their password never leaves their device; once they’ve chosen one, publishing (or <b>Give access</b>) hands them their keys.</p>
    <div class="scroll"><table class="gt"><thead><tr><th>Name</th><th>Email</th><th>Sees</th><th>On the server</th><th></th></tr></thead><tbody>${S.users.map(u=>{const a=accessFor(u.id),s=su(u.id);
      return`<tr><td>${esc(u.name)}</td><td><input class="pemail" data-a="pemail" data-id="${u.id}" type="email" value="${esc(u.email||'')}" placeholder="name@example.com"></td><td class="note">${a.none?'nothing (no role)':(a.rows==null?'all rows':[...a.rows].join(', '))+' · '+(a.pages==null?'all':a.pages.size)+' pages'}</td>
        <td>${!s?'Not invited':s.status==='active'?(pend.has(u.id)?'Joined · waiting for access':'Active'):'Invited'}</td><td class="row">${!s||s.status!=='active'?`<button class="btn sm" data-a="pubinv" data-id="${u.id}"${u.email?'':' disabled'}>${s?'New link':'Invite'}</button>`:''}${PUB.links[u.id]?`<button class="btn sm" data-a="copylink2" data-v="${esc(PUB.links[u.id])}">Copy link</button><a class="btn sm" href="mailto:${esc(u.email)}?subject=${encodeURIComponent('Your reports')}&body=${encodeURIComponent('You have been invited to view reports. Open this link to choose your password:\n\n'+PUB.links[u.id])}">Email…</a>`:''}</td></tr>`}).join('')}</tbody></table></div>
    <div class="row" style="margin-top:8px"><button class="btn" data-a="pubinvall">Invite everyone with an email address</button>${pend.size?`<button class="btn pri" data-a="pubgrant">Give access to ${pend.size} waiting</button>`:''}</div></div>`;
  /* files */
  const fileRow=(id,name,sub)=>{const f=PUB.files.find(x=>x.id===id),cur=f?.versions.find(v=>v.v===f.current);return`<tr><td><b>${esc(name)}</b><br><span class="note">${esc(sub)}</span></td><td>${f?'v'+f.current+' · '+new Date(cur.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Not published'}</td></tr>`};
  h+=`<div class="doc"><h3 style="margin-top:0">3. Publish</h3>${blocks.length?`<div class="banner warn"><b>Publishing is paused:</b> ${blocks.map(b=>esc(b.table)+' – '+esc(b.label)+': '+esc(b.msg)).join('; ')}. Fix these in <button class="lnk" data-a="view" data-v="data">Data</button>.</div>`:''}
    <table class="gt"><thead><tr><th>File</th><th>On the server</th></tr></thead><tbody>${fileRow(dsFileId(),'Dataset',`${Object.keys(M.tables).length} tables · ${asOfText(M.loadedAt)||'data'}${dataWarnCount()?' · '+dataWarnCount()+' check warnings':''}`)}${M.reports.map(r=>fileRow('rp_'+r.id,r.name,r.pages.length+' pages')).join('')}</tbody></table>
    <div class="row" style="margin-top:10px"><button class="btn pri" data-a="pubgo"${blocks.length||PUB.busy?' disabled':''}>Publish changes</button><button class="btn" data-a="pubgo" data-d="all"${blocks.length||PUB.busy?' disabled':''}>Re-encrypt everything</button></div>
    <p class="note">Only files that changed are uploaded. Every upload uses new keys, so someone you remove can’t open later versions.</p></div>`;
  /* embed */
  const sel=R.pubEmbed||'',[rid,pid]=sel.split('|'),hash=rid?`#/r/${rid}/${pid||''}`:'';
  h+=`<div class="doc"><h3 style="margin-top:0">4. Share and embed</h3><p class="note">Link to the contents page, or paste this into a SharePoint <b>Embed</b> web part or any web page. (In SharePoint a site admin must allow <b>${esc(PUB.url.replace(/^https?:\/\//,''))}</b> under HTML Field Security once.) People sign in inside the frame and see only their own data.</p>
    <label>Show<select data-a="pubembed"><option value="">The contents page</option>${M.reports.map(r=>`<option value="${r.id}|"${sel===r.id+'|'?' selected':''}>${esc(r.name)}</option>${r.pages.filter(p=>!p.hidden&&!p.tooltip).map(p=>`<option value="${r.id}|${p.id}"${sel===r.id+'|'+p.id?' selected':''}>   ${esc(r.name)} · ${esc(p.name)}</option>`).join('')}`).join('')}</select></label>
    <p><b>Link</b><br><input class="linkbox" readonly value="${esc(PUB.url+'/'+hash)}"> <button class="btn sm" data-a="copylink2" data-v="${esc(PUB.url+'/'+hash)}">Copy</button></p>
    <p><b>Embed code</b><br><textarea class="embedbox" readonly rows="3">${esc(embedCode(hash))}</textarea> <button class="btn sm" data-a="copylink2" data-v="${esc(embedCode(hash))}">Copy</button></p>
    <p class="note">Prefer a single file? <button class="lnk" data-a="cmd" data-c="webpage">Export a web page</button> for one person instead (no server; data for the person in View as only).</p></div>`;
  return h}
document.addEventListener('submit',async e=>{const f=e.target.closest('form[data-pform]');if(!f)return;e.preventDefault();const v=id=>f.querySelector('#'+id)?.value||'';
  if(f.dataset.pform==='connect')return pubConnect(v('purl'));
  PUB.msg='';try{
    if(f.dataset.pform==='setup'){if(v('ppw').length<10)throw Error('Use at least 10 characters for the password');if(v('ppw')!==v('ppw2'))throw Error('The passwords don’t match');PUB.busy='Creating your keys…';render(true);
      const a=await JBC.newAccount(v('ppw')),r=await srvApi(PUB.url,null,'/api/setup','POST',{token:v('pcode').trim(),name:v('pname'),email:v('pem'),saltAuth:a.saltAuth,saltEnc:a.saltEnc,auth:a.auth,pub:a.pub,encPriv:a.encPriv});PUB.info.setup=false;await pubSignedIn(r,a.priv,true)}
    if(f.dataset.pform==='login'){PUB.busy='Signing in…';render(true);const s=await srvApi(PUB.url,null,'/api/salts?u='+encodeURIComponent(v('pem'))),r=await srvApi(PUB.url,null,'/api/login','POST',{u:v('pem'),auth:await JBC.authProof(v('ppw'),s.saltAuth),remember:!!f.querySelector('#prem')?.checked});
      const priv=await JBC.unlock(v('ppw'),r.me.saltEnc,r.me.encPriv);await pubSignedIn(r,priv,!!f.querySelector('#prem')?.checked)}}
  catch(er){PUB.msg=er.name==='OperationError'?'That password is wrong':er.message}PUB.busy='';render(true)});
function publishClick(a,d){if(folderClick(a,d))return true;switch(a){
  case'pubdisc':Object.assign(PUB,{url:'',info:null,token:null,me:null,priv:null,tried:true});render(true);return true;
  case'pubout':pubSignOut();return true;
  case'pubinv':pubInvite([d.id]);return true;
  case'pubinvall':pubInvite(S.users.filter(u=>u.email&&!PUB.users.some(x=>x.id===u.id)).map(u=>u.id));return true;
  case'pubgrant':(async()=>{PUB.busy='Giving access…';render(true);try{const n=await grantPending(papi,PUB.me.id,PUB.priv);PUB.msg='Gave access to '+n+' file'+(n===1?'':'s')+'.';await pubRefresh()}catch(e){PUB.msg=e.message}PUB.busy='';render(true)})();return true;
  case'pubgo':doPublish(d.d==='all');return true;
  case'copylink2':copyText(d.v).then(()=>toast('Copied'));return true}return false}
function publishChange(a,d,el){if(folderChange(a,d,el))return true;if(a==='pemail'){const u=S.users.find(x=>x.id===d.id);if(u){pushUndo('pemail');u.email=el.value.trim();dirty();render(true)}return true}
  if(a==='pubembed'){R.pubEmbed=el.value;render(true);return true}return false}

/* ---------- publish to a folder: no server, just files people open from a path or URL ---------- */
function pubTargetHTML(){const t=M.publish?.target||'server';return`<h2 style="margin-top:0">Publish</h2><div class="tgt" role="radiogroup" aria-label="Publish to">
  <button role="radio" data-a="pubtgt" data-v="folder" aria-checked="${t==='folder'}"><b>A folder</b><small>A network share, a OneDrive or SharePoint sync folder, or an intranet web folder. Nothing to install: people open index.html from the folder’s path or address.</small></button>
  <button role="radio" data-a="pubtgt" data-v="server" aria-checked="${t==='server'}"><b>A just_bi server</b><small>Invitations, people choose their own passwords, version history, a Manage page and an activity log. Needs a host.</small></button></div>`}
const FD=()=>{M.publish=M.publish||{};M.publish.folder=M.publish.folder||{path:'',link:'',mode:'signin'};M.publish.codes=M.publish.codes||{};return M.publish.folder};
const CODE_ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(){const r=crypto.getRandomValues(new Uint8Array(12));return[...r].map(x=>CODE_ABC[x%32]).join('').replace(/(.{4})(?!$)/g,'$1-')}
async function makeCode(uid){const code=newCode(),a=await JBC.newAccount(code);M.publish.codes[uid]={code,pub:a.pub,encPriv:a.encPriv,saltEnc:a.saltEnc,at:new Date().toISOString()};dirty();return code}
function folderLink(){const F=FD();if(F.link)return F.link;if(F.path)return F.path.replace(/[\\/]+$/,'')+(F.path.includes('/')&&!F.path.includes('\\')?'/':'\\')+'index.html';return PUB.dirName?PUB.dirName+'/index.html':''}
function codeMail(u,c){const l=folderLink();return`mailto:${encodeURIComponent(u.email)}?subject=${encodeURIComponent('Your reports')}&body=${encodeURIComponent(`You can now view reports.\n\nOpen: ${l||'(the reports folder)'}\nSign in with your email address (${u.email}) and this sign-in code:\n\n${c}\n\nKeep the code private. It only unlocks the reports you are allowed to see.`)}`}
function renderFolderPublish(){const F=FD(),open=F.mode==='open',blocks=dataBlocks(),nat=!!NATIVE?.writeFolder;
  let h=`<div class="doc">${pubTargetHTML()}${PUB.busy?`<div class="banner">${esc(PUB.busy)}</div>`:''}${PUB.msg?`<div class="banner${/stopped|paused/i.test(PUB.msg)?' warn':''}">${esc(PUB.msg)}</div>`:''}
    <h3>1. Folder</h3>${nat?`<div class="row"><input class="fpath" data-a="fpath" value="${esc(F.path)}" placeholder="\\\\fileserver\\Reports  or  C:\\Reports" aria-label="Folder to publish to"><button class="btn" data-a="fbrowse">Browse…</button></div>`
      :`<div class="row"><button class="btn" data-a="fbrowse">${PUB.dir?'Change folder…':'Choose folder…'}</button>${PUB.dir?`<span>Publishing to <b>${esc(PUB.dir.name)}</b></span>`:''}</div><p class="note">Works in Edge and Chrome. In the Windows app you can type a network path instead.</p>`}
    <label class="full" style="display:block;margin-top:10px">Address people will use <span class="note">(optional, used in the email: a path like \\\\fileserver\\Reports\\index.html, or a web address)</span><input class="fpath" data-a="flink" value="${esc(F.link)}" placeholder="${esc(folderLink()||'\\\\fileserver\\Reports\\index.html')}"></label>
    <h3>2. Who can open it</h3>
    <label class="radio"><input type="radio" name="fmode" data-a="fmode" value="signin"${open?'':' checked'}> <span><b>Each person signs in</b> with their email and a sign-in code. The data is encrypted; each person can unlock only the rows, columns and pages their roles allow.</span></label>
    <label class="radio"><input type="radio" name="fmode" data-a="fmode" value="open"${open?' checked':''}> <span><b>Anyone who can open the folder</b>, with no sign-in. Everyone sees all the data and every page, so control access with the folder’s permissions.</span></label></div>`;
  if(!open){const C=M.publish.codes;h+=`<div class="doc"><h3 style="margin-top:0">3. People and sign-in codes</h3><p class="note">People and roles come from <b>Security</b>. Everyone with an email address gets a sign-in code when you publish. Send it with <b>Email…</b>. Codes stay the same when you republish; <b>New code</b> replaces one (republish afterwards).</p>
    <div class="scroll"><table class="gt"><thead><tr><th>Name</th><th>Email</th><th>Sees</th><th>Sign-in code</th><th></th></tr></thead><tbody>${S.users.map(u=>{const a=accessFor(u.id),c=C[u.id],show=PUB.show===u.id;
      return`<tr><td>${esc(u.name)}</td><td><input class="pemail" data-a="pemail" data-id="${u.id}" type="email" value="${esc(u.email||'')}" placeholder="name@example.com"></td><td class="note">${a.none?'nothing (no role)':(a.rows==null?'all rows':[...a.rows].join(', '))+' · '+(a.pages==null?'all':a.pages.size)+' pages'}</td>
        <td>${c?`<code>${show?esc(c.code):'••••-••••-••••'}</code>`:`<span class="note">${u.email?'made when you publish':'add an email first'}</span>`}</td>
        <td class="row">${c?`<button class="btn sm" data-a="fshow" data-id="${u.id}">${show?'Hide':'Show'}</button><button class="btn sm" data-a="copylink2" data-v="${esc(c.code)}">Copy</button>${u.email?`<a class="btn sm" href="${esc(codeMail(u,c.code))}">Email…</a>`:''}<button class="btn sm" data-a="fnew" data-id="${u.id}">New code</button>`:''}</td></tr>`}).join('')}</tbody></table></div></div>`}
  h+=`<div class="doc"><h3 style="margin-top:0">${open?3:4}. Publish</h3>${blocks.length?`<div class="banner warn"><b>Publishing is paused:</b> ${blocks.map(b=>esc(b.table)+' – '+esc(b.label)+': '+esc(b.msg)).join('; ')}.</div>`:''}
    <p class="note">Writes <b>index.html</b> (the contents page), one shortcut page per report (e.g. <b>${esc(safeName(M.reports[0]?.name||'Report'))}.html</b>) for linking straight to a report, and a <b>files</b> folder with the ${open?'':'encrypted '}data. Republishing replaces them; anyone with the page open sees the new data when they reload.</p>
    <div class="row"><button class="btn pri" data-a="fpub"${blocks.length||PUB.busy?' disabled':''}>Publish to folder</button>${nat&&F.path&&F.at?'<button class="btn" data-a="fopen">Open folder</button>':''}</div>
    ${F.at?`<p class="note">Last published ${new Date(F.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}${F.path?' to '+esc(F.path):''}.</p>`:''}
    <p class="note">Opening the page straight from a SharePoint or OneDrive <i>web</i> address won’t work, because SharePoint downloads .html files instead of showing them. Use a synced folder, a network share or an intranet web server.</p></div>`;
  return h}
async function folderWriter(){const F=FD();if(window.JB_TEST_WRITER)return window.JB_TEST_WRITER;
  if(NATIVE?.writeFolder){if(!F.path){const p=await NATIVE.chooseFolder();if(!p)return null;F.path=p;dirty()}return files=>NATIVE.writeFolder({dir:F.path,files,clean:true})}
  if(window.showDirectoryPicker){if(!PUB.dir){try{PUB.dir=await showDirectoryPicker({mode:'readwrite'});PUB.dirName=PUB.dir.name}catch(e){return null}}const root=PUB.dir;
    return async files=>{const sub=await root.getDirectoryHandle('files',{create:true});for(const f of files){const[d,n]=f.name.startsWith('files/')?[sub,f.name.slice(6)]:[root,f.name];const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(f.text);await w.close()}}}
  toast('Publishing to a folder needs the Windows app, or Edge or Chrome');return null}
async function doFolderPublish(){const F=FD(),open=F.mode==='open';if(dataBlocks().length){toast('Fix the blocking data checks first');return}
  const write=await folderWriter();if(!write)return;PUB.busy='Preparing…';PUB.msg='';render(true);
  try{const src=await appSource();if(!src)throw Error('Publishing to a folder needs the Windows app or just_bi.html');
    const people=S.users.filter(u=>u.email);if(!open)for(const u of people)if(!M.publish.codes[u.id]){PUB.busy='Making a sign-in code for '+u.name+'…';render(true);await makeCode(u.id)}
    const saved=PUB.users;PUB.users=[];const plans=[datasetPlan(),...M.reports.map(reportPlan)],files=[];PUB.users=saved;
    for(const pl of plans){const rep=M.reports.find(r=>'rp_'+r.id===pl.id);PUB.busy='Encrypting '+(rep?rep.name:'the dataset')+'…';render(true);const access={};
      if(!open)for(const[u,secs]of Object.entries(pl.access)){const c=M.publish.codes[u];if(c&&people.some(x=>x.id===u))access[u]={pub:c.pub,secs}}
      const{bytes}=await JBC.build({kind:rep?'report':'dataset',id:pl.id,name:rep?rep.name:M.name+' (data)',asOf:M.loadedAt||'',created:new Date().toISOString()},pl.sections,access,{plain:open});
      files.push({name:'files/'+pl.id+'.js',text:`JB_FOLDER({kind:"file",id:${JSON.stringify(pl.id)},b64:"${JBC.b64(bytes)}"});`})}
    const C=contentsPlan();C.wsid=M.dsId;C.plain=open;if(open)C.sections.forEach(s=>{s.tiles=s.tiles.filter(t=>!t.hidden);s.tiles.forEach(t=>delete t.users)});
    files.push({name:'files/contents.js',text:'JB_FOLDER('+JSON.stringify({kind:'contents',...C}).replace(/</g,'\\u003c')+');'});
    if(!open){const us=[];for(const u of people){const c=M.publish.codes[u.id];us.push({h:await JBC.sha256(new TextEncoder().encode(u.email.trim().toLowerCase())),id:u.id,name:u.name,saltEnc:c.saltEnc,encPriv:c.encPriv})}
      files.push({name:'files/users.js',text:'JB_FOLDER('+JSON.stringify({kind:'users',users:us})+');'})}
    files.push({name:'index.html',text:pageHTML(src,C.title||M.name,'window.JUSTBI_FOLDER={};','published locked')});
    const used=new Set(['index']);for(const r of M.reports){let n=safeName(r.name);if(used.has(n.toLowerCase()))n+='-'+r.id.slice(-4);used.add(n.toLowerCase());const u=`index.html#/r/${r.id}/`;
      files.push({name:n+'.html',text:`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(r.name)}</title><meta http-equiv="refresh" content="0;url=${u}"></head><body><script>location.replace(${JSON.stringify(u)}+location.hash.replace(/^#\\/r\\/[^/]+\\//,''))</script><a href="${u}">Open ${esc(r.name)}</a></body></html>`})}
    PUB.busy='Writing '+files.length+' files…';render(true);await write(files);F.at=new Date().toISOString();dirty();
    PUB.msg=`Published ${M.reports.length} report${M.reports.length===1?'':'s'}${open?'':' for '+people.length+' '+(people.length===1?'person':'people')} to ${F.path||PUB.dirName||'the folder'}.${!open&&people.length<S.users.length?' People without an email address can’t sign in.':''}`}
  catch(e){console.error(e);PUB.msg='Publishing stopped: '+e.message}PUB.busy='';render(true)}
function folderClick(a,d){switch(a){
  case'pubtgt':M.publish=M.publish||{};M.publish.target=d.v;dirty();render(true);return true;
  case'fbrowse':(async()=>{const F=FD();if(NATIVE?.chooseFolder){const p=await NATIVE.chooseFolder(F.path);if(p){F.path=p;dirty()}}else if(window.showDirectoryPicker){try{PUB.dir=await showDirectoryPicker({mode:'readwrite'});PUB.dirName=PUB.dir.name}catch(e){}}render(true)})();return true;
  case'fpub':doFolderPublish();return true;
  case'fopen':NATIVE?.openPath(FD().path);return true;
  case'fshow':PUB.show=PUB.show===d.id?null:d.id;render(true);return true;
  case'fnew':(async()=>{const u=S.users.find(x=>x.id===d.id);if(!confirm(`Give ${u.name} a new sign-in code? Their old code stops working after you republish.`))return;PUB.busy='Making a new code…';render(true);await makeCode(d.id);PUB.busy='';PUB.show=d.id;PUB.msg='New code made for '+u.name+'. Publish again so it works, then send it to them.';render(true)})();return true}
  return false}
function folderChange(a,d,el){const F=FD();
  if(a==='fpath'){F.path=el.value.trim();dirty();render(true);return true}
  if(a==='flink'){F.link=el.value.trim();dirty();render(true);return true}
  if(a==='fmode'){F.mode=el.value;dirty();render(true);return true}return false}
