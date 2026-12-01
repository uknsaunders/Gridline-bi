'use strict';
/* Gridline canvas: free-form page layout, drag to move, handles to resize, smart guides, phone flow layout */
const PHONE_W=700;
function migrateLayout(P){P.cw=P.cw||1280;P.ch=P.ch||720;P.fmt=P.fmt||{};if(P.visuals.every(v=>v.x!=null))return;
  const pad=16,gap=12,col=(P.cw-2*pad+gap)/12;let gx=0,y=pad,rowH=0;
  for(const v of P.visuals){if(v.x!=null)continue;const gw=clamp(Math.round(v.w||6),1,12);if(gx+gw>12){gx=0;y+=rowH+gap;rowH=0}
    const h=v.type==='slicer'?84:(DEFSIZE[v.type]||[0,300])[1];v.x=Math.round(pad+gx*col);v.y=y;v.w=Math.round(gw*col-gap);v.h=h;gx+=gw;rowH=Math.max(rowH,h)}
  P.ch=Math.max(P.ch,y+rowH+pad)}
const maxZ=P=>Math.max(0,...P.visuals.map(v=>v.z||0));
const byZ=(a,b)=>(a.z||0)-(b.z||0);
function visSection(v,P,mode,print,hh,geo){const ctx=pageCtx(P,v.id),g=geo||v;let body;try{body=visBody(v,P,ctx,{print})}catch(e){console.error(e);body=errBox(e.message)}
  const sel=!print&&R.edit&&R.editVis===v.id&&mode==='canvas';
  const pos=mode==='canvas'?`position:absolute;left:${Math.round(g.x)}px;top:${Math.round(g.y)}px;width:${Math.round(g.w)}px;height:${Math.round(g.h)}px;z-index:${(v.z||0)+1000};`:mode==='flow'?`--pw:${v.pw||4};height:${clamp(v.h,56,480)}px;`:`height:${hh}px;`;
  const tools=mode==='canvas'&&R.edit&&!print?`<div class="grab" title="Drag to move; click to format"></div>`:!R.edit&&!print&&!['slicer','shape','block'].includes(v.type)?`<button class="vmb" data-a="vmenu" data-id="${esc(v.id)}" aria-label="More options" title="Export or copy">⋯</button>`:'';
  return`<section class="vis t-${v.type}${sel?' sel':''}" data-id="${esc(v.id)}" style="${pos}${visStyle(v)}">${titleHTML(v)}<div class="vbody">${body}</div>${tools}</section>`}
function spreadDims(P){if(R.edit||R.zoom!=='spread'||R.mode!=='web')return null;const wk=$('#work');if(!wk||!wk.clientWidth)return null;const cs=getComputedStyle(wk),bars=(A.author||R.pub?0:1)+(P.hidden&&R.drill?1:0)+(R.sel[P.id]?1:0)+(R.navEdit?3:0)+(R.ask?2:0);
  const W=Math.floor(wk.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)),H=Math.floor(wk.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-bars*46),kx=W/P.cw,ky=P.ch>P.cw*.9?kx:Math.max(H/P.ch,kx*.6);
  R.lastSpread=[wk.clientWidth,wk.clientHeight];return{kx,ky,W,H:Math.floor(P.ch*ky)}}
function renderCanvas(P){migrateLayout(P);const sp=spreadDims(P);
  if(sp)return`<div class="cwrap" id="cwrap" data-w="${sp.W}" data-h="${sp.H}"><div class="csize" id="csize" style="width:${sp.W}px;height:${sp.H}px"><div class="canvas spread" id="canvas" data-spread="1" data-k="1" style="width:${sp.W}px;height:${sp.H}px;${canvasVars(P)}">${[...P.visuals].filter(v=>v.type!=='block').sort(byZ).map(v=>visSection(v,P,'canvas',false,0,{x:v.x*sp.kx,y:v.y*sp.ky,w:v.w*sp.kx,h:v.h*sp.ky})).join('')}</div></div></div>`;
  return`<div class="cwrap" id="cwrap" data-w="${P.cw}" data-h="${P.ch}"><div class="csize" id="csize"><div class="canvas${R.edit?' editing':''}" id="canvas" style="width:${P.cw}px;height:${P.ch}px;${canvasVars(P)}">${R.edit&&R.snap?`<div class="gridov" style="background-size:${R.grid*2}px ${R.grid*2}px"></div>`:''}${[...P.visuals].sort(byZ).map(v=>visSection(v,P,'canvas')).join('')}${selBox(P)}${R.edit&&!P.visuals.length?`<div class="empty">Click a visual type in the pane on the right to add it, then drag it into place.</div>`:''}</div></div></div>`}
