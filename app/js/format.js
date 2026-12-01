'use strict';
/* Gridline formatting: themes, per-visual format settings, format pane controls */
const FONTS=['Inter','Segoe UI','Calibri','Arial','Verdana','Trebuchet MS','Georgia','Times New Roman','Space Grotesk','Courier New'];
const CURRENCIES=[['£','£ pound'],['$','$ dollar'],['€','€ euro'],['','None']];
const THEMES={
  Cobalt:{palette:['#1240e0','#e0761a','#0a9396','#9b5de5','#d62828','#5c7cfa','#f4a261','#6c757d'],font:'Inter',titleFont:'Space Grotesk',pageBg:'',visBg:'',text:'',radius:10,border:false,borderColor:'#d3dbf3',shadow:false,currency:'£',up:'#0a7d4f',down:'#c0392b'},
  Classic:{palette:['#118DFF','#12239E','#E66C37','#6B007B','#E044A7','#744EC2','#D9B300','#D64550'],font:'Segoe UI',titleFont:'Segoe UI',pageBg:'#f3f2f1',visBg:'#ffffff',text:'#252423',radius:4,border:false,borderColor:'#e1dfdd',shadow:true,currency:'£',up:'#1aab40',down:'#d64554'},
  Harbour:{palette:['#0b6e69','#e9a03b','#2f4858','#86bbd8','#c8553d','#6a994e','#8d6a9f','#bc4749'],font:'Inter',titleFont:'Georgia',pageBg:'#f4f1ea',visBg:'#fffdf8',text:'#1f2a30',radius:6,border:true,borderColor:'#e2dccb',shadow:false,currency:'£',up:'#2d6a4f',down:'#bc4749'},
  Midnight:{palette:['#7d98ff','#ffb454','#4fd1c5','#f472b6','#a3e635','#fb7185','#c084fc','#94a3b8'],font:'Inter',titleFont:'Space Grotesk',pageBg:'#0b1020',visBg:'#141b33',text:'#e7eaf6',radius:12,border:false,borderColor:'#263056',shadow:false,currency:'£',up:'#4fd39a',down:'#ff8a7a'},
  Mono:{palette:['#1a1a1a','#5c5c5c','#8a8a8a','#b5b5b5','#1240e0','#3d3d3d','#a0a0a0','#d4d4d4'],font:'Arial',titleFont:'Arial',pageBg:'#ffffff',visBg:'#ffffff',text:'#111111',radius:0,border:true,borderColor:'#c8c8c8',shadow:false,currency:'£',up:'#1a1a1a',down:'#8a8a8a'}};
const themeFrom=name=>({name,...JSON.parse(JSON.stringify(THEMES[name]||THEMES.Cobalt))});
const fontStack=f=>`'${f}','Segoe UI',system-ui,-apple-system,sans-serif`;
const alphaColor=(c,a)=>!a?c:`color-mix(in srgb,${c} ${100-a}%,transparent)`;

