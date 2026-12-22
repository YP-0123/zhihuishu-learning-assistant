'use strict';
function selfTest(q,card){
 const many=/多选|不定项/.test(q.type);
 const block=document.createElement('div');
 const picked=new Set(),controls=[];
 const add=(t,label)=>{const el=document.createElement(t);el.textContent=label;block.append(el);return el};
 card.append(block);
 if(!/单选|多选|判断|不定项/.test(q.type)||q.options.length<2||q.incomplete||q.options.some(x=>!x)||new Set(q.options).size!==q.options.length){
   q.options.forEach((o,i)=>add('p',String.fromCharCode(65+i)+'. '+o));return;
 }
 q.options.forEach((o,i)=>{
   const label=add('label','');label.style.cssText='display:block;padding:7px;cursor:pointer;line-height:1.6';
   const box=document.createElement('input');box.type=many?'checkbox':'radio';box.name='practice-'+selfTest.serial;
   label.append(box,' '+String.fromCharCode(65+i)+'. '+o);controls.push(box);
   box.onchange=()=>{if(!many)picked.clear();if(box.checked)picked.add(o);else picked.delete(o);result.textContent=''};
 });
 selfTest.serial++;
 const check=add('button','核对答案'),reset=add('button','重做'),result=add('p','');
 result.setAttribute('aria-live','polite');
 check.onclick=()=>{
   if(!picked.size){result.textContent='请先选择答案。';return}
   const key=q.answers.length?q.answers:(Array.isArray(q.reference)?q.reference:[]);
   if(!key.length||!key.every(x=>q.options.includes(x))){result.textContent='暂无可匹配的答案，请自行核对。';return}
   const correct=key.length===picked.size&&key.every(x=>picked.has(x));
   const letters=key.map(x=>String.fromCharCode(65+q.options.indexOf(x))).sort().join('、');
   result.textContent=(correct?'回答正确。':'请再想一想。')+(q.answers.length?'平台答案':'复习参考答案')+'为 '+letters+'。'+(q.analysis||'');
   result.style.color=correct?'#086350':'#94401d';
 };
 reset.onclick=()=>{picked.clear();controls.forEach(x=>x.checked=false);result.textContent=''};
}
selfTest.serial=0;