function selBox(P){const v=R.edit&&P.visuals.find(x=>x.id===R.editVis);if(!v)return'';return`<div class="selbox" id="selbox" style="left:${v.x}px;top:${v.y}px;width:${v.w}px;height:${v.h}px">${['n','s','e','w','ne','nw','se','sw'].map(h=>`<div class="hd h-${h}" data-h="${h}"></div>`).join('')}<div class="vsize">${Math.round(v.w)} × ${Math.round(v.h)}</div></div>`}
function renderFlow(P){migrateLayout(P);const vs=[...P.visuals].filter(v=>v.type!=='shape').sort((a,b)=>a.y-b.y||a.x-b.x);
  return`<div class="flow" style="${canvasVars(P)}">${vs.map(v=>visSection(v,P,'flow')).join('')||'<div class="banner">This page is empty.</div>'}</div>`}
function scaleCanvas(){const w=$('#cwrap');if(!w||$('#canvas')?.dataset.spread)return;const W=+w.dataset.w,H=+w.dataset.h,avail=w.clientWidth||W;
  const wk=$('#work'),availH=(wk?wk.clientHeight-50:H),k=R.zoom==='fit'?clamp(avail/W,.15,1.6):R.zoom==='page'||R.zoom==='spread'?clamp(Math.min(avail/W,availH/H),.15,1.6):+R.zoom,c=$('#canvas'),s=$('#csize');
  c.style.transform=`scale(${k})`;c.dataset.k=k;c.style.setProperty('--ik',(1/k).toFixed(4));s.style.width=W*k+'px';s.style.height=H*k+'px'}
function freeSpot(P,w,h){for(let y=16;y+h<=P.ch-8;y+=16)for(let x=16;x+w<=P.cw-8;x+=16)if(!P.visuals.some(o=>x<o.x+o.w+8&&x+w+8>o.x&&y<o.y+o.h+8&&y+h+8>o.y))return[x,y];
  const y=Math.max(16,...P.visuals.map(o=>o.y+o.h+16));P.ch=Math.max(P.ch,y+h+16);return[16,y]}
function addVisual(P,type){const[w,h]=DEFSIZE[type]||[400,300],[x,y]=freeSpot(P,Math.min(w,P.cw-32),h);const v={id:uid('v'),type,x,y,w:Math.min(w,P.cw-32),h,pw:['card','kpi','gauge'].includes(type)?2:4,z:type==='block'?Math.min(0,...P.visuals.map(o=>o.z||0))-1:maxZ(P)+1,fmt:{}};if(type==='block')v.title='Block '+(P.visuals.filter(o=>o.type==='block').length+1);normVis(v);P.visuals.push(v);return v}
function cloneVisual(P,src,dx=16,dy=16){const v=JSON.parse(JSON.stringify(src));v.id=uid('v');v.x=clamp(v.x+dx,0,Math.max(0,P.cw-v.w));v.y=clamp(v.y+dy,0,Math.max(0,P.ch-v.h));v.z=maxZ(P)+1;P.visuals.push(v);return v}

/* ---------- drag, resize, snapping ---------- */
let drag=null;
function computeBox(d,dx,dy,free){const P=page(R.page),W=P.cw,H=P.ch,g=R.grid,T=6/d.k;let{x,y,w,h}=d.o;const dir=d.dir,guides=[];
  if(dir==='move'){x+=dx;y+=dy}else{if(dir.includes('e'))w+=dx;if(dir.includes('s'))h+=dy;if(dir.includes('w')){x+=dx;w-=dx}if(dir.includes('n')){y+=dy;h-=dy}}
  if(!free){const others=P.visuals.filter(o=>o.id!==d.v.id),XL=[0,W/2,W,...others.flatMap(o=>[o.x,o.x+o.w/2,o.x+o.w])],YL=[0,H/2,H,...others.flatMap(o=>[o.y,o.y+o.h/2,o.y+o.h])];
    const best=(edges,lines)=>{let b=null;for(const e of edges)for(const l of lines){const dd=l-e;if(Math.abs(dd)<=T&&(!b||Math.abs(dd)<Math.abs(b.dd)))b={dd,l}}return b};
    const gs=z=>Math.round(z/g)*g;
    if(dir==='move'){const bx=best([x,x+w/2,x+w],XL);if(bx){x+=bx.dd;guides.push({v:bx.l})}else if(R.snap)x=gs(x);
      const by=best([y,y+h/2,y+h],YL);if(by){y+=by.dd;guides.push({h:by.l})}else if(R.snap)y=gs(y)}
    else{if(dir.includes('e')){const b=best([x+w],XL);if(b){w+=b.dd;guides.push({v:b.l})}else if(R.snap)w=gs(x+w)-x}
      if(dir.includes('w')){const b=best([x],XL);if(b){x+=b.dd;w-=b.dd;guides.push({v:b.l})}else if(R.snap){const nx=gs(x);w+=x-nx;x=nx}}
      if(dir.includes('s')){const b=best([y+h],YL);if(b){h+=b.dd;guides.push({h:b.l})}else if(R.snap)h=gs(y+h)-y}
      if(dir.includes('n')){const b=best([y],YL);if(b){y+=b.dd;h-=b.dd;guides.push({h:b.l})}else if(R.snap){const ny=gs(y);h+=y-ny;y=ny}}}}
  if(w<40){if(dir.includes('w'))x-=40-w;w=40}if(h<24){if(dir.includes('n'))y-=24-h;h=24}
  if(dir==='move'){x=clamp(x,0,Math.max(0,W-w));y=clamp(y,0,Math.max(0,H-h))}else{if(x<0){w+=x;x=0}if(y<0){h+=y;y=0}w=Math.min(w,W-x);h=Math.min(h,H-y)}
  return{x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h),guides}}
