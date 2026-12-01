'use strict';
/* Gridline visuals: data shaping and SVG/HTML renderers for every visual type */
let charts=[];
const VTYPES=[['card','Card'],['multicard','Multi-row card'],['kpi','KPI'],['gauge','Gauge'],['bar','Bar'],['column','Column'],['line','Line'],['area','Area'],['combo','Line and column'],['pie','Pie / donut'],['treemap','Treemap'],['funnel','Funnel'],['waterfall','Waterfall'],['scatter','Scatter'],['table','Table'],['matrix','Matrix'],['slicer','Slicer'],['text','Text box'],['image','Image'],['shape','Shape'],['block','Tooltip block']];
const ICON={card:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 14h4M7 10h10"/>',multicard:'<path d="M4 6h10M4 12h10M4 18h10M17 6h3M17 12h3M17 18h3"/>',kpi:'<path d="M3 17l5-5 4 3 7-8"/><path d="M15 7h4v4"/>',gauge:'<path d="M4 17a8 8 0 0 1 16 0"/><path d="M12 17l4-5"/>',
  bar:'<path d="M4 6h12M4 12h16M4 18h8"/>',column:'<path d="M6 20V10M12 20V4M18 20v-7"/>',line:'<path d="M3 17l5-6 4 3 8-9"/>',area:'<path d="M3 18l5-7 4 3 8-8v12H3z" fill="currentColor" fill-opacity=".25"/>',combo:'<path d="M6 20v-6M12 20v-9M18 20v-4"/><path d="M3 10l6-4 6 3 6-5"/>',
  pie:'<circle cx="12" cy="12" r="8"/><path d="M12 4v8h8"/>',treemap:'<rect x="3" y="4" width="18" height="16"/><path d="M12 4v16M12 12h9M3 14h9"/>',funnel:'<path d="M3 5h18M6 10h12M9 15h6M11 20h2"/>',waterfall:'<path d="M5 20V9M10 9V5M15 5v6M20 11v9"/>',scatter:'<circle cx="7" cy="16" r="1.5"/><circle cx="11" cy="10" r="1.5"/><circle cx="16" cy="13" r="1.5"/><circle cx="18" cy="6" r="1.5"/>',
  table:'<rect x="3" y="5" width="18" height="14"/><path d="M3 10h18M3 15h18M10 5v14"/>',matrix:'<rect x="3" y="5" width="18" height="14"/><path d="M3 9h18M8 5v14M14 5v14M3 14h18"/>',slicer:'<path d="M4 5h16l-6 7v6l-4 2v-8z"/>',text:'<path d="M5 6h14M12 6v13"/>',image:'<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 17l5-5 4 4 3-3 6 5"/>',shape:'<rect x="4" y="5" width="9" height="9"/><circle cx="16" cy="15" r="5"/>',block:'<rect x="3" y="4" width="18" height="13" rx="2" stroke-dasharray="3 2"/><path d="M8 17l-1 4 5-4"/>',tippage:'<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 17l-1 4 5-4M7 8h10M7 12h6"/>'};
const icon=t=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[t]||''}</svg>`;
const DEFSIZE={card:[240,120],multicard:[300,190],kpi:[300,180],gauge:[300,220],bar:[440,300],column:[480,300],line:[540,300],area:[540,300],combo:[580,320],pie:[360,300],treemap:[480,300],funnel:[380,300],waterfall:[540,300],scatter:[480,320],table:[620,380],matrix:[660,380],slicer:[300,110],text:[440,70],image:[260,180],shape:[260,140],block:[460,320]};
const note=t=>`<div class="note">${esc(t)}</div>`;
function vtitle(v){if(v.title)return v.title;const f=fld(v.field),lg=fld(v.legend),ms=(v.measures||[]).filter(Boolean),by=f?' by '+f.col:'';
  switch(v.type){case'table':return'Table';case'matrix':return ms.join(', ')+by+(lg?' and '+lg.col:'');case'card':case'gauge':case'kpi':return v.measure||'';case'multicard':return ms.join(', ');
    case'scatter':return(v.yMeasure||'Y')+' vs '+(v.xMeasure||'X')+by;case'slicer':return f?f.col:'Slicer';case'text':case'image':case'shape':return'';case'block':return'Tooltip block';
    case'pie':case'treemap':case'funnel':case'waterfall':return(v.measure||'')+by;case'combo':return[...ms,...(v.lineMeasures||[])].join(' and ')+by;
    default:return ms.join(', ')+by+(lg?' and '+lg.col:'')}}

/* ---------- data shaping ---------- */
function seriesData(v,ctx,opt={}){const f=fld(v.field);if(!f)return{err:'Add a field to the axis (Build tab)'};
  const ms=(opt.measures||v.measures||[]).filter(Boolean);if(!ms.length&&!(opt.lines||[]).length)return{err:'Add a measure (Build tab)'};
  try{colCheck(f.table,f.col)}catch(e){return errOf(e,v.field)}
  const lg=opt.noLegend?null:fld(v.legend);if(lg)try{colCheck(lg.table,lg.col)}catch(e){return errOf(e,v.legend)}
  let ser=lg?sortCats(lg,distinct(lg,baseCtx())).slice(0,24).map((x,i)=>({name:String(x),key:x,m:ms[0],ci:i})):ms.map((m,i)=>({name:m,m,ci:i}));
  if(opt.lines)ser=[...ser.map(s=>({...s,kind:'col'})),...opt.lines.filter(Boolean).map((m,i)=>({name:m,m,ci:ser.length+i,kind:'line',axis:opt.secondary?1:0}))];
  const rows=[];
  for(const c of distinct(f,baseCtx())){const base=[...ctx,flt(f,[c])],vals=[];
    for(const s of ser){const r=mv(s.m,s.key!==undefined?[...base,flt(lg,[s.key])]:base);if(r.err)return{err:r.err,col:s.m};vals.push(typeof r.v==='number'?r.v:null)}
    if(vals.some(x=>x!=null&&x!==0))rows.push({c,vals})}
  const tot=o=>o.vals.reduce((a,b)=>a+(b||0),0),sort=v.sort||(isTimeField(f)||['line','area','combo','waterfall'].includes(v.type)?'name':'value');
  rows.sort((a,b)=>tot(b)-tot(a));if(+v.top>0)rows.length=Math.min(rows.length,+v.top);
  if(sort==='name'){const ix=new Map(sortCats(f,rows.map(o=>o.c)).map((c,i)=>[c,i]));rows.sort((a,b)=>ix.get(a.c)-ix.get(b.c))}else if(sort==='asc')rows.reverse();
  return{cats:rows.map(o=>o.c),series:ser.map((s,i)=>({...s,vals:rows.map(o=>o.vals[i])})).filter(s=>s.vals.some(x=>x!=null&&x!==0)),f,lg}}
function niceScale(mn,mx,n=4){if(mn===mx){if(mx===0)mx=1;else if(mx>0)mn=0;else mx=0}const raw=(mx-mn)/n,p=10**Math.floor(Math.log10(raw));let step=p*10;for(const m of[1,2,2.5,5,10])if(m*p>=raw-1e-12){step=m*p;break}
  const lo=Math.floor(mn/step+1e-9)*step,hi=Math.ceil(mx/step-1e-9)*step,ticks=[];for(let t=lo;t<=hi+step/2;t+=step)ticks.push(Math.abs(t)<step/1e6?0:+t.toPrecision(12));return{lo,hi:hi===lo?lo+step:hi,ticks}}
const T=(x,y,s,a,cls='ax',size)=>`<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" text-anchor="${a}" class="${cls}"${size?` style="font-size:${size}px"`:''}>${esc(s)}</text>`;
const svgWrap=(W,H,g,fs)=>`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="font-size:${fs}px" role="img">${g}</svg>`;
function pathD(p,smooth){if(!p.length)return'';let d='M'+p[0][0].toFixed(1)+' '+p[0][1].toFixed(1);
  for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,e]=p[i];if(smooth){const m=(c-a)/2;d+=` C${(a+m).toFixed(1)} ${b.toFixed(1)} ${(c-m).toFixed(1)} ${e.toFixed(1)} ${c.toFixed(1)} ${e.toFixed(1)}`}else d+=` L${c.toFixed(1)} ${e.toFixed(1)}`}return d}
