const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../extension/mastery.js'),'utf8');
function load(){
 const ctx={location:{hostname:'ai-smart-course-student-pro.zhihuishu.com',pathname:'/'},
  document:{createElement:()=>({style:{}}),body:{append(){}},documentElement:{append(){}}},
  chrome:{runtime:{sendMessage:async()=>({value:null})}},setInterval:()=>1};
 vm.runInNewContext(src,ctx);
 return ctx.studyMastery;
}
test('auto mastery routes, mastery parsing, target pick and answer matching',()=>{
 const s=load();
 const cat=s.parseRoute('/singleCourse/knowledgeStudy/111/222');
 assert.equal(cat.kind,'catalog');assert.equal(cat.course,'111');assert.equal(cat.classId,'222');
 assert.equal(s.parseRoute('/learnPage/111/222/333').pointId,'222');
 assert.equal(s.parseRoute('/masteryHistory/111/333/222').classId,'333');
 const preview=s.parseRoute('/examPreview/111/222/333/444/555');
 assert.equal(preview.kind,'preview');assert.equal(preview.pointId,'444');assert.equal(preview.classId,'555');
 const result=s.parseRoute('/point/111/222/333/444/555');
 assert.equal(result.kind,'result');assert.equal(result.pointId,'444');
 assert.equal(s.parseRoute('/home'),null);

 assert.equal(s.masteryOf('77% 掌握度'),77);
 assert.equal(s.masteryOf('0% 掌握度 学习进度 100%'),0);
 assert.equal(s.masteryOf('免考知识点 0% 掌握度'),null);

 const items=[{id:'1',score:94,progress:100},{id:'2',score:90,progress:100},{id:'3',score:null,progress:100},
  {id:'4',score:52,progress:100},{id:'5',score:77,progress:88},{id:'6',score:77,progress:100}];
 assert.equal(s.pickNext(items,[]).id,'4');
 assert.equal(s.pickNext(items,['4']).id,'6');
 assert.equal(s.pickNext(items,['4','6']),null);

 const q={stem:'题干 A',options:['甲','乙','丙'],type:'多选题'};
 assert.equal(JSON.stringify(s.matchAnswers(q,[{stem:'题干 A',answers:['乙','甲']}])),'[1,0]');
 assert.equal(s.matchAnswers(q,[{stem:'别的',answers:['甲']}]),null);
 assert.equal(s.matchAnswers(q,[{stem:'题干 A',answers:['不存在']}]),null);
});