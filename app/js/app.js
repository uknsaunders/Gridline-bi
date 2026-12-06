'use strict';
/* just_bi app shell: ribbon, views, report editor, print, model, security, publish, persistence, events */
const APP='just_bi',EXT='justbi',NATIVE=window.justbiNative||null;
const framed=(()=>{try{return window.self!==window.top}catch(e){return true}})();
const R={view:'report',rtab:'Home',page:null,mode:'web',edit:false,editVis:null,ptab:'build',navEdit:false,slicers:{},sel:{},drill:null,paper:'A4',orient:'landscape',printScope:'all',printLayout:'flow',
  order:{},ask:null,snap:true,grid:8,zoom:'spread',showPane:true,phone:false,open:{},fmtClip:null,clip:null,dd:null,ddPos:null,slq:{},pageAsk:false,relEdit:null,filePath:null,pub:false,locked:false,vmenu:null,printVis:null,lastSpread:null};
let ed=null,preview=null,impMsg='',pub=null,renaming=null,delAsk=null;
function resetView(){Object.assign(R,{page:M.pages[0]?.id||null,mode:'web',edit:false,editVis:null,ptab:'build',navEdit:false,slicers:{},sel:{},drill:null,ask:null,dd:null,slq:{},pageAsk:false,relEdit:null,vmenu:null,printVis:null});ed=null;preview=null;impMsg='';pub=null;renaming=null;delAsk=null;viewer='author';undoS.length=0;redoS.length=0}
const page=id=>M.pages.find(p=>p.id===id);
const selVis=()=>R.view==='report'&&R.edit?page(R.page)?.visuals.find(v=>v.id===R.editVis)||null:null;

