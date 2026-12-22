'use strict';
globalThis.QBank=(()=>{
  const clean=s=>String(s??'').normalize('NFKC').replace(/\s+/g,' ').trim();
  const key=q=>JSON.stringify([q.course,q.type,clean(q.stem),q.options.map(clean).sort(),(q.images||[]).map(i=>i.hash).sort()]);
  function merge(old,q){
    const time=q.at||new Date().toISOString();
    const record=old||{id:key(q),course:q.course,type:q.type,stem:q.stem,options:q.options,images:q.images||[],first:time,topics:[],attempts:{},answers:[],analysis:'',visits:[]};
    const topic=q.topic||'待整理';
    if(!record.topics.includes(topic))record.topics.push(topic);
    if(!record.visits.includes(q.visit))record.visits.push(q.visit);
    record.last=time;
    record.incomplete=!!q.incomplete;
    if(q.answers?.length)record.answers=[...q.answers];
    if(q.analysis)record.analysis=q.analysis;
    if(q.mine?.length&&/^[a-zA-Z0-9-]+$/.test(q.visit))record.attempts[q.visit]={mine:q.mine,wrong:q.wrong??null,time};
    return record;
  }
  function answer(s,options){
    const a=clean(s).toUpperCase().replace(/[、,，\s;；.]/g,'');
    return /^[A-Z]+$/.test(a)&&[...a].every(l=>options[l.charCodeAt(0)-65])?[...a].map(l=>options[l.charCodeAt(0)-65]):s?[clean(s)]:[];
  }
  function extract(doc){
    const el=[...doc.querySelectorAll('.questionContent')].find(e=>e.getClientRects().length);
    if(/考试剩余时间|人机验证/.test(doc.body.innerText)||!el||!doc.querySelector('.reviewTestOrExam')||!/知识点练习/.test(doc.body.innerText))return null;
    const get=(e,s)=>e.querySelector(s)?.innerText?.trim()||'';
    const label=get(el,'.letterSortNum'), match=label.match(/(\d+)\s*[.、．]?\s*(单选题|多选题|判断题|填空题|简答题|不定项选择题)/);
    if(!match)return null;
    const stem=get(el,'.questionName .centent-pre')||get(el,'.questionName pre');
    const options=[...el.querySelectorAll('li .stem,.checkbox-views .el-checkbox__label pre')].map(e=>e.innerText.trim());
    const imgs=[...el.querySelectorAll('.questionName img,li .stem img,.checkbox-views pre img')];
    if(!stem&&!imgs.length)return null;
    if(/选题|选择题/.test(match[2])&&options.length<2)return null;
    const text=el.innerText,read=r=>text.match(r)?.[1]?.trim()||'';
    const result=read(/(?:^|\n)\s*(?:正确答案|参考答案)\s*[:：]\s*([^\n]+)/);
    const mine=result?read(/(?:^|\n)\s*(?:我的答案|你的答案|您的答案)\s*[:：]\s*([^\n]+)/):'';
    const analysis=result?read(/(?:答案解析|试题解析|解析)\s*[:：]\s*([\s\S]*?)(?:\n(?:关联知识点|下一题)|$)/):'';
    return {num:match[1],type:match[2],topic:get(doc,'.left-title .Ttile'),stem,options,imgs,answers:answer(result,options),mine:answer(mine,options),analysis,wrong:mine?(/回答错误|回答不正确|答错/.test(text)?true:/回答正确|答对/.test(text)?false:null):null};
  }
  return {merge,key,answer,extract,clean};
})();
