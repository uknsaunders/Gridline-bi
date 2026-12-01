'use strict';
/* Gridline engine: data model, CSV import, DAX-lite formulas, filter context, security, number formatting */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const uid=p=>p+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let toastT;function toast(m){const t=$('#toast');if(!t)return;t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),4200)}

/* ---------- model ---------- */
let M,S,viewer='author';
function newPage(name){return{id:uid('p'),name,visuals:[],cw:1280,ch:720,fmt:{}}}
function blankModel(){return{name:'Untitled project',tables:{},rels:[],measures:[],calcs:[],pages:[newPage('Page 1')],dataVer:1,theme:themeFrom('Cobalt')}}
function blankSec(){return{col:'',users:[],groups:[],member:{},map:{},roles:[],revoked:new Set()}}
function inferType(rows,c){let n=0,num=0,dt=0;for(const r of rows){const v=r[c];if(v==null||v==='')continue;n++;if(typeof v==='number')num++;else if(/^\d{4}-\d{2}-\d{2}$/.test(v))dt++;if(n>500)break}return n&&num===n?'number':n&&dt===n?'date':'text'}
function addTable(name,rows,opt={}){const cols=[...new Set(rows.flatMap((r,i)=>i<50?Object.keys(r):[]))].map(c=>({name:c,type:inferType(rows,c)}));
  for(const c of cols)if(c.type==='text')for(const r of rows)if(typeof r[c.name]==='number')r[c.name]=String(r[c.name]);
  M.tables[name]={name,rows,cols,...opt}}
const colType=(t,c)=>M.tables[t]?.cols.find(x=>x.name===c)?.type;
function dateRows(min,max){const a=new Date(min+'T00:00:00Z'),b=new Date(max+'T00:00:00Z'),rows=[];
  for(let d=a;d<=b;d=new Date(d.getTime()+864e5)){const y=d.getUTCFullYear(),m=d.getUTCMonth();rows.push({Date:d.toISOString().slice(0,10),Year:y,Quarter:'Q'+(Math.floor(m/3)+1),MonthNo:m+1,Month:MON[m],YearMonth:y+'-'+String(m+1).padStart(2,'0'),Weekday:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]})}return rows}
function ensureDateTable(){const cols=[];for(const T of Object.values(M.tables))if(!T.auto)for(const c of T.cols)if(c.type==='date'&&!c.calc)cols.push([T,c]);
  if(!cols.length)return[];let mn='9999',mx='0000';
  for(const[T,c]of cols)for(const r of T.rows){const v=r[c.name];if(v){if(v<mn)mn=v;if(v>mx)mx=v}}
  mn=mn.slice(0,4)+'-01-01';if(+mx.slice(0,4)-+mn.slice(0,4)>60)return[];
  const ex=M.tables.Date;if(ex&&!ex.auto)return[];
  if(!ex||ex.rows[0]?.Date!==mn||ex.rows.at(-1)?.Date!==mx||!ex.cols.some(c=>c.name==='Weekday'))addTable('Date',dateRows(mn,mx),{auto:true});
  const added=[];for(const[T,c]of cols)if(!M.rels.some(r=>r.from.table===T.name&&r.to.table==='Date')){M.rels.push({from:{table:T.name,cols:[c.name]},to:{table:'Date',cols:['Date']}});added.push(T.name+'['+c.name+']')}
  return added}