/* ================= sample project (fictional data) ================= */
function sampleDataBike(){let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296},pick=a=>a[Math.floor(rnd()*a.length)];
  /* a fictional bike retailer: every name and number here is made up */
  const REG=['North','South','East','West'],SEG=['Retail','Club','Corporate','Rental','School'];
  const NM=['Acorn','Bluebell','Copperfield','Driftwood','Elmstone','Foxglove','Granite','Hazel','Ironbridge','Juniper','Kestrel','Larch','Meadow','Nettle','Oakridge','Pebble','Quarry','Rowan','Saffron','Thistle','Umber','Valley','Willow','Yarrow','Amber','Birch','Cedar','Dune','Ember','Fern','Glen','Heron','Ivy','Jasper','Kite','Lark'],SUF=['Cycles','Sports','Tours','Fitness','Logistics','Studio'];
  const customers=NM.map((p,i)=>({CustomerID:'C'+String(i+1).padStart(3,'0'),CustomerName:p+' '+SUF[i%6],Region:REG[i<14?0:i<23?1:i<31?2:3],Segment:pick(SEG)}));
  const products=[['P01','Road bike','Road bikes',1200],['P02','Gravel bike','Road bikes',1400],['P03','Mountain bike','Mountain bikes',1500],['P04','Kids bike','Mountain bikes',350],['P05','City e-bike','E-bikes',2200],['P06','Cargo e-bike','E-bikes',3800],['P07','Helmets and lights','Accessories',90],['P08','Service plan','Servicing',180]].map(([ProductID,ProductName,Category,ListPrice])=>({ProductID,ProductName,Category,ListPrice}));
  const sales=[],wt=customers.map(()=>0.4+rnd()*1.6);let id=1;
  for(let m=0;m<23;m++){const y=2025+Math.floor(m/12),mo=m%12;customers.forEach((c,ci)=>{const n=Math.floor(rnd()*4);for(let k=0;k<n;k++){const p=pick(products),day=1+Math.floor(rnd()*28);
    const units=Math.max(1,Math.round((1+rnd()*4)*wt[ci])),price=p.ListPrice*(y===2026?1.05:1)*(0.85+rnd()*0.3),amount=Math.round(units*price),cost=Math.round(amount*(0.45+rnd()*0.3));
    sales.push({OrderID:id++,Date:`${y}-${String(mo+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,CustomerID:c.CustomerID,ProductID:p.ProductID,Units:units,Amount:amount,Cost:cost})}})}
  const tg={'Road bikes':[1250,1310],'Mountain bikes':[1050,1100],'E-bikes':[2900,3050],Accessories:[85,90],Servicing:[170,180]},targets=[];
  for(const y of[2025,2026])for(const[c,r]of Object.entries(tg))targets.push({Year:y,Category:c,TargetPrice:r[y-2025]});
  return{sales,customers,products,targets}}
function loadSampleBike(){const d=sampleDataBike();M=blankModel();M.name='Bike shop sample';M.layout={};
  addTable('Sales',d.sales,{src:'Sales.csv'});addTable('Customers',d.customers,{src:'Customers.csv'});addTable('Products',d.products,{src:'Products.csv'});addTable('Targets',d.targets,{src:'Targets.csv'});
  M.rels=[{from:{table:'Sales',cols:['CustomerID']},to:{table:'Customers',cols:['CustomerID']}},{from:{table:'Sales',cols:['ProductID']},to:{table:'Products',cols:['ProductID']}},{from:{table:'Sales',cols:['Year','Category']},to:{table:'Targets',cols:['Year','Category']}}].map(normRel);ensureDateTable();M.rels=M.rels.map(normRel);
  M.calcs=[{table:'Sales',name:'Price',expr:'DIVIDE([Amount], [Units])'},{table:'Sales',name:'Size',expr:'IF([Amount] >= 5000, "Large", "Standard")'},{table:'Sales',name:'Category',expr:'RELATED(Products[Category])'},{table:'Sales',name:'Year',expr:'YEAR([Date])'},{table:'Sales',name:'TargetSales',expr:'[Units] * RELATED(Targets[TargetPrice])'}];
  M.measures=[['Total Sales','SUM(Sales[Amount])','money'],['Units','SUM(Sales[Units])','num'],['Avg Price','DIVIDE([Total Sales], [Units])','money'],['Sales PY','CALCULATE([Total Sales], SAMEPERIODLASTYEAR(Date[Date]))','money'],['Sales vs PY %','DIVIDE([Total Sales] - [Sales PY], [Sales PY])','pct'],['Sales YTD','CALCULATE([Total Sales], DATESYTD(Date[Date]))','money'],['Active Customers','DISTINCTCOUNT(Sales[CustomerID])','num'],['Cost','SUM(Sales[Cost])','money'],['Margin','[Total Sales] - [Cost]','money'],['Margin %','DIVIDE([Margin], [Total Sales])','pct'],['Margin Target','0.4','pct'],['Share of Sales','DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Customers)))','pct'],['Large Orders','CALCULATE(COUNTROWS(Sales), Sales[Size] = "Large")','num'],['Target Sales','SUM(Sales[TargetSales])','money']].map(([name,expr,fmt])=>({name,expr,fmt}));
  const Y='Date[Year]',txt=(id,t,x,w)=>({id,type:'text',text:t,x,y:8,w,h:76,fmt:{textSize:14}}),card=(id,m,x,w,extra={})=>({id,type:'card',measure:m,x,y:96,w,h:110,pw:2,...extra});
  M.pages=[
   {id:'overview',name:'Overview',cw:1280,ch:720,fmt:{},visuals:[txt('t0','# Sales overview\nFictional bike shop sales · [Active Customers] active customers',16,560),
    {id:'s1',type:'slicer',field:Y,style:'buttons',x:600,y:8,w:300,h:80},{id:'s2',type:'slicer',field:'Customers[Region]',style:'dropdown',x:916,y:8,w:348,h:80},
    card('c1','Total Sales',16,302,{cmp:'Sales vs PY %'}),card('c2','Units',334,302),card('c3','Avg Price',652,302),card('c4','Margin %',970,294),
    {id:'l1',type:'line',field:'Date[Month]',measures:['Total Sales','Sales PY'],title:'Sales by month against last year',tooltip:'tips:tb2',x:16,y:222,w:760,h:240},
    {id:'p1',type:'pie',field:'Sales[Category]',measure:'Total Sales',title:'Sales by category',tooltip:'tips:tb1',x:792,y:222,w:472,h:240,fmt:{legendPos:'right'}},
    {id:'k1',type:'column',field:'Customers[Region]',legend:'Sales[Category]',measures:['Total Sales'],stacked:true,sort:'value',title:'Sales by region and category',x:16,y:478,w:620,h:226},
    {id:'b3',type:'bar',field:'Customers[Segment]',measures:['Units'],title:'Units by segment',x:652,y:478,w:612,h:226}]},
   {id:'customers',name:'Customer detail',cw:1280,ch:720,fmt:{},visuals:[txt('t0','# Customer detail\nClick a customer name to open its profile.',16,500),
    {id:'s1',type:'slicer',field:Y,style:'buttons',x:540,y:8,w:300,h:80},{id:'s3',type:'slicer',field:'Products[Category]',style:'dropdown',x:856,y:8,w:408,h:80},
    {id:'t1',type:'table',cols:['Customers[CustomerName]','Customers[Region]','Customers[Segment]'],measures:['Total Sales','Units','Avg Price','Share of Sales','Margin %'],drill:'profile',tooltip:'tips:tb3',title:'Customers, largest first',x:16,y:96,w:820,h:608,fmt:{cf:'bars',cfMeasure:'Total Sales',band:true}},
    {id:'sc',type:'scatter',field:'Customers[CustomerName]',xMeasure:'Units',yMeasure:'Total Sales',sizeMeasure:'Large Orders',tooltip:'tips:tb3',title:'Units against sales by customer',x:852,y:96,w:412,h:300},
    {id:'tm',type:'treemap',field:'Customers[Segment]',measure:'Total Sales',title:'Sales by sector',x:852,y:412,w:412,h:292}]},
   {id:'manager',name:'Manager pack',cw:1280,ch:900,fmt:{},visuals:[txt('t0','# Manager pack\nMargin, targets and performance',16,500),
    {id:'s1',type:'slicer',field:'Date[Date]',style:'relative',title:'Period',x:540,y:8,w:360,h:84},
    {id:'kp',type:'kpi',measure:'Total Sales',target:'Target Sales',trend:'Date[YearMonth]',title:'Sales against target',x:16,y:100,w:400,h:170},
    {id:'g1',type:'gauge',measure:'Margin %',target:'Margin Target',title:'Margin',x:432,y:100,w:300,h:170,fmt:{gaugeMax:'0.6'}},
    {id:'mc',type:'multicard',measures:['Cost','Margin','Large Orders'],x:748,y:100,w:516,h:170},
    {id:'w1',type:'waterfall',field:'Sales[Category]',measure:'Margin',sort:'value',tooltip:'tips:tb1',title:'Margin by category',x:16,y:286,w:620,h:290},
    {id:'cb',type:'combo',field:'Date[Quarter]',measures:['Total Sales'],lineMeasures:['Margin %'],secondary:true,title:'Sales and margin % by quarter',x:16,y:592,w:620,h:290},
    {id:'mx',type:'matrix',field:'Products[ProductName]',legend:'Date[Year]',measures:['Total Sales','Margin %'],title:'Products by year',x:652,y:286,w:612,h:596,fmt:{cf:'scale',cfMeasure:'Total Sales'}}]},
   {id:'tips',name:'Tooltips',hidden:true,tooltip:true,cw:1280,ch:720,fmt:{},visuals:[
    {id:'tb1',type:'block',title:'Category detail',x:16,y:16,w:440,h:328,z:-1},{id:'tb1a',type:'card',measure:'Total Sales',cmp:'Sales vs PY %',x:28,y:56,w:200,h:96},{id:'tb1b',type:'card',measure:'Margin %',x:244,y:56,w:200,h:96},
    {id:'tb1c',type:'bar',field:'Products[ProductName]',measures:['Total Sales'],title:'By product',x:28,y:164,w:416,h:168},
    {id:'tb2',type:'block',title:'Month detail',x:472,y:16,w:440,h:328,z:-1},{id:'tb2a',type:'card',measure:'Total Sales',cmp:'Sales vs PY %',x:484,y:56,w:200,h:96},{id:'tb2b',type:'card',measure:'Active Customers',x:700,y:56,w:200,h:96},
    {id:'tb2c',type:'column',field:'Customers[Region]',measures:['Total Sales'],title:'By region',x:484,y:164,w:416,h:168},
    {id:'tb3',type:'block',title:'Customer snapshot',x:16,y:360,w:440,h:328,z:-1},{id:'tb3a',type:'card',measure:'Total Sales',x:28,y:400,w:200,h:96},{id:'tb3b',type:'card',measure:'Units',x:244,y:400,w:200,h:96},
    {id:'tb3c',type:'line',field:'Date[Month]',measures:['Total Sales'],title:'By month',x:28,y:508,w:416,h:168}]},
   {id:'profile',name:'Customer profile',hidden:true,cw:1280,ch:540,fmt:{},visuals:[txt('t0','# Customer profile',16,600),{id:'s1',type:'slicer',field:Y,style:'buttons',x:640,y:8,w:300,h:80},
    card('c1','Total Sales',16,302,{cmp:'Sales vs PY %'}),card('c2','Units',334,302),card('c3','Avg Price',652,302),card('c4','Large Orders',970,294),
    {id:'a1',type:'area',field:'Date[Month]',measures:['Total Sales','Sales PY'],title:'Sales by month against last year',x:16,y:222,w:760,h:300},
    {id:'b1',type:'bar',field:'Products[ProductName]',measures:['Total Sales'],title:'Sales by product',x:792,y:222,w:472,h:300}]}];
  S={col:'Customers[Region]',users:[['sophie','Sophie Clarke'],['tom','Tom Hughes'],['amy','Amy Chen'],['raj','Raj Mehta'],['marie','Marie Novak']].map(([id,name])=>({id,name})),
    groups:['Managers','Finance','North stores','South stores','East stores','West stores'],
    member:{sophie:new Set(['Managers']),tom:new Set(['North stores']),amy:new Set(['South stores']),raj:new Set(['Finance']),marie:new Set(['West stores','North stores'])},
    map:{'North stores':new Set(['North']),'South stores':new Set(['South']),'East stores':new Set(['East']),'West stores':new Set(['West'])},
    roles:[{id:'r1',name:'Full access',groups:new Set(['Managers']),rows:'all',fixed:new Set(),pages:new Set(['overview','customers','manager','profile','margin']),hidden:new Set()},
      {id:'r2',name:'Office',groups:new Set(['North stores','South stores','East stores','West stores']),rows:'map',fixed:new Set(),pages:new Set(['overview','customers','profile']),hidden:new Set(['Sales[Cost]'])},
      {id:'r3',name:'Finance',groups:new Set(['Finance']),rows:'all',fixed:new Set(),pages:new Set(['overview','manager','margin']),hidden:new Set(['Customers[Segment]'])}],revoked:new Set()};
  sampleWorkspaceBike();samplePrepBike();resetView();R.order={};R.filePath=null;computeCalcs();everyPage().forEach(P=>P.visuals.forEach(v=>{v.fmt=v.fmt||{};normVis(v)}));
  for(const p of['overview','customers','profile','margin'])R.slicers[p]={s1:{vals:new Set(['2026'])}}}
function sampleWorkspaceBike(){M.loadedAt=new Date().toISOString();M.reports=null;M.contents=null;ensureWorkspace();const r1=curRep();r1.id=M.cur='rep_sales';r1.name='Sales report';r1.desc='Sales, units and prices by customer, category and month.';
  const th=JSON.parse(JSON.stringify(M.theme)),pg={id:'margin',name:'Margin review',cw:1280,ch:720,fmt:{},visuals:[{id:'mt',type:'text',text:'# Margin review\nCost and margin by category · [Active Customers] active customers',x:16,y:8,w:560,h:76,fmt:{textSize:14}},
    {id:'s1',type:'slicer',field:'Date[Year]',style:'buttons',x:600,y:8,w:300,h:80},{id:'s2',type:'slicer',field:'Sales[Category]',style:'dropdown',x:916,y:8,w:348,h:80},
    {id:'m1',type:'card',measure:'Margin',x:16,y:96,w:410,h:110,pw:2},{id:'m2',type:'gauge',measure:'Margin %',target:'Margin Target',x:442,y:96,w:410,h:110,pw:2},{id:'m3',type:'card',measure:'Cost',x:868,y:96,w:396,h:110,pw:2},
    {id:'m4',type:'bar',field:'Sales[Category]',measures:['Margin'],sort:'value',title:'Margin by category',x:16,y:222,w:620,h:482},
    {id:'m5',type:'line',field:'Date[Month]',measures:['Margin %','Margin Target'],title:'Margin % by month',x:652,y:222,w:612,h:236},
    {id:'m6',type:'table',cols:['Products[ProductName]'],measures:['Total Sales','Cost','Margin','Margin %'],title:'Margin by product',x:652,y:474,w:612,h:230,fmt:{cf:'scale',cfMeasure:'Margin %',band:true}}]};
  M.reports.push({id:'rep_margin',name:'Margin review',desc:'Cost, margin and margin % against target, by category and product.',theme:th,pages:[pg]});
  M.contents={title:'Sales and margin reports',sections:[{id:'sec_sales',name:'Sales',tiles:[{id:'t_sales',report:r1.id,page:'',title:'',desc:''},{id:'t_ebike',report:r1.id,page:'customers',title:'E-bike customers this year',desc:'Customer detail for e-bikes in 2026.',filters:{s1:{vals:['2026']},s3:{vals:['E-bikes']}}},{id:'t_pp',report:r1.id,page:'manager',title:'Manager pack',desc:'KPIs, targets and the sales bridge for managers.'}]},{id:'sec_fin',name:'Finance',tiles:[{id:'t_mr',report:'rep_margin',page:'',title:'',desc:''}]}]}}
function sampleDataLaw(){let seed=11;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296},pick=a=>a[Math.floor(rnd()*a.length)];
  /* a fictional law firm: every name, place and number here is made up */
  const OFF=['Kingsmere','Hollowbridge','Eastmarsh','Westhaven'],SEC=['Financial services','Technology','Retail','Healthcare','Energy'];
  const NM=['Ashworth','Barrington','Calloway','Denholm','Ellison','Fairbairn','Garside','Hartley','Ingram','Jarvis','Kendrick','Lockwood','Marlow','Newbold','Oakley','Pemberton','Quayle','Radcliffe','Sheldon','Thornton','Underwood','Vickers','Whitmore','Yardley','Aldridge','Bramwell','Crossley','Drayton','Eastwood','Fenwick','Gilmore','Holloway','Ibbotson','Kirkby','Langley','Merriman'],SUF=['Holdings','Capital','Group','Partners','Ltd','Trust'];
  const clients=NM.map((p,i)=>({ClientID:'C'+String(i+1).padStart(3,'0'),ClientName:p+' '+SUF[i%6],Office:OFF[i<14?0:i<23?1:i<31?2:3],Sector:pick(SEC)}));
  const services=[['S01','Mergers & acquisitions','Corporate',450],['S02','Company secretarial','Corporate',220],['S03','Lending','Banking & finance',430],['S04','Restructuring','Banking & finance',470],['S05','Commercial property','Real estate',320],['S06','Employment advice','Employment',300],['S07','Litigation','Disputes',400],['S08','Wills & trusts','Private client',290]].map(([ServiceID,ServiceName,Practice,StdRate])=>({ServiceID,ServiceName,Practice,StdRate}));
  const fees=[],wt=clients.map(()=>0.4+rnd()*1.6);let id=1;
  for(let m=0;m<23;m++){const y=2025+Math.floor(m/12),mo=m%12;clients.forEach((c,ci)=>{const n=Math.floor(rnd()*4);for(let k=0;k<n;k++){const s=pick(services),day=1+Math.floor(rnd()*28);
    const hrs=Math.round((2+rnd()*26)*wt[ci]*2)/2+0.5,rate=s.StdRate*(y===2026?1.06:1)*(0.85+rnd()*0.3),fee=Math.round(hrs*rate),cost=Math.round(fee*(0.45+rnd()*0.3));
    fees.push({FeeID:id++,Date:`${y}-${String(mo+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,ClientID:c.ClientID,ServiceID:s.ServiceID,Hours:hrs,Fee:fee,Cost:cost})}})}
  const rc={Corporate:[380,405],'Banking & finance':[430,460],'Real estate':[300,320],Employment:[290,305],Disputes:[390,415],'Private client':[280,300]},ratecard=[];
  for(const y of[2025,2026])for(const[p,r]of Object.entries(rc))ratecard.push({Year:y,Practice:p,TargetRate:r[y-2025]});
  return{fees,clients,services,ratecard}}
function loadSampleLaw(){const d=sampleDataLaw();M=blankModel();M.name='Law firm sample';M.layout={};
  addTable('Fees',d.fees,{src:'Fees.csv'});addTable('Clients',d.clients,{src:'Clients.csv'});addTable('Services',d.services,{src:'Services.csv'});addTable('RateCard',d.ratecard,{src:'RateCard.csv'});
  M.rels=[{from:{table:'Fees',cols:['ClientID']},to:{table:'Clients',cols:['ClientID']}},{from:{table:'Fees',cols:['ServiceID']},to:{table:'Services',cols:['ServiceID']}},{from:{table:'Fees',cols:['Year','Practice']},to:{table:'RateCard',cols:['Year','Practice']}}].map(normRel);ensureDateTable();M.rels=M.rels.map(normRel);
  M.calcs=[{table:'Fees',name:'Rate',expr:'DIVIDE([Fee], [Hours])'},{table:'Fees',name:'Size',expr:'IF([Fee] >= 5000, "Large", "Standard")'},{table:'Fees',name:'Practice',expr:'RELATED(Services[Practice])'},{table:'Fees',name:'Year',expr:'YEAR([Date])'},{table:'Fees',name:'RateCardFee',expr:'[Hours] * RELATED(RateCard[TargetRate])'}];
  M.measures=[['Total Fees','SUM(Fees[Fee])','money'],['Hours','SUM(Fees[Hours])','num'],['Avg Rate','DIVIDE([Total Fees], [Hours])','money'],['Fees PY','CALCULATE([Total Fees], SAMEPERIODLASTYEAR(Date[Date]))','money'],['Fees vs PY %','DIVIDE([Total Fees] - [Fees PY], [Fees PY])','pct'],['Fees YTD','CALCULATE([Total Fees], DATESYTD(Date[Date]))','money'],['Active Clients','DISTINCTCOUNT(Fees[ClientID])','num'],['Cost','SUM(Fees[Cost])','money'],['Margin','[Total Fees] - [Cost]','money'],['Margin %','DIVIDE([Margin], [Total Fees])','pct'],['Margin Target','0.4','pct'],['Share of Fees','DIVIDE([Total Fees], CALCULATE([Total Fees], ALL(Clients)))','pct'],['Large Matters','CALCULATE(COUNTROWS(Fees), Fees[Size] = "Large")','num'],['Rate Card Fees','SUM(Fees[RateCardFee])','money']].map(([name,expr,fmt])=>({name,expr,fmt}));
  const Y='Date[Year]',txt=(id,t,x,w)=>({id,type:'text',text:t,x,y:8,w,h:76,fmt:{textSize:14}}),card=(id,m,x,w,extra={})=>({id,type:'card',measure:m,x,y:96,w,h:110,pw:2,...extra});
  M.pages=[
   {id:'overview',name:'Overview',cw:1280,ch:720,fmt:{},visuals:[txt('t0','# Fees overview\nFictional law firm fees · [Active Clients] active clients',16,560),
    {id:'s1',type:'slicer',field:Y,style:'buttons',x:600,y:8,w:300,h:80},{id:'s2',type:'slicer',field:'Clients[Office]',style:'dropdown',x:916,y:8,w:348,h:80},
    card('c1','Total Fees',16,302,{cmp:'Fees vs PY %'}),card('c2','Hours',334,302),card('c3','Avg Rate',652,302),card('c4','Margin %',970,294),
    {id:'l1',type:'line',field:'Date[Month]',measures:['Total Fees','Fees PY'],title:'Fees by month against last year',tooltip:'tips:tb2',x:16,y:222,w:760,h:240},
    {id:'p1',type:'pie',field:'Fees[Practice]',measure:'Total Fees',title:'Fees by practice',tooltip:'tips:tb1',x:792,y:222,w:472,h:240,fmt:{legendPos:'right'}},
    {id:'k1',type:'column',field:'Clients[Office]',legend:'Fees[Practice]',measures:['Total Fees'],stacked:true,sort:'value',title:'Fees by office and practice',x:16,y:478,w:620,h:226},
    {id:'b3',type:'bar',field:'Clients[Sector]',measures:['Hours'],title:'Hours by sector',x:652,y:478,w:612,h:226}]},
   {id:'clients',name:'Client detail',cw:1280,ch:720,fmt:{},visuals:[txt('t0','# Client detail\nClick a client name to open its profile.',16,500),
    {id:'s1',type:'slicer',field:Y,style:'buttons',x:540,y:8,w:300,h:80},{id:'s3',type:'slicer',field:'Services[Practice]',style:'dropdown',x:856,y:8,w:408,h:80},
    {id:'t1',type:'table',cols:['Clients[ClientName]','Clients[Office]','Clients[Sector]'],measures:['Total Fees','Hours','Avg Rate','Share of Fees','Margin %'],drill:'profile',tooltip:'tips:tb3',title:'Clients, largest first',x:16,y:96,w:820,h:608,fmt:{cf:'bars',cfMeasure:'Total Fees',band:true}},
    {id:'sc',type:'scatter',field:'Clients[ClientName]',xMeasure:'Hours',yMeasure:'Total Fees',sizeMeasure:'Large Matters',tooltip:'tips:tb3',title:'Hours against fees by client',x:852,y:96,w:412,h:300},
    {id:'tm',type:'treemap',field:'Clients[Sector]',measure:'Total Fees',title:'Fees by sector',x:852,y:412,w:412,h:292}]},
   {id:'partner',name:'Partner pack',cw:1280,ch:900,fmt:{},visuals:[txt('t0','# Partner pack\nMargin, rate card and performance',16,500),
    {id:'s1',type:'slicer',field:'Date[Date]',style:'relative',title:'Period',x:540,y:8,w:360,h:84},
    {id:'kp',type:'kpi',measure:'Total Fees',target:'Rate Card Fees',trend:'Date[YearMonth]',title:'Fees against rate card',x:16,y:100,w:400,h:170},
    {id:'g1',type:'gauge',measure:'Margin %',target:'Margin Target',title:'Margin',x:432,y:100,w:300,h:170,fmt:{gaugeMax:'0.6'}},
    {id:'mc',type:'multicard',measures:['Cost','Margin','Large Matters'],x:748,y:100,w:516,h:170},
    {id:'w1',type:'waterfall',field:'Fees[Practice]',measure:'Margin',sort:'value',tooltip:'tips:tb1',title:'Margin by practice',x:16,y:286,w:620,h:290},
    {id:'cb',type:'combo',field:'Date[Quarter]',measures:['Total Fees'],lineMeasures:['Margin %'],secondary:true,title:'Fees and margin % by quarter',x:16,y:592,w:620,h:290},
    {id:'mx',type:'matrix',field:'Services[ServiceName]',legend:'Date[Year]',measures:['Total Fees','Margin %'],title:'Services by year',x:652,y:286,w:612,h:596,fmt:{cf:'scale',cfMeasure:'Total Fees'}}]},
   {id:'tips',name:'Tooltips',hidden:true,tooltip:true,cw:1280,ch:720,fmt:{},visuals:[
    {id:'tb1',type:'block',title:'Practice detail',x:16,y:16,w:440,h:328,z:-1},{id:'tb1a',type:'card',measure:'Total Fees',cmp:'Fees vs PY %',x:28,y:56,w:200,h:96},{id:'tb1b',type:'card',measure:'Margin %',x:244,y:56,w:200,h:96},
    {id:'tb1c',type:'bar',field:'Services[ServiceName]',measures:['Total Fees'],title:'By service',x:28,y:164,w:416,h:168},
    {id:'tb2',type:'block',title:'Month detail',x:472,y:16,w:440,h:328,z:-1},{id:'tb2a',type:'card',measure:'Total Fees',cmp:'Fees vs PY %',x:484,y:56,w:200,h:96},{id:'tb2b',type:'card',measure:'Active Clients',x:700,y:56,w:200,h:96},
    {id:'tb2c',type:'column',field:'Clients[Office]',measures:['Total Fees'],title:'By office',x:484,y:164,w:416,h:168},
    {id:'tb3',type:'block',title:'Client snapshot',x:16,y:360,w:440,h:328,z:-1},{id:'tb3a',type:'card',measure:'Total Fees',x:28,y:400,w:200,h:96},{id:'tb3b',type:'card',measure:'Hours',x:244,y:400,w:200,h:96},
    {id:'tb3c',type:'line',field:'Date[Month]',measures:['Total Fees'],title:'By month',x:28,y:508,w:416,h:168}]},
   {id:'profile',name:'Client profile',hidden:true,cw:1280,ch:540,fmt:{},visuals:[txt('t0','# Client profile',16,600),{id:'s1',type:'slicer',field:Y,style:'buttons',x:640,y:8,w:300,h:80},
    card('c1','Total Fees',16,302,{cmp:'Fees vs PY %'}),card('c2','Hours',334,302),card('c3','Avg Rate',652,302),card('c4','Large Matters',970,294),
    {id:'a1',type:'area',field:'Date[Month]',measures:['Total Fees','Fees PY'],title:'Fees by month against last year',x:16,y:222,w:760,h:300},
    {id:'b1',type:'bar',field:'Services[ServiceName]',measures:['Total Fees'],title:'Fees by service',x:792,y:222,w:472,h:300}]}];
  S={col:'Clients[Office]',users:[['sophie','Sophie Clarke'],['tom','Tom Hughes'],['amy','Amy Walsh'],['raj','Raj Mehta'],['marie','Marie Collins']].map(([id,name])=>({id,name})),
    groups:['Partners','Finance','Kingsmere office','Hollowbridge office','Eastmarsh office','Westhaven office'],
    member:{sophie:new Set(['Partners']),tom:new Set(['Kingsmere office']),amy:new Set(['Hollowbridge office']),raj:new Set(['Finance']),marie:new Set(['Westhaven office','Kingsmere office'])},
    map:{'Kingsmere office':new Set(['Kingsmere']),'Hollowbridge office':new Set(['Hollowbridge']),'Eastmarsh office':new Set(['Eastmarsh']),'Westhaven office':new Set(['Westhaven'])},
    roles:[{id:'r1',name:'Full access',groups:new Set(['Partners']),rows:'all',fixed:new Set(),pages:new Set(['overview','clients','partner','profile','margin']),hidden:new Set()},
      {id:'r2',name:'Office',groups:new Set(['Kingsmere office','Hollowbridge office','Eastmarsh office','Westhaven office']),rows:'map',fixed:new Set(),pages:new Set(['overview','clients','profile']),hidden:new Set(['Fees[Cost]'])},
      {id:'r3',name:'Finance',groups:new Set(['Finance']),rows:'all',fixed:new Set(),pages:new Set(['overview','partner','margin']),hidden:new Set(['Clients[Sector]'])}],revoked:new Set()};
  sampleWorkspaceLaw();samplePrepLaw();resetView();R.order={};R.filePath=null;computeCalcs();everyPage().forEach(P=>P.visuals.forEach(v=>{v.fmt=v.fmt||{};normVis(v)}));
  for(const p of['overview','clients','profile','margin'])R.slicers[p]={s1:{vals:new Set(['2026'])}}}
function sampleWorkspaceLaw(){M.loadedAt=new Date().toISOString();M.reports=null;M.contents=null;ensureWorkspace();const r1=curRep();r1.id=M.cur='rep_fees';r1.name='Fees report';r1.desc='Fees, hours and rates by client, practice and month.';
  const th=JSON.parse(JSON.stringify(M.theme)),pg={id:'margin',name:'Margin review',cw:1280,ch:720,fmt:{},visuals:[{id:'mt',type:'text',text:'# Margin review\nCost and margin by practice · [Active Clients] active clients',x:16,y:8,w:560,h:76,fmt:{textSize:14}},
    {id:'s1',type:'slicer',field:'Date[Year]',style:'buttons',x:600,y:8,w:300,h:80},{id:'s2',type:'slicer',field:'Fees[Practice]',style:'dropdown',x:916,y:8,w:348,h:80},
    {id:'m1',type:'card',measure:'Margin',x:16,y:96,w:410,h:110,pw:2},{id:'m2',type:'gauge',measure:'Margin %',target:'Margin Target',x:442,y:96,w:410,h:110,pw:2},{id:'m3',type:'card',measure:'Cost',x:868,y:96,w:396,h:110,pw:2},
    {id:'m4',type:'bar',field:'Fees[Practice]',measures:['Margin'],sort:'value',title:'Margin by practice',x:16,y:222,w:620,h:482},
    {id:'m5',type:'line',field:'Date[Month]',measures:['Margin %','Margin Target'],title:'Margin % by month',x:652,y:222,w:612,h:236},
    {id:'m6',type:'table',cols:['Services[ServiceName]'],measures:['Total Fees','Cost','Margin','Margin %'],title:'Margin by service',x:652,y:474,w:612,h:230,fmt:{cf:'scale',cfMeasure:'Margin %',band:true}}]};
  M.reports.push({id:'rep_margin',name:'Margin review',desc:'Cost, margin and margin % against target, by practice and service.',theme:th,pages:[pg]});
  M.contents={title:'Fees and margin reports',sections:[{id:'sec_fees',name:'Fees',tiles:[{id:'t_fees',report:r1.id,page:'',title:'',desc:''},{id:'t_corp',report:r1.id,page:'clients',title:'Corporate clients this year',desc:'Client detail for the Corporate practice in 2026.',filters:{s1:{vals:['2026']},s3:{vals:['Corporate']}}},{id:'t_pp',report:r1.id,page:'partner',title:'Partner pack',desc:'KPIs, rate card and the fee bridge for partners.'}]},{id:'sec_fin',name:'Finance',tiles:[{id:'t_mr',report:'rep_margin',page:'',title:'',desc:''}]}]}}
function loadSample(kind){(kind==='bike'?loadSampleBike:loadSampleLaw)()}
function normVis(v){const ms=M.measures.map(m=>m.name),m0=ms[0]||'',cols=allCols(),c0=cols.find(c=>!/(ID|Id|_id|Key)\]$/.test(c)&&!/^Date\[/.test(c))||cols[0]||'',date=cols.includes('Date[Month]')?'Date[Month]':c0;
  if(['card','gauge','kpi','pie','treemap','funnel','waterfall'].includes(v.type)&&!v.measure)v.measure=(v.measures||[])[0]||m0;
  if(['bar','column','line','area','combo','multicard','matrix','table'].includes(v.type)&&!(v.measures||[]).length)v.measures=[v.measure||m0].filter(Boolean);
  if(['bar','column','pie','treemap','funnel','matrix','slicer','scatter'].includes(v.type)&&!v.field)v.field=(v.cols||[])[0]||c0;
  if(['line','area','combo','waterfall'].includes(v.type)&&!v.field)v.field=date;
  if(v.type==='table'&&!(v.cols||[]).length)v.cols=[v.field||c0].filter(Boolean);
  if(v.type==='scatter'){v.xMeasure=v.xMeasure||ms[0]||'';v.yMeasure=v.yMeasure||ms[1]||ms[0]||''}
  if(v.type==='kpi'&&v.trend===undefined)v.trend=cols.includes('Date[YearMonth]')?'Date[YearMonth]':'';
  if(v.type==='combo'&&!v.lineMeasures)v.lineMeasures=[];if(v.type==='slicer'&&v.style==='chips')v.style='buttons';v.fmt=v.fmt||{}}

/* ================= report ================= */
function navPages(){const ps=M.pages.filter(p=>(!p.hidden||(A.author&&R.edit))&&(A.pages==null||A.pages.has(p.id))),o=R.order[viewer];
  if(o)ps.sort((a,b)=>{const i=o.indexOf(a.id),j=o.indexOf(b.id);return(i<0?99:i)-(j<0?99:j)});return ps}
function pageCtx(P,except){let ctx=baseCtx();for(const v of P.visuals)if(v.type==='slicer'){const q=slFilter(P,v);if(q)ctx=[...ctx,q]}
  if(P.hidden&&R.drill&&R.page===P.id){const f=fld(R.drill.field);if(f)ctx=[...ctx,flt(f,[R.drill.value])]}
  const s=R.sel[P.id];if(s&&s.vis!==except){const f=fld(s.field);if(f)ctx=[...ctx,flt(f,[s.value])]}return ctx}
const anyFilters=()=>Object.values(R.slicers).some(o=>Object.values(o).some(slActive))||Object.values(R.sel).some(Boolean);
function currentPage(){if(A.none)return null;const nav=navPages();let P=page(R.page);
  if(!P||(A.pages&&!A.pages.has(P.id))||(P.hidden&&!R.drill&&!(A.author&&R.edit))){P=nav.find(p=>!p.hidden)||nav[0]||null;R.page=P?P.id:null;R.drill=null}return P}
function renderReport(){if(A.none)return`<div class="doc"><div class="banner">${S.revoked.has(viewer)?'Access revoked. Keys are no longer renewed, so the cached copy on this device can’t be opened.':'This user isn’t in any role, so they see nothing. Assign one of their groups to a role in Security.'}</div></div>`;
  const P=currentPage();if(!P)return'<div class="doc"><div class="banner">No pages are visible to this user’s roles.</div></div>';
  let h='';if(!A.author&&!R.pub)h+=`<div class="viewbar">Viewing as <b>${esc(S.users.find(u=>u.id===viewer)?.name)}</b> · roles: ${esc(A.roles.join(', '))} · rows: ${A.rows?esc([...A.rows].join(', ')||'none'):'all'}${A.hidden.size?' · hidden: '+esc([...A.hidden].join(', ')):''}</div>`;
  if(P.hidden&&R.drill)h+=`<div class="viewbar"><button class="link" data-a="back">← Back to ${esc(page(R.drill.from)?.name||'report')}</button> · ${esc(P.name)}: <b>${esc(R.drill.value)}</b></div>`;
  const sel=R.sel[P.id];if(sel&&R.mode==='web')h+=`<div class="viewbar">Cross-filtered by ${esc(fld(sel.field)?.col)} = <b>${esc(sel.value)}</b> <button class="link" data-a="clearsel">Clear</button></div>`;
  if(R.navEdit&&!R.edit){const nav=navPages();h+=`<div class="doc" style="margin-bottom:12px"><b>Your page order</b> <span class="note">Only pages your roles allow are listed. This order is yours alone and survives republishing.</span>${nav.map((p,i)=>`<div class="row" style="margin-top:6px"><span class="sp">${esc(p.name)}</span><button class="btn sm" data-a="mv" data-id="${p.id}" data-d="-1" ${i?'':'disabled'} aria-label="Move up">↑</button><button class="btn sm" data-a="mv" data-id="${p.id}" data-d="1" ${i<nav.length-1?'':'disabled'} aria-label="Move down">↓</button></div>`).join('')}</div>`}
  if(R.mode==='print')return h+renderPrint(P,navPages());
  const narrow=$('#work')&&$('#work').clientWidth<PHONE_W&&$('#work').clientWidth>0;
  if(R.phone&&!R.edit)return h+`<div class="phoneframe">${renderFlow(P)}</div>`;
  return h+(narrow&&!R.edit?renderFlow(P):renderCanvas(P))+(R.dd?ddPanelHTML(P):'')+(R.vmenu?vmenuHTML(P):'')}
function renderPane(){if(R.view==='contents')return contentsPane();if(R.view==='data')return dataPane();if(R.view!=='report'||!R.edit||R.mode!=='web'||!R.showPane)return'';const P=page(R.page);if(!P)return'';const v=selVis();
  if(!v)return`<div class="pane-h"><b>Page and theme</b><span class="note">Select a visual to edit it, or add one from Insert.</span></div>${panePage(P)}`;
  const tab=R.ptab==='format'?'format':'build';
  return`<div class="pane-h"><b>${esc((VTYPES.find(t=>t[0]===v.type)||['',''])[1])}</b><button class="x" data-a="vedone" aria-label="Close">×</button></div>
   <div class="gallery" title="Change visual type">${VTYPES.map(([t,l])=>`<button class="gi" data-a="gal" data-t="${t}" aria-pressed="${v.type===t}" title="${l}" aria-label="${l}">${icon(t)}</button>`).join('')}</div>
   <div class="ptabs"><button data-a="ptab" data-v="build" aria-pressed="${tab==='build'}">Build</button><button data-a="ptab" data-v="format" aria-pressed="${tab==='format'}">Format</button></div>
   <div class="pbody">${tab==='build'?paneBuild(v):paneFormat(v)}</div>`}
function paneBuild(v){const ms=M.measures.map(m=>m.name);
  const fsel=(k,label,blank)=>`<label>${label}<select data-a="ve" data-k="${k}">${blank?`<option value="">${blank}</option>`:''}${Object.values(M.tables).map(T=>`<optgroup label="${esc(T.name)}">${T.cols.map(c=>{const id=T.name+'['+c.name+']';return`<option value="${esc(id)}"${v[k]===id?' selected':''}>${esc(c.name)}</option>`}).join('')}</optgroup>`).join('')}</select></label>`;
  const msel=(k,label,blank)=>`<label>${label}<select data-a="ve" data-k="${k}">${blank?`<option value="">${blank}</option>`:''}${ms.map(m=>`<option${v[k]===m?' selected':''}>${esc(m)}</option>`).join('')}</select></label>`;
  const chip=(k,val,label)=>{const a=v[k]||[],i=a.indexOf(val);return`<button class="chip sm" data-a="vechip" data-k="${k}" data-v="${esc(val)}" aria-pressed="${i>=0}">${esc(label)}${i>=0&&a.length>1?' · '+(i+1):''}</button>`};
  const chips=(k,label,list)=>`<div class="full"><div class="lbl">${label}</div><div class="grp">${list.map(x=>chip(k,x,x)).join('')||'<span class="note">Create measures on the Model view first.</span>'}</div></div>`;
  const tg=(k,label,def=false)=>`<label class="tgl full"><input type="checkbox" data-a="vb" data-k="${k}" ${(v[k]??def)?'checked':''}><span>${label}</span></label>`;
  const sortSel=`<label>Sort<select data-a="ve" data-k="sort">${[['','Automatic'],['value','Largest first'],['asc','Smallest first'],['name','By name / date']].map(([k,l])=>`<option value="${k}"${(v.sort||'')===k?' selected':''}>${l}</option>`).join('')}</select></label>`;
  const topN=`<label>Top N (0 = all)<input type="number" min="0" data-a="ve" data-k="top" value="${+v.top||0}"></label>`;let h='';
  switch(v.type){
    case'card':h=msel('measure','Value')+msel('cmp','Comparison (shows ▲ / ▼)','None');break;
    case'multicard':h=chips('measures','Values',ms);break;
    case'kpi':h=msel('measure','Value')+msel('target','Target','None')+fsel('trend','Trend axis','None')+tg('lowerBetter','Lower is better');break;
    case'gauge':h=msel('measure','Value')+msel('maxMeasure','Maximum','Automatic')+msel('target','Target','None');break;
    case'bar':case'column':h=fsel('field','Axis')+fsel('legend','Legend (split into series)','None')+chips('measures','Values',ms)+tg('stacked','Stacked')+sortSel+topN;break;
    case'line':case'area':h=fsel('field','Axis')+fsel('legend','Legend (split into series)','None')+chips('measures','Values',ms)+(v.type==='area'?tg('stacked','Stacked'):'')+sortSel+topN;break;
    case'combo':h=fsel('field','Axis')+chips('measures','Column values',ms)+chips('lineMeasures','Line values',ms)+tg('stacked','Stack the columns')+tg('secondary','Lines on a second axis')+sortSel+topN;break;
    case'waterfall':case'pie':case'treemap':case'funnel':h=fsel('field','Category')+msel('measure','Value')+sortSel+topN;break;
    case'scatter':h=fsel('field','Details (one point each)')+msel('xMeasure','X axis')+msel('yMeasure','Y axis')+msel('sizeMeasure','Bubble size','None');break;
    case'table':h=`<div class="full"><div class="lbl">Columns (from one table; click in order)</div>${Object.values(M.tables).map(T=>`<div class="tb">${esc(T.name)}</div><div class="grp">${T.cols.map(c=>chip('cols',T.name+'['+c.name+']',c.name)).join('')}</div>`).join('')}</div>`+chips('measures','Values',ms)
      +`<label>Drill-through page<select data-a="ve" data-k="drill"><option value="">None</option>${M.pages.filter(p=>p.hidden).map(p=>`<option value="${p.id}"${v.drill===p.id?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`+`<label>Sort<select data-a="ve" data-k="sort"><option value="">Largest first</option><option value="name"${v.sort==='name'?' selected':''}>By first column</option></select></label>`+topN;break;
    case'matrix':h=fsel('field','Rows')+fsel('legend','Columns','None')+chips('measures','Values',ms)+`<label>Sort rows<select data-a="ve" data-k="sort"><option value="">By name</option><option value="value"${v.sort==='value'?' selected':''}>Largest first</option></select></label>`+topN;break;
    case'slicer':h=fsel('field','Field')+`<label>Style<select data-a="ve" data-k="style">${SLSTYLES.map(([k,l])=>`<option value="${k}"${(v.style||'auto')===k?' selected':''}>${l}</option>`).join('')}</select></label>`+(slStyle(v)==='relative'?`<label>Relative to<select data-a="ve" data-k="anchor"><option value="">Latest date in the data</option><option value="today"${v.anchor==='today'?' selected':''}>Today</option></select></label>`:'')
      +tg('single','Single select')+tg('showAll','Show “All” option',true)+tg('search','Always show search')+tg('sync','Sync across pages (same field)');break;
    case'text':h=`<label class="full">Text<textarea id="vtext_${esc(v.id)}" data-a="vtext" rows="7">${esc(v.text||'')}</textarea></label><p class="note full"># Heading, ## Subheading, **bold**, and [Measure name] for a live value.</p>`;break;
    case'image':h=`<div class="full row"><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">Choose image…<input type="file" accept="image/*" data-a="vimg" hidden></label>${v.src?`<button class="btn sm" data-a="vimgclr">Remove image</button>`:''}</div>`;break;
    case'shape':h=note('Choose the shape, fill and outline on the Format tab.');break}
  if(v.type==='block')h=`<label class="full">Block name<input type="text" data-a="ve" data-k="title" value="${esc(v.title||'')}"></label><p class="note full">Visuals placed inside this frame make up the tooltip. Moving the frame moves them too. Pick it from any visual: Build → Tooltip.</p>`;
  else if(!['slicer','shape'].includes(v.type)){const tb=tooltipBlocks();h+=`<label class="full">Tooltip<select data-a="ve" data-k="tooltip"><option value="">Default (values)</option><option value="none"${v.tooltip==='none'?' selected':''}>None</option>${tb.map(b=>`<option value="${esc(b.key)}"${v.tooltip===b.key?' selected':''}>${esc((M.pages.filter(p=>p.tooltip).length>1?b.P.name+' › ':'')+(b.B.title||'Block'))}</option>`).join('')}</select></label>${tb.length?'':'<p class="note full">Add tooltip blocks from Insert → Tooltip block.</p>'}`}
  return`<div class="fgrid">${h}</div><div class="row" style="margin-top:14px"><button class="btn sm" data-a="vdup">Duplicate</button><button class="btn sm" data-a="vcopy">Copy</button><button class="btn sm" data-a="vpaste" ${R.clip?'':'disabled'}>Paste</button><span class="sp"></span><button class="btn sm warn" data-a="vdel">Delete</button></div>`}

/* ================= print ================= */
function slParams(P){const bits=P.visuals.filter(v=>v.type==='slicer'&&fld(v.field)).map(v=>esc(v.title||fld(v.field).col)+': '+esc(slSummary(P,v)));if(P.hidden&&R.drill)bits.push(esc(fld(R.drill.field)?.col)+': '+esc(R.drill.value));if(A.rows)bits.push('Rows limited to '+esc([...A.rows].join(', ')));return bits.join(' · ')||'No filters'}
function renderPrint(cur,nav){const[pw,ph]=R.paper==='A4'?[794,1123]:[816,1056],[W,H]=R.orient==='portrait'?[pw,ph]:[ph,pw],cw=W-80,avail=H-80-64-32-12,GAP=12;
  $('#pagesize').textContent=`@page{size:${R.paper==='A4'?'A4':'letter'} ${R.orient};margin:0}`;
  const pages=R.printScope==='all'&&!cur.hidden?nav.filter(p=>!p.hidden):[cur],sheets=[];let s,used=0;
  const sheet=(P,c)=>{s={P,c,html:''};sheets.push(s);used=0},place=(hh,html,P)=>{if(used>0&&used+hh>avail)sheet(P,true);s.html+=html;used+=hh+GAP};
  const pv=R.printVis&&cur.visuals.find(x=>x.id===R.printVis);if(pv){sheet(cur,false);const k=Math.min(cw/pv.w,avail/pv.h,2.4);s.html=`<div class="pcanvas" style="width:${Math.round(pv.w*k)}px;height:${Math.round(pv.h*k)}px"><div class="canvas" style="width:${pv.w}px;height:${pv.h}px;transform:scale(${k});${canvasVars(cur)}">${visSection(pv,cur,'block',true,pv.h)}</div></div>`}
  for(const P of pv?[]:pages){migrateLayout(P);sheet(P,false);
    if(R.printLayout==='canvas'){const k=Math.min(cw/P.cw,avail/P.ch);s.html=`<div class="pcanvas" style="width:${(P.cw*k).toFixed(0)}px;height:${(P.ch*k).toFixed(0)}px"><div class="canvas" style="width:${P.cw}px;height:${P.ch}px;transform:scale(${k});${canvasVars(P)}">${[...P.visuals].sort(byZ).map(v=>visSection(v,P,'canvas',true)).join('')}</div></div>`;continue}
    const vs=[...P.visuals].filter(v=>!['slicer','shape'].includes(v.type)).sort((a,b)=>a.y-b.y||a.x-b.x),CARDS=['card','multicard','kpi','gauge'];
    for(let i=0;i<vs.length;i++){const v=vs[i];
      if(CARDS.includes(v.type)){const grp=[];while(i<vs.length&&CARDS.includes(vs[i].type)&&grp.length<4)grp.push(vs[i++]);i--;const hh=Math.max(...grp.map(g=>g.type==='gauge'?180:g.type==='kpi'?150:g.type==='multicard'?130:100));place(hh,`<div class="prow">${grp.map(g=>visSection(g,P,'block',true,hh)).join('')}</div>`,P)}
      else if(v.type==='table'||v.type==='matrix'){const ctx=pageCtx(P,v.id),d=v.type==='table'?tableData(v,ctx):matrixData(v,ctx),title=F(v,'titleShow')?30:0;
        if(d.err){place(70,visSection(v,P,'block',true,70),P);continue}const hdr=v.type==='matrix'&&d.cf&&d.ms.length>1?52:26;let a=0,first=true;const total=d.rows.length;
        while(a<total||first){let room=avail-used-hdr-title-30;if(room<26*3&&used>0){sheet(P,true);room=avail-hdr-title-30}
          const n=Math.max(1,Math.floor(room/26)),b=Math.min(total,a+n),inner=v.type==='table'?tableHTML(v,d,a,b,{print:true}):matrixHTML(v,P,d,a,b,{print:true});
          s.html+=`<section class="vis t-${v.type}" style="${visStyle(v)}height:auto">${first?titleHTML(v):F(v,'titleShow')?`<h3 class="vt" style="font-size:13px">${esc(vtitle(v))} <span class="cont">continued</span></h3>`:''}${inner}</section>`;used+=title+hdr+(b-a)*26+(b>=total?26:0)+GAP+30;a=b;first=false;if(a<total)sheet(P,true)}}
      else{const hh=v.type==='text'?clamp(v.h,40,220):v.type==='image'?clamp(v.h,80,420):clamp(Math.round(v.h*.9),220,340);place(hh,visSection(v,P,'block',true,hh),P)}}}
  const who=A.author?'Author':S.users.find(u=>u.id===viewer)?.name,today=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),k=sheets.length,slic=cur.visuals.filter(v=>v.type==='slicer');
  const seg=(a,list,curv)=>`<div class="seg" role="group">${list.map(([k2,l])=>`<button data-a="${a}" data-v="${k2}" aria-pressed="${curv===k2}">${l}</button>`).join('')}</div>`;
  let h=`<div class="doc printbar"><div class="row"><b class="sp">Print layout</b>${seg('playout',[['flow','Paginated'],['canvas','As on screen']],R.printLayout)}${seg('paper',[['A4','A4'],['Letter','Letter']],R.paper)}${seg('orient',[['portrait','Portrait'],['landscape','Landscape']],R.orient)}
    ${cur.hidden?'':seg('scope',[['all','All pages'],['one','This page']],R.printScope)}<button class="btn" data-a="cmd" data-c="print">Print…</button>${NATIVE?`<button class="btn pri" data-a="cmd" data-c="pdf">Export PDF</button>`:''}</div>
    <p class="note" style="margin:8px 0 0">${k} sheet${k>1?'s':''}. ${R.printLayout==='flow'?'Paginated: tables flow onto new sheets with headings repeated.':'As on screen: each page scaled to fit one sheet.'} Slicer choices print in each header.${NATIVE?'':' In the print dialog choose “Save as PDF”, margins “None” and tick “Background graphics”.'}</p>
    ${slic.length?`<div class="row" style="margin-top:8px;align-items:stretch">${slic.map(v=>`<section class="vis pslc" style="${visStyle(v)}">${slicerHTML(v,cur)}</section>`).join('')}</div>`:''}</div>`;
  return h+`<div class="sheets" id="sheets" data-w="${W}" data-h="${H}">${sheets.map((x,i)=>`<div class="sw"><div class="sheet" style="width:${W}px;height:${H}px"><div class="sh"><div><b>${esc(x.P.name)}${x.c?' <span class="cont">continued</span>':''}</b><small>${slParams(x.P)}</small></div><small style="text-align:right">${esc(M.name)}<br>${R.paper} ${R.orient}</small></div><div class="sb" style="${canvasVars({fmt:{}})}background:none">${x.html}</div><div class="sf"><span>Prepared for ${esc(who)} · ${today}</span><span>Page ${i+1} of ${k}</span></div></div></div>`).join('')}</div>`}
function scaleSheets(){const box=$('#sheets');if(!box)return;const W=+box.dataset.w,H=+box.dataset.h,k=Math.min(1,(box.clientWidth||W)/W);box.querySelectorAll('.sw').forEach(sw=>{sw.style.height=H*k+'px';sw.style.width=W*k+'px';sw.firstChild.style.transform=`scale(${k})`})}

/* ================= model view ================= */
function renderModel(){const ts=Object.values(M.tables),sug=suggestRels();
  let h=`<div class="doc"><div class="row"><h2 class="sp" style="margin:0">Model</h2><button class="btn" data-a="cmd" data-c="import">Import CSV…</button><button class="btn" data-a="cmd" data-c="newjoin" ${ts.length>1?'':'disabled'}>New join</button><button class="btn" data-a="cmd" data-c="autoarr" ${ts.length?'':'disabled'}>Auto arrange</button></div>
   <p class="lead">Drag a table by its header to move it. Drag a column onto a column in another table to join them; add more column pairs to join on a combined key (for example Day + Week). Click a line to edit a join.</p>
   <div class="drop">Drop CSV files anywhere in the window, or <button class="link" data-a="cmd" data-c="import">choose files</button>. Importing a file with the same name as a table refreshes that table. <span class="note">${esc(impMsg)}</span></div>
   ${ts.length?renderDiagram():'<div class="banner">No data yet. Import CSV files, or load the sample project from File.</div>'}${relEditor()}
   ${sug.length?`<div class="panel"><div class="row"><b class="sp">Suggested joins</b><button class="btn sm pri" data-a="addallsug">Add all</button></div>${sug.map((r,i)=>`<div class="row" style="padding:4px 0"><span class="sp mono">${esc(relTitle(r))}</span><button class="btn sm" data-a="addsug" data-i="${i}">Add</button></div>`).join('')}</div>`:''}
   <details class="panel" ${M.rels.length?'':'open'}><summary><b>Joins (${M.rels.length})</b></summary>${M.rels.map(r=>`<div class="row" style="padding:5px 0;border-bottom:1px solid var(--line)"><span class="sp mono">${esc(relTitle(r))}</span>${r.from.cols.length>1?'<span class="badge">combined key</span>':''}<button class="btn sm" data-a="relsel" data-id="${esc(r.id)}">Edit</button></div>`).join('')||'<p class="note">None yet.</p>'}</details>
   <h2>Tables and column types</h2><div class="cards">${ts.map(T=>`<div class="tcard"><div class="row">${renaming===T.name?`<input type="text" id="renameT" value="${esc(T.name)}" style="width:10em"><button class="btn sm pri" data-a="ren2" data-t="${esc(T.name)}">OK</button>`:`<h3 class="sp">${esc(T.name)}</h3>`}<span class="badge">${T.rows.length.toLocaleString('en-GB')} rows</span></div><div class="note">${T.auto?'Automatic date table':esc(T.src||'')}</div>
    <ul>${T.cols.map(c=>`<li><span>${esc(c.name)}${c.calc?' <span class="badge">calc</span>':''}</span>${c.calc||T.auto?`<span class="badge">${c.type}</span>`:`<select data-a="ctype" data-t="${esc(T.name)}" data-c="${esc(c.name)}" aria-label="Type of ${esc(c.name)}">${['text','number','date'].map(x=>`<option${x===c.type?' selected':''}>${x}</option>`).join('')}</select>`}</li>`).join('')}</ul>
    <div class="row"><button class="btn sm" data-a="prev" data-t="${esc(T.name)}">Preview</button>${T.auto?'':`<button class="btn sm" data-a="ren" data-t="${esc(T.name)}">Rename</button>${delAsk===T.name?`<button class="btn sm warn" data-a="deltab2" data-t="${esc(T.name)}">Confirm delete</button>`:`<button class="btn sm" data-a="deltab" data-t="${esc(T.name)}">Delete</button>`}`}</div></div>`).join('')}</div>`;
  if(preview&&M.tables[preview]){const T=M.tables[preview];h+=`<div class="panel" style="margin-top:12px"><div class="row"><b class="sp">${esc(T.name)}: first 25 of ${T.rows.length.toLocaleString('en-GB')} rows</b><button class="btn sm" data-a="prev" data-t="">Close</button></div><div class="tscroll"><table class="gt"><thead><tr>${T.cols.map(c=>`<th>${esc(c.name)}</th>`).join('')}</tr></thead><tbody>${T.rows.slice(0,25).map(r=>`<tr>${T.cols.map(c=>`<td class="${c.type==='number'?'n':''}">${typeof r[c.name]==='number'?fmt(r[c.name],'dec','long'):esc(r[c.name])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`}
  h+=`<h2 id="measures">Measures</h2><p class="lead">Measures are worked out when a visual draws, inside its filters (slicers, cross-filters, row security).</p>${ed&&ed.kind==='m'?editor():`<button class="btn pri" data-a="cmd" data-c="newm">New measure</button>`}
  <div class="scroll" style="margin-top:10px"><table class="gt"><thead><tr><th>Measure</th><th>Formula</th><th class="n">All data</th><th></th></tr></thead><tbody>${M.measures.map((m,i)=>{const r=mv(m.name,baseCtx());return`<tr><td><b>${esc(m.name)}</b></td><td><code>${esc(m.expr)}</code></td><td class="n">${r.err?`<span class="err" title="${esc(r.err)}">${r.err==='noaccess'?'no access':'error'}</span>`:fmt(r.v,m.fmt,undefined,{dec:m.dec})}</td><td><button class="btn sm" data-a="editm" data-i="${i}">Edit</button></td></tr>`}).join('')||'<tr><td colspan="4" class="note">No measures yet. Try SUM(Table[Column]).</td></tr>'}</tbody></table></div>
  <h2 id="calcs">Calculated columns</h2><p class="lead">Worked out row by row when data loads, so they work in slicers, axes, joins and tables. Use [Column] for the same table and RELATED(Table[Column]) to reach the one side of a join.</p>${ed&&ed.kind==='c'?editor():`<button class="btn" data-a="cmd" data-c="newc" ${ts.length?'':'disabled'}>New calculated column</button>`}
  <div class="scroll" style="margin-top:10px"><table class="gt"><thead><tr><th>Column</th><th>Formula</th><th></th></tr></thead><tbody>${M.calcs.map((c,i)=>`<tr><td><b>${esc(c.table)}[${esc(c.name)}]</b>${c.err?`<div class="err">${esc(c.err)}</div>`:''}</td><td><code>${esc(c.expr)}</code></td><td><button class="btn sm" data-a="editc" data-i="${i}">Edit</button></td></tr>`).join('')||'<tr><td colspan="3" class="note">None yet.</td></tr>'}</tbody></table></div></div>`;
  return h}
function editor(){const m=ed.kind==='m',FN=m?['SUM(','AVERAGE(','MIN(','MAX(','COUNT(','DISTINCTCOUNT(','COUNTROWS(','DIVIDE(','CALCULATE(','ALL(','DATESYTD(Date[Date])','SAMEPERIODLASTYEAR(Date[Date])','IF(']:['IF(','DIVIDE(','RELATED(','ROUND(','YEAR(','MONTH(','LEFT(','UPPER(','ISBLANK('];
  const tbl=m?null:M.tables[ed.table],cols=m?allCols():tbl?tbl.cols.filter(c=>c.name!==ed.name).map(c=>'['+c.name+']'):[];
  return`<div class="panel" id="edpanel"><div class="form"><label>Name<input type="text" id="edName" value="${esc(ed.name)}"></label>${m?`<label>Format<select id="edFmt">${[['money','Currency'],['num','Whole number'],['dec','Decimal'],['pct','Percentage']].map(([f,l])=>`<option value="${f}"${f===ed.fmt?' selected':''}>${l}</option>`).join('')}</select></label><label>Decimal places<select id="edDec">${[['','Auto'],['0','0'],['1','1'],['2','2'],['3','3']].map(([k,l])=>`<option value="${k}"${String(ed.dec??'')===k?' selected':''}>${l}</option>`).join('')}</select></label>`:`<label>Table<select id="edTable">${Object.keys(M.tables).map(t=>`<option${t===ed.table?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`}</div>
  <label class="note" for="fx" style="display:block;margin-top:10px">Formula</label><textarea id="fx" spellcheck="false" autocapitalize="off">${esc(ed.expr)}</textarea>
  <div class="ins" aria-label="Insert function">${FN.map(x=>`<button class="chip sm" data-a="ins" data-v="${esc(x)}">${esc(x)}</button>`).join('')}${m?M.measures.map(x=>`<button class="chip sm" data-a="ins" data-v="[${esc(x.name)}]">[${esc(x.name)}]</button>`).join(''):''}</div>
  <div class="ins" aria-label="Insert column">${cols.map(x=>`<button class="chip sm" data-a="ins" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  <div id="edRes">${edPreview()}</div><div class="row" style="margin-top:10px"><button class="btn pri" data-a="edsave">Save</button><button class="btn" data-a="edcancel">Cancel</button>${ed.i!=null?`<button class="btn warn" data-a="eddel">Delete</button>`:''}</div></div>`}
function edPreview(){try{const ast=parse(ed.expr);memo=new Map();
    if(ed.kind==='m'){const v=ev(ast,{ctx:baseCtx(),depth:1});return`<div class="ok">Result over all data: <b>${fmt(v,ed.fmt,undefined,{dec:ed.dec})}</b></div>`}
    const T=M.tables[ed.table];if(!T)return'';relIdx=new Map();const vals=T.rows.slice(0,6).map(r=>ev(ast,{row:r,table:T.name}));return`<div class="ok">First rows: ${vals.map(v=>`<b>${typeof v==='number'?fmt(v,'dec','long'):esc(v??'blank')}</b>`).join(', ')}</div>`}
  catch(e){return`<div class="err">${e instanceof NoAccess?'Uses a column hidden for this role':esc(e.message)}</div>`}}

/* ================= security view ================= */
function renderSecurity(){const sc=fld(S.col),vals=sc&&M.tables[sc.table]?sortCats(sc,[...new Set(M.tables[sc.table].rows.map(r=>r[sc.col]).filter(v=>v!=null))]):[];
  const dims=[...new Set(M.rels.map(r=>r.to.table))].filter(t=>M.tables[t]&&!M.tables[t].auto),cand=dims.flatMap(t=>M.tables[t].cols.filter(c=>c.type==='text').map(c=>t+'['+c.name+']'));
  let h=`<div class="doc"><h2 style="margin-top:0">Security column</h2><p class="lead">Row security filters on one column of a dimension table (a table on the “one” side of a join). Publishing splits the data on it, so each row is stored once.</p>
  ${cand.length?`<select id="secCol" aria-label="Security column"><option value="">None (no row security)</option>${cand.map(c=>`<option${c===S.col?' selected':''}>${esc(c)}</option>`).join('')}</select>`:'<div class="banner">Add a join in the Model view first; the security column comes from the “one” side.</div>'}
  <h2>Users and groups</h2><p class="lead">Set once for the workspace and reused by every report.</p>
  <div class="row" style="margin-bottom:10px"><input type="text" id="newUser" placeholder="New user name"><button class="btn" data-a="adduser">Add user</button><input type="text" id="newGroup" placeholder="New group name"><button class="btn" data-a="addgroup">Add group</button></div>
  ${S.users.length||S.groups.length?`<div class="scroll panel"><table class="gt matrix"><thead><tr><th>User</th>${S.groups.map(g=>`<th>${esc(g)} <button class="x" data-a="delgroup" data-g="${esc(g)}" aria-label="Remove group ${esc(g)}">×</button></th>`).join('')}</tr></thead><tbody>${S.users.map(u=>`<tr><td>${esc(u.name)} <button class="x" data-a="deluser" data-u="${u.id}" aria-label="Remove ${esc(u.name)}">×</button></td>${S.groups.map(g=>`<td><input type="checkbox" data-a="mem" data-u="${u.id}" data-g="${esc(g)}" ${S.member[u.id]?.has(g)?'checked':''} aria-label="${esc(u.name+' in '+g)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`:''}`;
  if(sc&&S.groups.length)h+=`<h2>Access mapping table</h2><p class="lead">Used by dynamic roles: each group lists the ${esc(sc.col)} values it may see.</p><div class="panel">${S.groups.map(g=>`<div class="row" style="padding:5px 0"><b style="width:10em">${esc(g)}</b>${vals.slice(0,80).map(v=>`<button class="chip sm" data-a="map" data-g="${esc(g)}" data-v="${esc(v)}" aria-pressed="${!!S.map[g]?.has(String(v))}">${esc(v)}</button>`).join('')}</div>`).join('')}</div>`;
  h+=`<h2>Roles (this report)</h2><p class="lead">A role is a set of rules: which rows, which pages, which columns. Someone in several roles gets everything those roles allow combined.</p>`+S.roles.map(r=>`<div class="panel"><div class="row"><input type="text" data-a="rname" data-r="${r.id}" value="${esc(r.name)}" aria-label="Role name" class="sp"><button class="btn sm warn" data-a="delrole" data-r="${r.id}">Delete role</button></div>
    <p class="lbl" style="margin:10px 0 4px">Groups in this role</p><div class="row">${S.groups.map(g=>`<button class="chip sm" data-a="rg" data-r="${r.id}" data-v="${esc(g)}" aria-pressed="${r.groups.has(g)}">${esc(g)}</button>`).join('')||'<span class="note">Add groups above first.</span>'}</div>
    <p class="lbl" style="margin:10px 0 4px">Rows</p><div class="seg" role="group"><button data-a="rrows" data-r="${r.id}" data-v="all" aria-pressed="${r.rows==='all'}">All rows</button><button data-a="rrows" data-r="${r.id}" data-v="map" aria-pressed="${r.rows==='map'}">From mapping table</button><button data-a="rrows" data-r="${r.id}" data-v="fixed" aria-pressed="${r.rows==='fixed'}">Fixed values</button></div>
    ${r.rows==='fixed'?`<div class="row" style="margin-top:6px">${vals.slice(0,80).map(v=>`<button class="chip sm" data-a="rfix" data-r="${r.id}" data-v="${esc(v)}" aria-pressed="${r.fixed.has(String(v))}">${esc(v)}</button>`).join('')}</div>`:r.rows==='map'?`<p class="note mono" style="margin:6px 0 0">${esc(S.col)} IN mapping values for the user’s groups</p>`:''}
    <p class="lbl" style="margin:10px 0 4px">Pages this role can open</p>${(syncRep(),M.reports).map(rp=>`<div class="row rprow">${M.reports.length>1?`<span class="rpn">${esc(rp.name)}</span>`:''}${rp.pages.map(p=>`<button class="chip sm" data-a="rp" data-r="${r.id}" data-v="${p.id}" aria-pressed="${r.pages.has(p.id)}">${esc(p.name)}${p.tooltip?' (tooltips)':p.hidden?' (drill-through)':''}</button>`).join('')}</div>`).join('')}
    <details style="margin-top:10px"><summary class="lbl">Hidden columns (${r.hidden.size})</summary>${Object.values(M.tables).map(T=>`<div class="tb note" style="margin-top:6px">${esc(T.name)}</div><div class="row">${T.cols.map(c=>{const k=T.name+'['+c.name+']';return`<button class="chip sm" data-a="rh" data-r="${r.id}" data-v="${esc(k)}" aria-pressed="${r.hidden.has(k)}">${esc(c.name)}</button>`}).join('')}</div>`).join('')}</details></div>`).join('')+`<button class="btn" data-a="addrole">Add role</button>`;
  if(S.users.length)h+=`<h2>Effective access</h2><p class="lead">What each person ends up with. Use “View as” at the top right to see the report through their eyes.</p>
  <div class="scroll"><table class="gt"><thead><tr><th>User</th><th>Roles</th><th>Rows</th><th>Pages</th><th>Hidden</th></tr></thead><tbody>${S.users.map(u=>{const a=accessFor(u.id);return`<tr><td>${esc(u.name)}</td><td>${esc(a.roles.join(', ')||'none')}</td><td>${a.none?'none':a.rows?esc([...a.rows].join(', ')||'none'):'all'}</td><td>${a.none?'none':esc(M.pages.filter(p=>a.pages.has(p.id)).map(p=>p.name).join(', '))}</td><td class="mono">${esc([...a.hidden].join(', '))}</td></tr>`}).join('')}</tbody></table></div>`;
  return h+'</div>'}

/* ================= publish view ================= */
const hexKey=()=>{const b=new Uint8Array(4);try{crypto.getRandomValues(b)}catch(e){b.forEach((_,i)=>b[i]=Math.random()*256)}return[...b].map(x=>x.toString(16).padStart(2,'0')).join('')};
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
/* ================= ribbon, rail, page tabs, status bar ================= */
const CI={home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',contents:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',data:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',addrep:'<rect x="3" y="4" width="13" height="16" rx="1"/><path d="M7 15v-3M10 15V9M20 8v8M16 12h8"/>',addsec:'<path d="M3 5h12M3 10h12M3 15h7"/><path d="M18 12v8M14 16h8"/>',link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',rule:'<path d="M9 11l2 2 4-4"/><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',new:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v6M9 14h6"/>',open:'<path d="M3 7h6l2 2h10v10H3z"/>',save:'<path d="M5 3h12l2 2v16H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',saveas:'<path d="M5 3h12l2 2v6"/><path d="M5 3v18h7M8 3v6h8V3"/><path d="M15 20l5-5 2 2-5 5h-2z"/>',
  import:'<rect x="3" y="12" width="18" height="9" rx="1"/><path d="M12 3v11M8 10l4 4 4-4"/>',sample:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.6 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',print:'<path d="M6 9V3h12v6M6 17H3v-8h18v8h-3"/><rect x="6" y="14" width="12" height="7"/>',
  pdf:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h4"/>',undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  reset:'<path d="M4 5h16l-6 7v4"/><path d="M15 16l5 5M20 16l-5 5"/>',web:'<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4"/>',paper:'<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/>',addpage:'<path d="M5 4h10v16H5z"/><path d="M19 9v8M15 13h8"/>',
  dup:'<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M4 16V4h12"/>',brush:'<path d="M14 4l6 6-8 8-6-6z"/><path d="M6 12l-3 7 7-3"/>',paste:'<rect x="5" y="5" width="14" height="16" rx="1"/><path d="M9 5V3h6v2"/>',
  front:'<rect x="9" y="9" width="11" height="11" fill="currentColor" fill-opacity=".3"/><path d="M4 15V4h11"/>',back:'<rect x="4" y="4" width="11" height="11" fill="currentColor" fill-opacity=".3"/><path d="M9 20h11V9"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  alL:'<path d="M4 3v18M8 7h10M8 13h6"/>',alC:'<path d="M12 3v18M6 7h12M8 13h8"/>',alR:'<path d="M20 3v18M6 7h10M10 13h6"/>',alT:'<path d="M3 4h18M7 8v10M13 8v6"/>',alM:'<path d="M3 12h18M7 6v12M13 8v8"/>',alB:'<path d="M3 20h18M7 6v10M13 10v6"/>',
  join:'<rect x="2" y="5" width="7" height="14" rx="1"/><rect x="15" y="5" width="7" height="14" rx="1"/><path d="M9 10h6M9 14h6"/>',arrange:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  measure:'<path d="M17 4H7l6 8-6 8h10"/>',calccol:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M10 3v18M13 9h5M13 14h5"/>',fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',fitw:'<path d="M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3"/>',zoom:'<circle cx="10" cy="10" r="6"/><path d="M15 15l5 5"/>',
  grid:'<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>',pane:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M15 4v16"/>',phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  user:'<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',group:'<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0"/>',role:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  publish:'<path d="M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 8a4 4 0 0 1 0 8"/><path d="M12 12v9M9 15l3-3 3 3"/>',report:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  model:'<rect x="3" y="3" width="7" height="6"/><rect x="14" y="15" width="7" height="6"/><rect x="14" y="3" width="7" height="6"/><path d="M10 6h4M17.5 9v6"/>',security:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',order:'<path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3"/>',present:'<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M10 8.5v5l4-2.5zM8 21h8"/>',spread:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 12h10M7 12l2-2M7 12l2 2M17 12l-2-2M17 12l-2 2"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',pdfpage:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 15h6M12 11v6"/>',pdfdoc:'<path d="M8 3h7l4 4v11H8z"/><path d="M5 6v15h11"/><path d="M15 3v4h4"/>',exitpub:'<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/><path d="M9 9l6 6M15 9l-6 6"/>'};
const ci=k=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CI[k]||ICON[k]||''}</svg>`;
const VIEW_TABS={contents:['Contents'],data:['Data'],model:['Model'],report:['Home','Insert','Format','View'],security:['Security'],publish:['Publish']},SECTIONS=[['contents','Contents'],['data','Data'],['model','Model'],['report','Report'],['security','Security'],['publish','Publish']];
function ribbonCmds(){const v=selVis(),au=A.author,B=(c,l,ic,o={})=>`<button class="rb" data-a="cmd" data-c="${c}" ${o.dis?'disabled':''} ${o.on!=null?`aria-pressed="${!!o.on}"`:''} title="${esc(o.tip||l)}">${o.svg||ci(ic)}<span>${esc(l)}</span></button>`,
  G=(label,inner)=>`<div class="rg"><div class="rgb">${inner}</div><div class="rgl">${label}</div></div>`,vis=(...ts)=>ts.map(t=>B('add:'+t,(VTYPES.find(x=>x[0]===t)||['',t])[1],t,{dis:!au})).join(''),
  web=B('mode:web','Web','web',{on:R.mode==='web'})+B('mode:print','Print layout','paper',{on:R.mode==='print'});
  switch(R.rtab){
    case'File':return G('Project',B('new','New','new')+B('open','Open…','open')+B('save','Save','save',{tip:'Save (Ctrl+S)'})+B('saveas','Save as…','saveas'))+G('Data',B('import','Import CSV…','import'))+G('Samples',B('sample','Law firm sample','sample',{tip:'A fictional law firm: fees, clients, offices and a rate card'})+B('sample2','Bike shop sample','sample',{tip:'A fictional bike shop: sales, customers, regions and targets'}))+G('Output',B('print','Print…','print')+(NATIVE?B('pdf','Export PDF','pdf'):'')+B('webpage','Export web page…','globe',{tip:'Save a standalone web page of the report for the person in View as'}));
    case'Contents':return G('Contents',B('home','Contents page','home',{on:R.view==='contents'&&!R.cedit})+B('cedit','Edit contents','edit',{on:!!R.cedit,dis:!au}))+G('Reports',B('newrep','New report','addrep',{dis:!au})+B('duprep','Duplicate report','dup',{dis:!au,tip:'Copy the current report: '+(curRep()?.name||'')}))+G('Tiles',B('newsec','New section','addsec',{dis:!au})+B('addlink','Add link','link',{dis:!au,tip:'Add a tile that opens the current report page with its current filters'}));
    case'Data':return dataCmds(B,G,au);
    case'Home':return G('History',B('undo','Undo','undo',{dis:!undoS.length,tip:'Undo (Ctrl+Z)'})+B('redo','Redo','redo',{dis:!redoS.length,tip:'Redo (Ctrl+Y)'}))+G('Report',B('edit','Edit report','edit',{on:R.edit,dis:!au})+B('resetf','Reset filters','reset',{dis:!anyFilters()})+B('navedit','Page order','order',{on:R.navEdit}))+G('Mode',web)+G('Share',B('pubview','Published view','present',{tip:'Show only the page and its tabs, like the published web page (Esc to leave)'}))+G('Pages',B('addpage','New page','addpage',{dis:!au})+B('pgdup','Duplicate page','dup',{dis:!au}))+G('Workspace',B('home','Contents','home')+B('newrep','New report','addrep',{dis:!au})+B('addlink','Add to contents','link',{dis:!au,tip:'Add a tile that opens this page with its current filters'}));
    case'Insert':return G('Pages',B('addpage','New page','addpage',{dis:!au}))+G('Cards',vis('card','multicard','kpi','gauge'))+G('Charts',vis('bar','column','line','area','combo'))+G('More charts',vis('pie','treemap','funnel','waterfall','scatter'))+G('Tables',vis('table','matrix'))+G('Filters',vis('slicer'))+G('Elements',vis('text','image','shape'))+G('Tooltips',B('tippage','Tooltip page','tippage',{dis:!au})+B('add:block','Tooltip block','block',{dis:!au}));
    case'Format':return G('Theme',Object.keys(THEMES).map(n=>`<button class="rb" data-a="cmd" data-c="theme:${n}" aria-pressed="${M.theme.name===n}" title="${n} theme" ${au?'':'disabled'}><span class="sws">${THEMES[n].palette.slice(0,4).map(c=>`<i style="background:${c}"></i>`).join('')}</span><span>${n}</span></button>`).join(''))
      +G('Visual',B('fcopy','Copy format','brush',{dis:!v})+B('fpaste','Paste format','paste',{dis:!v||!R.fmtClip})+B('freset','Reset format','reset',{dis:!v}))+G('Arrange',B('front','Bring to front','front',{dis:!v})+B('back','Send to back','back',{dis:!v})+B('vdup','Duplicate','dup',{dis:!v})+B('vdel','Delete','trash',{dis:!v}))
      +G('Align on page',[['alL','Left'],['alC','Centre'],['alR','Right'],['alT','Top'],['alM','Middle'],['alB','Bottom']].map(([c,l])=>B(c,l,c,{dis:!v})).join(''));
    case'Model':return G('Data',B('import','Import CSV…','import'))+G('Joins',B('newjoin','New join','join',{dis:Object.keys(M.tables).length<2})+B('autoarr','Auto arrange','arrange'))+G('Calculations',B('newm','New measure','measure')+B('newc','New column','calccol',{dis:!Object.keys(M.tables).length}));
    case'View':return G('Zoom',B('zoom:spread','Spread to fill','spread',{on:R.zoom==='spread',tip:'Stretch the page to fill the window (reading only; editing uses Fit to page)'})+B('zoom:page','Fit to page','fit',{on:R.zoom==='page'})+B('zoom:fit','Fit to width','fitw',{on:R.zoom==='fit'})+['0.5','0.75','1','1.25','1.5'].map(z=>B('zoom:'+z,Math.round(z*100)+'%','zoom',{on:R.zoom===z})).join(''))+G('Layout',B('snap','Snap to grid','grid',{on:R.snap})+B('panetog','Format pane','pane',{on:R.showPane})+B('phone','Phone layout','phone',{on:R.phone}))+G('Mode',web)+G('Share',B('pubview','Published view','present'));
    case'Security':return G('Workspace',B('adduser','Add user','user')+B('addgroup','Add group','group'))+G('Report',B('addrole','Add role','role'));
    case'Publish':return G('Publish',B('publish','Publish','publish'))+G('Web page',B('webpage','Export web page…','globe',{tip:'Save a standalone web page for the person in View as'})+B('pubview','Published view','present'))}return''}
function renderChrome(){$('#rtabs').innerHTML=`<div class="brand"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#1240e0"/><path d="M7 17v-5M12 17V7M17 17v-8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg><span>just_bi</span></div>${['File',...(VIEW_TABS[R.view]||[])].map(t=>`<button class="rt" data-a="rtab" data-v="${t}" aria-pressed="${R.rtab===t}">${t}</button>`).join('')}<span class="sp"></span>`;
  $('#rcmds').innerHTML=ribbonCmds();
  $('#rail').innerHTML=SECTIONS.map(([k,l])=>`<button data-a="view" data-v="${k}" aria-pressed="${R.view===k}" title="${l} view">${ci(k)}<span>${l}</span></button>`).join('');
  if(document.activeElement!==$('#projName'))$('#projName').value=M.name;
  $('#viewas').innerHTML=`<option value="author">Author (you)</option>`+S.users.map(u=>`<option value="${u.id}"${u.id===viewer?' selected':''}>${esc(u.name)}</option>`).join('');
  const pb=$('#pagebar');if(R.view==='report'&&!A.none){const nav=navPages();pb.hidden=false;pb.innerHTML=(A.author&&!R.pub&&M.reports?.length>1?`<select class="repsel" data-a="repsel" title="Report" aria-label="Report">${M.reports.map(r=>`<option value="${r.id}"${r.id===M.cur?' selected':''}>${esc(r.name)}</option>`).join('')}</select>`:'')+nav.map(p=>`<button class="ptab${p.hidden?' hid':''}" data-a="page" data-id="${p.id}" aria-pressed="${p.id===R.page}">${esc(p.name)}</button>`).join('')+(R.edit&&A.author?`<button class="ptab add" data-a="cmd" data-c="addpage" title="New page">+</button>`:'')
    +(R.mode==='web'&&!R.edit?`<span class="sp"></span><button class="pbi" data-a="home" title="Back to contents" aria-label="Back to contents">${ci('home')}</button><button class="pbi" data-a="qpdf" data-s="page" title="Save this page as a PDF" aria-label="Save this page as a PDF">${ci('pdfpage')}</button><button class="pbi" data-a="qpdf" data-s="doc" title="Save every page as one PDF" aria-label="Save every page as one PDF">${ci('pdfdoc')}</button>${R.pub&&!R.locked?`<button class="pbi" data-a="pubexit" title="Leave published view (Esc)" aria-label="Leave published view">${ci('exitpub')}</button>`:''}`:'')}else pb.hidden=true;
  const P=page(R.page),v=selVis(),VN=(SECTIONS.find(s=>s[0]===R.view)||['',''])[1];
  $('#sbl').textContent=[VN,R.view==='report'&&P?`${P.name}${R.mode==='print'?' · print layout':R.edit?' · editing':''}`:'',v?`${(VTYPES.find(t=>t[0]===v.type)||['',''])[1]} · ${Math.round(v.w)} × ${Math.round(v.h)} at ${Math.round(v.x)}, ${Math.round(v.y)}`:'',viewer!=='author'?'viewing as '+(S.users.find(u=>u.id===viewer)?.name||''):''].filter(Boolean).join('  ·  ');
  bodyClasses();
  if(NATIVE)NATIVE.setTitle(`${M.name}${R.filePath?' — '+R.filePath.split(/[\\/]/).pop():''} — ${APP}`);else document.title=`${M.name} — ${APP}`}

/* ================= import / export / files ================= */
const readBuf=f=>f.arrayBuffer?f.arrayBuffer():new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsArrayBuffer(f)});
async function importFiles(files){const list=[];for(const f of files){const buf=await readBuf(f),text=decodeText(buf);if(/\.(justbi|gridline|json)$/i.test(f.name)){openProjectText(text,f.name);return}list.push({name:f.name,text})}if(list.length)importTexts(list)}
function importTexts(list){prepImport(list)}
async function importDialog(){if(NATIVE){const list=await NATIVE.importCSV();if(list&&list.length)importTexts(list);return}$('#csvFile').click()}
function download(name,text,type){if(framed){toast('Saving files works in the desktop app or when index.html is opened directly.');return false}try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);return true}catch(e){toast('Downloads are blocked here.');return false}}
async function saveFile(name,text,ext){if(NATIVE)return!!(await NATIVE.saveFile({name,text,ext}));return download(name,text,ext==='csv'?'text/csv':'application/octet-stream')}
const safeName=s=>(s||'project').replace(/[^\w -]+/g,'').trim().replace(/\s+/g,'-')||'project';
async function saveProject(as){const text=toJSON();if(NATIVE){const p=await NATIVE.saveProject({text,path:as?null:R.filePath,name:safeName(M.name)});if(p){R.filePath=p;setStatus('Saved to '+p);renderChrome()}return}
  if(download(safeName(M.name)+'.'+EXT,text,'application/json'))toast('Saved a copy to your downloads')}
async function openProjectDialog(){if(NATIVE){const r=await NATIVE.openProject();if(r)openProjectText(r.text,r.path,r.path);return}$('#openFile').click()}
function openProjectText(text,name,path){try{fromJSON(JSON.parse(text));R.filePath=path||null;R.view='report';R.rtab='Home';dirty();render();toast('Opened '+String(name).split(/[\\/]/).pop())}catch(e){toast('Could not open: '+e.message)}}
async function exportPDF(){if(!NATIVE)return;R.view='report';R.mode='print';R.edit=false;render();await new Promise(r=>setTimeout(r,450));const p=await NATIVE.exportPDF({paper:R.paper,landscape:R.orient==='landscape',name:safeName(M.name)});if(p)setStatus('PDF saved to '+p)}
function doPrint(){if(framed){toast('Printing works in the desktop app or when index.html is opened directly.');return}if(R.view!=='report'||R.mode!=='print'){R.view='report';R.mode='print';R.edit=false;render()}setTimeout(()=>{try{window.print()}catch(e){toast('Printing is blocked here.')}},350)}
function exportVisualCSV(v){return visualAction('csv',v)}
function exportVisualCSVOld(v){const P=page(R.page),ctx=pageCtx(P,v.id),q=x=>{const s=x==null?'':String(x);return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s},num=x=>x==null?'':typeof x==='number'?+x.toFixed(6):x;let lines=[];
  if(v.type==='table'){const d=tableData(v,ctx);if(d.err)return;lines=[[...d.cols.map(c=>c.col),...d.ms],...d.rows.map(r=>[...r.k,...r.vals.map(num)])]}
  else{const d=matrixData(v,ctx);if(d.err)return;lines=[[d.rf.col,...d.cvals.flatMap(c=>d.ms.map(m=>c==null?m:c+' '+m))],...d.rows.map(r=>[r.r,...r.cells.flat().map(num)])]}
  saveFile(safeName(vtitle(v))+'.csv','﻿'+lines.map(l=>l.map(q).join(',')).join('\r\n'),'csv').then(ok=>{if(ok)toast('Exported '+(lines.length-1)+' rows')})}

/* ================= persistence and undo ================= */
const secJSON=()=>({col:S.col,users:S.users,groups:S.groups,member:Object.fromEntries(Object.entries(S.member).map(([k,v])=>[k,[...v]])),map:Object.fromEntries(Object.entries(S.map).map(([k,v])=>[k,[...v]])),roles:S.roles.map(r=>({...r,groups:[...r.groups],fixed:[...r.fixed],pages:[...r.pages],hidden:[...r.hidden]})),revoked:[...S.revoked]});
function secFrom(s={}){const o={col:s.col||'',users:s.users||[],groups:s.groups||[],member:Object.fromEntries(Object.entries(s.member||{}).map(([k,v])=>[k,new Set(v)])),map:Object.fromEntries(Object.entries(s.map||{}).map(([k,v])=>[k,new Set(v)])),
  roles:(s.roles||[]).map(r=>({...r,groups:new Set(r.groups),fixed:new Set(r.fixed),pages:new Set(r.pages),hidden:new Set(r.hidden)})),revoked:new Set(s.revoked||[])};o.users.forEach(u=>{o.member[u.id]=o.member[u.id]||new Set()});return o}
const slJSON=()=>Object.fromEntries(Object.entries(R.slicers).map(([p,o])=>[p,Object.fromEntries(Object.entries(o).filter(([,s])=>slActive(s)).map(([k,s])=>[k,s.vals?{vals:[...s.vals]}:s]))]));
const slFrom=o=>Object.fromEntries(Object.entries(o||{}).map(([p,ob])=>[p,Object.fromEntries(Object.entries(ob).map(([k,s])=>[k,Array.isArray(s)?{vals:new Set(s.map(String))}:s.vals?{...s,vals:new Set(s.vals)}:s]))]));
const modelMeta=()=>({name:M.name,theme:M.theme,layout:M.layout,rels:M.rels,measures:M.measures.map(({name,expr,fmt,dec})=>({name,expr,fmt,dec})),calcs:M.calcs.map(({table,name,expr})=>({table,name,expr})),dataVer:M.dataVer,reports:(syncRep(),M.reports),cur:M.cur,contents:M.contents,loadedAt:M.loadedAt||'',prep:prepJSON()});
function toJSON(){return JSON.stringify({app:APP,v:4,saved:new Date().toISOString(),model:{...modelMeta(),prep:prepJSON(true),tables:Object.values(M.tables).map(T=>({name:T.name,src:T.src,auto:!!T.auto,cols:T.cols,rows:PREP[T.name]?[]:T.rows}))},sec:secJSON(),view:{order:R.order,slicers:slJSON()}})}
function fromJSON(o){if(!o||!['just_bi','gridline'].includes(o.app))throw Error('Not a just_bi project file');const m=o.model;
  M={name:m.name||'Untitled project',tables:{},rels:(m.rels||[]).map(normRel),measures:(m.measures||[]).map(x=>({...x})),calcs:m.calcs||[],pages:m.pages?.length?m.pages:[newPage('Page 1')],dataVer:m.dataVer||1,theme:m.theme||themeFrom('Cobalt'),layout:m.layout||{},reports:m.reports||null,cur:m.cur,contents:m.contents||null,loadedAt:m.loadedAt||''};ensureWorkspace();prepFrom(m.prep);
  for(const T of m.tables||[])M.tables[T.name]={...T};if(!m.prep&&!window.JUSTBI_PUBLISHED)for(const T of m.tables||[])if(!T.auto&&T.rows?.length)prepAdopt(T.name,T.rows,T.src,T.cols.filter(c=>!c.calc).map(c=>c.name));S=secFrom(o.sec);resetView();R.order=o.view?.order||{};R.slicers=slFrom(o.view?.slicers);
  for(const P of everyPage()){P.fmt=P.fmt||{};for(const v of P.visuals){if(['bar','column'].includes(v.type)&&v.measure&&!(v.measures||[]).length)v.measures=[v.measure]}migrateLayout(P);P.visuals.forEach(normVis)}
  rebuildPrepped();computeCalcs();R.page=M.pages.find(p=>!p.hidden)?.id||M.pages[0].id}
const DB='just_bi';
const idb=()=>new Promise((res,rej)=>{try{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)}catch(e){rej(e)}});
async function kv(k,v){const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction('kv',v===undefined?'readonly':'readwrite'),st=tx.objectStore('kv'),q=v===undefined?st.get(k):st.put(v,k);tx.oncomplete=()=>res(q.result);tx.onerror=()=>rej(tx.error)})}
let saveT;const setStatus=t=>{$('#sbr').textContent=t};
function dirty(){if(R.locked)return;clearTimeout(saveT);saveT=setTimeout(async()=>{try{await kv('project',toJSON());setStatus('Autosaved · '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}))}catch(e){setStatus('Autosave unavailable here: use Save')}},900)}
const undoS=[],redoS=[];let lastU={k:'',t:0};
const snapState=()=>JSON.stringify({...modelMeta(),sec:secJSON()});
function pushUndo(k){const now=Date.now();if(k&&k===lastU.k&&now-lastU.t<1200){lastU.t=now;return}lastU={k:k||'',t:now};undoS.push(snapState());if(undoS.length>100)undoS.shift();redoS.length=0}
function applyState(s){const o=JSON.parse(s);Object.assign(M,{name:o.name,layout:o.layout,rels:o.rels,measures:o.measures,calcs:o.calcs,reports:o.reports,cur:o.cur,contents:o.contents});ensureWorkspace();prepFrom(o.prep,true);S=secFrom(o.sec);
  const keep=new Set(M.calcs.map(c=>c.table+'|'+c.name));for(const T of Object.values(M.tables)){const gone=T.cols.filter(c=>c.calc&&!keep.has(T.name+'|'+c.name));if(gone.length){T.cols=T.cols.filter(c=>!gone.includes(c));for(const r of T.rows)gone.forEach(c=>delete r[c.name])}}
  computeCalcs();if(!page(R.page))R.page=M.pages[0]?.id;if(R.editVis&&!page(R.page)?.visuals.some(v=>v.id===R.editVis))R.editVis=null;R.relEdit=null}