const selOf=(v,P,o)=>{const s=R.sel[P?.id];return!o?.print&&s&&s.vis===v.id?s:null};
const clickAttr=(v,c,o)=>o?.print?'':` data-a="xf" data-vis="${esc(v.id)}" data-v="${esc(c)}" style="cursor:pointer"`;
const lblColor=v=>F(v,'labelColor')?` style="fill:${F(v,'labelColor')}"`:'';

/* shared frame: axes, gridlines, category labels */
function frame(W,H,v,cats,sc,sc1,o){const fs=+F(v,'axisSize'),cw=fs*.58,showX=F(v,'xAxis'),showY=F(v,'yAxis'),grid=F(v,'grid'),ls=+F(v,'labelSize');
  const fA=(t,ax)=>fv(v,t,o.mA[ax],'axis'),longest=Math.max(1,...cats.map(c=>String(c).length)),n=cats.length;let pl,pr,pt,pb;
  if(o.horiz){pl=showY?clamp(Math.min(longest,24)*cw+12,28,W*.42):6;pr=o.labels?Math.max(4,o.maxLab*ls*.58+10):14;pt=4;pb=showX?fs+10:4}
  else{pl=showY?Math.max(...sc.ticks.map(t=>fA(t,0).length))*cw+10:4;pr=o.has1&&showY?Math.max(...sc1.ticks.map(t=>fA(t,1).length))*cw+10:10;pt=o.labels?ls+8:8;pb=showX?fs+12:4}
  const iw=Math.max(10,W-pl-pr),ih=Math.max(10,H-pt-pb),band=(o.horiz?ih:iw)/Math.max(n,1);
  const vp=(x,ax)=>{const s=ax?sc1:sc,f=(x-s.lo)/((s.hi-s.lo)||1);return o.horiz?pl+f*iw:pt+ih-f*ih},cp=i=>(o.horiz?pt:pl)+band*i+band/2;let g='';
  for(const t of sc.ticks){const p=vp(t,0);if(grid)g+=o.horiz?`<line x1="${p.toFixed(1)}" x2="${p.toFixed(1)}" y1="${pt}" y2="${pt+ih}" class="gl"/>`:`<line x1="${pl}" x2="${(pl+iw).toFixed(1)}" y1="${p.toFixed(1)}" y2="${p.toFixed(1)}" class="gl"/>`;
    if(showY&&!o.horiz)g+=T(pl-6,p+fs*.35,fA(t,0),'end');if(showX&&o.horiz)g+=T(p,H-3,fA(t,0),'middle')}
  if(o.has1&&showY&&!o.horiz)for(const t of sc1.ticks)g+=T(W-pr+6,vp(t,1)+fs*.35,fA(t,1),'start');
  if(sc.lo<0){const z=vp(0,0);g+=o.horiz?`<line x1="${z}" x2="${z}" y1="${pt}" y2="${pt+ih}" class="zl"/>`:`<line x1="${pl}" x2="${pl+iw}" y1="${z}" y2="${z}" class="zl"/>`}
  if(o.horiz?showY:showX){const need=o.horiz?fs+3:Math.min(longest,14)*cw+8,every=Math.max(1,Math.ceil(need/band));
    cats.forEach((c,i)=>{if(i%every)return;let s=String(c);
      if(o.horiz){const mx=Math.floor((pl-10)/cw);if(s.length>mx)s=s.slice(0,Math.max(1,mx-1))+'…';g+=T(pl-6,cp(i)+fs*.35,s,'end')}
      else{const mx=Math.max(3,Math.floor(band*every/cw)-1);if(s.length>mx)s=s.slice(0,mx-1)+'…';g+=T(cp(i),H-4,s,'middle')}})}
  return{g,vp,cp,band,pl,pr,pt,pb,iw,ih,fs}}

