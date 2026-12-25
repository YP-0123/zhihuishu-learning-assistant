'use strict';
importScripts('questions.js');
const db=new Promise((ok,fail)=>{
 const r=indexedDB.open('study-local',1);
 r.onupgradeneeded=()=>{r.result.createObjectStore('bank',{keyPath:'id'});r.result.createObjectStore('courses')};
 r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);
});
async function tx(store,mode,fn){
 const d=await db;
 return new Promise((res,rej)=>{
  const t=d.transaction(store,mode),s=t.objectStore(store);let value;
  t.oncomplete=()=>res(value);t.onabort=()=>rej(t.error||Error('写入失败'));
  fn(s,r=>{value=r});
 });
}
function read(store,key){return tx(store,'readonly',(s,set)=>{const r=key?s.get(key):s.getAll();r.onsuccess=()=>set(r.result)})}
function save(q){return tx('bank','readwrite',(s,set)=>{
 const r=s.get(QBank.key(q));r.onsuccess=()=>{s.put(QBank.merge(r.result,q));const c=s.count();c.onsuccess=()=>set(c.result)};
})}
function openBank(){return chrome.tabs.create({url:chrome.runtime.getURL('bank.html')}).then(()=>true)}
chrome.action.onClicked.addListener(openBank);
async function handle(m,s){
 const u=new URL(s.url),self=u.protocol==='chrome-extension:'&&u.host===chrome.runtime.id;
 const course=u.host==='ai-smart-course-student-pro.zhihuishu.com';
 const practice=u.host==='studentexamcomh5.zhihuishu.com'&&u.pathname.startsWith('/studentReviewTestOrExam/');
 const exam=u.host==='examloop.zhihuishu.com'&&u.pathname.startsWith('/exam/');
 if(!self&&!course&&!practice&&!exam)throw Error('页面不支持');
 if(m.op==='open')return openBank();
 if(m.op==='restore'&&self){
   const q=m.q;q.id=QBank.key(q);
   return tx('bank','readwrite',(s,set)=>{const r=s.get(q.id);r.onsuccess=()=>{if(!r.result)s.add(q);set(!r.result)}});
 }
 if(m.op==='all'&&self)return read('bank');
 if(m.op==='names'&&self)return (await read('courses')).filter(x=>x.id);
 const intent='practice:'+s.tab?.id+':'+m.course;
 const collected='saved:'+s.tab?.id+':'+m.course;
 if(m.op==='isCollected' && course && (u.pathname.startsWith('/examPreview/'+m.course+'/') || u.pathname.startsWith('/singleCourse/knowledgeStudy/'+m.course+'/'))){
   const v=await read('courses',collected);
   return v?.run===m.run && v?.point===m.id && v?.expires>Date.now();
 }
 if(m.op==='collected' && practice && u.pathname.split('/')[5]===m.course)
   return tx('courses','readwrite',store=>store.put({point:m.id,run:m.run,expires:Date.now()+7200000},collected));
 if(m.op==='startPractice'&&course&&u.pathname.split('/')[2]===m.course)
   return tx('courses','readwrite',s=>s.put({expires:Date.now()+120000,queue:m.queue||null},intent));
 if(m.op==='takePractice'&&practice&&u.pathname.split('/')[5]===m.course)
   return tx('courses','readwrite',(s,set)=>{
     const r=s.get(intent);
     r.onsuccess=()=>{set(r.result?.expires>Date.now()?(r.result.queue||true):false);if(r.result)s.delete(intent)};
   });
 if(m.op==='course'&&course&&m.name&&m.course)return tx('courses','readwrite',s=>s.put({id:m.course,name:m.name},m.course));
 if(m.op==='previewSave'&&course&&u.pathname.startsWith('/examPreview/'+m.q.course+'/')&&m.q.answers?.length)return save(m.q);
 if(m.op==='examPatch'&&self){let n=0;for(const it of (m.items||[])){if(!it||typeof it.id!=='string'||!Array.isArray(it.answers)||!it.answers.length)continue;await tx('bank','readwrite',(s,set)=>{const r=s.get(it.id);r.onsuccess=()=>{const q=r.result;if(!q){set(false);return}q.answers=[...it.answers];q.answerSource='exam-verified';s.put(q);set(true)}});n++}return n}
 if(m.op==='autoGet')return (await read('courses','auto:'+(s.tab?.id||0)))||null;
 if(m.op==='autoSet'&&m.state)return tx('courses','readwrite',store=>store.put(m.state,'auto:'+(s.tab?.id||0)));
 if(m.op==='autoClear')return tx('courses','readwrite',store=>store.delete('auto:'+(s.tab?.id||0)));
 if(m.op==='autoDump'&&self)return (await read('courses')).filter(x=>x&&x.startedAt&&x.phase);
 if(m.op==='autoAnswers'&&practice&&u.pathname.split('/')[5]===m.course){const all=await read('bank');return (all||[]).filter(q=>q.course===m.course&&q.answers&&q.answers.length).map(q=>({stem:q.stem,type:q.type,options:q.options,answers:q.answers,analysis:q.analysis||''}));}
 if(m.op==='examAnswers'&&exam){const mm=u.pathname.match(/^\/exam\/\d+\/(\d+)\//);if(mm&&mm[1]===m.course){const all=await read('bank');return (all||[]).filter(q=>q.course===m.course&&q.answers&&q.answers.length).map(q=>({stem:q.stem,type:q.type,options:q.options,answers:q.answers,analysis:q.analysis||''}));}}
 if(m.op==='examSave'&&exam){const mm=u.pathname.match(/^\/exam\/\d+\/(\d+)\//);if(!mm||mm[1]!==m.course)return 0;let n=0;for(const raw of (m.qs||[])){if(!raw||typeof raw.stem!=='string'||typeof raw.type!=='string'||!Array.isArray(raw.options))continue;const q={...raw,course:m.course,visit:raw.visit||('exam-'+m.course),topic:raw.topic||(m.examName||'期末考试')};q.id=QBank.key(q);await tx('bank','readwrite',(s,set)=>{const r=s.get(q.id);r.onsuccess=()=>{const merged=QBank.merge(r.result,q);merged.exam=m.examName||'期末考试';if(q.num)merged.qno=q.num;if(m.examTestId)merged.examTestId=m.examTestId;s.put(merged);set(true)}});n++}return n}
 if(m.op==='save'&&practice)return save(m.q);
 if(m.op==='summary'&&(course||practice))return tx('bank','readonly',(s,set)=>{
   const r=s.openCursor();let count=0,topics=new Set();r.onsuccess=()=>{const c=r.result;if(!c)return set({count,topics:topics.size});if(c.value.course===m.course){count++;c.value.topics.forEach(t=>topics.add(t))}c.continue()};
 });
 if(m.op==='autoStopAll'&&self)return tx('courses','readwrite',(s,set)=>{const r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c)return set(true);if(c.value&&c.value.phase&&c.value.startedAt)s.delete(c.key);c.continue();}});
 throw Error('未知操作');
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{handle(m,s).then(value=>reply({value}),e=>reply({error:String(e)}));return true});