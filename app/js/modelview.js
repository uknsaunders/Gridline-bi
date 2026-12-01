'use strict';
/* Gridline model diagram: tables as cards, joins as lines. Drag a header to move a table; drag a column onto another table's column to join them. */
const CARD_W=220,HEAD_H=36,ROW_H=22;
const cardH=T=>HEAD_H+T.cols.length*ROW_H+8;
function autoLayout(force){M.layout=force?{}:(M.layout||{});const names=Object.keys(M.tables);if(names.every(n=>M.layout[n]))return;
  const many=new Set(M.rels.map(r=>r.from.table)),one=new Set(M.rels.map(r=>r.to.table)),linked=new Set([...many,...one]);
  const facts=names.filter(n=>many.has(n)&&!one.has(n)),mid=names.filter(n=>many.has(n)&&one.has(n)),dims=names.filter(n=>one.has(n)&&!many.has(n)),loose=names.filter(n=>!linked.has(n));
  const col=(list,x)=>{let y=30;for(const n of list){if(!M.layout[n])M.layout[n]={x,y};y=M.layout[n].y+cardH(M.tables[n])+30}};
  const left=dims.filter((_,i)=>i%2===0),right=dims.filter((_,i)=>i%2===1);
  col(left,30);col([...facts,...mid],30+CARD_W+150);col(right,30+2*(CARD_W+150));col(loose,30+3*(CARD_W+150))}
function relKeySet(){const s=new Set();for(const r of M.rels){r.from.cols.forEach(c=>s.add(r.from.table+'|'+c));r.to.cols.forEach(c=>s.add(r.to.table+'|'+c))}return s}
function anchor(table,cols,towards){const T=M.tables[table],p=M.layout[table];if(!T||!p)return null;
  const idx=cols.map(c=>T.cols.findIndex(x=>x.name===c)).filter(i=>i>=0),ys=idx.length?idx.map(i=>p.y+HEAD_H+i*ROW_H+ROW_H/2):[p.y+HEAD_H/2];
  const right=towards>p.x+CARD_W/2;return{x:right?p.x+CARD_W:p.x,y:ys.reduce((a,b)=>a+b,0)/ys.length,y0:Math.min(...ys),y1:Math.max(...ys),dir:right?1:-1}}
function diagLines(){let g='';const sel=R.relEdit?.id;
  for(const r of M.rels){const pf=M.layout[r.from.table],pt=M.layout[r.to.table];if(!pf||!pt)continue;
    const a=anchor(r.from.table,r.from.cols,pt.x+CARD_W/2),b=anchor(r.to.table,r.to.cols,pf.x+CARD_W/2);if(!a||!b)continue;
    const dx=Math.max(50,Math.abs(b.x-a.x)/2),d=`M${a.x} ${a.y} C${a.x+a.dir*dx} ${a.y} ${b.x+b.dir*dx} ${b.y} ${b.x} ${b.y}`,on=sel===r.id?' on':'';
    g+=`<path d="${d}" class="rl${on}"/><path d="${d}" class="rlhit" data-a="relsel" data-id="${esc(r.id)}"><title>${esc(relTitle(r))}</title></path>`;
    for(const[e,lab]of[[a,'*'],[b,'1']]){if(e.y1>e.y0)g+=`<path d="M${e.x+e.dir*4} ${e.y0-6} h${e.dir*4} V${e.y1+6} h${-e.dir*4}" class="rlb${on}"/>`;g+=`<text x="${e.x+e.dir*14}" y="${e.y-6}" text-anchor="middle" class="rlc">${lab}</text>`}
    if(r.from.cols.length>1){const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,t=r.to.cols.join(' + '),w=t.length*6.6+16;g+=`<g class="rlp${on}" data-a="relsel" data-id="${esc(r.id)}"><rect x="${mx-w/2}" y="${my-11}" width="${w}" height="22" rx="11"/><text x="${mx}" y="${my+4}" text-anchor="middle">${esc(t)}</text></g>`}}
  return g}
