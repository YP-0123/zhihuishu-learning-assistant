'use strict';
globalThis.studyPreview=(()=>{
 function parse(text){
  const lines=text.split(/\n/).map(x=>x.trim()).filter(Boolean);
  const i=lines.findIndex(x=>/^(单选题|多选题|判断题)$/.test(x));
  if(i<0)return null;
  const type=lines[i],body=lines.slice(i+1).join('\n').replace(/^\d+\s*[、.．]\s*/,'');
  const m=body.match(/\n(?:参考答案|正确答案)\s*[:：]\s*([^\n]+)/);
  if(!m)return null;
  const front=body.slice(0,m.index).split(/🥳|😔|回答正确|回答错误/)[0].trim();
  const parts=front.split(/\n([A-H])[.．、]\s*/);
  let stem=parts.shift(),options=[],answers=[];
  if(type==='判断题'){
    stem=stem.replace(/\n对\n错$/,'');
    options=['对','错'];
    const a=m[1].trim();
    if(!['对','错','A','B'].includes(a))return null;
    answers=[a==='A'?'对':a==='B'?'错':a];
  }else{
    while(parts.length){
      if(parts.shift()!==String.fromCharCode(65+options.length))return null;
      options.push(parts.shift().trim());
    }
    const letters=m[1].replace(/[、,，\s]/g,'');
    if(!/^[A-H]+$/.test(letters)||options.length<2||type==='单选题'&&letters.length!==1)return null;
    answers=[...letters].map(c=>options[c.charCodeAt(0)-65]);
  }
  const analysis=body.split(/答案解析\s*[:：]/)[1]?.trim()||'';
  if(!stem.trim()||options.some(x=>!x)||answers.some(x=>!x))return null;
  return {type,stem:stem.trim(),options,answers,analysis:analysis==='无'?'':analysis};
 }
 async function collect(){
  const path=location.pathname,course=path.split('/')[2];
  if(!/^\d+$/.test(course))return false;
  const body=document.body.innerText;
  if(!/知识点练习/.test(body)||/人机验证|考试剩余时间|请先登录/.test(body))return false;
  const nodes=[...document.querySelectorAll('.exam-item')].filter(e=>e.getClientRects().length);
  if(!nodes.length)return -1;
  const card=body.split('答题卡').slice(1).map(s=>s.split('\n').map(x=>x.trim()).filter(x=>/^\d+$/.test(x))).find(a=>a.length&&a.every((v,i)=>+v===i+1))||[];
  if(!card.length)return -1;
  if(card.length!==nodes.length)return false;
  const topic=body.split('测试题目')[0].trim().split('\n').pop();
  const rows=nodes.map(e=>parse(e.innerText));
  if(rows.some(x=>!x))return false;
  const visit='review-'+path.split('/')[3];
  for(const row of rows){
   if(location.pathname!==path)return false;
   const result=await chrome.runtime.sendMessage({op:'previewSave',q:{...row,course,topic,visit,images:[]}});
   if(!result||result.error||!Number.isInteger(result.value))throw Error('题库写入失败 '+JSON.stringify(result).slice(0,200));
  }
  return rows.length;
 }
 return {parse,collect};
})();