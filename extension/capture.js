(()=>{
'use strict';
const course=location.pathname.split('/')[5],visit=crypto.randomUUID();
if(!/^\d+$/.test(course))return;
const el=document.createElement('aside'),root=el.attachShadow({mode:'closed'});
el.style.cssText='position:fixed;left:12px;bottom:12px;z-index:2147483646';
root.innerHTML='<style>section{font:13px/1.6 system-ui;background:#fff;color:#112944;box-shadow:0 3px 24px #0123;border:1px solid #b4c8e1;border-radius:14px;padding:12px}button{padding:6px 9px;border-radius:6px;background:#105c68;border:none;color:white;cursor:pointer;margin:3px}p{margin:5px 0;max-width:245px}</style><section><b>知识点练习 · 本地收录</b> <button id="fold">−</button><div><p></p><button id="scan">收录本组</button><button id="bank">题库与导出</button></div></section>';
const $=s=>root.querySelector(s),say=t=>$('p').textContent=t;
$('#fold').onclick=()=>{$('div').hidden=!$('div').hidden;$('#fold').textContent=$('div').hidden?'+':'−'};
$('#bank').onclick=()=>chrome.runtime.sendMessage({op:'open'});
const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
let last='',scan=false,working=false,stop=false;
function current(){return location.pathname.split('/')[5]===course?QBank.extract(document):null}
function numbers(){return [...document.querySelectorAll('.font-sec-style-node')].filter(e=>/^\d+$/.test(e.innerText.trim())&&e.getClientRects().length)}
async function picture(img){
 const assoc=img.closest('li,label')?.querySelector('.letterSort')?.innerText||'题干';
 try{
  if(!img.naturalWidth)throw Error();
  const c=document.createElement('canvas'),ratio=Math.min(1,1200/img.naturalWidth,1400/img.naturalHeight);
  c.width=Math.ceil(img.naturalWidth*ratio);c.height=Math.ceil(img.naturalHeight*ratio);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  const data=c.toDataURL('image/png');
  if(data.length>3000000)throw Error();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data)))).join('-');
  return {data,hash,assoc};
 }catch{return {hash:'missing-'+visit+'-'+img.alt,assoc}}
}
async function record(q,force=false){
 const {imgs,...item}=q;
 const sig=JSON.stringify(item)+imgs.map(i=>i.naturalWidth).join(',');
 if(!force&&last===sig)return;
 const images=await Promise.all(imgs.map(picture)),incomplete=images.some(x=>!x.data);
 if(incomplete)images.push({hash:visit+'-'+item.num});
 const result=await chrome.runtime.sendMessage({op:'save',q:{...item,course,visit,images,incomplete}});
 if(!result||result.error)throw Error(result?.error||'存储不可用');
 last=sig;
 say('已保存第 '+q.num+' 题 · 本地共 '+result.value+' 题'+(incomplete?' · 图片未完整保存，请手动补图':''));
 return incomplete;
}
async function show(n){
 const b=numbers().find(e=>e.innerText.trim()===n);
 if(!b)throw Error('题号不可用');
 if(current()?.num!==n)b.click();
 for(let i=0;i<25;i++){
  await delay(200);
  const a=current();
  if(a?.num===n){await delay(350);const q=current();if(q?.num===n&&q.stem===a.stem&&JSON.stringify(q.options)===JSON.stringify(a.options))return q}
 }
 throw Error('第 '+n+' 题加载超时');
}
$('#scan').onclick=async()=>{
 if(scan){stop=true;return}
 if(working)return say('正在写入，请稍后再试');
 const initial=current(),seq=numbers().map(e=>e.innerText.trim());
 if(!initial||!seq.length||new Set(seq).size!==seq.length||!seq.includes(initial.num))return say('题号无法唯一识别，请手动翻题。');
 scan=true;stop=false;$('#scan').textContent='停止收录';
 let count=0,missing=0,msg='';
 try{
  for(const n of seq){
   if(stop)break;
   if([...document.querySelectorAll('[role=dialog]')].some(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden')||/人机验证|请重新登录|考试剩余时间/.test(document.body.innerText))throw Error('请先处理页面提示');
   const q=await show(n);
   if(await record(q,true))missing++;
   count++;
  }
 }catch(e){msg=e.message}
 finally{
  if(!msg&&!stop)try{await show(initial.num)}catch{msg='请手动返回原题'}
  scan=false;$('#scan').textContent='收录本组';
  say((msg|| (stop?'已停止':'已收录'))+' · '+count+'/'+seq.length+' 题'+(missing?' · 缺图 '+missing+' 题':''));
  const q=current();if(q&&!msg&&!stop)last=JSON.stringify({...q,imgs:undefined})+q.imgs.map(i=>i.naturalWidth).join(',');
 }
};
let stable='';
setInterval(async()=>{
 if(scan||working)return;
 const q=current();if(!q){el.remove();return}
 if(!el.isConnected)document.documentElement.append(el);
 const signature=JSON.stringify([q.num,q.stem,q.options,q.answers,q.mine]);
 if(signature!==stable){stable=signature;return}
 working=true;
 try{await record(q)}catch(e){say('未保存 · '+e.message)}finally{working=false}
},450);
})();