function xyChart(W,H,v,d,P,o){const ls=+F(v,'labelSize'),labels=F(v,'labels'),lw=+F(v,'lineWidth'),markers=F(v,'markers'),smooth=F(v,'smooth'),gap=+F(v,'gap')/100,vary=F(v,'vary');
  const cats=d.cats,n=cats.length,horiz=!!o.horiz,stacked=!!o.stacked,S=d.series.map(s=>({...s,kind:s.kind||o.kind})),bars=S.filter(s=>s.kind==='col'),lines=S.filter(s=>s.kind!=='col'),single=S.length===1;
  const colOf=(s,i)=>single?(vary?pal(i):mainColor(v)):(s.ci===0&&F(v,'color')?F(v,'color'):pal(s.ci));
  const stackArea=stacked&&lines.length>1&&lines.every(s=>s.kind==='area');let mn=0,mx=0,mn1=0,mx1=0;
  for(let i=0;i<n;i++){if(stacked){let p=0,q=0;for(const s of bars){const x=s.vals[i]||0;if(x>=0)p+=x;else q+=x}mx=Math.max(mx,p);mn=Math.min(mn,q)}else for(const s of bars){const x=s.vals[i];if(x!=null){mx=Math.max(mx,x);mn=Math.min(mn,x)}}
    if(stackArea){let p=0;for(const s of lines)p+=s.vals[i]||0;mx=Math.max(mx,p)}else for(const s of lines){const x=s.vals[i];if(x==null)continue;if(s.axis===1){mx1=Math.max(mx1,x);mn1=Math.min(mn1,x)}else{mx=Math.max(mx,x);mn=Math.min(mn,x)}}}
  const sc=niceScale(mn,mx),sc1=niceScale(mn1,mx1),has1=lines.some(s=>s.axis===1),maxLab=labels?Math.max(1,...S.flatMap(s=>s.vals.map(x=>x==null?0:fv(v,x,s.m).length))):0;
  const fr=frame(W,H,v,cats,sc,sc1,{horiz,labels,has1,maxLab,mA:[(bars[0]||lines.find(s=>s.axis!==1)||S[0])?.m,lines.find(s=>s.axis===1)?.m]});
  const{vp,cp,band}=fr,sel=selOf(v,P,o),dim=c=>sel&&sel.value!==String(c)?' dim':'';let g=fr.g;
  const nb=bars.length,inner=band*(1-gap),sub=stacked?inner:inner/Math.max(nb,1),pos=new Array(n).fill(0),neg=new Array(n).fill(0);
  bars.forEach((s,si)=>s.vals.forEach((x,i)=>{if(x==null||x===0)return;let a=0,b=x;if(stacked){if(x>=0){a=pos[i];pos[i]+=x}else{a=neg[i];neg[i]+=x}b=a+x}
    const off=cp(i)-inner/2+(stacked?0:si*sub),p0=vp(a,0),p1=vp(b,0),col=colOf(s,i),th=Math.max(.5,sub-(stacked||nb<2?0:1)),len=Math.max(.5,Math.abs(p1-p0));
    const tip=`<title>${esc(cats[i])}
${esc(s.name)}: ${fv(v,x,s.m)}</title>`;
    g+=horiz?`<rect x="${Math.min(p0,p1).toFixed(1)}" y="${off.toFixed(1)}" width="${len.toFixed(1)}" height="${th.toFixed(1)}" fill="${col}" class="mk${dim(cats[i])}"${clickAttr(v,cats[i],o)}>${tip}</rect>`
      :`<rect x="${off.toFixed(1)}" y="${Math.min(p0,p1).toFixed(1)}" width="${th.toFixed(1)}" height="${len.toFixed(1)}" fill="${col}" class="mk${dim(cats[i])}"${clickAttr(v,cats[i],o)}>${tip}</rect>`;
    if(labels){const tx=fv(v,x,s.m);
      if(stacked){if(len>(horiz?tx.length*ls*.6+6:ls+4)&&th>ls+2)g+=`<text x="${(horiz?(p0+p1)/2:off+th/2).toFixed(1)}" y="${(horiz?off+th/2+ls*.35:(p0+p1)/2+ls*.35).toFixed(1)}" text-anchor="middle" class="dl in" style="font-size:${ls}px">${esc(tx)}</text>`}
      else g+=horiz?`<text x="${(Math.max(p0,p1)+4).toFixed(1)}" y="${(off+th/2+ls*.35).toFixed(1)}" class="dl" style="font-size:${ls}px${F(v,'labelColor')?';fill:'+F(v,'labelColor'):''}">${esc(tx)}</text>`
        :`<text x="${(off+th/2).toFixed(1)}" y="${(Math.min(p0,p1)-4).toFixed(1)}" text-anchor="middle" class="dl" style="font-size:${ls}px${F(v,'labelColor')?';fill:'+F(v,'labelColor'):''}">${esc(tx)}</text>`}}));
  const base=new Array(n).fill(0);
  if(!horiz)lines.forEach(s=>{const col=single?mainColor(v):pal(s.ci);
    const pts=s.vals.map((x,i)=>{if(x==null)return null;const y0=stackArea?base[i]:Math.max(sc.lo,0),y1=stackArea?base[i]+x:x;return[cp(i),vp(y1,s.axis),vp(y0,s.axis)]});
    const segs=[];let cur=[];pts.forEach(p=>{if(p)cur.push(p);else if(cur.length){segs.push(cur);cur=[]}});if(cur.length)segs.push(cur);
    for(const sg of segs){const top=pathD(sg.map(p=>[p[0],p[1]]),smooth);
      if(s.kind==='area')g+=`<path d="${top} L${sg.slice().reverse().map(p=>p[0].toFixed(1)+' '+p[2].toFixed(1)).join(' L')} Z" fill="${col}" fill-opacity="${stackArea?.7:.2}" stroke="none"/>`;
      g+=`<path d="${top}" class="ln" stroke="${col}" stroke-width="${lw}"/>`}
    pts.forEach((p,i)=>{if(!p)return;if(markers)g+=`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${Math.max(2.5,lw+.6)}" fill="${col}" class="mk${dim(cats[i])}"${clickAttr(v,cats[i],o)}><title>${esc(cats[i])}
${esc(s.name)}: ${fv(v,s.vals[i],s.m)}</title></circle>`;
      if(labels)g+=`<text x="${p[0].toFixed(1)}" y="${(p[1]-7).toFixed(1)}" text-anchor="middle" class="dl" style="font-size:${ls}px">${esc(fv(v,s.vals[i],s.m))}</text>`});
    if(stackArea)s.vals.forEach((x,i)=>{base[i]+=x||0})});
  if(!bars.length&&!markers&&!o.print)cats.forEach((c,i)=>{g+=`<rect x="${(cp(i)-band/2).toFixed(1)}" y="${fr.pt}" width="${band.toFixed(1)}" height="${fr.ih}" fill="transparent"${clickAttr(v,c,o)}><title>${esc(c)}</title></rect>`});
  return svgWrap(W,H,g,fr.fs)}

function waterfallSVG(W,H,v,d,P,o){const s=d.series[0];let run=0;const segs=d.cats.map((c,i)=>{const x=s.vals[i]||0,a=run;run+=x;return{c,a,b:run,x}});segs.push({c:'Total',a:0,b:run,x:run,total:true});
  const ext=segs.flatMap(x=>[x.a,x.b]),sc=niceScale(Math.min(0,...ext),Math.max(0,...ext)),labels=F(v,'labels'),ls=+F(v,'labelSize'),maxLab=labels?Math.max(...segs.map(x=>fv(v,x.x,s.m).length)):0;
  const fr=frame(W,H,v,segs.map(x=>x.c),sc,sc,{labels,maxLab,mA:[s.m]}),{vp,cp,band}=fr,w=band*(1-+F(v,'gap')/100),sel=selOf(v,P,o);let g=fr.g;
  segs.forEach((x,i)=>{const y0=vp(x.a,0),y1=vp(x.b,0),col=x.total?mainColor(v):x.x>=0?M.theme.up:M.theme.down,dm=sel&&!x.total&&sel.value!==String(x.c)?' dim':'';
    g+=`<rect x="${(cp(i)-w/2).toFixed(1)}" y="${Math.min(y0,y1).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(.5,Math.abs(y1-y0)).toFixed(1)}" fill="${col}" class="mk${dm}"${x.total?'':clickAttr(v,x.c,o)}><title>${esc(x.c)}
${esc(s.m)}: ${fv(v,x.x,s.m)}</title></rect>`;
    if(i<segs.length-1)g+=`<line x1="${(cp(i)+w/2).toFixed(1)}" x2="${(cp(i+1)-w/2).toFixed(1)}" y1="${y1.toFixed(1)}" y2="${y1.toFixed(1)}" class="gl" stroke-dasharray="3 3"/>`;
    if(labels)g+=`<text x="${cp(i).toFixed(1)}" y="${(Math.min(y0,y1)-4).toFixed(1)}" text-anchor="middle" class="dl" style="font-size:${ls}px">${esc(fv(v,x.x,s.m))}</text>`});
  return svgWrap(W,H,g,fr.fs)}

