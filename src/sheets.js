'use strict';
const measuring=document.createElement('canvas').getContext('2d');
const joinText=(items,sep='   ' )=>items.filter(Boolean).join(sep);
const prefix=(key,val)=>val?key+val:'';
function measure(cell,width,serif){
 if(!cell.text)return 0;
 measuring.font=`${cell.bold?'bold ':''}${cell.size}px ${serif?'"Times New Roman"':'Arial'}, "Microsoft YaHei"`;
 const limit=Math.max(2,width-cell.padding*2-3);
 let lines=0;
 for(const part of cell.text.split('\n')){
  lines++;
  if(measuring.measureText(part).width<=limit) continue;
  let line=0;
  for(const word of part.match(/[\x21-\x7E]+|\s|./gu)||[]){
   const w=measuring.measureText(word).width;
   if(line&&line+w>limit){lines++;line=0}
   if(w>limit){
    for(const ch of word){
     const n=measuring.measureText(ch).width;
     if(line&&line+n>limit){lines++;line=0}
     line+=n;
    }
   }else if(line||word.trim())line+=w;
  }
 }
 return Math.ceil(cell.size*1.35*lines)+12;
}
function makeSheet(doc,data,settings,hidden=[]){
 const d=viewData(data,hidden);
 const {seller:s,buyer:b,goods:{items,columns},file:f,trade:t,bank,customs:c}=d;
 const totalsNow=totals(d);
 const show=k=>visible(hidden,'goods',k);
 const [,accent,soft]=themes[settings.theme],serif=settings.style==='classic',compact=settings.style==='compact';
 const ccy=f.currency, ship=joinText([prefix('From ',t.from),prefix('to ',t.to)],' ');
 const term=joinText([t.term,t.place],' '),fullTerm=joinText([term,ship],'  ·  ');
 const hasImage=items.some(p=>p.image);
 const variable=columns.map(x=>['field_'+x.id,x.name.toUpperCase(),100]);
 const baseCols=[['no','NO.',60],...(hasImage?[['image','PHOTO',90]]:[]),['name','DESCRIPTION',166],...(show('spec')||show('model')?[['spec','SPECIFICATION',184]]:[]),['qty','QTY',70],...variable,['unit','UNIT',72],['price','UNIT PRICE',105],['amount','AMOUNT',122],...(show('remark')?[['remark','REMARK',132]]:[])];
 const packingCols=[['no','NO.',58],['marks','SHIPPING MARKS',98],['name','DESCRIPTION OF GOODS',183],['dim','SIZE (CM)',110],['packages','PACKAGES',92],['qty','QUANTITY',92],['gross','G.W. (KG)',80],['net','N.W. (KG)',105],['volume','VOLUME (CBM)',116],...variable].filter(([key])=>show(key));
 const cdCols=[['no','项号',60],['hs','商品编码',112],['name','商品名称及规格型号',176],['qty','数量及单位',93],['price','单价',82],['amount','总价 / 币制',100],['origin','原产国',88],['country','最终目的国',102],['source','境内货源地',130],['exemption','征免',88],['elements','申报要素',162]].filter(([k])=>show(k));
 const cols=doc==='cd'?cdCols:doc==='pl'?packingCols:baseCols;
 const n=cols.length, widths=cols.map(a=>a[2]),rows=[];
 // Preserve usable page proportions when optional columns have been hidden.
 const stretch=Math.max(1,(doc==='cd'?1140:890)/widths.reduce((a,b)=>a+b,0));
 widths.forEach((v,i)=>{widths[i]=Math.round(v*stretch)});
 const idx=k=>cols.findIndex(a=>a[0]===k);
 const ref=(key,i)=>colName(idx(key))+i;
 const landscape=doc==='cd'||widths.reduce((x,y)=>x+y)>1100;
 const cell=(text,opts)=>({text:String(text??''),...opts});
 function row(h,cells,group,repeat=false,itemIndex){
  let x=0,height=compact?Math.ceil(h*.86):h;
  const spans=[];
  for(const cell of cells){
   cell.size=+( (cell.size||14)*settings.font/100 ).toFixed(2);
   cell.padding??=10;
   const end=x+(cell.span||1);
   const width=widths.slice(x,end).reduce((a,b)=>a+b,0);
   spans.push(width);
   height=Math.max(height,measure(cell,width,serif));x=end;
  }
  if(x!==n)throw Error('无效的单据列数');
  if(height<510||repeat){
   rows.push({height,cells,group,repeat,itemIndex});
   return;
  }
  // Excel caps row height. Keep oversized notes readable in continuation rows.
  const pending=cells.map(c=>Array.from(c.text));
  let first=true;
  do{
   let size=0;
   const next=cells.map((c,i)=>{
    const characters=pending[i];
    const piece=first?{...c}:{...c,image:undefined,num:undefined,formula:undefined};
    let lo=1,hi=characters.length;
    while(lo<hi){
     const mid=Math.ceil((lo+hi)/2);
     piece.text=characters.slice(0,mid).join('');
     if(measure(piece,spans[i],serif)<=475)lo=mid;
     else hi=mid-1;
    }
    if(lo<characters.length&&/\w/.test(characters[lo-1])&&/\w/.test(characters[lo])){
     const space=characters.lastIndexOf(' ',lo-1);
     if(space>lo*.8)lo=space+1;
    }
    piece.text=characters.splice(0,lo).join('');
    size=Math.max(size,measure(piece,spans[i],serif));
    return piece;
   });
   rows.push({height:Math.max(first?h:34,size),cells:next,group,itemIndex});
   first=false;
  }while(pending.some(a=>a.length));
 }
 const centered={align:'center'},right={align:'right'},strong={bold:true,color:accent};
 const label={bold:true,bg:'#f5f8fc',color:'#293e57'};
 const full=(text,opts={},group='file',h=36)=>row(h,[cell(text,{span:n,...opts})],group);
 const banner=(name,group)=>full(name,{...strong,bg:soft},group,36);
 const pair=(title,value,group='trade',always=false)=>{
  if(value||always) row(37,[cell(title,{...label,span:2}),cell(value,{span:n-2})],group);
 };
 const numeric=(num,opts={})=>cell(num===''?'':decimal(num),{...(num!==''?{num:+num}:{}),...centered,padding:5,...opts});
 const cash=(v,opts={})=>cell(v===''?'':(+v===+num(v).toFixed(2)?money(+v):decimal(v)),{
  ...right,...(v!==''?{num:+v,format:'#,##0.00######'}:{}),...opts});
 const specs=p=>joinText([p.model,p.spec],' / ');
 const head=()=>row(38,cols.map(([,text])=>cell(text,{...centered,padding:4,bg:accent,bold:true,color:'#ffffff',size:12.5})),'goods',true);
 const netRoute=joinText([t.method,ship],'  ·  ');
 const contact=joinText([prefix('Tel: ',s.tel),prefix('Email: ',s.email),prefix('Contact: ',s.contact)],'     |     ');
 function letterhead(){
  const logo=s.logo?[cell('',{image:s.logo,padding:4,border:'none'})]:[];
  row(logo.length?59:49,[...logo,cell(s.name||s.cn,{span:n-logo.length,...strong,size:23,border:'none',align:logo.length?'left':'center',padding:7})],'seller');
  const muted={...centered,size:13.5,color:'#45576b',border:'none'};
  if(s.address) full(s.address,muted,'seller',28);
  if(contact) full(contact,muted,'seller',32);
  full(docs.find(i=>i[0]===doc)[2].toUpperCase(),{...centered,...strong,size:25,border:'both'},'file',55);
 }
 function buyerHead(){
  const number=doc==='qt'?'Quotation No.':doc==='pi'?'PI No.':'Invoice No.';
  const att=joinText([prefix('Attn: ',b.contact),prefix('Tel: ',b.tel),prefix('Email: ',b.email)],'   ');
  const info=[
   [(doc==='ci'?'Invoice To: ':'To: ')+b.name,number,doc==='pl'?f.ci:f[doc]],
   [b.address,'Date',f.date],
   [doc==='pl'?att:prefix('Email: ',b.email),doc==='pl'?'PO No.':'Currency',doc==='pl'?f.po:ccy]
  ];
  if(doc==='ci') info.push([joinText([term,t.payment],'  ·  '),'Origin',[...new Set(items.map(p=>p.origin).filter(Boolean))].join(', ')]);
  info.forEach(([a,k,v],i)=>{
   if(!v&&i===2&&doc==='pl'){if(a)full(a,{},'buyer');return}
   const target=i===3?'goods':'file';
   row(37,[cell(a,{span:n-2,bold:i===0,target:i===3?'trade':'buyer'}),cell(k,{...label,size:13.5,target}),cell(v,{size:13.5,target})],'buyer');
  });
  if(doc!=='pl'&&f.po)pair('Purchase Order',f.po,'file');
  if(doc==='qt')for(const entry of f.extras)pair(entry.name,entry.value,'file',true);
  if(doc!=='qt')pair('Consignee',b.consignee,'buyer');
 }
 function sales(){
  head();const start=rows.length+1;
  items.forEach((p,i)=>{
   const r=rows.length+1;
   const values={
    no:numeric(i+1),image:cell('',{image:p.image,padding:4}),
    name:cell(p.name,{...centered,padding:8}),spec:cell(specs(p),{...centered,padding:6}),qty:numeric(p.qty),unit:cell(p.unit,{...centered,padding:4}),price:cash(p.price),
    amount:cash(totalsNow.parts[i]/100,{formula:`ROUND(${ref('qty',r)}*${ref('price',r)},2)`}),
    remark:cell(p.remark,{...centered,padding:5})
   };
   row(hasImage?80:58,cols.map(([k])=>values[k]||cell(p.custom[k.slice(6)],centered)),'goods',false,i);
  });
  const a=idx('amount'),rest=n-a-1;
  for(const [name,value] of totalsNow.fees)row(34,[cell(name,{...right,span:a}),cash(value/100),...(rest?[cell('',{span:rest})]:[])],'trade');
  const sumStyle={...right,...strong,bg:soft,size:15};
  const formula=`ROUND(SUM(${ref('amount',start)}:${ref('amount',rows.length)}),2)`;
  row(42,[cell(doc==='sc'?'CONTRACT VALUE':'TOTAL',{...sumStyle,span:n-2}),cell(ccy,{...sumStyle,...centered}),cash(totalsNow.amount,{...sumStyle,formula,size:16})],'goods');
 }
 function packing(){
  pair('Shipment',netRoute);
  head();const start=rows.length+1;
  const units=[...new Set(items.map(p=>p.unit))];
  items.forEach((p,i)=>{
   const values={no:numeric(i+1),marks:cell(p.marks,centered),name:cell(joinText([p.name,specs(p),p.pack],'\n'),centered),dim:cell(p.dim,centered),packages:numeric(p.packages),qty:numeric(p.qty),gross:numeric(p.gross),net:numeric(p.net),volume:numeric(p.volume)};
   if(units.length>1)values.qty=cell(joinText([p.qty,p.unit],' '),centered);
   row(65,cols.map(([k])=>values[k]||cell(p.custom[k.slice(6)],centered)),'goods',false,i);
  });
  const end=rows.length;
  const firstNum=cols.findIndex(([k])=>k==='packages'||k==='qty');
  const style={...strong,bg:soft,...centered};
  row(42,[cell('TOTAL',{...style,span:firstNum,...right}),...cols.slice(firstNum).map(([k])=>
   k==='qty'&&units.length>1?cell('—',style):Object.hasOwn(totalsNow,k)?numeric(totalsNow[k],{...style,formula:`SUM(${ref(k,start)}:${ref(k,end)})`}):cell('',style))],'goods');
  const byType=(k,u)=>[...new Set(items.map(p=>p[u]))].map(type=>{
   const total=items.filter(p=>p[u]===type).reduce((a,p)=>a+num(p[k]),0);
   return joinText([decimal(total),type==='Carton'&&total!==1?'Cartons':type],' ');
  }).join(', ');
  if(show('packages'))pair('Total Packages',byType('packages','kind'),'goods');
  pair('Total Quantity',byType('qty','unit'),'goods');
 }
 function bankDetails(){
  const details=joinText([prefix('Beneficiary: ',bank.beneficiary),prefix('Bank: ',bank.name),prefix('Bank address: ',bank.address),prefix('Account No.: ',bank.account),prefix('SWIFT: ',bank.swift),bank.more],'\n');
  if(details){banner('BANK INFORMATION','bank');full(details,{},'bank',50)}
 }
 function customs(){
  const value=(...arr)=>arr.filter(Boolean).join(' / ');
  const exporter=joinText([s.cn||s.name,s.credit&&`(${s.credit})`],' ');
  const weight=k=>items.every(p=>p[k]!=='')?decimal(totalsNow[k]):'';
  full('CUSTOMS DECLARATION DRAFT  /  报关资料草稿',{...centered,...strong,size:25,border:'bottom'},'customs',56);
  full('仅供内部审核，未向海关申报。  For review only. Not an official customs declaration.',{...centered,color:'#945019',bg:'#fff7e7'},'customs',40);
  if(visible(hidden,'customs','no'))banner('海关编号  '+(c.no||'未填写'),'customs');
  const all=[
   ['境内发货人',exporter,'出口日期',c.date||f.date,'备案号',c.record],
   ['境外收货人',b.consignee||b.name,'运输方式',c.transport||t.method,'指运港',c.destination||t.to],
   ['生产销售单位',c.producer||exporter,'监管方式',c.mode,'征免性质',c.tax],
   ['合同协议号',f.sc,'贸易国（地区）',c.partner||b.country,'成交方式',t.term],
   ['运输工具及航次',c.vessel,'提运单号',c.bill,'出境关别',c.port],
   ['包装种类',[...new Set(items.map(p=>p.kind).filter(Boolean))].join(', '),'件数',weight('packages'),'运抵国（地区）',c.country||b.country],
   ['净重 (kg)',weight('net'),'毛重 (kg)',weight('gross'),'随附单证',c.attachments],
   ['运费',t.freight&&`${t.freight} ${ccy}`,'保费',t.premium&&`${t.premium} ${ccy}`,'杂费',t.extra&&`${t.extra} ${ccy}`]
  ];
  const keys=['seller.name','date','record','buyer.name','transport','destination','producer','mode','tax','file.sc','partner','trade.term','vessel','bill','port','goods.kind','goods.packages','country','goods.net','goods.gross','attachments','trade.freight','trade.premium','trade.extra'];
  const entries=[];
  all.forEach((v,j)=>{
   for(let pos=0;pos<3;pos++){
    const key=keys[3*j+pos],path=key.includes('.')?key:'customs.'+key;
    if(!hidden.includes(path))entries.push([v[pos*2],v[pos*2+1],path.split('.')[0]]);
   }
  });
  for(let i=0;i<entries.length;i+=3){
   const group=entries.slice(i,i+3);
   const spans=group.length===1?[2,n-2]:group.length===2?[1,Math.floor(n/2)-1,1,Math.ceil(n/2)-1]:
    n>=9?[2,n-8,2,1,1,2]:[1,n-5,1,1,1,1];
   row(42,group.flatMap(([k,v,target],j)=>[cell(k,{...label,span:spans[j*2],padding:6,target}),cell(v||'未填写',{span:spans[j*2+1],padding:6,target})]),'customs');
  }
  head();
  items.forEach((p,i)=>{
   const vals={no:i+1,hs:p.hs,name:value(p.name,specs(p)),qty:joinText([p.qty,p.unit],' '),price:p.price,amount:money(totalsNow.parts[i]/100)+' '+ccy,origin:p.origin,country:c.country||b.country,source:p.source,exemption:c.exemption,elements:p.elements};
   row(70,cols.map(([k])=>cell(vals[k]||'未填写',{padding:6,...centered})),'goods',false,i);
  });
  const factories=[...new Set(items.map(p=>p.factory).filter(Boolean))];
  if(factories.length)pair('生产商',factories.length===1?factories[0]:items.map((p,i)=>(i+1)+'. '+(p.factory||'未填写')).join(' / '),'goods');
  if(visible(hidden,'customs','notes'))pair('标记唛码及备注',c.notes||[...new Set(items.map(p=>p.marks).filter(Boolean))].join(', '),'customs');
  full('请逐项核对商品编码、数量、金额与申报要素。此草稿仅用于整理资料。',{size:13,color:'#536579'},'customs');
 }
 if(doc==='cd')customs();
 else{
  letterhead();
  if(doc==='sc'){
   pair('Contract No.',f.sc,'file',true);pair('Date',f.date,'file',true);pair('Purchase Order',f.po,'file');
   for(const [title,party,g] of [['SELLER',s,'seller'],['BUYER',b,'buyer']]){
    banner(title,g);pair('Company',party.name,g,true);pair('Address',party.address,g);
    pair('Contact',joinText([party.contact,party.tel,party.email],'   ·   '),g);
   }
   full('The Seller and the Buyer agree to the following goods, prices and terms.',{border:'none'},'trade',43);
  }else buyerHead();
  if(doc==='pl')packing();
  else{
   sales();
   if(doc==='ci')full(`SAY TOTAL: ${ccy} ${money(totalsNow.amount)} ONLY`,{},'goods',39);
   if(doc==='sc')banner('BUSINESS TERMS','trade');
   if(doc!=='ci'){pair('Delivery',t.delivery);pair('Trade Terms',fullTerm);pair('Payment',t.payment)}
   if(doc==='qt'){
    pair('MOQ',t.moq);
    if(visible(hidden,'file','valid'))pair('Valid Until',f.forever?'No expiry':f.valid,'file');
   }else{
    if(doc!=='pi')pair('Shipment',netRoute);
    if(doc==='sc'){pair('Insurance',t.insurance);pair('Additional Terms',t.terms)}
    bankDetails();
   }
  }
  if(doc==='ci'||doc==='sc'||doc==='pi'){
   const half=Math.floor(n/2);
   const sig={...strong,border:'top'};
   row(74,doc==='sc'?[cell('For the Seller',{...sig,span:half}),cell('For the Buyer',{...sig,span:n-half})]:[cell('Authorized Signature / Stamp',{...sig,span:n})],'seller');
  }
 }
 return {name:docs.find(i=>i[0]===doc)[2],widths,rows,accent,serif,landscape};
}
