'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
require('./questions.js');require('./office.js');
const q={course:'101',visit:'v1',topic:'示例',type:'单选题',stem:'测试 < 2 & 3',options:['甲','乙'],answers:['乙']};
test('extension package and JavaScript syntax',()=>{
 const m=JSON.parse(read('manifest.json'));assert.equal(m.manifest_version,3);assert(!m.permissions);assert(!m.host_permissions);
 assert.equal(m.content_scripts.length,2);
 for(const f of [...m.content_scripts.flatMap(c=>c.js),m.background.service_worker,'bank.js','selftest.js','office.js']){
  const src=read(f);new vm.Script(src);assert(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|document\.cookie|\.currentTime\s*=(?!=)/.test(src));
 }
});
test('same item after reordering, separate courses and different choices',()=>{
 assert.equal(QBank.key(q),QBank.key({...q,options:['乙','甲']}));
 for(const alt of [{course:'102'},{options:['丙','乙']},{type:'多选题'}])assert.notEqual(QBank.key(q),QBank.key({...q,...alt}));
 assert.deepEqual(QBank.answer('B、A',q.options),['乙','甲']);
});
test('dedupe visits, preserve published answers and count explicit errors',()=>{
 let r=QBank.merge(null,q);r=QBank.merge(r,{...q,answers:[],mine:['甲'],wrong:true});
 assert.equal(r.visits.length,1);assert.equal(Office.wrong(r),1);
 r=QBank.merge(r,{...q,visit:'v2',topic:'其他'});assert.equal(r.visits.length,2);assert.equal(r.topics.length,2);assert.deepEqual(r.answers,['乙']);
});
test('offline Office files and self-test answer isolation',async()=>{
 const rows=[QBank.merge(null,{...q,answers:['ANSWER-UNIQUE']})];
 const xml=async b=>Buffer.from(await b.arrayBuffer()).toString();
 assert.match(await xml(Office.sheet(rows)),/xl\/worksheets\/sheet1.xml/);
 assert.doesNotMatch(await xml(Office.word(rows,false)),/ANSWER-UNIQUE/);
 assert.match(await xml(Office.word(rows,true)),/ANSWER-UNIQUE/);
});
test('no answer selection or submit actions',()=>{
 assert.doesNotMatch(read('capture.js'),/dispatchEvent|\.checked\s*=|\.submit\(|\.value\s*=/);
 assert.match(read('capture.js'),/font-sec-style-node/);
});