function arcPath(cx,cy,r,r0,a0,a1){if(a1-a0>=2*Math.PI-1e-6)a1=a0+2*Math.PI-1e-4;const L=a1-a0>Math.PI?1:0,p=(rr,a)=>(cx+rr*Math.cos(a)).toFixed(2)+' '+(cy+rr*Math.sin(a)).toFixed(2);
  return r0>0?`M${p(r,a0)} A${r} ${r} 0 ${L} 1 ${p(r,a1)} L${p(r0,a1)} A${r0} ${r0} 0 ${L} 0 ${p(r0,a0)} Z`:`M${cx} ${cy} L${p(r,a0)} A${r} ${r} 0 ${L} 1 ${p(r,a1)} Z`}
function pieSVG(W,H,v,d,P,o){const s=d.series[0],items=d.cats.map((c,i)=>({c,x:Math.max(0,s.vals[i]||0),i})).filter(x=>x.x>0),tot=items.reduce((a,b)=>a+b.x,0)||1;
  const labels=F(v,'labels'),ls=+F(v,'labelSize'),r=Math.max(10,Math.min(W,H)/2-4),r0=r*+F(v,'hole')/100,cx=W/2,cy=H/2,sel=selOf(v,P,o),vary=F(v,'vary');let a=-Math.PI/2,g='';
  for(const it of items){const a1=a+it.x/tot*2*Math.PI,col=vary?pal(it.i):mainColor(v),dm=sel&&sel.value!==String(it.c)?' dim':'';
    g+=`<path d="${arcPath(cx,cy,r,r0,a,a1)}" fill="${col}" stroke="var(--pie-sep,#fff)" stroke-width="1.5" class="mk${dm}"${clickAttr(v,it.c,o)}><title>${esc(it.c)}
${esc(s.m)}: ${fv(v,it.x,s.m)}
Share: ${(it.x/tot*100).toFixed(1)}%</title></path>`;
    const fr=it.x/tot;if(labels&&fr>=.045){const m=(a+a1)/2,rr=r0?(r+r0)/2:r*.64;g+=`<text x="${(cx+rr*Math.cos(m)).toFixed(1)}" y="${(cy+rr*Math.sin(m)+ls*.35).toFixed(1)}" text-anchor="middle" class="dl in" style="font-size:${ls}px">${(fr*100).toFixed(0)}%</text>`}a=a1}
  if(r0>=r*.4){const vs=Math.min(+F(v,'valueSize')*.7,r0*.38);g+=`<text x="${cx}" y="${cy+vs*.35}" text-anchor="middle" class="dv" style="font-size:${vs.toFixed(0)}px">${esc(fv(v,tot,s.m))}</text>`}
  return svgWrap(W,H,g,11)}
function squarify(items,x,y,w,h){const total=items.reduce((a,b)=>a+b.v,0)||1,sc=w*h/total,rest=items.map(it=>({...it,a:it.v*sc})),out=[];let row=[];
  const worst=(rw,len)=>{const s=rw.reduce((a,b)=>a+b.a,0),mx=Math.max(...rw.map(r=>r.a)),mn=Math.min(...rw.map(r=>r.a));return Math.max(len*len*mx/(s*s),s*s/(len*len*mn))};
  const lay=rw=>{const s=rw.reduce((a,b)=>a+b.a,0);if(w>=h){const cw=s/h;let yy=y;for(const r of rw){const rh=r.a/cw;out.push({...r,x,y:yy,w:cw,h:rh});yy+=rh}x+=cw;w-=cw}else{const rh=s/w;let xx=x;for(const r of rw){const c=r.a/rh;out.push({...r,x:xx,y,w:c,h:rh});xx+=c}y+=rh;h-=rh}};
  while(rest.length){const len=Math.min(w,h),it=rest[0];if(!row.length||worst([...row,it],len)<=worst(row,len)){row.push(it);rest.shift()}else{lay(row);row=[]}}if(row.length)lay(row);return out}
function treemapSVG(W,H,v,d,P,o){const s=d.series[0],items=d.cats.map((c,i)=>({c,v:Math.max(0,s.vals[i]||0),i})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v),labels=F(v,'labels'),ls=+F(v,'labelSize'),sel=selOf(v,P,o),vary=F(v,'vary');let g='';
  for(const r of squarify(items,0,0,W,H)){const col=vary?pal(r.i):mainColor(v),dm=sel&&sel.value!==String(r.c)?' dim':'';
    g+=`<rect x="${(r.x+1).toFixed(1)}" y="${(r.y+1).toFixed(1)}" width="${Math.max(0,r.w-2).toFixed(1)}" height="${Math.max(0,r.h-2).toFixed(1)}" fill="${col}" rx="2" class="mk${dm}"${clickAttr(v,r.c,o)}><title>${esc(r.c)}
${esc(s.m)}: ${fv(v,r.v,s.m)}</title></rect>`;
    if(labels&&r.w>46&&r.h>ls*2+8){const mx=Math.floor((r.w-10)/(ls*.6));g+=`<text x="${(r.x+7).toFixed(1)}" y="${(r.y+ls+6).toFixed(1)}" class="dl in" style="font-size:${ls}px;font-weight:600">${esc(String(r.c).length>mx?String(r.c).slice(0,mx-1)+'…':r.c)}</text><text x="${(r.x+7).toFixed(1)}" y="${(r.y+ls*2+9).toFixed(1)}" class="dl in" style="font-size:${ls}px">${esc(fv(v,r.v,s.m))}</text>`}}
  return svgWrap(W,H,g,11)}
function funnelSVG(W,H,v,d,P,o){const s=d.series[0],items=d.cats.map((c,i)=>({c,x:Math.max(0,s.vals[i]||0),i})).filter(x=>x.x>0).sort((a,b)=>b.x-a.x);if(!items.length)return'';
  const fs=+F(v,'axisSize'),ls=+F(v,'labelSize'),lw=clamp(Math.max(...items.map(x=>String(x.c).length))*fs*.58+12,40,W*.35),iw=W-lw-8,rh=H/items.length,bh=rh*(1-+F(v,'gap')/100),mx=items[0].x,sel=selOf(v,P,o),vary=F(v,'vary');let g='';
  items.forEach((it,i)=>{const w=Math.max(2,it.x/mx*iw),x=lw+(iw-w)/2,y=i*rh+(rh-bh)/2,col=vary?pal(it.i):mainColor(v),dm=sel&&sel.value!==String(it.c)?' dim':'';
    g+=T(lw-8,y+bh/2+fs*.35,String(it.c),'end')+`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${bh.toFixed(1)}" fill="${col}" rx="2" class="mk${dm}"${clickAttr(v,it.c,o)}><title>${esc(it.c)}
${esc(s.m)}: ${fv(v,it.x,s.m)}</title></rect>`;
    if(F(v,'labels')&&bh>ls+2){const t=fv(v,it.x,s.m)+(i?` · ${(it.x/mx*100).toFixed(0)}%`:''),inside=w>t.length*ls*.6+10;g+=`<text x="${(inside?lw+iw/2:x+w+6).toFixed(1)}" y="${(y+bh/2+ls*.35).toFixed(1)}" text-anchor="${inside?'middle':'start'}" class="dl${inside?' in':''}" style="font-size:${ls}px">${esc(t)}</text>`}});
  return svgWrap(W,H,g,fs)}