/* ---------- formula engine (DAX-lite) ---------- */
function tokenize(s){const t=[];let i=0;
  const ident=name=>{if(s[i]==='['){const j=s.indexOf(']',i);if(j<0)throw Error('Missing ]');t.push({t:'col',table:name,col:s.slice(i+1,j).trim()});i=j+1}else t.push({t:'id',v:name})};
  while(i<s.length){const c=s[i];
    if(/\s/.test(c)){i++;continue}
    if(c==='/'&&s[i+1]==='/'){while(i<s.length&&s[i]!=='\n')i++;continue}
    if(/[0-9]/.test(c)||(c==='.'&&/[0-9]/.test(s[i+1]||''))){let j=i;while(j<s.length&&/[0-9.]/.test(s[j]))j++;t.push({t:'num',v:parseFloat(s.slice(i,j))});i=j;continue}
    if(c==='"'){const j=s.indexOf('"',i+1);if(j<0)throw Error('Missing closing "');t.push({t:'str',v:s.slice(i+1,j)});i=j+1;continue}
    if(c==='['){const j=s.indexOf(']',i);if(j<0)throw Error('Missing ]');t.push({t:'br',v:s.slice(i+1,j).trim()});i=j+1;continue}
    if(c==="'"){const j=s.indexOf("'",i+1);if(j<0)throw Error("Missing closing '");const n=s.slice(i+1,j);i=j+1;ident(n);continue}
    if(/[A-Za-z_]/.test(c)){let j=i;while(j<s.length&&/[A-Za-z0-9_]/.test(s[j]))j++;const n=s.slice(i,j);i=j;ident(n);continue}
    const two=s.substr(i,2);if(['<>','<=','>=','&&','||'].includes(two)){t.push({t:'op',v:two});i+=2;continue}
    if('+-*/&=<>(),{}'.includes(c)){t.push({t:'op',v:c});i++;continue}
    throw Error('Unexpected "'+c+'"')}
  return t}
function parse(src){const T=tokenize(src);let p=0;if(!T.length)throw Error('Formula is empty');
  const isOp=v=>T[p]&&T[p].t==='op'&&T[p].v===v,want=v=>{if(!isOp(v))throw Error('Expected '+v);p++};
  const list=end=>{const a=[];if(!isOp(end))do{a.push(expr())}while(isOp(',')&&++p);want(end);return a};
  function expr(){let a=cmp();while(isOp('&&')||isOp('||')){const op=T[p++].v;a={k:'bin',op,a,b:cmp()}}return a}
  function cmp(){let a=add();for(;;){const k=T[p];
    if(k&&k.t==='op'&&['=','<>','<','>','<=','>='].includes(k.v)){p++;a={k:'bin',op:k.v,a,b:add()}}
    else if(k&&k.t==='id'&&k.v.toUpperCase()==='IN'){p++;want('{');a={k:'in',a,list:list('}')}}
    else return a}}
  function add(){let a=mul();while(isOp('+')||isOp('-')||isOp('&')){const op=T[p++].v;a={k:'bin',op,a,b:mul()}}return a}
  function mul(){let a=un();while(isOp('*')||isOp('/')){const op=T[p++].v;a={k:'bin',op,a,b:un()}}return a}
  function un(){if(isOp('-')){p++;return{k:'neg',a:un()}}return prim()}
  function prim(){const k=T[p++];if(!k)throw Error('Formula ends too early');
    if(k.t==='num'||k.t==='str')return{k:'lit',v:k.v};
    if(k.t==='br')return{k:'ref',name:k.v};
    if(k.t==='col')return{k:'col',table:k.table,col:k.col};
    if(k.t==='op'&&k.v==='('){const e=expr();want(')');return e}
    if(k.t==='id'){const u=k.v.toUpperCase();if(isOp('(')){p++;return{k:'fn',fn:u,args:list(')')}}
      if(u==='TRUE'||u==='FALSE')return{k:'lit',v:u==='TRUE'};return{k:'tbl',name:k.v}}
    throw Error('Unexpected "'+k.v+'"')}
  const e=expr();if(p<T.length){const k=T[p];throw Error('Unexpected "'+(k.v??k.table+'['+k.col+']')+'"')}return e}