function undo(){if(!undoS.length){toast('Nothing to undo');return}redoS.push(snapState());applyState(undoS.pop());lastU={k:'',t:0};dirty();render(true)}
function redo(){if(!redoS.length)return;undoS.push(snapState());applyState(redoS.pop());lastU={k:'',t:0};dirty();render(true)}

/* ================= render ================= */
let lastNarrow=null;
function drawCharts(){for(const c of charts){const el=document.getElementById(c.id);if(!el)continue;const w=el.clientWidth,h=el.clientHeight;if(!w||!h||el.dataset.sz===w+'x'+h)continue;el.dataset.sz=w+'x'+h;try{el.innerHTML=c.draw(w,h);el.querySelectorAll('title').forEach(t=>{t.parentNode.setAttribute('data-tip',t.textContent);t.remove()})}catch(e){console.error(e);el.innerHTML=errBox(e.message)}}}
function bodyClasses(){const b=document.body;b.classList.toggle('editing',R.view==='report'&&R.edit&&R.mode==='web'&&R.showPane);b.classList.toggle('published',R.pub&&(R.view==='report'||R.view==='contents'));b.classList.toggle('locked',R.locked);b.style.setProperty('--pgbg',M?.theme?.pageBg||'')}
function render(keep){syncRep();memo=new Map();relIdx=new Map();A=accessFor(viewer);charts=[];hideTip();if(R.pub)R.edit=false;bodyClasses();if(R.mode!=='print'||R.view!=='report')$('#pagesize').textContent='';
  const ae=document.activeElement,fid=ae&&ae.id&&ae!==document.body&&$('#app').contains(ae)?ae.id:null;let selr=null;try{if(fid&&typeof ae.selectionStart==='number')selr=[ae.selectionStart,ae.selectionEnd]}catch(_){}
  const work=$('#work'),pane=$('#pane'),st={w:[work.scrollLeft,work.scrollTop],p:pane.scrollTop,m:[$('.mdwrap')?.scrollLeft||0,$('.mdwrap')?.scrollTop||0]};
  let h='';if(R.ask)h+=`<div class="doc ask"><b>${R.ask==='new'?'Start a new, empty project?':R.ask==='sample2'?'Load the bike shop sample?':'Load the law firm sample?'}</b> This replaces what’s open now. Save first if you want to keep it. <span class="row" style="margin-top:8px"><button class="btn sm warn" data-a="askyes">Replace</button><button class="btn sm" data-a="askno">Cancel</button></span></div>`;
  try{h+=window.SRV&&SRV_VIEWS.includes(R.view)?srvRender():R.view==='report'?renderReport():R.view==='contents'?renderContents():R.view==='data'?renderData():R.view==='model'?renderModel():R.view==='security'?renderSecurity():renderPublish()}catch(e){console.error(e);h+=`<div class="doc"><div class="banner warn">Something went wrong: ${esc(e.message)}</div></div>`}
  work.className='work v-'+R.view+(R.view==='report'&&R.mode==='print'?' printing':'');work.innerHTML=h;let ph='';try{ph=renderPane()}catch(e){console.error(e);ph=errBox(e.message)}pane.innerHTML=ph;pane.hidden=!ph;
  renderChrome();scaleCanvas();scaleSheets();drawCharts();updZoom();syncHash();if(R.view==='report'&&!R.edit&&!A.none)pushRecent(M.cur,R.page);
  if(keep){work.scrollLeft=st.w[0];work.scrollTop=st.w[1];pane.scrollTop=st.p;const md=$('.mdwrap');if(md){md.scrollLeft=st.m[0];md.scrollTop=st.m[1]}}
  if(fid){const el=document.getElementById(fid);if(el&&el!==document.activeElement){el.focus({preventScroll:true});try{if(selr)el.setSelectionRange(selr[0],selr[1])}catch(_){}}}
  lastNarrow=work.clientWidth<PHONE_W}