function scatterData(v,ctx){const f=fld(v.field);if(!f||!v.xMeasure||!v.yMeasure)return{err:'Add a details field, an X measure and a Y measure (Build tab)'};try{colCheck(f.table,f.col)}catch(e){return errOf(e,v.field)}
  const pts=[];for(const c of distinct(f,baseCtx())){const cx=[...ctx,flt(f,[c])],x=mv(v.xMeasure,cx),y=mv(v.yMeasure,cx),z=v.sizeMeasure?mv(v.sizeMeasure,cx):{v:null};
    for(const r of[x,y,z])if(r.err)return r;if(typeof x.v==='number'&&typeof y.v==='number')pts.push({c,x:x.v,y:y.v,z:z.v})}
  return pts.length?{pts}:{err:'No data for these filters'}}
function scatterSVG(W,H,v,d,P,o){const fs=+F(v,'axisSize'),cw=fs*.58,xs=d.pts.map(p=>p.x),ys=d.pts.map(p=>p.y),sx=niceScale(Math.min(0,...xs),Math.max(...xs)),sy=niceScale(Math.min(0,...ys),Math.max(...ys));
  const showX=F(v,'xAxis'),showY=F(v,'yAxis'),grid=F(v,'grid'),fx=t=>fv(v,t,v.xMeasure,'axis'),fy=t=>fv(v,t,v.yMeasure,'axis');
  const pl=showY?Math.max(...sy.ticks.map(t=>fy(t).length))*cw+10:6,pb=showX?fs*2+14:6,pt=fs+10,pr=14,iw=W-pl-pr,ih=H-pt-pb,X=x=>pl+(x-sx.lo)/(sx.hi-sx.lo)*iw,Y=y=>pt+ih-(y-sy.lo)/(sy.hi-sy.lo)*ih;
  const zm=Math.max(...d.pts.map(p=>Math.abs(p.z||0)),1e-9),sel=selOf(v,P,o),vary=F(v,'vary'),labels=F(v,'labels'),ls=+F(v,'labelSize');let g='';
  for(const t of sy.ticks){if(grid)g+=`<line x1="${pl}" x2="${pl+iw}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="gl"/>`;if(showY)g+=T(pl-6,Y(t)+fs*.35,fy(t),'end')}
  for(const t of sx.ticks){if(grid)g+=`<line y1="${pt}" y2="${pt+ih}" x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" class="gl"/>`;if(showX)g+=T(X(t),pt+ih+fs+4,fx(t),'middle')}
  if(showX)g+=T(pl+iw,H-3,v.xMeasure,'end','ax at');if(showY)g+=T(pl,fs,v.yMeasure,'start','ax at');
  d.pts.forEach((p,i)=>{const r=v.sizeMeasure?4+16*Math.sqrt(Math.abs(p.z||0)/zm):5.5,col=vary?pal(i):mainColor(v),dm=sel&&sel.value!==String(p.c)?' dim':'';
    g+=`<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" fill-opacity=".75" stroke="${col}" class="mk${dm}"${clickAttr(v,p.c,o)}><title>${esc(p.c)}
${esc(v.xMeasure)}: ${fx(p.x)}
${esc(v.yMeasure)}: ${fy(p.y)}${v.sizeMeasure&&p.z!=null?'\n'+esc(v.sizeMeasure)+': '+fv(v,p.z,v.sizeMeasure):''}</title></circle>`;
    if(labels)g+=`<text x="${(X(p.x)+r+3).toFixed(1)}" y="${(Y(p.y)+ls*.35).toFixed(1)}" class="dl" style="font-size:${ls}px">${esc(p.c)}</text>`});
  return svgWrap(W,H,g,fs)}
function gaugeSVG(W,H,v,d){const vs=+F(v,'valueSize'),r=Math.max(20,Math.min(W/2-10,H-vs*.4-26)),cx=W/2,cy=Math.min(H-20,r+12+(H-r-32)/2),th=r*+F(v,'gaugeWidth')/100,f=clamp((d.v||0)/(d.max||1),0,1);
  const arc=(a0,a1,col)=>`<path d="${arcPath(cx,cy,r,r-th,Math.PI+a0*Math.PI,Math.PI+a1*Math.PI)}" fill="${col}"/>`;let g=arc(0,1,'var(--track)')+(f>0?arc(0,Math.max(f,.002),mainColor(v)):'');
  if(d.t!=null){const a=Math.PI+clamp(d.t/(d.max||1),0,1)*Math.PI;g+=`<line x1="${(cx+(r-th-4)*Math.cos(a)).toFixed(1)}" y1="${(cy+(r-th-4)*Math.sin(a)).toFixed(1)}" x2="${(cx+(r+4)*Math.cos(a)).toFixed(1)}" y2="${(cy+(r+4)*Math.sin(a)).toFixed(1)}" stroke="var(--ink)" stroke-width="2.5"><title>Target ${esc(fv(v,d.t,d.m))}</title></line>`}
  g+=`<text x="${cx}" y="${(cy-4).toFixed(1)}" text-anchor="middle" class="dv" style="font-size:${vs}px${F(v,'valueColor')?';fill:'+F(v,'valueColor'):''}">${esc(fv(v,d.v,d.m))}</text>`+T(cx-r+th/2,cy+15,fv(v,0,d.m,'axis'),'middle')+T(cx+r-th/2,cy+15,fv(v,d.max,d.m,'axis'),'middle');
  return svgWrap(W,H,g,11)}
function sparkSVG(W,H,vals,col,v){const xs=vals.map((x,i)=>[i,x]).filter(p=>p[1]!=null);if(xs.length<2)return'';const mn=Math.min(...xs.map(p=>p[1])),mx=Math.max(...xs.map(p=>p[1])),X=i=>4+i/(vals.length-1)*(W-8),Y=y=>H-4-(y-mn)/((mx-mn)||1)*(H-8);
  const pts=xs.map(p=>[X(p[0]),Y(p[1])]),d=pathD(pts,F(v,'smooth'));return svgWrap(W,H,`<path d="${d} L${pts.at(-1)[0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z" fill="${col}" fill-opacity=".15"/><path d="${d}" class="ln" stroke="${col}" stroke-width="${+F(v,'lineWidth')}"/><circle cx="${pts.at(-1)[0].toFixed(1)}" cy="${pts.at(-1)[1].toFixed(1)}" r="3" fill="${col}"/>`,10)}