class NoAccess extends Error{}
let A={hidden:new Set()},memo=new Map(),relIdx=new Map();const sigs=new WeakMap();let sigN=0;
const qSig=q=>q.table+'.'+q.col+(q.vals?'='+[...q.vals].join('\u0001'):q.range?'~'+q.range.join('~'):'?'+q.contains);
const sigOf=ctx=>{if(!sigs.has(ctx))sigs.set(ctx,ctx.length>7?'#'+(++sigN):ctx.map(qSig).join('|'));return sigs.get(ctx)};
const fld=s=>{const m=/^(.+?)\[(.+)\]$/.exec(s||'');return m?{table:m[1],col:m[2]}:null};
const flt=(f,vals)=>({table:f.table,col:f.col,vals:new Set([...vals].map(String))});
/* relationships: {id, from:{table, cols:[..]}, to:{table, cols:[..]}}. Several column pairs act as one combined key, e.g. Day + Week -> "7-41" */
const keyOf=(r,cols)=>cols.length===1?String(r[cols[0]]):cols.map(c=>String(r[c]??'')).join('\u001f');
const keyText=k=>String(k).split('\u001f').join('-');
const rcols=e=>Array.isArray(e?.cols)?e.cols:e?.col!=null?[e.col]:[];
const normRel=r=>({id:r.id||uid('r'),from:{table:r.from.table,cols:rcols(r.from)},to:{table:r.to.table,cols:rcols(r.to)}});
const relKey=(r,side)=>r[side].cols.join(' + ');
const relSQL=r=>`${r.from.table} JOIN ${r.to.table}\n  ON ${r.from.cols.map((c,i)=>`${r.from.table}.${c} = ${r.to.table}.${r.to.cols[i]}`).join('\n AND ')}`;
function relStats(r){const F=M.tables[r.from.table],T=M.tables[r.to.table];if(!F||!T||!r.from.cols.length||r.from.cols.length!==r.to.cols.length)return null;
  const keys=new Set(T.rows.map(x=>keyOf(x,r.to.cols)));let hit=0;for(const x of F.rows)if(keys.has(keyOf(x,r.from.cols)))hit++;
  return{oneUnique:keys.size===T.rows.length,oneKeys:keys.size,oneRows:T.rows.length,manyRows:F.rows.length,match:F.rows.length?hit/F.rows.length:0,sample:[...keys].slice(0,3).map(keyText)}}
function qTest(q){if(q.vals)return r=>q.vals.has(String(r[q.col]));
  if(q.range){const[lo,hi]=q.range,has=x=>x!=null&&x!=='';return r=>{const v=r[q.col];return v!=null&&v!==''&&(!has(lo)||v>=lo)&&(!has(hi)||v<=hi)}}
  const t=String(q.contains||'').toLowerCase();return r=>String(r[q.col]??'').toLowerCase().includes(t)}
function colCheck(t,c){const T=M.tables[t];if(!T)throw Error('No table called "'+t+'"');if(!T.cols.some(x=>x.name===c))throw Error('No column '+t+'['+c+']');if(A.hidden.has(t+'['+c+']'))throw new NoAccess(t+'['+c+']')}
function isFiltered(t,ctx,seen=new Set()){if(seen.has(t))return false;seen.add(t);return ctx.some(q=>q.table===t)||M.rels.some(r=>r.from.table===t&&isFiltered(r.to.table,ctx,seen))}
function filtered(table,ctx){const key=table+'§'+sigOf(ctx);if(memo.has(key))return memo.get(key);
  const T=M.tables[table];if(!T)throw Error('No table called "'+table+'"');let rows=T.rows;
  for(const q of ctx)if(q.table===table)rows=rows.filter(qTest(q));
  for(const rel of M.rels)if(rel.from.table===table&&M.tables[rel.to.table]&&isFiltered(rel.to.table,ctx)){const keys=new Set(filtered(rel.to.table,ctx).map(r=>keyOf(r,rel.to.cols)));rows=rows.filter(r=>keys.has(keyOf(r,rel.from.cols)))}
  memo.set(key,rows);return rows}
function related(table,row,to,col){colCheck(to,col);const rel=M.rels.find(r=>r.from.table===table&&r.to.table===to);if(!rel)throw Error('No relationship from '+table+' to '+to);
  const k=to+'|'+rel.to.cols.join('|');if(!relIdx.has(k))relIdx.set(k,new Map(M.tables[to].rows.map(r=>[keyOf(r,rel.to.cols),r])));return relIdx.get(k).get(keyOf(row,rel.from.cols))?.[col]??null}
function bin(op,a,b){switch(op){case'&':return String(a??'')+String(b??'');case'=':return a==b;case'<>':return a!=b;case'<':return a<b;case'>':return a>b;case'<=':return a<=b;case'>=':return a>=b;case'&&':return!!(a&&b);case'||':return!!(a||b)}
  if(a==null&&b==null)return null;a=a??0;b=b??0;return op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:b===0?null:a/b}
