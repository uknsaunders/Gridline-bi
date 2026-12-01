'use strict';
/* workspace: several reports sharing one dataset, the contents page, home icon and web addresses */

/* ---------- reports ---------- */
function ensureWorkspace(){
  if(!M.reports||!M.reports.length){const id=uid('rep');M.reports=[{id,name:M.name&&M.name!=='Untitled project'?M.name:'Report 1',desc:'',theme:M.theme,pages:M.pages}];M.cur=id}
  if(!M.reports.some(r=>r.id===M.cur))M.cur=M.reports[0].id;
  const r=curRep();M.pages=r.pages;M.theme=r.theme;
  if(!M.contents)M.contents={title:'',sections:[{id:uid('s'),name:'Reports',tiles:M.reports.map(r=>({id:uid('t'),report:r.id,page:'',title:'',desc:''}))}]};
  M.contents.sections.forEach(s=>s.tiles=s.tiles.filter(t=>M.reports.some(r=>r.id===t.report)))}
const curRep=()=>M.reports?.find(r=>r.id===M.cur);
function syncRep(){const r=curRep();if(r){r.pages=M.pages;r.theme=M.theme}}
function everyPage(){syncRep();return(M.reports||[{pages:M.pages}]).flatMap(r=>r.pages)}
const repOfPage=pid=>M.reports.find(r=>r.pages.some(p=>p.id===pid));
const repAllowed=(r,a)=>a.pages==null||r.pages.some(p=>!p.hidden&&a.pages.has(p.id));
function firstPage(r,a){return(r.pages.find(p=>!p.hidden&&(a.pages==null||a.pages.has(p.id)))||r.pages[0]).id}
function switchReport(id,pid){syncRep();const r=M.reports.find(x=>x.id===id);if(!r)return false;
  if(M.cur!==id){M.cur=id;M.pages=r.pages;M.theme=r.theme;R.editVis=null;R.drill=null;R.sel={};R.dd=null;R.navEdit=false;R.pageAsk=false}
  const a=accessFor(viewer);R.page=pid&&r.pages.some(p=>p.id===pid&&(a.pages==null||a.pages.has(p.id)||p.hidden))?pid:firstPage(r,a);return true}
function newReport(){pushUndo();syncRep();const id=uid('rep'),p=newPage('Page 1'),th=JSON.parse(JSON.stringify(M.theme));
  const r={id,name:'Report '+(M.reports.length+1),desc:'',theme:th,pages:[p]};M.reports.push(r);S.roles.forEach(x=>x.pages.add(p.id));
  (M.contents.sections[0]||M.contents.sections[M.contents.sections.push({id:uid('s'),name:'Reports',tiles:[]})-1]).tiles.push({id:uid('t'),report:id,page:'',title:'',desc:''});
  switchReport(id,p.id);setView('report');R.mode='web';R.edit=true;dirty();return r}
function dupReport(){pushUndo();syncRep();const src=curRep(),c=JSON.parse(JSON.stringify(src)),map={};c.id=uid('rep');c.name=src.name+' (copy)';
  c.pages.forEach(p=>{const n=uid('p');map[p.id]=n;p.id=n;p.visuals.forEach(v=>v.id=uid('v'))});
  c.pages.forEach(p=>p.visuals.forEach(v=>{if(v.drill&&map[v.drill])v.drill=map[v.drill];if(v.tooltip&&map[v.tooltip.split(':')[0]])v.tooltip=map[v.tooltip.split(':')[0]]+':'+v.tooltip.split(':')[1]}));
  S.roles.forEach(r=>src.pages.forEach(p=>{if(r.pages.has(p.id))r.pages.add(map[p.id])}));M.reports.splice(M.reports.indexOf(src)+1,0,c);
  const sec=M.contents.sections.find(s=>s.tiles.some(t=>t.report===src.id))||M.contents.sections[0];if(sec)sec.tiles.push({id:uid('t'),report:c.id,page:'',title:'',desc:''});
  switchReport(c.id);dirty();toast('Duplicated as '+c.name)}
