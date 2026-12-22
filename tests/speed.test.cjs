const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const s=require('node:fs').readFileSync(__dirname+'/../extension/helper.js','utf8');
const sync=vm.runInNewContext(s.slice(s.indexOf('  const speedAttempts'),s.indexOf('  function tick()'))+'\nsyncSpeed');
test('closed menu, stale label, 1.0 option, repeated ticks and new player',()=>{
 for(const rate of [1.5,1.25,1]){
  const label={textContent:rate===1?'X 1.5':'X 1.0'};
  let clicks=0;
  const box={querySelector:()=>label,querySelectorAll:()=>['1.0','1.25','1.5'].map(n=>({offsetWidth:0,getAttribute:()=>n,click(){clicks++;label.textContent='X '+n}}))};
  const video={playbackRate:rate,closest:()=>({querySelector:()=>box})};
  sync(video,rate);sync(video,rate);
  assert.equal(clicks,1);assert.equal(+label.textContent.slice(2),rate);assert.equal(video.playbackRate,rate);
 }
});
test('missing native menu still sets actual rate',()=>{
 const video={playbackRate:1,closest:()=>({querySelector:()=>null})};
 const run=vm.runInNewContext(s.slice(s.indexOf('  const speedAttempts'),s.indexOf('  function tick()'))+'\nsyncSpeed',{document:{querySelector:()=>null}});
 run(video,1.5);assert.equal(video.playbackRate,1.5);
});