const AGG=new Set(['SUM','AVERAGE','MIN','MAX','DISTINCTCOUNT','COUNT']);
function ev(n,env){switch(n.k){
  case'lit':return n.v;
  case'neg':{const v=ev(n.a,env);return v==null?null:-v}
  case'bin':return bin(n.op,ev(n.a,env),ev(n.b,env));
  case'in':{const v=ev(n.a,env);return n.list.some(x=>ev(x,env)==v)}
  case'ref':if(env.row){colCheck(env.table,n.name);return env.row[n.name]}return measureVal(n.name,env.ctx,env.depth);
  case'col':if(env.row){if(n.table===env.table){colCheck(n.table,n.col);return env.row[n.col]}return related(env.table,env.row,n.table,n.col)}
    throw Error(`${n.table}[${n.col}] needs an aggregation, e.g. SUM(${n.table}[${n.col}])`);
  case'tbl':throw Error('"'+n.name+'" is not a function, measure or value')}
  const a=n.args,F=n.fn,need=k=>{if(a.length<k)throw Error(F+' needs '+k+' argument'+(k>1?'s':''))};
  if(AGG.has(F)){need(1);const c=a[0];if(c.k!=='col')throw Error(F+' needs a column, e.g. '+F+'(Fees[Fee])');if(env.row)throw Error(F+' is for measures, not calculated columns');colCheck(c.table,c.col);
    const rows=filtered(c.table,env.ctx);if(F==='DISTINCTCOUNT'){const s=new Set();for(const r of rows){const v=r[c.col];if(v!=null&&v!=='')s.add(v)}return s.size||null}
    let n2=0,sum=0,mn=Infinity,mx=-Infinity;for(const r of rows){const v=r[c.col];if(typeof v==='number'){n2++;sum+=v;if(v<mn)mn=v;if(v>mx)mx=v}}
    if(!n2)return null;return F==='COUNT'?n2:F==='SUM'?sum:F==='AVERAGE'?sum/n2:F==='MIN'?mn:mx}
  switch(F){
    case'COUNTROWS':{need(1);if(a[0].k!=='tbl'||!M.tables[a[0].name])throw Error('COUNTROWS needs a table, e.g. COUNTROWS(Fees)');if(env.row)throw Error('COUNTROWS is for measures');return filtered(a[0].name,env.ctx).length||null}
    case'DIVIDE':{need(2);const x=ev(a[0],env),y=ev(a[1],env);if(x==null)return null;if(!y)return a[2]?ev(a[2],env):null;return x/y}
    case'IF':{need(2);return ev(a[0],env)?ev(a[1],env):a[2]?ev(a[2],env):null}
    case'AND':need(2);return!!(ev(a[0],env)&&ev(a[1],env));
    case'OR':need(2);return!!(ev(a[0],env)||ev(a[1],env));
    case'NOT':need(1);return!ev(a[0],env);
    case'ISBLANK':need(1);{const v=ev(a[0],env);return v==null||v===''}
    case'COALESCE':{for(const x of a){const v=ev(x,env);if(v!=null&&v!=='')return v}return null}
    case'ROUND':{need(1);const v=ev(a[0],env),d=a[1]?ev(a[1],env):0;return v==null?null:Math.round(v*10**d)/10**d}
    case'ABS':{need(1);const v=ev(a[0],env);return v==null?null:Math.abs(v)}
    case'UPPER':need(1);return String(ev(a[0],env)??'').toUpperCase();
    case'LOWER':need(1);return String(ev(a[0],env)??'').toLowerCase();
    case'LEFT':{need(2);const v=ev(a[0],env);return v==null?null:String(v).slice(0,ev(a[1],env))}
    case'YEAR':{need(1);const v=ev(a[0],env);return v?+String(v).slice(0,4):null}
    case'MONTH':{need(1);const v=ev(a[0],env);return v?+String(v).slice(5,7):null}
    case'BLANK':return null;
    case'RELATED':{need(1);if(!env.row)throw Error('RELATED is for calculated columns');if(a[0].k!=='col')throw Error('RELATED needs a column, e.g. RELATED(Clients[Region])');return related(env.table,env.row,a[0].table,a[0].col)}
    case'CALCULATE':{need(1);if(env.row)throw Error('CALCULATE is for measures');let ctx=env.ctx;for(const f of a.slice(1))ctx=applyFilter(f,ctx,env);return ev(a[0],{...env,ctx})}
    case'ALL':case'SAMEPERIODLASTYEAR':case'DATESYTD':throw Error(F+' goes inside CALCULATE')}
  throw Error('Unknown function '+F)}
