'use strict';
const docs=[
 ['qt','报价单','Quotation','FileText'],['pi','形式发票 (PI)','Proforma Invoice','Files'],
 ['sc','销售合同','Sales Contract','FilePenLine'],['ci','商业发票','Commercial Invoice','ReceiptText'],
 ['pl','装箱单','Packing List','Package'],['cd','报关资料草稿','Customs Declaration Draft','ClipboardCheck']
];
const groups={
 seller:['卖方','卖方资料','Building2'],file:['文件','文件信息','Files'],buyer:['买方','买方资料','Users'],
 goods:['商品','商品明细','Package'],trade:['贸易','贸易与运输','Ship'],bank:['银行','银行信息','Landmark'],customs:['报关','报关资料','ClipboardList']
};
const themes={
 navy:['海军蓝','#1c416d','#ebf2fa'], green:['森林绿','#145343','#e9f4f0'],
 red:['酒红色','#7c2941','#faedf0'],black:['炭灰色','#333b46','#eff1f4']
};
const defaults={theme:'navy',style:'modern',first:'qt',width:'normal',grid:true,remember:true,font:100};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10);
const copy=obj=>structuredClone(obj);
const day=(offset=0,start=new Date())=>{
 const dt=new Date(start); dt.setDate(dt.getDate()+offset);
 return [dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-');
};
const nums=base=>Object.fromEntries(['qt','pi','sc','ci'].map(k=>[k,base?k.toUpperCase()+'-'+base:'']));
const fields={
 seller:[
  ['name','公司名称（英文）','full'],['cn','公司名称（中文）','full'],['logo','公司 Logo','image'],
  ['address','公司地址','area'],['contact','联系人'],['tel','联系电话'],['email','电子邮箱','full'],['credit','统一社会信用代码','full']
 ],
 file:[['qt','报价单编号'],['pi','PI 编号'],['sc','合同编号'],['ci','商业发票编号'],['date','签发日期','date'],['valid','报价有效期至','date'],['currency','币种','list',['USD','EUR','CNY','GBP','JPY','CAD','AUD','HKD','SGD','AED','CHF','INR','KRW','RUB','MYR','THB','BRL','MXN','SAR','NZD','ZAR']],['po','客户订单号（PO）']],
 buyer:[['name','公司名称','full'],['address','公司地址','area'],['contact','联系人'],['tel','联系电话'],['email','电子邮箱','full'],['country','国家 / 地区','full'],['consignee','收货人及地址（留空同买方）','area']],
 goods:[
  ['name','商品名称','full'],['qty','数量','number'],['unit','单位','list',['PCS','SETS','KG','M','PAIRS','BOXES','CTNS','ROLLS','TONS','L']],['price','单价','number'],['model','型号'],['spec','规格','full'],['remark','商品备注','full'],['image','商品图片','image'],
  ['pack','包装方式','full'],['marks','唛头'],['kind','包装种类','list',['Carton','Case','Pallet','Wooden Case','Bag','Drum','Roll','Bundle','Crate','Box']],['packages','件数 / 箱数','int'],['dim','单箱尺寸 (cm)'],['gross','总毛重 (kg)','number'],['net','总净重 (kg)','number'],['volume','总体积 (CBM)','number'],
  ['hs','HS 编码'],['origin','原产国'],['source','境内货源地','full'],['factory','生产商','full'],['elements','规格与申报要素','area']
 ],
 trade:[
  ['term','贸易术语','list',['FOB','CIF','CFR','EXW','FCA','CPT','CIP','DAP','DDP','DPU','FAS']],['place','指定地点'],['from','起运港'],['to','目的港'],
  ['method','运输方式','list',['BY SEA','BY AIR','BY RAIL','BY ROAD','BY EXPRESS','MULTIMODAL']],['moq','最小起订量 (MOQ)'],
  ['delivery','交货期','full'],['payment','付款条款','area'],['insurance','保险条款','full'],['terms','合同补充条款','area'],
  ['freight','运费','number'],['premium','保费','number'],['extra','杂费','number'],['discount','折扣金额','number']
 ],
 bank:[['beneficiary','收款人','full'],['name','开户行','full'],['address','银行地址','area'],['account','银行账号','full'],['swift','SWIFT / BIC','full'],['more','中转行 / 其他说明','area']],
 customs:[
  ['no','海关编号'],['record','备案号'],['date','出口日期','date'],['port','出境关别'],['producer','生产销售单位（留空同卖方）','full'],['transport','运输方式','list',['水路运输','航空运输','铁路运输','公路运输','邮件运输','其他运输']],['vessel','运输工具及航次'],['bill','提运单号'],['destination','指运港'],['mode','监管方式'],['tax','征免性质'],['country','运抵国（地区）'],['partner','贸易国（地区）'],['exemption','征免'],['attachments','随附单证','full'],['notes','标记唛码及备注','area']
 ]
};
const blank=key=>Object.fromEntries(fields[key].map(([k])=>[k,'']));
function product(){
 return {...blank('goods'),unit:'PCS',kind:'Carton',custom:{}};
}
function newData(base,seller){
 return {seller:copy(seller||blank('seller')),file:{...blank('file'),base,...nums(base),date:day(),valid:day(30),currency:'USD',forever:false,extras:[]},buyer:blank('buyer'),goods:{items:[product()],columns:[]},trade:{...blank('trade'),include:false},bank:blank('bank'),customs:blank('customs')};
}
// The sample company uses its own simple, editable logo.
function sampleLogo(){
 const canvas=document.createElement('canvas');canvas.width=240;canvas.height=212;
 const g=canvas.getContext('2d'); g.scale(2,2);
 for(const [color,d] of [
  ['#173d73','M9 85 51 9 93 85 68 85 51 53 33 85Z'],
  ['#3488e8','M60 28 72 6 115 85 90 85Z'],
  ['#56b2ea','M4 98 Q34 72 72 86 T117 85 Q96 105 53 95 Q26 88 4 98']
 ]){g.fillStyle=color;g.fill(new Path2D(d))}
 return canvas.toDataURL();
}
function sample(){
 const d=newData(day().slice(0,4)+'-001');
 Object.assign(d.seller,{name:'Hangzhou Haishang Minghui Trading Co., Ltd.',cn:'杭州海上明辉贸易有限公司',logo:sampleLogo(),address:'No. 88, Jiangnan Avenue, Binjiang District, Hangzhou, China',contact:'Sales Department',tel:'+86 571 8888 8888',email:'sales@example.com',credit:'91330100EXAMPLE001'});
 Object.assign(d.buyer,{name:'Global Trading GmbH',address:'12 Market Street, Hamburg, Germany',contact:'Purchasing Department',tel:'+49 40 1234 5678',email:'purchasing@example.com',country:'Germany'});
 const item={...product(),name:'Industrial LED Flood Light',model:'FL-200W',spec:'200W / 5000K / IP66',qty:'100',price:'48.50',remark:'Neutral packing',hs:'9405429000',source:'33029 宁波其他 / Other Ningbo Areas',elements:'No brand, outdoor lighting, 200W',origin:'China',factory:'Ningbo Example Lighting Factory',pack:'Export Carton',marks:'N/M',packages:'10',dim:'60 × 40 × 35',gross:'520',net:'480',volume:'0.84'};
 d.goods.items=[item,{...copy(item),name:'LED High Bay Light',model:'HB-150W',spec:'150W / 4000K / IP65',qty:'50',price:'62.00',packages:'5',dim:'50 × 40 × 40',gross:'185',net:'160',volume:'0.4',elements:'No brand, factory lighting, 150W'}];
 Object.assign(d.trade,{term:'FOB',place:'Ningbo',from:'Ningbo, China',to:'Hamburg, Germany',method:'BY SEA',delivery:'30 days after receipt of deposit',moq:'100 PCS',payment:'30% deposit by T/T, 70% balance before shipment',insurance:'To be effected by the buyer'});
 Object.assign(d.bank,{beneficiary:d.seller.name,name:'Example Bank Hangzhou Branch',address:'No. 99 Finance Road, Hangzhou, China',account:'0000 0000 0000 0000',swift:'EXAMPLE0XXX'});
 Object.assign(d.customs,{transport:'水路运输',mode:'一般贸易',tax:'一般征税',exemption:'照章征税',attachments:'发票、装箱单 / Invoice, Packing List'});
 return d;
}
function initialState(){
 const data=sample(),id=uid();
 return {version:1,active:id,last:'qt',settings:{...defaults},hidden:[],files:[{id,name:'示例 · 照明产品出口订单',data,updated:Date.now()}],memories:[{id:uid(),key:'seller',name:data.seller.name,data:copy(data.seller)}]};
}
const visible=(hidden,g,k)=>!hidden.includes(g+'.'+k);
function viewData(data,hidden){
 if(!hidden.length)return data;
 const d=copy(data);
 for(const path of hidden){
  const [g,k]=path.split('.');
  if(g==='goods') d.goods.items.forEach(row=>row[k]='');
  else d[g][k]='';
 }
 return d;
}
const num=n=>Number.isFinite(+n)?+n:0;
// Multiply decimal strings first so unit prices such as 1.005 round like Excel ROUND.
function cents(q,p){
 const parts=[q,p].map(v=>String(v||0).split('.'));
 if(parts.some(([a,b=''])=>!/^\d*$/.test(a+b)))return Math.round(num(q)*num(p)*100);
 const [x,y]=parts.map(([a,b=''])=>BigInt((a+b)||0));
 const scale=10n**BigInt(parts.reduce((v,[,b=''])=>v+b.length,0));
 return Number((x*y*100n+scale/2n)/scale);
}
function totals(d){
 const items=d.goods.items, trade=d.trade;
 const parts=items.map(p=>cents(p.qty,p.price));
 const fees=[['freight','Freight'],['premium','Insurance'],['extra','Other charges'],['discount','Discount']].filter(([k])=>num(trade[k])&&(k==='discount'||trade.include)).map(([k,name])=>[name,cents(1,trade[k])*(k==='discount'?-1:1)]);
 const amount=(parts.reduce((s,n)=>s+n,0)+fees.reduce((s,[,n])=>s+n,0))/100;
 const sum=k=>+items.reduce((s,p)=>s+num(p[k]),0).toFixed(6);
 return {amount,fees,parts,qty:sum('qty'),packages:sum('packages'),net:sum('net'),gross:sum('gross'),volume:sum('volume')};
}
const money=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const decimal=n=>num(n).toLocaleString('en-US',{maximumFractionDigits:8});
const colName=i=>i>=26?colName(Math.floor(i/26)-1)+String.fromCharCode(i%26+65):String.fromCharCode(65+i);