function updZoom(){const c=$('#canvas'),k=+(c?.dataset.k||0);$('#sbz').textContent=R.view==='report'&&R.mode==='web'&&c?(c.dataset.spread?'Spread to fill':Math.round(k*100)+'%'):''}
let spT;const ro=new ResizeObserver(()=>{const wk=$('#work'),narrow=wk.clientWidth<PHONE_W;if(lastNarrow!==null&&narrow!==lastNarrow&&R.view==='report'&&!R.edit){render(true);return}
  if($('#canvas')?.dataset.spread&&R.lastSpread&&(Math.abs(R.lastSpread[0]-wk.clientWidth)>2||Math.abs(R.lastSpread[1]-wk.clientHeight)>2)){clearTimeout(spT);spT=setTimeout(()=>render(true),60);return}scaleCanvas();scaleSheets();drawCharts();updZoom()});

/* ================= commands ================= */
function alignSel(c){const P=page(R.page),v=selVis();if(!v)return;pushUndo();const m=16;
  if(c==='alL')v.x=m;if(c==='alC')v.x=Math.round((P.cw-v.w)/2);if(c==='alR')v.x=P.cw-v.w-m;if(c==='alT')v.y=m;if(c==='alM')v.y=Math.round((P.ch-v.h)/2);if(c==='alB')v.y=P.ch-v.h-m;dirty()}
