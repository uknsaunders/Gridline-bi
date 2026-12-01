'use strict';
/* Gridline slicers: state, filters and renderers for every slicer style */
const REL=[['all','All dates'],['7d','Last 7 days'],['30d','Last 30 days'],['90d','Last 90 days'],['3m','Last 3 months'],['6m','Last 6 months'],['12m','Last 12 months'],['thisMonth','This month'],['lastMonth','Last month'],['thisQuarter','This quarter'],['ytd','Year to date'],['thisYear','This year'],['lastYear','Last year']];
const SLSTYLES=[['auto','Automatic'],['buttons','Buttons'],['dropdown','Dropdown (multi-select)'],['list','List with tick boxes'],['between','Between (range)'],['relative','Relative date'],['search','Search box']];
const slKey=(P,v)=>v.sync?['_sync',v.field]:[P.id,v.id];
const slGet=(P,v)=>{const[a,b]=slKey(P,v);return R.slicers[a]?.[b]||null};
const slSet=(P,v,st)=>{const[a,b]=slKey(P,v);(R.slicers[a]||(R.slicers[a]={}))[b]=st};
const has=x=>x!=null&&x!=='';
const slActive=s=>!!s&&((s.vals&&s.vals.size>0)||(s.range&&(has(s.range[0])||has(s.range[1])))||(s.rel&&s.rel!=='all')||!!s.text);
function slStyle(v){if(v.style&&v.style!=='auto')return v.style==='chips'?'buttons':v.style;const f=fld(v.field);if(!f||!M.tables[f.table])return'buttons';const t=colType(f.table,f.col);
  if(t==='date')return'between';let n=0;try{n=distinct(f,baseCtx()).length}catch(e){}if(t==='number'&&n>20)return'between';return n>8?'dropdown':'buttons'}
function relRange(f,rel,anchor){let end='';if(anchor==='today')end=new Date().toISOString().slice(0,10);else for(const r of filtered(f.table,baseCtx())){const x=r[f.col];if(x&&x>end)end=String(x)}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(end))return null;const d=new Date(end+'T00:00:00Z'),iso=x=>x.toISOString().slice(0,10),y=d.getUTCFullYear(),m=d.getUTCMonth();
  const back=(n,u)=>{const x=new Date(d);if(u==='d')x.setUTCDate(x.getUTCDate()-n+1);else{x.setUTCMonth(x.getUTCMonth()-n);x.setUTCDate(x.getUTCDate()+1)}return iso(x)};
  switch(rel){case'7d':return[back(7,'d'),end];case'30d':return[back(30,'d'),end];case'90d':return[back(90,'d'),end];case'3m':return[back(3,'m'),end];case'6m':return[back(6,'m'),end];case'12m':return[back(12,'m'),end];
    case'thisMonth':return[iso(new Date(Date.UTC(y,m,1))),iso(new Date(Date.UTC(y,m+1,0)))];case'lastMonth':return[iso(new Date(Date.UTC(y,m-1,1))),iso(new Date(Date.UTC(y,m,0)))];
    case'thisQuarter':{const q=Math.floor(m/3)*3;return[iso(new Date(Date.UTC(y,q,1))),iso(new Date(Date.UTC(y,q+3,0)))]}
    case'ytd':return[y+'-01-01',end];case'thisYear':return[y+'-01-01',y+'-12-31'];case'lastYear':return[(y-1)+'-01-01',(y-1)+'-12-31']}return null}
function slFilter(P,v){const s=slGet(P,v),f=fld(v.field);if(!slActive(s)||!f||!M.tables[f.table])return null;
  if(s.vals&&s.vals.size)return flt(f,s.vals);
  if(s.range){const t=colType(f.table,f.col),cv=x=>!has(x)?null:t==='number'?+x:String(x);return{table:f.table,col:f.col,range:[cv(s.range[0]),cv(s.range[1])]}}
  if(s.rel){const r=relRange(f,s.rel,v.anchor);return r?{table:f.table,col:f.col,range:r}:null}
  if(s.text)return{table:f.table,col:f.col,contains:s.text};return null}
const ukDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):d;
function slSummary(P,v){const s=slGet(P,v);if(!slActive(s))return'All';if(s.vals)return[...s.vals].join(', ');if(s.range)return(has(s.range[0])?ukDate(String(s.range[0])):'start')+' to '+(has(s.range[1])?ukDate(String(s.range[1])):'end');
  if(s.rel){const f=fld(v.field),r=f&&relRange(f,s.rel,v.anchor);return(REL.find(x=>x[0]===s.rel)||['',''])[1]+(r?` (${ukDate(r[0])} to ${ukDate(r[1])})`:'')}return`contains “${s.text}”`}