/* ---------- HTML visuals ---------- */
const valStyle=v=>`font-size:${+F(v,'valueSize')}px;${F(v,'valueColor')?'color:'+F(v,'valueColor')+';':''}`;
const alStyle=v=>{const a=F(v,'align');return`text-align:${a};align-items:${a==='center'?'center':a==='right'?'flex-end':'flex-start'};`};
function deltaHTML(v,x,mName,label){if(typeof x!=='number')return'';const good=v.lowerBetter?x<=0:x>=0;return`<div class="delta" style="color:${good?'var(--up)':'var(--dn)'}">${x>=0?'▲':'▼'} ${fv(v,Math.abs(x),mName)} ${esc(label)}</div>`}
function cardHTML(v,ctx){if(!v.measure)return note('Add a measure (Build tab)');const r=mv(v.measure,ctx);let cmp='';
  if(v.cmp&&!r.err){const c=mv(v.cmp,ctx);cmp=deltaHTML(v,c.v,v.cmp,v.cmp.replace(/\s*%$/,''))}
  return`<div class="cardv" style="${alStyle(v)}">${r.err?errBox(r.err):`<div class="big" style="${valStyle(v)}">${fv(v,r.v,v.measure)}</div>`}${F(v,'labelShow')?`<div class="lbl">${esc(v.title||v.measure)}</div>`:''}${cmp}</div>`}
function multicardHTML(v,ctx){const ms=(v.measures||[]).filter(Boolean);if(!ms.length)return note('Add measures (Build tab)');
  return`<div class="mcard" style="${alStyle(v)}">${ms.map(m=>{const r=mv(m,ctx);return`<div class="mci">${r.err?errBox(r.err):`<div class="big" style="${valStyle(v)}">${fv(v,r.v,m)}</div>`}${F(v,'labelShow')?`<div class="lbl">${esc(m)}</div>`:''}</div>`}).join('')}</div>`}
function kpiData(v,ctx){if(!v.measure)return{err:'Add a measure (Build tab)'};const r=mv(v.measure,ctx);if(r.err)return r;const t=v.target?mv(v.target,ctx):{v:null};if(t.err)return t;
  let trend=null;const f=fld(v.trend);if(f&&M.tables[f.table]){try{colCheck(f.table,f.col);trend=sortCats(f,distinct(f,baseCtx())).map(c=>mv(v.measure,[...ctx,flt(f,[c])]).v??null);while(trend.length&&trend[0]==null)trend.shift();trend=trend.slice(-24)}catch(e){trend=null}}
  return{v:r.v,t:t.v,trend}}
function kpiHTML(v,d,fig){const has=typeof d.t==='number'&&d.t!==0,diff=has?(d.v-d.t)/Math.abs(d.t):null,good=has?(v.lowerBetter?d.v<=d.t:d.v>=d.t):true,col=F(v,'color')||(has?(good?M.theme.up:M.theme.down):mainColor(v));
  return`<div class="kpi" style="${alStyle(v)}"><div class="big" style="${valStyle(v)}">${fv(v,d.v,v.measure)}</div>${F(v,'labelShow')&&!F(v,'titleShow')?`<div class="lbl">${esc(v.measure)}</div>`:''}
    ${has?`<div class="delta" style="color:${good?'var(--up)':'var(--dn)'}">${diff>=0?'▲':'▼'} ${(Math.abs(diff)*100).toFixed(1)}% vs ${esc(v.target)} (${fv(v,d.t,v.target)})</div>`:''}</div>${d.trend&&d.trend.length>1?fig((W,H)=>sparkSVG(W,H,d.trend,col,v),' style="min-height:30px"'):''}`}
function gaugeData(v,ctx){if(!v.measure)return{err:'Add a measure (Build tab)'};const r=mv(v.measure,ctx);if(r.err)return r;const t=v.target?mv(v.target,ctx).v:null;
  let max=parseFloat(F(v,'gaugeMax'));if(!(max>0)&&v.maxMeasure){const x=mv(v.maxMeasure,ctx).v;if(x>0)max=x}if(!(max>0))max=niceScale(0,Math.max(r.v||0,t||0)*1.15||1).hi;return{v:r.v,t,max,m:v.measure}}
function textHTML(v,ctx){const raw=v.text??'',html=esc(raw||'Text box: write in the Build tab. Use # for a heading, **bold**, and [Measure name] for live values.').replace(/\[([^\]]+)\]/g,(m0,n)=>{const m=M.measures.find(x=>esc(x.name)===n);if(!m)return m0;const r=mv(m.name,ctx);return r.err?'–':fv(v,r.v,m.name)}).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
  return`<div class="txt" style="font-size:${+F(v,'textSize')}px;${F(v,'textColor')?'color:'+F(v,'textColor')+';':''}text-align:${F(v,'textAlign')};font-weight:${F(v,'textBold')?700:400};justify-content:${F(v,'vAlign')};${raw?'':'opacity:.55;'}">${html.split('\n').map(l=>l.startsWith('# ')?`<div style="font-size:1.6em;font-weight:700;line-height:1.15">${l.slice(2)}</div>`:l.startsWith('## ')?`<div style="font-size:1.25em;font-weight:600">${l.slice(3)}</div>`:`<div>${l||'&nbsp;'}</div>`).join('')}</div>`}
const imageHTML=v=>v.src?`<img src="${esc(v.src)}" alt="${esc(v.title||'Image')}" style="width:100%;height:100%;object-fit:${F(v,'fit')};display:block">`:note('Add an image in the Build tab');
function shapeHTML(v){const sh=F(v,'shape'),fill=alphaColor(F(v,'fill'),+F(v,'fillAlpha')),sw=+F(v,'strokeWidth'),st=F(v,'stroke');
  if(sh==='line')return`<div style="height:100%;display:flex;align-items:center"><div style="width:100%;height:${Math.max(1,sw||3)}px;background:${st||F(v,'fill')}"></div></div>`;
  return`<div style="width:100%;height:100%;background:${fill};${sw?`border:${sw}px solid ${st||'currentColor'};`:''}border-radius:${sh==='ellipse'?'50%':+F(v,'radius')+'px'}"></div>`}