function setView(v){R.view=v;const vt=VIEW_TABS[v]||['File'];if(!vt.includes(R.rtab))R.rtab=vt[0];R.dd=null;if(v!=='report')R.editVis=null;if(v!=='contents')R.cedit=false}
function runCmd(c){const P=page(R.page),v=selVis();
  if(c.startsWith('add:')){if(!A.author)return;setView('report');R.mode='web';R.edit=true;R.pub=false;R.rtab='Insert';pushUndo();let p=currentPage()||P;if(c==='add:block'&&!p.tooltip){p=tooltipPage(true);R.page=p.id}const nv=addVisual(p,c.slice(4));R.editVis=nv.id;R.ptab='build';dirty();render(true);
    setTimeout(()=>document.querySelector(`.vis[data-id="${nv.id}"]`)?.scrollIntoView({block:'nearest',behavior:'smooth'}),60);return}
  if(c.startsWith('mode:')){setView('report');R.mode=c.slice(5);if(R.mode==='print'){R.edit=false;R.editVis=null}render();return}
  if(c.startsWith('zoom:')){R.zoom=c.slice(5);render(true);return}
  if(c.startsWith('theme:')){pushUndo();const n=c.slice(6),cur=M.theme.currency;M.theme=themeFrom(n);M.theme.currency=cur;dirty();render(true);return}
  if(['alL','alC','alR','alT','alM','alB'].includes(c)){alignSel(c);render(true);return}
  if(contentsCmd(c)){render();return}
  if(dataCmd(c))return;
  switch(c){
    case'new':R.ask='new';break;case'sample':R.ask='sample';break;case'sample2':R.ask='sample2';break;case'open':openProjectDialog();return;case'save':saveProject(false);return;case'saveas':saveProject(true);return;
    case'import':importDialog();return;case'print':doPrint();return;case'pdf':exportPDF();return;case'undo':undo();return;case'redo':redo();return;
    case'edit':setView('report');R.mode='web';R.edit=!R.edit;R.editVis=null;R.navEdit=false;break;
    case'resetf':R.slicers={};R.sel={};R.dd=null;dirty();break;
    case'navedit':setView('report');R.navEdit=!R.navEdit;break;
    case'addpage':{if(!A.author)return;pushUndo();const p=newPage('Page '+(M.pages.length+1));M.pages.push(p);S.roles.forEach(r=>r.pages.add(p.id));setView('report');R.mode='web';R.edit=true;R.page=p.id;R.editVis=null;dirty();break}
    case'pgdup':{if(!P)return;pushUndo();const p=JSON.parse(JSON.stringify(P));p.id=uid('p');p.name=P.name+' (copy)';p.visuals.forEach(x=>x.id=uid('v'));M.pages.splice(M.pages.indexOf(P)+1,0,p);S.roles.forEach(r=>{if(r.pages.has(P.id))r.pages.add(p.id)});R.page=p.id;R.editVis=null;dirty();break}
    case'fcopy':if(v){R.fmtClip=JSON.stringify(v.fmt||{});toast('Format copied')}break;
    case'fpaste':if(v&&R.fmtClip){pushUndo();v.fmt=JSON.parse(R.fmtClip);dirty()}break;
    case'freset':if(v){pushUndo();v.fmt={};dirty()}break;
    case'front':if(v){pushUndo();v.z=maxZ(P)+1;dirty()}break;
    case'back':if(v){pushUndo();const mn=Math.min(...P.visuals.map(x=>x.z||0));v.z=mn-1;dirty()}break;
    case'vdup':if(v){pushUndo();R.editVis=cloneVisual(P,v).id;dirty()}break;
    case'vdel':if(v){pushUndo();P.visuals=P.visuals.filter(x=>x!==v);R.editVis=null;if(R.sel[P.id]?.vis===v.id)R.sel[P.id]=null;dirty()}break;
    case'newjoin':{setView('model');const ts=Object.keys(M.tables);if(ts.length<2)return;const a=M.tables[ts[0]],b=M.tables[ts[1]];R.relEdit=orient({id:uid('r'),from:{table:a.name,cols:[a.cols[0].name]},to:{table:b.name,cols:[b.cols[0].name]}});render();setTimeout(()=>$('#relpanel')?.scrollIntoView({block:'nearest'}),40);return}
    case'autoarr':pushUndo();autoLayout(true);dirty();setView('model');break;
    case'newm':setView('model');ed={kind:'m',name:'New measure',expr:'',fmt:'num',dec:'',i:null};render();setTimeout(()=>{$('#edpanel')?.scrollIntoView({block:'center'});$('#fx')?.focus()},40);return;
    case'newc':{setView('model');const t=Object.keys(M.tables).find(k=>!M.tables[k].auto)||Object.keys(M.tables)[0];if(!t)return;ed={kind:'c',name:'New column',table:t,expr:'',i:null};render();setTimeout(()=>{$('#edpanel')?.scrollIntoView({block:'center'});$('#fx')?.focus()},40);return}
    case'snap':R.snap=!R.snap;break;case'panetog':R.showPane=!R.showPane;break;case'phone':R.phone=!R.phone;if(R.phone)R.edit=false;setView('report');break;
    case'adduser':case'addgroup':setView('security');render();setTimeout(()=>$(c==='adduser'?'#newUser':'#newGroup')?.focus(),30);return;
    case'addrole':pushUndo();S.roles.push({id:uid('r'),name:'New role',groups:new Set(),rows:S.col?'fixed':'all',fixed:new Set(),pages:new Set(everyPage().map(p=>p.id)),hidden:new Set()});setView('security');dirty();break;
    case'publish':setView('publish');if(M.publish?.target==='folder')doFolderPublish();else if(PUB.me&&PUB.priv)doPublish();break;
    case'pubview':setView('report');R.mode='web';R.edit=false;R.editVis=null;R.pub=true;R.vmenu=null;break;
    case'webpage':exportWebPage();return;
    case'tippage':{if(!A.author)return;pushUndo();const had=!!tooltipPage(false),tp=tooltipPage(true);if(!had){const b=addVisual(tp,'block');b.title='Block 1';R.editVis=b.id}setView('report');R.mode='web';R.edit=true;R.pub=false;R.page=tp.id;dirty();break}}
  render(true)}

