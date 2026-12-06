'use strict';
/* just_bi web view: tooltips, per-visual menu (copy image/data, PDF, CSV), quick PDF of a page or the whole document, published web page export */
const SHELL_HTML=document.getElementById('app')?.outerHTML||'';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- tooltips ---------- */
let tipKey=null;
function hideTip(){const t=$('#tip');if(t&&!t.hidden){t.hidden=true;t.innerHTML=''}tipKey=null}
const tipField=v=>v.type==='table'?(v.cols||[])[0]:v.field;
function tooltipPage(create){let P=M.pages.find(p=>p.tooltip);if(!P&&create){P=newPage('Tooltips');P.hidden=true;P.tooltip=true;P.ch=900;M.pages.push(P);S.roles.forEach(r=>r.pages.add(P.id))}return P}
function tooltipBlocks(){return M.pages.filter(p=>p.tooltip).flatMap(p=>p.visuals.filter(x=>x.type==='block').map(b=>({key:p.id+':'+b.id,P:p,B:b})))}
function blockFor(v){if(!v.tooltip||v.tooltip==='none')return null;const[pid,bid]=String(v.tooltip).split(':'),TP=page(pid),B=TP?.visuals.find(x=>x.id===bid&&x.type==='block');return B?{TP,B}:null}
function blockTipHTML(v,P,cat){const bl=blockFor(v);if(!bl)return null;const{TP,B}=bl,f=fld(tipField(v));let ctx=pageCtx(P,v.id);if(cat!=null&&f)ctx=[...ctx,flt(f,[cat])];
  const kids=inBlock(TP,B).filter(x=>x.type!=='slicer').sort(byZ),ox=kids.length?Math.min(...kids.map(x=>x.x))-8:B.x,oy=kids.length?Math.min(...kids.map(x=>x.y))-8:B.y,bw=kids.length?Math.max(...kids.map(x=>x.x+x.w))+8-ox:B.w,bh=kids.length?Math.max(...kids.map(x=>x.y+x.h))+8-oy:B.h,k=Math.min(1,560/bw,420/bh);
  const body=kids.map(x=>{let b;try{b=visBody(x,TP,ctx,{print:true})}catch(e){b=errBox(e.message)}return`<section class="vis t-${x.type}" style="position:absolute;left:${x.x-ox}px;top:${x.y-oy}px;width:${x.w}px;height:${x.h}px;${visStyle(x)}">${titleHTML(x)}<div class="vbody">${b}</div></section>`}).join('');
  return`${cat!=null&&f?`<div class="tiph"><span>${esc(f.col)}</span><b>${esc(cat)}</b></div>`:''}<div class="tipsz" style="width:${Math.round(bw*k)}px;height:${Math.round(bh*k)}px"><div class="tipb" style="width:${bw}px;height:${bh}px;transform:scale(${k});${canvasVars(TP)}">${body||'<div class="note" style="padding:12px">This tooltip block is empty: put visuals inside it on the Tooltips page.</div>'}</div></div>`}
function placeTip(x,y){const t=$('#tip'),r=t.getBoundingClientRect();let L=x+16,T=y+18;if(L+r.width>innerWidth-8)L=Math.max(8,x-r.width-16);if(T+r.height>innerHeight-8)T=Math.max(8,y-r.height-12);t.style.left=L+'px';t.style.top=T+'px'}
document.addEventListener('pointermove',e=>{
  if(R.view!=='report'||R.edit||R.mode!=='web'||drag||R.vmenu||R.dd||e.pointerType==='touch'){if(tipKey)hideTip();return}
  const visEl=e.target.closest?.('.vis[data-id]');if(!visEl||e.target.closest('.vmb,.ddb,.chip,input,select')){if(tipKey)hideTip();return}
  const P=page(R.page),v=P?.visuals.find(x=>x.id===visEl.dataset.id);if(!v||v.tooltip==='none'){if(tipKey)hideTip();return}
  const mk=e.target.closest('[data-tip],[data-v][data-vis]'),cat=mk?.dataset.v,hasBlock=!!blockFor(v),cardish=['card','multicard','kpi','gauge','text','image'].includes(v.type);
  let key=null,build=null;
  if(hasBlock&&(cat!=null||cardish)){key=v.id+'|b|'+(cat??'');build=()=>blockTipHTML(v,P,cat??null)}
  else if(mk?.dataset.tip){const L=mk.dataset.tip.split('\n');key=v.id+'|t|'+mk.dataset.tip;build=()=>`<div class="tipt"><b>${esc(L[0])}</b>${L.slice(1).map(l=>{const i=l.lastIndexOf(': ');return i>0?`<div class="tr"><span>${esc(l.slice(0,i))}</span><span>${esc(l.slice(i+2))}</span></div>`:`<div>${esc(l)}</div>`}).join('')}</div>`}
  if(!key){if(tipKey)hideTip();return}
  if(key!==tipKey){tipKey=key;let h=null;try{h=build()}catch(err){console.error(err)}if(!h){hideTip();return}const t=$('#tip');t.className='tip'+(hasBlock?' blocktip':'');t.innerHTML=h;t.hidden=false;drawCharts()}
  placeTip(e.clientX,e.clientY)},{passive:true});
