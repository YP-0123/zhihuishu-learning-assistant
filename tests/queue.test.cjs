const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=file=>fs.readFileSync(require.resolve('../extension/'+file+'.js'),'utf8');
test('ordered practice excludes passed, missing, unfinished and previously visited points',()=>{
 const s=source('helper');
 const pick=vm.runInNewContext(s.slice(s.indexOf('  function sequenceTarget'),s.indexOf('  const flowKey'))+s.slice(s.indexOf('  const needsPractice'),s.indexOf('  let lastPractice'))+';sequenceTarget');
 const rows=[94,90,null,52,77,0].map((score,id)=>({score,id,ready:id!==3}));
 assert.equal(pick(rows,[]).id,4);
 assert.equal(pick(rows,[4]).id,5);
 assert.equal(pick(rows,[4,5]),undefined);
});
test('capture whole set, return to question one and wait for submission before navigating',async()=>{
 for(const failed of [false,true]){
 let tick,n='1',dest='',ack=false;const nodes={},saved=[];
 const root={querySelector:k=>nodes[k]??={}};
 const document={body:{innerText:'提交作业'},createElement:()=>({style:{},attachShadow:()=>root,isConnected:true}),querySelector:()=>null,
 querySelectorAll:k=>k==='.font-sec-style-node'?['1','2'].map(num=>({innerText:num,getClientRects:()=>[1],click:()=>n=num})):[]};
 const catalog='/singleCourse/knowledgeStudy/111/333';
 const ctx={document,location:{pathname:'/studentReviewTestOrExam/a/b/c/111',assign:x=>dest=x},crypto:{randomUUID:()=> 'visit'},
 setTimeout:f=>f(),setInterval:f=>tick=f,QBank:{extract:()=>({num:n,stem:n,answers:[],imgs:[]})},chrome:{runtime:{sendMessage:async m=>{
 if(m.op==='takePractice')return {value:{id:'22',catalog,course:'111',classId:'333',until:Date.now()+9000}};
 if(m.op==='save'){if(failed&&n==='2')return {error:'full'};saved.push(m.q.num)}
 if(m.op==='collected')ack=true;
 return {value:true};
 }}}};
 vm.runInNewContext(source('capture'),ctx);
 await tick();await tick();await tick();
 assert.equal(dest,'');assert.equal(ack,!failed);
 if(!failed){assert.equal(n,'1');assert.ok(saved.includes('2'))}
 document.body.innerText='提交成功';await tick();
 assert.equal(dest,failed?'':'https://ai-smart-course-student-pro.zhihuishu.com'+catalog);
 }
});

test('direct knowledge practice saves all six only at zero progress without a queue',async()=>{
 for(const pct of [0,10,100]){
  let tick,n='1';const nodes={},saved=new Set();
  const root={querySelector:k=>nodes[k]??={}};
  const document={body:{innerText:'知识点练习默认部分\n答题进度\n'+pct+'%'},createElement:()=>({style:{},attachShadow:()=>root,isConnected:true}),querySelector:()=>null,
   querySelectorAll:k=>k==='.font-sec-style-node'?'123456'.split('').map(num=>({innerText:num,getClientRects:()=>[1],click:()=>n=num})):[]};
  vm.runInNewContext(source('capture'),{document,location:{pathname:'/studentReviewTestOrExam/a/b/c/111'},crypto:{randomUUID:()=> 'visit'},
   setTimeout:f=>f(),setInterval:f=>tick=f,QBank:{extract:()=>({num:n,stem:n,answers:[],imgs:[]})},chrome:{runtime:{sendMessage:async m=>{
    if(m.op==='save')saved.add(m.q.num);
    return {value:m.op==='takePractice'?false:saved.size};
   }}}});
  await tick();await tick();await tick();
  assert.equal(n,'1');assert.equal(saved.size,pct===0?6:1);
  if(!pct)assert.match(nodes.p.textContent,/6\/6/);
 }
});