/* ================= events ================= */
const role=id=>S.roles.find(r=>r.id===id),tog=(set,v)=>set.has(v)?set.delete(v):set.add(v);
const MUT=new Set(['pgmove','pgdel2','gal','vechip','vfclr','pfclr','tfclr','addsug','addallsug','resave','redelrel','ren2','deltab2','edsave','eddel','adduser','addgroup','deluser','delgroup','map','rg','rrows','rfix','rp','rh','delrole','revoke','vimgclr','vpaste','vdup','vdel','vz']);
const SLA=new Set(['sl','slclear']);
document.addEventListener('click',e=>{
  if(R.dd&&!e.target.closest('.ddp,[data-a=sldd]')){R.dd=null;render(true);if(!e.target.closest('[data-a]'))return}
  if(R.vmenu&&!e.target.closest('.vpop,[data-a=vmenu]')){R.vmenu=null;render(true);if(!e.target.closest('[data-a]'))return}
  const t=e.target.closest('[data-a]');if(!t||t.tagName==='INPUT'||t.tagName==='SELECT'||t.tagName==='TEXTAREA'||t.disabled)return;
  const d=t.dataset,P=page(R.page),V=selVis();
  if(contentsClick(d.a,d,e)||dataClick(d.a,d,e)||publishClick(d.a,d))return;
  if(MUT.has(d.a))pushUndo(d.a+(d.k||''));
  switch(d.a){
    case'cmd':runCmd(d.c);return;
    case'rtab':R.rtab=d.v;break;
    case'view':setView(d.v);break;
    case'page':R.page=d.id;R.drill=null;R.editVis=null;R.pageAsk=false;R.dd=null;setView('report');break;
    case'mv':{const ids=navPages().map(p=>p.id),i=ids.indexOf(d.id),j=i+(+d.d);if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];R.order[viewer]=ids;dirty();break}
    case'sl':{const vis=P.visuals.find(x=>x.id===d.vis),st=slGet(P,vis)||{};const s=new Set(st.vals||[]);if(!d.v)s.clear();else if(vis.single){const was=s.has(d.v);s.clear();if(!was)s.add(d.v)}else tog(s,d.v);slSet(P,vis,{vals:s});R.sel[P.id]=null;dirty();break}
    case'slclear':{const vis=P.visuals.find(x=>x.id===d.vis);slSet(P,vis,null);R.slq[d.vis]='';dirty();break}
    case'sldd':{const r=t.getBoundingClientRect();if(R.dd===d.vis){R.dd=null;break}R.dd=d.vis;R.slq[d.vis]='';const w=Math.max(r.width,240);R.ddPos={x:Math.round(clamp(r.left,8,innerWidth-w-8)),y:Math.round(Math.min(r.bottom+4,innerHeight-320)),w:Math.round(w)};break}
    case'ddclose':R.dd=null;break;
    case'vmenu':{if(R.vmenu?.id===d.id){R.vmenu=null;break}const r=t.getBoundingClientRect();R.vmenu={id:d.id,x:Math.round(clamp(r.right-230,8,innerWidth-240)),y:Math.round(Math.min(r.bottom+4,innerHeight-200))};hideTip();break}
    case'vact':{const v=P.visuals.find(x=>x.id===d.id);if(v)visualAction(d.act,v);return}
    case'qpdf':quickPDF(d.s);return;
    case'pubexit':R.pub=false;break;
    case'xf':{const vis=P.visuals.find(x=>x.id===d.vis),cur=R.sel[P.id];R.sel[P.id]=cur&&cur.vis===d.vis&&cur.value===d.v?null:{vis:d.vis,field:vis.field,value:d.v};break}
    case'clearsel':R.sel[P.id]=null;break;
    case'drill':R.drill={field:d.field,value:d.v,from:R.page};R.page=d.to;R.sel[d.to]=null;R.edit=false;render();$('#work').scrollTop=0;return;
    case'back':R.page=R.drill.from;R.drill=null;break;
    case'paper':R.paper=d.v;break;case'orient':R.orient=d.v;break;case'scope':R.printScope=d.v;break;case'playout':R.printLayout=d.v;break;
    case'export':{const v=P.visuals.find(x=>x.id===d.id);if(v)exportVisualCSV(v);return}
    case'ptab':R.ptab=d.v;break;
    case'vedone':R.editVis=null;break;
    case'gal':if(V){V.type=d.t;normVis(V)}break;
    case'vechip':{if(!V)return;const a=V[d.k]=V[d.k]||[],i=a.indexOf(d.v);if(i>=0)a.splice(i,1);else{if(d.k==='cols'&&a.length&&fld(a[0]).table!==fld(d.v).table){toast('Table columns come from one table: '+fld(a[0]).table);undoS.pop();return}a.push(d.v)}break}
    case'vfclr':if(V&&V.fmt)delete V.fmt[d.k];break;
    case'pfclr':if(P.fmt)delete P.fmt[d.k];break;
    case'tfclr':M.theme[d.k]='';break;
    case'vz':if(V){if(+d.d>0)V.z=maxZ(P)+1;else V.z=Math.min(...P.visuals.map(x=>x.z||0))-1}break;
    case'vdup':if(V)R.editVis=cloneVisual(P,V).id;break;
    case'vcopy':if(V){R.clip=JSON.stringify(V);toast('Visual copied')}break;
    case'vpaste':if(R.clip){R.editVis=cloneVisual(P,JSON.parse(R.clip),24,24).id}break;
    case'vdel':if(V){P.visuals=P.visuals.filter(x=>x!==V);R.editVis=null}break;
    case'vimgclr':if(V)delete V.src;break;
    case'pgmove':{const i=M.pages.indexOf(P),j=i+(+d.d);if(j<0||j>=M.pages.length){undoS.pop();return}[M.pages[i],M.pages[j]]=[M.pages[j],M.pages[i]];break}
    case'pgdup':runCmd('pgdup');return;
    case'pgdel':R.pageAsk=true;break;case'pgdel0':R.pageAsk=false;break;
    case'pgdel2':{if(M.pages.length<2){toast('A report needs at least one page');undoS.pop();R.pageAsk=false;break}M.pages=M.pages.filter(p=>p!==P);S.roles.forEach(r=>r.pages.delete(P.id));M.pages.forEach(p=>p.visuals.forEach(v=>{if(v.drill===P.id)v.drill=''}));R.pageAsk=false;R.page=M.pages[0]?.id;R.editVis=null;break}
    case'ask':R.ask=d.v;break;case'askno':R.ask=null;break;
    case'askyes':{const w=R.ask;R.ask=null;if(w==='sample'||w==='sample2')loadSample(w==='sample2'?'bike':'law');else{M=blankModel();ensureWorkspace();prepFrom({});S=blankSec();resetView();R.order={};R.filePath=null}setView(w==='sample'||w==='sample2'?'contents':'data');dirty();break}
    case'relsel':{const r=M.rels.find(x=>x.id===d.id);if(r){R.relEdit=JSON.parse(JSON.stringify(r));setView('model');render(true);setTimeout(()=>$('#relpanel')?.scrollIntoView({block:'nearest',behavior:'smooth'}),30);return}break}
    case'reswap':if(R.relEdit)R.relEdit={...R.relEdit,from:R.relEdit.to,to:R.relEdit.from};break;
    case'readd':if(R.relEdit){const F=M.tables[R.relEdit.from.table],T=M.tables[R.relEdit.to.table];R.relEdit.from.cols.push(F.cols.find(c=>!R.relEdit.from.cols.includes(c.name))?.name||F.cols[0].name);R.relEdit.to.cols.push(T.cols.find(c=>!R.relEdit.to.cols.includes(c.name))?.name||T.cols[0].name)}break;
    case'redel':if(R.relEdit&&R.relEdit.from.cols.length>1){R.relEdit.from.cols.splice(+d.i,1);R.relEdit.to.cols.splice(+d.i,1)}break;
    case'recancel':R.relEdit=null;break;
    case'resave':{const r=R.relEdit;const i=M.rels.findIndex(x=>x.id===r.id);if(i>=0)M.rels[i]=normRel(r);else M.rels.push(normRel(r));R.relEdit=null;computeCalcs();toast('Join saved');break}
    case'redelrel':M.rels=M.rels.filter(x=>x.id!==R.relEdit?.id);R.relEdit=null;computeCalcs();break;
    case'addsug':M.rels.push(normRel(suggestRels()[+d.i]));computeCalcs();break;
    case'addallsug':M.rels.push(...suggestRels().map(normRel));computeCalcs();break;
    case'prev':preview=d.t||null;break;
    case'ren':renaming=d.t;break;
    case'ren2':{const nv=$('#renameT').value.trim(),old=d.t;renaming=null;const nn=renameTable(old,nv);if(nn){if(M.layout?.[old]){M.layout[nn]=M.layout[old];delete M.layout[old]}undoS.length=0;redoS.length=0}break}
    case'deltab':delAsk=d.t;break;
    case'deltab2':{const n=d.t;delete M.tables[n];if(M.layout)delete M.layout[n];M.rels=M.rels.filter(r=>r.from.table!==n&&r.to.table!==n);M.calcs=M.calcs.filter(c=>c.table!==n);if(fld(S.col)?.table===n)S.col='';
      if(M.tables.Date?.auto&&!Object.values(M.tables).some(T=>!T.auto&&T.cols.some(c=>c.type==='date'))){delete M.tables.Date;M.rels=M.rels.filter(r=>r.to.table!=='Date')}
      delAsk=null;if(preview===n)preview=null;M.dataVer++;computeCalcs();M.measures.forEach(m=>m.ast=null);undoS.length=0;redoS.length=0;break}
    case'editm':{const m=M.measures[+d.i];ed={kind:'m',name:m.name,expr:m.expr,fmt:m.fmt,dec:m.dec??'',i:+d.i};render(true);setTimeout(()=>$('#edpanel')?.scrollIntoView({block:'center'}),30);return}
    case'editc':{const c=M.calcs[+d.i];ed={kind:'c',name:c.name,table:c.table,expr:c.expr,i:+d.i};render(true);setTimeout(()=>$('#edpanel')?.scrollIntoView({block:'center'}),30);return}
    case'ins':{const ta=$('#fx'),a=ta.selectionStart??ta.value.length,b=ta.selectionEnd??a;ta.value=ta.value.slice(0,a)+d.v+ta.value.slice(b);ed.expr=ta.value;ta.focus();ta.selectionStart=ta.selectionEnd=a+d.v.length;$('#edRes').innerHTML=edPreview();return}
    case'edsave':{const name=$('#edName').value.trim().replace(/[\[\]]/g,'');if(!name){toast('Give it a name');undoS.pop();return}
      try{parse(ed.expr)}catch(x){$('#edRes').innerHTML=`<div class="err">${esc(x.message)}</div>`;undoS.pop();return}
      if(ed.kind==='m'){if(M.measures.some((m,i)=>m.name===name&&i!==ed.i)){toast('There is already a measure called '+name);undoS.pop();return}
        const o={name,expr:ed.expr,fmt:$('#edFmt').value,dec:$('#edDec').value};if(ed.i==null)M.measures.push(o);else{const old=M.measures[ed.i].name;M.measures[ed.i]=o;
          if(old!==name){M.measures.forEach(m=>{m.expr=m.expr.split('['+old+']').join('['+name+']')});everyPage().forEach(p=>p.visuals.forEach(v=>{['measure','cmp','target','maxMeasure','xMeasure','yMeasure','sizeMeasure'].forEach(k=>{if(v[k]===old)v[k]=name});['measures','lineMeasures'].forEach(k=>{if(v[k])v[k]=v[k].map(x=>x===old?name:x)})}))}}
        M.measures.forEach(m=>m.ast=null)}
      else{const T=M.tables[ed.table];if(T.cols.some(c=>c.name===name&&!c.calc)){toast(ed.table+' already has a column called '+name);undoS.pop();return}
        const o={name,table:ed.table,expr:ed.expr};if(ed.i==null)M.calcs.push(o);else{const old=M.calcs[ed.i];if(old.name!==name||old.table!==ed.table){const OT=M.tables[old.table];if(OT){OT.cols=OT.cols.filter(x=>x.name!==old.name);OT.rows.forEach(r=>delete r[old.name])}}M.calcs[ed.i]=o}computeCalcs();M.dataVer++}
      ed=null;break}
    case'edcancel':ed=null;break;
    case'eddel':if(ed.kind==='m')M.measures.splice(ed.i,1);else{const c=M.calcs[ed.i],T=M.tables[c.table];M.calcs.splice(ed.i,1);if(T){T.cols=T.cols.filter(x=>x.name!==c.name);T.rows.forEach(r=>delete r[c.name])}M.dataVer++}M.measures.forEach(m=>m.ast=null);ed=null;break;
    case'adduser':{const n=$('#newUser').value.trim();if(!n){undoS.pop();return}const id=uid('u');S.users.push({id,name:n});S.member[id]=new Set();break}
    case'addgroup':{const n=$('#newGroup').value.trim();if(!n||S.groups.includes(n)){undoS.pop();return}S.groups.push(n);break}
    case'deluser':S.users=S.users.filter(u=>u.id!==d.u);delete S.member[d.u];S.revoked.delete(d.u);if(viewer===d.u)viewer='author';break;
    case'delgroup':S.groups=S.groups.filter(g=>g!==d.g);Object.values(S.member).forEach(s=>s.delete(d.g));S.roles.forEach(r=>r.groups.delete(d.g));delete S.map[d.g];break;
    case'map':{const s=S.map[d.g]||(S.map[d.g]=new Set());tog(s,d.v);break}
    case'rg':tog(role(d.r).groups,d.v);break;case'rrows':role(d.r).rows=d.v;break;case'rfix':tog(role(d.r).fixed,d.v);break;case'rp':tog(role(d.r).pages,d.v);break;case'rh':tog(role(d.r).hidden,d.v);break;
    case'delrole':S.roles=S.roles.filter(r=>r.id!==d.r);break;
    case'addrole':runCmd('addrole');return;
    case'revoke':tog(S.revoked,d.u);break;
    default:return}
  if(MUT.has(d.a))dirty();render(true)});