function deleteReport(id){if(M.reports.length<2){toast('A workspace needs at least one report');return}pushUndo();syncRep();const r=M.reports.find(x=>x.id===id);if(!r)return;
  M.reports=M.reports.filter(x=>x!==r);S.roles.forEach(x=>r.pages.forEach(p=>x.pages.delete(p.id)));M.contents.sections.forEach(s=>s.tiles=s.tiles.filter(t=>t.report!==id));
  if(M.cur===id){M.cur=M.reports[0].id;M.pages=M.reports[0].pages;M.theme=M.reports[0].theme;R.page=M.pages[0].id}R.ctile=null;dirty();toast('Deleted '+r.name)}

/* ---------- contents data (local workspace or one loaded from a server) ---------- */
function asOfText(d){if(!d)return'';const t=new Date(d);return isNaN(t)?'':'Data as at '+t.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
function thumbSVG(P){if(!P)return'';const W=320,H=180,k=Math.min(W/P.cw,H/(P.ch||720)),th=curRep()?.theme||M.theme||{},pal=th.palette||['#1240e0'];
  const col=t=>['card','multicard','kpi','gauge'].includes(t)?'#e7ecf6':['table','matrix'].includes(t)?'#eef1f6':t==='slicer'?'#ffffff':t==='text'?'none':t==='image'||t==='shape'?'#e4e7ee':pal[0]+'22';
  const marks=(v,x,y,w,h)=>{if(['bar','column','combo','waterfall','funnel'].includes(v.type)){const n=6;let s='';for(let i=0;i<n;i++){const bh=h*.25+h*.5*Math.abs(Math.sin(i*1.7+v.x));s+=`<rect x="${x+w*.1+i*w*.8/n}" y="${y+h-bh-h*.08}" width="${w*.8/n*.6}" height="${bh}" fill="${pal[i%pal.length]}" opacity=".75"/>`}return s}
    if(['line','area','scatter'].includes(v.type)){let d='';for(let i=0;i<8;i++)d+=(i?'L':'M')+(x+w*.08+i*w*.84/7).toFixed(1)+' '+(y+h*.75-h*.45*Math.abs(Math.sin(i*.9+v.y))).toFixed(1);return`<path d="${d}" fill="none" stroke="${pal[0]}" stroke-width="1.5"/>`}
    if(['pie','treemap','gauge'].includes(v.type)){const r=Math.min(w,h)*.32;return`<circle cx="${x+w/2}" cy="${y+h/2}" r="${r}" fill="none" stroke="${pal[0]}" stroke-width="${r*.5}" stroke-dasharray="${r*2} ${r}"/>`}
    if(['card','kpi','multicard'].includes(v.type))return`<rect x="${x+w*.12}" y="${y+h*.35}" width="${w*.5}" height="${Math.max(3,h*.22)}" rx="2" fill="#9aa6bd"/>`;
    if(['table','matrix'].includes(v.type)){let s='';for(let i=1;i<6;i++)s+=`<rect x="${x+w*.05}" y="${y+i*h/6.5}" width="${w*.9}" height="${Math.max(1.2,h/22)}" fill="#c9d1df"/>`;return s}
    if(v.type==='text')return`<rect x="${x}" y="${y+h*.25}" width="${w*.6}" height="${Math.max(3,h*.18)}" rx="2" fill="#7d8aa3"/>`;return''};
  return`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="${W}" height="${H}" fill="${th.pageBg||'#f3f5f9'}"/>${P.visuals.filter(v=>v.type!=='block').map(v=>{const x=v.x*k,y=v.y*k,w=v.w*k,h=v.h*k;return`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${col(v.type)}" stroke="${v.type==='slicer'?'#c5cddb':'none'}"/>${marks(v,x,y,w,h)}`}).join('')}</svg>`}
/* local: built from the open workspace for the person in View as */
function localContents(){syncRep();const a=accessFor(viewer),reps=Object.fromEntries(M.reports.map(r=>[r.id,r]));
  return{title:M.contents.title||M.name,asOf:M.loadedAt||'',dq:{warn:dataWarnCount()},sections:M.contents.sections.map(s=>({id:s.id,name:s.name,tiles:s.tiles.map(t=>{const r=reps[t.report];if(!r)return null;
    const P=t.page?r.pages.find(p=>p.id===t.page):r.pages.find(p=>p.id===firstPage(r,a)),ok=repAllowed(r,a)&&(!t.page||a.pages==null||a.pages.has(t.page));
    return{id:t.id,report:r.id,page:t.page||'',filters:t.filters||null,title:t.title||(t.page&&P?r.name+' · '+P.name:r.name),desc:t.desc||(t.page?'':r.desc||''),pageName:t.page&&P?P.name:'',thumb:thumbSVG(P),ok,hidden:!!t.hidden}}).filter(Boolean)}))}}
const CW=()=>window.SRV?.contents||localContents();

/* ---------- recent ---------- */
const recentKey=()=>'justbi.recent.'+(window.SRV?.me?.id||viewer);
function getRecent(){try{return JSON.parse(localStorage.getItem(recentKey())||'[]')}catch(e){return[]}}
function pushRecent(rep,pid){if(!rep||!pid)return;const l=getRecent().filter(x=>x.report!==rep);l.unshift({report:rep,page:pid,at:Date.now()});try{localStorage.setItem(recentKey(),JSON.stringify(l.slice(0,6)))}catch(e){}}

/* ---------- contents page ---------- */
function tileHTML(t,o={}){const ed=o.edit;
  return`<div class="ctile${ed&&R.ctile===t.id?' sel':''}${t.hidden?' hid':''}" ${ed?`draggable="true" data-tile="${t.id}" data-a="ctsel" data-id="${t.id}"`:`data-a="copen" data-id="${t.id}" role="link" tabindex="0"`} title="${esc(t.title)}">
    <div class="cthumb">${t.thumb||''}</div><div class="ctx"><b>${esc(t.title)}</b>${t.desc?`<span>${esc(t.desc)}</span>`:''}<small>${t.pageName?'Opens at '+esc(t.pageName)+(t.filters&&Object.keys(t.filters).length?' with filters':''):'Report'}${t.hidden?' · hidden':''}</small></div></div>`}
function renderContents(){const C=CW(),ed=R.cedit&&A.author&&!R.pub&&!window.SRV,q=(R.cq||'').trim().toLowerCase();
  const vis=t=>(ed||(t.ok&&!t.hidden))&&(!q||(t.title+' '+t.desc+' '+(t.pageName||'')).toLowerCase().includes(q));
  const all=C.sections.flatMap(s=>s.tiles),rec=!ed&&!q?getRecent().map(x=>{const t=all.find(t=>t.report===x.report&&t.ok&&!t.hidden&&!t.page);return t?{...t,id:t.id,pageName:''}:null}).filter(Boolean).slice(0,4):[];
  let h=`<div class="cnt"><header class="chead"><div><h1>${ed?`<input class="ctitle" data-a="cset" data-k="title" value="${esc(M.contents.title||'')}" placeholder="${esc(M.name)}">`:esc(C.title||'Reports')}</h1>${C.asOf||C.dq?.warn?`<p>${esc(asOfText(C.asOf))}${C.dq?.warn?`${C.asOf?' · ':''}<span class="dqw">⚠ ${C.dq.warn} data check${C.dq.warn===1?'':'s'} need${C.dq.warn===1?'s':''} attention</span>`:''}</p>`:''}</div>
    <div class="cright">${window.SRV?srvUserStrip():''}<label class="csearch">${ci('zoom')}<input id="cq" type="search" placeholder="Search reports" value="${esc(R.cq||'')}" data-a="cq" aria-label="Search reports"></label></div></header>`;
  if(ed)h+=`<div class="banner">Editing the contents page. Drag tiles to reorder them or move them between sections; select a tile to change its title, description, page and filters.</div>`;
  if(rec.length)h+=`<section class="csec"><h2>Recent</h2><div class="ctiles">${rec.map(t=>tileHTML(t)).join('')}</div></section>`;
  let shown=0;
  for(const s of C.sections){const ts=s.tiles.filter(vis);if(!ts.length&&!ed)continue;shown+=ts.length;
    h+=`<section class="csec" data-sec="${s.id}"><h2>${ed?`<input data-a="csecname" data-id="${s.id}" value="${esc(s.name)}" aria-label="Section name"><button class="mini" data-a="csecmove" data-id="${s.id}" data-d="-1" title="Move section up">▲</button><button class="mini" data-a="csecmove" data-id="${s.id}" data-d="1" title="Move section down">▼</button>${!s.tiles.length?`<button class="mini" data-a="csecdel" data-id="${s.id}" title="Delete empty section">✕</button>`:''}`:esc(s.name)}</h2>
      <div class="ctiles" data-drop="${s.id}">${ts.map(t=>tileHTML(t,{edit:ed})).join('')}${ed&&!ts.length?'<div class="cempty">Drag tiles here</div>':''}</div></section>`}
  if(!shown&&!ed)h+=`<div class="cnone">${q?'No reports match “'+esc(R.cq)+'”.':'There are no reports for you here yet.'}</div>`;
  return h+'</div>'}
function contentsPane(){if(!(R.cedit&&A.author)||window.SRV)return'';const sec=M.contents.sections.find(s=>s.tiles.some(t=>t.id===R.ctile)),t=sec?.tiles.find(x=>x.id===R.ctile);
  const r=t&&M.reports.find(x=>x.id===t.report);
  if(!t||!r)return`<div class="pane-h"><b>Contents</b><span class="note">Select a tile to edit it.</span></div><div class="pbody"><p class="note">Tiles open a report, or one page of it with filters already set. Add a link from a report page with <b>Contents → Add link</b>.</p></div>`;
  syncRep();const fs=t.filters?Object.keys(t.filters).length:0;
  return`<div class="pane-h"><b>Tile</b><span class="note">${esc(r.name)}</span></div><div class="pbody form">
    <label class="full">Title<input data-a="ctset" data-k="title" value="${esc(t.title||'')}" placeholder="${esc(t.page?r.name+' · '+(r.pages.find(p=>p.id===t.page)?.name||''):r.name)}"></label>
    <label class="full">Description<textarea data-a="ctset" data-k="desc" rows="3" placeholder="${esc(r.desc||'What this report shows')}">${esc(t.desc||'')}</textarea></label>
    <label class="full">Section<select data-a="ctset" data-k="section">${M.contents.sections.map(s=>`<option value="${s.id}"${s===sec?' selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label class="full">Report<select data-a="ctset" data-k="report">${M.reports.map(x=>`<option value="${x.id}"${x===r?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
    <label class="full">Opens at<select data-a="ctset" data-k="page"><option value="">First page</option>${r.pages.filter(p=>!p.tooltip).map(p=>`<option value="${p.id}"${t.page===p.id?' selected':''}>${esc(p.name)}${p.hidden?' (hidden)':''}</option>`).join('')}</select></label>
    ${t.page?`<p class="full note">${fs?`Opens with the filters saved from that page.`:'Opens with no filters.'}</p><div class="full row"><button class="btn" data-a="ctfilt" data-d="set">Use the filters set on that page now</button>${fs?'<button class="btn" data-a="ctfilt" data-d="clear">Clear filters</button>':''}</div>`:''}
    <label class="chk full"><input type="checkbox" data-a="ctset" data-k="hidden"${t.hidden?' checked':''}> Hide this tile from viewers</label>
    <div class="full row"><button class="btn" data-a="ctmove" data-d="-1">◀ Move</button><button class="btn" data-a="ctmove" data-d="1">Move ▶</button><button class="btn" data-a="ctdel">Remove tile</button></div>
    <h4 class="full">Report</h4>
    <label class="full">Name<input data-a="repset" data-k="name" data-id="${r.id}" value="${esc(r.name)}"></label>
    <label class="full">Description (used when a tile has none)<textarea data-a="repset" data-k="desc" data-id="${r.id}" rows="2">${esc(r.desc||'')}</textarea></label>
    <div class="full row"><button class="btn" data-a="repopen" data-id="${r.id}">Open report</button><button class="btn" data-a="repdel" data-id="${r.id}">Delete report…</button></div></div>`}
function findTile(id){for(const s of M.contents.sections){const i=s.tiles.findIndex(t=>t.id===id);if(i>=0)return{s,i,t:s.tiles[i]}}return null}
function openTile(id){const t=CW().sections.flatMap(s=>s.tiles).find(x=>x.id===id);if(!t||(!t.ok&&!A.author))return;
  if(window.SRV)return srvOpenReport(t.report,t.page,t.filters);
  switchReport(t.report,t.page||null);if(t.page&&t.filters)R.slicers[t.page]=slFrom({[t.page]:t.filters})[t.page];setView('report');R.mode='web';R.edit=false;render()}
function goHome(){R.dd=null;R.vmenu=null;R.edit=false;R.editVis=null;setView('contents');render()}
function contentsCmd(c){const tl=R.ctile&&findTile(R.ctile);
  switch(c){
    case'cedit':setView('contents');R.cedit=!R.cedit;R.ctile=null;return true;
    case'newrep':newReport();return true;
    case'duprep':dupReport();return true;
    case'newsec':pushUndo();M.contents.sections.push({id:uid('s'),name:'New section',tiles:[]});setView('contents');R.cedit=true;dirty();return true;
    case'addlink':{pushUndo();syncRep();const P=page(R.page),sec=M.contents.sections.find(s=>s.tiles.some(t=>t.report===M.cur))||M.contents.sections[0];
      const t={id:uid('t'),report:M.cur,page:P?.id||'',title:'',desc:'',filters:P?slJSON()[P.id]||null:null};sec.tiles.push(t);setView('contents');R.cedit=true;R.ctile=t.id;dirty();toast('Added a link to '+(P?.name||'this report'));return true}
    case'home':goHome();return true}
  return false}
function contentsClick(a,d,e){const tl=R.ctile&&findTile(R.ctile);
  switch(a){
    case'copen':openTile(d.id);return true;
    case'home':goHome();return true;
    case'ctsel':R.ctile=d.id;render(true);return true;
    case'ctfilt':if(!tl)return true;pushUndo();if(d.d==='clear')delete tl.t.filters;else tl.t.filters=slJSON()[tl.t.page]||null;dirty();render(true);toast(d.d==='clear'?'Filters cleared':'Saved '+(tl.t.filters?Object.keys(tl.t.filters).length:0)+' filter(s) from that page');return true;
    case'ctmove':{if(!tl)return true;const j=tl.i+(+d.d);if(j<0||j>=tl.s.tiles.length)return true;pushUndo();[tl.s.tiles[tl.i],tl.s.tiles[j]]=[tl.s.tiles[j],tl.s.tiles[tl.i]];dirty();render(true);return true}
    case'ctdel':if(!tl)return true;pushUndo();tl.s.tiles.splice(tl.i,1);R.ctile=null;dirty();render(true);return true;
    case'csecmove':{const S2=M.contents.sections,i=S2.findIndex(s=>s.id===d.id),j=i+(+d.d);if(j<0||j>=S2.length)return true;pushUndo();[S2[i],S2[j]]=[S2[j],S2[i]];dirty();render(true);return true}
    case'csecdel':pushUndo();M.contents.sections=M.contents.sections.filter(s=>s.id!==d.id);dirty();render(true);return true;
    case'repopen':switchReport(d.id);setView('report');R.edit=false;render();return true;
    case'repdel':if(confirm('Delete this report and its pages? You can undo this.')){deleteReport(d.id);render()}return true;
    case'repsel':return false}
  return false}
function contentsChange(a,d,el){const tl=R.ctile&&findTile(R.ctile);
  switch(a){
    case'cset':pushUndo('ctitle');M.contents.title=el.value;dirty();return true;
    case'csecname':{pushUndo('csec'+d.id);const s=M.contents.sections.find(x=>x.id===d.id);if(s)s.name=el.value;dirty();return true}
    case'ctset':{if(!tl)return true;pushUndo('ct'+d.k);const t=tl.t,v=el.type==='checkbox'?el.checked:el.value;
      if(d.k==='section'){const ns=M.contents.sections.find(s=>s.id===v);if(ns&&ns!==tl.s){tl.s.tiles.splice(tl.i,1);ns.tiles.push(t)}render(true)}
      else if(d.k==='report'){t.report=v;t.page='';delete t.filters;render(true)}
      else if(d.k==='page'){t.page=v;delete t.filters;render(true)}
      else{t[d.k]=v;if(d.k==='hidden')render(true)}dirty();return true}
    case'repset':{const r=M.reports.find(x=>x.id===d.id);if(!r)return true;pushUndo('rep'+d.k);r[d.k]=el.value;dirty();if(el.tagName==='SELECT')render(true);return true}
    case'repsel':switchReport(el.value);setView('report');render();return true}
  return false}
/* drag tiles between sections */
document.addEventListener('dragstart',e=>{const t=e.target.closest?.('[data-tile]');if(!t)return;e.dataTransfer.setData('text/jb-tile',t.dataset.tile);e.dataTransfer.effectAllowed='move';t.classList.add('dragging')});
document.addEventListener('dragend',e=>{document.querySelectorAll('.ctile.dragging,.ctiles.over').forEach(x=>x.classList.remove('dragging','over'))});
document.addEventListener('dragover',e=>{if(![...(e.dataTransfer?.types||[])].includes('text/jb-tile'))return;const z=e.target.closest('[data-drop]');if(!z)return;e.preventDefault();document.querySelectorAll('.ctiles.over').forEach(x=>x!==z&&x.classList.remove('over'));z.classList.add('over')});
document.addEventListener('drop',e=>{const id=e.dataTransfer?.getData('text/jb-tile');if(!id)return;const z=e.target.closest('[data-drop]');if(!z)return;e.preventDefault();e.stopPropagation();
  const from=findTile(id),to=M.contents.sections.find(s=>s.id===z.dataset.drop);if(!from||!to)return;pushUndo();const[t]=from.s.tiles.splice(from.i,1);
  const before=e.target.closest('[data-tile]');let j=before?to.tiles.findIndex(x=>x.id===before.dataset.tile):to.tiles.length;if(j<0)j=to.tiles.length;
  if(before){const r=before.getBoundingClientRect();if(e.clientX>r.left+r.width/2)j++}to.tiles.splice(j,0,t);R.ctile=id;dirty();render(true)},true);

/* ---------- web addresses: #/ contents, #/r/<report>/<page> ---------- */
let lastHash=null;
function routeHash(){if(R.view==='contents')return'#/';if(R.view==='report')return`#/r/${M.cur||''}/${R.page||''}`;return'#/'+R.view}
function syncHash(){if(window.SRV&&(!SRV.priv||SRV_VIEWS.includes(R.view)&&R.view!=='manage'))return;const h=routeHash();if(h===lastHash||location.hash===h){lastHash=h;return}
  const nav=lastHash!=null&&(/^#\/(r\/|$)/.test(h)&&/^#\/(r\/|$)/.test(lastHash||''));lastHash=h;
  try{if(nav)history.pushState(null,'',h);else history.replaceState(null,'',h)}catch(e){}}
function applyHash(){const h=location.hash||'';if(h===lastHash)return;lastHash=h;let m;
  if(window.SRV)return srvRoute(h);
  if(!h||h==='#/'||h==='#'){if(R.view!=='contents'){setView('contents');render()}return}
  if(m=/^#\/r\/([^/]+)\/?([^/?]*)/.exec(h)){if(M.reports?.some(r=>r.id===m[1])){switchReport(m[1],m[2]||null);setView('report');render()}return}
  if(m=/^#\/(data|model|security|publish)$/.exec(h)){setView(m[1]);render()}}
window.addEventListener('popstate',applyHash);window.addEventListener('hashchange',applyHash);
