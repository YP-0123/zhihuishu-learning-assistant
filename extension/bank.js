'use strict';
const $=id=>document.getElementById(id);
const make=(tag,text,parent)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el};
let items=[],selected=[],page=0;
async function read(op){const r=await chrome.runtime.sendMessage({op});if(r.error)throw Error(r.error);return r.value}
function render(){
 const term=$('search').value.trim().toLowerCase(),mode=$('group').value;
 selected=items.filter(q=>(!$('course').value||q.course===$('course').value)&&(!$('topic').value||q.topics.includes($('topic').value))&&[q.stem,...q.options,...q.topics].join(' ').toLowerCase().includes(term)&&(!mode||(mode==='exam'?!!q.exam:({wrong:Office.wrong(q),unknown:!q.answers.length,frequent:q.visits.length>1,image:q.incomplete})[mode])));
 if(mode==='frequent')selected.sort((a,b)=>b.visits.length-a.visits.length);
 $('count').textContent='共 '+items.length+' 题    /    目前显示 '+selected.length+' 题    /    已有答案 '+selected.filter(q=>q.answers.length).length+' 题';
 $('list').replaceChildren();
 $('status').textContent=!items.length?'暂无记录。请打开知识点练习，等待左下角出现「已保存」后刷新本页。':!selected.length?'没有符合条件的题目。':'';
 const offset=page*20;
 selected.slice(offset,offset+20).forEach((q,j)=>{
   const card=make('article','',$('list'));
   make('small',[q.name||q.course,q.exam?'★ '+q.exam:'',q.topics.join('、'),q.type,q.visits.length+' 个批次',Office.wrong(q)+' 次确认答错'].filter(Boolean).join('  /  '),card);
   make('h2',(offset+j+1)+'. '+q.stem,card);
   selfTest(q,card);
   for(const img of q.images)if(img.data){make('small',img.assoc+' 图片',card);const pic=make('img','',card);pic.src=img.data;pic.alt=img.assoc}
   if(q.incomplete)make('p','图片未能完整保存，请回看原题。',card);
   const d=make('details','',card);make('summary','查看答案与解析',d);
   make('p','平台答案 · '+(q.answers.join('；')||'待核对，尚未读取到平台公布的答案'),d);
   if(q.analysis)make('p',q.analysis,d);
   for(const v of Object.values(q.attempts))make('p',v.time.slice(0,10)+' · 我的答案  '+v.mine.join('；'),d);
 });
 $('page').textContent=(page+1)+' / '+Math.max(1,Math.ceil(selected.length/20));$('prev').disabled=!page;$('next').disabled=offset+20>=selected.length;
 for(const id of ['excel','test','review','backup'])$(id).disabled=!selected.length;
}
function topics(){
 $('topic').replaceChildren(new Option('全部知识点',''));
 for(const t of new Set(items.filter(q=>!$('course').value||q.course===$('course').value).flatMap(q=>q.topics)))$('topic').add(new Option(t,t));
}
async function load(){
 const names=new Map((await read('names')).map(n=>[n.id,n.name]));
 items=(await read('all')).map(q=>({...q,name:names.get(q.course)||q.name||'课程 '+q.course.slice(-6)})).sort((a,b)=>a.name.localeCompare(b.name,'zh')||a.topics[0].localeCompare(b.topics[0],'zh')||a.first.localeCompare(b.first));
 for(const id of new Set(items.map(q=>q.course)))$('course').add(new Option(names.get(id)||items.find(q=>q.course===id)?.name||'课程 '+id.slice(-6),id));
 topics();render();
}
for(const id of ['course','group','search','topic'])$(id).oninput=()=>{if(id==='course')topics();page=0;render()};
$('restore').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 try{
  const f=$('file').files[0];if(!f)return;
  if(f.size>24000000)throw Error('文件超过 24 MB，请按知识点分批备份。');
  const rows=JSON.parse(await f.text());
  if(!Array.isArray(rows)||!rows.length||rows.length>5000)throw Error('不是支持的题库文件');
  for(const q of rows){
   if(!q||typeof q.course!=='string'||typeof q.type!=='string'||typeof q.stem!=='string'||typeof q.first!=='string'||typeof q.analysis!=='string'||
     ![q.options,q.answers,q.topics,q.visits].every(a=>Array.isArray(a)&&a.every(s=>typeof s==='string'))||
     !Array.isArray(q.images)||!q.images.every(i=>i&&typeof i.hash==='string'&&(!i.data||/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(i.data)))||
     !q.attempts||typeof q.attempts!=='object'||!Object.values(q.attempts).every(v=>v&&Array.isArray(v.mine)&&typeof v.time==='string'))throw Error('格式不正确');
  }
  if(!confirm('导入 '+rows.length+' 条记录？已有的同题将保留，不覆盖。'))return;
  for(const q of rows){const r=await chrome.runtime.sendMessage({op:'restore',q});if(r.error)throw Error(r.error)}
  location.reload();
 }catch(e){$('status').textContent='导入未完成 · '+e.message}
 finally{$('file').value=''}
};
$('refresh').onclick=()=>location.reload();
$('prev').onclick=()=>{page--;render();scrollTo(0,0)};
$('next').onclick=()=>{page++;render();scrollTo(0,0)};
for(const [id,name] of Object.entries({excel:'题库.xlsx',review:'答案版.docx',test:'自测卷.docx',backup:'备份.json'}))$(id).onclick=()=>{
 if(!selected.length)return;
 try{
 const blob=id==='excel'?Office.sheet(selected):id==='backup'?new Blob([JSON.stringify(selected,null,2)],{type:'application/json'}):Office.word(selected,id==='review');
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='复习_'+new Date().toISOString().slice(0,10)+'_'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 $('status').textContent='已请求导出 '+selected.length+' 题，请检查浏览器下载列表。';
 }catch(e){$('status').textContent='导出失败 '+e.message}
};
load().catch(e=>$('status').textContent='读取失败 '+e.message);