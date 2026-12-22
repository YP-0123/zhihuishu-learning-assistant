const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../extension/capture.js'),'utf8');
test('practice entry starts once, preserves selections, captures subsequent feedback',async()=>{
 for(const [armed,selected] of [[true,false],[true,true],[false,false]]){
  let tick,num='3',answers=[];
  const saved=[],root={querySelector:()=>({})};
  const document={body:{innerText:''},createElement:()=>({style:{},attachShadow:()=>root,isConnected:true}),
   querySelector:()=>selected,querySelectorAll:s=>s==='.font-sec-style-node'?[{innerText:'1',getClientRects:()=>[1],isConnected:true,click:()=>{num='1'}}]:[]};
  vm.runInNewContext(src,{document,location:{pathname:'/studentReviewTestOrExam/a/b/c/111'},crypto:{randomUUID:()=> 'visit'},
   QBank:{extract:()=>({num,answers,imgs:[]})},setInterval:f=>tick=f,chrome:{runtime:{sendMessage:async m=>{
    if(m.op==='save')saved.push(m.q);
    return {value:m.op==='takePractice'?armed:saved.length};
   }}}});
  await tick();await tick();
  assert.equal(num,armed&&!selected?'1':'3');
  await tick();await tick();
  assert.equal(saved.at(-1).num,num);
  num='2';answers=['A'];await tick();await tick();
  assert.equal(saved.at(-1).num,'2');assert.equal(saved.at(-1).answers[0],'A');
 }
});
