const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const entries=[
'判断题\n1、\n基本原则。（ ）\n对\n错\n🥳\n回答正确～\n参考答案：对\n答案解析：\n无',
'多选题\n2、\n紧密结合（ ）。\nA.\n我国具体实际\nB.\n历史文化传统\nC.\n时代要求\nD.\n资本主义新变化\n🥳\n回答正确～\n参考答案：A、B、C\n答案解析：\n无',
'判断题\n3、\n理论基础。（ ）\n对\n错\n参考答案：对',
'多选题\n4、\n制度（ ）。\nA.\n甲\nB.\n乙\nC.\n丙\nD.\n丁\n参考答案：A、B、C、D',
'判断题\n5、\n这些不都是完全错误的。（ ）\n对\n错\n😔\n回答错误！可以看看下面的解析哦～\n参考答案：错\n答案解析：\n无',
'单选题\n6、\n科学社会主义。\nA.\n新自由主义\nB.\n空想社会主义\nC.\n民主社会主义\nD.\n中国特色社会主义\n参考答案：D\n答案解析：\n无'];
test('preview waits for full card and persists six published answers, including incorrect attempt',async()=>{
 const saved=[];
 const ctx={location:{pathname:'/examPreview/111/222/333/444'},document:{body:{innerText:'专题\n测试题目\n答题卡\n知识点练习默认部分\n1\n2\n3\n4\n5'},querySelectorAll:()=>entries.map(innerText=>({innerText,getClientRects:()=>[1]}))},chrome:{runtime:{sendMessage:async m=>({value:saved.push(m.q)})}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../extension/preview.js'),'utf8'),ctx);
 const {collect}=ctx.studyPreview;
 assert.equal(await collect(),false);assert.equal(saved.length,0);
 ctx.document.body.innerText+='\n6';assert.equal(await collect(),6);
 assert.equal(saved[1].answers.join(','),'我国具体实际,历史文化传统,时代要求');
 assert.equal(saved[4].answers[0],'错');assert.equal(saved[5].answers[0],'中国特色社会主义');
 ctx.chrome.runtime.sendMessage=async()=>({error:'full'});await assert.rejects(collect());
});
test('preview reports wait (-1) while answer card digits are still rendering',async()=>{
 const saved=[];
 const body={innerText:'专题\n测试题目\n答题卡\n知识点练习默认部分\n'};
 const ctx={location:{pathname:'/examPreview/111/222/333/444'},document:{body,querySelectorAll:()=>entries.map(innerText=>({innerText,getClientRects:()=>[1]}))},chrome:{runtime:{sendMessage:async m=>({value:saved.push(m.q)})}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../extension/preview.js'),'utf8'),ctx);
 assert.equal(await ctx.studyPreview.collect(),-1);
 assert.equal(saved.length,0);
 body.innerText+='1\n2\n3\n4\n5\n6';
 assert.equal(await ctx.studyPreview.collect(),6);
});
test('answer card digits still parse when a note text also contains the word 答题卡',async()=>{
 const saved=[];
 const doc={body:{innerText:'专题\n测试题目\n答题卡\n知识点练习默认部分\n1\n2\n3\n4\n5\n6\n答对\n答错\n未作答\n正在核对解析与答题卡…'},querySelectorAll:()=>entries.map(innerText=>({innerText,getClientRects:()=>[1]}))};
 const ctx={location:{pathname:'/examPreview/111/222/333/444'},document:doc,chrome:{runtime:{sendMessage:async m=>({value:saved.push(m.q)})}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../extension/preview.js'),'utf8'),ctx);
 assert.equal(await ctx.studyPreview.collect(),6);
});
