const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=require('node:fs').readFileSync(__dirname+'/../extension/helper.js','utf8');
function make(){
 const label={textContent:'流畅'},note={},opt={quality:'高清'};
 let clicks=0,now=10;
 const button={textContent:'高清',matches:()=>false,click:()=>clicks++};
 const box={querySelector:()=>label,querySelectorAll:()=>[button]};
 const video={closest:()=>({querySelector:()=>box}),readyState:4};
 const location={pathname:'a'};
 const sync=vm.runInNewContext('let qualityAttempt=null;\n'+src.slice(src.indexOf('  function syncQuality'),src.indexOf('  function tick()'))+';syncQuality',
 {location,Date:{now:()=>now},opt,$:()=>note,text:e=>e.textContent});
 return {label,note,button,opt,location,run:(apply=true)=>{sync(video,apply);now+=1000;return clicks}};
}
test('follow site, paused and unavailable modes preserve current stream',()=>{
 const q=make();assert.equal(q.run(false),0);q.opt.quality='';assert.equal(q.run(),0);
 q.opt.quality='高清';q.button.textContent='流畅';assert.equal(q.run(),0);assert.match(q.note.textContent,/暂无高清/);
});
test('apply only when needed and restore on next video',()=>{
 const q=make();assert.equal(q.run(),1);q.label.textContent='高清';assert.equal(q.run(),1);
 q.location.pathname='b';q.label.textContent='流畅';assert.equal(q.run(),2);
});
test('unresponsive quality menu cannot cause an endless stream restart',()=>{
 const q=make();for(let i=0;i<30;i++)q.run();assert.equal(q.run(),2);assert.match(q.note.textContent,/未确认/);
});