document.addEventListener('pointerleave',hideTip);window.addEventListener('blur',hideTip);

/* ---------- visual menu ---------- */
function vmenuHTML(P){const v=P.visuals.find(x=>x.id===R.vmenu?.id);if(!v)return'';const dataOK=!['text','image','shape','block','slicer'].includes(v.type);
  const it=(a,l,ic)=>`<button data-a="vact" data-act="${a}" data-id="${esc(v.id)}">${ci(ic)}<span>${l}</span></button>`;
  return`<div class="vpop" role="menu" style="left:${R.vmenu.x}px;top:${R.vmenu.y}px">${it('img','Copy as image','image')}${dataOK?it('data','Copy data (paste into Excel)','copy'):''}${it('pdf','Export as PDF','pdf')}${dataOK?it('csv','Export data as CSV','import'):''}</div>`}
function visualRows(v,P){const ctx=pageCtx(P,v.id),num=x=>x==null?'':typeof x==='number'?+x.toFixed(6):x;
  switch(v.type){
    case'table':{const d=tableData(v,ctx);return d.err?null:[[...d.cols.map(c=>c.col),...d.ms],...d.rows.map(r=>[...r.k,...r.vals.map(num)])]}
    case'matrix':{const d=matrixData(v,ctx);return d.err?null:[[d.rf.col,...d.cvals.flatMap(c=>d.ms.map(m=>c==null?m:c+' '+m))],...d.rows.map(r=>[r.r,...r.cells.flat().map(num)])]}
    case'scatter':{const d=scatterData(v,ctx);if(d.err)return null;const sz=!!v.sizeMeasure;return[[fld(v.field).col,v.xMeasure,v.yMeasure,...(sz?[v.sizeMeasure]:[])],...d.pts.map(p=>[p.c,num(p.x),num(p.y),...(sz?[num(p.z)]:[])])]}
    case'card':case'gauge':case'kpi':return[[v.measure],[num(mv(v.measure,ctx).v)]];
    case'multicard':{const ms=v.measures||[];return[ms,ms.map(m=>num(mv(m,ctx).v))]}}
  const d=v.type==='combo'?seriesData(v,ctx,{lines:v.lineMeasures||[],secondary:!!v.secondary,noLegend:true}):['pie','treemap','funnel','waterfall'].includes(v.type)?seriesData(v,ctx,{measures:[v.measure],noLegend:true}):seriesData(v,ctx);
  return d.err?null:[[d.f.col,...d.series.map(s=>s.name)],...d.cats.map((c,i)=>[c,...d.series.map(s=>num(s.vals[i]))])]}