const shiftYear=d=>{const y=+String(d).slice(0,4)-1,r=String(d).slice(4);return y+(r==='-02-29'?'-02-28':r)};
function applyFilter(f,ctx,env){
  if(f.k==='fn'&&f.fn==='ALL'){const x=f.args[0];if(x&&x.k==='tbl')return ctx.filter(q=>q.rls||q.table!==x.name);if(x&&x.k==='col')return ctx.filter(q=>q.rls||!(q.table===x.table&&q.col===x.col));throw Error('ALL needs a table or column')}
  if(f.k==='fn'&&(f.fn==='SAMEPERIODLASTYEAR'||f.fn==='DATESYTD')){const x=f.args[0];if(!x||x.k!=='col')throw Error(f.fn+' needs a date column, e.g. Date[Date]');colCheck(x.table,x.col);
    let ds=filtered(x.table,ctx).map(r=>String(r[x.col]));
    if(f.fn==='SAMEPERIODLASTYEAR')ds=ds.map(shiftYear);
    else{if(!ds.length)return ctx;const last=ds.reduce((m,d)=>d>m?d:m),start=last.slice(0,4)+'-01-01';ds=M.tables[x.table].rows.map(r=>String(r[x.col])).filter(d=>d>=start&&d<=last)}
    return[...ctx.filter(q=>q.rls||q.table!==x.table),flt(x,ds)]}
  if(((f.k==='bin'&&f.op==='=')||f.k==='in')&&f.a.k==='col'){colCheck(f.a.table,f.a.col);const vals=f.k==='in'?f.list.map(x=>ev(x,env)):[ev(f.b,env)];
    return[...ctx.filter(q=>q.rls||!(q.table===f.a.table&&q.col===f.a.col)),flt(f.a,vals)]}
  throw Error('CALCULATE filters look like Table[Column] = "value", Table[Column] IN {..}, ALL(..), DATESYTD(..) or SAMEPERIODLASTYEAR(..)')}
function measureVal(name,ctx,depth=0){const m=M.measures.find(x=>x.name===name);if(!m)throw Error('No measure ['+name+']');if(depth>25)throw Error('['+name+'] refers to itself');
  if(!m.ast)m.ast=parse(m.expr);return ev(m.ast,{ctx,depth:depth+1})}
const mv=(name,ctx)=>{try{return{v:measureVal(name,ctx)}}catch(e){return{err:e instanceof NoAccess?'noaccess':e.message}}};
const errOf=(e,col)=>e instanceof NoAccess?{err:'noaccess',col}:{err:e.message};
function computeCalcs(){relIdx=new Map();memo=new Map();const saved=A;A={hidden:new Set()};
  for(const c of M.calcs){const T=M.tables[c.table];c.err=null;if(!T){c.err='No table '+c.table;continue}
    try{const ast=parse(c.expr);for(const r of T.rows)r[c.name]=ev(ast,{row:r,table:c.table})}catch(e){c.err=e.message;for(const r of T.rows)r[c.name]=null}
    let col=T.cols.find(x=>x.name===c.name);if(!col){col={name:c.name};T.cols.push(col)}col.calc=true;col.type=inferType(T.rows,c.name)}
  A=saved}
const distinct=(f,ctx)=>[...new Set(filtered(f.table,ctx).map(r=>r[f.col]).filter(v=>v!=null&&v!==''))];
function sortCats(f,cats){if(cats.length&&cats.every(c=>MON.includes(c)))return cats.sort((a,b)=>MON.indexOf(a)-MON.indexOf(b));
  const W=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];if(cats.length&&cats.every(c=>W.includes(c)))return cats.sort((a,b)=>W.indexOf(a)-W.indexOf(b));
  return cats.sort((a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b),'en-GB',{numeric:true}))}
const isTimeField=f=>!!f&&(f.table==='Date'||colType(f.table,f.col)==='date'||/^(Month|Year|YearMonth|Quarter|Date|Week|Weekday)$/i.test(f.col));