/* ---------- table and matrix ---------- */
function tableData(v,ctx){let cols=(v.cols||[]).map(fld).filter(Boolean);if(!cols.length)return{err:'Add columns (Build tab)'};cols=cols.filter(c=>c.table===cols[0].table);const notes=[],n0=cols.length;
  cols=cols.filter(f=>{try{colCheck(f.table,f.col);return true}catch(e){if(!(e instanceof NoAccess))notes.push(e.message);return false}});
  if(cols.length<n0)notes.push('Some columns are hidden for your role');if(!cols.length)return{err:'noaccess'};
  const ms=(v.measures||[]).filter(m=>{const r=mv(m,ctx);if(r.err==='noaccess'){notes.push(m+' is hidden for your role');return false}return true});
  const Tn=cols[0].table,seen=new Map();for(const r of filtered(Tn,baseCtx())){const k=cols.map(c=>r[c.col]);const key=k.join('\u0001');if(!seen.has(key))seen.set(key,k)}
  const rows=[];for(const k of seen.values()){const c=[...ctx,...cols.map((f,i)=>flt(f,[k[i]]))];const vals=ms.map(m=>mv(m,c).v??null);if(!ms.length){if(filtered(Tn,c).length)rows.push({k,vals})}else if(vals.some(x=>x!=null))rows.push({k,vals})}
  if(ms.length&&v.sort!=='name')rows.sort((a,b)=>(b.vals[0]??-Infinity)-(a.vals[0]??-Infinity));else rows.sort((a,b)=>String(a.k[0]).localeCompare(String(b.k[0]),'en-GB',{numeric:true}));
  if(+v.top>0)rows.length=Math.min(rows.length,+v.top);
  return{cols,ms,rows,tot:ms.map(m=>mv(m,ctx).v??null),notes}}
function cfStyle(v,m,x,stats){const cf=F(v,'cf'),tgt=F(v,'cfMeasure');if(cf==='none'||x==null||typeof x!=='number'||(tgt&&tgt!==m))return['',''];const s=stats[m];if(!s)return['',''];
  const c=F(v,'cfColor')||mainColor(v),n=s.mx===s.mn?1:(x-s.mn)/(s.mx-s.mn);
  if(cf==='bars'){const w=s.mx>0?clamp(x/s.mx,0,1)*100:0;return[`background:linear-gradient(90deg,${alphaColor(c,65)} ${w.toFixed(1)}%,transparent ${w.toFixed(1)}%);`,'']}
  if(cf==='scale')return[`background:${alphaColor(c,Math.round(92-n*70))};`,''];
  return['',`<span style="color:${x>=s.avg?'var(--up)':'var(--dn)'}">${x>=s.avg?'▲':'▼'}</span> `]}
function colStats(ms,rowsVals){const st={};ms.forEach((m,i)=>{const xs=rowsVals.map(r=>r[i]).filter(x=>typeof x==='number');if(xs.length)st[m]={mn:Math.min(...xs),mx:Math.max(...xs),avg:xs.reduce((a,b)=>a+b,0)/xs.length}});return st}
function tStyle(v){const hb=F(v,'headerBg'),hc=F(v,'headerColor');return{th:`${hb?'background:'+hb+';':''}${hc?'color:'+hc+';':''}`,cls:`gt${F(v,'gridLines')?'':' nolines'}${F(v,'compact')?' compact':''}`,band:i=>F(v,'band')&&i%2?`background:${F(v,'bandColor')||'color-mix(in srgb,var(--ink) 5%,transparent)'};`:''}}
function tableHTML(v,d,a=0,b=d.rows?.length,o={}){if(d.err)return errBox(d.err);const ts=tStyle(v),st=colStats(d.ms,d.rows.map(r=>r.vals));
  const head=`<tr>${d.cols.map(c=>`<th style="${ts.th}">${esc(c.col)}</th>`).join('')}${d.ms.map(m=>`<th class="n" style="${ts.th}">${esc(m)}</th>`).join('')}</tr>`;
  const body=d.rows.slice(a,b).map((r,ri)=>`<tr style="${ts.band(a+ri)}"${o.print?'':` data-vis="${esc(v.id)}" data-v="${esc(r.k[0])}"`}>${r.k.map((x,i)=>`<td>${i===0&&v.drill&&page(v.drill)&&!o.print?`<button class="drill" data-a="drill" data-to="${esc(v.drill)}" data-field="${esc(d.cols[0].table+'['+d.cols[0].col+']')}" data-v="${esc(x)}">${esc(x)}</button>`:esc(x)}</td>`).join('')}${r.vals.map((x,i)=>{const[bg,ic]=cfStyle(v,d.ms[i],x,st);return`<td class="n" style="${bg}">${ic}${fv(v,x,d.ms[i],'long')}</td>`}).join('')}</tr>`).join('');
  const tot=b>=d.rows.length&&d.ms.length&&F(v,'totals')?`<tr class="tot"><td colspan="${d.cols.length}">Total</td>${d.tot.map((x,i)=>`<td class="n">${fv(v,x,d.ms[i],'long')}</td>`).join('')}</tr>`:'';
  return`${!o.print&&d.notes.length?`<div class="noacc">${LOCK}<span>${esc(d.notes.join('. '))}</span></div>`:''}<div class="${o.print?'':'tscroll'}"><table class="${ts.cls}"><thead>${head}</thead><tbody>${body}${tot}</tbody></table></div>`}
function matrixData(v,ctx){const rf=fld(v.field),cf=fld(v.legend);let ms=(v.measures||[]).filter(Boolean);if(!rf||!ms.length)return{err:'Add rows and at least one value (Build tab)'};
  try{colCheck(rf.table,rf.col);if(cf)colCheck(cf.table,cf.col)}catch(e){return errOf(e)}
  const notes=[];ms=ms.filter(m=>{if(mv(m,ctx).err==='noaccess'){notes.push(m+' is hidden for your role');return false}return true});if(!ms.length)return{err:'noaccess'};
  const cvals=cf?sortCats(cf,distinct(cf,baseCtx())).slice(0,40):[null],rows=[];
  for(const r of sortCats(rf,distinct(rf,baseCtx()))){const base=[...ctx,flt(rf,[r])],cells=cvals.map(c=>ms.map(m=>mv(m,c==null?base:[...base,flt(cf,[c])]).v??null)),tot=cf?ms.map(m=>mv(m,base).v??null):null;
    if(cells.some(x=>x.some(y=>y!=null)))rows.push({r,cells,tot})}
  if(v.sort==='value')rows.sort((a,b)=>((b.tot||b.cells[0])[0]??-Infinity)-((a.tot||a.cells[0])[0]??-Infinity));
  if(+v.top>0)rows.length=Math.min(rows.length,+v.top);
  return{rf,cf,ms,cvals,rows,colTot:cvals.map(c=>ms.map(m=>mv(m,c==null?ctx:[...ctx,flt(cf,[c])]).v??null)),grand:ms.map(m=>mv(m,ctx).v??null),notes}}
