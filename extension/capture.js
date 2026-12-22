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
let last='',report='',scan=false,working=false,stop=false;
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
 if(!force){report='';say('已保存第 '+q.num+' 题 · 本地共 '+result.value+' 题'+(incomplete?' · 图片未完整保存，请手动补图':''));}
 return incomplete;
}
function blocked(){
 return (scan && location.href!==originPage) || [...document.querySelectorAll('[role=dialog]')].some(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden') || /人机验证|请重新登录|考试剩余时间/.test(document.body.innerText);
}
let originPage=location.href;
function check(){
 if(stop)throw Error('已停止');
 if(blocked())throw Error('页面已切换或需要处理提示');
}
async function show(n){
 check();
 const b=numbers().find(e=>e.innerText.trim()===n);
 if(!b)return null;
 if(current()?.num!==n)b.click();
 let prev='';
 for(let i=0;i<30;i++){
   await delay(250);check();
   const q=current();
   if(q?.num!==n){prev='';continue}
   const sig=JSON.stringify([q.stem,q.options,q.answers,q.analysis,q.mine,q.imgs.map(x=>x.currentSrc)]);
   if(prev===sig && (q.imgs.every(x=>x.complete)||i>=25))return q;
   prev=sig;
 }
 return null;
}
$('#scan').onclick=async()=>{
 if(scan){stop=true;return}
 if(working)return say('正在写入，请稍后再试');
 const initial=current(),seq=numbers().map(e=>e.innerText.trim());
 if(!initial||!seq.length||new Set(seq).size!==seq.length||!seq.includes(initial.num))return say('题号无法唯一识别，请手动翻题。');
 originPage=location.href;scan=true;stop=false;report='';$('#scan').textContent='停止收录';
 const todo=new Set(seq),missing=new Set();
 let msg='';
 try{
   for(let round=0;round<2;round++){
     for(const n of [...todo]){
       check();say((round?'重试':'收录')+'第 '+n+' 题 · 已保存 '+(seq.length-todo.size)+'/'+seq.length);
       const q=await show(n);
       if(!q)continue;
       check();
       if(await record(q,true))missing.add(n);
       todo.delete(n);
     }
   }
   if(!await show(initial.num))msg='请手动返回原题';
 }catch(e){msg=e.message}
 finally{
   scan=false;$('#scan').textContent='收录本组';
   report=(msg||'本组收录')+' · '+(seq.length-todo.size)+'/'+seq.length+' 题'+(todo.size?' · 未保存题号 '+[...todo].join('、'):'')+(missing.size?' · 缺图题号 '+[...missing].join('、'):'');
   say(report);
   const q=current();if(q&&!msg&&!todo.has(q.num))last=JSON.stringify({...q,imgs:undefined})+q.imgs.map(i=>i.naturalWidth).join(',');
 }
};
let stable='',entry=true;
setInterval(async()=>{
 if(scan||working)return;
 if(originPage!==location.href){originPage=location.href;stable=last=report='';el.remove()}
 if(blocked()){el.remove();return}
 const q=current();if(!q){el.remove();return}
 if(!el.isConnected)document.documentElement.append(el);
 const signature=JSON.stringify([q.num,q.stem,q.options,q.answers,q.mine,q.analysis,q.wrong]);
 if(signature!==stable){stable=signature;return}
 working=true;
 try{
   if(entry){
     entry=false;
     const {value:start}=await chrome.runtime.sendMessage({op:'takePractice',course}).catch(()=>({})) || {};
     if(start===true && !blocked() && current()?.num===q.num && q.num!=='1' && !q.answers.length){
       const first=numbers().filter(e=>e.innerText.trim()==='1');
       if(first.length===1 && !document.querySelector('.questionContent input:checked,.questionContent .is-checked,.questionContent textarea')){
         await record(q);
         if(!blocked() && current()?.num===q.num && first[0].isConnected && !document.querySelector('.questionContent input:checked,.questionContent .is-checked,.questionContent textarea')){first[0].click();stable='';return}
       }
     }
   }
   if(!blocked() && current()?.num===q.num)await record(q);
 }catch(e){say('未保存 · '+e.message)}finally{working=false}
},450);
})();