const num=t=>t.type==='number'||t.type==='range'?(t.value===''?'':+t.value):t.value;
document.addEventListener('change',e=>{const t=e.target,d=t.dataset,P=page(R.page),V=selVis();
  if(contentsChange(d.a,d,t)||dataChange(d.a,d,t)||publishChange(d.a,d,t))return;
  if(t.id==='viewas'){viewer=t.value;R.sel={};R.drill=null;R.edit=false;R.editVis=null;R.dd=null;render();return}
  if(t.id==='projName'){pushUndo('name');M.name=t.value.trim()||'Untitled project';dirty();renderChrome();return}
  if(t.id==='openFile'&&t.files[0]){importFiles([t.files[0]]);t.value='';return}
  if(t.id==='csvFile'&&t.files.length){importFiles([...t.files]);t.value='';return}
  if(d.a==='slsel'){const vis=P.visuals.find(x=>x.id===d.vis);slSet(P,vis,{vals:new Set(t.value?[t.value]:[])});dirty();render(true);return}
  if(d.a==='slchk'){const vis=P.visuals.find(x=>x.id===d.vis),st=slGet(P,vis)||{},s=new Set(st.vals||[]);if(!d.v)s.clear();else if(vis.single){s.clear();if(t.checked)s.add(d.v)}else t.checked?s.add(d.v):s.delete(d.v);slSet(P,vis,{vals:s});R.sel[P.id]=null;dirty();render(true);return}
  if(d.a==='slrange'){const vis=P.visuals.find(x=>x.id===d.vis),st=slGet(P,vis)||{},r=[...(st.range||['',''])];r[+d.i]=t.value;slSet(P,vis,{range:r});dirty();render(true);return}
  if(d.a==='slrel'){const vis=P.visuals.find(x=>x.id===d.vis);slSet(P,vis,{rel:t.value});dirty();render(true);return}
  if(d.a==='ret'&&R.relEdit){const side=d.side,T=M.tables[t.value];R.relEdit[side]={table:t.value,cols:R.relEdit[side].cols.map((c,i)=>T.cols.some(x=>x.name===c)?c:(T.cols[i]||T.cols[0]).name)};render(true);return}
  if(d.a==='rep'&&R.relEdit){R.relEdit[d.side].cols[+d.i]=t.value;render(true);return}
  if(t.id==='edFmt'&&ed){ed.fmt=t.value;$('#edRes').innerHTML=edPreview();return}
  if(t.id==='edDec'&&ed){ed.dec=t.value;$('#edRes').innerHTML=edPreview();return}
  if(t.id==='edTable'&&ed){ed.table=t.value;render(true);return}
  if(d.a==='vimg'&&V&&t.files[0]){const f=t.files[0];if(f.size>4e6){toast('Pick an image under 4 MB');return}const r=new FileReader();r.onload=()=>{pushUndo();V.src=r.result;dirty();render(true)};r.readAsDataURL(f);return}
  let mut=true;
  if(d.a==='ve'&&V){pushUndo('ve'+d.k);let val=num(t);if(['top','pw'].includes(d.k))val=+val||0;V[d.k]=val;if(d.k==='field'||d.k==='style'){if(V.type==='slicer')slSet(P,V,null);if(R.sel[P.id]?.vis===V.id)R.sel[P.id]=null}}
  else if(d.a==='vb'&&V){pushUndo('vb'+d.k);V[d.k]=t.checked}
  else if(d.a==='vf'&&V){pushUndo('vf'+d.k);V.fmt=V.fmt||{};V.fmt[d.k]=t.type==='checkbox'?t.checked:num(t)}
  else if(d.a==='vpos'&&V){pushUndo('vpos'+d.k);V[d.k]=Math.max(d.k==='w'?40:d.k==='h'?24:0,+t.value||0)}
  else if(d.a==='pf'){pushUndo('pf'+d.k);P.fmt=P.fmt||{};P.fmt[d.k]=num(t)}
  else if(d.a==='tf'){pushUndo('tf'+d.k);M.theme[d.k]=t.type==='checkbox'?t.checked:num(t)}
  else if(d.a==='tpal'){pushUndo('tpal'+d.i);M.theme.palette[+d.i]=t.value}
  else if(d.a==='tpreset'){if(!t.value)return;pushUndo();const cur=M.theme.currency;M.theme=themeFrom(t.value);M.theme.currency=cur}
  else if(d.a==='pgsize'){if(t.value==='custom')return;pushUndo();const[w,h]=t.value.split('x').map(Number);P.cw=w;P.ch=h}
  else if(d.a==='pgdim'){pushUndo('pgdim'+d.k);P[d.k]=clamp(+t.value||0,d.k==='cw'?320:240,d.k==='cw'?4000:8000)}
  else if(d.a==='pghide'){pushUndo();P.hidden=t.checked;if(!t.checked)P.tooltip=false}
  else if(d.a==='pgtip'){pushUndo();P.tooltip=t.checked;if(t.checked)P.hidden=true}
  else if(t.id==='pgName'){pushUndo('pgname');P.name=t.value.trim()||P.name}
  else if(d.a==='snap'){R.snap=t.checked;mut=false}
  else if(d.a==='gridsz'){R.grid=+t.value;mut=false}
  else if(d.a==='ctype'){setType(M.tables[d.t],d.c,t.value);undoS.length=0}
  else if(d.a==='mem'){pushUndo();tog(S.member[d.u],d.g)}
  else if(d.a==='rname'){pushUndo();role(d.r).name=t.value}
  else if(t.id==='secCol'){pushUndo();S.col=t.value;S.map=Object.fromEntries(S.groups.map(g=>[g,new Set()]));S.roles.forEach(r=>r.fixed.clear())}
  else return;
  if(mut)dirty();render(true)});