function matrixHTML(v,P,d,a=0,b=d.rows?.length,o={}){if(d.err)return errBox(d.err);const ts=tStyle(v),one=d.ms.length===1,tots=F(v,'totals')&&d.cf;
  const flat=d.rows.map(r=>r.cells.flat()),st={};d.ms.forEach((m,mi)=>{const xs=flat.flatMap(row=>row.filter((_,i)=>i%d.ms.length===mi)).filter(x=>typeof x==='number');if(xs.length)st[m]={mn:Math.min(...xs),mx:Math.max(...xs),avg:xs.reduce((p,q)=>p+q,0)/xs.length}});
  let head;if(d.cf&&!one)head=`<tr><th rowspan="2" style="${ts.th}">${esc(d.rf.col)}</th>${d.cvals.map(c=>`<th colspan="${d.ms.length}" class="c" style="${ts.th}">${esc(c)}</th>`).join('')}${tots?`<th colspan="${d.ms.length}" class="c" style="${ts.th}">Total</th>`:''}</tr><tr>${[...d.cvals,...(tots?['t']:[])].map(()=>d.ms.map(m=>`<th class="n" style="${ts.th}">${esc(m)}</th>`).join('')).join('')}</tr>`;
  else head=`<tr><th style="${ts.th}">${esc(d.rf.col)}</th>${d.cf?d.cvals.map(c=>`<th class="n" style="${ts.th}">${esc(c)}</th>`).join('')+(tots?`<th class="n" style="${ts.th}">Total</th>`:''):d.ms.map(m=>`<th class="n" style="${ts.th}">${esc(m)}</th>`).join('')}</tr>`;
  const cell=(x,m,cfOn=true)=>{const[bg,ic]=cfOn?cfStyle(v,m,x,st):['',''];return`<td class="n" style="${bg}">${ic}${fv(v,x,m,'long')}</td>`};
  const sel=selOf(v,P,o);
  const body=d.rows.slice(a,b).map((r,ri)=>`<tr style="${ts.band(a+ri)}${sel&&sel.value!==String(r.r)?'opacity:.45;':''}"><td>${o.print?esc(r.r):`<button class="rowpick" data-a="xf" data-vis="${esc(v.id)}" data-v="${esc(r.r)}">${esc(r.r)}</button>`}</td>${r.cells.map(cs=>cs.map((x,i)=>cell(x,d.ms[i])).join('')).join('')}${tots?r.tot.map((x,i)=>cell(x,d.ms[i],false)).join(''):''}</tr>`).join('');
  const ft=b>=d.rows.length&&F(v,'totals')?`<tr class="tot"><td>Total</td>${d.colTot.map(cs=>cs.map((x,i)=>`<td class="n">${fv(v,x,d.ms[i],'long')}</td>`).join('')).join('')}${tots?d.grand.map((x,i)=>`<td class="n">${fv(v,x,d.ms[i],'long')}</td>`).join(''):''}</tr>`:'';
  return`${!o.print&&d.notes.length?`<div class="noacc">${LOCK}<span>${esc(d.notes.join('. '))}</span></div>`:''}<div class="${o.print?'':'tscroll'}"><table class="${ts.cls}"><thead>${head}</thead><tbody>${body}${ft}</tbody></table></div>`}

/* ---------- dispatcher ---------- */
function legendHTML(v,items){return`<div class="legend">${items.map(it=>`<span><i style="background:${it.color}"></i>${esc(it.name)}</span>`).join('')}</div>`}
function withLegend(v,items,body){if(!F(v,'legend')||items.length<2)return`<div class="vb">${body}</div>`;const pos=F(v,'legendPos');
  return`<div class="vb lg-${pos}">${pos==='bottom'?body+legendHTML(v,items):legendHTML(v,items)+body}</div>`}
function visBody(v,P,ctx,o={}){const fig=(draw,extra='')=>{const id='ch'+charts.length;charts.push({id,draw});return`<div class="fig" id="${id}"${extra}></div>`};
  const sd=(opt)=>seriesData(v,ctx,opt),emp=d=>d.err?errBox(d.err,d.col):!d.cats.length||!d.series.length?note('No data for these filters'):null;
  switch(v.type){
    case'card':return cardHTML(v,ctx);
    case'multicard':return multicardHTML(v,ctx);
    case'kpi':{const d=kpiData(v,ctx);return d.err?errBox(d.err):kpiHTML(v,d,fig)}
    case'gauge':{const d=gaugeData(v,ctx);return d.err?errBox(d.err):`<div class="vb">${fig((W,H)=>gaugeSVG(W,H,v,d))}</div>`}
    case'bar':case'column':case'line':case'area':case'combo':{const d=v.type==='combo'?sd({lines:v.lineMeasures||[],secondary:!!v.secondary,noLegend:true}):sd();const e=emp(d);if(e)return e;
      const kind=v.type==='line'?'line':v.type==='area'?'area':'col',single=d.series.length===1;
      return withLegend(v,d.series.map(s=>({name:s.name,color:single?mainColor(v):s.ci===0&&F(v,'color')?F(v,'color'):pal(s.ci)})),fig((W,H)=>xyChart(W,H,v,d,P,{kind,horiz:v.type==='bar',stacked:!!v.stacked,print:o.print})))}
    case'waterfall':{const d=sd({measures:[v.measure],noLegend:true});const e=emp(d);return e||`<div class="vb">${fig((W,H)=>waterfallSVG(W,H,v,d,P,o))}</div>`}
    case'pie':case'treemap':{const d=sd({measures:[v.measure],noLegend:true});const e=emp(d);if(e)return e;const vary=F(v,'vary');
      return withLegend(v,vary?d.cats.map((c,i)=>({name:String(c),color:pal(i)})):[],fig((W,H)=>(v.type==='pie'?pieSVG:treemapSVG)(W,H,v,d,P,o)))}
    case'funnel':{const d=sd({measures:[v.measure],noLegend:true});const e=emp(d);return e||`<div class="vb">${fig((W,H)=>funnelSVG(W,H,v,d,P,o))}</div>`}
    case'scatter':{const d=scatterData(v,ctx);return d.err?errBox(d.err):`<div class="vb">${fig((W,H)=>scatterSVG(W,H,v,d,P,o))}</div>`}
    case'table':{const d=tableData(v,ctx);return tableHTML(v,d,0,d.rows?.length,o)+(d.err||o.print||R.edit?'':`<div class="tfoot"><span class="note">${d.rows.length.toLocaleString('en-GB')} rows</span><button class="btn sm" data-a="export" data-id="${v.id}">Export CSV</button></div>`)}
    case'matrix':{const d=matrixData(v,ctx);return matrixHTML(v,P,d,0,d.rows?.length,o)+(d.err||o.print||R.edit?'':`<div class="tfoot"><span class="note">${d.rows.length.toLocaleString('en-GB')} rows</span><button class="btn sm" data-a="export" data-id="${v.id}">Export CSV</button></div>`)}
    case'slicer':return slicerHTML(v,P);
    case'text':return textHTML(v,ctx);
    case'image':return imageHTML(v);
    case'shape':return shapeHTML(v);
    case'block':return`<div class="blk"><span>${esc(v.title||'Tooltip block')}</span>${inBlock(P,v).length?'':'<small>Put visuals inside this frame. They show as the tooltip.</small>'}</div>`}
  return note('Unknown visual type')}
