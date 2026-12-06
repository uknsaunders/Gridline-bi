'use strict';
/* Data view: recorded cleaning steps (replayed on every refresh) and data quality checks */
let PREP={};            // table name -> {src, path, raw:[[...]], steps:[], rules:[], lastCount, loadedAt, pending, err, issues, quar, stats}
const NULLS_DEFAULT='N/A, n/a, NA, -, --, #N/A, NULL, null, None, (blank)';

/* ---------- file → grid ---------- */
function csvRows(txt){txt=txt.replace(/^﻿/,'');const nl=txt.indexOf('\n'),first=txt.slice(0,nl>0?nl:txt.length);
  const cnt=ch=>first.split(ch).length,D=[[',',cnt(',')],[';',cnt(';')],['\t',cnt('\t')],['|',cnt('|')]].sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<txt.length;i++){const c=txt[i];if(q){if(c==='"'){if(txt[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===D){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x!==''))rows.push(row);row=[]}else f+=c}
  row.push(f);if(row.some(x=>x!==''))rows.push(row);return rows}
function gridFromObjects(rows,only){const cols=only||[...new Set(rows.flatMap((r,i)=>i<50?Object.keys(r):[]))];return[cols,...rows.map(r=>cols.map(c=>r[c]==null?'':String(r[c])))]}

/* ---------- steps ---------- */
const DCASE=[['upper','UPPER CASE'],['lower','lower case'],['title','Title Case']],DOPS=[['eq','equals'],['ne','does not equal'],['contains','contains'],['notcontains','does not contain'],['blank','is blank'],['notblank','is not blank'],['gt','is greater than'],['lt','is less than']];
const STEPS={
  promote:{l:'Use a row as headers',p:[['n','Header row','num']],d:s=>'Row '+s.n},
  skip:{l:'Remove rows',p:[['from','From the','sel',[['top','Top'],['bottom','Bottom']]],['n','How many','num']],d:s=>`${s.n} from the ${s.from}`},
  remove:{l:'Remove columns',p:[['cols','Columns','cols']],d:s=>s.cols.join(', ')||'none chosen'},
  keep:{l:'Keep only columns',p:[['cols','Columns','cols']],d:s=>s.cols.join(', ')},
  rename:{l:'Rename column',p:[['col','Column','col'],['to','New name','text']],d:s=>`${s.col} → ${s.to}`},
  type:{l:'Change type',p:[['col','Column','col'],['type','Type','sel',[['text','Text'],['number','Number'],['percent','Percent (12% → 0.12)'],['date','Date']]],['fmt','Date order','sel',[['dmy','Day/month/year'],['mdy','Month/day/year'],['ymd','Year-month-day']]]],d:s=>`${s.col}: ${s.type}${s.type==='date'?' ('+s.fmt+')':''}`},
  trim:{l:'Trim and clean',p:[['cols','Columns (none = all)','cols']],d:s=>s.cols.length?s.cols.join(', '):'all columns'},
  case:{l:'Change case',p:[['col','Column','col'],['mode','Case','sel',DCASE]],d:s=>`${s.col}: ${s.mode}`},
  replace:{l:'Replace values',p:[['col','Column','col'],['find','Find','text'],['with','Replace with','text'],['whole','Match the whole value only','chk']],d:s=>`${s.col}: “${s.find}” → “${s.with}”`},
  map:{l:'Map values',p:[['col','Column','col'],['pairs','One per line: old => new','pairs']],d:s=>`${s.col}: ${s.pairs.length} mapping${s.pairs.length===1?'':'s'}`},
  nulls:{l:'Treat as blank',p:[['tokens','Values that mean blank','text']],d:s=>s.tokens},
  filldown:{l:'Fill down',p:[['cols','Columns','cols']],d:s=>s.cols.join(', ')},
  split:{l:'Split column',p:[['col','Column','col'],['delim','Split at','text'],['names','New column names (comma separated)','text']],d:s=>`${s.col} at “${s.delim}”`},
  merge:{l:'Merge columns',p:[['cols','Columns','cols'],['sep','Separator','text'],['name','New column','text']],d:s=>`${s.cols.join(' + ')} → ${s.name}`},
  unpivot:{l:'Unpivot columns',p:[['cols','Columns to turn into rows','cols'],['attr','Name column','text'],['value','Value column','text']],d:s=>`${s.cols.length} columns → ${s.attr}, ${s.value}`},
  filter:{l:'Filter rows',p:[['col','Column','col'],['op','Keep rows where it','sel',DOPS],['val','Value','text']],d:s=>`${s.col} ${(DOPS.find(o=>o[0]===s.op)||['',''])[1]}${['blank','notblank'].includes(s.op)?'':' “'+s.val+'”'}`},
  dedupe:{l:'Remove duplicates',p:[['cols','Compare columns (none = all)','cols']],d:s=>s.cols.length?s.cols.join(', '):'whole rows'}};
