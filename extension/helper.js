(() => {
  'use strict';
  const roundKey='study:practice-round:220';
  function round(){
    try{
      const r=JSON.parse(sessionStorage.getItem(roundKey));
      if(r && r.until>Date.now() && r.catalog==='/singleCourse/knowledgeStudy/'+r.course+'/'+r.classId && /^\d+$/.test(r.course) && /^\d+$/.test(r.classId))return r;
    }catch{}
    return null;
  }
  function keepRound(r){
    try{
      if(r)sessionStorage.setItem(roundKey,JSON.stringify({...r,until:Date.now()+7200000}));
      else sessionStorage.removeItem(roundKey);
      return true;
    }catch{return false}
  }
  function sequenceTarget(items,seen){
    return items.find(x=>x.ready && needsPractice(x.score) && !seen.includes(x.id));
  }
  const flowKey='study:practice-entry:v212';
  function flow(){
    try{
      const x=JSON.parse(sessionStorage.getItem(flowKey)||'null');
      if(x && Date.now()<x.until)return x;
    }catch{}
    return null;
  }
  function clearFlow(){try{sessionStorage.removeItem(flowKey)}catch{}}
  function setFlow(x){
    try{sessionStorage.setItem(flowKey,JSON.stringify({...x,until:Date.now()+45000}));return true}
    catch{return false}
  }
  let historyAttempts=0,historyTime=0;
  function historyStep(){
    const x=flow();
    if(!x || x.history!==location.pathname)return false;
    if(document.hidden || [...document.querySelectorAll('[role="dialog"],.el-overlay,.el-message-box')].some(e=>
       e.getClientRects().length && getComputedStyle(e).visibility!=='hidden') ||
       /人机验证|安全验证|请先登录|拖动滑块/.test(document.body.innerText))return true;
    const btn=document.querySelector('.mastery-title .improve-btn');
    if(!btn?.getClientRects().length || !/^去提升\s*→?$/.test(btn.innerText.trim()) ||
       btn.getAttribute('aria-disabled')==='true'||Date.now()-historyTime<8000)return true;
    if(historyAttempts>=3){clearFlow();return false}
    historyAttempts++;historyTime=Date.now();
    chrome.runtime.sendMessage({op:'startPractice',course:x.course,queue:round()?.history===location.pathname?round():null}).catch(()=>{});
    btn.click();
    return true;
  }
  let previewPath='';
  if(location.pathname.startsWith('/masteryHistory/')){
    if(historyStep()){
      const poll=setInterval(()=>{if(previewStep()||!historyStep())clearInterval(poll)},1500);
      window.addEventListener('pagehide',clearFlow,{once:true});
    }
    if(globalThis.addEventListener){
      const watch=setInterval(()=>{if(previewStep()||!location.pathname.startsWith('/masteryHistory/'))clearInterval(watch)},1200);
    }
    return;
  }
  function previewStep(){
    if(!location.pathname.startsWith('/examPreview/'))return false;
    const path=location.pathname;
    if(previewPath===path)return true;
    previewPath=path;
    const note=document.createElement('aside');
    note.style.cssText='position:fixed;bottom:20px;left:16px;background:#094e52;color:white;padding:12px;border-radius:10px;z-index:2147483646';
    note.textContent='正在核对解析与答题卡…';
    document.body.append(note);
    let busy=false,count=0,startedAt=Date.now();
    const timer=setInterval(async()=>{
      if(path!==location.pathname){clearInterval(timer);note.remove();return}
      if(busy)return;
      busy=true;
      try{
        const n=await globalThis.studyPreview.collect();
        if(n===-1){if(Date.now()-startedAt>120000){clearInterval(timer);note.textContent='解析或题号不完整，已留在本页。请核对后刷新。'}return;}
        if(!n){
          if(++count>=25){clearInterval(timer);note.textContent='解析或题号不完整，已留在本页。请核对后刷新。'}
          return;
        }
        clearInterval(timer);
        note.textContent='已保存 '+n+' 道题的参考答案 · 本地题库';
        const r=round();
        if(!r?.id||path.split('/')[2]!==r.course||!path.split('/').includes(r.id))return;
        const res=await chrome.runtime.sendMessage({op:'isCollected',course:r.course,id:r.id,run:r.run});
        if(res?.value===true && round()?.run===r.run && path===location.pathname)location.assign(r.catalog);
      }catch{clearInterval(timer);note.textContent='未确认全部写入，请刷新解析页重试。'}
      finally{busy=false}
    },1200);
    return true;
  }
  if(previewStep())return;
  const route = location.pathname.match(/^\/(?:learnPage|singleCourse\/knowledgeStudy)\/(\d+)\/(?:\d+\/)?(\d+)\/?$/);
  if (!route) {
    if (location.pathname.startsWith('/point/')) {
      const watch=setInterval(()=>{if(location.pathname.startsWith('/examPreview/')){clearInterval(watch);previewStep();}},800);
      window.addEventListener('pagehide',()=>clearInterval(watch),{once:true});
    }
    return;
  }
  const COURSE_ID = route[1];
  const COURSE = '/learnPage/' + COURSE_ID + '/';
  const CATALOG = '/singleCourse/knowledgeStudy/' + COURSE_ID + '/' + route[2];
  let catalogSignature = '';
  let catalogStableSince = 0;
  let DESIRED_RATE = 1.5;
  if (!location.pathname.startsWith(COURSE) && location.pathname !== CATALOG) return;
  if (document.getElementById('study-review-v2')) return;
  const KEY = 'study-v2:' + COURSE_ID + ':' + route[2] + ':enabled';
  const RECHECK_KEY = 'study-v2:' + COURSE_ID + ':' + route[2] + ':end-recheck';
  const RETRY_KEY = 'study-v2:' + COURSE_ID + ':' + route[2] + ':normal-replay';
  const VERIFIED_KEY = 'study-v2:' + COURSE_ID + ':' + route[2] + ':verified-all-resources';
  let verifiedPoints = new Set();
  try { verifiedPoints = new Set(JSON.parse(sessionStorage.getItem(VERIFIED_KEY) || '[]')); } catch (_) {}
  let retry = null;
  try { retry = JSON.parse(sessionStorage.getItem(RETRY_KEY) || 'null'); } catch (_) {}
  function clearRetry() {
    retry = null;
    try { sessionStorage.removeItem(RETRY_KEY); } catch (_) {}
  }
  let recheck = null;
  try { recheck = JSON.parse(sessionStorage.getItem(RECHECK_KEY) || 'null'); } catch (_) {}
  function clearRecheck() {
    recheck = null;
    try { sessionStorage.removeItem(RECHECK_KEY); } catch (_) {}
  }
  const host = document.createElement('div');
  host.id = 'study-review-v2';
  host.style.cssText='position:fixed;left:16px;bottom:20px;z-index:2147483646';
  const ui=host.attachShadow({mode:'closed'}), $=s=>ui.querySelector(s);
  ui.innerHTML=`<style>section{font:13px/1.56 system-ui;color:#132b46;background:white;border:1px solid #c8d5df;border-radius:14px;box-shadow:0 6px 28px #1233;padding:13px;width:282px}header{font-weight:bold;cursor:move;touch-action:none}p{margin:7px 0;white-space:pre-line;overflow-wrap:anywhere}button,select{font:inherit;cursor:pointer;border:none;border-radius:6px;padding:5px 8px;color:#14324b;background:#eaf1f6;margin:2px}#start,#review{background:#09645f;color:white}#status{background:#eff8f5;padding:8px;border-radius:8px}small{color:#506b78}#logs{font-size:12px;max-height:135px;overflow:auto}</style>
  <section><header>学习与复习 · 2.2.3 <button id="fold">收起</button></header><div>
  <p id="progress"></p><small id="counts"></small><p id="status"></p>
  <button id="start">开始／继续</button><button id="pause">暂停</button><button id="stop">停止</button>
  <p><label>倍速 <select id="speed" aria-label="播放速度"><option value="1">1×</option><option value="1.25">1.25×</option><option selected value="1.5">1.5×</option></select></label>
  <label>清晰度 <select id="quality"><option value="">跟随网站</option><option value="流畅">流畅</option><option value="高清">高清</option></select></label></p>
  <small id="qualityState" aria-live="polite"></small>
  <p><button id="firstPractice">从第一节练习</button><button id="review">去提升</button><button id="catalog">总目录</button><button id="bank">本地题库</button><button id="autoMastery">自动提分</button></p>
  <details id="practiceList" hidden><summary id="practiceSummary"></summary><div id="practiceRows" style="max-height:155px;overflow:auto"></div></details>
  <label><input type="checkbox" id="auto">必学完成且掌握度低于 90% 时打开「去提升」</label>
  <details><summary>本次日志</summary><p id="logs"></p></details><small>依次打开视频和课件，必学全部完成后换节。</small></div></section>`;
  document.documentElement.append(host);
  const settings='study-v2-ui';
  let opt={};try{opt=JSON.parse(localStorage.getItem(settings)||'{}')}catch{}
  const remember=()=>{try{localStorage.setItem(settings,JSON.stringify(opt))}catch{}};
  const position=(x,y)=>{host.style.left=Math.max(0,Math.min(x,innerWidth-host.offsetWidth))+'px';host.style.top=Math.max(0,Math.min(y,innerHeight-host.offsetHeight))+'px';host.style.bottom='auto'};
  if(opt.xy)position(...opt.xy);
  let drag;
  $('header').onpointerdown=e=>{if(e.target!==$('header'))return;drag=[e.clientX-host.offsetLeft,e.clientY-host.offsetTop];e.target.setPointerCapture(e.pointerId)};
  $('header').onpointermove=e=>{if(drag)position(e.clientX-drag[0],e.clientY-drag[1])};
  $('header').onpointerup=()=>{if(drag){drag=null;opt.xy=[host.offsetLeft,host.offsetTop];remember()}};
  $('#fold').onclick=()=>{$('div').hidden=!$('div').hidden;$('#fold').textContent=$('div').hidden?'展开':'收起';if(opt.xy)position(...opt.xy)};
  if([1,1.25,1.5].includes(opt.speed))DESIRED_RATE=opt.speed;
  $('#speed').value=String(DESIRED_RATE);
  $('#speed').onchange=()=>{
    opt.speed=DESIRED_RATE=Number($('#speed').value);
    remember();
    const v=document.querySelector('#vjs_videoContStudy video');
    if(v && !guard()) syncSpeed(v,DESIRED_RATE);
  };
  const qualitySelect = $('#quality');
  if (!['流畅','高清'].includes(opt.quality)) opt.quality='';
  qualitySelect.value=opt.quality;
  let qualityAttempt=null;
  qualitySelect.onchange=()=>{
    opt.quality=qualitySelect.value;
    remember();
    qualityAttempt=null;
    const v=document.querySelector('#vjs_videoContStudy video');
    if (!guard() && !document.getElementById('local-course-continuation')) syncQuality(v,true);
  };
  $('#auto').checked=!!opt.auto;
  $('#auto').onchange=()=>{opt.auto=$('#auto').checked;remember()};
  $('#bank').onclick=()=>chrome.runtime.sendMessage({op:'open'});
  $('#autoMastery').onclick=()=>{if(globalThis.studyMastery)globalThis.studyMastery.start(COURSE_ID,route[2]);else status('自动提分模块未加载，请重新加载扩展');};
  $('#catalog').onclick=()=>{pause('已暂停');location.assign(CATALOG)};
  $('#review').onclick=()=>{
    pause('按目录查找掌握度低于 90% 的知识点…');
    if(!keepRound({course:COURSE_ID,classId:route[2],catalog:CATALOG,seen:[],run:String(Date.now())}))return status('无法保存练习进度');
    queueSignature='';queueSince=Date.now();
    if(location.pathname!==CATALOG)location.assign(CATALOG);
    else tick();
  };
  function readEnabled(){try{return sessionStorage.getItem(KEY)==='yes'}catch{return false}}
  function writeEnabled(v){try{if(v)sessionStorage.setItem(KEY,'yes');else sessionStorage.removeItem(KEY)}catch{}}
  let enabled = readEnabled();
  let pending = null;
  let lastKey = '';
  let endedKey = '';
  let endedSince = 0;
  let stopped = false;
  let loadingSince = Date.now();
  let videoLoadingSince = 0;
  let resumeInFlight = false;
  let catalogPending = null;
  const bound = new WeakSet();
  const text = e => (e?.textContent || '').replace(/\s+/g, ' ').trim();
  const status=s=>{
    if($('#status').textContent===s)return;
    $('#status').textContent=s;
    $('#logs').textContent=(new Date().toLocaleTimeString()+' '+s.replace(/\n/g,' ')+'\n'+$('#logs').textContent).split('\n').slice(0,12).join('\n');
  };
  function pause(reason) {
    keepRound(null);clearFlow();clickCount=0;
    enabled = false;
    pending = null;
    writeEnabled(false);
    status(reason);
  }
  const cards = () => [...document.querySelectorAll('.resources-list .basic-info-video-card-container')];
  const title = e => text(e?.querySelector('h5'));
  const durationSeconds = e => {
    const m = text(e?.querySelector('.page-num') || e).match(/\b(?:(\d+):)?(\d{2}):(\d{2})\b/);
    return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
  };
  const isVideoCard = e => durationSeconds(e) !== null;
  const matchesVideo = (e, video) => {
    const expected = durationSeconds(e);
    return expected !== null && !!video && Number.isFinite(video.duration) && video.duration > 0 && Math.abs(video.duration - expected) <= 2;
  };
  const selectedCard = (list, video) => {
    const marked = list.find(e => e.classList.contains('active'));
    // A mounted old video must not override the selected document card.
    if (marked && !isVideoCard(marked)) return marked;
    const matches = list.filter(e => matchesVideo(e, video));
    const matched = matches.length === 1 ? matches[0] : null;
    if (matched && (!marked || !matchesVideo(marked, video))) return matched;
    return marked || matched;
  };
  const done=e=>{
    const flag=text(e?.querySelector('.finished-icon'));
    return !!e?.querySelector('.finished-icon')&&(/^已完成$/.test(flag)||/^100(?:\.0+)?\s*%$/.test(flag));
  };
  const pointId = () => location.pathname.startsWith(COURSE)
    ? location.pathname.slice(COURSE.length).split('/')[0] : '';
  const catalogCards = () => [...document.querySelectorAll('.item-content[knowledgeid]')];
  const catalogProgress = e => {
    const value = text(e.querySelector('.progress-num'));
    const match = value.match(/(\d+(?:\.\d+)?)\s*%/);
    return match ? Number(match[1]) : null;
  };
  const currentKey = () => {
    const list = cards();
    const video = document.querySelector('#vjs_videoContStudy video');
    return location.pathname + '|' + title(selectedCard(list, video));
  };
  const visible = e => !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  function guard() {
    if (!location.pathname.startsWith(COURSE) && location.pathname !== CATALOG) return '已离开本课程，助手暂停。';
    const dialogs = [...document.querySelectorAll('[role="dialog"],.el-overlay,.el-message-box')].filter(visible);
    if (dialogs.length) return '检测到弹窗，请先自行处理，再点继续。';
    const body = document.body.innerText;
    if (/请重新登录|登录已失效|请先登录|安全验证|拖动滑块|图形验证码|人机验证|人脸识别/.test(body)) return '需要登录或验证，助手已暂停，请本人处理。';
    return '';
  }
  function openCard(card) {
    pending = { path: location.pathname, target: title(card), node: card, since: Date.now() };
    card.click();
    status('正在打开：' + pending.target);
  }
  document.addEventListener?.('click',event=>{
    const b=event.target.closest?.('button');
    if(location.pathname.startsWith(COURSE) && b && text(b)==='去提升' && !b.disabled){
      if(event.isTrusted){
        pause('正在进入掌握度练习…');planPoint(pointId());clickAt=Date.now();clickCount=1;
      }
      chrome.runtime.sendMessage({op:'startPractice',course:COURSE_ID,queue:round()?.path===location.pathname?round():null}).catch(()=>{});
    }
  },true);
  function planPoint(id){
    return setFlow({course:COURSE_ID,path:COURSE+id+'/'+route[2],history:'/masteryHistory/'+COURSE_ID+'/'+route[2]+'/'+id});
  }
  $('#firstPractice').onclick=()=>{
    pause('正在查找目录第一个知识点…');
    if(!setFlow({catalog:CATALOG}))return status('无法保存练习入口，请手动进入。');
    if(location.pathname!==CATALOG)location.assign(CATALOG);
    else tick();
  };
  let firstSeen='',firstAt=0,clickAt=0,clickCount=0;
  let verifiedRound='',checkingRound=false;
  let queueSignature='',queueSince=Date.now(),queueChanged=0;
  function runQueue(r){
    if(document.hidden)return true;
    const reason=guard();if(reason){pause(reason);return true}
    if(Date.now()-queueSince>45000){pause('目录加载超时，请重新点去提升。');return true}
    const items=catalogCards().map(e=>({e,id:e.getAttribute('knowledgeid'),score:masteryOf(e.innerText||e.textContent),ready:catalogProgress(e)===100}));
    const signature=items.map(x=>x.id+':'+x.score+':'+x.ready).join(',');
    if(signature!==queueSignature){queueSignature=signature;queueChanged=Date.now()}
    if(!items.length||Date.now()-queueChanged<3000||[...document.querySelectorAll('.el-loading-mask,[aria-busy="true"]')].some(visible)){
      status('正在核对目录和最新掌握度…');return true;
    }
    if(r.id && verifiedRound!==r.run+'-'+r.id){
      if(!checkingRound){
        checkingRound=true;
        chrome.runtime.sendMessage({op:'isCollected',course:r.course,id:r.id,run:r.run}).then(res=>{
          if(round()?.run!==r.run)return;
          if(res?.value===true)verifiedRound=r.run+'-'+r.id;
          else pause('上节收录尚未确认。请点去提升重新核对目录。');
        }).catch(()=>{if(round()?.run===r.run)pause('无法核对本地题库，请重新加载扩展。')}).finally(()=>{checkingRound=false});
      }
      return true;
    }
    if(r.id && !r.seen.includes(r.id))r.seen.push(r.id);
    const next=sequenceTarget(items,r.seen);
    if(!next){
      const low=items.filter(x=>needsPractice(x.score));
      pause('本轮结束 · 仍低于 90% '+low.length+' 个，其中必学未完成 '+low.filter(x=>!x.ready).length+' 个。再次点去提升可复查。');
      return true;
    }
    const id=next.id;
    if(!planPoint(id)||!keepRound({...r,...flow(),id})){pause('练习进度保存失败');return true}
    status('正在进入 '+text(next.e.querySelector('.item-title'))+' · '+next.score+'%');
    next.e.click();return true;
  }
  function practiceStep(){
    const x=flow(),r=round();
    if(r?.catalog===location.pathname && !x)return runQueue(r);
    if(r?.catalog===location.pathname && x?.path && Date.now()-x.until+45000>15000){pause('进入知识点超时，请检查页面后重试。');return true}
    if(r?.path===location.pathname && !x){pause('提升入口超时，请检查本节必学状态。');return true}
    if(!x)return false;
    if(location.pathname.startsWith('/masteryHistory/'))return historyStep();
    if(x.catalog!==location.pathname && x.path!==location.pathname)return false;
    const reason=guard();if(reason){pause(reason);return true}
    if(document.hidden)return true;
    if(x.catalog){
      const first=catalogCards()[0],id=first?.getAttribute('knowledgeid');
      if(!id)return true;
      if(firstSeen!==id){firstSeen=id;firstAt=Date.now();return true}
      if(Date.now()-firstAt<2500)return true;
      if(!planPoint(id)){pause('请手动进入第一节');return true}
      status('正在进入首节 '+text(first.querySelector('.item-title')));
      first.click();return true;
    }
    if(/免考知识点|无练习题/.test(document.body.innerText)){pause('本节免考，无练习题。');return true}
    if(clickCount && Date.now()-clickAt<8000)return true;
    if(clickCount>=3){pause('三次未进入练习，请检查页面提示。');return true}
    const list=cards();
    if(!list.length||!list.every(done)){status('正在核对必学资源，请先完成本节必学。');return true}
    const b=[...document.querySelectorAll('button')].find(b=>visible(b)&&text(b)==='去提升'&&!b.disabled);
    if(b)clickPractice(b);
    else status('等待「去提升」加载…');
    return true;
  }
  function clickPractice(b){
    clickAt=Date.now();clickCount++;
    status('正在打开掌握度练习 '+clickCount+'/3');
    b.click();
  }
  function review(){
    const list=cards();
    if(!list.length||!list.every(done))return pause('请先完成本知识点全部必学资源。');
    const reason=guard();if(reason)return pause(reason);
    const button=[...document.querySelectorAll('button')].find(b=>visible(b)&&text(b)==='去提升'&&!b.disabled);
    if(!button)return pause('资源已完成，未找到可用的「去提升」，请在课程页检查。');
    pause('进入知识点练习后从第 1 题开始，逐题自动收录。请自行作答。');
    planPoint(pointId());clickPractice(button);
  }
  function masteryOf(value,detail=false) {
    const s=String(value||'').normalize('NFKC');
    if(/免考知识点|无练习题/.test(s))return null;
    const part=detail?s:s.split('学习进度')[0];
    const m=detail?part.match(/知识点最高掌握度\s*:?\s*(\d+(?:\.\d+)?)\s*%/):
      part.match(/(\d+(?:\.\d+)?)\s*%\s*掌握度/) || part.match(/掌握度\s*:?\s*(\d+(?:\.\d+)?)\s*%/);
    return m && Number(m[1])<=100 ? Number(m[1]) : null;
  }
  const needsPractice=score=>score!==null && score<90;
  let lastPractice=null;
  function practiceList(cat){
    $('#practiceList').hidden=!cat.length;
    if(!cat.length){lastPractice=null;return}
    const rows=cat.map(e=>({id:e.getAttribute('knowledgeid'),name:text(e.querySelector('.item-title')),score:masteryOf(e.innerText||e.textContent),ready:catalogProgress(e)===100}));
    const signature=JSON.stringify(rows);
    if(lastPractice===signature)return;
    lastPractice=signature;
    const low=rows.filter(r=>needsPractice(r.score)).sort((a,b)=>Number(b.ready)-Number(a.ready)||a.score-b.score);
    const pass=rows.filter(r=>r.score!==null&&r.score>=90).length;
    $('#practiceSummary').textContent='待重练 '+low.length+' · 达标 '+pass+' · 免考或未知 '+(rows.length-low.length-pass);
    const box=$('#practiceRows');
    box.textContent='';
    for(const r of low){
      const b=document.createElement('button');
      b.style.cssText='display:block;width:96%;text-align:left;white-space:normal';
      b.textContent=r.score+'% · '+(r.name||'未命名知识点')+(r.ready?'':'（先完成必学）');
      b.disabled=!r.ready;
      b.onclick=()=>{
        const target=catalogCards().find(e=>e.getAttribute('knowledgeid')===r.id);
        const reason=guard();
        if(reason)return pause(reason);
        if(!target||catalogProgress(target)!==100||!needsPractice(masteryOf(target.innerText||target.textContent)))return pause('掌握度或进度已变化，请核对目录。');
        pause('已暂停连播，请在知识点页面点「去提升」重练。');
        planPoint(r.id);target.click();
      };
      box.append(b);
    }
  }
  let leaving = false;
  function nextPoint() {
    if (leaving) return;
    const id=pointId();
    if(!id)return pause('请检查当前知识点。');
    verifiedPoints.add(id);
    try {
      sessionStorage.setItem(VERIFIED_KEY,JSON.stringify([...verifiedPoints]));
    } catch { return pause('无法保存已完成记录，已停止切换，避免重复进入。'); }
    if($('#auto').checked && needsPractice(masteryOf(document.body.innerText,true)))return review();
    writeEnabled(true);
    if (!readEnabled()) return pause('标签页无法保存连播状态，请检查网站存储权限。');
    status('本节已完成，正在查找下一节…');
    location.assign(CATALOG);
    leaving = true;
  }
  let lastCourse='',sample=null,lastCount=0;
  function update(){
    const list=cards(),cat=catalogCards(),v=document.querySelector('#vjs_videoContStudy video');
    const topic=text(document.querySelector('.section-item-collapse-info.active .title-text'));
    const name=!lastCourse&&document.body.innerText.split('\n').find(x=>/20\d\d年.{0,12}学期$/.test(x.trim())&&x.length<100);
    if(name&&name!==lastCourse){lastCourse=name;chrome.runtime.sendMessage({op:'course',name:name.trim(),course:COURSE_ID}).catch(()=>{})}
    const active=selectedCard(list,v);
    const percent=text(active?.querySelector('.finished-icon'));
    const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
    const line=v&&Number.isFinite(v.duration)?' · '+clock(v.currentTime)+' / '+clock(v.duration)+' · '+v.playbackRate+'×':'';
    const mastery=masteryOf(document.body.innerText,true);
    practiceList(cat);
    $('#progress').textContent=cat.length?'目录已完成 '+cat.filter(e=>catalogProgress(e)===100).length+' / '+cat.length:
      (topic?topic+'\n':'')+'必学 '+list.filter(done).length+' / '+list.length+' · '+(percent||'待确认')+line+(mastery!==null?'\n掌握度 '+mastery+'% · '+(needsPractice(mastery)?'待重练':'已达标'):/免考知识点|无练习题/.test(document.body.innerText)?'\n免考，无需重练':'\n掌握度待确认');
    $('#review').textContent='去提升';
    $('#review').disabled=false;
    if(Date.now()-lastCount>20000){
      lastCount=Date.now();
      chrome.runtime.sendMessage({op:'summary',course:COURSE_ID}).then(r=>{if(r?.value)$('#counts').textContent='本课已收录 '+r.value.count+' 题 · '+r.value.topics+' 个知识点'}).catch(()=>{});
    }
    if(v&&enabled&&Number.isFinite(v.duration)){
      const now=Date.now(),t=v.currentTime;
      if(sample&&sample.v===v&&sample.src===v.currentSrc&&sample.ready&&v.readyState>=2&&t-sample.t>(now-sample.at)/1000*2.2+16){
        clearRecheck();clearRetry();pause('检测到播放位置大幅前跳。已暂停助手，请检查播放器及其他扩展。');
      }
      sample={v,src:v.currentSrc,t,at:now,ready:v.readyState>=2&&t>1};
    }else sample=null;
  }
  function visitCatalog() {
    const list = catalogCards();
    const ids = new Set(list.map(e => e.getAttribute('knowledgeid')));
    const signature = [...ids].join('|');
    if (signature !== catalogSignature) {
      catalogSignature = signature;
      catalogStableSince = Date.now();
    }
    const busy = [...document.querySelectorAll('[aria-busy="true"],.el-loading-mask')].some(visible);
    if (!list.length || busy || list.some(e => catalogProgress(e) === null) || Date.now() - catalogStableSince < 3000) {
      if (Date.now() - loadingSince > 20000) return pause('课程总目录未能稳定加载，已暂停；请检查网页。');
      return status('等待课程总目录加载：已识别 ' + ids.size + ' 个知识点');
    }
    loadingSince = 0;
    if (catalogPending) {
      if (Date.now() - catalogPending.since > 20000) return pause('进入知识点超时，已暂停；请检查网页。');
      return status('正在进入知识点：' + catalogPending.title);
    }
    const next = list.find(e => catalogProgress(e) < 100 && !verifiedPoints.has(e.getAttribute('knowledgeid')));
    if (!next) {
      // Only a new run after reaching the end should revisit stale directory entries.
      verifiedPoints.clear();
      try { sessionStorage.removeItem(VERIFIED_KEY); } catch {}

      const unresolved = list.filter(e => catalogProgress(e) < 100);
      return pause(unresolved.length
        ? '本轮连播结束，已检查 ' + ids.size + ' 个知识点；仍有 ' + unresolved.length + ' 个未完成，请核对待学课件和学习记录。'
        : '当前目录的 ' + ids.size + ' 个知识点必学已完成，请展开待重练清单核对掌握度。');
    }
    catalogPending = { title: text(next.querySelector('.item-title')), since: Date.now() };
    next.click();
    status('正在进入知识点：' + catalogPending.title);
  }
  const speedAttempts = new WeakMap();
  function syncSpeed(video, rate) {
    const root = video.closest('#vjs_videoContStudy') || document;
    const box = root.querySelector('.speedBox') || document.querySelector('.speedBox');
    const value = box?.querySelector('span');
    const shown = () => Number(value?.textContent.match(/[0-9.]+/)?.[0]);
    if (video.playbackRate === rate && (!value || shown() === rate)) return;
    const option = box && [...box.querySelectorAll('.speedTab[rate]')]
      .find(el => Number(el.getAttribute('rate')) === rate);
    const prior = speedAttempts.get(video);
    if (option && (!prior || prior.option !== option || Date.now()-prior.time > 5000)) {
      // The site's menu is normally collapsed. Its handler updates both label and playback.
      speedAttempts.set(video, {option, time:Date.now()});
      option.click();
    }
    if (video.playbackRate !== rate) video.playbackRate = rate;
  }
  function syncQuality(video, apply) {
    const note=$('#qualityState');
    const target=opt.quality;
    const box=video && (video.closest('#vjs_videoContStudy')?.querySelector('.definiBox') ||
      (document.querySelectorAll('video').length===1 && document.querySelector('.definiBox')));
    if (!box) {
      note.textContent=target && video ? '等待播放器提供清晰度菜单' : '';
      return false;
    }
    const current=text(box.querySelector('span')) || text(box.querySelector('.switchLine.active'));
    const actual='当前画质 '+(current || '待确认');
    note.textContent=actual;
    if (!target || current===target) { qualityAttempt=null; return false; }
    const option=[...box.querySelectorAll('.definiLines .switchLine')].find(e=>text(e)===target);
    if (!option || option.matches('[disabled],[aria-disabled="true"],.disabled')) {
      note.textContent=actual+' · 本节暂无'+target;
      return false;
    }
    if (!apply || video.ended || video.seeking || video.readyState<1) return false;
    const now=Date.now();
    if (qualityAttempt && qualityAttempt.path===location.pathname && qualityAttempt.target===target) {
      if (now-qualityAttempt.time<8000) { note.textContent=actual+' · 正在切换'; return false; }
      if (qualityAttempt.count>=2) { note.textContent=actual+' · 切换未确认，请手动选择'; return false; }
    } else qualityAttempt={path:location.pathname,target,count:0};
    qualityAttempt.time=now;
    qualityAttempt.count++;
    note.textContent=actual+' · 正在切换到'+target;
    option.click();
    return true;
  }
  function tick() {
    if (stopped || leaving) return;
    if(document.getElementById('local-course-continuation')){
      pause('请先停用原版助手，再刷新课程页面。');return;
    }
    try {
      if(previewStep()||practiceStep())return;
      update();
      syncQuality(document.querySelector("#vjs_videoContStudy video"),false);
      if (location.pathname === CATALOG) {
        if (!enabled) return;
        const reason = guard();
        if (reason) return pause(reason);
        return visitCatalog();
      }
      const key = currentKey();
      if (key !== lastKey) { lastKey = key; endedKey = ''; endedSince = 0; }
      for (const v of document.querySelectorAll('video')) {
        if (!bound.has(v)) {
          bound.add(v);
          v.addEventListener('ended', () => { endedKey = currentKey(); endedSince = Date.now(); });
        }
      }
      if (!enabled) return;
      const reason = guard();
      if (reason) return pause(reason);
      const list = cards();
      const video = document.querySelector('#vjs_videoContStudy video');
      const active = selectedCard(list, video);
      const expected = document.body.innerText.match(/必学资源\s*全部\s*[·•]?\s*(\d+)/);
      if (expected && list.length < Number(expected[1])) {
        return status('等待全部必学资源加载：' + list.length + '/' + expected[1]);
      }
      if (pending) {
        if (pending.path !== location.pathname) pending = null;
        else {
          const same = list.filter(e => title(e) === pending.target);
          const target = list.includes(pending.node) ? pending.node :
            (same.length === 1 ? same[0] : null);
          if (target && done(target)) {
            pending = null;
          } else if (target && !isVideoCard(target)) {
            // A preview may close or leave the previous video selected.
            // Keep watching the requested resource, never repeatedly open it.
            return status('请阅读：' + pending.target + '。平台确认完成后自动继续。');
          } else if (!target || active !== target) {
            if (Date.now()-pending.since > 20000) pause('未能确认资源切换，请检查页面后点继续。');
            return;
          } else if (Date.now()-pending.since < 1800) return;
          else pending = null;
        }
      }
      if (!list.length) {
        if (!loadingSince) loadingSince = Date.now();
        if (Date.now() - loadingSince > 20000) return pause('资源列表加载超时，已暂停；请检查网页。');
        status('等待课程资源加载…');
        return;
      }
      loadingSince = 0;
      if (retry && (retry.path !== location.pathname || list.some(e => title(e) === retry.title && done(e)))) clearRetry();
      if (recheck) {
        if (recheck.path !== location.pathname) clearRecheck();
        else {
          const checked = list.find(e => title(e) === recheck.title);
          if (!checked) return status('等待刷新后的资源列表确认…');
          clearRecheck();
          if (!done(checked)) {
            if (retry && retry.path === location.pathname && retry.title === title(checked)) {
              return pause('正常重播后网站仍显示' + text(checked.querySelector('.finished-icon')) + '：' + title(checked) + '。请核对网站学习记录；助手不会跳过此资源。');
            }
            retry = { path: location.pathname, title: title(checked) };
            try { sessionStorage.setItem(RETRY_KEY, JSON.stringify(retry)); }
            catch (_) { return pause('无法保存恢复状态，请手动打开未完成的视频。'); }
            endedKey = ''; endedSince = 0;
            // Do not reset the default video to zero after a clip refresh.
            if (list.find(isVideoCard) !== checked && active !== checked) openCard(checked);
            status('网站仍未确认完成，保留平台起点并按所选倍速重试一次：' + title(checked));
            return;
          }
        }
      }
      if (list.every(done)) return nextPoint();
      const remaining = list.find(e => isVideoCard(e) && !done(e)) || list.find(e => !done(e));
      if (!active || done(active) || (!isVideoCard(active) && isVideoCard(remaining))) {
        if (!active && !video && isVideoCard(remaining)) {
          if (!videoLoadingSince) videoLoadingSince = Date.now();
          if (Date.now()-videoLoadingSince < 6000) return status('等待平台定位讲解片段…');
        }
        return openCard(remaining);
      }
      if (!isVideoCard(active)) return status('请阅读：' + title(active) + '。平台确认完成后自动继续。');
      if (!video) {
        if (!videoLoadingSince) videoLoadingSince = Date.now();
        if (Date.now() - videoLoadingSince > 20000) return pause('视频播放器加载超时，助手已暂停；请检查网页后点继续。');
        status('等待视频播放器加载：' + title(active));
        return;
      }
      videoLoadingSince = 0;
      // A clip boundary can pause a shared video without firing ended.
      const clip = document.body.innerText.match(/相关知识点讲解片段[：:\s]*\d+:\d\d:\d\d\s*[-–—]\s*(\d+):(\d\d):(\d\d)/);
      const end = clip && (+clip[1]*3600 + +clip[2]*60 + +clip[3]);
      const atBoundary = end > 0 && video.paused && !video.seeking &&
        matchesVideo(active,video) && Math.abs(video.currentTime - end) < 1;
      // Reopening the same resource creates a fresh player but keeps the same
      // page/title key. Clear the previous end marker once that fresh player
      // has actually rewound, otherwise Start/Continue immediately pauses it.
      if (endedKey === key && !video.ended && Number.isFinite(video.duration) && video.currentTime < video.duration - 1) {
        endedKey = '';
        endedSince = 0;
      }
      if (!atBoundary && !video.ended && !endedKey) endedSince = 0;
      if (video.ended || atBoundary || endedKey === key) {
        if (!endedSince) endedSince = Date.now();
        if (Date.now() - endedSince > 20000) {

          try {
            sessionStorage.setItem(RECHECK_KEY, JSON.stringify({path: location.pathname, title: title(active)}));
            writeEnabled(true);
            status('讲解片段已结束，正在刷新一次核对网站完成记录…');
            location.reload();
          } catch (_) { pause('无法保存刷新核对状态，请手动刷新核对学习记录。'); }
          return;
        }
        status('片段已结束，等待网页写入完成状态：' + title(active));
        return;
      }
      if (syncQuality(video,true)) return;
      const rate = DESIRED_RATE;
      syncSpeed(video, rate);
      if (video.playbackRate !== rate) return status('播放器未接受所选倍速，实际为 '+video.playbackRate+'×');
      if (video.paused) {
        if (!resumeInFlight) {
          resumeInFlight = true;
          const attempt = video.play();
          if (attempt && typeof attempt.then === 'function') {
            attempt.then(() => { resumeInFlight = false; }).catch(() => {
              resumeInFlight = false;
              pause('视频自动恢复失败，可能需要浏览器允许播放；请本人点击播放后继续。');
            });
          } else {
            resumeInFlight = false;
          }
        }
        status('检测到视频暂停，正在自动恢复（' + rate + ' 倍速）：' + title(active));
        return;
      }
      status('运行中（' + rate + ' 倍速）：' + title(active) + '\n等待页面确认已完成后切换。');
    } catch (error) { pause('页面结构变化或读取失败，助手已暂停。'); }
  }
  ui.querySelector('#start').onclick = () => {
    keepRound(null);clearFlow();clickCount=0;qualityAttempt=null;sample=null;catalogPending=null;enabled = true; writeEnabled(true); pending = null; endedKey = ''; endedSince = 0; resumeInFlight = false; loadingSince = Date.now(); tick();
  };
  ui.querySelector('#pause').onclick = () => pause('助手已暂停；当前视频可继续正常播放。');
  if(document.getElementById('local-course-continuation')){
    writeEnabled(false);status('检测到原版助手，请先停用原版再刷新。');$('#start').disabled=true;return;
  }
  globalThis.addEventListener?.('pageshow',e=>{if(e.persisted && round() && location.pathname===CATALOG)location.reload()});
  if(round()?.catalog===location.pathname){clearFlow();enabled=false;writeEnabled(false)}
  globalThis.addEventListener?.('pagehide',()=>{if(location.pathname.startsWith('/masteryHistory/'))clearFlow()});
  const timer = setInterval(tick, 1500);
  ui.querySelector('#stop').onclick = () => {
    pause('已停止'); stopped = true; clearInterval(timer); host.remove();
  };
  status(enabled ? '正在恢复本标签页的连续学习…' : '尚未开始。点击开始，等待真实完成状态。');
  tick();
})();