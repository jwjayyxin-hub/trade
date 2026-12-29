'use strict';
let folded=new Set(['trade','bank','customs']), section='seller', compactCards=new Set();
const requiredFields=['seller.name','buyer.name','goods.name','goods.qty','goods.unit','goods.price','file.currency','file.date','file.qt','file.pi','file.sc','file.ci'];
const isVisible=(g,k)=>visible(state.hidden,g,k);
const readPath=path=>path.split('.').reduce((obj,k)=>obj[k],data());
function writePath(path,value){
 const keys=path.split('.'),key=keys.pop();
 keys.reduce((obj,k)=>obj[k],data())[key]=value;
}
function formField(group,definition,pos){
 const [k,label,mode,list]=definition;
 if(!isVisible(group,k))return '';
 const path=(group==='goods'?`goods.items.${pos}`:group)+'.'+k;
 const val=readPath(path)??'',id='f-'+path.replaceAll('.','-');
 const name=`<label for="${id}">${label}</label>`;
 const cfg=`id="${id}" data-path="${path}" autocomplete="off"`;
 if(mode==='image')return `<div class="field full"><span class="label">${label}</span>
  <div class="upload ${val?'uploaded':''}" data-drop="${path}">
   ${val?`<img src="${esc(val)}" alt="${label}"><label for="${id}">更换${k==='logo'?' Logo':'图片'}</label><i></i>${btn('removeImage','Trash2','','icon-only','移除图片',path)}`:`<label for="${id}">${ic('CloudUpload',19)} 上传${k==='logo'?' Logo':'图片'} <small>PNG / JPG</small></label>`}
   <input ${cfg} type="file" accept="image/png,image/jpeg,image/webp" aria-label="上传${label}" hidden>
  </div></div>`;
 const number=mode==='number'||mode==='int';
 const render=mode==='area'?`<textarea ${cfg} rows="2" maxlength="4000">${esc(val)}</textarea>`:
  `<input ${cfg} value="${esc(val)}" type="${mode==='date'?'date':number?'number':'text'}" ${number?`min="0" max="999999999999" step="${mode==='int'?1:'any'}"`:'maxlength="500"'} ${list?`list="l-${id}"`:''} ${k==='valid'&&data().file.forever?'disabled':''}>`+
  (list?`<datalist id="l-${id}">${list.map(v=>`<option value="${v}"></option>`).join('')}</datalist>`:'');
 return `<div class="field ${['area','full'].includes(mode)?'full':''}">${name}${render}</div>`;
}
function formGrid(group,defs=fields[group],pos){
 return `<div class="grid">${defs.map(def=>formField(group,def,pos)).join('')}</div>`;
}
function fileForm(){
 const f=data().file;
 return `<div class="field"><label for="base">统一编号（不含单据前缀）</label><div class="inline">
  <input id="base" data-path="file.base" value="${esc(f.base)}" maxlength="100">
  ${btn('number','RefreshCw','一键生成编号','soft')}</div></div>
  ${formGrid('file')}
  ${isVisible('file','valid')?`<label class="tick"><input type="checkbox" data-path="file.forever" ${f.forever?'checked':''}> 报价长期有效</label>`:''}
  <details class="subform" ${f.extras.length?'open':''}><summary>报价单自定义字段 ${ic('ChevronDown',16)}</summary>
   ${f.extras.map(({name,value},i)=>`<div class="inline extra">
    <input value="${esc(name)}" data-path="file.extras.${i}.name" placeholder="字段名" maxlength="60" aria-label="报价字段名称">
    <input value="${esc(value)}" data-path="file.extras.${i}.value" placeholder="内容" maxlength="500" aria-label="报价字段值">
    ${btn('removeExtra','X','','icon-only','删除字段',i)}</div>`).join('')}
   ${btn('addExtra','Plus','添加报价字段','add')}
  </details>`;
}
function itemCard(p,i,arr){
 const field=(k)=>fields.goods.findIndex(a=>a[0]===k);
 const packaging=fields.goods.slice(field('pack'),field('hs'));
 const declaration=fields.goods.slice(field('hs'));
 const sub=(title,defs,key)=>defs.some(([k])=>isVisible('goods',k))?`<details class="subform" data-part="${i}-${key}" ${expanded.has(`${i}-${key}`)?'open':''}>
  <summary>${title}${ic('ChevronDown',16)}</summary>
  ${formGrid('goods',defs,i)}${key==='packing'&&isVisible('goods','dim')&&isVisible('goods','volume')&&isVisible('goods','packages')?btn('calcVolume','Calculator','按尺寸和箱数计算体积','link','',i):''}
  </details>`:'';
 return `<div class="item" id="item-${i}">
  <div class="itemTitle"><button type="button" class="foldItem ${compactCards.has(i)?'closed':''}" data-do="foldItem" data-val="${i}">${ic('ChevronDown',15)} 商品 ${i+1}</button>
   <b id="sub-${i}">${money(cents(p.qty,p.price)/100)}</b>
   ${btn('itemMenu','Ellipsis','','icon-only','商品操作',i)}
  </div>
  <div class="itemBody" ${compactCards.has(i)?'hidden':''}>
   ${formGrid('goods',fields.goods.slice(0,field('pack')),i)}
   ${data().goods.columns.length?`<div class="grid">${data().goods.columns.map(c=>`<div class="field"><label>${esc(c.name)}<input data-path="goods.items.${i}.custom.${c.id}" value="${esc(p.custom[c.id])}" maxlength="300"></label></div>`).join('')}</div>`:''}
   ${sub('包装与重量',packaging,'packing')}${sub('生产与报关信息',declaration,'declaration')}
  </div>
 </div>`;
}
const expanded=new Set();
function goodsForm(){
 const {columns,items}=data().goods;
 return `<form class="custom" id="addColumn">
  <div class="inline"><input name="column" placeholder="例如 pcs/box" aria-label="自定义商品列" maxlength="40" required><button type="submit" class="soft">${ic('Plus',15)} 自定义字段</button></div>
  ${columns.length?`<div class="chips">${columns.map((col,i)=>`<span><button type="button" data-do="renameCol" data-val="${i}" title="重命名">${esc(col.name)}</button>${btn('removeCol','X','','','删除自定义列',i)}</span>`).join('')}</div>`:''}
 </form>
 ${items.map(itemCard).join('')}
 ${btn('addItem','Plus','添加商品','add')}
 <div id="amount"></div>`;
}
function groupContents(g){
 if(g==='file')return fileForm();
 if(g==='goods')return goodsForm();
 if(g==='trade')return formGrid('trade')+
  `<label class="tick"><input type="checkbox" data-path="trade.include" ${data().trade.include?'checked':''}> 将运费、保费和杂费计入交易总额</label>
   <p class="hint">未勾选时，三项费用仅用于报关。折扣始终从总额扣除，金额均使用文件币种。</p>`;
 if(g==='customs')return `<p class="hint">出口日期、指运港及运抵国留空时会引用签发日期、目的港和买方国家。商品编码等按商品填写。</p>${formGrid(g)}`;
 return formGrid(g);
}
function groupHTML(g){
 const [,title,icon]=groups[g],isOpen=!folded.has(g);
 return `<section id="group-${g}" class="group ${isOpen?'':'folded'}">
  <div class="groupTitle">
   <button class="groupName" type="button" data-do="fold" data-val="${g}" aria-expanded="${isOpen}">${ic(icon,17)}${title}</button>
   ${btn('reuse','Bookmark',g==='seller'?'常用卖方':'复用','reuse','保存或载入常用资料',g)}
   ${btn('fold','ChevronDown','','icon-only caret',isOpen?'收起':'展开',g)}
  </div>
  <div class="groupBody">${groupContents(g)}</div>
 </section>`;
}
function renderPanel(){
 $('#panelTop').innerHTML=`<div class="panelHeading">${ic('Layers',20)}<h1>共享数据录入</h1>${btn('togglePanel','PanelLeftClose','','icon-only','收起录入区')}</div>
  <nav id="sections" aria-label="录入分组">${Object.keys(groups).map(g=>btn('section','',groups[g][0],g===section?'active':'',groups[g][1],g)).join('')}</nav>`;
 $('#editor').innerHTML=Object.keys(groups).map(groupHTML).join('');
 showAmount();
}
function renderGroup(g){
 $('#group-'+g).outerHTML=groupHTML(g);
 if(g==='goods')showAmount();
}
function showAmount(){
 if(!$('#amount'))return;
 const d=viewData(data(),state.hidden),amounts=totals(d);
 $('#amount').innerHTML=`<span>交易总额</span><strong>${esc(d.file.currency)} ${money(amounts.amount)}</strong>`;
 amounts.parts.forEach((v,i)=>{const sub=$('#sub-'+i);if(sub)sub.textContent=money(v/100)});
}
function markSection(g){
 section=g;
 $$('#sections button').forEach(el=>el.classList.toggle('active',el.dataset.val===g));
}
function jump(g,target,focus=false){
 document.body.classList.remove('no-panel','only-preview','immersive');
 folded.delete(g);const area=$('#group-'+g);
 area.classList.remove('folded');area.querySelector('button').setAttribute('aria-expanded','true');
 area.querySelector('.caret').title='收起';
 markSection(g);
 const e=$('#editor'),y=(target?$(target):area)||area;
 e.scrollTop+=y.getBoundingClientRect().top-e.getBoundingClientRect().top-12;
 if(focus)y.querySelector('input:not([type=file]),textarea')?.focus({preventScroll:true});
}
function fold(g){
 const el=$('#group-'+g);
 if(folded.has(g))folded.delete(g);else folded.add(g);
 el.classList.toggle('folded',folded.has(g));
 el.querySelector('button').setAttribute('aria-expanded',!folded.has(g));
 el.querySelector('.caret').title=folded.has(g)?'展开':'收起';
}
async function setImage(file,path){
 if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))return notify('请使用 PNG、JPG 或 WebP 图片',true);
 try{
  const owner=data(),parent=readPath(path.split('.').slice(0,-1).join('.'));
  const bitmap=await createImageBitmap(file);
  const c=document.createElement('canvas'),s=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
  c.width=Math.max(1,Math.round(bitmap.width*s));c.height=Math.max(1,Math.round(bitmap.height*s));
  c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
  if(owner!==data()||!parent)return;
  parent[path.split('.').at(-1)]=c.toDataURL('image/png');
  changed(path.split('.')[0]);
 }catch{notify('图片无法读取，请重新选择',true)}
}
function formListeners(){
 const editor=$('#editor');
 editor.addEventListener('input',e=>{
  const el=e.target,path=el.dataset.path;
  if(!path||el.type==='file')return;
  if(el.type==='number'&&!el.validity.valid){
   el.reportValidity();return;
  }
  writePath(path,el.type==='checkbox'?el.checked:el.value);
  if(path==='file.forever'&&$('#f-file-valid'))$('#f-file-valid').disabled=el.checked;
  changed();
 });
 editor.addEventListener('change',e=>{
  const el=e.target;
  if(el.type==='file'){setImage(el.files[0],el.dataset.path);el.value=''}
  if(el.type==='number'&&!el.validity.valid){
   el.value=readPath(el.dataset.path);
   notify('已恢复原值，请使用有效的非负数，件数须为整数',true);
  }
 });
 editor.addEventListener('toggle',e=>{
  const id=e.target.dataset.part;
  if(id)e.target.open?expanded.add(id):expanded.delete(id);
 },true);
 editor.addEventListener('submit',e=>{
  e.preventDefault();
  const el=e.target.elements.column,name=el.value.trim();
  if(!name||data().goods.columns.some(c=>c.name.toLowerCase()===name.toLowerCase()))return notify('请填写不重复的字段名',true);
  const id=uid();
  data().goods.columns.push({name,id});
  data().goods.items.forEach(p=>p.custom[id]='');
  changed('goods');notify('已添加商品列 '+name);
 });
 for(const type of ['dragover','dragleave','drop'])editor.addEventListener(type,e=>{
  e.preventDefault();
  const place=e.target.closest('[data-drop]');if(!place)return;
  place.classList.toggle('drag',type==='dragover');
  if(type==='drop')setImage(e.dataTransfer.files[0],place.dataset.drop);
 });
 editor.addEventListener('scroll',()=>{
  const top=editor.getBoundingClientRect().top;
  const first=$$('.group').filter(el=>el.getBoundingClientRect().top<=top+32).at(-1);
  if(first&&editor.scrollTop+editor.clientHeight<editor.scrollHeight-4)markSection(first.id.slice(6));
 });
}
async function formAction(action,key,el){
 const d=data(),{items,columns}=d.goods,i=+key,p=items[i];
 switch(action){
  case 'section':jump(key);break;
  case 'fold':fold(key);break;
  case 'removeImage':writePath(key,'');changed(key.split('.')[0]);break;
  case 'number':{
   const base=d.file.base.trim().replace(/^(QT|PI|SC|CI|PL)[-_]/i,'');
   if(!base)return notify('请先输入统一编号',true);
   Object.assign(d.file,nums(base),{base});changed('file');notify('已更新四个编号，装箱单共用商业发票编号');break;
  }
  case 'addExtra':d.file.extras.push({name:'',value:''});changed('file');$$('.extra input').at(-2).focus();break;
  case 'removeExtra':d.file.extras.splice(i,1);changed('file');break;
  case 'removeCol':
   if(items.some(p=>p.custom[columns[i].id])&&!await ask('删除自定义列',`将同时删除全部商品的「${columns[i].name}」内容。`,'删除',true))return;
   items.forEach(p=>delete p.custom[columns[i].id]);columns.splice(i,1);changed('goods');break;
  case 'renameCol':{
   const name=await inputName('修改字段名',columns[i].name,'字段名');
   if(!name)return;
   if(columns.some((c,j)=>i!==j&&c.name.toLowerCase()===name.toLowerCase()))return notify('字段名已存在',true);
   columns[i].name=name;changed('goods');break;
  }
  case 'foldItem':{
   compactCards.has(i)?compactCards.delete(i):compactCards.add(i);
   const item=$('#item-'+i);item.querySelector('.itemBody').hidden=compactCards.has(i);el.classList.toggle('closed',compactCards.has(i));break;
  }
  case 'itemMenu':popup(el,btn('copyItem','Copy','复制商品','','',i)+(i?btn('upItem','ArrowUp','上移','','',i):'')+(i<items.length-1?btn('downItem','ArrowDown','下移','','',i):'')+btn('deleteItem','Trash2','删除商品','red','',i));break;
  case 'addItem':case 'deleteItem':case 'upItem':case 'downItem':case 'copyItem':{
   let dest=i;
   if(action==='addItem')dest=items.push(product())-1;
   else if(action==='copyItem'){dest=i+1;items.splice(dest,0,copy(p))}
   else if(action==='deleteItem'){
    if(!await ask('删除商品',items.length===1?'仅剩一行，删除后将保留空白行。':`删除「${p.name||'商品 '+(i+1)}」及其包装资料？`,'删除',true))return;
    items.splice(i,1);if(!items.length)items.push(product());dest=Math.min(i,items.length-1);
   }else{dest=i+(action==='upItem'?-1:1);[items[i],items[dest]]=[items[dest],items[i]]}
   compactCards.clear();expanded.clear();
   changed('goods');jump('goods','#item-'+dest,action==='addItem');break;
  }
  case 'calcVolume':{
   const dims=p.dim.toLowerCase().replace(/cm/g,'').trim().split(/\s*[x×*＊]\s*|\s+/);
   if(dims.length!==3||!dims.every(a=>num(a)>0)||!num(p.packages))return notify('请先输入箱数及长 × 宽 × 高，例如 60 × 40 × 35',true);
   p.volume=String(+((dims.reduce((a,b)=>a*num(b),1)*num(p.packages))/1e6).toFixed(6));changed('goods');notify('已更新总体积');break;
  }
 }
}