const relTitle=r=>`${r.from.table}[${relKey(r,'from')}] many → one ${r.to.table}[${relKey(r,'to')}]`;
const TY={number:'123',date:'date',text:'abc'};
function renderDiagram(){autoLayout(false);const ts=Object.values(M.tables);if(!ts.length)return'';const keys=relKeySet();
  const W=Math.max(900,...ts.map(T=>M.layout[T.name].x+CARD_W+40)),H=Math.max(420,...ts.map(T=>M.layout[T.name].y+cardH(T)+30));
  return`<div class="mdwrap"><div class="mdiag" id="mdiag" style="width:${W}px;height:${H}px"><svg class="mdlines" id="mdlines" width="${W}" height="${H}">${diagLines()}</svg>
    ${ts.map(T=>{const p=M.layout[T.name];return`<div class="mtab${T.auto?' auto':''}" data-t="${esc(T.name)}" style="left:${p.x}px;top:${p.y}px;width:${CARD_W}px">
      <div class="mth" title="Drag to move"><b>${esc(T.name)}</b><span class="badge">${T.rows.length.toLocaleString('en-GB')}</span></div>
      ${T.cols.map(c=>`<div class="mtc${keys.has(T.name+'|'+c.name)?' key':''}" data-col="${esc(c.name)}" title="Drag onto another table's column to join"><span>${keys.has(T.name+'|'+c.name)?'<i class="kd"></i>':''}${esc(c.name)}${c.calc?' <span class="badge">calc</span>':''}</span><span class="ty">${TY[c.type]||''}</span></div>`).join('')}</div>`}).join('')}</div></div>`}