let inT;
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;
  if(d.a==='cq'){R.cq=t.value;clearTimeout(inT);inT=setTimeout(()=>render(true),150);return}
  if(dataInput(d.a,d,t))return;
  if(t.id==='fx'&&ed){ed.expr=t.value;$('#edRes').innerHTML=edPreview();return}
  if(t.type==='range'){const o=t.closest('label')?.querySelector('.rv');if(o)o.textContent=t.value}
  if(d.a==='vtext'){const V=selVis();if(!V)return;clearTimeout(inT);inT=setTimeout(()=>{pushUndo('vtext');V.text=t.value;dirty();render(true)},280);return}
  if(d.a==='slq'){R.slq[d.vis]=t.value;clearTimeout(inT);inT=setTimeout(()=>render(true),160);return}
  if(d.a==='sltext'){const P=page(R.page),vis=P.visuals.find(x=>x.id===d.vis);clearTimeout(inT);inT=setTimeout(()=>{slSet(P,vis,{text:t.value.trim()});dirty();render(true)},300)}});
document.addEventListener('toggle',e=>{const el=e.target;if(el.classList?.contains('fsec')&&el.dataset.s)R.open[el.dataset.s]=el.open},true);
const inField=t=>!!t.closest?.('input,textarea,select,[contenteditable=true]');
document.addEventListener('keydown',e=>{const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase(),fieldFocus=inField(e.target);
  if(e.key==='Escape'){if(R.vmenu){R.vmenu=null;render(true);return}if(R.dd){R.dd=null;render(true);return}if(R.pub&&!R.locked){R.pub=false;render(true);return}if(R.relEdit&&R.view==='model'){R.relEdit=null;render(true);return}if(R.editVis){R.editVis=null;render(true);return}}
  if(e.key==='Enter'&&e.target.id==='renameT'){document.querySelector('[data-a=ren2]')?.click();return}
  if(e.key==='Enter'&&(e.target.id==='newUser'||e.target.id==='newGroup')){document.querySelector(`[data-a=${e.target.id==='newUser'?'adduser':'addgroup'}]`)?.click();return}
  if(mod&&!NATIVE){if(k==='s'){e.preventDefault();saveProject(e.shiftKey);return}if(k==='o'){e.preventDefault();openProjectDialog();return}if(!fieldFocus&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}if(!fieldFocus&&k==='y'){e.preventDefault();redo();return}}
  if(fieldFocus||R.view!=='report'||!R.edit||R.mode!=='web')return;const P=page(R.page),v=selVis();
  if(mod&&k==='v'&&R.clip){e.preventDefault();pushUndo();R.editVis=cloneVisual(P,JSON.parse(R.clip),24,24).id;dirty();render(true);return}
  if(!v)return;
  if(e.key.startsWith('Arrow')){e.preventDefault();pushUndo('nudge');const s=e.shiftKey?10:1;if(e.key==='ArrowLeft')v.x=Math.max(0,v.x-s);if(e.key==='ArrowRight')v.x=Math.min(P.cw-v.w,v.x+s);if(e.key==='ArrowUp')v.y=Math.max(0,v.y-s);if(e.key==='ArrowDown')v.y=Math.min(P.ch-v.h,v.y+s);dirty();render(true);return}
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();runCmd('vdel');return}
  if(mod&&k==='d'){e.preventDefault();runCmd('vdup');return}
  if(mod&&k==='c'&&!String(window.getSelection?.()||'')){R.clip=JSON.stringify(v);toast('Visual copied')}});
let dragN=0;
document.addEventListener('dragenter',e=>{if([...(e.dataTransfer?.types||[])].includes('Files')){dragN++;document.body.classList.add('dragging')}});
document.addEventListener('dragleave',()=>{if(--dragN<=0){dragN=0;document.body.classList.remove('dragging')}});
document.addEventListener('dragover',e=>{if([...(e.dataTransfer?.types||[])].includes('Files'))e.preventDefault()});
document.addEventListener('drop',e=>{dragN=0;document.body.classList.remove('dragging');const fs=[...(e.dataTransfer?.files||[])];if(!fs.length)return;e.preventDefault();importFiles(fs)});
window.addEventListener('beforeprint',()=>{if(R.view!=='report'||R.mode!=='print'){R.view='report';R.mode='print';R.edit=false;render()}});
$('#work').addEventListener('scroll',()=>{if(R.dd){R.dd=null;render(true)}},{passive:true});
if(NATIVE){NATIVE.onMenu(c=>{if(c==='undo'||c==='redo'){if(inField(document.activeElement||document.body))document.execCommand(c);else c==='undo'?undo():redo();return}if(c.startsWith('view:')){setView(c.slice(5));render();return}runCmd(c)});
  NATIVE.onOpenPath(o=>openProjectText(o.text,o.path,o.path))}

/* ================= start ================= */
(async()=>{if(window.JUSTBI_SERVER||window.JUSTBI_FOLDER){ro.observe($('#work'));return srvBoot()}
  if(window.JUSTBI_PUBLISHED){try{const o=JSON.parse($('#justbi-project').textContent);fromJSON(o);const pv=o.published?.viewer;viewer=pv&&pv!=='author'&&S.users.some(u=>u.id===pv)?pv:'author'}catch(e){console.error(e);M=blankModel();S=blankSec();resetView()}R.pub=true;R.locked=true;R.view=CW().sections.reduce((n,s)=>n+s.tiles.filter(t=>t.ok&&!t.hidden).length,0)>1?'contents':'report';if(location.hash)applyHash();render();ro.observe($('#work'));return}
  let o=null;try{const s=await kv('project');if(s)o=JSON.parse(s)}catch(e){}
  try{if(o&&!(o.model?.name==='Fees sample'&&JSON.stringify(o.sec||{}).includes('Jersey'))){fromJSON(o);setStatus('Restored your last session')}else loadSample()}catch(e){console.error(e);loadSample()}setView('contents');if(location.hash&&location.hash!=='#/')applyHash();render();ro.observe($('#work'))})();
