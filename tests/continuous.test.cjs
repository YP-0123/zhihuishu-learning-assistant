const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const src=fs.readFileSync(__dirname+'/../extension/helper.js','utf8');
const extract=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
function simulate(items,auto=false,detail='知识点最高掌握度：0%'){
 const events=[], state=new Map();
 const ctx={document:{body:{innerText:detail}},openCard:e=>events.push(e),list:items,active:items[0],done:x=>x.done,isVideoCard:x=>x.video,pointId:()=> '22',
  verifiedPoints:new Set(),VERIFIED_KEY:'seen',sessionStorage:{setItem:(k,v)=>state.set(k,v)},
  $:()=>({checked:auto}),review:()=>events.push('review'),writeEnabled:v=>state.set('enabled',v),
  readEnabled:()=>state.get('enabled'),status(){},CATALOG:'/catalog',location:{assign:path=>events.push(path)}};
 vm.runInNewContext(extract('  function masteryOf','  let lastCourse')+
 'function step(){'+extract('      if (list.every(done)) return nextPoint();','      if (!isVideoCard(active))')+'} step();if(leaving)step()',ctx);
 return {events,state};
}
test('3/3 returns to catalog once with continuation enabled',()=>{
 const {events,state}=simulate([{video:true,done:true},{done:true},{done:true}]);
 assert.deepEqual(events,['/catalog']);assert.equal(state.get('enabled'),true);assert.equal(state.get('seen'),'["22"]');
});
test('finished video opens pending slides without returning to catalog',()=>{
 const docs=[{video:true,done:true},{done:false}];
 assert.deepEqual(simulate(docs).events,[docs[1]]);assert.equal(docs[1].done,false);
});
test('incomplete video does not advance',()=>assert.deepEqual(simulate([{video:true,done:false}]).events,[]));
test('explicit practice option preserved',()=>assert.deepEqual(simulate([{video:true,done:true}],true).events,['review']));
test('clip pause only triggers reconciliation at the displayed endpoint',()=>{
 const clip=extract('      const clip =','      // Reopening');
 for (const [currentTime,expected] of [[1157.28,true],[1050,false]]) {
  assert.equal(vm.runInNewContext(clip+';atBoundary',{document:{body:{innerText:'相关知识点讲解片段：\n00:00:00 - 00:19:17'}},video:{paused:true,currentTime},active:{},matchesVideo:()=>true}),expected);
 }
});

test('do not open exercise for passing or missing score',()=>{
 for(const s of ['知识点最高掌握度：90%','知识点最高掌握度：94.6%','知识点最高掌握度：100%','免考知识点，无练习题','学习进度 0%']){
   assert.deepEqual(simulate([{done:true}],true,s).events,['/catalog']);
 }
 assert.deepEqual(simulate([{done:true}],true,'知识点最高掌握度：89.9%').events,['review']);
});
test('separate mastery from learning progress',()=>{
 const parse=vm.runInNewContext(extract('  function masteryOf','  const needsPractice')+';masteryOf');
 assert.equal(parse('标题 0% 掌握度 学习进度 100%'),0);
 assert.equal(parse('知识点 掌握度 90％ 学习进度 0%'),90);
 assert.equal(parse('标题 学习进度 100%'),null);
 assert.equal(parse('免考知识点 0% 掌握度'),null);
});
