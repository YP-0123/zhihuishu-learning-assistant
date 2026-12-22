const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../extension/helper.js'),'utf8');
test('history requires matching practice intent and retries only the improvement action',()=>{
 let now=100000,clicks=0,poll,dialog=false;
 const history='/masteryHistory/111/333/222';
 const btn={innerText:'去提升 →',getClientRects:()=>[1],getAttribute:()=>null,click:()=>clicks++};
 const ctx={location:{pathname:history},window:{addEventListener(){}},Date:{now:()=>now},
  sessionStorage:{getItem:()=>JSON.stringify({course:'111',history,until:145000}),removeItem(){}},
  document:{body:{innerText:''},querySelector:s=>s.includes('dialog')?dialog:btn},
  chrome:{runtime:{sendMessage:async()=>{}}},setInterval:f=>poll=f,clearInterval(){}};
 vm.runInNewContext(src,ctx);assert.equal(clicks,1);
 now+=4000;poll();assert.equal(clicks,1);
 now+=5000;dialog=true;poll();assert.equal(clicks,1);
 dialog=false;poll();assert.equal(clicks,2);
 ctx.location.pathname='/masteryHistory/111/333/444';now+=9000;poll();assert.equal(clicks,2);
});