function showGuides(cv,gs){cv.querySelectorAll('.guide').forEach(x=>x.remove());for(const g of gs){const el=document.createElement('div');el.className='guide '+(g.v!=null?'gv':'gh');el.style[g.v!=null?'left':'top']=(g.v??g.h)+'px';cv.appendChild(el)}}
document.addEventListener('pointerdown',e=>{if(!R.edit||R.view!=='report'||R.mode!=='web'||e.button!==0)return;const cv=e.target.closest('#canvas');if(!cv)return;
  const P=page(R.page),hd=e.target.closest('.hd');let v,el;
  if(hd){v=P.visuals.find(x=>x.id===R.editVis);if(!v)return;el=[...cv.querySelectorAll('.vis')].find(x=>x.dataset.id===v.id)}
  else{el=e.target.closest('.vis');if(!el){if(R.editVis){R.editVis=null;render(true)}return}if(!e.target.closest('.grab'))return;v=P.visuals.find(x=>x.id===el.dataset.id);if(!v)return}
  e.preventDefault();drag={v,el,cv,k:+cv.dataset.k||1,dir:hd?hd.dataset.h:'move',sx:e.clientX,sy:e.clientY,o:{x:v.x,y:v.y,w:v.w,h:v.h},moved:false,pid:e.pointerId,was:R.editVis===v.id,kids:[]};
  if(v.type==='block'&&!hd)drag.kids=inBlock(P,v).map(x=>({v:x,ox:x.x,oy:x.y,el:[...cv.querySelectorAll('.vis')].find(z=>z.dataset.id===x.id)}));
  if(R.editVis!==v.id){R.editVis=v.id;cv.querySelectorAll('.vis.sel').forEach(x=>x.classList.remove('sel'));el.classList.add('sel');$('#selbox')?.remove()}
  try{cv.setPointerCapture(e.pointerId)}catch(_){}});
document.addEventListener('pointermove',e=>{if(!drag)return;const dx=(e.clientX-drag.sx)/drag.k,dy=(e.clientY-drag.sy)/drag.k;
  if(!drag.moved){if(Math.hypot(dx,dy)*drag.k<3)return;drag.moved=true;pushUndo();drag.el.classList.add('dragging')}
  const b=computeBox(drag,dx,dy,e.altKey);drag.cur=b;const st={left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'};Object.assign(drag.el.style,st);const sb=$('#selbox');if(sb)Object.assign(sb.style,st);
  for(const k of drag.kids){k.el&&Object.assign(k.el.style,{left:(k.ox+b.x-drag.o.x)+'px',top:(k.oy+b.y-drag.o.y)+'px'})}
  const sz=sb&&sb.querySelector('.vsize');if(sz)sz.textContent=`${b.w} × ${b.h}`;showGuides(drag.cv,b.guides)});
function endDrag(){if(!drag)return;const d=drag;drag=null;try{d.cv.releasePointerCapture(d.pid)}catch(_){}showGuides(d.cv,[]);
  if(d.moved&&d.cur){const{x,y,w,h}=d.cur;for(const k of d.kids){k.v.x=k.ox+x-d.o.x;k.v.y=k.oy+y-d.o.y}Object.assign(d.v,{x,y,w,h});dirty()}render(true)}
const inBlock=(P,B)=>P.visuals.filter(x=>x.type!=='block'&&x.x+x.w/2>=B.x&&x.x+x.w/2<=B.x+B.w&&x.y+x.h/2>=B.y&&x.y+x.h/2<=B.y+B.h);
document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