const chev='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function slicerHTML(v,P){const f=fld(v.field);if(!f)return note('Add a field (Build tab)');let vals;
  try{colCheck(f.table,f.col);vals=sortCats(f,distinct(f,baseCtx()))}catch(e){return e instanceof NoAccess?errBox('noaccess',v.field):errBox(e.message)}
  const st=slGet(P,v)||{},style=slStyle(v),act=slActive(st),at=`data-p="${P.id}" data-vis="${esc(v.id)}"`,sv=st.vals||new Set(),on=x=>sv.has(String(x)),type=colType(f.table,f.col);
  const head=F(v,'header')?`<div class="slh"><span class="lbl">${esc(v.title||f.col)}</span>${act?`<button class="link" data-a="slclear" ${at}>Clear</button>`:''}</div>`:'';
  let body='';
  if(style==='buttons')body=`<div class="slb${F(v,'orient')==='vertical'?' vert':''}">${v.showAll!==false&&!v.single?`<button class="chip sm" data-a="sl" ${at} data-v="" aria-pressed="${!sv.size}">All</button>`:''}${vals.map(x=>`<button class="chip sm" data-a="sl" ${at} data-v="${esc(x)}" aria-pressed="${on(x)}">${esc(x)}</button>`).join('')}</div>`;
  else if(style==='dropdown'){const sum=!sv.size?'All':sv.size<=2?[...sv].join(', '):sv.size+' selected';body=`<button class="ddb" data-a="sldd" ${at} aria-expanded="${R.dd===v.id}"><span>${esc(sum)}</span>${chev}</button>`}
  else if(style==='list'){const q=(R.slq[v.id]||'').toLowerCase(),shown=vals.filter(x=>!q||String(x).toLowerCase().includes(q));
    body=`${vals.length>8||v.search?`<input type="search" class="slq" id="slq_${esc(v.id)}" data-a="slq" data-vis="${esc(v.id)}" value="${esc(R.slq[v.id]||'')}" placeholder="Search" aria-label="Search ${esc(f.col)}">`:''}<div class="sll">${v.showAll!==false&&!v.single&&!q?`<label class="sli"><input type="checkbox" data-a="slchk" ${at} data-v="" ${sv.size?'':'checked'}><span>Select all</span></label>`:''}${shown.map(x=>`<label class="sli"><input type="${v.single?'radio':'checkbox'}" name="r_${esc(v.id)}" data-a="slchk" ${at} data-v="${esc(x)}" ${on(x)?'checked':''}><span>${esc(x)}</span></label>`).join('')}</div>`}
  else if(style==='between'){const r=st.range||['',''],nums=vals.filter(x=>typeof x==='number'),isD=type==='date';
    if(isD){const mn=vals[0]||'',mx=vals.at(-1)||'';body=`<div class="rng"><input type="date" data-a="slrange" data-i="0" ${at} value="${esc(r[0]||'')}" min="${esc(mn)}" max="${esc(mx)}" aria-label="From"><span>to</span><input type="date" data-a="slrange" data-i="1" ${at} value="${esc(r[1]||'')}" min="${esc(mn)}" max="${esc(mx)}" aria-label="To"></div>`}
    else if(nums.length){const mn=Math.min(...nums),mx=Math.max(...nums),step=Number.isInteger(mn)&&Number.isInteger(mx)?1:'any';
      body=`<div class="rng"><input type="number" data-a="slrange" data-i="0" ${at} value="${esc(r[0]??'')}" placeholder="${mn}" aria-label="From"><span>to</span><input type="number" data-a="slrange" data-i="1" ${at} value="${esc(r[1]??'')}" placeholder="${mx}" aria-label="To"></div>
        <div class="rng2"><input type="range" data-a="slrange" data-i="0" ${at} min="${mn}" max="${mx}" step="${step}" value="${has(r[0])?r[0]:mn}" aria-label="From slider"><input type="range" data-a="slrange" data-i="1" ${at} min="${mn}" max="${mx}" step="${step}" value="${has(r[1])?r[1]:mx}" aria-label="To slider"></div>`}
    else body=note('Between needs a number or date column')}
  else if(style==='relative'){if(type!=='date')body=note('Relative date needs a date column, such as Date[Date]');else{const cur=st.rel||'all',r=cur!=='all'?relRange(f,cur,v.anchor):null;
    body=`<select data-a="slrel" ${at} aria-label="Period" style="width:100%">${REL.map(([k,l])=>`<option value="${k}"${k===cur?' selected':''}>${l}</option>`).join('')}</select>${r?`<div class="note" style="margin-top:4px">${esc(ukDate(r[0]))} to ${esc(ukDate(r[1]))}${v.anchor==='today'?'':' (to latest data)'}</div>`:''}`}}
  else if(style==='search')body=`<input type="search" class="slq" id="sls_${esc(v.id)}" data-a="sltext" ${at} value="${esc(st.text||'')}" placeholder="Search ${esc(f.col)}…" aria-label="Search ${esc(f.col)}">`;
  return`<div class="slc">${head}${body}</div>`}
function ddPanelHTML(P){const v=P.visuals.find(x=>x.id===R.dd);if(!v||!R.ddPos)return'';const f=fld(v.field);if(!f)return'';let vals=[];try{vals=sortCats(f,distinct(f,baseCtx()))}catch(e){return''}
  const st=slGet(P,v)||{},sv=st.vals||new Set(),q=(R.slq[v.id]||'').toLowerCase(),shown=vals.filter(x=>!q||String(x).toLowerCase().includes(q)),at=`data-p="${P.id}" data-vis="${esc(v.id)}"`;
  return`<div class="ddp" style="left:${R.ddPos.x}px;top:${R.ddPos.y}px;width:${R.ddPos.w}px">${vals.length>8?`<input type="search" class="slq" id="slq_${esc(v.id)}" data-a="slq" data-vis="${esc(v.id)}" value="${esc(R.slq[v.id]||'')}" placeholder="Search" aria-label="Search">`:''}
    <div class="sll">${shown.map(x=>`<label class="sli"><input type="${v.single?'radio':'checkbox'}" name="d_${esc(v.id)}" data-a="slchk" ${at} data-v="${esc(x)}" ${sv.has(String(x))?'checked':''}><span>${esc(x)}</span></label>`).join('')||note('No matches')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn sm" data-a="slclear" ${at}>Clear</button><button class="btn sm pri" data-a="ddclose">Done</button></div></div>`}