async function copyText(text){try{await navigator.clipboard.writeText(text);return true}catch(e){const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();return ok}}
function inlineStyles(src,dst){const cs=getComputedStyle(src);let s='';for(let i=0;i<cs.length;i++){const p=cs[i];s+=p+':'+cs.getPropertyValue(p)+';'}dst.setAttribute('style',s);for(let i=0;i<src.children.length;i++)if(dst.children[i])inlineStyles(src.children[i],dst.children[i])}
async function elementToPNG(el,scale=2){const w=el.offsetWidth,h=el.offsetHeight,cl=el.cloneNode(true);inlineStyles(el,cl);for(const p of['right','bottom','inset-block-start','inset-block-end','inset-inline-start','inset-inline-end'])cl.style.removeProperty(p);Object.assign(cl.style,{position:'relative',left:'0',top:'0',margin:'0',transform:'none'});cl.querySelectorAll('.vmb,.grab,.hd').forEach(x=>x.remove());
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="100%" height="100%">${new XMLSerializer().serializeToString(cl)}</foreignObject></svg>`,img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();const c=document.createElement('canvas');c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);const g=c.getContext('2d');
  g.fillStyle=getComputedStyle(el.closest('.canvas')||document.body).backgroundColor||'#fff';g.fillRect(0,0,c.width,c.height);g.scale(scale,scale);g.drawImage(img,0,0);
  return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error('Could not make the image')),'image/png'))}
async function copyVisualImage(v){const el=[...document.querySelectorAll('#canvas .vis,.flow .vis')].find(x=>x.dataset.id===v.id);if(!el)return;hideTip();
  document.body.classList.add('capturing');await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  try{if(NATIVE?.copyImage){const r=el.getBoundingClientRect();toast(await NATIVE.copyImage({x:r.left,y:r.top,width:r.width,height:r.height})?'Copied the visual as an image. Paste it into an email, Word or PowerPoint.':'Could not copy the image')}
    else{const blob=await elementToPNG(el);try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);toast('Copied the visual as an image. Paste it into an email, Word or PowerPoint.')}
      catch(e){if(framed)toast('This preview blocks the clipboard. Use the desktop app or just_bi.html.');else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=safeName(vtitle(v)||v.type)+'.png';a.click();toast('The clipboard was blocked, so the image was saved as a PNG')}}}}
  catch(e){console.error(e);toast('Could not copy the image: '+e.message)}finally{document.body.classList.remove('capturing')}}
async function visualAction(act,v){const P=page(R.page);R.vmenu=null;render(true);
  if(act==='img')return copyVisualImage(v);
  if(act==='pdf')return quickPDF('visual',v.id);
  const rows=visualRows(v,P);if(!rows){toast('This visual has no data to copy');return}
  if(act==='data'){const ok=await copyText(rows.map(r=>r.map(x=>String(x??'').replace(/[\t\n\r]/g,' ')).join('\t')).join('\n'));toast(ok?`Copied ${rows.length-1} rows. Paste them into Excel.`:'The clipboard is blocked here');return}
  if(act==='csv'){const q=x=>{const s=x==null?'':String(x);return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};if(await saveFile(safeName(vtitle(v)||v.type)+'.csv','﻿'+rows.map(l=>l.map(q).join(',')).join('\r\n'),'csv'))toast('Exported '+(rows.length-1)+' rows')}}

/* ---------- quick PDF: this page, every page, or one visual ---------- */
async function quickPDF(scope,vid){if(framed&&!NATIVE){toast('Saving PDFs works in the desktop app or just_bi.html, not in this preview.');return}R.vmenu=null;hideTip();
  const P=currentPage();if(!P)return;const v=vid&&P.visuals.find(x=>x.id===vid),pages=scope==='doc'?navPages().filter(p=>!p.hidden):[P];
  const tall=scope==='visual'?v.h>v.w*1.1:pages.every(p=>p.ch>p.cw*1.1),saved={mode:R.mode,printLayout:R.printLayout,printScope:R.printScope,orient:R.orient,edit:R.edit,editVis:R.editVis,printVis:R.printVis};
  Object.assign(R,{mode:'print',printLayout:'canvas',printScope:scope==='doc'?'all':'one',orient:tall?'portrait':'landscape',edit:false,editVis:null,printVis:scope==='visual'?vid:null});
  document.body.classList.add('quickprint');render();await sleep(650);
  const name=safeName(M.name)+(scope==='page'?'-'+safeName(P.name):scope==='visual'?'-'+safeName(vtitle(v)||v.type):'');
  try{if(NATIVE){const p=await NATIVE.exportPDF({paper:R.paper,landscape:!tall,name});if(p)setStatus('PDF saved to '+p)}else window.print()}
  finally{Object.assign(R,saved);document.body.classList.remove('quickprint');render(true)}}

/* ---------- export a published web page ---------- */
async function readAsset(rel){if(NATIVE?.readAppFile){try{return await NATIVE.readAppFile(rel)}catch(e){return null}}try{const r=await fetch(rel);if(r.ok)return await r.text()}catch(e){}return null}
async function appSource(){const css=[],js=[];
  for(const el of document.querySelectorAll('head style,head link[rel=stylesheet]')){if(el.id==='pagesize')continue;if(el.tagName==='STYLE'){css.push(el.textContent);continue}const h=el.getAttribute('href');if(/^https?:/.test(h))continue;const t=await readAsset(h);if(t==null)return null;css.push(t)}
  for(const el of document.querySelectorAll('script')){if(el.type==='application/json'||el.hasAttribute('data-boot'))continue;if(el.src){const t=await readAsset(el.getAttribute('src'));if(t==null)return null;js.push(t)}else js.push(el.textContent)}
  return{css,js}}
function projectFor(u){const o=JSON.parse(toJSON());o.published={viewer:u,at:new Date().toISOString()};
  /* a web page carries the cleaned tables, never the raw files or cleaning steps */delete o.model.prep;o.model.tables=Object.values(M.tables).map(T=>({name:T.name,src:T.src,auto:!!T.auto,cols:T.cols,rows:JSON.parse(JSON.stringify(T.rows))}));if(u==='author')return o;
  const a=accessFor(u),sc=fld(S.col),tbl=n=>o.model.tables.find(t=>t.name===n);
  if(a.rows&&sc&&tbl(sc.table)){const T=tbl(sc.table);T.rows=T.rows.filter(r=>a.rows.has(String(r[sc.col])));
    for(const rel of M.rels.filter(r=>r.to.table===sc.table)){const keys=new Set(T.rows.map(r=>keyOf(r,rel.to.cols))),F=tbl(rel.from.table);if(F)F.rows=F.rows.filter(r=>keys.has(keyOf(r,rel.from.cols)))}}
  for(const k of a.hidden){const f=fld(k),T=f&&tbl(f.table);if(T)for(const r of T.rows)r[f.col]=null}
  const okp=p=>a.none?false:(a.pages==null||a.pages.has(p.id)||p.tooltip);o.model.reports=(o.model.reports||[]).map(r=>({...r,pages:r.pages.filter(okp)})).filter(r=>r.pages.some(p=>!p.tooltip));
  if(!o.model.reports.some(r=>r.id===o.model.cur))o.model.cur=o.model.reports[0]?.id;const keep=new Set(o.model.reports.map(r=>r.id));
  if(o.model.contents)o.model.contents.sections=o.model.contents.sections.map(s=>({...s,tiles:s.tiles.filter(t=>keep.has(t.report)&&(!t.page||o.model.reports.some(r=>r.pages.some(p=>p.id===t.page))))})).filter(s=>s.tiles.length);o.sec.users=o.sec.users.filter(x=>x.id===u);o.sec.member={[u]:o.sec.member[u]||[]};return o}
/* the whole app as one page; boot is a small script that tells it how to start */
function pageHTML(src,title,boot,bodyCls,extra=''){return`<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
${src.css.map(c=>`<style>${c.replace(/<\/style/gi,'<\\/style')}</style>`).join('\n')}<style id="pagesize"></style></head>
<body class="${bodyCls}">${SHELL_HTML}<div id="tip" class="tip" hidden></div><div id="toast" role="status" aria-live="polite"></div><input type="file" id="csvFile" hidden><input type="file" id="openFile" hidden>
${extra}<script data-boot>${boot}</script>
${src.js.map(j=>`<script>${j.replace(/<\/script/gi,'<\\/script')}</script>`).join('\n')}</body></html>`}
async function exportWebPage(){const src=await appSource();if(!src){toast('Export the web page from the desktop app or from just_bi.html.');return}
  const who=viewer,name=who==='author'?'':S.users.find(x=>x.id===who)?.name,json=JSON.stringify(projectFor(who)).replace(/</g,'\\u003c');
  const html=`<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(M.name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
${src.css.map(c=>`<style>${c.replace(/<\/style/gi,'<\\/style')}</style>`).join('\n')}<style id="pagesize"></style></head>
<body class="published locked">${SHELL_HTML}<div id="tip" class="tip" hidden></div><div id="toast" role="status" aria-live="polite"></div><input type="file" id="csvFile" hidden><input type="file" id="openFile" hidden>
<script type="application/json" id="justbi-project">${json}</script><script data-boot>window.JUSTBI_PUBLISHED=true</script>
${src.js.map(j=>`<script>${j.replace(/<\/script/gi,'<\\/script')}</script>`).join('\n')}</body></html>`;
  if(await saveFile(safeName(M.name)+'.html',html,'html'))toast(who==='author'?'Web page exported. It contains all the data in this project.':`Web page exported for ${name}. Only the rows and columns they can see are inside it.`)}
