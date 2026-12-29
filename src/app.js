'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);
const ic=(name,size=17)=>name?`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" class="i" aria-hidden="true">${tradeIcons[name]}</svg>`:'';
const btn=(action,icon,label,cls='',title='',value='')=>`<button type="button" data-do="${action}" data-val="${esc(value)}" class="${cls}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${ic(icon)}${label?`<span>${esc(label)}</span>`:''}</button>`;
let state,docId,previewSheet,zoom=100,pending,saveCount=0,saveError='',dirty=false,toastTimer,exporting=false;
const current=()=>state.files.find(f=>f.id===state.active);
const data=()=>current().data;
function notify(msg,error=false){
 const el=$('#toast');
 el.innerHTML=ic(error?'CircleAlert':'CircleCheck',18)+`<span>${esc(msg)}</span>`;el.className=error?'error':'';
 if(el.matches(':popover-open'))el.hidePopover();
 el.showPopover();
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidePopover(),error?5000:2500);
}
function popup(anchor,html){
 const menu=$('#floatMenu');
 if(menu.matches(':popover-open'))menu.hidePopover();
 menu.innerHTML=html;menu.showPopover();
 const r=anchor.getBoundingClientRect();
 menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.right-menu.offsetWidth))+'px';
 menu.style.top=(innerHeight-r.bottom>menu.offsetHeight+12?r.bottom+6:Math.max(6,r.top-menu.offsetHeight-6))+'px';
}
function status(){
 const el=$('#fileStatus');if(!el)return;
 const msg=saveError?'未保存':dirty||saveCount?'保存中':'已自动保存';
 el.innerHTML=`<button type="button" data-do="files" class="activeFile" title="${esc(current().name)}">${ic('FolderOpen',16)}<span>${esc(current().name)}</span>${ic('ChevronDown',13)}</button><span class="status ${saveError?'failure':''}" role="status">${ic(saveError?'CircleAlert':'CloudCheck',16)}${msg}</span>`;
 $('#notice').innerHTML=saveError?`<div class="warn">${ic('CircleAlert')}${esc(saveError)}${btn('backup','Download','备份','link')}</div>`:
  docId==='cd'?`<div class="warn">${ic('CircleAlert')}仅供内部审核，未向海关申报。${btn('check','ListChecks','检查资料','link')}</div>`:'';
}
async function flush(){
 clearTimeout(pending);if(!dirty)return;
 dirty=false;saveCount++;
 try{await tradeStore.save(state);saveError=''}
 catch(e){saveError=e.message}
 finally{saveCount--;status()}
}
function save(edit=false,now=false){
 if(edit)current().updated=Date.now();
 if(!dirty){dirty=true;status()}
 clearTimeout(pending);
 if(now)flush();else pending=setTimeout(flush,130);
}
function changed(g){
 if(g)renderGroup(g);
 showAmount();updatePreview();save(true);
}
function resetEditor(){
 compactCards.clear();expanded.clear();folded=new Set(['trade','bank','customs']);section='seller';
 renderPanel();$('#editor').scrollTop=0;
}
function switchFile(id){
 state.active=id;$('#drawer').close();resetEditor();renderNav();selectDoc(docId);save(false,true);
}
function renderNav(){
 $('#actions').innerHTML=btn('files','FolderOpen','文件与记忆','nav-action')+btn('fields','SlidersHorizontal','字段配置','nav-action')+
 btn('appearance','Palette','外观设置','nav-action')+btn('help','CircleHelp','','icon-only','使用帮助')+'<em></em>'+btn('new','Plus','新建文件','primary')+btn('mainMenu','Menu','','icon-only','更多功能');
 $('#documents').innerHTML=docs.map(([id,label,,icon])=>btn('doc',icon,label,id===docId?'active':'','',id)).join('');
 $('#mobile').innerHTML=btn('editMode','SquarePen','数据录入')+btn('previewMode','Eye','单据预览');
 status();
}
function renderToolbar(){
 const title=docs.find(d=>d[0]===docId);
 const paired=['ci','pl'].includes(docId);
 $('#toolbar').innerHTML=`
 <div class="previewTitle">${btn('togglePanel','PanelLeftOpen','','icon-only','展开录入区')}<b>${esc(title[2])}</b><span class="live"><i></i>实时预览</span></div>
 <div class="tools"><div class="zoom">${btn('zoom','','−','','缩小',-10)}<button data-do="fit" title="恢复适合窗口" id="scale">${zoom}%</button>${btn('zoom','','+','','放大',10)}
 <em></em>${btn('full','Maximize','','icon-only','专注预览')}</div>
 <div class="split">${btn('export','FileDown','导出 PDF','primary','','pdf')}${btn('pdfMenu','ChevronDown','','primary','更多 PDF 选项')}</div>
 <div class="split green">${btn('export','FileSpreadsheet',paired?'导出 CI+PL XLSX':'导出 XLSX','primary','','xlsx')}${btn('xlsxMenu','ChevronDown','','primary','更多 Excel 选项')}</div></div>`;
 syncToolbar();
}
function syncToolbar(){
 const full=document.body.classList.contains('immersive'),b=$('[data-do="full"]');
 b.innerHTML=ic(full?'Minimize':'Maximize');b.title=full?'退出专注预览 (Esc)':'专注预览';
 $$('.zoom [data-do=zoom]').forEach(el=>el.disabled=+el.dataset.val>0?zoom>=250:zoom<=50);
 $('#scale').textContent=zoom+'%';
 $$('.split button').forEach(el=>el.disabled=exporting);
}
function selectDoc(id){
 state.last=docId=id;
 $$('#documents button').forEach(el=>{el.setAttribute('aria-current',el.dataset.val===id?'page':'false');el.classList.toggle('active',el.dataset.val===id)});
 renderToolbar();updatePreview();status();
 $('#stage').scrollTo(0,0);
}
function renderCell(c,h){
 const st=[`text-align:${c.align||'left'}`,`padding:0 ${c.padding}px`,`font-size:${c.size}px`,`color:${c.color||'#1d2b40'}`,`background:${c.bg||'#fff'}`,c.bold?'font-weight:700':''];
 const edit=c.target?`data-do="locate" data-val="${c.target}" title="编辑${groups[c.target][1]}"`:'';
 return `<td ${edit} colspan="${c.span||1}" class="b-${c.border||'grid'}" style="${st.join(';')}">${c.image?`<img alt="单据图片" height="${h-8}" src="${esc(c.image)}">`:esc(c.text)}</td>`;
}
function updatePreview(){
 const settings=state.settings;
 previewSheet=makeSheet(docId,data(),settings,state.hidden);
 const {rows,widths,accent,serif}=previewSheet;
 const gutter=settings.grid?38:0;
 const gridW=widths.reduce((x,v)=>x+v)+gutter;
 const w=gridW+68;
 const paper=$('#paper');
 paper.style.cssText=`width:${w}px;min-height:${Math.round(w*(previewSheet.landscape?.707:1.414))}px;--accent:${accent}`;
 paper.innerHTML=`<table class="sheet ${serif?'serif':''}" style="width:${gridW}px" aria-label="${previewSheet.name}">
  <colgroup>${gutter?`<col style="width:${gutter}px">`:''}${widths.map(v=>`<col style="width:${v}px">`).join('')}</colgroup>
  ${gutter?`<thead><tr><th class="corner"></th>${widths.map((v,i)=>`<th scope="col">${colName(i)}</th>`).join('')}</tr></thead>`:''}
  <tbody>${rows.map((r,i)=>`<tr style="height:${r.height}px" data-do="locate" data-val="${r.group}" data-item="${r.itemIndex??''}" title="编辑${groups[r.group][1]}">${gutter?`<th scope="row">${i+1}</th>`:''}${r.cells.map(c=>renderCell(c,r.height)).join('')}</tr>`).join('')}</tbody></table>`;
 scalePaper();
}
function scalePaper(){
 const stage=$('#stage'),paper=$('#paper');
 if(!paper.offsetWidth)return;
 const space=$('#sheetSpace');
 const padding=parseFloat(getComputedStyle(stage).paddingLeft);
 const available=stage.clientWidth-2*padding;
 const fit=Math.min(Math.max(available,innerWidth<=760?0:620),1020)/paper.offsetWidth;
 const scale=Math.max(.15,fit*zoom/100);
 paper.style.transform='scale('+scale+')';
 space.style.width=paper.offsetWidth*scale+'px';
 space.style.height=paper.offsetHeight*scale+'px';
}
function setZoom(next){
 zoom=Math.min(250,Math.max(50,next));
 syncToolbar();scalePaper();
}
function download(blob,name){
 const link=document.createElement('a');link.download=name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-');
 const url=link.href=URL.createObjectURL(blob);
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function exportMenu(kind,el){
 const ext=kind==='pdf'?'PDF':'XLSX';
 const icon=ext==='PDF'?'FileDown':'FileSpreadsheet';
 popup(el,btn('export',icon,'仅当前单据 · '+ext,'','',kind+'-single')+btn('export','Files','商业发票 + 装箱单','','',kind+'-pair')+btn('export','FileStack','全部六份单据','','',kind+'-all')+'<hr>'+btn('check','ListChecks','导出前检查'));
}
async function exportDoc(value){
 if(exporting)return;
 const [format,which]=value.split('-'),all=which==='all',pair=which==='pair'||(!which&&format==='xlsx'&&['ci','pl'].includes(docId));
 const ids=all?docs.map(d=>d[0]):pair?['ci','pl']:[docId],d=data(),f=d.file;
 if(totals(viewData(d,state.hidden)).amount<0&&!await ask('总额为负数','折扣金额大于货款和费用之和，请核对后再导出。','继续导出'))return;
 exporting=true;syncToolbar();
 try{
  const sheets=ids.map(k=>makeSheet(k,d,state.settings,state.hidden));
  const prefix=all?'六单合一':pair?'CI+PL':sheets[0].name.replaceAll(' ','_');
  const code=all?f.base:pair||docId==='pl'?f.ci:docId==='cd'?f.sc:f[docId];
  const file=joinText([prefix,code?.slice(0,72),f.date],'_')+'.'+format;
  const blob=await (format==='pdf'?tradePdf(sheets):tradeXlsx(sheets));
  download(blob,file);notify(`已生成 ${sheets.length} 份单据的 ${format.toUpperCase()} 文件`);
 }catch(e){console.error(e);notify('导出失败，'+e.message,true)}
 finally{exporting=false;syncToolbar()}
}
function focusMode(toggle){
 document.body.classList.toggle('immersive',toggle);
 syncToolbar();scalePaper();
}
async function dispatch(e){
 const el=e.target.closest('[data-do]');
 if(!el||el.disabled)return;
 const {do:action,val}=el.dataset;
 if(el.closest('#floatMenu'))$('#floatMenu').hidePopover();
 switch(action){
  case 'mainMenu':popup(el,btn('files','FolderOpen','文件与记忆')+btn('fields','SlidersHorizontal','字段配置')+btn('appearance','Palette','外观设置')+btn('help','CircleHelp','使用帮助')+btn('check','ListChecks','资料检查'));break;
  case 'doc':selectDoc(val);if(innerWidth<=760)document.body.classList.add('only-preview');save();break;
  case 'editMode':document.body.classList.remove('only-preview');break;
  case 'previewMode':document.body.classList.add('only-preview');break;
  case 'togglePanel':document.body.classList.toggle('no-panel');break;
  case 'full':focusMode(!document.body.classList.contains('immersive'));break;
  case 'locate':{
   if(getSelection().toString())break;
   focusMode(false);
   if(!el.dataset.item){jump(val);break}
   const i=+el.dataset.item,part=docId==='pl'?'packing':docId==='cd'?'declaration':null;
   const id=i+'-'+part;
   if(compactCards.has(i)){
    compactCards.delete(i);renderGroup('goods');
   }
   const details=part&&$(`[data-part="${id}"]`);
   if(details){details.open=true;expanded.add(id)}
   jump('goods',details?`[data-part="${id}"]`:'#item-'+i);
   break;
  }
  case 'zoom':setZoom(zoom+Number(val));break;
  case 'fit':setZoom(100);break;
  case 'pdfMenu':case 'xlsxMenu':exportMenu(action.split('Menu')[0],el);break;
  case 'export':await exportDoc(val);break;
  default:if(!await dialogAction(action,val,el))await formAction(action,val,el);
 }
}
async function init(){
 try{state=await tradeStore.load()}catch(e){saveError=e.message}
 const fresh=!state;
 if(!state)state=initialState();
 document.body.dataset.width=state.settings.width;
 docId=state.settings.remember?state.last:state.settings.first;
 $('#toast').popover='manual';
 renderNav();renderPanel();selectDoc(docId);
 formListeners();dialogListeners();
 document.addEventListener('click',e=>dispatch(e).catch(err=>{console.error(err);notify(err.message,true)}));
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('dialog[open]')&&!$('#floatMenu').matches(':popover-open'))focusMode(false);
  if(e.ctrlKey&&e.key.toLowerCase()==='s'){
   e.preventDefault();save(true,true);if(!saveError)notify('已提交本地保存');
  }
 });
 window.addEventListener('pagehide',flush);
 window.addEventListener('beforeunload',e=>{if(dirty||saveCount||saveError){flush();e.preventDefault();e.returnValue=true}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
 new ResizeObserver(scalePaper).observe($('#stage'));
 if(fresh&&!saveError)save(false,true);
}
init().catch(err=>{console.error(err);$('#editor').textContent='无法打开工作台，请刷新重试。'+err.message});