/* which settings apply to which visual types */
const CHARTS=['bar','column','line','area','combo','pie','treemap','funnel','waterfall','scatter'];
const AXIS=['bar','column','line','area','combo','waterfall','scatter'];
const LEG=['bar','column','line','area','combo','pie','treemap'];
const NUMS=[...CHARTS,'card','multicard','kpi','gauge','table','matrix','text'];
const AL=[['left','Left'],['center','Centre'],['right','Right']];
const FSPEC=[
  {s:'Title',not:['shape'],it:[['titleShow','Show title','bool'],['title','Title text','text'],['titleSize','Size','num',[8,48]],['titleColor','Colour','color'],['titleBold','Bold','bool'],['titleAlign','Alignment','sel',AL],['titleBg','Background','color']]},
  {s:'Background',not:['shape'],it:[['bg','Colour','color'],['bgAlpha','Transparency %','range',[0,100]]]},
  {s:'Border',not:['shape'],it:[['border','Show border','bool'],['borderColor','Colour','color'],['borderWidth','Width','num',[0,12]],['radius','Rounded corners','num',[0,60]]]},
  {s:'Shadow',not:['shape'],it:[['shadow','Show shadow','bool']]},
  {s:'Spacing',it:[['pad','Padding','num',[0,60]]]},
  {s:'Text',not:['shape','image'],it:[['font','Font','sel',FONTS.map(f=>[f,f])],['fontSize','Size','num',[8,32]],['fontColor','Colour','color']]},
  {s:'Data colours',t:[...CHARTS,'kpi','gauge'],it:[['color','Main colour','color'],['vary','Different colour per category','bool']]},
  {s:'Data labels',t:CHARTS,it:[['labels','Show data labels','bool'],['labelSize','Size','num',[7,24]],['labelColor','Colour','color']]},
  {s:'Axes and gridlines',t:AXIS,it:[['xAxis','Category axis','bool'],['yAxis','Value axis','bool'],['grid','Gridlines','bool'],['axisSize','Axis text size','num',[7,20]]]},
  {s:'Legend',t:LEG,it:[['legend','Show legend','bool'],['legendPos','Position','sel',[['top','Top'],['bottom','Bottom'],['right','Right']]]]},
  {s:'Numbers',t:NUMS,it:[['units','Display units','sel',[['auto','Auto'],['none','None'],['K','Thousands'],['M','Millions'],['B','Billions']]],['decimals','Decimal places','sel',[['','Auto'],['0','0'],['1','1'],['2','2'],['3','3']]]]},
  {s:'Callout value',t:['card','multicard','kpi','gauge'],it:[['valueSize','Value size','num',[10,120]],['valueColor','Value colour','color'],['labelShow','Show label','bool'],['align','Alignment','sel',AL]]},
  {s:'Bars',t:['bar','column','combo','waterfall','funnel'],it:[['gap','Gap between bars %','range',[0,90]]]},
  {s:'Lines',t:['line','area','combo','kpi'],it:[['lineWidth','Line width','num',[1,10]],['markers','Markers','bool'],['smooth','Smooth curves','bool']]},
  {s:'Donut',t:['pie'],it:[['hole','Inner radius %','range',[0,85]]]},
  {s:'Gauge',t:['gauge'],it:[['gaugeMax','Maximum (blank = auto)','text'],['gaugeWidth','Arc thickness %','range',[5,60]]]},
  {s:'Table style',t:['table','matrix'],it:[['headerBg','Header background','color'],['headerColor','Header text','color'],['band','Banded rows','bool'],['bandColor','Band colour','color'],['gridLines','Row lines','bool'],['compact','Compact rows','bool'],['totals','Show totals','bool']]},
  {s:'Conditional formatting',t:['table','matrix'],it:[['cf','Style','sel',[['none','None'],['bars','Data bars'],['scale','Colour scale'],['icons','Up/down arrows']]],['cfMeasure','Apply to','measure'],['cfColor','Colour','color']]},
  {s:'Slicer',t:['slicer'],it:[['header','Show header','bool'],['selColor','Selected colour','color'],['orient','Buttons layout','sel',[['wrap','Wrap'],['vertical','Vertical']]]]},
  {s:'Text box',t:['text'],it:[['textSize','Size','num',[8,120]],['textColor','Colour','color'],['textAlign','Alignment','sel',AL],['textBold','Bold','bool'],['vAlign','Vertical position','sel',[['start','Top'],['center','Middle'],['end','Bottom']]]]},
  {s:'Image',t:['image'],it:[['fit','Fit','sel',[['contain','Fit'],['cover','Fill'],['fill','Stretch']]]]},
  {s:'Shape',t:['shape'],it:[['shape','Shape','sel',[['rect','Rectangle'],['ellipse','Ellipse'],['line','Line']]],['fill','Fill','color'],['fillAlpha','Transparency %','range',[0,100]],['stroke','Outline','color'],['strokeWidth','Outline width','num',[0,20]],['radius','Rounded corners','num',[0,200]]]}];