/* ---------- security ---------- */
const allCols=()=>Object.values(M.tables).flatMap(T=>T.cols.map(c=>T.name+'['+c.name+']'));
function accessFor(u){if(typeof window!=='undefined'&&window.SRV?.access)return window.SRV.access;if(u==='author')return{author:true,rows:null,pages:null,hidden:new Set(),roles:['Author']};
  const g=S.member[u]||new Set(),roles=S.roles.filter(r=>[...r.groups].some(x=>g.has(x)));
  if(!roles.length||S.revoked.has(u))return{none:true,roles:[],hidden:new Set(),rows:new Set(),pages:new Set()};
  let all=false;const rows=new Set();for(const r of roles){if(r.rows==='all')all=true;else if(r.rows==='fixed')r.fixed.forEach(v=>rows.add(v));else g.forEach(x=>(S.map[x]||[]).forEach(v=>rows.add(v)))}
  const pages=new Set();roles.forEach(r=>r.pages.forEach(p=>pages.add(p)));
  return{rows:all||!S.col?null:rows,pages,hidden:new Set(allCols().filter(k=>roles.every(r=>r.hidden.has(k)))),roles:roles.map(r=>r.name)}}
function baseCtx(){const sc=fld(S.col);return A.rows&&sc&&M.tables[sc.table]?[{...flt(sc,A.rows),rls:true}]:[]}

/* ---------- number formatting ---------- */
function fmt(v,f,mode,o={}){if(v==null||Number.isNaN(v))return'–';if(typeof v==='boolean')return v?'True':'False';if(typeof v!=='number')return esc(v);
  const dec=o.dec===''||o.dec==null?null:+o.dec;
  if(f==='pct')return(v*100).toFixed(dec??(mode==='axis'?0:1))+'%';
  const cur=f==='money'?(M?.theme?.currency??'£'):'',a=Math.abs(v);let u=o.units||'auto';
  if(u==='auto')u=mode==='long'?'none':a>=1e9?'B':a>=1e6?'M':(f==='money'?a>=1e4:a>=1e5)?'K':'none';
  const div={K:1e3,M:1e6,B:1e9}[u]||1,suf={K:'k',M:'m',B:'bn'}[u]||'',x=Math.abs(v/div);
  const d=dec??(div>1?(x>=100?0:x>=10?1:2):(f==='dec'?2:0));
  return(v<0?'-':'')+cur+x.toLocaleString('en-GB',{minimumFractionDigits:dec??(div>1&&mode!=='axis'&&x<10?Math.min(d,1):0),maximumFractionDigits:d})+suf}
const meas=n=>M.measures.find(m=>m.name===n)||{fmt:'num'};
const LOCK='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const errBox=(e,col)=>e==='noaccess'?`<div class="noacc">${LOCK}<span>No access for your role${col?' ('+esc(col)+')':''}</span></div>`:`<div class="err">${esc(e)}</div>`;

/* ---------- CSV import ---------- */
function parseVal(v){v=v.trim();if(v==='')return null;let m;
  if(m=/^\(([£$€]?\d[\d,]*(\.\d+)?)\)$/.exec(v)){const n=+m[1].replace(/[£$€,]/g,'');if(!Number.isNaN(n))return -n}
  if(/^-?\d+(\.\d+)?$/.test(v))return/^-?0\d/.test(v)?v:+v;
  if(/^\(?-?[£$€]?\d{1,3}(,\d{3})+(\.\d+)?\)?$/.test(v)||/^-?[£$€]\d+(\.\d+)?$/.test(v)){const n=+v.replace(/[£$€,()]/g,'');return/^\(.*\)$/.test(v)?-n:n}
  if(m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(v))return`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  if(m=/^(\d{4}-\d{2}-\d{2})[T ]\d/.exec(v))return m[1];
  if(m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})[ T]\d/.exec(v))return`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  return v}
