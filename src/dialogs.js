'use strict';
let drawerMode='files',memoryGroup='buyer',findText='';
function showDialog(mode,title,icon,body,foot='',side='right'){
 drawerMode=mode;
 const el=$('#drawer');
 el.className=side+' '+mode;
 el.innerHTML=`<div class="modalHead"><h2 id="modalTitle">${ic(icon,20)}${esc(title)}</h2>${btn('close','X','','icon-only','关闭')}</div>
  <div class="modalBody">${body}</div>${foot?`<div class="modalFoot">${foot}</div>`:''}`;
 if(!el.open)el.showModal();
}
function request(title,html,ok,danger,parse){
 const el=$('#prompt');
 el.innerHTML=`<form><h2 id="promptTitle">${esc(title)}</h2>${html}<div class="modalFoot"><button type="button" class="secondary" id="cancelPrompt">取消</button><button type="submit" class="${danger?'danger':'primary'}">${esc(ok)}</button></div></form>`;
 return new Promise(resolve=>{
  let result=false;
  el.onclose=()=>resolve(result);
  el.querySelector('form').onsubmit=e=>{
   e.preventDefault();result=parse?parse(new FormData(e.target)):true;
   if(result)el.close();
  };
  $('#cancelPrompt').onclick=()=>el.close();el.showModal();
  const input=el.querySelector('input');if(input)input.select();
 });
}
const ask=(title,text,ok='确定',danger=false)=>request(title,`<p>${esc(text)}</p>`,ok,danger);
function nameInput(value,label){
 return `<div class="field"><label for="nameInput">${esc(label)}</label><input id="nameInput" required maxlength="100" name="name" value="${esc(value)}" pattern=".*\\S.*" autofocus></div>`;
}
const inputName=(title,value,label='名称')=>request(title,nameInput(value,label),'保存',false,f=>f.get('name').trim());
function getBase(){
 const year=day().slice(0,4);let seq=1;
 const taken=new Set(state.files.map(f=>f.data.file.base));
 while(taken.has(year+'-'+String(seq).padStart(3,'0')))seq++;
 return year+'-'+String(seq).padStart(3,'0');
}
async function createFile(duplicate){
 const orig=state.files.find(f=>f.id===duplicate),base=getBase();
 const options=await request(orig?'复制文件':'新建文件',
  nameInput(orig?orig.name+' - 副本':'订单 '+base,'文件名称')+
  (orig?`<label class="tick"><input type="checkbox" name="renew" checked>重新生成单据编号和日期</label>`:
  `<label class="tick"><input type="checkbox" name="seller">沿用当前卖方资料</label><p class="hint">新文件将使用编号 ${base}，其他订单资料留空。</p>`),
  orig?'复制并打开':'创建并打开',false,form=>Object.fromEntries(form));
 if(!options)return;
 const d=orig?copy(orig.data):newData(base,options.seller?data().seller:null);
 if(options.renew){
  Object.assign(d.file,{base,...nums(base),date:day(),valid:day(30)});
  d.customs.date='';
 }
 const id=uid();
 state.files.unshift({id,name:options.name.trim(),updated:Date.now(),data:d});
 docId=state.settings.first;switchFile(id);
 document.body.classList.remove('only-preview','no-panel');
 notify('已打开新文件');
}
function fileRow(entry){
 const active=state.active===entry.id;
 const hint=joinText([entry.data.file.base,entry.data.buyer.name],' · ');
 return `<div class="entry ${active?'selected':''}">
  <button type="button" class="record" data-do="open" data-val="${entry.id}">
   <strong>${esc(entry.name)}${active?'<small>当前</small>':''}</strong>
   <span>${esc(hint||'空白订单')}</span><span>${esc(new Date(entry.updated).toLocaleString('zh-CN',{hour12:false}))}</span></button>
  <div class="entryActions">${btn('rename','Pencil','','icon-only','重命名',entry.id)}${btn('duplicate','Copy','','icon-only','复制文件',entry.id)}${state.files.length>1?btn('delete','Trash2','','icon-only','删除文件',entry.id):''}</div></div>`;
}
function memoryRow(item){
 return `<div class="entry"><button type="button" class="record" data-do="loadMemory" data-val="${item.id}"><strong>${esc(item.name)}</strong></button>
  <div class="entryActions">${btn('loadMemory','', '载入','link','',item.id)}${btn('replaceMemory','Save','','icon-only','用当前资料更新',item.id)}${btn('removeMemory','Trash2','','icon-only','删除记忆',item.id)}</div></div>`;
}
function fileRows(){
 const list=state.files.filter(f=>[f.name,f.data.buyer.name,f.data.file.base,f.data.file.ci,f.data.file.qt,f.data.file.pi,f.data.file.sc].join(' ').toLowerCase().includes(findText.toLowerCase()));
 return list.map(fileRow).join('')||`<p class="empty">没有匹配的文件</p>`;
}
function openFiles(mode='files',g=memoryGroup){
 memoryGroup=g;
 const files=mode==='files';
 const tabs=`<div class="tabs">${btn('files','Files','我的文件',files?'chosen':'')}${btn('memories','Bookmark','常用资料',files?'':'chosen')}</div>`;
 const records=state.memories.filter(e=>e.key===g);
 const body=files?
  `<div class="actionBar"><input id="searchFiles" placeholder="搜索文件名、买方或编号" aria-label="搜索文件" value="${esc(findText)}">${btn('new','Plus','新建文件','primary')}</div>
   <div id="entries">${fileRows()}</div>
   <p class="hint">每个文件包含一整套六份单据。资料自动保存在本机当前浏览器中，换设备或清理浏览器前请先备份。</p>`:
  `<div class="field"><label for="reuseSelect">资料类别</label><select id="reuseSelect">${Object.keys(groups).map(k=>`<option value="${k}" ${g===k?'selected':''}>${groups[k][1]}</option>`).join('')}</select></div>
   <div class="splitLine"><h3>已保存的${groups[g][1]}</h3>${btn('saveMemory','BookmarkPlus','保存当前资料','soft')}</div>
   <div id="entries">${records.map(memoryRow).join('')||'<p class="empty">还没有保存过这类资料</p>'}</div>
   <p class="hint">保存的是当前文件的「${groups[g][1]}」。载入只会替换这一组，其他资料保持原样。</p>`;
 showDialog(mode,'文件与记忆','FolderOpen',tabs+body,btn('backup','Download','备份全部','secondary')+btn('import','FileUp','导入备份','secondary'),'left');
}
function fieldSettings(){
 const content=Object.entries(fields).map(([g,defs])=>{
  const checks=defs.filter(([k])=>!requiredFields.includes(g+'.'+k));
  return `<section class="choices"><h3>${groups[g][1]}</h3><div class="options">
  ${checks.map(([k,label])=>`<label class="tick"><input type="checkbox" data-field="${g}.${k}" ${isVisible(g,k)?'checked':''}>${esc(label.split('（留空')[0])}</label>`).join('')}</div></section>`;
 }).join('');
 showDialog('fields','字段配置','SlidersHorizontal','<p class="note">勾选需要使用的字段。隐藏后，所有文件的录入、预览与导出都会略过该字段，已填内容会保留。</p>'+content,
  btn('resetFields','RotateCcw','显示全部','link')+'<i></i>'+btn('close','Check','完成','primary'));
}
function appearance(){
 const s=state.settings;
 const select=(key,label,options)=>`<div class="field"><label for="s-${key}">${label}</label><select id="s-${key}" data-setting="${key}">${options.map(([k,v])=>`<option value="${k}" ${s[key]===k?'selected':''}>${v}</option>`).join('')}</select></div>`;
 const yesNo=(key,label)=>`<label class="tick"><input type="checkbox" data-setting="${key}" ${s[key]?'checked':''}>${label}</label>`;
 showDialog('appearance','外观设置','Palette',`<h3>单据模板</h3><p class="hint">模板颜色、排版和字号同步应用于预览、PDF 和 Excel。</p>
  <div class="swatches">${Object.entries(themes).map(([key,[label,color]])=>`<button data-do="theme" data-val="${key}" class="swatch ${s.theme===key?'on':''}"><i style="background:${color}"></i>${label}${ic('Check',16)}</button>`).join('')}</div>
  <div class="grid">${select('style','模板风格',[['modern','现代商务'],['classic','经典衬线'],['compact','紧凑排版']])}${select('font','单据字号',[90,95,100,105,110,120].map(v=>[v,v+'%']))}</div>
  <hr><h3>工作台</h3>
  ${select('first','默认打开的单据',docs)}
  ${select('width','录入区宽度',[['narrow','紧凑'],['normal','标准'],['wide','宽版']])}
  ${yesNo('grid','预览时显示 Excel 行号和列标')}
  ${yesNo('remember','优先恢复上次打开的单据')}`,
  btn('resetTheme','RotateCcw','恢复默认设置','link')+'<i></i>'+btn('close','Check','完成','primary'));
}
function helpDialog(){
 const paragraphs=[
  ['从一份订单开始','首次打开的是虚构示例。点击「新建文件」开始空白订单，或在「文件与记忆」复制已有订单，换上自己的公司、商品及银行信息。'],
  ['录入与联动','七组资料供六份单据共用。点击右侧表格中的行可返回对应的录入分组。统一编号会生成 QT、PI、SC、CI 四个编号，装箱单与商业发票共用 CI 编号。'],
  ['商品与装箱','每行商品的毛重、净重和体积均为该行合计。尺寸以厘米填写，可按长 × 宽 × 高和箱数计算总体积。自定义商品列会随报价单、形式发票、合同、商业发票和装箱单导出。'],
  ['金额与费用','每行货款按数量乘单价，四舍五入到两位小数，再汇总。变更币种不会换算金额。运费、保费和杂费是否计入总额可在贸易与运输中选择。'],
  ['复用与备份','点击分组右侧的书签保存常用资料，下次可按组载入。自动保存只在本机当前浏览器可用。完整备份含买卖双方、银行和图片等资料，请妥善保管。'],
  ['导出单据','点击 PDF 或 XLSX 旁的下拉箭头，可以选单张、发票和装箱单组合或全部六张。Excel 金额公式可随数量和单价重新计算。报关资料仅为草稿，导出前请核对各项内容。']
 ];
 showDialog('help','使用帮助','CircleHelp',paragraphs.map(([heading,body])=>`<section><h3>${heading}</h3><p>${body}</p></section>`).join(''),btn('check','ListChecks','检查当前资料','secondary')+btn('close','','知道了','primary'));
}
function checks(){
 const d=viewData(data(),state.hidden),problems=[];
 const issue=(g,text)=>problems.push([g,text]);
 for(const path of requiredFields){
  const [g,k]=path.split('.');
  if(g==='goods')continue;
  if(!String(d[g][k]).trim())issue(g,`请填写${groups[g][0]}${fields[g].find(a=>a[0]===k)[1]}`);
 }
 if(!d.file.forever&&d.file.valid&&d.file.valid<d.file.date)issue('file','报价有效期早于签发日期');
 if(!d.file.forever&&d.file.valid&&d.file.valid<day())issue('file','报价有效期已过');
 if(state.files.some(f=>f!==current()&&f.data.file.base===d.file.base&&d.file.base))issue('file','统一编号与其他文件重复');
 const missing=(g,k,v)=>isVisible(g,k)&&!String(v??'').trim();
 d.goods.items.forEach((p,i)=>{
  const add=msg=>issue('goods',`商品 ${i+1} · ${msg}`);
  if(!p.name.trim())add('请填写商品名称');
  if(num(p.qty)<=0||num(p.price)<=0||!p.unit.trim())add('请核对数量、单位和单价');
  if(p.net&&p.gross&&num(p.net)>num(p.gross))add('净重大于毛重');
  if(['net','gross','packages','volume'].some(k=>missing('goods',k,p[k])))add('装箱件数、重量或体积缺失');
  if(missing('goods','hs',p.hs))add('缺少 HS 编码');
 });
 if(totals(d).amount<0)issue('trade','折扣大于货款和费用之和');
 for(const [g,k,label] of [['trade','term','贸易术语'],['trade','payment','付款条款'],['trade','from','起运港'],['trade','to','目的港'],['bank','beneficiary','收款人'],['bank','account','收款账号'],['bank','name','开户行'],['customs','port','出境关别'],['customs','bill','提运单号']]){
  if(missing(g,k,d[g][k]))issue(g,'尚未填写'+label);
 }
 showDialog('check','导出前检查','ListChecks',`<p class="note">检查六份单据中的常见遗漏和数值关系。请结合本笔交易逐项核实。</p><h3>${problems.length?problems.length+' 条提示':'基础检查通过'}</h3>
 <div class="issues">${problems.map(([g,msg])=>btn('fix','CircleAlert',msg,'','',g)).join('')}</div>`,btn('close','','返回工作台','primary'));
}
function backup(){
 download(new Blob([JSON.stringify(state)],{type:'application/json'}),'TradeDocs_备份_'+day()+'.json');
 notify('已生成本地备份，请妥善保管');
}
function validateBackup(x){
 const fail=()=>{throw new Error('备份格式不正确，未修改工作台')};
 const checkId=id=>{if(typeof id!=='string'||!/^[a-z0-9]+$/i.test(id))fail()};
 const str=v=>{if(typeof v!=='string')fail()};
 const okImage=v=>{if(v&&!/^data:image\/png;base64,[\w+/]+=*$/.test(v))fail()};
 function group(g,v){
  if(!Object.hasOwn(groups,g)||!v)fail();
  if(g==='goods'){
   if(!Array.isArray(v.items)||!v.items.length||!Array.isArray(v.columns))fail();
   for(const a of v.columns){checkId(a.id);str(a.name)}
   for(const p of v.items){
    for(const [key] of fields.goods)str(p[key]);
    okImage(p.image);if(!p.custom||typeof p.custom!=='object')fail();
    Object.values(p.custom).forEach(str);
   }
  }else{
   for(const [key] of fields[g])str(v[key]);
   if(g==='seller')okImage(v.logo);
   if(g==='file'){
    str(v.base);if(!Array.isArray(v.extras))fail();
    for(const entry of v.extras){str(entry.name);str(entry.value)}
   }
  }
 }
 if(!x||x.version!==1||!Array.isArray(x.files)||!Array.isArray(x.memories)||!x.files.length)fail();
 for(const f of x.files){
  checkId(f.id);str(f.name);if(!Number.isFinite(f.updated))fail();
  for(const g of Object.keys(groups))group(g,f.data[g]);
 }
 for(const m of x.memories){checkId(m.id);str(m.name);group(m.key,m.data)}
 const s=x.settings,hasDoc=id=>docs.some(d=>d[0]===id);
 if(!x.files.some(f=>f.id===x.active)||!hasDoc(x.last)||!hasDoc(s.first)||!Object.hasOwn(themes,s.theme)||
   ![90,95,100,105,110,120].includes(s.font)||!['compact','classic','modern'].includes(s.style)||!['normal','narrow','wide'].includes(s.width))fail();
 if(!Array.isArray(x.hidden))fail();
 for(const key of x.hidden){const [g,k]=key.split('.');if(!Object.hasOwn(groups,g)||!fields[g].some(a=>a[0]===k)||requiredFields.includes(key)||key!==g+'.'+k)fail()}
}
async function importBackup(file){
 if(!file)return;
 try{
  const x=JSON.parse(await file.text());validateBackup(x);
  for(const f of x.files)for(const d of docs)makeSheet(d[0],f.data,x.settings,x.hidden);
  if(!await ask('恢复整份备份',`备份有 ${x.files.length} 个文件、${x.memories.length} 条常用资料。恢复会替换本机工作台全部内容，包括外观和字段设置。`,'替换并恢复',true))return;
  clearTimeout(pending);dirty=false;
  await tradeStore.save(x);state=x;saveError='';
  document.body.dataset.width=x.settings.width;
  docId=x.settings.remember?x.last:x.settings.first;switchFile(x.active);notify('已恢复备份');
 }catch(e){notify('导入失败，'+e.message,true)}
}
function settingsUpdate(){
 document.body.dataset.width=state.settings.width;
 updatePreview();save();
}
function dialogListeners(){
 $('#importData').onchange=e=>{importBackup(e.target.files[0]);e.target.value=''};
 const el=$('#drawer');
 el.onclick=e=>{
  if(e.target!==el)return;
  const r=el.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close();
 };
 el.oninput=e=>{
  if(e.target.id==='searchFiles'){findText=e.target.value;$('#entries').innerHTML=fileRows()}
 };
 el.onchange=e=>{
  const input=e.target,{field,setting}=input.dataset;
  if(input.id==='reuseSelect')openFiles('memories',input.value);
  if(field){
   if(input.checked)state.hidden=state.hidden.filter(p=>p!==field);else state.hidden.push(field);
   renderGroup(field.split('.')[0]);settingsUpdate();showAmount();
  }
  if(setting){
   state.settings[setting]=input.type==='checkbox'?input.checked:setting==='font'?+input.value:input.value;
   settingsUpdate();
  }
 };
}
async function dialogAction(action,val){
 const drawer=$('#drawer'),file=state.files.find(f=>f.id===val),mem=state.memories.find(m=>m.id===val),g=memoryGroup;
 switch(action){
  case 'close':drawer.close();break;
  case 'new':await createFile();break;
  case 'files':findText='';openFiles();break;
  case 'open':switchFile(val);break;
  case 'duplicate':await createFile(val);break;
  case 'rename':{
   const name=await inputName('重命名文件',file.name,'文件名称');if(!name)break;
   file.name=name;save();openFiles();break;
  }
  case 'delete':
   if(state.files.length<2||!await ask('删除文件',`删除「${file.name}」下的全部六份单据？此操作无法撤销。`,'删除',true))break;
   state.files=state.files.filter(f=>f!==file);
   if(val===state.active)switchFile(state.files[0].id);else{save();openFiles()}break;
  case 'reuse':openFiles('memories',val);break;
  case 'memories':openFiles('memories');break;
  case 'saveMemory':{
   const v=data()[g],hint=(g==='goods'?v.items[0].name:g==='file'?v.base:g==='trade'?v.term:v.name)||groups[g][1];
   const name=await inputName('保存'+groups[g][1],hint,'便于下次查找的名称');
   if(!name)break;
   const record=state.memories.find(m=>m.key===g&&m.name===name);
   if(record){
    if(!await ask('更新同名资料',`用当前文件的${groups[g][1]}覆盖「${name}」？`,'更新'))break;
    record.data=copy(v);
   }else state.memories.unshift({key:g,name,data:copy(v),id:uid()});
   save();openFiles('memories');notify('已保存常用资料');break;
  }
  case 'loadMemory':
   if(!await ask('载入'+groups[g][1],`用「${mem.name}」替换当前文件的${groups[g][1]}？其他分组会保留。`,'载入'))break;
   data()[g]=copy(mem.data);
   if(g==='goods'){compactCards.clear();expanded.clear()}
   changed(g);drawer.close();jump(g);notify('已载入'+groups[g][1]);break;
  case 'replaceMemory':
   if(await ask('更新常用资料',`将当前${groups[g][1]}保存到「${mem.name}」？`,'更新')){
    mem.data=copy(data()[g]);save();notify('已更新常用资料');
   }break;
  case 'removeMemory':
   if(await ask('删除常用资料',`删除「${mem.name}」？已填入文件的内容会保留。`,'删除',true)){
    state.memories=state.memories.filter(m=>m!==mem);save();openFiles('memories');
   }break;
  case 'fields':fieldSettings();break;
  case 'resetFields':state.hidden=[];renderPanel();settingsUpdate();fieldSettings();break;
  case 'appearance':appearance();break;
  case 'theme':state.settings.theme=val;settingsUpdate();$$('.swatch').forEach(e=>e.classList.toggle('on',e.dataset.val===val));break;
  case 'resetTheme':state.settings={...defaults};settingsUpdate();appearance();break;
  case 'help':helpDialog();break;
  case 'check':checks();break;
  case 'fix':drawer.close();focusMode(false);jump(val);break;
  case 'backup':backup();break;
  case 'import':$('#importData').click();break;
  default:return false;
 }
 return true;
}