const D={titleShow:v=>!['card','slicer','text','image','shape','multicard','block'].includes(v.type),titleSize:15,titleColor:'',titleBold:true,titleAlign:'left',titleBg:'',
  bg:'',bgAlpha:v=>['text','image'].includes(v.type)?100:0,border:v=>v.type==='shape'?false:M.theme.border,borderColor:()=>M.theme.borderColor,borderWidth:1,radius:v=>v.type==='shape'?0:M.theme.radius,shadow:v=>['text','image','shape'].includes(v.type)?false:M.theme.shadow,
  pad:v=>['text','image','shape'].includes(v.type)?4:v.type==='slicer'?10:14,font:()=>M.theme.font,fontSize:13,fontColor:'',color:'',vary:v=>['pie','treemap','funnel'].includes(v.type),
  labels:v=>['bar','pie','treemap','funnel','waterfall'].includes(v.type),labelSize:11,labelColor:'',xAxis:true,yAxis:true,grid:true,axisSize:11,legend:true,legendPos:'top',units:'auto',decimals:'',
  valueSize:v=>v.type==='multicard'?22:v.type==='gauge'?26:32,valueColor:'',labelShow:true,align:'left',gap:v=>v.type==='bar'?35:28,lineWidth:2.5,markers:v=>v.type!=='area',smooth:false,hole:55,gaugeMax:'',gaugeWidth:22,
  headerBg:'',headerColor:'',band:false,bandColor:'',gridLines:true,compact:false,totals:true,cf:'none',cfMeasure:'',cfColor:'',header:true,selColor:'',orient:'wrap',
  textSize:18,textColor:'',textAlign:'left',textBold:false,vAlign:'start',fit:'contain',shape:'rect',fill:()=>M.theme.palette[0],fillAlpha:75,stroke:'',strokeWidth:0};
function F(v,k){if(k==='title')return v.title||'';const x=v.fmt?.[k];if(x!==undefined&&x!=='')return x;const d=D[k];return typeof d==='function'?d(v):d}
const pal=i=>{const p=M.theme.palette;return p[((i%p.length)+p.length)%p.length]};
const mainColor=v=>F(v,'color')||pal(0);
const numOpt=v=>({units:F(v,'units'),dec:F(v,'decimals')});
const fv=(v,val,mName,mode)=>fmt(val,meas(mName).fmt,mode,{units:F(v,'units'),dec:F(v,'decimals')===''?meas(mName).dec:F(v,'decimals')});

/* inline style for a visual container */
function visStyle(v){const t=M.theme,bg=F(v,'bg'),a=+F(v,'bgAlpha'),base=bg||(t.visBg||'var(--zone)');
  let s=`background:${a>=100?'transparent':alphaColor(base,a)};border-radius:${+F(v,'radius')}px;padding:${+F(v,'pad')}px;font-family:${fontStack(F(v,'font'))};font-size:${+F(v,'fontSize')}px;`;
  const fc=F(v,'fontColor');if(fc)s+=`color:${fc};--ink:${fc};`;
  if(F(v,'border'))s+=`border:${+F(v,'borderWidth')}px solid ${F(v,'borderColor')};`;
  if(F(v,'shadow'))s+='box-shadow:0 2px 10px rgba(0,0,30,.16),0 1px 2px rgba(0,0,30,.1);';
  s+=`--c0:${mainColor(v)};--sel:${F(v,'selColor')||mainColor(v)};`;return s}
function titleHTML(v){if(!F(v,'titleShow'))return'';const tb=F(v,'titleBg');
  return`<h3 class="vt" style="font-size:${+F(v,'titleSize')}px;${F(v,'titleColor')?'color:'+F(v,'titleColor')+';':''}font-weight:${F(v,'titleBold')?600:400};text-align:${F(v,'titleAlign')};font-family:${fontStack(M.theme.titleFont||F(v,'font'))};${tb?`background:${tb};margin:-${+F(v,'pad')}px -${+F(v,'pad')}px 8px;padding:6px ${+F(v,'pad')}px;`:''}">${esc(vtitle(v))}</h3>`}
function canvasVars(P){const t=M.theme,bg=P.fmt?.bg||t.pageBg;
  return`${bg?`background:${alphaColor(bg,+(P.fmt?.bgAlpha||0))};`:''}${t.text?`--ink:${t.text};color:${t.text};`:''}--acc:${pal(0)};${t.visBg?`--zone:${t.visBg};`:''}font-family:${fontStack(t.font)};--up:${t.up};--dn:${t.down};`}