function decodeText(buf){try{return new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){return new TextDecoder('windows-1252').decode(buf)}}
function parseCSV(txt){txt=txt.replace(/^﻿/,'');const nl=txt.indexOf('\n'),firstLine=txt.slice(0,nl>0?nl:txt.length);
  const cnt=ch=>firstLine.split(ch).length,D=[[',',cnt(',')],[';',cnt(';')],['\t',cnt('\t')],['|',cnt('|')]].sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<txt.length;i++){const c=txt[i];if(q){if(c==='"'){if(txt[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===D){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x!==''))rows.push(row);row=[]}else f+=c}
  row.push(f);if(row.some(x=>x!==''))rows.push(row);if(rows.length<2)return[];
  const seen={},head=rows.shift().map((h,i)=>{let n=h.trim().replace(/[\[\]]/g,'')||'Column'+(i+1);if(seen[n])n+='_'+(++seen[n]);else seen[n]=1;return n});
  return rows.map(r=>{const o={};head.forEach((h,i)=>{o[h]=parseVal(r[i]??'')});return o})}
function setType(T,c,type){for(const r of T.rows){const v=r[c];if(v==null)continue;
    if(type==='number'){const n=parseFloat(String(v).replace(/[£$€,\s]/g,''));r[c]=Number.isNaN(n)?null:n}
    else if(type==='text')r[c]=String(v);
    else{const p=parseVal(String(v));r[c]=typeof p==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p)?p:null}}
  T.cols.find(x=>x.name===c).type=type;if(type==='date')ensureDateTable();computeCalcs();M.dataVer++}
const FIELD_KEYS=['field','legend','trend'];
function renameTable(old,nw){nw=nw.replace(/[^A-Za-z0-9_]/g,'_').replace(/^(\d)/,'_$1');if(!nw||nw===old)return false;if(M.tables[nw]){toast('A table called '+nw+' already exists');return false}
  const T=M.tables[old];delete M.tables[old];T.name=nw;M.tables[nw]=T;
  const re=new RegExp("(^|[^A-Za-z0-9_\\]'])'?"+old.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+"'?(?=\\s*[\\[\\)])",'g'),fx=s=>s.replace(re,'$1'+nw),ff=s=>s&&s.startsWith(old+'[')?nw+s.slice(old.length):s;
  M.measures.forEach(m=>{m.expr=fx(m.expr);m.ast=null});M.calcs.forEach(c=>{c.expr=fx(c.expr);if(c.table===old)c.table=nw});
  M.rels.forEach(r=>{if(r.from.table===old)r.from.table=nw;if(r.to.table===old)r.to.table=nw});
  everyPage().forEach(p=>p.visuals.forEach(v=>{FIELD_KEYS.forEach(k=>{if(v[k])v[k]=ff(v[k])});if(v.cols)v.cols=v.cols.map(ff)}));S.col=ff(S.col);S.roles.forEach(r=>{r.hidden=new Set([...r.hidden].map(ff))});computeCalcs();return nw}
const isUnique=(T,c)=>{const cs=Array.isArray(c)?c:[c],s=new Set();for(const r of T.rows){const k=keyOf(r,cs);if(s.has(k))return false;s.add(k)}return true};
function suggestRels(){const out=[],ts=Object.values(M.tables),has=(a,b)=>M.rels.some(r=>(r.from.table===a&&r.to.table===b)||(r.from.table===b&&r.to.table===a));
  for(const T of ts)for(const U of ts){if(U===T||has(T.name,U.name)||U.rows.length>T.rows.length||out.some(o=>(o.from.table===T.name&&o.to.table===U.name)||(o.from.table===U.name&&o.to.table===T.name)))continue;
    const shared=T.cols.filter(c=>!c.calc).map(c=>[c.name,U.cols.find(x=>!x.calc&&x.name.toLowerCase()===c.name.toLowerCase())?.name]).filter(p=>p[1]);if(!shared.length)continue;
    let found=null;
    for(const[a,b]of shared)if(isUnique(U,b)&&!isUnique(T,a)){found=[[a],[b]];break}
    if(!found&&shared.length>1&&shared.length<=6){const combos=[];const n=shared.length;for(let m=1;m<(1<<n);m++){const pick=shared.filter((_,i)=>m&(1<<i));if(pick.length>=2)combos.push(pick)}combos.sort((a,b)=>a.length-b.length);
      for(const c of combos){const tc=c.map(p=>p[1]),fc=c.map(p=>p[0]);if(isUnique(U,tc)&&!isUnique(T,fc)){found=[fc,tc];break}}}
    if(found)out.push({from:{table:T.name,cols:found[0]},to:{table:U.name,cols:found[1]}})}
  return out}