/* ---------- join editor ---------- */
function orient(r){const F=M.tables[r.from.table],T=M.tables[r.to.table];if(!F||!T)return r;if(!isUnique(T,r.to.cols)&&isUnique(F,r.from.cols))return{...r,from:r.to,to:r.from};return r}
function relEditor(){const r=R.relEdit;if(!r)return'';const ts=Object.keys(M.tables),st=relStats(r),F=M.tables[r.from.table],T=M.tables[r.to.table];
  const colSel=(side,i,tbl)=>`<select data-a="rep" data-side="${side}" data-i="${i}" aria-label="${side==='from'?'Many':'One'} side column ${i+1}">${(tbl?tbl.cols:[]).map(c=>`<option${c.name===r[side].cols[i]?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`;
  const tblSel=side=>`<select data-a="ret" data-side="${side}">${ts.map(t=>`<option${t===r[side].table?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const dupe=M.rels.some(x=>x.id!==r.id&&((x.from.table===r.from.table&&x.to.table===r.to.table)||(x.from.table===r.to.table&&x.to.table===r.from.table)));
  let msg='';if(r.from.table===r.to.table)msg='Pick two different tables.';else if(dupe)msg='These tables are already joined. Edit that join instead.';
  else if(st&&!st.oneUnique)msg=`${r.to.table}[${relKey(r,'to')}] is not unique (${st.oneKeys.toLocaleString('en-GB')} distinct keys across ${st.oneRows.toLocaleString('en-GB')} rows). Add another column pair, swap direction, or pick other columns.`;
  const ok=st&&st.oneUnique&&!msg;
  return`<div class="panel relpanel" id="relpanel"><div class="row"><b class="sp">${r.id&&M.rels.some(x=>x.id===r.id)?'Edit join':'New join'}</b><button class="btn sm" data-a="reswap">Swap direction</button></div>
    <div class="relgrid"><div><div class="lbl">Many side</div>${tblSel('from')}</div><div></div><div><div class="lbl">One side (must be unique)</div>${tblSel('to')}</div>
    ${r.from.cols.map((_,i)=>`<div>${colSel('from',i,F)}</div><div class="eq">=</div><div class="row" style="flex-wrap:nowrap">${colSel('to',i,T)}${r.from.cols.length>1?`<button class="x" data-a="redel" data-i="${i}" aria-label="Remove column pair">×</button>`:''}</div>`).join('')}</div>
    <button class="btn sm" data-a="readd">+ Add column pair</button> <span class="note">Several pairs join as one combined key, e.g. Day + Week → ${st?.sample?.[0]?esc(st.sample[0]):'7-41'}.</span>
    ${st?`<div class="stat"><div><span class="lbl">One side key</span><b class="${st.oneUnique?'ok':'err'}">${st.oneUnique?'Unique':'Not unique'}</b><span class="note">${st.oneKeys.toLocaleString('en-GB')} keys</span></div><div><span class="lbl">Many side rows matched</span><b>${(st.match*100).toFixed(1)}%</b><span class="note">of ${st.manyRows.toLocaleString('en-GB')} rows</span></div><div><span class="lbl">Example keys</span><span class="mono">${esc(st.sample.join(', '))}</span></div></div>`:''}
    ${msg?`<div class="err" style="margin:6px 0">${esc(msg)}</div>`:''}
    <details><summary class="lbl">SQL equivalent</summary><pre class="mono sql">${esc(relSQL(r))}</pre></details>
    <div class="row" style="margin-top:8px"><button class="btn pri" data-a="resave" ${ok?'':'disabled'}>Save join</button><button class="btn" data-a="recancel">Cancel</button>${M.rels.some(x=>x.id===r.id)?`<button class="btn warn" data-a="redelrel">Delete join</button>`:''}</div></div>`}

/* ---------- diagram interactions ---------- */
let mdrag=null;
document.addEventListener('pointerdown',e=>{if(R.view!=='model'||e.button!==0)return;const dg=e.target.closest('#mdiag');if(!dg)return;const card=e.target.closest('.mtab');if(!card)return;
  const t=card.dataset.t,head=e.target.closest('.mth'),col=e.target.closest('.mtc');if(!head&&!col)return;e.preventDefault();
  const r=dg.getBoundingClientRect();mdrag={t,card,dg,head:!!head,col:col?.dataset.col,sx:e.clientX,sy:e.clientY,o:{...M.layout[t]},rx:r.left,ry:r.top,moved:false,pid:e.pointerId};try{dg.setPointerCapture(e.pointerId)}catch(_){}});
document.addEventListener('pointermove',e=>{if(!mdrag)return;const dx=e.clientX-mdrag.sx,dy=e.clientY-mdrag.sy;if(!mdrag.moved&&Math.hypot(dx,dy)<4)return;
  if(!mdrag.moved){mdrag.moved=true;if(mdrag.head)pushUndo()}
  if(mdrag.head){const p=M.layout[mdrag.t];p.x=Math.max(0,Math.round(mdrag.o.x+dx));p.y=Math.max(0,Math.round(mdrag.o.y+dy));mdrag.card.style.left=p.x+'px';mdrag.card.style.top=p.y+'px';$('#mdlines').innerHTML=diagLines()}
  else{const a=anchor(mdrag.t,[mdrag.col],e.clientX-mdrag.rx),x=e.clientX-mdrag.rx,y=e.clientY-mdrag.ry;let tmp=$('#mdtmp');if(!tmp){tmp=document.createElementNS('http://www.w3.org/2000/svg','path');tmp.id='mdtmp';tmp.setAttribute('class','rl tmp');$('#mdlines').appendChild(tmp)}
    tmp.setAttribute('d',`M${a.x} ${a.y} L${x} ${y}`);document.querySelectorAll('.mtc.drop').forEach(x=>x.classList.remove('drop'));const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('.mtc');if(over&&over.closest('.mtab').dataset.t!==mdrag.t)over.classList.add('drop')}});
document.addEventListener('pointerup',e=>{if(!mdrag)return;const d=mdrag;mdrag=null;try{d.dg.releasePointerCapture(d.pid)}catch(_){}
  if(d.head){if(d.moved){dirty();render(true)}return}
  const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('.mtc'),t2=over?.closest('.mtab')?.dataset.t;$('#mdtmp')?.remove();
  if(d.moved&&over&&t2&&t2!==d.t){const ex=M.rels.find(x=>(x.from.table===d.t&&x.to.table===t2)||(x.from.table===t2&&x.to.table===d.t));
    if(ex){const r=JSON.parse(JSON.stringify(ex)),fromSide=ex.from.table===d.t;r.from.cols.push(fromSide?d.col:over.dataset.col);r.to.cols.push(fromSide?over.dataset.col:d.col);R.relEdit=r;toast('Added a column pair to the existing join: check it and save')}
    else R.relEdit=orient({id:uid('r'),from:{table:d.t,cols:[d.col]},to:{table:t2,cols:[over.dataset.col]}});
    render(true);setTimeout(()=>$('#relpanel')?.scrollIntoView({behavior:'smooth',block:'nearest'}),30)}
  else document.querySelectorAll('.mtc.drop').forEach(x=>x.classList.remove('drop'))});