/* ---------- pane controls ---------- */
const hex6=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:/^#[0-9a-f]{3}$/i.test(c||'')?'#'+c.slice(1).split('').map(x=>x+x).join(''):'#888888';
function ctl(cur,key,label,type,arg,act,extra=''){const id='f_'+act+'_'+key+(extra?'_'+extra.replace(/\W/g,''):'');
  const da=`data-a="${act}" data-k="${esc(key)}"${extra}`;
  switch(type){
    case'bool':return`<label class="tgl"><input type="checkbox" id="${id}" ${da} ${cur?'checked':''}><span>${esc(label)}</span></label>`;
    case'num':return`<label>${esc(label)}<input type="number" id="${id}" ${da} value="${esc(cur)}" ${arg?`min="${arg[0]}" max="${arg[1]}"`:''}></label>`;
    case'range':return`<label>${esc(label)} <span class="rv">${esc(cur)}</span><input type="range" id="${id}" ${da} value="${esc(cur)}" min="${arg[0]}" max="${arg[1]}"></label>`;
    case'text':return`<label>${esc(label)}<input type="text" id="${id}" ${da} value="${esc(cur)}"></label>`;
    case'sel':return`<label>${esc(label)}<select id="${id}" ${da}>${arg.map(([k,l])=>`<option value="${esc(k)}"${String(k)===String(cur)?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
    case'measure':return`<label>${esc(label)}<select id="${id}" ${da}><option value="">All measures</option>${M.measures.map(m=>`<option${m.name===cur?' selected':''}>${esc(m.name)}</option>`).join('')}</select></label>`;
    case'color':return`<label>${esc(label)}<span class="crow"><input type="color" id="${id}" ${da} value="${hex6(cur)}"><span class="note">${cur?esc(cur):'Automatic'}</span>${cur?`<button class="btn sm" data-a="${act}clr" data-k="${esc(key)}"${extra}>Reset</button>`:''}</span></label>`}
  return''}
function paneFormat(v){const sec=v.type==='block'?[]:FSPEC.filter(x=>(!x.t||x.t.includes(v.type))&&!(x.not||[]).includes(v.type));
  return`<div class="row" style="margin-bottom:6px"><button class="btn sm" data-a="fcopy">Copy format</button><button class="btn sm" data-a="fpaste" ${R.fmtClip?'':'disabled'}>Paste format</button><button class="btn sm" data-a="freset">Reset</button></div>`+
  sec.map(x=>`<details class="fsec"${R.open[x.s]?' open':''} data-s="${esc(x.s)}"><summary>${esc(x.s)}</summary><div class="fgrid">${x.it.map(([k,l,t,a])=>ctl(F(v,k),k,l,t,a,'vf')).join('')}</div></details>`).join('')+
  `<details class="fsec"${R.open.Position?' open':''} data-s="Position"><summary>Size and position</summary><div class="fgrid">${['x','y','w','h'].map(k=>`<label>${{x:'Left',y:'Top',w:'Width',h:'Height'}[k]}<input type="number" data-a="vpos" data-k="${k}" value="${Math.round(v[k])}"></label>`).join('')}
   <label>Phone width<select data-a="ve" data-k="pw">${[1,2,3,4].map(n=>`<option value="${n}"${+v.pw===n?' selected':''}>${n} of 4</option>`).join('')}</select></label></div>
   <div class="row" style="margin-top:8px"><button class="btn sm" data-a="vz" data-d="1">Bring to front</button><button class="btn sm" data-a="vz" data-d="-1">Send to back</button></div></details>`}
const CANVAS_PRESETS=[['1280x720','16:9 (1280 × 720)'],['960x720','4:3 (960 × 720)'],['1280x1600','Tall (1280 × 1600)'],['1280x2400','Long scroll (1280 × 2400)'],['816x1056','Letter page'],['794x1123','A4 page'],['custom','Custom']];
function panePage(P){const t=M.theme,sz=P.cw+'x'+P.ch,pre=CANVAS_PRESETS.some(([k])=>k===sz)?sz:'custom';
  return`<details class="fsec" open><summary>Page</summary><div class="fgrid">
   <label>Name<input type="text" id="pgName" value="${esc(P.name)}"></label>
   <label>Canvas size<select data-a="pgsize">${CANVAS_PRESETS.map(([k,l])=>`<option value="${k}"${k===pre?' selected':''}>${l}</option>`).join('')}</select></label>
   <label>Width<input type="number" data-a="pgdim" data-k="cw" value="${P.cw}" min="320" max="4000"></label><label>Height<input type="number" data-a="pgdim" data-k="ch" value="${P.ch}" min="240" max="8000"></label>
   ${ctl(P.fmt?.bg||'','bg','Page background','color',null,'pf')}${ctl(+(P.fmt?.bgAlpha||0),'bgAlpha','Transparency %','range',[0,100],'pf')}
   <label class="tgl"><input type="checkbox" data-a="pghide" ${P.hidden?'checked':''}><span>Hidden page (drill-through, not in the tabs)</span></label><label class="tgl"><input type="checkbox" data-a="pgtip" ${P.tooltip?'checked':''}><span>Tooltip page (holds tooltip blocks)</span></label></div>
   <div class="row" style="margin-top:8px"><button class="btn sm" data-a="pgmove" data-d="-1">← Move page</button><button class="btn sm" data-a="pgmove" data-d="1">Move page →</button><button class="btn sm" data-a="pgdup">Duplicate page</button>${R.pageAsk?`<button class="btn sm warn" data-a="pgdel2">Confirm delete</button><button class="btn sm" data-a="pgdel0">Keep</button>`:`<button class="btn sm warn" data-a="pgdel">Delete page</button>`}</div></details>
  <details class="fsec"${R.open.Theme?' open':''} data-s="Theme"><summary>Report theme</summary><div class="fgrid">
   <label>Preset<select data-a="tpreset"><option value="">Choose…</option>${Object.keys(THEMES).map(n=>`<option${n===t.name?' selected':''}>${n}</option>`).join('')}</select></label>
   <div class="pal">${t.palette.map((c,i)=>`<input type="color" data-a="tpal" data-i="${i}" value="${hex6(c)}" aria-label="Palette colour ${i+1}">`).join('')}</div>
   <label>Body font<select data-a="tf" data-k="font">${FONTS.map(f=>`<option${f===t.font?' selected':''}>${f}</option>`).join('')}</select></label>
   <label>Title font<select data-a="tf" data-k="titleFont">${FONTS.map(f=>`<option${f===t.titleFont?' selected':''}>${f}</option>`).join('')}</select></label>
   <label>Currency<select data-a="tf" data-k="currency">${CURRENCIES.map(([k,l])=>`<option value="${k}"${k===t.currency?' selected':''}>${l}</option>`).join('')}</select></label>
   ${ctl(t.pageBg,'pageBg','Page background','color',null,'tf')}${ctl(t.visBg,'visBg','Visual background','color',null,'tf')}${ctl(t.text,'text','Text colour','color',null,'tf')}
   ${ctl(t.radius,'radius','Rounded corners','num',[0,40],'tf')}${ctl(t.border,'border','Visual borders','bool',null,'tf')}${ctl(t.borderColor,'borderColor','Border colour','color',null,'tf')}${ctl(t.shadow,'shadow','Visual shadows','bool',null,'tf')}
   ${ctl(t.up,'up','Good / up colour','color',null,'tf')}${ctl(t.down,'down','Bad / down colour','color',null,'tf')}</div></details>
  <details class="fsec"${R.open.Canvas?' open':''} data-s="Canvas"><summary>Layout tools</summary><div class="fgrid">
   <label class="tgl"><input type="checkbox" data-a="snap" ${R.snap?'checked':''}><span>Snap to grid</span></label>
   <label>Grid size<select data-a="gridsz">${[4,8,10,16,20,24].map(n=>`<option${n===R.grid?' selected':''}>${n}</option>`).join('')}</select></label></div>
   <p class="note">Visuals also snap to each other’s edges and centres. Hold Alt while dragging to place freely. Arrow keys nudge (Shift = 10px), Delete removes, Ctrl+D duplicates, Ctrl+C / Ctrl+V copy and paste, Ctrl+Z undoes.</p></details>`}