class StepErr extends Error{}
const clean=v=>v==null?v:String(v).replace(/[   ]/g,' ').replace(/[​-‍﻿\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/\s+/g,' ').trim();
function ci_(st,c){const i=st.cols.indexOf(c);if(i<0)throw new StepErr(`Column “${c}” isn’t in the data any more. Was it renamed or removed in the file?`);return i}
function uniqName(cols,n){let k=n||'Column',i=2;while(cols.includes(k))k=n+'_'+i++;return k}
function applyStep(st,s){const C=st.cols,R=st.rows;let i;
  switch(s.t){
    case'promote':{if(!s.n||s.n<1||s.n>R.length)throw new StepErr('There is no row '+s.n+' to use as headers.');const h=R[s.n-1],seen={};
      st.cols=h.map((x,j)=>{let n=clean(x||'').replace(/[\[\]]/g,'')||'Column'+(j+1);if(seen[n])n+='_'+(++seen[n]);else seen[n]=1;return n});st.rows=R.slice(s.n);st.types={};break}
    case'skip':st.rows=s.from==='bottom'?R.slice(0,Math.max(0,R.length-(+s.n||0))):R.slice(+s.n||0);break;
    case'remove':{const ix=s.cols.map(c=>ci_(st,c));st.cols=C.filter((_,j)=>!ix.includes(j));st.rows=R.map(r=>r.filter((_,j)=>!ix.includes(j)));break}
    case'keep':{const ix=s.cols.map(c=>ci_(st,c));st.cols=ix.map(j=>C[j]);st.rows=R.map(r=>ix.map(j=>r[j]));break}
    case'rename':i=ci_(st,s.col);if(!s.to)break;if(C.includes(s.to)&&s.to!==s.col)throw new StepErr(`There is already a column called “${s.to}”.`);C[i]=s.to;if(st.types[s.col]){st.types[s.to]=st.types[s.col];delete st.types[s.col]}break;
    case'type':ci_(st,s.col);st.types[s.col]={type:s.type,fmt:s.fmt||'dmy'};break;
    case'trim':{const ix=s.cols.length?s.cols.map(c=>ci_(st,c)):C.map((_,j)=>j);for(const r of R)for(const j of ix)r[j]=clean(r[j]);break}
    case'case':i=ci_(st,s.col);for(const r of R){const v=r[i];if(v==null)continue;r[i]=s.mode==='upper'?v.toUpperCase():s.mode==='lower'?v.toLowerCase():v.toLowerCase().replace(/(^|[\s\-'(])\S/g,m=>m.toUpperCase())}break;
    case'replace':i=ci_(st,s.col);if(s.find==='')break;for(const r of R){const v=r[i]??'';r[i]=s.whole?(v===s.find?s.with:v):v.split(s.find).join(s.with)}break;
    case'map':{i=ci_(st,s.col);const m=new Map(s.pairs.map(([f,t])=>[clean(f).toLowerCase(),t]));for(const r of R){const k=clean(r[i]??'').toLowerCase();if(m.has(k))r[i]=m.get(k)}break}
    case'nulls':{const tk=new Set(String(s.tokens||'').split(',').map(x=>x.trim()).filter(Boolean));for(const r of R)for(let j=0;j<r.length;j++)if(r[j]!=null&&tk.has(String(r[j]).trim()))r[j]='';break}
    case'filldown':for(const c of s.cols){const j=ci_(st,c);let last='';for(const r of R){if(r[j]==null||r[j]==='')r[j]=last;else last=r[j]}}break;
    case'split':{i=ci_(st,s.col);if(!s.delim)break;const parts=R.map(r=>String(r[i]??'').split(s.delim)),n=Math.max(1,...parts.map(p=>p.length)),nm=String(s.names||'').split(',').map(x=>x.trim()).filter(Boolean);
      const names=[];for(let k=0;k<n;k++)names.push(uniqName([...C.filter((_,j)=>j!==i),...names],nm[k]||s.col+'.'+(k+1)));
      st.cols=[...C.slice(0,i),...names,...C.slice(i+1)];st.rows=R.map((r,x)=>[...r.slice(0,i),...names.map((_,k)=>(parts[x][k]??'').trim()),...r.slice(i+1)]);break}
    case'merge':{const ix=s.cols.map(c=>ci_(st,c));if(!ix.length)break;const nm=uniqName(C,s.name||'Merged');st.cols=[...C,nm];st.rows=R.map(r=>[...r,ix.map(j=>r[j]??'').filter(x=>x!=='').join(s.sep??' ')]);break}
    case'unpivot':{const ix=s.cols.map(c=>ci_(st,c));if(!ix.length)break;const keep=C.map((_,j)=>j).filter(j=>!ix.includes(j)),a=s.attr||'Attribute',v=s.value||'Value';
      st.cols=[...keep.map(j=>C[j]),a,v];st.rows=R.flatMap(r=>ix.filter(j=>r[j]!=null&&r[j]!=='').map(j=>[...keep.map(k=>r[k]),C[j],r[j]]));s.cols.forEach(c=>delete st.types[c]);break}
    case'filter':{i=ci_(st,s.col);const val=String(s.val??''),lv=val.toLowerCase(),num=x=>+String(x).replace(/[£$€,\s]/g,'');
      const ok=x=>{const v=x==null?'':String(x);switch(s.op){case'eq':return v===val;case'ne':return v!==val;case'contains':return v.toLowerCase().includes(lv);case'notcontains':return!v.toLowerCase().includes(lv);case'blank':return v.trim()==='';case'notblank':return v.trim()!=='';
        case'gt':return v!==''&&num(v)>num(val);case'lt':return v!==''&&num(v)<num(val)}return true};st.rows=R.filter(r=>ok(r[i]));break}
    case'dedupe':{const ix=s.cols.length?s.cols.map(c=>ci_(st,c)):C.map((_,j)=>j),seen=new Set();st.rows=R.filter(r=>{const k=ix.map(j=>r[j]??'').join('\u001f');if(seen.has(k))return false;seen.add(k);return true});break}}
  return st}
function runSteps(raw,steps,upto=steps.length-1){const st={cols:(raw[0]||[]).map(String),rows:raw.slice(1).map(r=>r.map(v=>v==null?'':String(v))),types:{}};
  const w=raw[0]?.length||0;st.rows.forEach(r=>{while(r.length<w)r.push('')});
  /* without a promote step the first file row is data: give columns plain names */
  st.rows.unshift(st.cols);st.cols=st.cols.map((_,j)=>'Column'+(j+1));
  for(let k=0;k<=upto&&k<steps.length;k++){try{applyStep(st,steps[k])}catch(e){if(e instanceof StepErr){st.err={step:k,msg:e.message};return st}throw e}}return st}
/* typed values */
function toNum(v,pct){let s=String(v).trim().replace(/[£$€\s]/g,'').replace(/,/g,'');let neg=false;if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1)}if(/^-/.test(s)){neg=!neg;s=s.slice(1)}let p=false;if(/%$/.test(s)){p=true;s=s.slice(0,-1)}
  if(!/^\d*\.?\d+(e[+-]?\d+)?$/i.test(s))return undefined;let n=+s;if(p||pct)n=p?n/100:n;return neg?-n:n}
function toDate(v,fmt){const s=String(v).trim();let m,y,mo,d;
  if(m=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))[y,mo,d]=[m[1],m[2],m[3]];
  else if(m=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/.exec(s)){[d,mo]=fmt==='mdy'?[m[2],m[1]]:[m[1],m[2]];y=m[3].length===2?'20'+m[3]:m[3]}
  else if(m=/^(\d{1,2})[ -]([A-Za-z]{3,})[ -,]*(\d{4})/.exec(s)){const i='janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].slice(0,3).toLowerCase());if(i<0||i%3)return undefined;[d,mo,y]=[m[1],i/3+1,m[3]]}
  else return undefined;mo=+mo;d=+d;if(mo<1||mo>12||d<1||d>31)return undefined;const t=new Date(Date.UTC(+y,mo-1,d));if(t.getUTCDate()!==d)return undefined;return`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`}
function finish(st){const C=st.cols,types=C.map(c=>st.types[c]||null),stats=Object.fromEntries(C.map(c=>[c,{valid:0,err:0,empty:0,errs:[]}]));
  const rows=st.rows.map((r,ri)=>{const o={};C.forEach((c,j)=>{const raw=r[j],s=stats[c];if(raw==null||String(raw).trim()===''){o[c]=null;s.empty++;return}
    const T=types[j];let v;if(!T)v=parseVal(String(raw));else if(T.type==='text')v=String(raw);else if(T.type==='number'||T.type==='percent')v=toNum(raw,T.type==='percent');else v=toDate(raw,T.fmt);
    if(v===undefined){o[c]=null;s.err++;if(s.errs.length<5)s.errs.push({row:ri+1,v:String(raw)})}else{o[c]=v;s.valid++}});return o});
  return{cols:C.map((c,j)=>({name:c,type:types[j]?(types[j].type==='percent'?'number':types[j].type):null})),rows,stats}}

/* ---------- checks ---------- */
const RULES={notblank:{l:'Not blank',row:1},unique:{l:'Unique',row:1},inlist:{l:'In a list',row:1},pattern:{l:'Matches a pattern',row:1},range:{l:'Within a range',row:1},orphans:{l:'Has a match in the joined table',row:1},
  fresh:{l:'Latest date is recent'},rowchange:{l:'Row count hasn’t jumped'},total:{l:'Total matches a control figure'}};
function ruleLabel(r){const p=RULES[r.t]?.l||r.t;switch(r.t){case'notblank':case'unique':return`${r.col}: ${p.toLowerCase()}`;case'inlist':return`${r.col} is one of ${r.vals}`;case'pattern':return`${r.col} matches ${r.re}`;case'range':return`${r.col} between ${r.min??'…'} and ${r.max??'…'}`;
  case'orphans':{const rel=M.rels.find(x=>x.id===r.rel);return rel?`${rel.from.cols.join(' + ')} found in ${rel.to.table}`:'Join no longer exists'}case'fresh':return`Latest ${r.col} within ${r.days} days`;case'rowchange':return`Row count within ±${r.pct}% of last load`;case'total':return`Sum of ${r.col} = ${r.value}${+r.tol?' ± '+r.tol:''}`}return p}
function evalRules(name,rows,cols,p){const issues=[],bad=new Map(),colOk=c=>cols.some(x=>x.name===c);
  for(const r of p.rules){let n=0,sample=[],fail=false,msg='';const mark=(i,v)=>{n++;if(sample.length<5)sample.push(v==null?'(blank)':String(v));if(r.q){if(!bad.has(i))bad.set(i,[]);bad.get(i).push(ruleLabel(r))}};
    try{if(r.col!==undefined&&r.t!=='orphans'&&!colOk(r.col)){issues.push({id:r.id,sev:r.sev,n:0,msg:`Column “${r.col}” isn’t in the data`,label:ruleLabel(r)});continue}
      switch(r.t){
        case'notblank':rows.forEach((o,i)=>{if(o[r.col]==null||o[r.col]==='')mark(i,null)});break;
        case'unique':{const seen=new Map();rows.forEach((o,i)=>{const k=o[r.col];if(k==null)return;if(seen.has(k))mark(i,k);else seen.set(k,i)});break}
        case'inlist':{const ok=new Set(String(r.vals||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));rows.forEach((o,i)=>{const v=o[r.col];if(v!=null&&!ok.has(String(v).toLowerCase()))mark(i,v)});break}
        case'pattern':{let re;try{re=new RegExp(r.re||'.*')}catch(e){msg='The pattern isn’t valid';fail=true;break}rows.forEach((o,i)=>{const v=o[r.col];if(v!=null&&!re.test(String(v)))mark(i,v)});break}
        case'range':rows.forEach((o,i)=>{const v=o[r.col];if(v==null)return;const x=typeof v==='number'?v:String(v);if((r.min!==''&&r.min!=null&&x<(typeof v==='number'?+r.min:r.min))||(r.max!==''&&r.max!=null&&x>(typeof v==='number'?+r.max:r.max)))mark(i,v)});break;
        case'orphans':{const rel=M.rels.find(x=>x.id===r.rel);if(!rel||rel.from.table!==name){msg='That join no longer exists';fail=true;break}const T=M.tables[rel.to.table];if(!T)break;const keys=new Set(T.rows.map(o=>keyOf(o,rel.to.cols)));
          rows.forEach((o,i)=>{const k=keyOf(o,rel.from.cols);if(rel.from.cols.every(c=>o[c]==null))return;if(!keys.has(k))mark(i,keyText(k))});break}
        case'fresh':{let mx='';for(const o of rows){const v=o[r.col];if(v&&String(v)>mx)mx=String(v)}const age=mx?(Date.now()-Date.parse(mx))/864e5:Infinity;if(age>(+r.days||0)){fail=true;msg=mx?`Latest is ${mx}, ${Math.floor(age)} days ago`:'No dates found'}break}
        case'rowchange':{const last=p.lastCount;if(last){const ch=Math.abs(rows.length-last)/last*100;if(ch>(+r.pct||0)){fail=true;msg=`${rows.length.toLocaleString('en-GB')} rows, ${last.toLocaleString('en-GB')} last time (${ch.toFixed(0)}% change)`}}break}
        case'total':{const s=rows.reduce((a,o)=>a+(typeof o[r.col]==='number'?o[r.col]:0),0);if(Math.abs(s-(+r.value||0))>(+r.tol||0)+1e-9){fail=true;msg=`Total is ${s.toLocaleString('en-GB',{maximumFractionDigits:2})}`}break}}}
    catch(e){fail=true;msg=e.message}
    if(n||fail)issues.push({id:r.id,sev:r.sev,n,sample,msg:msg||`${n.toLocaleString('en-GB')} row${n===1?'':'s'} fail${n===1?'s':''}${r.q?' (moved to quarantine)':''}`,label:ruleLabel(r)})}
  return{issues,bad}}
/* run one table end to end; returns the candidate without changing the model */
function buildTable(name,raw){const p=PREP[name],st=runSteps(raw||p.raw,p.steps);if(st.err)return{err:st.err};const f=finish(st),{issues,bad}=evalRules(name,f.rows,f.cols,p);
  const quar=[],rows=bad.size?f.rows.filter((o,i)=>{if(bad.has(i)){quar.push({row:o,why:bad.get(i)});return false}return true}):f.rows;return{rows,cols:f.cols,stats:f.stats,issues,quar}}
function commitTable(name,b){const p=PREP[name],old=M.tables[name];addTable(name,b.rows,{src:p.src});const T=M.tables[name];
  for(const c of b.cols)if(c.type){const tc=T.cols.find(x=>x.name===c.name);if(tc)tc.type=c.type}
  p.issues=b.issues;p.quar=b.quar;p.stats=b.stats;p.err=null;if(old&&old.cols)for(const c of old.cols)if(c.calc&&!T.cols.some(x=>x.name===c.name))T.cols.push(c)}
function rebuildPrepped(){for(const name of Object.keys(PREP)){const p=PREP[name];if(!p.raw)continue;const b=buildTable(name);if(b.err){p.err=b.err;if(!M.tables[name])addTable(name,[],{src:p.src});continue}commitTable(name,b)}
  recheckAll()}
function recheckAll(){for(const name of Object.keys(PREP)){const p=PREP[name],T=M.tables[name];if(!T||p.err)continue;const all=[...T.rows,...(p.quar||[]).map(q=>q.row)];const{issues}=evalRules(name,all,T.cols,p);p.issues=issues}}
function dataBlocks(){return Object.entries(PREP).flatMap(([n,p])=>[...(p.err?[{table:n,label:'Cleaning steps',msg:p.err.msg}]:[]),...(p.issues||[]).filter(i=>i.sev==='block').map(i=>({table:n,...i}))])}
function dataWarnCount(){return Object.values(PREP).reduce((n,p)=>n+(p.issues||[]).filter(i=>i.sev!=='block').length,0)}

/* ---------- persistence ---------- */
function prepJSON(withRaw){return Object.fromEntries(Object.entries(PREP).map(([k,p])=>[k,{src:p.src,path:p.path||'',steps:p.steps,rules:p.rules,lastCount:p.lastCount||0,loadedAt:p.loadedAt||'',...(withRaw?{raw:p.raw}:{})}]))}
function prepFrom(o,keepRaw){const old=PREP;PREP={};for(const[k,v]of Object.entries(o||{}))PREP[k]={...JSON.parse(JSON.stringify({...v,raw:undefined})),raw:v.raw||(keepRaw?old[k]?.raw:null)||null};
  if(keepRaw){for(const k of Object.keys(PREP))if(PREP[k].raw){const b=buildTable(k);if(b.err)PREP[k].err=b.err;else commitTable(k,b)}recheckAll()}}
function prepAdopt(name,rows,src,cols){PREP[name]={src:src||name+'.csv',path:'',raw:gridFromObjects(rows,cols),steps:[{t:'promote',n:1}],rules:[],lastCount:rows.length,loadedAt:new Date().toISOString()}}

/* ---------- import and refresh ---------- */
function prepImport(list){const done=[];let first=null;
  for(const f of list){try{const raw=csvRows(f.text);if(raw.length<2)throw Error('no rows found');let name=f.name.replace(/\.[^.]+$/,'').replace(/[^A-Za-z0-9_]/g,'_').replace(/^(\d)/,'_$1')||'Table';
      const ex=M.tables[name];if(ex&&ex.auto)name+='_csv';first=first||name;
      if(PREP[name]){const p=PREP[name],b=buildTable(name,raw);
        if(b.err){p.pending={raw,src:f.name,path:f.path||'',err:b.err.msg};done.push(`${name} not refreshed: ${b.err.msg}`);continue}
        const blk=b.issues.filter(i=>i.sev==='block');if(blk.length){p.pending={raw,src:f.name,path:f.path||'',issues:blk};done.push(`${name} not refreshed: ${blk.length} blocking check${blk.length===1?'':'s'} failed`);continue}
        p.lastCount=M.tables[name]?.rows.length||p.lastCount;p.raw=raw;p.src=f.name;if(f.path)p.path=f.path;p.loadedAt=new Date().toISOString();p.pending=null;commitTable(name,b);done.push(`refreshed ${name} (${b.rows.length.toLocaleString('en-GB')} rows)`)}
      else{PREP[name]={src:f.name,path:f.path||'',raw,steps:[{t:'promote',n:1}],rules:[],lastCount:0,loadedAt:new Date().toISOString()};const b=buildTable(name);commitTable(name,b);PREP[name].lastCount=b.rows.length;done.push(`added ${name} (${b.rows.length.toLocaleString('en-GB')} rows)`)}}
    catch(e){done.push(f.name+' failed: '+e.message)}}
  const added=ensureDateTable();M.rels=M.rels.map(normRel);computeCalcs();recheckAll();M.dataVer++;M.measures.forEach(m=>m.ast=null);M.loadedAt=new Date().toISOString();undoS.length=0;redoS.length=0;
  impMsg='Last import: '+done.join('; ')+(added.length?'. Linked to the Date table: '+added.join(', '):'')+'.';if(first)R.dtab=first;R.dstep=null;setView('data');dirty();render();toast(done.join('; '))}
function afterDataChange(){ensureDateTable();M.rels=M.rels.map(normRel);computeCalcs();recheckAll();M.dataVer++;M.measures.forEach(m=>m.ast=null);dirty()}
function rerun(name){const p=PREP[name],b=buildTable(name);if(b.err){p.err=b.err;return false}commitTable(name,b);afterDataChange();return true}
async function refreshTables(names){if(!NATIVE?.readFile){toast('Choose the new file(s) — a file with the same name refreshes its table');importDialog();return}
  const list=[],miss=[];for(const n of names){const p=PREP[n];if(!p?.path){miss.push(n);continue}const r=await NATIVE.readFile(p.path);if(r)list.push({name:n+'.csv',text:r.text,path:p.path});else miss.push(n)}
  if(list.length)prepImport(list);if(miss.length)toast('Couldn’t find the source file for '+miss.join(', ')+'. Import it again to refresh.')}

/* ---------- Data view ---------- */
const dstate=()=>{const n=R.dtab&&PREP[R.dtab]?R.dtab:Object.keys(PREP)[0];R.dtab=n;return n?PREP[n]:null};
function dataCmds(B,G,au){const p=dstate(),has=!!p&&au,c=!!(has&&R.dcol);
  return G('Data',B('import','Import CSV…','import')+B('drefresh','Refresh','refresh',{dis:!has,tip:'Load the latest copy of this table’s file'})+B('drefreshall','Refresh all','refresh',{dis:!au||!Object.keys(PREP).length}))
    +G('Reshape',B('ds:skip','Remove rows','trash',{dis:!has})+B('ds:remove','Remove column','trash',{dis:!c})+B('ds:unpivot','Unpivot','order',{dis:!has})+B('ds:split','Split column','fitw',{dis:!c})+B('ds:merge','Merge columns','join',{dis:!has})+B('ds:filldown','Fill down','alB',{dis:!c}))
    +G('Clean',B('ds:trim','Trim','brush',{dis:!has})+B('ds:nulls','Blank values','reset',{dis:!has})+B('ds:replace','Replace','paste',{dis:!c})+B('ds:map','Map values','link',{dis:!c})+B('ds:case','Case','alL',{dis:!c})+B('ds:filter','Filter rows','reset',{dis:!c})+B('ds:dedupe','Duplicates','dup',{dis:!has,tip:'Remove duplicate rows'}))
    +G('Type',B('ds:type','Change type','calccol',{dis:!c}))
    +G('Checks',B('drule','Add check','rule',{dis:!has,tip:'Add a data quality check on the selected column'}))}
function stepAt(){const p=dstate();return R.dstep==null||R.dstep>=p.steps.length?p.steps.length-1:R.dstep}
function addStep(t){const p=dstate();if(!p)return;const at=stepAt(),st=runSteps(p.raw,p.steps,at),col=R.dcol&&st.cols.includes(R.dcol)?R.dcol:st.cols[0]||'';
  const d={promote:{n:1},skip:{from:'top',n:1},remove:{cols:col?[col]:[]},keep:{cols:[...st.cols]},rename:{col,to:col},type:{col,type:'text',fmt:'dmy'},trim:{cols:[]},case:{col,mode:'title'},replace:{col,find:'',with:'',whole:false},map:{col,pairs:[]},nulls:{tokens:NULLS_DEFAULT},
    filldown:{cols:col?[col]:[]},split:{col,delim:',',names:''},merge:{cols:[],sep:' ',name:'Merged'},unpivot:{cols:[],attr:'Attribute',value:'Value'},filter:{col,op:'notblank',val:''},dedupe:{cols:[]}}[t];
  pushUndo();p.steps.splice(at+1,0,{t,...JSON.parse(JSON.stringify(d))});R.dstep=at+1;R.dsub='preview';rerun(R.dtab);render(true)}
function dataCmd(c){const p=dstate();
  if(c.startsWith('ds:')){addStep(c.slice(3));return true}
  if(c.startsWith('dt:')){if(!p||!R.dcol)return true;addStep('type');const s=p.steps[R.dstep];s.type=c.slice(3);if(s.type==='date')s.fmt='dmy';rerun(R.dtab);render(true);return true}
  switch(c){
    case'drefresh':if(p)refreshTables([R.dtab]);return true;
    case'drefreshall':refreshTables(Object.keys(PREP));return true;
    case'drule':{if(!p)return true;pushUndo();const T=M.tables[R.dtab],col=R.dcol&&T?.cols.some(x=>x.name===R.dcol)?R.dcol:T?.cols[0]?.name||'';p.rules.push({id:uid('q'),t:'notblank',col,sev:'warn',q:false});R.dsub='checks';recheckAll();dirty();setView('data');render(true);return true}}
  return false}
function qbar(s,n){if(!s||!n)return'';const w=x=>(x/n*100).toFixed(1)+'%';return`<span class="qbar" title="${s.valid.toLocaleString('en-GB')} valid · ${s.err.toLocaleString('en-GB')} errors · ${s.empty.toLocaleString('en-GB')} blank"><i class="ok" style="width:${w(s.valid)}"></i><i class="er" style="width:${w(s.err)}"></i><i class="em" style="width:${w(s.empty)}"></i></span>`}
function tblStatus(p){if(p.err||p.pending)return['block','⛔'];const b=(p.issues||[]).some(i=>i.sev==='block'),w=(p.issues||[]).length;return b?['block','⛔']:w?['warn','⚠']:['ok','✓']}
function renderData(){const names=Object.keys(PREP);
  let h=`<div class="dv"><aside class="dtl"><div class="lbl">Tables from files</div>${names.map(n=>{const p=PREP[n],[cls,ic]=tblStatus(p),T=M.tables[n];return`<button class="dti" data-a="dtab" data-v="${esc(n)}" aria-pressed="${n===R.dtab}"><span class="st ${cls}">${ic}</span><b>${esc(n)}</b><small>${(T?.rows.length||0).toLocaleString('en-GB')} rows · ${esc(p.src||'')}</small></button>`}).join('')||'<p class="note">Import a CSV file to start.</p>'}
    ${Object.values(M.tables).filter(T=>!PREP[T.name]).map(T=>`<div class="dti off"><b>${esc(T.name)}</b><small>${T.auto?'Built by just_bi':'Not from a file'}</small></div>`).join('')}</aside><section class="dmain">`;
  const p=dstate();if(!p)return h+`<div class="doc"><h2>Data</h2><p class="lead">Import CSV files here. Each file becomes a table, and every cleaning step you add is recorded and replayed whenever the file is refreshed, so the original file is never changed.</p><button class="btn pri" data-a="cmd" data-c="import">Import CSV…</button></div></section></div>`;
  const n=R.dtab,T=M.tables[n],at=stepAt(),st=runSteps(p.raw,p.steps,at),f=st.err?null:finish(st),sub=R.dsub||'preview',iss=p.issues||[];
  h+=`<div class="dhead"><div><h2>${esc(n)}</h2><p class="note">${esc(p.src||'')}${p.loadedAt?' · loaded '+new Date(p.loadedAt).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''} · ${(T?.rows.length||0).toLocaleString('en-GB')} rows in the model${p.quar?.length?` · ${p.quar.length} in quarantine`:''}</p></div></div>`;
  if(p.pending)h+=`<div class="banner warn"><b>The new copy of ${esc(p.pending.src)} wasn’t loaded.</b> ${p.pending.err?esc(p.pending.err):p.pending.issues.map(i=>esc(i.label)+': '+esc(i.msg)).join('; ')}. The last good data is still in use. <span class="row" style="margin-top:6px"><button class="btn sm warn" data-a="dpend" data-d="load">Load it anyway</button><button class="btn sm" data-a="dpend" data-d="drop">Discard it</button></span></div>`;
  if(p.err)h+=`<div class="banner warn"><b>Step ${p.err.step+1} (${esc(STEPS[p.steps[p.err.step]?.t]?.l||'')}) failed:</b> ${esc(p.err.msg)} Fix or delete that step; the table keeps its last good data until then.</div>`;
  if(iss.length&&!p.err)h+=`<div class="banner${iss.some(i=>i.sev==='block')?' warn':''}">${iss.filter(i=>i.sev==='block').length?`<b>${iss.filter(i=>i.sev==='block').length} blocking check(s) failed: publishing is paused until they pass.</b> `:''}${iss.length} check${iss.length===1?' needs':'s need'} attention. <button class="lnk" data-a="dsub" data-v="checks">See checks</button></div>`;
  h+=`<div class="dtabs">${[['preview','Preview'],['profile','Profile'],['checks',`Checks${iss.length?' ('+iss.length+')':''}`],['quar',`Quarantine${p.quar?.length?' ('+p.quar.length+')':''}`]].map(([k,l])=>`<button data-a="dsub" data-v="${k}" aria-pressed="${sub===k}">${l}</button>`).join('')}${at<p.steps.length-1?`<span class="note">Showing the data after step ${at+1} of ${p.steps.length}</span>`:''}</div>`;
  if(sub==='preview'){if(st.err)h+=`<div class="banner warn">${esc(st.err.msg)}</div>`;else{const N=f.rows.length,lim=200;
      h+=`<div class="dgridw"><table class="dgrid"><thead><tr><th class="rn">#</th>${f.cols.map(c=>{const s=f.stats[c.name],ty=c.type||M.tables[n]?.cols.find(x=>x.name===c.name)?.type||'auto';return`<th data-a="dcol" data-v="${esc(c.name)}" class="${R.dcol===c.name?'sel':''}" title="Click to select this column"><span class="cty">${ty==='number'?'123':ty==='date'?'📅':ty==='text'?'abc':'?'}</span>${esc(c.name)}${qbar(s,N)}</th>`}).join('')}</tr></thead>
        <tbody>${f.rows.slice(0,lim).map((o,i)=>`<tr><td class="rn">${i+1}</td>${f.cols.map(c=>{const v=o[c.name];return`<td class="${v==null?'nul':typeof v==='number'?'num':''}${R.dcol===c.name?' sel':''}">${v==null?(st.rows[i]?.[st.cols.indexOf(c.name)]?`<span class="bad" title="Couldn’t read this as ${c.type}">${esc(st.rows[i][st.cols.indexOf(c.name)])}</span>`:''):esc(v)}</td>`}).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="note">${N>lim?`First ${lim} of ${N.toLocaleString('en-GB')} rows. `:''}Green: read correctly · red: couldn’t be read as the column’s type · grey: blank. Select a column, then use the ribbon to add a step.</p>`}}
  else if(sub==='profile'&&f){const N=f.rows.length;h+=`<div class="scroll"><table class="gt"><thead><tr><th>Column</th><th>Type</th><th>Quality</th><th class="r">Valid</th><th class="r">Errors</th><th class="r">Blank</th><th class="r">Distinct</th><th>Min</th><th>Max</th><th>Most common</th></tr></thead><tbody>${f.cols.map(c=>{const s=f.stats[c.name],vs=f.rows.map(o=>o[c.name]).filter(v=>v!=null),cnt=new Map();vs.forEach(v=>cnt.set(v,(cnt.get(v)||0)+1));
      const top=[...cnt].sort((a,b)=>b[1]-a[1]).slice(0,3),sorted=[...vs].sort((a,b)=>a<b?-1:a>b?1:0),ty=M.tables[n]?.cols.find(x=>x.name===c.name)?.type||c.type;
      return`<tr><td><b>${esc(c.name)}</b></td><td>${esc(ty||'auto')}</td><td>${qbar(s,N)}</td><td class="r">${s.valid.toLocaleString('en-GB')}</td><td class="r${s.err?' bad':''}">${s.err.toLocaleString('en-GB')}${s.errs.length?`<small> e.g. ${s.errs.map(e=>'“'+esc(e.v)+'”').join(', ')}</small>`:''}</td><td class="r">${s.empty.toLocaleString('en-GB')}</td><td class="r">${cnt.size.toLocaleString('en-GB')}</td><td>${esc(sorted[0]??'')}</td><td>${esc(sorted[sorted.length-1]??'')}</td><td>${top.map(([v,k])=>esc(v)+' <small>('+k+')</small>').join(', ')}</td></tr>`}).join('')}</tbody></table></div>`}
  else if(sub==='checks'){const cols=(T?.cols||[]).filter(c=>!c.calc).map(c=>c.name),rels=M.rels.filter(r=>r.from.table===n);
    h+=`<p class="note">Checks run on every load and refresh. A <b>warning</b> is shown on the contents page; a <b>blocking</b> check stops a refreshed file from replacing good data and pauses publishing. Ticking <b>quarantine</b> moves failing rows out of the table so you can review them.</p>`;
    h+=p.rules.length?p.rules.map(r=>{const is=iss.find(i=>i.id===r.id),sel=(k,opts,v)=>`<select data-a="drset" data-id="${r.id}" data-k="${k}">${opts.map(([a,b])=>`<option value="${esc(a)}"${String(v)===String(a)?' selected':''}>${esc(b)}</option>`).join('')}</select>`,inp=(k,ph,w=120)=>`<input id="dr-${r.id}-${k}" data-a="drset" data-id="${r.id}" data-k="${k}" value="${esc(r[k]??'')}" placeholder="${esc(ph)}" style="width:${w}px">`;
      return`<div class="rule ${is?is.sev:'pass'}"><span class="st">${is?(is.sev==='block'?'⛔':'⚠'):'✓'}</span>${sel('t',Object.entries(RULES).map(([k,v])=>[k,v.l]),r.t)}
        ${r.t==='orphans'?sel('rel',[['','Choose a join'],...rels.map(x=>[x.id,`${x.from.cols.join(' + ')} → ${x.to.table}`])],r.rel||''):r.t==='rowchange'?inp('pct','% change',70)+'<span>% change</span>':sel('col',cols.map(c=>[c,c]),r.col)}
        ${r.t==='inlist'?inp('vals','London, Leeds, Bristol',220):r.t==='pattern'?inp('re','e.g. ^C\\d{3}$',150):r.t==='range'?inp('min','min',80)+inp('max','max',80):r.t==='fresh'?inp('days','days',60)+'<span>days</span>':r.t==='total'?inp('value','control total',120)+inp('tol','tolerance',80):''}
        ${sel('sev',[['warn','Warning'],['block','Blocking']],r.sev)}${RULES[r.t]?.row?`<label class="chk"><input type="checkbox" data-a="drset" data-id="${r.id}" data-k="q"${r.q?' checked':''}> quarantine</label>`:''}<button class="mini" data-a="drdel" data-id="${r.id}" title="Delete check">✕</button>
        <div class="rmsg">${is?esc(is.msg)+(is.sample?.length?` <small>e.g. ${is.sample.map(x=>esc(x)).join(', ')}</small>`:''):'Passing'}</div></div>`}).join(''):'<p class="note">No checks yet. Select a column and choose <b>Add check</b>.</p>';
    h+=`<button class="btn" data-a="cmd" data-c="drule">Add check</button>`}
  else if(sub==='quar'){const q=p.quar||[];h+=q.length?`<div class="row" style="margin-bottom:8px"><button class="btn" data-a="dqexp">Export quarantine as CSV</button></div><div class="dgridw"><table class="dgrid"><thead><tr><th>Why</th>${(T?.cols||[]).filter(c=>!c.calc).map(c=>`<th>${esc(c.name)}</th>`).join('')}</tr></thead><tbody>${q.slice(0,300).map(x=>`<tr><td class="bad">${esc(x.why.join('; '))}</td>${(T?.cols||[]).filter(c=>!c.calc).map(c=>`<td>${esc(x.row[c.name]??'')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p class="note">Nothing in quarantine. Tick <b>quarantine</b> on a check to move failing rows here instead of loading them.</p>'}
  return h+'</section></div>'}
function dataPane(){const p=dstate();if(!p)return'';const at=stepAt();
  let h=`<div class="pane-h"><b>Applied steps</b><span class="note">${esc(R.dtab)}</span></div><div class="pbody"><ol class="steps">${p.steps.map((s,i)=>`<li class="${i===at?'sel':''}${p.err?.step===i?' bad':''}"><button class="stp" data-a="dstep" data-v="${i}"><b>${esc(STEPS[s.t]?.l||s.t)}</b><small>${esc(STEPS[s.t]?.d(s)||'')}</small></button><span class="sa"><button class="mini" data-a="dsmove" data-v="${i}" data-d="-1" title="Move up">▲</button><button class="mini" data-a="dsmove" data-v="${i}" data-d="1" title="Move down">▼</button><button class="mini" data-a="dsdel" data-v="${i}" title="Delete step">✕</button></span></li>`).join('')}</ol>
    ${p.steps.length?'':'<p class="note">No steps: the file is used as it is.</p>'}`;
  const s=p.steps[at];if(s){const inCols=runSteps(p.raw,p.steps,at-1).cols,D=STEPS[s.t];
    h+=`<div class="form stepf"><h4 class="full">${esc(D.l)}</h4>${D.p.map(([k,l,ty,opts])=>{if(ty==='sel')return(k==='fmt'&&s.type!=='date')?'':`<label class="full">${l}<select id="ds-${k}" data-a="dsset" data-k="${k}">${opts.map(([a,b])=>`<option value="${a}"${s[k]===a?' selected':''}>${esc(b)}</option>`).join('')}</select></label>`;
      if(ty==='col')return`<label class="full">${l}<select data-a="dsset" data-k="${k}">${inCols.map(c=>`<option${s[k]===c?' selected':''}>${esc(c)}</option>`).join('')}${inCols.includes(s[k])?'':`<option selected>${esc(s[k]||'')}</option>`}</select></label>`;
      if(ty==='cols')return`<div class="full"><span class="lbl">${l}</span><div class="row wrap">${[...new Set([...inCols,...s[k]])].map(c=>`<button class="chip sm${inCols.includes(c)?'':' bad'}" data-a="dscol" data-k="${k}" data-v="${esc(c)}" aria-pressed="${s[k].includes(c)}">${esc(c)}</button>`).join('')}</div></div>`;
      if(ty==='chk')return`<label class="chk full"><input type="checkbox" data-a="dsset" data-k="${k}"${s[k]?' checked':''}> ${l}</label>`;
      if(ty==='pairs')return`<label class="full">${l}<textarea id="ds-${k}" data-a="dsset" data-k="${k}" rows="5" placeholder="LDN => London">${esc(s[k].map(([a,b])=>a+' => '+b).join('\n'))}</textarea></label>`;
      return`<label class="full">${l}<input id="ds-${k}" ${ty==='num'?'type="number" min="0"':''} data-a="dsset" data-k="${k}" value="${esc(s[k]??'')}"></label>`}).join('')}</div>`}
  return h+'</div>'}
function dataClick(a,d){const p=dstate();
  switch(a){
    case'dtab':R.dtab=d.v;R.dstep=null;R.dcol=null;render();return true;
    case'dsub':R.dsub=d.v;render(true);return true;
    case'dcol':R.dcol=R.dcol===d.v?null:d.v;render(true);return true;
    case'dstep':R.dstep=+d.v;render(true);return true;
    case'dsdel':pushUndo();p.steps.splice(+d.v,1);R.dstep=Math.min(+d.v,p.steps.length-1);if(!rerun(R.dtab))dirty();render(true);return true;
    case'dsmove':{const i=+d.v,j=i+(+d.d);if(j<0||j>=p.steps.length)return true;pushUndo();[p.steps[i],p.steps[j]]=[p.steps[j],p.steps[i]];R.dstep=j;rerun(R.dtab);dirty();render(true);return true}
    case'dscol':{const s=p.steps[stepAt()];if(!s)return true;pushUndo('dscol');const l=s[d.k];s[d.k]=l.includes(d.v)?l.filter(x=>x!==d.v):[...l,d.v];rerun(R.dtab);dirty();render(true);return true}
    case'drdel':pushUndo();p.rules=p.rules.filter(r=>r.id!==d.id);rerun(R.dtab);render(true);return true;
    case'dpend':{const q=p.pending;if(!q)return true;if(d.d==='load'){p.pending=null;p.lastCount=M.tables[R.dtab]?.rows.length||p.lastCount;p.raw=q.raw;p.src=q.src;if(q.path)p.path=q.path;p.loadedAt=new Date().toISOString();rerun(R.dtab);toast('Loaded the new file')}else{p.pending=null;dirty()}render(true);return true}
    case'dqexp':{const T=M.tables[R.dtab],cs=T.cols.filter(c=>!c.calc).map(c=>c.name),qq=x=>{const s=x==null?'':String(x);return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
      saveFile(safeName(R.dtab+'-quarantine')+'.csv','﻿'+[['Why',...cs],...p.quar.map(x=>[x.why.join('; '),...cs.map(c=>x.row[c])])].map(l=>l.map(qq).join(',')).join('\r\n'),'csv');return true}}
  return false}
function dataChange(a,d,el){const p=dstate();
  if(a==='dsset'){const s=p.steps[stepAt()];if(!s)return true;pushUndo('ds'+d.k);let v=el.type==='checkbox'?el.checked:el.value;
    if(STEPS[s.t].p.find(x=>x[0]===d.k)?.[2]==='num')v=Math.max(0,parseInt(v,10)||0);if(d.k==='pairs')v=String(v).split('\n').map(l=>l.split('=>')).filter(x=>x.length>1&&x[0].trim()).map(([f,...t])=>[f.trim(),t.join('=>').trim()]);
    s[d.k]=v;if(!rerun(R.dtab))dirty();render(true);return true}
  if(a==='drset'){const r=p.rules.find(x=>x.id===d.id);if(!r)return true;pushUndo('dr'+d.k);r[d.k]=el.type==='checkbox'?el.checked:el.value;
    if(d.k==='t'&&r.t==='orphans'&&!r.rel)r.rel=M.rels.find(x=>x.from.table===R.dtab)?.id||'';if(d.k==='t'&&r.t==='fresh'&&!r.days)r.days=35;if(d.k==='t'&&r.t==='rowchange'&&!r.pct)r.pct=20;
    rerun(R.dtab);render(true);return true}
  return false}
function dataInput(a,d,el){if(a==='dsset'&&el.tagName!=='SELECT'&&el.type!=='checkbox'){clearTimeout(inT);inT=setTimeout(()=>dataChange(a,d,el),450);return true}
  if(a==='drset'&&el.tagName==='INPUT'&&el.type!=='checkbox'){clearTimeout(inT);inT=setTimeout(()=>dataChange(a,d,el),450);return true}return false}

function samplePrepBike(){PREP={};for(const n of['Sales','Customers','Products','Targets'])prepAdopt(n,M.tables[n].rows,n+'.csv');
  const c=PREP.Customers,ri=c.raw[0].indexOf('Region');c.raw[3][ri]='NTH';c.raw[8][ri]=' north ';c.raw[16][ri]='South\u00A0';
  c.steps.push({t:'trim',cols:['Region']},{t:'map',col:'Region',pairs:[['NTH','North'],['north','North'],['STH','South']]});
  c.rules=[{id:'q1',t:'unique',col:'CustomerID',sev:'block',q:false},{id:'q2',t:'pattern',col:'CustomerID',re:'^C\\d{3}$',sev:'warn',q:false},{id:'q3',t:'inlist',col:'Region',vals:'North, South, East, West',sev:'warn',q:false}];
  const f=PREP.Sales;f.rules=[{id:'q4',t:'orphans',rel:M.rels.find(r=>r.from.table==='Sales'&&r.to.table==='Customers')?.id||'',sev:'block',q:true},{id:'q5',t:'notblank',col:'Amount',sev:'warn',q:false},{id:'q6',t:'range',col:'Units',min:'1',max:'50',sev:'warn',q:false},{id:'q7',t:'fresh',col:'Date',days:'45',sev:'warn',q:false}];
  const b=buildTable('Customers');if(b.err)throw Error(b.err.msg);commitTable('Customers',b);recheckAll()}
function samplePrepLaw(){PREP={};for(const n of['Fees','Clients','Services','RateCard'])prepAdopt(n,M.tables[n].rows,n+'.csv');
  const c=PREP.Clients,ri=c.raw[0].indexOf('Office');c.raw[3][ri]='KGM';c.raw[8][ri]=' kingsmere ';c.raw[16][ri]='Hollowbridge\u00A0';
  c.steps.push({t:'trim',cols:['Office']},{t:'map',col:'Office',pairs:[['KGM','Kingsmere'],['kingsmere','Kingsmere'],['HBR','Hollowbridge']]});
  c.rules=[{id:'q1',t:'unique',col:'ClientID',sev:'block',q:false},{id:'q2',t:'pattern',col:'ClientID',re:'^C\\d{3}$',sev:'warn',q:false},{id:'q3',t:'inlist',col:'Office',vals:'Kingsmere, Hollowbridge, Eastmarsh, Westhaven',sev:'warn',q:false}];
  const f=PREP.Fees;f.rules=[{id:'q4',t:'orphans',rel:M.rels.find(r=>r.from.table==='Fees'&&r.to.table==='Clients')?.id||'',sev:'block',q:true},{id:'q5',t:'notblank',col:'Fee',sev:'warn',q:false},{id:'q6',t:'range',col:'Hours',min:'0',max:'200',sev:'warn',q:false},{id:'q7',t:'fresh',col:'Date',days:'45',sev:'warn',q:false}];
  const b=buildTable('Clients');if(b.err)throw Error(b.err.msg);commitTable('Clients',b);recheckAll()}
