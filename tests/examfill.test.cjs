'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/../extension/examFill.js','utf8');
function load(){
  const ctx={console,setTimeout,location:{hostname:'example.com',pathname:'/'},document:{},chrome:{}};
  vm.createContext(ctx);vm.runInContext(src,ctx);
  return ctx.studyExamFill;
}
const T=load();
const arr=x=>x?Array.from(x):x;
test('examFill findRecord: 按题干匹配并选最长 stem',()=>{
  const recs=[{stem:'马克思主义是立党立国的根本指导思想',answers:['A']},{stem:'马克思主义是立党立国的根本指导思想，是全党全国人民为实现中华民族伟大复兴而奋斗的行动指南',answers:['B']}];
  const r=T.findRecord('1、单选题 马克思主义是立党立国的根本指导思想，是全党全国人民为实现中华民族伟大复兴而奋斗的行动指南 2分 A 选项一 B 选项二',recs);
  assert.equal(r.answers[0],'B');
  assert.equal(T.findRecord('2、单选题 完全无关的题目',recs),null);
  assert.equal(T.findRecord('太短',[{stem:'太短',answers:['A']}]),null);
});
test('examFill answerIdx: 选项文本匹配与多选',()=>{
  assert.deepEqual(arr(T.answerIdx({answers:['毛泽东思想','邓小平理论']},['A 毛泽东思想','B 邓小平理论','C 其他'])),[0,1]);
  assert.equal(T.answerIdx({answers:['不存在的选项']},['A 甲','B 乙']),null);
  assert.deepEqual(arr(T.answerIdx({answers:['乙']},['A 甲','B 乙'])),[1]);
});
test('examFill answerIdx: 判断题 对/错 与 正确/错误 等价',()=>{
  assert.deepEqual(arr(T.answerIdx({answers:['对']},['A 正确','B 错误'])),[0]);
  assert.deepEqual(arr(T.answerIdx({answers:['错']},['A 正确','B 错误'])),[1]);
});
test('examFill norm/tight: 全角与空白归一',()=>{
  assert.equal(T.tight('  马克思　主义 \n 概论  '),'马克思主义概论');
});
